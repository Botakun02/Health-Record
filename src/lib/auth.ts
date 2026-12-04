import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "./session";

/** Returns the signed-in user's id or redirects to /login. Call in every page and action. */
export async function requireUserId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = await verifySession(token);
  if (!userId) redirect("/login");
  return userId;
}
