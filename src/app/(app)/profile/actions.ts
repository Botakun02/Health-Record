"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { requireUserId } from "@/lib/auth";
import { audit } from "@/lib/audit";

export type ProfileState = { ok?: boolean; error?: string } | undefined;

const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const optNum = z.preprocess((v) => (v === "" ? null : v), z.coerce.number().positive().nullable());

const Profile = z.object({
  fullName: z.string().trim().max(200),
  dateOfBirth: z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable()),
  sex: z.enum(["", "female", "male", "other"]),
  heightCm: optNum,
  weightKg: optNum,
  conditions: z.string().transform(lines),
  medications: z.string().transform((s) =>
    lines(s).map((l) => {
      const [name, ...dose] = l.split(/\s+-\s+/);
      return { name, dose: dose.join(" - ") || undefined };
    }),
  ),
  allergies: z.string().transform(lines),
});

export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const userId = await requireUserId();
  const parsed = Profile.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const values = {
    fullName: d.fullName || null,
    dateOfBirth: d.dateOfBirth,
    sex: d.sex || null,
    heightCm: d.heightCm?.toString() ?? null,
    weightKg: d.weightKg?.toString() ?? null,
    conditions: d.conditions,
    medications: d.medications,
    allergies: d.allergies,
    updatedAt: new Date(),
  };
  await db.insert(profiles).values({ userId, ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });
  await audit(userId, "profile.update");
  revalidatePath("/profile");
  return { ok: true };
}
