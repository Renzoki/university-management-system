import 'express-session';

declare module 'express-session' {
  interface SessionData {
    token?: string;
    user?: { id: string; email: string; role: 'STUDENT' | 'FACULTY' | 'ADMIN' };
    csrf?: string;
    flash?: { type: 'success' | 'error'; message: string };
    lastLogin?: { at?: string; ip?: string; failedAt?: string; failedIp?: string };
  }
}
