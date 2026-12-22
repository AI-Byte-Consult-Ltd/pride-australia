-- "Support PRIDE" announcements: one row in `notifications` per member.
-- The bell (site and app) shows it to everyone; a push goes only to phones whose owner switched on
-- "News and offers from PRIDE" in Settings (off by default). Both open the support packages.

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('mention_post', 'mention_reply', 'like', 'echo', 'reply', 'follow', 'hashtag', 'support'));

ALTER TABLE public.push_devices ADD COLUMN IF NOT EXISTS offers boolean NOT NULL DEFAULT false;

-- As before, but the consent to offers never passes to another member who signs in on the same phone.
CREATE OR REPLACE FUNCTION public.push_register(_token text, _platform text DEFAULT 'android', _lang text DEFAULT 'en')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  INSERT INTO push_devices AS d (token, user_id, platform, lang)
  VALUES (_token, _uid, _platform, CASE WHEN _lang ~ '^[a-z]{2}$' THEN _lang ELSE 'en' END)
  ON CONFLICT (token) DO UPDATE SET
    offers = d.offers AND d.user_id = EXCLUDED.user_id,
    user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, lang = EXCLUDED.lang, seen_at = now();
  DELETE FROM push_devices WHERE token IN (
    SELECT token FROM push_devices WHERE user_id = _uid ORDER BY seen_at DESC OFFSET 5);
END;
$$;

-- The app: read (_on omitted) or change the consent to news and offers on this phone.
CREATE OR REPLACE FUNCTION public.push_offers(_token text, _on boolean DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE push_devices SET offers = coalesce(_on, offers)
  WHERE token = _token AND user_id = auth.uid()
  RETURNING offers;
$$;
REVOKE EXECUTE ON FUNCTION public.push_offers(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.push_offers(text, boolean) TO authenticated;

-- Send the announcement. _only: one username, for a test. Skips the sender, members with an active
-- Google Play membership and anyone who got one in the last 30 days. Returns the number of members.
CREATE OR REPLACE FUNCTION public.announce_support(_key text, _sender text, _text text, _only text DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _from uuid;
  _n integer;
BEGIN
  IF NOT _server_key_ok('n8n_play', _key) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT user_id INTO _from FROM profiles WHERE lower(username) = lower(_sender);
  IF _from IS NULL THEN
    RAISE EXCEPTION 'unknown_sender';
  END IF;
  INSERT INTO notifications (recipient_id, sender_id, type, content)
  SELECT p.user_id, _from, 'support', left(_text, 200)
  FROM profiles p
  WHERE (_only IS NULL AND p.user_id <> _from OR lower(p.username) = lower(_only))
    AND NOT EXISTS (SELECT 1 FROM play_subscriptions s WHERE s.user_id = p.user_id
                    AND s.state IN ('ACTIVE', 'IN_GRACE_PERIOD', 'CANCELED') AND s.expires_at > now())
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.recipient_id = p.user_id AND n.type = 'support'
                    AND n.created_at > now() - interval '30 days');
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.announce_support(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.announce_support(text, text, text, text) TO anon, authenticated;

-- n8n: take open pushes, one row per phone. Already read, blocked or older than 6 hours: dropped.
CREATE OR REPLACE FUNCTION public.push_take(_key text, _limit integer DEFAULT 100)
RETURNS TABLE (id bigint, token text, lang text, kind text, sender_name text, path text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  _ids bigint[];
BEGIN
  IF NOT _server_key_ok('n8n_play', _key) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM push_queue WHERE created_at < now() - interval '7 days';
  WITH open AS (
    SELECT q.id FROM push_queue q WHERE q.taken_at IS NULL
    ORDER BY q.id LIMIT least(greatest(coalesce(_limit, 100), 1), 500) FOR UPDATE SKIP LOCKED
  ), taken AS (
    UPDATE push_queue q SET taken_at = now() FROM open WHERE q.id = open.id RETURNING q.id
  )
  SELECT array_agg(taken.id) INTO _ids FROM taken;

  RETURN QUERY
    SELECT q.id, d.token, d.lang, n.type, left(coalesce(nullif(btrim(p.display_name), ''), p.username, 'Someone'), 50),
           CASE WHEN n.type = 'support' THEN '/support#packages'
                WHEN n.type = 'follow' AND p.username ~ '^@?[A-Za-z0-9_]+$'
                THEN '/users/' || p.username ELSE '/dashboard' END
    FROM push_queue q
    JOIN notifications n ON n.id = q.notification_id
    JOIN push_devices d ON d.user_id = n.recipient_id
    LEFT JOIN profiles p ON p.user_id = n.sender_id
    WHERE q.id = ANY (_ids)
      AND q.created_at > now() - interval '6 hours'
      AND NOT n.is_read
      AND (n.type <> 'support' OR d.offers)
      AND NOT EXISTS (
        SELECT 1 FROM user_blocks b
        WHERE (b.blocker_id = n.recipient_id AND b.blocked_id = n.sender_id)
           OR (b.blocker_id = n.sender_id AND b.blocked_id = n.recipient_id));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.push_take(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.push_take(text, integer) TO anon, authenticated;
