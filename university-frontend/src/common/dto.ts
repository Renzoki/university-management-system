import { BadRequestException } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString,
  IsUUID, Length, Matches, Max, MaxLength, Min, IsNumber, ValidateNested,
} from 'class-validator';

export class ValidationFailure extends BadRequestException {}

// Mirrors the authentication service's PasswordPolicy
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[\x21-\x7E]{8,64}$/;
export const PASSWORD_MESSAGE =
    'Password must be 8-64 characters and include an uppercase letter, a lowercase letter, a number, and a special character (no spaces).';

export const QUESTION_LABELS: Record<string, string> = {
  FIRST_CAR_PLATE: 'What was the license plate number of your first car?',
  CHILDHOOD_STREET: 'What was the name of the street you lived on in third grade?',
  CHILDHOOD_BEST_FRIEND: 'What is the full name of your childhood best friend?',
  PARENTS_MEETING_PLACE: 'What is the full name of your first grade english teacher?',
  FIRST_EMPLOYER: 'What was the name of your first employer?',
  FIRST_ROOMMATE: 'What is the full name of your first roommate?',
};
export const COURSE_STATUSES = ['OFFERED', 'UNAVAILABLE', 'ARCHIVED', 'FOR_REVIEW'];

export class LoginDto {
  @IsEmail({}, { message: 'Email must be a valid email address.' })
  @MaxLength(255, { message: 'Email cannot exceed 255 characters.' })
  email: string;

  @IsString() @IsNotEmpty({ message: 'Password is required.' })
  @MaxLength(64, { message: 'Password cannot exceed 64 characters.' })
  password: string;
}

export class VerifyQAPair {
  @IsIn(Object.keys(QUESTION_LABELS), { message: 'Invalid security question.' })
  question: string;

  @IsString() @IsNotEmpty({ message: 'Please answer all of your security questions.' })
  @MaxLength(50, { message: 'Security question answer cannot exceed 50 characters.' })
  answer: string;
}

export class ChangePasswordDto {
  @IsString() @IsNotEmpty({ message: 'Current password is required.' })
  @MaxLength(64, { message: 'Current password cannot exceed 64 characters.' })
  currentPassword: string;

  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  newPassword: string;

  @IsString() confirmPassword: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object') return Object.values(value);
    return undefined;
  })
  @ArrayMaxSize(5, { message: 'Too many security question answers.' })
  @ValidateNested({ each: true })
  @Type(() => VerifyQAPair)
  securityAnswers?: VerifyQAPair[];
}

export class QAPair {
  @IsIn(Object.keys(QUESTION_LABELS), { message: 'Please choose a valid security question.' })
  question: string;

  @IsString() @Length(4, 50, { message: 'Each answer must be between 4 and 50 characters.' })
  answer: string;
}

export class SecurityAnswersDto {
  // Rows left completely blank are ignored; everything else is validated as-is.
  @Transform(({ value }) =>
      Object.values(value ?? {}).filter((p: any) => p && (p.question || p.answer)),
  )
  @ArrayMinSize(3, { message: 'Answer between 3 and 5 security questions.' })
  @ArrayMaxSize(5, { message: 'Answer between 3 and 5 security questions.' })
  @ValidateNested({ each: true })
  @Type(() => QAPair)
  answers: QAPair[];
}

export class SearchDto {
  @IsOptional() @IsString() @MaxLength(100, { message: 'Search cannot exceed 100 characters.' })
  q?: string;
}

export class CourseDto {
  @Length(10, 100, { message: 'Course name must be between 10 and 100 characters.' })
  courseName: string;

  @Length(7, 7, { message: 'Course code must be exactly 7 characters.' })
  courseCode: string;
}

export class UpdateCourseDto extends CourseDto {
  @IsIn(COURSE_STATUSES, { message: 'Invalid course status.' })
  status: string;
}

export class FacultyIdDto {
  @IsUUID(undefined, { message: 'Please choose a faculty member.' })
  facultyId: string;
}

export class CourseIdDto {
  @IsUUID(undefined, { message: 'Please choose a course.' })
  courseId: string;
}

export class GradeDto {
  @Transform(({ value }) => (value === '' || value == null ? undefined : Number(value)))
  @IsNumber({}, { message: 'Grade must be a number.' })
  @Min(0, { message: 'Grade must be between 0 and 100.' })
  @Max(100, { message: 'Grade must be between 0 and 100.' })
  rawGrade: number;

  @IsUUID() courseId: string;
}