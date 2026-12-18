# EasyLearn Competition Design (Leaderboard + Daily Challenge)

## Goal
Add a lightweight, streak-free user competition to EasyLearn so learners can see where they rank for completing daily word-memorization exercises and take a fair, shared 10-word Daily Challenge. Hosted on the existing Cloudflare Worker using **Cloudflare D1 (Workers Free tier)**.

## Core Decisions
- **No streaks** in competition (existing personal `Statistika` streak counter stays untouched).
- **No password/email login**: passwordless profile created with `name` (2–24 chars) + `avatar_color` (8 Apple-palette choices). Duplicate display names allowed; each user gets a unique `crypto.randomUUID()` and a 32-byte random bearer token (only SHA-256 hex stored in D1).
- **Post-update name prompt**: shows on startup when neither a saved profile nor a dismissed flag exists; existing `localStorage` words and settings remain untouched. Works offline (saves pending profile locally and syncs once connected).
- **Timezone**: `UTC+5` (Toshkent) for daily (`YYYY-MM-DD`) and ISO weekly (`YYYY-Www`) resets.
- **Database**: Cloudflare D1 (`DB` binding) with 3 indexed tables (`users`, `period_scores`, `challenge_attempts`) to stay well within Workers Free limits (5M reads/day, 100k writes/day, 500 MB/DB).

## Approaches Considered
1. **Weighted XP + Shared Daily Challenge (Chosen)** — rewards harder exercises more than easier taps and gives everyone one server-graded daily quiz so rankings stay fair despite private `localStorage` vocabularies.
2. **Flat 1-exercise = 1-point leaderboard** — simpler, but equates random quiz clicks with full spelling practice.
3. **Real-time 1v1 duels (Durable Objects)** — unnecessary infrastructure and empty-lobby friction at current scale.

## Scoring & Anti-Spam
- `quiz`: +3 XP per correct answer
- `fill`: +4 XP per correct answer
- `writing`: +5 XP per correct word
- `match`: +10 XP per completed round
- `goal`: +20 XP bonus (once per UTC+5 day, enforced via `goal_claimed` in D1)
- `flashcards` swipe / status toggle / wrong answers: **0 XP**
- Daily regular-exercise cap: **600 XP / day** (computed strictly server-side from event counts; raw XP is never accepted).
- Client deduplicates `(mode, wordId)` per UTC+5 day and batches events (round end / 5s debounce / `pagehide`) with `batchId` idempotency (`users.last_batch_id`).
- Daily Challenge: 10 deterministic words (5 core packs + 5 reading pack) from `challenge-pool.js`, 6 `en-uz` + 4 `uz-en`, 1 attempt/day, server-tracked start time, `duration_ms` clamped to `[3s, 15m]`, `+5 XP` per correct answer + `+15 XP` perfect-score bonus.

## API Routes (`worker.js`)
- `POST /api/profile` — create profile, return `{ profile, token }`
- `POST /api/profile/update` — update `name`/`avatarColor` (Bearer auth)
- `GET /api/profile` — return own profile + today's rank/XP (Bearer auth)
- `POST /api/score` — record batched correct exercise counts (Bearer auth)
- `GET /api/leaderboard?period=day|week|all` — Top 50 + caller rank/row + total participants
- `GET /api/challenge/today` — today's challenge status, countdown, Top 20, caller rank (+ questions if started, + review if completed)
- `POST /api/challenge/start` — start (or resume) today's attempt (Bearer auth)
- `POST /api/challenge/submit` — grade 10 answers server-side, award XP once (Bearer auth)

## Setup
Create a D1 database (`npx wrangler d1 create easylearn-db`), put its `database_id` into `wrangler.jsonc`, run `npx wrangler d1 migrations apply easylearn-db --remote`, and deploy the Worker. Existing `/api/health` and `/api/gemini` continue working even if `DB` is not yet bound (competition endpoints return HTTP 503).
