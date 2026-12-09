import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MED8ES_SUBJECTS } from "@/data/med8es-pensum";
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

function buildStoredZipWithFile(fileName: string, contentText: string): ArrayBuffer {
  const encoder = new TextEncoder();
  const nameBytes = encoder.encode(fileName);
  const dataBytes = encoder.encode(contentText);

  const headerSize = 30 + nameBytes.length;
  const totalSize = headerSize + dataBytes.length;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Local file header signature (0x04034b50)
  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true); // version needed
  view.setUint16(6, 0, true); // flags
  view.setUint16(8, 0, true); // compressionMethod = 0 (STORED)
  view.setUint16(10, 0, true);
  view.setUint16(12, 0, true);
  view.setUint32(14, 0, true); // crc32
  view.setUint32(18, dataBytes.length, true); // compressedSize
  view.setUint32(22, dataBytes.length, true); // uncompressedSize
  view.setUint16(26, nameBytes.length, true);
  view.setUint16(28, 0, true); // extra length

  bytes.set(nameBytes, 30);
  bytes.set(dataBytes, headerSize);
  return buffer;
}

function buildDeflateZipWithDataDescriptor(
  entries: Array<{ fileName: string; contentText: string }>
): ArrayBuffer {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.fileName);
    const rawBytes = encoder.encode(entry.contentText);
    const compressedBytes = new Uint8Array(deflateRawSync(rawBytes));

    // Local File Header with flags = 0x08 (Data Descriptor) and sizes = 0
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lfhView = new DataView(lfh.buffer);
    lfhView.setUint32(0, 0x04034b50, true);
    lfhView.setUint16(4, 20, true);
    lfhView.setUint16(6, 0x08, true); // Data Descriptor flag
    lfhView.setUint16(8, 8, true); // DEFLATE
    lfhView.setUint32(18, 0, true); // compressedSize = 0 in LFH
    lfhView.setUint32(22, 0, true); // uncompressedSize = 0 in LFH
    lfhView.setUint16(26, nameBytes.length, true);
    lfhView.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    // Optional Data Descriptor (0x08074b50 + crc + compSize + uncompSize = 16 bytes)
    const dd = new Uint8Array(16);
    const ddView = new DataView(dd.buffer);
    ddView.setUint32(0, 0x08074b50, true);
    ddView.setUint32(4, 0, true);
    ddView.setUint32(8, compressedBytes.length, true);
    ddView.setUint32(12, rawBytes.length, true);

    // Central Directory Header (46 + nameBytes.length)
    const cd = new Uint8Array(46 + nameBytes.length);
    const cdView = new DataView(cd.buffer);
    cdView.setUint32(0, 0x02014b50, true);
    cdView.setUint16(4, 20, true);
    cdView.setUint16(6, 20, true);
    cdView.setUint16(8, 0x08, true);
    cdView.setUint16(10, 8, true); // DEFLATE
    cdView.setUint32(20, compressedBytes.length, true);
    cdView.setUint32(24, rawBytes.length, true);
    cdView.setUint16(28, nameBytes.length, true);
    cdView.setUint16(30, 0, true);
    cdView.setUint16(32, 0, true);
    cdView.setUint32(42, offset, true); // localHeaderOffset
    cd.set(nameBytes, 46);

    localParts.push(lfh, compressedBytes, dd);
    cdParts.push(cd);
    offset += lfh.length + compressedBytes.length + dd.length;
  }

  const cdOffset = offset;
  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(8, entries.length, true);
  eocdView.setUint16(10, entries.length, true);
  eocdView.setUint32(12, cdSize, true);
  eocdView.setUint32(16, cdOffset, true);
  eocdView.setUint16(20, 0, true);

  const totalLen = cdOffset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of [...localParts, ...cdParts, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out.buffer;
}

describe("Client-side Importers & Pre-validators (src/lib/portal/importers.ts)", () => {
  it("importQuestionsCsv validates 6 distinct options (A-F), valid correctOption, and rejects duplicates/empty fields", () => {
    const csv = [
      "stem,optionA,optionB,optionC,optionD,optionE,optionF,correctOption,explanation",
      '"¿Cuál es la meta de PA en HTA?","<140/90","<150/90","<160/100","<120/70","<180/110","<135/85","A","Según guía AHA/MINSAL."',
      '"¿Cuál es la meta de PA en HTA?","<140/90","<150/90","<160/100","<120/70","<180/110","<135/85","A","Duplicada."',
      '"Pregunta inválida con opción repetida","X","X","C","D","E","F","A","Explicación"',
      '"Pregunta con letra Z","","B","C","D","E","F","Z",""',
    ].join("\n");

    const res = importQuestionsCsv(csv, 1);
    expect(res.questions).toHaveLength(1);
    expect(res.duplicatesSkipped).toBe(1);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  it("importQuestionsJson parses valid 6-option MCQs and rejects invalid correctOption", () => {
    const json = JSON.stringify([
      {
        stem: "¿Cuál es el agente etiológico más frecuente de NAC?",
        options: {
          A: "Streptococcus pneumoniae",
          B: "Mycoplasma pneumoniae",
          C: "Haemophilus influenzae",
          D: "Legionella pneumophila",
          E: "Chlamydophila pneumoniae",
          F: "Staphylococcus aureus",
        },
        correctOption: "A",
        explanation: "S. pneumoniae es el patógeno bacteriano más común.",
      },
      {
        stem: "Pregunta con opción inválida",
        options: { A: "1", B: "2", C: "3", D: "4", E: "5", F: "6" },
        correctOption: "G",
        explanation: "Falla por letra G",
      },
    ]);

    const res = importQuestionsJson(json, 10);
    expect(res.questions).toHaveLength(1);
    expect(res.questions[0]?.subjectId).toBe(10);
    expect(res.errors).toHaveLength(1);
  });

  it("importCurriculumJsonOrCsv accepts valid subject schema and rejects empty or cyclic curriculum", () => {
    const validRes = importCurriculumJsonOrCsv(JSON.stringify(MED8ES_SUBJECTS));
    expect(validRes.valid).toBe(true);
    expect(validRes.subjects).toHaveLength(55);
    expect(validRes.errors).toHaveLength(0);

    const emptyRes = importCurriculumJsonOrCsv("[]");
    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.errors.length).toBeGreaterThan(0);

    const cyclicRes = importCurriculumJsonOrCsv(
      JSON.stringify([
        { correlative: 1, code: "A101", name: "A", uv: 4, cycle: 1, year: 1, prerequisites: [2] },
        { correlative: 2, code: "B101", name: "B", uv: 4, cycle: 1, year: 1, prerequisites: [1] },
      ])
    );
    expect(cyclicRes.valid).toBe(false);
    expect(cyclicRes.errors.some((e) => /ciclo/i.test(e))).toBe(true);
  });

  it("importTheoryMarkdown preserves chapters, subchapters (#, ##, ###) and extracts references", () => {
    const md = [
      "# Hipertensión Arterial",
      "## 1. Definición",
      "Elevación sostenida de la presión arterial sistémica.",
      "### 1.1 Clasificación",
      "Estadio 1 y Estadio 2 según guías clínicas.",
      "## Referencias",
      "- Kasper, D. (2022). Harrison Principios de Medicina Interna. https://doi.org/10.1000/harrison",
    ].join("\n");

    const res = importTheoryMarkdown(md, 20);
    expect(res.chapter.title).toBe("Hipertensión Arterial");
    expect(res.chapter.sections?.length).toBeGreaterThanOrEqual(2);
    expect(res.references).toHaveLength(1);
    expect(res.references[0]?.doi).toBe("10.1000/harrison");
  });

  it("importTheoryHtml converts headings and extracts structured chapter", () => {
    const html =
      "<h1>Abdomen Agudo</h1><h2>Etiología</h2><p>Apendicitis aguda y colecistitis.</p><h2>Referencias</h2><p>Sabiston (2021). Tratado de Cirugía.</p>";
    const res = importTheoryHtml(html, 25);
    expect(res.chapter.title).toBe("Abdomen Agudo");
    expect(res.chapter.sections?.[0]?.title).toBe("Etiología");
    expect(res.references).toHaveLength(1);
  });

  it("importTheoryDocx extracts word/document.xml from ZIP buffer and preserves heading structure", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Diabetes Mellitus</w:t></w:r></w:p>
          <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Fisiopatología</w:t></w:r></w:p>
          <w:p><w:r><w:t>Resistencia a la insulina y disfunción de células beta.</w:t></w:r></w:p>
        </w:body>
      </w:document>`;
    const buffer = buildStoredZipWithFile("word/document.xml", xml);

    const res = await importTheoryDocx(buffer, 30);
    expect(res.chapter.title).toBe("Diabetes Mellitus");
    expect(res.chapter.sections?.[0]?.title).toBe("Fisiopatología");
    expect(res.chapter.development).toContain("células beta");
  });

  it("importTheoryPdfText structures headings and references from extracted PDF text", () => {
    const pdfText = [
      "Cardiopatía Isquémica",
      "1. Síndrome Coronario Agudo",
      "Dolor torácico opresivo irradiado a brazo izquierdo.",
      "Referencias",
      "AHA (2023). Guías de Síndrome Coronario.",
    ].join("\n");

    const res = importTheoryPdfText(pdfText, 35);
    expect(res.chapter.title).toBe("Cardiopatía Isquémica");
    expect(res.chapter.sections?.some((s) => /Síndrome Coronario/i.test(s.title))).toBe(true);
    expect(res.references).toHaveLength(1);
  });

  it("importFlashcardsJsonOrCsv rejects duplicate flashcards", () => {
    const csv = [
      "front,back,type",
      '"¿Cuál es la unidad funcional del riñón?","La nefrona","básica"',
      '"¿Cuál es la unidad funcional del riñón?","La nefrona","básica"',
    ].join("\n");

    const res = importFlashcardsJsonOrCsv(csv, 1, []);
    expect(res.flashcards).toHaveLength(1);
    expect(res.duplicatesSkipped).toBe(1);
    expect(res.errors.some((e) => /duplicado/i.test(e.message))).toBe(true);
  });

  it("importTheoryDocx extracts DEFLATE word/document.xml when ZIP uses Data Descriptors (flags & 0x08 / compressedSize === 0)", async () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Neumonía Adquirida</w:t></w:r></w:p>
          <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Diagnóstico</w:t></w:r></w:p>
          <w:p><w:r><w:t>Radiografía de tórax con infiltrado alveolar.</w:t></w:r></w:p>
        </w:body>
      </w:document>`;
    const buffer = buildDeflateZipWithDataDescriptor([
      { fileName: "[Content_Types].xml", contentText: "<Types/>" },
      { fileName: "word/document.xml", contentText: xml },
    ]);

    const res = await importTheoryDocx(buffer, 12);
    expect(res.chapter.title).toBe("Neumonía Adquirida");
    expect(res.chapter.sections?.[0]?.title).toBe("Diagnóstico");
    expect(res.chapter.development).toContain("infiltrado alveolar");
  });

  it("importTheoryPdfText rejects binary %PDF- buffers without readable Tj/TJ text operators", () => {
    const binaryPdf = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj\n<< /Length 12 >>\nstream\n\x00\x01\x02\x03\x04\nendstream\nendobj"
    ).buffer;

    expect(() => importTheoryPdfText(binaryPdf, 1)).toThrow(/texto legible/i);
  });

  it("importTheoryPdfText extracts readable text from %PDF- buffers containing Tj/TJ operators", () => {
    const pdfWithOperators = new TextEncoder().encode(
      "%PDF-1.4\nBT\n(Sepsis Obstétrica) Tj\n[(1. Manejo ) -10 (Inicial)] TJ\nET"
    ).buffer;

    const res = importTheoryPdfText(pdfWithOperators, 18);
    expect(res.chapter.title).toBe("Sepsis Obstétrica");
    expect(res.chapter.sections?.some((s) => /Manejo Inicial/i.test(s.title))).toBe(true);
  });

  it("importTheoryHtml and importTheoryMarkdown strip script/iframe/svg/on*= tags even with whitespace or HTML entities", () => {
    const htmlWithSpaceInScript =
      "<h1>Tema Clínico</h1><script>alert(1)</script ><p>Contenido válido.</p>";
    const res1 = importTheoryHtml(htmlWithSpaceInScript, 5);
    expect(res1.chapter.contentMarkdown).not.toMatch(/<script|alert\(1\)/i);
    expect(res1.chapter.development).toContain("Contenido válido.");

    const htmlWithEncodedDangerousTags =
      '<h1>Tema</h1><p>&lt;script&gt;alert(1)&lt;/script&gt;</p><p>&lt;iframe src="x"&gt;&lt;/iframe&gt;</p><p>&lt;svg onload="alert(1)"&gt;&lt;/svg&gt;</p><p>&lt;img src=x onerror=alert(1)&gt;</p><p>PA &lt;140/90 mmHg</p>';
    const res2 = importTheoryHtml(htmlWithEncodedDangerousTags, 5);
    expect(res2.chapter.contentMarkdown).not.toMatch(/<script|<iframe|<svg|onerror=/i);
    expect(res2.chapter.contentMarkdown).toContain("PA <140/90 mmHg");

    const mdWithXss =
      "# Hipertensión\n\nMeta PA <140/90 mmHg.\n\n<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n[Click](javascript:alert(1))";
    const res3 = importTheoryMarkdown(mdWithXss, 5);
    expect(res3.chapter.contentMarkdown).not.toMatch(/<script|onerror=|javascript:/i);
    expect(res3.chapter.contentMarkdown).toContain("Meta PA <140/90 mmHg.");
  });
});
