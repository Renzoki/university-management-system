import { Injectable } from '@nestjs/common';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

@Injectable()
export class ApiService {
  private base = {
    auth: process.env.AUTH_URL ?? 'http://localhost:8080',
    acad: process.env.ACADEMIC_URL ?? 'http://localhost:8081',
  };

  async call<T = any>(
    svc: 'auth' | 'acad',
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let res: Response;
    try {
      res = await fetch(this.base[svc] + path, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new ApiError(503, 'Service unavailable.');
    }

    const text = await res.text();
    if (!res.ok) {
      let msg = 'Request failed.';
      try {
        msg = JSON.parse(text).errorMessage ?? msg;
      } catch {}
      throw new ApiError(res.status, msg);
    }
    return (text ? JSON.parse(text) : undefined) as T;
  }

  /** Asks the authentication service whether the token (incl. token version) is still valid. */
  async validate(token: string): Promise<boolean> {
    try {
      await this.call('auth', 'GET', '/auth/validate', token);
      return true;
    } catch {
      return false; // fail securely
    }
  }
}
