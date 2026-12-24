"use client";

import { EmptyState } from "@/components/ui/EmptyState";

// ─── Empty State ──────────────────────────────────────────────────────────────

export function DistEmptyState({ onGoToCourses }: { onGoToCourses?: () => void }) {
  return (
    <EmptyState
      label="distributionals"
      note="none tagged"
      title="No distributionals yet."
      titleMuted="Tag a course to start."
      description="Open My courses and tap + assign distributional on a course to start tracking Yale's area and skill requirements."
      primaryAction={
        onGoToCourses
          ? { label: "Go to My courses", onClick: onGoToCourses }
          : undefined
      }
    />
  );
}
