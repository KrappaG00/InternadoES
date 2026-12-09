"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import {
  exportBibliography,
  formatApa7Reference,
  generateReferenceFromDoiOrUrl,
  isValidDoiFormat,
  normalizeDraftReviewStatus,
  validateApa7Chapter,
  type BibliographyExportFormat,
  type GeneratedApa7Draft,
} from "@/lib/portal/apa7";
import { downloadBlob } from "@/lib/portal/pdfExport";
import {
  REFERENCE_TYPES,
  type Citation,
  type CitationType,
  type Reference,
  type ReferenceType,
  type TheoryChapter,
} from "@/types/portal";

export interface Apa7ManagerProps {
  subjectId: number;
  activeChapter: TheoryChapter | null;
  references: Reference[];
  citations: Citation[];
  onAddReference: (ref: Reference) => void;
  onAddCitation: (cit: Citation) => void;
}

export function Apa7Manager({
  subjectId,
  activeChapter,
  references,
  citations,
  onAddReference,
  onAddCitation,
}: Apa7ManagerProps) {
  const [doiOrUrlInput, setDoiOrUrlInput] = useState("");
  const [generatedDraft, setGeneratedDraft] = useState<GeneratedApa7Draft | null>(null);

  const [authorsInput, setAuthorsInput] = useState("");
  const [yearInput, setYearInput] = useState("2025");
  const [titleInput, setTitleInput] = useState("");
  const [sourceInput, setSourceInput] = useState("");
  const [typeInput, setTypeInput] = useState<ReferenceType>("articulo");
  const [doiInput, setDoiInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [citRefId, setCitRefId] = useState("");
  const [citType, setCitType] = useState<CitationType>("parenthetical");
  const [citInText, setCitInText] = useState("");
  const [exportPreview, setExportPreview] = useState<string | null>(null);

  const validation = useMemo(() => {
    if (!activeChapter) {
      return null;
    }
    return validateApa7Chapter(activeChapter, references, citations);
  }, [activeChapter, references, citations]);

  const handleGenerateDraft = () => {
    if (!doiOrUrlInput.trim()) return;
    const draft = generateReferenceFromDoiOrUrl(doiOrUrlInput);
    setGeneratedDraft(draft);
  };

  const handleSaveDraft = () => {
    if (!generatedDraft) return;
    const newRef: Reference = {
      id: `ref-${subjectId}-${Date.now()}`,
      subjectId,
      chapterId: activeChapter?.id,
      authors: generatedDraft.authors,
      year: generatedDraft.year,
      title: generatedDraft.title,
      source: generatedDraft.source,
      doi: generatedDraft.doi,
      url: generatedDraft.url,
      type: generatedDraft.type,
      accessed_at: generatedDraft.accessed_at,
      apa_formatted: generatedDraft.apa_formatted,
      valid: generatedDraft.valid,
      review_status: normalizeDraftReviewStatus(generatedDraft.review_status),
    };
    onAddReference(newRef);
    setGeneratedDraft(null);
    setDoiOrUrlInput("");
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const authors = authorsInput
      .split(";")
      .map((a) => a.trim())
      .filter(Boolean);

    if (authors.length === 0 || !titleInput.trim() || !sourceInput.trim()) {
      setFormError("Autor(es), título y fuente son obligatorios.");
      return;
    }

    if (doiInput.trim() && !isValidDoiFormat(doiInput)) {
      setFormError("DOI inválido. Debe seguir el formato 10.xxxx/...");
      return;
    }

    const parsedYear = /^\d{4}$/.test(yearInput.trim())
      ? Number(yearInput.trim())
      : yearInput.trim() || "s.f.";

    const newRef: Reference = {
      id: `ref-${subjectId}-${Date.now()}`,
      subjectId,
      chapterId: activeChapter?.id,
      authors,
      year: parsedYear,
      title: titleInput.trim(),
      source: sourceInput.trim(),
      doi: doiInput.trim() || undefined,
      url: urlInput.trim() || undefined,
      type: typeInput,
      accessed_at: new Date().toISOString().slice(0, 10),
      apa_formatted: "",
      valid: true,
      review_status: "en_revision",
    };
    newRef.apa_formatted = formatApa7Reference(newRef);
    onAddReference(newRef);

    setAuthorsInput("");
    setTitleInput("");
    setSourceInput("");
    setDoiInput("");
    setUrlInput("");
  };

  const handleAddCitation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChapter || !citRefId || !citInText.trim()) return;
    onAddCitation({
      id: `cit-${subjectId}-${Date.now()}`,
      chapterId: activeChapter.id,
      referenceId: citRefId,
      in_text_form: citInText.trim(),
      type: citType,
      validated: true,
    });
    setCitInText("");
  };

  const handleExport = (format: BibliographyExportFormat) => {
    const content = exportBibliography(references, format);
    setExportPreview(content);
    const ext = format === "ris" ? "ris" : format === "bibtex" ? "bib" : "txt";
    const mime = "text/plain;charset=utf-8";
    downloadBlob(new Blob([content], { type: mime }), `bibliografia-asignatura-${subjectId}.${ext}`);
  };

  return (
    <section
      aria-labelledby="apa7-manager-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div>
          <h3 id="apa7-manager-heading" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Referencias Bibliográficas y Validador APA 7
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Control de citas en texto, detección de referencias no citadas, DOI y exportación RIS/BibTeX.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport("ris")}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Exportar RIS
          </button>
          <button
            type="button"
            onClick={() => handleExport("bibtex")}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Exportar BibTeX
          </button>
          <button
            type="button"
            onClick={() => handleExport("plain")}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Texto plano
          </button>
        </div>
      </div>

      {/* Validation Status */}
      {validation && (
        <div
          className={`mt-4 rounded-lg border p-3 text-sm ${
            validation.canPublish
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{validation.summary}</span>
            <Badge variant={validation.canPublish ? "estable" : "critico"}>
              {validation.canPublish ? "Apto para publicar" : "Publicación bloqueada"}
            </Badge>
          </div>
          {validation.errors.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {validation.errors.map((err, i) => (
                <li key={`${err.code}-${i}`}>{err.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* DOI / URL Generator */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
        <label
          htmlFor="apa7-doi-url-input"
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Generar borrador APA 7 desde DOI o URL
        </label>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <input
            id="apa7-doi-url-input"
            type="text"
            value={doiOrUrlInput}
            onChange={(e) => setDoiOrUrlInput(e.target.value)}
            placeholder="Ej. 10.1056/NEJMoa2024816 o https://www.who.int/..."
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleGenerateDraft}
            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Generar borrador APA 7
          </button>
        </div>

        {generatedDraft && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="alerta">{generatedDraft.review_status}</Badge>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="rounded-md bg-teal-700 px-2.5 py-1 font-semibold text-white hover:bg-teal-800"
              >
                Guardar en bibliografía
              </button>
            </div>
            <p className="mt-2 font-medium">{generatedDraft.apa_formatted}</p>
          </div>
        )}
      </div>

      {/* Reference List */}
      <div className="mt-4">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Bibliografía de la asignatura ({references.length})
        </h4>
        <ul className="mt-2 space-y-2">
          {references.map((ref) => {
            const isCited = citations.some((c) => c.referenceId === ref.id);
            return (
              <li
                key={ref.id}
                className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800"
              >
                <p className="text-slate-800 dark:text-slate-200">
                  {ref.apa_formatted || formatApa7Reference(ref)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={isCited ? "estable" : "alerta"}>
                    {isCited ? "Citada en texto" : "No citada"}
                  </Badge>
                  <Badge variant="neutral">{ref.type}</Badge>
                  <Badge variant="neutral">{ref.review_status}</Badge>
                  {ref.doi && (
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      DOI: {ref.doi}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Add Manual Reference & Citation Forms */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <form
          onSubmit={handleManualAdd}
          className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
        >
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Agregar referencia manual
          </h4>
          {formError && (
            <p className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </p>
          )}
          <input
            type="text"
            value={authorsInput}
            onChange={(e) => setAuthorsInput(e.target.value)}
            placeholder="Autores (separados por ; Ej. Harrison, T.; Loscalzo, J.)"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              placeholder="Año (ej. 2024)"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={typeInput}
              onChange={(e) => setTypeInput(e.target.value as ReferenceType)}
              aria-label="Tipo de fuente"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {REFERENCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Título del documento o capítulo"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={sourceInput}
            onChange={(e) => setSourceInput(e.target.value)}
            placeholder="Revista, editorial o institución"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={doiInput}
              onChange={(e) => setDoiInput(e.target.value)}
              placeholder="DOI (10.xxxx/...)"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="URL (opcional)"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
          >
            Agregar referencia APA 7
          </button>
        </form>

        <form
          onSubmit={handleAddCitation}
          className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
        >
          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            Vincular cita en texto al capítulo
          </h4>
          <select
            value={citRefId}
            onChange={(e) => setCitRefId(e.target.value)}
            aria-label="Seleccionar referencia para citar"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Selecciona una referencia...</option>
            {references.map((r) => (
              <option key={r.id} value={r.id}>
                {r.authors[0]} ({r.year}) — {r.title.slice(0, 40)}
              </option>
            ))}
          </select>
          <select
            value={citType}
            onChange={(e) => setCitType(e.target.value as CitationType)}
            aria-label="Tipo de cita"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="parenthetical">Parentética — (Autor, Año)</option>
            <option value="narrative">Narrativa — Autor (Año)</option>
            <option value="quote">Cita textual — (Autor, Año, p. X)</option>
          </select>
          <input
            type="text"
            value={citInText}
            onChange={(e) => setCitInText(e.target.value)}
            placeholder="Forma en texto (ej. (Timberlake, 2018))"
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            disabled={!activeChapter}
            className="w-full rounded-lg border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50 dark:border-teal-500 dark:text-teal-300 dark:hover:bg-teal-950/40"
          >
            Registrar cita en capítulo
          </button>
        </form>
      </div>

      {exportPreview && (
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Vista previa de exportación
            </span>
            <button
              type="button"
              onClick={() => setExportPreview(null)}
              className="text-xs text-slate-500 hover:underline"
            >
              Ocultar
            </button>
          </div>
          <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
            {exportPreview}
          </pre>
        </div>
      )}
    </section>
  );
}
