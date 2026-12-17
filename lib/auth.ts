import { cookies } from "next/headers";
import { ADMIN_COOKIE, SESSION_COOKIE, readToken } from "./session";

export async function currentTech(): Promise<string | null> {
  return readToken((await cookies()).get(SESSION_COOKIE)?.value, "tech");
}
export async function isAdmin(): Promise<boolean> {
  return readToken((await cookies()).get(ADMIN_COOKIE)?.value, "admin") === "admin";
}
export const refuse = (status: number, error: string) => Response.json({ ok: false, error }, { status });
