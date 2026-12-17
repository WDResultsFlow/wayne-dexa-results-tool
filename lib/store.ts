import { table, type Cell } from "./table";
import { checkPasscode, hashPasscode, MIN_PASSCODE } from "./passcode";

const TECHS = "Techs";
const ACCESS = "Access log";
const VISITS = "Visits";

const TECH_HEAD = ["name", "passcode_hash", "active", "failed_tries", "locked_until", "updated_at"];
const ACCESS_HEAD = ["time", "tech", "event", "detail"];

/** One row per visit. Numbers are what the technician typed from the scanner report. */
export const NUM_FIELDS = [
  "age", "weight", "bmi", "fat", "pct", "almi", "almiPct", "fatMass", "leanMass", "android", "gynoid", "vat",
] as const;
const VISIT_HEAD = [
  "visit_id", "record_number", "started_at", "saved_at", "tech", "rules_version", "outcome", "sex",
  ...NUM_FIELDS,
  "protein_goal_g", "actions", "next_step", "rescan_months", "handout", "level", "printed", "finished", "answers_json",
];

export const MAX_TRIES = 5;
export const LOCK_MINUTES = 15;
export const MRN_RE = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;

const now = () => new Date().toISOString();
const norm = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export async function logAccess(tech: string, event: string, detail = "") {
  const t = table();
  await t.ensure(ACCESS, ACCESS_HEAD);
  await t.append(ACCESS, [now(), tech, event, detail]);
}

export type Tech = { name: string; active: boolean; hasPasscode: boolean; lockedUntil: string };

async function techRows() {
  const t = table();
  await t.ensure(TECHS, TECH_HEAD);
  return { t, rows: await t.readAll(TECHS) };
}

export async function listTechs(): Promise<Tech[]> {
  const { rows } = await techRows();
  return rows
    .filter((r) => r[0])
    .map((r) => ({
      name: String(r[0]),
      active: String(r[2]).toUpperCase() !== "FALSE" && r[2] !== false,
      hasPasscode: !!r[1],
      lockedUntil: String(r[4] || ""),
    }));
}

/** Add a technician, change a passcode, or switch a sign-in on or off. */
export async function saveTech(name: string, passcode: string | null, active: boolean) {
  name = name.trim().replace(/\s+/g, " ");
  if (!name || name.length > 60) throw new Error("Enter the technician's name.");
  if (passcode !== null && passcode.length < MIN_PASSCODE) {
    throw new Error("The passcode needs at least " + MIN_PASSCODE + " characters.");
  }
  const { t, rows } = await techRows();
  const i = rows.findIndex((r) => norm(String(r[0] || "")) === norm(name));
  if (i < 0) {
    if (passcode === null) throw new Error("A new technician needs a passcode.");
    await t.append(TECHS, [name, hashPasscode(passcode), active, 0, "", now()]);
  } else {
    const r = rows[i];
    await t.update(TECHS, i, [
      String(r[0]),
      passcode === null ? String(r[1] || "") : hashPasscode(passcode),
      active,
      passcode === null ? Number(r[3]) || 0 : 0,
      passcode === null ? String(r[4] || "") : "",
      now(),
    ]);
  }
}

export type LoginResult = { ok: true; tech: string } | { ok: false; locked: boolean };

export async function login(name: string, passcode: string): Promise<LoginResult> {
  const { t, rows } = await techRows();
  const i = rows.findIndex((r) => norm(String(r[0] || "")) === norm(name));
  if (i < 0) {
    await logAccess("(unknown)", "sign-in refused", "unknown name");
    return { ok: false, locked: false };
  }
  const r = rows[i];
  const tech = String(r[0]);
  const active = String(r[2]).toUpperCase() !== "FALSE" && r[2] !== false;
  const lockedUntil = String(r[4] || "");
  if (lockedUntil && Date.parse(lockedUntil) > Date.now()) {
    await logAccess(tech, "sign-in refused", "locked");
    return { ok: false, locked: true };
  }
  if (active && checkPasscode(passcode, String(r[1] || ""))) {
    if (Number(r[3]) || lockedUntil) await t.update(TECHS, i, [tech, String(r[1]), true, 0, "", String(r[5] || "")]);
    await logAccess(tech, "signed in");
    return { ok: true, tech };
  }
  const tries = (Number(r[3]) || 0) + 1;
  const lock = tries >= MAX_TRIES;
  await t.update(TECHS, i, [
    tech, String(r[1] || ""), active, lock ? 0 : tries,
    lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : "", String(r[5] || ""),
  ]);
  await logAccess(tech, "sign-in refused", !active ? "sign-in switched off" : lock ? "wrong passcode, now locked" : "wrong passcode");
  return { ok: false, locked: lock };
}

export type VisitInput = {
  id: string;
  mrn: string;
  startedAt: string;
  rulesVersion: string;
  sex: string;
  fields: Record<string, string>;
  answers: Record<string, unknown>;
  rec: null | {
    outcome: string; level: number; actions: string[]; handout: string; next: string; months: number | string; protein: number | string;
  };
  printed: boolean;
  finished: boolean;
};

const num = (v: unknown): Cell => {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const n = Number(s);
  return Number.isFinite(n) ? n : s.slice(0, 40);
};

export function checkVisit(v: VisitInput): string | null {
  if (!v || typeof v !== "object") return "No visit was sent.";
  if (!/^[A-Za-z0-9-]{8,64}$/.test(String(v.id || ""))) return "The visit has no valid id.";
  if (!MRN_RE.test(String(v.mrn || ""))) return "The record number is missing or not valid.";
  if (JSON.stringify(v.answers || {}).length > 20_000) return "The answers are too large to save.";
  return null;
}

/** Saves a visit. Saving the same visit id again replaces its row, so there is one row per visit. */
export async function saveVisit(tech: string, v: VisitInput): Promise<"added" | "updated"> {
  const t = table();
  await t.ensure(VISITS, VISIT_HEAD);
  const rec = v.rec;
  const row: Cell[] = [
    v.id, String(v.mrn), String(v.startedAt || ""), now(), tech, String(v.rulesVersion || ""),
    rec ? rec.outcome : "not finished", v.sex === "m" ? "m" : "f",
    ...NUM_FIELDS.map((f) => num(v.fields ? v.fields[f] : "")),
    rec ? num(rec.protein) : "", rec ? (rec.actions || []).join(" ") : "", rec ? String(rec.next || "") : "",
    rec ? num(rec.months) : "", rec ? String(rec.handout || "") : "", rec ? num(rec.level) : "",
    !!v.printed, !!v.finished, JSON.stringify(v.answers || {}),
  ];
  const rows = await t.readAll(VISITS);
  const i = rows.findIndex((r) => r[0] === v.id);
  if (i < 0) {
    await t.append(VISITS, row);
    return "added";
  }
  if (String(rows[i][1]) !== String(v.mrn)) throw new Error("This visit id belongs to another record number.");
  row[2] = String(rows[i][2] || row[2]);
  await t.update(VISITS, i, row);
  return "updated";
}

export type PastVisit = { startedAt: string; outcome: string; fields: Record<string, Cell>; sex: string };

/** Earlier visits for one record number, newest first. */
export async function visitsFor(mrn: string, exceptId = ""): Promise<PastVisit[]> {
  const t = table();
  await t.ensure(VISITS, VISIT_HEAD);
  const rows = await t.readAll(VISITS);
  return rows
    .filter((r) => String(r[1]) === String(mrn) && r[0] !== exceptId)
    .map((r) => {
      const fields: Record<string, Cell> = {};
      NUM_FIELDS.forEach((f, k) => (fields[f] = r[8 + k] ?? ""));
      return { startedAt: String(r[2] || r[3] || ""), outcome: String(r[6] || ""), sex: String(r[7] || ""), fields };
    })
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}
