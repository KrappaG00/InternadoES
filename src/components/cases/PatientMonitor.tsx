"use client";

import type { PatientProfile, PatientVitals } from "@/types/medical";
import type { VitalDeltaDirection, VitalsDelta } from "@/lib/cases/engine";
import { Badge } from "@/components/ui/Badge";

export interface PatientMonitorProps {
  profile: PatientProfile;
  vitals: PatientVitals;
  delta: VitalsDelta | null;
  unlockedFindings: readonly string[];
}

function DeltaIndicator({ dir }: { dir?: VitalDeltaDirection }) {
  if (!dir || dir === "same") return null;
  return (
    <span
      aria-label={dir === "up" ? "subió" : "bajó"}
      className={`ml-1 inline-block text-xs font-extrabold ${
        dir === "up" ? "text-amber-300" : "text-sky-300"
      }`}
    >
      {dir === "up" ? "↑" : "↓"}
    </span>
  );
}

const SEVERITY_LABEL = {
  estable: "Estable",
  alerta: "Alerta",
  critico: "Crítico",
  recuperacion: "Recuperación",
} as const;

export function PatientMonitor({
  profile,
  vitals,
  delta,
  unlockedFindings,
}: PatientMonitorProps) {
  return (
    <aside
      aria-label="Monitor del paciente"
      className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 text-slate-100 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Monitor Clínico en Vivo
          </p>
          <p className="mt-0.5 text-sm font-bold text-white">
            {profile.sex === "F" ? "Femenino" : "Masculino"}, {profile.age} años
          </p>
        </div>
        <Badge variant={vitals.statusSeverity}>
          {SEVERITY_LABEL[vitals.statusSeverity]}: {vitals.statusLabel}
        </Badge>
      </div>

      <p className="text-xs leading-relaxed text-slate-300">
        {profile.context}
      </p>

      {/* Vitals Grid */}
      <dl
        aria-live="polite"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2"
      >
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <dt className="text-[11px] font-semibold uppercase text-slate-400">
            PA (mmHg)
          </dt>
          <dd className="mt-1 font-mono text-base font-extrabold text-emerald-300">
            {vitals.pa}
            <DeltaIndicator dir={delta?.pa} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <dt className="text-[11px] font-semibold uppercase text-slate-400">
            FC (lpm)
          </dt>
          <dd className="mt-1 font-mono text-base font-extrabold text-amber-300">
            {vitals.fc}
            <DeltaIndicator dir={delta?.fc} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <dt className="text-[11px] font-semibold uppercase text-slate-400">
            FR (rpm)
          </dt>
          <dd className="mt-1 font-mono text-base font-extrabold text-sky-300">
            {vitals.fr}
            <DeltaIndicator dir={delta?.fr} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <dt className="text-[11px] font-semibold uppercase text-slate-400">
            Temp (°C)
          </dt>
          <dd className="mt-1 font-mono text-base font-extrabold text-rose-300">
            {vitals.temp.toFixed(1)}
            <DeltaIndicator dir={delta?.temp} />
          </dd>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <dt className="text-[11px] font-semibold uppercase text-slate-400">
            SatO₂ (%)
          </dt>
          <dd className="mt-1 font-mono text-base font-extrabold text-cyan-300">
            {vitals.spo2}%
            <DeltaIndicator dir={delta?.spo2} />
          </dd>
        </div>

        {vitals.glasgow !== undefined && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <dt className="text-[11px] font-semibold uppercase text-slate-400">
              Glasgow
            </dt>
            <dd className="mt-1 font-mono text-base font-extrabold text-violet-300">
              {vitals.glasgow}/15
              <DeltaIndicator dir={delta?.glasgow} />
            </dd>
          </div>
        )}
      </dl>

      {/* Unlocked Findings */}
      <div className="border-t border-slate-800 pt-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Hallazgos y Resultados Desbloqueados
        </h3>
        {unlockedFindings.length === 0 ? (
          <p className="mt-1.5 text-xs text-slate-400">
            Aún no se han desbloqueado hallazgos adicionales. Toma una decisión
            clínica para evaluar la respuesta.
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
            {unlockedFindings.map((finding, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2"
              >
                {finding}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
