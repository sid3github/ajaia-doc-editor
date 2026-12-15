/**
 * Seeds the three demo accounts (in Clerk and in the database) and a welcome
 * document owned by Alice and shared with Ben, so sharing can be reviewed at once.
 * Safe to run repeatedly.
 *
 *   npm run seed
 */
import "./neon-local";
import { config } from "dotenv";
import { createClerkClient } from "@clerk/backend";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/demo-accounts";

config({ path: [".env.development.local", ".env.local"] });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See README → Local setup.`);
  return value;
}

const clerk = createClerkClient({ secretKey: requireEnv("CLERK_SECRET_KEY") });
const db = drizzle(neon(requireEnv("DATABASE_URL")), { schema });

const WELCOME_TITLE = "Welcome to Ajaia Docs";
const welcomeContent = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Welcome to Ajaia Docs" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This document is owned by " },
        { type: "text", marks: [{ type: "bold" }], text: "Alice" },
        { type: "text", text: " and shared with " },
        { type: "text", marks: [{ type: "bold" }], text: "Ben" },
        { type: "text", text: ", who can edit it. Priya can't see it." },
      ],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Things to try" }] },
    {
      type: "bulletList",
      content: [
        "Format text with bold, italic, underline, headings and lists",
        "Import a .txt, .md or .docx file from the dashboard",
        "Share a document with another demo account",
      ].map((text) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
    {
      type: "paragraph",
      content: [
        { type: "text", marks: [{ type: "italic" }], text: "Changes save automatically." },
      ],
    },
  ],
};

async function upsertClerkUser(account: (typeof DEMO_ACCOUNTS)[number]) {
  const { data } = await clerk.users.getUserList({ emailAddress: [account.email] });
  if (data[0]) {
    // Keep the documented password working even if someone changed it.
    await clerk.users.updateUser(data[0].id, { password: DEMO_PASSWORD, skipPasswordChecks: true });
    return data[0].id;
  }
  const user = await clerk.users.createUser({
    emailAddress: [account.email],
    password: DEMO_PASSWORD,
    firstName: account.firstName,
    lastName: account.lastName,
    skipPasswordChecks: true,
  });
  return user.id;
}

async function main() {
  const ids: Record<string, string> = {};
  for (const account of DEMO_ACCOUNTS) {
    const id = await upsertClerkUser(account);
    ids[account.key] = id;
    await db
      .insert(schema.users)
      .values({ id, email: account.email, name: account.name })
      .onConflictDoUpdate({ target: schema.users.id, set: { email: account.email, name: account.name } });
    console.log(`✓ ${account.name} <${account.email}>`);
  }

  const existing = await db
    .select({ id: schema.documents.id })
    .from(schema.documents)
    .where(eq(schema.documents.ownerId, ids.alice))
    .limit(1);

  if (existing.length === 0) {
    const [doc] = await db
      .insert(schema.documents)
      .values({ ownerId: ids.alice, title: WELCOME_TITLE, content: welcomeContent })
      .returning({ id: schema.documents.id });
    await db
      .insert(schema.documentShares)
      .values({ documentId: doc.id, userId: ids.ben, role: "editor" })
      .onConflictDoNothing();
    console.log(`✓ "${WELCOME_TITLE}" (Alice → shared with Ben)`);
  } else {
    console.log("• Alice already has documents; skipped the welcome document");
  }
  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
