import { Plus, X } from 'lucide-react';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { formatTechnology } from '@/constants/technologies';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
import { scrollOptionIntoView } from '@/lib/listbox';
import { normalizeForSearch } from '@/lib/text';

interface TagInputProps {
  id?: string;
  values: string[];
  onChange: (values: string[]) => void;
  /** options.technologies de GET /jobs/options (atajos clickeables). */
  suggestions?: string[];
  placeholder?: string;
  /** Error de validación: anillo rojo en el input (aria-invalid). */
  invalid?: boolean;
}

const MAX_SUGGESTIONS = 8;

/**
 * Chips de tecnologías (T-007 + refinamiento UX): el campo queda FIJO
 * arriba (input + botón "+") y los chips crecen hacia abajo con wrap
 * libre. Enter o "+" agregan (trim + minúsculas + sin duplicados
 * case-insensitive), ✕ o Backspace con el input vacío borran. Las
 * sugerencias se eligen clickeando o con flechas + Enter; Enter sin
 * resaltar agrega el texto tipeado (conserva la tecnología libre).
 */
export function TagInput({
  id,
  values,
  onChange,
  suggestions,
  placeholder,
  invalid = false,
}: TagInputProps) {
  const [query, setQuery] = useState('');
  // Panel abierto: al enfocar/clickear o mientras se escribe. Al elegir
  // una opción se CIERRA (así se ve la pila recién agregada) con el foco
  // intacto en el input; volver a clickear lo reabre.
  const [open, setOpen] = useState(false);
  // Resaltado por teclado (-1 = ninguno): aria-activedescendant en el
  // input, el foco no se mueve para poder seguir escribiendo.
  const [highlight, setHighlight] = useState(-1);
  const listId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // El foco abre el panel; el click alterna. Sin esto, el click que da
  // foco (foco → click) lo cerraría recién abierto. Se resetea en close():
  // tras cerrar por opción/scroll/Esc, el próximo clic debe abrirlo.
  const openedByFocusRef = useRef(false);

  // Al scrollear, el panel (absoluto) flotaría sobre el header sticky.
  const close = () => {
    openedByFocusRef.current = false;
    setOpen(false);
    setHighlight(-1);
  };
  useCloseOnScroll(open, close, panelRef);

  const normalizedQuery = normalizeForSearch(query);
  const available = (suggestions ?? [])
    .filter(
      (suggestion) =>
        !values.some(
          (value) =>
            normalizeForSearch(value) === normalizeForSearch(suggestion),
        ) && normalizeForSearch(suggestion).includes(normalizedQuery),
    )
    .slice(0, MAX_SUGGESTIONS);
  const showPanel = open && available.length > 0;

  const addValue = (raw: string) => {
    const next = raw.trim().toLowerCase();
    if (!next) return;
    if (values.some((value) => value.toLowerCase() === next)) return;
    onChange([...values, next]);
    setQuery('');
    // Feedback visible: el panel se cierra y la pila nueva queda a la vista.
    close();
  };

  const removeValue = (value: string) => {
    onChange(values.filter((item) => item !== value));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      // Con una sugerencia resaltada (flechas) la agrega; sin resaltar,
      // el texto tipeado (conserva la tecnología libre).
      const target =
        highlight >= 0 && highlight < available.length
          ? available[highlight]
          : undefined;
      addValue(target ?? query);
      return;
    }
    if (event.key === 'Escape') {
      setQuery('');
      close();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (available.length === 0) return;
      event.preventDefault();
      if (!open) setOpen(true);
      const lastIndex = available.length - 1;
      let next: number;
      if (event.key === 'ArrowDown') {
        next = highlight < 0 ? 0 : Math.min(highlight + 1, lastIndex);
      } else {
        next = highlight < 0 ? lastIndex : Math.max(highlight - 1, 0);
      }
      setHighlight(next);
      scrollOptionIntoView(panelRef.current, next);
      return;
    }
    if (event.key === 'Backspace' && query === '' && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  };

  return (
    <div className="tag-input-wrap">
      <div className="entry-field">
        <input
          id={id}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={showPanel ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && highlight >= 0 && highlight < available.length
              ? `${listId}-opt-${highlight}`
              : undefined
          }
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            // Tipear (re)abre las sugerencias filtradas.
            setOpen(true);
            setHighlight(-1);
          }}
          // Al perder foco el panel se cierra; el borrador queda para
          // seguir después (no se pierde lo tipeado).
          onFocus={() => {
            openedByFocusRef.current = true;
            setOpen(true);
          }}
          onClick={() => {
            // El click que dio foco no alterna (ya abrió con el foco).
            if (openedByFocusRef.current) {
              openedByFocusRef.current = false;
              return;
            }
            setOpen((prev) => !prev);
          }}
          onBlur={() => {
            openedByFocusRef.current = false;
            close();
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="entry-add"
          aria-label="Agregar tecnología"
          // Sin esto, el click en + sacaría el foco del input.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => addValue(query)}
          disabled={query.trim() === ''}
        >
          <Plus size={16} aria-hidden="true" />
        </button>

        {showPanel && (
          <div
            className="filter-select-panel"
            id={listId}
            ref={panelRef}
            role="listbox"
          >
            <div className="filter-select-scroll" role="presentation">
              {available.map((suggestion, index) => (
                <button
                  key={suggestion}
                  id={`${listId}-opt-${index}`}
                  data-index={index}
                  data-active={highlight === index ? 'true' : undefined}
                  type="button"
                  role="option"
                  // Sin esto, el blur (que cierra el panel) desmonta el
                  // panel antes de que el click llegue.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => addValue(suggestion)}
                >
                  {formatTechnology(suggestion)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <ul className="tag-list">
        {values.map((value) => (
          <li key={value} className="tag-chip">
            {formatTechnology(value)}
            <button
              type="button"
              aria-label={`Quitar ${formatTechnology(value)}`}
              onClick={() => removeValue(value)}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
