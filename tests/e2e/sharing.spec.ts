import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, DEMO_VERIFICATION_CODE } from "@/lib/demo-accounts";

/**
 * The core collaborative behaviour, across three real accounts in separate
 * browser contexts (separate cookies, so separate Clerk sessions):
 *   Alice creates + edits a doc, it persists, she shares it with Ben (editor).
 *   Ben sees it under "Shared with me" and can open it.
 *   Priya (not shared) can't see it or open it by URL.
 */

type Account = (typeof DEMO_ACCOUNTS)[number];
const [alice, ben, priya] = (["alice", "ben", "priya"] as const).map(
  (key) => DEMO_ACCOUNTS.find((a) => a.key === key)!,
);

const TITLE = `E2E shared ${Date.now()}`;
const BOLD_TEXT = "Launch checklist";
const PLAIN_TEXT = " is ready for review.";

// ---------- helpers ----------

const DASHBOARD_URL = /\/documents(\/|\?|$)/;

async function signIn(browser: Browser, account: Account): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/sign-in");

  // Preferred: the one-click demo button ("Sign in as Alice" or similar).
  const demoButton = page.getByRole("button", { name: new RegExp(account.firstName, "i") }).first();
  const hasDemoButton = await demoButton.waitFor({ state: "visible", timeout: 15_000 }).then(
    () => true,
    () => false,
  );
  if (hasDemoButton) {
    await demoButton.click();
  } else {
    // Fallback: the email/password form.
    await page.getByLabel(/email/i).fill(account.email);
    await page.getByLabel(/password/i).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /^(sign in|continue|log in)/i }).click();
  }

  // Clerk may ask for a verification code on a new device; +clerk_test emails accept a fixed one.
  const codeField = page.getByLabel(/code/i).first();
  const outcome = await Promise.race([
    page.waitForURL(DASHBOARD_URL, { timeout: 45_000 }).then(() => "dashboard", () => "timeout"),
    codeField.waitFor({ state: "visible", timeout: 45_000 }).then(() => "code", () => "timeout"),
  ]);
  if (outcome === "code") {
    await codeField.fill(DEMO_VERIFICATION_CODE);
    const submit = page.getByRole("button", { name: /verify|continue|submit/i }).first();
    if (await submit.isVisible()) await submit.click();
    await page.waitForURL(DASHBOARD_URL, { timeout: 45_000 });
  }
  await expect(page, `${account.name} should land on the dashboard`).toHaveURL(DASHBOARD_URL);
  return { context, page };
}

/** A dashboard section (e.g. "My documents", "Shared with me"), found by its heading. */
function section(page: Page, heading: RegExp): Locator {
  return page.locator("section").filter({ has: page.getByRole("heading", { name: heading }) });
}

function editorBody(page: Page): Locator {
  // TipTap renders a contenteditable ProseMirror element.
  return page.locator(".ProseMirror").first();
}

function titleField(page: Page): Locator {
  return page.getByRole("textbox", { name: /title/i }).first();
}

async function expectSaved(page: Page) {
  // Save status is "Saved" (possibly with a timestamp); never "Unsaved…" / "Saving…".
  await expect(page.getByText(/^\s*(all changes )?saved\b/i).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/unsaved|saving…|saving\.\.\./i)).toHaveCount(0, { timeout: 30_000 });
}

// ---------- the flow ----------

test.describe.serial("sharing a document", () => {
  let docUrl = "";
  let alicePage: Page | undefined;
  const contexts: BrowserContext[] = [];

  test.afterAll(async ({ browser }) => {
    // Best effort: delete the document so repeated runs don't pile up on the deployment.
    if (docUrl) {
      try {
        let page = alicePage;
        if (!page) {
          const session = await signIn(browser, alice);
          contexts.push(session.context);
          page = session.page;
        }
        await page.goto("/documents");
        await page.getByRole("button", { name: `Delete “${TITLE}”` }).click();
        await page.getByRole("button", { name: /^Delete$/ }).click();
        await expect(page.getByRole("link", { name: TITLE })).toHaveCount(0);
      } catch {
        // Cleanup failure shouldn't hide the real test result.
      }
    }
    await Promise.all(contexts.map((c) => c.close()));
  });

  test("Alice creates, renames and formats a document, and it persists after reload", async ({ browser }) => {
    const { context, page } = await signIn(browser, alice);
    contexts.push(context);
    alicePage = page;

    await page.getByRole("button", { name: /new document/i }).click();
    await page.waitForURL(/\/documents\/[0-9a-f-]{36}/i);
    docUrl = new URL(page.url()).pathname;

    // Rename.
    const title = titleField(page);
    await expect(title).toBeEditable();
    await title.fill(TITLE);
    await title.press("Enter");

    // Type with formatting: bold on, text, bold off, plain text.
    const body = editorBody(page);
    await body.click();
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type(BOLD_TEXT);
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type(PLAIN_TEXT);
    await expect(body.locator("strong")).toHaveText(BOLD_TEXT);

    // A heading and a numbered list (markdown shortcuts), so every block type the
    // toolbar offers goes through the server's content check on save.
    await page.keyboard.press("Enter");
    await page.keyboard.type("## Agenda");
    await page.keyboard.press("Enter");
    await page.keyboard.type("1. First item");
    await expect(body.locator("h2")).toHaveText("Agenda");
    await expect(body.locator("ol li")).toHaveText("First item");

    await expectSaved(page);

    // Persistence: a fresh load from the server shows the same title, text and formatting.
    // toPass retries the reload in case the last autosave was still in flight.
    await expect(async () => {
      await page.reload();
      await expect(titleField(page)).toHaveValue(TITLE, { timeout: 5_000 });
      await expect(editorBody(page)).toContainText(`${BOLD_TEXT}${PLAIN_TEXT}`, { timeout: 5_000 });
      await expect(editorBody(page).locator("strong")).toHaveText(BOLD_TEXT, { timeout: 5_000 });
      await expect(editorBody(page).locator("h2")).toHaveText("Agenda", { timeout: 5_000 });
      await expect(editorBody(page).locator("ol li")).toHaveText("First item", { timeout: 5_000 });
    }).toPass({ timeout: 45_000 });
  });

  test("Alice shares it with Ben as an editor", async () => {
    const page = alicePage!;
    await page.goto(docUrl);

    await page.getByRole("button", { name: /^share$/i }).click();
    const dialog = page.getByRole("dialog", { name: /share document/i });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel(/add people/i).fill(ben.email);
    // "Can edit" is the default; set it explicitly when the control is a native <select>.
    const role = dialog.getByLabel(/access level/i);
    if ((await role.evaluate((el) => el.tagName)) === "SELECT") {
      await role.selectOption("editor");
      await expect(role).toHaveValue("editor");
    }
    await dialog.getByRole("button", { name: /^share$/i }).click();

    // Ben now appears in "People with access" with edit rights.
    const benRow = dialog.getByRole("listitem").filter({ hasText: ben.name });
    await expect(benRow).toBeVisible({ timeout: 30_000 });
    await expect(benRow).toContainText(/edit/i);

    // And it survives reopening the dialog (fetched fresh from the server).
    await dialog.getByRole("button", { name: /^done$/i }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: /^share$/i }).click();
    await expect(
      page.getByRole("dialog", { name: /share document/i }).getByRole("listitem").filter({ hasText: ben.name }),
    ).toBeVisible({ timeout: 30_000 });
  });

  test("Ben sees it under “Shared with me” and can open and edit it", async ({ browser }) => {
    const { context, page } = await signIn(browser, ben);
    contexts.push(context);

    const shared = section(page, /shared with me/i);
    const row = shared.getByRole("listitem").filter({ has: page.getByRole("link", { name: TITLE }) });
    await expect(row).toBeVisible();
    await expect(row).toContainText(`Owned by ${alice.name}`);
    await expect(row).toContainText(/can edit/i);
    // It's not listed as Ben's own document.
    await expect(section(page, /my documents/i).getByRole("link", { name: TITLE })).toHaveCount(0);

    await row.getByRole("link", { name: TITLE }).click();
    await expect(page).toHaveURL(new RegExp(`${docUrl}$`));
    await expect(editorBody(page)).toContainText(`${BOLD_TEXT}${PLAIN_TEXT}`);
    await expect(editorBody(page)).toHaveAttribute("contenteditable", "true");
    // An editor can see who has access but can't manage sharing.
    await expect(page.getByRole("button", { name: /^people$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^share$/i })).toHaveCount(0);
  });

  test("Priya, who it wasn't shared with, can't see or open it", async ({ browser }) => {
    const { context, page } = await signIn(browser, priya);
    contexts.push(context);

    // Wait for the dashboard to render before asserting absence.
    await expect(page.getByRole("heading", { name: /shared with me/i })).toBeVisible();
    await expect(page.getByRole("link", { name: TITLE })).toHaveCount(0);

    // Guessing the URL doesn't help: the server answers "not found / no access"
    // and never sends the content.
    await page.goto(docUrl);
    await expect(
      page.getByText(/not found|could not be found|doesn't exist|don't have access|no access/i).first(),
    ).toBeVisible();
    await expect(page.getByText(BOLD_TEXT)).toHaveCount(0);
    await expect(page.locator(".ProseMirror")).toHaveCount(0);
  });
});
