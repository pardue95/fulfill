import type { Request, Response } from "express";
import { readSession, type SessionOptions, type SessionUser } from "../auth/session.js";
import { unauthenticated } from "./errors.js";

export interface Context {
  user: SessionUser | null;
  ip: string;
  res: Response;
  session: SessionOptions;
}

export const buildContext =
  (session: SessionOptions) =>
  async ({ req, res }: { req: Request; res: Response }): Promise<Context> => ({
    user: await readSession(req, session.secret),
    ip: req.ip ?? "unknown",
    res,
    session,
  });

export function requireUser(ctx: Context): SessionUser {
  if (!ctx.user) throw unauthenticated();
  return ctx.user;
}
