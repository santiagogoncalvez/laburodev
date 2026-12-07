# EXPEDIENTE: T-007 - Publicar empleo: selects con búsqueda, chips e ítems

- **Fecha:** 2026-12-05
- **Categoría (Triage):** FEATURE
- **Estado:** EN_EJECUCION

## 1. ¿PARA QUÉ SE HACE? (Contexto y Ruta de Trabajo)
<!-- Completado por el Coordinador en Modo Plan -->
- **Problema o Necesidad de Negocio:** El formulario de publicar/editar empleo es pobre para datos estructurados: ubicación es texto libre (sin lista de países), tecnologías es un input separado por comas sin autocompletado, responsabilidades/requisitos son textareas con comas. Además en la plataforma quedan los últimos 2 `<select>` nativos (Nivel, Modalidad) que no usan el componente propio `FilterSelect`. Y en `Detail` hay dos problemas de presentación de data: la modalidad `hibrido` se muestra como "Presencial", y los ítems de responsabilidades/requisitos se renderizan distinto según su origen (seed con `- ` → viñetas; form sin `- ` → línea plana).
- **Resultado Esperado:** Formulario de publicación simple y consistente con la plataforma:
  1. **Ubicación**: `FilterSelect` modo `searchable` con ~195 países (español, desde DB vía seed + `GET /jobs/countries`).
  2. **Tecnologías**: `TagInput` en chips — Enter agrega, cruz borra, sugerencias de `GET /jobs/options` (misma lógica que filtros), sin duplicados, minúsculas.
  3. **Responsabilidades / Requisitos**: `ItemInput` en filas — Enter agrega ítem, ✕ borra.
  4. **Nivel y Modalidad**: `FilterSelect` (sin búsqueda) → cero selects nativos en la plataforma.
  5. **Detail**: modalidad `hibrido` → "Híbrido"; responsabilidades/requisitos siempre como viñetas (normalización de ítems).
  6. Edición precarga arrays directos (sin `toText`/`toList` en estos campos).
- **Definiciones de Fase 0 (auditoría de claridad):**
  - Enfoque aprobado por Santiago el 2026-12-05 (ver ticket): países en **español** (no inglés), dataset commiteado + seed (no API externa), un solo componente para todos los seleccionables, dos componentes de entrada (chips con suggestions / filas), y los 2 fixes de Detail.
  - Sin vacíos de negocio críticos: decisiones técnicas pendientes para el `02-arquitecto` (estructura exacta de la tabla `countries`, forma del endpoint, API de los componentes, normalización de ítems en Detail, validación de location en el form).
- **Pipeline de Agentes Asignado:**
  - [x] Paso 1: 02-arquitecto - Contrato técnico y plan de archivos (Sección 2)
  - [x] Paso 2: Coordinador - [PAUSA APROBACIÓN DE CONTRATO por Santiago] — **APROBADO 2026-12-05** (incluye `db:seed:prod` manual tras el merge para poblar countries en prod)
  - [x] Paso 3: 03-tester - Tests RED según escenarios del contrato — **10 tests, 10 en RED / 75 en verde (sin regresiones)**
  - [x] Paso 4: 04-implementador - Implementación GREEN — **completado (el subagente se canceló por límite de uso tras el backend; el frontend lo cerró el coordinador siguiendo el contrato). Suite 85/85, lint/typecheck/build 0, smoke Playwright 32/32**
  - [x] Paso 5: Coordinador - [STOP: consulta de cambio de modelo al reviewer] — **Santiago eligió seguir con el mismo modelo (2026-12-07)**
  - [x] Paso 6: 05-reviewer - Auditoría (Secciones 5 y 6) — **APROBADO CON OBSERVACIONES (4 menores, sin rework: cambios previos de T-006 en el mismo commit, orden cosmético en countries.json, newline en test, nota de seed en prod)**

## 2. CONTRATO TÉCNICO Y PLAN DE ARCHIVOS (La Especificación para el Implementador)
<!-- Completado por 01-investigador (si es Bug/Perf) o 02-arquitecto (si es Feature) -->
- **Archivos a crear/modificar:**
  - **Backend:**
    - **CREAR `backend/db/countries.json`** — dataset ISO3166-1 alfa-2 **en español** (~195 filas): `[ { "code": "AR", "name": "Argentina" }, … ]`. UTF-8, ordenado por `name` (es), sin repetidos de `code` ni `name`. **Debe incluir los 6 países que ya usan los empleos existentes:** Argentina, Chile, Colombia, España, México, Perú.
    - **`backend/db/schema.sql`** — `+ CREATE TABLE IF NOT EXISTS countries (code TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);` (la ejecuta el seed siempre, también en `--schema-only`; patrón jobs, sin FK).
    - **`backend/db/seed.ts`** — bloque de datos de `countries` en el seed **completo** (después del `if (schemaOnly) return;`): lee `db/countries.json` (**si falta → `console.error` + `process.exit(1)`**: es un dataset commiteado, su ausencia es error de repo), `DELETE FROM countries` + INSERT por fila + log propio. Idempotente, mismo patrón que jobs. **NO corre en `--schema-only`** (migrate sigue siendo "solo esquema").
    - **`backend/models/jobs.ts`** — `+ JobModel.countries()`.
    - **`backend/services/jobsService.ts`** — `+ JobService.countries()` (delegación pura, igual que `options()`).
    - **`backend/controllers/jobs.ts`** — `+ JobController.getCountries` (Cache-Control + JSON).
    - **`backend/routes/jobs.ts`** — `+ jobsRouter.get("/countries", JobController.getCountries)` **entre `/options` y `/:id`** (si no, `/:id` captura "countries" → 404).
    - **Tests (a cargo del 03-tester):** `backend/app.test.js` (describe del endpoint) + `backend/migrate-schema.test.js` (seed/migrate idempotente, reutiliza el helper `runSeed` ya existente).
    - **Sin cambios:** `backend/schemas/jobs.ts`, `backend/types/index.ts`, `backend/app.ts` (las rutas montadas ya sirven el alias `/api/jobs/*`), `backend/jobs.json`.
  - **Frontend:**
    - **`frontend/src/components/FilterSelect.tsx`** — modo `searchable` + props nuevas `block` e `id`.
    - **CREAR `frontend/src/components/TagInput.tsx`** — chips para tecnologías.
    - **CREAR `frontend/src/components/ItemInput.tsx`** — filas para responsabilidades/requisitos.
    - **CREAR `frontend/src/lib/text.ts`** — `normalizeForSearch()` (compartido por FilterSelect y TagInput).
    - **`frontend/src/pages/JobFormPage.tsx`** — estado con arrays, fetch de countries/options, reemplazo de los 2 `<select>` y los 3 campos de texto, precarga directa, copy y validación.
    - **`frontend/src/pages/Detail.tsx`** — `MODALITY_LABELS` (fix modalidad) + `toBulletList` (fix viñetas).
    - **`frontend/src/index.css`** — clases nuevas junto a `.filter-select-*` (ver contrato §10).
    - **Sin cambios:** `SearchFormSection.tsx` (los 3 filtros siguen igual), `jobsApi.ts` (`JobFormInput` ya acepta arrays), `types/api.ts`, `constants/levels.ts`, `constants/technologies.ts`, `e2e/`.
  - **No se crean:** más endpoints allá de `countries`, paquetes nuevos, migraciones destructivas ni archivos CSS módulo (los estilos nuevos van en `index.css`, global, como los actuales `.filter-select-*`).
- **Diagnóstico de Causa Raíz (Solo Bugs/Perf):** N/A (FEATURE; los 2 fixes de Detail están en la descripción)
- **Contrato de Datos y Firmas (Solo Features):**
  - **§1 Dataset y tabla `countries`:**
    - Formato de `backend/db/countries.json`: array de `{ "code": string, "name": string }` — código alpha-2 ISO3166-1 + nombre corto en español (p. ej. `{"code":"MX","name":"México"}`).
    - Esquema: `code TEXT PRIMARY KEY` (la PK es el código ISO: documenta la fuente y evita duplicados) + `name TEXT NOT NULL UNIQUE` (evita nombres repetidos).
    - Seed **delete + insert** (mismo patrón que `jobs`): `DELETE FROM countries` → INSERT de cada fila. Autossanitante (si se saca/agrega un país del JSON, la DB queda idéntica al dataset) e idempotente (dos corridas → mismo estado).
    - `--schema-only` crea la tabla (via `schema.sql`) pero **no inserta filas**.
  - **§2 Endpoint `GET /jobs/countries`:**
    - Ruta en el router existente: `jobsRouter.get("/countries", …)` **antes de `/:id`**. Accesible como `GET /jobs/countries` y `GET /api/jobs/countries` (el router ya está montado en ambos prefijos).
    - Lectura pública (sin sesión, igual que `/options`); sin query params → **sin Zod nuevo**.
    - **`200` → array bare de strings**: `["Alemania","Argentina",…]` ordenado con `localeCompare(b, "es")` (SQLite ordenaría mal las tildes), sin duplicados. `200` con `[]` si la tabla está vacía (migrate sin seed).
    - Header **`Cache-Control: public, max-age=3600`** (los países no cambian; helmet no lo pisa).
    - Si falla la query → 500 vía el middleware central de errores (mismo camino que el resto de las rutas; Express 5 propaga las promesas rechazadas).
  - **§3 Firmas backend (capas respetadas: route → controller → service → model):**
    ```ts
    // backend/models/jobs.ts
    static async countries(): Promise<string[]>   // SELECT name FROM countries → map + sort localeCompare("es")
    // backend/services/jobsService.ts
    static async countries(): Promise<string[]>   // delega en JobModel.countries()
    // backend/controllers/jobs.ts
    static async getCountries(req: Request, res: Response)
    //   res.set("Cache-Control", "public, max-age=3600"); res.json(await JobService.countries())
    // backend/routes/jobs.ts
    jobsRouter.get("/countries", JobController.getCountries);  // ANTES de "/:id"
    ```
  - **§4 Frontend — `FilterSelect` (props nuevas Opcionales; sin props = comportamiento actual byte a byte):**
    ```ts
    interface FilterSelectProps {
      value: string;
      options: FilterSelectOption[];
      placeholder: string;
      onChange: (value: string) => void;
      searchable?: boolean;  // default false → botón actual
      block?: boolean;       // default false → trigger de ancho completo (formularios)
      id?: string;           // default undefined → asocia el <label htmlFor> del form
    }
    ```
    - **Modo botón (`searchable=false`):** idéntico a hoy (button + panel + backdrop + Esc), más `id` en el `<button>` y `block` → clase `filter-select--block` (ancho completo, texto a la izquierda, chevron a la derecha). **Los 3 filtros de `/search` no pasan props nuevas → sin regresión.**
    - **Modo `searchable=true`:** el trigger es `<input type="text" autoComplete="off">` con clase `filter-select-input`:
      - ARIA: `role="combobox"`, `aria-expanded`, `aria-controls` (id del panel vía `useId`), `aria-haspopup="listbox"`, `aria-autocomplete="list"`; `id` = prop.
      - Valor mostrado: **cerrado** → `selected?.label ?? (value || '')` (fallback al valor crudo: un valor viejo no listado, p. ej. "Remoto", se muestra en vez del placeholder); **abierto** → el query.
      - Abrir: click o focus → `open=true` + `query=''`. Cerrar (Esc, backdrop, selección, ✕) → `open=false` + `query=''`.
      - Filtrar: `normalizeForSearch(label).includes(normalizeForSearch(query))` (minúsculas + sin tildes). Query vacío → todas las opciones.
      - **Enter → `preventDefault()`** (nunca dispara el submit del form) y elige la **primera** opción filtrada → `onChange(value)` + cerrar. Sin coincidencias → no hace nada.
      - Clic en opción → `onChange` + cerrar (mismo patrón que hoy).
      - **Limpieza:** botón ✕ (`filter-select-clear`, lucide `X`, `aria-label="Limpiar selección"`) visible solo con `value !== ''` → `onChange('')` + cerrar.
      - Sin coincidencias → `<p className="filter-select-empty">Sin resultados</p>` dentro del panel.
      - El panel sigue siendo `.filter-select-panel` (**siempre hacia abajo**), con backdrop y Esc como hoy.
      - Sin navegación por flechas del teclado: clic + Enter cubren el flujo (decisión mínima, documentada).
  - **§5 Frontend — `TagInput` (chips de tecnologías):**
    ```ts
    interface TagInputProps {
      id?: string;
      values: string[];
      onChange: (values: string[]) => void;
      suggestions?: string[];  // options.technologies de GET /jobs/options
      placeholder?: string;
    }
    ```
    - **Enter agrega:** `trim` → `toLowerCase()` → vacío se ignora → **duplicado case-insensitive se ignora** → `onChange([...values, nuevo])` + limpia el input + `preventDefault()`. **Solo Enter** (no coma — ley del ticket). **Sin límite** de chips.
    - **Backspace con el input vacío** borra el último chip; cada chip tiene su ✕ (`aria-label="Quitar {valor}"`).
    - Look de chip = look de `.badge` (clase nueva `.tag-chip` con el botón adentro).
    - **Sugerencias:** panel `.filter-select-panel` (hacia abajo) con las `suggestions` que coinciden con el query (`normalizeForSearch`), **excluyendo las ya agregadas**, tope 8; clic agrega. Sin `suggestions` o sin coincidencias → sin panel.
    - **Enter agrega el texto tipeado, no la sugerencia** (las sugerencias son solo atajos clickeables): predictible y conserva la tecnología libre, igual que el input de comas actual.
    - Estructura: `<div className="tag-input-wrap">` (relative + flex wrap) → `<ul>` (chips) → input (`flex-grow`, `min-width: 10rem`) → panel.
  - **§6 Frontend — `ItemInput` (filas de responsabilidades/requisitos):**
    ```ts
    interface ItemInputProps {
      id?: string;
      values: string[];
      onChange: (values: string[]) => void;
      placeholder?: string;
    }
    ```
    - **Dos componentes separados** (`TagInput` / `ItemInput`), no uno con `variant`: cada uno chico, una responsabilidad, cero props condicionales.
    - **Enter agrega:** `trim`, vacíos ignorados, **sin dedupe** (a diferencia de los chips: el ticket solo pidió sin duplicados en tecnologías) + `preventDefault()` + limpia el input.
    - **Backspace con input vacío** borra el último; cada fila tiene su ✕ (`aria-label="Quitar {ítem}"`).
    - Estructura: `<div className="item-input">` → `<ul className="item-list">` (filas) → input full width debajo. **Sin límite** de ítems.
  - **§7 Frontend — `JobFormPage`:**
    - Estado (3 campos pasan de `string` a `string[]`):
      ```ts
      interface JobFormState {
        title: string; company: string; location: string; description: string;
        responsibilities: string[]; requirements: string[];
        about: string; technology: string[]; level: string; modality: string;
      }
      ```
    - **Se eliminan `toList` y `toText`** (les quedan cero usos).
    - **Fetch de opciones: un `useEffect` con `[]` + `AbortController`, idéntico en create y edit** (patrón de `SearchFormSection`, fallo silencioso → los campos quedan sin opciones y el form sigue funcionando porque location es opcional):
      - `GET /api/jobs/countries` → `setCountries(string[])`.
      - `GET /api/jobs/options` → `setTechSuggestions(options.technologies)`.
      - URLs **relativas `/api/...`** (mismo origen, igual que el GET del empleo en edición).
    - Precarga de edición: `responsibilities: job.content.responsibilities`, `requirements: job.content.requirements`, `technology: job.data.technology` (**arrays directos**, sin `toText`).
    - Render:
      - Ubicación → `<FilterSelect searchable block id="job-location">` con `countries.map(c => ({ value: c, label: c }))`; `onChange` escribe `form.location`. Placeholder: `"Seleccioná un país"`.
      - Nivel → `<FilterSelect block id="job-level">` con `JOB_LEVELS` (sin searchable). Placeholder: `"Nivel"`.
      - Modalidad → `<FilterSelect block id="job-modality">` con `remoto`/`presencial`/`hibrido` (sin searchable). Placeholder: `"Modalidad"`.
      - Tecnologías → `<TagInput id="job-technology" values={form.technology} suggestions={techSuggestions} placeholder="Escribí una tecnología y presioná Enter">`.
      - Responsabilidades / Requisitos → `<ItemInput id="job-responsibilities" …>` / `<ItemInput id="job-requirements" …>` con placeholder `"Escribí un ítem y presioná Enter"`.
    - Labels: quitar "(separadas por coma)" de Tecnologías, Responsabilidades y Requisitos (ya no aplica).
    - Submit: `form.technology.length === 0` → `setError('Agregá al menos una tecnología')` (copy sin "separadas por coma"); los arrays viajan **directos** (`responsibilities: form.responsibilities`, `requirements: form.requirements`, `technology: form.technology`).
    - `handleChange` queda solo para `title`/`company`/`description`/`about` (la unión de tipos se queda sin `HTMLSelectElement`).
  - **§8 Frontend — validación (decisión cerrada):**
    - **`location` sigue OPCIONAL** (Zod `z.string().optional()` sin cambios; el selector puede quedar vacío). Contra descartado: volverla obligatoria rompería compatibilidad con empleos existentes sin location y agrega validación no pedida.
    - **`responsibilities`/`requirements` pueden quedar vacíos** (`[]` válido en Zod hoy; idéntico al textarea vacío actual).
    - **`technology ≥ 1` se mantiene** (Zod `min(1)` + chequeo en `handleSubmit`).
    - **`backend/schemas/jobs.ts` no cambia.**
  - **§9 Frontend — `Detail.tsx` (los 2 fixes):**
    - **Modalidad:** `const MODALITY_LABELS: Record<string, string> = { remoto: 'Remoto', presencial: 'Presencial', hibrido: 'Híbrido' }` + fallback `?? job.data.modality` (valor desconocido → se muestra tal cual). Iconos sin cambios (`remoto ? Wifi : Home`).
    - **Viñetas:** helper local `toBulletList(items: string[]): string`:
      ```ts
      items
        .flatMap((item) => item.split('\n'))                      // el seed guarda 1 string multilínea con "- "
        .map((line) => line.replace(/^\s*[-*+]\s+/, '').trim())   // quita el prefijo viejo
        .filter((line) => line !== '')
        .map((line) => `- ${line}`)
        .join('\n');
      ```
      Aplicado a `responsibilities` y `requirements` en sus `JobSection` (description/about intactos; DOMPurify sigue saneando). **Por qué:** snarkdown solo genera `<ul>` si **cada línea** arranca con una viñeta (`- `, `* `, `+ ` o `1.` + espacio); sin ese prefijo, el `join('\n')` no arma lista y el HTML colapsa en una línea plana (snarkdown no empaqueta en `<p>`). Con el prefijo garantizado, seed y form renderizan idéntico: siempre `<ul><li>`.
  - **§10 CSS (`frontend/src/index.css`, junto a las clases `.filter-select-*` existentes):**
    - Nuevas: `.filter-select--block`, `.filter-select-input`, `.filter-select-clear`, `.filter-select-empty`, `.tag-input-wrap`, `.tag-list`, `.tag-chip`, `.item-input`, `.item-list`, `.item-row`.
    - Solo tokens del DESIGN-SYSTEM (pesos 400/500, sin bold, cero emoji); cruces con lucide `X`; los paneles **reusan** `.filter-select-panel` tal cual.
- **Invariantes y Reglas de Negocio:**
  1. `GET /jobs` y `GET /jobs/options` responden **idéntico** a hoy (sus tests existentes siguen en verde, sin modificarse).
  2. El esquema de `jobs` **no cambia** (location sigue siendo TEXT); `countries` es una tabla nueva sin FK; sin migraciones destructivas; `--schema-only` sigue sin insertar datos.
  3. Los empleos existentes (location = país en español) se siguen listando y filtrando igual (`?location=Argentina`, test existente).
  4. `/search`: los 3 filtros usan `FilterSelect` **sin props nuevas** → comportamiento actual intacto (mismo componente, panel hacia abajo, backdrop + Esc).
  5. Edición: precarga idéntica para todos los demás campos; el PUT sigue validando con el mismo Zod; guardar sin cambios no altera el empleo.
  6. `FilterSelect` sin props nuevas = comportamiento actual (regresión cero); con `searchable` solo agrega comportamiento, no cambia el modo botón.
  7. Chips: minúsculas + sin duplicados case-insensitive, sin límite. Ítems: sin dedupe, sin límite. Ambos: Enter agrega (con `preventDefault`), ✕ y Backspace-con-vacío borran.
  8. Validación: tecnología ≥1 (frontend + Zod); location opcional; arrays vacíos válidos. Copy en español.
  9. Seed idempotente: dos `db:seed` → mismo estado en `jobs` y `countries`; `db:migrate` no altera filas.
  10. Código: imports backend con especificador `.js`; sin `any`, sin `console.log`; funciones chicas; rama `development`; **sin git** (solo Santiago ejecuta `git commit`/`git push`).
  11. Validación de entorno al cerrar: backend `npm run typecheck` + `npm run lint` + `$env:NODE_ENV='test'; npm.cmd test -- --test-skip-pattern="AI"` (con `npm run db:seed` previo si la DB está vacía); frontend `npm run build` + `npm run lint`.
  12. **Nota de despliegue (aprobar en la pausa):** `db:migrate:prod` crea la tabla `countries` **vacía**; los datos entran con `npm run db:seed:prod`, comando que además re-seedea `jobs` completo (`DELETE FROM jobs` — comportamiento preexistente de ese comando). Decisión por defecto del contrato: **no automatizar nada**; el endpoint responde `[]` hasta que Santiago corra el seed a mano (el form sigue funcionando porque location es opcional). Si quiere countries en prod sin re-seedear jobs, eso es un flag nuevo (`--countries-only`) → fuera de alcance de T-007, consultarlo.
- **Escenarios de Prueba (Gherkin):**
  - **Backend — `GET /jobs/countries` (en `app.test.js`):**
    - Dado que la DB fue sembrada, cuando envío `GET /jobs/countries`, entonces `200` con un array JSON de strings ordenado alfabéticamente (es), sin duplicados y con al menos 190 países.
    - Dado que el endpoint responde, entonces el body es un **array** (no un objeto Job ni `{ data: … }`) y trae el header `Cache-Control: public, max-age=3600`.
    - Dado que `jobs.json` usa Argentina, Chile, Colombia, España, México y Perú, cuando consulto el endpoint, entonces esos 6 valores están en la lista (los empleos existentes siguen siendo seleccionables).
    - Dado que el router monta `/jobs` y `/api/jobs`, cuando envío `GET /api/jobs/countries`, entonces responde igual que `GET /jobs/countries` (alias same-origin).
    - Dado que la ruta `/countries` está registrada antes de `/:id`, entonces **no** responde 404 "Empleo no encontrado".
  - **Backend — seed/migrate (en `migrate-schema.test.js`, reutiliza `runSeed`, cero requests HTTP):**
    - Dado que corro `db/seed.ts` dos veces seguidas, entonces `countries` queda con el mismo conteo (idempotente, sin duplicados).
    - Dado que la tabla está sembrada, cuando corro `db/seed.ts --schema-only`, entonces sale con código 0, `countries` conserva sus filas y `jobs`/`user` no cambian (migrate no toca datos).
  - **Backend — regresiones (tests existentes, deben seguir en verde):**
    - Dado que envío `GET /jobs/options`, entonces `200` con tecnologías/ubicaciones/niveles distintos (test actual intacto).
    - Dado que envío `GET /jobs?location=Argentina`, entonces solo devuelve empleos de Argentina (test actual intacto).
  - **Frontend — formulario (`/jobs/new`):**
    - Dado que entro a `/jobs/new` como recruiter, cuando carga la página, entonces se piden `/api/jobs/countries` y `/api/jobs/options` y **no queda ningún `<select>` nativo** (Ubicación, Nivel y Modalidad son `FilterSelect`).
    - Dado el selector de Ubicación, cuando tipeo "mex" sin tilde, entonces aparece "México" en el panel (filtro sin tildes ni mayúsculas); al elegirlo el campo queda con "México".
    - Dado el selector con un valor, cuando aprieto la ✕, entonces el campo queda vacío y vuelve el placeholder.
    - Dado Nivel o Modalidad, cuando hago click, entonces el panel abre hacia abajo con las mismas opciones de antes y la selección se refleja en el formulario.
    - Dado que tipeo "React" en Tecnologías y presiono Enter, entonces aparece el chip **"react"** (minúsculas); al repetir "REACT" no se agrega duplicado; la ✕ o Backspace (input vacío) lo borran.
    - Dado que hay sugerencias, cuando tipeo "ty", entonces se listan las tecnologías de `/jobs/options` que coinciden (excluyendo las ya agregadas) y al clickear una se agrega el chip.
    - Dado Responsabilidades (o Requisitos), cuando tipeo "Revisar código" y presiono Enter, entonces aparece la fila; su ✕ la borra y Backspace con input vacío borra la última fila.
    - Dado que envío el form sin tecnologías, entonces veo el error "Agregá al menos una tecnología" y no se hace el POST.
    - Dado que dejo Ubicación vacía y el resto válido, cuando envío, entonces se publica igual (location opcional, como hoy).
  - **Frontend — Detail:**
    - Dado un empleo con modalidad `hibrido`, cuando abro `/jobs/:id`, entonces la meta muestra **"Híbrido"** (no "Presencial").
    - Dado un empleo creado desde el form (ítems sin `- `), cuando abro el detalle, entonces responsabilidades y requisitos se renderizan como `<ul>` con viñetas, igual que un empleo del seed.
    - Dado un empleo del seed (ítems con `- ` en un solo string multilínea), cuando abro el detalle, entonces sigue renderizando igual (sin doble viñeta ni prefijo suelto).
  - **Frontend — edición y regresiones:**
    - Dado que edito un empleo existente, cuando carga, entonces chips, filas, ubicación, nivel y modalidad vienen precargados con los valores guardados (sin `toText`/`toList`).
    - Dado que guardo sin tocar nada, entonces el empleo queda igual (PUT sin cambios efectivos).
    - Dado que entro a `/search`, entonces los 3 filtros siguen funcionando exactamente como hoy (modo botón de `FilterSelect`).
  - **Nota para el 03-tester:** los escenarios del endpoint van en `app.test.js` (~4 GETs HTTP: la suite ya usa ~91/100 requests del rate limit por corrida — margen justo, no sumar más requests innecesarios); los de seed/migrate van en `migrate-schema.test.js` con `runSeed` (cero requests). **Estado RED limpio:** hoy `GET /jobs/countries` cae en `GET /jobs/:id` → 404, y consultar la tabla `countries` inexistente revienta (ambos fallan sin implementación). Los 15 escenarios de frontend se verifican al cierre del ticket (Playwright/manual), como en T-006.

## 3. REGISTRO DE PRUEBAS (QA Automation)
<!-- Completado por 03-tester -->
- **Archivos de test generados:**
  - **`backend/app.test.js`** — describe `GET /jobs/countries (T-007)`: **7 tests**. Presupuesto de requests: 1 sola petición compartida en el `before()` del describe + 2 puntuales (alias y tabla vacía) = **3 GETs**; la corrida total queda en ~96/100 del rate limit general (sin 429).
  - **`backend/migrate-schema.test.js`** — **3 tests** T-007 al final del archivo, reutilizando el helper `runSeed` ya existente: **cero requests HTTP** (no tocan el rate limit).
  - No se tocó ningún archivo de producción (routes/controllers/services/models/schema/seed/countries.json/frontend siguen a cargo del 04-implementador).
- **Casos cubiertos (escenarios Gherkin de la Sección 2):**
  - **Endpoint (`app.test.js`) — 7 tests:**
    1. `200` con array bare de strings, ordenado con `localeCompare(b, "es")` (discrimina el sort por codepoint: "Túnez"/"México" antes de "Turquía"/"Micronesia"), sin duplicados y con ≥190 países — **sin sesión** (el fetch del `before()` no manda cookies: lectura pública).
    2. El body es un array (no un objeto Job ni `{ data: … }`) y trae `Cache-Control: public, max-age=3600`.
    3. Los 6 países de `jobs.json` (Argentina, Chile, Colombia, España, México, Perú) están en la lista.
    4. Alias same-origin: `GET /api/jobs/countries` responde `200` con exactamente el mismo array y el mismo header que `GET /jobs/countries`.
    5. **Regresión:** la ruta `/countries` no responde `404 "Empleo no encontrado"` (registrada antes de `/:id`).
    6. `200` con `[]` si la tabla está vacía: borra `countries`, consulta y **restaura `db/countries.json` en un `finally`** (sin `return` dentro, que tragaría el error; si el archivo no existe se conserva el error original). **No pasa por `runSeed` completo** → no toca `jobs` ni rompe el seed del resto de la suite.
  - **Seed/migrate (`migrate-schema.test.js`) — 3 tests:**
    7. `db:seed` dos veces seguidas → exit 0, `countries` con el mismo conteo (≥190 filas) y sin duplicados de `code` (PK) ni de `name` (UNIQUE).
    8. Tabla sembrada + `db:seed --schema-only` → exit 0, `countries` conserva sus filas y `jobs`/`user` (conteos y columnas) no cambian.
    9. Base **sin** la tabla + `--schema-only` → exit 0, la tabla `countries` existe (la crea `schema.sql`) con **0 filas**; al final re-seedea para restaurar el estado (y el `after()` del archivo vuelve a seedear por si falla).
  - **Regresiones existentes (ya estaban en verde, sin modificarse):** `GET /jobs/options` (tecnologías/ubicaciones/niveles distintos) y `GET /jobs?location=Argentina` (solo Argentina).
- **Confirmación del estado RED:**
  - Comando: `npm run db:seed` y luego `$env:NODE_ENV='test'; npm.cmd test -- --test-skip-pattern="AI"` desde `backend/`.
  - Baseline **antes** de agregar tests: **75 pass / 0 fail**.
  - **Después: 85 tests → 75 pass / 10 fail.** Los **10 tests nuevos fallan** (RED) y los **75 existentes siguen verdes** (cero regresiones; tampoco hubo 429 de rate limit).
  - Motivos de fallo (esperados: el feature no existe aún):
    - `app.test.js` (6): `GET /jobs/countries` cae en `GET /jobs/:id` → `404 {"message":"Empleo no encontrado"}` (y el header `Cache-Control` es `null`) — incluye el test de regresión y el alias `/api/jobs/countries`.
    - `app.test.js` (1): test de tabla vacía → `SQLITE_ERROR: no such table: countries`.
    - `migrate-schema.test.js` (2): `SQLITE_ERROR: no such table: countries` al contar filas tras sembrar.
    - `migrate-schema.test.js` (1): "La tabla countries debe existir tras --schema-only" (hoy `schema.sql` no la crea).
  - Estado de `local.db` verificado tras la corrida RED: `jobs = 58` (canónico, restaurado por el `after()` del archivo de migrate) y `countries` inexistente — sin efectos colaterales para el 04-implementador.
- **Escenarios de frontend (15) — pendientes de verificar con Playwright/manual al cierre del ticket** (no hay infraestructura de unit tests en el frontend; como en T-006):
  1. `/jobs/new` como recruiter: al cargar se piden `/api/jobs/countries` y `/api/jobs/options` y **no queda ningún `<select>` nativo** (Ubicación, Nivel y Modalidad son `FilterSelect`).
  2. Ubicación: tipear "mex" sin tilde muestra "México" en el panel; al elegirlo el campo queda "México".
  3. Selector con valor: apretar la ✕ deja el campo vacío y vuelve el placeholder.
  4. Nivel/Modalidad: click → el panel abre hacia abajo con las mismas opciones de antes y la selección se refleja en el formulario.
  5. Tecnologías: "React" + Enter → chip **"react"** (minúsculas); repetir "REACT" no agrega duplicado; la ✕ o Backspace (input vacío) lo borran.
  6. Sugerencias: tipear "ty" lista las tecnologías de `/jobs/options` que coinciden (excluyendo las ya agregadas); al clickear una se agrega el chip.
  7. Responsabilidades/Requisitos: "Revisar código" + Enter → aparece la fila; su ✕ la borra y Backspace con input vacío borra la última.
  8. Envío sin tecnologías → error "Agregá al menos una tecnología" y no se hace el POST.
  9. Ubicación vacía + resto válido → publica igual (location sigue opcional).
  10. Detail de un empleo con modalidad `hibrido` → la meta muestra **"Híbrido"** (no "Presencial").
  11. Detail de un empleo creado desde el form (ítems sin `- `) → responsabilidades y requisitos se renderizan como `<ul>` con viñetas, igual que uno del seed.
  12. Detail de un empleo del seed (ítems con `- ` en un string multilínea) → sigue renderizando igual (sin doble viñeta ni prefijo suelto).
  13. Edición de un empleo existente → chips, filas, ubicación, nivel y modalidad precargados con los valores guardados (sin `toText`/`toList`).
  14. Guardar sin tocar nada → el empleo queda igual (PUT sin cambios efectivos).
  15. `/search` → los 3 filtros siguen funcionando exactamente como hoy (modo botón de `FilterSelect`, sin props nuevas).
  - **Verificación al cierre (2026-12-05):** los 15 escenarios verificados con un smoke de Playwright headless (fuera del repo, en temp) → **32/32 checks OK**, cero errores de consola/pageerror. Cubre: cero `<select>`, filtro "mex"→México, ✕, Nivel/Modalidad, chips (minúsculas/sin dup/Backspace), sugerencias, filas, error sin tecnología, publicar sin ubicación, `hibrido`→"Híbrido", viñetas `<ul>` (ítems de API sin `- `), precarga de edición (ubicación/chips/nivel/modalidad/filas), guardar sin cambios, `/search` intacto (3 filtros + panel + Esc).

## 4. ¿POR QUÉ SE HIZO ASÍ? (Decisiones Técnicas de Implementación)
<!-- Completado por 04-implementador tras pasar los tests a VERDE -->
- **Enfoque elegido:** el contrato de la Sección 2 se implementó completo. El backend lo cerró el 04-implementador antes de cancelarse (subagente interrumpido por límite de uso); el frontend lo cerró el coordinador directamente, respetando el contrato §4-§10:
  - **`lib/text.ts`**: `normalizeForSearch` = `toLowerCase` + `NFD` + strip de marcas (`\p{M}`) — compartido por FilterSelect y TagInput.
  - **`FilterSelect`**: 3 props nuevas opcionales (`searchable`, `block`, `id`); sin props el modo botón es idéntico al original (los 3 filtros de `/search` verificados en el smoke). En modo searchable el input lleva `z-index: 45` (sobre el backdrop `z-40`): clickear el campo o la ✕ con el panel abierto no lo cierra (patrón combobox) y el backdrop sigue cerrando al tocar afuera. Enter siempre con `preventDefault()` (nunca dispara el submit del form). Panel sin opciones → `role` condicional (un `<p>` "Sin resultados" no es hijo válido de `listbox`); `aria-controls` solo cuando el panel existe.
  - **`TagInput`**: `onBlur` limpia el borrador (cierra las sugerencias al perder foco) y los botones de sugerencia usan `onMouseDown preventDefault` para que el blur no desmonte el panel antes del click. Esc también cierra. Dedupe case-insensitive en `values` (se comparan normalizados por si precarga valores viejos).
  - **`ItemInput`**: `key={${index}-${value}}` + suppression de `noArrayIndexKey` (los ítems pueden repetirse: sin dedupe, la clave de valor no sirve; el orden es estable — solo append o borran). Dos componentes separados (no uno con `variant`).
  - **CSS**: el input de TagInput/ItemInput se estiliza con selector acotado (`.tag-input-wrap input` / `.item-input input` → `border-radius: var(--r-md)`) en vez de crear clases fuera de la lista del contrato; así todos los campos del form quedan con el mismo radio (14px) que title/company/descripción. Chips con look de `.badge`; `tag-list:not(:empty)` da el gap hacia el input (sin hueco de 0.4rem con la lista vacía).
  - **`JobFormPage`**: effect `[]` con `Promise.all` + AbortController (countries + options, igual en create y edit); precarga directa de arrays; `handleChange` sin `HTMLSelectElement`; validación de tecnología ≥1 antes del POST.
  - **`Detail`**: `MODALITY_LABELS` con fallback `?? modality` y `toBulletList` (split por `\n` → strip de `- `/`* `/+ ` → re-join `- ítem`) aplicado solo a responsabilidades/requirements (description/about intactos; DOMPurify sigue saneando).
- **Alternativas descartadas:**
  - **Clases `.tag-input-field`/`.item-input-field`** → selector acotado en CSS: respeta la lista de clases nueva del contrato (§10) sin perder el look del form.
  - **Dedupe en ItemInput** → el ticket solo pidió sin duplicados en tecnologías; los ítems pueden repetirse legítimamente.
  - **Backdrop para las sugerencias de TagInput** → blur + `onMouseDown preventDefault` es más simple y evita el clásico "click perdido por el blur"; el backdrop además habría tapado el propio input al escribir.
  - **Location obligatoria** → rompería compatibilidad con empleos existentes sin location (contrato §8); sigue opcional.
  - **Flag `--countries-only`** → fuera de alcance; para prod se corre `npm run db:seed:prod` a mano tras el merge (aprobado en la pausa).
- **Notas para mantenimiento futuro:**
  - **Refinamiento UX aprobado por Santiago (2026-12-07), posterior al GREEN:** (1) **campo fijo arriba** en `TagInput`/`ItemInput` — input + botón "+" arriba, chips/filas crecen hacia abajo (antes el input quedaba abajo y empujado por la lista; en TagInput además su ancho variaba con los chips); (2) **botón "+"** (lucide `Plus`) junto al input en ambos — misma acción que Enter, `disabled` con el input vacío, hover accent; refuerzo visible de la instrucción del placeholder (que desaparece al escribir); (3) **gap vertical 0.4rem consistente** entre campo y lista en los dos componentes (antes TagInput no tenía — quedaba pegado); (4) el **panel de sugerencias** se ancla al campo (`.entry-field`, `position: relative`) y no a la lista, para que salga justo debajo del input. Clases nuevas: `.entry-field` (flex row + relative) y `.entry-add` (botón). El `onMouseDown preventDefault` del "+" es obligatorio: sin él, el `onBlur` (que limpia el borrador) deshabilita el botón antes del click. Ambos inputs ganaron `onBlur` (limpia borrador) y Escape (cierra). Verificado con smoke: **40/40 checks**.
  - **Prod vacío hasta el seed:** `db:migrate:prod` (automático en CI) crea la tabla `countries` **sin filas**; el endpoint responde `[]` y el selector de ubicación queda sin opciones hasta correr `npm run db:seed:prod` (re-seedea jobs también — proceso documentado, idempotente). **Pendiente: correrlo tras el merge a `main`.**
  - El sort de countries es en la app (`localeCompare(b, "es")`): SQLite ordenaría mal las tildes ("Túnez" antes de "México"). No moverlo a la query sin un COLLATE NOCASE equivalente.
  - `normalizeForSearch` colapsa "ñ"→"n" (NFD): buscar "espana" o "españa" encuentran lo mismo — comportamiento deseado para búsqueda, ojo si algún día se usa para agrupar claves.
  - Smoke de Playwright: script en temp (fuera del repo — `e2e/` queda intacto por contrato); requiere `node_modules\.bin\playwright.cmd install chromium` (build 1254, se instaló el 2026-12-05).
  - `local.db` de dev queda sembrada al canónico (58 jobs) tras la suite (los tests de migrate re-seedean en `after()`).

## 5. ¿CON QUÉ SE HIZO? (Inventario Técnico y Auditoría)
<!-- Completado por 05-reviewer — auditoría 2026-12-07 (consulta anti-sesgo ya resuelta: mismo modelo) -->
- **Resumen de cambios por archivo:**
  - **Backend (contrato §1–§3):**
    - **CREAR `backend/db/countries.json`** — 196 países ISO3166-1 alfa-2 en español (`{ code, name }`), UTF-8; incluye los 6 de `jobs.json` (Argentina, Chile, Colombia, España, México, Perú); sin duplicados de `code` ni de `name` (verificado con script).
    - **`backend/db/schema.sql`** — `+ CREATE TABLE IF NOT EXISTS countries (code TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE)` con comentario de fuente; sin FK; la tabla `jobs` no cambia.
    - **`backend/db/seed.ts`** — `+ seedCountries()`: type guard `isCountryRow`, validación del dataset (si falta o tiene mala forma → `console.error` + `process.exit(1)`), `DELETE FROM countries` + INSERT por fila (args parametrizados) y log propio; se ejecuta **después** del `if (schemaOnly) return;` → `--schema-only` crea la tabla sin filas.
    - **`backend/models/jobs.ts`** — `+ JobModel.countries(): Promise<string[]>` — `SELECT name FROM countries` → `asString` → filtro de vacíos → `.sort((a, b) => a.localeCompare(b, "es"))`.
    - **`backend/services/jobsService.ts`** — `+ JobService.countries()` (delegación pura, igual que `options()`).
    - **`backend/controllers/jobs.ts`** — `+ JobController.getCountries` — `Cache-Control: public, max-age=3600` + `res.json` bare.
    - **`backend/routes/jobs.ts`** — `+ jobsRouter.get("/countries", JobController.getCountries)` **entre `/options` y `/:id`** (evita el 404 por captura de "countries" como id).
    - **`backend/app.test.js`** — `+ describe GET /jobs/countries (T-007)`: **7 tests** (array bare ordenado es, sin dupes, ≥190; header; los 6 países; alias `/api/jobs/countries`; regresión de orden de rutas; tabla vacía → `[]` con restauración en `finally` desde `countries.json` sin tocar `jobs`). Presupuesto: 3 GETs por corrida.
    - **`backend/migrate-schema.test.js`** — **+ 3 tests** T-007 con el helper `runSeed` (seed doble idempotente; `--schema-only` conserva filas y no altera `jobs`/`user`; `--schema-only` crea la tabla con 0 filas). Cero requests HTTP.
    - **Sin cambios (verificado con `git diff`):** `backend/schemas/jobs.ts`, `backend/types/index.ts`, `backend/app.ts`, `backend/jobs.json`, middlewares y el resto de los tests existentes (en los dos archivos de test solo hubo adiciones).
  - **Frontend (contrato §4–§10):**
    - **CREAR `frontend/src/lib/text.ts`** — `normalizeForSearch()` (minúsculas + NFD + strip de marcas `\p{M}`), compartido por FilterSelect y TagInput.
    - **`frontend/src/components/FilterSelect.tsx`** — props nuevas opcionales `searchable`/`block`/`id` (sin ellas el modo botón no cambia). Modo searchable: `<input>` con `role="combobox"` + aria (`aria-expanded`/`aria-controls` solo con panel abierto/`aria-haspopup`/`aria-autocomplete`), panel con `useId`, valor cerrado `selected?.label ?? value`, filtro con `normalizeForSearch`, **Enter con `preventDefault()`** que elige la 1ª opción filtrada, ✕ `filter-select-clear` (`aria-label="Limpiar selección"`), `<p class="filter-select-empty">Sin resultados</p>` con `role` condicional; backdrop + Esc como siempre; panel siempre hacia abajo.
    - **CREAR `frontend/src/components/TagInput.tsx`** — chips de tecnologías: Enter o botón **"+"** agregan (trim → `toLowerCase` → vacío se ignora → dedupe case-insensitive → sin límite), ✕ por chip (`aria-label="Quitar {valor}"`), Backspace con input vacío borra el último, sugerencias de `GET /jobs/options` (tope 8, excluye las ya agregadas, coinciden con el query normalizado; **Enter agrega el texto tipeado, no la sugerencia**), `onMouseDown preventDefault` en "+" y en las sugerencias + `onBlur`/Escape.
    - **CREAR `frontend/src/components/ItemInput.tsx`** — filas de responsabilidades/requisitos: Enter o "+" (trim, vacíos ignorados, **sin dedupe**), ✕ por fila (`removeAt`), Backspace con input vacío, `key={index-valor}` con `biome-ignore lint/suspicious/noArrayIndexKey` documentado.
    - **`frontend/src/pages/JobFormPage.tsx`** — estado con `string[]` en `responsibilities`/`requirements`/`technology`; efecto `[]` con `Promise.all` + `AbortController` (`/api/jobs/countries` + `/api/jobs/options`, URLs relativas, idéntico en create y edit, fallo silencioso); precarga directa de arrays; **eliminados `toList` y `toText`** (cero usos); Ubicación = `FilterSelect searchable block id="job-location"`, Nivel y Modalidad = `FilterSelect block` (**cero `<select>` nativos en la plataforma**), Tecnologías = `TagInput`, filas = `ItemInput`; labels sin "(separadas por coma)"; error `Agregá al menos una tecnología`; arrays viajan directos en el submit; `handleChange` sin `HTMLSelectElement`.
    - **`frontend/src/pages/Detail.tsx`** — `MODALITY_LABELS` (`hibrido` → "Híbrido", fallback `?? job.data.modality`) + `toBulletList()` (split por `\n` → strip de `- `/`* `/`+ ` → re-join `- ítem`) aplicado **solo** a responsabilidades/requisitos (description/about intactos; DOMPurify sigue saneando).
    - **`frontend/src/index.css`** — +258 líneas junto a las `.filter-select-*`: nuevas del contrato `--block`, `-input`, `-clear`, `-empty`, `.tag-input-wrap`, `.tag-list`, `.tag-chip`, `.item-input`, `.item-list`, `.item-row` + `.entry-field`/`.entry-add` (refinamiento UX aprobado 2026-12-07); solo tokens del DESIGN-SYSTEM (pesos 400/500, cruces lucide, cero emoji); los paneles **reusan** `.filter-select-panel`.
  - **Archivos "sin cambios" del contrato verificados:** `jobsApi.ts`, `types/api.ts`, `constants/levels.ts`, `constants/technologies.ts`, `e2e/` y `backend/jobs.json` ✓ — y `SearchFormSection.tsx`/`Search.tsx` **no los tocó T-007** (ver observación 1).
  - **Expediente:** `memory/T-007-*.md`, `tickets/todo/T-007-*.md`, `.ai/state.md` ✓.
- **Patrones, herramientas o queries aplicadas:**
  - Capas backend respetadas (`route → controller → service → model`); errores vía middleware central (Express 5 propaga las promesas rechazadas); queries parametrizadas (`args`).
  - Seed delete + insert **idempotente y autossanitante** (patrón jobs); dataset commiteado como fuente de verdad (sin API externa en runtime).
  - Sort en la app con `localeCompare(b, "es")` (SQLite ordenaría mal las tildes); `Cache-Control: public, max-age=3600` en un GET público de solo lectura (helmet no lo pisa).
  - Frontend controlado con estado; efecto `[]` + `AbortController` + `Promise.all` (patrón de `SearchFormSection`); ARIA combobox/listbox con `useId`; `preventDefault` en Enter/`onMouseDown`; normalización Unicode NFD para búsqueda sin tildes ni mayúsculas.
  - CSS global con tokens; Biome (los `biome-ignore` necesarios están justificados en línea); imports backend con especificador `.js` (NodeNext); **cero `any`, cero `console.log` en código de producción** (los `console.log`/`error` de `seed.ts` son el patrón CLI preexistente exigido por el contrato).
- **Confirmación de QA (corrida independiente por el 05-reviewer, 2026-12-07):**
  - Backend: `npm run typecheck` ✓ · `npm run lint` (22 archivos, 0 errores) ✓ · `$env:NODE_ENV='test'; npm.cmd test -- --test-skip-pattern="AI"` → **85/85 pass / 0 fail** (los 10 tests T-007 en verde, sin 429) ✓.
  - Frontend: `npm run lint` ✓ (1 warning preexistente en `Home.module.css`) · `npm run build` (`tsc -b` + Vite) ✓ (warnings preexistentes: `Home.module.css` y chunk mermaid >500 kB).
  - Smoke Playwright `t007-smoke.mjs` (en temp, fuera del repo — `e2e/` intacto) contra backend `:3000` + front `:5173` levantados en background y apagados al terminar: **40/40 checks OK, cero errores de consola/pageerror** — cubre los 15 escenarios de frontend de la Sección 2, incluido el refinamiento del 2026-12-07 (dos corridas: coordinador y reviewer).
  - Los **12 invariantes** de la Sección 2 verificados uno por uno ✓ (incluido el 12: la nota de despliegue `db:seed:prod` está documentada en la Sección 4).
  - Git: rama `development`; **no se ejecutó `git commit`/`git push`** ✓.
- **Observaciones (menores; ninguna exige rework):**
  1. **`frontend/src/components/SearchFormSection.tsx` (61+/104−) y `frontend/src/pages/Search.tsx` (+16) están modificados** respecto de `HEAD`, fuera de la lista de archivos del contrato. Verificado que **no son trabajo de T-007**: su última escritura es 2026-12-05 16:38 / 16:15, **anterior a la creación del ticket (18:49)**; el ticket y el contrato los presuponen ("FilterSelect (existente)", "los 3 filtros siguen igual") y `state.md` los lista como mejoras posteriores de T-006 (adopción de `FilterSelect` en los filtros de `/search` + botón "Restablecer"). Son trabajo previo sin commitear que **viajará en el mismo commit** de T-007 (comparten `FilterSelect.tsx` y las clases base de CSS): mencionarlo en el cuerpo del commit (ver mensaje sugerido) o, si Santiago prefiere, separarlo en un commit previo con staging manual.
  2. **`backend/db/countries.json`: un par fuera de orden es** — "Guinea-Bissau" va antes que "Guinea Ecuatorial" (`localeCompare("es")` los invertiría). Cosmético: el endpoint reordena en la app y el test de orden pasa; se puede corregir sin efecto en runtime.
  3. **`backend/migrate-schema.test.js`** quedó sin newline final (trivial; Biome no cubre los `.js` de test).
  4. **Pendiente de despliegue (ya documentado en la Sección 4):** tras el merge a `main`, correr `npm run db:seed:prod` a mano para poblar `countries` en producción. **Nota:** en preview aplica lo mismo — `db:migrate:dev` crea la tabla vacía, así que el selector de ubicación vendrá sin opciones (`GET /jobs/countries` → `[]`) hasta siembrar a mano; el formulario sigue funcionando porque location es opcional.
- **Veredicto de Auditoría:** **APROBADO CON OBSERVACIONES** — el contrato de la Sección 2 se implementó completo y fiel (12/12 invariantes), la Sección 4 documenta con claridad las decisiones (incluido el refinamiento UX aprobado por Santiago), la suite backend está en **85/85**, lint/typecheck/build en **0** y el smoke en **40/40** (corrida independiente del reviewer). Las 4 observaciones son menores/cosméticas o de housekeeping del commit; ninguna requiere correcciones del 04-implementador.

## 6. TARJETA DE ENTREGA PARA TRELLO
<!-- Completado por 05-reviewer en lenguaje claro para el equipo/QA funcional -->
- **Qué pasaba:** Publicar un empleo era lento e inconsistente. La ubicación era texto libre (cada quien escribía "Argentina", "arg" o "Bs As" como quería), las tecnologías se tipeaban separadas por coma sin ayuda ni protección contra repetidos, y responsabilidades/requisitos eran bloques de texto con comas que después se veían distintos en la ficha según vinieran del formulario o de la carga inicial. Además quedaban dos menús nativos del navegador (Nivel y Modalidad) que no combinaban con el resto de la plataforma, y en la ficha del empleo la modalidad "hibrido" aparecía mal mostrada como "Presencial".
- **Qué se hizo:** El formulario de publicar/editar empleo pasó a ser moderno y consistente: (1) **Ubicación** = selector con búsqueda entre 196 países en español (datos en la base de datos, sin API externa); (2) **Tecnologías** = chips: escribís, Enter o "+", se agrega en minúsculas y sin duplicados, con sugerencias clickeables y borrado con ✕ o Backspace; (3) **Responsabilidades y Requisitos** = lista de ítems, uno por línea, con ✕ para borrar; (4) **Nivel y Modalidad** ahora usan el selector propio de la plataforma → **cero menús nativos** en todo el sitio; (5) en la ficha del empleo, "hibrido" ahora muestra **"Híbrido"** y los ítems se renderizan siempre como lista con viñetas, igual vengan del formulario o de la carga inicial; (6) al editar, todo viene precargado tal cual se guardó.
- **Cómo probarlo (como usuario en la plataforma):**
  1. Entrar con una cuenta **recruiter** e ir a **Publicar empleo** (`/jobs/new`).
  2. **Ubicación:** tipear `mex` → aparece "México" en el panel (se busca sin tildes ni mayúsculas) → elegirlo; apretar la **✕** → el campo se vacía y vuelve "Seleccioná un país".
  3. **Nivel:** click → el panel abre hacia abajo → elegir "Senior". **Modalidad:** igual → elegir "Híbrido". (Confirmación: no queda ningún menú desplegable nativo del navegador en la página.)
  4. **Tecnologías:** escribir `React` y presionar **Enter** → aparece el chip **"react"** en minúsculas; repetir `REACT` → **no** se duplica; tipear las primeras letras de una tecnología conocida → aparece una sugerencia y al clickear se agrega el chip; **Backspace** con el campo vacío o la **✕** del chip lo borran. El botón **"+"** hace lo mismo que Enter.
  5. **Responsabilidades / Requisitos:** escribir "Revisar código" y presionar **Enter** → aparece la fila; su **✕** la borra; **Backspace** con el campo vacío borra la última; el botón **"+"** agrega igual que Enter.
  6. Dejar **Ubicación vacía** y completar el resto → el empleo **se publica igual** (la ubicación sigue siendo opcional).
  7. Enviar el formulario **sin tecnologías** → se ve el mensaje "Agregá al menos una tecnología" y no se publica nada.
  8. Abrir el empleo recién publicado → la meta muestra **"Híbrido"** (no "Presencial") y Responsabilidades/Requisitos aparecen como **lista con viñetas**.
  9. **Editar** un empleo existente → chips, filas, ubicación, nivel y modalidad precargados con lo guardado; guardar sin tocar nada → el empleo queda igual.
  10. Ir a **Buscar empleos** (`/search`) → los 3 filtros siguen funcionando exactamente como siempre (misma regresión controlada: panel hacia abajo, backdrop y Esc).
  - **Nota para QA:** en local el selector de países viene sembrado; en preview/prod la tabla puede venir vacía hasta que se corra el seed (endpoint → `[]` → campo sin opciones; ver observación 4 de la Sección 5).
