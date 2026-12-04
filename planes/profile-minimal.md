# Perfil minimalista (quitar redundancias)

> **Estado (2026-12-04): APLICADO y VERIFICADO.** Cambios en `ProfilePage.tsx`/`.module.css`, `UserMenu.tsx`, `index.css`. Verificado con Playwright (17/18 checks; la única falla fue un selector de test que confundió el `<header>` global con el del perfil, descartada con chequeo específico: 0 avatares y 0 h1 en `/profile`) + lint/typecheck/build en 0. Tipografía confirmada: label y valor en 14px, valor en peso 400, sin gap entre ambos; menú de cuenta muestra nombre, email y rol. Pendiente: commit cuando Santiago lo autorice.

## Contexto

El header del perfil repite nombre y email que ya aparecen en la sección "Cuenta", y muestra un avatar sin funcionalidad de subida (no hay backend de imágenes: está "porque sí"). Además los valores están en 16px y con espaciado entre etiqueta y valor. Se limpia todo eso; el nombre y el email **se mudan al menú de cuenta del header** (el popup con "Cuenta" y "Cerrar sesión"), donde sí aportan contexto.

## Qué hay que cambiar

**Archivo: `frontend/src/pages/ProfilePage.tsx`**

1. Eliminar todo el bloque header (avatar `<User/>`, nombre y email). Queda directo el `<title>` + contenedor con las secciones.
2. Quitar del grid "Cuenta" el item **Favoritos** (quedan solo "Nombre completo" y "Email") y la variable `numberOfFavorites` (queda sin uso). `clearFavorites` se queda (lo usa Cerrar Sesión).

**Archivo: `frontend/src/pages/ProfilePage.module.css`**

3. Borrar los estilos sin uso tras el punto 1: `.header`, `.avatar`, `.avatar svg`, `.name`, `.email`.
4. `.infoItem`: quitar el `gap` (la etiqueta queda pegada al valor).
5. `.infoValue`: `font-size: var(--fs-small)` (14px, igual que la etiqueta) + `font-weight: 400` explícito. `.infoLabel` ya es `--fs-small`/400, no se toca. Los títulos de sección (Cuenta, Rol) mantienen peso 500.

**Archivo: `frontend/src/components/UserMenu.tsx`**

6. En el panel del menú, arriba de la línea "Rol: …": nombre y email de la sesión en solo lectura.

**Archivo: `frontend/src/index.css`**

7. Estilos `.user-menu-name` (fs-small, peso 500, `overflow-wrap` para textos largos) y `.user-menu-email` (fs-small, `--text-2`, `overflow-wrap`).

## Qué NO hacer

- No tocar backend, rutas, `ProtectedRoute`, `Register.tsx`, `Detail.tsx` ni el selector de rol del Perfil.
- No agregar subida de imagen de perfil (queda para cuando haya backend de archivos).
- Sin dependencias nuevas, sin `any`, copy en español.

## Casos borde

- Nombre o email largos: hacen wrap dentro del panel del menú (no lo desbordan).
- El menú de cuenta con sesión sigue mostrando "Rol: …", "Publicar empleo" (recruiter), "Cuenta" y "Cerrar sesión" — sin cambios en ese orden más allá de agregar el bloque arriba.

## Cómo verificar

1. `npm run lint` y `npm run typecheck` (frontend) en 0; `npm run build` en 0. Backend sin cambios: 64/64.
2. Playwright local (one-off, se borra):
   - `/profile` sin avatar, sin nombre ni email en la parte superior y sin item "Favoritos"; solo "Nombre completo" y "Email".
   - Label y valor de ambos items en 14px y sin separación (mismo alto de línea pegados).
   - Menú de cuenta: muestra nombre, email y "Rol: …"; "Publicar empleo" sigue apareciendo solo para recruiter.
   - Regresión: el selector de rol Candidato/Reclutador sigue funcionando.
