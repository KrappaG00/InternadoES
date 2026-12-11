"use client";

import { PRIVACY_NOTICE_SUMMARY } from "@/lib/privacy/session";
import { Modal } from "./Modal";

export interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyNoticeModal({ open, onClose }: PrivacyNoticeModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={PRIVACY_NOTICE_SUMMARY.title}
    >
      <div className="space-y-4 text-sm leading-relaxed text-slate-700">
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-teal-950">
          <p className="font-semibold">Base Legal en El Salvador</p>
          <p className="mt-1">{PRIVACY_NOTICE_SUMMARY.legalBasis}</p>
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            Principios Técnicos de Privacidad por Diseño
          </h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {PRIVACY_NOTICE_SUMMARY.principles.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h2 className="font-bold text-slate-900">
            Garantía Técnica Verificable
          </h2>
          <p className="mt-1 text-slate-600">
            Los contenidos y tu progreso se procesan en tu navegador:
            cero uso de <code className="font-mono">localStorage</code> por
            defecto, cero telemetría y cero solicitudes de red hacia servicios
            de analítica o bases de datos externas. El servidor solo verifica
            tu usuario y contraseña y emite una cookie de sesión estrictamente
            necesaria, <code className="font-mono">HttpOnly</code> y firmada,
            que no contiene datos personales (solo rol e identificador opaco) y
            expira en 8 horas o al cerrar sesión. No se almacenan ni se
            registran datos de las personas usuarias.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Entendido
          </button>
        </div>
      </div>
    </Modal>
  );
}
