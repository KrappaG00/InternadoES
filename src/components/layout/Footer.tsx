"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { clearSession, PRIVACY_NOTICE_SUMMARY } from "@/lib/privacy/session";
import { usePortal } from "@/lib/portal/store";
import { PrivacyNoticeModal } from "@/components/ui/PrivacyNoticeModal";

export function Footer() {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);
  const { clearLocalData } = usePortal();
  const pathname = usePathname();

  const handleClearSession = () => {
    clearSession();
    clearLocalData();
    setClearedMsg("Sesión temporal y datos locales borrados correctamente de este navegador.");
    setTimeout(() => setClearedMsg(null), 5000);
  };

  if (pathname === "/login") return null;

  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-200 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-teal-300">
              {PRIVACY_NOTICE_SUMMARY.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {PRIVACY_NOTICE_SUMMARY.legalBasis} Tu progreso
              vive en tu navegador, sin{" "}
              <code className="font-mono text-slate-100">localStorage</code> por
              defecto. Solo usamos una cookie de sesión estrictamente
              necesaria (sin datos personales) y ninguna analítica externa.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setNoticeOpen(true)}
                className="min-h-9 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                Leer Aviso de Privacidad completo
              </button>
              <button
                type="button"
                onClick={handleClearSession}
                className="min-h-9 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/70"
              >
                Borrar sesión
              </button>
            </div>
            {clearedMsg && (
              <p
                role="status"
                aria-live="polite"
                className="mt-2 text-xs font-medium text-emerald-300"
              >
                {clearedMsg}
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs leading-relaxed text-slate-300">
            <p className="font-semibold text-slate-100">
              Med8ES — Doctorado en Medicina
            </p>
            <p>
              Portal académico de apoyo. No sustituye clases, práctica clínica ni
              fuentes médicas oficiales.
            </p>
            <p className="text-slate-400">
              Integrado con InternadoES (Temario Oficial MINSAL Enero 2027, El
              Salvador).
            </p>
          </div>
        </div>
      </div>

      <PrivacyNoticeModal
        open={noticeOpen}
        onClose={() => setNoticeOpen(false)}
      />
    </footer>
  );
}
