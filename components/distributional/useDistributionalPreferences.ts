"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/config/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

export function useDistributionalPreferences() {
  const { user } = useAuth();
  const [autoAllocate, setAutoAllocate] = useState(true);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  // ENGL 120 counts toward the language requirement (and not WR) for students
  // whose secondary school taught primarily in another language.
  const [englishSatisfiesLanguage, setEnglishFlag] = useState(false);

  // A choice made before the saved preferences arrive must not be undone by them.
  const touched = useRef(false);

  // Load the user's saved allocation preferences once.
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (!active || !snap.exists()) return;
        const data = snap.data() as {
          distributionalAutoAllocate?: boolean;
          distributionalAllocations?: Record<string, string>;
          englishSatisfiesLanguage?: boolean;
        };
        if (!touched.current) {
          if (typeof data.distributionalAutoAllocate === "boolean")
            setAutoAllocate(data.distributionalAutoAllocate);
          if (data.distributionalAllocations)
            setOverrides(data.distributionalAllocations);
        }
        if (typeof data.englishSatisfiesLanguage === "boolean")
          setEnglishFlag(data.englishSatisfiesLanguage);
      } catch {
        // non-fatal: fall back to auto allocation
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  const apply = (
    nextAuto: boolean,
    nextOverrides: Record<string, string>,
  ) => {
    touched.current = true;
    setAutoAllocate(nextAuto);
    setOverrides(nextOverrides);
    if (!user) return;
    setDoc(
      doc(db, "users", user.uid),
      {
        distributionalAutoAllocate: nextAuto,
        distributionalAllocations: nextOverrides,
      },
      // `merge: true` would merge the map key by key, so a removed choice
      // would come back. Naming the fields replaces each one whole.
      {
        mergeFields: ["distributionalAutoAllocate", "distributionalAllocations"],
      },
    ).catch(() => {
      // non-fatal: UI state is already updated optimistically
    });
  };

  /**
   * Count a course toward one requirement, or pass null to hand it back to
   * automatic matching. While automatic is on, stored choices are inactive, so
   * the first pick starts from a clean slate instead of reviving them.
   */
  const pin = (courseCode: string, reqCode: string | null) => {
    const next = autoAllocate ? {} : { ...overrides };
    if (reqCode) next[courseCode] = reqCode;
    else delete next[courseCode];
    apply(Object.keys(next).length === 0, next);
  };

  const resetPins = () => apply(true, {});

  const setEnglishSatisfiesLanguage = (next: boolean) => {
    setEnglishFlag(next);
    if (!user) return;
    setDoc(
      doc(db, "users", user.uid),
      { englishSatisfiesLanguage: next },
      { merge: true },
    ).catch(() => {
      // non-fatal: UI state is already updated optimistically
    });
  };

  return {
    autoAllocate,
    overrides,
    englishSatisfiesLanguage,
    pin,
    resetPins,
    setEnglishSatisfiesLanguage,
  };
}
