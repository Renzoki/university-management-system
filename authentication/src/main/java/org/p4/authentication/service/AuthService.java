package org.p4.authentication.service;

import org.p4.authentication.exception.AuthenticationFailedException;
import org.p4.authentication.exception.InvalidRequestException;
import org.p4.authentication.exception.UserNotFoundException;
import org.p4.authentication.model.dto.ChangePasswordRequest;
import org.p4.authentication.model.dto.LoginRequest;
import org.p4.authentication.model.dto.LoginResponse;
import org.p4.authentication.model.dto.QuestionAnswerPair;
import org.p4.authentication.model.entity.PasswordHistory;
import org.p4.authentication.model.entity.SecurityQuestion;
import org.p4.authentication.model.entity.SecurityQuestionAnswer;
import org.p4.authentication.model.entity.User;
import org.p4.authentication.model.entity.UserStatus;
import org.p4.authentication.repository.PasswordHistoryRepository;
import org.p4.authentication.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordHistoryRepository passwordHistoryRepository;
    private final BCryptPasswordEncoder encoder;
    private final JwtService jwtService;

    private final int maxAttempts;
    private final Duration lockDuration;
    private final Duration minPasswordAge;

    private final String dummyHash;

    public AuthService(UserRepository userRepository,
                       PasswordHistoryRepository passwordHistoryRepository,
                       BCryptPasswordEncoder encoder,
                       JwtService jwtService,
                       @Value("${login.max-attempts:5}") int maxAttempts,
                       @Value("${login.lock-duration:PT15M}") Duration lockDuration,
                       @Value("${password.min-age:PT24H}") Duration minPasswordAge){
        this.userRepository = userRepository;
        this.passwordHistoryRepository = passwordHistoryRepository;
        this.encoder = encoder;
        this.jwtService = jwtService;
        this.maxAttempts = maxAttempts;
        this.lockDuration = lockDuration;
        this.minPasswordAge = minPasswordAge;
        this.dummyHash = encoder.encode("dummy-password-for-timing");
    }

    public LoginResponse authenticateUser(LoginRequest request, String ip){
        Instant now = Instant.now();
        Optional<User> found = userRepository.findByEmail(request.email());

        if (found.isEmpty()) {
            encoder.matches(request.password(), dummyHash);
            throw new AuthenticationFailedException();
        }

        User user = found.get();

        boolean passwordMatches = encoder.matches(request.password(), user.getPasswordHash());
        boolean locked = user.isLocked(now);
        boolean suspended = user.getStatus() == UserStatus.SUSPENDED;

        if (!passwordMatches || locked || suspended) {
            registerFailedAttempt(user, ip, now);
            throw new AuthenticationFailedException();
        }

        String token = jwtService.generateToken(user);

        LoginResponse response = new LoginResponse(
                token,
                user.getLastLoginAt(),
                user.getLastLoginIp(),
                user.getLastFailedLoginAt(),
                user.getLastFailedLoginIp()
        );

        user.setLastLoginAt(now);
        user.setLastLoginIp(ip);
        user.setLastFailedLoginAt(null);
        user.setLastFailedLoginIp(null);
        user.resetFailedAttempts();
        user.setLockedUntil(null);
        userRepository.save(user);

        return response;
    }

    @Transactional(noRollbackFor = InvalidRequestException.class)
    public void changePassword(UUID userId, ChangePasswordRequest request, String ip){
        Instant now = Instant.now();
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        if (user.isLocked(now)) {
            throw new InvalidRequestException("Too many failed attempts. Try again later!");
        }

        if (!encoder.matches(request.currentPassword(), user.getPasswordHash())) {
            registerFailedAttempt(user, ip, now);
            throw new InvalidRequestException("Current password is incorrect!");
        }

        verifySecurityQuestionsIfConfigured(user, request.securityAnswers(), ip, now);

        if (user.getPasswordChangedAt() != null
                && now.isBefore(user.getPasswordChangedAt().plus(minPasswordAge))) {
            throw new InvalidRequestException("Your password was changed recently. Please try again later!");
        }

        if (wasUsedBefore(user, request.newPassword())) {
            throw new InvalidRequestException("You cannot reuse a recent password!");
        }

        passwordHistoryRepository.save(new PasswordHistory(user.getId(), user.getPasswordHash(), now));

        user.setPasswordHash(encoder.encode(request.newPassword()));
        user.setPasswordChangedAt(now);
        user.incrementTokenVersion();   // invalidates every existing JWT
        user.resetFailedAttempts();
        userRepository.save(user);
    }

    private void verifySecurityQuestionsIfConfigured(
            User user,
            List<QuestionAnswerPair> submittedPairs,
            String ip,
            Instant now
    ) {
        List<SecurityQuestionAnswer> savedQuestions = user.getVerificationQuestions();
        if (savedQuestions == null || savedQuestions.isEmpty()) {
            return;
        }

        if (submittedPairs == null || submittedPairs.size() < savedQuestions.size()) {
            registerFailedAttempt(user, ip, now);
            throw new InvalidRequestException("Please answer all of your security questions to change your password.");
        }

        Map<SecurityQuestion, String> submittedByQuestion = new EnumMap<>(SecurityQuestion.class);
        for (QuestionAnswerPair pair : submittedPairs) {
            if (pair == null || pair.question() == null || pair.answer() == null || pair.answer().isBlank() || pair.answer().length() > 50) {
                registerFailedAttempt(user, ip, now);
                throw new InvalidRequestException("One or more security question answers are incorrect!");
            }
            if (submittedByQuestion.put(pair.question(), pair.answer().trim().toLowerCase()) != null) {
                registerFailedAttempt(user, ip, now);
                throw new InvalidRequestException("One or more security question answers are incorrect!");
            }
        }

        boolean allMatched = true;
        for (SecurityQuestionAnswer saved : savedQuestions) {
            String submittedAnswer = submittedByQuestion.get(saved.getQuestion());
            if (submittedAnswer == null) {
                encoder.matches("dummy-answer-for-timing", dummyHash);
                allMatched = false;
            } else if (!encoder.matches(submittedAnswer, saved.getAnswerHash())) {
                allMatched = false;
            }
        }

        if (!allMatched) {
            registerFailedAttempt(user, ip, now);
            throw new InvalidRequestException("One or more security question answers are incorrect!");
        }
    }

    private boolean wasUsedBefore(User user, String rawPassword){
        if (encoder.matches(rawPassword, user.getPasswordHash())) {
            return true;
        }

        return passwordHistoryRepository.findTop5ByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .anyMatch(old -> encoder.matches(rawPassword, old.getPasswordHash()));
    }

    private void registerFailedAttempt(User user, String ip, Instant now){
        user.setLastFailedLoginAt(now);
        user.setLastFailedLoginIp(ip);

        // Attempts made while already locked don't extend the lock (avoids easy DoS)
        if (!user.isLocked(now)) {
            user.incrementFailedAttempts();

            if (user.getFailedAttempts() >= maxAttempts) {
                user.setLockedUntil(now.plus(lockDuration));
                user.resetFailedAttempts();
            }
        }

        userRepository.save(user);
    }
}