# Project: InternadoES — Simulador MINSAL 2027 (ENAI Rotatorio)

## Overview
Stateless, zero-PII, Vercel-ready medical internship entrance simulator for El Salvador's MINSAL 2027 (*Temario ENAI Rotatorio Enero 2027*), featuring 25 topics across 5 clinical areas, ≥50,000 unique 6-option MCQs (≥2,000/topic), 25 exhaustive pedagogical theory modules, 1,200 interactive branching clinical cases with live patient reactions (48/topic), a 3-pillar medical glossary, client-side PDF result export, and full compliance with El Salvador's *Ley para la Protección de Datos Personales* (Decreto Legislativo N.° 144).

## Architecture
- **Platform**: Next.js 15+ (App Router, `output: 'export'`) + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4.
- **Data Delivery**: Static per-topic JSON chunks in `public/data/` loaded lazily on demand via `fetch()` + in-memory cache (`src/lib/data/loader.ts`). Keeps client JS bundles small and stays well within Vercel's 100 MB static file limit and 16,000 file limit (~50 MB raw, ~15 MB compressed).
- **Privacy by Design (El Salvador Decreto N.° 144 & Art. 2 Constitution)**: Zero backend, zero database, zero cookies, zero third-party analytics/telemetry. Ephemeral in-memory React state by default, with an opt-in `sessionStorage` toggle (OFF by default) and a one-click *"Borrar sesión"* action.
- **PDF Export**: 100% client-side generation via dynamically imported `jspdf` + `jspdf-autotable` with Unicode-to-ASCII medical symbol normalization (or embedded Unicode font) so Spanish accents and clinical symbols (`>=`, `<=`, `->`, `+/-`) render cleanly.
- **Randomization**: Double Fisher-Yates shuffle — first on the filtered question pool, second on each question's 6 options (`A–F`) graded by `correctOptionId` (never positional).

## Code Layout
```text
InternadoES/
├── public/
│   └── data/
│       ├── manifest.json                 # 5 areas, 25 topics, bibliographies, counts, chunk paths
│       ├── glossary.json                 # Consolidated medical glossary (meaning, why, how it looks)
│       ├── glossary/
│       │   ├── medicina-interna.json     # Per-area glossary shards (merged into glossary.json)
│       │   ├── cirugia.json
│       │   ├── pediatria.json
│       │   ├── ginecologia-obstetricia.json
│       │   └── temas-generales.json
│       ├── theory/<topicId>.json         # 25 detailed 8-part pedagogical theory modules
│       ├── mcqs/<topicId>.json           # >=2,000 unique 6-option MCQs per topic (25 files)
│       └── cases/<topicId>.json          # 48 interactive branching clinical cases per topic (25 files)
├── scripts/
│   ├── validate-data.ts                  # Zod schema, >=2000 MCQs/topic, 6 distinct opts, dedup, DAG check
│   └── merge-glossary.ts                 # Merges public/data/glossary/*.json -> public/data/glossary.json
├── src/
│   ├── app/
│   │   ├── layout.tsx                    # Root layout, Spanish metadata, zero-tracking privacy footer
│   │   ├── page.tsx                      # Dashboard: 5 specialties, 25 topics, mode navigation
│   │   ├── teoria/[topicId]/page.tsx     # 8-part Pedagogical Theory reader
│   │   ├── simulador/page.tsx            # Configurable MCQ simulator (10/25/50/100/200/500 + Modo Libre)
│   │   ├── casos/page.tsx                # 1,200 interactive clinical cases with live PatientMonitor
│   │   └── glosario/page.tsx             # Searchable 3-pillar medical glossary
│   ├── components/
│   │   ├── ui/                           # Accessible primitives (modals, progress, badges, privacy notice)
│   │   ├── layout/                       # Navbar, Footer with Aviso de Privacidad
│   │   ├── simulator/                    # ExamConfig, QuestionCard, QuestionGrid, ResultsSummary
│   │   ├── cases/                        # PatientMonitor (vitals/reactions), DecisionNode, CaseDebrief
│   │   ├── theory/                       # TheoryReader, SectionOutline, CalloutBlock
│   │   └── glossary/                     # GlossarySearch, TermCard
│   ├── lib/
│   │   ├── data/loader.ts                # On-demand fetch + in-memory cache for public/data/
│   │   ├── simulator/engine.ts           # Double Fisher-Yates shuffle, grading, Modo Libre
│   │   ├── cases/engine.ts               # Clinical case DAG state machine & vital-sign reaction resolver
│   │   ├── pdf/exportResult.ts           # Dynamic-imported jspdf + jspdf-autotable client exporter
│   │   └── privacy/session.ts            # Ephemeral state + opt-in sessionStorage helper
│   └── types/
│       └── medical.ts                    # TypeScript interfaces & Zod schemas
├── tests/
│   ├── unit/                             # Vitest: engine.test.ts, cases.test.ts, pdf.test.ts, privacy.test.ts
│   └── e2e/                              # Playwright: Tiers 1-4 E2E suite (owned by E2E Testing Track)
├── next.config.ts
├── vercel.json
├── vitest.config.ts
├── playwright.config.ts
└── package.json
```

## Feature Inventory
Every Survey feature assigned a milestone (none unassigned).

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Next.js Static Export & Vercel Config | `output: 'export'`, `vercel.json` security/cache headers, TypeScript strict, Tailwind CSS | M1 | Survey 2 |
| 2 | Core Data Schemas & Validator | `src/types/medical.ts` (Zod + TS), `manifest.json`, `scripts/validate-data.ts`, `scripts/merge-glossary.ts` | M1 | Survey 1, 2 |
| 3 | Double Fisher-Yates Simulator Engine | Question pool shuffle + 6-option (`A–F`) shuffle, `10/25/50/100/200/500` + `Modo Libre`, grading | M1 | Survey 1, 3 |
| 4 | Clinical Case Reaction Engine | Multi-step DAG traversal, live `PatientVitals` updates, clinical narrative & salvage/debrief | M1 | Survey 1, 3 |
| 5 | Client-Side PDF Exporter | Dynamic `jspdf` + `jspdf-autotable`, score summary, topic breakdown, optional missed-question review | M1 | Survey 2, 3 |
| 6 | El Salvador Privacy-by-Design Layer | Zero backend/cookies/analytics, ephemeral memory default, opt-in `sessionStorage`, clear-session control | M1, M2 | Survey 3 |
| 7 | Web App UI (5 Routes + Components) | Home, Pedagogical Theory reader, Exam Simulator, Interactive Clinical Cases, Medical Glossary, Aviso de Privacidad | M2 | Survey 2, 3 |
| 8 | Medicina Interna Content (5 Topics) | Theory + ≥2,000 MCQs/topic (≥10,000) + 48 cases/topic (240) + glossary: HTA, DM, Cardiopatía Isquémica, IRC, Neumonías | M3 | Survey 1 |
| 9 | Cirugía Content (5 Topics) | Theory + ≥2,000 MCQs/topic (≥10,000) + 48 cases/topic (240) + glossary: Abdomen Agudo, Trauma/Reanimación, Asepsia/Bioseguridad, Fracturas MS/MI, Suturas/Anestésicos | M3 | Survey 1 |
| 10 | Pediatría Content (5 Topics) | Theory + ≥2,000 MCQs/topic (≥10,000) + 48 cases/topic (240) + glossary: GEA, IVRS, NAC/Derrame/Empiema, Crisis Epilépticas, Electrolitos/Ácido-Base | M4 | Survey 1 |
| 11 | Ginecología y Obstetricia Content (5 Topics) | Theory + ≥2,000 MCQs/topic (≥10,000) + 48 cases/topic (240) + glossary: Ley Nacer con Cariño, Hemorragia Posparto, Trastornos Hipertensivos, Sepsis Obstétrica, Trabajo de Parto Normal | M4 | Survey 1 |
| 12 | Temas Generales Content (5 Topics) + Glossary Merge | Theory + ≥2,000 MCQs/topic (≥10,000) + 48 cases/topic (240) + consolidated `glossary.json`: Dengue, Influenza, Enfermedad Febril Eruptiva, RCP SVB AHA 2020, Resistencia Antimicrobiana | M5 | Survey 1 |
| 13 | Full Integration, E2E Tiers 1–4 & Tier 5 Hardening | Pass 100% E2E suite (`TEST_READY.md`) + adversarial Tier 5 coverage hardening | M6 | Project Pattern |

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| M1 | Core Platform, Privacy & Engines | Next.js/Vercel scaffold, Zod/TS schemas, `manifest.json`, `validate-data.ts`, `loader.ts`, Simulator Engine, Case Reaction Engine, PDF Exporter, Privacy session helper, Vitest unit tests | none | DONE (`pnpm test` 18/18, `tsc`, `pnpm build`, Auditor CLEAN) |
| M2 | Web App UI & Interactive Modules | App Router pages (`/`, `/teoria/[topicId]`, `/simulador`, `/casos`, `/glosario`), PatientMonitor, QuestionCard/Grid, ResultsSummary + PDF trigger, Aviso de Privacidad, responsive accessible UI | M1 | IN_PROGRESS |
| M3 | Content Bank: Medicina Interna & Cirugía (10 Topics) | 10 Theory JSONs, 10 MCQ JSONs (≥2,000 each = ≥20,000), 10 Case JSONs (48 each = 480), 2 area glossary JSONs | M1 | IN_PROGRESS |
| M4 | Content Bank: Pediatría & Ginecología-Obstetricia (10 Topics) | 10 Theory JSONs, 10 MCQ JSONs (≥2,000 each = ≥20,000), 10 Case JSONs (48 each = 480), 2 area glossary JSONs | M1 | IN_PROGRESS |
| M5 | Content Bank: Temas Generales (5 Topics) & Glossary Consolidation | 5 Theory JSONs, 5 MCQ JSONs (≥2,000 each = ≥10,000), 5 Case JSONs (48 each = 240), `temas-generales.json` + consolidated `glossary.json`, full 25-topic `validate-data.ts` pass | M1 (glossary merge after M3/M4) | IN_PROGRESS |
| M6 | Final Milestone (E2E Pass + Tier 5 Hardening) | Phase 1: Tiers 1–4 E2E pass (`TEST_READY.md`); Phase 2: Tier 5 adversarial coverage hardening | M2, M3, M4, M5 | PLANNED |
| E2E | E2E Testing Track (Independent) | `TEST_INFRA.md`, Playwright + Vitest opaque-box E2E suite (Tiers 1–4), `TEST_READY.md` | none (parallel) | IN_PROGRESS |

## Interface Contracts

### `src/types/medical.ts` ↔ `public/data/*.json`
- **`TopicId` (25 canonical IDs)**:
  - Medicina Interna (`medicina-interna`): `mi-hta`, `mi-dm`, `mi-ci`, `mi-irc`, `mi-neu`
  - Cirugía (`cirugia`): `cir-abdomen`, `cir-trauma`, `cir-asepsia`, `cir-fracturas`, `cir-suturas`
  - Pediatría (`pediatria`): `ped-gea`, `ped-ivrs`, `ped-nac`, `ped-crisis`, `ped-electrolitos`
  - Ginecología y Obstetricia (`ginecologia-obstetricia`): `go-nacer`, `go-hpp`, `go-the`, `go-sepsis`, `go-parto`
  - Temas Generales (`temas-generales`): `tg-dengue`, `tg-influenza`, `tg-febril`, `tg-rcp`, `tg-ram`
- **`MCQ`**: `{ id, topicId, areaId, subtopic, difficulty: 'basico'|'intermedio'|'avanzado', stem, options: { id: string, text: string }[6], correctOptionId: string, explanation, reference }`. Never use positional/referential options ("Todas las anteriores", "A y B").
- **`ClinicalCase`**: `{ id, topicId, areaId, title, difficulty, setting, patientProfile: { age, sex, context }, initialPresentation, initialVitals: PatientVitals, startNodeId, nodes: Record<string, CaseNode>, finalSummary, reference }`.
- **`TheoryModule`**: `{ topicId, areaId, title, bibliography, estimatedMinutes, learningObjectives: string[], sections: { id, heading, contentMarkdown, clinicalPearls?: string[], redFlags?: string[], tables?: { headers: string[], rows: string[][] }[] }[] }`.
- **`GlossaryTerm`**: `{ id, term, areaIds, topicIds, category, meaning, pathophysiology, appearance }`.

### `src/lib/simulator/engine.ts` ↔ `src/components/simulator/*`
- `createExamSession(questions, config: { count: 10|25|50|100|200|500|'libre', customCount?: number, mode: 'estudio'|'examen', infinite?: boolean })`: Returns shuffled `ExamQuestion[]` where each question's 6 `options` are Fisher-Yates shuffled and mapped to display letters `A–F`.
- `gradeExamSession(session, answers)`: Computes score %, Salvadoran 0–10 grade, per-area/per-topic breakdown, and missed-question list.

### `src/lib/cases/engine.ts` ↔ `src/components/cases/*`
- `startCase(clinicalCase)` / `applyCaseDecision(state, optionId)`: Advances `currentNodeId`, updates `currentVitals` with directional deltas, appends to decision timeline, records `patientReaction` and `newFindings`, and detects completion (`nextNodeId === null`).

### `src/lib/pdf/exportResult.ts` ↔ `src/components/simulator/ResultsSummary.tsx`
- `exportSimulatorResultPdf(result, options: { includeMissedDetails: boolean, displayName?: string })`: Dynamically imports `jspdf` + `jspdf-autotable`, normalizes Unicode medical symbols, generates multi-page PDF, triggers browser download (`Blob`), zero network calls.
