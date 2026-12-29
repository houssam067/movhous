export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: Toast[] = [];

function set(next: Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

export const dismissToast = (id: number) => set(toasts.filter((t) => t.id !== id));

export function showToast(message: string, action?: Toast["action"]) {
  // Two at most, so notifications never cover the page.
  set([...toasts.slice(-1), { id: nextId++, message, action }]);
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => toasts,
  getServer: () => EMPTY,
};
