"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Course } from "@/lib/types";
import { ungradedTerms } from "@/lib/ungradedCourses";

const today = () => new Date().toDateString();

/**
 * Asks for grades once a term's are due, until every course has one.
 *
 * The banner is up the whole time. The window opens by itself at most once a
 * day per device, so putting it off is one click but forgetting is hard. That
 * date is localStorage only: losing it costs one extra reminder.
 */
export function useGradePrompt(
  uid: string | undefined,
  courses: Course[],
  /** Another dialog has the screen; wait for it to close. */
  busy: boolean,
) {
  const terms = useMemo(() => ungradedTerms(courses), [courses]);
  const [open, setOpen] = useState(false);
  const pending = terms.length > 0;

  useEffect(() => {
    if (!uid || !pending || busy) return;
    const key = `di-grade-prompt:${uid}`;
    try {
      if (window.localStorage.getItem(key) === today()) return;
      window.localStorage.setItem(key, today());
    } catch {
      // Storage disabled: the banner still asks, so don't open on every load.
      return;
    }
    setOpen(true);
  }, [uid, pending, busy]);

  return {
    terms,
    open: open && pending,
    show: useCallback(() => setOpen(true), []),
    hide: useCallback(() => setOpen(false), []),
  };
}
