import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  finishSimulator,
  getOptionButtons,
  selectPresetCount,
  selectSimulatorMode,
  startSimulator,
  validatePdfDownload,
} from "./helpers/opaque";
import {
  assertNoHorizontalOverflow,
  PORTAL_ROUTES,
  validateCsvDownload,
} from "./helpers/portal";

test.describe("Med8ES Portal Tier 4 — Real-World Student & Admin Scenarios (Opaque-Box)", () => {
  test("P4-SCEN-01: Mobile (375x812) and Desktop (1280x800) responsive layout across key portal routes", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      for (const route of [
        "/",
        "/malla",
        "/asignatura/1",
        "/flashcards",
        "/progreso",
        "/admin",
      ]) {
        await page.goto(route);
        await expect(page.locator("main")).toBeVisible();
        await assertNoHorizontalOverflow(page);
      }
    }

    await assertZeroStorageAndCookies(page);
    guards.assertAllClean();
  });

  test("P4-SCEN-02: Internado rotation student navigates Cycles XIII-XIV (/internado) -> /simulador -> PDF export", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    await page.goto("/internado");
    await expect(
      page.getByText(/XIII|XIV|Internado\s+Rotatorio/i).first()
    ).toBeVisible();

    const simLink = page.locator('main a[href*="/simulador"]').first();
    await expect(simLink).toBeVisible();
    await simLink.click();
    await expect(page).toHaveURL(/\/simulador/);

    await selectPresetCount(page, 10);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    const options = await getOptionButtons(page);
    await expect(options).toHaveCount(6);
    await options.first().click();

    await finishSimulator(page);

    const pdfBtn = page
      .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
      .first();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      pdfBtn.click(),
    ]);
    await validatePdfDownload(download);

    await assertZeroStorageAndCookies(page);
    guards.assertAllClean();
  });

  test("P4-SCEN-03: Admin imports valid JSON/CSV batch in /admin with pre-validation feedback", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/admin");

    const importTab = page
      .getByRole("tab", { name: /importar|importadores/i })
      .or(page.getByRole("button", { name: /importar|importadores/i }))
      .first();
    if (await importTab.isVisible().catch(() => false)) {
      await importTab.click();
    }

    const validJson = JSON.stringify([
      {
        subjectId: 1,
        front: "¿Cuál es la posición anatómica estándar?",
        back: "Bipedestación, mirada al frente, palmas hacia adelante.",
        type: "básica",
      },
    ]);

    const textarea = page.locator("main textarea").first();
    await expect(textarea).toBeVisible();
    await textarea.fill(validJson);

    const importBtn = page
      .getByRole("button", { name: /importar|validar\s+e\s+importar/i })
      .first();
    await importBtn.click();

    await expect(
      page.getByText(/importad|éxito|1\s+elemento|válido/i).first()
    ).toBeVisible();

    guards.assertAllClean();
  });

  test("P4-SCEN-04: Student exports PDF and CSV analytics reports from /progreso with zero network leaks", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/progreso");

    const pdfBtn = page
      .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf|pdf/i })
      .first();
    await expect(pdfBtn).toBeVisible();
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      pdfBtn.click(),
    ]);
    await validatePdfDownload(pdfDownload);

    const csvBtn = page
      .getByRole("button", { name: /exportar\s+csv|descargar\s+csv|csv/i })
      .first();
    await expect(csvBtn).toBeVisible();
    const [csvDownload] = await Promise.all([
      page.waitForEvent("download"),
      csvBtn.click(),
    ]);
    await validateCsvDownload(csvDownload);

    for (const route of PORTAL_ROUTES.slice(0, 3)) {
      await page.goto(route);
      await assertZeroStorageAndCookies(page);
    }

    guards.assertAllClean();
  });
});
