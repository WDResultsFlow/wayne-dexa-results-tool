import { cookies } from "next/headers";
import { refuse } from "@/lib/auth";
import { login } from "@/lib/store";
import { SESSION_COOKIE, SESSION_HOURS, cookieOptions, makeToken, sameOrigin } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return refuse(403, "Not allowed.");
  let body: { name?: unknown; passcode?: unknown };
  try {
    body = await req.json();
  } catch {
    return refuse(400, "Enter your name and passcode.");
  }
  const name = String(body.name || "").trim();
  const passcode = String(body.passcode || "");
  if (!name || !passcode || name.length > 60 || passcode.length > 200) {
    return refuse(400, "Enter your name and passcode.");
  }
  try {
    const r = await login(name, passcode);
    if (!r.ok) {
      return refuse(
        401,
        r.locked
          ? "Too many wrong tries. This sign-in is locked for 15 minutes."
          : "That name and passcode do not match."
      );
    }
    (await cookies()).set(SESSION_COOKIE, makeToken("tech", r.tech, SESSION_HOURS), cookieOptions(SESSION_HOURS));
    return Response.json({ ok: true, tech: r.tech });
  } catch (e) {
    console.error("login failed", e);
    return refuse(500, "Sign-in is not working right now. Tell a physician.");
  }
}
