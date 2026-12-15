import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { AppHeader } from "@/components/shell/AppHeader";
import { requireUser } from "@/server/auth";

/**
 * Shell for every signed-in page (/documents/**): header on top, the page
 * below at full width. Pages own their own max-width and padding.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  // Also makes sure this person has a `users` row, so others can share with them.
  const user = await requireUser();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader user={user} />
      <main className="flex flex-1 flex-col bg-canvas">{children}</main>
    </div>
  );
}
