/**
 * Seeded reviewer accounts (also created by `npm run seed`).
 * The "+clerk_test" suffix makes Clerk's development instance accept the
 * fixed verification code 424242 if it ever asks for one. No real email is sent.
 * These are demo credentials and are intentionally public.
 */
export const DEMO_PASSWORD = "Ajaia-docs-2026!";
export const DEMO_VERIFICATION_CODE = "424242";

export const DEMO_ACCOUNTS = [
  { key: "alice", name: "Alice Chen", firstName: "Alice", lastName: "Chen", email: "alice+clerk_test@example.com" },
  { key: "ben", name: "Ben Okafor", firstName: "Ben", lastName: "Okafor", email: "ben+clerk_test@example.com" },
  { key: "priya", name: "Priya Shah", firstName: "Priya", lastName: "Shah", email: "priya+clerk_test@example.com" },
] as const;
