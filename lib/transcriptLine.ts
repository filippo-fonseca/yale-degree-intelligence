// Reads one course line of the transcript extraction format:
//   - CPSC 201: Introduction to Computer Science — A (1.0) [QR]

import { normalizeTranscriptGrade, statusForGrade } from "@/lib/grades";

export interface TranscriptLine {
  code: string;
  grade: string;
  status: "completed" | "in-progress";
  credits: number;
  /** Raw contents of the trailing bracket, when there is one. */
  distributionals?: string;
}

const COURSE_LINE = /^- (.+?): (.+?) — (.+?) \((\d+\.\d+)\)(?: \[(.*?)\])?$/;

/** The course on this line, or null when the line is not a course. */
export function parseTranscriptLine(line: string): TranscriptLine | null {
  const match = line.match(COURSE_LINE);
  if (!match) return null;
  const [, code, , rawGrade, credits, distributionals] = match;
  const grade = normalizeTranscriptGrade(rawGrade);
  return {
    code: code.trim(),
    grade,
    status: statusForGrade(grade),
    credits: parseFloat(credits),
    distributionals,
  };
}
