package org.p4.authentication.model.dto;

public final class PasswordPolicy {
    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 64;

    public static final String REGEX =
            "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9])[\\x21-\\x7E]{"
                    + MIN_LENGTH + "," + MAX_LENGTH + "}$";

    public static final String MESSAGE =
            "Password must be " + MIN_LENGTH + "-" + MAX_LENGTH + " characters and include an uppercase letter, "
                    + "a lowercase letter, a number, and a special character (no spaces)!";

    private PasswordPolicy() {}
}