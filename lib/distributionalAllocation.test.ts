/**
 * The allocator finds the split that fills the most requirement credits: a
 * multi-tag course is never held where it was matched before.
 */

import { describe, it, expect } from "vitest";
import type { Course } from "@/lib/types";
import {
  ALLOC_REQS,
  allocateDistributionals,
  filledCredits,
} from "@/lib/distributionalAllocation";

function course(id: string, distributionals: string[], credits = 1): Course {
  return {
    id,
    code: `TEST ${id}`,
    grade: null,
    semester: "",
    year: 0,
    userId: "",
    status: "completed",
    credits,
    distributionals,
  };
}

describe("allocateDistributionals", () => {
  it("moves an earlier course aside to make room for a later group", () => {
    const x = course("x", ["Hu", "WR"]);
    const y = course("y", ["Hu"]);
    const alloc = allocateDistributionals([x, y], {
      auto: true,
      overrides: {},
      groups: [[x], [y]],
      goals: [{ through: 1, caps: { Hu: 1, WR: 1 } }],
    });
    expect(alloc.reqByCourseKey).toEqual({ x: "WR", y: "Hu" });
  });

  it("keeps a manual override fixed", () => {
    const x = course("x", ["Hu", "WR"]);
    const y = course("y", ["Hu"]);
    const alloc = allocateDistributionals([x, y], {
      auto: false,
      overrides: { "TEST x": "Hu" },
      goals: [{ through: 0, caps: { Hu: 1, WR: 1 } }],
    });
    expect(alloc.reqByCourseKey.x).toBe("Hu");
    expect(alloc.pinnedByCourseKey).toEqual({ x: "Hu" });
  });

  it("does not call a course placed while its requirement is overfull", () => {
    // Hu and WR hold two "Hu, WR" courses each way, and Sc is full of a course
    // that could move to QR. The last course must send that one to QR.
    const caps = { Hu: 1, WR: 1, Sc: 1, QR: 1 };
    const a = course("a", ["Hu", "WR"]);
    const b = course("b", ["Hu", "WR"]);
    const c = course("c", ["Sc", "QR"]);
    const k = course("k", ["Hu", "Sc"]);
    const alloc = allocateDistributionals([a, b, c, k], {
      auto: true,
      overrides: {},
      groups: [[a, b, c], [k]],
      goals: [{ through: 1, caps }],
      prefer: { c: "Sc" },
    });
    expect(alloc.reqByCourseKey.k).toBe("Sc");
    expect(alloc.reqByCourseKey.c).toBe("QR");
  });

  it("uses half credits where they finish a requirement", () => {
    const alloc = allocateDistributionals(
      [
        course("a", ["Hu"], 1.5),
        course("b", ["WR"]),
        course("h", ["Hu", "WR"], 0.5),
        course("w", ["Hu", "WR"]),
      ],
      { auto: true, overrides: {} },
    );
    expect(alloc.reqByCourseKey.h).toBe("Hu");
    expect(alloc.reqByCourseKey.w).toBe("WR");
  });

  it("matches a brute-force search on random course lists", () => {
    let seed = 7;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * n);
    };
    const codes = ALLOC_REQS.map((r) => r.code as string);
    for (let round = 0; round < 150; round += 1) {
      const list = Array.from({ length: 8 }, (_, i) => {
        const first = rand(5);
        const tags = [codes[first]];
        if (rand(3) > 0) tags.push(codes[(first + 1 + rand(4)) % 5]);
        return course(`c${i}`, tags, [0.5, 1, 1, 1, 1.5][rand(5)]);
      });
      const search = (i: number, loads: Record<string, number>): number => {
        if (i === list.length) {
          return ALLOC_REQS.reduce((s, r) => s + Math.min(r.target, loads[r.code] ?? 0), 0);
        }
        return Math.max(
          ...list[i].distributionals!.map((t) =>
            search(i + 1, { ...loads, [t]: (loads[t] ?? 0) + list[i].credits }),
          ),
        );
      };
      const alloc = allocateDistributionals(list, { auto: true, overrides: {} });
      expect(filledCredits(alloc)).toBe(search(0, {}));
      expect(Object.values(alloc.coursesByReq).flat()).toHaveLength(list.length);
    }
  });
});

describe("allocateDistributionals: Credit/D/Fail", () => {
  it("counts a Credit/D/Fail course toward no requirement", () => {
    const x = { ...course("x", ["Hu", "WR"]), grade: "CR" };
    const y = course("y", ["Hu"]);
    const alloc = allocateDistributionals([x, y], { auto: true, overrides: {} });

    expect(alloc.reqByCourseKey).toEqual({ y: "Hu" });
    expect(alloc.coursesByReq.Hu.map((c) => c.id)).toEqual(["y"]);
    expect(alloc.coursesByReq.WR).toEqual([]);
    expect(alloc.optionsByCourseKey.x).toBeUndefined();
  });

  it("reports a Credit/D/Fail course under every requirement it is tagged for", () => {
    const x = { ...course("x", ["Hu", "WR"]), grade: " cr " };
    const alloc = allocateDistributionals([x], { auto: true, overrides: {} });

    expect(alloc.creditDFailByReq.Hu.map((c) => c.id)).toEqual(["x"]);
    expect(alloc.creditDFailByReq.WR.map((c) => c.id)).toEqual(["x"]);
    expect(alloc.creditDFailByReq.QR).toEqual([]);
  });

  it("ignores a manual override pointing a Credit/D/Fail course at a requirement", () => {
    const x = { ...course("x", ["Hu"]), grade: "CR" };
    const alloc = allocateDistributionals([x], {
      auto: false,
      overrides: { [x.code]: "Hu" },
    });
    expect(alloc.coursesByReq.Hu).toEqual([]);
  });
});
