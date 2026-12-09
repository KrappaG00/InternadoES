# Project: Med8ES — Clean Career & Stage Structure Refactor

## Architecture
- **Frontend**: Next.js (App Router, static export to `out/`), React, TypeScript, Tailwind CSS, PWA (`public/manifest.webmanifest`, `public/sw.js`).
- **Domain Model**: `src/types/portal.ts`, `src/data/med8es-pensum.ts`, `src/lib/portal/prerequisites.ts`, `src/lib/portal/store.ts`, `src/lib/portal/importers.ts`, `src/lib/portal/pdfExport.ts`.
- **Career & Stages**: Preserves ONLY the career name **"Doctorado en Medicina"** and the **subjects** organized in the 4 stages: **Preclínica**, **Externado**, **Internado**, and **Servicio social** (`CAREER_STAGES` / `getStageForYear`).
- **Removed Official/Administrative Plan Structure**: Eliminates all references and metadata for `"Plan oficial D00101 (2025, modalidad presencial): 55 asignaturas, 306 UV (490 créditos académicos), 14 ciclos / 7 años, nota mínima 6.0 y CUM mínimo 7.0. Título: Doctor(a) en Medicina."` and leftover `"Universidad de El Salvador"` / `"Facultad de Medicina"` strings across UI, data, sample content, PDF exports, importers, scripts, manifest, README, and tests.

## Feature Inventory
Every Survey feature assigned to Milestone M1 (single-cycle 2B refactor):
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Types & Pensum Data Cleanup | Strip `StudyPlanSchema` & `MED8ES_STUDY_PLAN` to `career: "Doctorado en Medicina"` + `subjects`; clean `CAREER_STAGES` descriptions and `med8es-sample-content.ts` | M1 | survey-2 |
| 2 | Lib, PDF Export, Importers & Generator | Decouple `prerequisites.ts`/`store.ts` from official plan/UV/CUM/6.0/7.0; clean `pdfExport.ts`, `importers.ts`, `scripts/generate-portal-content.ts`, regenerate `public/data/portal/subjects/1/` | M1 | survey-2, survey-3 |
| 3 | App Metadata, Layout & Portal UI | Remove D00101/Plan 2025/UV/CUM/6.0/7.0/Ciclos I-XIV/55 asignaturas/Doctor(a)/UES from `layout.tsx`, `Navbar`, `Footer`, `GlobalSearch`, `DashboardView`, `MallaView`, `AnalyticsView`, `PlannerView`, `AdminView`, `SimulatorsView`, `SubjectWorkspace`, and page metadata | M1 | survey-1 |
| 4 | Manifest & README | Clean `public/manifest.webmanifest` and `README.md` | M1 | survey-1 |
| 5 | Unit & E2E Tests | Update `tests/unit/pensum.test.ts`, `prerequisites.test.ts`, `importers.test.ts`, and `tests/e2e/portal-tier1/3/4.spec.ts` + `helpers/portal.ts` | M1 | survey-3 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M1: Remove Official Plan Structure & Verify All Suites | Single-cycle 2B refactor across UI, data, lib, scripts, manifest, README, and unit/E2E tests | none | DONE |

## Interface Contracts
- `MED8ES_STUDY_PLAN` (`src/data/med8es-pensum.ts`): exports `{ career: "Doctorado en Medicina", subjects: MED8ES_SUBJECTS }` matching `StudyPlanSchema` (`career` + `subjects`).
- `CAREER_STAGES` & `getStageForYear(year)` (`src/data/med8es-pensum.ts`): organizes subjects into `Preclínica`, `Externado`, `Internado`, `Servicio social`.
- `computeSubjectStatuses`, `calculateStageProgress`, `isInternadoUnlocked`, `isServicioSocialUnlocked` (`src/lib/portal/prerequisites.ts`): preserved for stage progress and prerequisite DAG locking.

## Code Layout
- `src/app/` — Next.js App Router pages and layouts
- `src/components/layout/` — `Navbar.tsx`, `Footer.tsx`, `GlobalSearch.tsx`
- `src/components/portal/` — `DashboardView.tsx`, `MallaView.tsx`, `AnalyticsView.tsx`, `PlannerView.tsx`, `AdminView.tsx`, `SimulatorsView.tsx`, `SubjectWorkspace.tsx`, etc.
- `src/data/` — `med8es-pensum.ts`, `med8es-sample-content.ts`
- `src/lib/portal/` — `prerequisites.ts`, `store.ts`, `pdfExport.ts`, `importers.ts`, `completeness.ts`
- `src/types/` — `portal.ts`
- `scripts/` — `generate-portal-content.ts`, `validate-portal-data.ts`
- `public/` — `manifest.webmanifest`, `data/portal/subjects/1/{theory,mcqs}.json`
- `tests/unit/` & `tests/e2e/` — Vitest unit tests & Playwright E2E specs
