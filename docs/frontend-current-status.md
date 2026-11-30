# Status Atual do Frontend

> Última atualização: 30/11/2026

## Resumo do estágio atual

O frontend é uma aplicação integrada de ponta a ponta com o backend. Além dos fluxos do MVP (autenticação, pacientes, planos, dieta, lista de compras, mensagens, perfil), ganhou entre agosto e novembro de 2026: **caixa de entrada de notificações, preferências e lembretes**, **presets de planos alimentares**, **envio de imagens no chat e upload de foto de perfil**, **checklist da dieta persistido no backend**, **visão agregada de pacientes** para o nutricionista, o **livro de receitas** (públicas/privadas, PDF, compartilhamento no chat), o **diário de refeições com fotos** avaliadas pelo nutricionista e as **consultas**. Também recebeu identidade visual própria (logo) e está publicado na Vercel.

A aplicação tem **29 rotas** (`frontend/src/routes/index.tsx`), das quais 25 ficam atrás do guard `RequireAuth`.

## O que já foi implementado

### Estrutura da aplicação
- Vite + React 19 + TypeScript + Tailwind
- React Router DOM v7, com rotas protegidas via `<RequireAuth />`; usuário logado que abre `/login` ou `/register` vai direto para `/app`
- Axios centralizado em `lib/api.ts`: retry automático (até 2x) em falhas de rede e refresh do JWT em 401 com singleton `refreshPromise`
- Token aplicado de forma síncrona no `AuthProvider` (corrige a corrida em que a primeira chamada de uma página saía sem `Authorization` e caía em modo demo)
- Componentes reutilizáveis: `BackLink`, `ToggleSwitch`, `MealsEditor`, `FoodSearch`, `ReminderForm`, `PresetsTab`, `RecipeView`, `RecipeForm`, `RecipeModal`, `RecipeChatBox`, `RecipePickerModal`, `ShareRecipeModal`, `MealLogForm`, `MealLogDetailModal`, `MealLogSummary`, `AppointmentForm`, `UpcomingAppointments`, `AvailabilityCalendar`, `AvailabilitySettingsModal`, `AppHeader`, `ThemeToggle`, `AuthAside`, `UserAvatar`
- Identidade visual: logo na navbar, login, cadastro, dashboard e favicon; laranja como cor primária; botões de ação principal em laranja (antes amarelos)
- **Tema claro e escuro:** interruptor com ícones de sol e lua no canto superior direito da barra superior de todas as telas (inclusive landing, login, cadastro e configuração inicial do perfil). O tema claro é o padrão; a escolha fica salva no navegador. A impressão (PDFs) continua sempre clara.

### Telas públicas
- `/` — landing page (hero, funcionalidades, planos de preço)
- `/login`, `/register` — autenticação por email/senha, com navbar pública
- `/auth/callback` — callback do login social (ver limitações)

### Telas autenticadas — Nutricionista
- `/app/pacientes` — vínculos (direto ou via convite) e **visão agregada dos pacientes ativos**, ordenada por quem precisa de atenção primeiro (sem plano, depois menor adesão), com badge de adesão dos últimos 7 dias e contador de mensagens não lidas
- `/app/dietas` — abas **Planos** e **Presets**
- `/app/dietas/nova`, `/app/dietas/:id`, `/app/dietas/:id/editar` — criação (autocomplete TACO), detalhe com editor inline por dia, edição de metadados
- `/app/dietas/presets/novo`, `/app/dietas/presets/:id/editar` — criação/edição de presets; na aba de presets é possível duplicar, excluir e atribuir um preset a um paciente
- `/app/lembretes` — lembretes dos pacientes vinculados

### Telas autenticadas — Paciente
- `/app/minha-dieta` — checklist diário salvo no backend por data real (atualização otimista, erro visível se falhar), gráfico de adesão semanal com dados do servidor, histórico de peso e botão **"Ver receitas"** em cada refeição, que sugere receitas do livro do usuário (próprias, salvas e públicas)
- `/app/lista-de-compras` — gerada a partir do plano ativo, toggle dia/semana, itens manuais, compartilhamento via WhatsApp
- `/app/meus-planos` — histórico de planos (ativo + anteriores)
- `/app/relatorio-adesao` — relatório de adesão da semana atual em PDF (`window.print()`), com dados do servidor
- `/app/lembretes` — lembretes próprios (refeição, água, medicação, outro), por horários fixos ou intervalo, com dias da semana e switch de ativo/inativo

### Livro de receitas (paciente e nutricionista)
- `/app/receitas` — abas **Todas / Minhas / Salvas / Públicas**, busca por nome ou ingrediente, selo de origem (Minha, Salva, Pública, Sistema) e autor
- `/app/receitas/nova`, `/app/receitas/:id/editar` — formulário com título, descrição, indicação de refeição, tempo, porções, ingredientes (autocomplete TACO ou texto livre, com prévia de kcal e macros), passos e switch **pública/privada**
- `/app/receitas/:id` — detalhe com **Editar** e **Excluir** (dono), **Salvar no meu livro / remover** (receitas públicas de outros), **Compartilhar no chat** (escolhe a conversa) e **Exportar PDF**
- `/app/receitas/:id/imprimir` — versão para impressão / PDF (`window.print()`)
- 24 receitas de sistema, públicas e somente leitura, disponíveis para todos

### Diário de refeições (`/app/refeicoes`)
- **Paciente:** botão **Enviar foto** — escolhe/tira a foto e informa o tipo de refeição (sugerido pelo horário), data e hora, e opcionalmente calorias, peso e observações (ex.: "troquei a maçã por pera"). Pode editar e excluir os próprios registros.
- **Nutricionista:** escolhe o paciente (ou chega pelo botão **Refeições** em `/app/pacientes`) e, em cada foto, avalia com **✓ Aprovada**, **⚠ Atenção** ou **✗ Reprovada** (clicar de novo remove).
- **Conversa** em cada foto: o nutricionista orienta ou parabeniza, e o paciente pode responder; cada um apaga os próprios comentários.
- **Navegação por Dia / Semana / Mês**, com setas e "Hoje". Fotos agrupadas por dia, com miniatura, horário, avaliação e número de comentários.
- **Progresso do período:** fotos enviadas, avaliadas, % de aprovação, atenção/reprovadas e gráfico de barras empilhadas por dia (semana) ou por semana (mês), com os números de cada coluna ao passar o mouse.
- Notificações de foto nova, avaliação e comentário abrem direto a foto.

### Consultas (`/app/consultas`)
- **Disponibilidade (nutricionista):** quadro **Sua disponibilidade** com o botão **Editar disponibilidade** — dias de atendimento, horário de início e término, **duração padrão** das consultas, **endereço do consultório** e **link da chamada**. Sem configuração, vale o padrão **segunda a sexta, 09:00–18:00, 50 min**, e o quadro avisa isso.
- **Paciente solicita pelo calendário:** escolhe nutricionista e modalidade, vê um **calendário do mês** com os dias disponíveis destacados, escolhe o dia e um dos horários livres. Não escolhe duração nem escreve endereço/link — o formulário só mostra o que o nutricionista definiu.
- **Nutricionista marca** com data e hora livres, duração e local já preenchidos com a disponibilidade dele (pode ajustar só para aquela consulta).
- A outra parte **confirma** ou **recusa**; qualquer um pode **remarcar** (volta a aguardar confirmação) ou **cancelar**; o nutricionista marca como **realizada** depois do horário.
- Página dividida em **Aguardando sua resposta**, **Próximas consultas** e **Histórico**, com contadores no topo e link clicável para consultas online.
- **Dashboard:** painel **Próximas consultas** com as 3 mais próximas e um aviso quando há consultas aguardando confirmação.

### Telas comuns
- `/app` — Dashboard com o painel de próximas consultas e cards por papel (incluindo Lembretes, Livro de Receitas, Diário de refeições e Consultas), badges de mensagens e de notificações não lidas, banner de convites pendentes; erro ao carregar perfil tem tela própria com "tentar novamente"
- `/profile/setup`, `/profile/edit` — onboarding e edição completa de perfil, com **upload real de foto**
- `/app/mensagens` — chat por polling (5s), com **fotos de perfil** (na lista de conversas, no cabeçalho e ao lado das mensagens da outra pessoa; iniciais quando não há foto), **envio de imagens** (validação no cliente, preview na bolha), **envio de receitas** (botão de chapéu de chef → escolhe uma receita do livro), indicador de lida e notificação nativa do navegador com a aba em segundo plano. A receita aparece como uma **box** com "Ver receita" e, para quem recebeu, **"Aceitar e salvar"** — que cria uma cópia privada no livro e passa a mostrar "Salva no seu livro →"
- `/app/notificacoes` — caixa de entrada (lembretes, avisos de convite/plano, resumos de conversas), marcar como lida / marcar todas
- `/app/notificacoes/preferencias` — liga/desliga categorias e define horário de silêncio

### Login social (Google / Apple) — parcialmente funcional
- Os botões "Entrar com Google" e "Entrar com Apple" em `Login.tsx` chamam `supabase.auth.signInWithOAuth` e redirecionam para o provedor (Apple depende de o provider estar configurado no Supabase).
- O retorno cai em `/auth/callback` (`AuthCallback.tsx`), que tenta extrair a sessão via `supabase.auth.getSessionFromUrl()`.
- **Esse método não existe no `@supabase/supabase-js` v2** (era da v1), e o cliente está com `detectSessionInUrl: false`. A chamada sempre cai no branch de erro, mostra "Falha ao processar callback de autenticação." e volta para `/login` após 2 segundos.
- O commit `0161d0c` ("botão de login com google 100% funcional") alterou apenas o `.env.example` — o código do callback continua o mesmo.

## O que já foi testado com sucesso

Validado manualmente: build e dev server, navegação pelas rotas, cadastro/login/logout por email-senha, criação e edição de plano (incluindo edição por dia e "aplicar para todos os dias"), presets (criar, editar, duplicar, atribuir), checklist da dieta persistindo após F5, gráfico de adesão, relatório de adesão com dados reais, lista de compras, mensagens com imagem, notificações, preferências e lembretes, edição de perfil com upload de foto.

Verificado com Playwright no navegador: upload de imagem no chat, matching de receitas nas refeições de exemplo, dashboard agregado e persistência do checklist.

Livro de receitas (out/2026): API testada ponta a ponta com duas contas e telas validadas manualmente.

Diário de refeições e consultas (nov/2026): API testada ponta a ponta com duas contas (57 verificações) e telas validadas manualmente.

> Disponibilidade e calendário de agendamento (nov/2026): API testada ponta a ponta com duas contas (33 verificações); build e lint passam, mas as telas ainda precisam do roteiro manual — configurar a disponibilidade como nutricionista e solicitar/remarcar uma consulta pelo calendário como paciente.

> Tema escuro (nov/2026): build e lint passam e todas as classes de cor usadas têm par no tema escuro; falta conferir visualmente as telas no tema escuro.

## O que ainda não foi implementado

- conclusão do login social (Google e Apple)
- testes automatizados (unitários ou E2E)
- paginação ou virtualização em listas que podem crescer (planos, pacientes, mensagens, notificações, receitas)
- foto nas receitas
- visão de agenda (calendário) das consultas já marcadas — hoje o calendário existe só para escolher horário; as marcadas aparecem em listas
- lembrete automático antes da consulta e bloqueio de datas específicas (férias, feriados)
- comparação de progresso entre períodos no diário de refeições (ex.: semana atual × anterior)
- sincronização da lista de compras entre dispositivos (ainda em `localStorage`)
- notificações push reais (hoje as notificações só aparecem com o app aberto, via polling)

## Limites da implementação atual

- **CI com o lint falhando:** o workflow `.github/workflows/ci.yml` (GitHub Actions, adicionado pela equipe em nov/2026) roda `npm run lint` e `npm run build` em todo push e pull request para a `main`. O build passa, mas o lint tem 4 erros antigos — 1 em `FoodSearch.tsx` (atualiza estado dentro de um efeito) e 3 em `Login.tsx` (uso de `any` no login social) —, então o job de frontend fica vermelho até eles serem corrigidos.

- **Login social não fecha sessão** — lacuna mais visível; causa exata descrita acima.
- **Macros de receitas são estimativas:** só ingredientes que batem com a base TACO local entram na conta; unidades diferentes de g/ml contam como porções do tamanho padrão do alimento.
- **Instabilidade do backend no plano gratuito do Render** (cold start, conexões derrubadas). O retry automático reduz o problema, mas a primeira carga ainda pode ser lenta.
- Sem testes automatizados, regressões de UI só são percebidas manualmente.
- Dependências não usadas em `package.json` (`firebase`, `@react-oauth/google`).

## Próximo passo natural

1. Corrigir `AuthCallback.tsx`: usar `supabase.auth.exchangeCodeForSession(window.location.href)` (fluxo PKCE da v2) ou habilitar `detectSessionInUrl: true` e ouvir `onAuthStateChange`.
2. Começar testes automatizados pelos fluxos críticos (login, criação de plano, checklist da dieta, compartilhamento de receita).
3. Remover dependências não usadas.

## Estado do projeto em uma frase

O frontend cobre todos os fluxos do MVP e mais (notificações, lembretes, presets, imagens, livro de receitas, diário de refeições com fotos, consultas, adesão real e visão agregada do nutricionista), publicado na Vercel, faltando principalmente fechar o login social e adicionar testes automatizados.
