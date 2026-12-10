package org.p4.authentication.model.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {

    @Id
//    We're seeding our database for now, so we don't need this line
//    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id",  nullable = false, updatable = false)
    private UUID id;

    @Column(name = "first_name", nullable = false)
    private String firstName;

    @Column(name = "last_name", nullable = false)
    private String lastName;

    @Column(name = "email", nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false)
    private UserRole role;

    @OneToMany(orphanRemoval = true, cascade = CascadeType.ALL)
    @JoinColumn(name = "user_id")
    private List<SecurityQuestionAnswer> verificationQuestions;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private UserStatus status;

    @Column(name = "token_version", nullable = false)
    private Long tokenVersion;

    @Column(name = "created", nullable = false, updatable = false)
    private Instant createdAt;

    public User() {}

    public User(String firstName, String lastName, String email, String passwordHash, UserRole role, UserStatus status, Instant createdAt) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.status = status;
        this.createdAt = createdAt;
        this.tokenVersion = 0L;
        this.verificationQuestions = new ArrayList<>(5);
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public UserRole getRole() {
        return role;
    }

    public void setRole(UserRole role) {
        this.role = role;
    }

    public List<SecurityQuestionAnswer> getVerificationQuestions() {
        return verificationQuestions;
    }

    public Long getTokenVersion() {
        return tokenVersion;
    }

    public void initializeTokenVersion(){
        this.tokenVersion = 0L;
    }

    public void incrementTokenVersion() {
        this.tokenVersion += 1;
    }

    public void setVerificationQuestions(List<SecurityQuestionAnswer> verificationQuestions) {
        this.verificationQuestions = verificationQuestions;
    }

    public void addVerificationQuestion(SecurityQuestionAnswer securityQuestionAnswer) {
        this.verificationQuestions.add(securityQuestionAnswer);
    }

    public void removeVerificationQuestion(SecurityQuestionAnswer securityQuestionAnswer) {
        this.verificationQuestions.remove(securityQuestionAnswer);
    }

    public UserStatus getStatus() {
        return status;
    }

    public void setStatus(UserStatus status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        User user = (User) o;
        return Objects.equals(id, user.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }

    @Override
    public String toString() {
        return "User{" +
                "id=" + id +
                ", firstName='" + firstName + '\'' +
                ", lastName='" + lastName + '\'' +
                ", email='" + email + '\'' +
                ", role=" + role +
                ", status=" + status +
                ", created=" + createdAt +
                '}';
    }
}
