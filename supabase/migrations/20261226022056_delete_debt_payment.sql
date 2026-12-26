-- Reversing a debt payment restores the outstanding balance so the ledger stays consistent.
CREATE OR REPLACE FUNCTION public.delete_debt_payment(p_payment_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_debt_id uuid;
  v_amount numeric;
BEGIN
  IF auth.role() IS DISTINCT FROM 'authenticated' THEN
    RAISE EXCEPTION 'Authentication required to delete a debt payment';
  END IF;

  SELECT debt_id, amount INTO v_debt_id, v_amount
  FROM public.debt_payments
  WHERE id = p_payment_id AND owner_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment % not found for the current user', p_payment_id;
  END IF;

  DELETE FROM public.debt_payments WHERE id = p_payment_id;

  UPDATE public.debts
  SET current_balance = current_balance + v_amount,
      status = CASE
        WHEN status = 'paid_off'::public.debt_status THEN 'active'::public.debt_status
        ELSE status
      END
  WHERE id = v_debt_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_debt_payment(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.delete_debt_payment(uuid) TO authenticated;
