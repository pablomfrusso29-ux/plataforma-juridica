-- Arreglo de una sola vez: rehace la parte de entrevistas cuando la
-- migración 20261219020000_entrevistas.sql quedó aplicada a medias o con
-- texto cambiado (por ejemplo, por el traductor del navegador).
--
-- Borra lo que haya de entrevistas (tabla, tipos y permisos de la carpeta
-- de audios) y lo vuelve a crear igual que la migración. Si la tabla ya
-- tiene entrevistas cargadas, se detiene sin tocar nada.
-- Pegalo entero en el editor SQL de Supabase y ejecutalo.

do $$
begin
  if to_regclass('public.entrevistas') is not null then
    if exists (select 1 from public.entrevistas) then
      raise exception 'La tabla entrevistas ya tiene datos: no se rehace.';
    end if;
  end if;
end $$;

drop table if exists public.entrevistas cascade;
drop type if exists public.tipo_audio_entrevista cascade;
drop type if exists public.estado_entrevista cascade;
drop policy if exists "entrevistas: carpeta propia (ver)" on storage.objects;
drop policy if exists "entrevistas: carpeta propia (subir)" on storage.objects;
drop policy if exists "entrevistas: carpeta propia (borrar)" on storage.objects;

-- Si el bucket ya existía, dejarlo con la configuración correcta.
update storage.buckets
set public = false, file_size_limit = 52428800, allowed_mime_types = array['audio/*']
where id = 'entrevistas';

-- A partir de acá, la migración original sin cambios.

-- Apuntes de entrevistas: audio de una entrevista con el cliente (o un
-- resumen dictado por el abogado), su transcripción y los apuntes.
--
-- Flujo: la app sube el audio al bucket privado "entrevistas", crea la fila
-- con el consentimiento del cliente y llama a la función del servidor
-- "transcribir-entrevista", que es la única que habla con el proveedor de
-- transcripción y la única que cambia el estado y el texto transcripto.

create type public.tipo_audio_entrevista as enum ('entrevista', 'dictado');

create type public.estado_entrevista as enum ('pendiente', 'transcribiendo', 'lista', 'error');

create table public.entrevistas (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid not null references public.expedientes (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) > 0),
  fecha_entrevista date not null default current_date,
  -- 'entrevista': grabación de la charla con el cliente.
  -- 'dictado': resumen que el abogado graba con su voz después de la entrevista.
  tipo_audio public.tipo_audio_entrevista not null default 'entrevista',

  -- Consentimiento del cliente para grabar y para procesar el audio con un
  -- proveedor externo de transcripción. Sin consentimiento no hay fila.
  consentimiento_cliente boolean not null check (consentimiento_cliente),
  consentimiento_fecha date not null,
  consentimiento_registrado_at timestamptz not null default now(),

  -- Audio en Storage. Ruta: <user_id>/<expediente_id>/<archivo>
  storage_path text not null unique,
  nombre_archivo text not null,
  mime text,
  tamano_bytes bigint,
  duracion_segundos numeric,

  -- Transcripción (la completa el servidor).
  estado public.estado_entrevista not null default 'pendiente',
  error_mensaje text,
  transcripcion text,
  -- Tramos por hablante: [{ hablante, inicio, fin, texto }]
  segmentos jsonb,
  proveedor text,
  modelo text,
  transcripcion_iniciada_at timestamptz,
  transcripta_at timestamptz,

  -- Apuntes del abogado sobre la entrevista. El resumen automático con IA
  -- se suma en una etapa siguiente.
  apuntes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index entrevistas_expediente_idx on public.entrevistas (expediente_id, fecha_entrevista desc);

create trigger entrevistas_updated_at
  before update on public.entrevistas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Seguridad por filas
-- ---------------------------------------------------------------------------

alter table public.entrevistas enable row level security;

create policy "entrevistas propias" on public.entrevistas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.es_mi_expediente(expediente_id)
    and storage_path like (select auth.uid())::text || '/' || expediente_id::text || '/%'
  );

-- Permisos por columna: el abogado carga los datos y el consentimiento al
-- crearla, y después solo puede cambiar título, fecha, apuntes y corregir
-- el texto transcripto. El consentimiento, el audio y el estado no se tocan
-- desde la app.
grant select, delete on public.entrevistas to authenticated;
grant insert (
  expediente_id,
  titulo,
  fecha_entrevista,
  tipo_audio,
  consentimiento_cliente,
  consentimiento_fecha,
  storage_path,
  nombre_archivo,
  mime,
  tamano_bytes
) on public.entrevistas to authenticated;
grant update (titulo, fecha_entrevista, apuntes, transcripcion) on public.entrevistas to authenticated;

-- La función del servidor usa el rol de servicio para guardar la transcripción.
grant select, update on public.entrevistas to service_role;

-- ---------------------------------------------------------------------------
-- Storage: bucket privado para los audios. Cada usuario solo accede a su
-- carpeta. Límite de 50 MB por archivo (el máximo del plan gratuito).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entrevistas', 'entrevistas', false, 52428800, array['audio/*'])
on conflict (id) do nothing;

create policy "entrevistas: carpeta propia (ver)" on storage.objects
  for select to authenticated
  using (bucket_id = 'entrevistas' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "entrevistas: carpeta propia (subir)" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'entrevistas' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "entrevistas: carpeta propia (borrar)" on storage.objects
  for delete to authenticated
  using (bucket_id = 'entrevistas' and (storage.foldername(name))[1] = (select auth.uid())::text);
