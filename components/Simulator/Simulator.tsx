"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiChevronDown,
  FiChevronUp,
  FiPlus,
  FiTrash2,
  FiCheck,
  FiLock,
  FiAlertTriangle,
  FiClock,
} from "react-icons/fi";
import { Info } from "lucide-react";
import { Course } from "@/lib/types";
import { getCourseNameFromCode, getCanonicalCode } from "@/lib/courseCatalog";
import {
  meetingTimeMode,
  getMeetingLabels,
  describeMeetingTime,
  findTermConflicts,
  conflictingCodes,
  type MeetingConflict,
} from "@/lib/meetingTimes";
import toast from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/config/firebase";
import ManualCourseLookupModal from "./ManualCourseLookupModal";
import SimulatorManualAssignModal from "./SimulatorManualAssignModal";
import SimulatorRequirementsBreakdown, {
  type RequirementFocusRequest,
  COMPLETION_FULL_PCT,
  projectedCompletionPct,
} from "./SimulatorRequirementsBreakdown";
import CourseGradeControl from "./CourseGradeControl";
import CourseDistributionalControl from "./CourseDistributionalControl";
import {
  distributionalResolverFor,
  effectiveDistributionals,
} from "@/lib/utils/effectiveDistributionals";
import SimulatorProgressPane, {
  type CompletionFlash,
} from "./SimulatorProgressPane";
import { useDismissibleFlag } from "@/lib/useDismissibleFlag";
import { type SimulatorView } from "./SimulatorViewSwitcher";
import SimulatorSplitView from "./SimulatorSplitView";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import SimulatorToolbarRow from "./SimulatorToolbarRow";
import { type QuickSaveState } from "./SimulatorQuickSave";
import SimulatorCanvasActions from "./SimulatorCanvasActions";
import SimulatorPlansModal from "./SimulatorPlansModal";
import type { Plan, Semester } from "./planTypes";
import {
  calculatePreviewMajorProgressByMajors,
  MAJORS,
  MajorProgress,
  ManualRequirementEntry,
  majorRequirements,
} from "@/lib/majors";
import {
  calculatePreviewCertificateProgressByCertificates,
  CERTIFICATES,
  certificateRequirements,
  type CertificateProgress,
} from "@/lib/certificates";
import type { GPAEntry } from "@/lib/gpa";
import type { DistTallyInput } from "@/lib/distributionalTally";
import { isCreditDFailCourse } from "@/lib/utils/creditDFail";
import {
  evaluateDistributionalMilestones,
  type DistReqKey,
  type MilestoneCourseInput,
  type MilestoneEvaluation,
} from "@/lib/distributionalMilestones";
import {
  buildDistributionalTallyInputs,
  buildMilestoneCourseInputs,
} from "@/lib/simulatorMilestones";
import {
  compareTermNames,
  isCurrentTerm,
  isPastTerm,
} from "@/lib/academicTerm";
import { reconcilePlanSemesters } from "@/lib/simulatorPlanReconcile";
import {
  blockedCodesFromViolations,
  buildProgramClaimContext,
  filterCertificateManualEntries,
  getMajorBlockedCodes,
  settleAllocations,
  type ProgramClaimOptions,
} from "@/lib/utils/programClaims";
import {
  evaluatePlannedCourseAdmission,
  type SlotRefusal,
} from "@/lib/utils/plannedCourseAdmission";
import PlannedCourseBlockedModal from "./PlannedCourseBlockedModal";
import {
  buildSimulatorPolicyInputs,
  collectRequirementOptionCodes,
  courseMatchesOptionCodes,
  findMatchedRequirements,
} from "@/lib/simulatorPolicy";
import SimulatorMajorOverlapPill from "./SimulatorMajorOverlapPill";
import CourseRequirementBadge, {
  type RequirementDotKind,
} from "./CourseRequirementBadge";
import SimulatorRequirementLegend from "./SimulatorRequirementLegend";
import {
  buildCourseRequirementIndex,
  requirementsForCourse,
  type CourseRequirementHit,
} from "@/lib/simulatorRequirementBadges";
import MilestoneSnapshot from "@/components/distributional/MilestoneSnapshot";
import { findSharedMajorCourses } from "@/lib/utils/sharedCourses";
import { ShinyButton } from "@/components/ui/shiny-button";
import { playPop } from "@/lib/soundEffects";
import { isTourActive, useTourActive } from "@/lib/tourState";

/**
 * The sticky "Quick-add: Pool of remaining courses from your major" card is
 * hidden for clarity: it sat between the toolbar and the grid, ate vertical
 * room, and gave a second way to do what the per-semester Add button and the
 * assign modal already do. Every other add path is untouched, and so is
 * dragging a course from one semester to another.
 *
 * Flip this back to true to restore it. Nothing was deleted: the pool card,
 * the tap-to-place flow it feeds (select a pool course, then tap a semester),
 * and its tour anchor all still compile and read this one flag. The pool's
 * data (availableCourses) keeps being computed either way, because the
 * remove-from-semester path puts courses back into it and the plan load /
 * reset paths rebuild it.
 */
const SHOW_QUICK_ADD_POOL = false;

// ----------------- Types -----------------
// `Semester` and `Plan` live in ./planTypes so the plan chrome components can
// share them without importing this module back into its own children.

interface SimulatorProps {
  remainingCourses: Course[];
  completedCourses: Course[];
  graduationYear: number;
  userMajors: string[];
  userCertificates?: string[];
  /** Permanent manual fulfillments from Firebase, filtered to major_id only. */
  majorPermanentManuals?: ManualRequirementEntry[];
  /** Permanent manual fulfillments from Firebase, filtered to certificate_id only. */
  certificatePermanentManuals?: ManualRequirementEntry[];
  /** Lets the dashboard ask the simulator to confirm before navigating away. */
  onRegisterNavCheck?: (fn: ((cb: () => void) => void) | null) => void;
  /** Courses the student marked as prerequisites, exempt from the double-major
   * overlap cap. Same list the transcript-side checker reads. */
  prereqOverrides?: string[];
  /** Marks or unmarks a course as a prerequisite. Read-only pill without it. */
  onTogglePrereqOverride?: (code: string) => void;
}

type PreviewProgressMap = Record<string, MajorProgress>;
type CertificatePreviewProgressMap = Record<string, CertificateProgress>;

type PlannedCoursePick = Pick<Course, "code" | "status"> & {
  status: "in-progress"; // coerced for preview semantics
};

type MaybeCreditFields = Partial<{
  credits: number | string;
  credit: number | string;
  units: number | string;
  yaleCredits: number | string;
  ECTS: number | string;
}>;

// ----------------- Helpers -----------------
const getCourseCredits = (c: Course & MaybeCreditFields): number => {
  const raw = c.credits ?? c.credit ?? c.units ?? c.yaleCredits ?? c.ECTS;

  const n =
    typeof raw === "string"
      ? parseFloat(raw)
      : typeof raw === "number"
        ? raw
        : NaN;

  return Number.isFinite(n) ? (n as number) : 1; // default to 1 if missing
};

const getSemesterCredits = (sem: Semester): number =>
  sem.courses.reduce(
    (sum, c) => sum + getCourseCredits(c as Course & MaybeCreditFields),
    0,
  );

const compareSemesters = compareTermNames;

// A semester is locked once it is strictly earlier than the calendar's current
// term, so you can't drag courses into a term you already finished. The month
// math lives in lib/academicTerm.ts; the editability rule is unchanged (Spring
// locks on June 1, Fall locks on January 1).
function isPastSemester(semesterName: string) {
  return isPastTerm(semesterName);
}

// The current term comes from the calendar, never from stored course status.
// A transcript that still lists spring courses as in-progress does not keep
// Spring current once June arrives.
function isCurrentSemester(semesterName: string) {
  return isCurrentTerm(semesterName);
}

// Which of the two predominant views the student was last on. Kept in
// localStorage so a refresh lands them back where they were.
const ACTIVE_VIEW_STORAGE_KEY = "simulatorActiveView";

// ----------------- Component -----------------
export default function Simulator({
  remainingCourses,
  completedCourses,
  graduationYear,
  userMajors,
  userCertificates = [],
  majorPermanentManuals,
  certificatePermanentManuals,
  onRegisterNavCheck,
  prereqOverrides,
  onTogglePrereqOverride,
}: SimulatorProps) {
  const { user } = useAuth();

  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [draggedCourse, setDraggedCourse] = useState<Course | null>(null);
  const [dragSourceSemester, setDragSourceSemester] = useState<string | null>(
    null,
  );
  const [showHelp, setShowHelp] = useState(false);
  const [savedPlans, setSavedPlans] = useState<Plan[]>([]);
  const [planName, setPlanName] = useState("");
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showPlansModal, setShowPlansModal] = useState(false);
  const [hoveredSemester, setHoveredSemester] = useState<string | null>(null);
  const [lookupSemesterId, setLookupSemesterId] = useState<string | null>(null);
  const [selectedPlanToOverwrite, setSelectedPlanToOverwrite] = useState<
    number | null
  >(null);
  const [hasChanges, setHasChanges] = useState(false);
  // The header quick save's own transient state, so the button can confirm
  // ("Saved") for a beat after hasChanges has already cleared.
  const [quickSaveState, setQuickSaveState] = useState<QuickSaveState>("idle");
  const [showPool, setShowPool] = useState(false);
  const [showMajorPreview, setShowMajorPreview] = useState(true);
  // Optional, independently-toggled live add-ons (both OFF by default).
  const [showDistributionals, setShowDistributionals] = useState(false);
  const [showGrades, setShowGrades] = useState(false);
  // Plan selector modal shown on initial load
  const [showPlanSelector, setShowPlanSelector] = useState(false);
  const [plansLoaded, setPlansLoaded] = useState(false);
  // Track currently loaded plan
  const [currentPlanName, setCurrentPlanName] = useState<string | null>(null);
  // Track scroll state for sticky nav background
  const [isScrolled, setIsScrolled] = useState(false);
  // Canvas (build the plan) vs Progress (read the results). Canvas is the
  // default; the stored preference is applied on mount so SSR stays stable.
  const [activeView, setActiveView] = useState<SimulatorView>("canvas");
  // Split needs room for both panes, so below Tailwind's lg breakpoint it
  // falls back to the Canvas tab. The stored choice stays "split", so the
  // layout comes back as soon as the window is wide again.
  const splitAvailable = useMediaQuery("(min-width: 1024px)");
  const shownView: SimulatorView =
    activeView === "split" && !splitAvailable ? "canvas" : activeView;
  // The toolbar grows and shrinks with the view and the viewport, so the pool
  // below it parks itself against the measured height instead of a magic number.
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [toolbarHeight, setToolbarHeight] = useState(72);

  // Simulator-local manual requirements (plan-scoped, NOT in Firebase courses)
  const [simulatorManualReqs, setSimulatorManualReqs] = useState<
    ManualRequirementEntry[]
  >([]);
  // Manual assignment modal state
  // Mobile-friendly tap-to-place: select a pool course, then tap a semester
  const [selectedPoolCourse, setSelectedPoolCourse] = useState<Course | null>(
    null,
  );
  const [manualAssignPending, setManualAssignPending] = useState<{
    course: Course;
    semesterId: string;
  } | null>(null);
  // A pool course the engine refused everywhere, held for the error modal.
  const [blockedDrop, setBlockedDrop] = useState<{
    courseCode: string;
    refusals: SlotRefusal[];
  } | null>(null);

  // Preview state
  const [previewProgress, setPreviewProgress] = useState<PreviewProgressMap>(
    {},
  );
  const [certificatePreviewProgress, setCertificatePreviewProgress] =
    useState<CertificatePreviewProgressMap>({});
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Which requirements each course on the canvas counts toward, read straight
  // off the preview so the card badge and the Projected progress pane agree.
  const courseRequirementIndex = useMemo(
    () =>
      buildCourseRequirementIndex([
        {
          programType: "major",
          progress: previewProgress,
          nameOf: (id) => MAJORS[id],
        },
        {
          programType: "certificate",
          progress: certificatePreviewProgress,
          nameOf: (id) => CERTIFICATES[id],
        },
      ]),
    [previewProgress, certificatePreviewProgress],
  );

  // Which marker kinds the canvas is showing, in key order, for the legend.
  const requirementLegendKinds = useMemo<RequirementDotKind[]>(() => {
    const seen = new Set<RequirementDotKind>();
    courseRequirementIndex.forEach((hits) => {
      const hasMajor = hits.some((h) => h.programType === "major");
      const hasCert = hits.some((h) => h.programType === "certificate");
      seen.add(hasMajor && hasCert ? "both" : hasMajor ? "major" : "certificate");
    });
    return (["major", "certificate", "both"] as const).filter((k) => seen.has(k));
  }, [courseRequirementIndex]);

  // Clicking a requirement in a card's badge tooltip jumps to that row in
  // Projected progress. Split already shows the pane, so it stays put; the
  // Canvas tab switches over. The pane opens if it was collapsed.
  const [requirementFocus, setRequirementFocus] =
    useState<RequirementFocusRequest | null>(null);
  const focusRequirement = useCallback((hit: CourseRequirementHit) => {
    setActiveView((v) => (v === "split" ? v : "progress"));
    setShowMajorPreview(true);
    setRequirementFocus({
      programKey:
        hit.programType === "major"
          ? `major-${hit.programId}`
          : `cert-${hit.programId}`,
      requirement: hit.requirement,
      nonce: Date.now(),
    });
  }, []);

  // Profile distributional preferences (mirrors the users/{uid} doc fields the
  // main DistributionalProgress reads); used to seed the sim from real courses.
  const [distribAutoAllocate, setDistribAutoAllocate] = useState(true);
  const [distribOverrides, setDistribOverrides] = useState<
    Record<string, string>
  >({});
  // ENGL 120 counts toward the language requirement instead of WR (set on the
  // Distributionals page, read here so both surfaces agree).
  const [englishSatisfiesLanguage, setEnglishSatisfiesLanguage] =
    useState(false);

  // keep initial snapshot to detect changes
  const initialSemestersRef = useRef<Semester[]>([]);
  const initialManualReqsRef = useRef<ManualRequirementEntry[]>([]);
  const initialTogglesRef = useRef<{ dist: boolean; grades: boolean }>({
    dist: false,
    grades: false,
  });
  // True once a saved plan has been loaded, so the blank-grid rebuild effect
  // does not clobber the loaded plan when remaining/completed courses change.
  const planLoadedRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const hasChangesRef = useRef(false);
  // Latest transcript, for callbacks (plan load) that run outside a render.
  const completedCoursesRef = useRef<Course[]>(completedCourses);
  completedCoursesRef.current = completedCourses;
  const semestersRef = useRef<Semester[]>(semesters);
  semestersRef.current = semesters;
  const currentPlanNameRef = useRef<string | null>(null);
  // Holds the "Saved" confirmation on screen, and the always-current quick save
  // action the Cmd+S listener calls (the listener is bound once).
  const quickSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickSaveShortcutRef = useRef<() => void>(() => {});

  // majors / certificates to compute
  const majorIds = useMemo<string[]>(() => userMajors, [userMajors]);
  const certificateIds = useMemo<string[]>(
    () => userCertificates,
    [userCertificates],
  );

  const majorPermanentManualsResolved = useMemo<ManualRequirementEntry[]>(
    () =>
      majorPermanentManuals ??
      completedCourses.flatMap((course) =>
        (course.manualRequirementsFulfilled || [])
          .filter(
            (m) =>
              m.major_id &&
              !m.certificate_id &&
              majorIds.includes(m.major_id),
          )
          .map((m) => ({
            code: course.code,
            requirement: m.requirement_title,
            credits: course.credits || 1,
            programType: "major" as const,
            programId: m.major_id,
          })),
      ),
    [majorPermanentManuals, completedCourses, majorIds],
  );

  const certificatePermanentManualsResolved = useMemo<ManualRequirementEntry[]>(
    () =>
      certificatePermanentManuals ??
      completedCourses.flatMap((course) =>
        (course.manualRequirementsFulfilled || [])
          .filter(
            (m) =>
              m.certificate_id && certificateIds.includes(m.certificate_id),
          )
          .map((m) => ({
            code: course.code,
            requirement: m.requirement_title,
            credits: course.credits || 1,
            programType: "certificate" as const,
            programId: m.certificate_id,
          })),
      ),
    [certificatePermanentManuals, completedCourses, certificateIds],
  );

  // Index of the currently-loaded plan within savedPlans (matched by name), or -1.
  const loadedPlanIndex = useMemo(
    () =>
      currentPlanName === null
        ? -1
        : savedPlans.findIndex((p) => p.name === currentPlanName),
    [currentPlanName, savedPlans],
  );
  const loadedPlanIsDefault =
    loadedPlanIndex >= 0 && !!savedPlans[loadedPlanIndex]?.isDefault;

  // Auto-detect: does a course code appear in any major or certificate requirement?
  const isCourseInAnyRequirement = useMemo(() => {
    const allOptionCodes = new Set<string>();

    for (const majorId of majorIds) {
      const major = majorRequirements[majorId];
      if (!major) continue;
      for (const code of Array.from(
        collectRequirementOptionCodes(major.requirements),
      )) {
        allOptionCodes.add(code);
      }
    }

    for (const certId of certificateIds) {
      const cert = certificateRequirements[certId];
      if (!cert) continue;
      for (const code of Array.from(
        collectRequirementOptionCodes(cert.requirements),
      )) {
        allOptionCodes.add(code);
      }
    }

    return (courseCode: string): boolean =>
      courseMatchesOptionCodes(courseCode, allOptionCodes);
  }, [majorIds, certificateIds]);

  // Show toast for auto-matched course
  const showAutoMatchToast = (courseCode: string) => {
    const matches = findMatchedRequirements(
      courseCode,
      majorIds,
      certificateIds,
    );
    if (matches.length === 0) return;

    const firstMatch = matches[0];
    const programLabel =
      firstMatch.programType === "certificate"
        ? `certificate: ${firstMatch.programName}`
        : firstMatch.programName;

    if (matches.length === 1) {
      toast.success(
        `Auto-detected match: "${firstMatch.requirementName}" (${programLabel})`,
        { duration: 3000 },
      );
    } else {
      toast.success(
        `Auto-detected match: "${firstMatch.requirementName}" (${programLabel}) +${matches.length - 1} more`,
        { duration: 3000 },
      );
    }
  };

  // The dashboard calls this before switching tabs so an unsaved plan is not
  // silently thrown away.
  useEffect(() => {
    if (!onRegisterNavCheck) return;
    onRegisterNavCheck((proceed) => {
      if (hasChanges) {
        if (
          window.confirm(
            "You have unsaved simulator changes. Leave without saving?",
          )
        ) {
          proceed();
        }
      } else {
        proceed();
      }
    });
    return () => onRegisterNavCheck(null);
  }, [onRegisterNavCheck, hasChanges]);

  const confirmDiscardChanges = (message: string): boolean => {
    if (!hasChanges) return true;
    return window.confirm(message);
  };

  useEffect(() => {
    hasChangesRef.current = hasChanges;
  }, [hasChanges]);

  useEffect(() => {
    currentPlanNameRef.current = currentPlanName;
  }, [currentPlanName]);

  // ------------ Build initial semesters & pools ------------
  useEffect(() => {
    // Don't rebuild the blank grid on top of a loaded or dirty plan when
    // remaining/completed courses settle or refresh.
    if (
      hasInitializedRef.current &&
      (hasChangesRef.current ||
        currentPlanNameRef.current !== null ||
        planLoadedRef.current)
    ) {
      return;
    }
    // 1) Build semester list starting from earliest known term or grad - 4y
    let semestersArr: Semester[] = [];
    let startYear = graduationYear - 4;
    let startSemester: "Fall" | "Spring" = "Fall";

    if (completedCourses.length > 0) {
      const minYear = Math.min(...completedCourses.map((c) => c.year));
      const coursesInMinYear = completedCourses.filter(
        (c) => c.year === minYear,
      );
      const minSem: "Fall" | "Spring" = coursesInMinYear.some(
        (c) => c.semester === "Spring",
      )
        ? "Spring"
        : "Fall";
      startYear = minYear;
      startSemester = minSem;
    }

    let year = startYear;
    let semester: "Fall" | "Spring" = startSemester;
    while (
      year < graduationYear ||
      (year === graduationYear && semester === "Spring")
    ) {
      semestersArr.push({
        id: `${semester}-${year}`,
        name: `${semester} ${year}`,
        courses: [],
      });
      if (semester === "Fall") {
        semester = "Spring";
        year++;
      } else {
        semester = "Fall";
      }
    }

    // 2) Assign completed/in-progress courses to their terms
    completedCourses.forEach((course) => {
      const idx = semestersArr.findIndex(
        (s) => s.name === `${course.semester} ${course.year}`,
      );
      if (idx !== -1) {
        semestersArr[idx].courses.push(course);
      }
    });

    setSemesters(semestersArr);
    initialSemestersRef.current = JSON.parse(
      JSON.stringify(semestersArr),
    ) as Semester[];
    initialManualReqsRef.current = [];

    // 3) Build pool of available (not-taken & not already taken)
    setAvailableCourses(
      remainingCourses.filter(
        (rc) =>
          !completedCourses.some((cc) => cc.code === rc.code) &&
          rc.status === "not-taken",
      ),
    );
    hasInitializedRef.current = true;
  }, [graduationYear, remainingCourses, completedCourses]);

  // ------------ Keep a loaded plan in step with the transcript ------------
  // The parent hands down a fresh `completedCourses` array on every render,
  // so the trigger is a signature of what actually matters: which courses,
  // in which term, with which status.
  const transcriptSignature = useMemo(
    () =>
      completedCourses
        .map((c) => `${c.id}:${c.code}:${c.semester}:${c.year}:${c.status}`)
        .sort()
        .join("|"),
    [completedCourses],
  );
  useEffect(() => {
    if (!planLoadedRef.current) return;
    const live = completedCoursesRef.current;
    const reconcile = (sems: Semester[]) =>
      reconcilePlanSemesters(sems, live, graduationYear) as Semester[];
    // Both the canvas and its saved-state snapshot move together, so a
    // transcript change never reads as an unsaved edit on its own.
    initialSemestersRef.current = reconcile(initialSemestersRef.current);
    const next = reconcile(semestersRef.current);
    const usedCodes = new Set(
      next.flatMap((s) => s.courses.map((c) => c.code)),
    );
    setSemesters(next);
    setAvailableCourses(
      remainingCourses.filter(
        (c) =>
          !usedCodes.has(c.code) && !live.some((cc) => cc.code === c.code),
      ),
    );
    // remainingCourses is read for the pool only; the transcript drives this.
  }, [transcriptSignature, graduationYear]);

  // ------------ Change detection ------------
  useEffect(() => {
    if (initialSemestersRef.current.length === 0) return;

    // Placement key folds semester, code, projected grade, and (order-insensitive)
    // distributionals so edits to any of those enable "Save Current".
    const placementKey = (s: Semester, c: Course) =>
      `${s.id}:${c.code}:${c.grade ?? ""}:${[...effectiveDistributionals(c)]
        .sort()
        .join("+")}`;

    // Create a set of placements to detect both additions/deletions AND moves
    const currentPlacements = new Set(
      semesters.flatMap((s) =>
        s.courses
          .filter((c) => c.status === "not-taken") // Only track planned courses
          .map((c) => placementKey(s, c)),
      ),
    );
    const initialPlacements = new Set(
      initialSemestersRef.current.flatMap((s) =>
        s.courses
          .filter((c) => c.status === "not-taken")
          .map((c) => placementKey(s, c)),
      ),
    );

    // Check if sets are different (different size or different contents)
    const placementsChanged =
      currentPlacements.size !== initialPlacements.size ||
      Array.from(currentPlacements).some((p) => !initialPlacements.has(p)) ||
      Array.from(initialPlacements).some((p) => !currentPlacements.has(p));

    // In-progress courses come back from the transcript on load, so where they
    // sit is not the plan's to keep. Their projected grade is, so a grade edit
    // on one has to read as unsaved like any planned edit does.
    const inProgressGrades = (sems: Semester[]) =>
      new Map(
        sems.flatMap((s) =>
          s.courses
            .filter((c) => c.status === "in-progress")
            .map((c) => [c.code, c.grade ?? ""] as const),
        ),
      );
    const initialProjected = inProgressGrades(initialSemestersRef.current);
    const projectedGradesChanged = Array.from(
      inProgressGrades(semesters),
    ).some(
      ([code, grade]) =>
        initialProjected.has(code) && initialProjected.get(code) !== grade,
    );

    // Compare manual requirements
    const currentManualReqsStr = JSON.stringify(simulatorManualReqs);
    const initialManualReqsStr = JSON.stringify(initialManualReqsRef.current);
    const manualReqsChanged = currentManualReqsStr !== initialManualReqsStr;

    // Compare add-on toggles against the loaded-plan snapshot
    const togglesChanged =
      showDistributionals !== initialTogglesRef.current.dist ||
      showGrades !== initialTogglesRef.current.grades;

    const changed =
      placementsChanged ||
      projectedGradesChanged ||
      manualReqsChanged ||
      togglesChanged;

    setHasChanges(changed);
  }, [semesters, simulatorManualReqs, showDistributionals, showGrades]);

  // ------------ Saved plans load ------------
  useEffect(() => {
    if (!user) return;
    const loadSavedPlans = async () => {
      try {
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);
        const data = docSnap.exists()
          ? (docSnap.data() as {
              savedPlans?: Plan[];
              distributionalAutoAllocate?: boolean;
              distributionalAllocations?: Record<string, string>;
              englishSatisfiesLanguage?: boolean;
            })
          : null;
        // Seed the simulator's distributional base from the user's profile prefs.
        setDistribAutoAllocate(data?.distributionalAutoAllocate ?? true);
        setDistribOverrides(data?.distributionalAllocations ?? {});
        setEnglishSatisfiesLanguage(data?.englishSatisfiesLanguage === true);
        let plans = data?.savedPlans ?? [];
        if (plans.length > 0) {
          // Migrate existing users: if no default is set, the newest becomes default.
          if (!plans.some((p) => p.isDefault)) {
            const newestName = [...plans].sort((a, b) =>
              (b.createdAt || "").localeCompare(a.createdAt || ""),
            )[0]?.name;
            plans = plans.map((p) => ({
              ...p,
              isDefault: p.name === newestName,
            }));
            await setDoc(docRef, { savedPlans: plans }, { merge: true });
          }
          setSavedPlans(plans);
          // Auto-load the most-recently-viewed plan (localStorage), else default.
          let recentName: string | null = null;
          try {
            recentName = window.localStorage.getItem(
              `di-sim-recent-${user.uid}`,
            );
          } catch {
            // ignore
          }
          const newest = [...plans].sort((a, b) =>
            (b.createdAt || "").localeCompare(a.createdAt || ""),
          )[0];
          const toLoad =
            plans.find((p) => p.name === recentName) ||
            plans.find((p) => p.isDefault) ||
            newest;
          if (toLoad) loadPlanData(toLoad);
        } else if (!isTourActive()) {
          // Brand-new user with no plans → show the welcome modal. Not during
          // the guided tour: its Simulator steps point at the real board, and
          // this dialog would sit on top of every one of them.
          setShowPlanSelector(true);
        }
        setPlansLoaded(true);
      } catch (e) {
        console.error("Error loading saved plans:", e);
        setPlansLoaded(true);
      }
    };
    loadSavedPlans();
  }, [user]);

  // Keep the saved-plan list current while the Simulator is open. A connected
  // app (Settings > Connected apps) or another tab can add, edit or delete a
  // plan; every save here rewrites the whole list from this state, so a stale
  // list would silently undo those changes. The plan on the canvas is the
  // student's working copy and is never replaced under them.
  const plansSnapshotRef = useRef<string>("");
  // Firestore hands maps back with its own key order and without undefined
  // fields, so compare plans in a canonical form or every save looks remote.
  const canonical = (value: unknown): string =>
    JSON.stringify(value, (_key, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)))
        : v,
    );
  useEffect(() => {
    if (!user || !plansLoaded) return;
    const unsubscribe = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        if (snap.metadata.hasPendingWrites) return; // our own save, already in state
        const plans = ((snap.data() as { savedPlans?: Plan[] } | undefined)?.savedPlans ?? []) as Plan[];
        const serialized = canonical(plans);
        if (serialized === plansSnapshotRef.current) return;
        const first = plansSnapshotRef.current === "";
        plansSnapshotRef.current = serialized;
        setSavedPlans((prev) => {
          if (canonical(prev) === serialized) return prev;
          const open = first ? null : currentPlanNameRef.current;
          if (open) {
            const before = prev.find((p) => p.name === open);
            const after = plans.find((p) => p.name === open);
            if (before && canonical(before) !== canonical(after)) {
              toast(
                after
                  ? `"${open}" was changed somewhere else. Open it again from your plans to see the latest version.`
                  : `"${open}" was deleted somewhere else. Save it to keep what's on your canvas.`,
                { id: "sim-plan-changed-elsewhere", duration: 6000 },
              );
            }
          }
          return plans;
        });
      },
      (error) => console.error("Saved plans listener failed:", error),
    );
    return unsubscribe;
  }, [user, plansLoaded]);

  // A tour can start while the plan selector is already up (the welcome modal
  // offers "Take the tour"), so closing it on load is not enough.
  const tourActive = useTourActive();
  useEffect(() => {
    if (tourActive) setShowPlanSelector(false);
  }, [tourActive]);

  // ------------ Keyboard handler for modals ------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showPlanSelector) setShowPlanSelector(false);
        if (showSaveModal) {
          setShowSaveModal(false);
          setSelectedPlanToOverwrite(null);
          setPlanName("");
        }
        if (showPlansModal) setShowPlansModal(false);
        if (blockedDrop) setBlockedDrop(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPlanSelector, showSaveModal, showPlansModal, blockedDrop]);

  // ------------ Cmd+S / Ctrl+S saves the canvas ------------
  // The Simulator only mounts while it is the dashboard's active tab, so this
  // listener lives and dies with the tab and never fires from anywhere else.
  // The browser's own save dialog is always swallowed here, even when there is
  // nothing to save: offering to write the page to disk is never what the
  // shortcut meant on this screen. Bound once; the work is read off a ref so
  // the handler cannot go stale.
  useEffect(() => {
    const handleSaveShortcut = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if (e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      quickSaveShortcutRef.current();
    };
    window.addEventListener("keydown", handleSaveShortcut);
    return () => window.removeEventListener("keydown", handleSaveShortcut);
  }, []);

  // ------------ Scroll detection for sticky nav ------------
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ------------ "New" nudges for the Progress view ------------
  // Progress gained the projected-GPA and distributional readouts, which is not
  // discoverable from Canvas. Both the dot and the banner clear the first time
  // the user actually opens Progress, so neither outlives its usefulness.
  const progressNew = useDismissibleFlag("sim:progress-grades-distribs");

  // Meeting times only exist for the coming year, and Yale's times drift
  // between years, so the Canvas says so once until the user dismisses it.
  const meetingTimesNote = useDismissibleFlag("sim:meeting-times-projected");

  useEffect(() => {
    if (shownView === "progress" || shownView === "split") progressNew.dismiss();
  }, [shownView, progressNew]);

  // ------------ Canvas / Progress view preference ------------
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(ACTIVE_VIEW_STORAGE_KEY);
      if (stored === "canvas" || stored === "progress" || stored === "split") {
        setActiveView(stored);
      }
    } catch {
      // Private mode or blocked storage: Canvas is a fine default.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, activeView);
    } catch {
      // Nothing to do; the choice just will not survive a refresh.
    }
  }, [activeView]);

  // ------------ Sticky toolbar height (drives the pool offset) ------------
  useEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    const measure = () => setToolbarHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeView]);

  // ------------ Drag & Drop ------------
  const playPopSound = () => playPop(0.5);

  const handleDragStart = (course: Course, sourceSemesterId?: string) => {
    setDraggedCourse(course);
    setDragSourceSemester(sourceSemesterId ?? null);
  };

  /**
   * What the policy engine says about planning this course at all, asked
   * against the claims that survive the audit so a course the engine already
   * took away from a program does not read as still held by it.
   */
  const admitPlannedCourse = (course: Course) => {
    const candidates = findMatchedRequirements(
      course.code,
      majorIds,
      certificateIds,
    ).map((match) => ({
      program: { type: match.programType, id: match.programId },
      requirementTitle: match.requirementName,
    }));
    const context = buildProgramClaimContext(takenForProjection, policyOptions);
    return evaluatePlannedCourseAdmission({
      courseCode: course.code,
      candidates,
      existing: settleAllocations(context),
      majorIds: context.majorIds,
      certificateIds: context.certificateIds,
      grade: course.grade,
    });
  };

  // Tap-to-place path for touch devices. Runs the same admission check the
  // pool drop does, so the policy engine still has the last word.
  const placeCourseInSemester = (course: Course, semesterId: string) => {
    const isDuplicate = semesters.some((s) =>
      s.courses.some((c) => c.code === course.code),
    );
    if (isDuplicate) {
      toast.error("This course is already on your plan.");
      return;
    }

    const admission = admitPlannedCourse(course);
    if (!admission.admitted) {
      setBlockedDrop({
        courseCode: course.code,
        refusals: admission.refusals,
      });
      setSelectedPoolCourse(null);
      return;
    }

    playPopSound();

    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semesterId
          ? sem.courses.some((c) => c.code === course.code)
            ? sem
            : {
                ...sem,
                // Same landing rule as the drag path: the current term means
                // in progress, any other term means planned.
                courses: [
                  ...sem.courses,
                  course.status === "completed"
                    ? course
                    : {
                        ...course,
                        status: isCurrentSemester(sem.name)
                          ? ("in-progress" as const)
                          : ("not-taken" as const),
                      },
                ],
              }
          : sem,
      ),
    );

    setAvailableCourses((prev) => prev.filter((c) => c.code !== course.code));
    setSelectedPoolCourse(null);

    if (!isCourseInAnyRequirement(course.code)) {
      setManualAssignPending({ course, semesterId });
    } else {
      showAutoMatchToast(course.code);
    }
  };

  const handleDrop = (semesterId: string) => {
    if (!draggedCourse) return;

    // Dropping back on the same semester — no-op
    if (dragSourceSemester === semesterId) {
      setDraggedCourse(null);
      setDragSourceSemester(null);
      return;
    }

    // Coming in from the pool, so ask before it lands. A course every program
    // refuses would sit on the grid earning nothing; anything the major still
    // wants goes through and the certificate shows it as not counted. Moves
    // between semesters are already-planned courses and are never re-judged.
    if (!dragSourceSemester) {
      const admission = admitPlannedCourse(draggedCourse);
      if (!admission.admitted) {
        setBlockedDrop({
          courseCode: draggedCourse.code,
          refusals: admission.refusals,
        });
        setDraggedCourse(null);
        setDragSourceSemester(null);
        return;
      }
    }

    // Play pop sound on successful drop
    playPopSound();

    setSemesters((prev) =>
      prev.map((sem) => {
        // Remove from source semester (inter-semester move)
        if (dragSourceSemester && sem.id === dragSourceSemester) {
          return {
            ...sem,
            courses: sem.courses.filter((c) => c.code !== draggedCourse.code),
          };
        }
        // Add to target semester (if not already there). A course dropped on
        // the term that is happening right now is a course you are taking
        // right now, so it lands in-progress and shows blue; drag it back out
        // to a future term and it goes back to planned.
        if (sem.id === semesterId) {
          if (sem.courses.some((c) => c.code === draggedCourse.code)) return sem;
          const landed =
            draggedCourse.status === "completed"
              ? draggedCourse
              : {
                  ...draggedCourse,
                  status: isCurrentSemester(sem.name)
                    ? ("in-progress" as const)
                    : ("not-taken" as const),
                };
          return { ...sem, courses: [...sem.courses, landed] };
        }
        return sem;
      }),
    );

    // Only remove from pool if dragged from pool (not from another semester)
    if (!dragSourceSemester) {
      setAvailableCourses((prev) =>
        prev.filter((c) => c.code !== draggedCourse.code),
      );

      // Auto-detect: prompt manual assignment if not in any requirement
      if (!isCourseInAnyRequirement(draggedCourse.code)) {
        setManualAssignPending({ course: draggedCourse, semesterId });
      } else {
        // Show toast for auto-matched course
        showAutoMatchToast(draggedCourse.code);
      }
    }

    setDraggedCourse(null);
    setDragSourceSemester(null);
  };

  const removeCourseFromSemester = (semesterId: string, courseCode: string) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semesterId
          ? {
              ...sem,
              courses: sem.courses.filter((c) => c && c.code !== courseCode),
            }
          : sem,
      ),
    );

    // Clean up any simulator manual reqs for this course
    setSimulatorManualReqs((prev) => prev.filter((m) => m.code !== courseCode));

    const rc = remainingCourses.find((c) => c.code === courseCode);
    if (rc && rc.status === "not-taken") {
      setAvailableCourses((prev) =>
        prev.some((c) => c.code === rc.code) ? prev : [...prev, rc],
      );
    }
  };

  // Immutable per-course update for the inline grade/distributional controls.
  const updatePlannedCourse = (
    semesterId: string,
    courseCode: string,
    patch: Partial<Pick<Course, "grade" | "distributionals">>,
  ) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semesterId
          ? {
              ...sem,
              courses: sem.courses.map((c) =>
                c.code === courseCode ? { ...c, ...patch } : c,
              ),
            }
          : sem,
      ),
    );
  };

  // ------------ Plan-derived course sets (for preview) ------------
  // The plan on the canvas is the projection's source of truth. A plan
  // snapshots the student's completed and in-progress courses when it is
  // created; after that only what sits on the grid counts, so removing an
  // in-progress course from the grid removes it from the projection.
  const planTakenCourses = useMemo<Course[]>(
    () =>
      semesters.flatMap((s) =>
        s.courses.filter((c) => c?.code && c.status !== "not-taken"),
      ),
    [semesters],
  );

  // Transcript facts stay facts: a completed course still counts when the
  // grid has no slot for its term (summer sessions never get a column), so
  // completed courses union the database back in. In-progress courses are
  // deliberately absent from the union; those are the plan's to control.
  const takenForProjection = useMemo<Course[]>(() => {
    const seen = new Set(planTakenCourses.map((c) => c.code));
    return [
      ...planTakenCourses,
      ...completedCourses.filter(
        (c) => c.status === "completed" && !seen.has(c.code),
      ),
    ];
  }, [planTakenCourses, completedCourses]);

  // Courses taken (or planned) Credit/D/Fail, so the major engine can flag
  // (or, where a major records a "none" policy, refuse) them.
  const creditDFailCodes = useMemo<string[]>(
    () =>
      [...takenForProjection, ...semesters.flatMap((s) => s.courses)]
        .filter(isCreditDFailCourse)
        .map((c) => c.code),
    [takenForProjection, semesters],
  );

  const planCompletedCodes = useMemo<string[]>(
    () =>
      takenForProjection
        .filter((c) => c.status === "completed")
        .map((c) => c.code),
    [takenForProjection],
  );

  // Anything sitting in the calendar's current term is a course being taken
  // right now, whatever its stored status says: a plan saved last spring can
  // still hold this term's courses as "not-taken".
  const planInProgressCodes = useMemo<string[]>(
    () =>
      semesters.flatMap((s) =>
        s.courses
          .filter(
            (c) =>
              c?.code &&
              c.status !== "completed" &&
              (c.status === "in-progress" || isCurrentSemester(s.name)),
          )
          .map((c) => c.code),
      ),
    [semesters],
  );

  // ------------ Planned set (for preview) ------------
  // Excludes the current term: those courses read as in progress, not planned.
  const plannedNow = useMemo<PlannedCoursePick[]>(() => {
    const codes = new Set<string>();
    const list: PlannedCoursePick[] = [];
    semesters.forEach((s) => {
      s.courses.forEach((c) => {
        if (
          c?.code &&
          c.status === "not-taken" &&
          !isCurrentSemester(s.name) &&
          !codes.has(c.code)
        ) {
          codes.add(c.code);
          list.push({ code: c.code, status: "in-progress" });
        }
      });
    });
    return list;
  }, [semesters]);

  const plannedCodes = useMemo<string[]>(
    () => plannedNow.map((c) => c.code),
    [plannedNow],
  );

  // Which semester each planned course sits in, so the requirement pills can
  // say when a course is coming, not just that it is. First placement wins,
  // matching the dedupe in plannedNow.
  const plannedSemesterByCode = useMemo<Record<string, string>>(() => {
    const byCode: Record<string, string> = {};
    semesters.forEach((s) => {
      s.courses.forEach((c) => {
        if (c?.code && c.status === "not-taken" && !(c.code in byCode)) {
          byCode[c.code] = s.name;
        }
      });
    });
    return byCode;
  }, [semesters]);

  // Meeting-time clashes per semester, keyed by semester id. Published terms
  // and projected Fall/Spring terms produce anything; the rest are simply
  // absent. Codes are canonicalised so cross-listings compare equal.
  const conflictsBySemesterId = useMemo<Record<string, MeetingConflict[]>>(() => {
    const byId: Record<string, MeetingConflict[]> = {};
    semesters.forEach((s) => {
      if (meetingTimeMode(s.name) === "none") return;
      const codes = s.courses
        .filter((c) => !!c?.code)
        .map((c) => getCanonicalCode(c.code) ?? c.code);
      const found = findTermConflicts(codes, s.name);
      if (found.length > 0) byId[s.id] = found;
    });
    return byId;
  }, [semesters]);

  // The same engine inputs the preview runs on, handed to the surfaces that
  // render policy so a verdict in the assign modal can never disagree with the
  // numbers in the breakdown.
  const policyOptions = useMemo<ProgramClaimOptions>(
    () =>
      buildSimulatorPolicyInputs(
        majorIds,
        certificateIds,
        simulatorManualReqs,
        plannedCodes,
      ).policyOptions,
    [majorIds, certificateIds, simulatorManualReqs, plannedCodes],
  );

  // Yale's two-major overlap cap, read across the whole plan rather than the
  // transcript alone: a course you have only dropped on the canvas still eats
  // into the two credits allowed to count toward both majors.
  const majorOverlap = useMemo(() => {
    if (majorIds.length < 2) return null;

    const creditsByCode: Record<string, number> = {};
    for (const course of takenForProjection) {
      if (course.code) creditsByCode[course.code] = course.credits || 1;
    }
    for (const semester of semesters) {
      for (const course of semester.courses) {
        if (course?.code && !(course.code in creditsByCode)) {
          creditsByCode[course.code] = course.credits || 1;
        }
      }
    }

    return findSharedMajorCourses(majorIds, previewProgress, {
      creditsByCode,
      prereqOverrides: prereqOverrides ?? [],
      plannedCodes,
      includeInProgress: true,
    });
  }, [
    majorIds,
    previewProgress,
    takenForProjection,
    semesters,
    plannedCodes,
    prereqOverrides,
  ]);

  // ------------ Live add-on derived props (no effects) ------------
  // Chronological, term-keyed GPA timeline: completed transcript courses merged
  // with planned sim courses under a shared `${semester} ${year}` key.
  const gpaTimelineTerms = useMemo<
    { key: string; label: string; completed: GPAEntry[]; planned: GPAEntry[] }[]
  >(() => {
    const byKey = new Map<
      string,
      { completed: GPAEntry[]; planned: GPAEntry[] }
    >();
    const bucket = (key: string) => {
      let b = byKey.get(key);
      if (!b) {
        b = { completed: [], planned: [] };
        byKey.set(key, b);
      }
      return b;
    };

    // In-progress transcript courses have no grade yet; they reach the
    // timeline through the grid below, carrying any projected grade.
    completedCourses
      .filter((c) => !c.skipped && c.status !== "in-progress")
      .forEach((c) => {
        bucket(`${c.semester} ${c.year}`).completed.push({
          grade: c.grade ?? null,
          credits: getCourseCredits(c as Course & MaybeCreditFields),
        });
      });

    semesters.forEach((s) => {
      s.courses
        .filter((c) => c.status !== "completed")
        .forEach((c) => {
          bucket(s.name).planned.push({
            grade: c.grade ?? null,
            credits: getCourseCredits(c as Course & MaybeCreditFields),
          });
        });
    });

    const seasonOrder: Record<string, number> = { Spring: 0, Summer: 1, Fall: 2 };
    return Array.from(byKey.entries())
      .map(([key, v]) => ({ key, label: key, ...v }))
      .sort((a, b) => {
        const [seasonA, yearA] = a.key.split(" ");
        const [seasonB, yearB] = b.key.split(" ");
        const yA = parseInt(yearA, 10);
        const yB = parseInt(yearB, 10);
        if (yA !== yB) return yA - yB;
        return (seasonOrder[seasonA] ?? 0) - (seasonOrder[seasonB] ?? 0);
      });
  }, [completedCourses, semesters]);

  // Distributionals across the WHOLE plan: the transcript plus everything on
  // the canvas, every course single-counted through the same allocation the
  // main DistributionalProgress uses and carrying its real credits. Planned
  // coursework used to skip both, so a planned "Hu, WR" course counted twice
  // and a half-credit planned course counted as a whole one.
  const distributionalAssignments = useMemo<DistTallyInput[]>(
    () =>
      buildDistributionalTallyInputs({
        taken: takenForProjection,
        semesters,
        auto: distribAutoAllocate,
        overrides: distribOverrides,
        englishSatisfiesLanguage,
      }),
    [
      takenForProjection,
      semesters,
      distribAutoAllocate,
      distribOverrides,
      englishSatisfiesLanguage,
    ],
  );

  // The same plan, shaped for Yale's promotion milestones. These are cumulative
  // DEADLINES, not a graduation total, so every course carries the term it sits
  // in: a course planned for senior spring cannot fill a sophomore-year slot.
  const milestoneCourseInputs = useMemo<MilestoneCourseInput[]>(
    () =>
      buildMilestoneCourseInputs({
        taken: takenForProjection,
        semesters,
      }),
    [takenForProjection, semesters],
  );

  const milestoneEvaluation = useMemo<MilestoneEvaluation>(
    () =>
      evaluateDistributionalMilestones({
        courses: milestoneCourseInputs,
        graduationYear,
        // The same manual allocation the tally above honours, so the chart and
        // the per-requirement bars never disagree about a multi-tag course.
        allocationOverrides: distribAutoAllocate
          ? undefined
          : (distribOverrides as Record<string, DistReqKey>),
        englishSatisfiesLanguage,
      }),
    [
      milestoneCourseInputs,
      graduationYear,
      distribAutoAllocate,
      distribOverrides,
      englishSatisfiesLanguage,
    ],
  );

  // ------------ Live preview progress (local compute) ------------
  useEffect(() => {
    if (!user) {
      setPreviewProgress({});
      setCertificatePreviewProgress({});
      return;
    }

    if (majorIds.length === 0 && certificateIds.length === 0) {
      setPreviewProgress({});
      setCertificatePreviewProgress({});
      return;
    }

    setIsPreviewLoading(true);
    setPreviewError(null);

    const completedCodes = planCompletedCodes;
    const inProgCodes = planInProgressCodes;
    const plannedCodesLocal = plannedCodes;
    const skippedCodes: string[] = [];
    // Taken courses resolve through their stored tags; planned ones through
    // the catalog. Feeds distributional major requirements (e.g. an L4 course).
    const distributionalsFor = distributionalResolverFor(takenForProjection);

    const {
      policyOptions,
      majorManuals: simulatorMajorManuals,
      certificateManuals: simulatorCertificateManuals,
      certificateOnlyPlannedCodes: plannedAutoCertificateOnlyCodes,
    } = buildSimulatorPolicyInputs(
      majorIds,
      certificateIds,
      simulatorManualReqs,
      plannedCodesLocal,
    );
    const claimContext = buildProgramClaimContext(
      takenForProjection,
      policyOptions,
    );
    const violationsFor = (certId: string) =>
      claimContext.violations.filter(
        (v) => v.program.type === "certificate" && v.program.id === certId,
      );

    // A certificate-claimed course only keeps a major off it when the
    // certificate permits no overlap at all; the engine works that out. Planned
    // courses that match a certificate and nothing else still cannot count
    // toward a major, so they stay blocked outright.
    const majorBlockedCodes = [
      ...getMajorBlockedCodes(takenForProjection, policyOptions),
      ...plannedAutoCertificateOnlyCodes,
    ];

    // A permanent manual fulfillment only counts while its course is still on
    // the plan; removing the course from the grid takes the credit with it.
    const planCodeSet = new Set([
      ...completedCodes,
      ...inProgCodes,
      ...plannedCodesLocal,
    ]);
    const majorManualReqs = [
      ...majorPermanentManualsResolved.filter((m) => planCodeSet.has(m.code)),
      ...simulatorMajorManuals.map((m) => ({ ...m, isPlanned: true })),
    ];
    const certificateManualReqs = [
      ...certificatePermanentManualsResolved.filter((m) =>
        planCodeSet.has(m.code),
      ),
      ...simulatorCertificateManuals.map((m) => ({ ...m, isPlanned: true })),
    ];

    try {
      let majorsAll: PreviewProgressMap = {};
      if (majorIds.length > 0) {
        majorsAll = calculatePreviewMajorProgressByMajors(
          majorIds,
          completedCodes,
          inProgCodes,
          skippedCodes,
          majorManualReqs,
          plannedCodesLocal,
          majorBlockedCodes,
          distributionalsFor,
          creditDFailCodes,
        );
        setPreviewProgress(majorsAll);
      } else {
        setPreviewProgress({});
      }

      if (certificateIds.length > 0) {
        // One call per certificate: blocking is per certificate now, and a
        // single shared blocked list would apply the strictest certificate's
        // rules to all of them.
        const certAll: CertificatePreviewProgressMap = {};
        for (const certId of certificateIds) {
          const violations = violationsFor(certId);
          Object.assign(
            certAll,
            calculatePreviewCertificateProgressByCertificates(
              [certId],
              completedCodes,
              inProgCodes,
              skippedCodes,
              filterCertificateManualEntries(
                certificateManualReqs,
                certId,
                violations,
              ),
              plannedCodesLocal,
              blockedCodesFromViolations(violations),
            ),
          );
        }
        setCertificatePreviewProgress(certAll);
        registerCompletionSnapshot(majorsAll, certAll);
      } else {
        setCertificatePreviewProgress({});
        registerCompletionSnapshot(majorsAll, {});
      }
    } catch (batchErr) {
      console.error("[PreviewProgress] batch compute failed:", batchErr);
      const result: PreviewProgressMap = {};
      let successes = 0;

      for (const mid of majorIds) {
        try {
          const one = calculatePreviewMajorProgressByMajors(
            [mid],
            completedCodes,
            inProgCodes,
            skippedCodes,
            majorManualReqs,
            plannedCodesLocal,
            majorBlockedCodes,
            distributionalsFor,
            creditDFailCodes,
          )[mid];

          if (
            one &&
            ((one.completedCredits ?? 0) > 0 || (one.inProgressCredits ?? 0) > 0)
          ) {
            result[mid] = one;
            successes++;
          }
        } catch (perErr) {
          console.error(`[PreviewProgress] failed for major "${mid}":`, perErr);
        }
      }

      const certResult: CertificatePreviewProgressMap = {};
      for (const cid of certificateIds) {
        try {
          const violations = violationsFor(cid);
          const one = calculatePreviewCertificateProgressByCertificates(
            [cid],
            completedCodes,
            inProgCodes,
            skippedCodes,
            filterCertificateManualEntries(
              certificateManualReqs,
              cid,
              violations,
            ),
            plannedCodesLocal,
            blockedCodesFromViolations(violations),
          )[cid];

          if (
            one &&
            ((one.completedCredits ?? 0) > 0 || (one.inProgressCredits ?? 0) > 0)
          ) {
            certResult[cid] = one;
            successes++;
          }
        } catch (perErr) {
          console.error(
            `[PreviewProgress] failed for certificate "${cid}":`,
            perErr,
          );
        }
      }

      setPreviewProgress(result);
      setCertificatePreviewProgress(certResult);
      registerCompletionSnapshot(result, certResult);

      if (successes === 0) {
        setPreviewError("Could not load simulated progress.");
      }
    } finally {
      setIsPreviewLoading(false);
    }
  }, [
    user,
    majorIds,
    certificateIds,
    takenForProjection,
    planCompletedCodes,
    planInProgressCodes,
    plannedCodes,
    simulatorManualReqs,
    majorPermanentManualsResolved,
    certificatePermanentManualsResolved,
    creditDFailCodes,
  ]);

  // ------------ Completion transition feedback ------------
  // Watches the preview for programs crossing the 100% projected line in
  // either direction, toasts the change, and hangs a dismissable notice on
  // the Projected progress header. Session-only by design: the notice is a
  // heads-up about an edit just made, not a stored fact.
  const [completionFlashes, setCompletionFlashes] = useState<CompletionFlash[]>(
    [],
  );
  // Baseline keyed to the plan it was measured on, so loading a different
  // plan never reads as gaining or losing a completion. `undefined` planKey
  // means no baseline yet.
  const completionBaselineRef = useRef<{
    planKey: string | null | undefined;
    pcts: Record<string, number>;
  }>({ planKey: undefined, pcts: {} });

  // Notices describe edits to the plan on the canvas; a different plan
  // arriving clears them.
  useEffect(() => {
    setCompletionFlashes([]);
  }, [currentPlanName]);

  // Called by the preview effect with the freshly computed progress, so the
  // comparison never straddles a render where the plan changed under it.
  const registerCompletionSnapshot = (
    majors: PreviewProgressMap,
    certs: CertificatePreviewProgressMap,
  ) => {
    const pcts: Record<string, number> = {};
    for (const [id, prog] of Object.entries(majors)) {
      pcts[`major:${id}`] = projectedCompletionPct(prog);
    }
    for (const [id, prog] of Object.entries(certs)) {
      pcts[`certificate:${id}`] = projectedCompletionPct(prog);
    }
    const baseline = completionBaselineRef.current;
    const planKey = currentPlanNameRef.current;
    completionBaselineRef.current = { planKey, pcts };
    if (baseline.planKey === undefined || baseline.planKey !== planKey) return;

    const labelOf = (key: string) => {
      const [kind, id] = key.split(":");
      return kind === "major" ? (MAJORS[id] ?? id) : (CERTIFICATES[id] ?? id);
    };

    const changed: CompletionFlash[] = [];
    for (const [key, pct] of Object.entries(pcts)) {
      const before = baseline.pcts[key];
      if (before === undefined) continue;
      const wasFull = before >= COMPLETION_FULL_PCT;
      const nowFull = pct >= COMPLETION_FULL_PCT;
      if (wasFull && !nowFull) {
        changed.push({ programKey: key, kind: "lost", label: labelOf(key) });
      } else if (!wasFull && nowFull) {
        changed.push({ programKey: key, kind: "gained", label: labelOf(key) });
      }
    }
    if (changed.length === 0) return;

    setCompletionFlashes((prevFlashes) => [
      ...prevFlashes.filter(
        (f) => !changed.some((c) => c.programKey === f.programKey),
      ),
      ...changed,
    ]);
    for (const c of changed) {
      if (c.kind === "lost") {
        toast(`Your plan no longer completes ${c.label}.`, { icon: "⚠️" });
      } else {
        toast.success(`Your plan now completes ${c.label}!`, { icon: "🎉" });
      }
    }
  };

  const dismissCompletionFlash = (programKey: string) => {
    setCompletionFlashes((prev) =>
      prev.filter((f) => f.programKey !== programKey),
    );
  };

  // ------------ Save / Load / Delete Plans ------------

  // Helper to load a plan from Plan object directly
  const loadPlanData = (plan: Plan) => {
    // Mark that a plan is loaded so the blank-grid rebuild effect won't clobber it.
    planLoadedRef.current = true;
    // The stored snapshot's taken courses are stale the moment the transcript
    // moves (a term ends, grades land, a re-upload adds this term's courses),
    // and a locked past column cannot be fixed by hand. Taken courses come
    // from the live transcript; the plan contributes its planned placements.
    const liveSemesters = reconcilePlanSemesters(
      plan.semesters,
      completedCoursesRef.current,
      graduationYear,
    ) as Semester[];
    setSemesters(liveSemesters);
    setSimulatorManualReqs(plan.manualRequirements ?? []);
    initialSemestersRef.current = JSON.parse(
      JSON.stringify(liveSemesters),
    ) as Semester[];
    initialManualReqsRef.current = JSON.parse(
      JSON.stringify(plan.manualRequirements ?? []),
    ) as ManualRequirementEntry[];

    setShowDistributionals(plan.showDistributionals ?? false);
    setShowGrades(plan.showGrades ?? false);
    initialTogglesRef.current = {
      dist: plan.showDistributionals ?? false,
      grades: plan.showGrades ?? false,
    };

    const usedCodes = new Set<string>();
    liveSemesters.forEach((sem) =>
      sem.courses.forEach((course) => usedCodes.add(course.code)),
    );

    setAvailableCourses(
      remainingCourses.filter(
        (c) =>
          !usedCodes.has(c.code) &&
          !completedCourses.some((cc) => cc.code === c.code),
      ),
    );

    setCurrentPlanName(plan.name);
    setHasChanges(false);
    try {
      if (user)
        window.localStorage.setItem(`di-sim-recent-${user.uid}`, plan.name);
    } catch {
      // ignore
    }
  };

  // The one write path for a plan. The modal and the header's quick save both
  // come through here with an explicit name and overwrite target, so neither
  // can drift from the other. Returns whether the write landed.
  const persistPlan = async (
    name: string,
    overwriteIndex: number | null,
  ): Promise<boolean> => {
    const savedName = name.trim();
    if (!user || !savedName) return false;
    try {
      // First-ever plan auto-becomes the default; overwrites keep their flag.
      const isDefault =
        overwriteIndex !== null
          ? (savedPlans[overwriteIndex]?.isDefault ?? false)
          : savedPlans.length === 0;
      const newPlan: Plan = {
        name: savedName,
        semesters,
        manualRequirements: simulatorManualReqs,
        createdAt: new Date().toISOString(),
        isDefault,
        showDistributionals,
        showGrades,
      };

      const updatedPlans: Plan[] =
        overwriteIndex !== null
          ? savedPlans.map((p, i) => (i === overwriteIndex ? newPlan : p))
          : [...savedPlans, newPlan];

      await setDoc(
        doc(db, "users", user.uid),
        { savedPlans: updatedPlans },
        { merge: true },
      );
      setSavedPlans(updatedPlans);

      // Load the saved plan
      loadPlanData(newPlan);

      toast.success(`Plan "${savedName}" saved!`);
      return true;
    } catch (error) {
      console.error("Error saving plan:", error);
      toast.error("Failed to save plan");
      return false;
    }
  };

  const savePlan = async () => {
    const saved = await persistPlan(planName, selectedPlanToOverwrite);
    if (!saved) return;
    setPlanName("");
    setSelectedPlanToOverwrite(null);
    setShowSaveModal(false);
  };

  // The save flow, opened from either the canvas verb row or the plans modal.
  // It arrives pre-aimed at the plan you are on, so the common case is an
  // overwrite rather than a stray duplicate.
  const openSaveModal = () => {
    if (loadedPlanIndex >= 0) {
      setSelectedPlanToOverwrite(loadedPlanIndex);
      setPlanName(savedPlans[loadedPlanIndex]?.name ?? "");
    } else {
      setSelectedPlanToOverwrite(null);
      setPlanName("");
    }
    setShowPlansModal(false);
    setShowSaveModal(true);
  };

  // One click, no ceremony. On a loaded plan this writes the canvas straight
  // back into it; with nothing loaded there is no name to write to yet, so it
  // falls through to the naming modal exactly as before. Everything that says
  // "save the canvas" in the header, on the grid, or on the keyboard lands
  // here, so the shortcuts and the buttons cannot drift apart.
  const quickSave = async () => {
    if (!user || !hasChanges || quickSaveState === "saving") return;
    if (loadedPlanIndex < 0) {
      openSaveModal();
      return;
    }
    setQuickSaveState("saving");
    const saved = await persistPlan(
      savedPlans[loadedPlanIndex].name,
      loadedPlanIndex,
    );
    if (!saved) {
      // persistPlan already surfaced the failure; drop back to Save so the
      // canvas still reads as unsaved and the click can be retried.
      setQuickSaveState("idle");
      return;
    }
    setQuickSaveState("saved");
    if (quickSaveTimerRef.current) clearTimeout(quickSaveTimerRef.current);
    quickSaveTimerRef.current = setTimeout(
      () => setQuickSaveState("idle"),
      1400,
    );
  };

  useEffect(
    () => () => {
      if (quickSaveTimerRef.current) clearTimeout(quickSaveTimerRef.current);
    },
    [],
  );

  // Refreshed every render so the keydown listener above always runs the
  // current action. A modal already owns the keyboard when it is open.
  useEffect(() => {
    quickSaveShortcutRef.current = () => {
      if (showSaveModal || showPlansModal || showPlanSelector) return;
      void quickSave();
    };
  });

  const loadPlan = (planIndex: number) => {
    if (planIndex < 0 || planIndex >= savedPlans.length) return;
    if (
      !confirmDiscardChanges(
        "You have unsaved changes. Discard them and load this plan?",
      )
    ) {
      return;
    }
    const plan = savedPlans[planIndex];
    loadPlanData(plan);
    setShowPlansModal(false);
  };

  const setDefaultPlan = async (planIndex: number) => {
    if (!user || planIndex < 0 || planIndex >= savedPlans.length) return;
    try {
      const updatedPlans = savedPlans.map((p, i) => ({
        ...p,
        isDefault: i === planIndex,
      }));
      await setDoc(
        doc(db, "users", user.uid),
        { savedPlans: updatedPlans },
        { merge: true },
      );
      setSavedPlans(updatedPlans);
      toast.success(`"${savedPlans[planIndex].name}" is now your default plan`);
    } catch (error) {
      console.error("Error setting default plan:", error);
      toast.error("Failed to set default plan");
    }
  };

  const deletePlan = async (planIndex: number) => {
    if (!user || planIndex < 0 || planIndex >= savedPlans.length) return;
    const planName = savedPlans[planIndex].name;
    if (
      !window.confirm(`Delete plan "${planName}"? This cannot be undone.`)
    ) {
      return;
    }
    try {
      const updatedPlans = savedPlans.filter((_, i) => i !== planIndex);
      await setDoc(
        doc(db, "users", user.uid),
        { savedPlans: updatedPlans },
        { merge: true },
      );
      setSavedPlans(updatedPlans);
    } catch (e) {
      console.error("Error deleting plan:", e);
    }
  };

  const duplicatePlan = async (planIndex: number) => {
    if (!user || planIndex < 0 || planIndex >= savedPlans.length) return;
    const source = savedPlans[planIndex];
    const taken = new Set(savedPlans.map((p) => p.name));
    let copyName = `Copy of ${source.name}`;
    for (let n = 2; taken.has(copyName); n++) {
      copyName = `Copy of ${source.name} ${n}`;
    }
    const copy: Plan = {
      ...structuredClone(source),
      name: copyName,
      createdAt: new Date().toISOString(),
      isDefault: false,
    };
    try {
      const updatedPlans = [...savedPlans, copy];
      await setDoc(
        doc(db, "users", user.uid),
        { savedPlans: updatedPlans },
        { merge: true },
      );
      setSavedPlans(updatedPlans);
      toast.success(`Saved "${copyName}"`);
    } catch (e) {
      console.error("Error duplicating plan:", e);
      toast.error("Failed to duplicate plan");
    }
  };

  const renamePlan = async (planIndex: number, newName: string) => {
    if (!user || planIndex < 0 || planIndex >= savedPlans.length) return;
    const oldName = savedPlans[planIndex].name;
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    if (savedPlans.some((p, i) => i !== planIndex && p.name === trimmed)) {
      toast.error(`You already have a plan named "${trimmed}"`);
      return;
    }
    try {
      const updatedPlans = savedPlans.map((p, i) =>
        i === planIndex ? { ...p, name: trimmed } : p,
      );
      await setDoc(
        doc(db, "users", user.uid),
        { savedPlans: updatedPlans },
        { merge: true },
      );
      setSavedPlans(updatedPlans);
      // Plans are matched by name, so the loaded-plan reference and the
      // recent-plan key must follow the rename.
      if (currentPlanName === oldName) {
        setCurrentPlanName(trimmed);
        try {
          window.localStorage.setItem(`di-sim-recent-${user.uid}`, trimmed);
        } catch {
          // ignore
        }
      }
      toast.success(`Renamed to "${trimmed}"`);
    } catch (e) {
      console.error("Error renaming plan:", e);
      toast.error("Failed to rename plan");
    }
  };

  const resetSimulator = () => {
    if (
      !confirmDiscardChanges(
        "You have unsaved changes. Clear the canvas and discard them?",
      )
    ) {
      return;
    }

    const clearedSemesters = semesters.map((sem) => ({
      ...sem,
      courses: sem.courses.filter(
        (c) => c.status === "completed" || c.status === "in-progress",
      ),
    }));

    setSemesters(clearedSemesters);
    setAvailableCourses(
      remainingCourses.filter(
        (rc) =>
          !completedCourses.some((cc) => cc.code === rc.code) &&
          rc.status === "not-taken",
      ),
    );
    setSimulatorManualReqs([]);
    setShowDistributionals(false);
    setShowGrades(false);
    initialSemestersRef.current = JSON.parse(
      JSON.stringify(clearedSemesters),
    ) as Semester[];
    initialManualReqsRef.current = [];
    initialTogglesRef.current = { dist: false, grades: false };
    setCurrentPlanName(null);
    planLoadedRef.current = false;
    setHasChanges(false);
    setSelectedPoolCourse(null);
  };

  // ----------------- Render -----------------
  return (
    <div
      className="space-y-4 font-louize"
      onDragEnd={() => {
        setDraggedCourse(null);
        setDragSourceSemester(null);
        setHoveredSemester(null);
      }}
    >
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-3xl font-medium text-gray-900 dark:text-white">
          Need to visualize? No problem.
        </h2>
        <p className="text-gray-500 dark:text-gray-400">
          Your interactive, tailor-made, drag-and-drop Yale degree simulator is
          here.
        </p>
      </div>

      {/* Sticky Toolbar */}
      <div
        ref={toolbarRef}
        className={`sticky top-0 z-30 -mx-4 px-6 py-3 mb-4 backdrop-blur-xl transition-all duration-200 ${
          isScrolled
            ? "bg-white/95 dark:bg-transparent dark:bg-gradient-to-r dark:from-gray-900/95 dark:via-gray-950/95 dark:to-gray-900/95 border-b border-gray-200 dark:border-white/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)]"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <SimulatorToolbarRow
          view={shownView}
          setView={setActiveView}
          showProgressNew={progressNew.show}
          splitAvailable={splitAvailable}
          planName={currentPlanName}
          planIsDefault={loadedPlanIsDefault}
          hasChanges={hasChanges}
          planSelectorDisabled={!user}
          onOpenPlans={() => setShowPlansModal(true)}
          showQuickSave={!!user && (hasChanges || quickSaveState !== "idle")}
          quickSaveState={quickSaveState}
          onQuickSave={quickSave}
        />
      </div>

      <SimulatorSplitView
        view={shownView}
        uid={user?.uid}
        topOffset={toolbarHeight}
        canvas={
        <>
          {/* Announces what Progress can now do, since nothing on Canvas would
              tell you. Sits here rather than in Progress because a user who has
              already opened Progress does not need telling. */}
          {/* 15 is not in Tailwind's opacity scale, so a dark bg with a
              slash-15 modifier silently compiles to nothing and dark mode
              falls back to the light lavender. Stick to scale values
              (20, 25, 40). */}
          {progressNew.show && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-purple-200 bg-purple-50/70 px-3.5 py-2.5 dark:border-purple-800/40 dark:bg-purple-900/25">
              <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-pink-500" />
              <p className="flex-1 text-xs leading-relaxed text-gray-700 dark:text-gray-200">
                <span className="font-semibold">New:</span> you can simulate
                grades and distributionals too. Turn on the Grades and
                Distributionals editors below, then open{" "}
                <button
                  type="button"
                  onClick={() => setActiveView("progress")}
                  className="font-semibold text-purple-700 underline decoration-purple-400/50 underline-offset-2 hover:decoration-purple-500 dark:text-purple-300"
                >
                  Projected progress + results
                </button>{" "}
                to see your simulated GPA and distributional tally.
              </p>
              <button
                type="button"
                onClick={progressNew.dismiss}
                aria-label="Dismiss"
                className="flex-shrink-0 rounded-md px-1.5 py-0.5 text-[11px] text-gray-500 transition-colors hover:bg-black/[0.04] hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-gray-200"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Where the meeting times and conflict checks come from, and why
              later terms are only projections. Neutral rather than purple so
              it does not read as a second "New" announcement. */}
          {meetingTimesNote.show && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 dark:border-gray-700/60 dark:bg-gray-800/40">
              <FiClock
                size={13}
                className="mt-0.5 flex-shrink-0 text-gray-400 dark:text-gray-500"
              />
              <p className="flex-1 text-xs leading-relaxed text-gray-700 dark:text-gray-200">
                Meeting times for Fall 2026 and Spring 2027 reflect current
                Yale Course Search offerings and are in beta: double-check a
                course&apos;s time there before you count on it. For later
                semesters we show the slot a course held in 2026-27 as a
                projection (marked &asymp;). Yale has not published those
                terms, and about one course in three moves, so treat projected
                times and conflicts as a guide only.
              </p>
              <button
                type="button"
                onClick={meetingTimesNote.dismiss}
                aria-label="Dismiss"
                className="flex-shrink-0 rounded-md px-1.5 py-0.5 text-[11px] text-gray-500 transition-colors hover:bg-black/[0.04] hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/[0.06] dark:hover:text-gray-200"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Help Panel */}
          <AnimatePresence>
            {showHelp && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden bg-gray-50 dark:bg-transparent dark:bg-gradient-to-br dark:from-white/[0.03] dark:to-transparent backdrop-blur-xl rounded-xl border border-gray-200 dark:border-white/[0.06] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_4px_20px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_4px_20px_rgba(0,0,0,0.15)]"
              >
                <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-2">
                  How to use the simulator
                </h4>
                <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1.5 list-disc list-inside">
                  <li>
                    Plan your remaining semesters on the Canvas: use Add on any
                    upcoming semester to drop a course in, and drag planned
                    courses between semesters to move them. Multiple courses per
                    term work fine.
                  </li>
                  {SHOW_QUICK_ADD_POOL && (
                    <li>
                      The pool shows remaining courses in your major; you can also
                      add any course manually.
                    </li>
                  )}
                  <li>
                    Past semesters are locked: completed and in-progress courses
                    are pre-assigned and cannot be moved. Click the trash icon on
                    a planned course to remove it.
                  </li>
                  <li>
                    Meeting times and time conflicts for Fall 2026 and Spring
                    2027 come from the current Yale Course Search offerings
                    and are in beta, so double-check a flagged conflict there.
                    Later semesters show the slot a course held in 2026-27 as a
                    projection (marked &asymp;); Yale has not published those
                    terms and times often change, so treat projected times and
                    conflicts as a guide only.
                  </li>
                  <li>
                    Turn on the Grades and Distributionals editors to give each
                    planned course a hypothetical grade and distributional
                    spread.
                  </li>
                  <li>
                    Open Projected progress + results for the live readouts:
                    major and certificate progress, your simulated GPA timeline,
                    and the distributional tally, all reflecting what's on the
                    grid.
                  </li>
                  <li>
                    Save your work as named plans to explore what-ifs and
                    revisit later. When you have unsaved changes, the Save
                    button (or Cmd/Ctrl+S) writes them back to the plan you're
                    on.
                  </li>
                </ul>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Available Courses Pool. Hidden behind SHOW_QUICK_ADD_POOL; see
              the flag's comment at the top of this file for why and how to
              bring it back. */}
          {SHOW_QUICK_ADD_POOL && (
          <div
            className="sticky z-20 mb-2"
            // In Split the pool scrolls inside its own pane, so it parks at
            // the pane's top rather than below the page toolbar.
            style={{ top: shownView === "split" ? 0 : toolbarHeight + 8 }}
            data-tour="simulator-course-pool"
          >
            {/* No overflow-hidden here: the info tooltip escapes the card, so
                corner clipping lives on the button itself instead. */}
            <div className="bg-white dark:bg-transparent dark:bg-gradient-to-br dark:from-pink-950/30 dark:via-gray-900/50 dark:to-gray-950/50 backdrop-blur-md rounded-xl border border-pink-200 dark:border-pink-800/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_16px_rgba(0,0,0,0.25)]">
              <button
                onClick={() => setShowPool(!showPool)}
                className={`flex items-center justify-between w-full p-3 ${
                  showPool
                    ? "rounded-t-xl border-b border-pink-200 dark:border-pink-800/30"
                    : "rounded-xl"
                } text-gray-700 dark:text-gray-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors`}
              >
                <div className="flex items-center gap-2 font-medium text-sm">
                  <div>Quick-add: Pool of remaining courses from your major</div>
                  <div className="relative group">
                    <Info className="h-3.5 w-3.5 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors cursor-pointer" />
                    <div className="absolute z-50 bottom-full mb-1.5 left-1/2 -translate-x-1/2 bg-white dark:bg-gray-900/95 backdrop-blur-sm text-gray-700 dark:text-gray-300 text-[10px] px-2 py-1 rounded-md border border-gray-200 dark:border-gray-800/50 shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                      May not include all. Add manually if not.
                    </div>
                  </div>
                </div>
                {showPool ? (
                  <FiChevronUp className="w-3.5 h-3.5 text-gray-500" />
                ) : (
                  <FiChevronDown className="w-3.5 h-3.5 text-gray-500" />
                )}
              </button>

              <AnimatePresence>
                {showPool && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-3"
                  >
                    {availableCourses.length === 0 ? (
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 italic">
                        All available courses have been scheduled. Remove one from a
                        semester to add it back.
                      </p>
                    ) : (
                      <div className="max-h-28 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
                        {availableCourses.map((course) => (
                          <motion.div
                            key={course.code}
                            draggable
                            onDragStart={() => handleDragStart(course)}
                            onClick={() =>
                              setSelectedPoolCourse((prev) =>
                                prev?.code === course.code ? null : course,
                              )
                            }
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={`px-2 py-1 rounded-lg text-xs cursor-grab active:cursor-grabbing select-none shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border ${
                              selectedPoolCourse?.code === course.code
                                ? "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-400 dark:border-purple-600 ring-2 ring-purple-400/50"
                                : "bg-pink-100 dark:bg-pink-900/25 text-pink-700 dark:text-pink-300 border-pink-300 dark:border-pink-700/40"
                            }`}
                          >
                            {course.code}
                            <span className="text-[10px] text-pink-500/70 dark:text-pink-200/50 ml-1">
                              {(getCourseNameFromCode(course.code) ?? "").length > 0
                                ? ` ${getCourseNameFromCode(course.code)}`
                                : ""}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          )}

          {/* The Canvas control row: the per-course editor toggles and the
              verbs that act on the grid below it. Canvas only. */}
          <SimulatorCanvasActions
            showGrades={showGrades}
            onToggleGrades={() => setShowGrades((v) => !v)}
            showDistributionals={showDistributionals}
            onToggleDistributionals={() => setShowDistributionals((v) => !v)}
            helpOpen={showHelp}
            onToggleHelp={() => setShowHelp((v) => !v)}
            showSave={!!user}
            canSave={hasChanges}
            onSave={quickSave}
            onClear={resetSimulator}
          />
          <SimulatorRequirementLegend kinds={requirementLegendKinds} />

          {/* Semesters Grid. Columns follow the width the grid actually has
              (a container query on the wrapper), not the viewport, so it
              reflows as the Split divider moves as well as when the window
              resizes. */}
          <div className="[container-type:inline-size]">
          <div className="grid grid-cols-1 [@container(min-width:32rem)]:grid-cols-2 [@container(min-width:54rem)]:grid-cols-3 gap-3" data-tour="simulator-board">
            {semesters.map((semester) => {
              const semCredits = getSemesterCredits(semester);
              const semCreditsLabel = Number.isInteger(semCredits)
                ? String(semCredits)
                : semCredits.toFixed(1);
              const isPast = isPastSemester(semester.name);
              // Registrar times for the two published terms, projections
              // from those for later Fall/Spring terms, and nothing anywhere
              // else, where the chip stays as it was.
              const termMode = meetingTimeMode(semester.name);
              const termConflicts = conflictsBySemesterId[semester.id] ?? [];
              const clashingCodes = conflictingCodes(termConflicts);
              // In a projected term the clash is between borrowed 2026-27
              // slots, so it is a "possible" conflict and dressed down.
              const conflictsProjected =
                termMode === "projected" || termConflicts.some((c) => c.projected);
              // One line per clashing pair for the warning pill's tooltip,
              // built from the same labels the chips show.
              const conflictTooltip = termConflicts
                .map((c) => {
                  const la = (getMeetingLabels(c.a, semester.name) ?? []).join(", ");
                  const lb = (getMeetingLabels(c.b, semester.name) ?? []).join(", ");
                  return la === lb
                    ? `${c.a} and ${c.b} both meet ${la}`
                    : `${c.a} meets ${la}; ${c.b} meets ${lb}`;
                })
                .concat([
                  "",
                  conflictsProjected
                    ? "Projected from 2026-27 offerings. Yale has not published this term; times often change. Double-check before you count on this."
                    : "Based on current 2026-27 offerings; meeting times are in beta. Double-check both courses on Yale Course Search before you count on this.",
                ])
                .join("\n");
              // Tap-to-place only exists to land a course picked out of the
              // pool, so it goes quiet with the pool.
              const isPlaceTarget =
                SHOW_QUICK_ADD_POOL && !!selectedPoolCourse && !isPast;

              return (
                <motion.div
                  key={semester.id}
                  data-tour="simulator-semester"
                  onClick={() => {
                    if (isPlaceTarget && selectedPoolCourse) {
                      placeCourseInSemester(selectedPoolCourse, semester.id);
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!isPast) setHoveredSemester(semester.id);
                  }}
                  onDragLeave={() => setHoveredSemester(null)}
                  onDrop={() => {
                    if (isPast) return;
                    handleDrop(semester.id);
                    setHoveredSemester(null);
                  }}
                  className={`bg-white dark:bg-transparent dark:bg-gradient-to-br dark:from-gray-900/60 dark:via-gray-900/40 dark:to-gray-950/60 backdrop-blur-md rounded-xl border p-3 min-h-[160px] flex flex-col transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_12px_rgba(0,0,0,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_4px_12px_rgba(0,0,0,0.2)]
                    ${
                      isCurrentSemester(semester.name)
                        ? "border-blue-700/50 ring-1 ring-blue-500/30"
                        : isPast
                          ? "border-gray-300 dark:border-gray-700/60 opacity-80"
                          : "border-gray-200 dark:border-gray-800/50"
                    }
                    ${
                      hoveredSemester === semester.id && draggedCourse && !isPast
                        ? "ring-2 ring-pink-400/60 scale-[0.98] bg-gray-100 dark:bg-gray-800/60"
                        : ""
                    }
                    ${
                      isPlaceTarget ? "ring-2 ring-purple-400/50 cursor-pointer" : ""
                    }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-medium text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                      {semester.name}
                      {isPast && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-medium uppercase tracking-wider bg-gray-200 dark:bg-gray-800/80 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-700/50"
                          title="Past semesters are locked"
                        >
                          <FiLock size={9} />
                          Locked
                        </span>
                      )}
                    </h4>
                    <div className="flex items-center gap-1.5">
                      {termConflicts.length > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${
                            conflictsProjected
                              ? "border-dashed border-gray-300 dark:border-gray-600/60 bg-gray-50 dark:bg-gray-800/40 text-gray-600 dark:text-gray-300"
                              : "border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          }`}
                          title={conflictTooltip}
                        >
                          <FiAlertTriangle size={10} />
                          {termConflicts.length}
                          {conflictsProjected ? " possible" : ""} time{" "}
                          {termConflicts.length === 1 ? "conflict" : "conflicts"}
                          <span className="opacity-60 normal-case">
                            {conflictsProjected ? "(projected)" : "(beta, double-check)"}
                          </span>
                        </span>
                      )}
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[10px] bg-gray-100 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700/40"
                        title="Sum of credits in this semester"
                      >
                        {semCreditsLabel} cr
                      </span>
                      {!isPast && (
                        <button
                          onClick={() => setLookupSemesterId(semester.id)}
                          data-tour="simulator-semester-add"
                          className="px-1.5 py-0.5 text-[10px] rounded-md bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800/40 border border-blue-300 dark:border-blue-800/40 transition-all"
                          type="button"
                        >
                          <FiPlus className="inline-block mr-0.5" size={10} />
                          Add
                        </button>
                      )}
                    </div>
                  </div>

                  {semester.courses.length === 0 ? (
                    <div
                      className={`flex-1 flex items-center justify-center border border-dashed rounded-lg p-3 min-h-[48px] transition-all
                        ${
                          hoveredSemester === semester.id && draggedCourse && !isPast
                            ? "border-pink-400/60 bg-pink-50 dark:bg-pink-900/20"
                            : "border-gray-200 dark:border-gray-700/50"
                        }`}
                    >
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center opacity-70">
                        {isPlaceTarget
                          ? "Tap to place selected course"
                          : SHOW_QUICK_ADD_POOL
                            ? "Drag from pool or add manually"
                            : "Add a course, or drag one in from another semester"}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {semester.courses.map((course) => {
                        const canonicalCode =
                          getCanonicalCode(course.code) ?? course.code;
                        // In a term that carries times, every chip says
                        // something: the time, HTBA, "No time listed", or in
                        // a projected term the slot borrowed from 2026-27.
                        const meeting =
                          termMode !== "none"
                            ? describeMeetingTime(canonicalCode, semester.name)
                            : undefined;
                        const hasTimeConflict = clashingCodes.has(canonicalCode);
                        const courseCredits = getCourseCredits(
                          course as Course & MaybeCreditFields,
                        );
                        const courseCreditsLabel = Number.isInteger(courseCredits)
                          ? String(courseCredits)
                          : courseCredits.toFixed(1);
                        // In-progress courses take a projected grade too, so
                        // the GPA can reflect how this term might land. Their
                        // distributionals stay the transcript's.
                        const showCourseGrade =
                          showGrades && course.status !== "completed";
                        const showCourseDistributionals =
                          showDistributionals && course.status === "not-taken";
                        const hasCourseControls =
                          showCourseGrade || showCourseDistributionals;
                        return (
                        <motion.div
                          key={`${semester.id}-${course.code}`}
                          // Completed courses are history and stay put. An
                          // in-progress course is this term's plan, which is
                          // exactly the thing a student is still deciding, so
                          // it moves and it can be taken out.
                          draggable={course.status !== "completed"}
                          onDragStart={
                            course.status !== "completed"
                              ? () => handleDragStart(course, semester.id)
                              : undefined
                          }
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className={`w-full flex ${
                            hasCourseControls
                              ? "flex-col items-stretch"
                              : "items-center justify-between"
                          } px-2 py-1 rounded-lg text-xs select-none transition-all border relative group shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]
                            ${
                              course.status === "completed"
                                ? "bg-emerald-100 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/40"
                                : course.status === "in-progress"
                                  ? "bg-blue-100 dark:bg-blue-900/25 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700/40 cursor-grab active:cursor-grabbing"
                                  : "bg-pink-100 dark:bg-pink-900/20 text-pink-700 dark:text-pink-300 border-pink-300 dark:border-pink-700/40 hover:bg-pink-200 dark:hover:bg-pink-800/30 cursor-grab active:cursor-grabbing"
                            }
                            ${
                              hasTimeConflict
                                ? conflictsProjected
                                  ? "ring-1 ring-gray-400/60"
                                  : "ring-1 ring-amber-400/70"
                                : ""
                            }`}
                          title={
                            hasTimeConflict
                              ? conflictsProjected
                                ? "May meet at the same time as another course this term (projected from 2026-27; may change)"
                                : "Meets at the same time as another course this term. Meeting times are in beta, so double-check on Yale Course Search."
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="flex items-start min-w-0">
                              <CourseRequirementBadge
                                hits={requirementsForCourse(
                                  courseRequirementIndex,
                                  course.code,
                                )}
                                reserveSpace={courseRequirementIndex.size > 0}
                                onSelectRequirement={focusRequirement}
                              />
                              <div className="min-w-0">
                              {course.code}
                              <span className="text-[10px] opacity-60 ml-1">
                                {getCourseNameFromCode(course.code) ?? ""}
                              </span>
                              {meeting && (
                                <span
                                  className={`ml-1.5 text-[10px] tabular-nums whitespace-nowrap ${
                                    !meeting.listed
                                      ? "italic text-gray-400/80 dark:text-gray-500/80"
                                      : meeting.projection
                                        ? "italic text-gray-400 dark:text-gray-500"
                                        : "text-gray-400 dark:text-gray-500"
                                  }`}
                                  title={meeting.detail}
                                >
                                  {meeting.projection ? `\u2248 ${meeting.text}` : meeting.text}
                                  {meeting.projection && meeting.projection.stableYears >= 2 && (
                                    <span className="ml-0.5 not-italic opacity-60">
                                      ×{meeting.projection.stableYears}y
                                    </span>
                                  )}
                                </span>
                              )}
                              </div>
                            </div>
                            <div className="flex items-center shrink-0">
                              <span
                                className="ml-1.5 text-[10px] tabular-nums whitespace-nowrap opacity-60"
                                title="Credits"
                              >
                                {courseCreditsLabel} cr
                              </span>
                              {course.status !== "completed" && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeCourseFromSemester(
                                      semester.id,
                                      course.code,
                                    );
                                  }}
                                  className="ml-1.5 opacity-0 group-hover:opacity-100 transition-opacity text-red-300 hover:text-red-200"
                                >
                                  <FiTrash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {hasCourseControls && (
                              <div
                                className="w-full mt-1.5 pt-1.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col gap-1.5"
                                onClick={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                                draggable
                                onDragStart={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                              >
                                {showCourseGrade && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] opacity-60">
                                      Grade
                                    </span>
                                    <CourseGradeControl
                                      value={course.grade}
                                      onChange={(grade) =>
                                        updatePlannedCourse(
                                          semester.id,
                                          course.code,
                                          { grade },
                                        )
                                      }
                                    />
                                  </div>
                                )}
                                {showCourseDistributionals && (
                                  <CourseDistributionalControl
                                    value={effectiveDistributionals(course)}
                                    grade={course.grade}
                                    onChange={(codes) =>
                                      updatePlannedCourse(semester.id, course.code, {
                                        distributionals: codes,
                                      })
                                    }
                                  />
                                )}
                              </div>
                            )}
                        </motion.div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
          </div>
        </>
        }
        progress={
        <SimulatorProgressPane
          majorIds={majorIds}
          certificateIds={certificateIds}
          expanded={showMajorPreview}
          onToggleExpanded={() => setShowMajorPreview((v) => !v)}
          isPreviewLoading={isPreviewLoading}
          previewError={previewError}
          completionFlashes={completionFlashes}
          onDismissFlash={dismissCompletionFlash}
          majorOverlap={
            majorOverlap && (
              <SimulatorMajorOverlapPill
                overlap={majorOverlap}
                onTogglePrereqOverride={onTogglePrereqOverride}
              />
            )
          }
          breakdown={
            <SimulatorRequirementsBreakdown
              majorIds={majorIds}
              certificateIds={certificateIds}
              previewProgress={previewProgress}
              certificatePreviewProgress={certificatePreviewProgress}
              plannedCodes={plannedCodes}
              plannedSemesterByCode={plannedSemesterByCode}
              simulatorManualReqs={simulatorManualReqs}
              courses={takenForProjection}
              policyOptions={policyOptions}
              focusRequest={requirementFocus}
              onRemoveManualReq={(code, requirement) => {
                setSimulatorManualReqs((prev) =>
                  prev.filter(
                    (m) => !(m.code === code && m.requirement === requirement),
                  ),
                );
              }}
            />
          }
          gpaTimelineTerms={gpaTimelineTerms}
          distributionalAssignments={distributionalAssignments}
          milestoneEvaluation={milestoneEvaluation}
          milestoneSnapshot={
            milestoneEvaluation && (
              <MilestoneSnapshot
                variant="compact"
                evaluation={milestoneEvaluation}
              />
            )
          }
        />
        }
      />

      {/* Save Plan Modal */}
      <AnimatePresence>
        {showSaveModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
            onClick={() => setShowSaveModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-transparent dark:bg-gradient-to-br dark:from-gray-900/95 dark:via-gray-900/90 dark:to-gray-950/95 backdrop-blur-2xl border border-gray-200 dark:border-white/[0.08] shadow-[0_8px_48px_rgba(0,0,0,0.15),0_0_80px_rgba(139,92,246,0.04),inset_0_1px_0_rgba(255,255,255,0.08)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.5),0_0_80px_rgba(139,92,246,0.06),inset_0_1px_0_rgba(255,255,255,0.08)] ring-1 ring-black/[0.04] dark:ring-white/[0.05]"
            >
              {/* Header */}
              <div className="mb-5">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white truncate">
                  {selectedPlanToOverwrite !== null
                    ? `Overwrite "${savedPlans[selectedPlanToOverwrite]?.name ?? ""}"`
                    : "Save new plan"}
                </h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  {selectedPlanToOverwrite !== null
                    ? "Replace this plan with your current canvas, or save as a new plan instead."
                    : "Give your plan a name to save your progress."}
                </p>
              </div>

              {/* Plan Name Input */}
              <div className="mb-4">
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g., Senior Year Schedule, Plan B..."
                  className="w-full px-4 py-3 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-xl text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-purple-500/40 focus:ring-1 focus:ring-purple-500/20 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                  autoFocus
                />
              </div>

              {/* Overwrite existing plans */}
              {savedPlans.length > 0 && (
                <div className="mb-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
                    <span className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                      Overwrite an existing plan
                    </span>
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-xl border border-gray-200 dark:border-white/[0.06] bg-gray-50/50 dark:bg-white/[0.02]">
                    {savedPlans.map((plan, index) => {
                      const selected = selectedPlanToOverwrite === index;
                      return (
                        <button
                          key={`${plan.createdAt}-${index}`}
                          aria-pressed={selected}
                          className={`w-full p-3 text-left border-b border-gray-100 dark:border-white/[0.04] last:border-b-0 hover:bg-gray-100 dark:hover:bg-white/[0.04] text-sm transition-all ${
                            selected
                              ? "bg-purple-500/10 border-l-2 border-l-purple-500"
                              : "border-l-2 border-l-transparent"
                          }`}
                          onClick={() => {
                            setSelectedPlanToOverwrite(index);
                            setPlanName(plan.name);
                          }}
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
                                {plan.name}
                              </span>
                              {plan.isDefault && (
                                <span className="text-[9px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700/40 shrink-0">
                                  Default
                                </span>
                              )}
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] text-gray-400 dark:text-gray-500">
                                {new Date(plan.createdAt).toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                  },
                                )}
                              </span>
                              {selected && (
                                <FiCheck
                                  size={13}
                                  className="text-purple-500 dark:text-purple-300"
                                />
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {selectedPlanToOverwrite !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlanToOverwrite(null);
                        setPlanName("");
                      }}
                      className="mt-2 text-xs text-gray-400 dark:text-gray-500 hover:text-purple-600 dark:hover:text-purple-300 transition-colors"
                    >
                      + Save as a new plan instead
                    </button>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2">
                <motion.button
                  onClick={() => {
                    setShowSaveModal(false);
                    setSelectedPlanToOverwrite(null);
                    setPlanName("");
                  }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="px-4 py-2 text-sm rounded-xl bg-black/[0.04] dark:bg-white/[0.04] text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.06] transition-all"
                >
                  Cancel
                </motion.button>
                <motion.button
                  onClick={savePlan}
                  disabled={!planName.trim() || !hasChanges}
                  whileHover={
                    planName.trim() && hasChanges ? { scale: 1.02 } : {}
                  }
                  whileTap={
                    planName.trim() && hasChanges ? { scale: 0.98 } : {}
                  }
                  className={`px-4 py-2 text-sm rounded-xl font-medium transition-colors ${
                    planName.trim() && hasChanges
                      ? "di-btn-primary !px-4 !py-2 !text-sm !rounded-xl"
                      : "di-btn-secondary opacity-50 cursor-not-allowed !px-4 !py-2 !text-sm !rounded-xl"
                  }`}
                >
                  {selectedPlanToOverwrite !== null
                    ? "Overwrite"
                    : "Save new plan"}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Plan manager, opened by the toolbar's plan selector */}
      <SimulatorPlansModal
        isOpen={showPlansModal}
        plans={savedPlans}
        currentPlanName={currentPlanName}
        canSaveCurrent={!!user && hasChanges}
        onClose={() => setShowPlansModal(false)}
        onLoad={loadPlan}
        onSetDefault={setDefaultPlan}
        onDuplicate={duplicatePlan}
        onRename={renamePlan}
        onDelete={deletePlan}
        onSaveCurrent={openSaveModal}
      />

      {/* Manual Course Lookup Modal */}
      <ManualCourseLookupModal
        isOpen={lookupSemesterId !== null}
        onClose={() => setLookupSemesterId(null)}
        onSelect={(manualCourse) => {
          if (!lookupSemesterId || !manualCourse?.code) return;

          const isDuplicate = semesters.some((s) =>
            s.courses.some((c) => c.code === manualCourse.code),
          );
          if (isDuplicate) {
            toast.error("This course is already on your plan.");
            return;
          }

          // Same guard as the pool drop: a course every program refuses would
          // earn nothing on the grid, so it is turned away with the reasons.
          const admission = admitPlannedCourse(manualCourse);
          if (!admission.admitted) {
            setBlockedDrop({
              courseCode: manualCourse.code,
              refusals: admission.refusals,
            });
            setLookupSemesterId(null);
            return;
          }

          setSemesters((prev) =>
            prev.map((sem) =>
              sem.id === lookupSemesterId
                ? { ...sem, courses: [...sem.courses, manualCourse] }
                : sem,
            ),
          );

          setAvailableCourses((prev) =>
            prev.filter((c) => c.code !== manualCourse.code),
          );

          // Auto-detect: prompt manual assignment if not in any requirement
          if (!isCourseInAnyRequirement(manualCourse.code)) {
            setManualAssignPending({
              course: manualCourse,
              semesterId: lookupSemesterId,
            });
          } else {
            // Show toast for auto-matched course
            showAutoMatchToast(manualCourse.code);
          }

          setLookupSemesterId(null);
        }}
        userId={user?.uid || ""}
      />

      {/* Refused-drop error modal */}
      <PlannedCourseBlockedModal
        isOpen={blockedDrop !== null}
        courseCode={blockedDrop?.courseCode ?? null}
        refusals={blockedDrop?.refusals ?? []}
        onClose={() => setBlockedDrop(null)}
      />

      {/* Manual requirement assignment modal */}
      <SimulatorManualAssignModal
        isOpen={manualAssignPending !== null}
        course={manualAssignPending?.course ?? null}
        majorIds={majorIds}
        certificateIds={certificateIds}
        previewProgress={previewProgress}
        certificatePreviewProgress={certificatePreviewProgress}
        courses={completedCourses}
        policyOptions={policyOptions}
        onAssign={(entry) => {
          setSimulatorManualReqs((prev) => [...prev, entry]);
          setManualAssignPending(null);
        }}
        onSkip={() => setManualAssignPending(null)}
        onClose={() => setManualAssignPending(null)}
      />

      {/* Plan Selector Modal - shown on initial load */}
      <AnimatePresence>
        {showPlanSelector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
            onClick={() => setShowPlanSelector(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-[0_32px_80px_-24px_rgba(0,0,0,0.45)] dark:border-white/[0.09] dark:bg-[#101013]"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
                <span>simulator</span>
                <span>{savedPlans.length > 0 ? `${savedPlans.length} saved` : "no plans yet"}</span>
              </div>
              <div className="h-px w-full bg-black/[0.07] dark:bg-white/[0.08]" />
              <div className="p-6 pt-5 text-center">
                <h3 className="text-[1.35rem]/[1.3] font-medium tracking-[-0.02em] text-gray-900 dark:text-white">
                  Welcome to your Yale Simulator.
                </h3>
                <p className="mt-2 font-sf text-sm text-gray-500 dark:text-gray-400">
                  {savedPlans.length > 0
                    ? "Pick up where you left off, or start fresh."
                    : "Drag and drop courses to map out the rest of your degree."}
                </p>
              </div>
              <div className="px-6 pb-6">

              {/* Saved Plans List */}
              {savedPlans.length > 0 && (
              <div className="space-y-2 max-h-[280px] overflow-y-auto px-1 mb-4">
                {savedPlans.map((plan, index) => {
                  const plannedCount = plan.semesters.reduce(
                    (acc, sem) =>
                      acc +
                      sem.courses.filter((c) => c.status === "not-taken")
                        .length,
                    0,
                  );
                  return (
                    <motion.button
                      key={`${plan.createdAt}-${index}`}
                      onClick={() => {
                        loadPlan(index);
                        setShowPlanSelector(false);
                      }}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      className="group w-full rounded-xl border border-black/[0.06] bg-[#fafafa] p-4 text-left font-sf transition-colors hover:border-black/[0.14] dark:border-white/[0.07] dark:bg-white/[0.03] dark:hover:border-white/[0.16]"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium text-gray-700 dark:text-gray-200 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">
                            {plan.name}
                          </h4>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            {plannedCount} planned course
                            {plannedCount !== 1 ? "s" : ""} ·{" "}
                            {new Date(plan.createdAt).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}
                          </p>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <FiChevronUp className="w-4 h-4 text-purple-300 rotate-90" />
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
              )}

              {/* Divider */}
              {savedPlans.length > 0 && (
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
                  <span className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                    or
                  </span>
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
                </div>
              )}

              {/* Start Fresh Button */}
              <div className="flex justify-center font-sf">
                <ShinyButton size="md" onClick={() => setShowPlanSelector(false)}>
                  <FiPlus size={14} />
                  Start fresh / create new plan
                </ShinyButton>
              </div>

              {/* Skip hint */}
              <p className="mt-4 text-center font-mono text-[11px] text-gray-400 dark:text-gray-500">
                Press{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.08] text-gray-500 dark:text-gray-400">
                  Esc
                </kbd>{" "}
                or click outside to dismiss
              </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
