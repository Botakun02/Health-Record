import Link from "next/link";
import { requireUserId } from "@/lib/auth";
import { logout } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUserId();
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3 text-sm">
          <span className="font-semibold">Health Record</span>
          <Link href="/" className="hover:underline">Overview</Link>
          <Link href="/reports" className="hover:underline">Reports</Link>
          <Link href="/profile" className="hover:underline">Profile</Link>
          <form action={logout} className="ml-auto">
            <button className="text-zinc-500 hover:underline">Sign out</button>
          </form>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
