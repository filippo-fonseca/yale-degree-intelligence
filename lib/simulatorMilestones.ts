/**
 * The Simulator's distributional feed: one plan-wide view of a student's
 * courses, built once and read by both surfaces that need it.
 *
 * Two things go wrong if the canvas is fed to those surfaces raw.
 *
 * 1. A course may only count toward ONE of the five area/skill requirements,
 *    which is what `allocateMilestoneCourses` decides. Feeding planned courses
 *    their raw tag list let a planned "Hu, WR" course count toward both, while
 *    the same course on the transcript counted once.
 * 2. Credits are real numbers. A half-credit planned course fed as a bare tag
 *    list was tallied as a full credit, because that is the only thing a bare
 *    tag list can mean.
 *
 * Both are fixed by routing planned coursework through exactly the allocation
 * the transcript already uses, with the course's real credits attached.
 *
 * The milestone feed is the same course set shaped for
 * `evaluateDistributionalMilestones`, which needs the TERM a course sits in:
 * promotion milestones are cumulative deadlines, so a course planned for
 * senior spring cannot fill a sophomore-year slot.
 */

import type { Course } from "@/lib/types";
import { getCourseCreditsFromCode } from "@/lib/courseCatalog";
import { ALLOC_REQS, filledCredits } from "@/lib/distributionalAllocation";
import type { DistTallyInput } from "@/lib/distributionalTally";
import {
  allocateMilestoneCourses,
  sortForDisplay,
  toMilestoneCourseInputs,
  type MilestoneCourseInput,
} from "@/lib/distributionalMilestones";
import { effectiveDistributionals } from "@/lib/utils/effectiveDistributionals";
import { withEnglishLanguageRule } from "@/lib/languageRequirement";
import { countingDistributionals } from "@/lib/utils/creditDFail";
import { isCurrentTerm, parseTermName } from "@/lib/academicTerm";

/** The shape of a canvas column. Structurally the Simulator's `Semester`. */
export type PlanSemesterLike = {
  name: string;
  courses: Course[];
};

/**
 * Language levels are a separate axis from the five allocated requirements, so
 * they survive allocation untouched and are reported alongside whatever
 * requirement the course was allocated to.
 */
const LANGUAGE_LEVELS = new Set(["L1", "L2", "L3", "L4", "L5"]);

/**
 * A course's real credit value: what the student stored, else what the catalog
 * says about the code, else one credit.
 */
export function planCourseCredits(course: Course): number {
  if (typeof course.credits === "number" && course.credits > 0) {
    return course.credits;
  }
  const fromCatalog = getCourseCreditsFromCode(course.code);
  return typeof fromCatalog === "number" && fromCatalog > 0 ? fromCatalog : 1;
}

/** A canvas course together with the term column it sits in. */
export type PlannedPlacement = { course: Course; term: string };

function isRealCourse(course: Course | null | undefined): course is Course {
  return !!course?.code && !course.skipped && course.status !== "skipped";
}

/**
 * The courses the plan schedules but the student has not taken.
 *
 * A code already on the transcript is dropped: the transcript wins, because it
 * carries a grade and a settled term. First placement wins for a code that
 * somehow appears in two columns, matching the rest of the Simulator.
 */
export function collectPlannedPlacements(
  semesters: PlanSemesterLike[],
  takenCodes: Iterable<string> = [],
): PlannedPlacement[] {
  const seen = new Set<string>(takenCodes);
  const out: PlannedPlacement[] = [];
  (semesters ?? []).forEach((sem) => {
    (sem?.courses ?? []).forEach((course) => {
      if (!isRealCourse(course)) return;
      if (course.status !== "not-taken") return;
      if (seen.has(course.code)) return;
      seen.add(course.code);
      out.push({ course, term: sem.name });
    });
  });
  return out;
}

/** Term name a course sits in on the canvas, keyed by code. */
function termByCode(semesters: PlanSemesterLike[]): Record<string, string> {
  const map: Record<string, string> = {};
  (semesters ?? []).forEach((sem) => {
    (sem?.courses ?? []).forEach((course) => {
      if (
        isRealCourse(course) &&
        !(course.code in map) &&
        parseTermName(sem.name)
      ) {
        map[course.code] = sem.name;
      }
    });
  });
  return map;
}

/**
 * Every course in the plan, shaped for the milestone engine: the transcript
 * (completed and in-progress) plus everything on the canvas that is still
 * ahead of the student.
 */
export function buildMilestoneCourseInputs(args: {
  /** Completed and in-progress courses, the Simulator's `takenForProjection`. */
  taken: Course[];
  semesters: PlanSemesterLike[];
}): MilestoneCourseInput[] {
  const { taken, semesters } = args;
  const columnTerm = termByCode(semesters);

  const takenInputs = toMilestoneCourseInputs(taken ?? []).map((input) => ({
    ...input,
    credits: input.credits > 0 ? input.credits : 1,
    // A course held only by the plan has no stored semester/year, so fall back
    // to the column it sits in rather than treating it as undated.
    term: input.term ?? columnTerm[input.code] ?? null,
  }));

  const takenCodes = new Set((taken ?? []).filter(isRealCourse).map((c) => c.code));

  const plannedInputs: MilestoneCourseInput[] = collectPlannedPlacements(
    semesters,
    takenCodes,
  ).map(({ course, term }) => ({
    id: course.id || `${term}:${course.code}`,
    code: course.code,
    ...(course.name ? { name: course.name } : {}),
    credits: planCourseCredits(course),
    distributionals: effectiveDistributionals(course),
    // A course sitting in the calendar's current term is being taken now,
    // whatever its stored status says, matching the rest of the Simulator.
    status: isCurrentTerm(term) ? ("in-progress" as const) : ("planned" as const),
    grade: course.grade ?? null,
    term: parseTermName(term) ? term : null,
  }));

  return [...takenInputs, ...plannedInputs];
}

/** A course as matched to the one requirement it counts toward. */
export type MatchedCourse = {
  key: string;
  code: string;
  name?: string;
  credits: number;
  status: MilestoneCourseInput["status"];
  /** e.g. "Fall 2025". Null when the course has no term. */
  term: string | null;
  /** Every area/skill requirement this course could count toward. */
  options: string[];
  /** The student chose this match, so the allocation works around it. */
  pinned: boolean;
  /** The requirement is already full without this course. */
  extra: boolean;
};

export type PlanDistributionals = {
  /** Requirement code -> the exact courses counting toward it, settled first. */
  matchesByReq: Record<string, MatchedCourse[]>;
  /** Requirement code -> courses tagged for it that cannot count (Cr/D/F, P). */
  notCountingByReq: Record<string, Course[]>;
  tally: DistTallyInput[];
  /** How many matches the student set by hand. */
  pinnedCount: number;
  /** Credits the student's own choices leave unfilled that automatic would fill. */
  creditsLostToPins: number;
};

/**
 * Which course counts toward which distributional, across the whole plan. Both
 * the Distributionals page and the Simulator render this one result.
 */
export function matchPlanDistributionals(args: {
  taken: Course[];
  semesters: PlanSemesterLike[];
  auto: boolean;
  overrides: Record<string, string>;
  /** ENGL 120 counts toward the language requirement instead of WR. */
  englishSatisfiesLanguage?: boolean;
}): PlanDistributionals {
  const courses = withEnglishLanguageRule(
    buildMilestoneCourseInputs(args),
    !!args.englishSatisfiesLanguage,
  );
  const allocation = allocateMilestoneCourses(
    courses,
    args.auto ? {} : args.overrides,
  );
  const pinnedCount = Object.keys(allocation.pinnedByCourseKey).length;
  const creditsLostToPins =
    pinnedCount === 0
      ? 0
      : filledCredits(allocateMilestoneCourses(courses)) - filledCredits(allocation);

  const matchesByReq: Record<string, MatchedCourse[]> = {};
  ALLOC_REQS.forEach(({ code: req, target }) => {
    let running = 0;
    matchesByReq[req] = sortForDisplay(
      courses.filter((c) => allocation.reqByCourseKey[c.id] === req),
    ).map((c) => {
      const extra = running >= target;
      running += c.credits;
      return {
        key: c.id,
        code: c.code,
        name: c.name,
        credits: c.credits,
        status: c.status,
        term: c.term ?? null,
        options: allocation.optionsByCourseKey[c.id] ?? [],
        pinned: !!allocation.pinnedByCourseKey[c.id],
        extra,
      };
    });
  });

  const tally: DistTallyInput[] = [];
  courses.forEach((course) => {
    const req = allocation.reqByCourseKey[course.id];
    // Language levels are their own axis. A Credit/D/Fail course counts toward
    // no requirement, language included.
    const languages = countingDistributionals(course).filter((t) =>
      LANGUAGE_LEVELS.has(t),
    );
    const codes = [...(req ? [req] : []), ...languages];
    if (codes.length === 0) return;
    tally.push({
      codes,
      credits: course.credits,
      ...(course.status === "planned" ? { planned: true } : {}),
    });
  });

  return {
    matchesByReq,
    notCountingByReq: allocation.creditDFailByReq,
    tally,
    pinnedCount,
    creditsLostToPins,
  };
}

/**
 * The distributional tally feed: one entry per course, carrying the single
 * requirement it was allocated to (plus any language level), its real credits,
 * and whether it is only planned.
 */
export function buildDistributionalTallyInputs(
  args: Parameters<typeof matchPlanDistributionals>[0],
): DistTallyInput[] {
  return matchPlanDistributionals(args).tally;
}
