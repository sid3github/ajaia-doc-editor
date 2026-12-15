# Tests

## Unit (Vitest + jsdom)

```bash
npm test
```

Fast, no database or network. Covers the pure modules where bugs would hurt most:

- `unit/access.test.ts`: the permission model (owner / editor / viewer / no access).
- `unit/validation.test.ts`: the input schemas used by every server action.
- `unit/import.test.ts`: file import (.txt, .md, .docx → editor content), including that
  scripts, images and tables are dropped and that bad files fail with readable messages.
  The .docx tests use `samples/project-brief.docx`.

## End to end (Playwright)

`e2e/sharing.spec.ts` runs the core sharing flow with three real accounts in separate
browser sessions: Alice creates, formats and reloads a document, shares it with Ben as an
editor; Ben finds it under "Shared with me" and opens it; Priya can neither see it nor open
its URL. The test deletes its document when it finishes.

Requirements:

- The demo accounts are seeded (`npm run seed`) in the Clerk instance and database the app uses.
- Google Chrome is installed. The tests use the system Chrome (`channel: "chrome"`), so
  `npx playwright install` is not needed.

```bash
# Against the deployed site
E2E_BASE_URL=https://your-deployment.example.com npm run test:e2e

# Against local dev (starts `npm run dev` if nothing is running on :3000)
npm run test:e2e
```

On failure, a trace is kept in `test-results/`; open it with `npx playwright show-trace <path>`.
