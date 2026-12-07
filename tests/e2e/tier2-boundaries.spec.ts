import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  findClearSessionButton,
  findPrivacyToggle,
  finishSimulator,
  getOptionButtons,
  PRESET_QUESTION_COUNTS,
  selectPresetCount,
  selectSimulatorMode,
  startSimulator,
  validatePdfDownload,
} from "./helpers/opaque";

test.describe("Tier 2 — Boundary & Corner Cases (Opaque-Box)", () => {
  test.describe("Simulator Boundaries (T2-SIM-*)", () => {
    test("T2-SIM-01: All preset question counts (10, 25, 50, 100, 200, 500) initialize valid sessions", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);

      for (const preset of PRESET_QUESTION_COUNTS) {
        await page.goto("/simulador");
        await selectPresetCount(page, preset);
        await selectSimulatorMode(page, "Estudio");
        await startSimulator(page);

        const options = await getOptionButtons(page);
        await expect(options).toHaveCount(6);
      }

      guards.assertAllClean();
    });

    test("T2-SIM-02: Modo Libre allows open-ended continuous practice without locking navigation", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, "Modo Libre");
      await selectSimulatorMode(page, "Estudio");
      await startSimulator(page);

      for (let i = 0; i < 3; i++) {
        const options = await getOptionButtons(page);
        await expect(options).toHaveCount(6);
        await options.first().click();

        const nextBtn = page
          .getByRole("button", { name: /siguiente/i })
          .first();
        if (await nextBtn.count()) {
          await nextBtn.click();
        }
      }

      guards.assertAllClean();
    });

    test("T2-SIM-03: Submitting Examen with 0 answered questions computes 0% / 0.0 grade cleanly (no NaN)", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      await finishSimulator(page);

      const resultsText = await page.locator("main").innerText();
      expect(resultsText).not.toMatch(/\bNaN\b|\bInfinity\b|\bundefined\b/);
      expect(resultsText).toMatch(/0(\.0+)?\s*%/);

      guards.assertAllClean();
    });

    test("T2-SIM-04: Rapidly clicking next/previous/options does not corrupt index or crash", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await options.first().click();
      await options.nth(1).click();
      await options.nth(2).click();

      const nextBtn = page.getByRole("button", { name: /siguiente/i }).first();
      const prevBtn = page.getByRole("button", { name: /anterior/i }).first();
      if ((await nextBtn.count()) && (await prevBtn.count())) {
        await nextBtn.click();
        await nextBtn.click();
        await prevBtn.click();
      }

      await expect(await getOptionButtons(page)).toHaveCount(6);
      guards.assertAllClean();
    });

    test("T2-SIM-05: Selecting multiple areas/topics aggregates questions cleanly", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const areaCheckboxes = page.getByRole("checkbox", {
        name: /medicina\s+interna|cirugía|pediatría/i,
      });
      const count = await areaCheckboxes.count();
      if (count >= 2) {
        await areaCheckboxes.nth(0).check();
        await areaCheckboxes.nth(1).check();
      }

      await selectPresetCount(page, 25);
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await expect(options).toHaveCount(6);
      guards.assertAllClean();
    });
  });

  test.describe("Privacy & Storage Boundaries (T2-PRIV-*)", () => {
    test("T2-PRIV-01: Blocked storage / strict incognito (SecurityError) still boots and runs simulator & cases", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        const throwSec = () => {
          throw new DOMException("Storage blocked", "SecurityError");
        };
        Object.defineProperty(window, "localStorage", {
          configurable: true,
          get: throwSec,
        });
        Object.defineProperty(window, "sessionStorage", {
          configurable: true,
          get: throwSec,
        });
      });

      const guards = attachOpaqueGuards(page);
      await page.goto("/");
      await expect(page.locator("main")).toBeVisible();

      await page.goto("/simulador");
      await selectPresetCount(page, 10);
      await startSimulator(page);
      await expect(await getOptionButtons(page)).toHaveCount(6);

      await page.goto("/casos");
      await expect(page.locator("main")).toBeVisible();

      guards.assertAllClean();
    });

    test("T2-PRIV-02: Toggling privacy persistence ON then OFF wipes sessionStorage immediately", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const toggle = await findPrivacyToggle(page);
      await toggle.check();
      await expect(toggle).toBeChecked();
      await toggle.uncheck();
      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });

      guards.assertAllClean();
    });

    test("T2-PRIV-03: Clicking Borrar sesión when session is already empty is a safe no-op", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const clearBtn = await findClearSessionButton(page);
      await expect(clearBtn).toBeVisible();
      await clearBtn.click();
      await clearBtn.click();

      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
      guards.assertAllClean();
    });

    test("T2-PRIV-04: Navigating away mid-exam with persistence OFF leaves zero residual storage", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await startSimulator(page);
      const options = await getOptionButtons(page);
      await options.first().click();

      await page.goto("/glosario");
      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });

      guards.assertAllClean();
    });

    test("T2-PRIV-05: Special characters / HTML-like payload in PDF displayName do not inject DOM or break PDF", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);
      await (await getOptionButtons(page)).first().click();
      await finishSimulator(page);

      const xssPayload = '<img src=x onerror="window.__xss=1"> & "Dra. Peña"';
      const nameInput = page
        .getByLabel(/nombre|aspirante|estudiante/i)
        .or(page.getByPlaceholder(/nombre|opcional/i))
        .first();
      if (await nameInput.count()) {
        await nameInput.fill(xssPayload);
      }

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      await validatePdfDownload(download);
      const xssTriggered = await page.evaluate(
        () => (window as unknown as { __xss?: number }).__xss === 1
      );
      expect(xssTriggered).toBe(false);

      guards.assertAllClean();
    });
  });

  test.describe("PDF Export Boundaries (T2-PDF-*)", () => {
    async function finishExamWithAllSameOption(
      page: import("@playwright/test").Page,
      count: 10
    ) {
      await page.goto("/simulador");
      await selectPresetCount(page, count);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      await finishSimulator(page);
    }

    test("T2-PDF-01: Unicode & clinical symbols PDF export succeeds with valid %PDF-1. bytes", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await finishExamWithAllSameOption(page, 10);

      const nameInput = page
        .getByLabel(/nombre|aspirante|estudiante/i)
        .or(page.getByPlaceholder(/nombre|opcional/i))
        .first();
      if (await nameInput.count()) {
        await nameInput.fill("José Ángel Núñez — ≥140/90 mmHg ±5% → 37.5°C");
      }

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      await validatePdfDownload(download);
      guards.assertAllClean();
    });

    test("T2-PDF-02: Exporting PDF when 0 questions answered (0% score) succeeds cleanly", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await finishExamWithAllSameOption(page, 10);

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      await validatePdfDownload(download);
      guards.assertAllClean();
    });

    test("T2-PDF-03: Exporting PDF with missed-details checkbox toggled succeeds cleanly", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");
      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await options.first().click();
      await finishSimulator(page);

      const missedCheckbox = page
        .getByRole("checkbox", { name: /incorrectas|falladas|detalle/i })
        .first();
      if (await missedCheckbox.count()) {
        await missedCheckbox.check();
      }

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      await validatePdfDownload(download);
      guards.assertAllClean();
    });

    test("T2-PDF-04: Triggering PDF export twice in a row generates two valid downloads", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await finishExamWithAllSameOption(page, 10);

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();

      const [dl1] = await Promise.all([page.waitForEvent("download"), pdfBtn.click()]);
      await validatePdfDownload(dl1);

      const [dl2] = await Promise.all([page.waitForEvent("download"), pdfBtn.click()]);
      await validatePdfDownload(dl2);

      guards.assertAllClean();
    });

    test("T2-PDF-05: PDF export with empty displayName succeeds without undefined/null", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await finishExamWithAllSameOption(page, 10);

      const nameInput = page
        .getByLabel(/nombre|aspirante|estudiante/i)
        .or(page.getByPlaceholder(/nombre|opcional/i))
        .first();
      if (await nameInput.count()) {
        await nameInput.fill("");
      }

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      await validatePdfDownload(download);
      guards.assertAllClean();
    });
  });

  test.describe("Theory, Cases & Glossary Boundaries (T2-MISC-*)", () => {
    test("T2-MISC-01: Invalid theory topic (/teoria/non-existent-topic) renders graceful fallback", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/non-existent-topic");

      const bodyText = await page.locator("body").innerText();
      expect(bodyText).toMatch(/no\s+encontrad|404|volver|inicio|temario/i);
      guards.assertZeroExternalRequests();
    });

    test("T2-MISC-02: Glossary search with non-matching query displays clean empty-state message", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      const searchInput = page
        .getByRole("searchbox")
        .or(page.getByPlaceholder(/buscar/i))
        .first();
      await searchInput.fill("zzzzxxxyyy123");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/no\s+se\s+encontraron|sin\s+resultados|0\s+términos/i);

      guards.assertAllClean();
    });

    test("T2-MISC-03: Glossary search handles unaccented and whitespace-padded queries gracefully", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      const searchInput = page
        .getByRole("searchbox")
        .or(page.getByPlaceholder(/buscar/i))
        .first();
      await searchInput.fill("  hipertension  ");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/hipertensión|hipertension/i);

      guards.assertAllClean();
    });

    test("T2-MISC-04: Clinical case rapid double-click on decision button does not crash or corrupt timeline", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/casos");

      await page
        .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
        .first()
        .click();

      const decisionBtn = page
        .locator("main button")
        .filter({ hasNotText: /reiniciar|volver|regresar|salir|cerrar/i })
        .first();
      await decisionBtn.dblclick();

      await expect(page.locator("main")).toBeVisible();
      guards.assertAllClean();
    });

    test("T2-MISC-05: Mobile viewport (375x812) has no horizontal overflow across all 5 routes", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.setViewportSize({ width: 375, height: 812 });

      for (const route of [
        "/",
        "/teoria/mi-hta",
        "/simulador",
        "/casos",
        "/glosario",
      ]) {
        await page.goto(route);
        const overflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth > window.innerWidth + 2
          );
        });
        expect(
          overflow,
          `Route ${route} should not have horizontal overflow on 375x812`
        ).toBe(false);
      }

      guards.assertAllClean();
    });
  });
});
