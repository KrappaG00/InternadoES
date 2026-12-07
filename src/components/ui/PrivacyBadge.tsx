"use client";

import { useState } from "react";
import { PrivacyNoticeModal } from "./PrivacyNoticeModal";

export interface PrivacyBadgeProps {
  compact?: boolean;
}

export function PrivacyBadge({ compact = false }: PrivacyBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 text-left font-medium text-teal-900 transition hover:bg-teal-100 ${
          compact ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm"
        }`}
      >
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-600"
        />
        <span>
          Cero almacenamiento de datos · Decreto N.° 144 (El Salvador)
        </span>
        <span className="underline decoration-teal-700/60 underline-offset-2">
          Ver aviso
        </span>
      </button>
      <PrivacyNoticeModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
