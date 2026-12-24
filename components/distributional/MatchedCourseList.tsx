"use client";

import { getCourseNameFromCode } from "@/lib/courseCatalog";
import type { MatchedCourse } from "@/lib/simulatorMilestones";

const STATUS_TEXT: Record<MatchedCourse["status"], string> = {
  completed: "",
  "in-progress": "in progress",
  planned: "planned",
};

const CODE_COLOR: Record<MatchedCourse["status"], string> = {
  completed: "text-gray-700 dark:text-gray-300",
  "in-progress": "text-blue-600 dark:text-blue-300",
  planned: "text-sky-600 dark:text-sky-300",
};

/**
 * The exact courses counting toward one distributional, with when each was (or
 * will be) taken. A course that could count elsewhere gets a picker: choosing a
 * requirement pins it there, and Auto hands it back to the matcher.
 */
export function MatchedCourseList({
  req,
  matches,
  onPin,
}: {
  req: string;
  matches: MatchedCourse[];
  /** Pin a course (by code) to a requirement, or null for automatic. */
  onPin?: (courseCode: string, reqCode: string | null) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {matches.map((course) => {
        const name = course.name ?? getCourseNameFromCode(course.code);
        const details = [
          course.term ?? "",
          STATUS_TEXT[course.status],
          course.credits !== 1 ? `${course.credits} credits` : "",
          course.extra ? "extra" : "",
        ].filter(Boolean);
        return (
          <li key={course.key} className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className={`text-xs font-medium shrink-0 ${CODE_COLOR[course.status]}`}>
                  {course.code}
                </span>
                {name && (
                  <span
                    className="text-xs text-gray-500 dark:text-gray-400 truncate min-w-0"
                    title={name}
                  >
                    {name}
                  </span>
                )}
              </div>
              {details.length > 0 && (
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  {details.join(" · ")}
                </p>
              )}
            </div>
            {onPin && course.options.length > 1 && (
              <select
                value={course.pinned ? req : ""}
                onChange={(e) => onPin(course.code, e.target.value || null)}
                className={`shrink-0 text-[11px] rounded-md border bg-white dark:bg-gray-900/80 px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-purple-500/50 ${
                  course.pinned
                    ? "border-purple-400 dark:border-purple-500/60 text-purple-700 dark:text-purple-300"
                    : "border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300"
                }`}
                title={`Choose what ${course.code} counts toward`}
                aria-label={`Requirement that ${course.code}${name ? ` (${name})` : ""} counts toward`}
              >
                <option value="">{course.pinned ? "Auto" : `Auto: ${req}`}</option>
                {course.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}
          </li>
        );
      })}
    </ul>
  );
}
