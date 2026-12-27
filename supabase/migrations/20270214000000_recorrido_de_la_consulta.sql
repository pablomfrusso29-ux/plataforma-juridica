-- El recorrido de la consulta por pasos: qué documentos de los que pide el
-- análisis ya tiene el abogado, y cuándo cambió por última vez el relato, para
-- avisar que conviene reanalizar.
alter table public.problemas
  add column if not exists documentos_recibidos text[] not null default '{}';
alter table public.consultas
  add column if not exists relato_at timestamptz;

-- Las filas siguen protegidas por «problemas propios» y «consultas propias».
-- relato_at no se puede escribir a mano: lo pone el trigger.
grant update (documentos_recibidos) on public.problemas to authenticated;

create or replace function public.anotar_cambio_del_relato()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.relato_at := now();
  return new;
end;
$$;

create trigger consultas_relato_at
  before update of relato on public.consultas
  for each row when (old.relato is distinct from new.relato)
  execute function public.anotar_cambio_del_relato();
