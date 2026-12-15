# Build contract (for parallel work)

Stack: Next.js 16.5 App Router (TypeScript, React 19.3, Tailwind 4), TipTap 3.35, Clerk (`@clerk/nextjs` 7) for auth, Neon Postgres via Drizzle (`drizzle-orm/neon-http`). `cacheComponents` is OFF: normal dynamic rendering, no `"use cache"`.

## Already written (do not rewrite; import from them)
- `src/db/schema.ts`, `src/db/index.ts`: tables `users`, `documents`, `document_shares`.
- `src/lib/types.ts`: `Role`, `ShareRole`, `DocContent`, `DocSummary`, `DocDetail`, `ShareEntry`, `UserSummary`, `ActionResult<T>`, `EMPTY_DOC`.
- `src/lib/validation.ts`: zod schemas `titleSchema`, `emailSchema`, `shareRoleSchema`, `documentIdSchema`, `docContentSchema`, `firstError()`, limits `UPLOAD_MAX_BYTES` (2 MB), `UPLOAD_EXTENSIONS`, `UPLOAD_ACCEPT`, `TITLE_MAX`.
- `src/lib/access.ts`: `resolveRole`, `canEdit`, `canManage` (pure).
- `src/lib/editor/extensions.ts`: `editorExtensions`. The ONLY TipTap extension list; editor and import both use it.
- `src/lib/demo-accounts.ts`: `DEMO_ACCOUNTS`, `DEMO_PASSWORD`, `DEMO_VERIFICATION_CODE`.
- `src/server/auth.ts`: `requireUser(): Promise<UserSummary>` (throws `AppError` if signed out; creates the users row on first visit).
- `src/server/errors.ts`: `AppError`, `toActionResult(fn)`.
- `src/server/documents.ts`: data layer; every function checks access itself:
  `listDocuments(user) → {owned, shared}`, `getDocument(id, userId) → DocDetail | null`, `createDocument(userId, {title?, content?}) → {id}`, `renameDocument(id, userId, title) → {updatedAt}`, `saveContent(id, userId, content) → {updatedAt}`, `deleteDocument(id, userId)`, `listShares(id, userId) → ShareEntry[]`, `shareDocument(id, userId, email, role) → ShareEntry`, `revokeShare(id, userId, targetUserId)`.
- `src/components/ui/Button.tsx`: `<Button variant="primary|secondary|ghost|danger" size="sm|md">`.
- `src/app/globals.css`: Tailwind tokens: `bg-canvas`, `bg-surface`, `border-line`, `border-line-strong`, `text-ink`, `text-ink-muted`, `text-ink-faint`, `bg-accent`/`text-accent`, `bg-accent-soft`, `text-danger`, `bg-danger-soft`, `text-success`, `text-warning`. Fonts: Geist (`font-sans`).

## Server action rules
- Files in `src/app/actions/*.ts` start with `"use server"`.
- Every action: `requireUser()`, validate input with the zod schemas, call the data layer, wrap the body in `toActionResult(...)`, return `ActionResult<T>`. Never throw to the client. Call `revalidatePath` where a list changes.

## Routes
| Route | Owner | Purpose |
|---|---|---|
| `/` | shell | redirect: signed in → `/documents`, else `/sign-in` |
| `/sign-in` | shell | custom sign-in + one-click demo accounts |
| `/documents` | dashboard | "My documents" + "Shared with me" |
| `/documents/[id]` | editor | the editor |

`src/proxy.ts` (shell) protects everything except `/sign-in`.
`src/app/(app)/layout.tsx` (shell) renders the header (brand left, user menu right) and wraps `/documents/**`.

## Cross-team components (exact names and props)
- `@/components/import/ImportButton` → `export function ImportButton(): JSX` (client). Rendered by the dashboard next to "New document". Opens a file picker, converts the file, creates a doc, navigates to it.
- `@/components/share/ShareButton` → `export function ShareButton(props: { documentId: string; canManage: boolean }): JSX` (client). Rendered in the editor header. Owner: manage access. Others: read-only list of who has access.
- `@/app/actions/documents` (dashboard) → `createDocumentAction(): Promise<ActionResult<{ id: string }>>`, `deleteDocumentAction(id: string): Promise<ActionResult>`.
- `@/app/actions/editor` (editor) → `saveContentAction(id: string, content: DocContent): Promise<ActionResult<{ updatedAt: string }>>`, `renameDocumentAction(id: string, title: string): Promise<ActionResult<{ updatedAt: string }>>`.
- `@/app/actions/sharing` (sharing) → `listSharesAction(id)`, `shareDocumentAction(id, email, role)`, `revokeShareAction(id, userId)`.
- `@/app/actions/import` (import) → `importDocumentAction(input: { title: string; content: DocContent }): Promise<ActionResult<{ id: string }>>`.
- `@/lib/import` (import, pure, browser + jsdom compatible):
  `fileKind(name: string): "txt" | "md" | "docx" | null`,
  `textToHtml(text: string): string`, `markdownToHtml(md: string): string`, `docxToHtml(buf: ArrayBuffer): Promise<string>`,
  `htmlToDoc(html: string): DocContent` (uses `generateJSON(html, editorExtensions)`),
  `titleFromFilename(name: string): string`,
  `fileToDoc(file: File): Promise<{ title: string; content: DocContent }>` (validates type and size; throws `ImportError` with a user-readable message).

## UI direction
Minimal, clean, friendly; crisp type; centered layout; NOT a Google Docs copy. Generous whitespace, one accent color, 1px `border-line` borders, `rounded-lg` cards, no heavy shadows (at most `shadow-sm`). Every async control shows pending state; every failure shows a readable message near the control. Keyboard accessible, labelled buttons (`aria-label` on icon buttons), responsive down to 375px.

## Constraints
- Disk is nearly full: do NOT `npm install` anything, do NOT run `next build` or `next dev`. Check your work with `npx tsc --noEmit` and `npx eslint <your files>`.
- Only create/edit the files you own. If you need something from another team that isn't here, stub it behind the contract and say so in your report.
