"use client";

import type { ExamQuestion } from "@/lib/simulator/engine";

export interface QuestionGridProps {
  questions: readonly ExamQuestion[];
  currentIndex: number;
  answers: Readonly<Record<string, string>>;
  flaggedIds: ReadonlySet<string>;
  onJump: (index: number) => void;
}

export function QuestionGrid({
  questions,
  currentIndex,
  answers,
  flaggedIds,
  onJump,
}: QuestionGridProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
          Mapa de Preguntas ({questions.length})
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-teal-700" /> Respondida
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Marcada
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-white" />{" "}
            Pendiente
          </span>
        </div>
      </div>

      <div className="mt-3 grid max-h-60 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-10">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = Boolean(answers[q.id]);
          const isFlagged = flaggedIds.has(q.id);

          let cls = "border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
          if (isFlagged) {
            cls = "border-amber-400 bg-amber-100 text-amber-950";
          } else if (isAnswered) {
            cls = "border-teal-700 bg-teal-700 text-white";
          }

          return (
            <button
              key={`${q.id}-${idx}`}
              type="button"
              onClick={() => onJump(idx)}
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`Pregunta ${idx + 1}${isAnswered ? ", respondida" : ""}${isFlagged ? ", marcada" : ""}`}
              className={`min-h-8 rounded-md border text-xs font-bold transition ${cls} ${
                isCurrent ? "ring-2 ring-slate-900 ring-offset-1" : ""
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
