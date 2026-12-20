-- Simula lo mínimo de Supabase (auth, storage, roles) en un Postgres común,
-- para probar la migración y la seguridad sin levantar Docker.
-- Uso: ver README, sección "Probar la seguridad de la base".
drop database if exists pjtest; create database pjtest;
\c pjtest
create role authenticated nologin;
create role anon nologin;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
-- Como en Supabase: los datos del token llegan en request.jwt.claims.
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
grant usage on schema public, auth, storage to authenticated;
grant execute on function auth.uid(), auth.jwt() to authenticated;
