// Workspace navigation (AGI-14 §2 routes). Destinations not yet implemented are shown as unavailable,
// never as working links. Each work order flips `available` when its route exists and is guarded.

export interface NavItem {
  href: string;
  label: string;
  available: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAVIGATION: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", available: true },
      { href: "/watchlist", label: "Watchlist", available: false },
    ],
  },
  {
    label: "Opportunities",
    items: [
      { href: "/opportunities", label: "Opportunity library", available: false },
      { href: "/calendar", label: "Calendar", available: false },
      { href: "/applications", label: "Applications", available: false },
    ],
  },
  {
    label: "Market",
    items: [
      { href: "/investors", label: "Investors", available: false },
      { href: "/organizations", label: "Organizations", available: false },
      { href: "/startups", label: "Startups", available: false },
      { href: "/funding-reports", label: "Funding reports", available: false },
    ],
  },
  {
    label: "Knowledge",
    items: [{ href: "/sources", label: "Sources", available: false }],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings/profile", label: "Company profile", available: false },
      { href: "/settings/account", label: "Account", available: true },
    ],
  },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
