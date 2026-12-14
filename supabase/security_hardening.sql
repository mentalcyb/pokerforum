-- Security hardening, part 1. Run once in the Supabase SQL Editor; safe to re-run.
-- Found in the December 2026 audit (pg_policies / pg_tables check).

-- 1) profiles had Row Level Security switched OFF, so its policies were ignored:
--    with the public key anyone could rename any member, change their avatar/signature
--    and read every column, IPs included. Turn it on; the existing policies already say
--    "everyone may read, each member may change only their own profile".
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users can read own profile" ON public.profiles;          -- covered by the public read policy
DROP POLICY IF EXISTS "profiles are viewable by everyone" ON public.profiles;   -- duplicate of "public can read profiles"

-- 2) Last IP moves out of the public profiles table into a private one
--    (RLS on, no policies: only the site's server can read or write it).
CREATE TABLE IF NOT EXISTS public.profile_private (
  id          UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_ip     TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.profile_private ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'last_ip') THEN
    INSERT INTO public.profile_private (id, last_ip)
      SELECT id, last_ip FROM public.profiles WHERE last_ip IS NOT NULL
      ON CONFLICT (id) DO UPDATE SET last_ip = EXCLUDED.last_ip;
    ALTER TABLE public.profiles DROP COLUMN last_ip;
  END IF;
END $$;

-- 3) Posts and replies: a loose policy let any signed-in member publish under ANOTHER
--    member's name (it only checked "signed in", not "user_id is you"). The strict
--    policy next to it stays.
DROP POLICY IF EXISTS "authenticated users can post" ON public.posts;
DROP POLICY IF EXISTS "authenticated users can reply" ON public.replies;
--    Authors may edit their own post but not hand it over to someone else.
DROP POLICY IF EXISTS "authors can update own posts" ON public.posts;
CREATE POLICY "authors can update own posts" ON public.posts FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4) Login history with IPs: owner only (the site's server checks OWNER_EMAIL),
--    so admins can no longer read it straight from the database.
DROP POLICY IF EXISTS "Admins can read all sessions" ON public.user_sessions;

-- 5) Rate limits for public endpoints (AI hand analysis, chat, sign-up logging).
CREATE TABLE IF NOT EXISTS public.rate_events (
  id          BIGSERIAL PRIMARY KEY,
  key         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS rate_events_key_time_idx ON public.rate_events (key, created_at DESC);
ALTER TABLE public.rate_events ENABLE ROW LEVEL SECURITY;

-- Check: profiles rls_on = true, and the private table exists
SELECT tablename, rowsecurity AS rls_on FROM pg_tables
WHERE schemaname = 'public' AND tablename IN ('profiles', 'profile_private', 'rate_events');
