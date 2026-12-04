"use client";

import { useActionState } from "react";
import { saveProfile } from "./actions";

type Initial = Record<
  "fullName" | "dateOfBirth" | "sex" | "heightCm" | "weightKg" | "conditions" | "medications" | "allergies",
  string
>;

export function ProfileForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  return (
    <form action={action} className="grid grid-cols-2 gap-4">
      <div className="col-span-2">
        <label className="label" htmlFor="fullName">Full name</label>
        <input id="fullName" name="fullName" defaultValue={initial.fullName} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="dateOfBirth">Date of birth</label>
        <input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={initial.dateOfBirth} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="sex">Sex (for reference ranges)</label>
        <select id="sex" name="sex" defaultValue={initial.sex} className="input">
          <option value="">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="heightCm">Height (cm)</label>
        <input id="heightCm" name="heightCm" inputMode="decimal" defaultValue={initial.heightCm} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="weightKg">Weight (kg)</label>
        <input id="weightKg" name="weightKg" inputMode="decimal" defaultValue={initial.weightKg} className="input" />
      </div>
      <div className="col-span-2">
        <label className="label" htmlFor="conditions">Conditions (one per line)</label>
        <textarea id="conditions" name="conditions" rows={3} defaultValue={initial.conditions} className="input" />
      </div>
      <div className="col-span-2">
        <label className="label" htmlFor="medications">Medications (one per line, e.g. &quot;Metformin - 500 mg twice daily&quot;)</label>
        <textarea id="medications" name="medications" rows={3} defaultValue={initial.medications} className="input" />
      </div>
      <div className="col-span-2">
        <label className="label" htmlFor="allergies">Allergies (one per line)</label>
        <textarea id="allergies" name="allergies" rows={2} defaultValue={initial.allergies} className="input" />
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <button disabled={pending} className="btn-primary">Save profile</button>
        {state?.ok && <span className="text-sm text-teal-700">Saved.</span>}
        {state?.error && <span className="text-sm text-red-600">{state.error}</span>}
      </div>
    </form>
  );
}
