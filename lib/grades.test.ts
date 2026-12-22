import { describe, expect, it } from "vitest";
import type { Course } from "@/lib/types";
import { computeGPA } from "@/lib/gpa";
import {
  COURSE_GRADES,
  gradeSortRank,
  normalizeTranscriptGrade,
  statusForGrade,
  withGradeStatus,
} from "@/lib/grades";
import { parseTranscriptLine } from "@/lib/transcriptLine";
import { bucketCourses } from "@/lib/utils/courseBuckets";
import {
  computeAcademicStatsSummary,
  getEarnedCredits,
} from "@/lib/utils/academicStats";
import {
  countingDistributionals,
  isCreditDFailCourse,
} from "@/lib/utils/creditDFail";

const course = (code: string, grade: string | null, extra: Partial<Course> = {}): Course => ({
  id: code,
  code,
  grade,
  semester: "Fall",
  year: 2026,
  userId: "u",
  status: statusForGrade(grade),
  credits: 1,
  ...extra,
});

describe("grade list", () => {
  it("offers pass, credit and ABX next to the letters", () => {
    expect(COURSE_GRADES).toEqual(expect.arrayContaining(["A", "F", "P", "CR", "ABX"]));
  });

  it("sorts letters first, then settled marks, then open ones", () => {
    const sorted = ["ABX", "CR", "F", null, "P", "A"].sort(
      (a, b) => gradeSortRank(b) - gradeSortRank(a),
    );
    expect(sorted).toEqual(["A", "F", "P", "CR", "ABX", null]);
  });
});

describe("statusForGrade", () => {
  it("completes a course on P, CR, F and letters", () => {
    for (const g of ["P", "CR", "F", "A-"]) expect(statusForGrade(g)).toBe("completed");
  });

  it("keeps a course open on ABX and while in progress", () => {
    for (const g of ["ABX", "abx ", "In Progress", "IP", "", null]) {
      expect(statusForGrade(g)).toBe("in-progress");
    }
  });
});

describe("withGradeStatus", () => {
  it("reopens an ABX course that was stored as completed", () => {
    expect(withGradeStatus(course("X", "ABX", { status: "completed" })).status).toBe("in-progress");
  });

  it("leaves passes, ungraded completed courses and skips alone", () => {
    for (const c of [
      course("X", "P"),
      course("X", null, { status: "completed" }),
      course("X", null, { status: "completed", skipped: true }),
    ]) {
      expect(withGradeStatus(c)).toBe(c);
    }
  });
});

describe("a transcript with P and ABX", () => {
  const courses = [course("A 1", "A"), course("B 1", "B"), course("P 1", "P"), course("X 1", "ABX")];

  it("keeps both out of the GPA", () => {
    expect(computeGPA(courses)).toMatchObject({ gpa: 3.5, gradedCredits: 2 });
    expect(computeAcademicStatsSummary(courses)?.gpa).toBe("3.50");
  });

  it("gives credit for the pass and none yet for the ABX", () => {
    expect(getEarnedCredits(courses)).toBe(3);
    expect(getEarnedCredits([course("X 1", "ABX", { status: "completed" })])).toBe(0);
  });

  it("counts the pass as completed and the ABX as in progress for requirements", () => {
    const buckets = bucketCourses(courses);
    expect(buckets.completedCourseCodes).toContain("P 1");
    expect(buckets.inProgressCourseCodes).toEqual(["X 1"]);
  });

  it("never turns a GPA into NaN when nothing has a letter grade", () => {
    expect(computeGPA([course("P 1", "P"), course("X 1", "ABX")]).gpa).toBeNull();
  });
});

describe("pass/fail and distributionals", () => {
  const p = { code: "TEST 1", grade: "P", distributionals: ["Hu", "WR"] };

  it("does not count a P, which is not a letter grade", () => {
    expect(countingDistributionals(p)).toEqual([]);
  });

  it("is not treated as Credit/D/Fail by the major engine", () => {
    expect(isCreditDFailCourse(p)).toBe(false);
  });
});

describe("parseTranscriptLine", () => {
  const line = (grade: string) => `- MENG 4711: Special Projects — ${grade} (1.0) [Sc]`;

  it("reads each kind of grade", () => {
    const cases: [string, string, string][] = [
      ["A-", "A-", "completed"],
      ["P", "P", "completed"],
      ["Pass", "P", "completed"],
      ["Fail", "F", "completed"],
      ["CR", "CR", "completed"],
      ["ABX", "ABX", "in-progress"],
      ["IP", "In Progress", "in-progress"],
      ["In Progress", "In Progress", "in-progress"],
    ];
    for (const [raw, grade, status] of cases) {
      expect(parseTranscriptLine(line(raw)), raw).toEqual({
        code: "MENG 4711",
        grade,
        status,
        credits: 1,
        distributionals: "Sc",
      });
    }
  });

  it("ignores lines that are not courses", () => {
    expect(parseTranscriptLine("Semester: Fall 2026")).toBeNull();
    expect(parseTranscriptLine("")).toBeNull();
  });

  it("normalizes printed dashes and case", () => {
    expect(normalizeTranscriptGrade(" b– ")).toBe("B-");
  });
});
