"use client";

import { useState, useTransition } from "react";
import { runExtraction } from "./actions";

export function ExtractButton({ id, retry }: { id: string; retry?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="flex items-center gap-3">
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() => start(async () => setError((await runExtraction(id)).error))}
      >
        {pending ? "Reading report… (scans can take a minute)" : retry ? "Try reading again" : "Read values from report"}
      </button>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  );
}
