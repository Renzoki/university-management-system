package org.p4.authentication.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.p4.authentication.configuration.AuthenticatedUser;
import org.p4.authentication.model.dto.ChangePasswordRequest;
import org.p4.authentication.model.dto.LoginRequest;
import org.p4.authentication.model.dto.LoginResponse;
import org.p4.authentication.model.dto.SecurityQuestionsResponse;
import org.p4.authentication.model.dto.VerificationQuestionsRequest;
import org.p4.authentication.model.entity.Action;
import org.p4.authentication.model.entity.EventLog;
import org.p4.authentication.model.entity.SecurityQuestion;
import org.p4.authentication.service.AuthService;
import org.p4.authentication.service.EventLogService;
import org.p4.authentication.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
public class AuthController {
    private final AuthService authService;
    private final EventLogService logService;
    private final UserService userService;

    public AuthController(AuthService authService, EventLogService logService, UserService userService){
        this.authService = authService;
        this.logService = logService;
        this.userService = userService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> handleLogin(
            @Valid @RequestBody LoginRequest loginRequest,
            HttpServletRequest request
    ){
        String ip = request.getRemoteAddr();
        EventLog log = logService.logEvent(loginRequest.email(), ip, Action.LOGIN);
        LoginResponse response = authService.authenticateUser(loginRequest, ip);
        logService.markAsSuccessful(log);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody ChangePasswordRequest changePasswordRequest,
            HttpServletRequest request
    ){
        String ip = request.getRemoteAddr();
        EventLog log = logService.logEvent(user.email(), ip, user.role(), Action.PASSWORD_CHANGE);
        authService.changePassword(user.id(), changePasswordRequest, ip);
        logService.markAsSuccessful(log);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/validate")
    public ResponseEntity<Void> validateToken(){
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/security-questions")
    public ResponseEntity<SecurityQuestionsResponse> getSecurityQuestions(
            @AuthenticationPrincipal AuthenticatedUser user,
            HttpServletRequest request
    ){
        EventLog log = logService.logEvent(user.email(), request.getRemoteAddr(), user.role(), Action.GET_QUESTIONS);
        SecurityQuestionsResponse response = new SecurityQuestionsResponse(SecurityQuestion.values());
        logService.markAsSuccessful(log);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/user-security-questions")
    public ResponseEntity<SecurityQuestionsResponse> getUserSecurityQuestions(
            @AuthenticationPrincipal AuthenticatedUser user,
            HttpServletRequest request
    ){
        EventLog log = logService.logEvent(user.email(), request.getRemoteAddr(), user.role(), Action.GET_QUESTIONS);
        SecurityQuestion[] questions = userService.getUserSecurityQuestions(user.id())
                .toArray(SecurityQuestion[]::new);
        SecurityQuestionsResponse response = new SecurityQuestionsResponse(questions);
        logService.markAsSuccessful(log);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/security-answers")
    public ResponseEntity<Void> addSecurityQuestionAnswers(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody VerificationQuestionsRequest verificationQuestionsRequest,
            HttpServletRequest request
    ){
        EventLog log = logService.logEvent(user.email(), request.getRemoteAddr(), user.role(), Action.SUBMIT_SECURITY_QUESTION);
        userService.saveAuthenticationQuestionAnswers(user.id(), verificationQuestionsRequest);
        logService.markAsSuccessful(log);
        return ResponseEntity.noContent().build();
    }
}