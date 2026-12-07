import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  findClearSessionButton,
  findPrivacyToggle,
  finishSimulator,
  getOptionButtons,
  selectPresetCount,
  selectSimulatorMode,
  startSimulator,
  validatePdfDownload,
} from "./helpers/opaque";

test.describe("Tier 3 — Cross-Feature Combinations (Opaque-Box)", () => {
  test("T3-COMB-01: Theory -> Simulator -> PDF Export with zero external network calls", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    await page.goto("/teoria/mi-hta");
    await expect(
      page.getByRole("heading", { name: /hipertensión\s+arterial/i }).first()
    ).toBeVisible();

    const simCta = page.locator('main a[href*="/simulador"]').first();
    if (await simCta.count()) {
      await simCta.click();
    } else {
      await page.goto("/simulador");
    }
    await expect(page).toHaveURL(/\/simulador/);

    await selectPresetCount(page, 10);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    const options = await getOptionButtons(page);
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

  test("T3-COMB-02: Simulator + Privacy Toggle + Reload + Borrar Sesión", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/simulador");

    const toggle = await findPrivacyToggle(page);
    await toggle.check();

    await selectPresetCount(page, 10);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    for (let i = 0; i < 3; i++) {
      const options = await getOptionButtons(page);
      await options.first().click();
      const nextBtn = page.getByRole("button", { name: /siguiente/i }).first();
      if (await nextBtn.count()) {
        await nextBtn.click();
      }
    }

    await page.reload();
    await assertZeroStorageAndCookies(page, { allowSessionStorage: true });
    const sessionLenAfterReload = await page.evaluate(
      () => window.sessionStorage.length
    );
    expect(sessionLenAfterReload).toBeGreaterThan(0);

    const clearBtn = await findClearSessionButton(page);
    await clearBtn.click();

    await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
    guards.assertAllClean();
  });

  test("T3-COMB-03: Clinical Cases + Glossary Cross-Navigation", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/casos");

    await page
      .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
      .first()
      .click();
    await expect(page.locator("main")).toBeVisible();

    const glossaryNav = page
      .locator('nav a[href*="/glosario"], header a[href*="/glosario"]')
      .first();
    if (await glossaryNav.isVisible().catch(() => false)) {
      await glossaryNav.click();
    } else {
      await page.goto("/glosario");
    }
    await expect(page).toHaveURL(/\/glosario/);

    const searchInput = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/buscar/i))
      .first();
    await searchInput.fill("dengue");
    await expect(page.getByText(/qué\s+significa/i).first()).toBeVisible();

    await page.goto("/casos");
    await expect(page.locator("main")).toBeVisible();
    guards.assertAllClean();
  });

  test("T3-COMB-04: Multi-Area Simulator + Mode Switch (Estudio -> Examen 25)", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/simulador");

    await selectPresetCount(page, 10);
    await selectSimulatorMode(page, "Estudio");
    await startSimulator(page);

    await (await getOptionButtons(page)).first().click();
    await expect(
      page.getByText(/correcta|incorrecta|explicación|referencia/i).first()
    ).toBeVisible();

    await page.goto("/simulador");
    await selectPresetCount(page, 25);
    await selectSimulatorMode(page, "Examen");
    await startSimulator(page);

    await expect(await getOptionButtons(page)).toHaveCount(6);
    await finishSimulator(page);

    const resultsText = await page.locator("main").innerText();
    expect(resultsText).toMatch(/\d+(\.\d+)?\s*%/);
    guards.assertAllClean();
  });

  test("T3-COMB-05: All-Routes Zero-Leak Audit across single session", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    for (const route of [
      "/",
      "/teoria/ped-gea",
      "/simulador",
      "/casos",
      "/glosario",
    ]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
    }

    guards.assertAllClean();
  });
});
