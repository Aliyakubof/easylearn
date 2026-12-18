-- EasyLearn Competition Schema (Cloudflare D1 / SQLite)
-- Free-tier friendly: indexed top-N queries, no streaks, UTC+5 (Toshkent) day/week keys.

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT 'blue',
    last_batch_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS period_scores (
    period_type TEXT NOT NULL CHECK (period_type IN ('day', 'week', 'all')),
    period_key TEXT NOT NULL,
    user_id TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    words_count INTEGER NOT NULL DEFAULT 0,
    goal_claimed INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (period_type, period_key, user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_period_rank
    ON period_scores (period_type, period_key, xp DESC, updated_at ASC);

CREATE TABLE IF NOT EXISTS challenge_attempts (
    day_key TEXT NOT NULL,
    user_id TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    submitted_at INTEGER,
    score INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 10,
    duration_ms INTEGER,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    answers_json TEXT,
    PRIMARY KEY (day_key, user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_challenge_rank
    ON challenge_attempts (day_key, score DESC, duration_ms ASC, submitted_at ASC)
    WHERE submitted_at IS NOT NULL;
