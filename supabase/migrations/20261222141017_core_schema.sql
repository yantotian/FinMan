-- ============================================================
-- Personal Finance Monitor — core schema
-- ============================================================

CREATE TYPE public.user_role AS ENUM ('user', 'admin');
CREATE TYPE public.asset_type AS ENUM ('stock', 'mutual_fund', 'uitf', 'crypto', 'bond', 'other');
CREATE TYPE public.payment_frequency AS ENUM ('monthly', 'quarterly', 'semiannual', 'annual');
CREATE TYPE public.policy_status AS ENUM ('active', 'lapsed', 'paid_up');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  phone text,
  role public.user_role NOT NULL DEFAULT 'user',
  display_name text,
  currency text NOT NULL DEFAULT 'PHP',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
-- Insert a profile synced with fields collected at signup.
INSERT INTO public.profiles (id, email, phone, role)
VALUES (
  NEW.id,
  NEW.email,
  NEW.phone,
  'user'::public.user_role
);
RETURN NEW;
END;
$$;

-- Do not add any additional triggers to the auth table.
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ------------------------------------------------------------
-- Investments
-- ------------------------------------------------------------
CREATE TABLE public.investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  symbol text,
  asset_type public.asset_type NOT NULL DEFAULT 'stock',
  units numeric(20, 6) NOT NULL DEFAULT 0 CHECK (units >= 0),
  cost_basis numeric(18, 2) NOT NULL DEFAULT 0 CHECK (cost_basis >= 0),
  current_value numeric(18, 2) NOT NULL DEFAULT 0 CHECK (current_value >= 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX investments_owner_idx ON public.investments (owner_id, created_at DESC);

-- ------------------------------------------------------------
-- Bank accounts (manual monitoring only — never linked to a bank API)
-- ------------------------------------------------------------
CREATE TABLE public.bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  bank_name text NOT NULL,
  account_name text NOT NULL,
  account_type text NOT NULL DEFAULT 'savings',
  is_active boolean NOT NULL DEFAULT true,
  interest_rate numeric(5,2),
  net_daily_interest numeric(18,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bank_accounts_owner_idx ON public.bank_accounts (owner_id, created_at DESC);

ALTER TABLE public.bank_accounts ADD COLUMN IF NOT EXISTS interest_rate numeric(5,2);
ALTER TABLE public.bank_accounts ADD COLUMN IF NOT EXISTS net_daily_interest numeric(18,2) NOT NULL DEFAULT 0;

CREATE TABLE public.bank_balance_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.bank_accounts(id) ON DELETE CASCADE,
  period date NOT NULL CHECK (EXTRACT(DAY FROM period) = 1),
  balance numeric(18, 2) NOT NULL CHECK (balance >= 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bank_balance_entries_account_period_key UNIQUE (account_id, period)
);

CREATE INDEX bank_balance_entries_owner_period_idx ON public.bank_balance_entries (owner_id, period DESC);

-- ------------------------------------------------------------
-- Insurance policies and remittances
-- ------------------------------------------------------------
CREATE TABLE public.insurance_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  policy_name text NOT NULL,
  provider text NOT NULL,
  policy_number text,
  policy_type text NOT NULL DEFAULT 'life',
  premium_amount numeric(18, 2) NOT NULL DEFAULT 0 CHECK (premium_amount >= 0),
  frequency public.payment_frequency NOT NULL DEFAULT 'monthly',
  next_due_date date NOT NULL,
  status public.policy_status NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX insurance_policies_owner_due_idx ON public.insurance_policies (owner_id, next_due_date ASC);

CREATE TABLE public.insurance_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  policy_id uuid NOT NULL REFERENCES public.insurance_policies(id) ON DELETE CASCADE,
  amount numeric(18, 2) NOT NULL CHECK (amount >= 0),
  paid_on date NOT NULL,
  reference_no text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX insurance_payments_owner_paid_idx ON public.insurance_payments (owner_id, paid_on DESC);

-- ------------------------------------------------------------
-- updated_at maintenance
-- ------------------------------------------------------------
CREATE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER investments_touch BEFORE UPDATE ON public.investments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER bank_accounts_touch BEFORE UPDATE ON public.bank_accounts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER bank_balance_entries_touch BEFORE UPDATE ON public.bank_balance_entries
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER insurance_policies_touch BEFORE UPDATE ON public.insurance_policies
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ------------------------------------------------------------
-- Role helper (SECURITY DEFINER avoids RLS recursion on profiles)
-- ------------------------------------------------------------
CREATE FUNCTION public.get_user_role(uid uuid)
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;

-- ------------------------------------------------------------
-- Row Level Security
-- ------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_balance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.insurance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.insurance_payments ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "Admins have full access to profiles" ON public.profiles
  FOR ALL TO authenticated USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role IS NOT DISTINCT FROM public.get_user_role(auth.uid()));

CREATE VIEW public.public_profiles AS
  SELECT id, role FROM public.profiles;

-- Owner-scoped tables: full CRUD for the owner, full access for admins
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'investments', 'bank_accounts', 'bank_balance_entries', 'insurance_policies', 'insurance_payments'
  ]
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
    -- Guests have no access to private financial records: explicit deny, never a blank policy set.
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
END;
$$;

-- ------------------------------------------------------------
-- Record an insurance remittance and roll the next due date forward
-- ------------------------------------------------------------
CREATE FUNCTION public.record_insurance_payment(
  p_policy_id uuid,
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
  v_frequency public.payment_frequency;
  v_due date;
  v_next date;
  v_payment_id uuid;
  v_guard int := 0;
BEGIN
  SELECT frequency, next_due_date INTO v_frequency, v_due
  FROM public.insurance_policies
  WHERE id = p_policy_id AND owner_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Policy % not found for the current user', p_policy_id;
  END IF;

  INSERT INTO public.insurance_payments (policy_id, amount, paid_on, reference_no, note)
  VALUES (p_policy_id, p_amount, p_paid_on, p_reference_no, p_note)
  RETURNING id INTO v_payment_id;

  v_next := v_due;
  LOOP
    v_next := CASE v_frequency
      WHEN 'monthly' THEN (v_next + INTERVAL '1 month')::date
      WHEN 'quarterly' THEN (v_next + INTERVAL '3 months')::date
      WHEN 'semiannual' THEN (v_next + INTERVAL '6 months')::date
      WHEN 'annual' THEN (v_next + INTERVAL '1 year')::date
    END;
    v_guard := v_guard + 1;
    EXIT WHEN v_next > p_paid_on OR v_guard > 240;
  END LOOP;

  UPDATE public.insurance_policies
  SET next_due_date = v_next
  WHERE id = p_policy_id;

  RETURN v_payment_id;
END;
$$;
