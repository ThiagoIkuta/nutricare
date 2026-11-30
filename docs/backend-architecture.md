# Arquitetura do Backend

## Visão geral

O backend é organizado em camadas para separar responsabilidades e permitir que o domínio cresça sem virar um conjunto de arquivos misturados. A estrutura cobre hoje 12 domínios do produto: autenticação, perfil, vínculo nutricionista-paciente, dietas (incluindo adesão real), presets de planos alimentares, livro de receitas, mensagens (texto, imagem e receita), lembretes, notificações, diário de refeições com fotos, consultas e disponibilidade do nutricionista.

A arquitetura segue esta ideia:

- `routes` recebem e expõem as requisições HTTP
- `schemas` definem os contratos de entrada e saída
- `services` concentram a regra de negócio
- `core` centraliza configuração e integração com Supabase

## Tecnologias utilizadas

- FastAPI
- Python
- Pydantic (+ `email-validator` para `EmailStr`)
- `python-multipart` (upload de imagens)
- Supabase (Auth + Postgres + Storage via `supabase-py`)
- `zoneinfo` + `tzdata` (horários da agenda no fuso do nutricionista)
- pytest
- Swagger / OpenAPI

## Organização do projeto

```text
backend/
├─ app/
│  ├─ main.py
│  ├─ core/
│  │  ├─ config.py
│  │  └─ supabase.py              # clientes public (anon) e admin (service role) + tipos (TypedDict/Protocol)
│  ├─ api/
│  │  ├─ deps.py                  # get_current_user — valida JWT via Supabase
│  │  └─ routes/
│  │     ├─ health.py
│  │     ├─ auth.py               # signup / login / refresh / me
│  │     ├─ profile.py            # setup / me / details / update / avatar / histórico de peso
│  │     ├─ care_link.py          # links / invitations / accept / reject / patients / patients/overview
│  │     ├─ diet.py               # plans CRUD / my-plan / my-plans / meals por dia / toggle de item / adesão
│  │     ├─ diet_preset.py        # presets CRUD / duplicate / assign
│  │     ├─ message.py            # links / mensagens / send / attachment / recipe / accept-recipe / read / unread-counts
│  │     ├─ recipe.py             # livro de receitas: CRUD / salvar / remover dos salvos
│  │     ├─ reminder.py           # lembretes CRUD
│  │     ├─ notification.py       # feed / unread-counts / read / read-all / preferences
│  │     ├─ meal_log.py           # diário de refeições: fotos / avaliação / comentários
│  │     ├─ appointment.py        # consultas: propor / confirmar / recusar / remarcar / cancelar / concluir
│  │     └─ availability.py       # disponibilidade do nutricionista + horários livres
│  ├─ schemas/
│  │  ├─ auth.py / profile.py / care_link.py / diet.py / message.py
│  │  ├─ preset.py
│  │  ├─ recipe.py
│  │  ├─ reminder.py
│  │  ├─ notification.py
│  │  ├─ meal_log.py
│  │  ├─ appointment.py
│  │  └─ availability.py
│  └─ services/
│     ├─ profile_service.py
│     ├─ care_link_service.py
│     ├─ diet_service.py
│     ├─ preset_service.py
│     ├─ recipe_service.py        # livro de receitas + cópia de receita aceita no chat
│     ├─ message_service.py
│     ├─ reminder_service.py
│     ├─ notification_service.py
│     ├─ meal_log_service.py      # fotos no bucket meal-photos, avaliação, conversa
│     ├─ appointment_service.py   # consultas + regra de transição de status (next_status)
│     ├─ availability_service.py  # dias/horário/duração/local do nutricionista, horários livres (compute_slots)
│     ├─ link_utils.py            # consultas de vínculo ativo e perfis, usadas pelos dois acima
│     ├─ validation.py            # instantes ISO com fuso, números opcionais, textos
│     ├─ recurrence.py            # cálculo puro do próximo disparo de um lembrete
│     └─ image_utils.py           # validação de imagem (tamanho + magic bytes), usada no chat e no avatar
├─ sql/                           # scripts SQL aplicados manualmente no Supabase
│  ├─ 0001_chat_attachments.sql
│  ├─ 0002_diet_plan_presets.sql
│  ├─ 0002_meal_completions.sql
│  ├─ 0003_recipes.sql             # receitas, salvos, 24 receitas de sistema, receita no chat
│  ├─ 0004_meal_logs_appointments.sql  # diário de refeições, comentários e consultas
│  └─ 0005_nutritionist_availability.sql  # disponibilidade do nutricionista
├─ scripts/                       # criação dos buckets do Supabase Storage
│  ├─ create_chat_attachments_bucket.py
│  ├─ create_avatars_bucket.py
│  └─ create_meal_photos_bucket.py
├─ tests/
│  ├─ test_recurrence.py
│  ├─ test_preset_service.py
│  ├─ test_recipe_service.py
│  ├─ test_appointment_rules.py
│  ├─ test_availability_rules.py
│  ├─ test_validation.py
│  └─ conftest.py              # variáveis fictícias: testes rodam sem .env
├─ pytest.ini
└─ requirements.txt
```

### Responsabilidades por camada

- `main.py` inicializa a aplicação FastAPI, configura CORS (origem única via `FRONTEND_URL`) e registra os 13 routers (`health`, `auth`, `profile`, `care_link`, `diet`, `diet_preset`, `message`, `recipe`, `reminder`, `notification`, `meal_log`, `appointment`, `availability`) sob o prefixo `/api/v1`
- `core` concentra configuração (`config.py`) e os dois clientes Supabase (`supabase.py`)
- `api/routes` expõe os endpoints HTTP de cada domínio
- `api/deps.py` centraliza a validação de JWT compartilhada por todas as rotas autenticadas
- `schemas` define os contratos de entrada/saída por domínio
- `services` implementa a lógica de negócio e conversa diretamente com o Supabase; `recurrence.py` e `image_utils.py` são utilitários puros compartilhados entre services

## Fluxo da aplicação

1. `main.py` sobe a aplicação e registra os routers.
2. As rotas recebem a requisição HTTP.
3. `api/deps.get_current_user` valida o JWT no Supabase e identifica o usuário.
4. Os schemas validam e estruturam os dados de entrada/saída.
5. Os services executam a regra de negócio e falam com o Supabase via `supabase_admin` (bypassa RLS de propósito — o backend é a camada segura entre frontend e banco). Toda checagem de permissão (papel do usuário, vínculo ativo, dono do preset etc.) é feita nos services.

## Decisões técnicas relevantes

- Separação por camadas para manter o domínio organizado e reduzir acoplamento.
- FastAPI pela tipagem, validação automática e documentação Swagger.
- `supabase_admin` (service role) é usado em todas as queries de dados, enquanto `supabase_public` (anon) é reservado para as operações de Auth — o backend é a única camada com acesso direto ao banco.
- `core/supabase.py` define `TypedDict`/`Protocol` (`SupabaseUser`, `SupabaseSession`, `SupabaseClientProtocol`) para dar tipagem estável sobre um SDK fracamente tipado. A extração de usuário/sessão aceita os objetos Pydantic que o `supabase-py` realmente retorna (antes exigia `dict` e quebrava login/signup).
- **Permissões baseadas em `care_links`**: nutricionista só age sobre pacientes com vínculo ativo (lembretes, adesão, planos); paciente só age sobre os próprios dados.
- **Notificações com "lazy tick"**: não há worker em segundo plano. Os lembretes vencidos são materializados como notificações no momento em que o usuário consulta `GET /notifications` ou `GET /notifications/unread-counts` (o frontend faz polling a cada 30s). O tick é idempotente sob concorrência e respeita as preferências (`reminders_enabled`, horário de silêncio).
- **Resumos de chat sintetizados**: o feed de notificações inclui entradas `chat_summary` (id em string, ex.: `"chat-42"`) geradas na hora a partir das mensagens não lidas, sem persistir linha na tabela `notifications`.
- **Falha de notificação não derruba o fluxo principal**: notificações de convite e de plano ativado são disparadas em `try/except`, isoladas do fluxo de vínculo/dieta.
- **Uploads privados com signed URL**: imagens do chat e avatares vão para buckets do Supabase Storage; o tipo declarado é validado contra os magic bytes reais, a leitura é limitada ao tamanho máximo + 1 byte e, se o insert falhar depois do upload, o objeto órfão é removido. Anexos de chat são servidos por signed URLs de curta duração.
- **Adesão por data real**: o consumo de cada item é registrado em `meal_completions` (paciente + item + data), permitindo histórico real e agregação para o nutricionista. Antes de apagar `meal_items` (exclusão de plano ou substituição de refeições), os registros de adesão correspondentes são removidos, já que a FK não tem `ON DELETE CASCADE`.
- **Presets**: planos-modelo guardam as refeições como JSON (`meals_json`) no mesmo formato de `MealCreate`; ao atribuir um preset a um paciente, o JSON é revalidado e, se inválido, a API responde 422 em vez de 500.
- **Toggle de consumo atômico**: em vez de "verifica se existe → insere ou remove", o toggle tenta o `INSERT` direto e trata a violação de unicidade (`23505`) como "já existia, então remove" — sem janela de corrida entre leitura e escrita.
- **Livro de receitas**: receitas guardam tipos de refeição, ingredientes e passos em colunas `jsonb`. Visibilidade segue o mesmo modelo dos presets (`_is_visible` / `_can_edit`): sistema, dono ou pública. Receitas públicas de outros podem ser "salvas" (`recipe_saves`, só referência); a lista `scope=all` (próprias + salvas + públicas) é a base da recomendação por refeição, calculada no frontend.
- **Receita no chat por snapshot**: ao compartilhar, a mensagem guarda `recipe_id` (vira `NULL` se a original for apagada) e `recipe_snapshot` (conteúdo no momento do envio). "Aceitar e salvar" cria uma cópia **privada** a partir do snapshot, marcada com `source_message_id`, o que torna a operação idempotente e permite ao chat mostrar "Salva no seu livro".
- **Diário de refeições**: as fotos ficam no bucket privado `meal-photos` (servidas por signed URL), e a permissão é sempre calculada pelo vínculo **ativo** entre nutricionista e paciente — não há `care_link_id` no registro, então qualquer nutricionista vinculado vê o histórico inteiro, e quem perde o vínculo deixa de ver. Datas são instantes com fuso (`timestamptz`); o frontend calcula os limites de dia/semana/mês no fuso do navegador e manda como ISO, e o resumo de progresso é calculado no cliente a partir da lista.
- **Consultas com proposta e confirmação**: qualquer lado do vínculo propõe (`requested_by`); só o outro lado confirma ou recusa; remarcar volta a `pending` com quem remarcou como novo proponente. As regras ficam na função pura `next_status` (testada) e o `UPDATE` filtra pelo status lido, o que evita que duas respostas simultâneas se sobrescrevam (a segunda recebe 409).
- **Agenda pela disponibilidade do nutricionista**: cada nutricionista tem uma linha em `nutritionist_availability` (dias, janela, duração padrão, endereço, link, fuso); sem linha, vale o padrão do código (seg–sex, 09:00–18:00, 50 min). Os horários livres são calculados sob demanda pela função pura `compute_slots` — blocos da duração padrão dentro da janela, no fuso do nutricionista (`zoneinfo` + `tzdata`), descartando passados e os que se sobrepõem a consultas abertas — e nada é materializado no banco. O paciente só agenda em um desses horários e nunca define duração, endereço ou link; o nutricionista pode sair da grade, mas não sobrepor consultas.
- **Notificações à prova de falha**: `NotificationService.notify_safe` envolve o envio em `try/except`, para que uma notificação com problema nunca derrube a ação principal (foto, avaliação, comentário, consulta).
- **Conexão com o Supabase em HTTP/1.1**: `core/supabase.py` passa a cada cliente Supabase um `httpx.Client` próprio com `http2=False` e pool de conexões. O padrão do `supabase-py` (HTTP/2 numa conexão compartilhada) falhava com `httpx.ReadError` quando as threads do FastAPI faziam chamadas ao mesmo tempo — 500 intermitente em telas que disparam várias requisições juntas, como o Dashboard.
- O login social (Google/Apple) é resolvido inteiramente no frontend via Supabase JS — o backend não tem rota de OAuth, só recebe a sessão resultante como qualquer outra.

## Banco de dados

O banco vive no Supabase. Não há ferramenta de migrations: a partir de agosto/2026, as alterações de schema novas passaram a ser registradas em `backend/sql/` (aplicadas à mão no SQL Editor) e os buckets de Storage em `backend/scripts/`. As tabelas mais antigas continuam sem SQL versionado.

Tabelas usadas pelos services:

| Tabela | Domínio | Versionada em `sql/`? |
|---|---|---|
| `profiles`, `nutritionist_profiles`, `patient_profiles` | perfil | não |
| `care_links` | vínculo | não |
| `diet_plans`, `diet_plan_days`, `meals`, `meal_items` | dietas | não |
| `meal_completions` | adesão | sim (`0002_meal_completions.sql`) |
| `diet_plan_presets` | presets (+ 5 presets padrão) | sim (`0002_diet_plan_presets.sql`) |
| `recipes`, `recipe_saves` (+ 24 receitas de sistema) | livro de receitas | sim (`0003_recipes.sql`) |
| `meal_logs`, `meal_log_comments` | diário de refeições | sim (`0004_meal_logs_appointments.sql`) |
| `appointments` | consultas | sim (`0004_meal_logs_appointments.sql`) |
| `nutritionist_availability` | disponibilidade do nutricionista | sim (`0005_nutritionist_availability.sql`) |
| `messages` (colunas `attachment_url`, `recipe_id`, `recipe_snapshot`; tipos `image` e `recipe`) | mensagens | parcial (`0001_chat_attachments.sql`, `0003_recipes.sql`) |
| `reminders`, `notifications`, `notification_preferences` | lembretes/notificações | não |

Buckets do Storage: `chat-attachments` e `meal-photos` (privados, só imagens, 5 MB) e `avatars`.

## Instruções de instalação

Dentro da pasta `backend`:

```bash
python -m venv .venv
.venv\Scripts\activate        # Windows (ou source .venv/bin/activate)
pip install -r requirements.txt
```

Copie `.env.example` para `.env` e preencha `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SECRET_KEY` e `FRONTEND_URL`. Em um projeto Supabase novo, aplique os arquivos de `sql/` e rode os scripts de `scripts/` para criar os buckets.

## Instruções de execução

```bash
uvicorn app.main:app --reload   # desenvolvimento — Swagger em http://localhost:8000/docs
pytest                          # testes automatizados
```

Em produção, o backend roda no Render (plano gratuito — sujeito a cold start).

## Evidências de testes

- **Automatizados (pytest):** 56 testes — transições de status das consultas (`test_appointment_rules.py`), horários livres e configurações de disponibilidade (`test_availability_rules.py`), validações de entrada (`test_validation.py`), cálculo de recorrência dos lembretes (`test_recurrence.py`, horários fixos e intervalo), regras de visibilidade/edição de presets (`test_preset_service.py`) e de receitas, incluindo a montagem do snapshot e da cópia aceita pelo chat (`test_recipe_service.py`).
- **Manuais / ponta a ponta:** todos os domínios foram validados manualmente via API e navegador; as features mais recentes (upload de imagem, dashboard agregado, livro de receitas, diário de refeições e consultas) foram testadas ponta a ponta contra a API real com contas de teste. Detalhes em [`backend-current-status.md`](backend-current-status.md).

## Estado atual

O backend cobre todo o domínio funcional do MVP e já foi além dele (lembretes, notificações, presets, adesão real). Ver [`backend-current-status.md`](backend-current-status.md) para o detalhamento endpoint a endpoint e as limitações conhecidas.

## Próximo passo natural

Ampliar a cobertura de testes automatizados para os services centrais (`diet_service`, `care_link_service`, `notification_service`), versionar em `sql/` as tabelas que ainda só existem no painel do Supabase e revisar o uso de fuso horário no disparo de lembretes.
