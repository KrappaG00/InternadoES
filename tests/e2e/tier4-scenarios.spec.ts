import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  CLINICAL_AREAS,
  findClearSessionButton,
  finishSimulator,
  getOptionButtons,
  selectPresetCount,
  selectSimulatorMode,
  startSimulator,
  validatePdfDownload,
} from "./helpers/opaque";

test.describe("Tier 4 — Real-World ENAI 2027 Scenarios (Opaque-Box)", () => {
  test("T4-SCEN-01: ENAI Aspirant Full Study-to-Exam Cycle (Medicina Interna)", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    // 1. Open Internado Hub
    await page.goto("/internado");
    await expect(page.getByText(/Medicina Interna/i).first()).toBeVisible();

    // 2. Study Hipertensión Arterial theory
    await page.goto("/teoria/mi-hta");
    await expect(
      page.getByRole("heading", { name: /hipertensión\s+arterial/i }).first()
    ).toBeVisible();

    // 3. Solve a clinical case in /casos
    await page.goto("/casos");
    await page
      .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
      .first()
      .click();
    const firstDecision = page
      .locator("main button:not([disabled])")
      .filter({ hasNotText: /reiniciar|volver|regresar|borrar\s+sesión/i })
      .first();
    if (await firstDecision.count()) {
      await firstDecision.click();
    }

    // 4. Take a 25-question Examen in /simulador
    await page.goto("/simulador");
    await selectPresetCount(page, 25);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    for (let i = 0; i < 3; i++) {
      const options = await getOptionButtons(page);
      await options.nth(i % 6).click();
      const nextBtn = page.getByRole("button", { name: /siguiente/i }).first();
      if (await nextBtn.count()) {
        await nextBtn.click();
      }
    }

    await finishSimulator(page);

    // 5. Export PDF report
    const pdfBtn = page
      .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
      .first();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      pdfBtn.click(),
    ]);
    await validatePdfDownload(download);

    // 6. Clear session (Borrar sesión)
    const clearBtn = await findClearSessionButton(page);
    if (await clearBtn.count()) {
      await clearBtn.click();
    }
    await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
    guards.assertAllClean();
  });

  test("T4-SCEN-02: Emergency & Trauma Rotation Prep (Cirugía -> Casos -> Glosario)", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/casos");

    const cirugiaFilter = page
      .getByRole("button", { name: /cirugía/i })
      .or(page.getByRole("combobox"))
      .first();
    if (await cirugiaFilter.count()) {
      if ((await cirugiaFilter.evaluate((el) => el.tagName)) === "SELECT") {
        await cirugiaFilter.selectOption({ label: "Cirugía" });
      } else {
        await cirugiaFilter.click();
      }
    }

    await page
      .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
      .first()
      .click();

    await expect(page.locator("main")).toContainText(/PA|FC|FR|SpO2|Temp/i);

    for (let step = 0; step < 12; step++) {
      const done = await page
        .getByText(/resumen\s+final|desenlace|caso\s+completado/i)
        .first()
        .isVisible()
        .catch(() => false);
      if (done) break;

      const decision = page
        .locator("main button:not([disabled])")
        .filter({ hasNotText: /reiniciar|volver|regresar|borrar\s+sesión/i })
        .first();
      if ((await decision.count()) === 0) break;
      await decision.click();
    }

    await page.goto("/glosario");
    const searchInput = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/buscar/i))
      .first();
    await searchInput.fill("shock");
    await expect(page.locator("main")).toBeVisible();

    await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
    guards.assertAllClean();
  });

  test("T4-SCEN-03: Comprehensive Mock Exam (100 Questions Across All 5 Areas)", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/simulador");

    // Ensure all 5 areas are represented if area checkboxes exist
    for (const area of CLINICAL_AREAS) {
      const cb = page
        .getByRole("checkbox", { name: new RegExp(area, "i") })
        .first();
      if ((await cb.count()) && !(await cb.isChecked())) {
        await cb.check();
      }
    }

    await selectPresetCount(page, 100);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    await expect(await getOptionButtons(page)).toHaveCount(6);
    await (await getOptionButtons(page)).first().click();

    await finishSimulator(page);

    const resultsText = await page.locator("main").innerText();
    expect(resultsText).toMatch(/\d+(\.\d+)?\s*%/);
    expect(resultsText).toMatch(/nota|calificación|puntaje/i);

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

  test("T4-SCEN-04: Mobile Rapid Review (375x812, Modo Libre, Blocked Storage)", async ({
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

    await page.setViewportSize({ width: 375, height: 812 });
    const guards = attachOpaqueGuards(page);

    await page.goto("/simulador");
    await selectPresetCount(page, "Modo Libre");
    await selectSimulatorMode(page, "Estudio");
    await startSimulator(page);

    for (let i = 0; i < 2; i++) {
      const options = await getOptionButtons(page);
      await expect(options).toHaveCount(6);
      await options.first().click();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow).toBe(false);

      const nextBtn = page.getByRole("button", { name: /siguiente/i }).first();
      if (await nextBtn.count()) {
        await nextBtn.click();
      }
    }

    guards.assertAllClean();
  });
});
