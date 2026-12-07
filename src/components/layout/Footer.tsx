"use client";

import { useState } from "react";
import { clearSession, PRIVACY_NOTICE_SUMMARY } from "@/lib/privacy/session";
import { PrivacyNoticeModal } from "@/components/ui/PrivacyNoticeModal";

export function Footer() {
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  const handleClearSession = () => {
    clearSession();
    setClearedMsg("Sesión temporal borrada correctamente de este navegador.");
    setTimeout(() => setClearedMsg(null), 5000);
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-teal-300">
              {PRIVACY_NOTICE_SUMMARY.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {PRIVACY_NOTICE_SUMMARY.legalBasis} Esta plataforma funciona 100%
              en tu navegador: sin registro, sin{" "}
              <code className="font-mono text-slate-100">localStorage</code>,
              sin cookies ni analítica externa.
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

          <div className="text-xs leading-relaxed text-slate-400">
            <p className="font-semibold text-slate-200">
              InternadoES — Simulador ENAI 2027
            </p>
            <p className="mt-1">
              Basado en el Temario Oficial para Aspirantes a Internado Rotatorio
              MINSAL Enero 2027 (El Salvador). Herramienta educativa de apoyo;
              no sustituye el criterio clínico ni la normativa oficial vigente.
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
