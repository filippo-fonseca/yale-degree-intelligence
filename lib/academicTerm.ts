// Canonical academic-term math. Every surface that needs to know "what term is
// it right now" must go through here, so the app never disagrees with itself.
//
// The rule, in one line: a term stays current until Yale's grades for it are
// due, and the next one takes over at that moment. Fall 2026 ends on January 4,
// 2027 at 5 p.m.; Spring 2027 ends on May 19, 2027 at 5 p.m. The same moment
// starts the prompt to update grades (lib/ungradedCourses.ts), so the app never
// asks about a term it still calls current.
//
// This is calendar math only. It says nothing about the stored status of a
// student's courses; a transcript that still lists spring courses as
// "in-progress" does not make Spring the current term.

export type Term = "Spring" | "Fall";

export interface AcademicTerm {
  term: Term;
  year: number;
}

// Chronological order within a year.
const TERM_ORDER: Record<Term, number> = { Spring: 0, Fall: 1 };

// Grades are due at 5 p.m. in New Haven, which is UTC-5 in January and UTC-4 in
// May. Working in UTC gives every device, and the server, the same answer.
const FALL_DUE_HOUR_UTC = 22;
const SPRING_DUE_HOUR_UTC = 21;

/**
 * When grades for `term` are due, for students who are not graduating.
 *
 * Fall: the first weekday after January 2, as Yale's instructor handbook puts
 * it. Spring: seven days after exams end, which is the Wednesday twelve days
 * before Memorial Day. Both match the registrar's dates for 2024 to 2026, and
 * fall's for January 2027. If Yale ever departs from the pattern, this is the
 * one place to change.
 */
export function gradesDueAt({ term, year }: AcademicTerm): Date {
  if (term === "Fall") {
    const due = new Date(Date.UTC(year + 1, 0, 3, FALL_DUE_HOUR_UTC));
    while (due.getUTCDay() === 0 || due.getUTCDay() === 6) {
      due.setUTCDate(due.getUTCDate() + 1);
    }
    return due;
  }
  const may31 = new Date(Date.UTC(year, 4, 31));
  const memorialDay = 31 - ((may31.getUTCDay() + 6) % 7);
  return new Date(Date.UTC(year, 4, memorialDay - 12, SPRING_DUE_HOUR_UTC));
}

/** The current term on `date` (defaults to now). */
export function getCurrentTerm(date: Date = new Date()): AcademicTerm {
  const year = date.getUTCFullYear();
  if (date < gradesDueAt({ term: "Fall", year: year - 1 })) {
    return { term: "Fall", year: year - 1 };
  }
  if (date < gradesDueAt({ term: "Spring", year })) {
    return { term: "Spring", year };
  }
  return { term: "Fall", year };
}

/** `{ term: "Fall", year: 2026 }` becomes `"Fall 2026"`. */
export function formatTerm(term: AcademicTerm): string {
  return `${term.term} ${term.year}`;
}

/** The current term as a display name, e.g. `"Fall 2026"`. */
export function currentTermName(date: Date = new Date()): string {
  return formatTerm(getCurrentTerm(date));
}

/** Parse `"Fall 2026"`. Returns null for anything that is not a term name. */
export function parseTermName(name: string): AcademicTerm | null {
  const [term, yearStr] = (name ?? "").trim().split(/\s+/);
  if (term !== "Spring" && term !== "Fall") return null;
  const year = parseInt(yearStr, 10);
  if (!Number.isFinite(year)) return null;
  return { term, year };
}

/**
 * Chronological comparison of two term names, suitable for `Array.sort`.
 * Negative when `a` comes first. Unparseable names sort last.
 */
export function compareTermNames(a: string, b: string): number {
  const pa = parseTermName(a);
  const pb = parseTermName(b);
  if (!pa && !pb) return 0;
  if (!pa) return 1;
  if (!pb) return -1;
  if (pa.year !== pb.year) return pa.year - pb.year;
  return TERM_ORDER[pa.term] - TERM_ORDER[pb.term];
}

/** True when `name` is the current term on `date`. */
export function isCurrentTerm(name: string, date: Date = new Date()): boolean {
  const parsed = parseTermName(name);
  if (!parsed) return false;
  return compareTermNames(name, currentTermName(date)) === 0;
}

/** True when `name` is strictly earlier than the current term. */
export function isPastTerm(name: string, date: Date = new Date()): boolean {
  const parsed = parseTermName(name);
  if (!parsed) return false;
  return compareTermNames(name, currentTermName(date)) < 0;
}
