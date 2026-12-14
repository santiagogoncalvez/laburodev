import { X } from 'lucide-react';
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
import { scrollOptionIntoView } from '@/lib/listbox';
import { normalizeForSearch } from '@/lib/text';

export interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  options: FilterSelectOption[];
  placeholder: string;
  onChange: (value: string) => void;
  /** T-007: input que filtra al escribir (p. ej. países). Default: botón actual. */
  searchable?: boolean;
  /** T-007: trigger de ancho completo (formularios). */
  block?: boolean;
  /** T-007: asocia el <label htmlFor> del formulario. */
  id?: string;
  /** Error de validación: anillo rojo + fondo rojizo en el trigger. */
  invalid?: boolean;
  /** Filtros de búsqueda: borde CTA en el trigger cuando hay valor. */
  activeIndicator?: boolean;
}

/** Botones de opción del panel (el estado vacío es un <p>, sin botones). */
function optionButtons(root: HTMLElement | null): HTMLButtonElement[] {
  return Array.from(
    root?.querySelectorAll<HTMLButtonElement>('.filter-select-scroll button') ??
      [],
  );
}

/**
 * Select de filtros propio: el popup nativo del navegador lo controla el SO
 * y con listas largas (tecnologías) se re-pliega hacia arriba. Este panel
 * siempre abre hacia abajo (top: 100%) con scroll interno. Mismo look del
 * select nativo y mismo patrón de cierre que UserMenu (backdrop + Esc).
 *
 * T-007: modo `searchable` (el trigger es un input con filtro, sin tildes
 * ni mayúsculas). Teclado estilo nativo: las flechas abren y navegan, Enter
 * elige y Escape cierra. Sin props nuevas el comportamiento es el original
 * (filtros de /search).
 */
export function FilterSelect({
  value,
  options,
  placeholder,
  onChange,
  searchable = false,
  block = false,
  id,
  invalid = false,
  activeIndicator = false,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  /** Resaltado por teclado en modo searchable (-1 = ninguno). */
  const [highlight, setHighlight] = useState(-1);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** Tras elegir una opción el foco vuelve al trigger sin reabrir el panel. */
  const suppressOpenRef = useRef(false);
  /** Foco pendiente al abrir con las flechas desde el botón. */
  const pendingFocusRef = useRef<'first' | 'last' | null>(null);
  const selected = options.find((option) => option.value === value);

  const normalizedQuery = normalizeForSearch(query);
  const visibleOptions = options.filter((option) =>
    normalizeForSearch(option.label).includes(normalizedQuery),
  );

  // Cerrar NO borra el query: el borrador que el usuario tipeó se
  // conserva (se limpia solo al elegir, limpiar con ✕ o Escape).
  const close = () => {
    setOpen(false);
    setHighlight(-1);
  };

  // Al scrollear, el panel (absoluto) termina flotando sobre el header
  // sticky: se cierra, patrón estándar de dropdown.
  useCloseOnScroll(open, close, panelRef);

  const focusTrigger = () => {
    const el = inputRef.current ?? buttonRef.current;
    if (!el) return;
    suppressOpenRef.current = true;
    // preventScroll: mover el foco no debe scrollear la página
    // (useCloseOnScroll cerraría el panel recién cerrado).
    el.focus({ preventScroll: true });
    // Si el trigger ya tenía el foco no se dispara onFocus: limpiar igual.
    window.setTimeout(() => {
      suppressOpenRef.current = false;
    }, 0);
  };

  const openPanel = () => {
    // Elegir una opción devuelve el foco al trigger: no debe reabrir.
    if (suppressOpenRef.current || open) return;
    setHighlight(-1);
    setOpen(true);
  };

  const selectOption = (optionValue: string) => {
    close();
    // Elegir es un commit: el borrador se descarta y se ve la selección.
    setQuery('');
    onChange(optionValue);
    focusTrigger();
  };

  const handleClear = () => {
    close();
    setQuery('');
    onChange('');
    focusTrigger();
  };

  /** Modo botón: foco real entre las opciones (roving focus). */
  const focusOption = (index: number) => {
    const buttons = optionButtons(panelRef.current);
    if (buttons.length === 0) return;
    const target = Math.min(Math.max(index, 0), buttons.length - 1);
    buttons[target].focus({ preventScroll: true });
    scrollOptionIntoView(panelRef.current, target);
  };

  // Escape cierra; si el foco estaba en el campo o el panel, lo devuelve
  // al trigger para que el Tab continúe desde ahí.
  // biome-ignore lint/correctness/useExhaustiveDependencies: open es el disparador; close y focusTrigger son estables en conducta (solo usan setters y refs)
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Escape cancela: cierra y descarta el borrador.
      close();
      setQuery('');
      if (rootRef.current?.contains(document.activeElement)) focusTrigger();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // Al abrir con las flechas desde el botón, el foco entra al panel.
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!open || !target) return;
    pendingFocusRef.current = null;
    const buttons = optionButtons(panelRef.current);
    if (buttons.length === 0) return;
    const index = target === 'first' ? 0 : buttons.length - 1;
    buttons[index].focus({ preventScroll: true });
    scrollOptionIntoView(panelRef.current, index);
  }, [open]);

  // Foco real entre las opciones del panel (modo botón y Tab en buscador).
  const handleOptionKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
  ) => {
    const buttons = optionButtons(panelRef.current);
    if (buttons.length === 0) return;
    const current = buttons.indexOf(event.currentTarget as HTMLButtonElement);
    let next = -1;
    if (event.key === 'ArrowDown') {
      next = current < 0 ? 0 : (current + 1) % buttons.length;
    } else if (event.key === 'ArrowUp') {
      next =
        current < 0
          ? buttons.length - 1
          : (current - 1 + buttons.length) % buttons.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = buttons.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    buttons[next].focus({ preventScroll: true });
    scrollOptionIntoView(panelRef.current, next);
  };

  return (
    <div
      ref={rootRef}
      className={`filter-select${block ? ' filter-select--block' : ''}`}
    >
      {searchable ? (
        <>
          <input
            id={id}
            ref={inputRef}
            type="text"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            aria-invalid={invalid || undefined}
            aria-activedescendant={
              open && highlight >= 0 && highlight < visibleOptions.length
                ? `${panelId}-opt-${highlight}`
                : undefined
            }
            className="filter-select-input"
            placeholder={placeholder}
            // Con panel cerrado: manda la selección; sin selección, el
            // borrador tipeado (visible mientras el foco sigue en el campo).
            value={open ? query : (selected?.label ?? (query || value))}
            onChange={(event) => {
              setQuery(event.target.value);
              // Tipear (re)abre: tras cerrar por scroll, lo que se escribe
              // se ve en el input y el panel vuelve filtrado.
              setOpen(true);
              setHighlight(-1);
            }}
            // Salir del campo sin elegir: si el texto coincide exactamente
            // con una opción se selecciona; si no, se descarta el borrador.
            // Así el campo nunca muestra texto que no está elegido (evita
            // "Seleccioná la ubicación" con el campo aparentemente completo).
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && rootRef.current?.contains(next)) {
                return;
              }
              const draft = query.trim();
              if (!draft) return;
              const match = options.find(
                (option) =>
                  normalizeForSearch(option.label) ===
                  normalizeForSearch(draft),
              );
              if (match) {
                setQuery('');
                if (match.value !== value) onChange(match.value);
              } else if (value !== '') {
                // Había una selección: volver a mostrarla. El borrador
                // contradictorio no puede quedarse, porque el form
                // guardaría la selección y el campo mentiría.
                setQuery('');
              }
              // Sin selección previa el borrador queda (consistencia con
              // TagInput/ItemInput: un input conserva lo escrito al salir
              // del foco; elegir del panel o Escape siguen descartándolo).
            }}
            onFocus={openPanel}
            onClick={openPanel}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                // Nunca dispara el submit del form: elige el resaltado
                // (o la 1ª opción filtrada si no hay resaltado).
                event.preventDefault();
                const target =
                  highlight >= 0 && highlight < visibleOptions.length
                    ? visibleOptions[highlight]
                    : visibleOptions[0];
                if (target) selectOption(target.value);
                return;
              }
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              event.preventDefault();
              if (visibleOptions.length === 0) return;
              const lastIndex = visibleOptions.length - 1;
              const down = event.key === 'ArrowDown';
              if (!open) {
                const index = down ? 0 : lastIndex;
                setOpen(true);
                setHighlight(index);
                scrollOptionIntoView(panelRef.current, index);
                return;
              }
              let next: number;
              if (down)
                next = highlight < 0 ? 0 : Math.min(highlight + 1, lastIndex);
              else
                next = highlight < 0 ? lastIndex : Math.max(highlight - 1, 0);
              setHighlight(next);
              scrollOptionIntoView(panelRef.current, next);
            }}
          />
          {value !== '' && (
            <button
              type="button"
              className="filter-select-clear"
              aria-label="Limpiar selección"
              onClick={handleClear}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </>
      ) : (
        <button
          id={id}
          ref={buttonRef}
          type="button"
          className="filter-select-btn"
          data-active={activeIndicator && value !== '' ? 'true' : undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          onClick={() => setOpen((prev) => !prev)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            if (!open) {
              // Estilo nativo: las flechas abren y llevan el foco al panel.
              pendingFocusRef.current =
                event.key === 'ArrowDown' ? 'first' : 'last';
              setOpen(true);
              return;
            }
            focusOption(
              event.key === 'ArrowDown' ? 0 : visibleOptions.length - 1,
            );
          }}
        >
          {selected ? selected.label : placeholder}
        </button>
      )}

      {open && (
        <>
          <div
            className="filter-select-backdrop"
            onClick={close}
            aria-hidden="true"
          />
          <div
            className="filter-select-panel"
            id={panelId}
            ref={panelRef}
            role={
              searchable && visibleOptions.length === 0 ? undefined : 'listbox'
            }
          >
            <div className="filter-select-scroll" role="presentation">
              {searchable && visibleOptions.length === 0 ? (
                <p className="filter-select-empty">Sin resultados</p>
              ) : (
                visibleOptions.map((option, index) => (
                  <button
                    key={option.value}
                    id={`${panelId}-opt-${index}`}
                    data-index={index}
                    data-active={
                      searchable && highlight === index ? 'true' : undefined
                    }
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
                    // Sin esto, el mousedown mueve el foco del input y su
                    // blur puede limpiar el borrador antes del click.
                    onMouseDown={(event) => event.preventDefault()}
                    onKeyDown={handleOptionKeyDown}
                    onClick={() => selectOption(option.value)}
                  >
                    {option.label}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
