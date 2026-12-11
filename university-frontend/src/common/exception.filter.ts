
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

@Catch()
@Injectable()
export class AppExceptionFilter implements ExceptionFilter {
  constructor(private logs: LogsService) {}

  catch(ex: any, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    if (res.headersSent) return;

    let status = 500;
    let message = GENERIC;
    let flashable = false;

    if (ex instanceof ApiError) {
      status = ex.status;

      if (status < 500 && status !== 401) {
        message = ex.message;
      }

      flashable =
          status < 500 &&
          status !== 401 &&
          status !== 403 &&
          status !== 404;
    } else if (ex instanceof ValidationFailure) {
      status = 400;
      message = ex.message;
      flashable = false;
    } else if (ex instanceof HttpException) {
      status = ex.getStatus();

      if (status === 400) {
        message = 'Invalid request.';
      }
    } else {
      console.error(ex);
    }

    // AccessGuard handles 401 and 403 logging directly.
    if (status !== 401 && status !== 403) {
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

    // Security questions: never repopulate submitted answers.
    if (
        ex instanceof ValidationFailure &&
        req.method === 'POST' &&
        req.path === '/account/security-questions'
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
        req.path === '/courses'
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
      const editMatch = req.path.match(/^\/courses\/([^/]+)\/edit$/);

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

    if (flashable && req.method === 'POST') {
      req.session.flash = { type: 'error', message };
      return res.redirect(this.back(req));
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
   * Same-origin referer path only (no open redirects).
   */
  private back(req: Request): string {
    try {
      const u = new URL(req.get('referer') ?? '');

      if (u.host === req.get('host')) {
        return u.pathname + u.search;
      }
    } catch {}

    return '/';
  }
}
