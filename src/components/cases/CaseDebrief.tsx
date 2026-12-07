"use client";

import Link from "next/link";
import type { CaseDebrief as CaseDebriefData } from "@/lib/cases/engine";
import type { TopicId } from "@/types/medical";
import { Badge } from "@/components/ui/Badge";

export interface CaseDebriefProps {
  debrief: CaseDebriefData;
  topicId: TopicId;
  onReset: () => void;
  onBackToCatalog: () => void;
}

export function CaseDebrief({
  debrief,
  topicId,
  onReset,
  onBackToCatalog,
}: CaseDebriefProps) {
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <Badge variant="teal">Caso Clínico Completado</Badge>
          <h2 className="mt-2 text-xl font-extrabold text-slate-900">
            Debriefing: {debrief.title}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReset}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            Reiniciar caso
          </button>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            Volver al catálogo
          </button>
        </div>
      </div>

      {/* KPIs */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5">
          <dt className="text-xs font-bold text-teal-800">Precisión Clínica</dt>
          <dd className="mt-1 text-2xl font-extrabold text-teal-950">
            {debrief.accuracyPercentage}%
          </dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <dt className="text-xs font-bold text-slate-500">Puntaje</dt>
          <dd className="mt-1 text-2xl font-extrabold text-slate-900">
            {debrief.score}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <dt className="text-xs font-bold text-slate-500">Pasos Óptimos</dt>
          <dd className="mt-1 text-2xl font-extrabold text-emerald-700">
            {debrief.optimalSteps} / {debrief.totalSteps}
          </dd>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <dt className="text-xs font-bold text-slate-500">Subóptimos</dt>
          <dd className="mt-1 text-2xl font-extrabold text-amber-700">
            {debrief.suboptimalSteps}
          </dd>
        </div>
      </dl>

      {/* Final Summary */}
      <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
        <h3 className="text-sm font-extrabold text-teal-950">
          Síntesis Clínica Final
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-teal-950">
          {debrief.finalSummary}
        </p>
        <p className="mt-2 text-xs font-semibold text-teal-800">
          Referencia: {debrief.reference}
        </p>
      </div>

      {/* Decision Timeline */}
      <div>
        <h3 className="text-base font-extrabold text-slate-900">
          Línea de Tiempo de Decisiones
        </h3>
        <ol className="mt-3 space-y-3">
          {debrief.timeline.map((entry) => (
            <li
              key={entry.step}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-700">
                  Paso {entry.step}: {entry.stageTitle}
                </span>
                <Badge variant={entry.isOptimal ? "estable" : "alerta"}>
                  {entry.isOptimal ? "Óptima" : "Subóptima"} (
                  {entry.scoreDelta >= 0 ? `+${entry.scoreDelta}` : entry.scoreDelta})
                </Badge>
              </div>
              <p className="mt-1.5 text-sm font-bold text-slate-900">
                {entry.optionLabel}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                <span className="font-semibold">Reacción: </span>
                {entry.patientReaction}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold">Justificación: </span>
                {entry.clinicalRationale}
              </p>
              <p className="mt-2 font-mono text-[11px] text-slate-500">
                Signos tras decisión: PA {entry.vitalsAfter.pa} · FC{" "}
                {entry.vitalsAfter.fc} · FR {entry.vitalsAfter.fr} · T°{" "}
                {entry.vitalsAfter.temp.toFixed(1)}°C · SatO₂{" "}
                {entry.vitalsAfter.spo2}%
              </p>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 text-xs font-bold">
        <Link
          href={`/teoria/${topicId}`}
          className="text-teal-800 hover:underline"
        >
          Repasar teoría del tema →
        </Link>
        <Link
          href={`/simulador?topic=${topicId}`}
          className="text-teal-800 hover:underline"
        >
          Practicar preguntas del tema →
        </Link>
      </div>
    </section>
  );
}
