import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const userId = await requireUserId();
  const p = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-2xl font-semibold">Profile</h1>
      <p className="mb-6 text-sm text-zinc-500">
        Age and sex are used to pick the right reference ranges. Conditions and medications give the analysis context.
      </p>
      <ProfileForm
        initial={{
          fullName: p?.fullName ?? "",
          dateOfBirth: p?.dateOfBirth ?? "",
          sex: p?.sex ?? "",
          heightCm: p?.heightCm ?? "",
          weightKg: p?.weightKg ?? "",
          conditions: (p?.conditions ?? []).join("\n"),
          medications: (p?.medications ?? []).map((m) => (m.dose ? `${m.name} - ${m.dose}` : m.name)).join("\n"),
          allergies: (p?.allergies ?? []).join("\n"),
        }}
      />
    </div>
  );
}
