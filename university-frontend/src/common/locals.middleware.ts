import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const ROLE_LABELS = {
  STUDENT: 'Student',
  FACULTY: 'Professor',
  ADMIN: 'Administrator',
};

@Injectable()
export class LocalsMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const cleanPath = req.originalUrl.split('?')[0];

    // Ignore missing favicon requests so they cannot race with session CSRF creation or pollute logs.
    if (cleanPath === '/favicon.ico') {
      return res.status(204).end();
    }

    // Prevent browser back/cache from serving forms with stale CSRF tokens.
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const s = req.session;
    const isReadMethod = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const createdCsrf = !s.csrf;

    if (createdCsrf) {
      s.csrf = randomBytes(32).toString('hex');
    }

    // Populate view locals first so error pages always keep user/nav context.
    res.locals.csrf = s.csrf;
    res.locals.flash = s.flash;
    delete s.flash;

    res.locals.user = s.user;
    res.locals.roleLabel = s.user ? ROLE_LABELS[s.user.role] : undefined;
    res.locals.isAdmin = s.user?.role === 'ADMIN';
    res.locals.isStudent = s.user?.role === 'STUDENT';
    res.locals.isFaculty = s.user?.role === 'FACULTY';

    if (!isReadMethod) {
      // Never trap logout behind a 403 on a stale/expired CSRF token; let AccountController destroy the session.
      if (cleanPath === '/logout') {
        return next();
      }

      const sent = req.body?._csrf;
      const valid =
          typeof sent === 'string' &&
          typeof s.csrf === 'string' &&
          sent.length === s.csrf.length &&
          timingSafeEqual(Buffer.from(sent), Buffer.from(s.csrf));

      if (!valid) {
        console.error('CSRF VALIDATION FAILED:', {
          method: req.method,
          path: cleanPath,
          hasSubmittedToken: typeof sent === 'string',
          hasSessionToken: typeof s.csrf === 'string',
          sessionId: req.sessionID,
        });
        throw new ForbiddenException();
      }

      return next();
    }

    // Persist newly generated CSRF tokens before async guards (AccessGuard) run.
    if (createdCsrf) {
      return s.save((err) => {
        if (err) return next(err);
        next();
      });
    }

    next();
  }
}