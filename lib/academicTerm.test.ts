import { describe, it, expect } from "vitest";
import {
  getCurrentTerm,
  gradesDueAt,
  formatTerm,
  currentTermName,
  parseTermName,
  compareTermNames,
  isCurrentTerm,
  isPastTerm,
} from "./academicTerm";

const at = (year: number, month1Indexed: number, day: number) =>
  new Date(year, month1Indexed - 1, day, 12, 0, 0);

describe("gradesDueAt", () => {
  it("matches the registrar's published fall deadlines", () => {
    const due = (year: number) =>
      gradesDueAt({ term: "Fall", year }).toISOString();
    expect(due(2024)).toBe("2025-01-03T22:00:00.000Z");
    expect(due(2025)).toBe("2026-01-05T22:00:00.000Z");
    expect(due(2026)).toBe("2027-01-04T22:00:00.000Z");
  });

  it("matches the registrar's published spring deadlines", () => {
    const due = (year: number) =>
      gradesDueAt({ term: "Spring", year }).toISOString();
    expect(due(2024)).toBe("2024-05-15T21:00:00.000Z");
    expect(due(2025)).toBe("2025-05-14T21:00:00.000Z");
    expect(due(2026)).toBe("2026-05-13T21:00:00.000Z");
  });

  it("projects May 19 for spring 2027", () => {
    expect(gradesDueAt({ term: "Spring", year: 2027 }).toISOString()).toBe(
      "2027-05-19T21:00:00.000Z",
    );
  });
});

describe("getCurrentTerm", () => {
  it("is Spring from mid January to early May", () => {
    for (const month of [1, 2, 3, 4]) {
      expect(currentTermName(at(2026, month, 15))).toBe("Spring 2026");
    }
    expect(currentTermName(at(2026, 5, 10))).toBe("Spring 2026");
  });

  it("is Fall from late May through December", () => {
    for (const month of [6, 7, 8, 9, 10, 11, 12]) {
      expect(currentTermName(at(2026, month, 15))).toBe("Fall 2026");
    }
    expect(currentTermName(at(2026, 5, 20))).toBe("Fall 2026");
  });

  it("stays in Fall over New Year, until grades are due", () => {
    expect(currentTermName(at(2026, 12, 31))).toBe("Fall 2026");
    expect(currentTermName(at(2027, 1, 1))).toBe("Fall 2026");
    expect(currentTermName(new Date("2027-01-04T21:59:59Z"))).toBe("Fall 2026");
    expect(currentTermName(new Date("2027-01-04T22:00:00Z"))).toBe(
      "Spring 2027",
    );
  });

  it("moves from Spring to Fall when spring grades are due", () => {
    expect(currentTermName(new Date("2027-05-19T20:59:59Z"))).toBe(
      "Spring 2027",
    );
    expect(currentTermName(new Date("2027-05-19T21:00:00Z"))).toBe("Fall 2027");
  });

  it("reports Fall 2026 for the day the bug was reported", () => {
    expect(currentTermName(at(2026, 7, 21))).toBe("Fall 2026");
  });
});

describe("formatTerm and parseTermName", () => {
  it("round-trips a term", () => {
    const term = getCurrentTerm(at(2026, 7, 21));
    expect(formatTerm(term)).toBe("Fall 2026");
    expect(parseTermName("Fall 2026")).toEqual(term);
  });

  it("returns null for names that are not terms", () => {
    expect(parseTermName("Summer 2026")).toBeNull();
    expect(parseTermName("Fall")).toBeNull();
    expect(parseTermName("")).toBeNull();
  });
});

describe("compareTermNames", () => {
  it("orders by year, then Spring before Fall", () => {
    expect(compareTermNames("Spring 2026", "Fall 2026")).toBeLessThan(0);
    expect(compareTermNames("Fall 2025", "Spring 2026")).toBeLessThan(0);
    expect(compareTermNames("Fall 2026", "Fall 2026")).toBe(0);
    expect(compareTermNames("Fall 2027", "Spring 2027")).toBeGreaterThan(0);
  });

  it("sorts a grid of semesters chronologically", () => {
    const sorted = [
      "Fall 2026",
      "Spring 2026",
      "Spring 2027",
      "Fall 2025",
    ].sort(compareTermNames);
    expect(sorted).toEqual([
      "Fall 2025",
      "Spring 2026",
      "Fall 2026",
      "Spring 2027",
    ]);
  });
});

describe("isCurrentTerm and isPastTerm on 2026-07-21", () => {
  const today = at(2026, 7, 21);

  it("makes Fall 2026 current, not Spring 2026", () => {
    expect(isCurrentTerm("Fall 2026", today)).toBe(true);
    expect(isCurrentTerm("Spring 2026", today)).toBe(false);
  });

  it("makes Spring 2026 and everything before it past", () => {
    expect(isPastTerm("Spring 2026", today)).toBe(true);
    expect(isPastTerm("Fall 2025", today)).toBe(true);
  });

  it("leaves the current term and later terms not past", () => {
    expect(isPastTerm("Fall 2026", today)).toBe(false);
    expect(isPastTerm("Spring 2027", today)).toBe(false);
  });

  it("still calls Spring current until its grades are due", () => {
    const may12 = at(2026, 5, 12);
    expect(isCurrentTerm("Spring 2026", may12)).toBe(true);
    expect(isPastTerm("Spring 2026", may12)).toBe(false);
    expect(isCurrentTerm("Fall 2026", may12)).toBe(false);
  });

  it("is false for names it cannot parse", () => {
    expect(isCurrentTerm("Summer 2026", today)).toBe(false);
    expect(isPastTerm("Summer 2026", today)).toBe(false);
  });
});
