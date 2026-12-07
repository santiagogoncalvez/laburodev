# Home: copy honesto, últimos empleos y CTA de publicación

## Contexto

La Home no muestra ningún empleo y su copy promete features que no existen ("calculadora de salarios", "miles de empleos de todo el mundo", "la comunidad"). Además: el buscador tiene `required` y no deja ir a `/search` sin texto (el handler ya lo soporta), el Header no tiene CTA de publicación, el Footer es solo copyright y las `JobCard` muestran "Presencial" cuando la modalidad es `hibrido` (el fix de T-007 fue solo en `Detail`).

## Qué hay que cambiar

### Backend — `?sort=recent` para los últimos empleos

- `backend/types/index.ts`: sumar `sort?: "recent"` a `GetAllParams` (con comentario).
- `backend/controllers/jobs.ts` (`getAll`): leer `sort` con `single()` y pasar `sort: sortRaw === "recent" ? "recent" : undefined`. Mismo criterio exacto que `mine`: cualquier otro valor se ignora (200), sin 400.
- `backend/models/jobs.ts` (`getAll`): si `sort === "recent"` → `sql += " ORDER BY created_at DESC, rowid DESC"` antes del `LIMIT/OFFSET` (el `rowid DESC` desempata: los empleos del seed comparten `created_at`).
- `backend/app.test.js`: describe final `GET /jobs?sort=recent (Home últimos)`:
  - `before()`: crea un empleo con `ownerHeaders`.
  - `test`: `GET /jobs?limit=1&sort=recent` devuelve ese empleo primero.
  - `test`: `GET /jobs?limit=1&sort=bogus` responde 200 (valor desconocido ignorado).
  - `after()`: DELETE del empleo creado.

### Frontend — Home (`frontend/src/pages/Home.tsx` + `Home.module.css`)

1. Hero: subtítulo honesto → **"Ofertas de empleos para desarrolladores con filtros por tecnología, ubicación y nivel."** (los filtros reales de `/search`) y **quitar `required`** del input (con texto vacío → `/search`, como el handler ya prevé).
2. Nueva sección **"Últimos empleos"** (entre el hero y "¿Por qué?"):
   - fila `.section-head`: `h2` + `Link` "Ver todos" (`btn btn-ghost btn-sm`) → `/search`.
   - fetch `GET ${API_URL}/jobs?limit=3&sort=recent` en `useEffect([])` con `AbortController`.
   - estados: cargando → 3 `JobCardSkeleton`; vacío → `.empty-state` con "Todavía no hay empleos publicados." + botón "Publicar empleo" (solo sin sesión o recruiter); con datos → `JobListings`.
3. "¿Por qué laburoDev?" — reescribir las 3 filas con features reales y quitar el párrafo genérico del header:
   - **"Buscá por lo que importa"** — "Filtrá por tecnología, ubicación y nivel hasta encontrar la oferta que va con vos."
   - **"Resumen con IA en cada oferta"** — "Generá un resumen con IA de cualquier empleo y enterate en segundos de qué se trata."
   - **"Publicá y gestioná tus ofertas"** — "Los reclutadores publican, editan y controlan sus empleos desde un solo lugar."
4. Nueva sección de cierre: `h2` "¿Contratás?" + p "Publicá tu oferta y llegá a desarrolladores que están buscando trabajo." + botón primario "Publicar empleo" → `/jobs/new`.
5. CSS: `.section-head` (flex space-between + `h2` sin margin-bottom) y margen superior para el contenido hermano de la fila.

### Header (`frontend/src/components/Header.tsx`)

- Botón "Publicar empleo" (`Link` con `btn btn-primary btn-sm`, → `/jobs/new`) dentro de `.header-actions`, visible solo con `!isPending && (!data || getUserRole(data?.user) === 'recruiter')` (mismo patrón anti-flash que `showMyJobs`).

### Fix modalidad compartido (Detail + JobCard)

- Crear `frontend/src/constants/modality.ts` (patrón de `levels.ts` / `technologies.ts`): `formatModality(modality?)` con `MODALITY_LABELS` (`remoto` / `presencial` / `hibrido`); desconocido → valor tal cual; vacío → `''`.
- `Detail.tsx`: eliminar el `MODALITY_LABELS` local y usar `formatModality(...)`.
- `JobCard.tsx`: usar `formatModality(job.data?.modality)` en vez de `'Remoto' : 'Presencial'` (fix híbrido); el ítem de modalidad se renderiza solo si hay label.

## Qué NO hacer

- No tocar `/search`, `/my-jobs` ni la lógica de filtros de búsqueda.
- No agregar animaciones de fondo, transiciones ni efectos decorativos.
- No crear sección de contacto con datos inventados (si hay email real, se agrega aparte).
- No cambiar el orden default de `GET /jobs` (el orden nuevo aplica solo con `?sort=recent`).
- No hacer `git commit` / `git push` (solo Santiago).
- No agregar dependencias nuevas.

## Casos borde

- Sesión pendiente en el Header: no se muestra el CTA (evita flash).
- Candidato logueado: no ve "Publicar empleo" en el Header ni en el estado vacío de últimos empleos.
- Fetch de los últimos empleos fallido → se trata como lista vacía (la Home no se rompe).
- `sort` con cualquier valor distinto de `recent` → se ignora (200), igual que `mine`.
- Empleos del seed comparten `created_at` → `rowid DESC` desempata por orden de inserción.
- Sin empleos publicados → estado vacío diseñado (nunca una lista en blanco).

## Cómo verificar

1. Backend: `$env:NODE_ENV='test'; npm.cmd test -- --test-skip-pattern="AI"` desde `backend/` → verde (85 + 2 nuevos).
2. Frontend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` desde `frontend/` → 0 errores.
3. Con dev servers (:3000 / :5173):
   - Home muestra 3 tarjetas de "Últimos empleos" (o el estado vacío); "Ver todos" lleva a `/search`.
   - Buscador vacío → "Buscar" lleva a `/search` sin bloqueo.
   - Header: "Publicar empleo" visible sin sesión; oculto con sesión `candidate`.
   - Una tarjeta `hibrido` muestra "Híbrido" (no "Presencial").
   - Sección "¿Contratás?" navega a `/jobs/new`.
4. `curl "http://localhost:3000/jobs?limit=3&sort=recent"` devuelve los más recientes primero.
