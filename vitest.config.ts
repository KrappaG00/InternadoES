import path from "node:path";
import fs from "node:fs";
import { defineConfig } from "vitest/config";

function loadTestEnv(): Record<string, string> {
  const file = path.resolve(__dirname, ".env.test.local");
  const out: Record<string, string> = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^(E2E_[A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]!] = m[2]!;
  }
  return out;
}

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./tests/stubs/server-only.ts"),
    },
  },
  test: {
    // Loads E2E_* credentials from the gitignored .env.test.local (if present).
    env: loadTestEnv(),
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    globals: false,
  },
});
