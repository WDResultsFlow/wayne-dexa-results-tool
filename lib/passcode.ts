import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

export const MIN_PASSCODE = 6;

export function hashPasscode(passcode: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(passcode, salt, 32);
  return "s1$" + salt.toString("base64url") + "$" + key.toString("base64url");
}

export function checkPasscode(passcode: string, stored: string): boolean {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "s1") return false;
  const salt = Buffer.from(parts[1], "base64url");
  const want = Buffer.from(parts[2], "base64url");
  const got = scryptSync(passcode, salt, want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}
