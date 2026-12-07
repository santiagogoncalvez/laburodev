# ESTADO ACTUAL DEL SISTEMA

- **Ticket Activo:** T-007 (`tickets/todo/T-007-publicar-empleo-seleccionables-chips-items.md`) — Publicar empleo: selects con búsqueda, chips e ítems — **CERRADO y pusheado (`519fc92` en `development`, con los cambios previos de T-006 incluidos). Reviewer APROBADO CON OBSERVACIONES. CI/preview del push pendiente de verificar**
- **Piloto SDD:** CERRADO y mergeado a `development` (`9f11172`)
- **T-004:** CERRADO y pusheado (`c4d42aa`). CI verde; preview OK.
- **T-005:** CERRADO y pusheado (`8cb7748`). Pipeline SDD completo (coordinador → arquitecto → tester RED → implementador GREEN → anti-sesgo → reviewer APROBADO). CI verde (incluye `db:migrate:dev` con la columna `role` en Turso dev). Verificación manual local y en preview OK: registro con casilla, candidate recibe 403 con mensaje claro, upgrade a recruiter vía `update-user`, recruiter publica (201) y borra (204).
- **T-006:** CERRADO y pusheado (`7212f2b` en `development`, con `bf662b9` y `cb85021`). Pipeline SDD completo + mejoras posteriores: fix del skeleton al togglear favoritos, rate limit general 300/15min, errores de API centralizados en español (`apiError.ts`, backend unificado en `{ message }`), botón "Restablecer" condicional, `FilterSelect` propio (panel siempre hacia abajo). **Main sin tocar; CI/preview del push pendiente de verificar.**
- **Cambios directos `planes/` (todos verificados y pusheados):** `guard-edit-ownership` (`cb05b0a`), `role-switch` selector simétrico de rol (`6de3a9e`), `profile-minimal` + `menu-identity` (`4124eab`), `cards-unified` ancho estable 28rem (`bf662b9`).
- **Regla global nueva:** entornos de desarrollo SIEMPRE en background directo (sin `Start-Process`/ventanas) — en `AGENTS.md` global.
- **Fase Actual:** T-007 APROBADO — pipeline SDD completo (contrato → RED 10 → GREEN 85/85 → refinamiento UX aprobado 2026-12-07 → anti-sesgo → reviewer APROBADO CON OBSERVACIONES). lint/typecheck/build 0, smoke Playwright 40/40. **Pendiente: commit/push de Santiago en `development`** (mensaje sugerido en la Sección 5 del expediente; incluye los cambios previos de T-006 sin commitear — Restablecer + FilterSelect). **Tras el merge a `main`: correr `npm run db:seed:prod`** para poblar `countries` en producción.
- **Pendiente recordar:** secrets de GitHub (`TURSO_DATABASE_URL_DEV/_PROD`, `TURSO_AUTH_TOKEN_DEV/_PROD`) — el CI pasó el paso migrate, así que los de dev cargan OK; verificar los de prod antes del merge a `main`.

## Última Acción Registrada
T-007 CERRADO: commit `519fc92` pusheado a `origin/development` por orden de Santiago (incluye cambios previos de T-006 sin commitear). Reviewer: APROBADO CON OBSERVACIONES. Pendiente: verificar CI/preview del push; tras merge a `main`, correr `npm run db:seed:prod` para poblar countries en prod.
