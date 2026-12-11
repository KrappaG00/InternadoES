import { expect, test, type Page } from "@playwright/test";
import {
  NO_SESSION,
  TESTER_KEYS,
  credentials,
  loginViaForm,
} from "./helpers/auth";
import { openMobileMenuIfPresent } from "./helpers/portal";

const TESTER_PAGES = ["/internado", "/simulador", "/casos", "/glosario", "/teoria/cir-abdomen"];
const TESTER_BLOCKED_PAGES = ["/", "/malla", "/flashcards", "/planificador", "/progreso", "/admin"];
const ADMIN_PAGES = [
  "/",
  "/malla",
  "/asignatura/1",
  "/flashcards",
  "/simuladores",
  "/planificador",
  "/progreso",
  "/admin",
  "/internado",
];

async function clickLogout(page: Page): Promise<void> {
  await openMobileMenuIfPresent(page);
  await page.getByRole("button", { name: "Cerrar sesión" }).locator("visible=true").first().click();
  await page.waitForURL(/\/login/);
}

test.describe("Auth — anonymous visitors", () => {
  test.use({ storageState: NO_SESSION });

  for (const route of ["/", "/malla", "/admin", "/internado", "/simulador", "/teoria/mi-hta"]) {
    test(`AUTH-ANON: ${route} redirects to /login without a session`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    });
  }

  test("AUTH-ANON-DATA: /data/* and /api/* are not served without a session", async ({
    request,
  }) => {
    for (const url of [
      "/data/manifest.json",
      "/data/portal/manifest.json",
      "/data/mcqs/index.json",
      "/api/anything",
    ]) {
      const res = await request.get(url, { maxRedirects: 0 });
      expect(res.status(), url).toBe(307);
      expect(res.headers()["location"], url).toMatch(/\/login$/);
    }
  });

  test("AUTH-LOGIN-PAGE: /login is public and has no authenticated content", async ({ page }) => {
    const res = await page.goto("/login");
    expect(res?.status()).toBe(200);
    await expect(page.getByLabel(/usuario/i)).toBeVisible();
    await expect(page.getByLabel(/contraseña/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Malla" })).toHaveCount(0);
  });

  test("AUTH-FAIL-GENERIC: wrong password and unknown user give the same generic error", async ({
    page,
  }) => {
    const admin = credentials("ADMIN");
    await loginViaForm(page, admin.user, "definitely-wrong-password-1");
    const alert = page.locator("#login-error");
    await expect(alert).toBeVisible();
    const wrongPassword = (await alert.textContent())?.trim();

    await loginViaForm(page, "no-such-user-xyz", "definitely-wrong-password-2");
    await expect(page.locator("#login-error")).toBeVisible();
    const unknownUser = (await page.locator("#login-error").textContent())?.trim();

    expect(wrongPassword).toBe(unknownUser);
    expect(wrongPassword).toMatch(/usuario o contraseña incorrectos/i);
    expect(wrongPassword).not.toContain(admin.user);
    await expect(page).toHaveURL(/\/login/);
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === "med8es_session")).toBeUndefined();
  });

  test("AUTH-FAIL-API: failed login returns 401 JSON and sets no cookie", async ({ request }) => {
    const res = await request.post("/api/login", {
      data: { username: "nobody", password: "wrong-wrong-wrong" },
    });
    expect(res.status()).toBe(401);
    expect(res.headers()["set-cookie"]).toBeUndefined();
    expect((await res.json()).error).toMatch(/incorrectos/i);
  });

  test("AUTH-LOGIN-SUCCESS: admin logs in, lands on / and cookie is HttpOnly + SameSite=Strict", async ({
    page,
  }) => {
    const admin = credentials("ADMIN");
    await loginViaForm(page, admin.user, admin.password);
    await page.waitForURL((u) => u.pathname === "/");
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === "med8es_session");
    expect(session).toBeDefined();
    expect(session!.httpOnly).toBe(true);
    expect(session!.sameSite).toBe("Strict");
    expect(session!.expires).toBeGreaterThan(Date.now() / 1000);
    // Strictly-necessary cookie is invisible to scripts and is the only cookie.
    expect(await page.evaluate(() => document.cookie)).toBe("");
    expect(cookies.map((c) => c.name)).toEqual(["med8es_session"]);
  });

  test("AUTH-TAMPER: a forged session cookie is rejected", async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: "med8es_session", value: "forged.value.abc", url: baseURL! },
    ]);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("Auth — admin session", () => {
  for (const route of ADMIN_PAGES) {
    test(`AUTH-ADMIN: admin reaches ${route}`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(`${route === "/" ? "/$" : route + "$"}`));
      await expect(page.locator("main")).toBeVisible();
    });
  }

  test("AUTH-ADMIN-DATA: admin can read portal data and tester data", async ({ request }) => {
    for (const url of ["/data/portal/manifest.json", "/data/manifest.json"]) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
    }
  });

  test("AUTH-ADMIN-LOGIN-REDIRECT: visiting /login while signed in goes home", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveURL(/\/$/);
  });

  test("AUTH-LOGOUT: logout clears session; protected pages and data redirect afterwards", async ({
    page,
  }) => {
    await page.goto("/");
    await clickLogout(page);
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === "med8es_session")).toBeUndefined();
    for (const route of ["/", "/admin", "/internado", "/simulador"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login$/);
    }
    const res = await page.request.get("/data/manifest.json", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
  });

  test("AUTH-NO-CACHE: service worker never caches authenticated content and logout leaves caches empty", async ({
    page,
  }) => {
    await page.goto("/internado");
    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.goto("/glosario");
    const before = await page.evaluate(async () => {
      const names = await caches.keys();
      let entries = 0;
      for (const n of names) entries += (await (await caches.open(n)).keys()).length;
      return entries;
    });
    expect(before).toBe(0);
    await clickLogout(page);
    const after = await page.evaluate(async () => {
      const names = await caches.keys();
      let entries = 0;
      for (const n of names) entries += (await (await caches.open(n)).keys()).length;
      return entries;
    });
    expect(after).toBe(0);
    // Offline-style navigation after logout cannot resurrect content.
    await page.goto("/glosario");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("Auth — tester accounts", () => {
  test.use({ storageState: NO_SESSION });

  for (const key of TESTER_KEYS) {
    test(`AUTH-TESTER-LOGIN: ${key} can log in and reaches /internado`, async ({ page }) => {
      const c = credentials(key);
      await loginViaForm(page, c.user, c.password);
      await page.waitForURL((u) => u.pathname === "/internado");
      await expect(page.locator("main")).toBeVisible();
      const session = (await page.context().cookies()).find((x) => x.name === "med8es_session");
      expect(session?.httpOnly).toBe(true);
      expect(session?.sameSite).toBe("Strict");
    });
  }

  test.describe("restricted navigation", () => {
    test.beforeEach(async ({ page }) => {
      const c = credentials("TESTER");
      await loginViaForm(page, c.user, c.password);
      await page.waitForURL((u) => u.pathname === "/internado");
    });

    for (const route of TESTER_PAGES) {
      test(`AUTH-TESTER-ALLOWED: tester reaches ${route}`, async ({ page }) => {
        await page.goto(route);
        await expect(page).toHaveURL(new RegExp(`${route}$`));
        await expect(page.locator("main")).toBeVisible();
      });
    }

    for (const route of TESTER_BLOCKED_PAGES) {
      test(`AUTH-TESTER-BLOCKED: tester is redirected from ${route} to /internado`, async ({
        page,
      }) => {
        await page.goto(route);
        await expect(page).toHaveURL(/\/internado$/);
      });
    }

    test("AUTH-TESTER-BLOCKED-ASIGNATURA: /asignatura/1 redirects to /internado", async ({
      page,
    }) => {
      await page.goto("/asignatura/1");
      await expect(page).toHaveURL(/\/internado$/);
    });

    test("AUTH-TESTER-DATA: allowed data is 200, portal data and api are 403", async ({
      page,
    }) => {
      const ok = await page.request.get("/data/manifest.json");
      expect(ok.status()).toBe(200);
      for (const url of ["/data/portal/manifest.json", "/api/unknown"]) {
        const res = await page.request.get(url, { maxRedirects: 0 });
        expect(res.status(), url).toBe(403);
      }
    });

    test("AUTH-TESTER-NAV: navigation only shows Internado links", async ({ page }) => {
      await page.goto("/internado");
      await openMobileMenuIfPresent(page);
      const nav = page
        .getByRole("navigation", { name: /navegación (principal|móvil)/i })
        .locator("visible=true");
      const hrefs = await nav.locator("a").evaluateAll((as) =>
        as.map((a) => new URL((a as HTMLAnchorElement).href).pathname)
      );
      expect(hrefs.length).toBeGreaterThan(0);
      const allowed = new Set(["/internado", "/simulador", "/casos", "/glosario"]);
      for (const h of hrefs) expect(allowed.has(h) || h.startsWith("/teoria"), h).toBe(true);
      for (const blocked of ["/", "/malla", "/flashcards", "/planificador", "/progreso", "/admin"]) {
        expect(hrefs, blocked).not.toContain(blocked);
      }
    });

    test("AUTH-TESTER-LOGOUT: tester logout ends the session", async ({ page }) => {
      await clickLogout(page);
      await page.goto("/internado");
      await expect(page).toHaveURL(/\/login$/);
    });
  });
});
