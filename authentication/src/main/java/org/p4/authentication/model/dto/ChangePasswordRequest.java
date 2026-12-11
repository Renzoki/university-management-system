package org.p4.authentication.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ChangePasswordRequest(
        @NotBlank(message = BLANK_CURRENT_PASSWORD)
        @Size(max = 64, message = CURRENT_PASSWORD_LENGTH)
        String currentPassword,

        @NotBlank(message = BLANK_NEW_PASSWORD)
        @Pattern(regexp = PasswordPolicy.REGEX, message = PasswordPolicy.MESSAGE)
        String newPassword,

        @Size(max = 5, message = TOO_MANY_ANSWERS)
        List<QuestionAnswerPair> securityAnswers
) {
    private final static String BLANK_CURRENT_PASSWORD = "Current password cannot be blank!";
    private final static String CURRENT_PASSWORD_LENGTH = "Current password cannot exceed 64 characters!";
    private final static String BLANK_NEW_PASSWORD = "New password cannot be blank!";
    private final static String TOO_MANY_ANSWERS = "Too many security question answers submitted!";
}