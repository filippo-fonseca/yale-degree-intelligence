import { describe, it, expect } from "vitest";
import { transcriptUpdate } from "./transcriptImport";

const graded = { grade: "A-", status: "completed" as const, credits: 1 };
const pending = {
  grade: "In Progress",
  status: "in-progress" as const,
  credits: 1,
};

describe("transcriptUpdate", () => {
  it("fills in a grade and touches nothing else", () => {
    expect(transcriptUpdate({ grade: null }, graded)).toEqual(graded);
    expect(transcriptUpdate({ grade: "In Progress" }, graded)).toEqual(graded);
  });

  it("does nothing when the grade is unchanged", () => {
    expect(transcriptUpdate({ grade: "A-" }, graded)).toBeNull();
  });

  it("corrects a grade that changed", () => {
    expect(transcriptUpdate({ grade: "B" }, graded)).toEqual(graded);
  });

  it("replaces an ABX with the final grade", () => {
    expect(transcriptUpdate({ grade: "ABX" }, graded)).toEqual(graded);
  });

  it("keeps an entered grade the transcript does not have yet", () => {
    expect(transcriptUpdate({ grade: "A" }, pending)).toBeNull();
  });

  it("adds distributionals only when none are stored", () => {
    expect(transcriptUpdate({ grade: null }, graded, ["Hu"])).toEqual({
      ...graded,
      distributionals: ["Hu"],
    });
    expect(
      transcriptUpdate({ grade: null, distributionals: [] }, graded, ["Hu"]),
    ).toEqual(graded);
  });
});
