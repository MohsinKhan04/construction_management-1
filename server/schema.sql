-- Project Management: database schema (runs automatically on server start; safe to re-run)
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, login text NOT NULL, pw_hash text NOT NULL, must_change boolean NOT NULL DEFAULT true,
  name text NOT NULL, email text, phone text, role text NOT NULL, ents jsonb NOT NULL DEFAULT '[]', scope text NOT NULL DEFAULT 'all',
  locs jsonb NOT NULL DEFAULT '[]', pids jsonb NOT NULL DEFAULT '[]', mods jsonb, active boolean NOT NULL DEFAULT true,
  failed int NOT NULL DEFAULT 0, locked_until timestamptz, last_login timestamptz, pw_changed timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS users_login_uq ON users (lower(login));
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, ip text, ua text);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE TABLE IF NOT EXISTS collections (
  name text PRIMARY KEY, data jsonb NOT NULL, version bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(), updated_by text);
CREATE TABLE IF NOT EXISTS change_log (
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), user_id text, user_name text,
  collection text, op text, ref text, ip text);
CREATE INDEX IF NOT EXISTS change_log_at ON change_log (at DESC);
CREATE TABLE IF NOT EXISTS activity_log (
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), user_id text, who text, what text, pid text, type text, app_time text);
CREATE INDEX IF NOT EXISTS activity_log_at ON activity_log (at DESC);
CREATE TABLE IF NOT EXISTS auth_log (
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), login text, user_id text, event text, ok boolean, ip text, ua text);
CREATE INDEX IF NOT EXISTS auth_log_at ON auth_log (at DESC);
CREATE TABLE IF NOT EXISTS ip_attempts (ip text PRIMARY KEY, fails int NOT NULL DEFAULT 0, window_start timestamptz NOT NULL DEFAULT now());
-- images attached to support issues (only the person who raised the issue and the administrator can open them)
CREATE TABLE IF NOT EXISTS attachments (
  id text PRIMARY KEY, owner_id text NOT NULL, ticket_id text NOT NULL, name text, mime text NOT NULL, size int NOT NULL,
  data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS attachments_ticket ON attachments (ticket_id);
-- date correction (records the live app stamped with the demo date 16 Nov 2026): every value changed, so it can be undone
CREATE TABLE IF NOT EXISTS datefix_runs (
  id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), user_id text, user_name text, n int NOT NULL DEFAULT 0, changes jsonb NOT NULL, undone_at timestamptz);
-- Dec 2026: the sign-in role 'Sales / CRM' is split into 'Sales Manager' and 'Sales Executive' (runs on every start; does nothing once done).
-- The existing Sales / CRM user becomes the Sales Manager; both new roles start with the old role's module access.
UPDATE users SET role = 'Sales Manager', updated_at = now() WHERE role = 'Sales / CRM';
UPDATE collections SET data = (data - 'Sales / CRM') || jsonb_build_object('Sales Manager', COALESCE(data -> 'Sales Manager', data -> 'Sales / CRM'), 'Sales Executive', COALESCE(data -> 'Sales Executive', data -> 'Sales / CRM')), version = version + 1, updated_at = now() WHERE name = 'roleAcc' AND jsonb_typeof(data) = 'object' AND data ? 'Sales / CRM';
-- phone notifications (Web Push): one row per phone/browser that switched them on; the key pair when not set on the server
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, p256dh text NOT NULL, auth text NOT NULL,
  ua text, created_at timestamptz NOT NULL DEFAULT now(), last_ok timestamptz, fails int NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS push_subs_user ON push_subs (user_id);
CREATE TABLE IF NOT EXISTS push_sent (key text PRIMARY KEY, user_id text, at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS push_keys (id int PRIMARY KEY, pub text NOT NULL, priv text NOT NULL);
