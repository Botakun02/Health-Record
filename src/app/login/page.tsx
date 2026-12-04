import { connection } from "next/server";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  await connection();
  const [{ n }] = await db.select({ n: count() }).from(users);
  const isSetup = n === 0;
  return (
    <main className="mx-auto mt-24 w-full max-w-sm px-4">
      <h1 className="mb-1 text-2xl font-semibold">Health Record</h1>
      <p className="mb-6 text-sm text-zinc-500">
        {isSetup ? "Create your account to get started." : "Sign in to your records."}
      </p>
      <LoginForm mode={isSetup ? "setup" : "login"} />
    </main>
  );
}
