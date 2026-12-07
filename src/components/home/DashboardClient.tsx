"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AreaId, Manifest } from "@/types/medical";
import { AREA_STYLES, normalizeSearch } from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";
import { PrivacyBadge } from "@/components/ui/PrivacyBadge";
import { PRIVACY_NOTICE_SUMMARY } from "@/lib/privacy/session";

export interface DashboardClientProps {
  manifest: Manifest;
}

export function DashboardClient({ manifest }: DashboardClientProps) {
  const [selectedArea, setSelectedArea] = useState<AreaId | "all">("all");
  const [query, setQuery] = useState("");

  const filteredAreas = useMemo(() => {
    const q = normalizeSearch(query);
    return manifest.areas
      .filter((area) => selectedArea === "all" || area.id === selectedArea)
      .map((area) => {
        const topics = manifest.topics.filter((t) => {
          if (t.areaId !== area.id) return false;
          if (!q) return true;
          return (
            normalizeSearch(t.title).includes(q) ||
            normalizeSearch(t.bibliography).includes(q) ||
            normalizeSearch(area.name).includes(q)
          );
        });
        return { area, topics };
      })
      .filter((group) => group.topics.length > 0);
  }, [manifest, selectedArea, query]);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero Section */}
      <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-white via-teal-50/40 to-sky-50/50 p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="teal">
            MINSAL El Salvador · ENAI Rotatorio Enero 2027
          </Badge>
          <PrivacyBadge />
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Simulador Integral para el Internado Rotatorio 2027
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-700 sm:text-base">
          Preparación clínica completa basada en el{" "}
          <span className="font-semibold text-slate-900">
            Temario Oficial ENAI MINSAL 2027
          </span>
          : teoría pedagógica de alto rendimiento, banco de preguntas con doble
          aleatorización Fisher-Yates (6 opciones A–F), casos clínicos
          interactivos con monitor de signos vitales en tiempo real y glosario
          médico de tres pilares.
        </p>

        {/* Quick Module CTAs */}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/simulador"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800"
          >
            Iniciar Simulador de Examen
          </Link>
          <Link
            href="/casos"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:bg-slate-50"
          >
            Explorar Casos Clínicos (1,200)
          </Link>
          <Link
            href="/glosario"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:bg-slate-50"
          >
            Consultar Glosario Médico
          </Link>
        </div>

        {/* KPI Bar */}
        <dl className="mt-8 grid grid-cols-2 gap-3 border-t border-teal-200/70 pt-6 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Especialidades
            </dt>
            <dd className="mt-1 text-2xl font-extrabold text-slate-900">5</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Temas Oficiales
            </dt>
            <dd className="mt-1 text-2xl font-extrabold text-slate-900">25</dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Preguntas (6 opc.)
            </dt>
            <dd className="mt-1 text-2xl font-extrabold text-teal-800">
              50,000+
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Casos Clínicos
            </dt>
            <dd className="mt-1 text-2xl font-extrabold text-sky-800">
              1,200
            </dd>
          </div>
        </dl>
      </section>

      {/* Filter & Search Bar */}
      <section aria-labelledby="temario-heading" className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="temario-heading"
              className="text-xl font-extrabold text-slate-900 sm:text-2xl"
            >
              Temario Oficial MINSAL 2027 (25 Temas)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Selecciona un tema para estudiar su guía pedagógica, practicar en
              el simulador o resolver casos clínicos.
            </p>
          </div>

          <div className="w-full sm:w-80">
            <label
              htmlFor="topic-search"
              className="block text-xs font-semibold text-slate-700"
            >
              Buscar tema o bibliografía
            </label>
            <input
              id="topic-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. Dengue, Harrison, Hemorragia..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Area Filter Pills */}
        <div
          role="group"
          aria-label="Filtrar por especialidad"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            onClick={() => setSelectedArea("all")}
            aria-pressed={selectedArea === "all"}
            className={`min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              selectedArea === "all"
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Todas las especialidades (25)
          </button>
          {manifest.areas.map((area) => {
            const active = selectedArea === area.id;
            return (
              <button
                key={area.id}
                type="button"
                onClick={() => setSelectedArea(area.id)}
                aria-pressed={active}
                className={`min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {area.name} ({area.topicIds.length})
              </button>
            );
          })}
        </div>

        {/* Areas & Topics Grid */}
        {filteredAreas.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No se encontraron temas que coincidan con &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedArea("all");
              }}
              className="mt-3 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {filteredAreas.map(({ area, topics }) => {
              const style = AREA_STYLES[area.id];
              return (
                <div
                  key={area.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                >
                  <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`h-3 w-3 rounded-full ${style.accent}`}
                        />
                        <h3 className="text-lg font-extrabold text-slate-900">
                          {area.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {area.description}
                      </p>
                    </div>
                    <Link
                      href={`/simulador?area=${area.id}`}
                      className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100"
                    >
                      Simulacro de {style.shortLabel} →
                    </Link>
                  </div>

                  <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {topics.map((topic) => (
                      <article
                        key={topic.id}
                        className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-teal-300 hover:bg-white"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold ${style.badgeBg} ${style.badgeText} ${style.border}`}
                            >
                              Tema {topic.number}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {topic.expectedMcqCount.toLocaleString("es-SV")}{" "}
                              preg. · {topic.expectedCaseCount} casos
                            </span>
                          </div>
                          <h4 className="mt-2.5 text-base font-bold text-slate-900">
                            {topic.title}
                          </h4>
                          <p className="mt-1.5 line-clamp-2 break-words text-xs leading-relaxed text-slate-600">
                            {topic.bibliography}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200/80 pt-3">
                          <Link
                            href={`/teoria/${topic.id}`}
                            className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Teoría
                          </Link>
                          <Link
                            href={`/simulador?topic=${topic.id}`}
                            className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            Simulador
                          </Link>
                          <Link
                            href={`/casos?topic=${topic.id}`}
                            className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            Casos
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Privacy Notice Summary Card */}
      <section
        aria-labelledby="privacy-section-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2
          id="privacy-section-heading"
          className="text-base font-extrabold text-slate-900"
        >
          {PRIVACY_NOTICE_SUMMARY.title}
        </h2>
        <p className="mt-1.5 text-sm text-slate-700">
          {PRIVACY_NOTICE_SUMMARY.legalBasis}
        </p>
        <ul className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
          {PRIVACY_NOTICE_SUMMARY.principles.map((p) => (
            <li key={p} className="flex items-start gap-2">
              <span aria-hidden="true" className="font-bold text-teal-700">
                ✓
              </span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
