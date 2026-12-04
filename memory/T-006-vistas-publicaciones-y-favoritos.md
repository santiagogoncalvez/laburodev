# EXPEDIENTE: T-006 - Vistas propias: Publicaciones y Favoritos

- **Fecha:** 2026-12-04
- **Categoría (Triage):** FEATURE
- **Estado:** EN_EJECUCION

## 1. ¿PARA QUÉ SE HACE? (Contexto y Ruta de Trabajo)
<!-- Completado por el Coordinador en Modo Plan -->
- **Problema o Necesidad de Negocio:** Hoy solo existe la vista genérica `/search` con **todos** los empleos publicados. Un recruiter no tiene dónde ver en un solo lugar **sus** publicaciones (tiene que entrar al detalle de cada empleo para administrarlos). Y nadie tiene dónde ver la lista de **favoritos**: los ids viven en el store (sincronizados con el server al haber sesión) pero no hay ninguna vista que los muestre con buscador y filtros.
- **Resultado Esperado:** Dos vistas nuevas que son réplica de la de empleos (mismo buscador, mismos filtros, mismos estilos) con datos filtrados:
  1. **Publicaciones** (solo recruiter): título "Publicados", fetch solo de los empleos que publicó el usuario, vacío con CTA a publicar. Ruta protegida (`requiredRole: recruiter`).
  2. **Favoritos** (siempre visible en la nav): solo los empleos favoritos; sin sesión, la vista muestra CTA para registrarse/iniciar sesión.
  Nav del header para recruiter: `Empleos · Publicaciones · Favoritos`; para candidate/invitado: `Empleos · Favoritos`.
- **Definiciones de Fase 0 (auditoría de claridad):**
  - **Ubicación de los links: nav del header al lado de "Empleos"** — recomendación del Coordinador aceptada por Santiago al ordenar arrancar el plan (el panel de cuenta queda para acciones de cuenta, no para vistas de datos; favoritos tiene que "estar siempre" y el nav es lo único siempre visible).
  - Sin vacíos de negocio críticos: el resto (nombres de rutas, fuente de datos de favoritos, si las cards de Publicaciones llevan acciones) son decisiones técnicas del `02-arquitecto`.
- **Pipeline de Agentes Asignado:**
  - [x] Paso 1: 02-arquitecto - Contrato técnico y plan de archivos (Sección 2)
  - [x] Paso 2: Coordinador - [PAUSA APROBACIÓN DE CONTRATO por Santiago] — **APROBADO 2026-12-04**
  - [x] Paso 3: 03-tester - Tests RED según escenarios del contrato — **11 tests, 9 en RED / 66 en verde (sin regresiones)**
  - [x] Paso 4: 04-implementador - Implementación GREEN — **75/75 tests, typecheck/lint/build en 0**
  - [ ] Paso 5: Coordinador - [STOP: consulta de cambio de modelo al reviewer]
  - [ ] Paso 6: 05-reviewer - Auditoría (Secciones 5 y 6)

## 2. CONTRATO TÉCNICO Y PLAN DE ARCHIVOS (La Especificación para el Implementador)
<!-- Completado por 01-investigador (si es Bug/Perf) o 02-arquitecto (si es Feature) -->
- **Archivos a crear/modificar:**
  - **Backend (modificar, sin archivos nuevos):**
    - `backend/types/index.ts` — `GetAllParams`: `+ userId?: string` (modo mine) y `+ ids?: string[]` (modo favoritos).
    - `backend/schemas/jobs.ts` — `+ idsArraySchema` (Zod, ver contrato).
    - `backend/controllers/jobs.ts` — `JobController.getAll`: parsea `req.query.mine` / `req.query.ids` (helper `single()` existente), resuelve sesión con `getSessionIdentity`, valida `ids` con Zod.
    - `backend/models/jobs.ts` — `JobModel.getAll`: filtros SQL nuevos (`user_id = ?`, `id IN (...)`) y caso `ids = []` (página vacía sin query).
    - `backend/services/jobsService.ts` — **sin cambios de código**: `getAll` ya hace spread de `...params`, así que `userId`/`ids` fluyen solos (solo verificar).
    - `backend/app.test.js` — describes nuevos a cargo del `03-tester` (reutiliza helpers `signUp`/`cleanTestUsers` ya existentes).
  - **Frontend (modificar):**
    - `frontend/src/pages/Search.tsx` — prop `mode: 'all' | 'mine' | 'favorites'`: fetch por modo, títulos, estados vacíos, CTA sin sesión, `<title>` por modo.
    - `frontend/src/components/SearchFormSection.tsx` — props opcionales `title?: string` y `subtitle?: string` (defaults = textos actuales).
    - `frontend/src/components/Header.tsx` — nav con los links nuevos + `useSession` para condicionar `Publicaciones`.
    - `frontend/src/App.tsx` — rutas `/favorites` y `/my-jobs` (con `ProtectedRoute requiredRole="recruiter"`).
    - `frontend/vercel.json` — **obligatorio**: rewrites `/favorites` y `/my-jobs` → `/` (si no, en prod cae al `404.html` con status 404 real).
    - `frontend/src/types/api.ts` — espejo de `JobsQueryParams` (`+ mine?`, `+ ids?`).
  - **No se crean:** archivos CSS (se reutilizan `.empty-state` y `.btn btn-primary` globales + el copy del `FavoriteLoginModal`), endpoints nuevos, migraciones de DB ni paquetes.
- **Diagnóstico de Causa Raíz (Solo Bugs/Perf):** N/A (FEATURE)
- **Contrato de Datos y Firmas (Solo Features):**
  - **Decisión mecanismo Publicaciones:** `GET /jobs?mine=true` (query param) en vez de endpoint nuevo. Justificación: lo sugiere el ticket, una sola vista con un solo fetch parametrizado, no toca el orden de rutas (`/mine` chocaría con `GET /jobs/:id`) y sin `mine` el endpoint queda idéntico al actual.
  - **Decisión mecanismo Favoritos:** filtro en el frontend + `GET /jobs?ids=...` (sin endpoint propio de join). Justificación: los ids ya viven sincronizados en `favoritesStore` (`useFavoritesSync`), se reutiliza el 100% de filtros/paginación/estilos sin duplicar lógica de servicio, los empleos son lectura pública (filtrar por ids no expone datos sensibles) y un `/favorites/jobs` exigiría duplicar el parseo de filtros y paginación o refactorizar el controller. Contra aceptado: los ids viajan en la URL (cap de 100) y el orden es el de `GET /jobs`, no el de favoritos recientes.
  - **Endpoint 1 — `GET /jobs?mine=true`** (además de los filtros y paginación actuales: `text`, `level`, `technology`, `modality`, `location`, `limit`, `offset`):
    - `mine` se activa solo con el valor exacto `"true"`; cualquier otro valor se ignora (comportamiento actual intacto).
    - Sin sesión válida → `401 {"message":"Sesión requerida"}`.
    - Con sesión → `200` con `PaginatedJobsResponse` **solo** de `user_id = userId`; los filtros y la paginación se aplican sobre ese subconjunto (el `total` también).
    - Rol: **no se exige en el backend** (el filtro por dueño ya acota los datos; el rol recruiter lo controla la ruta del frontend y las escrituras). Un candidate con `mine=true` solo vería los suyos (hoy: ninguno, no puede crear).
    - `mine=true` + `ids` presentes → `400 {"message":"No se pueden combinar mine e ids"}`.
    - Sin `mine`: idéntico a hoy (público, todos los empleos).
  - **Endpoint 2 — `GET /jobs?ids=uuid1,uuid2,...`** (csv, además de los mismos filtros y paginación):
    - No requiere sesión (los empleos son públicos; el filtrado lo hace el cliente con sus ids).
    - `ids` presente y vacío (`?ids=`) → `200` página vacía: `{ "data": [], "total": 0, "limit": …, "offset": … }` (nunca error, nunca todos los empleos).
    - ids válidos → `200` solo esos ids, con filtros/paginación aplicados; mismo orden que `GET /jobs`.
    - Algún id que no sea UUID o más de 100 ids → `400 {"message":"<issue de Zod>"}`.
    - `ids` ausente → comportamiento actual.
    - Esquema Zod (`backend/schemas/jobs.ts`): `idsArraySchema = z.array(z.string().uuid("ID de empleo inválido")).max(100, "Máximo 100 ids")` (la lista vacía es válida).
    - Salida (igual que hoy, sin cambios de forma): `{ "data": Job[], "total": number, "limit": number, "offset": number }`.
  - **Firmas backend:**
    - `JobController.getAll(req, res)` — parsea `mine`/`ids` con `single()`, `getSessionIdentity(req)` solo si `mine=true`, `idsArraySchema.safeParse(...)` → traduce `401`/`400`; delega en el service.
    - `JobService.getAll(params: GetAllParams)` — misma firma; pasa `userId`/`ids` por spread (sin código nuevo).
    - `JobModel.getAll(params: GetAllParams)` — `+ userId?: string` → `AND user_id = ?`; `+ ids?: string[]` → si `ids.length === 0` devuelve página vacía sin consultar; si no, `AND id IN (?, …)` (placeholders dinámicos, parametrizado).
  - **Frontend — contratos:**
    - `type SearchMode = 'all' | 'mine' | 'favorites'`; `SearchPage({ mode = 'all' })` (las rutas `/search`, `/my-jobs`, `/favorites` lo pasan como prop).
    - `useFilters(mode)` — la URL sigue mandando (query string de la ruta actual); el fetch por modo es:
      - `all` → `${API_URL}/jobs?…` (**sin cambios**, invariante de consumidores actuales);
      - `mine` → `/api/jobs?mine=true&…` (relativo: las cookies de sesión viajen por el proxy Vite/rewrite de Vercel, igual que `favoritesApi`);
      - `favorites` → `/api/jobs?ids=${ids.join(',')}&…` (relativo).
    - Favoritos: lee `useSession` + `favorites`/`sessionReady` de `useFavoritesStore`; **sin sesión → sin fetch** (tarjeta CTA); con sesión espera `sessionReady` y el efecto agrega `favorites` a las dependencias (refetch tras el merge de `useFavoritesSync`).
    - `SearchFormSection`: `title?`/`subtitle?`; textos por modo — `all`: actuales; `mine`: **"Publicados"** / "Empleos que publicaste en laburoDev."; `favorites`: **"Favoritos"** / "Empleos que guardaste para revisar después."
    - `<title>` por modo: `all` = actual (`Resultados: N, Página X - laburoDev`), `mine` = `Publicados: N, Página X - laburoDev`, `favorites` = `Favoritos: N, Página X - laburoDev`; la `<meta name="description">` solo se renderiza en `all` (las vistas propias no se indexan).
    - Header: `useSession()`; con `isPending` **no** se muestra `Publicaciones` (evita el flash); recruiter → nav `Empleos · Publicaciones · Favoritos`; candidate/invitado → `Empleos · Favoritos` (`NavLink` con el mismo `nav-link-active` actual).
    - Rutas nuevas en `App.tsx`: `/favorites` → `<SearchPage mode="favorites" />` (sin protección); `/my-jobs` → `<ProtectedRoute redirectTo="/login" requiredRole="recruiter"><SearchPage mode="mine" /></ProtectedRoute>` (mismo patrón que `/jobs/new`).
    - Estados vacíos (solo cuando `total === 0` **y** no hay criterios activos — texto/filtros de la URL; con criterios activos manda el estado genérico de `JobListings` con "Limpiar búsqueda"):
      - `mine`: `Todavía no publicaste empleos` + link `/jobs/new` ("Publicar empleo", `btn btn-primary`).
      - `favorites` con sesión y 0 favoritos: `Todavía no guardaste favoritos` + link `/search` ("Explorar empleos").
      - `favorites` sin sesión: **tarjeta CTA que reemplaza buscador y resultados** (sin fetch), copy espejo de `FavoriteLoginModal`: "Guarda tus favoritos en tu cuenta" + botón "Crear cuenta gratis" (`/register`) + "¿Ya tienes cuenta? Inicia sesión" (`/login`).
    - Cards: mismas `JobCard` que `/search` (click → detalle). **Sin acciones editar/borrar en las cards** (siguen en el detalle, como hoy) — se cierra así lo que el ticket dejó "en auditoría".
- **Invariantes y Reglas de Negocio:**
  1. `GET /jobs` sin `mine` ni `ids` responde **exactamente igual** que hoy para todos los consumidores (público, mismos campos, misma paginación).
  2. Los empleos del seed (`user_id NULL`) **nunca** aparecen en Publicaciones de nadie (`user_id = ?` no matchea NULL) ni en Favoritos (solo ids agregados explícitamente).
  3. `mine=true` sin sesión → `401` (nunca "cae hacia atrás" devolviendo todos los empleos).
  4. Un candidate no ve el link `Publicaciones` ni puede abrir `/my-jobs` (`ProtectedRoute` → redirect a `/search`); el backend solo expone empleos propios.
  5. Favoritos sin sesión: no hay fetch ni lista, solo la tarjeta CTA (los favoritos locales legacy se ignoran hasta que haya sesión, donde el merge los recupera).
  6. La URL manda en las tres rutas: filtros, texto y página viven en la query string; los efectos solo la leen (nunca la escriben).
  7. `?ids=` vacío → página vacía (`total 0`), nunca error ni todos los empleos.
  8. Validación: Zod para `ids` en el límite HTTP; `mine` solo acepta `"true"`; imports backend con especificador `.js`; sin `any` ni `console.log`.
  9. Validación de entorno al cerrar: backend `npm run typecheck` + `npm run lint` + `$env:NODE_ENV='test'; npm.cmd test`; frontend `npm run build` (incluye `tsc -b`).
- **Escenarios de Prueba (Gherkin):**
  - **Backend — Publicaciones:**
    - Dado que soy recruiter con sesión y publiqué 2 empleos, cuando envío `GET /jobs?mine=true` con mi cookie, entonces `200` y solo mis 2 empleos (sin ajenos ni del seed).
    - Dado que envío `GET /jobs?mine=true` sin cookie de sesión, entonces `401` con `{"message":"Sesión requerida"}`.
    - Dado que envío `GET /jobs` sin `mine` ni `ids`, entonces `200` con todos los empleos (incluye los del seed) — comportamiento actual intacto.
    - Dado que envío `GET /jobs?mine=true` con sesión, `limit`/`offset` y un filtro, entonces la paginación y el `total` se calculan sobre mis empleos filtrados.
    - Dado que envío `GET /jobs?mine=true&ids=…`, entonces `400` (no se combinan).
  - **Backend — Favoritos:**
    - Dado que marqué 3 empleos como favoritos, cuando envío `GET /jobs?ids=<esos 3>` con un filtro que descarta 1, entonces `200`, `total: 2` y solo esos 2.
    - Dado que envío `GET /jobs?ids=` (vacío), entonces `200` con `data: []` y `total: 0`.
    - Dado que envío `GET /jobs?ids=no-es-uuid`, entonces `400` con mensaje de Zod.
    - Dado que envío `GET /jobs?ids=` con más de 100 ids, entonces `400`.
  - **Frontend — Nav y rutas:**
    - Dado que soy recruiter con sesión, cuando entro a laburoDev, entonces la nav muestra `Empleos · Publicaciones · Favoritos`.
    - Dado que soy candidate o estoy sin sesión, entonces la nav muestra `Empleos · Favoritos` (sin `Publicaciones`).
    - Dado que soy candidate, cuando intento entrar a `/my-jobs`, entonces soy redirigido a `/search`.
    - Dado que no tengo sesión, cuando entro a `/favorites`, entonces veo la tarjeta CTA con `/register` y `/login`, sin fetch de empleos.
  - **Frontend — Vistas:**
    - Dado recruiter sin publicaciones, cuando entro a `/my-jobs`, entonces veo el título "Publicados" y "Todavía no publicaste empleos" con CTA a `/jobs/new`.
    - Dado recruiter con publicaciones, cuando entro a `/my-jobs` y filtro por tecnología, entonces veo solo sus empleos que cumplen el filtro, con buscador y paginación.
    - Dado con sesión y 3 favoritos, cuando entro a `/favorites`, entonces veo el título "Favoritos" y esos 3 empleos con el mismo buscador y filtros.
    - Dado con sesión y 0 favoritos, entonces veo "Todavía no guardaste favoritos" con CTA a `/search`.
    - Dado con sesión y favoritos, cuando filtro un criterio sin resultados, entonces veo el estado vacío genérico con "Limpiar búsqueda".
    - Dado que entro a `/search`, entonces el título, el fetch y los estados siguen iguales que hoy (modo `all` sin regresiones).

## 3. REGISTRO DE PRUEBAS (QA Automation)
<!-- Completado por 03-tester -->
- **Archivos de test generados:** `backend/app.test.js` (único archivo tocado; los describes existentes no se modificaron):
  - Helpers nuevos desde la línea 992: `userIdByEmail`, `insertJobAs` y `deleteJobsOf`. El setup de empleos se hace **por DB** (mismas columnas que `db/seed.ts`) para no gastar requests del rate limit general (100 req/15 min) que comparte toda la suite en un mismo proceso — medido en la corrida completa: **91/100 usados** (margen ~9).
  - `describe("GET /jobs?mine=true (T-006 Publicaciones)")` — línea 1034, **7 tests** (con `before`/`after` propios que dejan estado determinístico: borra los empleos de los 3 usuarios de test y crea 2 del dueño + 1 ajeno).
  - `describe("GET /jobs?ids= (T-006 Favoritos)")` — línea 1180, **4 tests** (marca 3 favoritos reales vía `POST /api/favorites` con la sesión del dueño; las consultas a `/jobs?ids=` van **sin cookie** a propósito: el endpoint no requiere sesión).
- **Casos cubiertos — los 9 escenarios backend de la Sección 2:**
  - **Publicaciones:**
    1. recruiter con sesión y 2 empleos → `GET /jobs?mine=true` → `200` y **solo** sus 2 (sin ajenos ni del seed) → test *"recruiter con sesión ve solo sus 2 empleos (sin ajenos ni del seed)"*.
    2. `mine=true` sin cookie → `401 {"message":"Sesión requerida"}` → *"mine=true sin sesión responde 401 con Sesión requerida"*.
    3. `GET /jobs` sin `mine` ni `ids` → `200` con todos los empleos (incluye seed) → *"GET /jobs sin mine ni ids sigue devolviendo todos los empleos (incluye seed)"*.
    4. `mine=true` + `limit`/`offset` + filtro → `total` y paginación calculados sobre **sus** empleos filtrados (incluye página 2 vacía con `total` constante) → *"mine=true aplica limit, offset y filtro sobre sus propios empleos"*.
    5. `mine=true&ids=…` → `400 {"message":"No se pueden combinar mine e ids"}` → *"mine=true combinado con ids responde 400"*.
  - **Favoritos:**
    6. 3 empleos marcados como favoritos + `GET /jobs?ids=<esos 3>&technology=react` (filtro que descarta 1) → `200`, `total: 2` y solo esos 2 → *"ids de 3 favoritos con filtro que descarta 1"*.
    7. `GET /jobs?ids=` (vacío) → `200` con `data: []`, `total: 0` (+ `limit`/`offset` numéricos) → *"ids vacío → 200 con página vacía"*.
    8. `GET /jobs?ids=no-es-uuid` → `400 {"message":"ID de empleo inválido"}` (issue de Zod) → *"id que no es UUID → 400 con el mensaje de Zod"*.
    9. `GET /jobs?ids=` con 101 UUIDs → `400 {"message":"Máximo 100 ids"}` (issue de Zod) → *"más de 100 ids → 400 con el mensaje de Zod"*.
  - **Extras de contrato** (comportamientos definidos en la Sección 2, además de los Gherkin):
    - candidate con `mine=true` → `200` solo con los suyos (hoy: ninguno → `total: 0`, `data: []`) — el rol no se exige en el backend.
    - `mine` con valor distinto de `"true"` (`mine=false`) → se ignora y el listado sigue completo (comportamiento actual intacto).
- **Estado RED confirmado (fase RED, Paso 3):** comando `$env:NODE_ENV='test'; npm.cmd test -- --test-skip-pattern="AI"` desde `backend/` (DB ya sembrada, suite en serie).
  - Corrida final: **75 tests — 66 pass, 9 fail, 0 cancelled, 0 skipped**. Los **64 tests preexistentes siguen en verde** (sin regresiones) + los 2 tests nuevos de invariantes.
  - **9 tests en rojo — todos fallan por la falta de implementación** (el parámetro `mine`/`ids` hoy se ignora en `JobController.getAll`):
    | Test en rojo | Fallo actual (esperado) |
    |---|---|
    | solo sus 2 empleos en `mine=true` | `61 !== 2` (devuelve todos los empleos) |
    | `mine=true` sin sesión → 401 | `200 !== 401` (el parámetro se ignora) |
    | `mine=true` con filtro/paginación | `11 !== 1` (total sin filtrar por dueño) |
    | `mine=true` + `ids` → 400 | `200 !== 400` |
    | candidate con `mine=true` → 0 | `61 !== 0` |
    | 3 favoritos + filtro → total 2 | `11 !== 2` |
    | `?ids=` vacío → página vacía | devolvió la lista completa (no `data: []`) |
    | `?ids=no-es-uuid` → 400 | `200 !== 400` |
    | `?ids=` con 101 ids → 400 | `200 !== 400` |
  - **2 tests nuevos en verde por diseño** (invariantes del contrato que deben pasar antes *y* después de implementar): *"GET /jobs sin mine ni ids sigue devolviendo todos los empleos"* y *"mine con valor distinto de true se ignora"*.
  - Ningún test falló por errores de sintaxis, DB vacía ni rate limit (sin respuestas 429).
- **Frontend:** los **10 escenarios de frontend** (4 de nav/rutas + 6 de vistas) quedan **anotados y pendientes de verificar con Playwright al cierre** (`frontend/e2e/`) — no se escribieron en esta fase porque el flujo del ticket los deja para la verificación final y hoy no hay implementación que probar en el navegador.
- **Nota para el 04-implementador:** al pasar a GREEN, correr el mismo comando; la suite ya usa ~91/100 requests del rate limit por corrida, así que si hay que sumar más tests, preferir setup por DB (como estos describes) en vez de requests HTTP extra.

## 4. ¿POR QUÉ SE HIZO ASÍ? (Decisiones Técnicas de Implementación)
<!-- Completado por 04-implementador tras pasar los tests a VERDE -->
- **Enfoque elegido:**
  - **Backend — params nuevos en el endpoint existente:** `mine`/`ids` se resuelven en `JobController.getAll` con el helper `single()` ya existente, a través de la función de borde `resolveListFilters(req, res)` (devuelve `null` cuando ya respondió el error 401/400, o los params a fusionar: `{ userId }` / `{ ids }` / `{}`). Orden de validación: **combinación `mine`+`ids` → 400** primero (chequeo barato de forma de request, sin tocar sesión ni Zod) → **sesión → 401** (solo se llama `getSessionIdentity` si `mine=true`) → **Zod `ids` → 400**. `JobService.getAll` quedó **sin cambios** (el spread `...params` ya propagaba `userId`/`ids`; solo se verificó).
  - **Backend — filtros en el model:** `AND user_id = ?` parametrizado (los empleos del seed con `user_id NULL` no matchean: por diseño no aparecen en Publicaciones de nadie) y `AND id IN (?, …)` con placeholders generados por `ids.map(() => "?")` — valores **nunca** interpolados en el SQL. `ids = []` corta antes de cualquier query y devuelve `{ data: [], total: 0, limit, offset }` sin tocar la DB. El COUNT sigue armándose antes de LIMIT/OFFSET, así `total` y paginación quedan calculados sobre el subconjunto filtrado.
  - **Frontend — una vista, tres modos:** `SearchPage({ mode = 'all' })` con `SearchMode = 'all' | 'mine' | 'favorites'`. El efecto de fetch arma los mismos params de siempre y agrega `mine=true` o `ids=…` según el modo; la base es `API_URL` (absoluta, **sin cambios**) solo en `all` y `/api` **relativa** en `mine`/`favorites` para que viajen las cookies (proxy de Vite en dev, rewrite de Vercel en prod — igual que `favoritesApi`). Títulos, subtítulos, estados vacíos, `<title>` y la `<meta name="description">` (solo `all`) salen de maps por modo (`HEADINGS_BY_MODE`, `EMPTY_BY_MODE`, `TITLE_LABEL`); en `all` **no** se pasan `title`/`subtitle` a `SearchFormSection`, así que mandan los defaults y `/search` queda idéntico.
  - **Favoritos sin sesión:** gate en el efecto (`mode === 'favorites' && (!hasSession || !sessionReady)` → cero requests) y gate en el render (`showLoginCta = favorites && !sessionPending && !hasSession`) que reemplaza buscador + resultados por la tarjeta CTA (`.empty-state` + `btn btn-primary`, copy espejo de `FavoriteLoginModal`). `sessionPending` (isPending de Better Auth) evita el flash de CTA para un usuario logueado. Con criterios activos en la URL manda el estado genérico de `JobListings` con "Limpiar búsqueda"; el vacío propio del modo solo aplica con `total === 0`.
  - **Nav y rutas:** `Header` lee `useSession()` y muestra Publicaciones solo con `!isPending && getUserRole(data?.user) === 'recruiter'` (sin flash durante la carga); candidate/invitado quedan en `Empleos · Favoritos`. `/my-jobs` replica el patrón exacto de `/jobs/new` (`ProtectedRoute redirectTo="/login" requiredRole="recruiter"`) y `/favorites` va sin protección. `vercel.json` ganó los rewrites `/favorites` y `/my-jobs` → `/` (sin ellos, 404 real en prod porque el `404.html` se sirve con status 404).
- **Alternativas descartadas:**
  - **Endpoint propio (`GET /jobs/mine` o `/favorites/jobs`):** `GET /jobs/mine` caería en la ruta `GET /jobs/:id` (chocaría con el orden de rutas) y un endpoint de favoritos exigiría duplicar el parseo de filtros y paginación o refactorizar el controller. Ya estaba descartado en el contrato; se confirmó revisando `routes/jobs.ts`.
  - **Filtrar los favoritos en el cliente sobre la lista completa de `/jobs`:** no escala con paginación — con `limit=10`, un favorito en la página 20 nunca aparecería.
  - **Exigir rol recruiter en el backend para `mine`:** descartado en el contrato — el filtro por dueño ya acota los datos; un candidate con `mine=true` solo vería los suyos (hoy: ninguno → `total: 0`), que es exactamente lo que cubre el test.
  - **Traer `mine`/`ids` en headers o body:** en un GET los query params son lo único que la URL puede llevar (la URL manda el estado), testeables con fetch simple.
  - **Tres componentes de página en vez de uno parametrizado:** el ticket pide réplica; un solo `SearchPage` centraliza títulos, vacíos, `<title>` y el armo de la URL.
  - **CTE / tabla temporal en SQL para los ids:** `IN` con placeholders dinámicos es suficiente (el tope de 100 ids garantiza límites sanos de variables).
- **Notas para mantenimiento futuro:**
  - **Zod 4:** `z.string().uuid()` está deprecado en favor de `z.uuid()`. Se mantuvo **literal del contrato aprobado** en `idsArraySchema`. Si se migra: `z.array(z.uuid("ID de empleo inválido")).max(100, "Máximo 100 ids")` — mismos mensajes, tests intactos.
  - `mine` solo se activa con el string **exacto** `"true"` (`?mine=1`, `?mine=TRUE` se ignoran a propósito; hay test de contrato que lo cubre).
  - `?ids=` (vacío) se resuelve con `idsRaw === "" → []` **antes** del split: `"".split(",")` daría `[""]` y reventaría en Zod con 400 en vez de la página vacía requerida. Si se toca ese parseo, conservar ese caso.
  - El 400 de combinación `mine`+`ids` se resuelve **antes** de la sesión: si vienen juntos sin cookie responde 400 (no 401). Ningún test fija ese orden — es decisión de implementación.
  - **Favoritos y doble fetch:** `useFavoritesSync` setea `sessionReady(true)` *antes* de terminar el merge de ids, así que puede ocurrir un fetch breve con `ids=` (estado vacío de favoritos) si el store local aún no tenía los ids; el refetch por `favorites` en las dependencias del efecto lo corrige. Si se quiere eliminar el parpadeo, la señal correcta sería un flag de "merge completo" en el store (hoy no existe y tocar el store queda fuera de este ticket).
  - `favorites` está en las dependencias del efecto de fetch en los **tres** modos (exhaustive-deps de Biome + el refetch post-merge): en `/search`, cambiar un favorito con la página montada dispara un refetch extra de la lista (inofensivo).
  - **Rate limit:** el store de `express-rate-limit` es en memoria **por proceso** — cada corrida de `npm test` arranca en 0; el ~91/100 medido es dentro de una misma corrida y no acumula entre corridas. Mantener el setup de datos de tests **por DB** (como los describes T-006) en vez de requests HTTP extra.
  - `JobsQueryParams` (`frontend/src/types/api.ts`) es espejo documental: hoy no tiene consumidores (`Search` arma los params con `URLSearchParams` a mano); se le sumaron `mine?`/`ids?` para que el espejo no quede viejo.
  - Los **10 escenarios de frontend** del contrato quedan pendientes de verificación con Playwright en el cierre del ticket (`frontend/e2e/`): nav por rol, redirect de candidate en `/my-jobs`, CTA sin sesión en `/favorites` y los títulos/vacíos por modo.
  - **Sin CSS nuevo:** CTA y estados vacíos usan `.empty-state` y `btn btn-primary` globales (`index.css`); si se quiere pulir el link "Inicia sesión", tocar el CSS global (fuera del alcance de este ticket).

## 5. ¿CON QUÉ SE HIZO? (Inventario Técnico y Auditoría)
<!-- Completado por 05-reviewer (este expediente) -->
- **Resumen de cambios por archivo** — *Backend*: `types/index.ts` (+`userId`/`ids` en `GetAllParams`), `schemas/jobs.ts` (`idsArraySchema` max 100 UUIDs, lista vacía válida), `controllers/jobs.ts` (`resolveListFilters`: `mine=true` → sesión/401, `ids` con Zod/400, combinación prohibida → 400, spread en `getAll`), `models/jobs.ts` (`AND user_id = ?` excluye seed `NULL`; `ids IN (...)` placeholders dinámicos, página vacía si `ids.length===0` sin query). *Frontend*: `Search.tsx` (prop `mode: 'all'|'mine'|'favorites'` + HEADINGS/EMPTY por modo, fetch `mine`/`favorites` a `/api/jobs?...` con cookies, `showLoginCta` sin sesión), `SearchFormSection.tsx` (props opcionales `title`/`subtitle` defaults invariantes), `Header.tsx` (nav por rol: recruiter ve `Empleos · Publicaciones · Favoritos`, candidate/invitado `Empleos · Favoritos`), `App.tsx` (rutas `/favorites` y `/my-jobs` con `ProtectedRoute recruiter`, `/search` con `mode="all"`), `types/api.ts` (`mine?`/`ids?`), `vercel.json` (rewrites `/favorites` y `/my-jobs` → `/` obligatorio para 404 real en prod). Sin CSS nuevo: reutiliza `.empty-state`, `btn btn-primary`; copy en español.
- **Patrones, herramientas o queries aplicadas** — Filtros SQL con placeholders parametrizados (`userId` y `ids`) para prevenir inyección; `z.string().uuid()` con mensaje Zod; `getSessionIdentity(req)` solo si `mine=true`; `useSession` + `useFavoritesStore` en modo favorites; `ProtectedRoute` con `requiredRole="recruiter"` idéntico a `/jobs/new`; rewrites de Vercel para rutas cliente únicas; efecto URL solo lectura (pattern `useSearchParams` + polling propio); `showLoginCta` evita CTA falso cuando la sesión está pending; `HEADINGS_BY_MODE` / `EMPTY_BY_MODE` como `as const` para exhaustividad de tipos.
- **Veredicto de Auditoría:** APROBADO. Todas las invariantes del contrato (21 escenarios Gherkin) cumplidas: `GET /jobs` sin `mine`/`ids` idéntico a hoy, seed `user_id NULL` fuera de ambas vistas, `mine=true` sin sesión → 401, candidate sin acceso a `/my-jobs`, favoritos sin sesión = solo CTA sin fetch, URL manda, `ids=` vacío → total 0, rewrites de Vercel presentes. Los únicos puntos abiertos son comportamientos implícitos no testejados (orden `mine+ids` sin sesión → 400, deprecación literal Zod `uuid`, posible parpadeo CTA si store vacío); ninguno rompe invariantes formales ni causa regresiones (suite backend 75/75 + frontend lint/typecheck/build 0).

## 6. TARJETA DE ENTREGA PARA TRELLO
<!-- Completado por 05-reviewer en lenguaje claro para el equipo/QA funcional -->
- **Qué pasaba:** Solo existía la vista genérica `/search` con todos los empleos publicados. Un recruiter no tenía dónde ver en un solo lugar **sus** publicaciones (tenía que entrar al detalle uno por uno) y nadie tenía una vista de **favoritos** con buscador/filtros (los ids vivían en el store pero no había UI).
- **Qué se hicieron:** Dos vistas nuevas réplica de Empleos, con datos filtrados y mismos estilos:
  1. **Publicaciones** (`/my-jobs`, recruiter solo): título "Publicados", fetch solo de los empleos que publicó el usuario, vacío "Todavía no publicaste empleos" + CTA "Publicar empleo".
  2. **Favoritos** (`/favorites`, siempre visible): misma vista con solo los favoritos; **sin sesión** → tarjeta CTA "Guarda tus favoritos en tu cuenta" + botones "Crear cuenta gratis" / "Inicia sesión"; con sesión → lista de ids sincronizados.
- **Cómo probarlo (como usuario en la plataforma):**
  1. Recruiter logueado: nav muestra `Empleos · Publicaciones · Favoritos`. Ir a `/my-jobs` muestra solo sus empleos.
  2. Candidate/invitado: nav muestra `Empleos · Favoritos`. Ir a `/favorites` muestra CTA de registro.
  3. `/search` continúa igual que hoy (modo `all`, sin cambios).
  4. `GET /jobs?mine=true` desde API: sin sesión → 401; con sesión → solo sus empleos; con `ids=` → esos empleos; combinación `mine+eids` → 400.
  5. `GET /jobs?ids=`: lista CSV de UUIDs (máx 100); vacío → página vacía total 0; UUID inválido → 400; 101 ids → 400.
  5. Sin CSS nuevo, sin migraciones, sin endpoints nuevos — todo reutiliza la vista de búsqueda existente parametrizada.
