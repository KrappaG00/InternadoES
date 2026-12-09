# TEST_INFRA.md — Opaque-Box E2E Testing Infrastructure & Specification

**Project**: Med8ES — Doctorado en Medicina (integrado con InternadoES — Simulador MINSAL 2027)  
**Track**: Independent Opaque-Box E2E Testing Track  
**Framework**: Playwright (`@playwright/test`) targeting `/usr/bin/google-chrome`  
**Target**: Built Next.js static export (`out/`) or running app (`BASE_URL`, default `http://127.0.0.1:3000`)

---

## 1. Opaque-Box Testing Principles & Contracts

1. **Strict Opaque-Box Isolation**:
   - `tests/e2e/**` MUST NOT import from `src/` (no React components, no engine functions, no Zod schemas).
   - All interactions go strictly through the rendered browser UI (clicks, keyboard input, route navigation, ARIA roles/labels, visible text).
   - All assertions observe externalized outputs: DOM/ARIA state, `window.sessionStorage` / `window.localStorage` / `document.cookie`, intercepted network requests (`page.on('request')`), browser console/page errors, and downloaded PDF/CSV files (`page.waitForEvent('download')`).
2. **Privacy & Zero-Tracking Invariant (El Salvador Decreto Legislativo N.° 144)**:
   - Every E2E test attaches a network observer verifying **zero** outbound requests to third-party domains, analytics endpoints, CDNs, or backend APIs (only `127.0.0.1`/`localhost` static assets and `data:`/`blob:` URLs are permitted).
   - `document.cookie` MUST remain empty (`""`) across all routes and interactions.
   - `window.localStorage` MUST remain empty (`length === 0`) across all routes and interactions unless the user explicitly enables opt-in local persistence.
   - `window.sessionStorage` MUST remain empty by default unless the user explicitly enables the opt-in session persistence toggle.
3. **Runtime & Browser Configuration**:
   - Browser executable: `/usr/bin/google-chrome` (headless in CI/automated runs, `--no-sandbox` if required by container).
   - Viewports covered: Desktop (`1280x800`) and Mobile (`375x812`).
   - Zero uncaught `pageerror` or `console.error` events allowed during normal flows.

---

## 2. Feature Inventory Coverage Matrix

Maps every feature in `PROJECT.md § Feature Inventory` and preserved InternadoES routes to opaque-box E2E test coverage:

| Feature # | Feature | Routes / Surfaces | Tiers Covered |
|---|---|---|---|
| 1–5 | Core Data, 55-Subject D00101 Pensum (306 UV), Prerequisite DAG, CUM 7.0 / Grade 6.0, Roles & Sample Content | `/`, `/malla`, `/asignatura/[id]`, `/progreso`, `/admin` | Portal Tier 1, Tier 2, Tier 3 |
| 6–7 | PWA & Offline Support, Light/Dark Mode & WCAG AA Shell | All routes | Portal Tier 1, Tier 3, Tier 4 |
| 8 | Student Dashboard (`/`) + Featured `"Examen de Admisión al Internado"` Card | `/` | Portal Tier 1, Tier 2, Tier 4 |
| 9 | Interactive Malla Curricular (14 Cycles / 7 Years, 55 Subjects, Clinical 50–55) | `/malla` | Portal Tier 1, Tier 2, Tier 3 |
| 10 | Internado Hub (`/internado`) & Preserved Simulator Integration (`NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH=/simulador`) | `/internado`, `/simulador`, `/casos`, `/glosario`, `/teoria/[topicId]` | Tier 1–4 + Portal Tier 1, Tier 4 |
| 11–15 | Subject Workspace (`Teoría`, `Preguntas`, `Flashcards`, `Glosario`), Theory Reader/Editor, APA 7 Validator, Image Manager | `/asignatura/[id]` | Portal Tier 1, Tier 2, Tier 3 |
| 16 | Spaced-Repetition Flashcards (SM-2 / FSRS, 5 Types, Duplicate Detection) | `/flashcards` | Portal Tier 1, Tier 2, Tier 3 |
| 17 | Subject & Specialized Simulators (6-option MCQs, V/F, Short Answer, Branched Cases, OSCE) | `/simuladores` | Portal Tier 1 |
| 18–19 | Study Planner (`/planificador`) & Progress/Analytics (`/progreso`, PDF/CSV Export) | `/planificador`, `/progreso` | Portal Tier 1, Tier 3, Tier 4 |
| 20 | Admin Panel, Importers (JSON/CSV/Markdown/HTML/DOCX/PDF) & Completeness Gate (50k/3k/1760/150) | `/admin` | Portal Tier 1, Tier 2, Tier 4 |
| Preserved | InternadoES Simulator Engine, 1,200 Clinical Cases, 3-Pillar Glossary, 25 Theory Modules, Client PDF Export | `/simulador`, `/casos`, `/glosario`, `/teoria/[topicId]` | Tier 1, Tier 2, Tier 3, Tier 4 |

---

## 3. Tier 1 — Preserved InternadoES Feature Coverage (`tests/e2e/tier1-features.spec.ts`)

Minimum **5 tests per major feature area**:

### Area A: Dashboard, Internado Hub & Navigation (`T1-DASH-*`)
- `T1-DASH-01`: Root `/` renders `"Examen de Admisión al Internado"` card + `"Ir al simulador"` CTA, and `/internado` renders MINSAL 2027 / ENAI branding and all **5 clinical areas** (*Medicina Interna*, *Cirugía*, *Pediatría*, *Ginecología y Obstetricia*, *Temas Generales*).
- `T1-DASH-02`: All **25 canonical topics** are discoverable from `/internado` (5 per area) with links to Theory, Simulator, and Cases.
- `T1-DASH-03`: Top navigation bar routes cleanly between `/`, `/simulador`, `/casos`, `/glosario`, and `/internado` without page errors or broken assets.
- `T1-DASH-04`: Footer displays *Aviso de Privacidad* (Decreto Legislativo N.° 144 / zero-PII notice) on every route.
- `T1-DASH-05`: Clicking a topic's Theory link from `/internado` navigates to `/teoria/<topicId>` and loads that topic's content.

### Area B: Pedagogical Theory Reader (`/teoria/[topicId]`, `T1-THEO-*`)
- `T1-THEO-01`: Loads `/teoria/mi-hta` with title, Harrison 21ª Ed. bibliography, estimated reading minutes, and learning objectives.
- `T1-THEO-02`: Displays structured multi-section pedagogical content, clinical pearls, red flags, and/or clinical tables.
- `T1-THEO-03`: Section outline / table of contents allows jumping between sections smoothly.
- `T1-THEO-04`: Topic switcher or navigation allows moving to another area's topic (e.g., `/teoria/tg-dengue` — Guías OPS 2015).
- `T1-THEO-05`: Direct CTA from Theory page navigates to `/simulador` or `/casos` pre-scoped or ready for practice.

### Area C: Configurable MCQ Simulator (`/simulador`, `T1-SIM-*`)
- `T1-SIM-01`: Exam configuration screen exposes area/topic selection, question count presets (`10`, `25`, `50`, `100`, `200`, `500`, `Modo Libre`), and mode selection (*Estudio* vs *Examen*).
- `T1-SIM-02`: Starting a `10`-question session renders a question stem with **6 distinct options labeled A–F** (never fewer, never positional "Todas las anteriores").
- `T1-SIM-03`: In *Estudio* mode, selecting an option reveals immediate feedback, correct/incorrect state, explanation, and bibliography reference.
- `T1-SIM-04`: In *Examen* mode, answers can be navigated via next/previous/question grid without premature answer reveal until final submission, which displays score %, Salvadoran 0–10 grade, and per-topic breakdown.
- `T1-SIM-05`: Double Fisher-Yates randomization: starting two fresh sessions with the same config produces different question order and/or option letter assignments across runs.

### Area D: Interactive Clinical Cases (`/casos`, `T1-CASE-*`)
- `T1-CASE-01`: `/casos` lists clinical cases filterable by area/topic (e.g., `cir-trauma`, `go-hpp`) with difficulty and clinical setting metadata.
- `T1-CASE-02`: Starting a clinical case displays patient profile (age, sex, context), initial presentation, and live `PatientMonitor` vitals (e.g., PA/FC/FR/SpO2/Temp).
- `T1-CASE-03`: Selecting a decision node updates the narrative, appends to the decision timeline, and visibly updates `PatientMonitor` vitals/patient reaction.
- `T1-CASE-04`: Completing all steps of a case transitions to `CaseDebrief` with final summary and clinical reference.
- `T1-CASE-05`: User can reset/restart a case or return to the case selector to pick another case.

### Area E: 3-Pillar Medical Glossary (`/glosario`, `T1-GLOS-*`)
- `T1-GLOS-01`: `/glosario` loads consolidated medical terms and displays a search input and area/category filter.
- `T1-GLOS-02`: Searching a clinical term (e.g., `preeclampsia` or `hipertensión` or `dengue`) filters visible `TermCard` items accurately.
- `T1-GLOS-03`: Each `TermCard` renders all **3 required pillars**: *Qué significa* (meaning), *Por qué ocurre* (pathophysiology), and *Cómo se ve* (clinical appearance).
- `T1-GLOS-04`: Filtering by clinical area (e.g., *Pediatría* or *Ginecología y Obstetricia*) narrows the glossary list to relevant terms.
- `T1-GLOS-05`: Clearing search and filters restores the full glossary list.

### Area F: Client-Side PDF Export (`T1-PDF-*`)
- `T1-PDF-01`: After completing a simulator session, `ResultsSummary` renders the PDF export button(s) (with option to include/exclude missed-question details).
- `T1-PDF-02`: Clicking *Exportar PDF* triggers a client-side `download` event producing a `.pdf` file without any network request.
- `T1-PDF-03`: Downloaded PDF file is non-empty (`size > 1000` bytes) and starts with valid PDF magic header `%PDF-1.`.
- `T1-PDF-04`: Exporting with "include missed details" produces a valid PDF (larger or equal to summary-only PDF when questions were missed).
- `T1-PDF-05`: Optional `displayName` input (if provided by user) is accepted without persisting PII to cookies/localStorage.

### Area G: El Salvador Privacy-by-Design (`T1-PRIV-*`)
- `T1-PRIV-01`: Fresh visit across all 5 routes leaves `document.cookie === ""` and `localStorage.length === 0` and `sessionStorage.length === 0`.
- `T1-PRIV-02`: Zero external HTTP/HTTPS requests (no Google Analytics, fonts CDN, external telemetry, or API calls) across all routes.
- `T1-PRIV-03`: Opt-in `sessionStorage` persistence toggle is **OFF** by default.
- `T1-PRIV-04`: Enabling opt-in `sessionStorage` persists current session state across a soft reload (`page.reload()`), while `localStorage` and `document.cookie` remain empty.
- `T1-PRIV-05`: Clicking *"Borrar sesión"* immediately clears `sessionStorage` and resets in-memory session state.

---

## 4. Tier 2 — Boundary & Corner Cases (`tests/e2e/tier2-boundaries.spec.ts`)

Minimum **5 boundary/corner cases per major feature**:

### Simulator Boundaries (`T2-SIM-*`)
- `T2-SIM-01`: All preset question counts (`10`, `25`, `50`, `100`, `200`, `500`) are selectable and initialize valid sessions when sufficient topic/area questions exist.
- `T2-SIM-02`: `Modo Libre` allows open-ended/continuous practice beyond fixed exam presets without crashing or locking navigation.
- `T2-SIM-03`: Submitting an *Examen* with **0 answered questions** computes `0%` / `0.0` grade cleanly (no `NaN`, no division-by-zero crash).
- `T2-SIM-04`: Rapidly clicking next/previous/options in quick succession does not corrupt question index or double-submit answers.
- `T2-SIM-05`: Selecting multiple areas/topics at once aggregates questions cleanly and displays accurate counts.

### Privacy & Storage Boundaries (`T2-PRIV-*`)
- `T2-PRIV-01`: **Blocked storage / strict incognito simulation**: Override `window.sessionStorage` and `window.localStorage` setters to throw `SecurityError` via `page.addInitScript` — app must still boot, run simulator, and run cases using ephemeral memory without crashing.
- `T2-PRIV-02`: Toggling privacy persistence ON then immediately OFF wipes `sessionStorage` without requiring a reload.
- `T2-PRIV-03`: Clicking *"Borrar sesión"* when session is already empty is a safe no-op.
- `T2-PRIV-04`: Navigating away mid-exam with persistence OFF leaves zero residual storage.
- `T2-PRIV-05`: Attempting to enter special characters in optional PDF display name does not inject HTML/XSS into DOM or break PDF generation.

### PDF Export Boundaries (`T2-PDF-*`)
- `T2-PDF-01`: **Unicode & clinical symbols PDF export**: Complete a session containing Spanish accents (`á, é, í, ó, ú, ñ, ü`) and clinical symbols (`≥, ≤, ±, →, °C, mmHg`) and export PDF — succeeds with valid `%PDF-1.` bytes and zero console errors.
- `T2-PDF-02`: Exporting PDF when **100% of questions are correct** (0 missed questions) succeeds cleanly even if "include missed details" is checked.
- `T2-PDF-03`: Exporting PDF when **0% of questions are correct** (all missed) succeeds cleanly.
- `T2-PDF-04`: Triggering PDF export twice in a row generates two valid downloads without state corruption.
- `T2-PDF-05`: PDF export with empty `displayName` uses a safe anonymous/default label (no `undefined` or `null` text).

### Theory, Cases & Glossary Boundaries (`T2-MISC-*`)
- `T2-MISC-01`: Navigating to an invalid theory topic (`/teoria/non-existent-topic`) renders a graceful not-found/fallback state with link back to `/` (no unhandled crash).
- `T2-MISC-02`: Glossary search with non-matching query (`zzzzxxxyyy123`) displays a clean empty-state message.
- `T2-MISC-03`: Glossary search with accents vs unaccented query or whitespace-padded query handles input gracefully.
- `T2-MISC-04`: Clinical case rapid double-click on a decision button advances only once (no skipped node or duplicate timeline entry).
- `T2-MISC-05`: Mobile viewport (`375x812`) across `/`, `/simulador`, `/casos`, `/glosario`, `/teoria/mi-hta` has no horizontal overflow (`scrollWidth <= innerWidth + 2`) and interactive controls remain clickable.

---

## 5. Tier 3 — Cross-Feature Combinations (`tests/e2e/tier3-combinations.spec.ts`)

Pairwise & multi-feature integration tests:
- `T3-COMB-01`: **Theory → Simulator → PDF Export**: Read `/teoria/mi-hta` → navigate to `/simulador` → complete 10-question *Medicina Interna* exam → export PDF → verify valid PDF download + zero external network calls.
- `T3-COMB-02`: **Simulator + Privacy Toggle + Reload + Borrar Sesión**: Enable opt-in `sessionStorage` → start 10-question exam and answer 3 questions → reload page → verify session state preserved → click *"Borrar sesión"* → verify `sessionStorage` cleared and UI reset.
- `T3-COMB-03`: **Clinical Cases + Glossary Cross-Navigation**: Start a case in `/casos` (e.g., *Ginecología y Obstetricia* / *Temas Generales*), note clinical concept, navigate to `/glosario`, search term, verify 3 pillars, and return to `/casos` cleanly.
- `T3-COMB-04`: **Multi-Area Simulator + Mode Switch**: Configure *Cirugía* + *Pediatría* in *Estudio* mode, inspect explanation + reference, finish/reset, switch to *Examen* mode with `25` questions, submit and grade.
- `T3-COMB-05`: **All-Routes Zero-Leak Audit**: Visit `/`, `/teoria/ped-gea`, `/simulador`, `/casos`, `/glosario` in a single session; assert zero third-party network requests, zero cookies, zero `localStorage`, and zero console/page errors throughout.

---

## 6. Tier 4 — Real-World Application Scenarios (`tests/e2e/tier4-scenarios.spec.ts`)

End-to-end ENAI 2027 medical aspirant workflows:
- `T4-SCEN-01`: **ENAI Aspirant Full Study-to-Exam Cycle (Medicina Interna)**: Aspirant opens Dashboard → studies *Hipertensión Arterial* theory (`/teoria/mi-hta`) → solves a clinical case in `/casos` → takes a 25-question *Examen* in `/simulador` → reviews missed questions → exports PDF report → clears session (*"Borrar sesión"*).
- `T4-SCEN-02`: **Emergency & Trauma Rotation Prep (Cirugía)**: Aspirant filters `/casos` for *Cirugía* (`cir-trauma`), completes a full multi-step resuscitation case watching `PatientMonitor` vitals respond to each decision → verifies debrief → checks related terms in `/glosario`.
- `T4-SCEN-03`: **Comprehensive Mock Exam (100 Questions Across All 5 Areas)**: Aspirant configures a 100-question *Examen* spanning all 5 MINSAL 2027 areas, answers a subset, navigates via QuestionGrid, submits, verifies 0–10 Salvadoran grade & per-area breakdown, and exports PDF.
- `T4-SCEN-04`: **Mobile Rapid Review (Modo Libre + Incognito/No-Storage)**: On a `375x812` mobile viewport with storage blocked, aspirant launches `/simulador` in `Modo Libre` on *Temas Generales* (*Dengue* / *RCP*), answers multiple questions in *Estudio* mode, and reads explanations without any layout breakage or storage errors.

---

## 7. Med8ES Portal E2E Suite (Tiers 1–4)

### Portal Tier 1 — Feature Coverage (`tests/e2e/portal-tier1.spec.ts`)
- `P1-DASH-01..03`: Student Dashboard (`/`) renders Med8ES Doctorado en Medicina D00101 Plan 2025 metrics (55 subjects, 306 UV, 50k/3k/1,760/150 minimums), featured `"Examen de Admisión al Internado"` card with `"Ir al simulador"` -> `/simulador`, and Navbar `"Simulador de Internado"` -> `/simulador`.
- `P1-MALLA-01..03`: Interactive `/malla` renders 14 cycles (I–XIV), 306 UV, 55 subjects, clinical subjects 50–55 (including #51 *Clínica Ginecológica y Obstétrica*), status badges, and global search.
- `P1-ASIG-01/50/03`: Subject workspaces `/asignatura/1` & `/asignatura/50` render all 4 tabs (`Teoría`, `Preguntas`, `Flashcards`, `Glosario`), APA 7 references, licensed figures (`Figura 1`), notes, bookmarks, reading mode, and offline toggle.
- `P1-FLASH-01`: `/flashcards` exposes SM-2 / FSRS algorithms, 5 card types (`básica`, `cloze`, `imagen`, `caso`, `definición`), and interactive review controls.
- `P1-SIMS-01`: `/simuladores` exposes 6-option MCQs, V/F, short answer, branched cases, OSCE, and medical disclaimer.
- `P1-PLAN-01`: `/planificador` renders calendar, daily/weekly goals, and Internado mode.
- `P1-PROG-01`: `/progreso` renders grade `6.0` / CUM `7.0` targets and PDF/CSV export triggers.
- `P1-ADMIN-01`: `/admin` renders CRUD/importers (CSV/JSON/Markdown), APA 7 validator, image manager, role selector, and completeness gate.
- `P1-INT-01`: `/internado` renders Cycles XIII–XIV Internado Rotatorio, 25 MINSAL topics, and internal link to `/simulador`.

### Portal Tier 2 — Boundary & Corner Cases (`tests/e2e/portal-tier2.spec.ts`)
- `P2-MALLA-01`: Prerequisite locking blocks dependent subjects (`bloqueada`) until prerequisites are approved.
- `P2-APA-01`: APA 7 validator blocks uncited references and invalid DOI formats.
- `P2-GATE-01`: Completeness gate disables `"contenido completo"` when `< 50,000` words, `< 3,000` MCQs, `< 1,760` flashcards, or `< 150` glossary terms.
- `P2-DUP-01`: Duplicate flashcard/MCQ submission triggers duplicate/similarity rejection.
- `P2-PRIV-01..02`: Zero `localStorage`, zero `document.cookie`, zero `sessionStorage`, and zero external requests across all 10 portal routes; clean boot even when Web Storage throws `SecurityError`.

### Portal Tier 3 — Cross-Feature Combinations (`tests/e2e/portal-tier3.spec.ts`)
- `P3-COMB-01`: Approve prerequisites in `/malla` -> unlock/study `/asignatura/1` -> review flashcard in `/flashcards` -> verify `/progreso` & `/planificador` -> toggle light/dark mode (`html.dark`).
- `P3-COMB-02`: Opt-in local persistence toggle + `"Borrar datos locales"` clears stored state cleanly.

### Portal Tier 4 — Real-World Student & Admin Scenarios (`tests/e2e/portal-tier4.spec.ts`)
- `P4-SCEN-01`: Responsive layout verification on Desktop (`1280x800`) and Mobile (`375x812`) across key portal routes with zero horizontal overflow.
- `P4-SCEN-02`: Internado rotation student navigates `/internado` (Cycles XIII–XIV) -> `/simulador` -> completes 10-question exam -> exports valid PDF.
- `P4-SCEN-03`: Admin imports valid JSON batch in `/admin` with pre-validation feedback.
- `P4-SCEN-04`: Student exports valid `.pdf` and `.csv` analytics reports from `/progreso` with zero network leaks.

---

## 8. File Layout

```text
InternadoES/
├── playwright.config.ts
├── TEST_INFRA.md
├── TEST_READY.md                        # Published after verification wave passes
└── tests/
    └── e2e/
        ├── helpers/
        │   ├── opaque.ts                # Network/storage/console guards, PDF header validator
        │   └── portal.ts                # Med8ES Portal routes, cycles, CSV validator, viewport helpers
        ├── tier1-features.spec.ts       # Preserved InternadoES Tier 1 (T1-DASH-* updated for /internado)
        ├── tier2-boundaries.spec.ts     # Preserved InternadoES Tier 2
        ├── tier3-combinations.spec.ts   # Preserved InternadoES Tier 3
        ├── tier4-scenarios.spec.ts      # Preserved InternadoES Tier 4
        ├── portal-tier1.spec.ts         # Med8ES Portal Tier 1: Feature Coverage
        ├── portal-tier2.spec.ts         # Med8ES Portal Tier 2: Boundary & Corner Cases
        ├── portal-tier3.spec.ts         # Med8ES Portal Tier 3: Cross-Feature Combinations
        └── portal-tier4.spec.ts         # Med8ES Portal Tier 4: Real-World Student & Admin Scenarios
```

