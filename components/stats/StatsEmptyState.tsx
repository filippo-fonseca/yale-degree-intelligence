"use client";

import { EmptyState } from "@/components/ui/EmptyState";

/** My stats when there are courses, but none of them is graded yet. */
export function StatsEmptyState({
  inProgressCount = 0,
  onGoToCourses,
}: {
  inProgressCount?: number;
  onGoToCourses?: () => void;
}) {
  return (
    <EmptyState
      label="academic stats"
      note={inProgressCount > 0 ? `${inProgressCount} in progress` : "no grades yet"}
      title="No graded courses yet."
      titleMuted="Your charts start with the first one."
      description="Add a grade to a course you've finished on My courses and your GPA, credits and trends show up here."
      hint="Only you can see your grades."
      primaryAction={
        onGoToCourses
          ? { label: "Go to My courses", onClick: onGoToCourses }
          : undefined
      }
    />
  );
}
