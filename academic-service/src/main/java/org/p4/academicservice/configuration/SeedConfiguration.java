package org.p4.academicservice.configuration;

import org.p4.academicservice.model.entity.Course;
import org.p4.academicservice.model.entity.Enrollment;
import org.p4.academicservice.model.entity.Faculty;
import org.p4.academicservice.model.entity.Grade;
import org.p4.academicservice.model.entity.Student;
import org.p4.academicservice.model.entity.enums.EnrollmentStatus;
import org.p4.academicservice.model.entity.enums.StudentStatus;
import org.p4.academicservice.repository.CourseRepository;
import org.p4.academicservice.repository.EnrollmentRepository;
import org.p4.academicservice.repository.FacultyRepository;
import org.p4.academicservice.repository.StudentRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.UUID;

/**
 * Seeds the academic database on startup.
 * <p>
 * The IDs below MUST match the IDs seeded in the authentication service,
 * because the JWT subject (user id) is used to look up the Student / Faculty record.
 * <p>
 * THIS IS ONLY FOR THE DEMO. Disable with: seed.enabled=false
 */
@Configuration
@ConditionalOnProperty(name = "seed.enabled", havingValue = "true", matchIfMissing = true)
public class SeedConfiguration {

    // Faculty (same IDs as the auth service)
    private static final UUID JOHN_SMITH_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID MARIA_SANTOS_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID JAMES_TAN_ID =
            UUID.fromString("33333333-3333-3333-3333-333333333333");

    // Students (same IDs as the auth service)
    private static final UUID JUAN_DELA_CRUZ_ID =
            UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private static final UUID ANA_REYES_ID =
            UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
    private static final UUID MIGUEL_GARCIA_ID =
            UUID.fromString("cccccccc-cccc-cccc-cccc-cccccccccccc");

    @Bean
    CommandLineRunner seedAcademicDatabase(
            FacultyRepository facultyRepository,
            StudentRepository studentRepository,
            CourseRepository courseRepository,
            EnrollmentRepository enrollmentRepository
    ) {
        return args -> {
            // Idempotent: do nothing if already seeded
            if (facultyRepository.count() > 0 || studentRepository.count() > 0) {
                return;
            }

            // ===== Faculty =====
            Faculty john = facultyRepository.save(
                    new Faculty(JOHN_SMITH_ID, "John", "Smith", "john.smith@dlsu.edu.ph"));
            Faculty maria = facultyRepository.save(
                    new Faculty(MARIA_SANTOS_ID, "Maria", "Santos", "maria.santos@dlsu.edu.ph"));
            Faculty james = facultyRepository.save(
                    new Faculty(JAMES_TAN_ID, "James", "Tan", "james.tan@dlsu.edu.ph"));

            // ===== Students =====
            Student juan = studentRepository.save(
                    new Student(JUAN_DELA_CRUZ_ID, "Juan", "Dela Cruz", "juan.delacruz@dlsu.edu.ph"));
            Student ana = studentRepository.save(
                    new Student(ANA_REYES_ID, "Ana", "Reyes", "ana.reyes@dlsu.edu.ph"));
            // Miguel stays NOT_ENROLLED (no enrollments)
            studentRepository.save(
                    new Student(MIGUEL_GARCIA_ID, "Miguel", "Garcia", "miguel.garcia@dlsu.edu.ph"));

            // ===== Courses (with assigned faculty) =====
            Course ccprog1 = createCourse(courseRepository,
                    "Computer Programming 1", "CCPROG1", john);
            Course csalgcm = createCourse(courseRepository,
                    "Algorithms and Complexity", "CSALGCM", maria);
            Course ccdsalg = createCourse(courseRepository,
                    "Data Structures and Algorithms", "CCDSALG", james);
            Course csintsy = createCourse(courseRepository,
                    "Introduction to Intelligent Systems", "CSINTSY", john);
            createCourse(courseRepository,
                    "Computer Networks", "CSNETWK", maria);

            // ===== Enrollments =====
            // Students with at least one enrollment must be ENROLLED
            // (GradeServiceImpl requires this before grading).
            juan.setStatus(StudentStatus.ENROLLED);
            ana.setStatus(StudentStatus.ENROLLED);
            juan = studentRepository.save(juan);
            ana = studentRepository.save(ana);

            // Juan Dela Cruz
            enroll(enrollmentRepository, juan, ccprog1, 85.0);   // completed, graded
            enroll(enrollmentRepository, juan, csalgcm, null);   // active
            enroll(enrollmentRepository, juan, csintsy, 92.0);   // completed, graded

            // Ana Reyes
            enroll(enrollmentRepository, ana, ccprog1, null);    // active
            enroll(enrollmentRepository, ana, ccdsalg, 78.0);    // completed, graded
            enroll(enrollmentRepository, ana, csintsy, null);    // active
        };
    }

    private static Course createCourse(CourseRepository repository,
                                       String name,
                                       String code,
                                       Faculty faculty) {
        Course course = new Course(name, code);
        // Set directly: Course.assignFaculty()/Faculty.addCourse() use collections
        // that are null on a freshly constructed (non-loaded) Faculty.
        course.setFaculty(faculty);
        return repository.save(course);
    }

    /**
     * Creates an enrollment. If rawGrade is not null, the enrollment is marked
     * COMPLETED and a grade is attached (same behavior as GradeServiceImpl.setGrade).
     */
    private static void enroll(EnrollmentRepository repository,
                               Student student,
                               Course course,
                               Double rawGrade) {
        Enrollment enrollment = new Enrollment(student, course);

        if (rawGrade != null) {
            Grade grade = new Grade(rawGrade, enrollment); // links grade <-> enrollment
            grade.setGradeEquivalent(calculateGradeEquivalent(rawGrade));
            enrollment.setStatus(EnrollmentStatus.COMPLETED);
        }

        repository.save(enrollment); // grade is saved via cascade
    }

    // Same scale as GradeServiceImpl.calculateGradeEquivalent
    private static double calculateGradeEquivalent(double rawGrade) {
        if (rawGrade < 60) return 0.0;
        if (rawGrade < 65) return 1.0;
        if (rawGrade < 70) return 1.5;
        if (rawGrade < 75) return 2.0;
        if (rawGrade < 80) return 2.5;
        if (rawGrade < 85) return 3.0;
        if (rawGrade < 95) return 3.5;
        return 4.0;
    }
}