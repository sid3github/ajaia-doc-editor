"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useSignIn } from "@clerk/nextjs";
import { Button } from "@/components/ui/Button";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, DEMO_VERIFICATION_CODE } from "@/lib/demo-accounts";

type DemoKey = (typeof DEMO_ACCOUNTS)[number]["key"];
/** What is currently in flight: the form, a demo button, the code form, or a resend. */
type Pending = null | "form" | DemoKey | "verify" | "resend";

/** Friendlier copy for the Clerk error codes people actually hit here. */
const FRIENDLY: Record<string, string> = {
  form_password_incorrect: "That password isn't right. Check it and try again.",
  form_identifier_not_found: "We couldn't find an account with that email.",
  form_param_format_invalid: "Enter a valid email address.",
  form_param_nil: "Fill in both your email and password.",
  form_code_incorrect: "That code isn't right. Check it and try again.",
  verification_expired: "That code has expired. Send a new one.",
  verification_failed: "Too many attempts with that code. Send a new one.",
  too_many_requests: "Too many attempts. Wait a moment and try again.",
  user_locked: "This account is temporarily locked after too many attempts.",
  strategy_for_user_invalid: "This account doesn't use a password to sign in.",
  session_exists: "You're already signed in.",
};

type ClerkishError = {
  code?: string;
  message?: string;
  longMessage?: string;
  errors?: Array<{ code?: string; message?: string; longMessage?: string }>;
};

function readableError(error: unknown): string {
  const e = (error ?? {}) as ClerkishError;
  const first = e.errors?.[0] ?? e;
  if (first.code && FRIENDLY[first.code]) return FRIENDLY[first.code];
  return first.longMessage || first.message || "Something went wrong. Please try again.";
}

export function SignInForm({ redirectTo = "/documents" }: { redirectTo?: string }) {
  const { signIn } = useSignIn();
  const { isLoaded } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"credentials" | "verify">("credentials");
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  /** Where the current error belongs, so it shows next to the control that caused it. */
  const [errorAt, setErrorAt] = useState<"form" | "demo" | "verify">("form");
  const [demoEmail, setDemoEmail] = useState<string | null>(null);

  /** Set once we start navigating away, so buttons stay in their pending state. */
  const leaving = useRef(false);
  const busy = pending !== null || !isLoaded;
  /** `signIn` is a live object that changes during each await; read it fresh. */
  const status = (): string => signIn.status;

  function settle() {
    if (!leaving.current) setPending(null);
  }

  function fail(at: "form" | "demo" | "verify", err: unknown) {
    setErrorAt(at);
    setError(readableError(err));
  }

  /** Turns a completed sign-in into the active session and leaves the page. */
  async function finish(at: "form" | "demo" | "verify") {
    let blocked = false;
    const { error: finalizeError } = await signIn.finalize({
      navigate: async ({ session, decorateUrl }) => {
        if (session?.currentTask) {
          blocked = true;
          return;
        }
        leaving.current = true;
        const url = decorateUrl(redirectTo);
        if (url.startsWith("http")) window.location.href = url;
        else router.push(url);
      },
    });
    if (finalizeError) return fail(at, finalizeError);
    if (blocked) {
      setErrorAt(at);
      setError("Your account needs extra setup that this app doesn't support yet.");
    }
  }

  /** Runs after a successful password step: finish, ask for a code, or explain why not. */
  async function afterPassword(at: "form" | "demo", isDemo: boolean) {
    if (status() === "complete") {
      await finish(at);
      return;
    }

    if (status() === "needs_client_trust") {
      // New device: Clerk wants an emailed code before it trusts this browser.
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) return fail(at, sendError);

      if (isDemo) {
        // Demo inboxes use Clerk's test suffix, which accepts a fixed code.
        const { error: verifyError } = await signIn.mfa.verifyEmailCode({
          code: DEMO_VERIFICATION_CODE,
        });
        if (!verifyError && status() === "complete") {
          await finish(at);
          return;
        }
        // Fall back to the code screen, pre-filled, so the reviewer can retry.
        setCode(DEMO_VERIFICATION_CODE);
        setStep("verify");
        if (verifyError) fail("verify", verifyError);
        return;
      }

      setCode("");
      setStep("verify");
      return;
    }

    if (status() === "needs_second_factor") {
      setErrorAt(at);
      setError("This account uses two-step verification, which this demo doesn't support.");
      return;
    }

    setErrorAt(at);
    setError("We couldn't finish signing you in. Please try again.");
  }

  async function signInWith(
    emailAddress: string,
    pass: string,
    source: "form" | DemoKey,
  ) {
    const at = source === "form" ? "form" : "demo";
    const isDemo = source !== "form" || DEMO_ACCOUNTS.some((a) => a.email === emailAddress.toLowerCase());
    setPending(source);
    setError(null);
    setDemoEmail(isDemo ? emailAddress : null);
    try {
      const { error: passwordError } = await signIn.password({ emailAddress, password: pass });
      if (passwordError) return fail(at, passwordError);
      await afterPassword(at, isDemo);
    } catch (err) {
      fail(at, err);
    } finally {
      settle();
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !password) {
      setErrorAt("form");
      setError("Fill in both your email and password.");
      return;
    }
    await signInWith(trimmed, password, "form");
  }

  async function onVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = code.trim();
    if (!value) {
      setErrorAt("verify");
      setError("Enter the code from your email.");
      return;
    }
    setPending("verify");
    setError(null);
    try {
      const { error: verifyError } = await signIn.mfa.verifyEmailCode({ code: value });
      if (verifyError) return fail("verify", verifyError);
      if (status() === "complete") await finish("verify");
      else fail("verify", null);
    } catch (err) {
      fail("verify", err);
    } finally {
      settle();
    }
  }

  async function onResend() {
    setPending("resend");
    setError(null);
    try {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) fail("verify", sendError);
    } catch (err) {
      fail("verify", err);
    } finally {
      settle();
    }
  }

  async function startOver() {
    await signIn.reset();
    setStep("credentials");
    setCode("");
    setError(null);
    setDemoEmail(null);
  }

  const errorBox = (at: "form" | "demo" | "verify", id: string) =>
    error && errorAt === at ? (
      <p id={id} role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
        {error}
      </p>
    ) : null;

  const inputClass =
    "h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60";

  if (step === "verify") {
    return (
      <section className="rounded-lg border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-base font-semibold text-ink">Check your email</h2>
        <p className="mt-1 text-sm text-ink-muted">
          We sent a verification code to{" "}
          <span className="font-medium text-ink">{demoEmail ?? email.trim()}</span>.
        </p>
        {demoEmail ? (
          <p className="mt-3 rounded-md bg-accent-soft px-3 py-2 text-sm text-ink">
            Demo accounts use the test code{" "}
            <span className="font-mono font-medium">{DEMO_VERIFICATION_CODE}</span>.
          </p>
        ) : null}

        <form onSubmit={onVerify} className="mt-5 space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="code" className="block text-sm font-medium text-ink">
              Verification code
            </label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
              aria-invalid={errorAt === "verify" && !!error}
              aria-describedby={errorAt === "verify" && error ? "verify-error" : undefined}
              className={`${inputClass} font-mono tracking-[0.3em]`}
            />
          </div>
          {errorBox("verify", "verify-error")}
          <Button type="submit" variant="primary" className="h-10 w-full" disabled={busy}>
            {pending === "verify" ? "Verifying…" : "Verify and continue"}
          </Button>
        </form>

        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          <Button variant="ghost" size="sm" onClick={startOver} disabled={busy}>
            Use a different account
          </Button>
          <Button variant="ghost" size="sm" onClick={onResend} disabled={busy}>
            {pending === "resend" ? "Sending…" : "Send a new code"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-base font-semibold text-ink">Sign in</h2>
        <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              aria-invalid={errorAt === "form" && !!error}
              aria-describedby={errorAt === "form" && error ? "form-error" : undefined}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-ink">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={busy}
              aria-invalid={errorAt === "form" && !!error}
              aria-describedby={errorAt === "form" && error ? "form-error" : undefined}
              className={inputClass}
            />
          </div>
          {errorBox("form", "form-error")}
          <Button type="submit" variant="primary" className="h-10 w-full" disabled={busy}>
            {pending === "form" ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </section>

      <section aria-labelledby="demo-heading" className="rounded-lg border border-line bg-surface p-6">
        <h2 id="demo-heading" className="text-sm font-semibold text-ink">
          Demo accounts
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Sign in as one person, share a document, then switch to another to see it arrive.
          Shared password:{" "}
          <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[13px] text-ink">
            {DEMO_PASSWORD}
          </code>
        </p>

        <ul className="mt-4 divide-y divide-line">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
              >
                {account.firstName[0]}
                {account.lastName[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{account.name}</p>
                <p className="break-all text-xs text-ink-faint">{account.email}</p>
              </div>
              <Button
                size="sm"
                onClick={() => signInWith(account.email, DEMO_PASSWORD, account.key)}
                disabled={busy}
              >
                {pending === account.key ? "Signing in…" : `Sign in as ${account.firstName}`}
              </Button>
            </li>
          ))}
        </ul>
        {error && errorAt === "demo" ? <div className="mt-4">{errorBox("demo", "demo-error")}</div> : null}
      </section>
    </div>
  );
}
