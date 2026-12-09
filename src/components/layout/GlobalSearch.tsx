"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { getStageForYear } from "@/data/med8es-pensum";
import { usePortal } from "@/lib/portal/store";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function GlobalSearch() {
  const { state, subjectStatuses } = usePortal();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const results = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return [];

    return state.subjects
      .filter((subject) => {
        const codeMatch = normalizeText(subject.code).includes(q);
        const nameMatch = normalizeText(subject.name).includes(q);
        const stageName = getStageForYear(subject.year).name;
        const stageMatch = normalizeText(stageName).includes(q);

        if (codeMatch || nameMatch || stageMatch) return true;

        const chapterMatch = state.theoryChapters.some(
          (ch) =>
            ch.subjectId === subject.correlative &&
            normalizeText(ch.title).includes(q)
        );
        if (chapterMatch) return true;

        return state.glossaryTerms.some(
          (term) =>
            term.subjectId === subject.correlative &&
            normalizeText(term.term).includes(q)
        );
      })
      .slice(0, 8);
  }, [query, state.subjects, state.theoryChapters, state.glossaryTerms]);

  return (
    <div ref={containerRef} className="relative w-full sm:w-56 lg:w-64">
      <label htmlFor="global-subject-search" className="sr-only">
        Ir a asignatura por código, título, etapa o tema
      </label>
      <input
        id="global-subject-search"
        type="text"
        inputMode="search"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Ir a asignatura o tema..."
        className="min-h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:bg-slate-900"
      />

      {open && query.trim().length > 0 && (
        <div
          role="region"
          aria-label="Resultados de búsqueda global"
          className="absolute right-0 left-0 z-50 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900 sm:left-auto sm:w-80"
        >
          {results.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">
              Sin coincidencias para &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-1">
              {results.map((subject) => {
                const status = subjectStatuses[subject.correlative] ?? "no_iniciada";
                const stageName = getStageForYear(subject.year).name;
                return (
                  <li key={subject.correlative}>
                    <Link
                      href={`/asignatura/${subject.correlative}`}
                      prefetch={false}
                      onClick={() => setOpen(false)}
                      className="flex flex-col rounded-lg px-3 py-2 text-left transition hover:bg-teal-50 dark:hover:bg-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                          #{subject.correlative} · {subject.code}
                        </span>
                        <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          {stageName} · {status.replace("_", " ")}
                        </span>
                      </div>
                      <span className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {subject.name}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
