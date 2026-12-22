// Every grade a course can carry, and what each one means, in one place.
//
// Letter grades live in `gradePoints` (lib/constants.ts) and are the only ones
// that move a GPA. The rest are marks:
//
//   P    Pass, on a pass/fail course (independent study, some professional
//        school courses). Earns credit, stays out of the GPA. A failed
//        pass/fail course is an ordinary F.
//   CR   Credit, on a course taken Credit/D/Fail. Earns credit, no GPA.
//   ABX  Authorized absence from the final exam. Temporary: the makeup exam
//        replaces it with a real grade, and the registrar turns it into NM
//        (no mark) if the exam never happens. Until then the course is
//        unfinished, so it earns no credit yet and reads as in progress.

import { gradePoints } from "@/lib/constants";
import type { Course } from "@/lib/types";

/** What the app stores or shows for a course that has no grade yet. */
export const IN_PROGRESS_GRADE = "In Progress";

/** Best to worst. */
export const LETTER_GRADES = Object.keys(gradePoints);

/** Marks a student can pick that never enter the GPA, in dropdown order. */
export const MARK_GRADES = ["P", "CR", "ABX"] as const;

/** Everything a course can be graded, for the grade pickers. */
export const COURSE_GRADES: string[] = [...LETTER_GRADES, ...MARK_GRADES];

const MARK_LABELS: Record<string, string> = {
  P: "P (Pass)",
  CR: "CR (Credit/D/Fail)",
  ABX: "ABX (Exam postponed)",
};

/** A grade as a picker lists it: letters as they are, marks spelled out. */
export function gradeOptionLabel(grade: string): string {
  return MARK_LABELS[grade] ?? grade;
}

/** ABX, plus Yale's other two temporary marks a transcript can print. */
const TEMPORARY_MARKS = new Set(["ABX", "TI", "INC"]);

const normalize = (grade?: string | null): string =>
  (grade ?? "").trim().toUpperCase();

/** True for a mark that stands in for a grade still to come, such as ABX. */
export function isTemporaryMark(grade?: string | null): boolean {
  return TEMPORARY_MARKS.has(normalize(grade));
}

/** The status a transcript course has when it carries this grade. */
export function statusForGrade(
  grade?: string | null,
): "completed" | "in-progress" {
  const g = normalize(grade);
  return g === "" || g === "IN PROGRESS" || g === "IP" || TEMPORARY_MARKS.has(g)
    ? "in-progress"
    : "completed";
}

/**
 * Corrects a stored course whose grade says it is unfinished but whose status
 * says completed. ABX courses were saved that way before this rule existed.
 * A completed course with no grade at all is left alone: that is a transcript
 * without a grade column, not a pending one.
 */
export function withGradeStatus<
  T extends Pick<Course, "status" | "grade" | "skipped">,
>(course: T): T {
  if (course.status !== "completed" || course.skipped || !course.grade) {
    return course;
  }
  return statusForGrade(course.grade) === "in-progress"
    ? { ...course, status: "in-progress" }
    : course;
}

const TRANSCRIPT_SPELLINGS: Record<string, string> = {
  IP: IN_PROGRESS_GRADE,
  "IN PROGRESS": IN_PROGRESS_GRADE,
  PASS: "P",
  FAIL: "F",
  CREDIT: "CR",
};

/** One spelling per grade, whichever way the transcript printed it. */
export function normalizeTranscriptGrade(raw: string): string {
  const g = normalize(raw).replace(/[–—]/g, "-");
  return TRANSCRIPT_SPELLINGS[g] ?? g;
}

/**
 * Sort rank, higher first: letters by grade points, then the marks that
 * settled the course (P, CR), then everything still open.
 */
export function gradeSortRank(grade?: string | null): number {
  const g = normalize(grade);
  if (g in gradePoints) return gradePoints[g];
  if (g === "P") return -1;
  if (g === "CR") return -2;
  return isTemporaryMark(g) ? -3 : -4;
}
