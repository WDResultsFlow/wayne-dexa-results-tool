import { currentTech, refuse } from "@/lib/auth";
import { MRN_RE, logAccess, visitsFor } from "@/lib/store";
import { sameOrigin } from "@/lib/session";

/** Earlier visits for a record number. POST so the number never sits in an address. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return refuse(403, "Not allowed.");
  const tech = await currentTech();
  if (!tech) return refuse(401, "Signed out.");
  let body: { mrn?: unknown; except?: unknown };
  try {
    body = await req.json();
  } catch {
    return refuse(400, "Enter a record number.");
  }
  const mrn = String(body.mrn || "");
  if (!MRN_RE.test(mrn)) return refuse(400, "Enter a record number.");
  try {
    const visits = await visitsFor(mrn, String(body.except || ""));
    await logAccess(tech, "looked up record", String(visits.length) + " earlier");
    return Response.json({ ok: true, visits });
  } catch (e) {
    console.error("lookup failed", e);
    return refuse(500, "Earlier visits could not be checked.");
  }
}
