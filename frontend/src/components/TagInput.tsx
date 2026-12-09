import { Plus, X } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';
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
 * sugerencias son solo atajos clickeables: Enter agrega el texto
 * tipeado, nunca la sugerencia (conserva la tecnología libre).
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
  // Panel abierto apenas se enfoca/clickea (mismo comportamiento que
  // FilterSelect searchable), filtrado mientras se escribe.
  const [focused, setFocused] = useState(false);
  const listId = useId();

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
  const showPanel = focused && available.length > 0;

  const addValue = (raw: string) => {
    const next = raw.trim().toLowerCase();
    if (!next) return;
    if (values.some((value) => value.toLowerCase() === next)) return;
    onChange([...values, next]);
    setQuery('');
  };

  const removeValue = (value: string) => {
    onChange(values.filter((item) => item !== value));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addValue(query);
      return;
    }
    if (event.key === 'Escape') {
      setQuery('');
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
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          // Al perder foco el borrador se limpia y el panel se cierra.
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setQuery('');
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="entry-add"
          aria-label="Agregar tecnología"
          // Sin esto, el blur (que limpia el query) deshabilita el botón
          // antes de que el click llegue.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => addValue(query)}
          disabled={query.trim() === ''}
        >
          <Plus size={16} aria-hidden="true" />
        </button>

        {showPanel && (
          <div className="filter-select-panel" id={listId} role="listbox">
            <div className="filter-select-scroll" role="presentation">
              {available.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  role="option"
                  // Sin esto, el blur (que limpia el query) desmonta el panel
                  // antes de que el click llegue.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => addValue(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <ul className="tag-list">
        {values.map((value) => (
          <li key={value} className="tag-chip">
            {value}
            <button
              type="button"
              aria-label={`Quitar ${value}`}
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
