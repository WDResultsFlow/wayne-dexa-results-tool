import { createHmac, timingSafeEqual } from "crypto";

export const SESSION_COOKIE = "wd_session";
export const ADMIN_COOKIE = "wd_admin";
export const SESSION_HOURS = 12;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  }
  return "local-development-only-secret-not-for-production";
}

function sign(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

export function makeToken(kind: "tech" | "admin", name: string, hours: number): string {
  const body = Buffer.from(
    JSON.stringify({ k: kind, n: name, exp: Date.now() + hours * 3600_000 })
  ).toString("base64url");
  return body + "." + sign(body);
}

export function readToken(token: string | undefined, kind: "tech" | "admin"): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const body = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    if (p.k !== kind || typeof p.n !== "string" || typeof p.exp !== "number") return null;
    if (Date.now() > p.exp) return null;
    return p.n;
  } catch {
    return null;
  }
}

export function cookieOptions(hours: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: hours * 3600,
  };
}

/** POSTs must come from this site's own pages. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
