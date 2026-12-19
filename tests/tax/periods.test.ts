import { describe, it, expect } from "vitest";
import { periodRange, periodOfDate, filingDeadline, daysBetween } from "@/lib/tax/periods";

describe("periodRange", () => {
  it("quý 4/2026", () => {
    expect(periodRange("Q", 2026, 4)).toEqual({ kind: "Q", key: "2026-Q4", start: "2026-10-01", end: "2026-12-31", label: "Quý 4/2026" });
  });
  it("tháng 2/2028 năm nhuận", () => {
    expect(periodRange("M", 2028, 2).end).toBe("2028-02-29");
    expect(periodRange("M", 2028, 2).key).toBe("2028-M02");
  });
  it("năm", () => {
    expect(periodRange("Y", 2026, 1)).toMatchObject({ key: "2026", start: "2026-01-01", end: "2026-12-31" });
  });
});

describe("periodOfDate", () => {
  it("theo tần suất khai", () => {
    expect(periodOfDate("quarter", "2026-11-05").key).toBe("2026-Q4");
    expect(periodOfDate("month", "2026-11-05").key).toBe("2026-M11");
    expect(periodOfDate("year", "2026-11-05").key).toBe("2026");
  });
});

describe("filingDeadline", () => {
  it("quý: ngày cuối tháng đầu quý sau", () => {
    expect(filingDeadline(periodRange("Q", 2026, 4))).toBe("2027-01-31");
    expect(filingDeadline(periodRange("Q", 2027, 1))).toBe("2027-04-30");
  });
  it("tháng: ngày 20 tháng sau", () => {
    expect(filingDeadline(periodRange("M", 2026, 12))).toBe("2027-01-20");
  });
  it("năm: 31/01 năm sau", () => {
    expect(filingDeadline(periodRange("Y", 2026, 1))).toBe("2027-01-31");
  });
});

describe("daysBetween", () => {
  it("đếm ngày", () => {
    expect(daysBetween("2026-12-19", "2027-01-31")).toBe(43);
  });
});
