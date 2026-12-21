BEGIN;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.profiles
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES
ON TABLE public.user_roles
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES (
    id, user_id, email, display_name,
    avatar_url, plan, created_at, updated_at
)
ON TABLE public.profiles
FROM PUBLIC, anon, authenticated;

REVOKE ALL PRIVILEGES (
    id, user_id, role
)
ON TABLE public.user_roles
FROM PUBLIC, anon, authenticated;

GRANT SELECT
ON TABLE public.profiles
TO authenticated;

GRANT UPDATE (display_name, avatar_url)
ON TABLE public.profiles
TO authenticated;

GRANT SELECT
ON TABLE public.user_roles
TO authenticated;

DROP POLICY IF EXISTS
"Users can insert their own profile"
ON public.profiles;

DROP POLICY IF EXISTS
"Users can update their own profile"
ON public.profiles;

CREATE POLICY "Users can update their own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

COMMIT;