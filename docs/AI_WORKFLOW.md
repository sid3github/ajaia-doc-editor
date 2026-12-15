# AI workflow

How I used AI on this assignment, what it was good for, where I overrode it, and how I checked its work.

## Tools used

- **Claude Code (Claude Opus)** as the main coding agent: planning, scaffolding, implementation, tests, deployment and docs. It also drove a browser for provisioning and manual testing.
- **Context7** (live documentation lookup) for current docs on Next.js 16, TipTap 3, Clerk 7, Supabase and Neon, instead of trusting the model's memory. All of these changed recently: Next 16 replaced `middleware.ts` with `proxy.ts` and turns on `cacheComponents` by default; TipTap 3's StarterKit now includes Underline and Link; Clerk 7 deprecated `createRouteMatcher`. Older patterns would have compiled but been wrong.
- **Dashboards:** Vercel, Neon (through the Vercel Marketplace) and Clerk for provisioning.

> **Sid:** add any other tools you used (for example ChatGPT, Cursor, v0). <!-- TODO: Sid to add personal notes -->

## Where AI materially sped things up

- **Plan before code.** Claude wrote a full plan (stack, data model, access model, routes, what to cut), and I approved it before any code was written. Most of the real decisions were made at this point, while changing them was cheap.
- **Checking the brief.** Claude compared the assignment portal text with the plan line by line and caught gaps I'd missed:
  - view-only sharing is a stretch goal, not core;
  - reviewers need to be able to run the app locally;
  - the portal has its own Markdown box, which needed its own write-up ([PORTAL_SUBMISSION.md](PORTAL_SUBMISSION.md)).
- **A parallel build against a written contract.** I wrote the shared foundation first (schema, types, validation, access rules, data layer).
  - Seven parallel sub-agents then built the app shell and auth, dashboard, editor, sharing, import, tests and docs.
  - All seven worked from one contract ([CONTRACT.md](CONTRACT.md)) fixing file ownership, component names and props, server-action signatures, and UI rules.
  - No agent edited another's files, so the pieces fit together on integration.
- **Boilerplate with judgment attached:** zod and Drizzle schemas, the seed and migration scripts, Playwright setup, and first drafts of these docs.

> **Sid:** add your rough time split (planning, building, testing, writing) and the moments AI saved the most time. <!-- TODO: Sid to add personal notes -->

## What I changed or rejected

- **Supabase → Neon + Clerk.** The first plan used Supabase. At provisioning, the org turned out to be at its free-project limit, and freeing a slot meant pausing a project I need. That was my call, so I switched to Neon (free, scales to zero instead of pausing) with Clerk for auth.
- **Row-level security → an explicit data layer.** The planned database policies became one server-side data layer where every function checks access, backed by a pure role function with unit tests.
- **Rejected `cacheComponents`.** It's on by default in Next 16. Auth-dependent pages plus a new caching model is a bad mix in a timebox, and a caching mistake here would show one user another user's documents.
- **Diagnosed environment problems instead of retrying blindly:**
  - **Full disk:** installs failed and files timed out because the disk had 155 MB free. Clearing the npm and uv package caches fixed it, after I approved it.
  - **iCloud:** the project was moved out of the iCloud-synced Documents folder.
  - **`drizzle-kit push`:** it needs a websocket connection, so it became plain SQL migrations over Neon's HTTP driver.
  - **Vercel:** the project was created without a framework preset, so I added `vercel.json`.
  - **DNS:** the brand-new Neon host hadn't reached the local DNS cache, so the setup scripts got a public-DNS fallback.
- **Kept me in the loop on risky steps.**
  - Accepting Neon's terms was asked explicitly.
  - API keys went from the Clerk dashboard to `.env.local` and Vercel without ever being printed.
  - A Clerk security setting (Device Trust) was left on. The sign-in page handles its verification step for demo accounts instead.
- **AI-written tests mirrored the happy path.** The first end-to-end test only typed bold text, so it passed while headings and numbered lists couldn't be saved. A manual walkthrough caught it (see below). The test now types a heading and a numbered list.

> **Sid:** add specific AI outputs you rejected or rewrote (UI choices, copy, code you didn't like) and why. <!-- TODO: Sid to add personal notes -->

## How I verified correctness, UX and reliability

- **Round 1, automated:**
  - typecheck and lint are clean;
  - 79 unit tests pass (access rules, validation, import including a real `.docx`, and the server-side content allowlist);
  - the production build succeeds;
  - the Playwright share-flow test passes against the live URL.
- **Round 2, manual walkthrough on the live URL** as Alice and as Priya: sign-in, the dashboard, formatting and shortcuts, autosave, the share dialog (including the unknown-email error), `.docx` import, and the view-only mode.
  - **It found a real bug:** saving any document with a heading or a numbered list failed with "This document contains content the editor can't save."
  - **First diagnosis, only partly right.** The Vercel logs pointed at the server-side schema check, since TipTap's modules are client-only in the Next.js server build. I replaced that check with a plain TypeScript allowlist, which was simpler anyway.
  - **The real cause.** The extended end-to-end test still failed, so I logged the rejection reason. TipTap's `getJSON()` output contains objects that aren't plain, and React sends those to server actions as opaque references the server can't read.
  - **Fix:** send a plain JSON copy from autosave and import. The end-to-end test now covers headings and lists.
- **Round 3, access and edge cases:**
  - **Direct server-action calls:** signed in as Priya, I called the actions with their ids, bypassing the UI.
    - Save as a viewer was refused.
    - Rename or delete on Alice's unshared document got "doesn't exist or you don't have access", the same message as for a missing id.
    - Share as a viewer was refused.
  - **Edge cases:** a bad document URL shows a calm "Document not available" page, and an unsupported `.pdf` upload gets a clear error. The dashboard and editor work at 390 px phone width.
  - **Flaky network:** one save hung at the network level (`net::ERR_TIMED_OUT`) and is now listed as a known limitation (no client-side timeout yet).
- **Reading the code myself:** the data layer (`src/server/documents.ts`) and the access function (`src/lib/access.ts`) are where a mistake would leak data, so they deserve a line-by-line human review.

> **Sid:** confirm you did that review, and note anything it changed. <!-- TODO: Sid to add personal notes -->
