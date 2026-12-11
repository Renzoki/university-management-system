import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Render, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiService } from '../common/api.service';
import { Roles } from '../common/decorators';
import { CourseIdDto } from '../common/dto';
import { done } from '../common/util';

const withFlags = (rows: any[]) => rows.map((e) => ({ ...e, active: e.status === 'ACTIVE' }));

@Controller()
export class EnrollmentsController {
  constructor(private api: ApiService) {}

  private acad(req: Request, method: string, path: string) {
    return this.api.call('acad', method, path, req.session.token);
  }

  // ---- student: own enrollments & grades ----
  @Roles('STUDENT') @Get('enrollments')
  @Render('my-enrollments')
  async mine(@Req() req: Request) {
    const rows = await this.acad(req, 'GET', '/enrollments/student/self');
    return { title: 'My enrollments', enrollments: withFlags(rows) };
  }

  @Roles('STUDENT') @Post('enrollments/self/:courseId')
  async enrollSelf(@Param('courseId', ParseUUIDPipe) courseId: string, @Req() req: Request, @Res() res: Response) {
    await this.acad(req, 'POST', `/enrollments/self/${courseId}`);
    done(req, res, 'Enrolled successfully.', '/enrollments');
  }

  @Roles('STUDENT') @Post('enrollments/self/:enrollmentId/drop')
  async dropSelf(@Param('enrollmentId', ParseUUIDPipe) id: string, @Req() req: Request, @Res() res: Response) {
    await this.acad(req, 'PATCH', `/enrollments/self/${id}`);
    done(req, res, 'Enrollment dropped.', '/enrollments');
  }

  // ---- admin: view / enroll / drop on behalf of students ----
  @Roles('ADMIN') @Get('students')
  @Render('students')
  async students(@Req() req: Request) {
    return { title: 'Students', students: await this.acad(req, 'GET', '/students') };
  }

  @Roles('ADMIN') @Get('students/:studentId/enrollments')
  @Render('student-enrollments')
  async studentEnrollments(@Req() req: Request, @Param('studentId', ParseUUIDPipe) studentId: string) {
    const [student, rows, courses] = await Promise.all([
      this.acad(req, 'GET', `/students/${studentId}`),
      this.acad(req, 'GET', `/enrollments/students/${studentId}`),
      this.acad(req, 'GET', '/courses'),
    ]);
    return {
      title: `Enrollments: ${student.firstName} ${student.lastName}`,
      student,
      enrollments: withFlags(rows),
      courses: courses.filter((c: any) => c.status === 'OFFERED'),
    };
  }

  @Roles('ADMIN') @Post('students/:studentId/enrollments')
  async enroll(
    @Param('studentId', ParseUUIDPipe) studentId: string, @Body() dto: CourseIdDto,
    @Req() req: Request, @Res() res: Response,
  ) {
    await this.acad(req, 'POST', `/enrollments/${studentId}/${dto.courseId}`);
    done(req, res, 'Student enrolled.', `/students/${studentId}/enrollments`);
  }

  @Roles('ADMIN') @Post('students/:studentId/enrollments/:enrollmentId/drop')
  async drop(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Req() req: Request, @Res() res: Response,
  ) {
    await this.acad(req, 'PATCH', `/enrollments/${studentId}/${enrollmentId}`);
    done(req, res, 'Enrollment dropped.', `/students/${studentId}/enrollments`);
  }
}
