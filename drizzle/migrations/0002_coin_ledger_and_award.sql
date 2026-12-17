CREATE TABLE IF NOT EXISTS public.coin_ledger (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  amount integer NOT NULL,
  reason text NOT NULL,
  ref_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.coin_ledger TO authenticated;
GRANT ALL ON public.coin_ledger TO service_role;

-- One reward per (user, reason, reference)
CREATE UNIQUE INDEX IF NOT EXISTS coin_ledger_once
  ON public.coin_ledger (user_id, reason, ref_key) WHERE ref_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS coin_ledger_user_time
  ON public.coin_ledger (user_id, reason, created_at DESC);

ALTER TABLE public.coin_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own ledger" ON public.coin_ledger;
CREATE POLICY "Users can view own ledger" ON public.coin_ledger
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.coin_ledger FROM anon, authenticated;
REVOKE ALL ON public.coin_ledger FROM anon;

-- Opening balances, so that the ledger sums match current balances
INSERT INTO public.coin_ledger (user_id, amount, reason, ref_key)
SELECT user_id, pride_coins, 'opening_balance', 'opening'
FROM public.profiles
WHERE pride_coins <> 0
ON CONFLICT DO NOTHING;

-- Internal: award (or charge) points. Never callable from the client.
-- Returns the amount actually applied (0 if capped or already awarded).
CREATE OR REPLACE FUNCTION public._coin_award(
  _user_id uuid, _amount integer, _reason text, _ref_key text, _daily_cap integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _today integer;
  _id bigint;
BEGIN
  IF _user_id IS NULL OR _amount = 0 THEN
    RETURN 0;
  END IF;

  -- serialise awards per user+reason so the daily cap can't be raced
  PERFORM pg_advisory_xact_lock(hashtext(_user_id::text || ':' || _reason));

  IF _daily_cap IS NOT NULL AND _amount > 0 THEN
    SELECT coalesce(sum(amount), 0) INTO _today
    FROM coin_ledger
    WHERE user_id = _user_id AND reason = _reason
      AND created_at > now() - interval '24 hours';
    IF _today >= _daily_cap THEN
      RETURN 0;
    END IF;
    _amount := least(_amount, _daily_cap - _today);
  END IF;

  INSERT INTO coin_ledger (user_id, amount, reason, ref_key)
  VALUES (_user_id, _amount, _reason, _ref_key)
  ON CONFLICT DO NOTHING
  RETURNING id INTO _id;

  IF _id IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE profiles SET pride_coins = pride_coins + _amount WHERE user_id = _user_id;
  RETURN _amount;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._coin_award(uuid, integer, text, text, integer) FROM PUBLIC, anon, authenticated;