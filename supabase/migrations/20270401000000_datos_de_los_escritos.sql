-- Lo que el abogado completó en un escrito sirve para los demás del mismo
-- problema: el DNI del hijo o el domicilio del demandado no se piden dos veces.
--
--   - datos_escritos: { «lo que pedía la marca»: «lo que escribió el abogado» }.
--
-- La escribe la app. Son datos personales: se ponen en el dispositivo, y las
-- funciones que llaman a la IA no leen esta columna. Cada uno ve y cambia solo
-- los de sus problemas, por las políticas que ya tiene la tabla.

alter table public.problemas
  add column if not exists datos_escritos jsonb not null default '{}' check (jsonb_typeof(datos_escritos) = 'object');
grant update (datos_escritos) on public.problemas to authenticated;
