export type Theme = "dark" | "light";
/** Remembers light or dark. It holds nothing else. */
export const THEME_COOKIE = "rideau_theme";
/** Dark is the house style, and what every first visit gets. */
export const toTheme = (value: string | undefined): Theme => (value === "light" ? "light" : "dark");

const listeners = new Set<() => void>();

export const themeStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  get: (): Theme => toTheme(document.documentElement.dataset.theme),
  getServer: (): Theme => "dark",
};

/** Changes the mode at once. Colours that usually fade are held still, or each part of the page would follow at its own pace. */
export function switchTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.switching = "";
  root.dataset.theme = theme;
  // Reading a style makes the browser settle the new colours before fades are allowed again.
  void getComputedStyle(document.body).color;
  delete root.dataset.switching;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((listener) => listener());
}
