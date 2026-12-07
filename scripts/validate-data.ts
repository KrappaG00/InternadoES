import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ClinicalCaseSchema,
  GlossaryTermSchema,
  MCQSchema,
  ManifestSchema,
  TOPIC_TO_AREA,
  TheoryModuleSchema,
  type ClinicalCase,
  type GlossaryTerm,
  type MCQ,
  type Manifest,
  type TheoryModule,
  type TopicId,
} from "../src/types/medical";

export const MAX_DATA_DIR_BYTES = 85 * 1024 * 1024; // 85 MB
export const MIN_MCQS_PER_TOPIC = 2000;
export const REQUIRED_CASES_PER_TOPIC = 48;

const POSITIONAL_OPTION_PATTERNS: RegExp[] = [
  /\btodas?\s+las\s+anteriores\b/i,
  /\btodas?\s+las\s+respuestas\s+anteriores\b/i,
  /\bninguna\s+de\s+las\s+anteriores\b/i,
  /\bninguna\s+de\s+las\s+respuestas\s+anteriores\b/i,
  /\btodas?\s+son\s+correctas?\b/i,
  /\bninguna\s+es\s+correcta\b/i,
  /\btodas?\s+las\s+opciones\b/i,
  /\bninguna\s+de\s+las\s+opciones\b/i,
  /\bambas?\s+son\s+correctas?\b/i,
  /\bambas?\s+anteriores\b/i,
  /^solo\s+[a-f]\.?$/i,
  /\bsolo\s+[a-f]\s+y\s+[a-f]\b/i,
  /\b[a-f]\s+y\s+[a-f]\s+son\s+correctas?\b/i,
  /^[a-f]\s*,\s*[a-f](\s*(,|y)\s*[a-f])*\s*(son\s+correctas?)?\.?$/i,
  /^[a-f]\s+y\s+[a-f]\.?$/i,
];

export function stripAccents(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function isPositionalOption(text: string): boolean {
  const normalized = stripAccents(text).trim();
  return POSITIONAL_OPTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function normalizeStem(stem: string): string {
  return stripAccents(stem)
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateMcqList(
  rawMcqs: unknown,
  expectedTopicId: TopicId,
  minCount = MIN_MCQS_PER_TOPIC
): string[] {
  const errors: string[] = [];
  if (!Array.isArray(rawMcqs)) {
    return [`MCQs for ${expectedTopicId} must be a JSON array.`];
  }

  if (rawMcqs.length < minCount) {
    errors.push(
      `Topic ${expectedTopicId} has ${rawMcqs.length} MCQs; minimum required is ${minCount}.`
    );
  }

  const seenIds = new Set<string>();
  const seenStems = new Set<string>();

  for (let i = 0; i < rawMcqs.length; i++) {
    const item = rawMcqs[i];
    const parsed = MCQSchema.safeParse(item);
    if (!parsed.success) {
      errors.push(
        `MCQ[${i}] in ${expectedTopicId} failed schema validation: ${parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ")}`
      );
      continue;
    }

    const mcq: MCQ = parsed.data;
    if (mcq.topicId !== expectedTopicId) {
      errors.push(
        `MCQ ${mcq.id} has topicId "${mcq.topicId}", expected "${expectedTopicId}".`
      );
    }
    if (mcq.areaId !== TOPIC_TO_AREA[expectedTopicId]) {
      errors.push(
        `MCQ ${mcq.id} has areaId "${mcq.areaId}", expected "${TOPIC_TO_AREA[expectedTopicId]}".`
      );
    }

    if (seenIds.has(mcq.id)) {
      errors.push(`Duplicate MCQ id "${mcq.id}" in ${expectedTopicId}.`);
    }
    seenIds.add(mcq.id);

    const normStem = normalizeStem(mcq.stem);
    if (seenStems.has(normStem)) {
      errors.push(
        `Duplicate normalized stem detected in ${expectedTopicId} (MCQ id: ${mcq.id}).`
      );
    }
    seenStems.add(normStem);

    for (const opt of mcq.options) {
      if (isPositionalOption(opt.text)) {
        errors.push(
          `MCQ ${mcq.id} contains forbidden positional/referential option "${opt.text}".`
        );
      }
    }
  }

  return errors;
}

export function validateCaseGraph(clinicalCase: ClinicalCase): string[] {
  const errors: string[] = [];
  const { nodes, startNodeId, id } = clinicalCase;

  if (!nodes[startNodeId]) {
    errors.push(`Case ${id}: startNodeId "${startNodeId}" not found in nodes.`);
    return errors;
  }

  // Verify every nextNodeId resolves to an existing node or null
  for (const [nodeId, node] of Object.entries(nodes)) {
    if (node.id !== nodeId) {
      errors.push(`Case ${id}: node key "${nodeId}" does not match node.id "${node.id}".`);
    }
    for (const opt of node.options) {
      if (opt.nextNodeId !== null && !nodes[opt.nextNodeId]) {
        errors.push(
          `Case ${id}: node "${nodeId}" option "${opt.id}" has dangling nextNodeId "${opt.nextNodeId}".`
        );
      }
    }
  }

  // DFS for cycles & reachability
  const visited = new Set<string>();
  const visiting = new Set<string>();
  let hasTerminalPath = false;

  function dfs(nodeId: string): void {
    if (visiting.has(nodeId)) {
      errors.push(`Case ${id}: cycle detected involving node "${nodeId}".`);
      return;
    }
    if (visited.has(nodeId)) {
      return;
    }
    visiting.add(nodeId);
    const node = nodes[nodeId];
    if (node) {
      for (const opt of node.options) {
        if (opt.nextNodeId === null) {
          hasTerminalPath = true;
        } else if (nodes[opt.nextNodeId]) {
          dfs(opt.nextNodeId);
        }
      }
    }
    visiting.delete(nodeId);
    visited.add(nodeId);
  }

  dfs(startNodeId);

  if (!hasTerminalPath) {
    errors.push(`Case ${id}: no terminal path (nextNodeId === null) reachable from startNodeId.`);
  }

  for (const nodeId of Object.keys(nodes)) {
    if (!visited.has(nodeId)) {
      errors.push(`Case ${id}: unreachable node "${nodeId}" from startNodeId "${startNodeId}".`);
    }
  }

  return errors;
}

export function validateCaseList(
  rawCases: unknown,
  expectedTopicId: TopicId,
  requiredCount = REQUIRED_CASES_PER_TOPIC
): string[] {
  const errors: string[] = [];
  if (!Array.isArray(rawCases)) {
    return [`Cases for ${expectedTopicId} must be a JSON array.`];
  }

  if (rawCases.length !== requiredCount) {
    errors.push(
      `Topic ${expectedTopicId} has ${rawCases.length} clinical cases; required exact count is ${requiredCount}.`
    );
  }

  const seenIds = new Set<string>();
  for (let i = 0; i < rawCases.length; i++) {
    const parsed = ClinicalCaseSchema.safeParse(rawCases[i]);
    if (!parsed.success) {
      errors.push(
        `Case[${i}] in ${expectedTopicId} failed schema validation: ${parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ")}`
      );
      continue;
    }
    const c = parsed.data;
    if (c.topicId !== expectedTopicId) {
      errors.push(
        `Case ${c.id} has topicId "${c.topicId}", expected "${expectedTopicId}".`
      );
    }
    if (c.areaId !== TOPIC_TO_AREA[expectedTopicId]) {
      errors.push(
        `Case ${c.id} has areaId "${c.areaId}", expected "${TOPIC_TO_AREA[expectedTopicId]}".`
      );
    }
    if (seenIds.has(c.id)) {
      errors.push(`Duplicate case id "${c.id}" in ${expectedTopicId}.`);
    }
    seenIds.add(c.id);
    errors.push(...validateCaseGraph(c));
  }

  return errors;
}

export function validateTheoryModule(
  rawTheory: unknown,
  expectedTopicId: TopicId
): string[] {
  const parsed = TheoryModuleSchema.safeParse(rawTheory);
  if (!parsed.success) {
    return [
      `Theory for ${expectedTopicId} failed schema validation: ${parsed.error.issues
        .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
        .join("; ")}`,
    ];
  }
  const theory: TheoryModule = parsed.data;
  const errors: string[] = [];
  if (theory.topicId !== expectedTopicId) {
    errors.push(
      `Theory topicId "${theory.topicId}" does not match expected "${expectedTopicId}".`
    );
  }
  if (theory.areaId !== TOPIC_TO_AREA[expectedTopicId]) {
    errors.push(
      `Theory areaId "${theory.areaId}" does not match expected "${TOPIC_TO_AREA[expectedTopicId]}".`
    );
  }
  return errors;
}

export function validateGlossaryList(rawGlossary: unknown): string[] {
  if (!Array.isArray(rawGlossary)) {
    return ["Glossary must be a JSON array."];
  }
  const errors: string[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < rawGlossary.length; i++) {
    const parsed = GlossaryTermSchema.safeParse(rawGlossary[i]);
    if (!parsed.success) {
      errors.push(
        `Glossary[${i}] failed schema validation: ${parsed.error.issues
          .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
          .join("; ")}`
      );
      continue;
    }
    const term: GlossaryTerm = parsed.data;
    if (seenIds.has(term.id)) {
      errors.push(`Duplicate glossary term id "${term.id}".`);
    }
    seenIds.add(term.id);
  }
  return errors;
}

export function getDirectorySizeBytes(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(fullPath);
    } else if (entry.isFile()) {
      total += fs.statSync(fullPath).size;
    }
  }
  return total;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  totalSizeBytes: number;
  checkedTopics: number;
}

export function validateDataDirectory(
  publicDir: string,
  options: { allowPartial?: boolean } = {}
): ValidationResult {
  const allowPartial = options.allowPartial ?? false;
  const errors: string[] = [];
  const warnings: string[] = [];
  const dataDir = path.join(publicDir, "data");
  const manifestPath = path.join(dataDir, "manifest.json");

  if (!fs.existsSync(manifestPath)) {
    return {
      ok: false,
      errors: [`Missing manifest.json at ${manifestPath}`],
      warnings,
      totalSizeBytes: 0,
      checkedTopics: 0,
    };
  }

  let manifest: Manifest;
  try {
    const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const parsed = ManifestSchema.safeParse(rawManifest);
    if (!parsed.success) {
      return {
        ok: false,
        errors: [
          `manifest.json failed schema validation: ${parsed.error.issues
            .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
            .join("; ")}`,
        ],
        warnings,
        totalSizeBytes: getDirectorySizeBytes(dataDir),
        checkedTopics: 0,
      };
    }
    manifest = parsed.data;
  } catch (err) {
    return {
      ok: false,
      errors: [`Failed to parse manifest.json: ${(err as Error).message}`],
      warnings,
      totalSizeBytes: 0,
      checkedTopics: 0,
    };
  }

  // Verify manifest uniqueness and topic->area consistency
  const seenAreaIds = new Set<string>();
  const seenAreaTopicIds = new Set<string>();
  for (const area of manifest.areas) {
    if (seenAreaIds.has(area.id)) {
      errors.push(`Duplicate manifest area id "${area.id}".`);
    }
    seenAreaIds.add(area.id);

    for (const topicId of area.topicIds) {
      if (seenAreaTopicIds.has(topicId)) {
        errors.push(`Duplicate topicId "${topicId}" in manifest.areas[].topicIds.`);
      }
      seenAreaTopicIds.add(topicId);
      if (TOPIC_TO_AREA[topicId] !== area.id) {
        errors.push(
          `Manifest area "${area.id}" lists topicId "${topicId}", which belongs to "${TOPIC_TO_AREA[topicId]}".`
        );
      }
    }
  }

  const seenTopicIds = new Set<string>();
  for (const topic of manifest.topics) {
    if (seenTopicIds.has(topic.id)) {
      errors.push(`Duplicate manifest topic id "${topic.id}".`);
    }
    seenTopicIds.add(topic.id);
    if (TOPIC_TO_AREA[topic.id] !== topic.areaId) {
      errors.push(
        `Manifest topic ${topic.id} has areaId "${topic.areaId}", expected "${TOPIC_TO_AREA[topic.id]}".`
      );
    }
  }

  let checkedTopics = 0;

  for (const topic of manifest.topics) {
    const theoryFile = path.join(publicDir, topic.theoryPath.replace(/^\//, ""));
    const mcqsFile = path.join(publicDir, topic.mcqsPath.replace(/^\//, ""));
    const casesFile = path.join(publicDir, topic.casesPath.replace(/^\//, ""));

    const checkOrWarnMissing = (filePath: string, label: string): boolean => {
      if (fs.existsSync(filePath)) return true;
      if (allowPartial) {
        warnings.push(`Partial mode: skipping missing ${label} (${filePath})`);
      } else {
        errors.push(`Missing required ${label}: ${filePath}`);
      }
      return false;
    };

    if (checkOrWarnMissing(theoryFile, `theory for ${topic.id}`)) {
      try {
        const raw = JSON.parse(fs.readFileSync(theoryFile, "utf-8"));
        errors.push(...validateTheoryModule(raw, topic.id));
      } catch (err) {
        errors.push(`Failed to parse ${theoryFile}: ${(err as Error).message}`);
      }
    }

    if (checkOrWarnMissing(mcqsFile, `MCQs for ${topic.id}`)) {
      try {
        const raw = JSON.parse(fs.readFileSync(mcqsFile, "utf-8"));
        errors.push(
          ...validateMcqList(raw, topic.id, topic.expectedMcqCount ?? MIN_MCQS_PER_TOPIC)
        );
      } catch (err) {
        errors.push(`Failed to parse ${mcqsFile}: ${(err as Error).message}`);
      }
    }

    if (checkOrWarnMissing(casesFile, `cases for ${topic.id}`)) {
      try {
        const raw = JSON.parse(fs.readFileSync(casesFile, "utf-8"));
        errors.push(
          ...validateCaseList(raw, topic.id, topic.expectedCaseCount ?? REQUIRED_CASES_PER_TOPIC)
        );
      } catch (err) {
        errors.push(`Failed to parse ${casesFile}: ${(err as Error).message}`);
      }
    }

    checkedTopics++;
  }

  // Validate glossary if present or required
  const glossaryFile = path.join(publicDir, manifest.glossaryPath.replace(/^\//, ""));
  if (fs.existsSync(glossaryFile)) {
    try {
      const rawGlossary = JSON.parse(fs.readFileSync(glossaryFile, "utf-8"));
      errors.push(...validateGlossaryList(rawGlossary));
    } catch (err) {
      errors.push(`Failed to parse ${glossaryFile}: ${(err as Error).message}`);
    }
  } else if (allowPartial) {
    warnings.push(`Partial mode: skipping missing glossary (${glossaryFile})`);
  } else {
    errors.push(`Missing required glossary: ${glossaryFile}`);
  }

  const totalSizeBytes = getDirectorySizeBytes(dataDir);
  if (totalSizeBytes >= MAX_DATA_DIR_BYTES) {
    errors.push(
      `public/data/ size ${(totalSizeBytes / (1024 * 1024)).toFixed(2)} MB exceeds 85 MB limit.`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    totalSizeBytes,
    checkedTopics,
  };
}

function main(): void {
  const args = process.argv.slice(2);
  const allowPartial = args.includes("--allow-partial");
  const publicDir = path.resolve(process.cwd(), "public");

  const result = validateDataDirectory(publicDir, { allowPartial });
  const sizeMb = (result.totalSizeBytes / (1024 * 1024)).toFixed(2);

  console.log(
    `[validate-data] mode=${allowPartial ? "partial" : "strict"} topics=${result.checkedTopics} size=${sizeMb}MB`
  );
  if (result.warnings.length > 0) {
    console.warn(`[validate-data] warnings (${result.warnings.length}):`);
    for (const w of result.warnings.slice(0, 15)) {
      console.warn(`  - ${w}`);
    }
    if (result.warnings.length > 15) {
      console.warn(`  ... and ${result.warnings.length - 15} more warnings.`);
    }
  }

  if (!result.ok) {
    console.error(`[validate-data] FAILED with ${result.errors.length} error(s):`);
    for (const err of result.errors.slice(0, 30)) {
      console.error(`  - ${err}`);
    }
    if (result.errors.length > 30) {
      console.error(`  ... and ${result.errors.length - 30} more errors.`);
    }
    process.exit(1);
  }

  console.log("[validate-data] PASSED.");
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main();
}
