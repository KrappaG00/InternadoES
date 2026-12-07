"use client";

import type { TheorySection } from "@/types/medical";

export interface SectionOutlineProps {
  sections: TheorySection[];
  activeSectionId?: string;
}

export function SectionOutline({
  sections,
  activeSectionId,
}: SectionOutlineProps) {
  if (sections.length === 0) return null;

  return (
    <nav
      aria-label="Índice de secciones"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
        Contenido del Tema
      </h2>
      <ol className="mt-3 space-y-1.5 text-sm">
        {sections.map((sec, idx) => {
          const isActive = activeSectionId === sec.id;
          return (
            <li key={sec.id}>
              <a
                href={`#sec-${sec.id}`}
                className={`block rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-teal-50 text-teal-900 ring-1 ring-teal-200"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="mr-1.5 text-slate-400">{idx + 1}.</span>
                {sec.heading}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
