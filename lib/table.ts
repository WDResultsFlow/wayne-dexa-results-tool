/**
 * A "table" is a named tab of rows. Two homes for it:
 *  - Google Sheets, signed in one of two ways:
 *      keyless (preferred): Vercel proves who it is to Google and no key file exists anywhere.
 *        Needs GOOGLE_SHEET_ID, GCP_PROJECT_NUMBER, GCP_SERVICE_ACCOUNT_EMAIL,
 *        GCP_WORKLOAD_IDENTITY_POOL_ID and GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID.
 *      key file: GOOGLE_SHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON.
 *  - a local file under .data/ (development and tests only)
 * Everything above this file is the same for both, so the storage can later be
 * swapped for the back-end data core by writing one more Table.
 */
import { ExternalAccountClient, JWT, type AuthClient } from "google-auth-library";
import { getVercelOidcToken } from "@vercel/oidc";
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
  private base: string;
  private ready = new Map<string, Promise<void>>();

  constructor(private client: AuthClient, sheetId: string) {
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
  const e = process.env;
  const scopes = ["https://www.googleapis.com/auth/spreadsheets"];
  if (id && e.GCP_PROJECT_NUMBER && e.GCP_SERVICE_ACCOUNT_EMAIL && e.GCP_WORKLOAD_IDENTITY_POOL_ID && e.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID) {
    // Keyless: exchange Vercel's short-lived identity token for a short-lived Google token.
    const client = ExternalAccountClient.fromJSON({
      type: "external_account",
      audience: `//iam.googleapis.com/projects/${e.GCP_PROJECT_NUMBER}/locations/global/workloadIdentityPools/${e.GCP_WORKLOAD_IDENTITY_POOL_ID}/providers/${e.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID}`,
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      token_url: "https://sts.googleapis.com/v1/token",
      service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${e.GCP_SERVICE_ACCOUNT_EMAIL}:generateAccessToken`,
      subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
      scopes,
    });
    if (!client) throw new Error("Google sign-in could not be set up");
    cached = new SheetsTable(client, id);
  } else if (json && id) {
    const c = JSON.parse(json);
    cached = new SheetsTable(new JWT({ email: c.client_email, key: c.private_key, scopes }), id);
  }
  else if (process.env.NODE_ENV === "production" && process.env.WD_ALLOW_FILE_STORE !== "1") {
    throw new Error("Storage is not set up: GOOGLE_SHEET_ID and the Google sign-in settings are required");
  } else cached = new FileTable();
  return cached;
}
