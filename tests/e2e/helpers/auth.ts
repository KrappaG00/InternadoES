import path from "node:path";
import { expect, type Page } from "@playwright/test";

export const AUTH_DIR = path.join(process.cwd(), "test-results", ".auth");
export const ADMIN_STATE = path.join(AUTH_DIR, "admin.json");

export const TESTER_KEYS = ["TESTER", "TESTER2", "TESTER3", "TESTER4", "TESTER5"] as const;

/** Credentials come from E2E_* env vars (gitignored .env.test.local); never hardcoded. */
export function credentials(key: "ADMIN" | (typeof TESTER_KEYS)[number]): {
  user: string;
  password: string;
} {
  const user = process.env[`E2E_${key}_USER`];
  const password = process.env[`E2E_${key}_PASSWORD`];
  if (!user || !password) {
    throw new Error(`Missing E2E_${key}_USER / E2E_${key}_PASSWORD (see .env.example)`);
  }
  return { user, password };
}

export async function loginViaForm(page: Page, user: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel(/usuario/i).fill(user);
  await page.getByLabel(/contraseña/i).fill(password);
  await page.getByRole("button", { name: /ingresar|entrar|iniciar/i }).click();
}

export const NO_SESSION = { cookies: [], origins: [] };

export async function expectOnLogin(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/login/);
}
