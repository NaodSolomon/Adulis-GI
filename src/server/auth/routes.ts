// Route inventory. Default deny: any path not listed as public or identity requires a full founder session.
// tests/unit/route-inventory.test.ts fails if an app route exists that is not classified here.

export type RoutePolicy = "public" | "identity" | "founder";

/** Every route in src/app, by URL path (dynamic segments in [brackets]). */
export const ROUTE_INVENTORY: Record<string, RoutePolicy> = {
  "/": "public",
  "/sign-in": "public",
  "/forgot-password": "public",
  "/invite": "public",
  "/verify-email": "public",
  "/access": "public",
  "/auth/confirm": "public",
  "/mfa/enroll": "identity",
  "/mfa/challenge": "identity",
  "/reset-password": "identity",
  "/dashboard": "founder",
  "/settings/account": "founder",
  "/opportunities": "founder",
  "/opportunities/new": "founder",
  "/opportunities/[cycleId]": "founder",
  "/opportunities/[cycleId]/edit": "founder",
  "/investors": "founder",
  "/investors/new": "founder",
  "/investors/[id]": "founder",
  "/investors/[id]/edit": "founder",
  "/organizations": "founder",
  "/organizations/new": "founder",
  "/organizations/[id]": "founder",
  "/organizations/[id]/edit": "founder",
  "/startups": "founder",
  "/startups/new": "founder",
  "/startups/[id]": "founder",
  "/startups/[id]/edit": "founder",
  "/funding-reports": "founder",
  "/funding-reports/new": "founder",
  "/funding-reports/[id]": "founder",
  "/funding-reports/[id]/edit": "founder",
  "/sources": "founder",
  "/sources/new": "founder",
  "/sources/[id]": "founder",
  "/sources/[id]/edit": "founder",
  "/watchlist": "founder",
  "/search": "founder",
  "/settings/profile": "founder",
  "/calendar": "founder",
  "/applications": "founder",
  "/applications/[id]": "founder",
  "/api/v1/session": "founder",
  "/api/v1/attachments/[id]": "founder",
};

const PUBLIC = new Set(Object.entries(ROUTE_INVENTORY).filter(([, p]) => p === "public").map(([r]) => r));
const IDENTITY = new Set(Object.entries(ROUTE_INVENTORY).filter(([, p]) => p === "identity").map(([r]) => r));

function normalize(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

export function routePolicy(path: string): RoutePolicy {
  const p = normalize(path);
  if (PUBLIC.has(p)) return "public";
  if (IDENTITY.has(p)) return "identity";
  return "founder"; // default deny, including unknown and future routes
}
