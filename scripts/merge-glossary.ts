import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GlossaryTermSchema, type GlossaryTerm } from "../src/types/medical";

export function mergeGlossaryShards(
  glossaryDir: string,
  outputPath: string
): { count: number; filesProcessed: number } {
  if (!fs.existsSync(glossaryDir)) {
    throw new Error(`Glossary shard directory not found: ${glossaryDir}`);
  }

  const shardFiles = fs
    .readdirSync(glossaryDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const mergedMap = new Map<string, GlossaryTerm>();

  for (const file of shardFiles) {
    const fullPath = path.join(glossaryDir, file);
    const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8"));
    if (!Array.isArray(raw)) {
      throw new Error(`Glossary shard ${file} must contain a JSON array.`);
    }
    for (let i = 0; i < raw.length; i++) {
      const parsed = GlossaryTermSchema.safeParse(raw[i]);
      if (!parsed.success) {
        throw new Error(
          `Invalid GlossaryTerm at ${file}[${i}]: ${parsed.error.issues
            .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
            .join("; ")}`
        );
      }
      if (!mergedMap.has(parsed.data.id)) {
        mergedMap.set(parsed.data.id, parsed.data);
      }
    }
  }

  const merged = Array.from(mergedMap.values()).sort((a, b) =>
    a.term.localeCompare(b.term, "es")
  );

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(merged, null, 2) + "\n", "utf-8");

  return { count: merged.length, filesProcessed: shardFiles.length };
}

function main(): void {
  const glossaryDir = path.resolve(process.cwd(), "public/data/glossary");
  const outputPath = path.resolve(process.cwd(), "public/data/glossary.json");
  const result = mergeGlossaryShards(glossaryDir, outputPath);
  console.log(
    `[merge-glossary] Merged ${result.count} unique terms from ${result.filesProcessed} shard(s) into ${outputPath}`
  );
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main();
}
