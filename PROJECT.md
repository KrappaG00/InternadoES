# Project: Med8ES — Doctorado en Medicina (integrado con InternadoES)

## Overview
Responsive, offline-capable PWA (**"Med8ES — Doctorado en Medicina"**) built on Next.js (App Router, `output: "export"`), React 19, TypeScript (`strict: true`), and Tailwind CSS v4 for students, tutors, and administrators of the **Doctorado en Medicina (Plan 2025, Código D00101)** at the **Universidad de El Salvador (Facultad de Medicina)**.

The portal models all **55 official subjects** (**306 UV**, **490 academic credits**, **14 cycles / 7 years**, **min passing grade 6.0**, **min CUM 7.0**, **1-year social service**, **Cycles XIII–XIV = Internado Rotatorio**) extracted faithfully from `D00101 2025 Doctorado en Medicina Malla_Ultima (1).pdf`, provides full editing, importing, APA 7 validation, image licensing, SM-2/FSRS flashcards, simulators, study planning, analytics, and content-completeness gating, and **preserves and integrates** the existing **Simulador de Examen de Admisión al Internado** (`/simulador`, `/casos`, `/glosario`, `/teoria/[topicId]`) via internal Next.js routing (`NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH=/simulador`) without duplicating its logic.

## Architecture
- **Platform**: Next.js 16.5+ (`output: "export"`, `images: { unoptimized: true }`) + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4 (`@custom-variant dark`).
- **Static Export & Vercel Budget**:
  - Zero server routes or SSR-only APIs. Every dynamic route (`/asignatura/[id]` for `1..55` and `/teoria/[topicId]` for 25 Internado topics) implements `generateStaticParams()` and `dynamicParams = false`.
  - Existing `public/data/` (~55.48 MB) for InternadoES is preserved untouched.
  - Med8ES Portal uses `public/data/portal/manifest.json` (indexing all 55 subjects) + per-subject lazy-loaded compact JSON chunks (`subjects/{id}/theory.json`, `mcqs.json`, `flashcards.json`, `glossary.json`) via `src/lib/portal/contentLoader.ts` (`NEXT_PUBLIC_PORTAL_DATA_BASE_URL || "/data/portal"`). Subject #1 is included live in-repo (~5.7 MiB) with full 50k/3k/1,760/150 content so `out/` stays well under Vercel Hobby's 100 MB limit; all 55 subjects can be hosted on external CDN/R2/Blob via `NEXT_PUBLIC_PORTAL_DATA_BASE_URL` (Vercel Hobby) or generated directly into `public/data/portal/` with `--all` (Vercel Pro, 1 GB limit).
- **PWA & Offline Support**: `public/manifest.webmanifest`, `public/sw.js` (caches app shell, static assets, and visited subject theory/flashcards/glossary/notes), `PwaRegister.tsx`, and IndexedDB chunk caching in `contentLoader.ts`.
- **Privacy & Persistence Reconciliation (El Salvador Decreto N.° 144)**:
  - Existing `src/lib/privacy/session.ts` remains in-memory by default (`zero localStorage`, `zero cookies`) when local persistence is not opted in.
  - `PortalProvider` (`src/lib/portal/store.ts`) runs in-memory by default and offers an explicit opt-in **"Persistencia local (IndexedDB / localStorage)"** toggle plus one-click JSON backup export/import and `"Borrar datos locales"`. `localStorage` (`med8es_state_v1`) stores **only user-mutable state** (statuses, grades, SRS deltas, notes, bookmarks, goals, attempts, and user-created/imported items), never bulk static subject content. Zero real patient data is ever collected or stored.
- **Internado Simulator Integration (Module 5.1)**:
  - Centralized helper `getInternadoSimulatorPath()` reading `process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH || "/simulador"`.
  - Linked internally via Next.js `<Link>` / `router.push` from 3 entry points: (1) Student Dashboard (`/`) featured card `"Examen de Admisión al Internado"`, (2) `/internado` & Cycles XIII–XIV Internado Rotatorio section, (3) Main navigation (`"Simulador de Internado"`).
  - Existing `/simulador`, `/casos`, `/glosario`, `/teoria/[topicId]` routes and logic remain intact.

## Code Layout
```text
InternadoES/
├── public/
│   ├── manifest.webmanifest              # PWA manifest (Spanish, standalone, icons)
│   ├── sw.js                             # Service worker for offline caching
│   ├── icons/                            # PWA SVG/PNG icons (192, 512)
│   └── data/                             # Existing InternadoES 55.48 MB JSON dataset (preserved)
├── src/
│   ├── app/
│   │   ├── globals.css                   # Tailwind v4 + @custom-variant dark + WCAG AA tokens
│   │   ├── layout.tsx                    # Root layout: ThemeProvider, PortalProvider, PwaRegister, Navbar, Footer
│   │   ├── page.tsx                      # Module 1: Student Dashboard (Med8ES Portal + featured Internado card)
│   │   ├── malla/page.tsx                # Module 2: Interactive 14-cycle / 7-year Malla Curricular
│   │   ├── asignatura/[id]/page.tsx      # Module 3: Subject Workspace (Teoría, Preguntas, Flashcards, Glosario)
│   │   ├── flashcards/page.tsx           # Module 4: Spaced-Repetition Flashcards (SM-2 / FSRS)
│   │   ├── simuladores/page.tsx          # Module 5: Subject, Cycle, Branched Cases, OSCE & Specialty Simulators
│   │   ├── internado/page.tsx            # Internado Rotatorio (Cycles XIII-XIV) & 25-topic MINSAL Temario Hub
│   │   ├── planificador/page.tsx         # Module 6: Study Planner (calendar, goals, Internado mode)
│   │   ├── progreso/page.tsx             # Module 7: Progress & Analytics (grade 6.0 / CUM 7.0, PDF/CSV export)
│   │   ├── admin/page.tsx                # Module 8: Admin CRUD, Importers, APA 7, Image Manager, Completeness Gate
│   │   ├── simulador/page.tsx            # PRESERVED: Existing Internado Admission Simulator
│   │   ├── casos/page.tsx                # PRESERVED: Existing 1,200 Clinical Cases
│   │   ├── glosario/page.tsx             # PRESERVED: Existing Medical Glossary
│   │   └── teoria/[topicId]/page.tsx     # PRESERVED: Existing 25 Internado Theory Modules
│   ├── components/
│   │   ├── layout/                       # Navbar, Footer, ThemeToggle, PwaRegister, GlobalSearch
│   │   ├── portal/                       # Dashboard, Malla, SubjectWorkspace, TheoryReaderEditor, Apa7Manager, ImageManager, Flashcards, Simulators, Planner, Analytics, Admin
│   │   ├── home/, simulator/, cases/, theory/, glossary/, ui/, data/  # PRESERVED existing components
│   ├── data/
│   │   ├── med8es-pensum.ts              # Official D00101 2025 metadata + all 55 subjects (306 UV)
│   │   └── med8es-sample-content.ts      # Sample batch per subject (theory, APA 7 refs, figures, MCQs, flashcards, glossary)
│   ├── lib/
│   │   ├── routes.ts                     # getInternadoSimulatorPath() (NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH || '/simulador')
│   │   ├── portal/
│   │   │   ├── prerequisites.ts          # Prerequisite DAG validation, locking, UV & CUM calculations
│   │   │   ├── apa7.ts                   # APA 7 validator, DOI/URL generator, RIS/BibTeX/plain exporter
│   │   │   ├── images.ts                 # Image metadata validation (license, attribution, alt_text), auto-numbering
│   │   │   ├── srs.ts                    # SM-2 & FSRS spaced-repetition scheduler + duplicate/similarity detector
│   │   │   ├── importers.ts              # CSV, JSON, Markdown, HTML, DOCX, PDF text/table importers + pre-validators
│   │   │   ├── completeness.ts           # Content-completeness gate (50k words, 3k MCQs, 1760 cards, 150 glossary)
│   │   │   ├── pdfExport.ts              # Portal PDF exports (theory chapters with cover/TOC, analytics reports)
│   │   │   └── store.ts                  # PortalProvider (roles, state, opt-in local persistence, JSON backup)
│   │   └── data/, simulator/, cases/, pdf/, privacy/  # PRESERVED existing libs
│   └── types/
│       ├── portal.ts                     # TypeScript interfaces & Zod schemas for Med8ES Portal
│       └── medical.ts                    # PRESERVED existing InternadoES types
├── tests/
│   ├── unit/                             # Vitest unit tests (existing + new portal unit tests)
│   └── e2e/                              # Playwright E2E suite (Tiers 1-4 + Tier 5, owned by E2E Testing Track)
└── README.md                             # Installation, usage, admin docs, Internado simulator integration docs
```

## Feature Inventory
Every Survey feature assigned a milestone (none unassigned):

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Data Model & Zod Schemas | `Subject`, `Cycle`, `TheoryChapter`, `Reference`, `Citation`, `Figure`, `Flashcard`, `PortalQuestion`, `GlossaryTerm`, `StudyPlanGoal`, `ContentProgress`, `UserRole` | M1 | Prompt o.pdf p.6-7 |
| 2 | Official D00101 2025 Pensum (55 Subjects) | Exact 55 subjects, 306 UV, 490 credits, 14 cycles / 7 years, clinical 50-55 (`Clínica Ginecológica y Obstétrica` #51), `"por validar"` support | M1 | Malla PDF + Prompt p.1 |
| 3 | Prerequisite DAG & CUM Calculator | Automatic prerequisite locking, UV/grade 6.0/CUM 7.0 calculations | M1 | Prompt o.pdf p.1-2 |
| 4 | Portal Store & Role System | `Estudiante`, `Docente/Tutor`, `Administrador`, `Invitado`, opt-in local persistence, JSON backup/restore, zero patient data | M1 | Prompt o.pdf p.1,7 |
| 5 | Sample Content Batch per Subject | Starter theory chapter, APA 7 refs, licensed figure, 6-option MCQs, flashcards, glossary terms per subject (no bulk 50k/3k/1760 generation) | M1 | Prompt o.pdf p.1,6,8 |
| 6 | PWA & Offline Support | `manifest.webmanifest`, `sw.js`, icons, offline caching of theory/notes/flashcards/glossary | M2 | Prompt o.pdf p.7 |
| 7 | Light/Dark Mode & WCAG AA Shell | Tailwind v4 dark mode, Spanish UI, accessible sidebar/navbar, global search | M2 | Prompt o.pdf p.7 |
| 8 | Student Dashboard (`/`) | UV/cycle/subject progress, SRS due, streak, blocked-prereq alerts, featured `"Examen de Admisión al Internado"` card -> `/simulador`, content minimums panel | M2 | Prompt o.pdf p.2,4 |
| 9 | Interactive Malla (`/malla`) | 14 cycles / 7 years, status badges (`no iniciada`, `en curso`, `aprobada`, `bloqueada`), global search, timeline view, links to `/asignatura/[id]` | M2 | Prompt o.pdf p.2 |
| 10 | Internado Hub (`/internado`) & Route Integration | Preserves `/simulador`, `/casos`, `/glosario`, `/teoria/[topicId]`; `NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH=/simulador`; 3 entry points | M2 | Prompt o.pdf p.4 |
| 11 | Subject Workspace (`/asignatura/[id]`) | 55 static pages, 4 tabs (`Teoría`, `Preguntas`, `Flashcards`, `Glosario`), totals vs minimums, personal notes, bookmarks, offline toggle | M3 | Prompt o.pdf p.2-3 |
| 12 | Theory Reader & Editor | Chapters/subchapters (1-4), mandatory sections, reading mode, internal search highlighting, PDF export (cover, TOC, refs), AI draft badge, disclaimer | M3 | Prompt o.pdf p.2,5,6 |
| 13 | APA 7 Validator, Generator & Bibliography | Parenthetical/narrative/quote validation, uncited/duplicate/DOI checks, publish blocking, DOI/URL generator, RIS/BibTeX/plain export | M3 | Prompt o.pdf p.2-3 |
| 14 | Image Manager | Mandatory `alt_text`, `caption`, `source`, `author`, `license`, `license_url`, auto-numbering (`Figura N`), lightbox/zoom, clinical warning | M3 | Prompt o.pdf p.3 |
| 15 | Subject Glossary | Searchable alphabetical glossary, synonyms/abbreviations, APA 7 ref, review status, CSV/PDF export, cross-links | M3 | Prompt o.pdf p.6 |
| 16 | Spaced-Repetition Flashcards (`/flashcards`) | SM-2 & FSRS algorithms, 5 types (`básica`, `cloze`, `imagen`, `caso`, `definición`), CSV/JSON import/export, duplicate/similarity detection, stats | M4 | Prompt o.pdf p.3,6 |
| 17 | Subject & Specialized Simulators (`/simuladores`) | 6-option MCQs (A-F), V/F, short answer, branched clinical cases, OSCE rubrics, specialty simulators (anatomy, pharm, ECG/lab, etc.), medical disclaimer | M4 | Prompt o.pdf p.3,5 |
| 18 | Study Planner (`/planificador`) | Calendar, daily/weekly goals, plans by cycle/exam/Internado, SRS reminders, UV time prediction, Internado mode (XIII-XIV) | M5 | Prompt o.pdf p.4-5 |
| 19 | Progress & Analytics (`/progreso`) | Per-subject analytics, grade 6.0 / CUM 7.0 comparison, attempt history, error review recommendations, PDF & CSV export | M5 | Prompt o.pdf p.5 |
| 20 | Admin Panel, Importers & Completeness Gate (`/admin`) | CRUD, PDF/CSV/JSON/Markdown/HTML/DOCX importers + pre-validation, blocks `"contenido completo"` until 50k/3k/1760/150 minimums met, backups, changelog | M5 | Prompt o.pdf p.5-6,8 |
| 21 | Documentation (`README.md`) | Install, usage, admin guide, and Internado simulator internal route + env var docs | M5 | Prompt o.pdf p.4,8 |
| 22 | Full E2E Verification & Tier 5 Hardening | Tiers 1-4 E2E suite pass + Tier 5 adversarial hardening + whole-project Forensic Audit | M6 | Project Pattern |
| 23 | Med8ES Rebrand & Legacy Branding Removal | Rename legacy portal branding to "Med8ES"; remove all non-APA legacy institution acronym occurrences across UI, metadata, PWA, docs, and tests | M7 | Follow-up 2026-12-09 |
| 24 | Year-Stage Grouping (Preclínica / Externado / Internado / Servicio social) | Group Years 1-3 as "Preclínica", Years 4-6 as "Externado", Year 7 as "Internado", Year 8 as "Servicio social" across Malla, Dashboard, Planner, Analytics, Simulators, Flashcards | M8 | Follow-up 2026-12-09 |
| 25 | Official Content Targets & Static/Vercel Architecture | Decouple static content from user state, lazy-load per-subject chunks + IndexedDB cache, paginate workspace, add manifest + generator/validator for 50k words / 3k MCQs / 1,760 flashcards / 150 glossary terms within Vercel Hobby limits | M9 | Follow-up 2026-12-09 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Core Data, 55-Subject D00101 Pensum & Portal Store | `src/types/portal.ts`, `src/data/med8es-pensum.ts`, `src/data/med8es-sample-content.ts`, `src/lib/portal/prerequisites.ts`, `src/lib/portal/store.ts`, `src/lib/routes.ts`, unit tests | none | DONE (`34/34` unit tests, `31/31` build) |
| M2 | App Shell, PWA, Dark Mode, Dashboard, Malla & Internado Hub | `public/manifest.webmanifest`, `public/sw.js`, `globals.css`, `layout.tsx`, `Navbar.tsx`, `/`, `/malla`, `/internado` | M1 | DONE (`33/33` build, `70/70` tier1 E2E, Auditor CLEAN) |
| M3 | Subject Workspace, Theory Reader/Editor, APA 7, Image Manager & Glossary | `/asignatura/[id]`, `apa7.ts`, `images.ts`, `pdfExport.ts`, theory/APA7/image/glossary components, unit tests | M1, M2 | DONE (`56/56` unit tests, `90/90` build, Auditor CLEAN) |
| M4 | SM-2/FSRS Flashcards & Specialized Simulators | `/flashcards`, `/simuladores`, `srs.ts`, simulator components, unit tests | M1, M2 | DONE (`56/56` unit tests, `90/90` build, Auditor CLEAN) |
| M5 | Study Planner, Analytics, Admin, Importers, Completeness Gate & README | `/planificador`, `/progreso`, `/admin`, `importers.ts`, `completeness.ts`, `README.md`, unit tests | M1, M2, M3, M4 | DONE (`93/93` build, Auditor CLEAN) |
| M6 | Final Milestone: E2E Pass (Tiers 1-4) & Tier 5 Hardening | Phase 1: pass 100% E2E tests (`TEST_READY.md`); Phase 2: Tier 5 adversarial hardening + whole-project audit | M1-M5, E2E Track | DONE (`182/182` E2E passed) |
| M7 | Med8ES Rebrand & Legacy Branding Removal | Renamed data files & constants to `med8es-*`/`MED8ES_*`; replaced all non-APA legacy branding with `Med8ES` across UI, metadata, PWA, docs, and tests | M6 | DONE (`78/78` unit tests, `93/93` build, Auditor CLEAN) |
| M8 | Year-Stage Grouping (Preclínica, Externado, Internado, Servicio social) | `CAREER_STAGES`, `getStageForYear`, `calculateStageProgress`, `MallaView.tsx` 4-stage grouping + Year 8 Servicio social, secondary views, unit & E2E tests | M7 | DONE (`80/80` unit tests, `30/30` tier1 E2E, `93/93` build, Auditor CLEAN) |
| M9 | Official Content Targets (50k/3k/1,760/150) & Static/Vercel Strategy | Decouple `store.ts` user state, `manifest.json` + per-subject lazy loader + IndexedDB cache + `NEXT_PUBLIC_PORTAL_DATA_BASE_URL`, `SubjectWorkspace` pagination, `scripts/generate-portal-content.ts` & `scripts/validate-portal-data.ts`, completeness seal verification, docs & tests | M7, M8 | DONE (`84/84` unit tests, `30/30` tier1 E2E, `93/93` build, `70M` `out/`, Auditor CLEAN) |

## Interface Contracts
- **`getInternadoSimulatorPath()`** (`src/lib/routes.ts`): Returns `process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH || "/simulador"`.
- **`Subject` (`src/types/portal.ts`)**: `{ correlative: number (1..55), code: string, name: string, uv: number, cycle: number (1..14), year: number (1..7), prerequisites: number[], prerequisiteNote?: string, isInternado?: boolean }`.
- **`ContentProgress` (`src/types/portal.ts`)**: `{ subjectId: number, theoryWordCount: number, theoryTarget: 50000, questionsCount: number, questionsTarget: 3000, flashcardsCount: number, flashcardsTarget: 1760, glossaryCount: number, glossaryTarget: 150, figuresCount: number, referencesCount: number, completionPercentage: number, canMarkComplete: boolean }`.
- **`usePortal()` (`src/lib/portal/store.ts`)**: Provides `{ state, role, setRole, setSubjectStatus, setSubjectGrade, addTheoryChapter, addReference, addFigure, addFlashcard, reviewFlashcard, addQuestion, addGlossaryTerm, addNote, toggleBookmark, addPlannerGoal, recordSimulatorAttempt, importBatch, exportBackupJson, importBackupJson, clearLocalData, localPersistenceEnabled, setLocalPersistenceEnabled }`.
