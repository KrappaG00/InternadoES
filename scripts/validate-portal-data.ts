import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SUBJECT_CONTENT_MINIMUMS } from "../src/data/med8es-pensum";
import { computeSubjectContentProgress } from "../src/lib/portal/completeness";
import {
  hydrateCompactFlashcard,
  hydrateCompactGlossaryTerm,
  hydrateCompactMcq,
} from "../src/lib/portal/contentLoader";
import {
  CompactFlashcardChunkSchema,
  CompactGlossaryChunkSchema,
  CompactMcqChunkSchema,
  CompactTheoryChunkSchema,
  OPTION_LETTERS,
  PortalManifestSchema,
  type OptionLetter,
} from "../src/types/portal";

export const MAX_VERCEL_HOBBY_PUBLIC_BYTES = 90 * 1024 * 1024; // Leaves >=10 MB for Next.js shell within 100 MB Hobby limit

const POSITIONAL_PATTERNS = [
  /\btodas?\s+las\s+anteriores\b/i,
  /\bninguna\s+de\s+las\s+anteriores\b/i,
  /\btodas?\s+son\s+correctas?\b/i,
  /\bninguna\s+es\s+correcta\b/i,
];

function getDirectorySizeBytes(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(full);
    } else if (entry.isFile()) {
      total += fs.statSync(full).size;
    }
  }
  return total;
}

export interface PortalValidationReport {
  ok: boolean;
  errors: string[];
  manifestSubjectsCount: number;
  completeSubjectsCount: number;
  portalDirBytes: number;
  publicDirBytes: number;
}

export function validatePortalData(options?: {
  portalDir?: string;
  publicDir?: string;
  allowPro?: boolean;
}): PortalValidationReport {
  const portalDir =
    options?.portalDir ?? path.resolve(process.cwd(), "public/data/portal");
  const publicDir =
    options?.publicDir ?? path.resolve(process.cwd(), "public");
  const errors: string[] = [];

  const manifestPath = path.join(portalDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    return {
      ok: false,
      errors: [`Missing manifest.json at ${manifestPath}`],
      manifestSubjectsCount: 0,
      completeSubjectsCount: 0,
      portalDirBytes: 0,
      publicDirBytes: getDirectorySizeBytes(publicDir),
    };
  }

  let rawManifest: unknown;
  try {
    rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    return {
      ok: false,
      errors: [`Failed to parse manifest.json: ${String(err)}`],
      manifestSubjectsCount: 0,
      completeSubjectsCount: 0,
      portalDirBytes: getDirectorySizeBytes(portalDir),
      publicDirBytes: getDirectorySizeBytes(publicDir),
    };
  }

  const parsedManifest = PortalManifestSchema.safeParse(rawManifest);
  if (!parsedManifest.success) {
    return {
      ok: false,
      errors: [
        `manifest.json failed schema validation: ${parsedManifest.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
      ],
      manifestSubjectsCount: 0,
      completeSubjectsCount: 0,
      portalDirBytes: getDirectorySizeBytes(portalDir),
      publicDirBytes: getDirectorySizeBytes(publicDir),
    };
  }

  const manifest = parsedManifest.data;
  if (manifest.subjects.length !== 55 || manifest.totalSubjects !== 55) {
    errors.push(
      `Expected 55 subjects in manifest.json, found ${manifest.subjects.length} (totalSubjects=${manifest.totalSubjects}).`
    );
  }

  let completeSubjectsCount = 0;

  for (const entry of manifest.subjects) {
    if (!entry.hasStaticData) continue;

    const subDir = path.join(portalDir, "subjects", String(entry.subjectId));
    const theoryPath = path.join(subDir, "theory.json");
    const mcqsPath = path.join(subDir, "mcqs.json");
    const flashcardsPath = path.join(subDir, "flashcards.json");
    const glossaryPath = path.join(subDir, "glossary.json");

    for (const file of [theoryPath, mcqsPath, flashcardsPath, glossaryPath]) {
      if (!fs.existsSync(file)) {
        errors.push(`Subject #${entry.subjectId} missing chunk file: ${file}`);
      }
    }
    if (errors.length > 0) continue;

    const theoryParsed = CompactTheoryChunkSchema.safeParse(
      JSON.parse(fs.readFileSync(theoryPath, "utf8"))
    );
    if (!theoryParsed.success) {
      errors.push(
        `Subject #${entry.subjectId} theory.json invalid: ${theoryParsed.error.message}`
      );
      continue;
    }

    const mcqsParsed = CompactMcqChunkSchema.safeParse(
      JSON.parse(fs.readFileSync(mcqsPath, "utf8"))
    );
    if (!mcqsParsed.success) {
      errors.push(
        `Subject #${entry.subjectId} mcqs.json invalid: ${mcqsParsed.error.message}`
      );
      continue;
    }

    const fcParsed = CompactFlashcardChunkSchema.safeParse(
      JSON.parse(fs.readFileSync(flashcardsPath, "utf8"))
    );
    if (!fcParsed.success) {
      errors.push(
        `Subject #${entry.subjectId} flashcards.json invalid: ${fcParsed.error.message}`
      );
      continue;
    }

    const glParsed = CompactGlossaryChunkSchema.safeParse(
      JSON.parse(fs.readFileSync(glossaryPath, "utf8"))
    );
    if (!glParsed.success) {
      errors.push(
        `Subject #${entry.subjectId} glossary.json invalid: ${glParsed.error.message}`
      );
      continue;
    }

    const hydratedQuestions = mcqsParsed.data.items.map((item) =>
      hydrateCompactMcq(entry.subjectId, item)
    );
    const hydratedFlashcards = fcParsed.data.items.map((item) =>
      hydrateCompactFlashcard(entry.subjectId, item)
    );
    const hydratedGlossary = glParsed.data.items.map((item) =>
      hydrateCompactGlossaryTerm(entry.subjectId, item)
    );

    // Check positional options and A-F answer balance
    const letterCounts: Record<OptionLetter, number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      E: 0,
      F: 0,
    };
    const seenMcqIds = new Set<string>();
    for (const item of mcqsParsed.data.items) {
      if (seenMcqIds.has(item.id)) {
        errors.push(`Duplicate MCQ id "${item.id}" in subject #${entry.subjectId}.`);
        break;
      }
      seenMcqIds.add(item.id);
      letterCounts[item.c] += 1;
      for (const optText of item.o) {
        if (POSITIONAL_PATTERNS.some((p) => p.test(optText))) {
          errors.push(
            `Forbidden positional option "${optText}" in MCQ ${item.id} (subject #${entry.subjectId}).`
          );
          break;
        }
      }
    }

    for (const letter of OPTION_LETTERS) {
      if (letterCounts[letter] === 0) {
        errors.push(
          `Subject #${entry.subjectId} has 0 MCQs with correctOption=${letter}.`
        );
      }
    }

    const progress = computeSubjectContentProgress(entry.subjectId, {
      theoryChapters: theoryParsed.data.chapters,
      references: theoryParsed.data.references,
      citations: theoryParsed.data.citations,
      figures: theoryParsed.data.figures,
      questions: hydratedQuestions,
      flashcards: hydratedFlashcards,
      glossaryTerms: hydratedGlossary,
    });

    if (progress.theoryWordCount < SUBJECT_CONTENT_MINIMUMS.theoryWords) {
      errors.push(
        `Subject #${entry.subjectId} theoryWordCount=${progress.theoryWordCount} < ${SUBJECT_CONTENT_MINIMUMS.theoryWords}.`
      );
    }
    if (progress.questionsCount < SUBJECT_CONTENT_MINIMUMS.questions) {
      errors.push(
        `Subject #${entry.subjectId} questionsCount=${progress.questionsCount} < ${SUBJECT_CONTENT_MINIMUMS.questions}.`
      );
    }
    if (progress.flashcardsCount < SUBJECT_CONTENT_MINIMUMS.flashcards) {
      errors.push(
        `Subject #${entry.subjectId} flashcardsCount=${progress.flashcardsCount} < ${SUBJECT_CONTENT_MINIMUMS.flashcards}.`
      );
    }
    if (progress.glossaryCount < SUBJECT_CONTENT_MINIMUMS.glossaryTerms) {
      errors.push(
        `Subject #${entry.subjectId} glossaryCount=${progress.glossaryCount} < ${SUBJECT_CONTENT_MINIMUMS.glossaryTerms}.`
      );
    }
    if (!progress.canMarkComplete) {
      errors.push(
        `Subject #${entry.subjectId} canMarkComplete is false (apa7Blockers=${progress.hasApa7Blockers}, figureBlockers=${progress.hasFigureBlockers}).`
      );
    } else {
      completeSubjectsCount += 1;
    }
  }

  const portalDirBytes = getDirectorySizeBytes(portalDir);
  const publicDirBytes = getDirectorySizeBytes(publicDir);

  if (!options?.allowPro && publicDirBytes > MAX_VERCEL_HOBBY_PUBLIC_BYTES) {
    errors.push(
      `public/ size ${(publicDirBytes / (1024 * 1024)).toFixed(2)} MiB exceeds Vercel Hobby budget (${(MAX_VERCEL_HOBBY_PUBLIC_BYTES / (1024 * 1024)).toFixed(2)} MiB). Use NEXT_PUBLIC_PORTAL_DATA_BASE_URL for external CDN or --allow-pro for Vercel Pro.`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    manifestSubjectsCount: manifest.subjects.length,
    completeSubjectsCount,
    portalDirBytes,
    publicDirBytes,
  };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const allowPro = process.argv.includes("--allow-pro");
  const report = validatePortalData({ allowPro });
  const portalMb = (report.portalDirBytes / (1024 * 1024)).toFixed(2);
  const publicMb = (report.publicDirBytes / (1024 * 1024)).toFixed(2);

  if (!report.ok) {
    console.error("Portal data validation FAILED:");
    for (const err of report.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `Portal data validation PASSED: ${report.manifestSubjectsCount} subjects indexed, ` +
      `${report.completeSubjectsCount} complete ("contenido completo" eligible). ` +
      `portal=${portalMb} MiB, total public=${publicMb} MiB.`
  );
}
