import { useToastStore } from '@/store/toastStore';

/**
 * Aviso transitorio global: role="status" (lee en vivo sin robar el foco)
 * y se autocierra a los 4 s (el timer vive en el store).
 */
export function Toast() {
  const message = useToastStore((state) => state.message);

  if (!message) return null;

  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}
