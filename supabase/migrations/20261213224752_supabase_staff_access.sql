-- Staff credentials belong to Supabase Auth. Player IDs and emails are separate identities.
CREATE TABLE IF NOT EXISTS tidalis.supabase_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS tidalis.supabase_staff_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES tidalis.supabase_admins(user_id) ON DELETE CASCADE,
  auth_session_id uuid NOT NULL REFERENCES auth.sessions(id) ON DELETE CASCADE,
  expires bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS supabase_staff_sessions_user_idx ON tidalis.supabase_staff_sessions(user_id);
CREATE INDEX IF NOT EXISTS supabase_staff_sessions_auth_idx ON tidalis.supabase_staff_sessions(auth_session_id);
ALTER TABLE tidalis.supabase_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE tidalis.supabase_staff_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON tidalis.supabase_admins, tidalis.supabase_staff_sessions FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA tidalis TO supabase_auth_admin;
GRANT INSERT (user_id) ON tidalis.supabase_admins TO supabase_auth_admin;
DROP POLICY IF EXISTS auth_service_provisions_staff ON tidalis.supabase_admins;
CREATE POLICY auth_service_provisions_staff ON tidalis.supabase_admins FOR INSERT TO supabase_auth_admin WITH CHECK (true);

-- The Admin API records its service actor and the new user's UUID in event traits.
-- Public signup events use the actual actor and omit the target UUID.
CREATE OR REPLACE FUNCTION tidalis.record_staff_creation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  INSERT INTO tidalis.supabase_admins(user_id)
  VALUES ((NEW.payload->'traits'->>'user_id')::uuid) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION tidalis.record_staff_creation() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION tidalis.record_staff_creation() TO supabase_auth_admin;
CREATE OR REPLACE TRIGGER tidalis_staff_created AFTER INSERT ON auth.audit_log_entries
FOR EACH ROW WHEN (
  NEW.payload->>'action' = 'user_signedup'
  AND NEW.payload->>'actor_id' = '00000000-0000-0000-0000-000000000000'
  AND NEW.payload->>'actor_username' = 'service_role'
  AND NEW.payload->'traits'->>'provider' = 'email'
  AND NEW.payload->'traits'->>'user_id' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
)
EXECUTE FUNCTION tidalis.record_staff_creation();
