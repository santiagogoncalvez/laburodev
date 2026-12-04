# ESTADO ACTUAL DEL SISTEMA

- **Ticket Activo:** T-006 (`tickets/todo/T-006-vistas-publicaciones-y-favoritos.md`) — Vistas propias Publicaciones (recruiter) y Favoritos — **EN EJECUCIÓN (contrato APROBADO; 03-tester escribiendo tests RED)**
- **Piloto SDD:** CERRADO y mergeado a `development` (`9f11172`)
- **T-004:** CERRADO y pusheado (`c4d42aa`). CI verde; preview OK.
- **T-005:** CERRADO y pusheado (`8cb7748`). Pipeline SDD completo (coordinador → arquitecto → tester RED → implementador GREEN → anti-sesgo → reviewer APROBADO). CI verde (incluye `db:migrate:dev` con la columna `role` en Turso dev). Verificación manual local y en preview OK: registro con casilla, candidate recibe 403 con mensaje claro, upgrade a recruiter vía `update-user`, recruiter publica (201) y borra (204).
- **Cambios directos `planes/` (todos verificados y pusheados):** `guard-edit-ownership` (`cb05b0a`), `role-switch` selector simétrico de rol (`6de3a9e` + docs `f103deb`… ver log), `profile-minimal` + `menu-identity` (`4124eab`), `cards-unified` ancho estable 28rem + estilo único de vistas (`bf662b9`). Ticket de propuestas T-006 (`cb85021`).
- **Fase Actual:** CERRADO — T-006 APROBADO (contrato, 75/75 tests verdes, lint/typecheck/build 0, reviewer APROBADO). Pipeline SDD completo (coordinador → arquitecto → tester RED → implementador GREEN → anti-sesgo reviewer). **Commit pendiente de Santiago** (`development` rama; `main` intocable).
- **Pendiente recordar:** secrets de GitHub (`TURSO_DATABASE_URL_DEV/_PROD`, `TURSO_AUTH_TOKEN_DEV/_PROD`) — el CI pasó el paso migrate, así que los de dev cargan OK; verificar los de prod antes del merge a `main`.

## Última Acción Registrada
Contrato de T-006 aprobado por Santiago en la pausa del flujo. Sección 2 del expediente completa (21 escenarios Gherkin, `GET /jobs?mine=true` + `GET /jobs?ids=csv`, rewrites de Vercel obligatorios). Iniciado el paso 3: 03-tester escribiendo los tests RED.
