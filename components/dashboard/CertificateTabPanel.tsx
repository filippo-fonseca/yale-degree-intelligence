"use client";

import type { User } from "firebase/auth";
import { motion } from "framer-motion";
import { FiPlus } from "react-icons/fi";
import { Course } from "@/lib/types";
import { CERTIFICATES } from "@/lib/certificates";
import type { CertificateProgress } from "@/lib/certificates";
import { CertificateEmptyState } from "./CertificateEmptyState";
import { CertificateProgressView } from "./dynamicTabs";
import type { UserProfile } from "./types";

interface CertificateTabPanelProps {
  user: User;
  userProfile: UserProfile | null;
  courses: Course[];
  selectedCertificate: string;
  onSelectCertificate: (certificate: string) => void;
  getCertificateProgress: () => CertificateProgress | null;
  onRequirementChange: () => void;
  onOpenSettings: () => void;
  onAddCertificate: (certificate: string) => Promise<void>;
}

export function CertificateTabPanel({
  user,
  userProfile,
  courses,
  selectedCertificate,
  onSelectCertificate,
  getCertificateProgress,
  onRequirementChange,
  onOpenSettings,
  onAddCertificate,
}: CertificateTabPanelProps) {
  const certificates = userProfile?.certificates ?? [];
  const progress = getCertificateProgress();

  return (
    <motion.div
      key="certificate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      {user && userProfile && (
        <div className="mb-6">
          <h2 className="text-3xl font-medium text-gray-900 dark:text-white">
            {certificates.length > 0
              ? `Your certificate progress, ${user?.displayName?.split(" ")[0]}.`
              : "My certificates"}
          </h2>
          <p className="font-sf text-gray-600 dark:text-gray-300">
            Track Yale College certificates alongside your major. Most let up to
            two courses also count toward a major, and a few allow none. We
            apply each certificate&apos;s own rule.
          </p>
        </div>
      )}

      {/* From one certificate, not two: with a single one the row is what
          carries the "add another" affordance, and a lone chip also tells you
          which certificate the progress below belongs to. */}
      {userProfile && certificates.length >= 1 && (
        <div className="mb-4">
          <label className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
            Viewing Progress For
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {certificates.map((certificate) => (
              <button
                key={certificate}
                onClick={() => onSelectCertificate(certificate)}
                className={`rounded-full px-3 py-1.5 font-sf text-sm transition-colors ${
                  selectedCertificate === certificate
                    ? "border border-transparent bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                    : "border border-black/[0.08] bg-white text-gray-600 hover:text-gray-900 dark:border-white/[0.1] dark:bg-white/[0.03] dark:text-gray-400 dark:hover:text-white"
                }`}
              >
                {CERTIFICATES[certificate] || certificate}
              </button>
            ))}
            {certificates.length < 3 && (
              <button
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 rounded-xl border border-dashed border-black/[0.14] px-3 py-1.5 font-sf text-sm text-gray-500 transition-colors hover:border-black/25 hover:text-gray-900 dark:border-white/[0.14] dark:text-gray-400 dark:hover:border-white/25 dark:hover:text-white"
                title="Add a certificate in Settings"
              >
                <FiPlus size={13} />
                Add {certificates.length === 0 ? "a" : "another"} certificate
              </button>
            )}
          </div>
        </div>
      )}

      {certificates.length === 0 ? (
        <CertificateEmptyState
          userMajors={userProfile?.majors ?? []}
          onAddCertificate={onAddCertificate}
        />
      ) : progress ? (
        <CertificateProgressView
          selectedCertificate={selectedCertificate}
          progress={progress}
          onRequirementChange={onRequirementChange}
          courses={courses}
          userMajors={userProfile?.majors ?? []}
          userCertificates={certificates}
        />
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="font-sf text-sm text-gray-400 dark:text-gray-500">
            {!selectedCertificate
              ? "Please select a certificate to view your progress."
              : "Loading your certificate progress..."}
          </p>
        </div>
      )}
    </motion.div>
  );
}
