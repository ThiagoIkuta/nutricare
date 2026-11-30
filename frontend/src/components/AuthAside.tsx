import { CalendarDays, Camera, ClipboardList, MessageSquare } from "lucide-react";

import logo from "../assets/logo.png";

const BENEFITS = [
  { icon: ClipboardList, text: "Planos alimentares personalizados" },
  { icon: Camera, text: "Diário de refeições com fotos e avaliação" },
  { icon: CalendarDays, text: "Consultas marcadas pelo calendário" },
  { icon: MessageSquare, text: "Chat direto entre nutricionista e paciente" },
];

/** Painel lateral das telas de login e cadastro (some em telas pequenas). */
export default function AuthAside({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <aside className="relative hidden w-[40%] overflow-hidden bg-gradient-to-br from-orange-500 to-orange-600 lg:flex">
      {/* círculos decorativos */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[40px] border-white/10" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/5" />

      <div className="relative flex w-full flex-col justify-center px-12 xl:px-16">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/95 shadow-lg">
          <img src={logo} alt="" className="h-9 w-9 object-contain" />
        </div>
        <h2 className="mt-8 text-3xl font-bold leading-tight text-white">{title}</h2>
        <p className="mt-3 max-w-sm text-orange-100">{subtitle}</p>

        <ul className="mt-10 space-y-4">
          {BENEFITS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm font-medium text-white">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Icon className="h-4 w-4 text-white" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
