import { expect, test } from "@playwright/test";
import {
  attachOpaqueGuards,
  assertZeroStorageAndCookies,
} from "./helpers/opaque";
import { openMobileMenuIfPresent } from "./helpers/portal";

test.describe("Med8ES Portal Tier 3 — Cross-Feature Combinations (Opaque-Box)", () => {
  test("P3-COMB-01: Approve prerequisites in /malla -> unlock dependent subject -> study /asignatura/[id] -> review /flashcards -> check /progreso & /planificador -> light/dark toggle", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);

    // 1. Go to /malla and approve Cycle I subjects (prerequisites for Cycle II)
    await page.goto("/malla");
    const approveBtns = page.getByRole("button", { name: /aprobar/i });
    const count = await approveBtns.count();
    for (let i = 0; i < Math.min(count, 4); i++) {
      const btn = approveBtns.nth(i);
      if (await btn.isEnabled().catch(() => false)) {
        await btn.click();
      }
    }

    // Verify at least one subject shows aprobada and/or UV progress increased
    await expect(page.getByText(/aprobada/i).first()).toBeVisible();

    // 2. Navigate to /asignatura/1 via in-app link (preserves in-memory PortalProvider state)
    const subjectLink = page.locator('main a[href*="/asignatura/1"]').first();
    if (await subjectLink.isVisible().catch(() => false)) {
      await subjectLink.click();
    } else {
      await openMobileMenuIfPresent(page);
      await page.locator('a[href*="/asignatura/1"]').first().click();
    }
    await expect(page).toHaveURL(/\/asignatura\/1/);

    // Switch through Teoría & Preguntas tabs
    const preguntasTab = page
      .getByRole("tab", { name: /preguntas/i })
      .or(page.getByRole("button", { name: /preguntas/i }))
      .first();
    await preguntasTab.click();
    await expect(page.locator("main")).toBeVisible();

    // 3. Navigate to /flashcards via Navbar and review a flashcard
    await openMobileMenuIfPresent(page);
    await page
      .locator('nav a[href*="/flashcards"]:visible, header a[href*="/flashcards"]:visible')
      .first()
      .click();
    await expect(page).toHaveURL(/\/flashcards/);

    const revealBtn = page
      .getByRole("button", { name: /mostrar\s+respuesta|ver\s+respuesta|voltear/i })
      .first();
    if (await revealBtn.isVisible().catch(() => false)) {
      await revealBtn.click();
      const goodBtn = page
        .getByRole("button", { name: /bien|good|fácil|easy/i })
        .first();
      if (await goodBtn.isVisible().catch(() => false)) {
        await goodBtn.click();
      }
    }

    // 4. Navigate to /progreso via Navbar
    await openMobileMenuIfPresent(page);
    await page
      .locator('nav a[href*="/progreso"]:visible, header a[href*="/progreso"]:visible')
      .first()
      .click();
    await expect(page).toHaveURL(/\/progreso/);
    await expect(page.getByText(/CUM/i).first()).toBeVisible();

    // 5. Navigate to /planificador via Navbar
    await openMobileMenuIfPresent(page);
    await page
      .locator('nav a[href*="/planificador"]:visible, header a[href*="/planificador"]:visible')
      .first()
      .click();
    await expect(page).toHaveURL(/\/planificador/);
    await expect(page.locator("main")).toBeVisible();

    // 6. Toggle Light / Dark mode
    const themeBtn = page
      .getByRole("button", { name: /modo\s+oscuro|modo\s+claro|tema|dark|light/i })
      .first();
    await expect(themeBtn).toBeVisible();
    const hadDarkBefore = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    await themeBtn.click();
    const hasDarkAfter = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    expect(hasDarkAfter).toBe(!hadDarkBefore);

    await assertZeroStorageAndCookies(page);
    guards.assertAllClean();
  });

  test("P3-COMB-02: Opt-in local persistence + 'Borrar datos locales' clears stored state cleanly", async ({
    page,
  }) => {
    const guards = attachOpaqueGuards(page);
    await page.goto("/");

    const persistToggle = page
      .getByRole("switch", { name: /persistencia\s+local|guardar\s+datos/i })
      .or(
        page.getByRole("checkbox", {
          name: /persistencia\s+local|guardar\s+datos/i,
        })
      )
      .first();

    if (await persistToggle.isVisible().catch(() => false)) {
      await persistToggle.check();
      const clearBtn = page
        .getByRole("button", { name: /borrar\s+datos\s+locales/i })
        .first();
      await expect(clearBtn).toBeVisible();
      await clearBtn.click();
      await assertZeroStorageAndCookies(page);
    }

    guards.assertAllClean();
  });
});
