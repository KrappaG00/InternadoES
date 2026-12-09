import { sanitizeMedicalTextForPdf } from "@/lib/pdf/exportResult";
import { formatApa7Reference } from "@/lib/portal/apa7";
import { numberFiguresInChapter } from "@/lib/portal/images";
import type {
  Figure,
  GlossaryTerm,
  Reference,
  Subject,
  TheoryChapter,
} from "@/types/portal";

export async function exportTheoryChapterPdf(
  subject: Subject,
  chapter: TheoryChapter,
  references: Reference[],
  figures: Figure[] = []
): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const clean = sanitizeMedicalTextForPdf;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  // =========================================================================
  // 1. Cover Page
  // =========================================================================
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 38, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(clean("UNIVERSIDAD DE EL SALVADOR - FACULTAD DE MEDICINA"), margin, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(clean("Doctorado en Medicina | Plan de Estudio D00101 (2025)"), margin, 24);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(clean(chapter.title), maxWidth);
  doc.text(titleLines, margin, 62);

  let coverY = 62 + titleLines.length * 9 + 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(51, 65, 85);
  doc.text(
    clean(`Asignatura: #${subject.correlative} ${subject.name} (${subject.code})`),
    margin,
    coverY
  );
  coverY += 7;
  doc.text(
    clean(`Ciclo ${subject.cycleLabel ?? subject.cycle} (Año ${subject.year}) | ${subject.uv} UV`),
    margin,
    coverY
  );

  coverY += 16;
  autoTable(doc, {
    startY: coverY,
    head: [["Metadato editorial", "Valor"]],
    body: [
      ["Versión", clean(chapter.version)],
      ["Estado de revisión", clean(chapter.status)],
      ["Autor", clean(chapter.authorId)],
      ["Revisor", clean(chapter.reviewerId ?? "Pendiente de asignación")],
      ["Última revisión", clean(chapter.lastReviewedAt ?? "No registrada")],
      ["Palabras estimadas", String(chapter.wordCount)],
      [
        "Asistencia de IA",
        chapter.aiAssisted
          ? "Borrador generado con asistencia de IA, pendiente de validación"
          : "No",
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 3 },
    margin: { left: margin, right: margin },
  });

  doc.setFillColor(254, 243, 199);
  doc.roundedRect(margin, pageHeight - 44, maxWidth, 24, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(120, 53, 15);
  doc.text(clean("AVISO ACADÉMICO OBLIGATORIO"), margin + 4, pageHeight - 36);
  doc.setFont("helvetica", "normal");
  const noticeLines = doc.splitTextToSize(
    clean("Contenido académico de apoyo. Verifique siempre las fuentes originales y la vigencia clínica."),
    maxWidth - 8
  );
  doc.text(noticeLines, margin + 4, pageHeight - 29);

  // =========================================================================
  // 2. Table of Contents Page
  // =========================================================================
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(clean("Tabla de Contenidos"), margin, 22);

  const tocItems: string[][] = [
    ["1", "Introducción"],
    ["2", "Objetivos de aprendizaje"],
    ["3", "Desarrollo temático"],
  ];

  if (chapter.sections && chapter.sections.length > 0) {
    chapter.sections.forEach((sec, idx) => {
      tocItems.push([`3.${idx + 1}`, clean(sec.title)]);
    });
  }

  tocItems.push(
    ["4", "Conceptos clave"],
    ["5", "Ejemplos y advertencias clínicas"],
    ["6", "Resumen"],
    ["7", "Autoevaluación"],
    ["8", "Referencias bibliográficas (APA 7)"]
  );

  if (figures.length > 0) {
    tocItems.push(["9", `Índice de figuras (${figures.length})`]);
  }

  autoTable(doc, {
    startY: 28,
    head: [["Sección", "Título"]],
    body: tocItems,
    theme: "striped",
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 0: { cellWidth: 24, fontStyle: "bold" } },
    margin: { left: margin, right: margin },
  });

  // =========================================================================
  // 3. Content Sections
  // =========================================================================
  doc.addPage();
  let y = 20;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  };

  const writeSectionHeading = (num: string, title: string) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 118, 110);
    doc.text(clean(`${num}. ${title}`), margin, y);
    y += 7;
  };

  const writeParagraph = (text: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(clean(text), maxWidth);
    for (const line of lines) {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 5;
    }
    y += 3;
  };

  const writeBullets = (items: string[]) => {
    for (const item of items) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      const lines = doc.splitTextToSize(clean(`* ${item}`), maxWidth - 4);
      for (const line of lines) {
        ensureSpace(6);
        doc.text(line, margin + 2, y);
        y += 5;
      }
    }
    y += 3;
  };

  writeSectionHeading("1", "Introducción");
  writeParagraph(chapter.introduction);

  writeSectionHeading("2", "Objetivos de aprendizaje");
  writeBullets(chapter.objectives);

  writeSectionHeading("3", "Desarrollo temático");
  writeParagraph(chapter.development);

  if (chapter.sections && chapter.sections.length > 0) {
    chapter.sections.forEach((sec, idx) => {
      writeSectionHeading(`3.${idx + 1}`, sec.title);
      writeParagraph(sec.contentMarkdown);
    });
  }

  writeSectionHeading("4", "Conceptos clave");
  writeBullets(chapter.keyConcepts);

  writeSectionHeading("5", "Ejemplos y advertencias clínicas");
  writeBullets(
    chapter.clinicalExamples.length > 0
      ? chapter.clinicalExamples
      : ["Sin ejemplos clínicos registrados."]
  );

  writeSectionHeading("6", "Resumen");
  writeParagraph(chapter.summary);

  writeSectionHeading("7", "Autoevaluación");
  writeBullets(
    chapter.selfAssessment.length > 0
      ? chapter.selfAssessment
      : ["Sin reactivos de autoevaluación registrados."]
  );

  writeSectionHeading("8", "Referencias bibliográficas (APA 7)");
  if (references.length === 0) {
    writeParagraph("Sin referencias registradas.");
  } else {
    writeBullets(
      references.map((ref) => ref.apa_formatted?.trim() || formatApa7Reference(ref))
    );
  }

  if (figures.length > 0) {
    const numbered = numberFiguresInChapter(figures);
    writeSectionHeading("9", "Figuras y licencias");
    writeBullets(
      numbered.map(
        (f) => `${f.formattedCaption} | Autor: ${f.author} | Licencia: ${f.license} (${f.license_url})`
      )
    );
  }

  return doc.output("blob");
}

export async function exportGlossaryPdf(
  subject: Subject,
  terms: GlossaryTerm[]
): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const clean = sanitizeMedicalTextForPdf;
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(clean(`Glosario Académico: ${subject.name} (${subject.code})`), 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    clean(`Med8ES — Doctorado en Medicina (D00101 2025) | ${terms.length} término(s)`),
    14,
    24
  );

  const sorted = [...terms].sort((a, b) => a.term.localeCompare(b.term, "es"));
  autoTable(doc, {
    startY: 30,
    head: [["Término", "Definición", "Sinónimos / Siglas", "Estado"]],
    body: sorted.map((t) => [
      clean(t.term),
      clean(t.definition),
      clean([...t.synonyms, ...t.abbreviations].join(", ") || "-"),
      clean(t.reviewStatus),
    ]),
    theme: "grid",
    headStyles: { fillColor: [15, 118, 110], textColor: 255 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: "bold" },
      1: { cellWidth: 85 },
      2: { cellWidth: 38 },
      3: { cellWidth: 25 },
    },
    margin: { left: 14, right: 14 },
  });

  return doc.output("blob");
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ");
  const safe = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportGlossaryCsv(terms: GlossaryTerm[]): string {
  const header = "Término,Definición,Sinónimos,Abreviaturas,Estado";
  const sorted = [...terms].sort((a, b) => a.term.localeCompare(b.term, "es"));
  const rows = sorted.map((t) =>
    [
      escapeCsvCell(t.term),
      escapeCsvCell(t.definition),
      escapeCsvCell(t.synonyms.join("; ")),
      escapeCsvCell(t.abbreviations.join("; ")),
      escapeCsvCell(t.reviewStatus),
    ].join(",")
  );
  return `\uFEFF${[header, ...rows].join("\n")}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof window === "undefined") return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
