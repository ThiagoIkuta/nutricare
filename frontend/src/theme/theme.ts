import { useSyncExternalStore } from "react";

// Tema claro (padrão) ou escuro. A escolha fica no localStorage do navegador e
// é aplicada como a classe "dark" no <html>; os estilos do tema escuro ficam em
// theme/dark.css. index.html aplica a classe antes do React carregar, para a
// página não piscar em branco ao abrir no tema escuro.

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "nutricare.theme";

const listeners = new Set<() => void>();

function readTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // modo privado / armazenamento bloqueado: o tema vale só nesta aba
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "light" as Theme);
  return [theme, setTheme];
}
