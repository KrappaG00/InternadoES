"use client";

import type { ExamMode, ExamQuestion } from "@/lib/simulator/engine";
import { AREA_MAP, TOPIC_MAP } from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";

export interface QuestionCardProps {
  question: ExamQuestion;
  questionNumber: number;
  totalQuestions: number | null;
  selectedOptionId: string | undefined;
  isFlagged: boolean;
  mode: ExamMode;
  onSelectOption: (optionId: string) => void;
  onToggleFlag: () => void;
}

export function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedOptionId,
  isFlagged,
  mode,
  onSelectOption,
  onToggleFlag,
}: QuestionCardProps) {
  const area = AREA_MAP[question.areaId];
  const topic = TOPIC_MAP[question.topicId];
  const showFeedback = mode === "estudio" && Boolean(selectedOptionId);
  const isCorrect = selectedOptionId === question.correctOptionId;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="teal">
            {totalQuestions !== null
              ? `Pregunta ${questionNumber} de ${totalQuestions}`
              : `Pregunta ${questionNumber} (Modo Infinito)`}
          </Badge>
          <Badge variant="neutral">
            {area.name} · {topic.title}
          </Badge>
          <Badge variant="neutral">Dificultad: {question.difficulty}</Badge>
        </div>

        <button
          type="button"
          onClick={onToggleFlag}
          aria-pressed={isFlagged}
          className={`min-h-9 rounded-lg border px-3 py-1 text-xs font-bold transition ${
            isFlagged
              ? "border-amber-400 bg-amber-50 text-amber-900"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {isFlagged ? "★ Marcada para revisión" : "☆ Marcar para revisión"}
        </button>
      </div>

      <h2 className="mt-5 text-base font-bold leading-relaxed text-slate-900 sm:text-lg">
        {question.stem}
      </h2>

      <div
        role="radiogroup"
        aria-label="Opciones de respuesta"
        className="mt-5 space-y-2.5"
      >
        {question.shuffledOptions.map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          const isOptionCorrect = opt.id === question.correctOptionId;

          let style =
            "border-slate-200 bg-white text-slate-800 hover:border-teal-400 hover:bg-teal-50/30";
          if (showFeedback) {
            if (isOptionCorrect) {
              style =
                "border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500";
            } else if (isSelected) {
              style =
                "border-red-400 bg-red-50 text-red-950 ring-1 ring-red-400";
            } else {
              style = "border-slate-200 bg-slate-50/60 text-slate-500";
            }
          } else if (isSelected) {
            style =
              "border-teal-700 bg-teal-50 text-teal-950 ring-2 ring-teal-700";
          }

          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectOption(opt.id)}
              className={`flex min-h-12 w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${style}`}
            >
              <span
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-extrabold ${
                  isSelected
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-slate-100 text-slate-800"
                }`}
              >
                {opt.letter}
              </span>{" "}
              <span className="leading-relaxed">{opt.text}</span>
            </button>
          );
        })}
      </div>

      {showFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-5 rounded-xl border p-4 text-sm ${
            isCorrect
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-950"
          }`}
        >
          <p className="font-extrabold">
            {isCorrect
              ? `¡Respuesta correcta! (${question.correctLetter})`
              : `Respuesta incorrecta. La correcta es ${question.correctLetter}.`}
          </p>
          <p className="mt-2 leading-relaxed">{question.explanation}</p>
          <p className="mt-2 text-xs font-semibold opacity-90">
            Referencia: {question.reference}
          </p>
        </div>
      )}
    </article>
  );
}
