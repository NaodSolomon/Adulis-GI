// Investor and organization directories in the browser (synthetic data).
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, watchCsp } from "./helpers";

test("organization and linked investor: create, enrich, and stay accessible", async ({ page }, info) => {
  const csp = watchCsp(page);
  const suffix = `${info.project.name} ${Date.now()}`;
  const org = `Synthetic Org ${suffix}`;
  const investor = `Synthetic Investor ${suffix}`;

  await page.goto("/organizations/new");
  await expectNoAxeViolations(page, "new organization");
  await page.getByLabel("Name").fill(org);
  await page.getByLabel("Type").selectOption("investor_firm");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByRole("heading", { level: 1, name: org })).toBeVisible();
  await expectNoAxeViolations(page, "organization detail");

  await page.goto("/investors/new");
  await page.getByLabel("Investor name").fill(investor);
  await page.getByLabel("Investor type").selectOption("venture_capital");
  await page.getByLabel("Organization").fill(org);
  await page.getByLabel("Smallest cheque").fill("50000");
  await page.getByLabel("Largest cheque").fill("250000");
  await page.getByLabel("Currency").fill("USD");
  await page.getByRole("button", { name: "Create investor" }).click();
  await expect(page.getByRole("heading", { level: 1, name: investor })).toBeVisible();
  await expect(page.getByText("50,000–250,000 USD")).toBeVisible();
  await expect(page.getByRole("link", { name: org })).toBeVisible();

  await page.getByText("Add a preference").click();
  const pref = page.getByRole("form", { name: "Add preference" });
  await pref.getByLabel("Value").fill("seed");
  await pref.getByRole("button", { name: "Add preference" }).click();
  await expect(page.getByText("Stage:")).toBeVisible();

  await page.getByText("Record an assessment").click();
  const assess = page.getByRole("form", { name: "Record assessment" });
  await assess.getByLabel("Relevance to Adulis (manual)").selectOption("high");
  await assess.getByRole("button", { name: "Record assessment" }).click();
  await expect(page.getByText("by agi-e2e-")).toBeVisible();
  await expectNoAxeViolations(page, "investor detail");

  await page.goto(`/investors?q=${encodeURIComponent(investor)}`);
  await expect(page.getByRole("link", { name: investor })).toHaveCount(1);
  await expectNoAxeViolations(page, "investor list");
  // The organization is linked once, not duplicated by the investor form.
  await page.goto(`/organizations?q=${encodeURIComponent(org)}`);
  await expect(page.getByRole("link", { name: org })).toHaveCount(1);
  expect(csp).toEqual([]);
});
