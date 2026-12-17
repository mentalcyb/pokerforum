-- Photos for news stories: the original article's preview image (og:image / RSS media).
-- Run once in the Supabase SQL Editor; safe to re-run.
-- NULL = not looked up yet, '' = the source has no picture.
ALTER TABLE public.news_items ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Check: should return image_url
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'news_items' AND column_name = 'image_url';
