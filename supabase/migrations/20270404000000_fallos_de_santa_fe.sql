-- Fallos de Santa Fe en la Biblioteca. Por ahora solo fallos: la provincia no
-- tiene normas, plazos ni escritos en la app.

alter table public.fallos_prueba
  drop constraint fallos_prueba_jurisdiccion_check,
  add constraint fallos_prueba_jurisdiccion_check check (jurisdiccion in
    ('Tierra del Fuego', 'Nación', 'Buenos Aires', 'Ciudad de Buenos Aires', 'Córdoba', 'Mendoza', 'Santa Fe'));

-- Un fallo de Santa Fe siempre es de otra provincia: orienta y no obliga. Sin
-- esta línea, los análisis lo tomarían como si fuera del lugar del caso.
create or replace function public.ambitos_ajenos(p_problema_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  with del_caso as (
    select e.jurisdiccion
      from public.problemas p
      left join public.consultas c on c.id = p.consulta_id
      join public.expedientes e on e.caso_id = coalesce(p.caso_id, c.caso_id)
     where p.id = p_problema_id
  ),
  propias as (
    select jurisdiccion from del_caso
    union all
    select coalesce(public.jurisdiccion_del_problema(p_problema_id), 'tdf')
     where not exists (select 1 from del_caso)
  ),
  con_nacion as (
    select jurisdiccion from propias
    union all
    select 'nacion' from propias where jurisdiccion = 'caba'
  )
  select array(
    select a.ambito
      from (values ('tdf', 'Tierra del Fuego'), ('mendoza', 'Mendoza'), ('cordoba', 'Córdoba'),
                   ('pba', 'Provincia de Buenos Aires'), ('caba', 'Ciudad de Buenos Aires'),
                   ('nacion', 'Justicia nacional y federal'), ('santafe', 'Santa Fe')) a (codigo, ambito)
     where a.codigo not in (select jurisdiccion from con_nacion)
  )
$$;
