# Walkthrough video outline (3–5 min)

Cues, not a script. Have two browser windows ready: a normal one for Alice and a private one for Ben. Keep `samples/meeting-notes.md` handy. Live URL: https://ajaia-doc-editor-jet.vercel.app

## 0:00–0:15 · Intro

- What it is: a lightweight Google Docs-style editor with sharing and file import.
- The stack in one breath: Next.js 16, TipTap, Clerk, Neon Postgres, on Vercel. All free tiers.

## 0:15–1:45 · Main user flow (1)

- **Sign-in page:** one-click demo accounts. Sign in as Alice.
- **Dashboard:** "My documents" and "Shared with me".
- **Create:** New document, then rename the title inline.
- **Format:** bold, italic, underline, H1/H2, bulleted and numbered lists. Show the Markdown shortcuts `## ` and `1. `.
- **Save:** point at the save status going from "Saving…" to "Saved". Reload, and everything is still there.
- **Import:** pick `samples/meeting-notes.md`. It opens as a new document with its headings and lists intact.
- **Share:** click Share, click Ben's chip, choose "Can edit". Show the error for an unknown email.
- **As Ben (private window):** open it from "Shared with me" and edit. Reload Alice's window to show the edit.
- **View-only:** switch Ben to "Can view". His editor becomes read-only, with a banner.
- **No access:** Priya pastes the URL and gets "Document not available".

## 1:45–2:15 · What works end to end (2)

- **Quick list:**
  - documents with autosave and formatting;
  - import (.txt, .md, .docx, up to 2 MB);
  - sharing with roles and revoke;
  - owned vs shared documents, persistence, the live deployment and the seeded accounts.
- **Tests:** 79 Vitest unit tests and the Playwright share flow passing against the live URL. Flash the green terminal.

## 2:15–2:45 · What I deprioritised (3)

- **Real-time co-editing:** that's a CRDT plus websocket job. I chose depth on sharing correctness and upload instead. Saves are last-write-wins today.
- **Also cut:** comments, version history, export, images and tables.
- **Next 2–4 hours:** Yjs collaboration, a conflict warning based on `updatedAt`, version history, a client-side save timeout.

## 2:45–3:45 · Key implementation decisions (4)

- **`src/lib/access.ts`:** the whole permission model is one pure function, with unit tests.
- **`src/server/documents.ts`:** every function takes the user id and checks the role, so there's no unchecked path. "Not found" and "no access" give the same message.
- **Storage:** TipTap JSON in a jsonb column. It's lossless and easy to validate; HTML would need sanitising and Markdown has no underline.
- **Import:** converted in the browser and run through the same editor schema. The server checks the result again against a plain-TypeScript allowlist.
- **Server actions:** they return an `ActionResult` instead of throwing, with zod on every input.
- **Supabase → Neon + Clerk:** Supabase's free-project limit. Neon scales to zero instead of pausing, so the link stays up.

## 3:45–4:30 · How AI supported the workflow (5)

- **Process:** Claude Code as the main agent, with a plan written and approved before any code. Seven parallel sub-agents built against a written contract (`docs/CONTRACT.md`). Live docs via Context7.
- **The best story, the bug from round 2:**
  - The AI-written end-to-end test only typed bold text, so it passed.
  - In the manual walkthrough, a document with a heading and a numbered list wouldn't save.
  - Vercel logs led to a first fix that was only partly right. Extending the end-to-end test proved it, and logging the rejection reason found the real cause: TipTap's JSON contains objects React can't send to a server action.
  - The fix sends a plain JSON copy, and the test now covers headings and lists.
  - The lesson: AI speeds things up, but verification has to come from outside the AI's own happy path.
- **Access probing:** as Priya, I called the server actions directly, bypassing the UI, and the server refused every one.
- **Where I overrode it:** the Supabase plan, `cacheComponents`, and diagnosing the full disk instead of retrying installs.

## 4:30–4:45 · Close

- Links are in SUBMISSION.md and the README. Thanks.
