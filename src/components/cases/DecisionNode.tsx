"use client";

import type { CaseNode } from "@/types/medical";
import type { CaseTimelineEntry } from "@/lib/cases/engine";
import { Badge } from "@/components/ui/Badge";

export interface DecisionNodeProps {
  node: CaseNode | null;
  stepNumber: number;
  lastEntry: CaseTimelineEntry | null;
  awaitingContinue: boolean;
  isCompleted: boolean;
  onSelectOption: (optionId: string) => void;
  onContinue: () => void;
}

export function DecisionNode({
  node,
  stepNumber,
  lastEntry,
  awaitingContinue,
  isCompleted,
  onSelectOption,
  onContinue,
}: DecisionNodeProps) {
  if (awaitingContinue && lastEntry) {
    return (
      <section
        aria-live="polite"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Paso {lastEntry.step} · {lastEntry.stageTitle}
          </span>
          <Badge variant={lastEntry.isOptimal ? "estable" : "alerta"}>
            {lastEntry.isOptimal
              ? "Conducta Óptima"
              : "Conducta Subóptima / Riesgo"}
          </Badge>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-bold uppercase text-slate-500">
            Decisión seleccionada
          </p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {lastEntry.optionLabel}
          </p>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            lastEntry.isOptimal
              ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
              : "border-amber-300 bg-amber-50/80 text-amber-950"
          }`}
        >
          <h3 className="text-sm font-extrabold">Reacción del Paciente</h3>
          <p className="mt-1.5 text-sm leading-relaxed">
            {lastEntry.patientReaction}
          </p>
        </div>

        {lastEntry.newFindings && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-950">
            <h3 className="text-sm font-extrabold">
              Nuevos Hallazgos Desbloqueados
            </h3>
            <p className="mt-1 text-sm leading-relaxed">
              {lastEntry.newFindings}
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-extrabold text-slate-900">
            Justificación Fisiopatológica y Clínica
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {lastEntry.clinicalRationale}
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onContinue}
            className="min-h-11 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
          >
            {isCompleted
              ? "Ver Resumen y Debriefing →"
              : "Continuar al siguiente paso →"}
          </button>
        </div>
      </section>
    );
  }

  if (!node) return null;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-slate-100 pb-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-teal-800">
          Paso {stepNumber} · {node.stageTitle}
        </span>
        <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
          {node.prompt}
        </h2>
      </div>

      <div className="space-y-2.5">
        {node.options.map((opt, idx) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelectOption(opt.id)}
            className="flex min-h-12 w-full items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 transition hover:border-teal-500 hover:bg-teal-50/40"
          >
            <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-xs font-extrabold text-slate-800">
              {idx + 1}
            </span>
            <span className="leading-relaxed">{opt.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
