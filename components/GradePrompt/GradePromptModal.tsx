"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiCheck, FiRefreshCw } from "react-icons/fi";
import { ModalShell, ModalHeader } from "@/components/ui/ModalShell";
import SelectMenu from "@/components/ui/SelectMenu";
import { getCourseNameFromCode } from "@/lib/courseCatalog";
import { COURSE_GRADES, gradeOptionLabel } from "@/lib/grades";
import type { UngradedTerm } from "@/lib/ungradedCourses";
import { termList } from "./termList";

interface GradePromptModalProps {
  open: boolean;
  terms: UngradedTerm[];
  onClose: () => void;
  onReupload: () => void;
  /** Course id to grade, for the courses that were given one. */
  onSave: (grades: Record<string, string>) => Promise<void>;
}

const GRADE_OPTIONS = [
  { value: "", label: "Not in yet" },
  ...COURSE_GRADES.map((g) => ({ value: g, label: gradeOptionLabel(g) })),
];

export function GradePromptModal({
  open,
  terms,
  onClose,
  onReupload,
  onSave,
}: GradePromptModalProps) {
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setGrades({});
  }, [open]);

  const picked = Object.fromEntries(
    Object.entries(grades).filter(([, grade]) => grade),
  );
  const pickedCount = Object.keys(picked).length;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(picked);
      toast.success(pickedCount === 1 ? "Grade saved" : "Grades saved");
      onClose();
    } catch (error) {
      console.error("Error saving grades:", error);
      toast.error("Couldn't save your grades. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell open={open} onClose={onClose} label="semester grades">
      <div className="p-5 sm:p-6">
        <ModalHeader title={`Add your ${termList(terms)} grades`}>
          Yale&apos;s grade deadline has passed, so your grades should be on
          Yale Hub. Add them here to bring your GPA, credits and requirements
          up to date.
        </ModalHeader>

        <button
          type="button"
          onClick={onReupload}
          className="mt-5 flex w-full items-center gap-3 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 text-left transition-colors hover:border-pink-500/40 dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:border-pink-400/40"
        >
          <FiRefreshCw
            size={16}
            className="shrink-0 text-pink-600 dark:text-pink-400"
          />
          <span>
            <span className="block text-sm font-medium text-gray-900 dark:text-white">
              Re-upload your unofficial transcript
            </span>
            <span className="block font-sf text-xs text-gray-500 dark:text-gray-400">
              Fills in every grade at once. We&apos;ll show you where to find
              it on Yale Hub.
            </span>
          </span>
        </button>

        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
          Or enter them yourself
        </p>
        <div className="mt-2 max-h-[38vh] space-y-4 overflow-y-auto">
          {terms.map((term) => (
            <section key={term.name}>
              {terms.length > 1 && (
                <h3 className="mb-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {term.name}
                </h3>
              )}
              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                {term.courses.map((course) => (
                  <li key={course.id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {course.code}
                      </p>
                      <p className="truncate font-sf text-xs text-gray-500 dark:text-gray-400">
                        {course.name ?? getCourseNameFromCode(course.code)}
                      </p>
                    </div>
                    <SelectMenu
                      label={`Grade for ${course.code}`}
                      value={grades[course.id] ?? ""}
                      options={GRADE_OPTIONS}
                      onChange={(grade) =>
                        setGrades((prev) => ({ ...prev, [course.id]: grade }))
                      }
                      className="w-32 shrink-0"
                      menuWidth={190}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="mt-3 font-sf text-xs text-gray-500 dark:text-gray-400">
          Dropped a course? Delete it in My courses.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="di-btn-secondary">
            Remind me later
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || pickedCount === 0}
            className="di-btn-primary"
          >
            {saving ? (
              "Saving..."
            ) : (
              <>
                <FiCheck size={14} />
                Save grades
              </>
            )}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
