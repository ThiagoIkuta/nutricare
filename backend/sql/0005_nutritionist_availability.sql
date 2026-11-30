-- Disponibilidade do nutricionista para consultas (feat: dias/horários de
-- atendimento, duração padrão, endereço e link definidos só pelo nutricionista).
-- Apply by hand via the Supabase SQL Editor — this repo has no migration
-- tool wired up (see 0001_chat_attachments.sql for the same note).
--
-- Nutricionista sem linha aqui usa o padrão definido no backend
-- (app/services/availability_service.py): segunda a sexta, 09:00–18:00,
-- consultas de 50 minutos, fuso America/Sao_Paulo.

CREATE TABLE IF NOT EXISTS nutritionist_availability (
  nutritionist_id uuid PRIMARY KEY REFERENCES profiles(id),
  weekdays jsonb NOT NULL DEFAULT '[0,1,2,3,4]',   -- 0 = segunda ... 6 = domingo
  start_time text NOT NULL DEFAULT '09:00',          -- "HH:MM", horário local do nutricionista
  end_time text NOT NULL DEFAULT '18:00',
  slot_duration_min integer NOT NULL DEFAULT 50,     -- duração padrão das consultas
  office_address text,                               -- usado em consultas presenciais
  meeting_link text,                                 -- usado em consultas online
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE nutritionist_availability DROP CONSTRAINT IF EXISTS nutritionist_availability_duration_check;
ALTER TABLE nutritionist_availability ADD CONSTRAINT nutritionist_availability_duration_check
  CHECK (slot_duration_min BETWEEN 10 AND 240);

-- Mesma nota de 0002–0004: grants explícitos + RLS sem policies (só o backend,
-- com a service_role, acessa; as regras ficam nos services).
GRANT ALL ON TABLE nutritionist_availability TO anon, authenticated, service_role;
ALTER TABLE nutritionist_availability ENABLE ROW LEVEL SECURITY;
