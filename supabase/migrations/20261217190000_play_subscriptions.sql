-- =====================================================================
-- Google Play subscriptions (Android app)
--
-- The app buys a subscription through Google Play Billing and sends the
-- purchase token to the n8n webhook "pride-play". n8n checks the token with
-- the Google Play Developer API and only then calls play_sub_upsert() here
-- with its server key. The browser can read its own rows, never write them.
--
-- Monthly PRIDE Coins are credited once per Google order id (each renewal
-- has its own order id), through the coin ledger, so a token sent twice
-- never pays twice.
-- =====================================================================

-- Server keys: only their SHA-256 is stored. No policies: unreadable from the client.
CREATE TABLE IF NOT EXISTS public.server_keys (
  name text PRIMARY KEY,
  key_sha256 text NOT NULL
);
ALTER TABLE public.server_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_keys FROM anon, authenticated;

INSERT INTO public.server_keys (name, key_sha256)
VALUES ('n8n_play', '1ff45a376a90e8e8ed3316dddaf2c8409642e4b5e3d5254ca4d4c1224d5c5652')
ON CONFLICT (name) DO UPDATE SET key_sha256 = EXCLUDED.key_sha256;

CREATE OR REPLACE FUNCTION public._server_key_ok(_name text, _key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM server_keys
    WHERE name = _name
      AND key_sha256 = encode(sha256(convert_to(coalesce(_key, ''), 'UTF8')), 'hex')
  );
$$;
REVOKE EXECUTE ON FUNCTION public._server_key_ok(text, text) FROM PUBLIC, anon, authenticated;

-- One row per Google Play purchase token
CREATE TABLE IF NOT EXISTS public.play_subscriptions (
  purchase_token text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  product_id text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('basic', 'pro', 'elite')),
  state text NOT NULL,
  auto_renewing boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  last_order_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS play_subscriptions_user ON public.play_subscriptions (user_id);
CREATE INDEX IF NOT EXISTS play_subscriptions_expiry ON public.play_subscriptions (expires_at);

ALTER TABLE public.play_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own play subscriptions" ON public.play_subscriptions;
CREATE POLICY "Users can view own play subscriptions" ON public.play_subscriptions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.play_subscriptions FROM anon, authenticated;

-- Called by n8n after Google confirmed the token.
-- _state is Google's subscriptionState without the prefix: ACTIVE, IN_GRACE_PERIOD,
-- ON_HOLD, PAUSED, CANCELED, EXPIRED, PENDING, ...
CREATE OR REPLACE FUNCTION public.play_sub_upsert(
  _key text,
  _purchase_token text,
  _user_id uuid,
  _product_id text,
  _state text,
  _auto_renewing boolean,
  _expires_at timestamptz,
  _order_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _tier text;
  _coins integer;
  _owner uuid;
  _credited integer := 0;
BEGIN
  IF NOT _server_key_ok('n8n_play', _key) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  _tier := CASE _product_id
    WHEN 'pride_basic' THEN 'basic'
    WHEN 'pride_pro' THEN 'pro'
    WHEN 'pride_elite' THEN 'elite'
  END;
  _coins := CASE _tier WHEN 'basic' THEN 250 WHEN 'pro' THEN 900 WHEN 'elite' THEN 5000 END;
  IF _tier IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'unknown_product');
  END IF;

  -- a token stays with the account that bought it
  SELECT user_id INTO _owner FROM play_subscriptions WHERE purchase_token = _purchase_token;
  IF _owner IS NULL THEN
    _owner := _user_id;
  END IF;
  IF _owner IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _owner) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'unknown_user');
  END IF;

  INSERT INTO play_subscriptions AS s
    (purchase_token, user_id, product_id, tier, state, auto_renewing, expires_at, last_order_id)
  VALUES
    (_purchase_token, _owner, _product_id, _tier, _state, coalesce(_auto_renewing, false), _expires_at, _order_id)
  ON CONFLICT (purchase_token) DO UPDATE SET
    product_id = EXCLUDED.product_id,
    tier = EXCLUDED.tier,
    state = EXCLUDED.state,
    auto_renewing = EXCLUDED.auto_renewing,
    expires_at = EXCLUDED.expires_at,
    last_order_id = coalesce(EXCLUDED.last_order_id, s.last_order_id),
    updated_at = now();

  -- coins once per paid period (order id), only while the subscription is paid
  IF _state IN ('ACTIVE', 'IN_GRACE_PERIOD') AND coalesce(_order_id, '') <> '' THEN
    _credited := _coin_award(_owner, _coins, 'play_subscription', _order_id, NULL);
  END IF;

  RETURN jsonb_build_object('ok', true, 'user_id', _owner, 'tier', _tier, 'state', _state,
                            'expires_at', _expires_at, 'credited', _credited);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.play_sub_upsert(text, text, uuid, text, text, boolean, timestamptz, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_sub_upsert(text, text, uuid, text, text, boolean, timestamptz, text) TO anon, authenticated;

-- Called daily by n8n: tokens whose paid period ended (or ends within a day), to re-check with Google.
CREATE OR REPLACE FUNCTION public.play_sub_due(_key text)
RETURNS TABLE (purchase_token text, user_id uuid, product_id text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT _server_key_ok('n8n_play', _key) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT s.purchase_token, s.user_id, s.product_id
    FROM play_subscriptions s
    WHERE s.state NOT IN ('EXPIRED')
      AND (s.expires_at IS NULL OR s.expires_at < now() + interval '1 day')
      AND s.updated_at < now() - interval '1 hour'
    ORDER BY s.expires_at NULLS FIRST
    LIMIT 500;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.play_sub_due(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.play_sub_due(text) TO anon, authenticated;

-- The signed-in user's current supporter tier from Google Play (null if none)
CREATE OR REPLACE FUNCTION public.my_play_supporter()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object('tier', tier, 'product_id', product_id, 'state', state,
                            'auto_renewing', auto_renewing, 'expires_at', expires_at)
  FROM play_subscriptions
  WHERE user_id = auth.uid()
    AND state IN ('ACTIVE', 'IN_GRACE_PERIOD', 'CANCELED')
    AND expires_at > now()
  ORDER BY CASE tier WHEN 'elite' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END DESC
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.my_play_supporter() TO authenticated;
