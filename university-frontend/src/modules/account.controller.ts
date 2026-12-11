import { Body, Controller, Get, Post, Query, Render, Req, Res } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type { Request, Response } from 'express';
import { ApiError, ApiService } from '../common/api.service';
import { Authenticated, Public } from '../common/decorators';
import {
  ChangePasswordDto, LoginDto, QUESTION_LABELS, SecurityAnswersDto, ValidationFailure,
} from '../common/dto';
import { LogsService } from '../common/logs.service';
import { done } from '../common/util';

const NOTICES = new Map([
  ['pwchanged', 'Password changed. Please sign in again.'],
  ['expired', 'Your session has ended. Please sign in again.'],
  ['loggedout', 'You have been signed out.'],
]);
const fmt = (v?: string) => (v ? new Date(v).toUTCString() : undefined);

@Controller()
export class AccountController {
  constructor(private api: ApiService, private logs: LogsService) {}

  @Public() @Get('login')
  loginPage(@Req() req: Request, @Res() res: Response, @Query('notice') notice?: string) {
    if (req.session.token) return res.redirect('/');
    res.render('login', { title: 'Sign in', notice: NOTICES.get(notice) });
  }

  @Public() @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res() res: Response) {
    let r: any;
    try {
      r = await this.api.call('auth', 'POST', '/auth/login', undefined, dto);
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) {
        // One generic message for every authentication failure
        this.logs.write('AUTHENTICATION', 'FAILURE', req, `email=${dto.email}`);
        req.session.flash = { type: 'error', message: 'Invalid email and/or password.' };
        return res.redirect('/login');
      }
      throw e;
    }

    const p = JSON.parse(Buffer.from(r.accessToken.split('.')[1], 'base64url').toString());
    if (!['STUDENT', 'FACULTY', 'ADMIN'].includes(p.role)) throw new Error('Unknown role in token');

    await new Promise<void>((ok, no) => req.session.regenerate((e) => (e ? no(e) : ok()))); // anti session fixation
    req.session.csrf = randomBytes(32).toString('hex');
    req.session.token = r.accessToken;
    req.session.user = { id: p.sub, email: p.email, role: p.role };
    req.session.lastLogin = {
      at: fmt(r.lastLoginAt), ip: r.lastLoginIp, failedAt: fmt(r.lastFailedLoginAt), failedIp: r.lastFailedLoginIp,
    };
    this.logs.write('AUTHENTICATION', 'SUCCESS', req);

    await new Promise<void>((ok, no) => req.session.save((e) => (e ? no(e) : ok())));
    res.redirect('/');
  }

  @Public() @Post('logout')
  logout(@Req() req: Request, @Res() res: Response) {
    this.logs.write('LOGOUT', 'SUCCESS', req);
    if (!req.session) {
      res.clearCookie('connect.sid');
      return res.redirect('/login?notice=loggedout');
    }
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.redirect('/login?notice=loggedout');
    });
  }

  @Authenticated() @Get()
  @Render('home')
  home(@Req() req: Request) {
    const lastLogin = req.session.lastLogin;
    delete req.session.lastLogin;

    const user = req.session.user;
    const role = user?.role;

    return {
      title: 'Dashboard',
      user,
      lastLogin,

      roleLabel:
          role === 'ADMIN' ? 'Administrator' :
              role === 'FACULTY' ? 'Professor' :
                  role === 'STUDENT' ? 'Student' : 'Unknown',

      isStudent: role === 'STUDENT',
      isFaculty: role === 'FACULTY',
      isAdmin: role === 'ADMIN',
    };
  }

  // ---- change password (re-authentication + security questions if configured) ----
  @Authenticated() @Get('account/password')
  @Render('password')
  async passwordPage(@Req() req: Request) {
    const r = await this.api.call('auth', 'GET', '/auth/user-security-questions', req.session.token);
    const list: string[] = Array.isArray(r?.securityQuestions) ? r.securityQuestions : [];
    const securityQuestions = list.map((key, i) => ({
      i,
      n: i + 1,
      key,
      label: QUESTION_LABELS[key] ?? key,
    }));

    return {
      title: 'Change password',
      securityQuestions,
      hasSecurityQuestions: securityQuestions.length > 0,
    };
  }

  @Authenticated() @Post('account/password')
  async changePassword(@Body() dto: ChangePasswordDto, @Req() req: Request, @Res() res: Response) {
    if (dto.newPassword !== dto.confirmPassword) throw new ValidationFailure('New passwords do not match.');

    const securityAnswers = (dto.securityAnswers ?? []).map((a) => ({
      question: a.question,
      answer: a.answer,
    }));

    await this.api.call('auth', 'POST', '/auth/change-password', req.session.token, {
      currentPassword: dto.currentPassword,
      newPassword: dto.newPassword,
      securityAnswers,
    });
    // The auth service bumps the token version, so every existing token (incl. ours) is now invalid.
    this.logs.write('PASSWORD_CHANGE', 'SUCCESS', req);
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.redirect('/login?notice=pwchanged');
    });
  }

  // ---- security questions ----
  @Authenticated() @Get('account/security-questions')
  @Render('questions')
  async questionsPage(@Req() req: Request) {
    const r = await this.api.call('auth', 'GET', '/auth/security-questions', req.session.token);
    const questions = (r.securityQuestions as string[]).map((k) => ({ key: k, label: QUESTION_LABELS[k] ?? k }));
    return { title: 'Security questions', questions, slots: [0, 1, 2, 3, 4].map((i) => ({ i, n: i + 1, required: i < 3 })) };
  }

  @Authenticated() @Post('account/security-questions')
  async saveQuestions(@Body() dto: SecurityAnswersDto, @Req() req: Request, @Res() res: Response) {
    const list = dto.answers.map((a) => ({ question: a.question, answer: a.answer }));
    await this.api.call('auth', 'POST', '/auth/security-answers', req.session.token, {
      QuestionsAndAnswers: list,
      questionsAndAnswers: list,
    });
    done(req, res, 'Security answers saved.', '/');
  }
}