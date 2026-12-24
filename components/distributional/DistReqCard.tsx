"use client";

import { Course } from "@/lib/types";
import { motion } from "framer-motion";
import { FiCheck } from "react-icons/fi";
import { getDistPillStyle } from "@/lib/constants";
import type { MatchedCourse } from "@/lib/simulatorMilestones";
import { MatchedCourseList } from "./MatchedCourseList";
import { nonLetterDistNote, nonLetterShortLabel } from "@/lib/utils/creditDFail";
import {
  getReqStatus,
  STATUS_CLASSES,
} from "../MajorProgressView/requirementStatus";
import { CARD_COLORS } from "./constants";

// ─── Individual Requirement Card ──────────────────────────────────────────────

export function DistReqCard({
  req,
  count,
  matches,
  target = 2,
  onPin,
  creditDFailCourses = [],
}: {
  req: { code: string; name: string; color: string };
  /** Credits taken or under way; planned ones are listed but not counted. */
  count: number;
  /** The exact courses counting toward this requirement, planned included. */
  matches: MatchedCourse[];
  /** Courses tagged for this requirement but taken Credit/D/Fail. */
  creditDFailCourses?: Course[];
  target?: number;
  onPin?: (courseCode: string, reqCode: string | null) => void;
}) {
  const fulfilled = count >= target;
  const progress = Math.min(count / target, 1);
  const colors = CARD_COLORS[req.color] ?? CARD_COLORS.purple;

  // Use STATUS_CLASSES for card surface theming
  const status = getReqStatus(count, 0, target);
  const statusClasses = STATUS_CLASSES[status];

  // Pill from constants (matches the rest of the app)
  const pillStyle = getDistPillStyle(req.code);

  return (
    <motion.div
      whileHover={{ y: -2 }}
      className={`p-4 rounded-xl border transition-all relative backdrop-blur-md shadow-neu ${statusClasses.card}`}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <span className={`text-sm font-semibold px-2.5 py-1 rounded-lg border ${pillStyle}`}>
            {req.code}
          </span>
          <span className={`text-sm font-medium ${statusClasses.title}`}>{req.name}</span>
        </div>
        {fulfilled ? (
          <span className="text-emerald-500 dark:text-emerald-400">
            <FiCheck size={18} strokeWidth={3} />
          </span>
        ) : (
          <span className={`text-xs px-1.5 py-0.5 rounded-md ${statusClasses.badge}`}>
            {Math.min(count, target)}/{target}
          </span>
        )}
      </div>

      {/* Progress bar */}
      <div className="relative w-full h-2 bg-gray-200 dark:bg-gray-800/70 rounded-full overflow-hidden mb-2 shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            backgroundColor: fulfilled ? "#34d399" : colors.bar,
            boxShadow: fulfilled
              ? "0 0 10px rgba(52,211,153,0.75)"
              : `0 0 10px ${colors.bar}bf`,
          }}
        />
      </div>

      {/* Ratio text */}
      <div className="flex justify-between items-center mb-0">
        <span className={`text-xs ${statusClasses.description}`}>
          {Math.min(count, target)} of {target} credits
        </span>
        {count > target && (
          <span className="text-xs text-gray-400 dark:text-gray-500">(+{count - target} extra)</span>
        )}
      </div>

      {/* Course list */}
      {matches.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-200/50 dark:border-gray-800/50">
          <MatchedCourseList req={req.code} matches={matches} onPin={onPin} />
        </div>
      )}

      {/* Tagged for this requirement but taken Credit/D/Fail or pass/fail: listed so the
          course does not silently vanish, struck through because it counts
          for nothing here. */}
      {creditDFailCourses.length > 0 && (
        <div
          className={`${
            matches.length > 0 ? "mt-1.5" : "mt-3 pt-3 border-t border-gray-200/50 dark:border-gray-800/50"
          } space-y-1.5`}
        >
          {creditDFailCourses.map((course) => (
            <div
              key={`crdf-${course.id}`}
              className="flex items-center justify-between gap-2"
              title={nonLetterDistNote(course.grade)}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-medium text-gray-400 dark:text-gray-500 line-through">
                  {course.code}
                </span>
                <span className="text-[9px] px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 border border-gray-300/60 dark:border-gray-700/50 shrink-0">
                  {nonLetterShortLabel(course.grade)}
                </span>
              </div>
              <span className="text-xs text-gray-400 dark:text-gray-500 truncate ml-2 max-w-[150px] text-right">
                Does not count
              </span>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
