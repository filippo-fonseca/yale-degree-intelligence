"use client";

import { FiEdit3, FiRefreshCw } from "react-icons/fi";
import type { UngradedTerm } from "@/lib/ungradedCourses";
import { termList } from "./termList";

interface GradePromptBannerProps {
  terms: UngradedTerm[];
  onReupload: () => void;
  onEnterGrades: () => void;
}

const buttonClasses =
  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-400/60 dark:border-amber-500/40 bg-white/70 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-100 font-medium transition-colors";

/** Sits above every tab until the finished terms have their grades. */
export function GradePromptBanner({
  terms,
  onReupload,
  onEnterGrades,
}: GradePromptBannerProps) {
  if (terms.length === 0) return null;
  const count = terms.reduce((sum, t) => sum + t.courses.length, 0);

  return (
    <div
      role="status"
      className="shrink-0 mb-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-lg border border-amber-300/60 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
    >
      <p className="flex-1 min-w-0">
        <span className="font-medium">{termList(terms)} grades are due.</span>{" "}
        {count} course{count !== 1 ? "s" : ""} still need{count === 1 ? "s" : ""}{" "}
        a grade.
      </p>
      <div className="flex flex-wrap gap-2 shrink-0">
        <button type="button" onClick={onReupload} className={buttonClasses}>
          <FiRefreshCw size={12} />
          Re-upload transcript
        </button>
        <button type="button" onClick={onEnterGrades} className={buttonClasses}>
          <FiEdit3 size={12} />
          Enter grades
        </button>
      </div>
    </div>
  );
}
