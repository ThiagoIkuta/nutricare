import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  MessageSquare,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";

import Navbar from "../components/Navbar";

const FEATURES = [
  {
    icon: <ClipboardList className="h-5 w-5 text-orange-500" />,
    tint: "bg-orange-50",
    title: "Planos alimentares",
    description: "Dietas completas com refeições, quantidades e orientações — do zero ou a partir de modelos prontos.",
  },
  {
    icon: <Camera className="h-5 w-5 text-indigo-500" />,
    tint: "bg-indigo-50",
    title: "Diário de refeições",
    description: "O paciente envia a foto de cada refeição e o nutricionista avalia, comenta e acompanha o progresso.",
  },
  {
    icon: <CalendarDays className="h-5 w-5 text-teal-500" />,
    tint: "bg-teal-50",
    title: "Consultas",
    description: "Agenda com os horários do nutricionista; o paciente escolhe um horário livre direto no calendário.",
  },
  {
    icon: <BookOpen className="h-5 w-5 text-rose-500" />,
    tint: "bg-rose-50",
    title: "Livro de receitas",
    description: "Receitas públicas e privadas, sugeridas para cada refeição do plano e compartilháveis no chat.",
  },
  {
    icon: <ShoppingCart className="h-5 w-5 text-amber-500" />,
    tint: "bg-amber-50",
    title: "Lista de compras",
    description: "Gerada automaticamente a partir do plano, para o dia ou para a semana inteira.",
  },
  {
    icon: <MessageSquare className="h-5 w-5 text-sky-500" />,
    tint: "bg-sky-50",
    title: "Chat e lembretes",
    description: "Conversa direta entre nutricionista e paciente, com lembretes de refeição, água e medicação.",
  },
];

const PLANS = [
  {
    name: "Básico",
    price: "Grátis",
    period: "",
    description: "Para começar e explorar a plataforma.",
    features: ["Planos alimentares e modelos prontos", "Checklist da dieta para o paciente", "Lista de compras automática", "Chat com os pacientes"],
    cta: "Começar grátis",
    highlight: false,
  },
  {
    name: "Profissional",
    price: "R$ 49",
    period: "/mês",
    description: "Para nutricionistas em plena atividade.",
    features: ["Tudo do Básico", "Diário de refeições com fotos", "Consultas e agenda online", "Lembretes e notificações", "Relatórios de adesão em PDF"],
    cta: "Assinar agora",
    highlight: true,
  },
  {
    name: "Clínica",
    price: "R$ 129",
    period: "/mês",
    description: "Para equipes e clínicas de nutrição.",
    features: ["Tudo do Profissional", "Modelos de plano compartilhados", "Livro de receitas público da equipe", "Pacientes ordenados por prioridade de atenção"],
    cta: "Falar com vendas",
    highlight: false,
  },
];

// Prévia ilustrativa do app no topo da página (dados fictícios).
const PREVIEW_MEALS = [
  { name: "Café da manhã", time: "07:30", kcal: 380, done: true },
  { name: "Almoço", time: "12:30", kcal: 620, done: true },
  { name: "Lanche da tarde", time: "16:00", kcal: 210, done: true },
  { name: "Jantar", time: "19:30", kcal: 540, done: false },
];
const PREVIEW_WEEK = [72, 88, 64, 100, 92, 80, 86];

function AppPreview() {
  const done = PREVIEW_MEALS.filter((m) => m.done).length;
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      {/* sm:pb-20 deixa espaço livre no rodapé para o cartão flutuante não cobrir a lista */}
      <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-xl shadow-orange-500/10 sm:pb-20">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-400">Plano de hoje</p>
            <p className="font-semibold text-gray-900">Reeducação alimentar</p>
          </div>
          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600">
            {done}/{PREVIEW_MEALS.length} refeições
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
          <div className="h-full rounded-full bg-orange-500" style={{ width: `${(done / PREVIEW_MEALS.length) * 100}%` }} />
        </div>
        <ul className="mt-4 space-y-2">
          {PREVIEW_MEALS.map((m) => (
            <li key={m.name} className="flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-2.5">
              {m.done ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-gray-300" />
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-medium ${m.done ? "text-gray-800" : "text-gray-500"}`}>{m.name}</p>
                <p className="text-xs text-gray-400">{m.time}</p>
              </div>
              <span className="text-xs font-medium text-gray-400">{m.kcal} kcal</span>
            </li>
          ))}
        </ul>
      </div>

      {/* cartão flutuante de adesão */}
      <div className="absolute -bottom-10 -left-4 hidden w-56 rounded-2xl border border-gray-200 bg-white p-4 shadow-lg sm:block lg:-left-12">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-50">
            <TrendingUp className="h-4 w-4 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-gray-400">Adesão na semana</p>
            <p className="text-lg font-bold leading-none text-gray-900">83%</p>
          </div>
        </div>
        <div className="mt-3 flex h-10 items-end gap-1.5">
          {PREVIEW_WEEK.map((v, i) => (
            <div key={i} className="flex-1 rounded-t bg-orange-500" style={{ height: `${v}%`, opacity: 0.35 + v / 160 }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className="bg-gray-50 min-h-screen">
      <Navbar />

      {/* HERO */}
      <section className="home-hero relative overflow-hidden px-6 pt-16 pb-24 lg:pt-24 lg:pb-32">
        <div className="relative mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
              Plataforma de nutrição clínica
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-gray-900 md:text-5xl">
              Gerencie dietas e pacientes <span className="text-orange-500">com facilidade</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-gray-500 md:text-lg lg:mx-0">
              Crie planos alimentares personalizados, acompanhe a adesão e as refeições dos seus pacientes
              e marque consultas — tudo em um só lugar.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-orange-500/30 transition hover:bg-orange-600"
              >
                Começar grátis <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 transition hover:border-orange-300 hover:text-orange-500"
              >
                Já tenho conta
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-500 lg:justify-start">
              {["Grátis para começar", "Para nutricionistas e pacientes"].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-orange-500" /> {item}
                </li>
              ))}
            </ul>
          </div>

          <AppPreview />
        </div>
      </section>

      {/* FUNCIONALIDADES */}
      <section id="funcoes" className="px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <p className="text-center text-sm font-semibold uppercase tracking-wider text-orange-500">Funcionalidades</p>
          <h2 className="mt-2 text-center text-3xl font-bold tracking-tight text-gray-900">Tudo que você precisa</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-gray-500">
            Ferramentas pensadas para o dia a dia do nutricionista e do paciente.
          </p>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-gray-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md"
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${f.tint}`}>{f.icon}</div>
                <h3 className="mt-4 font-semibold text-gray-900">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-500">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="border-t border-gray-200 bg-white px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <p className="text-center text-sm font-semibold uppercase tracking-wider text-orange-500">Planos</p>
          <h2 className="mt-2 text-center text-3xl font-bold tracking-tight text-gray-900">Planos e preços</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-gray-500">Sem taxas ocultas. Cancele quando quiser.</p>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-2xl border p-6 ${
                  plan.highlight ? "border-orange-500 bg-white shadow-xl shadow-orange-500/10 ring-1 ring-orange-500" : "border-gray-200 bg-white"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-orange-500 px-3 py-0.5 text-xs font-semibold text-white">
                    Mais popular
                  </span>
                )}

                <p className="text-sm font-semibold text-gray-500">{plan.name}</p>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-gray-900">{plan.price}</span>
                  {plan.period && <span className="text-sm text-gray-400">{plan.period}</span>}
                </div>
                <p className="mt-2 text-sm text-gray-500">{plan.description}</p>

                <ul className="mt-6 flex-1 space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2 text-sm text-gray-600">
                      <Check className="h-4 w-4 shrink-0 text-orange-500" />
                      {feat}
                    </li>
                  ))}
                </ul>

                <Link
                  to="/register"
                  className={`mt-8 block rounded-xl py-2.5 text-center text-sm font-semibold transition ${
                    plan.highlight
                      ? "bg-orange-500 text-white hover:bg-orange-600"
                      : "border border-gray-300 text-gray-700 hover:border-orange-300 hover:text-orange-500"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-gray-200 px-6 py-8 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} NutriCare. Todos os direitos reservados.
      </footer>
    </div>
  );
}
