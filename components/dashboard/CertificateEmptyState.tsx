"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";
import { CertificateDropdown } from "@/components/ui/CertificateDropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import { GhostButton } from "@/components/ui/ghost-button";
import { ShinyButton } from "@/components/ui/shiny-button";

/**
 * My certificates, before any are declared.
 *
 * The button used to open Settings, where you had to find the certificates
 * card, add a row, pick from it, and save. Now the whole thing happens here:
 * the button becomes the picker, already open, and confirming it swaps this
 * screen for that certificate's progress.
 */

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
      description="Pick one and we'll check it against your courses."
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
    />
  );
}
