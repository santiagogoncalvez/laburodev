import { Search, X } from 'lucide-react';
import {
  type ChangeEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { API_URL } from '@/config';
import { EMPLOYMENT_OPTIONS } from '@/constants/employment';
import { JOB_LEVELS } from '@/constants/levels';
import { MODALITY_OPTIONS } from '@/constants/modality';
import { SALARY_FILTER_OPTIONS } from '@/constants/salary';
import { formatTechnology } from '@/constants/technologies';
import { FilterSelect } from './FilterSelect';

/** Valores de los selects que vienen de GET /jobs/options (DB real). */
interface FilterOptions {
  technologies: string[];
  locations: string[];
}

/** Filtros del buscador: forma compartida con SearchPage (la URL manda). */
export interface JobFilters {
  technology: string;
  location: string;
  experienceLevel: string;
  modality: string;
  employmentType: string;
  postedWithin: string;
  salary: string;
}

interface UseSearchFormParams {
  initialText: string;
  onTextFilter: (text: string) => void;
}

const useSearchForm = ({ initialText, onTextFilter }: UseSearchFormParams) => {
  const timeoutId = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [searchText, setSearchText] = useState(initialText ?? '');

  // La URL manda (atrás/adelante): refleja el texto en el estado
  useEffect(() => {
    setSearchText(initialText ?? '');
  }, [initialText]);

  const handleTextChange = (event: ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value;
    setSearchText(text); // actualizamos el input inmediatamente

    // Debounce: Cancelar el timeout anterior
    if (timeoutId.current) {
      clearTimeout(timeoutId.current);
    }

    timeoutId.current = setTimeout(() => {
      onTextFilter(text);
    }, 500);
  };

  const clearSearch = () => {
    if (timeoutId.current) {
      clearTimeout(timeoutId.current);
    }
    setSearchText('');
  };

  return {
    searchText,
    handleTextChange,
    clearSearch,
  };
};

interface SearchFormSectionProps {
  initialFilters: JobFilters;
  onTextFilter: (text: string) => void;
  onSearch: (filters: JobFilters) => void;
  onReset: () => void;
  initialText: string;
  /** T-006: título por modo (sin prop = Empleos, igual que siempre). */
  title?: string;
  /** T-006: subtítulo por modo (sin prop = el actual). */
  subtitle?: string;
}

// Defaults = textos históricos de /search: sin props, nada cambia.
const DEFAULT_TITLE = 'Encuentra tu próximo trabajo';
const DEFAULT_SUBTITLE =
  'Explora miles de oportunidades en el sector tecnológico.';

/** Ventanas del filtro de fecha de publicación (primero en la barra). */
const POSTED_WITHIN_OPTIONS = [
  { value: '24h', label: 'Últimas 24 horas' },
  { value: '3d', label: 'Últimos 3 días' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '14d', label: 'Últimos 14 días' },
  { value: '30d', label: 'Últimos 30 días' },
];

export function SearchFormSection({
  initialFilters,
  onTextFilter,
  onSearch,
  onReset,
  initialText,
  title,
  subtitle,
}: SearchFormSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    technologies: [],
    locations: [],
  });

  // Opciones de tecnología/ubicación desde la DB: una sola petición y los
  // selects muestran exactamente lo que hay (sin listas hardcodeadas).
  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      try {
        const response = await fetch(`${API_URL}/jobs/options`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        setFilterOptions(await response.json());
      } catch {
        // Red caída o desmontaje: los selects quedan con el placeholder
      }
    }

    loadOptions();

    return () => controller.abort();
  }, []);

  // La URL manda (atrás/adelante): refleja el texto en el input no controlado
  useEffect(() => {
    if (inputRef.current && inputRef.current.value !== (initialText ?? '')) {
      inputRef.current.value = initialText ?? '';
    }
  }, [initialText]);

  const { searchText, handleTextChange, clearSearch } = useSearchForm({
    initialText,
    onTextFilter,
  });

  const handleClearInput = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();

    if (inputRef.current) {
      inputRef.current.value = '';
    }
    clearSearch();
    onTextFilter('');
  };

  // "Restablecer" solo cuando hay filtros activos: el texto no lo toca (tiene
  // su propia cruz en el input), así que con solo texto no hay nada que hacer.
  const hasActiveFilters =
    initialFilters.technology !== '' ||
    initialFilters.location !== '' ||
    initialFilters.experienceLevel !== '' ||
    initialFilters.modality !== '' ||
    initialFilters.employmentType !== '' ||
    initialFilters.postedWithin !== '' ||
    initialFilters.salary !== '';

  return (
    <section className="jobs-search">
      <h1>{title ?? DEFAULT_TITLE}</h1>
      <p>{subtitle ?? DEFAULT_SUBTITLE}</p>

      {/* biome-ignore-start lint/a11y/useSemanticElements: role=search en <form> es el patron ARIA vigente */}
      <form
        onSubmit={(event) => event.preventDefault()}
        id="empleos-search-form"
        role="search"
      >
        <div className="search-bar">
          <Search size={20} />

          <input
            ref={inputRef}
            id="empleos-search-input"
            type="search"
            placeholder="Buscar trabajos, empresas o habilidades"
            onChange={handleTextChange}
            defaultValue={initialText}
          />

          {searchText ? (
            <button
              type="button"
              className="icon-btn"
              onClick={handleClearInput}
              aria-label="Limpiar búsqueda"
            >
              <X size={18} />
            </button>
          ) : null}
        </div>

        <div className="search-filters">
          {/* Orden de la barra = orden de la metadata de las tarjetas:
              fecha primero (lo más importante), después ubicación ·
              modalidad · nivel · contrato y tecnología al final (en la
              tarjeta viene como badges, debajo de la metadata). */}
          <FilterSelect
            value={initialFilters.postedWithin}
            placeholder="Fecha de publicación"
            options={POSTED_WITHIN_OPTIONS}
            activeIndicator
            onChange={(postedWithin) =>
              onSearch({ ...initialFilters, postedWithin })
            }
          />

          <FilterSelect
            value={initialFilters.location}
            placeholder="Ubicación"
            options={filterOptions.locations.map((location) => ({
              value: location,
              label: location,
            }))}
            activeIndicator
            onChange={(location) => onSearch({ ...initialFilters, location })}
          />

          <FilterSelect
            value={initialFilters.modality}
            placeholder="Modalidad"
            options={MODALITY_OPTIONS}
            activeIndicator
            onChange={(modality) => onSearch({ ...initialFilters, modality })}
          />

          <FilterSelect
            value={initialFilters.experienceLevel}
            placeholder="Nivel de experiencia"
            options={Object.entries(JOB_LEVELS).map(([value, label]) => ({
              value,
              label,
            }))}
            activeIndicator
            onChange={(experienceLevel) =>
              onSearch({ ...initialFilters, experienceLevel })
            }
          />

          <FilterSelect
            value={initialFilters.employmentType}
            placeholder="Tipo de contrato"
            options={EMPLOYMENT_OPTIONS}
            activeIndicator
            onChange={(employmentType) =>
              onSearch({ ...initialFilters, employmentType })
            }
          />

          <FilterSelect
            value={initialFilters.salary}
            placeholder="Salario"
            options={SALARY_FILTER_OPTIONS}
            activeIndicator
            onChange={(salary) => onSearch({ ...initialFilters, salary })}
          />

          <FilterSelect
            value={initialFilters.technology}
            placeholder="Tecnología"
            options={filterOptions.technologies.map((technology) => ({
              value: technology,
              label: formatTechnology(technology),
            }))}
            activeIndicator
            onChange={(technology) =>
              onSearch({ ...initialFilters, technology })
            }
          />

          {/* El handler escribe la URL sin los params de filtro (el texto
              queda; lo borra su cruz en el input). Oculto sin filtros
              activos (no hay nada que restablecer). type=button para no
              disparar el submit del form. */}
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onReset}
            >
              Restablecer
            </button>
          )}
        </div>
      </form>
      {/* biome-ignore-end lint/a11y/useSemanticElements: role=search en <form> es el patron ARIA vigente */}
    </section>
  );
}
