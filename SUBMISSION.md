# Submission

Ajaia take-home: a lightweight collaborative document editor.

## Links

- **Live app:** https://ajaia-doc-editor-jet.vercel.app
- **Walkthrough video:** see `video-url.txt`
- **Source code:** this folder; also at https://github.com/sid3github/ajaia-doc-editor

## Demo accounts

| Name | Email | Password |
|---|---|---|
| Alice Chen | `alice+clerk_test@example.com` | `Ajaia-docs-2026!` |
| Ben Okafor | `ben+clerk_test@example.com` | `Ajaia-docs-2026!` |
| Priya Shah | `priya+clerk_test@example.com` | `Ajaia-docs-2026!` |

- **Sign-in:** the sign-in page has a one-click button for each account.
- **Verification code:** if Clerk asks for one, it's **424242**. These are Clerk test emails, so nothing is sent.
- **Existing demo data:** Alice's "Welcome to Ajaia Docs" is shared with Ben, who can edit. Her "Project brief" is shared with Priya, who can view.
- **Quick test:** a 60-second script is in the [README](README.md#try-it-in-60-seconds).

## Contents of the Drive folder

| Item | What it is |
|---|---|
| Source code | The full project folder (without `node_modules`): `src/`, `scripts/`, `drizzle/`, `tests/`, config |
| `README.md` | Overview, demo accounts, 60-second test script, local setup, scripts, tests, limitations |
| `docs/ARCHITECTURE.md` | Architecture note: priorities, data and access model, storage format, upload pipeline, tradeoffs |
| `docs/AI_WORKFLOW.md` | AI workflow note: tools, where AI helped, what I changed or rejected, how I verified |
| `SUBMISSION.md` | This file |
| `video-url.txt` | Link to the 3–5 minute walkthrough video |
| `samples/` | Files to try the importer with: `meeting-notes.md`, `plain-notes.txt`, `project-brief.docx` |

No screenshots are included because reviewing needs no extra setup: open the live URL and click a demo account.

## What works

- **Documents:** create, rename, edit, autosave and reopen, with bold, italic, underline, headings, bulleted and numbered lists, and links.
- **Import:** `.txt`, `.md` and `.docx` files (up to 2 MB) become new editable documents. They're converted in the browser, filtered through the editor schema, and checked again on the server.
- **Sharing:** by email as "Can edit" or "Can view", with role changes and revoke.
  - The dashboard shows "My documents" and "Shared with me".
  - Viewers get a read-only editor; only owners can share or delete.
  - The server enforces this: it refused direct calls that bypassed the UI.
- **Deployment:** persistence in Neon Postgres, live on Vercel, seeded reviewer accounts.
- **Quality:**
  - validation and readable errors on every action;
  - 79 Vitest unit tests;
  - a Playwright end-to-end test of the share flow that passes against the live URL.

## Deliberately cut

- Real-time co-editing and presence.
- Comments, version history and export.
- Images and tables in documents, and attachments.
- Custom sign-up and password reset flows; Clerk's defaults are used.

## Incomplete or rough

- Concurrent edits are last-write-wins, with no conflict warning.
- You can only share with someone who has signed in at least once.
- There's no client-side timeout on saves. If a request hangs at the network level, "Saving…" stays until the browser gives up.
- After a redeploy, an already-open tab can't save until it's reloaded.
- E2E tests run manually, not in CI.

## Next 2–4 hours

1. Real-time collaboration with Yjs (TipTap Collaboration plus Hocuspocus, y-websocket or Liveblocks) and presence avatars.
2. An optimistic-concurrency check on `updatedAt`, to warn instead of overwriting.
3. Version history: snapshot on save, with restore.
4. Export to Markdown and PDF.
5. A client-side save timeout, and a "reload to get the latest version" prompt when a deployment has changed.
6. Unit and e2e tests in CI.
