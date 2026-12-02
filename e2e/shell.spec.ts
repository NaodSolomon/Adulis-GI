// Authenticated application shell (synthetic founder with TOTP): navigation, themes, dialogs, accessibility.
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, setTheme, watchCsp } from "./helpers";

const isDesktop = (width: number) => width >= 1024;

test("dashboard renders inside the shell with no fictional data, accessible in both themes", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  // Metrics come from stored records (exact values are checked against the database in dashboard.db.test.ts).
  await expect(page.getByText("Counts are calculated from the records stored in AGI right now. Nothing is estimated.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Opportunity metrics" })).toBeVisible();
  await expectNoAxeViolations(page, "dashboard (light)");
  await setTheme(page, "dark");
  await expectNoAxeViolations(page, "dashboard (dark)");
  await setTheme(page, "light");
  await expectNoHorizontalOverflow(page);
  expect(csp).toEqual([]);
});

test("account page is accessible and its confirmation dialog can be cancelled with the keyboard", async ({ page }) => {
  await page.goto("/settings/account");
  await expect(page.getByRole("heading", { level: 1, name: "Account and security" })).toBeVisible();
  await expectNoAxeViolations(page, "account");
  const trigger = page.getByRole("button", { name: "Sign out", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Sign out of AGI?" });
  await expect(dialog).toBeVisible();
  await expectNoAxeViolations(page, "account confirm dialog");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/\/settings\/account$/);
});

// Since AGI-L1-007 every Level 1 destination exists, so no item is shown as unavailable: each one must be a real link.
// (The unavailable state stays in the sidebar for future items; calendar-applications.test.ts keeps the flags honest.)
test("every workspace destination is a working link", async ({ page, viewport }) => {
  await page.goto("/dashboard");
  if (!isDesktop(viewport!.width)) await page.getByTestId("open-navigation").click();
  const nav = page.getByRole("navigation", { name: "Workspace" }).filter({ visible: true });
  await expect(nav.locator('[aria-disabled="true"]')).toHaveCount(0);
  for (const name of ["Calendar", "Applications", "Watchlist", "Search", "Sources", "Company profile"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
});

test("desktop sidebar collapses and remembers its state; mobile uses a modal drawer", async ({ page, viewport }) => {
  await page.goto("/dashboard");
  if (isDesktop(viewport!.width)) {
    const sidebar = page.getByRole("complementary", { name: "Sidebar" });
    await expect(sidebar).toBeVisible();
    await page.getByTestId("toggle-sidebar").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "true");
    await page.reload();
    await expect(sidebar).toHaveAttribute("data-collapsed", "true");
    await page.getByTestId("toggle-sidebar").click();
    await expect(sidebar).toHaveAttribute("data-collapsed", "false");
  } else {
    await expect(page.getByRole("complementary", { name: "Sidebar" })).toBeHidden();
    const open = page.getByTestId("open-navigation");
    await open.click();
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await drawer.getByRole("link", { name: "Account" }).click();
    await expect(page).toHaveURL(/\/settings\/account$/);
    await expect(drawer).toBeHidden();
  }
});

test("account menu opens and closes with the keyboard; theme choice persists", async ({ page }) => {
  await page.goto("/dashboard");
  const trigger = page.getByTestId("account-menu-trigger");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("radio", { name: "dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await setTheme(page, "light");
});

test("skip link moves focus to the main content", async ({ page }) => {
  await page.goto("/dashboard");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});
