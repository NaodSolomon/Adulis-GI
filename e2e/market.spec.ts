// Startup and funding report directories in the browser (synthetic data).
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

test("startup with one funding event and two investors is counted once", async ({ page }, info) => {
  const csp = watchCsp(page);
  const suffix = `${info.project.name} ${Date.now()}`;
  const startup = `Synthetic Startup ${suffix}`;
  const investors = [`Synthetic Lead ${suffix}`, `Synthetic Follow ${suffix}`];

  for (const name of investors) {
    await page.goto("/investors/new");
    await page.getByLabel("Investor name").fill(name);
    await page.getByRole("button", { name: "Create investor" }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }

  await page.goto("/startups/new");
  await expectNoAxeViolations(page, "new startup");
  await page.getByLabel("Company name").fill(startup);
  await page.getByLabel("Operating status").selectOption("active");
  await page.getByRole("button", { name: "Create startup" }).click();
  await expect(page.getByRole("heading", { level: 1, name: startup })).toBeVisible();

  await page.getByText("Add a funding event").click();
  const round = page.getByRole("form", { name: "Add funding event" });
  await round.getByLabel("Funding type").selectOption("equity");
  await round.getByLabel("Round stage").selectOption("seed");
  await round.getByLabel("Amount (if disclosed)").fill("1000000");
  await round.getByLabel("Currency").fill("USD");
  await round.getByLabel("Amount basis").selectOption("standalone");
  await round.getByLabel("Announced").fill("2024-05-10");
  await round.getByLabel("Date precision").selectOption("month");
  await round.getByRole("button", { name: "Add funding event" }).click();
  await expect(page.getByText("May 2024")).toBeVisible();

  for (const [n, name] of investors.entries()) {
    const link = page.getByRole("form", { name: "Link investor" });
    if (!(await link.isVisible())) await page.getByText("Link an investor").click(); // <details> stays open after the first submit
    await link.getByLabel("Investor").selectOption({ label: name });
    await link.getByLabel("Role").selectOption(n === 0 ? "lead" : "participant");
    await link.getByRole("button", { name: "Link investor" }).click();
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
  // One economic event, two linked investors, a single disclosed total.
  await expect(page.getByText("across 1 event")).toBeVisible();
  await expect(page.getByText("No investors linked.")).toHaveCount(0);
  await expectNoAxeViolations(page, "startup detail");
  await expectNoHorizontalOverflow(page);

  await page.goto(`/startups?q=${encodeURIComponent(startup)}`);
  await expect(page.getByRole("link", { name: startup })).toHaveCount(1);
  await expectNoAxeViolations(page, "startup list");
  expect(csp).toEqual([]);
});

test("funding report statistics stay as published across editions", async ({ page }, info) => {
  const csp = watchCsp(page);
  const title = `Synthetic Funding Report ${info.project.name} ${Date.now()}`;

  await page.goto("/funding-reports/new");
  await expectNoAxeViolations(page, "new report");
  await page.getByLabel("Report title").fill(title);
  await page.getByLabel("Publisher").fill("Synthetic Research Desk");
  await page.getByLabel("Period start").fill("2025-01-01");
  await page.getByLabel("Period end").fill("2025-12-31");
  await page.getByRole("button", { name: "Create report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  await page.getByText("Add a published statistic").click();
  const stat = page.getByRole("form", { name: "Add published statistic" });
  await stat.getByLabel("Metric (as published)").fill("Total disclosed funding");
  await stat.getByLabel("Value (as published)").fill("2500000");
  await stat.getByLabel("Unit").fill("USD");
  await stat.getByRole("button", { name: "Add statistic" }).click();
  await expect(page.getByRole("cell", { name: "Total disclosed funding" })).toBeVisible();
  await expectNoAxeViolations(page, "report detail");
  const firstEdition = page.url();

  await page.getByRole("button", { name: "New edition" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `Edit: ${title}` })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("No statistics recorded.")).toBeVisible();
  await expect(page.getByText("(this edition)")).toBeVisible();

  await page.goto(firstEdition);
  await expect(page.getByText("It and its statistics are kept unchanged as history.")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Total disclosed funding" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New edition" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);
  await expectNoAxeViolations(page, "superseded report");
  expect(csp).toEqual([]);
});
