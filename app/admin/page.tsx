"use client";
import { useState } from "react";

type Tech = { name: string; active: boolean; hasPasscode: boolean; lockedUntil: string };

async function call(body: object) {
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok && j.ok, error: j.error as string | undefined, techs: j.techs as Tech[] | undefined };
}

export default function Admin() {
  const [open, setOpen] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [techs, setTechs] = useState<Tech[]>([]);
  const [name, setName] = useState("");
  const [newPass, setNewPass] = useState("");
  const [msg, setMsg] = useState("");

  async function run(body: object, done?: string) {
    setMsg("");
    const r = await call(body).catch(() => ({ ok: false, error: "No connection.", techs: undefined }));
    if (!r.ok) {
      setMsg(r.error || "That did not work.");
      return false;
    }
    if (r.techs) setTechs(r.techs);
    if (done) setMsg(done);
    return true;
  }

  if (!open) {
    return (
      <main className="card-page">
        <form
          className="card"
          autoComplete="off"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ action: "open", passcode })) {
              setOpen(true);
              setPasscode("");
            }
          }}
        >
          <h1>Technician sign-ins</h1>
          <p>For the physicians. Enter the admin passcode.</p>
          <label>
            Admin passcode
            <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoFocus required />
          </label>
          <button type="submit">Open</button>
          <div className="msg" role="alert">{msg}</div>
        </form>
      </main>
    );
  }

  return (
    <main className="card-page">
      <div className="card wide">
        <h1>Technician sign-ins</h1>
        <p>Add a technician or set a new passcode. Passcodes are stored scrambled and cannot be read back, so set a new one if one is forgotten.</p>
        <form
          className="row"
          autoComplete="off"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ action: "save", name, newPasscode: newPass, active: true }, "Saved.")) {
              setName("");
              setNewPass("");
            }
          }}
        >
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            New passcode (6 or more)
            <input value={newPass} onChange={(e) => setNewPass(e.target.value)} minLength={6} required />
          </label>
          <button type="submit">Save</button>
        </form>
        <div className="msg" role="alert">{msg}</div>
        <table>
          <thead>
            <tr><th>Technician</th><th>Sign-in</th><th></th></tr>
          </thead>
          <tbody>
            {techs.map((t) => (
              <tr key={t.name}>
                <td>{t.name}</td>
                <td>{t.active ? "On" : "Off"}</td>
                <td>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => run({ action: "save", name: t.name, newPasscode: null, active: !t.active }, "Saved.")}
                  >
                    {t.active ? "Switch off" : "Switch on"}
                  </button>
                </td>
              </tr>
            ))}
            {!techs.length && (<tr><td colSpan={3}>No technicians yet.</td></tr>)}
          </tbody>
        </table>
      </div>
    </main>
  );
}
