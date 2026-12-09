"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { downloadBlob, exportGlossaryCsv, exportGlossaryPdf } from "@/lib/portal/pdfExport";
import type { GlossaryTerm, Reference, ReviewStatus, Subject } from "@/types/portal";

export interface SubjectGlossaryProps {
  subject: Subject;
  terms: GlossaryTerm[];
  references: Reference[];
  onAddTerm: (term: GlossaryTerm) => void;
  onJumpToTheory?: () => void;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function SubjectGlossary({
  subject,
  terms,
  references,
  onAddTerm,
  onJumpToTheory,
}: SubjectGlossaryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLetter, setSelectedLetter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "ALL">("ALL");

  const [newTerm, setNewTerm] = useState("");
  const [newDef, setNewDef] = useState("");
  const [newSynonyms, setNewSynonyms] = useState("");
  const [newAbbr, setNewAbbr] = useState("");
  const [newRefId, setNewRefId] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);

  const refById = useMemo(() => new Map(references.map((r) => [r.id, r])), [references]);

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...terms]
      .sort((a, b) => a.term.localeCompare(b.term, "es"))
      .filter((t) => {
        if (selectedLetter !== "ALL") {
          const firstChar = t.term
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .charAt(0)
            .toUpperCase();
          if (firstChar !== selectedLetter) return false;
        }
        if (statusFilter !== "ALL" && t.reviewStatus !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          t.term.toLowerCase().includes(q) ||
          t.definition.toLowerCase().includes(q) ||
          t.synonyms.some((s) => s.toLowerCase().includes(q)) ||
          t.abbreviations.some((a) => a.toLowerCase().includes(q))
        );
      });
  }, [terms, searchQuery, selectedLetter, statusFilter]);

  const handleAddTerm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newDef.trim()) return;
    onAddTerm({
      id: `gl-${subject.code.toLowerCase()}-${Date.now()}`,
      subjectId: subject.correlative,
      term: newTerm.trim(),
      definition: newDef.trim(),
      synonyms: newSynonyms
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      abbreviations: newAbbr
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      referenceId: newRefId || undefined,
      reviewStatus: "en_revision",
      createdAt: new Date().toISOString(),
    });
    setNewTerm("");
    setNewDef("");
    setNewSynonyms("");
    setNewAbbr("");
  };

  const handleExportCsv = () => {
    const csv = exportGlossaryCsv(filteredTerms);
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `glosario-${subject.code.toLowerCase()}.csv`
    );
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const blob = await exportGlossaryPdf(subject, filteredTerms);
      downloadBlob(blob, `glosario-${subject.code.toLowerCase()}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls & Export */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Glosario de {subject.name}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {terms.length} de 150 términos mínimos recomendados ({Math.min(100, Math.round((terms.length / 150) * 1000) / 10)}%).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {exportingPdf ? "Generando PDF..." : "Exportar PDF"}
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-2 md:grid-cols-3">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar término, definición, sinónimo o sigla..."
            aria-label="Buscar en glosario"
            className="md:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ReviewStatus | "ALL")}
            aria-label="Filtrar por estado de revisión"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ALL">Todos los estados</option>
            <option value="validado">Validado</option>
            <option value="en_revision">En revisión</option>
            <option value="borrador_ia">Borrador IA</option>
            <option value="borrador">Borrador</option>
          </select>
        </div>

        {/* Alphabetical Filter */}
        <div className="mt-3 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSelectedLetter("ALL")}
            className={`rounded px-2 py-1 text-xs font-semibold ${
              selectedLetter === "ALL"
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            Todos
          </button>
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`rounded px-2 py-1 text-xs font-semibold ${
                selectedLetter === letter
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>

      {/* Terms List */}
      <div className="space-y-3">
        {filteredTerms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            No se encontraron términos que coincidan con el filtro actual.
          </div>
        ) : (
          filteredTerms.map((item) => {
            const linkedRef = item.referenceId ? refById.get(item.referenceId) : undefined;
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {item.term}
                  </h3>
                  <Badge variant={item.reviewStatus === "validado" ? "estable" : "alerta"}>
                    {item.reviewStatus}
                  </Badge>
                </div>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {item.definition}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-400">
                  {item.synonyms.length > 0 && (
                    <span>
                      <strong>Sinónimos:</strong> {item.synonyms.join(", ")}
                    </span>
                  )}
                  {item.abbreviations.length > 0 && (
                    <span>
                      <strong>Siglas:</strong> {item.abbreviations.join(", ")}
                    </span>
                  )}
                </div>

                {linkedRef && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    <strong>Fuente APA 7:</strong> {linkedRef.apa_formatted}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-xs font-semibold dark:border-slate-800">
                  {onJumpToTheory && (
                    <button
                      type="button"
                      onClick={onJumpToTheory}
                      className="text-teal-700 hover:underline dark:text-teal-400"
                    >
                      Ver en Teoría
                    </button>
                  )}
                  <Link
                    href={`/flashcards?subject=${subject.correlative}`}
                    className="text-teal-700 hover:underline dark:text-teal-400"
                  >
                    Practicar en Flashcards
                  </Link>
                  <Link
                    href={`/simuladores?subject=${subject.correlative}`}
                    className="text-teal-700 hover:underline dark:text-teal-400"
                  >
                    Evaluar en Simuladores
                  </Link>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add Term Form */}
      <form
        onSubmit={handleAddTerm}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Agregar término al glosario
        </h3>
        <div className="grid gap-2 md:grid-cols-2">
          <input
            type="text"
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            placeholder="Término médico o concepto *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={newRefId}
            onChange={(e) => setNewRefId(e.target.value)}
            aria-label="Referencia APA 7 asociada"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Referencia APA 7 asociada (opcional)</option>
            {references.map((r) => (
              <option key={r.id} value={r.id}>
                {r.authors[0]} ({r.year})
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={2}
          value={newDef}
          onChange={(e) => setNewDef(e.target.value)}
          placeholder="Definición clara y rigurosa *"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <div className="grid gap-2 md:grid-cols-2">
          <input
            type="text"
            value={newSynonyms}
            onChange={(e) => setNewSynonyms(e.target.value)}
            placeholder="Sinónimos (separados por coma)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={newAbbr}
            onChange={(e) => setNewAbbr(e.target.value)}
            placeholder="Abreviaturas / Siglas (separadas por coma)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
        >
          Guardar término
        </button>
      </form>
    </div>
  );
}
