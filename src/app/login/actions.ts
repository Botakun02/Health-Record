"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, count } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { audit } from "@/lib/audit";

export type LoginState = { error?: string } | undefined;

const Creds = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(10, { error: "Use at least 10 characters." }),
});

async function startSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, await signSession(userId), sessionCookieOptions);
}

/** Creates the first account. Disabled once any user exists (single-user mode). */
export async function setup(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Creds.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const [{ n }] = await db.select({ n: count() }).from(users);
  if (n > 0) return { error: "An account already exists. Sign in instead." };
  const [user] = await db
    .insert(users)
    .values({ email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) })
    .returning({ id: users.id });
  await audit(user.id, "account.create");
  await startSession(user.id);
  redirect("/profile");
}

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = Creds.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Wrong email or password." };
  const user = await db.query.users.findFirst({ where: eq(users.email, parsed.data.email) });
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "Wrong email or password." };
  }
  await audit(user.id, "login");
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
