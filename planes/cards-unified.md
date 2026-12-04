# Tarjetas de vista unificadas (Login / Registro / Perfil)

> **Estado (2026-12-04): APLICADO y VERIFICADO.** Capa compartida `.view-card`/`.view-title`/`.view-subtitle` en `index.css`; `Auth.module.css` y `ProfilePage.module.css` componen desde global; wrapper del perfil sin `margin: 0 auto` (fix del bug de fit-content); `<h1>Perfil</h1>` + subtítulo en la tarjeta; doc en `DESIGN-SYSTEM.md`. Verificado con Playwright **18/18** (ancho idéntico 448px en las 3 vistas, padding y título idénticos, ancho **448 → 448** con el aviso visible, selector de rol ida y vuelta, login de regresión) + lint 0 / typecheck 0 / build 0. Pendiente: commit cuando Santiago lo autorice.

## Contexto

Dos problemas relacionados:

1. **Bug del ancho variable en `/profile`**: el wrapper de la tarjeta usa `margin: 0 auto` como hijo de un flex column (`#root`), y **los márgenes auto en el eje cruzado anulan el stretch** → la tarjeta se dimensiona por contenido (`fit-content`). Cuando aparece el aviso/ error de rol (texto largo), su `max-content` ensancha la tarjeta y toda la vista cambia de ancho. Auth no tiene el bug porque `.card` tiene `width: 100%`.
2. **Anchos y estilos incoherentes**: auth = tarjeta de **28rem** con `width: 100%`; perfil = **44rem** sin `width: 100%`. Título de auth es `h1` en `fs-h1` (2rem/500); el perfil no tiene título de tarjeta (va directo a secciones `h3`). Se pide estilo tipo shadcn: **una capa compartida** que todas las vistas compongan, mismo ancho, mismos títulos/descripciones/espaciados.

**Referencia de ancho: 28rem** (el de Login/Registro, que es el correcto). El perfil pasa a 28rem; su `infoGrid` (auto-fit) baja a una columna dentro de ese ancho y se adapta solo.

## Qué hay que cambiar

**Archivo: `frontend/src/index.css`**

1. Nuevas **clases globales compartidas** (la "compatibilización" estilo shadcn):
   - `.view-card`: surface + card-shadow + r-lg + `padding: var(--space-6)` + `width: 100%` + `max-width: 28rem` + `margin-inline: auto`.
   - `.view-title`: `fs-h1` (2rem) + peso 500 + `margin-bottom: var(--space-2)`.
   - `.view-subtitle`: `--text-2` + `margin-bottom: var(--space-5)`.

**Archivo: `frontend/src/pages/Auth.module.css`**

2. `.card`, `.title`, `.subtitle` → `composes: view-card|view-title|view-subtitle from global`. **Los `.tsx` de Login/Register no se tocan.**

**Archivo: `frontend/src/pages/ProfilePage.module.css`**

3. `.container` (la tarjeta) → `composes: view-card from global` (se borran `max-width: 44rem` y todo lo duplicado).
4. Nuevo `.wrapper`: `width: 100%` + `padding: var(--space-6) var(--gutter)` (mismo padding que el contenedor de auth). **Sin `margin: 0 auto`** — ahí estaba el bug.
5. `.title` y `.subtitle` → componen desde global (mismos que auth).

**Archivo: `frontend/src/pages/ProfilePage.tsx`**

6. El div con `style` inline pasa a `<div className={styles.wrapper}>` (sin maxWidth ni margin auto).
7. Arriba de la tarjeta, el patrón title+subtitle de auth: `<h1>Perfil</h1>` + `<p class=view-subtitle>Gestioná tu cuenta y tu rol</p>`.

**Archivo: `frontend/DESIGN-SYSTEM.md`**

8. Documentar `.view-card` / `.view-title` / `.view-subtitle` como patrón compartido de las vistas.

## Qué NO hacer

- No tocar `Login.tsx` ni `Register.tsx` (solo composes en su CSS), ni su copy.
- No tocar `JobFormPage`, `Home`, `Search`, `Detail`, backend ni rutas.
- Sin dependencias nuevas; sin `any`; copy en español.

## Casos borde

- **Pantalla angosta** (< 28rem + gutter): `width: 100%` respira fluido, igual que auth (el responsive no cambia de comportamiento).
- **Aviso/error de rol**: envuelve dentro de la tarjeta; el ancho no se mueve (es el fix del bug).
- **Perfil a 28rem**: el grid de datos queda en una columna (auto-fit) y el selector de rol sigue en 2 columnas (`1fr 1fr`).
- Tarjetas de rol del registro y selector del perfil: sin cambios (solo comparten ancho de tarjeta contenedora).

## Cómo verificar

1. `npm run lint`, `npm run typecheck`, `npm run build` en 0.
2. Playwright local (one-off, se borra):
   - `.view-card` mide **448px (28rem)** idéntico en `/login`, `/register` y `/profile`, con padding idéntico (40px) y `.view-title` idéntico (32px / peso 500) en las tres vistas.
   - En `/profile` con recruiter: medir ancho → bajar a candidate → aparece el aviso → **el ancho no cambia** (±0px).
   - Selector de rol sigue funcionando (cambio ida y vuelta).
   - Login con la cuenta recién registrada entra a `/search` (regresión de auth tras el `composes`).
