import { timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { isAdmin, refuse } from "@/lib/auth";
import { listTechs, logAccess, saveTech } from "@/lib/store";
import { ADMIN_COOKIE, cookieOptions, makeToken, sameOrigin } from "@/lib/session";

function adminPasscodeOk(given: string): boolean {
  const want = process.env.ADMIN_PASSCODE || "";
  if (want.length < 12) return false; // no admin until a real passcode is set
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return refuse(403, "Not allowed.");
  let body: { action?: string; passcode?: string; name?: string; newPasscode?: string | null; active?: boolean };
  try {
    body = await req.json();
  } catch {
    return refuse(400, "Nothing was sent.");
  }
  try {
    if (body.action === "open") {
      if (!adminPasscodeOk(String(body.passcode || ""))) {
        await logAccess("admin", "admin sign-in refused");
        return refuse(401, "That passcode does not match.");
      }
      (await cookies()).set(ADMIN_COOKIE, makeToken("admin", "admin", 1), cookieOptions(1));
      await logAccess("admin", "admin signed in");
      return Response.json({ ok: true, techs: await listTechs() });
    }
    if (!(await isAdmin())) return refuse(401, "Signed out.");
    if (body.action === "list") return Response.json({ ok: true, techs: await listTechs() });
    if (body.action === "save") {
      const name = String(body.name || "");
      const pass = body.newPasscode ? String(body.newPasscode) : null;
      try {
        await saveTech(name, pass, body.active !== false);
      } catch (e) {
        return refuse(400, e instanceof Error ? e.message : "That could not be saved.");
      }
      await logAccess("admin", "technician saved", name + (pass ? ", new passcode" : "") + (body.active === false ? ", switched off" : ""));
      return Response.json({ ok: true, techs: await listTechs() });
    }
    return refuse(400, "Unknown request.");
  } catch (e) {
    console.error("admin failed", e);
    return refuse(500, "That did not work. Check the storage set-up.");
  }
}
