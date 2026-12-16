-- Enable RLS on public.profiles and public.trips and enforce least-privilege policies

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

-- Remove unrestricted policies
DROP POLICY IF EXISTS "Public profiles full access" ON public.profiles;
DROP POLICY IF EXISTS "Public trips full access" ON public.trips;

-- Tighten table privileges (least privilege)
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;

REVOKE ALL ON TABLE public.trips FROM anon, authenticated;
GRANT SELECT ON TABLE public.trips TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.trips TO authenticated;

-- Index for owner_id RLS performance
CREATE INDEX IF NOT EXISTS idx_trips_owner_id ON public.trips(owner_id);

-- public.profiles: strict owner-only access (no anon access)
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = (select auth.uid()));

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Users can delete own profile"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (id = (select auth.uid()));

-- public.trips: public read for active showcase trips, authenticated owner-only writes
CREATE POLICY "Public can view active trips"
  ON public.trips FOR SELECT
  TO anon
  USING (deleted_at IS NULL);

CREATE POLICY "Authenticated users can view active or own trips"
  ON public.trips FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL OR owner_id = (select auth.uid())::text);

CREATE POLICY "Owner can insert own trips"
  ON public.trips FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = (select auth.uid())::text);

CREATE POLICY "Owner can update own trips"
  ON public.trips FOR UPDATE
  TO authenticated
  USING (owner_id = (select auth.uid())::text)
  WITH CHECK (owner_id = (select auth.uid())::text);

CREATE POLICY "Owner can delete own trips"
  ON public.trips FOR DELETE
  TO authenticated
  USING (owner_id = (select auth.uid())::text);

-- storage.objects: keep public photo reads, restrict writes to authenticated users
DROP POLICY IF EXISTS "Public photos upload" ON storage.objects;
DROP POLICY IF EXISTS "Public photos update" ON storage.objects;
DROP POLICY IF EXISTS "Public photos delete" ON storage.objects;

CREATE POLICY "Authenticated photos upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Authenticated photos update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'photos')
  WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Authenticated photos delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'photos');
