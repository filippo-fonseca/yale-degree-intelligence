"use client";

import { COURSE_GRADES, gradeOptionLabel } from "@/lib/grades";

interface CourseGradeControlProps {
  value: string | null;
  onChange: (grade: string | null) => void;
  disabled?: boolean;
}

export default function CourseGradeControl({
  value,
  onChange,
  disabled = false,
}: CourseGradeControlProps) {
  return (
    <select
      // A transcript's "In Progress" placeholder is not a grade; show it as unset.
      value={value != null && COURSE_GRADES.includes(value) ? value : ""}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
      title="Projected grade"
      aria-label="Projected grade"
      className="text-[11px] rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900/80 text-gray-700 dark:text-gray-200 px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <option value="">-</option>
      {COURSE_GRADES.map((g) => (
        <option key={g} value={g}>
          {gradeOptionLabel(g)}
        </option>
      ))}
    </select>
  );
}
