
package org.p4.academicservice.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import org.p4.academicservice.configuration.security.AuthenticatedUser;
import org.p4.academicservice.exception.*;
import org.p4.academicservice.model.dto.response.ErrorDTO;
import org.p4.academicservice.model.entity.enums.Action;
import org.p4.academicservice.service.impl.EventLogService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import tools.jackson.databind.exc.InvalidFormatException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private final EventLogService eventLogService;

    public GlobalExceptionHandler(EventLogService eventLogService) {
        this.eventLogService = eventLogService;
    }

    private void logValidationFailure(HttpServletRequest request) {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        AuthenticatedUser user = null;

        if (authentication != null
                && authentication.getPrincipal() instanceof AuthenticatedUser authenticatedUser) {
            user = authenticatedUser;
        }

        eventLogService.logEvent(
                user != null ? user.id() : null,
                request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown",
                user != null ? user.role() : null,
                Action.VALIDATION_FAILURE,
                null,
                null
        );
    }

    @ExceptionHandler({
            CourseAlreadyExistsException.class,
            StudentEmailAlreadyExistsException.class,
            FacultyEmailAlreadyExistsException.class,
            StudentAlreadyEnrolledInCourseException.class
    })
    public ResponseEntity<ErrorDTO> handleConflict(RuntimeException ex) {
        return error(HttpStatus.CONFLICT, ex);
    }

    @ExceptionHandler({
            ResourceNotFoundException.class
    })
    public ResponseEntity<ErrorDTO> handleNotFound(RuntimeException ex) {
        return error(HttpStatus.NOT_FOUND, ex);
    }

    @ExceptionHandler({
            FacultyNotAssignedToCourseException.class,
            StudentNotAuthorizedToEnrollException.class
    })
    public ResponseEntity<ErrorDTO> handleConflictState(RuntimeException ex) {
        return error(HttpStatus.FORBIDDEN, ex);
    }

    @ExceptionHandler({
            CourseDeletionNotAllowedException.class,
            CourseHasNoFacultyAssignedException.class,
            CourseNotOfferedException.class,
            EnrollmentAlreadyCompletedException.class,
            EnrollmentAlreadyDroppedException.class,
            EnrollmentNotActiveException.class,
            EnrollmentStillActiveException.class,
            StudentNotEnrolledException.class,
            StudentNotEligibleForEnrollmentException.class,
            StudentNotEnrolledInCourseException.class
    })
    public ResponseEntity<ErrorDTO> handleBadRequest(RuntimeException ex) {
        return error(HttpStatus.CONFLICT, ex);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorDTO> handleViolatedConstraints(
            ConstraintViolationException ex,
            HttpServletRequest request) {

        logValidationFailure(request);

        String message = ex.getConstraintViolations()
                .stream()
                .map(ConstraintViolation::getMessage)
                .findFirst()
                .orElse("Validation failed.");

        return new ResponseEntity<>(new ErrorDTO(message), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorDTO> handleInvalidPathVariable(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request) {

        logValidationFailure(request);

        String expectedType = ex.getRequiredType() != null
                ? ex.getRequiredType().getSimpleName()
                : "valid type";

        String message = String.format(
                "Parameter '%s' must be a %s.",
                ex.getName(),
                expectedType
        );

        return new ResponseEntity<>(new ErrorDTO(message), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorDTO> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex,
            HttpServletRequest request) {

        logValidationFailure(request);

        String message = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(FieldError::getDefaultMessage)
                .findFirst()
                .orElse("Validation failed.");

        return ResponseEntity.badRequest()
                .body(new ErrorDTO(message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorDTO> handleInvalidEnum(
            HttpMessageNotReadableException ex,
            HttpServletRequest request) {

        logValidationFailure(request);

        String message = "Invalid request format.";

        if (ex.getCause() instanceof InvalidFormatException invalidFormatException) {
            if (invalidFormatException.getTargetType().isEnum()) {
                message = String.format(
                        "Invalid value '%s' for %s.",
                        invalidFormatException.getValue(),
                        invalidFormatException.getTargetType().getSimpleName()
                );
            }
        }

        return ResponseEntity.badRequest()
                .body(new ErrorDTO(message));
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorDTO> handleMissingParameter(
            MissingServletRequestParameterException ex,
            HttpServletRequest request) {

        logValidationFailure(request);

        return ResponseEntity.badRequest()
                .body(new ErrorDTO("Missing required parameter."));
    }

    private ResponseEntity<ErrorDTO> error(HttpStatus status, RuntimeException ex) {
        return ResponseEntity.status(status)
                .body(new ErrorDTO(ex.getMessage()));
    }
}
