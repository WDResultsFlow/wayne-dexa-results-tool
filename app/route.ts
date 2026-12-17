import { currentTech } from "@/lib/auth";
import { FLOW_HTML } from "@/lib/flow-html";

/** The results flow itself. Only a signed-in technician gets the page. */
export async function GET(req: Request) {
  const tech = await currentTech();
  if (!tech) {
    return new Response(null, { status: 303, headers: { Location: new URL("/login", req.url).pathname } });
  }
  const html = FLOW_HTML.replace('"__TECH__"', () => JSON.stringify(tech).replace(/</g, "\\u003c"));
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
