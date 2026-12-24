"use client";

import { RefObject } from "react";
import { Course } from "@/lib/types";
import { GhostButton } from "@/components/ui/ghost-button";
import { CardBoop } from "./CardBoop";
import { CourseCard } from "./CourseCard";

interface FlatCourseListProps {
  filteredCourses: Course[];
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  distSelectorCourseId: string | null;
  onCardClick: (course: Course) => void;
  onEditClick: (course: Course) => void;
  onDeleteClick: (course: Course) => void;
  onDistSelectorToggle: (courseId: string) => void;
  onToggleDistributional: (courseId: string, dist: string) => Promise<void>;
  onClearFilters: () => void;
}

export function FlatCourseList({
  filteredCourses,
  scrollContainerRef,
  distSelectorCourseId,
  onCardClick,
  onEditClick,
  onDeleteClick,
  onDistSelectorToggle,
  onToggleDistributional,
  onClearFilters,
}: FlatCourseListProps) {
  if (filteredCourses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-black/[0.12] p-8 text-center dark:border-white/[0.12]">
        <p className="mb-4 font-sf text-sm font-medium text-gray-900 dark:text-gray-100">
          No courses match your filters.
        </p>
        <GhostButton onClick={onClearFilters}>Clear all filters</GhostButton>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {filteredCourses.map((course, idx) => (
        <CardBoop
          key={course.id || `${course.code}-${idx}`}
          scrollRef={scrollContainerRef}
        >
          <CourseCard
            course={course}
            distSelectorCourseId={distSelectorCourseId}
            onCardClick={onCardClick}
            onEditClick={onEditClick}
            onDeleteClick={onDeleteClick}
            onDistSelectorToggle={onDistSelectorToggle}
            onToggleDistributional={onToggleDistributional}
          />
        </CardBoop>
      ))}
    </div>
  );
}
