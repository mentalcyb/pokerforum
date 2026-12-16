-- Stage 2 fixes. Run once in the Supabase SQL Editor; safe to re-run.

-- 1) View counter. Visitors could not raise view_count (only a post's author may update
--    the post), so views were almost never counted. This function adds exactly one view
--    and changes nothing else; anyone may call it.
CREATE OR REPLACE FUNCTION public.increment_post_views(pid BIGINT) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.posts SET view_count = COALESCE(view_count, 0) + 1 WHERE id = pid;
$$;
REVOKE ALL ON FUNCTION public.increment_post_views(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_post_views(BIGINT) TO anon, authenticated;

-- 2) Moderators: the site shows them delete buttons for posts and replies, but the
--    database only allowed admins, so their deletes silently did nothing.
DROP POLICY IF EXISTS "moderators can delete posts" ON public.posts;
CREATE POLICY "moderators can delete posts" ON public.posts FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_moderator = TRUE AND is_banned IS NOT TRUE));
DROP POLICY IF EXISTS "moderators can delete replies" ON public.replies;
CREATE POLICY "moderators can delete replies" ON public.replies FOR DELETE
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_moderator = TRUE AND is_banned IS NOT TRUE));

-- Check: should return increment_post_views
SELECT proname FROM pg_proc WHERE proname = 'increment_post_views';
