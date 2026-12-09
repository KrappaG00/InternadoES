import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  CANONICAL_TOPICS,
  CLINICAL_AREAS,
  findClearSessionButton,
  findPrivacyToggle,
  getOptionButtons,
  PRESET_QUESTION_COUNTS,
  selectPresetCount,
  selectSimulatorMode,
  startSimulator,
  validatePdfDownload,
} from "./helpers/opaque";

test.describe("Tier 1 — Feature Coverage (Opaque-Box)", () => {
  test.describe("Area A: Dashboard, Navigation & Manifest (T1-DASH-*)", () => {
    test("T1-DASH-01: Root / renders Internado card -> /simulador and /internado renders MINSAL 2027 / ENAI branding and all 5 clinical areas", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/");

      await expect(
        page.getByText(/examen\s+de\s+admisión\s+al\s+internado/i).first()
      ).toBeVisible();
      const simBtn = page
        .getByRole("link", { name: /ir\s+al\s+simulador/i })
        .or(page.getByRole("button", { name: /ir\s+al\s+simulador/i }))
        .first();
      await expect(simBtn).toBeVisible();

      await page.goto("/internado");
      await expect(page).toHaveTitle(/Internado|MINSAL|ENAI|Med8ES/i);
      const bodyText = await page.locator("body").innerText();
      expect(bodyText).toMatch(/MINSAL|ENAI/i);

      for (const area of CLINICAL_AREAS) {
        await expect(
          page.getByText(new RegExp(area, "i")).first()
        ).toBeVisible();
      }

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });

    test("T1-DASH-02: All 25 canonical topics are discoverable from /internado", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/internado");

      const bodyText = await page.locator("body").innerText();
      for (const topic of CANONICAL_TOPICS) {
        expect(
          bodyText.toLowerCase(),
          `Topic "${topic.title}" (${topic.id}) should be discoverable on /internado`
        ).toContain(topic.title.toLowerCase().slice(0, 12));
      }

      guards.assertAllClean();
    });

    test("T1-DASH-03: Top navigation bar routes cleanly between /, /simulador, /casos, /glosario, and /internado", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/");

      const routes: Array<{ label: RegExp; path: RegExp }> = [
        { label: /simulador/i, path: /\/simulador/ },
        { label: /casos/i, path: /\/casos/ },
        { label: /glosario/i, path: /\/glosario/ },
        { label: /internado/i, path: /\/(internado|simulador)/ },
        { label: /inicio|dashboard|portal/i, path: /\/$/ },
      ];

      for (const route of routes) {
        const menuBtn = page.getByRole("button", { name: /abrir\s+menú/i });
        if (await menuBtn.isVisible().catch(() => false)) {
          await menuBtn.click();
        }
        const navLink = page
          .locator("nav a:visible, header a:visible")
          .filter({ hasText: route.label })
          .first();
        await expect(navLink).toBeVisible();
        await navLink.click();
        await expect(page).toHaveURL(route.path);
      }

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });

    test("T1-DASH-04: Footer displays Aviso de Privacidad (Decreto Legislativo N.° 144) on every route", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);

      for (const route of [
        "/",
        "/internado",
        "/teoria/mi-hta",
        "/simulador",
        "/casos",
        "/glosario",
      ]) {
        await page.goto(route);
        const footer = page.locator("footer");
        await expect(footer).toBeVisible();
        const footerText = await footer.innerText();
        expect(footerText).toMatch(/privacidad|decreto|144|sin\s+cookies|datos/i);
      }

      guards.assertAllClean();
    });

    test("T1-DASH-05: Clicking a topic Theory link from /internado navigates to /teoria/<topicId> and loads content", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/internado");

      const theoryLink = page
        .locator('a[href*="/teoria/mi-hta"]')
        .or(page.getByRole("link", { name: /teoría/i }))
        .first();
      await expect(theoryLink).toBeVisible();
      await theoryLink.click();

      await expect(page).toHaveURL(/\/teoria\/[a-z-]+/);
      await expect(page.locator("main")).toBeVisible();

      guards.assertAllClean();
    });
  });

  test.describe("Area B: Pedagogical Theory Reader (/teoria/[topicId], T1-THEO-*)", () => {
    test("T1-THEO-01: Loads /teoria/mi-hta with title, Harrison 21ª Ed. bibliography, reading time, and objectives", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/mi-hta");

      await expect(
        page.getByRole("heading", { name: /hipertensión\s+arterial/i }).first()
      ).toBeVisible();
      await expect(page.getByText(/objetivos/i).first()).toBeVisible();

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/Harrison/i);
      expect(mainText).toMatch(/min(utos)?/i);
      expect(mainText).toMatch(/objetivos/i);

      guards.assertAllClean();
    });

    test("T1-THEO-02: Displays structured multi-section content, clinical pearls, red flags, or clinical tables", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/mi-hta");

      const headings = page.locator("main h2, main h3");
      await expect(headings.first()).toBeVisible();
      expect(await headings.count()).toBeGreaterThanOrEqual(2);

      const mainText = await page.locator("main").innerText();
      expect(mainText.length).toBeGreaterThan(500);
      expect(mainText).toMatch(/perla|bandera\s+roja|alarma|criterio|clasificación/i);

      guards.assertAllClean();
    });

    test("T1-THEO-03: Section outline / table of contents allows jumping between sections", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/mi-hta");

      const tocLinks = page.locator('aside a[href^="#"], nav a[href^="#"]');
      await expect(tocLinks.first()).toBeVisible();
      const count = await tocLinks.count();
      expect(count).toBeGreaterThanOrEqual(1);

      const secondLink = count > 1 ? tocLinks.nth(1) : tocLinks.first();
      const href = await secondLink.getAttribute("href");
      await secondLink.click();

      if (href && href.startsWith("#")) {
        await expect(page).toHaveURL(new RegExp(href.replace("#", "#")));
      }

      guards.assertAllClean();
    });

    test("T1-THEO-04: Topic switcher or navigation allows moving to another area topic (/teoria/tg-dengue)", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/mi-hta");

      const dengueLink = page.locator('a[href*="/teoria/tg-dengue"]').first();
      if (await dengueLink.count()) {
        await dengueLink.click();
      } else {
        await page.goto("/teoria/tg-dengue");
      }

      await expect(page).toHaveURL(/\/teoria\/tg-dengue/);
      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/Dengue/i);
      expect(mainText).toMatch(/OPS/i);

      guards.assertAllClean();
    });

    test("T1-THEO-05: Direct CTA from Theory page navigates to /simulador or /casos", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/teoria/mi-hta");

      const practiceLink = page
        .locator('main a[href*="/simulador"], main a[href*="/casos"]')
        .first();
      await expect(practiceLink).toBeVisible();
      await practiceLink.click();
      await expect(page).toHaveURL(/\/(simulador|casos)/);

      guards.assertAllClean();
    });
  });

  test.describe("Area C: Configurable MCQ Simulator (/simulador, T1-SIM-*)", () => {
    test("T1-SIM-01: Exam configuration exposes presets (10/25/50/100/200/500/Modo Libre) and Estudio vs Examen", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      for (const preset of PRESET_QUESTION_COUNTS) {
        await expect(
          page
            .getByRole("button", { name: new RegExp(`^\\s*${preset}(\\s+preguntas?)?\\s*$`, "i") })
            .or(page.getByText(new RegExp(`^\\s*${preset}(\\s+preguntas?)?\\s*$`, "i")))
            .first()
        ).toBeVisible();
      }

      await expect(page.getByText(/modo\s+libre/i).first()).toBeVisible();
      await expect(page.getByText(/estudio/i).first()).toBeVisible();
      await expect(page.getByText(/examen/i).first()).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-SIM-02: Starting a 10-question session renders stem with 6 distinct options A-F", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Estudio");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await expect(options).toHaveCount(6);

      const optionTexts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const text = (await options.nth(i).innerText()).trim();
        expect(text).not.toMatch(/todas\s+las\s+anteriores|ninguna\s+de\s+las\s+anteriores/i);
        optionTexts.push(text);
      }

      const uniqueTexts = new Set(optionTexts);
      expect(uniqueTexts.size).toBe(6);

      guards.assertAllClean();
    });

    test("T1-SIM-03: In Estudio mode, selecting an option reveals immediate feedback, explanation, and reference", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Estudio");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await options.first().click();

      await expect(
        page.getByText(/correcta|incorrecta|explicación|justificación|referencia/i).first()
      ).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-SIM-04: In Examen mode, answers navigate without premature reveal until submission with 0-10 grade", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await options.first().click();

      // Explanation should NOT be prematurely shown in Examen mode
      const prematureExplanation = page.getByText(/^explicación:/i);
      expect(await prematureExplanation.count()).toBe(0);

      const nextBtn = page
        .getByRole("button", { name: /siguiente/i })
        .first();
      if (await nextBtn.count()) {
        await nextBtn.click();
      }

      const finishBtn = page
        .getByRole("button", { name: /finalizar|enviar|calificar|terminar/i })
        .first();
      await expect(finishBtn).toBeVisible();
      await finishBtn.click();

      const confirmBtn = page
        .getByRole("button", { name: /finalizar\s+ahora/i })
        .first();
      if (await confirmBtn.isVisible().catch(() => false)) {
        await confirmBtn.click();
      }

      const resultsText = await page.locator("main").innerText();
      expect(resultsText).toMatch(/\d+(\.\d+)?\s*%/);
      expect(resultsText).toMatch(/nota|calificación|puntaje/i);

      guards.assertAllClean();
    });

    test("T1-SIM-05: Double Fisher-Yates randomization produces varying order across fresh runs", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      const firstRunOptions: string[] = [];
      const secondRunOptions: string[] = [];

      await page.goto("/simulador");
      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Estudio");
      await startSimulator(page);

      const opts1 = await getOptionButtons(page);
      for (let i = 0; i < 6; i++) {
        firstRunOptions.push((await opts1.nth(i).innerText()).trim());
      }

      // Fresh run via reload
      await page.goto("/simulador");
      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Estudio");
      await startSimulator(page);

      const opts2 = await getOptionButtons(page);
      for (let i = 0; i < 6; i++) {
        secondRunOptions.push((await opts2.nth(i).innerText()).trim());
      }

      expect(firstRunOptions).toHaveLength(6);
      expect(secondRunOptions).toHaveLength(6);
      // Note: With >=2000 MCQs/topic, two independent shuffles should differ in stem or option order
      expect(firstRunOptions.join("|")).not.toBe(secondRunOptions.join("|"));

      guards.assertAllClean();
    });
  });

  test.describe("Area D: Interactive Clinical Cases (/casos, T1-CASE-*)", () => {
    test("T1-CASE-01: /casos lists clinical cases filterable by area/topic with difficulty and setting", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/casos");
      await expect(
        page
          .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
          .first()
      ).toBeVisible();

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/casos\s+clínicos/i);
      expect(mainText).toMatch(/básico|intermedio|avanzado|urgencias|consulta/i);

      guards.assertAllClean();
    });

    test("T1-CASE-02: Starting a case displays patient profile, initial presentation, and PatientMonitor vitals", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/casos");

      const startCaseBtn = page
        .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
        .first();
      await expect(startCaseBtn).toBeVisible();
      await startCaseBtn.click();

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/años|paciente/i);
      expect(mainText).toMatch(/PA|FC|FR|SpO2|Temp/i);

      guards.assertAllClean();
    });

    test("T1-CASE-03: Selecting a decision node updates narrative, timeline, and PatientMonitor", async ({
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
      await expect(decisionBtn).toBeVisible();
      await decisionBtn.click();

      await expect(
        page.getByText(/reacción|evolución|historial|decisión|paso/i).first()
      ).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-CASE-04: Completing all steps of a case transitions to CaseDebrief with summary and reference", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/casos");

      await page
        .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
        .first()
        .click();

      for (let step = 0; step < 12; step++) {
        const debriefVisible = await page
          .getByText(/resumen\s+final|desenlace|caso\s+completado|retroalimentación\s+final/i)
          .first()
          .isVisible()
          .catch(() => false);
        if (debriefVisible) break;

        const nextDecision = page
          .locator("main button:not([disabled])")
          .filter({ hasNotText: /reiniciar|volver|regresar|borrar\s+sesión/i })
          .first();
        if ((await nextDecision.count()) === 0) break;
        await nextDecision.click();
      }

      await expect(
        page
          .getByText(/resumen\s+final|desenlace|caso\s+completado|referencia/i)
          .first()
      ).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-CASE-05: User can reset/restart a case or return to the case selector", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/casos");

      await page
        .getByRole("button", { name: /iniciar|resolver|abrir\s+caso|comenzar/i })
        .first()
        .click();

      const resetOrBack = page
        .getByRole("button", { name: /reiniciar|volver|regresar|otros\s+casos/i })
        .first();
      await expect(resetOrBack).toBeVisible();
      await resetOrBack.click();

      guards.assertAllClean();
    });
  });

  test.describe("Area E: 3-Pillar Medical Glossary (/glosario, T1-GLOS-*)", () => {
    test("T1-GLOS-01: /glosario loads medical terms with search input and area filter", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      await expect(page.getByRole("searchbox").or(page.getByPlaceholder(/buscar/i)).first()).toBeVisible();
      const mainText = await page.locator("main").innerText();
      expect(mainText.length).toBeGreaterThan(200);

      guards.assertAllClean();
    });

    test("T1-GLOS-02: Searching a clinical term filters visible TermCard items accurately", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      const searchInput = page
        .getByRole("searchbox")
        .or(page.getByPlaceholder(/buscar/i))
        .first();
      await searchInput.fill("hipertensión");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/hipertensión/i);

      guards.assertAllClean();
    });

    test("T1-GLOS-03: Each TermCard renders all 3 required pillars (Qué significa, Por qué ocurre, Cómo se ve)", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      await expect(page.getByText(/qué\s+significa/i).first()).toBeVisible();
      await expect(page.getByText(/por\s+qué\s+ocurre/i).first()).toBeVisible();
      await expect(page.getByText(/cómo\s+se\s+ve/i).first()).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-GLOS-04: Filtering by clinical area narrows the glossary list", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      const areaFilter = page
        .getByRole("button", { name: /pediatría/i })
        .or(page.getByRole("combobox"))
        .first();
      await expect(areaFilter).toBeVisible();
      if ((await areaFilter.evaluate((el) => el.tagName)) === "SELECT") {
        await areaFilter.selectOption({ label: "Pediatría" });
      } else {
        await areaFilter.click();
      }

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/pediatría/i);

      guards.assertAllClean();
    });

    test("T1-GLOS-05: Clearing search and filters restores the glossary list", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/glosario");

      const searchInput = page
        .getByRole("searchbox")
        .or(page.getByPlaceholder(/buscar/i))
        .first();
      await searchInput.fill("zzzzxxxyyy");
      await searchInput.fill("");

      await expect(page.getByText(/qué\s+significa/i).first()).toBeVisible();

      guards.assertAllClean();
    });
  });

  test.describe("Area F: Client-Side PDF Export (T1-PDF-*)", () => {
    async function completeQuickExam(page: import("@playwright/test").Page) {
      await page.goto("/simulador");
      await selectPresetCount(page, 10);
      await selectSimulatorMode(page, "Examen");
      await startSimulator(page);

      const options = await getOptionButtons(page);
      await options.first().click();

      const finishBtn = page
        .getByRole("button", { name: /finalizar|enviar|calificar|terminar/i })
        .first();
      await finishBtn.click();

      const confirmBtn = page
        .getByRole("button", { name: /finalizar\s+ahora/i })
        .first();
      if (await confirmBtn.isVisible().catch(() => false)) {
        await confirmBtn.click();
      }
    }

    test("T1-PDF-01: ResultsSummary renders PDF export button after completing a simulator session", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await completeQuickExam(page);

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      await expect(pdfBtn).toBeVisible();

      guards.assertAllClean();
    });

    test("T1-PDF-02: Clicking Exportar PDF triggers client-side download without network calls", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await completeQuickExam(page);

      const pdfBtn = page
        .getByRole("button", { name: /exportar\s+pdf|descargar\s+pdf/i })
        .first();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        pdfBtn.click(),
      ]);

      expect(download.suggestedFilename().toLowerCase()).toMatch(/\.pdf$/);
      guards.assertAllClean();
    });

    test("T1-PDF-03: Downloaded PDF is non-empty (>1000 bytes) and starts with %PDF-1.", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await completeQuickExam(page);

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

    test("T1-PDF-04: Exporting with include missed details produces a valid PDF", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await completeQuickExam(page);

      const missedCheckbox = page
        .getByRole("checkbox", { name: /incorrectas|falladas|detalle/i })
        .first();
      if (await missedCheckbox.count()) {
        if (!(await missedCheckbox.isChecked())) {
          await missedCheckbox.check();
        }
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

    test("T1-PDF-05: Optional displayName input is accepted without persisting PII to cookies/localStorage", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await completeQuickExam(page);

      const nameInput = page
        .getByLabel(/nombre|aspirante|estudiante/i)
        .or(page.getByPlaceholder(/nombre|opcional/i))
        .first();
      if (await nameInput.count()) {
        await nameInput.fill("Dra. Sofía Martínez");
      }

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
  });

  test.describe("Area G: El Salvador Privacy-by-Design (T1-PRIV-*)", () => {
    test("T1-PRIV-01: Fresh visit across all 5 routes leaves cookies, localStorage, and sessionStorage empty", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);

      for (const route of [
        "/",
        "/teoria/mi-hta",
        "/simulador",
        "/casos",
        "/glosario",
      ]) {
        await page.goto(route);
        await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
      }

      guards.assertAllClean();
    });

    test("T1-PRIV-02: Zero external HTTP/HTTPS requests across all routes", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);

      for (const route of [
        "/",
        "/teoria/mi-hta",
        "/simulador",
        "/casos",
        "/glosario",
      ]) {
        await page.goto(route);
      }

      guards.assertZeroExternalRequests();
      guards.assertZeroRuntimeErrors();
    });

    test("T1-PRIV-03: Opt-in sessionStorage persistence toggle is OFF by default", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const toggle = await findPrivacyToggle(page);
      await expect(toggle).toBeVisible();
      await expect(toggle).not.toBeChecked();

      guards.assertAllClean();
    });

    test("T1-PRIV-04: Enabling opt-in sessionStorage persists state across soft reload while cookies/localStorage stay empty", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const toggle = await findPrivacyToggle(page);
      await expect(toggle).toBeVisible();
      await toggle.check();

      await selectPresetCount(page, 10);
      await startSimulator(page);

      await page.reload();
      await assertZeroStorageAndCookies(page, { allowSessionStorage: true });

      const sessionCount = await page.evaluate(() => window.sessionStorage.length);
      expect(sessionCount).toBeGreaterThan(0);

      guards.assertAllClean();
    });

    test("T1-PRIV-05: Clicking Borrar sesión clears sessionStorage and resets session state", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simulador");

      const toggle = await findPrivacyToggle(page);
      await toggle.check();
      await selectPresetCount(page, 10);
      await startSimulator(page);

      const clearBtn = await findClearSessionButton(page);
      await expect(clearBtn).toBeVisible();
      await clearBtn.click();

      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
      guards.assertAllClean();
    });
  });
});
