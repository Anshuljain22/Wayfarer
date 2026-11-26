-- WAYFARER SINGLE-OWNER SHOWCASE SETUP
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/qyamdaqryvfsarakooku/sql/new

-- 1. Ensure extensions
create extension if not exists "uuid-ossp";

-- 2. Trips Table (adaptable for single-owner showcase)
create table if not exists public.trips (
  id text primary key,
  owner_id text default 'default_owner',
  title text not null,
  place_name text,
  latitude double precision not null,
  longitude double precision not null,
  start_date date not null,
  end_date date,
  mood text not null default 'joyful',
  pin_type text not null default 'city',
  note text,
  is_core_memory boolean default false not null,
  cover_photo_id text,
  photos text[] default '{}' not null,
  trip_group text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  deleted_at timestamptz
);

-- Adjust constraints if table was already created with strict auth
alter table if exists public.trips drop constraint if exists trips_owner_id_fkey;
alter table if exists public.trips alter column owner_id drop not null;
alter table if exists public.trips alter column owner_id set default 'default_owner';
alter table if exists public.trips alter column id set data type text;

-- 3. Profiles Table
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text default 'Explorer',
  avatar_url text,
  settings jsonb default '{"daynight": true, "scratch": false, "stats": true, "autorotate": true}'::jsonb,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table if exists public.profiles drop constraint if exists profiles_id_fkey;

-- 4. Grant table privileges to anon, authenticated and service_role
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.trips to anon, authenticated, service_role;
grant all on table public.profiles to anon, authenticated, service_role;

-- 5. Disable Row Level Security (RLS) for direct zero-login personal showcase
alter table public.trips disable row level security;
alter table public.profiles disable row level security;

-- 6. Storage Bucket for Photos
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

grant all on schema storage to anon, authenticated, service_role;
grant all on table storage.objects to anon, authenticated, service_role;
grant all on table storage.buckets to anon, authenticated, service_role;

-- Open storage policies for public viewing and saving
drop policy if exists "Public photos access" on storage.objects;
drop policy if exists "Public photos upload" on storage.objects;
drop policy if exists "Public photos update" on storage.objects;
drop policy if exists "Public photos delete" on storage.objects;

create policy "Public photos access" on storage.objects for select using (bucket_id = 'photos');
create policy "Public photos upload" on storage.objects for insert with check (bucket_id = 'photos');
create policy "Public photos update" on storage.objects for update using (bucket_id = 'photos');
create policy "Public photos delete" on storage.objects for delete using (bucket_id = 'photos');
