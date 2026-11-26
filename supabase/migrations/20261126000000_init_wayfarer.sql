-- Wayfarer Database Schema
-- Version 1.0.0

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  avatar_url text,
  settings jsonb default '{"daynight": true, "scratch": false, "stats": true, "autorotate": true}'::jsonb,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Trips / Memories Table
create table if not exists public.trips (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references auth.users on delete cascade not null,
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

alter table public.trips enable row level security;

create index if not exists idx_trips_owner on public.trips(owner_id);
create index if not exists idx_trips_start_date on public.trips(start_date);
create index if not exists idx_trips_not_deleted on public.trips(owner_id) where deleted_at is null;

create policy "Users can read own trips"
  on public.trips for select
  using (auth.uid() = owner_id);

create policy "Users can insert own trips"
  on public.trips for insert
  with check (auth.uid() = owner_id);

create policy "Users can update own trips"
  on public.trips for update
  using (auth.uid() = owner_id);

create policy "Users can soft-delete own trips"
  on public.trips for delete
  using (auth.uid() = owner_id);

-- 3. Photos Table (Metadata)
create table if not exists public.photos (
  id uuid default gen_random_uuid() primary key,
  trip_id uuid references public.trips on delete cascade,
  owner_id uuid references auth.users on delete cascade not null,
  storage_path text not null,
  width integer,
  height integer,
  sort_order integer default 0,
  caption text,
  created_at timestamptz default now() not null
);

alter table public.photos enable row level security;

create index if not exists idx_photos_trip on public.photos(trip_id);
create index if not exists idx_photos_owner on public.photos(owner_id);

create policy "Users can manage own photo records"
  on public.photos for all
  using (auth.uid() = owner_id);

-- 4. Share Links (Optional public sharing)
create table if not exists public.share_links (
  id uuid default gen_random_uuid() primary key,
  owner_id uuid references auth.users on delete cascade not null,
  token text unique not null,
  scope text default 'journal' not null, -- 'journal' or trip_id
  is_public boolean default true not null,
  expires_at timestamptz,
  created_at timestamptz default now() not null
);

alter table public.share_links enable row level security;

create policy "Public token read access"
  on public.share_links for select
  using (is_public = true and (expires_at is null or expires_at > now()));

create policy "Owners manage share links"
  on public.share_links for all
  using (auth.uid() = owner_id);

-- 5. Storage Bucket for Photos
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

-- Storage policies: Anyone can view photos; logged in users can upload/delete their own
create policy "Public photos access"
  on storage.objects for select
  using (bucket_id = 'photos');

create policy "Users can upload own photos"
  on storage.objects for insert
  with check (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can update own photos"
  on storage.objects for update
  using (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own photos"
  on storage.objects for delete
  using (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1]);
