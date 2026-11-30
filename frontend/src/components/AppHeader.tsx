import ThemeToggle from "./ThemeToggle";

/**
 * Barra superior das páginas autenticadas, com a mesma altura da Navbar
 * pública (64px). O conteúdo de cada página continua centralizado como antes;
 * o interruptor de tema fica na mesma posição da Navbar (borda direita de um
 * contêiner max-w-6xl).
 */
export default function AppHeader({ children }: { children: React.ReactNode }) {
  return (
    // pr-24 reserva espaço para o interruptor em telas estreitas; em telas
    // largas o padding fica simétrico para o conteúdo seguir alinhado com o
    // corpo da página.
    // [&_h1]: título um pouco menor dentro da barra, para "voltar" + título
    // caberem nos mesmos 64px da Navbar.
    <header className="relative flex min-h-16 items-center border-b border-gray-200 bg-white py-1.5 pl-6 pr-24 lg:pl-24 [&_h1]:mt-0 [&_h1]:text-lg [&_h1]:leading-6">
      <div className="w-full">{children}</div>
      <div className="pointer-events-none absolute inset-0">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-end px-6">
          <ThemeToggle className="pointer-events-auto" />
        </div>
      </div>
    </header>
  );
}
