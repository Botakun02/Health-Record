import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { loadFile } from "@/lib/storage";

// Streams the decrypted original back to its owner only.
export async function GET(_: Request, ctx: RouteContext<"/reports/[id]/file">) {
  const userId = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const r = await db.query.reports.findFirst({ where: and(eq(reports.id, id), eq(reports.userId, userId)) });
  if (!r?.fileKey) return new Response("Not found", { status: 404 });
  const data = await loadFile(r.fileKey);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": r.mimeType ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(r.fileName ?? "report")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
