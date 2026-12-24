// Courses whose term is over but whose grade never made it into the app.
//
// A course imported mid-term is stored as in progress and stays that way until
// the student re-uploads a transcript or types the grade in. Once Yale's grades
// for the term are due (lib/academicTerm.ts), the app asks for them, and keeps
// asking until none are left.

import { compareTermNames, isPastTerm } from "@/lib/academicTerm";
import { isTemporaryMark } from "@/lib/grades";
import type { Course } from "@/lib/types";

export interface UngradedTerm {
  /** `"Fall 2026"` */
  name: string;
  courses: Course[];
}

/**
 * Finished Fall and Spring terms that still have ungraded courses, newest
 * first. An ABX is left out: it is expected to outlast its term.
 */
export function ungradedTerms(
  courses: Course[],
  now: Date = new Date(),
): UngradedTerm[] {
  const byTerm = new Map<string, Course[]>();
  for (const course of courses) {
    const name = `${course.semester} ${course.year}`;
    if (
      course.status !== "in-progress" ||
      course.skipped ||
      isTemporaryMark(course.grade) ||
      !isPastTerm(name, now)
    ) {
      continue;
    }
    byTerm.set(name, [...(byTerm.get(name) ?? []), course]);
  }
  return Array.from(byTerm, ([name, list]) => ({ name, courses: list })).sort(
    (a, b) => compareTermNames(b.name, a.name),
  );
}
