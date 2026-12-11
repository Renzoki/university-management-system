import type { Request, Response } from 'express';

export function done(req: Request, res: Response, message: string, url: string) {
  req.session.flash = { type: 'success', message };
  res.redirect(url);
}
