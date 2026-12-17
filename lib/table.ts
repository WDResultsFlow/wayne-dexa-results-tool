/**
 * A "table" is a named tab of rows. Two homes for it:
 *  - Google Sheets (when GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_SHEET_ID are set)
 *  - a local file under .data/ (development and tests only)
 * Everything above this file is the same for both, so the storage can later be
 * swapped for the back-end data core by writing one more Table.
 */
import { JWT } from "google-auth-library";
import { promises as fs } from "fs";
import path from "path";

export type Cell = string | number | boolean;

export interface Table {
  kind: string;
  ensure(tab: string, header: string[]): Promise<void>;
  readAll(tab: string): Promise<Cell[][]>; // without the header row
  append(tab: string, row: Cell[]): Promise<void>;
  update(tab: string, index: number, row: Cell[]): Promise<void>; // index into readAll()
}

class FileTable implements Table {
  kind = "local file";
  private file = path.join(process.env.WD_DATA_DIR || path.join(process.cwd(), ".data"), "store.json");
  private chain: Promise<unknown> = Promise.resolve();

  private async load(): Promise<Record<string, Cell[][]>> {
    try {
      return JSON.parse(await fs.readFile(this.file, "utf8"));
    } catch {
      return {};
    }
  }
  private async save(d: Record<string, Cell[][]>) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(d, null, 1));
  }
  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn);
    this.chain = next.catch(() => undefined);
    return next;
  }
  ensure(tab: string, header: string[]) {
    return this.lock(async () => {
      const d = await this.load();
      if (!d[tab]) {
        d[tab] = [header];
        await this.save(d);
      }
    });
  }
  async readAll(tab: string) {
    return this.lock(async () => ((await this.load())[tab] || []).slice(1));
  }
  append(tab: string, row: Cell[]) {
    return this.lock(async () => {
      const d = await this.load();
      (d[tab] = d[tab] || [[]]).push(row);
      await this.save(d);
    });
  }
  update(tab: string, index: number, row: Cell[]) {
    return this.lock(async () => {
      const d = await this.load();
      d[tab][index + 1] = row;
      await this.save(d);
    });
  }
}

class SheetsTable implements Table {
  kind = "Google Sheets";
  private client: JWT;
  private base: string;
  private ready = new Map<string, Promise<void>>();

  constructor(credentialsJson: string, sheetId: string) {
    const c = JSON.parse(credentialsJson);
    this.client = new JWT({
      email: c.client_email,
      key: c.private_key,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    this.base = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(sheetId);
  }

  private async call<T>(method: "GET" | "POST" | "PUT", url: string, data?: unknown): Promise<T> {
    const res = await this.client.request<T>({ url: this.base + url, method, data });
    return res.data;
  }
  private range(tab: string, a1: string) {
    return encodeURIComponent("'" + tab.replace(/'/g, "''") + "'!" + a1);
  }

  ensure(tab: string, header: string[]) {
    let p = this.ready.get(tab);
    if (!p) {
      p = (async () => {
        const meta = await this.call<{ sheets: { properties: { title: string } }[] }>(
          "GET",
          "?fields=sheets.properties.title"
        );
        if (!meta.sheets.some((s) => s.properties.title === tab)) {
          await this.call("POST", ":batchUpdate", {
            requests: [{ addSheet: { properties: { title: tab } } }],
          });
        }
        const first = await this.call<{ values?: Cell[][] }>("GET", "/values/" + this.range(tab, "1:1"));
        if (!first.values || !first.values.length) {
          await this.call("PUT", "/values/" + this.range(tab, "A1") + "?valueInputOption=RAW", {
            values: [header],
          });
        }
      })();
      this.ready.set(tab, p);
      p.catch(() => this.ready.delete(tab));
    }
    return p;
  }
  async readAll(tab: string) {
    const r = await this.call<{ values?: Cell[][] }>(
      "GET",
      "/values/" + this.range(tab, "A2:ZZ") + "?valueRenderOption=UNFORMATTED_VALUE"
    );
    return r.values || [];
  }
  async append(tab: string, row: Cell[]) {
    // RAW: nothing typed by a person is ever treated as a formula.
    await this.call(
      "POST",
      "/values/" + this.range(tab, "A1") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
      { values: [row] }
    );
  }
  async update(tab: string, index: number, row: Cell[]) {
    await this.call("PUT", "/values/" + this.range(tab, "A" + (index + 2)) + "?valueInputOption=RAW", {
      values: [row],
    });
  }
}

let cached: Table | null = null;

export function table(): Table {
  if (cached) return cached;
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const id = process.env.GOOGLE_SHEET_ID;
  if (json && id) cached = new SheetsTable(json, id);
  else if (process.env.NODE_ENV === "production" && process.env.WD_ALLOW_FILE_STORE !== "1") {
    throw new Error("Storage is not set up: GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_SHEET_ID are required");
  } else cached = new FileTable();
  return cached;
}
