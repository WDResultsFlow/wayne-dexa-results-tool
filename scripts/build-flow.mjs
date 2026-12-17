// Builds lib/flow-html.ts from flow-src/screens.dc.html (the screens) and
// flow-src/wd-engine.js (the rules and screen logic). Run: npm run build:flow
import { readFileSync, writeFileSync } from "fs";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import path from "path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(path.join(root, "flow-src/screens.dc.html"), "utf8");
const engine = readFileSync(path.join(root, "flow-src/wd-engine.js"), "utf8");
const shell = readFileSync(path.join(root, "flow-src/shell.html"), "utf8");
const client = readFileSync(path.join(root, "flow-src/client.js"), "utf8");

const tpl = src.slice(src.indexOf("</helmet>") + 9, src.indexOf("</x-dc>")).trim();
const css = /<style>([\s\S]*?)<\/style>/.exec(src)[1];
const tones = /b < 30 \? '(#\w+)' : b < 35 \? '(#\w+)' : '(#\w+)'/.exec(src).slice(1, 4);

// The rules version changes whenever the rules part of the engine changes.
const marker = "/* Wayne DEXA results tool: shared prototype logic";
const cut = engine.indexOf(marker);
if (cut < 0) throw new Error("engine marker not found");
const rules = "r-" + createHash("sha256").update(engine.slice(0, cut)).digest("hex").slice(0, 10);

if (/<\/script/i.test(engine) || /<\/script/i.test(client)) throw new Error("script text would close its own tag");

const fill = (s, map) => s.replace(/__([A-Z]+)__/g, (m, k) => (k in map ? map[k]() : m));
const html = fill(shell, {
  CSS: () => css,
  TPL: () => tpl,
  ENGINE: () => engine,
  CLIENT: () => fill(client, { TONES: () => JSON.stringify(tones), RULES: () => JSON.stringify(rules) }),
});

writeFileSync(
  path.join(root, "lib/flow-html.ts"),
  "// Built by scripts/build-flow.mjs. Do not edit by hand.\n" +
    "export const RULES_VERSION = " + JSON.stringify(rules) + ";\n" +
    "export const FLOW_HTML: string = " + JSON.stringify(html) + ";\n"
);
console.log("flow built, rules version", rules, "size", html.length);
