import { Moon, Sun } from "lucide-react";

import { useTheme } from "../theme/theme";

/** Interruptor claro/escuro com ícones de sol e lua. */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
      title={dark ? "Tema escuro (clique para o claro)" : "Tema claro (clique para o escuro)"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={`relative inline-flex h-8 w-[3.75rem] shrink-0 items-center rounded-full border transition-colors duration-300 ${
        dark ? "border-slate-600 bg-slate-800" : "border-orange-200 bg-orange-50"
      } ${className}`}
    >
      <Sun className={`absolute left-1.5 h-4 w-4 transition-opacity ${dark ? "opacity-40 text-slate-400" : "opacity-0"}`} />
      <Moon className={`absolute right-1.5 h-4 w-4 transition-opacity ${dark ? "opacity-0" : "opacity-70 text-[#3fcfa9]"}`} />
      <span
        className={`absolute top-0.5 flex h-6 w-6 items-center justify-center rounded-full shadow transition-transform duration-300 ${
          dark ? "translate-x-[1.85rem] bg-slate-950" : "translate-x-0.5 bg-white"
        }`}
      >
        {/* lua no verde-água claro da logo (#6FE3C4) */}
        {dark ? <Moon className="h-3.5 w-3.5 text-[#6FE3C4]" /> : <Sun className="h-3.5 w-3.5 text-orange-500" />}
      </span>
    </button>
  );
}
