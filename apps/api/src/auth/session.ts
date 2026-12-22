import { SignJWT, jwtVerify } from "jose";
import { parseCookie, stringifySetCookie } from "cookie";
import type { Request, Response } from "express";
import type { Role } from "@fullfill/shared";

export const SESSION_COOKIE = "fullfill_session";
const SESSION_DAYS = 7;

export interface SessionUser {
  id: string;
  role: Role;
}

export interface SessionOptions {
  secret: string;
  secure: boolean;
}

const key = (secret: string) => new TextEncoder().encode(secret);

export async function startSession(res: Response, user: SessionUser, options: SessionOptions) {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key(options.secret));

  // httpOnly: page scripts can't read it. SameSite=Lax: other sites can't send it with their requests.
  res.append(
    "Set-Cookie",
    stringifySetCookie({
      name: SESSION_COOKIE,
      value: token,
      httpOnly: true,
      secure: options.secure,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    }),
  );
}

export function endSession(res: Response, options: SessionOptions) {
  res.append(
    "Set-Cookie",
    stringifySetCookie({
      name: SESSION_COOKIE,
      value: "",
      httpOnly: true,
      secure: options.secure,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    }),
  );
}

export async function readSession(req: Request, secret: string): Promise<SessionUser | null> {
  const token = parseCookie(req.headers.cookie ?? "")[SESSION_COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || (payload.role !== "mother" && payload.role !== "gifter")) return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null; // expired or tampered with: treat as logged out
  }
}
