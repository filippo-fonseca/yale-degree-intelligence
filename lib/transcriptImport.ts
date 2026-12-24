// What a transcript import changes on a course the student already has.

import { statusForGrade } from "@/lib/grades";
import type { Course } from "@/lib/types";
import type { TranscriptLine } from "@/lib/transcriptLine";

/**
 * The fields to update on a stored course, or null when there is nothing new.
 *
 * Only what the transcript is the authority on is returned, so requirement
 * assignments, exclusions, a custom name and hand-set distributionals survive.
 * `distributionals` are the tags read off this line, used only when the course
 * has none stored. A transcript printed before a grade posted never erases a
 * grade the student already entered.
 */
export function transcriptUpdate(
  stored: Pick<Course, "grade" | "distributionals">,
  line: Pick<TranscriptLine, "grade" | "status" | "credits">,
  distributionals?: string[],
): Partial<Course> | null {
  if ((stored.grade || null) === line.grade) return null;
  if (
    line.status === "in-progress" &&
    statusForGrade(stored.grade) === "completed"
  ) {
    return null;
  }
  return {
    grade: line.grade,
    status: line.status,
    credits: line.credits,
    ...(distributionals?.length && stored.distributionals === undefined
      ? { distributionals }
      : {}),
  };
}
