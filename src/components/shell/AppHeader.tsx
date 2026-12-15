"use client";

import { useState } from "react";
import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { Button } from "@/components/ui/Button";
import type { UserSummary } from "@/lib/types";

/** The product mark: a small accent sheet with two lines of text. */
export function BrandMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" className="fill-accent" />
      <path d="M7 9h10M7 13h10M7 17h6" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}

export function AppHeader({ user }: { user: UserSummary }) {
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      await signOut({ redirectUrl: "/sign-in" });
    } catch {
      setError("Couldn't sign out. Try again.");
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-line bg-surface">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/documents"
          className="flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight text-ink"
        >
          <BrandMark />
          <span>Ajaia Docs</span>
        </Link>

        <div className="flex min-w-0 items-center gap-3">
          {error ? (
            <p role="alert" className="sr-only text-xs text-danger sm:not-sr-only">
              {error}
            </p>
          ) : null}
          <div className="hidden min-w-0 text-right sm:block">
            <p className="truncate text-sm font-medium leading-tight text-ink">{user.name}</p>
            <p className="truncate text-xs leading-tight text-ink-faint">{user.email}</p>
          </div>
          <span
            title={`${user.name} (${user.email})`}
            aria-label={`Signed in as ${user.name}`}
            role="img"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
          >
            {initials(user.name)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onSignOut}
            disabled={signingOut}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>
    </header>
  );
}
