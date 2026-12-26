-- 1. Restrict the remittance RPC to authenticated sessions only.
REVOKE EXECUTE ON FUNCTION public.record_insurance_payment(uuid, numeric, date, text, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.record_insurance_payment(uuid, numeric, date, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_insurance_payment(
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
  -- Guard before any auth.uid() call so an anon JWT can never reach the uuid cast.
  IF auth.role() IS DISTINCT FROM 'authenticated' THEN
    RAISE EXCEPTION 'Authentication required to record an insurance payment';
  END IF;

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

-- 2. Cover the insurance_payments -> insurance_policies foreign key.
CREATE INDEX insurance_payments_policy_idx ON public.insurance_payments (policy_id);

-- 3. Make the shareable view respect the caller's RLS instead of the owner's.
ALTER VIEW public.public_profiles SET (security_invoker = true);
