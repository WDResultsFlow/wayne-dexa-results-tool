"use client";
import { useState } from "react";

export default function Login() {
  const [name, setName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, passcode }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        window.location.assign("/");
        return;
      }
      setMsg(j.error || "Sign-in did not work. Try again.");
    } catch {
      setMsg("No connection. Check the internet and try again.");
    }
    setBusy(false);
  }

  return (
    <main className="card-page">
      <form className="card" onSubmit={submit} autoComplete="off">
        <h1>Wayne DEXA results tool</h1>
        <p>Staff only. Sign in with your own name and passcode. Each sign-in is recorded.</p>
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoFocus required />
        </label>
        <label>
          Passcode
          <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="current-password" required />
        </label>
        <button type="submit" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
        <div className="msg" role="alert">{msg}</div>
      </form>
    </main>
  );
}
