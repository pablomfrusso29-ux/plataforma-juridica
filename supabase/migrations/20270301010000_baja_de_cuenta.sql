-- Baja de cuenta: el abogado borra su cuenta con todo lo que cargó.
--
-- La hace la función del servidor borrar-cuenta: primero preparar_baja(), que
-- deja el estudio en orden y devuelve los archivos; después borra los archivos
-- y al final la cuenta. Las tablas del abogado se borran en cascada.

-- Estas dos firmas impedían borrar una cuenta. Queda el identificador, que sin
-- la cuenta no dice de quién es: el historial de voces no se puede modificar.
alter table public.fuente_voces drop constraint if exists fuente_voces_validado_por_fkey;
alter table if exists public.historial_registros drop constraint if exists historial_registros_responsable_fkey;

-- El estudio no se borra porque se vaya quien lo creó.
alter table public.estudios alter column creado_por drop not null;
alter table public.estudios drop constraint estudios_creado_por_fkey;
alter table public.estudios add constraint estudios_creado_por_fkey
  foreign key (creado_por) references auth.users (id) on delete set null;

-- Se puede llamar más de una vez, si la baja se cortó por la mitad.
create or replace function public.preparar_baja(p_user_id uuid)
returns table (deposito text, ruta text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  m public.estudio_miembros;
  v_sucesor uuid;
begin
  -- Igual que salir_del_estudio(): el titular le deja el lugar al más antiguo.
  select * into m from public.estudio_miembros where user_id = p_user_id;
  if found then
    delete from public.estudio_miembros where user_id = p_user_id;
    if m.rol = 'titular' then
      select user_id into v_sucesor from public.estudio_miembros
      where estudio_id = m.estudio_id order by (rol = 'abogado') desc, alta limit 1;
      if v_sucesor is null then
        delete from public.estudios where id = m.estudio_id;
      else
        update public.estudio_miembros set rol = 'titular' where user_id = v_sucesor;
      end if;
    end if;
  end if;

  -- Los archivos de su carpeta y los que un colega subió a un expediente o una
  -- consulta suyos, que se borran con ellos.
  return query
    select o.bucket_id, o.name from storage.objects o
      where o.bucket_id in ('adjuntos', 'documentos', 'entrevistas') and (storage.foldername(o.name))[1] = p_user_id::text
    union
    select 'adjuntos', a.storage_path from public.adjuntos a
      join public.expedientes e on e.id = a.expediente_id where e.user_id = p_user_id
    union
    select 'documentos', d.storage_path from public.consulta_documentos d
      join public.consultas c on c.id = d.consulta_id where c.user_id = p_user_id
    union
    select 'entrevistas', en.storage_path from public.entrevistas en
      where en.consulta_id in (select c.id from public.consultas c where c.user_id = p_user_id)
         or en.caso_id in (select k.id from public.casos k where k.user_id = p_user_id);
end;
$$;

revoke execute on function public.preparar_baja(uuid) from public, anon, authenticated;
grant execute on function public.preparar_baja(uuid) to service_role;
