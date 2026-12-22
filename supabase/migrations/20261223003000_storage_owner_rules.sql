-- Files belong to the member whose id is in the path: posts|avatars|banners/<user id>/<file>.
-- Avatars and banners had no upload rule at all, and post images could go into anyone's folder.
-- Public image links keep working: the bucket is public and does not use these rules.
DROP POLICY IF EXISTS "Authenticated users can upload post images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view post images" ON storage.objects;
DROP POLICY IF EXISTS "Members upload their own images" ON storage.objects;
DROP POLICY IF EXISTS "Members see their own images" ON storage.objects;
DROP POLICY IF EXISTS "Members replace their own images" ON storage.objects;

CREATE POLICY "Members upload their own images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'pride-social-network'
    AND (storage.foldername(name))[1] IN ('posts', 'avatars', 'banners')
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

CREATE POLICY "Members see their own images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'pride-social-network' AND (storage.foldername(name))[2] = auth.uid()::text);

CREATE POLICY "Members replace their own images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'pride-social-network' AND (storage.foldername(name))[2] = auth.uid()::text)
  WITH CHECK (
    bucket_id = 'pride-social-network'
    AND (storage.foldername(name))[1] IN ('posts', 'avatars', 'banners')
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Echoes are shown to signed-in members only, like posts, likes and replies.
DROP POLICY IF EXISTS "Echoes are viewable by authenticated users" ON public.post_echoes;
CREATE POLICY "Echoes are viewable by authenticated users" ON public.post_echoes
  FOR SELECT TO authenticated USING (true);
