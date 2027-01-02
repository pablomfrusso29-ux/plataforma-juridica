-- Los avisos del escrito que el abogado dio por resueltos.
-- Va con la fecha de la redacción: si la IA lo redacta de nuevo, se empieza de cero.
alter table public.problema_escritos
  add column if not exists avisos_resueltos jsonb not null default '{}'
    check (jsonb_typeof(avisos_resueltos) = 'object');

comment on column public.problema_escritos.avisos_resueltos is '{ de: redactado_at, textos: [aviso, …] }';

grant update (avisos_resueltos) on public.problema_escritos to authenticated;
