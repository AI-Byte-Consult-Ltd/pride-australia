-- Push notifications for the Android app (Firebase Cloud Messaging).
-- The app saves its token with push_register(). Every new row in `notifications` is queued for
-- members who have a phone registered. n8n takes the queue with push_take() every minute, sends it
-- in the phone's language and reports back with push_done(). push_take / push_done accept only the
-- server key already used for Google Play subscriptions (server_keys 'n8n_play').
-- A push carries the sender's name and the type of event, never the text of a post or reply.

CREATE TABLE IF NOT EXISTS public.push_devices (
  token text PRIMARY KEY CHECK (length(token) BETWEEN 20 AND 4096),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'android' CHECK (platform IN ('android', 'ios')),
  lang text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_devices_user ON public.push_devices (user_id);
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_devices FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.push_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notification_id uuid NOT NULL UNIQUE REFERENCES public.notifications (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  taken_at timestamptz,
  sent integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS push_queue_open ON public.push_queue (id) WHERE taken_at IS NULL;
ALTER TABLE public.push_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_queue FROM anon, authenticated;

-- The app: remember this phone for the signed-in member (5 newest phones are kept).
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
  INSERT INTO push_devices (token, user_id, platform, lang)
  VALUES (_token, _uid, _platform, CASE WHEN _lang ~ '^[a-z]{2}$' THEN _lang ELSE 'en' END)
  ON CONFLICT (token) DO UPDATE SET
    user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, lang = EXCLUDED.lang, seen_at = now();
  DELETE FROM push_devices WHERE token IN (
    SELECT token FROM push_devices WHERE user_id = _uid ORDER BY seen_at DESC OFFSET 5);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.push_register(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.push_register(text, text, text) TO authenticated;

-- The app: forget this phone. Runs after sign-out too, so only the token itself is needed.
CREATE OR REPLACE FUNCTION public.push_unregister(_token text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM push_devices WHERE token = _token;
$$;
REVOKE EXECUTE ON FUNCTION public.push_unregister(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.push_unregister(text) TO anon, authenticated;

-- Queue a push for a new notification. Repeats (like, unlike, like again) are sent once a day,
-- and a member gets at most 20 pushes an hour; the rest stay in the bell only.
CREATE OR REPLACE FUNCTION public.push_on_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM push_devices WHERE user_id = NEW.recipient_id)
     AND NOT EXISTS (
       SELECT 1 FROM push_queue q JOIN notifications n ON n.id = q.notification_id
       WHERE n.recipient_id = NEW.recipient_id AND n.sender_id = NEW.sender_id AND n.type = NEW.type
         AND n.type IN ('like', 'echo', 'follow')
         AND n.post_id IS NOT DISTINCT FROM NEW.post_id
         AND q.created_at > now() - interval '1 day')
     AND (SELECT count(*) FROM push_queue q JOIN notifications n ON n.id = q.notification_id
          WHERE n.recipient_id = NEW.recipient_id AND q.created_at > now() - interval '1 hour') < 20 THEN
    INSERT INTO push_queue (notification_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW; -- a push must never stop a like, a reply or a follow
END;
$$;
REVOKE EXECUTE ON FUNCTION public.push_on_notification() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_push_on_notification ON public.notifications;
CREATE TRIGGER trg_push_on_notification
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.push_on_notification();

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
           CASE WHEN n.type = 'follow' AND p.username ~ '^@?[A-Za-z0-9_]+$'
                THEN '/users/' || p.username ELSE '/dashboard' END
    FROM push_queue q
    JOIN notifications n ON n.id = q.notification_id
    JOIN push_devices d ON d.user_id = n.recipient_id
    LEFT JOIN profiles p ON p.user_id = n.sender_id
    WHERE q.id = ANY (_ids)
      AND q.created_at > now() - interval '6 hours'
      AND NOT n.is_read
      AND NOT EXISTS (
        SELECT 1 FROM user_blocks b
        WHERE (b.blocker_id = n.recipient_id AND b.blocked_id = n.sender_id)
           OR (b.blocker_id = n.sender_id AND b.blocked_id = n.recipient_id));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.push_take(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.push_take(text, integer) TO anon, authenticated;

-- n8n: result of sending, [{id, token, ok, dead}]. Phones Google no longer knows are removed.
CREATE OR REPLACE FUNCTION public.push_done(_key text, _results jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sent integer;
  _dead integer;
BEGIN
  IF NOT _server_key_ok('n8n_play', _key) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE push_queue q SET sent = r.n
  FROM (SELECT (x->>'id')::bigint AS id, count(*)::integer AS n
        FROM jsonb_array_elements(_results) x WHERE (x->>'ok')::boolean GROUP BY 1) r
  WHERE q.id = r.id;
  GET DIAGNOSTICS _sent = ROW_COUNT;
  DELETE FROM push_devices WHERE token IN (
    SELECT x->>'token' FROM jsonb_array_elements(_results) x WHERE (x->>'dead')::boolean);
  GET DIAGNOSTICS _dead = ROW_COUNT;
  RETURN jsonb_build_object('ok', true, 'sent', _sent, 'dead', _dead);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.push_done(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.push_done(text, jsonb) TO anon, authenticated;
