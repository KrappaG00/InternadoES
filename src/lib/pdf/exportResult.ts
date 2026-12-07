import type { ExamResult } from "@/lib/simulator/engine";

export interface PdfExportOptions {
  includeMissedDetails: boolean;
  displayName?: string;
  scopeLabel?: string;
}

const SYMBOL_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/≥/g, ">="],
  [/≤/g, "<="],
  [/→/g, "->"],
  [/←/g, "<-"],
  [/±/g, "+/-"],
  [/↑/g, "^"],
  [/↓/g, "v"],
  [/×/g, "x"],
  [/÷/g, "/"],
  [/≠/g, "!="],
  [/≈/g, "~"],
  [/[—–]/g, "-"],
  [/[“”]/g, '"'],
  [/[‘’]/g, "'"],
  [/…/g, "..."],
  [/•/g, "*"],
  [/\u03bc/g, "u"],
  [/α/g, "alfa"],
  [/β/g, "beta"],
  [/Δ/g, "Delta"],
];

/**
 * Normalizes Unicode clinical/mathematical symbols unsupported by jsPDF's WinAnsi
 * Helvetica font into clean ASCII, while preserving Spanish accents (áéíóúüñ¿¡).
 */
export function sanitizeMedicalTextForPdf(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export async function exportSimulatorResultPdf(
  result: ExamResult,
  options: PdfExportOptions
): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
  });

  const clean = sanitizeMedicalTextForPdf;
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text("InternadoES - Simulador MINSAL 2027", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    clean("Reporte de Resultados (Generado 100% localmente, sin almacenamiento en servidor)"),
    14,
    24
  );

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 27, pageWidth - 14, 27);

  // Metadata & KPIs
  let cursorY = 34;
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);

  const metaLines: string[] = [
    `Fecha: ${new Date(result.completedAt).toLocaleString("es-SV")}`,
    `Modo: ${result.mode === "estudio" ? "Estudio (Feedback inmediato)" : "Examen (Simulacro real)"}`,
  ];
  if (options.displayName?.trim()) {
    metaLines.unshift(`Aspirante: ${clean(options.displayName.trim())}`);
  }
  if (options.scopeLabel?.trim()) {
    metaLines.push(`Alcance: ${clean(options.scopeLabel.trim())}`);
  }

  for (const line of metaLines) {
    doc.text(line, 14, cursorY);
    cursorY += 5.5;
  }

  cursorY += 2;
  autoTable(doc, {
    startY: cursorY,
    head: [["Preguntas", "Correctas", "Incorrectas", "Sin responder", "Porcentaje", "Nota (0-10)", "Tiempo"]],
    body: [
      [
        String(result.totalQuestions),
        String(result.correctCount),
        String(result.incorrectCount),
        String(result.unansweredCount),
        `${result.percentage.toFixed(2)}%`,
        result.gradeOnTen.toFixed(2),
        formatDuration(result.elapsedSeconds),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, halign: "center" },
    margin: { left: 14, right: 14 },
  });

  // Area breakdown
  const areaRows = Object.entries(result.byArea).map(([areaId, entry]) => [
    clean(areaId),
    String(entry.total),
    String(entry.correct),
    String(entry.incorrect),
    `${entry.percentage.toFixed(1)}%`,
  ]);

  if (areaRows.length > 0) {
    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Desglose por Area Clinica", 14, lastY + 10);

    autoTable(doc, {
      startY: lastY + 13,
      head: [["Area", "Total", "Correctas", "Incorrectas", "Acierto"]],
      body: areaRows,
      theme: "striped",
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
  }

  // Topic breakdown
  const topicRows = Object.entries(result.byTopic).map(([topicId, entry]) => [
    clean(topicId),
    String(entry.total),
    String(entry.correct),
    String(entry.incorrect),
    `${entry.percentage.toFixed(1)}%`,
  ]);

  if (topicRows.length > 0) {
    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Desglose por Tema", 14, lastY + 10);

    autoTable(doc, {
      startY: lastY + 13,
      head: [["Tema", "Total", "Correctas", "Incorrectas", "Acierto"]],
      body: topicRows,
      theme: "striped",
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      margin: { left: 14, right: 14 },
    });
  }

  // Optional missed question details
  if (options.includeMissedDetails && result.missedQuestions.length > 0) {
    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(
      `Revision de Preguntas Falladas / Omitidas (${result.missedQuestions.length})`,
      14,
      18
    );

    const missedRows = result.missedQuestions.map((m, idx) => [
      String(idx + 1),
      clean(m.question.stem),
      m.selectedLetter
        ? `${m.selectedLetter}) ${clean(m.selectedText ?? "")}`
        : "Sin responder",
      `${m.correctLetter}) ${clean(m.correctText)}`,
      `${clean(m.question.explanation)}\nRef: ${clean(m.question.reference)}`,
    ]);

    autoTable(doc, {
      startY: 23,
      head: [["#", "Pregunta", "Tu Respuesta", "Correcta", "Justificacion y Referencia"]],
      body: missedRows,
      theme: "grid",
      headStyles: { fillColor: [185, 28, 28], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, valign: "top" },
      columnStyles: {
        0: { cellWidth: 8 },
        1: { cellWidth: 48 },
        2: { cellWidth: 32 },
        3: { cellWidth: 32 },
        4: { cellWidth: "auto" },
      },
      margin: { left: 14, right: 14 },
    });
  }

  const blob = doc.output("blob") as Blob;

  // Trigger client-side download in browser environments
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `InternadoES-Resultado-${result.sessionId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return blob;
}
