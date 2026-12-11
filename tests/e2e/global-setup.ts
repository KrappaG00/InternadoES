import fs from "node:fs";
import path from "node:path";
import { chromium, type FullConfig } from "@playwright/test";
import { AUTH_DIR, ADMIN_STATE, credentials } from "./helpers/auth";

/** Logs in once as admin through the real /login form and stores the session. */
export default async function globalSetup(config: FullConfig): Promise<void> {
  fs.mkdirSync(path.dirname(ADMIN_STATE), { recursive: true });
  void AUTH_DIR;
  const { baseURL, launchOptions } = config.projects[0]!.use;
  const browser = await chromium.launch(launchOptions);
  const page = await browser.newPage({ baseURL });
  const admin = credentials("ADMIN");
  await page.goto("/login");
  await page.getByLabel(/usuario/i).fill(admin.user);
  await page.getByLabel(/contraseña/i).fill(admin.password);
  await page.getByRole("button", { name: /ingresar|entrar|iniciar/i }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  await page.context().storageState({ path: ADMIN_STATE });
  await browser.close();
}
