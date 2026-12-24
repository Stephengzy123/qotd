"use client";

import { useState } from "react";

export function LoginFields() {
  const [visible, setVisible] = useState(false);
  return <>
    <div>
      <label htmlFor="username">Username</label>
      <input id="username" name="username" placeholder="Enter your username" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
    </div>
    <div>
      <label htmlFor="password">Password</label>
      <div className="password-wrap">
        <input id="password" name="password" placeholder="Enter your password" type={visible ? "text" : "password"} autoComplete="current-password" required />
        <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
            {visible && <path d="M3 3l18 18"/>}
          </svg>
        </button>
      </div>
    </div>
  </>;
}
