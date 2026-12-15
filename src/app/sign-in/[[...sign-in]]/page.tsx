import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { SignInForm } from "@/components/auth/SignInForm";
import { BrandMark } from "@/components/shell/AppHeader";

export const metadata: Metadata = { title: "Sign in" };

/** Only same-site paths ("/documents/abc"), never "//evil.com" or absolute URLs. */
function safeRedirect(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/documents";
  }
  if (value === "/" || value.startsWith("/sign-in")) return "/documents";
  return value;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const redirectTo = safeRedirect((await searchParams).redirect_url);

  const { userId } = await auth();
  if (userId) redirect(redirectTo);

  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12 sm:items-center sm:py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="size-9" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-ink">Ajaia Docs</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Write, format and share documents with your team.
          </p>
        </div>
        <SignInForm redirectTo={redirectTo} />
      </div>
    </main>
  );
}
