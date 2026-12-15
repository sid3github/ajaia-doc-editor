# Architecture

## Goals and priorities

The brief asks for a lot in 4–6 hours, so I went deep on the core loop and cut everything around it:

1. **Editing quality:** a real rich-text editor with a lossless storage format.
2. **Sharing correctness:** one place decides who can do what, it's tested on its own, and no caller can skip it.
3. **Persistence:** autosave that tells you its state and recovers from failure.
4. **Deployability:** a live URL with no setup and no cost, plus seeded accounts for testing sharing.

Real-time co-editing was the obvious stretch, and I left it out on purpose. Done properly it needs a CRDT and a websocket provider, which would have eaten the timebox and left sharing and upload shallow.

## System overview

```mermaid
flowchart LR
  B["Browser<br/>React 19 + TipTap 3<br/>file import (marked, mammoth)"]
  subgraph V["Vercel (Next.js 16 App Router)"]
    P["proxy.ts<br/>Clerk route protection"]
    SC["Server components<br/>(dashboard, editor page)"]
    SA["Server actions<br/>zod + content allowlist → ActionResult"]
    DL["Data layer<br/>src/server/documents.ts"]
    AC["access.ts<br/>resolveRole / canEdit / canManage"]
  end
  C[("Clerk<br/>auth + sessions")]
  N[("Neon Postgres<br/>Drizzle, HTTP driver")]

  B -- "pages" --> P --> SC
  B -- "save / rename / share / import" --> SA
  SC --> DL
  SA --> DL
  DL --> AC
  DL --> N
  P -. session .-> C
  SA -. "requireUser()" .-> C
```

Reads go through server components, and every write is a server action. There's no public REST API, so the only way to reach data is through the data layer.

## Data model

| Table | Key columns | Why |
|---|---|---|
| `users` | `id` (Clerk user id, PK), `email` (unique), `name` | Sharing is by email, so we need a lookup we control. The Clerk id is the key, so auth and data share one identity. A row is created on first sign-in and by the seed script. |
| `documents` | `id` (uuid), `owner_id` → users, `title`, `content` (jsonb), timestamps | One owner per document. Indexed on `(owner_id, updated_at)` for the dashboard. |
| `document_shares` | `document_id`, `user_id` (composite PK), `role` (`editor` / `viewer`) | One row per grant, so re-sharing is an upsert that changes the role. Indexed on `user_id` for "Shared with me". Cascades on delete. |

The owner is a column, not a share row. A document can never lose its owner, and the owner can never be revoked.

## Access model

- **The rule:** `resolveRole(ownerId, userId, shareRole)` is the whole permission model.
  - The owner gets "owner".
  - Anyone else gets the role on their share row, or no access.
  - `canEdit` means owner or editor; `canManage` (share, revoke, delete) means owner only.
  - These are pure functions with unit tests.
- **One checked path:** every function in `src/server/documents.ts` takes the acting user's id and checks the role itself before reading or writing. A server action can't forget the check, because there's no unchecked function to call.
- **No id probing:** "not found" and "no access" return the same message.
- **Verified against the live site:** signed in as a viewer, I called the server actions directly with their ids, bypassing the UI.
  - Save was refused with "view-only access".
  - Rename and delete on an unshared document got "doesn't exist or you don't have access".
  - Share was refused with "only the owner".
- **Why not Postgres row-level security:** the original plan was Supabase with RLS. After the switch to Neon and Clerk (see Deployment), an explicit data layer was easier to read and test.

## Editor and storage format

The editor is TipTap 3 with StarterKit: bold, italic, underline, headings H1–H3, lists, links, blockquote, code and history. The extension list lives in one file, `src/lib/editor/extensions.ts`, which both the editor and the importer use.

Content is stored as **TipTap JSON** in a `jsonb` column:

- **Not HTML:** HTML would need sanitising on every read and write.
- **Not Markdown:** Markdown has no underline, so formatting would be lost on a round trip.
- **Why JSON:** it round-trips exactly and is easy to validate, and a future Yjs collaboration layer would build on it.

Two safeguards protect the browser-to-server boundary.

- **Plain JSON over the wire.** TipTap's `getJSON()` contains some objects that aren't plain, such as node attributes. React sends non-plain objects to a server action as opaque references the server can't read. Autosave and import therefore send a plain copy (`toPlainDoc`). Without it, saving a heading or a numbered list failed; this was found in manual testing and is now covered by the end-to-end test.
- **Server-side allowlist** (`src/lib/import/schema-check.ts`). On every save and import, the server checks the document's shape, a ~1 MB size cap, and an allowlist of node types, mark types, heading levels and link protocols.
  - It's plain TypeScript: TipTap's modules are client-only in the Next.js server build.
  - A unit test checks it against what the real editor produces, so the allowlist and the editor can't drift apart.

## Upload pipeline

```
File (.txt/.md/.docx, ≤ 2 MB)
  → type + size check (browser)
  → HTML: .txt → paragraphs; .md → marked; .docx → mammoth (browser build)
  → generateJSON(html, editorExtensions)      // the editor schema drops anything unsupported
  → importDocumentAction({ title, content })  // zod + allowlist again on the server
  → new document, opened in the editor
```

Conversion runs in the browser. The server never parses untrusted Word files, and there's no file storage to secure or pay for. Scripts, images, tables and colours are dropped rather than stored.

## Error handling and validation

- **Input checks:** every server action validates its input with zod. The first error message goes back to the UI.
- **No thrown errors:** server actions return `ActionResult<T>` instead of throwing.
  - Expected failures are `AppError`s, with a message that's safe to show.
  - Anything unexpected is logged on the server and shown as "Something went wrong".
- **UI states:** every async control shows a pending state, with its error next to it.
  - Autosave shows "Saving…", "Saved", "Unsaved changes" or "Couldn't save · Retry", and warns before you leave with unsaved changes.
  - Viewers get a read-only editor with a banner.

## Testing strategy

- **Unit (Vitest), 79 tests:**
  - access rules and validation schemas;
  - import conversion for each file type, including a real `.docx` file, and dropping unsafe content;
  - the server-side allowlist, checked against real editor output.
- **End to end (Playwright):** the share flow across three real users, run against local or the deployment through `E2E_BASE_URL`.
  1. Alice creates and formats a document; it persists after a reload.
  2. She shares it with Ben.
  3. Ben edits it from "Shared with me".
  4. Priya is denied.
- **Manual:** three rounds on the live URL.
  - Round 1: the automated checks above, run against the live URL.
  - Round 2: a browser walkthrough as Alice and Priya. It found the plain-JSON bug.
  - Round 3: access and edge cases (direct server-action calls, a bad URL, an unsupported file, phone width).

## Deployment

- **App:** Vercel Hobby (free), region iad1, at https://ajaia-doc-editor-jet.vercel.app.
- **Database:** Neon's free plan, provisioned through the Vercel Marketplace in the same region, which injects `DATABASE_URL`.
  - Drizzle uses Neon's HTTP driver, which suits serverless (no connection pool to run out).
  - Migrations are plain SQL files applied over that same driver.
- **Auth:** a free Clerk development instance. Demo accounts use `+clerk_test` emails, so the verification code is the fixed 424242 and no real email is sent.
- **Why Neon, not Supabase:** the Supabase org was at its free-project limit, and freeing a slot meant pausing another project that needed to stay online. Neon's free plan scales to zero and wakes in a few hundred ms instead of pausing, so the review link keeps working.
- **No `cacheComponents`:** it's on by default in Next 16, and I turned it off. Pages render per request, which rules out per-user caching mistakes with auth.

## Tradeoffs and deliberate cuts

| Cut | Why |
|---|---|
| Real-time co-editing and presence | Needs Yjs and a websocket provider; too big for the timebox. Saves are last-write-wins. |
| Conflict detection | No `updatedAt` check yet, so concurrent edits overwrite silently. |
| Comments, version history, export | Nice to have; not part of the core loop. |
| Images, tables, attachments | They need file storage and more editor features; dropped on import. |
| Invites to people without an account | Sharing needs the user to have signed in once; they get a clear message instead. |

## Next steps (2–4 hours)

1. Real-time collaboration: TipTap Collaboration with Yjs, a Hocuspocus, y-websocket or Liveblocks provider, and presence avatars.
2. Optimistic concurrency: send `updatedAt` with each save and warn on conflict.
3. Version history: a snapshot table written on save, with restore.
4. Export to Markdown and PDF.
5. A client-side save timeout and a "reload for the latest version" prompt after a redeploy. Unit and e2e tests in CI.
