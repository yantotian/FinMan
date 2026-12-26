-- Rename the single owner login from owner@medo.com to admin@medo.com.
-- The password is unchanged; only the username (mapped to <username>@medo.com) changes.
DO $$
DECLARE
  v_uid uuid := 'bcce6fb0-1044-4279-a08f-274fcc7766d6';
BEGIN
  UPDATE auth.users
  SET email = 'admin@medo.com',
      email_confirmed_at = COALESCE(email_confirmed_at, now()),
      updated_at = now()
  WHERE id = v_uid;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'email_change'
  ) THEN
    EXECUTE format('UPDATE auth.users SET email_change = %L WHERE id = %L', '', v_uid);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'auth' AND table_name = 'users' AND column_name = 'email_change_confirm_status'
  ) THEN
    EXECUTE format('UPDATE auth.users SET email_change_confirm_status = 0 WHERE id = %L', v_uid);
  END IF;

  UPDATE auth.identities
  SET provider_id = 'admin@medo.com',
      identity_data = jsonb_set(identity_data, '{email}', '"admin@medo.com"'),
      updated_at = now()
  WHERE user_id = v_uid AND provider = 'email';

  UPDATE public.profiles
  SET email = 'admin@medo.com'
  WHERE id = v_uid;
END $$;
