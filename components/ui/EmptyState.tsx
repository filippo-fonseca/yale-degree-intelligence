"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { ShinyButton } from "@/components/ui/shiny-button";
import { GhostButton } from "@/components/ui/ghost-button";

/**
 * The one empty screen every tab shares.
 *
 * Same v3 window as Friends' opt-in and the My courses onboarding: a mono
 * status line, a headline whose second half fades back, and the decision
 * directly under it as the shiny pill beside the ghost pill. Tabs supply words
 * and actions, never their own hue or button.
 */

export type EmptyStateAction = {
  label: string;
  onClick: () => void;
};

export type EmptyStateProps = {
  /** Mono status line, left: what this window is. */
  label: string;
  /** Mono status line, right: the state it is in. */
  note?: string;
  title: string;
  /** Second half of the headline, set back in grey. */
  titleMuted?: string;
  description: ReactNode;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  /** Replaces the buttons, for a screen whose next step happens in place. */
  actions?: ReactNode;
  /** Mono footnote under the actions. */
  hint?: ReactNode;
  /** Detail below the decision. */
  children?: ReactNode;
  className?: string;
};

export function EmptyState({
  label,
  note,
  title,
  titleMuted,
  description,
  primaryAction,
  secondaryAction,
  actions,
  hint,
  children,
  className = "",
}: EmptyStateProps) {
  const buttons =
    primaryAction || secondaryAction ? (
      <div className="flex flex-wrap items-center gap-2.5 font-sf">
        {primaryAction && (
          <ShinyButton size="md" withArrow onClick={primaryAction.onClick}>
            {primaryAction.label}
          </ShinyButton>
        )}
        {secondaryAction && (
          <GhostButton onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </GhostButton>
        )}
      </div>
    ) : null;
  const decision = actions ?? buttons;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.25, 1, 0.5, 1] }}
      className={`w-full overflow-hidden rounded-2xl border border-black/[0.08] bg-white font-louize dark:border-white/[0.09] dark:bg-[#101013] ${className}`}
    >
      <div className="flex items-center justify-between px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
        <span>{label}</span>
        {note && <span>{note}</span>}
      </div>
      <div className="h-px w-full bg-black/[0.07] dark:bg-white/[0.08]" />

      <div className="p-5 sm:p-7">
        <h3 className="max-w-[36ch] text-balance text-[1.5rem]/[1.25] font-medium tracking-[-0.02em] text-gray-900 dark:text-white sm:text-[1.75rem]/[1.25]">
          {title}
          {titleMuted && (
            <span className="block text-gray-400 dark:text-gray-500">
              {titleMuted}
            </span>
          )}
        </h3>
        <p className="mt-3 max-w-[56ch] font-sf text-sm leading-relaxed text-gray-500 dark:text-gray-400">
          {description}
        </p>
        {decision && <div className="mt-5">{decision}</div>}
        {hint && (
          <p className="mt-2.5 font-mono text-[11px] text-gray-400 dark:text-gray-500">
            {hint}
          </p>
        )}
        {children && <div className="mt-7">{children}</div>}
      </div>
    </motion.div>
  );
}
