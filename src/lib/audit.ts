import "server-only";
import { db } from "@/db";
import { auditLog } from "@/db/schema";

// Records actions only. Never put health values in here.
export async function audit(userId: string, action: string, targetId?: string) {
  await db.insert(auditLog).values({ userId, action, targetId });
}
