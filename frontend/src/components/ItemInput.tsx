import { Plus, X } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

interface ItemInputProps {
  id?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /** Error de validación: anillo rojo en el input (aria-invalid). */
  invalid?: boolean;
}

/**
 * Filas de responsabilidades/requisitos (T-007 + refinamiento UX):
 * el campo queda FIJO arriba (input + botón "+") y las filas crecen
 * hacia abajo. Enter o "+" agregan el ítem (trim, sin dedupe — a
 * diferencia de los chips), ✕ borra la fila y Backspace con el input
 * vacío borra la última. El borrador queda al perder el foco.
 */
export function ItemInput({
  id,
  values,
  onChange,
  placeholder,
  invalid = false,
}: ItemInputProps) {
  const [query, setQuery] = useState('');

  const addItem = () => {
    const next = query.trim();
    if (!next) return;
    onChange([...values, next]);
    setQuery('');
  };

  const removeAt = (index: number) => {
    onChange(values.filter((_, position) => position !== index));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addItem();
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
    <div className="item-input">
      <div className="entry-field">
        <input
          id={id}
          type="text"
          autoComplete="off"
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="entry-add"
          aria-label="Agregar ítem"
          // Sin esto, el click en + sacaría el foco del input.
          onMouseDown={(event) => event.preventDefault()}
          onClick={addItem}
          disabled={query.trim() === ''}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <ul className="item-list">
        {values.map((value, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: los ítems pueden repetirse (sin dedupe); el orden es estable (solo se agregan al final o borran)
          <li key={`${index}-${value}`} className="item-row">
            <span>{value}</span>
            <button
              type="button"
              aria-label={`Quitar ${value}`}
              onClick={() => removeAt(index)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
