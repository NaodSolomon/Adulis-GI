// Calendar helpers (AGI-L1-007, CAL-02). Date-only values stay civil dates; exact instants are shown in Africa/Addis_Ababa
// with the organiser's original zone alongside. Uses the platform's IANA timezone data (Intl), no extra dependency.

export const DISPLAY_ZONE = "Africa/Addis_Ababa";
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export interface YearMonth { year: number; month: number } // month 1–12

/** Today's civil date (YYYY-MM-DD) in a zone. */
export function todayIn(zone: string, now = new Date()): string {
  return dateIn(now, zone);
}

/** The civil date (YYYY-MM-DD) of an instant in a zone. */
export function dateIn(instant: Date, zone: string): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(instant);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "HH:MM" of an instant in a zone. */
export function timeIn(instant: Date, zone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instant);
}

export function parseYearMonth(raw: string | undefined, fallbackDate: string): YearMonth {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(raw ?? "");
  const [y, mo] = m ? [Number(m[1]), Number(m[2])] : [Number(fallbackDate.slice(0, 4)), Number(fallbackDate.slice(5, 7))];
  return { year: Math.min(Math.max(y, 1900), 2200), month: mo };
}

export const ymKey = ({ year, month }: YearMonth) => `${year}-${String(month).padStart(2, "0")}`;
export const monthLabel = ({ year, month }: YearMonth) => `${MONTHS[month - 1]} ${year}`;
export const shiftMonth = ({ year, month }: YearMonth, by: number): YearMonth => {
  const i = year * 12 + (month - 1) + by;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
};
const daysIn = ({ year, month }: YearMonth) => new Date(Date.UTC(year, month, 0)).getUTCDate();
export const monthRange = (ym: YearMonth) => ({ start: `${ymKey(ym)}-01`, end: `${ymKey(ym)}-${String(daysIn(ym)).padStart(2, "0")}` });

/** Weeks (Monday first) of civil dates; null pads days outside the month. */
export function monthGrid(ym: YearMonth): (string | null)[][] {
  const first = (new Date(Date.UTC(ym.year, ym.month - 1, 1)).getUTCDay() + 6) % 7; // 0 = Monday
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= daysIn(ym); d++) cells.push(`${ymKey(ym)}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Whole days from `today` to `date` (both civil dates). */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
}

export type Urgency = { tone: "danger" | "warning" | "info" | "neutral"; text: string };
export function urgency(days: number): Urgency {
  if (days < 0) return { tone: "neutral", text: "Passed" };
  if (days === 0) return { tone: "danger", text: "Today" };
  if (days === 1) return { tone: "danger", text: "Tomorrow" };
  if (days <= 3) return { tone: "danger", text: `In ${days} days` };
  if (days <= 7) return { tone: "warning", text: `In ${days} days` };
  if (days <= 30) return { tone: "info", text: `In ${days} days` };
  return { tone: "neutral", text: `In ${days} days` };
}
