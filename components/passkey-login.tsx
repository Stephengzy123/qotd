"use client";

import { useSyncExternalStore, useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";

const subscribe = () => () => {};
const hasPasskeyAPI = () => "PublicKeyCredential" in window;

// One-tap sign-in with a passkey saved on this device. Falls back silently
// to the password form when the browser has no WebAuthn support.
export function PasskeyLogin() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const supported = useSyncExternalStore(subscribe, hasPasskeyAPI, () => false);
  if (!supported) return null;

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const options = await (await fetch("/api/passkeys/login", { cache: "no-store" })).json();
      const response = await startAuthentication({ optionsJSON: options });
      const verify = await fetch("/api/passkeys/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ response }) });
      const data = await verify.json();
      if (!verify.ok) throw new Error(data.error || "Passkey sign-in failed.");
      window.location.assign(data.redirect || "/");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      setError(name === "NotAllowedError" ? "Sign-in was cancelled." : err instanceof Error ? err.message : "Passkey sign-in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="passkey-login">
      <div className="or-rule">or</div>
      <button type="button" className="secondary passkey-button" onClick={signIn} disabled={busy} data-pending={busy || undefined}>
        {!busy && <svg width="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="9" cy="7" r="4"/><path d="M2 21v-2a6 6 0 0 1 6-6h2q2 0 3 1"/>
          <circle cx="18" cy="13" r="3"/><path d="M18 16v6m0-3h2"/>
        </svg>}
        {busy ? "Waiting for your passkey…" : "Sign in with passkey"}</button>
      {error && <p className="hint error-text" role="alert">{error}</p>}

    </div>
  );
}
