"use client";

import { useEffect, useMemo, useState } from "react";
import { SUBJECT_CONTENT_MINIMUMS, getStageForYear } from "@/data/med8es-pensum";
import { isValidDoiFormat, validateApa7Chapter } from "@/lib/portal/apa7";
import {
  getCompletenessBlockers,
} from "@/lib/portal/completeness";
import { validateFigureMetadata } from "@/lib/portal/images";
import {
  importCurriculumJsonOrCsv,
  importFlashcardsJsonOrCsv,
  importQuestionsCsv,
  importQuestionsJson,
  importTheoryDocx,
  importTheoryHtml,
  importTheoryMarkdown,
  importTheoryPdfText,
} from "@/lib/portal/importers";
import { downloadBlob } from "@/lib/portal/pdfExport";
import { usePortal } from "@/lib/portal/store";
import { Badge } from "@/components/ui/Badge";
import type {
  FlashcardType,
  OptionLetter,
  SubjectStatus,
  UserRole,
} from "@/types/portal";

type AdminTab =
  | "importadores"
  | "completitud"
  | "apa7"
  | "imagenes"
  | "malla"
  | "crud"
  | "respaldos";

type ImportKind =
  | "auto"
  | "flashcards"
  | "preguntas_csv"
  | "preguntas_json"
  | "teoria_md"
  | "teoria_html"
  | "teoria_pdf"
  | "malla";

const ROLE_OPTIONS: ReadonlyArray<{ id: UserRole; label: string }> = [
  { id: "estudiante", label: "Estudiante" },
  { id: "docente", label: "Docente" },
  { id: "administrador", label: "Administrador" },
  { id: "invitado", label: "Invitado" },
];

export function AdminView() {
  const {
    state,
    role,
    setRole,
    subjectStatuses,
    setSubjectStatus,
    addTheoryChapter,
    addReference,
    addFigure,
    addFlashcard,
    addQuestion,
    addGlossaryTerm,
    importBatch,
    getSubjectContentProgress,
    ensureSubjectLoaded,
    markSubjectContentComplete,
    exportBackupJson,
    importBackupJson,
    clearLocalData,
  } = usePortal();

  const [activeTab, setActiveTab] = useState<AdminTab>("importadores");
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(1);

  const isPrivileged = role === "administrador" || role === "docente";

  // Importer state
  const [importKind, setImportKind] = useState<ImportKind>("auto");
  const [importText, setImportText] = useState("");
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    message: string;
    details: string[];
  } | null>(null);

  // APA 7 state
  const [apaAuthor, setApaAuthor] = useState("");
  const [apaYear, setApaYear] = useState("2025");
  const [apaTitle, setApaTitle] = useState("");
  const [apaSource, setApaSource] = useState("");
  const [apaDoi, setApaDoi] = useState("");
  const [apaFeedback, setApaFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Image Manager state
  const [figTitle, setFigTitle] = useState("");
  const [figAlt, setFigAlt] = useState("");
  const [figCaption, setFigCaption] = useState("");
  const [figSource, setFigSource] = useState("");
  const [figAuthor, setFigAuthor] = useState("");
  const [figLicense, setFigLicense] = useState("CC BY-SA 4.0");
  const [figLicenseUrl, setFigLicenseUrl] = useState(
    "https://creativecommons.org/licenses/by-sa/4.0/"
  );
  const [figUrl, setFigUrl] = useState("/icons/icon-192.png");
  const [figFeedback, setFigFeedback] = useState<string | null>(null);

  // Quick CRUD state
  const [crudType, setCrudType] = useState<
    "teoria" | "pregunta" | "flashcard" | "glosario"
  >("flashcard");
  const [crudField1, setCrudField1] = useState("");
  const [crudField2, setCrudField2] = useState("");
  const [crudCorrectOpt, setCrudCorrectOpt] = useState<OptionLetter>("A");
  const [crudCardType, setCrudCardType] = useState<FlashcardType>("basica");
  const [crudFeedback, setCrudFeedback] = useState<string | null>(null);

  // Completeness gate state
  const [gateFeedback, setGateFeedback] = useState<string | null>(null);

  // Backup state
  const [backupJsonInput, setBackupJsonInput] = useState("");
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);

  useEffect(() => {
    void ensureSubjectLoaded(selectedSubjectId);
  }, [selectedSubjectId, ensureSubjectLoaded]);

  const selectedSubject = useMemo(
    () =>
      state.subjects.find((s) => s.correlative === selectedSubjectId) ??
      state.subjects[0],
    [state.subjects, selectedSubjectId]
  );

  const subjectProgress = useMemo(
    () => getSubjectContentProgress(selectedSubjectId),
    [selectedSubjectId, getSubjectContentProgress]
  );

  const completenessBlockers = useMemo(
    () => getCompletenessBlockers(subjectProgress),
    [subjectProgress]
  );

  const isAlreadyMarkedComplete = state.completedContentSubjects.includes(
    selectedSubjectId
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = file.name.toLowerCase();

    try {
      if (name.endsWith(".docx")) {
        const buffer = await file.arrayBuffer();
        const res = await importTheoryDocx(buffer, selectedSubjectId);
        importBatch({
          theoryChapters: [res.chapter],
          references: res.references,
        });
        setImportFeedback({
          ok: true,
          message: `Importado con éxito (DOCX): "${res.chapter.title}" (${res.chapter.wordCount} palabras, ${res.references.length} referencias).`,
          details: res.warnings,
        });
        return;
      }

      if (name.endsWith(".pdf")) {
        const buffer = await file.arrayBuffer();
        const res = importTheoryPdfText(buffer, selectedSubjectId);
        importBatch({
          theoryChapters: [res.chapter],
          references: res.references,
        });
        setImportFeedback({
          ok: true,
          message: `Importado con éxito (PDF texto): "${res.chapter.title}" (${res.chapter.wordCount} palabras).`,
          details: res.warnings,
        });
        return;
      }

      const text = await file.text();
      setImportText(text);
      if (name.endsWith(".md")) setImportKind("teoria_md");
      else if (name.endsWith(".html") || name.endsWith(".htm"))
        setImportKind("teoria_html");
      else setImportKind("auto");
    } catch (err) {
      setImportFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "No se pudo leer el archivo seleccionado.",
        details: [],
      });
    }
  };

  const handleRunImport = () => {
    const text = importText.trim();
    if (!text) {
      setImportFeedback({
        ok: false,
        message: "Error: pega contenido o sube un archivo antes de validar.",
        details: [],
      });
      return;
    }

    let resolvedKind = importKind;
    if (resolvedKind === "auto") {
      if (text.startsWith("[") || text.startsWith("{")) {
        if (/"optionA"|"correctOption"|"questions"/i.test(text)) {
          resolvedKind = "preguntas_json";
        } else if (/"correlative"|"subjects"/i.test(text)) {
          resolvedKind = "malla";
        } else {
          resolvedKind = "flashcards";
        }
      } else if (/^\s*<(!doctype|html|h1|h2|p|div)/i.test(text)) {
        resolvedKind = "teoria_html";
      } else if (/^\s*#\s+/m.test(text)) {
        resolvedKind = "teoria_md";
      } else if (/optionA|correctOption/i.test(text.split("\n")[0] ?? "")) {
        resolvedKind = "preguntas_csv";
      } else if (/correlative.*code.*uv/i.test(text.split("\n")[0] ?? "")) {
        resolvedKind = "malla";
      } else {
        resolvedKind = "flashcards";
      }
    }

    if (resolvedKind === "flashcards") {
      const res = importFlashcardsJsonOrCsv(
        text,
        selectedSubjectId,
        state.flashcards
      );
      if (res.flashcards.length > 0) {
        importBatch({ flashcards: res.flashcards });
      }
      setImportFeedback({
        ok: res.flashcards.length > 0 && res.errors.length === 0,
        message:
          res.flashcards.length > 0
            ? `Importado con éxito: ${res.flashcards.length} elemento(s) válido(s).` +
              (res.duplicatesSkipped > 0
                ? ` (${res.duplicatesSkipped} duplicado(s) rechazado(s))`
                : "")
            : `Importación bloqueada: ${res.errors[0]?.message ?? "sin elementos válidos."}`,
        details: res.errors.map((err) => `Fila ${err.row}: ${err.message}`),
      });
      return;
    }

    if (resolvedKind === "preguntas_csv" || resolvedKind === "preguntas_json") {
      const res =
        resolvedKind === "preguntas_csv"
          ? importQuestionsCsv(text, selectedSubjectId)
          : importQuestionsJson(text, selectedSubjectId);
      if (res.questions.length > 0) {
        importBatch({ questions: res.questions });
      }
      setImportFeedback({
        ok: res.questions.length > 0 && res.errors.length === 0,
        message:
          res.questions.length > 0
            ? `Importado con éxito: ${res.questions.length} pregunta(s) de 6 opciones válida(s).`
            : `Error de validación: ${res.errors[0]?.message ?? "preguntas inválidas."}`,
        details: res.errors.map((err) => err.message),
      });
      return;
    }

    if (resolvedKind === "malla") {
      const res = importCurriculumJsonOrCsv(text);
      setImportFeedback({
        ok: res.valid,
        message: res.valid
          ? `Malla de asignaturas válida: ${res.subjects.length} asignaturas verificadas.`
          : `Esquema de malla inválido (${res.errors.length} error(es)).`,
        details: res.errors,
      });
      return;
    }

    const theoryRes =
      resolvedKind === "teoria_html"
        ? importTheoryHtml(text, selectedSubjectId)
        : resolvedKind === "teoria_pdf"
          ? importTheoryPdfText(text, selectedSubjectId)
          : importTheoryMarkdown(text, selectedSubjectId);

    importBatch({
      theoryChapters: [theoryRes.chapter],
      references: theoryRes.references,
    });
    setImportFeedback({
      ok: true,
      message: `Importado con éxito: capítulo "${theoryRes.chapter.title}" (${theoryRes.chapter.wordCount} palabras).`,
      details: theoryRes.warnings,
    });
  };

  const handleValidateApa7 = (e: React.FormEvent) => {
    e.preventDefault();
    if (apaDoi.trim().length > 0 && !isValidDoiFormat(apaDoi)) {
      setApaFeedback({
        ok: false,
        message: `DOI inválido: "${apaDoi}". Debe cumplir el formato 10.xxxx/...`,
      });
      return;
    }

    if (!apaAuthor.trim() || !apaTitle.trim() || !apaSource.trim()) {
      setApaFeedback({
        ok: false,
        message: "Error: autor, título y fuente son campos APA 7 obligatorios.",
      });
      return;
    }

    const newRefId = `ref-adm-${Date.now()}`;
    const newRef = {
      id: newRefId,
      subjectId: selectedSubjectId,
      authors: [apaAuthor.trim()],
      year: apaYear.trim() || "2025",
      title: apaTitle.trim(),
      source: apaSource.trim(),
      doi: apaDoi.trim() || undefined,
      type: "articulo" as const,
      apa_formatted: `${apaAuthor.trim()} (${apaYear.trim() || "2025"}). ${apaTitle.trim()}. ${apaSource.trim()}.`,
      valid: true,
      review_status: "validado" as const,
    };

    addReference(newRef);

    const sampleChap = state.theoryChapters.find(
      (c) => c.subjectId === selectedSubjectId
    );
    if (sampleChap) {
      const check = validateApa7Chapter(
        sampleChap,
        [...state.references.filter((r) => r.subjectId === selectedSubjectId), newRef],
        state.citations
      );
      if (!check.canPublish) {
        setApaFeedback({
          ok: false,
          message: `Referencia guardada, pero la publicación del capítulo sigue bloqueada: ${check.errors[0]?.message ?? "existen referencias no citadas en texto."}`,
        });
        return;
      }
    }

    setApaFeedback({
      ok: true,
      message: "Referencia APA 7 validada y agregada correctamente.",
    });
    setApaAuthor("");
    setApaTitle("");
    setApaSource("");
    setApaDoi("");
  };

  const handleAddFigure = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateFigureMetadata({
      title: figTitle,
      alt_text: figAlt,
      caption: figCaption,
      source: figSource,
      author: figAuthor,
      license: figLicense,
      license_url: figLicenseUrl,
    });

    if (!validation.valid) {
      setFigFeedback(`Bloqueado: ${validation.errors.join(" ")}`);
      return;
    }

    addFigure({
      id: `fig-adm-${Date.now()}`,
      subjectId: selectedSubjectId,
      title: figTitle.trim(),
      description: figCaption.trim(),
      alt_text: figAlt.trim(),
      caption: figCaption.trim(),
      file_url: figUrl.trim() || "/icons/icon-192.png",
      source: figSource.trim(),
      author: figAuthor.trim(),
      license: figLicense.trim(),
      license_url: figLicenseUrl.trim(),
      review_status: "validado",
      created_at: new Date().toISOString(),
    });
    setFigFeedback("Figura validada con licencia y texto alternativo agregada.");
    setFigTitle("");
    setFigAlt("");
    setFigCaption("");
    setFigSource("");
    setFigAuthor("");
  };

  const handleCrudSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPrivileged) {
      setCrudFeedback(
        "Permiso denegado: cambia el rol activo a Docente o Administrador para crear registros."
      );
      return;
    }
    const f1 = crudField1.trim();
    const f2 = crudField2.trim();
    if (!f1 || !f2) {
      setCrudFeedback("Completa ambos campos obligatorios.");
      return;
    }

    const now = new Date().toISOString();
    if (crudType === "flashcard") {
      addFlashcard({
        id: `fc-adm-${Date.now()}`,
        subjectId: selectedSubjectId,
        type: crudCardType,
        front: f1,
        back: f2,
        tags: [],
        difficulty: "basica",
        source: "Administración Med8ES",
        review_status: "validado",
        created_at: now,
        algorithm: "sm2",
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        dueDate: now,
        lapses: 0,
        state: "new",
      });
    } else if (crudType === "glosario") {
      addGlossaryTerm({
        id: `gl-adm-${Date.now()}`,
        subjectId: selectedSubjectId,
        term: f1,
        definition: f2,
        synonyms: [],
        abbreviations: [],
        reviewStatus: "validado",
        createdAt: now,
      });
    } else if (crudType === "pregunta") {
      addQuestion({
        id: `q-adm-${Date.now()}`,
        subjectId: selectedSubjectId,
        stem: f1,
        options: {
          A: "Opción A (editar)",
          B: "Opción B (editar)",
          C: "Opción C (editar)",
          D: "Opción D (editar)",
          E: "Opción E (editar)",
          F: "Opción F (editar)",
        },
        correctOption: crudCorrectOpt,
        explanation: f2,
        difficulty: "intermedia",
        cognitiveLevel: "aplicar",
        source: "Administración Med8ES",
        reviewStatus: "borrador",
        author: role,
        createdAt: now,
      });
    } else {
      addTheoryChapter({
        id: `chap-adm-${Date.now()}`,
        subjectId: selectedSubjectId,
        title: f1,
        slug: f1.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        order: 1,
        introduction: f2,
        objectives: [`Objetivo general de ${f1}`],
        development: f2,
        keyConcepts: [f1],
        clinicalExamples: [],
        summary: f2.slice(0, 120),
        selfAssessment: [],
        contentMarkdown: `# ${f1}\n\n${f2}`,
        wordCount: f2.split(/\s+/).filter(Boolean).length,
        status: "borrador",
        version: "1.0.0",
        authorId: role,
        aiAssisted: false,
      });
    }

    setCrudFeedback(`Registro de tipo "${crudType}" creado correctamente.`);
    setCrudField1("");
    setCrudField2("");
  };

  const handleMarkComplete = () => {
    const res = markSubjectContentComplete(selectedSubjectId);
    setGateFeedback(
      res.ok
        ? `Asignatura #${selectedSubjectId} marcada como "contenido completo".`
        : res.reason ?? "No cumple los mínimos obligatorios."
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Role Gate Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge variant="teal">Módulo 8 · Administración y Calidad</Badge>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Panel de Administración, Importadores y Control de Completitud
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Gestión de asignaturas, importadores (CSV, JSON, Markdown, HTML, DOCX, PDF), validador APA 7, licencias de imágenes y bloqueo de contenido completo.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Selector de Rol Activo:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`min-h-8 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    role === opt.id
                      ? "bg-teal-700 text-white dark:bg-teal-600"
                      : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!isPrivileged && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>Aviso de permisos ({role}):</strong> estás en modo de pre-validación y vista previa. Cambia el rol a{" "}
            <strong>Docente</strong> o <strong>Administrador</strong> para habilitar edición completa de CRUD y marcado oficial.
          </div>
        )}

        {/* Subject Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label
            htmlFor="admin-subject-select"
            className="text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Asignatura activa:
          </label>
          <select
            id="admin-subject-select"
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
            className="w-full min-w-0 max-w-md flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {state.subjects.map((s) => (
              <option key={s.correlative} value={s.correlative}>
                #{s.correlative} · {s.code} · {s.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Secciones de administración"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            ["importadores", "Importadores (CSV/JSON/MD/DOCX/PDF)"],
            ["completitud", "Completitud y Mínimos"],
            ["apa7", "Teoría y Citas APA 7"],
            ["imagenes", "Imágenes y Licencias"],
            ["malla", "Malla / Asignaturas"],
            ["crud", "CRUD Contenido"],
            ["respaldos", "Respaldos y Changelog"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`min-h-9 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              activeTab === id
                ? "bg-teal-700 text-white dark:bg-teal-600"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Importers */}
      {activeTab === "importadores" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Importadores con Pre-validación (CSV, JSON, Markdown, HTML, DOCX, PDF)
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Procesamiento 100% local en el navegador: valida 6 opciones (A–F), duplicados de flashcards/preguntas, estructura de capítulos y grafo DAG de asignaturas.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="import-kind-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tipo de importación
              </label>
              <select
                id="import-kind-select"
                value={importKind}
                onChange={(e) => setImportKind(e.target.value as ImportKind)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="auto">Detección automática (CSV / JSON / MD / HTML)</option>
                <option value="flashcards">Flashcards (CSV o JSON + detector duplicados)</option>
                <option value="preguntas_csv">Preguntas 6 opciones (CSV)</option>
                <option value="preguntas_json">Preguntas 6 opciones (JSON)</option>
                <option value="teoria_md">Teoría (Markdown # / ## / ###)</option>
                <option value="teoria_html">Teoría (HTML)</option>
                <option value="teoria_pdf">Teoría (Texto extraído de PDF)</option>
                <option value="malla">Malla de Asignaturas (CSV / JSON)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="import-file-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cargar archivo (.csv, .json, .md, .html, .docx, .pdf)
              </label>
              <input
                id="import-file-input"
                type="file"
                accept=".csv,.json,.md,.html,.htm,.docx,.pdf,.txt"
                onChange={handleFileUpload}
                className="mt-1 block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-teal-800 dark:text-slate-300 dark:file:bg-teal-950 dark:file:text-teal-200"
              />
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="import-textarea"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Contenido a validar e importar
            </label>
            <textarea
              id="import-textarea"
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Pega aquí CSV (ej. front,back,type) o JSON (ej. [{"subjectId":1,"front":"...","back":"..."}]) o Markdown (# Título)...'
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunImport}
              className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Validar e Importar
            </button>
          </div>

          {importFeedback && (
            <div
              className={`mt-4 rounded-xl border p-4 text-xs ${
                importFeedback.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200"
              }`}
            >
              <p className="font-bold">{importFeedback.message}</p>
              {importFeedback.details.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {importFeedback.details.slice(0, 8).map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Content-Completeness Gate */}
      {activeTab === "completitud" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Control de Completitud de Contenido — #{selectedSubject?.correlative}{" "}
                {selectedSubject?.name}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Bloquea marcar una asignatura como &quot;contenido completo&quot; hasta cumplir los 4 mínimos obligatorios y validar APA 7 / licencias de imágenes.
              </p>
            </div>
            <Badge variant={subjectProgress.canMarkComplete ? "estable" : "alerta"}>
              {subjectProgress.completionPercentage}% completado
            </Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Teoría (palabras)</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {subjectProgress.theoryWordCount.toLocaleString("es-ES")} /{" "}
                {SUBJECT_CONTENT_MINIMUMS.theoryWords.toLocaleString("es-ES")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Preguntas (6 opciones)</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {subjectProgress.questionsCount.toLocaleString("es-ES")} /{" "}
                {SUBJECT_CONTENT_MINIMUMS.questions.toLocaleString("es-ES")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Flashcards SRS</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {subjectProgress.flashcardsCount.toLocaleString("es-ES")} /{" "}
                {SUBJECT_CONTENT_MINIMUMS.flashcards.toLocaleString("es-ES")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Términos de Glosario</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {subjectProgress.glossaryCount.toLocaleString("es-ES")} /{" "}
                {SUBJECT_CONTENT_MINIMUMS.glossaryTerms}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-bold">Bloqueadores actuales:</p>
            {completenessBlockers.length === 0 ? (
              <p className="mt-1 text-emerald-700 dark:text-emerald-300">
                Ningún bloqueador: todos los mínimos y validaciones están completos.
              </p>
            ) : (
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                {completenessBlockers.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!subjectProgress.canMarkComplete || isAlreadyMarkedComplete}
              onClick={handleMarkComplete}
              className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-600"
            >
              {isAlreadyMarkedComplete
                ? "✓ Contenido completo confirmado"
                : "Marcar como contenido completo"}
            </button>
            {gateFeedback && (
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {gateFeedback}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Tab 3: APA 7 Validator */}
      {activeTab === "apa7" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Validador de Citas y Referencias APA 7
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Verifica formato de DOI (10.xxxx/...), campos obligatorios y correspondencia con citas en el texto.
          </p>

          <form onSubmit={handleValidateApa7} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="apa-author"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Autor(es)
              </label>
              <input
                id="apa-author"
                type="text"
                value={apaAuthor}
                onChange={(e) => setApaAuthor(e.target.value)}
                placeholder="Ej. Kasper, D. L., Fauci, A. S."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="apa-year"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Año
              </label>
              <input
                id="apa-year"
                type="text"
                value={apaYear}
                onChange={(e) => setApaYear(e.target.value)}
                placeholder="2025"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="apa-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Título de la obra
              </label>
              <input
                id="apa-title"
                type="text"
                value={apaTitle}
                onChange={(e) => setApaTitle(e.target.value)}
                placeholder="Principios de Medicina Interna"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="apa-source"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fuente / Editorial / Revista
              </label>
              <input
                id="apa-source"
                type="text"
                value={apaSource}
                onChange={(e) => setApaSource(e.target.value)}
                placeholder="McGraw-Hill Education"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="apa-doi"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                DOI (opcional, formato 10.xxxx/...)
              </label>
              <input
                id="apa-doi"
                type="text"
                value={apaDoi}
                onChange={(e) => setApaDoi(e.target.value)}
                placeholder="10.1000/xyz123"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
              >
                Validar y agregar referencia APA 7
              </button>
            </div>
          </form>

          {apaFeedback && (
            <div
              className={`mt-4 rounded-xl border p-3 text-xs font-semibold ${
                apaFeedback.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200"
              }`}
            >
              {apaFeedback.message}
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Images & Licenses */}
      {activeTab === "imagenes" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Gestor de Imágenes y Licencias
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Exige título, texto alternativo (`alt_text`), pie de figura, autor, fuente y licencia verificable.
          </p>

          <form onSubmit={handleAddFigure} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={figTitle}
              onChange={(e) => setFigTitle(e.target.value)}
              placeholder="Título de la figura"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figAlt}
              onChange={(e) => setFigAlt(e.target.value)}
              placeholder="Texto alternativo (alt_text)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figCaption}
              onChange={(e) => setFigCaption(e.target.value)}
              placeholder="Pie de figura (caption)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figAuthor}
              onChange={(e) => setFigAuthor(e.target.value)}
              placeholder="Autor / Creador"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figSource}
              onChange={(e) => setFigSource(e.target.value)}
              placeholder="Fuente (ej. Wikimedia Commons)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figLicense}
              onChange={(e) => setFigLicense(e.target.value)}
              placeholder="Licencia (ej. CC BY-SA 4.0)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figLicenseUrl}
              onChange={(e) => setFigLicenseUrl(e.target.value)}
              placeholder="URL de licencia (https://...)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={figUrl}
              onChange={(e) => setFigUrl(e.target.value)}
              placeholder="URL de archivo o ruta local"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
              >
                Validar y registrar figura
              </button>
            </div>
          </form>

          {figFeedback && (
            <p className="mt-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
              {figFeedback}
            </p>
          )}
        </section>
      )}

      {/* Tab 5: Malla / Asignaturas */}
      {activeTab === "malla" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Asignaturas — Doctorado en Medicina
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Control de estado por asignatura respetando el grafo acíclico de prerrequisitos.
          </p>
          <div className="mt-4 max-h-96 overflow-y-auto">
            <table className="min-w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Asignatura</th>
                  <th className="px-3 py-2">Etapa</th>
                  <th className="px-3 py-2">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.subjects.map((s) => {
                  const st = subjectStatuses[s.correlative] ?? "no_iniciada";
                  return (
                    <tr key={s.correlative}>
                      <td className="px-3 py-2 font-bold">{s.correlative}</td>
                      <td className="px-3 py-2">{s.code}</td>
                      <td className="px-3 py-2">{s.name}</td>
                      <td className="px-3 py-2">{getStageForYear(s.year).name}</td>
                      <td className="px-3 py-2">
                        <select
                          aria-label={`Estado ${s.name}`}
                          disabled={!isPrivileged || st === "bloqueada"}
                          value={st}
                          onChange={(e) =>
                            setSubjectStatus(
                              s.correlative,
                              e.target.value as SubjectStatus
                            )
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="no_iniciada">No iniciada</option>
                          <option value="en_curso">En curso</option>
                          <option value="aprobada">Aprobada</option>
                          <option value="bloqueada" disabled>
                            Bloqueada
                          </option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 6: CRUD Contenido */}
      {activeTab === "crud" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Creación Rápida de Contenido (Teoría, Preguntas, Flashcards, Glosario)
          </h2>
          <form onSubmit={handleCrudSubmit} className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Tipo de contenido"
                value={crudType}
                onChange={(e) =>
                  setCrudType(
                    e.target.value as "teoria" | "pregunta" | "flashcard" | "glosario"
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="flashcard">Flashcard</option>
                <option value="glosario">Término de Glosario</option>
                <option value="pregunta">Pregunta (6 opciones)</option>
                <option value="teoria">Capítulo de Teoría</option>
              </select>

              {crudType === "flashcard" && (
                <select
                  aria-label="Tipo de flashcard"
                  value={crudCardType}
                  onChange={(e) => setCrudCardType(e.target.value as FlashcardType)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="basica">Básica</option>
                  <option value="cloze">Cloze</option>
                  <option value="imagen">Imagen</option>
                  <option value="caso_clinico">Caso clínico</option>
                  <option value="definicion">Definición</option>
                </select>
              )}

              {crudType === "pregunta" && (
                <select
                  aria-label="Opción correcta"
                  value={crudCorrectOpt}
                  onChange={(e) =>
                    setCrudCorrectOpt(e.target.value as OptionLetter)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {(["A", "B", "C", "D", "E", "F"] as const).map((l) => (
                    <option key={l} value={l}>
                      Correcta: {l}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <input
              type="text"
              value={crudField1}
              onChange={(e) => setCrudField1(e.target.value)}
              placeholder={
                crudType === "flashcard"
                  ? "Frente de la tarjeta"
                  : crudType === "glosario"
                    ? "Término médico"
                    : crudType === "pregunta"
                      ? "Enunciado clínico"
                      : "Título del capítulo"
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <textarea
              rows={3}
              value={crudField2}
              onChange={(e) => setCrudField2(e.target.value)}
              placeholder={
                crudType === "flashcard"
                  ? "Reverso / respuesta"
                  : crudType === "glosario"
                    ? "Definición detallada"
                    : crudType === "pregunta"
                      ? "Explicación / justificación clínica"
                      : "Contenido en Markdown"
              }
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Guardar registro
            </button>
          </form>

          {crudFeedback && (
            <p className="mt-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
              {crudFeedback}
            </p>
          )}
        </section>
      )}

      {/* Tab 7: Backups & Changelog */}
      {activeTab === "respaldos" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Respaldos JSON y Registro de Cambios (Changelog)
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const json = exportBackupJson();
                const blob = new Blob([json], { type: "application/json" });
                downloadBlob(blob, "med8es-respaldo.json");
                setBackupFeedback("Respaldo JSON exportado.");
              }}
              className="min-h-9 rounded-xl bg-teal-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Exportar respaldo JSON
            </button>
            <button
              type="button"
              onClick={() => {
                clearLocalData();
                setBackupFeedback("Datos locales y estado restablecidos.");
              }}
              className="min-h-9 rounded-xl border border-rose-300 bg-rose-50 px-4 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              Borrar datos locales
            </button>
          </div>

          <div className="mt-4 space-y-2">
            <textarea
              rows={4}
              value={backupJsonInput}
              onChange={(e) => setBackupJsonInput(e.target.value)}
              placeholder="Pega aquí un respaldo JSON exportado para restaurarlo..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                const res = importBackupJson(backupJsonInput);
                setBackupFeedback(
                  res.ok
                    ? "Respaldo JSON restaurado correctamente."
                    : res.error ?? "Error al restaurar."
                );
              }}
              className="min-h-9 rounded-xl border border-slate-300 px-4 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Restaurar respaldo JSON
            </button>
            {backupFeedback && (
              <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                {backupFeedback}
              </p>
            )}
          </div>

          <h3 className="mt-6 text-sm font-bold text-slate-900 dark:text-white">
            Changelog de Auditoría ({state.auditLog.length} evento(s))
          </h3>
          <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto text-xs">
            {state.auditLog.length === 0 ? (
              <li className="text-slate-500">Sin eventos registrados aún.</li>
            ) : (
              state.auditLog.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <span className="font-bold">[{entry.actorRole}]</span>{" "}
                  {entry.summary}{" "}
                  <span className="text-[10px] text-slate-500">
                    ({entry.timestamp.slice(0, 19).replace("T", " ")})
                  </span>
                </li>
              ))
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
