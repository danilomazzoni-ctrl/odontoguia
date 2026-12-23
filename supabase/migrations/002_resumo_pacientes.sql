-- Portal do Paciente · resumo anônimo para o cartão "Como os pacientes usam" (opcional).
--
-- Devolve só três contagens de uma clínica num intervalo de até 62 dias:
--   viram_roteiro  : roteiros abertos pelo paciente (rota virtual /<slug>/roteiro, contada
--                    uma vez por roteiro em cada aparelho)
--   viram_cuidados : aberturas do Guia Pós-Op e da Higiene
--   pausas         : pausas guiadas iniciadas
-- Nenhuma linha individual sai daqui; a tabela continua sem SELECT para a chave anon.
-- Atenção: quem tiver a chave anon (pública) consegue ler estes totais de qualquer slug.

create or replace function public.resumo_pacientes(p_slug text, p_inicio timestamptz, p_fim timestamptz)
returns table (viram_roteiro bigint, viram_cuidados bigint, pausas bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(*) filter (where evento = 'abertura' and rota = '/' || p_slug || '/roteiro'),
    count(*) filter (where evento = 'abertura' and (rota like '/' || p_slug || '/pos-op%' or rota like '/' || p_slug || '/higiene%')),
    count(*) filter (where evento = 'play')
  from public.aberturas
  where slug = p_slug
    and created_at >= p_inicio
    and created_at < p_fim
    and p_fim - p_inicio <= interval '62 days';
$$;

revoke all on function public.resumo_pacientes(text, timestamptz, timestamptz) from public;
grant execute on function public.resumo_pacientes(text, timestamptz, timestamptz) to anon;
