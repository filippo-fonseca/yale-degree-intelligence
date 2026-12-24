"use client";

import { FiAlertTriangle, FiRotateCcw, FiZap } from "react-icons/fi";

// ─── Allocation control ───────────────────────────────────────────────────────

/**
 * Says how courses are being matched, and, once the student has moved any,
 * what that costs and how to go back.
 */
export function AllocationControl({
  pinnedCount,
  creditsLost,
  onReset,
}: {
  pinnedCount: number;
  /** Credits the student's choices leave unfilled that automatic would fill. */
  creditsLost: number;
  onReset: () => void;
}) {
  const costly = creditsLost > 0;
  const Icon = costly ? FiAlertTriangle : FiZap;
  return (
    <div
      className={`p-2.5 rounded-xl border flex items-start justify-between gap-3 ${
        costly
          ? "border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10"
          : "border-gray-200 dark:border-gray-800/50 bg-gray-50 dark:bg-gray-900/30"
      }`}
    >
      <div className="flex items-start gap-2 min-w-0">
        <Icon
          className={`mt-0.5 shrink-0 ${
            costly
              ? "text-amber-600 dark:text-amber-300"
              : "text-purple-500 dark:text-purple-300"
          }`}
          size={13}
        />
        <p
          className={`text-xs leading-relaxed ${
            costly
              ? "text-amber-800 dark:text-amber-200"
              : "text-gray-500 dark:text-gray-400"
          }`}
        >
          {pinnedCount === 0
            ? "Each course counts toward one area or skill. Courses are matched automatically to fill as many as possible, and rematched whenever your courses change. Use a course's menu to choose for yourself."
            : `You chose where ${pinnedCount} ${pinnedCount === 1 ? "course counts" : "courses count"}. Everything else is matched around that.`}
          {costly &&
            ` This leaves ${creditsLost} ${
              creditsLost === 1 ? "credit" : "credits"
            } unfilled that automatic matching would cover.`}
        </p>
      </div>
      {pinnedCount > 0 && (
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border border-purple-600/40 bg-purple-500/15 text-purple-600 dark:text-purple-300 hover:bg-purple-500/25 transition-colors"
        >
          <FiRotateCcw size={11} />
          Reset to automatic
        </button>
      )}
    </div>
  );
}
