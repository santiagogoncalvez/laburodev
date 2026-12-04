# Selección de rol con tarjetas en el registro

> **Estado (2026-12-03): APLICADO y VERIFICADO.** Cambios en `Register.tsx`, `Auth.module.css` y `DESIGN-SYSTEM.md`. Verificado con Playwright determinista (17/17 checks: tarjetas, roles candidate/recruiter en sesión y perfil, publicar/borrar con recruiter, email duplicado, mobile 2 columnas) + lint/typecheck/build en 0 + backend 63/63. **Bonus:** se corrigió un bug preexistente — el código de Better Auth `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` no estaba en el mapa de mensajes y el error de email repetido mostraba el genérico.
> **Ajuste posterior (mismo día, aprobado por Santiago):** candidate **preseleccionado** por defecto (antes: sin selección y submit deshabilitado hasta elegir) y **borde de 1px en acento** en la tarjeta seleccionada (borde transparente en todas para evitar shift). Pendiente: commit cuando Santiago lo autorice.

## Contexto

El registro hoy ofrece el rol con un **checkbox chiquito** ("Quiero publicar empleos") que es fácil pasar por alto para una decisión importante: qué puede hacer la cuenta. Se reemplaza por **dos tarjetas grandes y cuadradas en fila** (Candidato a la izquierda, Reclutador a la derecha) sobre el mismo formulario: la elección es visible y explícita, sin agregar un paso extra. Candidato viene preseleccionado (igual que el default del checkbox anterior). El formulario es igual para ambos; solo cambia el valor `role` que ya viaja en el payload (soporte completo desde el T-005, con tests en backend). Quien elija mal lo corrige después desde el Perfil (botón de subida, sin cambios).

## Qué hay que cambiar

**Archivo: `frontend/src/pages/Register.tsx`**

1. Sacar el checkbox (`roleId`, `useId` asociado, bloque de `.checkboxLabel` y la lectura de `FormData`).
2. Agregar estado: `const [selectedRole, setSelectedRole] = useState<UserRole>('candidate')` (tipo `UserRole` de `@/types/api`, sin `any` ni casts; **candidate preseleccionado**).
3. Arriba del formulario (primer elemento), un grupo de dos botones `type="button"`:
   - **Izquierda: Candidato** — icono lucide `User` — copy: *"Buscá empleos y guardá favoritos"*.
   - **Derecha: Reclutador** — icono lucide `Briefcase` — copy: *"Publicá y administrá tus empleos"*.
   - Cada botón: `aria-pressed={selectedRole === rol}` (no usar la prop `role` en componentes: Biome la interpreta como ARIA, precedente con `requiredRole`).
   - Al hacer clic: `setSelectedRole(...)`. Con preselección, candidate queda `aria-pressed=true` desde el inicio.
4. El botón "Crear cuenta" solo se deshabilita mientras `submitting` (siempre hay rol: viene preseleccionado).
5. En `handleSubmit`: `role: selectedRole` dentro del payload (misma construcción por variable que hoy; sin cambios en el resto del handler).
6. Comentario en español explicando la intención (estilo del repo).

**Archivo: `frontend/src/pages/Auth.module.css`**

7. Eliminar `.checkboxLabel` y `.checkbox` (quedan sin uso verificado).
8. Agregar (solo con tokens del DESIGN-SYSTEM, sin literales):
   - `.roleGroup`: `display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3);`
   - `.roleCard`: flex columna, `gap: var(--space-2)`, `padding: var(--space-4)`, `border-radius: var(--r-md)`, `background-color: var(--bg-soft)`, **`border: 1px solid transparent`** (en todas: evita shift al seleccionar), `font: inherit`, `text-align: left`, `cursor: pointer`, `color: var(--text)`; hover sutil (opacity 0.9); `:focus-visible` con outline del token de acento (accesibilidad, no es borde decorativo).
   - `.roleCardTitle` (peso 500) y `.roleCardHint` (`--text-2`, `--fs-small`).
   - `.roleCardSelected`: título e icono en `--accent` + **`border-color: var(--accent)`** (borde 1px de acento) + icono lucide `Check` visible. Así el estado seleccionado es explícito y no depende solo del color.
   - Icono con `color: currentColor` (lucide lo hereda).
9. Las dos tarjetas se mantienen en **2 columnas en mobile** (son cuadradas; con el ancho de la card de registro entran).

**Archivo: `frontend/DESIGN-SYSTEM.md`**

10. Agregar una línea al apartado de componentes describiendo el patrón nuevo: tarjetas de selección de rol (toggle cards con `aria-pressed`, borde 1px de acento + check, candidate preseleccionado).

## Qué NO hacer

- **No tocar el backend**: el payload ya acepta `role` y está cubierto por tests (63/63).
- **No tocar** `Login.tsx`, `ProfilePage.tsx` (el upgrade del Perfil se queda), `ProtectedRoute`, `App.tsx` ni rutas.
- **No agregar** un paso intermedio/pantalla previa: es todo en la misma página de registro (opción A aprobada).
- **No crear** formularios distintos por rol: es el mismo formulario.
- **No dependencias nuevas**, `any`, emojis, SVG manuales, hex sueltos, pesos fuera de 400/500, bordes fuertes (el borde de 1px en acento es sutil y va con el patrón), guiones largos `—` en copy.
- No usar `role` como nombre de prop en componentes propios (Biome ARIA).

## Casos borde

- **Sin tocar nada (default)**: se registra como candidate (igual que el checkbox anterior); quien quiera publicar cambia a recruiter con un click en la tarjeta.
- **Error de registro** (email ya existe): el rol elegido se conserva (el state no se resetea).
- **Teclado**: las tarjetas son `<button type="button">` → Tab + Enter/Space funcionan nativamente; foco visible.
- **Sesión/estado previo**: al navegar a `/login` y volver, el estado vuelve al default candidate (correcto: es un alta nueva).
- **Candidate que después quiere publicar**: sin cambios, sigue con el botón del Perfil.

## Cómo verificar

1. `npm run lint` y `npm run typecheck` (frontend) en 0; `npm run build` en 0.
2. Local (`:5173`): `/register` muestra las dos tarjetas (Candidato izq / Reclutador der) arriba de los campos; **candidate viene ya seleccionada** (check + borde de acento) y "Crear cuenta" habilitado.
3. Registrar una cuenta **sin tocar las tarjetas** → queda candidate: en el menú no aparece "Publicar empleo" y el Perfil dice `Rol: Candidate`.
4. Registrar otra eligiendo **Reclutador** → el menú muestra "Publicar empleo" y publica sin problemas.
5. Repetir un email ya registrado → muestra "Ya existe una cuenta con ese email" y **conserva la tarjeta elegida**.
6. Vista angosta (~360px): las dos tarjetas siguen en fila.
7. Suite backend sin cambios: `NODE_ENV=test npm test -- --test-skip-pattern="AI"` → 63/63.
