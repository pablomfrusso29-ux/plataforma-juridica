-- Los fallos que la IA encontró en la Biblioteca durante la charla, con su lado y
-- por qué. Lista de { id, cita, url, lado, por_que }; id es la fila de problema_fuentes.
-- Los escribe la función dialogar; el abogado solo los lee.
alter table public.problema_dialogo
  add column fallos jsonb not null default '[]' check (jsonb_typeof(fallos) = 'array');

grant select (fallos) on public.problema_dialogo to authenticated;
