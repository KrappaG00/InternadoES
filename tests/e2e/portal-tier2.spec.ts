import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
} from "./helpers/opaque";
import { PORTAL_ROUTES } from "./helpers/portal";

test.describe("Med8ES Portal Tier 2 — Boundary & Corner Cases (Opaque-Box)", () => {
  test("P2-MALLA-01: Prerequisite locking blocks dependent subjects until prerequisites are approved", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/malla");

    // Clinical subject 50 (or Cycle II+ subject) has unmet prerequisites by default -> bloqueada
    await expect(page.getByText(/bloqueada/i).first()).toBeVisible();

    const blockedControl = page
      .locator('[data-status="bloqueada"], [aria-disabled="true"]')
      .or(page.getByRole("button", { name: /bloqueada|prerrequisito/i }))
      .first();
    await expect(blockedControl).toBeVisible();

    const mainText = await page.locator("main").innerText();
    expect(mainText).toMatch(/prerrequisito|bloqueada/i);

    guards.assertAllClean();
  });

  test("P2-APA-01: APA 7 validator blocks uncited references and invalid DOI formats", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/admin");

    const apaTab = page
      .getByRole("tab", { name: /apa\s*7|citas|referencias/i })
      .or(page.getByRole("button", { name: /apa\s*7|citas|referencias/i }))
      .first();
    if (await apaTab.isVisible().catch(() => false)) {
      await apaTab.click();
    }

    const doiInput = page
      .getByLabel(/doi/i)
      .or(page.getByPlaceholder(/doi|10\.\d{4}/i))
      .first();
    await expect(doiInput).toBeVisible();
    await doiInput.fill("not-a-valid-doi");

    const validateBtn = page
      .getByRole("button", { name: /validar|verificar|publicar|agregar\s+referencia/i })
      .first();
    await validateBtn.click();

    await expect(
      page.getByText(/doi\s+inválido|error|no\s+válido|citada|bloqueado/i).first()
    ).toBeVisible();

    guards.assertAllClean();
  });

  test("P2-GATE-01: Completeness gate blocks 'contenido completo' when below 50k words / 3k MCQs / 1,760 cards / 150 glossary", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/admin");

    const subjectSelect = page.locator("#admin-subject-select");
    if (await subjectSelect.isVisible().catch(() => false)) {
      await subjectSelect.selectOption("2");
    }

    const gateTab = page
      .getByRole("tab", { name: /completitud|mínimos|calidad|estado/i })
      .or(page.getByRole("button", { name: /completitud|mínimos|calidad|estado/i }))
      .first();
    if (await gateTab.isVisible().catch(() => false)) {
      await gateTab.click();
    }

    const completeBtn = page
      .getByRole("button", { name: /contenido\s+completo|marcar\s+completo/i })
      .first();
    await expect(completeBtn).toBeVisible();
    await expect(completeBtn).toBeDisabled();

    const mainText = await page.locator("main").innerText();
    expect(mainText).toMatch(/50[,.]?000/);
    expect(mainText).toMatch(/3[,.]?000/);
    expect(mainText).toMatch(/1[,.]?760/);
    expect(mainText).toMatch(/150/);

    guards.assertAllClean();
  });

  test("P2-DUP-01: Duplicate flashcard/MCQ submission is rejected by duplicate detector", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/admin");

    const importTab = page
      .getByRole("tab", { name: /importar|flashcards|preguntas/i })
      .or(page.getByRole("button", { name: /importar|flashcards|preguntas/i }))
      .first();
    if (await importTab.isVisible().catch(() => false)) {
      await importTab.click();
    }

    const duplicateCsv = [
      "front,back,type",
      '"¿Cuál es la unidad funcional del riñón?","La nefrona","básica"',
      '"¿Cuál es la unidad funcional del riñón?","La nefrona","básica"',
    ].join("\n");

    const textarea = page.locator("main textarea").first();
    await expect(textarea).toBeVisible();
    await textarea.fill(duplicateCsv);

    const importBtn = page
      .getByRole("button", { name: /validar|importar|detectar/i })
      .first();
    await importBtn.click();

    await expect(
      page.getByText(/duplicad|repetid|similar/i).first()
    ).toBeVisible();

    guards.assertAllClean();
  });

  test("P2-PRIV-01: Zero localStorage, zero cookies, zero sessionStorage & zero external requests across all portal routes", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    for (const route of PORTAL_ROUTES) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
      await assertZeroStorageAndCookies(page, { allowSessionStorage: false });
    }

    guards.assertAllClean();
  });

  test("P2-PRIV-02: Portal boots and navigates cleanly when localStorage and sessionStorage throw SecurityError", async ({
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
    for (const route of ["/", "/malla", "/asignatura/1", "/flashcards", "/admin"]) {
      await page.goto(route);
      await expect(page.locator("main")).toBeVisible();
    }

    guards.assertAllClean();
  });
});
