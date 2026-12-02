// Application tracking, calendar and dashboard in the browser (synthetic data).
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

const addisDate = (offsetDays: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + offsetDays * 864e5));

// Serial pair: the second test checks the calendar, list and dashboard in a fresh browser context.
// DEF-L1-007-01: in the Playwright Firefox build, once the browser has run the status-change and submission Server
// Actions, a later axe scan crashes the content process (even in a new context). Firefox still runs every functional
// check here; its axe scans of these pages run in a11y-workflow.spec.ts, which seeds data without those actions.
test.describe.configure({ mode: "serial" });
let title = "";

test("track an application from shortlist to submission", async ({ page }, info) => {
  const csp = watchCsp(page);
  title = `Synthetic Workflow Programme ${info.project.name} ${Date.now()}`;

  await page.goto("/opportunities");
  const capture = page.getByRole("form", { name: "Quick capture" });
  await capture.getByLabel("Title").fill(title);
  await capture.getByLabel("Source link").fill("https://example.invalid/workflow-call");
  await capture.getByRole("button", { name: "Capture" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  const deadline = addisDate(5);
  await page.getByText("Add a date").click();
  const date = page.getByRole("form", { name: "Add event" });
  await date.getByLabel("Date", { exact: true }).fill(deadline);
  await date.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText(deadline).first()).toBeVisible();

  await page.getByText("Track an application").click();
  const start = page.getByRole("form", { name: "Track an application" });
  await start.getByLabel("Internal deadline").fill(addisDate(3));
  await start.getByRole("button", { name: "Start tracking (shortlisted)" }).click();
  await expect(page.getByText("Tracking started as shortlisted. Nothing has been submitted.")).toBeVisible();
  await expect(page.getByText("Not submitted", { exact: true })).toBeVisible();
  await expectNoAxeViolations(page, "application detail");
  await page.reload(); // DEF-L1-002-01

  // "Submitted" is not offered as a status: only a recorded submission sets it.
  const status = page.getByRole("form", { name: "Change status" });
  await expect(status.getByLabel("New status").locator("option", { hasText: "Submitted" })).toHaveCount(0);
  await status.getByLabel("New status").selectOption("preparing");
  await status.getByRole("button", { name: "Change status" }).click();
  await expect(page.getByText("Status: Preparing")).toBeVisible();

  await page.getByText("Record a submission").click();
  const submission = page.getByRole("form", { name: "Record submission" });
  await submission.getByLabel("Submitted on").fill(addisDate(0));
  await submission.getByLabel("Confirmation reference").fill("SYN-REF-1");
  await submission.getByRole("button", { name: "Record submission" }).click();
  await expect(page.getByText("Status: Submitted")).toBeVisible();
  await expect(page.getByText(/reference SYN-REF-1/)).toBeVisible();
  expect(csp).toEqual([]);
});

test("the submitted application appears on the calendar, the list and the dashboard", async ({ page, browserName }) => {
  const csp = watchCsp(page);
  const scan = async (label: string) => {
    if (browserName === "firefox") test.info().annotations.push({ type: "known-defect", description: `DEF-L1-007-01: Firefox axe scan of ${label} runs in a11y-workflow.spec.ts` });
    else await expectNoAxeViolations(page, label);
  };
  await page.goto("/calendar");
  const upcoming = page.getByRole("region", { name: "Upcoming (next 60 days)" });
  await expect(upcoming.getByRole("link", { name: title }).first()).toBeVisible();
  await expect(upcoming.getByText("Internal deadline (not official)").first()).toBeVisible();
  await expect(upcoming.getByText("Date only; closing time not stated").first()).toBeVisible();
  await scan("calendar");
  await expectNoHorizontalOverflow(page);

  await page.goto("/applications?status=submitted");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await scan("applications");

  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Application activity" }).getByRole("link", { name: title }).first()).toBeVisible();
  await scan("dashboard");
  expect(csp).toEqual([]);
});
