# Ajaia Docs

A lightweight collaborative document editor, built for the Ajaia "AI-Native Full Stack Product Engineer" take-home in a 4–6 hour timebox. You can create, rename, edit and reopen rich-text documents, import `.txt` / `.md` / `.docx` files as new editable documents, and share a document with another user as an editor or a viewer. Everything is saved to Postgres, and the app runs on free tiers, so reviewers don't need to pay for or install anything.

- Architecture note: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- AI workflow note: [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md)
- Submission contents: [SUBMISSION.md](SUBMISSION.md)

## Live demo

**URL:** https://ajaia-doc-editor-jet.vercel.app

Sign in with one of the seeded accounts. The sign-in page has a one-click **Sign in as Alice / Ben / Priya** button for each, so you never need to type the password.

| Name | Email | Password |
|---|---|---|
| Alice Chen | `alice+clerk_test@example.com` | `Ajaia-docs-2026!` |
| Ben Okafor | `ben+clerk_test@example.com` | `Ajaia-docs-2026!` |
| Priya Shah | `priya+clerk_test@example.com` | `Ajaia-docs-2026!` |

These are public demo credentials. Clerk may ask for an email verification code on a new browser. The demo buttons enter **424242** for you; if you type the details yourself, enter 424242. The `+clerk_test` addresses are Clerk test emails, so no real email is sent.

**Demo data already there:** Alice owns "Welcome to Ajaia Docs", shared with Ben as **Can edit**. She also owns "Project brief", imported from `samples/project-brief.docx` during testing and shared with Priya as **Can view**.

### Try it in 60 seconds

1. Sign in as **Alice**. Click **New document**, give it a title, type a few lines, and try bold, italic, underline, a heading and bulleted and numbered lists. Use the toolbar, keyboard shortcuts, or Markdown shortcuts like `## ` and `1. `. The status under the title settles on "Saved".
2. Back on the dashboard, click **Import file** and pick [`samples/meeting-notes.md`](samples/meeting-notes.md). It opens as a new document with its headings, lists and links intact.
3. In that document, click **Share**, click Ben's demo email (or type it), choose **Can edit**, and click **Share**.
4. Open a private window and sign in as **Ben**. The document is under **Shared with me**, marked "Owned by Alice Chen". Edit it, then reload Alice's window to see the change.
5. Sign in as **Priya** and paste the document URL. She gets "Document not available: this document doesn't exist or you don't have access to it."
6. As Alice, switch Ben to **Can view** (or remove him) and reload Ben's window. The editor becomes read-only, or the document leaves his list.

## Features

What works end to end:

- **Documents:** create, rename (inline title), edit, autosave, reopen, and delete (owner only).
- **Formatting:**
  - bold, italic, underline;
  - headings (H1–H3), bulleted and numbered lists;
  - links (typed or pasted URLs link automatically);
  - blockquote, code block, horizontal rule, undo/redo;
  - standard keyboard shortcuts (Cmd/Ctrl+B, I, U, Z) and Markdown shortcuts.
- **Saving:** autosave runs shortly after you stop typing.
  - A status shows "Saving…", "Saved just now", "Unsaved changes" or "Couldn't save · Retry", with a retry button.
  - You're warned before leaving with unsaved changes.
  - Content is stored as TipTap JSON, so formatting round-trips exactly.
- **File import:** `.txt`, `.md` and `.docx` up to 2 MB become a new editable document (details below).
- **Sharing:**
  - The owner grants access by email as **Can edit** or **Can view**, and can change the role or revoke it.
  - Editors can edit and rename. Viewers get a read-only editor with a banner.
  - Only the owner can share or delete. Everyone with access can see who else has it.
- **Dashboard:** "My documents" and "Shared with me" (with the owner's name and your role), newest first.
- **Auth:** Clerk email and password, a custom sign-in page with one-click demo accounts, and every route except `/sign-in` protected.
- **Errors:**
  - Every server action returns a readable message instead of throwing.
  - Invalid input, missing access, and oversized or unsupported files each show a clear message next to the control.
  - Permissions are enforced on the server, not just hidden in the UI.

## Supported upload types

| Type | Extensions | Converted with |
|---|---|---|
| Plain text | `.txt` | Blank-line-separated blocks become paragraphs; single newlines become line breaks |
| Markdown | `.md`, `.markdown` | `marked` |
| Word | `.docx` | `mammoth` |

- **Max size:** 2 MB. Larger files and other types are rejected with a message before anything is saved.
- **Kept:** headings, paragraphs, bold, italic, underline, bulleted and numbered lists, links, blockquotes, code.
- **Dropped:** images, colours, fonts, comments, tracked changes, and any raw HTML or scripts. Tables are dropped too, but their text is kept as paragraphs.
- **How:** the file is converted to HTML in the browser, then parsed through the editor's own schema. Anything the editor doesn't support is dropped instead of stored. The server checks the result again (shape, size, and an allowlist of node and mark types) before saving.
- **Not supported:** the title comes from the file name. Old `.doc` files, PDFs and Google Docs links can't be imported; export them to `.docx` first.

## Local setup

You need Node 20+, a free [Clerk](https://clerk.com) account and a free [Neon](https://neon.tech) Postgres database.

```bash
git clone https://github.com/sid3github/ajaia-doc-editor.git
cd ajaia-doc-editor
npm install
cp .env.example .env.local
```

1. **Clerk:** create an application (development instance) with **Email** and **Password** sign-in enabled. Copy the publishable key and the secret key into `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`.
2. **Neon:** create a project (or add Neon from the Vercel Marketplace) and copy its connection string into `DATABASE_URL`.
3. Create the tables, seed the demo data, and start the app:

```bash
npm run db:migrate   # applies drizzle/0000_init.sql: users, documents, document_shares
npm run seed         # creates Alice, Ben and Priya in Clerk and the DB, plus a welcome document
npm run dev          # http://localhost:3000
```

- **Env files:** both `.env.local` and `.env.development.local` are read. `vercel env pull` writes the second one.
- **Re-running the seed is safe.** It updates existing demo users and resets their password instead of duplicating them. It only creates the welcome document if Alice has none.
- **Migrations run over Neon's HTTP driver** (`scripts/migrate.ts`), because `drizzle-kit push` needs a websocket connection. After changing `src/db/schema.ts`, run `npm run db:generate`, then `npm run db:migrate`.
- **DNS fallback:** `scripts/neon-local.ts` lets the scripts reach a brand-new Neon database through public DNS when your machine's DNS cache hasn't picked it up yet. The app itself doesn't use it.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end test of the share flow |
| `npm run db:generate` | Generate SQL migrations from the Drizzle schema |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run seed` | Create the demo users and the welcome document |

## Tests

```bash
npm test                                                                # unit tests
E2E_BASE_URL=http://localhost:3000 npm run test:e2e                     # e2e against a running local app
E2E_BASE_URL=https://ajaia-doc-editor-jet.vercel.app npm run test:e2e   # or against the deployment
```

- **Unit (Vitest), 79 tests in 4 files:**
  - `access.test.ts`: the permission rules (`resolveRole`, `canEdit`, `canManage`).
  - `validation.test.ts`: titles, emails, roles, document shape and the 1 MB limit.
  - `import.test.ts`: `.txt`, `.md` and `.docx` conversion to editor JSON, including the real `samples/project-brief.docx`, and that scripts, images and tables are dropped.
  - `schema-check.test.ts`: the server-side content allowlist, checked against what the real TipTap editor produces so the two can't drift apart.
- **End to end (Playwright in Chrome), 4 steps that pass against the live URL:**
  1. Alice creates, renames and formats a document (bold, a heading, a numbered list), and it all survives a reload.
  2. Alice shares it with Ben as an editor.
  3. Ben finds it under "Shared with me" with the owner and "Can edit", and can edit it.
  4. Priya can neither see it nor open its URL.
- **E2E requirements:** the test signs in with the seeded demo accounts, so run `npm run seed` first. It uses your installed Google Chrome (`channel: "chrome"`), so no browser download is needed.

## Project structure

```
src/
  app/
    sign-in/              custom sign-in with demo accounts
    (app)/documents/      dashboard, and /documents/[id] editor
    actions/              server actions: validate, call data layer, return ActionResult
  components/             auth/, dashboard/, editor/, import/, share/, shell/, ui/
  db/                     Drizzle schema and Neon client
  lib/
    access.ts             the permission model (pure, unit-tested)
    validation.ts         zod schemas and limits
    editor/extensions.ts  the one TipTap schema, shared by editor and import
    import/               file → editor JSON, plus the server-side content allowlist
  server/
    documents.ts          data layer; every function checks access itself
    auth.ts, errors.ts
  proxy.ts                route protection (Clerk)
drizzle/                  SQL migrations
scripts/                  migrate.ts, seed.ts, neon-local.ts
tests/unit/, tests/e2e/   Vitest and Playwright tests
samples/                  files to try the importer with
docs/                     architecture, AI workflow, video outline, portal submission text
```

## Known limitations

- **No real-time co-editing.** If two people edit the same document at once, the later save wins with no conflict warning. Reload to see someone else's changes.
- **No client-side save timeout.** If a request hangs at the network level, "Saving…" stays until the browser gives up. This happened once during testing, on a flaky connection.
- **Open tabs after a redeploy.** A tab opened before a new deployment can't save until it's reloaded, because Next.js server action IDs change between builds.
- **Sharing needs an account.** You can only share with someone who has signed in at least once; that's when their account row is created. An unknown email gets a clear message, not an invite.
- **Not built:** comments, version history, export, and images or tables in documents.
- **Import is one-way.** It drops what the editor can't represent (see above), and the title comes from the file name.
- **Clerk development instance.** It shows a small development badge and has usage limits. Sign-up and password reset are Clerk's defaults; the review flow is built around the seeded accounts.
- **Neon scales to zero.** On the free plan, the first request after a quiet spell takes a moment longer.
