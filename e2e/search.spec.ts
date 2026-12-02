// Search, filters, assessment, personal watchlist and company profile in the browser (synthetic data).
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

test("assess an opportunity, filter for it, bookmark it and find it in search", async ({ page }, info) => {
  const csp = watchCsp(page);
  const title = `Synthetic Filter Programme ${info.project.name} ${Date.now()}`;

  await page.goto("/opportunities");
  const capture = page.getByRole("form", { name: "Quick capture" });
  await capture.getByLabel("Title").fill(title);
  await capture.getByLabel("Source link").fill("https://example.invalid/filter-call");
  await capture.getByRole("button", { name: "Capture" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await page.getByText("Update assessment").click();
  const assess = page.getByRole("form", { name: "Assessment" });
  await assess.getByLabel("Eligibility").selectOption("conditionally_eligible");
  await assess.getByLabel("Priority for Adulis").selectOption("high");
  await assess.getByLabel("Seed", { exact: true }).check();
  await assess.getByRole("button", { name: "Save assessment" }).click();
  await expect(assess.getByText("Assessment saved.")).toBeVisible();
  await expect(page.getByText("Adulis eligibility: Conditionally eligible")).toBeVisible();

  await page.getByRole("button", { name: "Add to my watchlist" }).click();
  await expect(page.getByRole("button", { name: "Remove from my watchlist" })).toBeVisible();

  const q = encodeURIComponent(title);
  await page.goto(`/opportunities?q=${q}&stage=seed&eligibility=conditionally_eligible&priority=high`);
  await expect(page.getByText("1 opportunity", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await expect(page.getByText("On my watchlist")).toBeVisible();
  await expectNoAxeViolations(page, "library with filters");
  await expectNoHorizontalOverflow(page);
  // A conditionally eligible record is never listed as eligible.
  await page.goto(`/opportunities?q=${q}&eligibility=eligible`);
  await expect(page.getByText("0 opportunities", { exact: true })).toBeVisible();
  await expect(page.getByText("No opportunities match these filters")).toBeVisible();
  await page.goto(`/opportunities?country=ETH`);
  await expect(page.getByText("Use a two-letter country code.")).toBeVisible();

  await page.goto("/watchlist");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await expectNoAxeViolations(page, "watchlist");

  await page.goto(`/search?q=${q}`);
  const opps = page.getByRole("region", { name: /^Opportunities \(/ });
  await expect(opps.getByRole("link", { name: title })).toBeVisible();
  await expectNoAxeViolations(page, "search");
  expect(csp).toEqual([]);
});

test("company profile saves a new version each time", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/settings/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Company profile" })).toBeVisible();
  await expectNoAxeViolations(page, "company profile");
  await page.reload(); // DEF-L1-002-01: no Server Action from a page axe-core was injected into
  const form = page.getByRole("form", { name: "Company profile" });
  const sectors = `synthetic sector ${Date.now()}`;
  const saved = form.getByText(/^Saved as version \d+\.$/);
  const conflict = form.getByText("Another founder saved the profile first. Reload to see their version, then reapply your changes.");
  // The browser projects share one profile and run in parallel, so a save can legitimately lose the race: the
  // optimistic check must then refuse it, and a reload + retry must succeed.
  for (let attempt = 0; ; attempt++) {
    await form.getByLabel("Sectors").fill(sectors);
    await form.getByRole("button", { name: "Save new version" }).click();
    await expect(saved.or(conflict)).toBeVisible();
    if (await saved.isVisible()) break;
    expect(attempt).toBeLessThan(5);
    await page.reload();
  }
  const n = (await saved.textContent())!.match(/\d+/)![0];
  await expect(page.getByRole("region", { name: `Current profile (version ${n})` })).toBeVisible();
  await expect(page.getByRole("region", { name: "Version history" }).getByText(`Version ${n}`, { exact: true })).toBeVisible();
  await expect(form.getByLabel("Sectors")).toHaveValue(sectors);
  expect(csp).toEqual([]);
});
