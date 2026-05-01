-- ============================================================
--  BEN-TO-DO — Database Schema (PostgreSQL)
--  Project: Ben-To-Do | Productivity App untuk Mahasiswa
--  Stack : React + Express + PostgreSQL
-- ============================================================
 
-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
 
-- ============================================================
-- 1. USERS
--    Menyimpan data akun, level energi harian, XP, dan streak
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    email             VARCHAR(255) NOT NULL UNIQUE,
    password_hash     VARCHAR(255) NOT NULL,
    name              VARCHAR(100) NOT NULL,
    current_energy    INT         NOT NULL DEFAULT 100 CHECK (current_energy >= 0 AND current_energy <= 200),
    max_energy        INT         NOT NULL DEFAULT 100 CHECK (max_energy > 0 AND max_energy <= 200),
    xp_points         INT         NOT NULL DEFAULT 0 CHECK (xp_points >= 0),
    streak_count      INT         NOT NULL DEFAULT 0 CHECK (streak_count >= 0),
    last_active_date  DATE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
COMMENT ON TABLE  users IS 'Akun pengguna aplikasi Ben-To-Do';
COMMENT ON COLUMN users.current_energy  IS 'Sisa energi mental hari ini (0-200)';
COMMENT ON COLUMN users.max_energy      IS 'Kapasitas baterai mental maksimum user';
COMMENT ON COLUMN users.xp_points       IS 'Total XP yang dikumpulkan user (fitur future)';
COMMENT ON COLUMN users.streak_count    IS 'Jumlah hari beruntun menyelesaikan minimal 1 task';
 
-- ============================================================
-- 2. TEMPLATES
--    Template task instan yang bisa dipakai berulang
-- ============================================================
CREATE TABLE IF NOT EXISTS templates (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(150) NOT NULL,
    description   TEXT,
    is_public     BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
COMMENT ON TABLE  templates IS 'Template task instan (auto-populate subtask)';
COMMENT ON COLUMN templates.is_public IS 'Jika TRUE, template bisa dipakai user lain (Silent Library)';
 
-- ============================================================
-- 3. TEMPLATE_SUBTASKS
--    Daftar subtask bawaan di dalam sebuah template
-- ============================================================
CREATE TABLE IF NOT EXISTS template_subtasks (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id  UUID        NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
    title        VARCHAR(255) NOT NULL,
    energy_type  VARCHAR(10)  NOT NULL CHECK (energy_type IN ('drain', 'rest', 'neutral')),
    energy_cost  INT          NOT NULL DEFAULT 0 CHECK (energy_cost >= 0),
    sort_order   INT          NOT NULL DEFAULT 0
);
 
COMMENT ON TABLE  template_subtasks IS 'Subtask bawaan di setiap template';
COMMENT ON COLUMN template_subtasks.energy_type IS 'drain = mengurangi energi, rest = menambah, neutral = tidak berpengaruh';
COMMENT ON COLUMN template_subtasks.energy_cost IS 'Nilai persentase energi yang berubah saat task selesai';
COMMENT ON COLUMN template_subtasks.sort_order  IS 'Urutan tampil subtask dalam template';
 
-- ============================================================
-- 4. TASKS
--    Main Task (folder) dan Sub-Task; mendukung self-referential
--    untuk hierarki parent → child
-- ============================================================
CREATE TABLE IF NOT EXISTS tasks (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_task_id   UUID         REFERENCES tasks(id) ON DELETE CASCADE,
    template_id      UUID         REFERENCES templates(id) ON DELETE SET NULL,
    title            VARCHAR(255) NOT NULL,
    description      TEXT,
    task_type        VARCHAR(20)  NOT NULL DEFAULT 'subtask'
                                  CHECK (task_type IN ('main', 'subtask')),
    energy_type      VARCHAR(10)  NOT NULL DEFAULT 'drain'
                                  CHECK (energy_type IN ('drain', 'rest', 'neutral')),
    energy_cost      INT          NOT NULL DEFAULT 0 CHECK (energy_cost >= 0),
    status           VARCHAR(20)  NOT NULL DEFAULT 'todo'
                                  CHECK (status IN ('todo', 'doing', 'done', 'archived')),
    priority         INT          NOT NULL DEFAULT 0,
    deadline         TIMESTAMPTZ,
    completed_at     TIMESTAMPTZ,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
 
    -- Main task tidak boleh punya parent
    CONSTRAINT chk_main_task_no_parent
        CHECK (task_type != 'main' OR parent_task_id IS NULL),
    -- Subtask harus punya parent
    CONSTRAINT chk_subtask_has_parent
        CHECK (task_type != 'subtask' OR parent_task_id IS NOT NULL)
);
 
COMMENT ON TABLE  tasks IS 'Task utama (folder) dan subtask dengan label energi';
COMMENT ON COLUMN tasks.task_type    IS 'main = folder/group task, subtask = item individual';
COMMENT ON COLUMN tasks.energy_type  IS 'Apakah task drain atau rest energi';
COMMENT ON COLUMN tasks.energy_cost  IS 'Besar perubahan energi (%) saat task di-done';
COMMENT ON COLUMN tasks.status       IS 'todo | doing | done | archived';
COMMENT ON COLUMN tasks.priority     IS 'Angka lebih tinggi = prioritas lebih tinggi';
 
-- ============================================================
-- 5. ENERGY_LOGS
--    Riwayat perubahan energi user; dipicu oleh aksi task done
-- ============================================================
CREATE TABLE IF NOT EXISTS energy_logs (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id        UUID        REFERENCES tasks(id) ON DELETE SET NULL,
    energy_before  INT         NOT NULL,
    energy_after   INT         NOT NULL,
    energy_delta   INT         NOT NULL,  -- negatif = drain, positif = rest
    action_type    VARCHAR(30) NOT NULL
                               CHECK (action_type IN ('task_done', 'manual_reset', 'daily_reset', 'task_undone')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
COMMENT ON TABLE  energy_logs IS 'Audit trail perubahan energi mental user';
COMMENT ON COLUMN energy_logs.energy_delta IS 'Negatif = berkurang (drain), positif = bertambah (rest)';
COMMENT ON COLUMN energy_logs.action_type  IS 'Pemicu perubahan energi';
 
-- ============================================================
-- 6. FOCUS_SESSIONS
--    Sesi Focus Timer — mencatat monotasking per subtask
-- ============================================================
CREATE TABLE IF NOT EXISTS focus_sessions (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id          UUID        REFERENCES tasks(id) ON DELETE SET NULL,
    duration_seconds INT         NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    status           VARCHAR(20) NOT NULL DEFAULT 'running'
                                 CHECK (status IN ('running', 'completed', 'cancelled')),
    started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at         TIMESTAMPTZ
);
 
COMMENT ON TABLE  focus_sessions IS 'Sesi focus timer yang memaksa monotasking';
COMMENT ON COLUMN focus_sessions.duration_seconds IS 'Total durasi sesi dalam detik';
COMMENT ON COLUMN focus_sessions.status           IS 'running | completed | cancelled';
 
-- ============================================================
-- INDEXES — Optimasi query umum
-- ============================================================
 
-- Users
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
 
-- Tasks
CREATE INDEX IF NOT EXISTS idx_tasks_user_id        ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_parent_task_id ON tasks(parent_task_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status         ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline       ON tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_energy_cost    ON tasks(energy_cost);  -- untuk filter energi dashboard
 
-- Energy logs
CREATE INDEX IF NOT EXISTS idx_energy_logs_user_id    ON energy_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_energy_logs_created_at ON energy_logs(created_at);
 
-- Focus sessions
CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_id    ON focus_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_started_at ON focus_sessions(started_at);
 
-- Templates
CREATE INDEX IF NOT EXISTS idx_templates_created_by ON templates(created_by);
CREATE INDEX IF NOT EXISTS idx_templates_is_public  ON templates(is_public);
 
-- ============================================================
-- TRIGGER — Auto-update updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
 
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
 
DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
 
DROP TRIGGER IF EXISTS trg_templates_updated_at ON templates;
CREATE TRIGGER trg_templates_updated_at
    BEFORE UPDATE ON templates
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
 
-- ============================================================
-- VIEWS — Query siap pakai untuk backend
-- ============================================================
 
-- Dashboard: Ambil subtask yang energy_cost <= sisa energi user
CREATE OR REPLACE VIEW v_dashboard_tasks AS
SELECT
    t.id,
    t.user_id,
    t.parent_task_id,
    t.title,
    t.description,
    t.energy_type,
    t.energy_cost,
    t.status,
    t.priority,
    t.deadline,
    u.current_energy,
    CASE WHEN t.energy_cost <= u.current_energy THEN TRUE ELSE FALSE END AS is_visible
FROM tasks t
JOIN users u ON u.id = t.user_id
WHERE t.task_type = 'subtask'
  AND t.status NOT IN ('done', 'archived');
 
COMMENT ON VIEW v_dashboard_tasks IS
  'Bento Grid filter — is_visible=TRUE jika energy_cost <= sisa energi user';
 
-- Ringkasan energi harian per user
CREATE OR REPLACE VIEW v_daily_energy_summary AS
SELECT
    user_id,
    DATE(created_at) AS log_date,
    COUNT(*)         AS total_actions,
    SUM(CASE WHEN energy_delta < 0 THEN ABS(energy_delta) ELSE 0 END) AS total_drained,
    SUM(CASE WHEN energy_delta > 0 THEN energy_delta ELSE 0 END)       AS total_restored
FROM energy_logs
GROUP BY user_id, DATE(created_at);
