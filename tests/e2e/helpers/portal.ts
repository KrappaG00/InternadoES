import fs from "node:fs";
import { expect, type Download, type Page } from "@playwright/test";

export const PORTAL_ROUTES = [
  "/",
  "/malla",
  "/asignatura/1",
  "/asignatura/50",
  "/flashcards",
  "/simuladores",
  "/planificador",
  "/progreso",
  "/admin",
  "/internado",
] as const;

export const CYCLE_ROMAN_NUMERALS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
] as const;

export const CLINICAL_SUBJECT_IDS = [50, 51, 52, 53, 54, 55] as const;

export const CONTENT_MINIMUMS = {
  theoryWords: 50_000,
  questions: 3_000,
  flashcards: 1_760,
  glossaryTerms: 150,
} as const;

export async function validateCsvDownload(download: Download): Promise<{
  filename: string;
  size: number;
  text: string;
}> {
  const filename = download.suggestedFilename();
  expect(filename.toLowerCase()).toMatch(/\.csv$/);

  const filePath = await download.path();
  expect(filePath, "Downloaded CSV path should exist").toBeTruthy();
  const text = fs.readFileSync(filePath!, "utf-8");
  expect(text.trim().length, "CSV content must not be empty").toBeGreaterThan(10);

  return { filename, size: Buffer.byteLength(text, "utf-8"), text };
}

export async function openMobileMenuIfPresent(page: Page): Promise<void> {
  const menuBtn = page
    .getByRole("button", { name: /abrir\s+menú|menú/i })
    .first();
  if (await menuBtn.isVisible().catch(() => false)) {
    await menuBtn.click();
  }
}

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  expect(overflow, "Page must not have horizontal overflow").toBe(false);
}
