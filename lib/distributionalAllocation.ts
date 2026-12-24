import { Course } from "@/lib/types";
import { effectiveDistributionals } from "@/lib/utils/effectiveDistributionals";
import {
  countingDistributionals,
  isNonLetterCreditCourse,
} from "@/lib/utils/creditDFail";

// The five Yale area + skill distributional requirements that compete for a
// single course. A course tagged with more than one of these may only count
// toward ONE of them, so we have to decide which. Language levels (L1-L5) are a
// separate axis and are intentionally NOT part of this allocation. A course
// taken Credit/D/Fail counts toward none of them (see lib/utils/creditDFail).
export const ALLOC_REQS = [
  { code: "Hu", target: 2 },
  { code: "So", target: 2 },
  { code: "Sc", target: 2 },
  { code: "QR", target: 2 },
  { code: "WR", target: 2 },
] as const;

export const ALLOC_REQ_CODES: readonly string[] = ALLOC_REQS.map((r) => r.code);

const TARGET: Record<string, number> = Object.fromEntries(
  ALLOC_REQS.map((r) => [r.code, r.target]),
);

/** Credits a course contributes toward a distributional requirement. */
export function courseDistCredits(course: Course): number {
  return course.credits > 0 ? course.credits : 1;
}

export function sumCourseCredits(courses: Course[]): number {
  return courses.reduce((sum, c) => sum + courseDistCredits(c), 0);
}

export type DistAllocation = {
  /** Stable course key -> the requirement code it is counted toward. */
  reqByCourseKey: Record<string, string>;
  /** Requirement code -> courses allocated to it (deterministic order). */
  coursesByReq: Record<string, Course[]>;
  /** Stable course key -> the area/skill requirements it is eligible for (>=1). */
  optionsByCourseKey: Record<string, string[]>;
  /**
   * Requirement code -> courses TAGGED for it that were taken Credit/D/Fail.
   * They count toward nothing; this only lets a view show them as not counting
   * instead of letting them vanish. A course appears under every requirement
   * it is tagged for.
   */
  creditDFailByReq: Record<string, Course[]>;
  /** Stable course key -> requirement, for the courses the student pinned. */
  pinnedByCourseKey: Record<string, string>;
  /** Stable course key by course (mirror of the key function for callers). */
  keyOf: (course: Course) => string;
};

/**
 * One thing the allocation tries to maximize: credits filled, up to `caps`, by
 * the courses in `groups[0..through]`.
 */
export type AllocationGoal = {
  through: number;
  /** Credits worth filling per requirement. Missing requirements count for 0. */
  caps: Record<string, number>;
};

/** A course's identity for allocation. Prefer the firestore id, fall back to code. */
function courseKey(course: Course): string {
  return course.id || course.code;
}

/**
 * The area/skill requirement codes a course can count toward (intersection of
 * its tags with the five). A Credit/D/Fail course is eligible for none.
 */
function eligibleOptions(course: Course): string[] {
  const tags = countingDistributionals(course);
  return ALLOC_REQ_CODES.filter((c) => tags.includes(c));
}

function byCode(a: Course, b: Course): number {
  return (
    (a.code || "").localeCompare(b.code || "") ||
    courseKey(a).localeCompare(courseKey(b))
  );
}

/** Loads are tracked in quarter credits so half-credit courses stay exact. */
const UNITS = 4;
const toUnits = (credits: number) => Math.max(1, Math.round(credits * UNITS));
/** Loads never need to be told apart past the graduation target. */
const FULL = Math.max(...ALLOC_REQS.map((r) => r.target)) * UNITS;
const BASE = FULL + 1;

type Loads = number[];
const encode = (loads: Loads) => loads.reduce((acc, l) => acc * BASE + l, 0);

/** How well `loads` fills `caps`: credits first, then whole credits. */
function goalScore(loads: Loads, caps: Record<string, number>): number {
  let units = 0;
  let whole = 0;
  loads.forEach((load, i) => {
    const got = Math.min(load, (caps[ALLOC_REQ_CODES[i]] ?? 0) * UNITS);
    units += got;
    whole += Math.floor(got / UNITS);
  });
  return units * 100 + whole;
}

type Path = {
  loads: Loads;
  /** Scores of the goals already settled, in goal (priority) order. */
  scores: number[];
  /** Courses sitting where `prefer` asked for them. */
  kept: number;
  prev: Path | null;
  /** The requirement the latest course went to. */
  req: string;
};

/** Positive when `a` beats `b`. Paths compared this way settled the same goals. */
function comparePaths(a: Path, b: Path): number {
  for (let i = 0; i < a.scores.length; i += 1) {
    const diff = (a.scores[i] ?? 0) - (b.scores[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return a.kept - b.kept;
}

/** Lower is more even: one credit in each of two areas beats two in one. */
const unevenness = (loads: Loads) => loads.reduce((sum, l) => sum + l * l, 0);

/**
 * Allocate each course to a single area/skill requirement.
 *
 * - `auto`: ignore overrides and compute the assignment that fills the most
 *   requirement credits.
 * - manual (`auto` false): honor `overrides` (course code -> req code) as fixed
 *   assignments, and optimize everything else around them.
 *
 * The answer is exact, and recomputed from scratch every time: nothing a
 * course was matched to before holds it in place. It walks the courses keeping
 * the best way to reach every possible set of requirement totals, so it
 * finds the split that fills the most whatever the order and however many
 * half-credit courses there are.
 *
 * `groups` splits the courses by how settled they are (completed before
 * planned), and `goals` lists what to maximize, most important first. Without
 * them there is one group holding every course and one goal, the graduation
 * targets. `prefer` breaks ties between equally good answers, so two related
 * allocations do not differ for no reason.
 *
 * Courses beyond what a requirement needs are still attached to one of theirs
 * as "extra" so nothing silently disappears.
 */
export function allocateDistributionals(
  courses: Course[],
  opts: {
    auto: boolean;
    overrides: Record<string, string>;
    groups?: Course[][];
    goals?: AllocationGoal[];
    prefer?: Record<string, string>;
  },
): DistAllocation {
  const { auto, overrides, prefer = {} } = opts;

  const candidates = courses
    .filter((c) => !c.skipped && eligibleOptions(c).length > 0)
    .slice()
    .sort(byCode);

  const optionsByCourseKey: Record<string, string[]> = {};
  const pinnedByCourseKey: Record<string, string> = {};
  candidates.forEach((c) => {
    const k = courseKey(c);
    optionsByCourseKey[k] = eligibleOptions(c);
    const pin = auto ? undefined : overrides[c.code];
    if (pin && optionsByCourseKey[k].includes(pin)) pinnedByCourseKey[k] = pin;
  });

  const choicesFor = (k: string) =>
    pinnedByCourseKey[k] ? [pinnedByCourseKey[k]] : optionsByCourseKey[k];

  const groups = opts.groups ?? [candidates];
  const goals = opts.goals ?? [{ through: groups.length - 1, caps: TARGET }];

  let paths: Path[] = [
    {
      loads: ALLOC_REQ_CODES.map(() => 0),
      scores: goals.map(() => 0),
      kept: 0,
      prev: null,
      req: "",
    },
  ];
  const placedOrder: string[] = [];
  const seen = new Set<string>();

  groups.forEach((group, groupIndex) => {
    const ordered = group
      .filter((c) => optionsByCourseKey[courseKey(c)])
      .slice()
      .sort(
        (a, b) =>
          choicesFor(courseKey(a)).length - choicesFor(courseKey(b)).length ||
          byCode(a, b),
      );
    ordered.forEach((c) => {
      const k = courseKey(c);
      if (seen.has(k)) return;
      seen.add(k);
      placedOrder.push(k);
      const units = toUnits(courseDistCredits(c));
      const next = new Map<number, Path>();
      paths.forEach((path) => {
        choicesFor(k).forEach((req) => {
          const i = ALLOC_REQ_CODES.indexOf(req);
          const loads = path.loads.slice();
          loads[i] = Math.min(FULL, loads[i] + units);
          const step: Path = {
            loads,
            scores: path.scores,
            kept: path.kept + (prefer[k] === req ? 1 : 0),
            prev: path,
            req,
          };
          const id = encode(loads);
          const rival = next.get(id);
          if (!rival || comparePaths(step, rival) > 0) next.set(id, step);
        });
      });
      paths = Array.from(next.values());
    });
    // Everything up to this group is placed, so its goals can be scored. What
    // comes later only ever adds credits.
    paths = paths.map((path) => ({
      ...path,
      scores: goals.map((goal, i) =>
        goal.through === groupIndex
          ? goalScore(path.loads, goal.caps)
          : path.scores[i],
      ),
    }));
  });

  let best = paths[0];
  paths.forEach((path) => {
    const diff = comparePaths(path, best);
    if (
      diff > 0 ||
      (diff === 0 && unevenness(path.loads) < unevenness(best.loads))
    ) {
      best = path;
    }
  });

  const reqByCourseKey: Record<string, string> = {};
  let cursor: Path | null = best;
  for (let i = placedOrder.length - 1; i >= 0 && cursor; i -= 1) {
    reqByCourseKey[placedOrder[i]] = cursor.req;
    cursor = cursor.prev;
  }

  const coursesByReq: Record<string, Course[]> = {};
  ALLOC_REQ_CODES.forEach((c) => {
    coursesByReq[c] = [];
  });
  candidates.forEach((c) => {
    const req = reqByCourseKey[courseKey(c)];
    if (req) coursesByReq[req].push(c);
  });

  const creditDFailByReq: Record<string, Course[]> = {};
  ALLOC_REQ_CODES.forEach((c) => {
    creditDFailByReq[c] = [];
  });
  courses
    .filter((c) => !c.skipped && isNonLetterCreditCourse(c))
    .slice()
    .sort(byCode)
    .forEach((c) => {
      const tags = effectiveDistributionals(c);
      ALLOC_REQ_CODES.forEach((req) => {
        if (tags.includes(req)) creditDFailByReq[req].push(c);
      });
    });

  return {
    reqByCourseKey,
    coursesByReq,
    optionsByCourseKey,
    creditDFailByReq,
    pinnedByCourseKey,
    keyOf: courseKey,
  };
}

/** Credits an allocation fills across the five requirements, targets capped. */
export function filledCredits(allocation: DistAllocation): number {
  return ALLOC_REQS.reduce(
    (sum, r) =>
      sum +
      Math.min(r.target, sumCourseCredits(allocation.coursesByReq[r.code] ?? [])),
    0,
  );
}
