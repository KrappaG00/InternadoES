"use client";

import type { AreaId, TopicId } from "@/types/medical";
import type { ExamCountPreset, ExamMode } from "@/lib/simulator/engine";
import { MANIFEST } from "@/components/data/manifestData";
import { PrivacyBadge } from "@/components/ui/PrivacyBadge";

export type SimulatorScope = "completo" | "area" | "tema";

export interface ExamConfigValues {
  scope: SimulatorScope;
  areaId: AreaId;
  topicId: TopicId;
  count: ExamCountPreset;
  customCount: number;
  infinite: boolean;
  mode: ExamMode;
}

export interface ExamConfigProps {
  values: ExamConfigValues;
  onChange: (next: ExamConfigValues) => void;
  onStart: () => void;
  loading: boolean;
  sessionPersistence: boolean;
  onTogglePersistence: (enabled: boolean) => void;
  onClearSession: () => void;
  sessionClearedNotice: string | null;
}

const COUNT_PRESETS: ReadonlyArray<{ value: ExamCountPreset; label: string }> = [
  { value: 10, label: "10" },
  { value: 25, label: "25" },
  { value: 50, label: "50" },
  { value: 100, label: "100" },
  { value: 200, label: "200" },
  { value: 500, label: "500" },
  { value: "libre", label: "Modo Libre" },
];

export function ExamConfig({
  values,
  onChange,
  onStart,
  loading,
  sessionPersistence,
  onTogglePersistence,
  onClearSession,
  sessionClearedNotice,
}: ExamConfigProps) {
  const update = (patch: Partial<ExamConfigValues>) =>
    onChange({ ...values, ...patch });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Simulador de Examen ENAI 2027
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Doble aleatorización Fisher-Yates: orden de preguntas y posición de
            las 6 opciones (A–F) en cada intento.
          </p>
        </div>
        <PrivacyBadge />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-2">
          {/* Scope Selection */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-extrabold text-slate-900">
              1. Alcance de la evaluación
            </legend>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(
                [
                  {
                    id: "completo",
                    title: "Simulacro Completo",
                    desc: "Los 25 temas MINSAL 2027",
                  },
                  {
                    id: "area",
                    title: "Por Especialidad",
                    desc: "1 de las 5 áreas clínicas",
                  },
                  {
                    id: "tema",
                    title: "Por Tema Individual",
                    desc: "1 de los 25 temas oficiales",
                  },
                ] as const
              ).map((opt) => {
                const active = values.scope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => update({ scope: opt.id })}
                    aria-pressed={active}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">
                      {opt.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {values.scope === "area" && (
              <div className="pt-1">
                <label
                  htmlFor="sim-area-select"
                  className="block text-xs font-bold text-slate-700"
                >
                  Selecciona la especialidad
                </label>
                <select
                  id="sim-area-select"
                  value={values.areaId}
                  onChange={(e) =>
                    update({ areaId: e.target.value as AreaId })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {MANIFEST.areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {values.scope === "tema" && (
              <div className="pt-1">
                <label
                  htmlFor="sim-topic-select"
                  className="block text-xs font-bold text-slate-700"
                >
                  Selecciona el tema oficial
                </label>
                <select
                  id="sim-topic-select"
                  value={values.topicId}
                  onChange={(e) =>
                    update({ topicId: e.target.value as TopicId })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {MANIFEST.areas.map((area) => (
                    <optgroup key={area.id} label={area.name}>
                      {MANIFEST.topics
                        .filter((t) => t.areaId === area.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.number}. {t.title}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}
          </fieldset>

          {/* Question Count */}
          <fieldset className="space-y-3 border-t border-slate-100 pt-5">
            <legend className="text-sm font-extrabold text-slate-900">
              2. Número de preguntas
            </legend>
            <div className="flex flex-wrap gap-2">
              {COUNT_PRESETS.map((preset) => {
                const active = values.count === preset.value;
                return (
                  <button
                    key={String(preset.value)}
                    type="button"
                    onClick={() => update({ count: preset.value })}
                    aria-pressed={active}
                    className={`min-h-10 rounded-lg border px-3.5 py-2 text-sm font-bold transition ${
                      active
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {values.count === "libre" && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => update({ infinite: false })}
                    aria-pressed={!values.infinite}
                    className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      !values.infinite
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Cantidad personalizada
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ infinite: true })}
                    aria-pressed={values.infinite}
                    className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      values.infinite
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Práctica Continua / Infinita
                  </button>
                </div>

                {!values.infinite ? (
                  <div>
                    <label
                      htmlFor="sim-custom-count"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Cantidad exacta de preguntas (1 a 2,000+)
                    </label>
                    <input
                      id="sim-custom-count"
                      type="number"
                      min={1}
                      max={50000}
                      value={values.customCount}
                      onChange={(e) =>
                        update({
                          customCount: Math.max(
                            1,
                            Number.parseInt(e.target.value || "1", 10)
                          ),
                        })
                      }
                      className="mt-1 w-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    En <strong>Práctica Continua / Infinita</strong>, recibirás
                    preguntas aleatorias de forma indefinida hasta que pulses{" "}
                    <em>&ldquo;Finalizar&rdquo;</em>.
                  </p>
                )}
              </div>
            )}
          </fieldset>

          {/* Mode Selection */}
          <fieldset className="space-y-3 border-t border-slate-100 pt-5">
            <legend className="text-sm font-extrabold text-slate-900">
              3. Modalidad
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => update({ mode: "estudio" })}
                aria-pressed={values.mode === "estudio"}
                className={`rounded-xl border p-4 text-left transition ${
                  values.mode === "estudio"
                    ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="text-sm font-bold text-slate-900">
                  Modo Estudio (Feedback inmediato)
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Muestra la respuesta correcta, explicación clínica y
                  referencia inmediatamente después de elegir una opción.
                </p>
              </button>

              <button
                type="button"
                onClick={() => update({ mode: "examen" })}
                aria-pressed={values.mode === "examen"}
                className={`rounded-xl border p-4 text-left transition ${
                  values.mode === "examen"
                    ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="text-sm font-bold text-slate-900">
                  Modo Examen (Simulacro real)
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Sin retroalimentación durante la prueba, con cronómetro activo
                  y calificación detallada al finalizar.
                </p>
              </button>
            </div>
          </fieldset>

          <div className="border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onStart}
              disabled={loading}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-700 px-6 py-3 text-base font-extrabold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {loading ? "Cargando banco de preguntas..." : "Comenzar Simulador"}
            </button>
          </div>
        </div>

        {/* Privacy & Session Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-extrabold text-slate-900">
              Privacidad y Sesión Local
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Por defecto tu progreso vive únicamente en memoria temporal (se
              borra al recargar o cerrar la pestaña). Nunca usamos{" "}
              <code className="font-mono">localStorage</code>; la única cookie es
              la de inicio de sesión, estrictamente necesaria.
            </p>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <input
                id="opt-in-session-storage"
                type="checkbox"
                checked={sessionPersistence}
                onChange={(e) => onTogglePersistence(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <label
                htmlFor="opt-in-session-storage"
                className="text-xs leading-snug text-slate-800"
              >
                <span className="font-bold">
                  Guardar progreso temporal en esta pestaña (opcional)
                </span>
                <span className="mt-0.5 block text-slate-600">
                  Usa <code className="font-mono">sessionStorage</code> local
                  (OFF por defecto). Se elimina automáticamente al cerrar la
                  pestaña.
                </span>
              </label>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={onClearSession}
                className="min-h-9 w-full rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-900 hover:bg-rose-100"
              >
                Borrar sesión
              </button>
              {sessionClearedNotice && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 text-xs font-medium text-emerald-700"
                >
                  {sessionClearedNotice}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-extrabold text-slate-900">
              Atajos de Teclado
            </h2>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              <li>
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                  A–F
                </kbd>{" "}
                o{" "}
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                  1–6
                </kbd>{" "}
                Seleccionar opción
              </li>
              <li>
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                  ←
                </kbd>{" "}
                /{" "}
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                  →
                </kbd>{" "}
                Pregunta anterior / siguiente
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
