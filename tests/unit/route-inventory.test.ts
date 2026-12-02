// Detects accidentally unprotected routes: every app route must be classified, and every founder route must
// call the server-side guard itself (hiding a link is never protection).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_INVENTORY, routePolicy } from "@/server/auth/routes";

const APP_DIR = join(process.cwd(), "src", "app");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const routeFiles = walk(APP_DIR).filter((f) => /[\\/](page\.tsx|route\.ts)$/.test(f));

function urlFor(file: string): string {
  const segments = relative(APP_DIR, file).split(sep).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s));
  return `/${segments.join("/")}`;
}

describe("route inventory", () => {
  it("finds the application routes", () => {
    expect(routeFiles.length).toBeGreaterThanOrEqual(12);
  });

  it.each(routeFiles.map((f) => [urlFor(f), f]))("classifies %s", (url) => {
    expect(ROUTE_INVENTORY[url], `route ${url} is missing from ROUTE_INVENTORY`).toBeDefined();
  });

  it("lists no routes that do not exist", () => {
    const actual = new Set(routeFiles.map(urlFor));
    expect(Object.keys(ROUTE_INVENTORY).filter((r) => !actual.has(r))).toEqual([]);
  });

  it("guards every founder and identity route on the server", () => {
    for (const file of routeFiles) {
      const policy = ROUTE_INVENTORY[urlFor(file)];
      const source = readFileSync(file, "utf8");
      if (policy === "founder" || policy === "identity") {
        const guard = file.endsWith("route.ts") ? "requireFounderApi(" : "requireFounderPage(";
        expect(source, `${urlFor(file)} must call ${guard}`).toContain(guard);
      }
    }
  });

  it("keeps founder pages inside the (protected) group", () => {
    for (const file of routeFiles.filter((f) => f.endsWith("page.tsx") && ROUTE_INVENTORY[urlFor(f)] === "founder")) {
      expect(file).toContain(`${sep}(protected)${sep}`);
    }
  });

  it("defaults unknown and future paths to founder-only", () => {
    expect(routePolicy("/api/v1/opportunities")).toBe("founder");
    expect(routePolicy("/admin")).toBe("founder");
    expect(routePolicy("/dashboard/anything")).toBe("founder");
    expect(routePolicy("/sign-in/")).toBe("public");
  });
});
