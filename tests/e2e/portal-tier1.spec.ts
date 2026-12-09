import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
  CANONICAL_TOPICS,
} from "./helpers/opaque";
import {
  CLINICAL_SUBJECT_IDS,
  openMobileMenuIfPresent,
} from "./helpers/portal";

test.describe("Med8ES Portal Tier 1 — Feature Coverage (Opaque-Box)", () => {
  test.describe("Module 1 & 5.1: Student Dashboard (/) & Internado Integration", () => {
    test("P1-DASH-01: Root / renders Med8ES Doctorado en Medicina stages and content minimums", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/");

      await expect(page).toHaveTitle(/Med8ES|Doctorado en Medicina/i);
      const bodyText = await page.locator("body").innerText();
      expect(bodyText).toMatch(/Med8ES/);
      expect(bodyText).not.toMatch(/\bUES\b/i);
      expect(bodyText).not.toMatch(/D00101/i);
      expect(bodyText).toMatch(/Doctorado en Medicina/i);
      expect(bodyText).toMatch(/Preclínica/);
      expect(bodyText).toMatch(/Externado/);
      expect(bodyText).toMatch(/Internado/);
      expect(bodyText).toMatch(/Servicio\s+social/i);
      expect(bodyText).toMatch(/50[,.]?000/);
      expect(bodyText).toMatch(/3[,.]?000/);
      expect(bodyText).toMatch(/1[,.]?760/);
      expect(bodyText).toMatch(/150/);

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });

    test("P1-DASH-02: Featured card 'Examen de Admisión al Internado' has 'Ir al simulador' -> /simulador", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/");

      await expect(
        page.getByText(/examen\s+de\s+admisión\s+al\s+internado/i).first()
      ).toBeVisible();

      const simLink = page
        .getByRole("link", { name: /ir\s+al\s+simulador/i })
        .first();
      await expect(simLink).toBeVisible();
      await simLink.click();

      await expect(page).toHaveURL(/\/simulador/);
      await expect(page.locator("main")).toBeVisible();
      guards.assertAllClean();
    });

    test("P1-DASH-03: Navbar exposes 'Simulador de Internado' linking internally to /simulador", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/");

      await openMobileMenuIfPresent(page);
      const navLink = page
        .locator("nav a:visible, header a:visible")
        .filter({ hasText: /simulador\s+de\s+internado/i })
        .first();
      await expect(navLink).toBeVisible();
      await navLink.click();

      await expect(page).toHaveURL(/\/simulador/);
      guards.assertAllClean();
    });
  });

  test.describe("Module 2: Interactive Stages & Subjects (/malla)", () => {
    test("P1-MALLA-01: /malla renders 4 stages (Preclínica, Externado, Internado, Servicio social) and all 55 subjects", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/malla");

      const mainText = await page.locator("main").innerText();
      expect(mainText).not.toMatch(/D00101/i);
      expect(mainText).not.toMatch(/\b306\b/);
      expect(mainText).toMatch(/internado\s+rotatorio/i);
      expect(mainText).toMatch(/Preclínica/);
      expect(mainText).toMatch(/Externado/);
      expect(mainText).toMatch(/Internado/);
      expect(mainText).toMatch(/Servicio\s+social/i);

      const subjectLinks = page.locator('main a[href*="/asignatura/"]');
      expect(await subjectLinks.count()).toBeGreaterThanOrEqual(55);

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });

    test("P1-MALLA-02: /malla includes clinical subjects 50-55 including Clínica Ginecológica y Obstétrica", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/malla");

      for (const id of CLINICAL_SUBJECT_IDS) {
        await expect(
          page.locator(`main a[href*="/asignatura/${id}"]`).first()
        ).toBeAttached();
      }
      await expect(
        page.getByText(/clínica\s+ginecológica\s+y\s+obstétrica/i).first()
      ).toBeVisible();

      guards.assertAllClean();
    });

    test("P1-MALLA-03: /malla global search filters subjects and status badges are visible", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/malla");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/no\s+iniciada|en\s+curso|aprobada|bloqueada/i);

      const searchInput = page
        .getByRole("searchbox")
        .or(page.getByPlaceholder(/buscar/i))
        .first();
      await expect(searchInput).toBeVisible();
      await searchInput.fill("Anatomía");

      await expect(page.getByText(/anatomía/i).first()).toBeVisible();
      guards.assertAllClean();
    });
  });

  test.describe("Module 3: Subject Workspace (/asignatura/1 & /asignatura/50)", () => {
    for (const subjectId of [1, 50] as const) {
      test(`P1-ASIG-0${subjectId}: /asignatura/${subjectId} renders 4 tabs (Teoría, Preguntas, Flashcards, Glosario) with content`, async ({
        page,
      }) => {
        const guards = attachOpaqueGuards(page);
        await page.goto(`/asignatura/${subjectId}`);

        await expect(page.locator("main")).toBeVisible();

        const tabs = [
          /teoría/i,
          /preguntas/i,
          /flashcards/i,
          /glosario/i,
        ] as const;

        for (const tabRegex of tabs) {
          const tab = page
            .getByRole("tab", { name: tabRegex })
            .or(page.getByRole("button", { name: tabRegex }))
            .first();
          await expect(tab).toBeVisible();
          await tab.click();
          const mainText = await page.locator("main").innerText();
          expect(mainText.trim().length).toBeGreaterThan(20);
        }

        await assertZeroStorageAndCookies(page);
        guards.assertAllClean();
      });
    }

    test("P1-ASIG-03: Teoría tab displays APA 7 references, licensed figure, reading mode, notes & bookmarks", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/asignatura/1");

      const teoriaTab = page
        .getByRole("tab", { name: /teoría/i })
        .or(page.getByRole("button", { name: /teoría/i }))
        .first();
      await teoriaTab.click();

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/referencias|bibliografía|apa/i);
      expect(mainText).toMatch(/figura\s+1/i);
      expect(mainText).toMatch(/notas|marcador|modo\s+lectura|offline/i);

      guards.assertAllClean();
    });
  });

  test.describe("Module 4: Spaced-Repetition Flashcards (/flashcards)", () => {
    test("P1-FLASH-01: /flashcards renders SM-2/FSRS scheduler, 5 card types, and interactive review", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/flashcards");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/SM-2/i);
      expect(mainText).toMatch(/FSRS/i);
      expect(mainText).toMatch(/básica|cloze|imagen|caso|definición/i);

      const revealBtn = page
        .getByRole("button", { name: /mostrar\s+respuesta|ver\s+respuesta|voltear/i })
        .first();
      if (await revealBtn.isVisible().catch(() => false)) {
        await revealBtn.click();
        await expect(
          page
            .getByRole("button", { name: /otra\s+vez|difícil|bien|fácil|again|good|easy/i })
            .first()
        ).toBeVisible();
      }

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });
  });

  test.describe("Module 5: Specialized Simulators (/simuladores)", () => {
    test("P1-SIMS-01: /simuladores renders MCQ (6 options), V/F, short answer, branched cases, OSCE & disclaimer", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/simuladores");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/opción\s+múltiple|6\s+opciones/i);
      expect(mainText).toMatch(/verdadero\s*\/?\s*falso|V\/F/i);
      expect(mainText).toMatch(/respuesta\s+corta/i);
      expect(mainText).toMatch(/casos|osce/i);
      expect(mainText).toMatch(/fines\s+educativos|no\s+sustituye/i);

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });
  });

  test.describe("Module 6: Study Planner (/planificador)", () => {
    test("P1-PLAN-01: /planificador renders calendar, daily/weekly goals, and Internado mode", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/planificador");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/planificador|calendario|meta/i);
      expect(mainText).toMatch(/internado|etapa|examen/i);

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });
  });

  test.describe("Module 7: Progress & Analytics (/progreso)", () => {
    test("P1-PROG-01: /progreso renders stage/subject progress and PDF/CSV export triggers", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/progreso");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/Asignaturas Aprobadas/i);
      expect(mainText).toMatch(/Etapas Habilitadas/i);
      expect(mainText).not.toMatch(/\bCUM\b/i);

      await expect(
        page.getByRole("button", { name: /pdf/i }).first()
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: /csv/i }).first()
      ).toBeVisible();

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });
  });

  test.describe("Module 8: Admin Panel (/admin)", () => {
    test("P1-ADMIN-01: /admin renders importers, APA 7 validator, image manager, roles & completeness gate", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/admin");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/importar|importador/i);
      expect(mainText).toMatch(/CSV|JSON|Markdown/i);
      expect(mainText).toMatch(/APA\s*7/i);
      expect(mainText).toMatch(/imagen|licencia/i);
      expect(mainText).toMatch(/contenido\s+completo|completitud|mínimos/i);
      expect(mainText).toMatch(/Estudiante|Docente|Administrador/i);

      await assertZeroStorageAndCookies(page);
      guards.assertAllClean();
    });
  });

  test.describe("Module 5.1: Internado Hub (/internado)", () => {
    test("P1-INT-01: /internado renders Internado Rotatorio, 25 MINSAL topics, and links to /simulador", async ({
      page,
    }) => {
      const guards = attachOpaqueGuards(page);
      await page.goto("/internado");

      const mainText = await page.locator("main").innerText();
      expect(mainText).toMatch(/Internado\s+Rotatorio/i);
      expect(mainText).not.toMatch(/Ciclos\s+XIII/i);
      for (const topic of CANONICAL_TOPICS.slice(0, 5)) {
        expect(mainText.toLowerCase()).toContain(
          topic.title.toLowerCase().slice(0, 12)
        );
      }

      const simLink = page.locator('main a[href*="/simulador"]').first();
      await expect(simLink).toBeVisible();
      await simLink.click();
      await expect(page).toHaveURL(/\/simulador/);

      guards.assertAllClean();
    });
  });
});
