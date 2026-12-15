# Ajaia Docs: collaborative document editor

A lightweight Google Docs-style editor: rich-text documents with autosave, `.txt` / `.md` / `.docx` import, and sharing by email with edit or view access. I built it in the 4–6 hour timebox and deployed it on free tiers, so there's nothing to pay for or install.

## Links

- **Live app:** https://ajaia-doc-editor-jet.vercel.app
- **Drive folder (code, docs, video link, samples):** [add Drive link]
- **Walkthrough video (3–5 min):** [add video link]
- **Repository:** https://github.com/sid3github/ajaia-doc-editor

## Demo accounts

The password for all three is `Ajaia-docs-2026!`. The sign-in page has a one-click "Sign in as …" button for each.

| Name | Email |
|---|---|
| Alice Chen | `alice+clerk_test@example.com` |
| Ben Okafor | `ben+clerk_test@example.com` |
| Priya Shah | `priya+clerk_test@example.com` |

If Clerk asks for a verification code, enter **424242**. These are Clerk test emails, so nothing is sent.

**Existing data:** Alice's "Welcome to Ajaia Docs" is shared with Ben (can edit), and her "Project brief" is shared with Priya (can view).

## Test sharing in 60 seconds

1. Sign in as **Alice**, click **New document**, then type and format some text (bold, a heading, a list). It saves automatically.
2. Click **Import file** and pick `samples/meeting-notes.md` from the Drive folder. It opens as a new formatted document.
3. Click **Share**, enter Ben's email (or click his chip) and choose **Can edit**.
4. In a private window, sign in as **Ben**. The document is under **Shared with me**. Edit it, then reload Alice's window to see the change.
5. Sign in as **Priya** and open the same URL. She sees "Document not available".
6. As Alice, switch Ben to **Can view** and his editor becomes read-only. Remove him and it leaves his list.

## Run locally

```bash
npm install
cp .env.example .env.local   # add Clerk keys + Neon DATABASE_URL (both free)
npm run db:migrate           # create tables
npm run seed                 # demo users + welcome document
npm run dev                  # http://localhost:3000   (tests: npm test, npm run test:e2e)
```

## What works end to end

- **Documents:** create, rename, edit and reopen, with autosave that shows its status and offers a retry.
- **Formatting:** bold, italic, underline, headings, bulleted and numbered lists, and links.
- **Import:** `.txt`, `.md` and `.docx` files up to 2 MB become new editable documents.
  - Files are converted in the browser and filtered through the editor's own schema; images, tables, colours and scripts are dropped.
  - The server checks the result again against an allowlist.
- **Sharing:** by email as **Can edit** or **Can view**, with role changes and revoke.
  - The dashboard separates "My documents" from "Shared with me".
  - Only the owner can share or delete.
  - The server enforces this: I bypassed the UI and called the server actions directly, and they were refused.
- **Deployment:** Neon Postgres persistence, live on Vercel, with seeded reviewer accounts.
- **Errors:** zod validation on every server action, and readable errors instead of crashes. "Not found" and "no access" look the same, so document ids can't be probed.
- **Tests:** 79 Vitest unit tests (access rules, validation, import, content allowlist) and a Playwright end-to-end test of the share flow, which passes against the live URL.

## Key decisions

- **Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind 4, TipTap 3, Clerk, Neon + Drizzle, Vercel.
- **Storage:** TipTap JSON in a `jsonb` column. Formatting round-trips exactly and it's easy to validate. HTML would need sanitising, and Markdown can't represent underline.
- **Access control:** one server-side data layer. Every function in it checks the caller's role through one pure, unit-tested function.
- **Neon instead of Supabase:** the Supabase org was at its free-project limit, and freeing a slot meant pausing a project that had to stay up. Neon scales to zero instead of pausing, so the review link stays live.

## Deliberately cut

- Real-time co-editing and presence (saves are last-write-wins).
- Comments, version history and export.
- Images, tables and attachments in documents.
- Custom sign-up and password reset (Clerk's defaults are used).

I spent the time on editing quality, sharing correctness, upload handling and a working deployment instead.

## Incomplete or rough

- Concurrent edits overwrite each other silently; there's no conflict warning yet.
- You can only share with someone who has signed in at least once. An unknown email gets a clear message, not an invite.
- There's no client-side save timeout. A request that hangs at the network level leaves "Saving…" until the browser gives up; this happened once on a flaky connection.
- After a redeploy, a tab that was already open can't save until it's reloaded.
- The end-to-end tests run manually, not in CI.

## Next 2–4 hours

1. Real-time collaboration with Yjs (TipTap Collaboration plus Hocuspocus or Liveblocks) and presence avatars.
2. An optimistic-concurrency check on `updatedAt`, to warn instead of overwriting.
3. Version history: snapshot on save, with restore.
4. Export to Markdown and PDF.
5. A client-side save timeout, a "reload for the latest version" prompt after a redeploy, and tests in CI.

## How I used AI

- **Main agent:** Claude Code. It wrote a plan that I reviewed and approved before any code was written.
- **Parallel build:** 7 sub-agents worked in parallel against a shared written contract with strict file ownership.
- **Current docs:** looked up live through Context7 for Next.js 16, TipTap 3, Clerk 7 and Neon, rather than relying on model memory.
- **Gap check:** the AI compared the assignment text against the plan and caught gaps (view-only sharing is a stretch goal, local-run instructions, this write-up).
- **Where I overrode it or changed course:**
  - Moved from Supabase with database-level permissions to Neon, Clerk and an explicit data layer.
  - Turned off Next 16's `cacheComponents`.
  - Diagnosed environment problems (a full disk, DNS, a missing framework preset) instead of retrying blindly.
- **Verification:** three rounds.
  1. Automated checks: typecheck, lint, unit tests, the production build, and the end-to-end test on the live URL.
  2. A manual browser walkthrough. It caught a real bug the AI-written test had missed: headings and numbered lists couldn't be saved, because TipTap's JSON contains objects that aren't plain JSON and the server can't read them.
  3. Access probing: calling server actions directly as a user without permission, plus edge cases.

Details are in `docs/AI_WORKFLOW.md` and `docs/ARCHITECTURE.md`.
