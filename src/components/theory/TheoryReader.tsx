"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { TheoryModule, TopicId } from "@/types/medical";
import { loadTheory } from "@/lib/data/loader";
import {
  AREA_MAP,
  AREA_STYLES,
  MANIFEST,
  TOPIC_MAP,
  normalizeSearch,
} from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";
import { LoadingState } from "@/components/ui/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";
import { CalloutBlock } from "./CalloutBlock";
import { SectionOutline } from "./SectionOutline";
import { MarkdownRenderer } from "./MarkdownRenderer";

export interface TheoryReaderProps {
  topicId: TopicId;
}

export function TheoryReader({ topicId }: TheoryReaderProps) {
  const topicMeta = TOPIC_MAP[topicId];
  const areaMeta = AREA_MAP[topicMeta.areaId];
  const areaStyle = AREA_STYLES[topicMeta.areaId];

  const [theory, setTheory] = useState<TheoryModule | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");

  const fetchModule = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await loadTheory(topicId);
      setTheory(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el módulo de teoría."
      );
      setTheory(null);
    } finally {
      setLoading(false);
    }
  }, [topicId]);

  useEffect(() => {
    void fetchModule();
  }, [fetchModule]);

  const filteredSections = useMemo(() => {
    if (!theory) return [];
    const q = normalizeSearch(keyword);
    if (!q) return theory.sections;
    return theory.sections.filter((sec) => {
      const haystack = [
        sec.heading,
        sec.contentMarkdown,
        ...(sec.clinicalPearls ?? []),
        ...(sec.redFlags ?? []),
      ].join(" ");
      return normalizeSearch(haystack).includes(q);
    });
  }, [theory, keyword]);

  const currentIndex = MANIFEST.topics.findIndex((t) => t.id === topicId);
  const prevTopic =
    currentIndex > 0 ? MANIFEST.topics[currentIndex - 1] : undefined;
  const nextTopic =
    currentIndex >= 0 && currentIndex < MANIFEST.topics.length - 1
      ? MANIFEST.topics[currentIndex + 1]
      : undefined;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" className="text-xs font-medium text-slate-600">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-teal-800 hover:underline">
              Temario
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>{areaMeta.name}</li>
          <li aria-hidden="true">/</li>
          <li className="font-semibold text-slate-900">{topicMeta.title}</li>
        </ol>
      </nav>

      {/* Topic Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${areaStyle.badgeBg} ${areaStyle.badgeText} ${areaStyle.border}`}
            >
              {areaMeta.name} · Tema {topicMeta.number}
            </span>
            {theory && (
              <Badge variant="neutral">
                Lectura estimada: {theory.estimatedMinutes} min
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/simulador?topic=${topicId}`}
              className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
            >
              Practicar en Simulador
            </Link>
            <Link
              href={`/casos?topic=${topicId}`}
              className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Casos Clínicos
            </Link>
          </div>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          {theory?.title ?? topicMeta.title}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
          <span className="font-semibold text-slate-800">Bibliografía base: </span>
          {theory?.bibliography ?? topicMeta.bibliography}
        </p>
      </header>

      {loading && (
        <LoadingState message={`Cargando guía pedagógica de ${topicMeta.title}...`} />
      )}

      {!loading && errorMsg && (
        <EmptyState
          title="Guía pedagógica aún no disponible"
          description={`El archivo de teoría para "${topicMeta.title}" todavía no se encuentra disponible (${errorMsg}). Puedes practicar otros temas o volver al temario principal.`}
          onRetry={fetchModule}
          actionHref="/"
          actionLabel="Volver al Temario"
        />
      )}

      {!loading && theory && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar Outline */}
          <aside className="min-w-0 lg:col-span-4 xl:col-span-3">
            <div className="space-y-4 lg:sticky lg:top-20">
              <div>
                <label
                  htmlFor="theory-keyword-filter"
                  className="block text-xs font-bold text-slate-700"
                >
                  Filtrar dentro del tema
                </label>
                <input
                  id="theory-keyword-filter"
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Buscar término, dosis, criterio..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <SectionOutline sections={filteredSections} />
            </div>
          </aside>

          {/* Main Content */}
          <div className="min-w-0 space-y-6 lg:col-span-8 xl:col-span-9">
            {/* Learning Objectives */}
            <section
              aria-labelledby="objectives-heading"
              className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 sm:p-6"
            >
              <h2
                id="objectives-heading"
                className="text-base font-extrabold text-teal-950"
              >
                Objetivos de Aprendizaje (Competencias ENAI 2027)
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-teal-950">
                {theory.learningObjectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </section>

            {filteredSections.length === 0 ? (
              <EmptyState
                title="Sin coincidencias en este tema"
                description={`Ninguna sección contiene "${keyword}".`}
                onRetry={() => setKeyword("")}
              />
            ) : (
              filteredSections.map((section, idx) => (
                <section
                  key={section.id}
                  id={`sec-${section.id}`}
                  className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                >
                  <h2 className="border-b border-slate-100 pb-3 text-lg font-extrabold text-slate-900 sm:text-xl">
                    <span className="mr-2 text-teal-700">{idx + 1}.</span>
                    {section.heading}
                  </h2>

                  <div className="mt-4">
                    <MarkdownRenderer markdown={section.contentMarkdown} />
                  </div>

                  {/* Tables */}
                  {section.tables && section.tables.length > 0 && (
                    <div className="mt-5 space-y-4">
                      {section.tables.map((table, tIdx) => (
                        <div
                          key={tIdx}
                          className="overflow-x-auto rounded-xl border border-slate-200"
                        >
                          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
                            <thead className="bg-slate-100 text-slate-900">
                              <tr>
                                {table.headers.map((header, hIdx) => (
                                  <th
                                    key={hIdx}
                                    scope="col"
                                    className="px-3.5 py-2.5 font-bold"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                              {table.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-slate-50">
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-3.5 py-2.5 align-top text-slate-700"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Clinical Pearls */}
                  {section.clinicalPearls && section.clinicalPearls.length > 0 && (
                    <div className="mt-5">
                      <CalloutBlock variant="pearl" title="Perlas Clínicas High-Yield">
                        <ul className="list-disc space-y-1 pl-5">
                          {section.clinicalPearls.map((pearl, pIdx) => (
                            <li key={pIdx}>{pearl}</li>
                          ))}
                        </ul>
                      </CalloutBlock>
                    </div>
                  )}

                  {/* Red Flags */}
                  {section.redFlags && section.redFlags.length > 0 && (
                    <div className="mt-4">
                      <CalloutBlock
                        variant="redflag"
                        title="Banderas Rojas y Criterios de Alarma"
                      >
                        <ul className="list-disc space-y-1 pl-5">
                          {section.redFlags.map((flag, fIdx) => (
                            <li key={fIdx}>{flag}</li>
                          ))}
                        </ul>
                      </CalloutBlock>
                    </div>
                  )}
                </section>
              ))
            )}

            {/* Bottom CTAs & Prev/Next */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    ¿Listo para evaluar este tema?
                  </h2>
                  <p className="text-xs text-slate-600">
                    Pon a prueba tu conocimiento con preguntas ENAI o casos
                    clínicos interactivos.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/simulador?topic=${topicId}`}
                    className="inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    Ir al Simulador ({topicMeta.title})
                  </Link>
                  <Link
                    href={`/casos?topic=${topicId}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    Resolver Casos Clínicos
                  </Link>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold">
                {prevTopic ? (
                  <Link
                    href={`/teoria/${prevTopic.id}`}
                    className="text-teal-800 hover:underline"
                  >
                    ← {prevTopic.title}
                  </Link>
                ) : (
                  <span />
                )}
                {nextTopic ? (
                  <Link
                    href={`/teoria/${nextTopic.id}`}
                    className="text-teal-800 hover:underline"
                  >
                    {nextTopic.title} →
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
