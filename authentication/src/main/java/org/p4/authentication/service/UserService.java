package org.p4.authentication.service;

import org.p4.authentication.exception.InvalidRequestException;
import org.p4.authentication.exception.UserNotFoundException;
import org.p4.authentication.model.dto.QuestionAnswerPair;
import org.p4.authentication.model.dto.VerificationQuestionsRequest;
import org.p4.authentication.model.entity.SecurityQuestion;
import org.p4.authentication.model.entity.SecurityQuestionAnswer;
import org.p4.authentication.model.entity.User;
import org.p4.authentication.repository.UserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder encoder;

    public UserService(UserRepository userRepository, BCryptPasswordEncoder encoder){
        this.userRepository = userRepository;
        this.encoder = encoder;
    }

    @Transactional(readOnly = true)
    public List<SecurityQuestion> getUserSecurityQuestions(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        return user.getVerificationQuestions()
                .stream()
                .map(SecurityQuestionAnswer::getQuestion)
                .toList();
    }

    @Transactional
    public void saveAuthenticationQuestionAnswers(UUID userId, VerificationQuestionsRequest request){
        User user = userRepository.findById(userId).orElseThrow(() -> new UserNotFoundException(userId));

        List<QuestionAnswerPair> pairs = request.QuestionsAndAnswers();

        long distinctQuestions = pairs.stream().map(QuestionAnswerPair::question).distinct().count();
        if (distinctQuestions != pairs.size()) {
            throw new InvalidRequestException("Each security question can only be used once!");
        }

        List<String> cleanedAnswers = pairs.stream()
                .map(p -> p.answer().trim().toLowerCase())
                .toList();
        if (cleanedAnswers.stream().distinct().count() != cleanedAnswers.size()) {
            throw new InvalidRequestException("Answers must be different from each other!");
        }

        user.getVerificationQuestions().clear();

        for (int i = 0; i < pairs.size(); i++) {
            SecurityQuestionAnswer qa = new SecurityQuestionAnswer(
                    pairs.get(i).question(),
                    encoder.encode(cleanedAnswers.get(i))
            );
            user.addVerificationQuestion(qa);
        }

        userRepository.save(user);
    }
}