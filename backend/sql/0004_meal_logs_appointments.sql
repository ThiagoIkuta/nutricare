-- Diário de refeições com fotos + consultas (feat: fotos de refeição para
-- avaliação do nutricionista e agendamento de consultas).
-- Apply by hand via the Supabase SQL Editor — this repo has no migration
-- tool wired up (see 0001_chat_attachments.sql for the same note).
--
-- Também é preciso criar o bucket privado "meal-photos" no Storage:
--   cd backend && python scripts/create_meal_photos_bucket.py

-- ── Diário de refeições ────────────────────────────────────────────────────
-- Uma linha por foto enviada pelo paciente. Qualquer nutricionista com vínculo
-- ATIVO com o paciente pode ver, reagir e comentar (checado no backend).
CREATE TABLE IF NOT EXISTS meal_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id uuid NOT NULL REFERENCES profiles(id),
  meal_type text NOT NULL,                  -- "Café da manhã", "Almoço", ...
  eaten_at timestamptz NOT NULL,            -- quando a refeição foi feita
  photo_path text NOT NULL,                 -- caminho no bucket privado meal-photos
  kcal numeric,
  weight_g numeric,
  notes text,                               -- ex.: "troquei a maçã por pera"
  reaction text,                            -- avaliação do nutricionista
  reacted_by uuid REFERENCES profiles(id),
  reacted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE meal_logs DROP CONSTRAINT IF EXISTS meal_logs_reaction_check;
ALTER TABLE meal_logs ADD CONSTRAINT meal_logs_reaction_check
  CHECK (reaction IS NULL OR reaction = ANY (ARRAY['approved'::text, 'warning'::text, 'rejected'::text]));

CREATE INDEX IF NOT EXISTS idx_meal_logs_patient_eaten ON meal_logs(patient_id, eaten_at);

-- Conversa sobre cada foto (nutricionista e paciente).
CREATE TABLE IF NOT EXISTS meal_log_comments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meal_log_id bigint NOT NULL REFERENCES meal_logs(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meal_log_comments_log ON meal_log_comments(meal_log_id, created_at);

-- ── Consultas ──────────────────────────────────────────────────────────────
-- Qualquer um dos lados do vínculo pode propor uma consulta (requested_by);
-- o outro lado confirma ou recusa. Remarcar volta o status para "pending",
-- com quem remarcou como novo requested_by.
CREATE TABLE IF NOT EXISTS appointments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  care_link_id bigint NOT NULL REFERENCES care_links(id),
  nutritionist_id uuid NOT NULL REFERENCES profiles(id),
  patient_id uuid NOT NULL REFERENCES profiles(id),
  requested_by uuid NOT NULL REFERENCES profiles(id),
  starts_at timestamptz NOT NULL,
  duration_min integer NOT NULL DEFAULT 50,
  mode text NOT NULL DEFAULT 'in_person',   -- presencial ou online
  location text,                            -- endereço ou link da chamada
  notes text,
  status text NOT NULL DEFAULT 'pending',
  status_changed_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_mode_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_mode_check
  CHECK (mode = ANY (ARRAY['in_person'::text, 'online'::text]));

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'declined'::text, 'cancelled'::text, 'completed'::text]));

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_duration_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_duration_check
  CHECK (duration_min BETWEEN 5 AND 480);

CREATE INDEX IF NOT EXISTS idx_appointments_nutritionist ON appointments(nutritionist_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id, starts_at);

-- ── Grants + RLS ───────────────────────────────────────────────────────────
-- Mesma nota de 0002/0003: tabelas criadas no SQL Editor não herdam os grants
-- do Table Editor. RLS ligado e sem policies bloqueia acesso direto com as
-- chaves anon/authenticated (a anon fica exposta no frontend); o backend usa a
-- service_role, que ignora RLS, e as regras de permissão ficam nos services.
GRANT ALL ON TABLE meal_logs, meal_log_comments, appointments TO anon, authenticated, service_role;

ALTER TABLE meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_log_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
