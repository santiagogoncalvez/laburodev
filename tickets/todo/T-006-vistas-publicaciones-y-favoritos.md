# TICKET: T-006 - Vistas propias: Publicaciones y Favoritos

## Tipo
FEATURE

## Origen
- [x] Request no técnico de Santiago (2026-12-04): dos propuestas nuevas para "dejarlas sentadas" — sección **Publicaciones** (solo recruiter) y sección **Favoritos** (para todos) — pendientes de procesar.

## Descripción (Libre)

Dos vistas nuevas que son réplica de la vista de empleos (`/search`: mismo buscador, mismos filtros, mismos estilos) pero con el fetch de datos filtrado. Pedido literal de Santiago: *"sea una réplica de empleos pero que el fetch que haga de data, en vez de todos los empleos publicados, sean solo los empleos que publicó este usuario"*.

### 1. Publicaciones (solo recruiter)
- Mismo layout que Empleos pero el título dice **"Publicados"** (en vez de "Encontrá tu próximo trabajo") y la data son **solo los empleos que publicó este usuario**.
- Estado vacío: "Todavía no publicaste empleos" + CTA a `/jobs/new`.
- Ruta protegida (`requiredRole: recruiter`) y link en la nav visible solo para recruiter.
- Definir en auditoría: ¿acciones editar/borrar en las cards (hoy solo están en el detalle, dueño + recruiter)?

### 2. Favoritos
- Mismo buscador, mismos filtros, mismos estilos — pero **solo los empleos marcados como favorito**. Hoy no existe ningún lugar para ver solo los favoritos.
- Link **siempre visible**; sin sesión, la vista misma muestra una tarjeta CTA para registrarse / iniciar sesión (*"si no estoy registrado me muestre algo para mandarme a registrar"*).
- Datos: el store de favoritos ya tiene los ids (sincronizados con el server al haber sesión). Definir en auditoría: ¿filtro en el frontend contra `/jobs` o endpoint propio (`GET /jobs?ids=...` / favoritos join)?

### Recomendación de ubicación (⚠️ pendiente de aprobación de Santiago)
**Link en la nav del header, al lado de "Empleos"** (hoy la nav tiene solo ese link):
- **Favoritos**: link siempre visible; si no hay sesión, la vista muestra el CTA (como pidió).
- **Publicaciones**: link visible solo para recruiter.
- Para recruiter quedaría: `Empleos · Publicaciones · Favoritos`.
- **Por qué no en el panel de cuenta**: el panel es para acciones de cuenta (Cuenta, Rol, Publicar empleo, Cerrar sesión), no para vistas de datos; y el requisito de favoritos es que "esté siempre" — el nav es lo único siempre visible. Además es coherente: Empleos y Favoritos son destinos de la misma familia.

### Implementación sugerida (orientativa, la define el Coordinador)
- Parametrizar `SearchPage` (modo `all | mine | favorites`: título, fetch y estado vacío según modo) en vez de copiar la vista tres veces — una sola vista, tres modos.
- Rutas propuestas: `/my-jobs` y `/favorites` (a confirmar).
- Backend: `GET /jobs?mine=true` con sesión válida (filtra `user_id`) + tests. Sin cambios al comportamiento actual de `GET /jobs`.

## Contexto Adicional
- Pantalla/URL afectada: nav del header (`Header.tsx`), `SearchPage` (parametrizable), nuevas rutas, `GET /jobs` en backend.
- Usuario reportante: Santiago.
- Prioridad: sin fecha — se procesa cuando Santiago lo pida (flujo SDD: revisar/aprobar contrato en `memory/` antes de build).
- Relacionado: `planes/role-switch.md` (acciones de dueño en Detail solo si dueño + recruiter), T-005 (roles), Favoritos actuales (zustand + `/api/favorites`).
