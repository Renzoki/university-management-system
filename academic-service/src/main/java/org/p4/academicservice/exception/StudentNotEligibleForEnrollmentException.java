
package org.p4.academicservice.exception;

import org.p4.academicservice.model.entity.enums.StudentStatus;

import java.util.UUID;

public class StudentNotEligibleForEnrollmentException
        extends RuntimeException {

  public StudentNotEligibleForEnrollmentException(
          UUID studentId, StudentStatus status) {

    super("Student with id '" + studentId
            + "' cannot enroll because their status is '"
            + status + "'!");
  }
}
