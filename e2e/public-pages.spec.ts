// Unauthenticated surfaces: accessible, styled consistently, CSP-clean, and protected routes redirect.
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow, watchCsp } from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

const PAGES = ["/", "/sign-in", "/forgot-password", "/verify-email", "/access?reason=session-expired", "/invite"];

for (const path of PAGES) {
  test(`public page ${path} passes automated accessibility checks in light and dark themes`, async ({ page }) => {
    const csp = watchCsp(page);
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expectNoAxeViolations(page, `${path} (light)`);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoAxeViolations(page, `${path} (dark)`);
    await expectNoHorizontalOverflow(page);
    expect(csp).toEqual([]);
  });
}

test("protected pages redirect an anonymous visitor to sign-in", async ({ page }) => {
  await page.goto("/settings/account");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings%2Faccount$/);
});

test("sign-in form is fully keyboard operable with visible labels", async ({ page }) => {
  await page.goto("/sign-in");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Email")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Password")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeFocused();
});

test("an invalid invitation link shows a clear state without a password form", async ({ page }) => {
  await page.goto("/invite#not-a-real-token");
  await expect(page.getByText("This invitation is invalid or has already been used.")).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  // The token is removed from the address bar after reading.
  expect(new URL(page.url()).hash).toBe("");
});
