"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";
import { CertificateDropdown } from "@/components/ui/CertificateDropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import { GhostButton } from "@/components/ui/ghost-button";
import { ShinyButton } from "@/components/ui/shiny-button";
import {
  CERTIFICATE_LIST,
  getCertificatesByCategory,
} from "@/lib/certificates";

/**
 * My certificates, before any are declared.
 *
 * The button used to open Settings, where you had to find the certificates
 * card, add a row, pick from it, and save. Now the whole thing happens here:
 * the button becomes the picker, already open, and confirming it swaps this
 * screen for that certificate's progress.
 */

const KINDS = [
  {
    category: "interdisciplinary",
    label: "Interdisciplinary",
    detail: "Like Global Health Studies or Energy Studies.",
  },
  {
    category: "skills_based",
    label: "Skills-based",
    detail: "Like Programming or Data Science.",
  },
  {
    category: "advanced_language",
    label: "Advanced language",
    detail: "Like Spanish, Korean, or Ancient Greek.",
  },
];

interface CertificateEmptyStateProps {
  userMajors: string[];
  /** Saves the certificate. Rejects if it could not be saved. */
  onAddCertificate: (certificate: string) => Promise<void>;
}

export function CertificateEmptyState({
  userMajors,
  onAddCertificate,
}: CertificateEmptyStateProps) {
  const [isPicking, setIsPicking] = useState(false);
  const [choice, setChoice] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    setIsSaving(true);
    try {
      await onAddCertificate(choice);
    } catch {
      toast.error("Could not add that certificate. Try again?");
    } finally {
      setIsSaving(false);
    }
  };

  const cancel = () => {
    setIsPicking(false);
    setChoice("");
  };

  return (
    <EmptyState
      label="certificates"
      note="none yet"
      title="Working toward a certificate?"
      titleMuted="See exactly what it takes."
      description="Pick one and we'll check it against the courses you already have, so you can see what's done, what's in progress, and what's left."
      hint="Optional. You can track up to three, and remove them in Settings."
      actions={
        isPicking ? (
          <div className="max-w-md space-y-3">
            <CertificateDropdown
              value={choice}
              onChange={setChoice}
              userMajors={userMajors}
              defaultOpen
            />
            <div className="flex flex-wrap items-center gap-2.5 font-sf">
              <ShinyButton
                size="sm"
                withArrow
                disabled={!choice}
                pending={isSaving}
                onClick={save}
              >
                {isSaving ? "Adding..." : "Track this certificate"}
              </ShinyButton>
              {!isSaving && <GhostButton onClick={cancel}>Cancel</GhostButton>}
            </div>
          </div>
        ) : (
          <div className="font-sf">
            <ShinyButton size="md" withArrow onClick={() => setIsPicking(true)}>
              Add a certificate
            </ShinyButton>
          </div>
        )
      }
    >
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
        {CERTIFICATE_LIST.length} to choose from
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {KINDS.map((kind) => (
          <div
            key={kind.category}
            className="rounded-xl border border-black/[0.06] bg-[#fafafa] p-3 dark:border-white/[0.07] dark:bg-white/[0.03]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-sf text-sm font-medium text-gray-900 dark:text-gray-100">
                {kind.label}
              </p>
              <span className="font-mono text-[11px] text-gray-400 dark:text-gray-500">
                {getCertificatesByCategory(kind.category).length}
              </span>
            </div>
            <p className="mt-0.5 font-sf text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {kind.detail}
            </p>
          </div>
        ))}
      </div>
    </EmptyState>
  );
}
