CREATE TABLE IF NOT EXISTS tidalis.admin_users (
  user_id TEXT PRIMARY KEY REFERENCES tidalis.users(id) ON DELETE CASCADE
);
ALTER TABLE tidalis.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON tidalis.admin_users FROM PUBLIC;
