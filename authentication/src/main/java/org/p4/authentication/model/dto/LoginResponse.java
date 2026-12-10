package org.p4.authentication.model.dto;

import java.time.Instant;

public record LoginResponse(
        String accessToken,
        Instant lastLoginAt,
        String lastLoginIp,
        Instant lastFailedLoginAt,
        String lastFailedLoginIp
) {
}