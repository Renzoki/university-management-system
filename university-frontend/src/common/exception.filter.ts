import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError } from './api.service';
import {
  COURSE_STATUSES,
  QUESTION_LABELS,
  ValidationFailure,
} from './dto';
import { LogsService } from './logs.service';

const GENERIC = 'Something went wrong. Please try again later.';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Catch()
@Injectable()
export class AppExceptionFilter implements ExceptionFilter {
  constructor(private logs: LogsService) {}

  catch(ex: any, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    if (res.headersSent) return;

    const cleanPath = req.originalUrl.split('?')[0];
    let status = 500;
    let message = GENERIC;
    let modalOnOriginPage = false;

    if (ex instanceof ApiError) {
      status = ex.status;

      if (status < 500 && status !== 401) {
        message = ex.message;
      }

      // Show backend 4xx rejections (including 403/404 business-rule errors) in the modal on POST.
      modalOnOriginPage = status < 500 && status !== 401;
    } else if (ex instanceof ValidationFailure) {
      status = 400;
      message = ex.message;
      modalOnOriginPage = true;
    } else if (ex instanceof HttpException) {
      status = ex.getStatus();

      if (status === 400) {
        message = 'Invalid request.';
      }
    } else {
      console.error(ex);
    }

    // AccessGuard logs its own 401/403 HttpExceptions; always log backend ApiErrors and all other failures.
    if (ex instanceof ApiError) {
      if (status === 403) {
        this.logs.write('ACCESS_CONTROL', 'FAILURE', req, message);
      } else if (cleanPath.startsWith('/grades/') && status < 500) {
        this.logs.write('GRADE', 'FAILURE', req, message);
      } else if (status === 400) {
        this.logs.write('VALIDATION', 'FAILURE', req, message);
      } else if (status >= 500) {
        this.logs.write('SERVER_ERROR', 'FAILURE', req, String(status));
      } else {
        this.logs.write('REQUEST', 'FAILURE', req, message || String(status));
      }
    } else if (status !== 401 && status !== 403) {
      if (status === 400 || ex instanceof ValidationFailure) {
        this.logs.write('VALIDATION', 'FAILURE', req, message);
      } else if (status >= 500) {
        this.logs.write('SERVER_ERROR', 'FAILURE', req, String(status));
      } else {
        this.logs.write('REQUEST', 'FAILURE', req, String(status));
      }
    }

    // Authentication failure.
    if (status === 401) {
      const had = !!req.session?.token;

      if (req.session) {
        return req.session.destroy(() => {
          res.clearCookie('connect.sid');
          res.redirect(had ? '/login?notice=expired' : '/login');
        });
      }

      res.clearCookie('connect.sid');
      return res.redirect('/login');
    }

    // Login form validation failure -> stay on /login with generic error modal.
    if (
        ex instanceof ValidationFailure &&
        req.method === 'POST' &&
        cleanPath === '/login'
    ) {
      req.session.flash = { type: 'error', message: 'Invalid email and/or password.' };
      return res.redirect('/login');
    }

    // Security questions: never repopulate submitted answers.
    if (
        ex instanceof ValidationFailure &&
        req.method === 'POST' &&
        cleanPath === '/account/security-questions'
    ) {
      return res.status(400).render('questions', {
        title: 'Security questions',
        questions: Object.entries(QUESTION_LABELS).map(([key, label]) => ({
          key,
          label,
        })),
        slots: [0, 1, 2, 3, 4].map((i) => ({
          i,
          n: i + 1,
          required: i < 3,
        })),
        error: message,
      });
    }

    // Course creation validation.
    if (
        ex instanceof ValidationFailure &&
        req.method === 'POST' &&
        cleanPath === '/courses'
    ) {
      const body = req.body ?? {};

      return res.status(400).render('course-form', {
        title: 'New course',
        action: '/courses',
        course: {
          name: body.courseName,
          courseCode: body.courseCode,
        },
        error: message,
      });
    }

    // Course editing validation.
    if (ex instanceof ValidationFailure && req.method === 'POST') {
      const editMatch = cleanPath.match(/^\/courses\/([^/]+)\/edit$/);

      if (editMatch) {
        const body = req.body ?? {};

        const statuses = COURSE_STATUSES.map((s) => ({
          s,
          selected: s === body.status,
        }));

        return res.status(400).render('course-form', {
          title: 'Edit course',
          action: `/courses/${editMatch[1]}/edit`,
          course: {
            name: body.courseName,
            courseCode: body.courseCode,
            status: body.status,
          },
          statuses,
          error: message,
        });
      }
    }

    // Any other POST validation or API error: stay on the originating page and show the error modal.
    if (modalOnOriginPage && req.method === 'POST') {
      req.session.flash = { type: 'error', message };
      return res.redirect(this.resolveReturnUrl(req, cleanPath));
    }

    if (status === 403) {
      message = 'You do not have permission to access this resource.';
    }

    if (status === 404) {
      message = 'The page or resource you requested could not be found.';
    }

    return res.status(status).render('error', {
      title: 'Error',
      status,
      message,
    });
  }

  /**
   * Resolves the safest same-origin return URL so POST errors never redirect randomly to '/'.
   */
  private resolveReturnUrl(req: Request, cleanPath: string): string {
    try {
      const u = new URL(req.get('referer') ?? '');
      if (u.host === req.get('host') && u.pathname) {
        return u.pathname + u.search;
      }
    } catch {}

    if (cleanPath === '/account/password') return '/account/password';
    if (cleanPath === '/account/security-questions') return '/account/security-questions';

    const courseSub = cleanPath.match(/^\/courses\/([^/]+)\/(?:faculty|delete)$/);
    if (courseSub) return `/courses/${courseSub[1]}`;

    if (cleanPath.startsWith('/grades/')) {
      const courseId = req.body?.courseId;
      if (typeof courseId === 'string' && UUID_RE.test(courseId)) {
        return `/courses/${courseId}/enrollments`;
      }
      return '/courses';
    }

    const studentEnroll = cleanPath.match(/^\/students\/([^/]+)\/enrollments/);
    if (studentEnroll) return `/students/${studentEnroll[1]}/enrollments`;

    if (cleanPath.startsWith('/enrollments/self/') && cleanPath.endsWith('/drop')) return '/enrollments';
    if (cleanPath.startsWith('/enrollments/self/')) return '/courses';

    return '/';
  }
}