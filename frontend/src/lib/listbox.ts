/**
 * Utilidades de listbox para los paneles de opciones
 * (FilterSelect y TagInput).
 */

/**
 * Mueve el scroll interno del panel solo lo necesario para que la opción
 * quede visible. No usa scrollIntoView: eso también scrollearía la página
 * y useCloseOnScroll cerraría el panel.
 */
export function scrollOptionIntoView(
  root: HTMLElement | null,
  index: number,
): void {
  const scroll = root?.querySelector<HTMLElement>('.filter-select-scroll');
  const option = scroll?.querySelector<HTMLElement>(`[data-index="${index}"]`);
  if (!scroll || !option) return;
  const box = scroll.getBoundingClientRect();
  const item = option.getBoundingClientRect();
  if (item.top < box.top) scroll.scrollTop -= box.top - item.top;
  else if (item.bottom > box.bottom)
    scroll.scrollTop += item.bottom - box.bottom;
}
