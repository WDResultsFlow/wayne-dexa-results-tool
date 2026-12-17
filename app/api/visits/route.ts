import { currentTech, refuse } from "@/lib/auth";
import { checkVisit, logAccess, saveVisit, type VisitInput } from "@/lib/store";
import { sameOrigin } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return refuse(403, "Not allowed.");
  const tech = await currentTech();
  if (!tech) return refuse(401, "Signed out.");
  let v: VisitInput;
  try {
    v = await req.json();
  } catch {
    return refuse(400, "No visit was sent.");
  }
  const problem = checkVisit(v);
  if (problem) return refuse(400, problem);
  try {
    const how = await saveVisit(tech, v);
    if (how === "added") await logAccess(tech, "visit started", v.id);
    if (v.finished) await logAccess(tech, "visit finished", v.id);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("visit save failed", e);
    return refuse(500, "The visit could not be saved.");
  }
}
