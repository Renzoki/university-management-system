import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Render, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError, ApiService } from '../common/api.service';
import { Authenticated, Roles } from '../common/decorators';
import {
  COURSE_STATUSES, CourseDto, FacultyIdDto, GradeDto, SearchDto, UpdateCourseDto,
} from '../common/dto';
import { LogsService } from '../common/logs.service';
import { done } from '../common/util';

@Controller()
export class CoursesController {
  constructor(private api: ApiService, private logs: LogsService) {}

  private acad(req: Request, method: string, path: string, body?: unknown) {
    return this.api.call('acad', method, path, req.session.token, body);
  }

  private safeBack(req: Request, fallback: string): string {
    try {
      const u = new URL(req.get('referer') ?? '');
      if (u.host === req.get('host') && u.pathname) {
        return u.pathname + u.search;
      }
    } catch {}
    return fallback;
  }

  // ---- view / search ----
  @Authenticated() @Get('courses')
  @Render('courses')
  async list(@Req() req: Request, @Query() query: SearchDto) {
    const all: any[] = await this.acad(req, 'GET', '/courses');
    const term = query.q?.trim().toLowerCase();
    const courses = term
        ? all.filter((c) => c.name?.toLowerCase().includes(term) || c.courseCode?.toLowerCase().includes(term))
        : all;
    return { title: 'Courses', courses, q: query.q };
  }

  // ---- admin: create (declared before :id so "new" isn't parsed as an id) ----
  @Roles('ADMIN') @Get('courses/new')
  @Render('course-form')
  newForm() {
    return { title: 'New course', action: '/courses' };
  }

  @Roles('ADMIN') @Post('courses')
  async create(
      @Body() dto: CourseDto,
      @Req() req: Request,
      @Res() res: Response,
  ) {
    try {
      await this.acad(req, 'POST', '/courses', {
        courseName: dto.courseName,
        courseCode: dto.courseCode,
      });

      done(req, res, 'Course created.', '/courses');
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;

      return res.status(error.status >= 400 && error.status < 600
          ? error.status
          : 500).render('course-form', {
        title: 'New course',
        action: '/courses',
        course: {
          name: dto.courseName,
          courseCode: dto.courseCode,
        },
        error: error.message,
      });
    }
  }

  @Authenticated() @Get('courses/:id')
  @Render('course')
  async detail(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const course = await this.acad(req, 'GET', `/courses/${id}`);
    const faculty = req.session.user.role === 'ADMIN' ? await this.acad(req, 'GET', '/faculty') : [];
    return { title: course.name, course, faculty };
  }

  @Roles('ADMIN') @Get('courses/:id/edit')
  @Render('course-form')
  async editForm(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const course = await this.acad(req, 'GET', `/courses/${id}`);
    const statuses = COURSE_STATUSES.map((s) => ({ s, selected: s === course.status }));
    return { title: 'Edit course', action: `/courses/${id}/edit`, course, statuses };
  }

  @Roles('ADMIN') @Post('courses/:id/edit')
  async update(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() dto: UpdateCourseDto,
      @Req() req: Request,
      @Res() res: Response,
  ) {
    try {
      await this.acad(req, 'PUT', `/courses/${id}`, {
        courseName: dto.courseName,
        courseCode: dto.courseCode,
        status: dto.status,
      });

      done(req, res, 'Course updated.', `/courses/${id}`);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;

      const statuses = COURSE_STATUSES.map((s) => ({
        s,
        selected: s === dto.status,
      }));

      return res.status(error.status >= 400 && error.status < 600
          ? error.status
          : 500).render('course-form', {
        title: 'Edit course',
        action: `/courses/${id}/edit`,
        course: {
          name: dto.courseName,
          courseCode: dto.courseCode,
          status: dto.status,
        },
        statuses,
        error: error.message,
      });
    }
  }

  @Roles('ADMIN') @Post('courses/:id/delete')
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request, @Res() res: Response) {
    await this.acad(req, 'DELETE', `/courses/${id}`);
    done(req, res, 'Course deleted.', '/courses');
  }

  @Roles('ADMIN') @Post('courses/:id/faculty')
  async assignFaculty(
      @Param('id', ParseUUIDPipe) id: string, @Body() dto: FacultyIdDto,
      @Req() req: Request, @Res() res: Response,
  ) {
    await this.acad(req, 'PATCH', `/courses/${id}/faculty/${dto.facultyId}`);
    done(req, res, 'Professor assigned.', `/courses/${id}`);
  }

  // ---- professors / admins: students enrolled in a course + grading ----
  @Roles('FACULTY', 'ADMIN') @Get('courses/:id/enrollments')
  async courseEnrollments(
      @Req() req: Request,
      @Res() res: Response,
      @Param('id', ParseUUIDPipe) id: string,
  ) {
    try {
      const [course, rows] = await Promise.all([
        this.acad(req, 'GET', `/courses/${id}`),
        this.acad(req, 'GET', `/enrollments/courses/${id}`),
      ]);
      const enrollments = rows.map((e: any) => ({
        ...e,
        enrollmentId: e.enrollmentId ?? e.id,
        active: e.status === 'ACTIVE',
      }));
      return res.render('course-enrollments', {
        title: `Enrollments: ${course.name}`,
        course,
        enrollments,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status < 500 && error.status !== 401) {
        this.logs.write(
            error.status === 403 ? 'ACCESS_CONTROL' : 'GRADE',
            'FAILURE',
            req,
            error.message,
        );
        req.session.flash = { type: 'error', message: error.message };
        return res.redirect(this.safeBack(req, `/courses/${id}`));
      }
      throw error;
    }
  }

  // Only faculty can grade students; backend enforces class/enrollment ownership.
  // Backend ApiErrors propagate to AppExceptionFilter so LoggingInterceptor doesn't log a false SUCCESS.
  @Roles('FACULTY') @Post('grades/:enrollmentId')
  async setGrade(
      @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string, @Body() dto: GradeDto,
      @Req() req: Request, @Res() res: Response,
  ) {
    await this.acad(req, 'PUT', `/grades/${enrollmentId}`, { rawGrade: dto.rawGrade });
    this.logs.write('GRADE', 'SUCCESS', req, `enrollmentId=${enrollmentId} rawGrade=${dto.rawGrade}`);
    done(req, res, 'Grade saved.', `/courses/${dto.courseId}/enrollments`);
  }
}