-- Provision the single owner account: confirm the email and grant the admin role.
UPDATE auth.users SET email_confirmed_at = NOW() WHERE email = 'owner@medo.com';

UPDATE public.profiles
SET role = 'admin'::public.user_role, display_name = 'Owner'
WHERE email = 'owner@medo.com';
