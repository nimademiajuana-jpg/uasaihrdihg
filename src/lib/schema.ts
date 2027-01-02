export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS properties (
  id SERIAL PRIMARY KEY,
  brand TEXT NOT NULL,
  hotel_name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  role TEXT NOT NULL CONSTRAINT users_role_check CHECK (role IN ('hrd','gm','hrd_staff','supervisor','trainee','probation')),
  email TEXT UNIQUE,
  username TEXT UNIQUE,
  full_name TEXT NOT NULL,
  department TEXT,
  cohort TEXT,
  gender TEXT,
  address TEXT,
  birth_date TEXT,
  training_start_date TEXT,
  training_end_date TEXT,
  photo_url TEXT,
  secret_hash TEXT NOT NULL,
  is_anchor_hrd INTEGER NOT NULL DEFAULT 0,
  must_change_pin INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Migrasi idempoten untuk database yang sudah berjalan (kolom profil trainee).
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS training_start_date TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS training_end_date TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_url TEXT;

-- Migrasi idempoten untuk database yang sudah berjalan (role HRD Staff, Supervisor, Trainee, Probation).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('hrd','gm','hrd_staff','supervisor','trainee','probation'));

CREATE TABLE IF NOT EXISTS modules (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('onboarding','department')),
  department TEXT,
  division TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  order_no INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- Migrasi idempoten untuk database yang sudah berjalan (divisi modul departemen).
ALTER TABLE modules ADD COLUMN IF NOT EXISTS division TEXT;

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  is_checked INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (approval_status IN ('draft','submitted','approved','revision','incomplete')),
  approval_note TEXT NOT NULL DEFAULT '',
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at TEXT,
  autosaved_at TEXT,
  UNIQUE (user_id, module_id)
);

CREATE TABLE IF NOT EXISTS journey_confirmations (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  trainee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department TEXT NOT NULL,
  confirmed_by INTEGER NOT NULL REFERENCES users(id),
  filled_count INTEGER NOT NULL,
  approved_count INTEGER NOT NULL,
  total_items INTEGER NOT NULL,
  is_partial INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  confirmed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_summaries (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  trainee_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  readiness_score INTEGER NOT NULL,
  strengths_json TEXT NOT NULL DEFAULT '[]',
  gaps_json TEXT NOT NULL DEFAULT '[]',
  recommended_action TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  summary_text TEXT NOT NULL DEFAULT '',
  original_json TEXT,
  override_notes TEXT NOT NULL DEFAULT '',
  override_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_overridden INTEGER NOT NULL DEFAULT 0,
  model TEXT NOT NULL DEFAULT 'fallback',
  generated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS final_decisions (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  trainee_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  hrd_approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  hrd_approved_at TEXT,
  hrd_note TEXT NOT NULL DEFAULT '',
  gm_approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  gm_approved_at TEXT,
  decision TEXT CHECK (decision IN ('lanjut_kontrak','perpanjang_probation','tidak_dilanjutkan')),
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

-- Migrasi idempoten: catatan HRD untuk General Manager pada keputusan final.
ALTER TABLE final_decisions ADD COLUMN IF NOT EXISTS hrd_note TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS certificate_templates (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL UNIQUE REFERENCES properties(id) ON DELETE CASCADE,
  hotel_name TEXT NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#00704A',
  signatory_hr_name TEXT NOT NULL DEFAULT '',
  signatory_gm_name TEXT NOT NULL DEFAULT '',
  certificate_prefix TEXT NOT NULL DEFAULT '',
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  property_id INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  trainee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id INTEGER NOT NULL REFERENCES certificate_templates(id),
  certificate_number TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 0
);

-- Migrasi idempoten: sertifikat menunggu diunggah HRD agar tampil di halaman trainee.
ALTER TABLE certificates ADD COLUMN IF NOT EXISTS is_published INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  property_id INTEGER REFERENCES properties(id) ON DELETE SET NULL,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id INTEGER,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_property_role ON users(property_id, role);
CREATE INDEX IF NOT EXISTS idx_modules_property ON modules(property_id, scope, department, order_no);
CREATE INDEX IF NOT EXISTS idx_submissions_user ON submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_confirmations_trainee ON journey_confirmations(trainee_id, confirmed_at);
CREATE INDEX IF NOT EXISTS idx_audit_property_created ON audit_logs(property_id, created_at);
CREATE INDEX IF NOT EXISTS idx_certificates_trainee ON certificates(trainee_id);
`;
