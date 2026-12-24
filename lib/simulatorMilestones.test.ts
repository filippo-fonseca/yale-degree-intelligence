/**
 * The Simulator's distributional feed. Two bugs are pinned here: a planned
 * course tagged for two requirements used to count toward both, and a
 * half-credit planned course used to count as a whole one.
 */

import { describe, it, expect } from "vitest";
import type { Course } from "@/lib/types";
import {
  buildDistributionalTallyInputs,
  buildMilestoneCourseInputs,
  collectPlannedPlacements,
  matchPlanDistributionals,
  planCourseCredits,
  type PlanSemesterLike,
} from "@/lib/simulatorMilestones";
import { evaluateDistributionalMilestones } from "@/lib/distributionalMilestones";
import { tallyDistributionals } from "@/lib/distributionalTally";

let seq = 0;

/** `TEST` codes are deliberately absent from the catalog. */
function course(partial: Partial<Course>): Course {
  seq += 1;
  return {
    id: partial.id ?? `id-${seq}`,
    code: partial.code ?? `TEST ${100 + seq}`,
    grade: partial.grade ?? null,
    semester: partial.semester ?? "",
    year: partial.year ?? 0,
    userId: "",
    status: partial.status ?? "not-taken",
    credits: partial.credits ?? 1,
    distributionals: partial.distributionals,
    skipped: partial.skipped,
  };
}

function term(name: string, courses: Course[]): PlanSemesterLike {
  return { name, courses };
}

function countOf(inputs: ReturnType<typeof buildDistributionalTallyInputs>) {
  return tallyDistributionals(inputs).counts;
}

const auto = { auto: true, overrides: {} as Record<string, string> };

describe("planCourseCredits", () => {
  it("prefers the stored credit value", () => {
    expect(planCourseCredits(course({ credits: 0.5 }))).toBe(0.5);
  });

  it("falls back to one credit for an unknown, uncredited course", () => {
    expect(planCourseCredits(course({ credits: 0 }))).toBe(1);
  });
});

describe("collectPlannedPlacements", () => {
  it("keeps only untaken canvas courses and remembers their term", () => {
    const placements = collectPlannedPlacements([
      term("Fall 2026", [
        course({ code: "TEST 1", status: "not-taken" }),
        course({ code: "TEST 2", status: "completed" }),
      ]),
      term("Spring 2027", [course({ code: "TEST 3", status: "not-taken" })]),
    ]);
    expect(placements.map((p) => [p.course.code, p.term])).toEqual([
      ["TEST 1", "Fall 2026"],
      ["TEST 3", "Spring 2027"],
    ]);
  });

  it("drops a canvas course whose code is already on the transcript", () => {
    const placements = collectPlannedPlacements(
      [term("Fall 2026", [course({ code: "TEST 1", status: "not-taken" })])],
      ["TEST 1"],
    );
    expect(placements).toEqual([]);
  });

  it("keeps the first placement when a code appears twice", () => {
    const placements = collectPlannedPlacements([
      term("Fall 2026", [course({ code: "TEST 1", status: "not-taken" })]),
      term("Spring 2027", [course({ code: "TEST 1", status: "not-taken" })]),
    ]);
    expect(placements).toHaveLength(1);
    expect(placements[0].term).toBe("Fall 2026");
  });
});

describe("buildDistributionalTallyInputs", () => {
  it("single-counts a planned course tagged for two requirements", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [],
        semesters: [
          term("Fall 2026", [
            course({
              code: "TEST 1",
              status: "not-taken",
              distributionals: ["Hu", "WR"],
            }),
          ]),
        ],
        ...auto,
      }),
    );
    expect((counts.Hu ?? 0) + (counts.WR ?? 0)).toBe(1);
  });

  it("counts a half-credit planned course as half a credit", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [],
        semesters: [
          term("Fall 2026", [
            course({
              code: "TEST 1",
              status: "not-taken",
              credits: 0.5,
              distributionals: ["QR"],
            }),
          ]),
        ],
        ...auto,
      }),
    );
    expect(counts.QR).toBe(0.5);
  });

  it("counts transcript and planned coursework together", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [
          course({
            code: "TEST 1",
            status: "completed",
            grade: "A",
            distributionals: ["Sc"],
          }),
        ],
        semesters: [
          term("Fall 2026", [
            course({
              code: "TEST 2",
              status: "not-taken",
              distributionals: ["Sc"],
            }),
          ]),
        ],
        ...auto,
      }),
    );
    expect(counts.Sc).toBe(2);
  });

  it("reports language levels alongside the allocated requirement", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [],
        semesters: [
          term("Fall 2026", [
            course({
              code: "TEST 1",
              status: "not-taken",
              distributionals: ["Hu", "L3"],
            }),
          ]),
        ],
        ...auto,
      }),
    );
    expect(counts.Hu).toBe(1);
    expect(counts.L3).toBe(1);
  });

  it("does not count a canvas course that duplicates a transcript course", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [
          course({
            code: "TEST 1",
            status: "completed",
            grade: "A",
            distributionals: ["WR"],
          }),
        ],
        semesters: [
          term("Fall 2026", [
            course({
              id: "other-id",
              code: "TEST 1",
              status: "not-taken",
              distributionals: ["WR"],
            }),
          ]),
        ],
        ...auto,
      }),
    );
    expect(counts.WR).toBe(1);
  });
});

describe("buildMilestoneCourseInputs", () => {
  it("marks canvas courses planned and stamps them with their column term", () => {
    const inputs = buildMilestoneCourseInputs({
      taken: [],
      semesters: [
        term("Spring 2027", [
          course({
            code: "TEST 1",
            status: "not-taken",
            credits: 0.5,
            distributionals: ["QR"],
          }),
        ]),
      ],
    });
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({
      code: "TEST 1",
      status: "planned",
      credits: 0.5,
      term: "Spring 2027",
      distributionals: ["QR"],
    });
  });

  it("carries transcript courses through with their own term and status", () => {
    const inputs = buildMilestoneCourseInputs({
      taken: [
        course({
          code: "TEST 1",
          status: "completed",
          grade: "A",
          semester: "Fall",
          year: 2025,
          distributionals: ["Hu"],
        }),
      ],
      semesters: [],
    });
    expect(inputs[0]).toMatchObject({
      status: "completed",
      term: "Fall 2025",
      grade: "A",
    });
  });

  it("dates a plan-held course from its column when it has no stored term", () => {
    const held = course({
      code: "TEST 1",
      status: "in-progress",
      distributionals: ["So"],
    });
    const inputs = buildMilestoneCourseInputs({
      taken: [held],
      semesters: [term("Fall 2026", [held])],
    });
    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({ status: "in-progress", term: "Fall 2026" });
  });

  it("lets the transcript win over a duplicate canvas placement", () => {
    const inputs = buildMilestoneCourseInputs({
      taken: [
        course({
          code: "TEST 1",
          status: "completed",
          grade: "A",
          semester: "Fall",
          year: 2025,
        }),
      ],
      semesters: [
        term("Fall 2026", [
          course({ id: "other-id", code: "TEST 1", status: "not-taken" }),
        ]),
      ],
    });
    expect(inputs).toHaveLength(1);
    expect(inputs[0].status).toBe("completed");
  });

  it("drops skipped courses", () => {
    const inputs = buildMilestoneCourseInputs({
      taken: [],
      semesters: [
        term("Fall 2026", [
          course({ code: "TEST 1", status: "not-taken", skipped: true }),
        ]),
      ],
    });
    expect(inputs).toEqual([]);
  });
});

describe("buildDistributionalTallyInputs planned credit", () => {
  it("reports planned credit separately and keeps taken courses in place", () => {
    const taken = [
      course({
        code: "TEST 1",
        status: "completed",
        semester: "Fall",
        year: 2024,
        distributionals: ["Hu", "WR"],
      }),
    ];
    const tally = tallyDistributionals(
      buildDistributionalTallyInputs({
        taken,
        semesters: [
          term("Spring 2030", [
            course({ code: "TEST 2", status: "not-taken", distributionals: ["Hu"] }),
          ]),
        ],
        ...auto,
      }),
    );
    expect(tally.counts.Hu).toBe(2);
    expect(tally.plannedCounts.Hu).toBe(1);
  });
});

describe("ENGL 120 for the language requirement", () => {
  const taken = [
    course({ code: "ENGL 120", status: "completed", distributionals: ["WR"] }),
  ];
  const plan = [
    term("Fall 2030", [course({ code: "ENGL 114", distributionals: ["WR"] })]),
  ];

  it("tallies ENGL 120 as writing by default", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({ taken, semesters: plan, ...auto }),
    );
    expect(counts.WR).toBe(2);
    expect(counts.L5).toBeUndefined();
  });

  it("moves ENGL 120 from WR to the language axis on opt-in", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken,
        semesters: plan,
        ...auto,
        englishSatisfiesLanguage: true,
      }),
    );
    expect(counts.WR).toBe(1);
    expect(counts.L5).toBe(1);
  });

  it("applies to ENGL 120 when it is only planned", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [],
        semesters: [term("Fall 2030", [course({ code: "ENGL 120" })])],
        ...auto,
        englishSatisfiesLanguage: true,
      }),
    );
    expect(counts.WR).toBeUndefined();
    expect(counts.L5).toBe(1);
  });
});

describe("buildDistributionalTallyInputs: Credit/D/Fail", () => {
  it("counts no area, skill, or language credit for a Credit/D/Fail course", () => {
    const counts = countOf(
      buildDistributionalTallyInputs({
        taken: [
          course({
            code: "TEST 900",
            status: "completed",
            grade: "CR",
            semester: "Fall",
            year: 2025,
            distributionals: ["Hu", "L3"],
          }),
          course({
            code: "TEST 901",
            status: "completed",
            grade: "A",
            semester: "Fall",
            year: 2025,
            distributionals: ["So"],
          }),
        ],
        semesters: [],
        ...auto,
      }),
    );
    expect(counts.Hu).toBeUndefined();
    expect(counts.L3).toBeUndefined();
    expect(counts.So).toBe(1);
  });
});

describe("matchPlanDistributionals", () => {
  const freshman = () =>
    course({
      id: "fresh",
      code: "TEST 1",
      status: "completed",
      semester: "Fall",
      year: 2024,
      distributionals: ["Hu", "WR"],
    });
  const done = (id: string, tags: string[]) =>
    course({
      id,
      code: `TEST ${id}`,
      status: "completed",
      semester: "Spring",
      year: 2025,
      distributionals: tags,
    });
  const codesFor = (
    result: ReturnType<typeof matchPlanDistributionals>,
    req: string,
  ) => result.matchesByReq[req].map((m) => m.code);

  it("moves a freshman-year match when a later course needs its spot", () => {
    const before = matchPlanDistributionals({
      taken: [freshman(), done("h1", ["Hu"]), done("h2", ["Hu"])],
      semesters: [],
      ...auto,
    });
    expect(codesFor(before, "WR")).toEqual(["TEST 1"]);

    // Two later WR-only courses fill writing, and only one Hu remains.
    const after = matchPlanDistributionals({
      taken: [freshman(), done("h1", ["Hu"]), done("w1", ["WR"]), done("w2", ["WR"])],
      semesters: [],
      ...auto,
    });
    expect(codesFor(after, "Hu")).toContain("TEST 1");
    expect(codesFor(after, "WR")).toEqual(["TEST w1", "TEST w2"]);
  });

  it("lists every course once, with its term and status", () => {
    const result = matchPlanDistributionals({
      taken: [freshman()],
      semesters: [
        term("Spring 2099", [
          course({ id: "p", code: "TEST P", distributionals: ["Hu"] }),
        ]),
      ],
      ...auto,
    });
    const all = Object.values(result.matchesByReq).flat();
    expect(all.map((m) => m.code).sort()).toEqual(["TEST 1", "TEST P"]);
    expect(all.find((m) => m.code === "TEST 1")).toMatchObject({
      term: "Fall 2024",
      status: "completed",
      options: ["Hu", "WR"],
    });
    expect(all.find((m) => m.code === "TEST P")).toMatchObject({
      term: "Spring 2099",
      status: "planned",
    });
  });

  it("keeps a pinned course put, works around it, and reports the cost", () => {
    const taken = [freshman(), done("h1", ["Hu"]), done("h2", ["Hu"])];
    const pinned = matchPlanDistributionals({
      taken,
      semesters: [],
      auto: false,
      overrides: { "TEST 1": "Hu" },
    });
    expect(codesFor(pinned, "Hu")).toContain("TEST 1");
    expect(pinned.pinnedCount).toBe(1);
    expect(pinned.creditsLostToPins).toBe(1);

    const flexible = done("flex", ["Hu", "WR"]);
    const around = matchPlanDistributionals({
      taken: [freshman(), done("h1", ["Hu"]), flexible],
      semesters: [],
      auto: false,
      overrides: { "TEST 1": "Hu" },
    });
    expect(codesFor(around, "WR")).toEqual(["TEST flex"]);
    expect(around.creditsLostToPins).toBe(0);
  });

  it("never matches a failed course", () => {
    const failed = { ...done("f", ["Hu"]), grade: "F" };
    const result = matchPlanDistributionals({ taken: [failed], semesters: [], ...auto });
    expect(codesFor(result, "Hu")).toEqual([]);
  });

  it("names the same course the graduation column of the chart names", () => {
    const taken = [freshman(), done("h1", ["Hu"]), done("s1", ["Hu", "So"]), done("q1", ["QR", "Sc"])];
    const result = matchPlanDistributionals({ taken, semesters: [], ...auto });
    const senior = evaluateDistributionalMilestones({
      courses: buildMilestoneCourseInputs({ taken, semesters: [] }),
      graduationYear: 2028,
    }).milestones[3];
    senior.slots
      .filter((s) => s.source && s.req !== "L")
      .forEach((s) => expect(codesFor(result, s.req)).toContain(s.source));
  });
});
