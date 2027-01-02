-- Una guía por materia y por provincia. Las que ya están son de Tierra del Fuego.
-- Fuera de ahí, si la provincia tiene la suya se usa esa; si no, lo nacional de
-- la fueguina (supabase/functions/_shared/jurisdiccion.ts).

alter table public.guias_materia
  add column if not exists jurisdiccion text not null default 'tdf'
    check (jurisdiccion in ('tdf', 'nacion', 'caba', 'pba', 'cordoba', 'mendoza'));

alter table public.guias_materia drop constraint guias_materia_pkey;
alter table public.guias_materia add primary key (materia, jurisdiccion);

-- La fueguina trae las voces de la materia y los artículos nacionales; la de la
-- provincia del caso, los suyos. Lo ajeno lo descarta fuentes_por_voces.
create or replace function public.guia_del_problema(p_problema_id uuid)
returns setof public.guias_materia
language sql
stable
security invoker
set search_path = ''
as $$
  select g.*
  from public.problemas p
  join public.guias_materia g on g.estado = 'vigente'
    and g.jurisdiccion in ('tdf', public.jurisdiccion_del_problema(p.id))
    and exists (
      select 1 from unnest(g.alias) x
      where position(lower(public.f_unaccent(x)) in lower(public.f_unaccent(coalesce(p.materia, '')))) > 0
    )
  where p.id = p_problema_id;
$$;

-- La llaman solo funciones del servidor, que ya controlan de quién es el problema.
revoke execute on function public.guia_del_problema(uuid) from authenticated;
