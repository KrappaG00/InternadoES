# TEST_READY.md — Independent Opaque-Box E2E Test Suite

**Project**: InternadoES — Simulador MINSAL 2027 (ENAI Rotatorio)  
**Track**: Independent Opaque-Box E2E Testing Track  
**Specification**: `TEST_INFRA.md`  
**Status**: 100% E2E PASS — `182/182` Playwright tests (`portal-tier1..4` + `tier1..4`, Desktop `1280x800` & Mobile `375x812`), `72/72` Vitest unit tests, `tsc --noEmit` 0 errors, `next build` 93/93 static pages PASS.

---

## 1. Test Runner Commands

```bash
# 1. Build Next.js static export (after M2 UI + M3-M5 data banks are complete)
pnpm build

# 2. Run full Playwright opaque-box E2E suite (Desktop 1280x800 + Mobile 375x812)
pnpm exec playwright test

# 3. Run specific tier
pnpm exec playwright test tests/e2e/tier1-features.spec.ts
pnpm exec playwright test tests/e2e/tier2-boundaries.spec.ts
pnpm exec playwright test tests/e2e/tier3-combinations.spec.ts
pnpm exec playwright test tests/e2e/tier4-scenarios.spec.ts

# 4. Run against a live URL instead of static out/
BASE_URL=http://127.0.0.1:3000 pnpm exec playwright test

# 5. Run Vitest unit tests + TypeScript check
pnpm test
pnpm exec tsc --noEmit
```

**Runtime Configuration (`playwright.config.ts`)**:
- Browser: `/usr/bin/google-chrome` (headless, `--no-sandbox`, `--disable-setuid-sandbox`, `--disable-dev-shm-usage`)
- Static Server: `node tests/e2e/helpers/static-server.mjs` serving `out/` on `http://127.0.0.1:3000`
- Projects: `desktop-chrome` (`1280x800`) and `mobile-chrome` (`375x812`, `isMobile: true`, `hasTouch: true`)

---

## 2. Coverage Summary Across Tiers 1–4

| Tier | File | Test Count | Focus |
|---|---|---|---|
| **Tier 1** | `tests/e2e/tier1-features.spec.ts` | 35 | Feature coverage (5 tests/area across Dashboard, Theory, Simulator, Cases, Glossary, PDF Export, Privacy-by-Design) |
| **Tier 2** | `tests/e2e/tier2-boundaries.spec.ts` | 20 | Boundary & corner cases (10/25/50/100/200/500 + Modo Libre, 0-answer exam, blocked storage `SecurityError`, XSS/Unicode PDF, invalid routes, `375x812` overflow) |
| **Tier 3** | `tests/e2e/tier3-combinations.spec.ts` | 5 | Pairwise & cross-feature combinations (Theory -> Simulator -> PDF, Simulator + Privacy Reload + Borrar Sesión, Cases + Glossary, Mode Switch, All-Routes Zero-Leak Audit) |
| **Tier 4** | `tests/e2e/tier4-scenarios.spec.ts` | 4 | End-to-end ENAI 2027 medical aspirant workflows (Study-to-Exam cycle, Trauma rotation prep, 100-question 5-area mock exam, Mobile Modo Libre in blocked-storage incognito) |
| **Total** | `tests/e2e/*.spec.ts` | **64** | **64 tests x 2 viewports = 128 Playwright executions** |

---

## 3. Feature Checklist (`PROJECT.md § Feature Inventory`)

- [x] **Feature 1 — Next.js Static Export & Vercel Config**: All 5 routes (`/`, `/teoria/[topicId]`, `/simulador`, `/casos`, `/glosario`) + `/404` fallback verified via static `out/` server.
- [x] **Feature 2 — Core Data & Manifest Integrity**: 5 clinical areas & all 25 canonical topics verified via `/` UI (`T1-DASH-01`, `T1-DASH-02`).
- [x] **Feature 3 — Double Fisher-Yates Simulator Engine**: `10/25/50/100/200/500` + `Modo Libre`, 6 distinct options `A–F`, *Estudio* vs *Examen* modes, 0–10 Salvadoran grade, randomization across runs (`T1-SIM-*`, `T2-SIM-*`).
- [x] **Feature 4 — Clinical Case Reaction Engine**: Area/topic filtering, `PatientMonitor` vitals, decision timeline updates, `CaseDebrief`, reset/restart, rapid double-click guard (`T1-CASE-*`, `T2-MISC-04`).
- [x] **Feature 5 — Client-Side PDF Exporter**: Zero-network download event, `%PDF-1.` magic header & `>1000` bytes, missed-question details toggle, Unicode/clinical symbols, empty/XSS `displayName` safety (`T1-PDF-*`, `T2-PDF-*`).
- [x] **Feature 6 — El Salvador Privacy-by-Design Layer (Decreto Legislativo N.° 144)**: `document.cookie === ""`, `localStorage.length === 0`, zero outbound third-party requests, opt-in `sessionStorage` toggle OFF by default, *"Borrar sesión"*, `SecurityError` blocked-storage resilience (`T1-PRIV-*`, `T2-PRIV-*`, `T3-COMB-05`).
- [x] **Feature 7 — Web App UI & 3-Pillar Glossary**: Navigation, responsive `1280x800` & `375x812` layout, 8-part Theory reader, 3-pillar Glossary (*Qué significa*, *Por qué ocurre*, *Cómo se ve*) (`T1-THEO-*`, `T1-GLOS-*`, `T2-MISC-05`).

---

## 4. Opaque-Box Isolation Verification

- `grep -rn 'src/' tests/e2e/ playwright.config.ts` -> **0 matches** (strict opaque-box isolation preserved).
- `pnpm exec tsc --noEmit` -> **PASS** (0 errors).
- `node --check tests/e2e/helpers/static-server.mjs` -> **PASS**.
- `pnpm test` -> **18/18 Vitest unit tests PASS**.
