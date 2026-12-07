"use client";

import type { AreaId } from "@/types/medical";
import { MANIFEST } from "@/components/data/manifestData";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export interface GlossarySearchProps {
  query: string;
  onQueryChange: (val: string) => void;
  selectedLetter: string;
  onLetterChange: (val: string) => void;
  selectedArea: AreaId | "all";
  onAreaChange: (val: AreaId | "all") => void;
  selectedCategory: string;
  onCategoryChange: (val: string) => void;
  categories: readonly string[];
}

export function GlossarySearch({
  query,
  onQueryChange,
  selectedLetter,
  onLetterChange,
  selectedArea,
  onAreaChange,
  selectedCategory,
  onCategoryChange,
  categories,
}: GlossarySearchProps) {
  return (
    <section
      aria-label="Filtros del glosario médico"
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="glossary-search-input"
            className="block text-xs font-bold text-slate-700"
          >
            Buscar término (sin distinción de tildes)
          </label>
          <input
            id="glossary-search-input"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Ej. Preeclampsia, Kussmaul, Choque..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="glossary-area-select"
            className="block text-xs font-bold text-slate-700"
          >
            Especialidad
          </label>
          <select
            id="glossary-area-select"
            value={selectedArea}
            onChange={(e) => onAreaChange(e.target.value as AreaId | "all")}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todas las especialidades</option>
            {MANIFEST.areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="glossary-category-select"
            className="block text-xs font-bold text-slate-700"
          >
            Categoría
          </label>
          <select
            id="glossary-category-select"
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* A-Z Quick Bar */}
      <div
        role="group"
        aria-label="Índice alfabético A-Z"
        className="flex flex-wrap gap-1 border-t border-slate-100 pt-3"
      >
        <button
          type="button"
          onClick={() => onLetterChange("all")}
          aria-pressed={selectedLetter === "all"}
          className={`min-h-8 rounded-md border px-2.5 text-xs font-bold ${
            selectedLetter === "all"
              ? "border-teal-700 bg-teal-700 text-white"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          Todas
        </button>
        {ALPHABET.map((letter) => (
          <button
            key={letter}
            type="button"
            onClick={() => onLetterChange(letter)}
            aria-pressed={selectedLetter === letter}
            className={`min-h-8 min-w-8 rounded-md border px-1.5 text-xs font-bold ${
              selectedLetter === letter
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {letter}
          </button>
        ))}
      </div>
    </section>
  );
}
