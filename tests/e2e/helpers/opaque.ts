import fs from "node:fs";
import { expect, type Download, type Locator, type Page } from "@playwright/test";

export const CLINICAL_AREAS = [
  "Medicina Interna",
  "Cirugía",
  "Pediatría",
  "Ginecología y Obstetricia",
  "Temas Generales",
] as const;

export const CANONICAL_TOPICS = [
  { id: "mi-hta", area: "Medicina Interna", title: "Hipertensión Arterial" },
  { id: "mi-dm", area: "Medicina Interna", title: "Diabetes Mellitus" },
  { id: "mi-ci", area: "Medicina Interna", title: "Cardiopatía Isquémica" },
  { id: "mi-irc", area: "Medicina Interna", title: "IRC" },
  { id: "mi-neu", area: "Medicina Interna", title: "Neumonías" },
  { id: "cir-abdomen", area: "Cirugía", title: "Abdomen Agudo" },
  {
    id: "cir-trauma",
    area: "Cirugía",
    title: "Valoración Inicial y Reanimación del Paciente Lesionado",
  },
  { id: "cir-asepsia", area: "Cirugía", title: "Asepsia y Antisepsia" },
  { id: "cir-fracturas", area: "Cirugía", title: "Fracturas de MS y MI" },
  {
    id: "cir-suturas",
    area: "Cirugía",
    title: "Materiales de Sutura y Agentes Anestésicos Locales",
  },
  { id: "ped-gea", area: "Pediatría", title: "Gastroenteritis Aguda" },
  {
    id: "ped-ivrs",
    area: "Pediatría",
    title: "Infecciones de Vías Respiratorias Superiores",
  },
  {
    id: "ped-nac",
    area: "Pediatría",
    title: "Neumonía adquirida en la comunidad",
  },
  {
    id: "ped-crisis",
    area: "Pediatría",
    title: "Crisis epilépticas en la Infancia",
  },
  {
    id: "ped-electrolitos",
    area: "Pediatría",
    title: "Trastornos Electrolíticos y Ácido básicos",
  },
  { id: "go-nacer", area: "Ginecología y Obstetricia", title: "Ley Nacer con Cariño" },
  { id: "go-hpp", area: "Ginecología y Obstetricia", title: "Hemorragia Posparto" },
  {
    id: "go-the",
    area: "Ginecología y Obstetricia",
    title: "Trastornos Hipertensivos del Embarazo",
  },
  { id: "go-sepsis", area: "Ginecología y Obstetricia", title: "Sepsis en Obstetricia" },
  { id: "go-parto", area: "Ginecología y Obstetricia", title: "Trabajo de Parto Normal" },
  { id: "tg-dengue", area: "Temas Generales", title: "Dengue" },
  { id: "tg-influenza", area: "Temas Generales", title: "Influenza" },
  { id: "tg-febril", area: "Temas Generales", title: "Enfermedad Febril Eruptiva" },
  { id: "tg-rcp", area: "Temas Generales", title: "RCP" },
  {
    id: "tg-ram",
    area: "Temas Generales",
    title: "Resistencia a Antimicrobianos",
  },
] as const;

export const PRESET_QUESTION_COUNTS = [10, 25, 50, 100, 200, 500] as const;

export interface OpaqueGuards {
  externalRequests: string[];
  pageErrors: string[];
  consoleErrors: string[];
  assertZeroExternalRequests: () => void;
  assertZeroRuntimeErrors: () => void;
  assertAllClean: () => void;
}

export function isLocalOrInlineUrl(rawUrl: string): boolean {
  if (
    rawUrl.startsWith("data:") ||
    rawUrl.startsWith("blob:") ||
    rawUrl.startsWith("about:")
  ) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  } catch {
    return false;
  }
}

export function attachOpaqueGuards(page: Page): OpaqueGuards {
  const externalRequests: string[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("request", (req) => {
    const url = req.url();
    if (!isLocalOrInlineUrl(url)) {
      externalRequests.push(`${req.method()} ${url}`);
    }
  });

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });

  return {
    externalRequests,
    pageErrors,
    consoleErrors,
    assertZeroExternalRequests() {
      expect(
        externalRequests,
        `Unexpected outbound requests: ${externalRequests.join(", ")}`
      ).toEqual([]);
    },
    assertZeroRuntimeErrors() {
      expect(
        pageErrors,
        `Uncaught page errors: ${pageErrors.join(" | ")}`
      ).toEqual([]);
      expect(
        consoleErrors,
        `Console errors: ${consoleErrors.join(" | ")}`
      ).toEqual([]);
    },
    assertAllClean() {
      this.assertZeroExternalRequests();
      this.assertZeroRuntimeErrors();
    },
  };
}

export async function assertZeroStorageAndCookies(
  page: Page,
  options: { allowSessionStorage?: boolean } = {}
): Promise<void> {
  const snapshot = await page.evaluate(() => {
    let localCount = 0;
    let sessionCount = 0;
    try {
      localCount = window.localStorage.length;
    } catch {
      localCount = 0;
    }
    try {
      sessionCount = window.sessionStorage.length;
    } catch {
      sessionCount = 0;
    }
    return {
      cookie: document.cookie,
      localCount,
      sessionCount,
    };
  });

  expect(snapshot.cookie, "document.cookie must remain empty").toBe("");
  expect(snapshot.localCount, "localStorage must remain empty").toBe(0);
  if (!options.allowSessionStorage) {
    expect(
      snapshot.sessionCount,
      "sessionStorage must remain empty when opt-in persistence is OFF"
    ).toBe(0);
  }
}

export async function validatePdfDownload(download: Download): Promise<{
  filename: string;
  size: number;
  header: string;
  buffer: Buffer;
}> {
  const filename = download.suggestedFilename();
  expect(filename.toLowerCase()).toMatch(/\.pdf$/);

  const filePath = await download.path();
  expect(filePath, "Downloaded PDF path should exist").toBeTruthy();
  const buffer = fs.readFileSync(filePath!);
  expect(buffer.length, "PDF size must be > 1000 bytes").toBeGreaterThan(1000);

  const header = buffer.subarray(0, 7).toString("ascii");
  expect(header, "PDF must start with %PDF-1.").toBe("%PDF-1.");

  return { filename, size: buffer.length, header, buffer };
}

export async function selectPresetCount(
  page: Page,
  count: 10 | 25 | 50 | 100 | 200 | 500 | "Modo Libre"
): Promise<void> {
  const labelRegex =
    count === "Modo Libre" ? /modo\s+libre/i : new RegExp(`^\\s*${count}(\\s+preguntas?)?\\s*$`, "i");
  const btn = page.getByRole("button", { name: labelRegex }).first();
  if (await btn.count()) {
    await btn.click();
    return;
  }
  const radio = page.getByRole("radio", { name: labelRegex }).first();
  if (await radio.count()) {
    await radio.click();
    return;
  }
  await page.getByText(labelRegex).first().click();
}

export async function selectSimulatorMode(
  page: Page,
  mode: "Estudio" | "Examen"
): Promise<void> {
  const regex = new RegExp(mode, "i");
  const btn = page.getByRole("button", { name: regex }).first();
  if (await btn.count()) {
    await btn.click();
    return;
  }
  const radio = page.getByRole("radio", { name: regex }).first();
  if (await radio.count()) {
    await radio.click();
    return;
  }
  await page.getByText(regex).first().click();
}

export async function startSimulator(page: Page): Promise<void> {
  const startBtn = page
    .getByRole("button", {
      name: /iniciar|comenzar|empezar|generar\s+examen|iniciar\s+simulador/i,
    })
    .first();
  await expect(startBtn).toBeVisible();
  await startBtn.click();
}

export async function finishSimulator(page: Page): Promise<void> {
  const finishBtn = page
    .getByRole("button", {
      name: /finalizar\s+y\s+evaluar|finalizar\s+simulacro|calificar|terminar/i,
    })
    .first();
  await expect(finishBtn).toBeVisible();
  await finishBtn.click();

  const confirmBtn = page
    .getByRole("button", { name: /finalizar\s+ahora/i })
    .first();
  await confirmBtn
    .waitFor({ state: "visible", timeout: 2000 })
    .then(() => confirmBtn.click())
    .catch(() => {});
}

export async function getOptionButtons(page: Page): Promise<Locator> {
  const lettered = page.locator("button").filter({
    hasText: /^\s*[A-F][\).:\-\s]/,
  });
  if ((await lettered.count()) === 6) {
    return lettered;
  }
  const radios = page.getByRole("radio");
  if ((await radios.count()) === 6) {
    return radios;
  }
  return lettered;
}

export async function findPrivacyToggle(page: Page): Promise<Locator> {
  const switchOrCheckbox = page
    .getByRole("switch", { name: /sesión|session|persist|guardar|privacidad/i })
    .or(
      page.getByRole("checkbox", {
        name: /sesión|session|persist|guardar|privacidad/i,
      })
    )
    .first();
  return switchOrCheckbox;
}

export async function findClearSessionButton(page: Page): Promise<Locator> {
  return page
    .getByRole("button", { name: /borrar\s+sesión|limpiar\s+sesión/i })
    .first();
}
