# Identidad en el menú de cuenta (nombre + rol, panel más ancho)

> **Estado (2026-12-04): APLICADO y VERIFICADO.** Cambios en `UserMenu.tsx` + `index.css` (panel 10rem → 13rem, email fuera, rol como subtítulo sin prefijo "Rol:", nombre con `nowrap + ellipsis` y tope de 15rem para garantizar una sola línea siempre). Verificado con Playwright (9/9: nombre + rol en una línea, sin email, ancho ≥ 13rem, Publicar empleo presente) + lint 0 / typecheck 0 / build 0. Pendiente: commit cuando Santiago lo autorice.

## Contexto

El popup del menú de cuenta muestra nombre, email y rol — y el email largo fuerza dos líneas en un panel chico (`min-width: 10rem`). El email no aporta acción en ese contexto (no cambia nunca y ya está en el Perfil). Se reemplaza por el **rol como subtítulo** del nombre y se ensancha el panel: identidad de una línea, después las acciones.

Queda:

```
Santiago Goncalvez
Reclutador            ← subtítulo tenue (sin prefijo "Rol:")
──────────
Publicar empleo       ← solo si recruiter
Cuenta
Cerrar sesión
```

## Qué hay que cambiar

**Archivo: `frontend/src/components/UserMenu.tsx`**

1. Quitar la línea de email del panel. La línea de rol pasa a ir justo debajo del nombre **sin el prefijo "Rol:"** (rol puro: `Candidato` / `Reclutador`).

**Archivo: `frontend/src/index.css`**

2. `.user-menu-panel`: `min-width` de `10rem` → `13rem` (todo en una línea sin cortes).
3. Borrar el estilo `.user-menu-email` (queda sin uso).
4. `.user-menu-role`: ahora es el subtítulo bajo el nombre — `color: var(--text-2)`, `font-size: var(--fs-small)`, peso normal, con `padding-bottom` que separa del primer item del menú.

## Qué NO hacer

- No tocar `ProfilePage`, `Detail`, backend, rutas ni el selector de rol.
- No quitar `overflow-wrap: anywhere` del nombre (red de seguridad para nombres muy largos).
- Sin dependencias; copy en español.

## Casos borde

- Nombre largo: con 13rem entra casi todo; si no, hace wrap sin desbordar el panel (el `overflow-wrap` queda).
- Sesión sin `name` (Better Auth lo deriva del email en el alta): se muestra lo que haya, igual que antes.

## Cómo verificar

1. `npm run lint` y `npm.run typecheck` en 0; `npm run build` en 0.
2. Playwright local (one-off, se borra): menú abierto muestra nombre + `Reclutador` debajo, **sin** email y **sin** "Rol:"; ancho del panel ≥ 13rem; nombre y rol en una sola línea (altura = una línea); "Publicar empleo" sigue presente para recruiter.
