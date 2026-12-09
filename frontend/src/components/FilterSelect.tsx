import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useCloseOnScroll } from '@/hooks/useCloseOnScroll';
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
}

/**
 * Select de filtros propio: el popup nativo del navegador lo controla el SO
 * y con listas largas (tecnologías) se re-pliega hacia arriba. Este panel
 * siempre abre hacia abajo (top: 100%) con scroll interno. Mismo look del
 * select nativo y mismo patrón de cierre que UserMenu (backdrop + Esc).
 *
 * T-007: modo `searchable` — el trigger es un input con filtro (sin tildes
 * ni mayúsculas) y Enter elige la 1ª opción (nunca dispara el submit).
 * Sin props nuevas el comportamiento es el original (filtros de /search).
 */
export function FilterSelect({
  value,
  options,
  placeholder,
  onChange,
  searchable = false,
  block = false,
  id,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  const normalizedQuery = normalizeForSearch(query);
  const visibleOptions = options.filter((option) =>
    normalizeForSearch(option.label).includes(normalizedQuery),
  );

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  // Al scrollear, el panel (absoluto) termina flotando sobre el header
  // sticky: se cierra, patrón estándar de dropdown.
  useCloseOnScroll(open, close, panelRef);

  const openPanel = () => {
    if (open) return;
    setQuery('');
    setOpen(true);
  };

  const selectOption = (optionValue: string) => {
    close();
    onChange(optionValue);
  };

  const handleClear = () => {
    close();
    onChange('');
  };

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className={`filter-select${block ? ' filter-select--block' : ''}`}>
      {searchable ? (
        <>
          <input
            id={id}
            type="text"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            className="filter-select-input"
            placeholder={placeholder}
            value={open ? query : (selected?.label ?? value)}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={openPanel}
            onClick={openPanel}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              // Nunca dispara el submit del form: elige la 1ª opción filtrada.
              event.preventDefault();
              const first = visibleOptions[0];
              if (first) selectOption(first.value);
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
          type="button"
          className="filter-select-btn"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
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
                visibleOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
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
