"use client";

import { useActionState } from "react";
import { uploadReport } from "./actions";

export function UploadForm() {
  const [state, action, pending] = useActionState(uploadReport, undefined);
  return (
    <form action={action} className="card grid grid-cols-2 gap-4">
      <div className="col-span-2">
        <label className="label" htmlFor="file">Report file (PDF, scan or photo as JPEG/PNG, CSV, Word, Excel; up to 20 MB)</label>
        <input
          id="file"
          name="file"
          type="file"
          required
          accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.txt,.csv,.json,.xml,.docx,.xlsx"
          className="text-sm"
        />
      </div>
      <div>
        <label className="label" htmlFor="title">Title (optional)</label>
        <input id="title" name="title" placeholder="e.g. Annual blood work" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="source">Lab or clinic (optional)</label>
        <input id="source" name="source" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="collectedOn">Sample date (optional, read from the report if blank)</label>
        <input id="collectedOn" name="collectedOn" type="date" className="input" />
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <button disabled={pending} className="btn-primary">{pending ? "Uploading…" : "Upload"}</button>
        {state?.error && <span className="text-sm text-red-600">{state.error}</span>}
      </div>
    </form>
  );
}
