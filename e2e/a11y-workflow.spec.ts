// Accessibility of the calendar, applications and dashboard with real (synthetic) items, in every browser project.
// Seeds through the UI without the status/submission actions that trigger DEF-L1-007-01 in Firefox.
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow } from "./helpers";

const addisDate = (offsetDays: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + offsetDays * 864e5));

test.describe.configure({ mode: "serial" });
let applicationUrl = "";

test("seed an opportunity with a deadline and a tracked application", async ({ page }, info) => {
  await page.goto("/opportunities");
  const capture = page.getByRole("form", { name: "Quick capture" });
  await capture.getByLabel("Title").fill(`Synthetic A11y Programme ${info.project.name} ${Date.now()}`);
  await capture.getByLabel("Source link").fill("https://example.invalid/a11y-call");
  await capture.getByRole("button", { name: "Capture" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Synthetic A11y Programme");
  await page.getByText("Add a date").click();
  const date = page.getByRole("form", { name: "Add event" });
  await date.getByLabel("Date", { exact: true }).fill(addisDate(4));
  await date.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText(addisDate(4)).first()).toBeVisible();
  await page.getByText("Track an application").click();
  const start = page.getByRole("form", { name: "Track an application" });
  await start.getByLabel("Internal deadline").fill(addisDate(2));
  await start.getByRole("button", { name: "Start tracking (shortlisted)" }).click();
  await expect(page.getByText("Tracking started as shortlisted. Nothing has been submitted.")).toBeVisible();
  applicationUrl = new URL(page.url()).pathname;
});

for (const [label, path] of [["calendar", "/calendar"], ["applications", "/applications"], ["dashboard", "/dashboard"], ["application detail", ""]] as const) {
  test(`${label} with items has no automated accessibility violations`, async ({ page }) => {
    await page.goto(path || applicationUrl);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoAxeViolations(page, label);
    await expectNoHorizontalOverflow(page);
  });
}
