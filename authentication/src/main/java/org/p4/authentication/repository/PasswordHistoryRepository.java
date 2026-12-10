package org.p4.authentication.repository;

import org.p4.authentication.model.entity.PasswordHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PasswordHistoryRepository extends JpaRepository<PasswordHistory, UUID> {
    // The last 5 previous passwords (the current one is checked separately)
    List<PasswordHistory> findTop5ByUserIdOrderByCreatedAtDesc(UUID userId);
}