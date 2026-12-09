"use client";

import { Fragment, useMemo, useState } from "react";
import { Apa7Manager } from "@/components/portal/Apa7Manager";
import { ImageManager } from "@/components/portal/ImageManager";
import { Badge } from "@/components/ui/Badge";
import { validateApa7Chapter } from "@/lib/portal/apa7";
import { downloadBlob, exportTheoryChapterPdf } from "@/lib/portal/pdfExport";
import type {
  Citation,
  Figure,
  PersonalNote,
  Reference,
  ReviewStatus,
  Subject,
  TheoryChapter,
} from "@/types/portal";

export interface TheoryReaderEditorProps {
  subject: Subject;
  chapters: TheoryChapter[];
  references: Reference[];
  citations: Citation[];
  figures: Figure[];
  bookmarks: string[];
  notes: PersonalNote[];
  isOffline: boolean;
  onToggleBookmark: (itemId: string) => void;
  onToggleOffline: (subjectId: number) => void;
  onAddNote: (note: PersonalNote) => void;
  onAddChapter: (chapter: TheoryChapter) => void;
  onAddReference: (ref: Reference) => void;
  onAddCitation: (cit: Citation) => void;
  onAddFigure: (fig: Figure) => void;
}

type FontSizeOption = "sm" | "base" | "lg" | "xl";
type ColumnWidthOption = "narrow" | "medium" | "wide";
type ReadingThemeOption = "auto" | "sepia" | "dark";

const FONT_SIZE_CLASS: Record<FontSizeOption, string> = {
  sm: "text-sm",
  base: "text-base",
  lg: "text-lg",
  xl: "text-xl",
};

const COLUMN_WIDTH_CLASS: Record<ColumnWidthOption, string> = {
  narrow: "max-w-xl",
  medium: "max-w-3xl",
  wide: "max-w-none",
};

const READING_SURFACE_CLASS: Record<ReadingThemeOption, string> = {
  auto: "bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100",
  sepia: "bg-amber-50/90 text-stone-900",
  dark: "bg-slate-950 text-slate-100",
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === trimmed.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-amber-200 px-0.5 text-slate-950 dark:bg-amber-400/80"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

interface HierarchicalChapter {
  chapter: TheoryChapter;
  depth: number;
}

function buildChapterTree(chapters: TheoryChapter[]): HierarchicalChapter[] {
  const byParent = new Map<string | null, TheoryChapter[]>();
  for (const ch of chapters) {
    const key = ch.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(ch);
    byParent.set(key, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.order - b.order);
  }

  const result: HierarchicalChapter[] = [];
  const visited = new Set<string>();

  const walk = (parentId: string | null, depth: number) => {
    const children = byParent.get(parentId) ?? [];
    for (const ch of children) {
      if (visited.has(ch.id)) continue;
      visited.add(ch.id);
      result.push({ chapter: ch, depth: Math.min(4, depth) });
      walk(ch.id, depth + 1);
    }
  };

  walk(null, 1);
  // Fallback for any orphan chapters whose parentId wasn't found
  for (const ch of chapters) {
    if (!visited.has(ch.id)) {
      result.push({ chapter: ch, depth: 1 });
    }
  }
  return result;
}

export function TheoryReaderEditor({
  subject,
  chapters,
  references,
  citations,
  figures,
  bookmarks,
  notes,
  isOffline,
  onToggleBookmark,
  onToggleOffline,
  onAddNote,
  onAddChapter,
  onAddReference,
  onAddCitation,
  onAddFigure,
}: TheoryReaderEditorProps) {
  const orderedChapters = useMemo(() => buildChapterTree(chapters), [chapters]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    orderedChapters[0]?.chapter.id ?? ""
  );

  const activeChapter = useMemo(
    () =>
      orderedChapters.find((item) => item.chapter.id === selectedChapterId)?.chapter ??
      orderedChapters[0]?.chapter ??
      null,
    [orderedChapters, selectedChapterId]
  );

  // Reading mode & search state
  const [readingMode, setReadingMode] = useState(false);
  const [fontSize, setFontSize] = useState<FontSizeOption>("base");
  const [columnWidth, setColumnWidth] = useState<ColumnWidthOption>("medium");
  const [readingTheme, setReadingTheme] = useState<ReadingThemeOption>("auto");
  const [searchQuery, setSearchQuery] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);

  // Margin note state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");

  // Chapter creator/editor state
  const [showEditor, setShowEditor] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftParentId, setDraftParentId] = useState<string>("");
  const [draftIntro, setDraftIntro] = useState("");
  const [draftObjectives, setDraftObjectives] = useState("");
  const [draftDevelopment, setDraftDevelopment] = useState("");
  const [draftKeyConcepts, setDraftKeyConcepts] = useState("");
  const [draftClinical, setDraftClinical] = useState("");
  const [draftSummary, setDraftSummary] = useState("");
  const [draftSelfAssess, setDraftSelfAssess] = useState("");
  const [editorMessage, setEditorMessage] = useState<string | null>(null);

  const chapterRefs = useMemo(
    () =>
      activeChapter
        ? references.filter((r) => !r.chapterId || r.chapterId === activeChapter.id)
        : references,
    [activeChapter, references]
  );

  const chapterFigures = useMemo(
    () =>
      activeChapter
        ? figures.filter((f) => !f.chapterId || f.chapterId === activeChapter.id)
        : figures,
    [activeChapter, figures]
  );

  const chapterApaValidation = useMemo(() => {
    if (!activeChapter) return null;
    return validateApa7Chapter(activeChapter, chapterRefs, citations);
  }, [activeChapter, chapterRefs, citations]);

  const draftPreviewValidation = useMemo(() => {
    const combinedMarkdown = `${draftIntro}\n${draftDevelopment}\n${draftSummary}`;
    return validateApa7Chapter(
      {
        id: `draft-${subject.correlative}`,
        introduction: draftIntro,
        development: draftDevelopment,
        contentMarkdown: combinedMarkdown,
      },
      references,
      citations
    );
  }, [draftIntro, draftDevelopment, draftSummary, subject.correlative, references, citations]);

  const searchMatchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeChapter) return 0;
    const haystack = [
      activeChapter.title,
      activeChapter.introduction,
      activeChapter.development,
      activeChapter.summary,
      ...activeChapter.objectives,
      ...activeChapter.keyConcepts,
      ...activeChapter.clinicalExamples,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.split(q).length - 1;
  }, [searchQuery, activeChapter]);

  const chapterNotes = useMemo(
    () =>
      activeChapter
        ? notes.filter((n) => !n.chapterId || n.chapterId === activeChapter.id)
        : notes,
    [notes, activeChapter]
  );

  const isBookmarked = activeChapter ? bookmarks.includes(activeChapter.id) : false;

  const handleExportPdf = async () => {
    if (!activeChapter) return;
    setExportingPdf(true);
    try {
      const blob = await exportTheoryChapterPdf(
        subject,
        activeChapter,
        chapterRefs,
        chapterFigures
      );
      downloadBlob(blob, `${activeChapter.slug}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    onAddNote({
      id: `note-${subject.correlative}-${Date.now()}`,
      subjectId: subject.correlative,
      chapterId: activeChapter?.id,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      tags: noteTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString(),
    });
    setNoteTitle("");
    setNoteContent("");
    setNoteTags("");
  };

  const handleCreateChapter = (targetStatus: ReviewStatus) => {
    setEditorMessage(null);
    if (!draftTitle.trim() || !draftIntro.trim() || !draftDevelopment.trim()) {
      setEditorMessage("Título, introducción y desarrollo son obligatorios.");
      return;
    }
    if (targetStatus === "validado" && !draftPreviewValidation.canPublish) {
      setEditorMessage(
        `Publicación bloqueada por validador APA 7: ${draftPreviewValidation.summary}`
      );
      return;
    }

    const objectives = draftObjectives
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const keyConcepts = draftKeyConcepts
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const clinicalExamples = draftClinical
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const selfAssessment = draftSelfAssess
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const summary = draftSummary.trim() || "Resumen académico del capítulo.";
    const contentMarkdown = `# ${draftTitle.trim()}\n\n## Introducción\n${draftIntro.trim()}\n\n## Desarrollo\n${draftDevelopment.trim()}\n\n## Resumen\n${summary}`;
    const wordCount = contentMarkdown.trim().split(/\s+/).length;
    const newId = `cap-${subject.code.toLowerCase()}-${Date.now()}`;

    onAddChapter({
      id: newId,
      subjectId: subject.correlative,
      parentId: draftParentId || null,
      title: draftTitle.trim(),
      slug: `${subject.code.toLowerCase()}-cap-${chapters.length + 1}`,
      order: chapters.length + 1,
      introduction: draftIntro.trim(),
      objectives: objectives.length > 0 ? objectives : [`Comprender ${draftTitle.trim()}.`],
      development: draftDevelopment.trim(),
      keyConcepts: keyConcepts.length > 0 ? keyConcepts : [draftTitle.trim()],
      clinicalExamples,
      summary,
      selfAssessment,
      contentMarkdown,
      wordCount,
      status: targetStatus,
      version: "1.0.0",
      authorId: "docente-editor",
      lastReviewedAt:
        targetStatus === "validado" ? new Date().toISOString().slice(0, 10) : undefined,
      aiAssisted: false,
    });

    setSelectedChapterId(newId);
    setShowEditor(false);
    setDraftTitle("");
    setDraftIntro("");
    setDraftDevelopment("");
    setDraftObjectives("");
    setDraftKeyConcepts("");
    setDraftClinical("");
    setDraftSummary("");
    setDraftSelfAssess("");
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Reading Mode, Search, Export, Bookmarks, Offline, Editor */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReadingMode((prev) => !prev)}
              aria-pressed={readingMode}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                readingMode
                  ? "bg-teal-700 text-white"
                  : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              Modo lectura {readingMode ? "activo" : ""}
            </button>

            {activeChapter && (
              <button
                type="button"
                onClick={() => onToggleBookmark(activeChapter.id)}
                aria-pressed={isBookmarked}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  isBookmarked
                    ? "bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-200"
                    : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {isBookmarked ? "Marcador guardado" : "Agregar marcador"}
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleOffline(subject.correlative)}
              aria-pressed={isOffline}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isOffline
                  ? "bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {isOffline ? "Disponible offline" : "Guardar offline"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!activeChapter || exportingPdf}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {exportingPdf ? "Exportando PDF..." : "Exportar capítulo PDF"}
            </button>
            <button
              type="button"
              onClick={() => setShowEditor((prev) => !prev)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {showEditor ? "Cerrar editor" : "Nuevo capítulo / Editor"}
            </button>
          </div>
        </div>

        {/* Reading Mode Controls + Internal Search */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Tamaño:
              <select
                value={fontSize}
                onChange={(e) => setFontSize(e.target.value as FontSizeOption)}
                className="ml-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="sm">Pequeño</option>
                <option value="base">Normal</option>
                <option value="lg">Grande</option>
                <option value="xl">Extra grande</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ancho:
              <select
                value={columnWidth}
                onChange={(e) => setColumnWidth(e.target.value as ColumnWidthOption)}
                className="ml-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="narrow">Estrecho</option>
                <option value="medium">Medio</option>
                <option value="wide">Ancho completo</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Fondo lector:
              <select
                value={readingTheme}
                onChange={(e) => setReadingTheme(e.target.value as ReadingThemeOption)}
                className="ml-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="auto">Tema del portal</option>
                <option value="sepia">Sepia</option>
                <option value="dark">Oscuro</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar dentro del capítulo..."
              aria-label="Buscar dentro del capítulo"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            {searchQuery.trim() && (
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                {searchMatchCount} coincidencia(s)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Chapter Creator / Editor (Gated by APA 7) */}
      {showEditor && (
        <section className="rounded-xl border border-teal-300 bg-white p-5 shadow-sm dark:border-teal-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Editor / Creador de Capítulo (Validación APA 7 obligatoria para publicar)
          </h3>
          <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
            <span className="font-semibold">Estado APA 7 del borrador:</span>{" "}
            {draftPreviewValidation.summary}
          </div>
          {editorMessage && (
            <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
              {editorMessage}
            </p>
          )}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Título del capítulo o subcapítulo *"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={draftParentId}
              onChange={(e) => setDraftParentId(e.target.value)}
              aria-label="Capítulo padre (jerarquía 1-4)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Nivel 1 (Capítulo principal)</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  Subcapítulo de: {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 space-y-2">
            <textarea
              rows={2}
              value={draftIntro}
              onChange={(e) => setDraftIntro(e.target.value)}
              placeholder="Introducción * (incluye citas APA 7 en texto si aplica)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={2}
              value={draftObjectives}
              onChange={(e) => setDraftObjectives(e.target.value)}
              placeholder="Objetivos de aprendizaje (uno por línea)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={4}
              value={draftDevelopment}
              onChange={(e) => setDraftDevelopment(e.target.value)}
              placeholder="Desarrollo temático detallado *"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="grid gap-2 md:grid-cols-2">
              <textarea
                rows={2}
                value={draftKeyConcepts}
                onChange={(e) => setDraftKeyConcepts(e.target.value)}
                placeholder="Conceptos clave (uno por línea)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={2}
                value={draftClinical}
                onChange={(e) => setDraftClinical(e.target.value)}
                placeholder="Ejemplos clínicos (uno por línea)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <textarea
              rows={2}
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              placeholder="Resumen del capítulo"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={2}
              value={draftSelfAssess}
              onChange={(e) => setDraftSelfAssess(e.target.value)}
              placeholder="Preguntas de autoevaluación (una por línea)"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCreateChapter("borrador")}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Guardar como borrador
            </button>
            <button
              type="button"
              disabled={!draftPreviewValidation.canPublish}
              onClick={() => handleCreateChapter("validado")}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Publicar (validado APA 7)
            </button>
          </div>
        </section>
      )}

      {/* Main Reader Grid: Lateral TOC + Chapter Content */}
      <div className={`grid gap-6 ${readingMode ? "grid-cols-1" : "lg:grid-cols-[260px_minmax(0,1fr)]"}`}>
        {!readingMode && (
          <aside className="space-y-4">
            {/* Hierarchical Chapters List */}
            <nav
              aria-label="Capítulos y tabla de contenidos"
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Capítulos ({orderedChapters.length})
              </h3>
              <ul className="mt-2 space-y-1">
                {orderedChapters.map(({ chapter, depth }) => (
                  <li key={chapter.id} style={{ paddingLeft: `${(depth - 1) * 12}px` }}>
                    <button
                      type="button"
                      onClick={() => setSelectedChapterId(chapter.id)}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                        activeChapter?.id === chapter.id
                          ? "bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      {chapter.title}
                    </button>
                  </li>
                ))}
              </ul>

              {activeChapter && (
                <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                    Tabla de contenidos
                  </h4>
                  <ul className="mt-2 space-y-1 text-xs">
                    <li>
                      <a href="#sec-intro" className="text-teal-700 hover:underline dark:text-teal-400">
                        1. Introducción
                      </a>
                    </li>
                    <li>
                      <a href="#sec-objetivos" className="text-teal-700 hover:underline dark:text-teal-400">
                        2. Objetivos de aprendizaje
                      </a>
                    </li>
                    <li>
                      <a href="#sec-desarrollo" className="text-teal-700 hover:underline dark:text-teal-400">
                        3. Desarrollo
                      </a>
                    </li>
                    <li>
                      <a href="#sec-conceptos" className="text-teal-700 hover:underline dark:text-teal-400">
                        4. Conceptos clave
                      </a>
                    </li>
                    <li>
                      <a href="#sec-clinica" className="text-teal-700 hover:underline dark:text-teal-400">
                        5. Ejemplos clínicos
                      </a>
                    </li>
                    <li>
                      <a href="#sec-resumen" className="text-teal-700 hover:underline dark:text-teal-400">
                        6. Resumen
                      </a>
                    </li>
                    <li>
                      <a href="#sec-autoevaluacion" className="text-teal-700 hover:underline dark:text-teal-400">
                        7. Autoevaluación
                      </a>
                    </li>
                    <li>
                      <a href="#sec-referencias" className="text-teal-700 hover:underline dark:text-teal-400">
                        8. Referencias APA 7
                      </a>
                    </li>
                    <li>
                      <a href="#sec-figuras" className="text-teal-700 hover:underline dark:text-teal-400">
                        9. Figuras ({chapterFigures.length})
                      </a>
                    </li>
                  </ul>
                </div>
              )}
            </nav>
          </aside>
        )}

        {/* Active Chapter Article */}
        <div className="space-y-6">
          {activeChapter ? (
            <article
              className={`rounded-xl border border-slate-200 p-6 shadow-sm dark:border-slate-800 ${READING_SURFACE_CLASS[readingTheme]}`}
            >
              <div className={`mx-auto ${COLUMN_WIDTH_CLASS[columnWidth]} ${FONT_SIZE_CLASS[fontSize]}`}>
                {/* Mandatory Notice */}
                <div
                  role="note"
                  className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  Contenido académico de apoyo. Verifique siempre las fuentes originales y la vigencia clínica.
                </div>

                {/* AI Draft Badge */}
                {(activeChapter.aiAssisted || activeChapter.status === "borrador_ia") && (
                  <div className="mb-3">
                    <Badge variant="alerta">
                      Borrador generado con asistencia de IA, pendiente de validación
                    </Badge>
                  </div>
                )}

                <h2 className="text-2xl font-bold tracking-tight">
                  <HighlightedText text={activeChapter.title} query={searchQuery} />
                </h2>

                {/* Chapter Metadata */}
                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                  <div>
                    <dt className="font-semibold">Estado</dt>
                    <dd>{activeChapter.status}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Versión</dt>
                    <dd>{activeChapter.version}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Autor / Revisor</dt>
                    <dd>
                      {activeChapter.authorId} / {activeChapter.reviewerId ?? "Pendiente"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Última revisión</dt>
                    <dd>{activeChapter.lastReviewedAt ?? "Sin revisión"}</dd>
                  </div>
                </dl>

                {chapterApaValidation && !chapterApaValidation.canPublish && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                    {chapterApaValidation.summary}
                  </p>
                )}

                {/* Mandatory Sections */}
                <section id="sec-intro" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    1. Introducción
                  </h3>
                  <p className="leading-relaxed">
                    <HighlightedText text={activeChapter.introduction} query={searchQuery} />
                  </p>
                </section>

                <section id="sec-objetivos" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    2. Objetivos de aprendizaje
                  </h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {activeChapter.objectives.map((obj, idx) => (
                      <li key={idx}>
                        <HighlightedText text={obj} query={searchQuery} />
                      </li>
                    ))}
                  </ul>
                </section>

                <section id="sec-desarrollo" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    3. Desarrollo
                  </h3>
                  <div className="whitespace-pre-line leading-relaxed">
                    <HighlightedText text={activeChapter.development} query={searchQuery} />
                  </div>
                  {activeChapter.sections &&
                    activeChapter.sections.map((sec) => (
                      <div key={sec.id} className="mt-4 border-l-2 border-teal-500 pl-3">
                        <h4 className="font-bold">{sec.title}</h4>
                        <p className="mt-1 whitespace-pre-line">{sec.contentMarkdown}</p>
                      </div>
                    ))}
                </section>

                <section id="sec-conceptos" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    4. Conceptos clave
                  </h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {activeChapter.keyConcepts.map((kc, idx) => (
                      <li key={idx}>
                        <HighlightedText text={kc} query={searchQuery} />
                      </li>
                    ))}
                  </ul>
                </section>

                <section id="sec-clinica" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    5. Ejemplos y advertencias clínicas
                  </h3>
                  <ul className="space-y-2">
                    {activeChapter.clinicalExamples.map((ex, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-sm text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200"
                      >
                        <HighlightedText text={ex} query={searchQuery} />
                      </li>
                    ))}
                  </ul>
                </section>

                <section id="sec-resumen" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    6. Resumen
                  </h3>
                  <p className="leading-relaxed">
                    <HighlightedText text={activeChapter.summary} query={searchQuery} />
                  </p>
                </section>

                <section id="sec-autoevaluacion" className="mt-6 space-y-2">
                  <h3 className="text-lg font-bold text-teal-800 dark:text-teal-400">
                    7. Autoevaluación
                  </h3>
                  <ol className="list-decimal space-y-1 pl-5">
                    {activeChapter.selfAssessment.map((q, idx) => (
                      <li key={idx}>
                        <HighlightedText text={q} query={searchQuery} />
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </article>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              Aún no hay capítulos registrados en esta asignatura. Usa &quot;Nuevo capítulo / Editor&quot; para crear el primero.
            </div>
          )}

          {/* Figures & Image Manager */}
          <div id="sec-figuras">
            <ImageManager
              subjectId={subject.correlative}
              chapterId={activeChapter?.id}
              figures={chapterFigures}
              onAddFigure={onAddFigure}
            />
          </div>

          {/* APA 7 References & Validator */}
          <div id="sec-referencias">
            <Apa7Manager
              subjectId={subject.correlative}
              activeChapter={activeChapter}
              references={references}
              citations={citations}
              onAddReference={onAddReference}
              onAddCitation={onAddCitation}
            />
          </div>

          {/* Margin / Personal Notes for Chapter */}
          <section
            aria-labelledby="chapter-notes-heading"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 id="chapter-notes-heading" className="text-base font-bold text-slate-900 dark:text-slate-100">
              Notas personales y anotaciones al margen ({chapterNotes.length})
            </h3>
            <form onSubmit={handleSaveNote} className="mt-3 space-y-2">
              <div className="grid gap-2 md:grid-cols-2">
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Título de la nota *"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={noteTags}
                  onChange={(e) => setNoteTags(e.target.value)}
                  placeholder="Etiquetas (separadas por coma)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <textarea
                rows={2}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Escribe tu apunte o recordatorio..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
              >
                Guardar nota personal
              </button>
            </form>
            {chapterNotes.length > 0 && (
              <ul className="mt-4 space-y-2">
                {chapterNotes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-slate-900 dark:text-slate-100">
                        {note.title}
                      </strong>
                      <span className="text-slate-500">
                        {new Date(note.updatedAt).toLocaleDateString("es-SV")}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{note.content}</p>
                    {note.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {note.tags.map((tag) => (
                          <Badge key={tag} variant="neutral">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
