# Status Atual do Backend

> Última atualização: 30/11/2026

## Resumo do estágio atual

O backend cobre todo o domínio principal do produto e ganhou, entre agosto e novembro de 2026, sete frentes novas: **lembretes e notificações**, **presets de planos alimentares**, **envio de imagens (chat e foto de perfil)**, **adesão real à dieta** registrada no servidor (com dashboard agregado para o nutricionista), o **livro de receitas** (públicas/privadas, compartilhamento no chat), o **diário de refeições com fotos** avaliadas pelo nutricionista e o **agendamento de consultas** pela disponibilidade do nutricionista. Também tem testes automatizados e está publicado no Render.

Hoje o backend expõe **81 endpoints** distribuídos em 13 routers (`health`, `auth`, `profile`, `care_link`, `diet`, `diet_preset`, `message`, `recipe`, `reminder`, `notification`, `meal_log`, `appointment`, `availability`), todos registrados em `backend/app/main.py` sob o prefixo `/api/v1`.

## O que já foi implementado

### Infraestrutura
- FastAPI com organização em camadas (`routes` → `schemas` → `services` → `core`)
- Integração com Supabase via dois clientes: `supabase_public` (anon, usado em Auth) e `supabase_admin` (service role, usado em todas as queries de dados — contorna RLS de propósito)
- Supabase Storage para imagens (buckets `chat-attachments` e `avatars`)
- Scripts SQL em `backend/sql/` e de criação de buckets em `backend/scripts/` para reproduzir o ambiente
- Documentação Swagger automática e health check
- Deploy no Render (dependências `email-validator` e `python-multipart` adicionadas para isso)

### Autenticação (`/auth`) — 4 endpoints
- `POST /auth/signup` — cria usuário no Supabase Auth (email/senha)
- `POST /auth/login` — retorna `access_token` + `refresh_token`
- `POST /auth/refresh` — renova a sessão a partir do `refresh_token`
- `GET /auth/me` — retorna o usuário autenticado a partir do JWT

O login social (Google/Apple) **não passa pelo backend** — é feito pelo cliente Supabase no frontend.

### Perfil (`/profile`) — 8 endpoints
- `POST /profile/setup` — cria perfil base + perfil específico por papel
- `GET /profile/me` e `GET /profile/me/details` — perfil base e perfil completo por papel
- `PATCH /profile/me` — atualiza perfil base e sub-payloads (`nutritionist_profile`, `patient_profile`)
- `POST /profile/me/avatar` — **novo:** upload real de foto de perfil (multipart), reaproveitando a validação de imagem do chat
- `GET /profile/weight-history`, `POST /profile/weight-entry`, `DELETE /profile/weight-entry/{date}` — histórico de peso do paciente (JSON em `patient_profiles.weight_history`)

### Vínculo nutricionista-paciente (`/care`) — 7 endpoints
- `POST /care/links` — cria vínculo (direto ou como convite, via `send_invitation`); convite gera notificação para o paciente
- `GET /care/links` — lista vínculos do usuário autenticado
- `GET /care/invitations` — convites pendentes do paciente
- `POST /care/links/{id}/accept` / `POST /care/links/{id}/reject` — responde ao convite e notifica o nutricionista
- `GET /care/patients` — lista todos os pacientes do sistema (select de "vincular paciente")
- `GET /care/patients/overview` — **novo:** visão agregada do nutricionista em um único request: paciente, se tem plano ativo, adesão dos últimos 7 dias e mensagens não lidas

### Dietas (`/diet`) — 11 endpoints
- `POST /diet/plans` — cria plano (status `draft`, gera os 7 `diet_plan_days`)
- `GET /diet/plans` — lista planos do nutricionista
- `GET /diet/my-plans` / `GET /diet/my-plan` — histórico e plano ativo do paciente
- `GET /diet/plans/{id}` — detalhe do plano
- `PATCH /diet/plans/{id}` — atualiza metadados; notifica o paciente **apenas quando o plano é ativado**
- `PUT /diet/plans/{id}/days/{day_of_week}/meals` — substitui as refeições de um dia
- `PUT /diet/plans/{id}/meals` — replica as mesmas refeições para os 7 dias
- `DELETE /diet/plans/{id}` — remove o plano
- `POST /diet/meal-items/{id}/toggle` — **novo:** paciente marca/desmarca o consumo de um item numa data real (`meal_completions`)
- `GET /diet/my-plan/adherence` — **novo:** esperado × consumido por dia em um intervalo de datas

### Presets de planos alimentares (`/diet/presets`) — 7 endpoints (novo)
- `GET /diet/presets` e `GET /diet/presets/{id}` — lista/detalhe dos presets visíveis
- `POST /diet/presets`, `PATCH /diet/presets/{id}`, `DELETE /diet/presets/{id}` — CRUD dos presets do próprio nutricionista
- `POST /diet/presets/{id}/duplicate` — copia qualquer preset visível como preset próprio
- `POST /diet/presets/{id}/assign` — cria um plano alimentar para um paciente vinculado a partir do preset

Regras: só nutricionistas usam presets; presets padrão (`is_builtin`) são visíveis a todos e somente leitura; presets próprios são editáveis só pelo dono; presets `public` de outros nutricionistas são visíveis, mas não editáveis. O banco já vem com 5 presets padrão (ganho de massa, perda de peso, perda de peso vegano, low-carb/manutenção, definição muscular).

### Mensagens (`/messages`) — 8 endpoints
- `GET /messages/links` — conversas ativas, enriquecidas com `other_username` e `other_avatar_url` (foto de perfil)
- `GET /messages/{care_link_id}` — histórico da conversa (anexos retornam com signed URL de curta duração; receitas compartilhadas trazem o `recipe_snapshot` e o `accepted_recipe_id` do usuário atual)
- `POST /messages/{care_link_id}` — envia mensagem de texto
- `POST /messages/{care_link_id}/attachment` — envia imagem (multipart, bucket privado, validação de tipo por magic bytes, limite de 5 MB)
- `POST /messages/{care_link_id}/recipe` — **novo:** compartilha uma receita do livro (mensagem `message_type = "recipe"` com uma cópia do conteúdo no momento do envio)
- `POST /messages/{care_link_id}/{message_id}/accept-recipe` — **novo:** "Aceitar e salvar" — cria uma cópia privada da receita no livro de quem recebeu (só o destinatário pode aceitar; aceitar de novo devolve a mesma cópia)
- `POST /messages/{care_link_id}/read` — marca as mensagens do outro usuário como lidas
- `GET /messages/unread-counts` — não lidas agrupadas por `care_link_id`

### Livro de receitas (`/recipes`) — 7 endpoints (novo)
- `GET /recipes?scope=` — `all` (próprias + salvas + públicas/sistema, usado também na recomendação por refeição), `mine`, `saved` ou `public`
- `POST /recipes`, `GET /recipes/{id}`, `PATCH /recipes/{id}`, `DELETE /recipes/{id}` — CRUD das receitas do próprio usuário
- `POST /recipes/{id}/save` e `DELETE /recipes/{id}/save` — salvar / remover dos salvos uma receita pública de outra pessoa

Regras: pacientes e nutricionistas têm livro. Receitas `private` só o dono vê; `public` qualquer usuário logado vê; as 24 receitas de sistema (`is_builtin`, migradas do antigo arquivo do frontend) são públicas e somente leitura. Só o dono edita ou exclui. Ao excluir uma receita, as boxes já enviadas no chat continuam abrindo pelo snapshot.

### Lembretes (`/reminders`) — 4 endpoints (novo)
- `GET /reminders` — lista lembretes do paciente (nutricionista precisa informar `patient_id` e ter vínculo ativo; não vê os lembretes que o paciente criou para si)
- `POST /reminders`, `PUT /reminders/{id}`, `DELETE /reminders/{id}` — CRUD

Categorias: `meal`, `water`, `medication`, `custom`. Recorrência: `fixed_times` (lista de horários) ou `interval` (a cada N horas dentro de uma janela), com filtro de dias da semana. O próximo disparo (`next_fire_at`) é calculado em `services/recurrence.py`.

### Notificações (`/notifications`) — 6 endpoints (novo)
- `GET /notifications` — feed (lembretes vencidos, avisos do sistema e resumos de conversas com mensagens não lidas)
- `GET /notifications/unread-counts` — total de não lidas
- `POST /notifications/{id}/read` e `POST /notifications/read-all`
- `GET /notifications/preferences` e `PUT /notifications/preferences` — liga/desliga lembretes, chat e sistema, e define horário de silêncio

### Diário de refeições (`/meal-logs`) — 8 endpoints (novo)
- `POST /meal-logs` — paciente envia a foto (multipart, bucket privado `meal-photos`, 5 MB, tipo validado pelos bytes reais) com tipo de refeição, data/hora, e opcionalmente calorias, peso e observações
- `GET /meal-logs?patient_id=&start=&end=` — fotos de um período (instantes ISO com fuso); o nutricionista informa o paciente e precisa ter vínculo ativo
- `GET /meal-logs/{id}` — detalhe com a conversa
- `PATCH /meal-logs/{id}` e `DELETE /meal-logs/{id}` — só o paciente dono edita ou exclui (a foto sai do Storage)
- `PUT /meal-logs/{id}/reaction` — nutricionista avalia: `approved` (✓ verde), `warning` (⚠ amarelo), `rejected` (✗ vermelho) ou `null` para remover
- `POST /meal-logs/{id}/comments` e `DELETE /meal-logs/{id}/comments/{comment_id}` — conversa nos dois sentidos; cada um só apaga os próprios comentários

Cada foto nova, avaliação e comentário gera notificação (`meal_log`) para a outra parte.

### Consultas (`/appointments`) — 7 endpoints (novo)
- `GET /appointments?start=&end=` — consultas do usuário, como nutricionista ou paciente, com `awaiting_my_response`
- `POST /appointments` — qualquer lado de um vínculo ativo propõe uma consulta; nasce `pending`
  - **paciente:** envia só horário, modalidade e observações; o horário precisa ser um dos livres na disponibilidade do nutricionista; duração e local (endereço ou link) vêm das configurações dele; enviar duração ou local → 403
  - **nutricionista:** pode marcar fora da disponibilidade e ajustar duração e local daquela consulta (padrão: as configurações dele)
  - nenhuma consulta pode se sobrepor a outra pendente/confirmada do mesmo nutricionista (paciente → 422, nutricionista → 409)
- `POST /appointments/{id}/confirm` e `/decline` — só a parte que **não** propôs responde
- `PATCH /appointments/{id}` — remarcar/editar com as mesmas regras; volta para `pending`, aguardando a outra parte; mudar só o horário mantém o local ajustado
- `POST /appointments/{id}/cancel` — qualquer participante, enquanto pendente ou confirmada
- `POST /appointments/{id}/complete` — só o nutricionista, depois do horário de uma consulta confirmada

As transições ficam numa função pura (`next_status`) e a gravação é condicionada ao status lido, então duas respostas simultâneas não sobrescrevem uma à outra (a segunda recebe 409). Toda proposta, resposta, remarcação e cancelamento notifica a outra parte (`appointment`), com o horário no fuso de Brasília.

### Disponibilidade do nutricionista (`/availability`) — 3 endpoints (novo)
- `GET /availability/me` e `PUT /availability/me` — o nutricionista define dias de atendimento, horário de início e término, **duração padrão** das consultas, **endereço do consultório** e **link da chamada**. Sem configuração salva, vale o padrão: **segunda a sexta, 09:00–18:00, 50 min** (`is_default: true`)
- `GET /availability/slots?care_link_id=&start=&end=` — horários livres por dia (datas `YYYY-MM-DD`, até 62 dias), usados pelo calendário do paciente: blocos da duração padrão dentro da janela, só no futuro e sem sobrepor consultas abertas. Também devolve duração, endereço e se há link cadastrado

Os horários são calculados no fuso do nutricionista (`America/Sao_Paulo`), com `zoneinfo` — por isso `tzdata` entrou no `requirements.txt` (o Python no Windows não traz a base de fusos).

### Health — 1 endpoint
- `GET /health/`

## O que já foi testado com sucesso

- **Automatizado:** 56 testes pytest, executados também pelo CI (`.github/workflows/ci.yml`, GitHub Actions) em todo push e pull request para a `main` (recorrência de lembretes, permissões de presets e de receitas, cópia de receita aceita pelo chat, transições de status das consultas, horários livres e configurações de disponibilidade, e validações de entrada). Rodam sem `.env` — `tests/conftest.py` define variáveis fictícias.
- **Ponta a ponta (nov/2026):** 33 verificações da disponibilidade e do agendamento pelo calendário (padrão seg–sex 09–18, configuração, horários livres, conflitos, regras por papel, remarcação) e 57 verificações do diário de refeições e das consultas com um nutricionista e um paciente de teste — envio e download da foto, validações, filtros por período, permissões entre as contas, avaliações, conversa, notificações, exclusão com remoção do arquivo no Storage e o ciclo completo de uma consulta (solicitar, confirmar, remarcar, cancelar, recusar, concluir).
- **Concorrência:** o toggle de consumo foi testado com 30 chamadas simultâneas sem nenhum 500 (antes, duplo clique ou retry de rede podia quebrar na constraint `UNIQUE`).
- **Manual:** subida do servidor, fluxo completo de signup/login/refresh/me, setup e edição de perfil (incluindo histórico de peso e upload de avatar), vínculo com e sem convite, CRUD de planos (incluindo edição por dia), envio de texto e imagem no chat, lembretes, feed e preferências de notificação, presets.
- **Ponta a ponta com dados reais de teste:** toggle de consumo, cálculo de adesão e agregação do nutricionista conferidos contra a conta manual; exclusão/edição de plano após o paciente registrar adesão (antes dava 500, corrigido).

## O que ainda não foi implementado

- cobertura de testes para os services centrais (`diet`, `care_link`, `message`, `notification`) e para os fluxos de receita que dependem do banco
- moderação de receitas públicas (qualquer usuário pode publicar)
- lembrete automático antes das consultas (hoje só há notificação na proposta, resposta, remarcação e cancelamento)
- bloqueio de datas específicas na agenda (férias, feriados) e intervalo entre consultas
- paginação nas listagens (`GET /diet/plans`, `GET /care/links`, `GET /messages/{id}`, etc. retornam tudo de uma vez)
- rate limiting / proteção contra abuso nos endpoints públicos (`signup`, `login`)
- envio de notificações fora do app (push, e-mail) — hoje só existem no feed consultado pelo frontend
- SQL versionado para as tabelas antigas e para `reminders` / `notifications` / `notification_preferences`

## Limites da implementação atual

- **Login social não fecha sessão** (problema do frontend, ver [`frontend-current-status.md`](frontend-current-status.md)). O backend não precisa mudar para isso.
- **Lembretes só "disparam" quando o usuário consulta o feed.** Sem worker em segundo plano, um lembrete vencido vira notificação apenas na próxima chamada a `/notifications` ou `/notifications/unread-counts` (o frontend faz isso a cada 30s enquanto o app está aberto).
- **Fuso horário dos lembretes:** o disparo compara com `datetime.now()` do servidor. No Render o relógio está em UTC, enquanto os horários são cadastrados em horário de Brasília — vale confirmar esse comportamento antes de depender dos horários exatos.
- **Instabilidade do plano gratuito do Render:** cold start. O 500 intermitente sob requisições simultâneas, que aparecia como falso erro de CORS ou "Não foi possível carregar seu perfil", vinha da conexão HTTP/2 compartilhada do `supabase-py` e foi corrigido em dez/2026 (ver `backend-architecture.md`); o retry automático do frontend continua como proteção extra.
- Adesão registrada antes de 01/09/2026 vivia só no `localStorage` de cada paciente e não foi migrada.
- **Fuso das notificações de consulta:** o texto da notificação formata o horário fixo em UTC−3 (Brasília). Datas e períodos na API são instantes com fuso, então as telas mostram no fuso do navegador.
- **Fotos de refeição:** um nutricionista que perde o vínculo com o paciente deixa de ver as fotos e as conversas (permissão sempre calculada pelo vínculo ativo).

## Próximo marco lógico

1. Testes automatizados para `diet_service` (toggle/adesão/exclusão) e `care_link_service` (overview).
2. Versionar em `backend/sql/` o schema completo, para permitir subir um ambiente do zero.
3. Revisar fuso horário no cálculo/disparo de lembretes.
4. Paginação em mensagens e listagens do nutricionista.

## Estado do projeto em uma frase

O backend cobre todo o domínio do MVP e mais (lembretes, notificações, presets, imagens, adesão real, livro de receitas, diário de refeições com fotos e consultas pela disponibilidade do nutricionista), com 81 endpoints e testes automatizados das regras puras, faltando principalmente ampliar os testes, versionar o schema completo e adicionar paginação.
