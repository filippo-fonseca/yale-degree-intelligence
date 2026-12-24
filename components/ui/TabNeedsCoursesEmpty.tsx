"use client";

import { EmptyState } from "@/components/ui/EmptyState";

/** The tabs that have nothing to show until there are courses. */
const COPY = {
  stats: {
    label: "academic stats",
    title: "Your GPA, credits and trends,",
    titleMuted: "once your courses are in.",
    description:
      "Upload your transcript on My courses and this page fills itself in: GPA by semester, credits toward graduation, and where your time has gone.",
    hint: "Only you can see your grades.",
  },
  distributionals: {
    label: "distributionals",
    title: "See which areas and skills are done,",
    titleMuted: "and which are still owed.",
    description:
      "Upload your transcript on My courses and we'll count each course toward Yale's distributional requirements, year by year.",
    hint: undefined,
  },
  friends: {
    label: "friends",
    title: "Compare paths with other Yalies,",
    titleMuted: "starting with your own.",
    description:
      "Friends share the courses they took and when. Upload your transcript on My courses first, so you have a path to share too.",
    hint: "Grades and GPA are never shared.",
  },
} as const;

type TabNeedsCoursesEmptyProps = {
  tab: keyof typeof COPY;
  onGoToCourses: () => void;
};

export function TabNeedsCoursesEmpty({
  tab,
  onGoToCourses,
}: TabNeedsCoursesEmptyProps) {
  return (
    <EmptyState
      {...COPY[tab]}
      note="no courses yet"
      primaryAction={{ label: "Go to My courses", onClick: onGoToCourses }}
    />
  );
}
