-- Debt monitoring, time deposits and property management.

CREATE TYPE public.debt_type AS ENUM ('mortgage', 'auto_loan', 'personal_loan', 'credit_card', 'student_loan', 'other');
CREATE TYPE public.debt_status AS ENUM ('active', 'paid_off');
CREATE TYPE public.deposit_status AS ENUM ('active', 'matured', 'withdrawn');
CREATE TYPE public.property_type AS ENUM ('residential', 'commercial', 'land', 'vehicle', 'other');

CREATE TABLE public.debts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  creditor text NOT NULL,
  debt_type public.debt_type NOT NULL DEFAULT 'other',
  initial_amount numeric(18, 2) NOT NULL DEFAULT 0 CHECK (initial_amount >= 0),
  current_balance numeric(18, 2) NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  interest_rate numeric(6, 3) NOT NULL DEFAULT 0 CHECK (interest_rate >= 0),
  monthly_payment numeric(18, 2) NOT NULL DEFAULT 0 CHECK (monthly_payment >= 0),
  next_due_date date,
  status public.debt_status NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX debts_owner_idx ON public.debts (owner_id, status, next_due_date);

CREATE TABLE public.debt_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  debt_id uuid NOT NULL REFERENCES public.debts(id) ON DELETE CASCADE,
  amount numeric(18, 2) NOT NULL CHECK (amount > 0),
  paid_on date NOT NULL,
  reference_no text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX debt_payments_owner_idx ON public.debt_payments (owner_id, paid_on DESC);
CREATE INDEX debt_payments_debt_idx ON public.debt_payments (debt_id);

CREATE TABLE public.time_deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  institution text NOT NULL,
  label text,
  principal numeric(18, 2) NOT NULL DEFAULT 0 CHECK (principal >= 0),
  interest_rate numeric(6, 3) NOT NULL DEFAULT 0 CHECK (interest_rate >= 0),
  placement_date date NOT NULL,
  maturity_date date NOT NULL,
  status public.deposit_status NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT time_deposits_maturity_after_placement CHECK (maturity_date >= placement_date)
);

CREATE INDEX time_deposits_owner_idx ON public.time_deposits (owner_id, status, maturity_date);

CREATE TABLE public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  property_type public.property_type NOT NULL DEFAULT 'residential',
  location text,
  purchase_date date,
  acquisition_cost numeric(18, 2) NOT NULL DEFAULT 0 CHECK (acquisition_cost >= 0),
  current_value numeric(18, 2) NOT NULL DEFAULT 0 CHECK (current_value >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX properties_owner_idx ON public.properties (owner_id, created_at DESC);

CREATE TRIGGER debts_touch BEFORE UPDATE ON public.debts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER time_deposits_touch BEFORE UPDATE ON public.time_deposits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER properties_touch BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['debts', 'debt_payments', 'time_deposits', 'properties']
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (owner_id = auth.uid())',
      t || '_owner_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid())',
      t || '_owner_insert', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid())',
      t || '_owner_update', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (owner_id = auth.uid())',
      t || '_owner_delete', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.get_user_role(auth.uid()) = ''admin''::public.user_role) WITH CHECK (public.get_user_role(auth.uid()) = ''admin''::public.user_role)',
      t || '_admin_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO anon USING (false)',
      t || '_anon_deny_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO anon WITH CHECK (false)',
      t || '_anon_deny_insert', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO anon USING (false) WITH CHECK (false)',
      t || '_anon_deny_update', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO anon USING (false)',
      t || '_anon_deny_delete', t);
  END LOOP;
END $$;

-- Recording a debt payment inserts the payment and reduces the outstanding balance atomically.
CREATE OR REPLACE FUNCTION public.record_debt_payment(
  p_debt_id uuid,
  p_amount numeric,
  p_paid_on date,
  p_reference_no text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_balance numeric;
  v_remaining numeric;
  v_payment_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'authenticated' THEN
    RAISE EXCEPTION 'Authentication required to record a debt payment';
  END IF;

  SELECT current_balance INTO v_balance
  FROM public.debts
  WHERE id = p_debt_id AND owner_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Debt % not found for the current user', p_debt_id;
  END IF;

  INSERT INTO public.debt_payments (debt_id, amount, paid_on, reference_no, note)
  VALUES (p_debt_id, p_amount, p_paid_on, p_reference_no, p_note)
  RETURNING id INTO v_payment_id;

  v_remaining := GREATEST(v_balance - p_amount, 0);

  UPDATE public.debts
  SET current_balance = v_remaining,
      status = CASE
        WHEN v_remaining = 0 THEN 'paid_off'::public.debt_status
        ELSE status
      END
  WHERE id = p_debt_id;

  RETURN v_payment_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_debt_payment(uuid, numeric, date, text, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.record_debt_payment(uuid, numeric, date, text, text) TO authenticated;
