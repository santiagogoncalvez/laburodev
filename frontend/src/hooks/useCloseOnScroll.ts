import { type RefObject, useEffect } from 'react';

/**
 * Cierra un panel flotante cuando la página (o cualquier ancestro) scrollea.
 * El panel es absoluto: al scrollear sube con el contenido y termina flotando
 * sobre el header sticky. El scroll interno del panel (listas largas) no lo
 * cierra.
 */
export function useCloseOnScroll(
  open: boolean,
  onClose: () => void,
  panelRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && panelRef.current?.contains(target)) return;
      onClose();
    };
    // capture: los scroll de contenedores internos no burbujean.
    window.addEventListener('scroll', handleScroll, true);
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [open, onClose, panelRef]);
}
