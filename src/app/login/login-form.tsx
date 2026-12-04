"use client";

import { useActionState } from "react";
import { login, setup } from "./actions";

export function LoginForm({ mode }: { mode: "setup" | "login" }) {
  const [state, action, pending] = useActionState(mode === "setup" ? setup : login, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required placeholder="Email" className="input" />
      <input name="password" type="password" required placeholder="Password" className="input" />
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary">
        {mode === "setup" ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
