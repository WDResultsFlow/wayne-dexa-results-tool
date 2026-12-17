import { cookies } from "next/headers";
import { currentTech, refuse } from "@/lib/auth";
import { logAccess } from "@/lib/store";
import { ADMIN_COOKIE, SESSION_COOKIE, sameOrigin } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return refuse(403, "Not allowed.");
  const tech = await currentTech();
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(ADMIN_COOKIE);
  if (tech) {
    try {
      await logAccess(tech, "signed out");
    } catch (e) {
      console.error("sign-out log failed", e);
    }
  }
  return Response.json({ ok: true });
}
