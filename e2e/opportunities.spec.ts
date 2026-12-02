// Opportunity library in the browser: quick capture -> detail -> edit -> child records -> archive/restore.
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

test("quick capture, detail, edit, benefit and archive/restore work end to end and stay accessible", async ({ page, browserName }, info) => {
  // KNOWN DEFECT (open, see docs/reports/AGI-L1-002.md): the Playwright Firefox build's content process crashes partway
  // through this flow. Direct loads, soft navigation, the full create-form redirect and validation all pass in Firefox;
  // the whole flow passes in Chromium at 1440/768/390 px. Needs manual Firefox verification. Reported as fixme, not passed.
  // Observed on the Windows workstation only; CI (Linux) runs the flow in Firefox to establish whether it is platform-specific.
  test.fixme(browserName === "firefox" && process.platform === "win32", "Firefox (Windows) content-process crash during quick-capture flow (open defect)");
  const csp = watchCsp(page);
  const title = `Synthetic E2E Programme ${info.project.name} ${Date.now()}`;

  await page.goto("/opportunities");
  await expect(page.getByRole("heading", { level: 1, name: "Opportunity library" })).toBeVisible();
  await expectNoAxeViolations(page, "library");
  await expectNoHorizontalOverflow(page);

  const capture = page.getByRole("form", { name: "Quick capture" });
  await capture.getByLabel("Title").fill(title);
  await capture.getByLabel("Source link").fill("https://example.invalid/e2e-call");
  await capture.getByRole("button", { name: "Capture" }).click();

  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("Saved as an incomplete record marked for research.")).toBeVisible();
  await expect(page.getByText("Needs research").first()).toBeVisible();
  await expectNoAxeViolations(page, "detail");

  // Add a benefit with its original currency.
  await page.getByText("Add a benefit").click();
  const benefit = page.getByRole("form", { name: "Add benefit" });
  await benefit.getByLabel("Amount is").selectOption("up_to");
  await benefit.getByLabel("Maximum amount").fill("25000");
  await benefit.getByLabel("Currency").fill("USD");
  await benefit.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("Up to 25,000 USD")).toBeVisible();

  // Edit the record and assign categories.
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Edit: ${title}` })).toBeVisible();
  await expectNoAxeViolations(page, "edit");
  await page.getByLabel("Accelerator").check();
  await page.getByLabel("Grant").check();
  await page.getByLabel("Status").selectOption("open");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(page.getByText("Status: Open")).toBeVisible();
  await expect(page.getByText("Accelerator, Grant")).toBeVisible();

  // Archive, then restore.
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("This opportunity is archived.")).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("This opportunity is archived.")).toBeHidden();

  // It appears once in the library list, filtered by one of its categories.
  await page.goto(`/opportunities?category=CAT-03&q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("link", { name: title })).toHaveCount(1);
  expect(csp).toEqual([]);
});

test("quick capture explains what is missing instead of failing silently", async ({ page }) => {
  await page.goto("/opportunities");
  const capture = page.getByRole("form", { name: "Quick capture" });
  await capture.getByLabel("Title").fill("Synthetic capture without a source");
  await capture.getByRole("button", { name: "Capture" }).click();
  // Shown both in the error summary (alert) and beneath the field it concerns.
  await expect(capture.getByRole("alert")).toContainText("Add a source link or paste the source text.");
  await expect(capture.getByLabel("Source link")).toHaveAttribute("aria-invalid", "true");
  await expect(capture.getByLabel("Title")).toHaveValue("Synthetic capture without a source"); // input kept
});
