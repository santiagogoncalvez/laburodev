# Cambio simétrico de rol (candidato ↔ reclutador)

> **Estado (2026-12-04): APLICADO y VERIFICADO.** Cambios en `ProfilePage.tsx`/`.module.css`, `Detail.tsx`, `UserMenu.tsx`, `index.css`, `app.test.js` (+1 test) y docs (`AGENTS.md`, `DESIGN-SYSTEM.md`). Verificado con Playwright (16/16: selector simétrico, menú con rol en español, aviso al bajar, detalle sin acciones al ser candidate y con acciones al ser recruiter, registro default candidate) + lint/typecheck/build en 0 + backend **64/64**. Pendiente: commit cuando Santiago lo autorice.

## Contexto

Hoy el rol solo sube: desde el Perfil, "Quiero publicar empleos" pasa de candidate a recruiter y **no hay vuelta** — quien baja queda sin poder administrar sus empleos. Además la UI muestra "Rol: Candidate/Recruiter" en inglés y el rol vive en dos controles distintos (fila de info + botón de upgrade). Se unifica en **un selector Candidato/Reclutador en el Perfil** (estilo Workana/Fiverr: el usuario oscila libremente entre los dos roles desde su cuenta), con etiquetas en español (por dentro siguen siendo los valores `candidate`/`recruiter` de la DB).

**Backend: sin cambios de comportamiento** — `update-user` de Better Auth ya persiste `role` en ambos sentidos (validado por el `transform` del T-005). Solo se agrega 1 test que cubra el bajón.

## Qué hay que cambiar

**Archivo: `frontend/src/pages/ProfilePage.tsx`**

1. Quitar la infoItem "Rol" del grid (queda Nombre, Email, Favoritos) y el botón "Quiero publicar empleos".
2. Nueva sección **"Rol"** con selector de dos opciones (mismo patrón de tarjetas del registro): **Candidato** / **Reclutador**, con iconos lucide (`User`/`Briefcase`), `aria-pressed`, borde transparente → acento al activo e icono `Check`.
3. `handleRoleChange(role: UserRole)`: no-op si es el rol actual; `authClient.updateUser({ name, role })` (misma construcción por variable que hoy) + `authClient.getSession()` para refrescar menú y permisos al instante. Estados: mientras procesa, deshabilita las opciones; error → mensaje `role="alert"` (el `roleError` existente, movido a esta sección).
4. **Aviso al bajar** (aprobado por Santiago): si el rol anterior era `recruiter` y el nuevo es `candidate` → mensaje `role="status"`: *"Tus empleos publicados quedan guardados; volvé a Reclutador para administrarlos."* Se limpia al volver a cambiar.

**Archivo: `frontend/src/pages/Detail.tsx`**

5. `DetailOwnerActions`: las acciones Editar/Eliminar solo si el usuario es **dueño Y recruiter** (`getUserRole(session?.user) === 'recruiter'`). Si el dueño bajó a candidate no ve los botones (evita rebotar en `/edit` por el `requiredRole`); los vuelve a ver al ser recruiter. Comentario actualizado explicándolo.

**Archivo: `frontend/src/components/UserMenu.tsx` + `frontend/src/index.css`**

6. En el panel del menú de cuenta, línea en solo lectura arriba de los items: `Rol: Candidato` / `Rol: Reclutador` (español). Estilo `.user-menu-role` en `index.css` (texto tenue `--text-2`, `--fs-small`, sin interacción).

**Archivo: `backend/app.test.js`**

7. Test nuevo en el describe "Perfil": **update-user puede volver a candidate** — asegura estado recruiter (idempotente), baja a candidate, `get-session` devuelve `role: candidate` y `POST /jobs` responde **403** de rol. Deja al usuario de test en candidate (corridas idempotentes). Total: **64 tests**.

**Documentación**

8. `AGENTS.md`: actualizar la frase *"subida de ida vía update-user, sin downgrade"* → rol simétrico desde el Perfil, con el efecto sobre los empleos publicados.
9. `DESIGN-SYSTEM.md`: extender el bullet de tarjetas de rol (mismo patrón aplicado en el Perfil).
10. Este plan con su estado de verificación al cierre.

## Qué NO hacer

- **No tocar el comportamiento del backend** (`auth.ts`, `session.ts`, servicios, controllers): `update-user` ya funciona en ambos sentidos.
- **No tocar** `ProtectedRoute`, `Register.tsx`, `App.tsx`, rutas ni `UserMenu` más allá de la línea de rol.
- **No crear** la página "Mis empleos" (feature aparte, fuera de alcance).
- **No usar** `role` como nombre de prop en componentes propios (Biome ARIA); sin `any`; sin dependencias nuevas; copy en español; sin `—` largos.

## Casos borde

- **Cambio al mismo rol**: no-op, sin llamada al server.
- **Error de red en `updateUser`**: mensaje de error; el rol no cambió y no se refresca la sesión.
- **Dueño candidate en el detalle**: sin acciones; al volver a recruiter reaparecen.
- **Empleos del seed** (sin dueño): nadie los ve como propios, sin cambios.
- **Test**: termina en candidate; volver a correr la suite completa es idempotente.

## Cómo verificar

1. `npm run lint` y `npm run typecheck` (frontend) en 0; `npm run build` en 0; backend `NODE_ENV=test npm test -- --test-skip-pattern="AI"` → **64/64**.
2. Playwright local (one-off, se borra tras correr):
   - Perfil: sin fila "Rol", sin botón "Quiero publicar empleos"; selector presente con el rol actual activo.
   - Cambiar a **Reclutador** → menú muestra `Rol: Reclutador` y aparece "Publicar empleo".
   - Publicar un empleo; volver al Perfil y bajar a **Candidate** → aviso visible; menú muestra `Rol: Candidato` sin "Publicar empleo".
   - Detalle del empleo propio como candidate → **sin** Editar/Eliminar.
   - Subir a recruiter → en el detalle reaparecen las acciones; borrar el empleo de prueba.
3. Regresión rápida: registro con tarjetas sigue funcionando.
4. Manual en preview después del deploy.
