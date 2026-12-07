# TICKET: T-007 - Publicar empleo: selects con búsqueda, chips e ítems

## Tipo
FEATURE

## Origen
- [x] Historia de Usuario (Formato: *Como [rol] quiero [acción] para [beneficio]*)
  - Como recruiter quiero completar el formulario de publicación con un selector de ubicación con búsqueda (todos los países), tecnologías en chips con autocompletado, y responsabilidades/requisitos como lista de ítems, para publicar más rápido y con datos consistentes con la plataforma.

## Descripción (Libre)
Aprobado por Santiago (2026-12-05) — enfoque acordado:

1. **Países → DB + seed**: dataset ISO3166 (~195 países, **en español**) commiteado como `backend/db/countries.json`; el seed crea la tabla `countries` (idempotente, patrón jobs); endpoint `GET /jobs/countries` devuelve la lista alfabética. **Sin API externa en runtime.** El filtro de ubicación de `/search` sigue como hoy (solo ubicaciones con empleos).
2. **Un componente para todos los seleccionables**: `FilterSelect` gana modo `searchable` (input que filtra al escribir, estilo YouTube, panel siempre hacia abajo). Adoptado por Ubicación (países), Nivel y Modalidad en `JobFormPage` → **cero `<select>` nativos en la plataforma**. Los filtros de `/search` siguen igual (mismo componente).
3. **`TagInput` (chips) para tecnologías**: Enter agrega chip, cruz/Backspace borra, sugerencias filtradas desde `GET /jobs/options` (misma lógica que los filtros), sin repetidos, normalizado a minúsculas.
4. **`ItemInput` (filas) para responsabilidades y requisitos**: escribo, Enter, se inserta el ítem; cada ítem con ✕ para borrar. Reemplaza los textareas con coma-separados.
5. **Fix modalidad**: `Detail.tsx` muestra "Presencial" para `híbrido` → debe mostrar "Híbrido".
6. **Fix viñetas**: `Detail.tsx` debe normalizar los ítems de responsabilidades/requisitos y renderizarlos siempre como lista con viñetas (el seed guarda ítems con `- ` y el form los guarda sin `- `; hoy se ve distinto según el origen).
7. Edición (`/jobs/:jobId/edit`): precarga directa de arrays en los componentes (eliminar `toText`/`toList` de estos campos).

## Contexto Adicional (Opcional)
- Pantalla/URL afectada: `/jobs/new`, `/jobs/:jobId/edit`, `/jobs/:jobId` (Detail), backend seed + `GET /jobs/*`.
- Prioridad percibida: pulido de UX del formulario de publicación.
- Archivos clave: `frontend/src/pages/JobFormPage.tsx`, `frontend/src/components/FilterSelect.tsx` (existente), `frontend/src/pages/Detail.tsx`, `backend/db/seed.ts`, `backend/routes/jobs.ts`, `backend/models/jobs.ts` (`options`).
