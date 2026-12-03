import { describe, expect, it } from "vitest";
import { calendarDateLabel, calendarDayRange } from "../src/calendar.js";

// The proactive engine used to label days with `toISOString().slice(0, 10)`,
// which is the UTC day. In UTC+8 that label flips at 08:00 local time, so
// early-morning activity landed on the previous day and the same local day
// produced two different review identities. These tests pin the local answer.

describe("calendarDateLabel", () => {
  it("uses the local calendar day, not the UTC day", () => {
    // 2026-12-02 07:00 in UTC+8 is still 2026-12-01 in UTC.
    const instant = new Date("2026-12-01T23:00:00.000Z");
    expect(calendarDateLabel(instant, "Asia/Shanghai")).toBe("2026-12-02");
    expect(instant.toISOString().slice(0, 10)).toBe("2026-12-01");
  });

  it("is stable across the whole local day", () => {
    for (const hour of [0, 1, 7, 8, 12, 23]) {
      const local = `2026-12-02T${String(hour).padStart(2, "0")}:30:00+08:00`;
      expect(calendarDateLabel(new Date(local), "Asia/Shanghai")).toBe("2026-12-02");
    }
  });

  it("follows the supplied zone rather than the process zone", () => {
    const instant = new Date("2026-12-01T23:00:00.000Z");
    expect(calendarDateLabel(instant, "UTC")).toBe("2026-12-01");
    expect(calendarDateLabel(instant, "Asia/Shanghai")).toBe("2026-12-02");
  });
});

describe("calendarDayRange", () => {
  it("brackets the local midnight-to-midnight window in UTC", () => {
    const range = calendarDayRange(new Date("2026-12-02T07:00:00+08:00"), "Asia/Shanghai");
    expect(range.label).toBe("2026-12-02");
    // Local 2026-12-02 00:00 +08:00 == 2026-12-01T16:00Z; next local midnight == 2026-12-02T16:00Z.
    expect(range.startIso).toBe("2026-12-01T16:00:00.000Z");
    expect(range.endIso).toBe("2026-12-02T16:00:00.000Z");
  });

  it("covers an event from the local early morning", () => {
    const range = calendarDayRange(new Date("2026-12-02T07:00:00+08:00"), "Asia/Shanghai");
    const earlyMorning = new Date("2026-12-02T03:00:00+08:00").toISOString();
    expect(earlyMorning >= range.startIso && earlyMorning < range.endIso).toBe(true);
  });

  it("excludes the same UTC day but a different local day", () => {
    const range = calendarDayRange(new Date("2026-12-02T07:00:00+08:00"), "Asia/Shanghai");
    // Local 2026-12-03 01:00 is inside the UTC day 2026-12-02 but outside this window.
    const nextLocalDay = new Date("2026-12-03T01:00:00+08:00").toISOString();
    expect(nextLocalDay < range.endIso).toBe(false);
  });

  it("has a non-zero width and starts before it ends", () => {
    for (const zone of ["UTC", "Asia/Shanghai", "America/New_York", "Europe/Berlin"]) {
      const range = calendarDayRange(new Date("2026-12-02T12:00:00Z"), zone);
      expect(Date.parse(range.endIso)).toBeGreaterThan(Date.parse(range.startIso));
      expect(range.endIso > range.startIso).toBe(true);
    }
  });
});

describe("calendarDayRange honours the requested zone regardless of the process zone", () => {
  // CI runs in UTC. The first implementation built the day with
  // `new Date(y, m, d)`, which uses the *process* zone, so a caller asking for
  // Asia/Shanghai silently got UTC midnights — the Windows/UTC runners failed
  // while a UTC+8 laptop passed. These cases pin the conversion.
  it("returns Asia/Shanghai midnights even when the process zone is UTC", () => {
    const previous = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      const range = calendarDayRange(new Date("2026-12-02T07:00:00+08:00"), "Asia/Shanghai");
      expect(range.label).toBe("2026-12-02");
      expect(range.startIso).toBe("2026-12-01T16:00:00.000Z");
      expect(range.endIso).toBe("2026-12-02T16:00:00.000Z");
    } finally {
      if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
    }
  });

  it("returns New York midnights across a DST boundary", () => {
    // 2026-11-01 is the US fall-back day: the local day is 25 hours long.
    const range = calendarDayRange(new Date("2026-11-01T12:00:00-04:00"), "America/New_York");
    expect(range.label).toBe("2026-11-01");
    expect(range.startIso).toBe("2026-11-01T04:00:00.000Z");
    expect(range.endIso).toBe("2026-11-02T05:00:00.000Z");
    expect(Date.parse(range.endIso) - Date.parse(range.startIso)).toBe(25 * 60 * 60 * 1000);
  });

  it("keeps a fixed 24-hour window on a normal day", () => {
    const range = calendarDayRange(new Date("2026-12-02T12:00:00-05:00"), "America/New_York");
    expect(Date.parse(range.endIso) - Date.parse(range.startIso)).toBe(24 * 60 * 60 * 1000);
  });
});
