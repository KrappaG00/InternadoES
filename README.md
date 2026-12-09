# Med8ES — Doctorado en Medicina (Plan D00101 · 2025)

Aplicación web responsive tipo PWA construida con **Next.js (App Router, `output: "export"`)**, **React 19**, **TypeScript (`strict: true`)** y **Tailwind CSS v4** para estudiantes, docentes y administradores del **Doctorado en Medicina (Código D00101, Plan 2025)** de la **Facultad de Medicina, Universidad de El Salvador**.

Integra de forma nativa el **Simulador de Examen de Admisión al Internado Rotatorio MINSAL 2027 (ENAI)** sin duplicar lógica ni depender de servidores externos.

---

## Características Principales

- **Malla Curricular Oficial D00101 (2025)**: 55 asignaturas oficiales, **306 UV**, **490 créditos académicos**, **14 ciclos / 7 años**, nota mínima **6.0**, CUM mínimo **7.0**, **1 año de servicio social** y **Ciclos XIII–XIV (Internado Rotatorio)**.
- **Validación DAG de Prerrequisitos**: bloqueo automático de asignaturas dependientes hasta aprobar sus prerrequisitos.
- **Espacio de Estudio por Asignatura (`/asignatura/[id]`)**: Teoría (capítulos/subcapítulos, modo lectura, exportación PDF), Preguntas (6 opciones A–F), Flashcards y Glosario alfabético.
- **Validador APA 7 y Gestor de Imágenes**: verificación de DOI (`10.xxxx/...`), citas en texto, detección de referencias duplicadas/no citadas y licencias obligatorias (`alt_text`, autor, fuente, `license_url`).
- **Repetición Espaciada (`/flashcards`)**: algoritmos **SM-2** y **FSRS**, 5 tipos de tarjetas y detección de duplicados/similitud.
- **Simuladores Especializados (`/simuladores`)**: opción múltiple (6 opciones), V/F, respuesta corta, casos clínicos ramificados y rúbricas OSCE.
- **Planificador (`/planificador`) y Analítica (`/progreso`)**: metas diarias/semanales, **Modo Internado (XIII–XIV)**, predicción de graduación según UV y exportación de reportes en **PDF** y **CSV**.
- **Panel de Administración (`/admin`)**: roles (`Estudiante`, `Docente`, `Administrador`, `Invitado`), importadores con pre-validación (`CSV`, `JSON`, `Markdown`, `HTML`, `DOCX`, `PDF`), respaldos JSON y **Control de Completitud** (bloquea marcar `"contenido completo"` hasta alcanzar **50,000** palabras, **3,000** preguntas, **1,760** flashcards y **150** términos de glosario).
- **Privacidad por Diseño (Decreto N.° 144, El Salvador)**: ejecución en memoria por defecto (`0` cookies, `0` localStorage) con persistencia local opcional bajo consentimiento explícito.

---

## Instalación y Desarrollo

### Requisitos
- Node.js 20+
- `npm` o `pnpm`

### Instalación
```bash
npm install
# o con pnpm:
pnpm install
```

### Servidor de desarrollo
```bash
npm run dev
```
Abre `http://localhost:3000` en tu navegador.

### Verificación de tipos, pruebas unitarias y build estático
```bash
# Verificación TypeScript
npm run typecheck

# Pruebas unitarias (Vitest)
npm test

# Exportación estática (Next.js output: "export" -> out/)
npm run build
```

### Pruebas End-to-End (Playwright)
```bash
npx playwright test
```

---

## Integración del Simulador de Internado (Módulo 5.1)

El **Simulador de Examen de Admisión al Internado** ya forma parte del mismo repositorio y se integra como ruta interna de Next.js (no como sitio externo):

- **Ubicación del código fuente**: `src/app/simulador/page.tsx` (junto con `/casos` en `src/app/casos/page.tsx`, `/glosario` en `src/app/glosario/page.tsx` y `/teoria/[topicId]` en `src/app/teoria/[topicId]/page.tsx`).
- **Ruta interna predeterminada**: `/simulador`
- **Helper centralizado**: `getInternadoSimulatorPath()` en `src/lib/routes.ts`.
- **Puntos de entrada en el portal**:
  1. Tarjeta destacada **"Examen de Admisión al Internado"** en el Dashboard (`/`).
  2. Hub de **Internado Rotatorio (Ciclos XIII–XIV)** (`/internado`).
  3. Enlace **"Simulador de Internado"** en la barra de navegación principal (`Navbar.tsx`).

### Cómo ejecutarlo junto al portal
Al iniciar `npm run dev` (o servir `out/` tras `npm run build`), el simulador queda disponible directamente en `/simulador` dentro del mismo despliegue.

### Cómo cambiar la ruta mediante variable de entorno
Si deseas apuntar a una ruta personalizada, define `NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH` en `.env.local` o en tu proveedor de despliegue (por ejemplo Vercel):

```bash
NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH=/simulador
```

---

## Guía de Administración e Importadores (`/admin`)

1. **Roles y permisos**:
   - Usa el selector de rol en la barra superior o en `/admin` (`Estudiante`, `Docente`, `Administrador`, `Invitado`).
   - Los roles `Docente` y `Administrador` habilitan edición de malla, creación CRUD y confirmación de completitud.
2. **Importadores soportados (100% del lado del cliente)**:
   - **Preguntas (6 opciones A–F)**: `CSV` (`stem,optionA..optionF,correctOption,explanation`) o `JSON`. Rechaza opciones repetidas, campos vacíos o duplicados exactos.
   - **Flashcards**: `CSV` (`front,back,type,difficulty,tags,source`) o `JSON`, con detector de duplicados/similitud (`detectDuplicateFlashcards`).
   - **Teoría**: `Markdown` (`#`, `##`, `###`), `HTML`, `DOCX` (extracción nativa ZIP/XML de `word/document.xml`) y `PDF` (texto estructurado). Extrae automáticamente secciones y borradores de referencias.
   - **Malla Curricular**: `JSON` o `CSV` validado estrictamente contra las **55 asignaturas**, **306 UV** y grafo DAG sin ciclos.
3. **Control de Completitud (Gate)**:
   - Ninguna asignatura puede marcarse como `"contenido completo"` si tiene menos de **50,000 palabras** de teoría, **3,000 preguntas**, **1,760 flashcards**, **150 términos de glosario**, o si presenta referencias APA 7 sin validar o figuras sin licencia/atribución.
4. **Respaldos**:
   - Exporta e importa el estado completo del portal en JSON desde la pestaña **Respaldos y Changelog**.

---

## Arquitectura de Contenido Masivo y Despliegue en Vercel

Cada asignatura completa del plan **D00101 2025** exige **50,000 palabras** de teoría, **3,000 preguntas de 6 opciones (A–F)**, **1,760 flashcards** y **150 términos de glosario**. Para evitar saturar `localStorage` (`QuotaExceededError`), el bundle JS o el límite de carga estática de **Vercel Hobby (100 MB)**:

- **Estado del usuario desacoplado (`src/lib/portal/store.ts`)**: `localStorage` (`med8es_state_v1`) almacena únicamente el progreso mutable del estudiante (estados, notas, deltas SM-2/FSRS, marcadores, metas, intentos y elementos creados/importados por el usuario), nunca el contenido estático masivo.
- **Carga diferida por asignatura y caché offline (`src/lib/portal/contentLoader.ts`)**: El portal lee un índice ligero `manifest.json` para calcular el avance global de las 55 asignaturas y descarga bajo demanda los fragmentos compactos (`subjects/{id}/theory.json`, `mcqs.json`, `flashcards.json`, `glossary.json`), guardándolos en **IndexedDB** cuando se activa el modo offline.

### Estrategia Vercel Hobby (100 MB) vs. Vercel Pro (1 GB)

- **Vercel Hobby (`$0/mes`, límite estático de 100 MB)**:
  - El repositorio incluye la **Asignatura #1** completa en `public/data/portal/` (junto al dataset base de InternadoES, manteniendo `out/` por debajo de **100 MB**) y `manifest.json` indexando las 55 asignaturas.
  - Para alojar las **55 asignaturas completas** (~174–273 MB) en Vercel Hobby, genera los archivos fuera de `public/` y súbelos a un almacenamiento estático externo (Cloudflare R2, Vercel Blob o CDN) configurando la variable de entorno:
    ```bash
    npm run generate:portal -- --all --out-dir ./portal-cdn-data
    NEXT_PUBLIC_PORTAL_DATA_BASE_URL=https://tu-cdn.ejemplo.com/portal
    ```
- **Vercel Pro (límite estático de 1 GB)**:
  - Puedes generar las 55 asignaturas directamente dentro de `public/data/portal/` y validar en modo Pro:
    ```bash
    npm run generate:portal -- --all
    npm run validate:portal -- --allow-pro
    ```
- **Comandos CLI**:
  - `npm run generate:portal -- --subjects 1`: genera fragmentos compactos y actualiza `manifest.json`.
  - `npm run validate:portal`: valida esquemas, mínimos oficiales (50k/3k/1,760/150), balance A–F, APA 7, licencias de figuras y presupuesto `< 100 MB` de Vercel Hobby.

