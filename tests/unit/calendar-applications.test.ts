// Category: UNIT. AGI-L1-007 calendar helpers, application lifecycle rules and honest navigation flags.
import { describe, expect, it } from "vitest";
import { allowedNext, canRecordSubmission, transitionError } from "@/lib/application-rules";
import { dateIn, daysUntil, monthGrid, monthRange, parseYearMonth, shiftMonth, timeIn, urgency } from "@/lib/calendar";
import { NAVIGATION } from "@/lib/navigation";
import { ROUTE_INVENTORY } from "@/server/auth/routes";
import { zonedToInstant } from "@/server/data/opportunities";

describe("calendar helpers", () => {
  it("shows an exact instant on its Addis Ababa civil date and time, with the original zone kept", () => {
    // 23:30 on 30 April in Paris (UTC+2, summer time) is 00:30 on 1 May in Addis Ababa (UTC+3).
    const instant = zonedToInstant("2027-04-30", "23:30", "Europe/Paris");
    expect(instant.toISOString()).toBe("2027-04-30T21:30:00.000Z");
    expect(dateIn(instant, "Africa/Addis_Ababa")).toBe("2027-05-01");
    expect(timeIn(instant, "Africa/Addis_Ababa")).toBe("00:30");
    expect(timeIn(instant, "Europe/Paris")).toBe("23:30");
  });

  it("converts correctly across a daylight-saving boundary", () => {
    // New York switches to EDT on 14 March 2027: 09:00 local is 14:00 UTC before, 13:00 UTC after.
    expect(zonedToInstant("2027-03-13", "09:00", "America/New_York").toISOString()).toBe("2027-03-13T14:00:00.000Z");
    expect(zonedToInstant("2027-03-15", "09:00", "America/New_York").toISOString()).toBe("2027-03-15T13:00:00.000Z");
  });

  it("builds Monday-first month grids with padding and correct month ranges", () => {
    const feb = monthGrid({ year: 2027, month: 2 }); // 1 Feb 2027 is a Monday; 28 days
    expect(feb).toHaveLength(4);
    expect(feb[0]![0]).toBe("2027-02-01");
    const dec = monthGrid({ year: 2026, month: 12 }); // 1 Dec 2026 is a Tuesday
    expect(dec[0]![0]).toBeNull();
    expect(dec[0]![1]).toBe("2026-12-01");
    expect(dec.flat().filter(Boolean)).toHaveLength(31);
    expect(monthRange({ year: 2028, month: 2 })).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });

  it("parses and shifts months safely", () => {
    expect(parseYearMonth("2027-13", "2026-12-02")).toEqual({ year: 2026, month: 12 });
    expect(parseYearMonth("'; drop", "2026-12-02")).toEqual({ year: 2026, month: 12 });
    expect(parseYearMonth("2027-01", "2026-12-02")).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
  });

  it("grades urgency by days remaining", () => {
    expect(daysUntil("2026-12-05", "2026-12-02")).toBe(3);
    expect(urgency(0).text).toBe("Today");
    expect(urgency(3).tone).toBe("danger");
    expect(urgency(6).tone).toBe("warning");
    expect(urgency(20).tone).toBe("info");
    expect(urgency(-1).text).toBe("Passed");
  });
});

describe("application lifecycle", () => {
  it("never treats shortlisting or preparation as submission", () => {
    expect(transitionError("ready", "submitted", false)).toMatch(/Record the submission/);
    expect(transitionError("shortlisted", "interview", false)).not.toBeNull();
    expect(transitionError("preparing", "accepted", false)).not.toBeNull();
    expect(allowedNext("shortlisted", false)).toEqual(["preparing", "ready", "withdrawn"]);
  });

  it("allows outcomes only after a recorded submission and keeps closed applications closed", () => {
    expect(allowedNext("submitted", true)).toEqual(["interview", "accepted", "rejected", "withdrawn"]);
    expect(transitionError("submitted", "accepted", false)).toMatch(/submission first/);
    expect(allowedNext("rejected", true)).toEqual([]);
    expect(transitionError("withdrawn", "preparing", true)).toMatch(/closed/);
    expect(canRecordSubmission("ready")).toBe(true);
    expect(canRecordSubmission("accepted")).toBe(false);
  });
});

describe("navigation flags", () => {
  it("marks a destination available only when its guarded route exists", () => {
    for (const item of NAVIGATION.flatMap((g) => g.items)) {
      if (item.available) expect(ROUTE_INVENTORY[item.href], item.href).toBe("founder");
      else expect(ROUTE_INVENTORY[item.href], item.href).toBeUndefined();
    }
  });
});
