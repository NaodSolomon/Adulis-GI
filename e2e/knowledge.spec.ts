// Sources, revisions, private attachments, notes and history in the browser (synthetic data and files).
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

test("source with a revision, a private file and a private note", async ({ page }, info) => {
  const csp = watchCsp(page);
  const title = `Synthetic Source ${info.project.name} ${Date.now()}`;

  await page.goto("/sources/new");
  await expectNoAxeViolations(page, "new source");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Observed on").fill("2026-11-01");
  await page.getByLabel("Source text").fill("Synthetic call text: applications close 30 April.");
  await page.getByRole("button", { name: "Create source" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expectNoAxeViolations(page, "source detail");
  await expectNoHorizontalOverflow(page);
  // Reload so the next Server Action redirect doesn't run in a page that axe-core was injected into (DEF-L1-002-01).
  await page.reload();

  await page.getByText("Record a new revision").click();
  const rev = page.getByRole("form", { name: "Record a new revision" });
  await rev.getByLabel("Changed content").fill("Synthetic call text: deadline extended to 15 May.");
  await rev.getByLabel("Observed on").fill("2026-11-20");
  await rev.getByLabel("What changed").fill("Deadline extended");
  await rev.getByRole("button", { name: "Record revision" }).click();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Deadline extended", { exact: true })).toBeVisible();

  await page.getByText("Attach a file", { exact: true }).click();
  const upload = page.getByRole("form", { name: "Attach a file" });
  await upload.getByLabel("File").setInputFiles({ name: "synthetic-brochure.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic brochure for automated tests.\n") });
  await upload.getByRole("button", { name: "Upload file" }).click();
  await expect(upload.getByText("File attached.")).toBeVisible();
  const link = page.getByRole("link", { name: "synthetic-brochure.txt" });
  await expect(link).toBeVisible();

  // The download is authorized server-side and redirected to a short-lived private storage URL.
  const href = (await link.getAttribute("href"))!;
  const res = await page.request.get(href, { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers()["cache-control"]).toBe("no-store");
  const file = await page.request.get(res.headers()["location"]!);
  expect(await file.text()).toBe("Synthetic brochure for automated tests.\n");

  // Content that doesn't match its extension is rejected.
  await upload.getByLabel("File").setInputFiles({ name: "disguised.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html>not a pdf</html>") });
  await upload.getByRole("button", { name: "Upload file" }).click();
  await expect(upload.getByText("File rejected: The file content doesn't match its type.")).toBeVisible();

  await page.getByText("Add a note", { exact: true }).click();
  const note = page.getByRole("form", { name: "Add a note" });
  await note.getByLabel("Note").fill("Synthetic private reminder");
  await note.getByRole("button", { name: "Add note" }).click();
  await expect(page.locator("p", { hasText: "Synthetic private reminder" })).toBeVisible();
  await expect(page.getByText("Private", { exact: true })).toBeVisible();

  await page.getByText(/^Change history/).click();
  await expect(page.getByText("Version 1", { exact: true })).toBeVisible();
  await expectNoAxeViolations(page, "source detail with data");

  await page.goto(`/sources?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("link", { name: title })).toHaveCount(1);
  await expectNoAxeViolations(page, "source list");
  expect(csp).toEqual([]);
});

test("attachment downloads require a founder session", async ({ browser }) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const res = await anonymous.request.get(`/api/v1/attachments/${crypto.randomUUID()}`, { maxRedirects: 0 });
  expect(res.status()).toBe(401);
  await anonymous.close();
});
