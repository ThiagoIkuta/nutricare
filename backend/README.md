# Nutri Backend

Backend da plataforma de acompanhamento nutricional NutriCare.

## Visão geral
Este backend é responsável por:
- autenticação de usuários via Supabase Auth
- validação de sessão e token no servidor
- perfil base e perfil específico por papel (`patient` ou `nutritionist`), incluindo foto e histórico de peso
- vínculos nutricionista-paciente, com convites e visão agregada dos pacientes
- planos alimentares, presets de planos e registro de adesão (itens consumidos por data)
- livro de receitas (públicas, privadas, de sistema e salvas)
- mensagens de texto, imagem e receita entre nutricionista e paciente (com "Aceitar e salvar" da receita recebida)
- lembretes recorrentes, notificações e preferências de notificação
- diário de refeições: fotos enviadas pelo paciente, avaliação do nutricionista (✓ / ⚠ / ✗) e conversa por foto
- consultas propostas por qualquer lado do vínculo, com confirmação, remarcação, cancelamento e conclusão
- agenda do nutricionista (dias, horários, duração padrão, endereço e link) e horários livres para o calendário do paciente

## Stack
- Python
- FastAPI + Uvicorn
- Pydantic / pydantic-settings
- Supabase (Auth, Postgres e Storage)
- pytest

## Estrutura do projeto

```text
backend/
├─ app/
│  ├─ api/
│  │  ├─ routes/
│  │  │  ├─ auth.py
│  │  │  ├─ care_link.py
│  │  │  ├─ diet.py
│  │  │  ├─ diet_preset.py
│  │  │  ├─ health.py
│  │  │  ├─ message.py
│  │  │  ├─ notification.py
│  │  │  ├─ profile.py
│  │  │  └─ reminder.py
│  │  └─ deps.py              # get_current_user (valida o JWT)
│  ├─ core/
│  │  ├─ config.py
│  │  └─ supabase.py          # clientes anon (Auth) e service role (dados)
│  ├─ schemas/                # contratos de entrada/saída por domínio
│  ├─ services/               # regras de negócio (+ recurrence.py e image_utils.py)
│  └─ main.py
├─ sql/                       # scripts SQL aplicados manualmente no Supabase
├─ scripts/                   # criação dos buckets do Supabase Storage
├─ tests/                     # testes pytest
├─ .env.example
├─ pytest.ini
├─ requirements.txt
└─ README.md
```

## Endpoints

Todos sob o prefixo `/api/v1` — 81 endpoints no total. A documentação interativa fica em `/docs` (Swagger).

| Domínio | Endpoints |
|---|---|
| Auth | `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| Perfil | `POST /profile/setup`, `GET /profile/me`, `GET /profile/me/details`, `PATCH /profile/me`, `POST /profile/me/avatar`, `GET /profile/weight-history`, `POST /profile/weight-entry`, `DELETE /profile/weight-entry/{date}` |
| Vínculos | `POST /care/links`, `GET /care/links`, `GET /care/invitations`, `POST /care/links/{id}/accept`, `POST /care/links/{id}/reject`, `GET /care/patients`, `GET /care/patients/overview` |
| Dietas | `POST /diet/plans`, `GET /diet/plans`, `GET /diet/plans/{id}`, `PATCH /diet/plans/{id}`, `DELETE /diet/plans/{id}`, `PUT /diet/plans/{id}/days/{day}/meals`, `PUT /diet/plans/{id}/meals`, `GET /diet/my-plan`, `GET /diet/my-plans`, `POST /diet/meal-items/{id}/toggle`, `GET /diet/my-plan/adherence` |
| Presets | `GET /diet/presets`, `POST /diet/presets`, `GET /diet/presets/{id}`, `PATCH /diet/presets/{id}`, `DELETE /diet/presets/{id}`, `POST /diet/presets/{id}/duplicate`, `POST /diet/presets/{id}/assign` |
| Mensagens | `GET /messages/links`, `GET /messages/unread-counts`, `GET /messages/{care_link_id}`, `POST /messages/{care_link_id}`, `POST /messages/{care_link_id}/attachment`, `POST /messages/{care_link_id}/recipe`, `POST /messages/{care_link_id}/{message_id}/accept-recipe`, `POST /messages/{care_link_id}/read` |
| Receitas | `GET /recipes?scope=` (`all`, `mine`, `saved` ou `public`), `POST /recipes`, `GET /recipes/{id}`, `PATCH /recipes/{id}`, `DELETE /recipes/{id}`, `POST /recipes/{id}/save`, `DELETE /recipes/{id}/save` |
| Lembretes | `GET /reminders`, `POST /reminders`, `PUT /reminders/{id}`, `DELETE /reminders/{id}` |
| Notificações | `GET /notifications`, `GET /notifications/unread-counts`, `POST /notifications/{id}/read`, `POST /notifications/read-all`, `GET /notifications/preferences`, `PUT /notifications/preferences` |
| Diário de refeições | `GET /meal-logs?patient_id=&start=&end=`, `POST /meal-logs` (multipart), `GET /meal-logs/{id}`, `PATCH /meal-logs/{id}`, `DELETE /meal-logs/{id}`, `PUT /meal-logs/{id}/reaction`, `POST /meal-logs/{id}/comments`, `DELETE /meal-logs/{id}/comments/{comment_id}` |
| Consultas | `GET /appointments?start=&end=`, `POST /appointments`, `PATCH /appointments/{id}`, `POST /appointments/{id}/confirm`, `POST /appointments/{id}/decline`, `POST /appointments/{id}/cancel`, `POST /appointments/{id}/complete` |
| Disponibilidade | `GET /availability/me`, `PUT /availability/me`, `GET /availability/slots?care_link_id=&start=&end=` |
| Health | `GET /health/` |

## Como rodar

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
# ou .venv\Scripts\activate no Windows
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Swagger em `http://localhost:8000/docs`.

## Testes

```bash
pytest
```

Hoje são 56 testes, e rodam sem `.env` (`tests/conftest.py` define variáveis fictícias): transições de status das consultas (`tests/test_appointment_rules.py`), horários livres e configurações de disponibilidade (`tests/test_availability_rules.py`), validações de entrada (`tests/test_validation.py`), cálculo de recorrência dos lembretes (`tests/test_recurrence.py`), regras de visibilidade/edição de presets (`tests/test_preset_service.py`) e de receitas, incluindo a cópia de receita aceita pelo chat (`tests/test_recipe_service.py`).

## Configuração do ambiente
Crie um arquivo `.env` com base no `.env.example`:

```env
SUPABASE_URL=            # Settings → API → Project URL
SUPABASE_KEY=            # chave anon (usada nas operações de Auth)
SUPABASE_SECRET_KEY=     # chave service_role — nunca expor no frontend
FRONTEND_URL=http://localhost:5173   # origem liberada no CORS
```

Opcionais (têm valor padrão em `app/core/config.py`): `PROJECT_NAME`, `ENVIRONMENT`, `API_V1_PREFIX` (padrão `/api/v1`) e `SUPABASE_SERVICE_ROLE_KEY` (alternativa a `SUPABASE_SECRET_KEY`).

## Banco de dados e Storage
Não há ferramenta de migrations. As alterações de schema mais recentes estão em `sql/` e devem ser aplicadas à mão no SQL Editor do Supabase:
- `0001_chat_attachments.sql` — anexos de imagem nas mensagens
- `0002_diet_plan_presets.sql` — tabela de presets + 5 presets padrão
- `0002_meal_completions.sql` — registro de adesão (itens consumidos por data)
- `0003_recipes.sql` — livro de receitas, receitas salvas, 24 receitas de sistema e receitas compartilhadas no chat
- `0004_meal_logs_appointments.sql` — diário de refeições (fotos e comentários) e consultas
- `0005_nutritionist_availability.sql` — agenda do nutricionista (sem linha = seg–sex, 09:00–18:00, 50 min)

Os buckets de imagem são criados pelos scripts `scripts/create_chat_attachments_bucket.py`, `scripts/create_avatars_bucket.py` e `scripts/create_meal_photos_bucket.py`.

As tabelas mais antigas (perfis, vínculos, planos, mensagens) e as de lembretes/notificações ainda não têm SQL versionado no repositório.

## Observações de implementação
- Todas as queries de dados usam o cliente `supabase_admin` (service role), que ignora o RLS de propósito: as permissões (papel do usuário, vínculo ativo, dono do recurso) são checadas nos services.
- Lembretes não têm worker em segundo plano: viram notificação quando o usuário consulta `/notifications` ou `/notifications/unread-counts`.
- Imagens do chat e fotos de refeição ficam em buckets privados e são entregues por signed URLs de curta duração; o tipo do arquivo é validado pelos bytes reais.
- Fotos de refeição e consultas usam instantes ISO com fuso (`timestamptz`); o frontend calcula dia/semana/mês no fuso do navegador.
- Os horários livres da agenda são calculados no fuso do nutricionista (`America/Sao_Paulo`) com `zoneinfo`; o pacote `tzdata` está no `requirements.txt` porque o Python no Windows não traz a base de fusos.
- Receitas compartilhadas no chat guardam uma cópia do conteúdo (`recipe_snapshot`) na mensagem, para continuar abrindo mesmo se a original for apagada ou ficar privada.
- Em produção, o backend roda no Render.

## Status
O backend cobre todo o domínio do MVP. Pendências:
- ampliar os testes automatizados para os services centrais
- paginação de listagens
- versionar o schema completo em `sql/`
- revisar o fuso horário usado no disparo de lembretes (o servidor usa `datetime.now()` sem fuso)

O login social (Google/Apple) é feito inteiramente no frontend, e o problema pendente nesse fluxo também está lá.

---

Veja também `docs/backend-current-status.md` e `docs/backend-architecture.md`.
