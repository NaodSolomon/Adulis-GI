// Captures report screenshots of synthetic data only. The account shown is a disposable @example.test founder.
import { expect, test } from "@playwright/test";

const DIR = "docs/reports/screenshots";

test("capture synthetic UI screenshots", async ({ page }, info) => {
  const shot = async (name: string) => {
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${DIR}/${info.project.name}-${name}.png`, fullPage: info.project.name === "desktop" });
  };
  const pages: [string, string][] = info.project.name === "desktop"
    ? [["dashboard", "/dashboard"], ["opportunity-library", "/opportunities?status=open"], ["calendar", "/calendar"], ["applications", "/applications"], ["investors", "/investors"], ["startups", "/startups"], ["funding-reports", "/funding-reports"], ["sources", "/sources"], ["search", "/search?q=Synthetic%20Programme%2000"], ["company-profile", "/settings/profile"]]
    : [["dashboard", "/dashboard"], ["opportunity-library", "/opportunities"], ["calendar", "/calendar"]];
  for (const [name, path] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(name);
  }
  if (info.project.name === "desktop") {
    await page.goto("/opportunities?q=Synthetic%20Programme%200001");
    await page.getByRole("link", { name: "Synthetic Programme 0001" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Synthetic Programme 0001" })).toBeVisible();
    await shot("opportunity-detail");
    await page.goto("/applications");
    await page.locator("table a").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot("application-detail");
  }
});
