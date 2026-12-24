"use client";

import { Course } from "@/lib/types";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";
import { FiInfo, FiGrid, FiList } from "react-icons/fi";
import { effectiveDistributionals } from "@/lib/utils/effectiveDistributionals";
import {
  primaryLanguageTrack,
  withEnglishLanguageRule,
} from "@/lib/languageRequirement";
import { AREA_REQS, SKILL_REQS } from "./constants";
import { DistPieChart } from "./DistPieChart";
import { DistStatCard, DistributionalsLoadingSkeleton } from "./DistStatCard";
import { DistHeatMap } from "./DistHeatMap";
import { DistReqCard } from "./DistReqCard";
import { LanguageSection } from "./LanguageSection";
import { AllocationControl } from "./AllocationControl";
import { DistEmptyState } from "./DistEmptyState";
import { useDistributionalPreferences } from "./useDistributionalPreferences";
import MilestoneSnapshot from "./MilestoneSnapshot";
import {
  evaluateDistributionalMilestones,
  type DistReqKey,
} from "@/lib/distributionalMilestones";
import {
  buildMilestoneCourseInputs,
  matchPlanDistributionals,
} from "@/lib/simulatorMilestones";
import type { Plan } from "@/components/Simulator/planTypes";

// ─── Main component ───────────────────────────────────────────────────────────

const DistributionalsView = ({
  courses,
  graduationYear,
  plan,
  onGoToCourses,
}: {
  courses: Course[];
  graduationYear?: number | null;
  /** The student's main Simulator plan, read for its planned courses. */
  plan?: Plan | null;
  onGoToCourses?: () => void;
}) => {
  const [view, setView] = useState<"board" | "heatmap">("board");
  const {
    autoAllocate,
    overrides,
    englishSatisfiesLanguage,
    pin,
    resetPins,
    setEnglishSatisfiesLanguage,
  } = useDistributionalPreferences();

  // Every count below reads this list, so the ENGL 120 opt-in moves the course
  // from WR to the language requirement everywhere on the page at once.
  const distCourses = useMemo(
    () => withEnglishLanguageRule(courses ?? [], englishSatisfiesLanguage),
    [courses, englishSatisfiesLanguage],
  );

  // Yale's promotion milestones, scored against the same allocation the cards
  // below use. Computed before the loading guard so hook order never changes.
  // With a Simulator plan, its untaken courses join as planned, exactly as the
  // Simulator's own chart reads them, so the two surfaces agree.
  const milestoneEvaluation = useMemo(
    () =>
      evaluateDistributionalMilestones({
        courses: buildMilestoneCourseInputs({
          taken: courses ?? [],
          semesters: plan?.semesters ?? [],
        }),
        graduationYear,
        allocationOverrides: autoAllocate
          ? undefined
          : (overrides as Record<string, DistReqKey>),
        englishSatisfiesLanguage,
      }),
    [
      courses,
      plan,
      graduationYear,
      autoAllocate,
      overrides,
      englishSatisfiesLanguage,
    ],
  );

  // Which course counts toward which requirement: the same result, from the
  // same courses, that the Simulator shows.
  const matched = useMemo(
    () =>
      matchPlanDistributionals({
        taken: courses ?? [],
        semesters: plan?.semesters ?? [],
        auto: autoAllocate,
        overrides,
        englishSatisfiesLanguage,
      }),
    [courses, plan, autoAllocate, overrides, englishSatisfiesLanguage],
  );

  // Data still resolving: render a polished skeleton instead of blank space.
  if (!courses) {
    return <DistributionalsLoadingSkeleton />;
  }

  // Build raw distributional -> courses map (used for languages + the pie,
  // which intentionally show every tag, not the single-counted allocation).
  const distMap: Record<string, Course[]> = {};
  distCourses.forEach((course) => {
    if (course.skipped) return;
    effectiveDistributionals(course).forEach((d) => {
      if (!distMap[d]) distMap[d] = [];
      distMap[d].push(course);
    });
  });

  const getCount = (code: string) => (distMap[code] || []).length;

  // Credits taken or under way. Planned courses are listed on the cards but do
  // not count as progress until they are taken.
  const allocCredits = (code: string) =>
    (matched.matchesByReq[code] ?? [])
      .filter((m) => m.status !== "planned")
      .reduce((sum, m) => sum + m.credits, 0);

  // A course can only be moved if it is eligible for more than one requirement.
  const hasMultiTagCourses = Object.values(matched.matchesByReq)
    .flat()
    .some((m) => m.options.length > 1);

  const hasAnyDistributionals = distCourses.some(
    (c) => !c.skipped && effectiveDistributionals(c).length > 0,
  );

  // Summary stats (based on the single-allocation, not raw tags)
  const metCount = [...AREA_REQS, ...SKILL_REQS].filter(
    (r) => allocCredits(r.code) >= 2,
  ).length;
  const inProgressCount = [...AREA_REQS, ...SKILL_REQS].filter(
    (r) => allocCredits(r.code) > 0 && allocCredits(r.code) < 2,
  ).length;
  const remainingCount = [...AREA_REQS, ...SKILL_REQS].filter(
    (r) => allocCredits(r.code) === 0,
  ).length;

  // Language progress for stat card, scored per language (see
  // lib/languageRequirement) and reported from the language that gets furthest.
  const langTrack = primaryLanguageTrack(distMap);
  const langComplete = langTrack?.isComplete ?? false;
  const langStatusText =
    langTrack === null
      ? "Not started"
      : langComplete
      ? "Complete"
      : `${langTrack.completedRequired.length}/${langTrack.requiredLevels.length} levels`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-8"
    >
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl lg:text-3xl font-medium text-gray-900 dark:text-white">
          Your distributional progress.
        </h2>
        <p className="text-sm lg:text-base text-gray-600 dark:text-gray-400 mt-1">
          Track your progress toward Yale's distributional requirements.
        </p>
      </div>

      {/* Summary stat cards (MajorStatCard pattern) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <DistStatCard
          label="Total Requirements Completed"
          value={`${metCount}/5`}
          color="text-emerald-600 dark:text-emerald-300"
          infoTooltip="Areas (Hu, So, Sc) and skills (QR, WR) where you've reached at least 2 credits."
        />
        <DistStatCard
          label="In Progress"
          value={inProgressCount}
          color="text-blue-600 dark:text-blue-300"
          infoTooltip="Requirements where you have 1 credit tagged but haven't hit the 2-credit target yet."
        />
        <DistStatCard
          label="Not Started"
          value={remainingCount}
          color={remainingCount === 0 ? "text-emerald-600 dark:text-emerald-300" : "text-red-500 dark:text-red-400"}
        />
        <DistStatCard
          label="Language"
          value={langStatusText}
          color={langComplete ? "text-emerald-600 dark:text-emerald-300" : "text-teal-600 dark:text-teal-300"}
          infoTooltip="Language-requirement progress based on your placement level."
        />
      </div>

      {/* Yale's cumulative promotion milestones */}
      <div data-tour="distributionals-milestones">
        <MilestoneSnapshot
          evaluation={milestoneEvaluation}
          title="Your milestones"
          subtitle={
            plan
              ? `Yale checks these at the end of each year, and they stack. Planned courses come from your Simulator plan "${plan.name}".`
              : "Yale checks these at the end of each year, and they stack. Add courses in the Simulator to see what your plan covers."
          }
        />
      </div>

      {/* Overall progress bar (areas & skills only — language tracked separately) */}
      <div className="p-3 rounded-xl bg-white dark:bg-transparent dark:bg-gradient-to-br dark:from-gray-900/60 dark:via-gray-900/40 dark:to-gray-950/60 border border-gray-200 dark:border-gray-800/50 shadow-neu">
        <div className="flex items-center justify-between mb-2 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Areas &amp; Skills Overall
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700/50 shrink-0">
              Excludes language
            </span>
          </div>
          <span className="text-xs font-medium text-gray-700 dark:text-gray-300 shrink-0">
            {metCount}/5 requirements met
          </span>
        </div>
        <div className="relative w-full bg-gray-200 dark:bg-gray-800/70 rounded-full h-2 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(metCount / 5) * 100}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-fuchsia-500 shadow-[0_0_10px_rgba(168,85,247,0.75)]"
          />
        </div>
      </div>

      {/* Distributional breakdown pie chart */}
      <div data-tour="distributionals-breakdown">
        <DistPieChart distMap={distMap} />
      </div>

      {/* Empty state */}
      {!hasAnyDistributionals && <DistEmptyState onGoToCourses={onGoToCourses} />}

      {/* View switcher */}
      {hasAnyDistributionals && (
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-wider">
            View:
          </span>
          <button
            type="button"
            onClick={() => setView("board")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-lg transition-all duration-200 ${
              view === "board"
                ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-600/40"
                : "bg-gray-100 dark:bg-gray-900/50 text-gray-400 dark:text-gray-500 border border-gray-200 dark:border-gray-800/50 hover:text-gray-600 dark:hover:text-gray-400"
            }`}
          >
            <FiList size={11} />
            Board
          </button>
          <button
            type="button"
            onClick={() => setView("heatmap")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-lg transition-all duration-200 ${
              view === "heatmap"
                ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-600/40"
                : "bg-gray-100 dark:bg-gray-900/50 text-gray-400 dark:text-gray-500 border border-gray-200 dark:border-gray-800/50 hover:text-gray-600 dark:hover:text-gray-400"
            }`}
          >
            <FiGrid size={11} />
            Heat map
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {view === "heatmap" && hasAnyDistributionals ? (
          <motion.div
            key="heatmap"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
          >
            <DistHeatMap getCount={allocCredits} />
          </motion.div>
        ) : hasAnyDistributionals ? (
          <motion.div
            key="board"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="space-y-8"
          >
            {/* Allocation control */}
            {hasMultiTagCourses && (
              <AllocationControl
                pinnedCount={matched.pinnedCount}
                creditsLost={matched.creditsLostToPins}
                onReset={resetPins}
              />
            )}

            {/* Areas */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3">
                Areas
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {AREA_REQS.map((req) => (
                  <DistReqCard
                    key={req.code}
                    req={req}
                    count={allocCredits(req.code)}
                    matches={matched.matchesByReq[req.code]}
                    onPin={pin}
                    creditDFailCourses={matched.notCountingByReq[req.code]}
                  />
                ))}
              </div>
            </div>

            {/* Skills */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-3">
                Skills
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {SKILL_REQS.map((req) => (
                  <DistReqCard
                    key={req.code}
                    req={req}
                    count={allocCredits(req.code)}
                    matches={matched.matchesByReq[req.code]}
                    onPin={pin}
                    creditDFailCourses={matched.notCountingByReq[req.code]}
                  />
                ))}
              </div>
            </div>

            {/* Language */}
            <LanguageSection
              distMap={distMap}
              englishSatisfiesLanguage={englishSatisfiesLanguage}
              onEnglishSatisfiesLanguageChange={setEnglishSatisfiesLanguage}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Info footer */}
      <div className="p-4 rounded-xl bg-gray-100/50 dark:bg-gray-900/30 border border-gray-200 dark:border-gray-800/50">
        <div className="flex items-start gap-3">
          <FiInfo className="text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" size={16} />
          <div className="text-sm text-gray-500 dark:text-gray-400 space-y-1">
            <p>
              <span className="text-gray-700 dark:text-gray-300 font-medium">Areas</span> require 2
              credits each in Humanities &amp; Arts (Hu), Social Sciences (So), and Sciences (Sc).
            </p>
            <p>
              <span className="text-gray-700 dark:text-gray-300 font-medium">Skills</span> require 2
              credits each in Quantitative Reasoning (QR) and Writing (WR).
            </p>
            <p>
              <span className="text-gray-700 dark:text-gray-300 font-medium">Single counting:</span>{" "}
              a course tagged for more than one area or skill only counts toward{" "}
              <span className="font-medium">one</span> of them. Courses are matched to fill the
              most requirements, counting your Simulator plan, and an earlier course moves if a
              later one needs its spot. Use the menu beside a course to choose for yourself.
            </p>
            <p>
              <span className="text-gray-700 dark:text-gray-300 font-medium">Credit/D/Fail:</span>{" "}
              a course taken Credit/D/Fail does not count toward any area, skill, or
              language requirement. It still shows on the cards, struck through.
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
              Tags come from Yale's course catalog by default, and anything you
              set by hand on a course wins. Always verify with your dean or DUS.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default DistributionalsView;
