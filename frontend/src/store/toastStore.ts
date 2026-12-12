import { create } from 'zustand';

/**
 * Aviso transitorio (toast) para feedback de acciones: un mensaje breve
 * que desaparece solo. Sirve para confirmaciones ("Empleo eliminado") y
 * fallos silenciosos ("No se pudo guardar el favorito").
 */
interface ToastState {
  message: string | null;
  showToast: (message: string) => void;
  hideToast: () => void;
}

let hideTimer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  showToast: (message) => {
    if (hideTimer) clearTimeout(hideTimer);
    set({ message });
    hideTimer = setTimeout(() => set({ message: null }), 4000);
  },
  hideToast: () => {
    if (hideTimer) clearTimeout(hideTimer);
    set({ message: null });
  },
}));
