-- Portal do Paciente · contador anônimo de uso (opcional).
--
-- Guarda só slug da clínica, tipo de evento, rota (sem query string) e horário.
-- Nada de nome, CPF, telefone, prontuário, IP ou identificador do aparelho.
-- O navegador (chave anon) só consegue INSERIR; ler fica para o painel do Supabase
-- ou para a service role (relatórios mensais por clínica).

create table if not exists public.aberturas (
  id          bigint generated always as identity primary key,
  slug        text        not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  evento      text        not null check (evento in ('abertura', 'whatsapp', 'agenda', 'avaliacao', 'play', 'conclusao', 'ics', 'copiar')),
  rota        text        not null check (char_length(rota) between 1 and 120 and rota !~ '[?#]'),
  created_at  timestamptz not null default now()
);

create index if not exists aberturas_slug_data_idx on public.aberturas (slug, created_at desc);

alter table public.aberturas enable row level security;

-- Somente inserção anônima; sem select/update/delete para anon e authenticated.
drop policy if exists "inserir evento anonimo" on public.aberturas;
create policy "inserir evento anonimo"
  on public.aberturas
  for insert
  to anon
  with check (true);

revoke all on public.aberturas from anon, authenticated;
grant insert (slug, evento, rota) on public.aberturas to anon;

-- Resumo mensal por clínica e rota (consultado com a service role ou no SQL editor).
create or replace view public.aberturas_por_mes
  with (security_invoker = true) as
select
  slug,
  date_trunc('month', created_at) as mes,
  rota,
  evento,
  count(*) as total
from public.aberturas
group by 1, 2, 3, 4;

revoke all on public.aberturas_por_mes from anon, authenticated;
