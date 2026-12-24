import { describe, it, expect } from "vitest";
import { ungradedTerms } from "./ungradedCourses";
import type { Course } from "./types";

const course = (over: Partial<Course>): Course => ({
  id: over.code ?? "x",
  code: "CPSC 2010",
  grade: null,
  semester: "Fall",
  year: 2026,
  userId: "u",
  status: "in-progress",
  credits: 1,
  ...over,
});

const beforeDue = new Date("2027-01-04T21:59:00Z");
const afterDue = new Date("2027-01-04T22:00:00Z");

describe("ungradedTerms", () => {
  it("asks for fall grades only once they are due", () => {
    const courses = [course({})];
    expect(ungradedTerms(courses, beforeDue)).toEqual([]);
    expect(ungradedTerms(courses, afterDue)).toEqual([
      { name: "Fall 2026", courses },
    ]);
  });

  it("asks for spring grades from the May deadline", () => {
    const courses = [course({ semester: "Spring", year: 2027 })];
    expect(ungradedTerms(courses, new Date("2027-05-19T20:59:00Z"))).toEqual(
      [],
    );
    expect(
      ungradedTerms(courses, new Date("2027-05-19T21:00:00Z")),
    ).toHaveLength(1);
  });

  it("keeps asking months later", () => {
    expect(
      ungradedTerms([course({})], new Date("2027-04-01T12:00:00Z")),
    ).toHaveLength(1);
  });

  it("stops once every course is settled", () => {
    expect(
      ungradedTerms(
        [
          course({ grade: "A", status: "completed" }),
          course({ grade: "ABX" }),
          course({ skipped: true }),
        ],
        afterDue,
      ),
    ).toEqual([]);
  });

  it("ignores the new term and lists older ones newest first", () => {
    const terms = ungradedTerms(
      [
        course({ semester: "Spring", year: 2026 }),
        course({ semester: "Spring", year: 2027 }),
        course({}),
        course({ code: "MATH 1200" }),
      ],
      afterDue,
    );
    expect(terms.map((t) => [t.name, t.courses.length])).toEqual([
      ["Fall 2026", 2],
      ["Spring 2026", 1],
    ]);
  });
});
