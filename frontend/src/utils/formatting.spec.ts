import { describe, expect, it } from "vitest";
import { formatDataVersionTimestamp, formatUtcDate } from "./formatting";

describe("formatDataVersionTimestamp", () => {
  it("formats the timestamp in UTC with an explicit relative age", () => {
    expect(
      formatDataVersionTimestamp(
        "2026-05-07T10:49:33.000Z",
        new Date("2026-05-10T10:49:33.000Z"),
        "en-US",
      ),
    ).toBe("2026-05-07 10:49:33 UTC (3 days ago)");
  });

  it("treats timestamps without a timezone as UTC", () => {
    expect(
      formatDataVersionTimestamp(
        "2026-05-07T10:49:33",
        new Date("2026-05-14T10:49:33.000Z"),
        "en-US",
      ),
    ).toBe("2026-05-07 10:49:33 UTC (1 week ago)");
  });
});

describe("formatUtcDate", () => {
  it("formats an ISO timestamp as YYYY-MM-DD in UTC", () => {
    expect(formatUtcDate("2026-12-16T23:30:00+02:00")).toBe("2026-12-16");
  });

  it("returns an empty string for invalid dates", () => {
    expect(formatUtcDate("not-a-date")).toBe("");
  });
});
