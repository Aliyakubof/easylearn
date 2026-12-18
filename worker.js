/**
 * EasyLearn — Cloudflare Worker (Static Assets + Gemini API Proxy + D1 Competition API)
 *
 * Setup in Cloudflare Dashboard / Wrangler:
 *   1. Secret: GEMINI_API_KEY
 *   2. D1 binding: DB (database_name: easylearn-db, migrations: migrations/0001_competition.sql)
 */

import { CHALLENGE_POOL } from './challenge-pool.js';

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1/interactions';
const MAX_GEMINI_BODY_BYTES = 12 * 1024 * 1024; // 12 MB (up to 4 compressed images)
const MAX_API_BODY_BYTES = 16 * 1024; // 16 KB for competition endpoints
const ALLOWED_MODELS = new Set([
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen'
]);

// Competition constants (UTC+5 Toshkent)
const UZT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ALLOWED_AVATAR_COLORS = new Set([
    'blue', 'teal', 'green', 'amber', 'rose', 'indigo', 'sky', 'violet'
]);
const ALLOWED_PERIODS = new Set(['day', 'week', 'all']);
const MODE_RULES = {
    quiz: { xp: 3, maxCount: 30, maxWordsPer: 1 },
    fill: { xp: 4, maxCount: 30, maxWordsPer: 1 },
    writing: { xp: 5, maxCount: 30, maxWordsPer: 1 },
    match: { xp: 10, maxCount: 10, maxWordsPer: 6 },
    goal: { xp: 20, maxCount: 1, maxWordsPer: 0 }
};
const DAILY_XP_CAP = 600;
const SCORE_COOLDOWN_MS = 1200;
const LEADERBOARD_LIMIT = 50;
const CHALLENGE_LEADERBOARD_LIMIT = 20;
const CHALLENGE_COUNT = 10;
const CHALLENGE_CORE_COUNT = 5;
const CHALLENGE_XP_PER_CORRECT = 5;
const CHALLENGE_PERFECT_BONUS = 15;
const CHALLENGE_MIN_DURATION_MS = 3000;
const CHALLENGE_MAX_DURATION_MS = 15 * 60 * 1000;
const LEADERBOARD_CACHE_TTL_SEC = 15;

// =============================================================================
// HTTP & CORS HELPERS
// =============================================================================
function isOriginAllowed(origin, requestUrl, env) {
    if (!origin) return true; // Same-origin requests without Origin header
    let parsed;
    try {
        parsed = new URL(origin);
    } catch (_) {
        return false;
    }
    if (parsed.host === requestUrl.host) return true;
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    if (parsed.hostname.endsWith('.yokubov.workers.dev')) return true;
    if (env && env.ALLOWED_ORIGIN) {
        const extras = String(env.ALLOWED_ORIGIN).split(',').map(s => s.trim()).filter(Boolean);
        if (extras.includes(origin) || extras.includes(parsed.host)) return true;
    }
    return false;
}

function buildCorsHeaders(origin, allowed) {
    const headers = {
        'Vary': 'Origin',
        'Cache-Control': 'no-store'
    };
    if (origin && allowed) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
        headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
        headers['Access-Control-Max-Age'] = '86400';
    }
    return headers;
}

function jsonResponse(body, status, extraHeaders) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            ...extraHeaders
        }
    });
}

function errorResponse(status, message, cors, extra) {
    return jsonResponse({ error: { code: status, message, ...(extra || {}) } }, status, cors);
}

async function readJsonBody(request, maxBytes) {
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > maxBytes) {
        return { error: { status: 413, message: "So'rov hajmi juda katta." } };
    }
    let rawText;
    try {
        rawText = await request.text();
    } catch (_) {
        return { error: { status: 400, message: "So'rov tanasini o'qib bo'lmadi." } };
    }
    if (rawText.length > maxBytes) {
        return { error: { status: 413, message: "So'rov hajmi juda katta." } };
    }
    if (!rawText.trim()) {
        return { data: {} };
    }
    try {
        const parsed = JSON.parse(rawText);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { error: { status: 400, message: "JSON obyekti kutilmoqda." } };
        }
        return { data: parsed };
    } catch (_) {
        return { error: { status: 400, message: "JSON formati noto'g'ri." } };
    }
}

// =============================================================================
// TIMEZONE (UTC+5 TOSHKENT) & CRYPTO HELPERS
// =============================================================================
function getUztParts(nowMs = Date.now()) {
    const shifted = new Date(nowMs + UZT_OFFSET_MS);
    return {
        year: shifted.getUTCFullYear(),
        month: shifted.getUTCMonth() + 1,
        day: shifted.getUTCDate()
    };
}

function getUztDateKey(nowMs = Date.now()) {
    const { year, month, day } = getUztParts(nowMs);
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getUztWeekKey(nowMs = Date.now()) {
    const { year, month, day } = getUztParts(nowMs);
    const d = new Date(Date.UTC(year, month - 1, day));
    const dayNum = d.getUTCDay() || 7; // Monday=1..Sunday=7
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const isoYear = d.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / DAY_MS) + 1) / 7);
    return `${isoYear}-W${String(weekNo).padStart(2, '0')}`;
}

function getMsUntilNextUztDay(nowMs = Date.now()) {
    const { year, month, day } = getUztParts(nowMs);
    const nextMidnightUtc = Date.UTC(year, month - 1, day + 1) - UZT_OFFSET_MS;
    return Math.max(1000, nextMidnightUtc - nowMs);
}

function getPeriodKey(period, nowMs = Date.now()) {
    if (period === 'day') return getUztDateKey(nowMs);
    if (period === 'week') return getUztWeekKey(nowMs);
    return 'all';
}

function generateBearerToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Hex(input) {
    const data = new TextEncoder().encode(String(input));
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

function sanitizeName(raw) {
    if (typeof raw !== 'string') return '';
    return raw
        .replace(/[\u0000-\u001F\u007F]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function validateProfileInput(body, requireName) {
    const out = {};
    if (body.name !== undefined || requireName) {
        const clean = sanitizeName(body.name);
        const len = Array.from(clean).length;
        if (len < 2 || len > 24) {
            return { error: "Ism 2 dan 24 tagacha belgidan iborat bo'lishi kerak." };
        }
        out.name = clean;
    }
    if (body.avatarColor !== undefined) {
        const color = String(body.avatarColor || '').trim().toLowerCase();
        if (!ALLOWED_AVATAR_COLORS.has(color)) {
            return { error: "Avatar rangi noto'g'ri." };
        }
        out.avatarColor = color;
    }
    return { data: out };
}

function extractBearerToken(request) {
    const header = request.headers.get('Authorization') || '';
    if (!header.startsWith('Bearer ')) return '';
    const token = header.slice(7).trim();
    if (!token || token.length > 200) return '';
    return token;
}

async function authenticateUser(request, env) {
    const token = extractBearerToken(request);
    if (!token) return null;
    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
        'SELECT id, name, avatar_color, last_batch_id FROM users WHERE token_hash = ? LIMIT 1'
    ).bind(tokenHash).first();
    return row || null;
}

// =============================================================================
// LIGHTWEIGHT EDGE CACHE FOR PUBLIC LEADERBOARDS
// =============================================================================
function getEdgeCache() {
    try {
        if (typeof caches !== 'undefined' && caches && caches.default) {
            return caches.default;
        }
    } catch (_) { }
    return null;
}

function buildCacheUrl(key) {
    return `https://cache.easylearn.internal/${encodeURIComponent(key)}`;
}

async function readCachedJson(key) {
    const cache = getEdgeCache();
    if (!cache) return null;
    try {
        const hit = await cache.match(buildCacheUrl(key));
        if (!hit) return null;
        return await hit.json();
    } catch (_) {
        return null;
    }
}

function writeCachedJson(key, data, ttlSec, ctx) {
    const cache = getEdgeCache();
    if (!cache) return;
    const res = new Response(JSON.stringify(data), {
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${ttlSec}`
        }
    });
    const p = cache.put(buildCacheUrl(key), res).catch(() => { });
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
}

function invalidateCacheKeys(keys, ctx) {
    const cache = getEdgeCache();
    if (!cache || !keys.length) return;
    const p = Promise.all(keys.map(k => cache.delete(buildCacheUrl(k)).catch(() => { })));
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
}

// =============================================================================
// SCORE & LEADERBOARD DB HELPERS
// =============================================================================
async function fetchUserRankForPeriod(db, period, periodKey, userId) {
    const mine = await db.prepare(
        'SELECT xp, words_count, goal_claimed, updated_at FROM period_scores WHERE period_type = ? AND period_key = ? AND user_id = ? LIMIT 1'
    ).bind(period, periodKey, userId).first();
    if (!mine || mine.xp <= 0) {
        return { xp: 0, wordsCount: 0, goalClaimed: Boolean(mine && mine.goal_claimed), rank: null, updatedAt: mine ? mine.updated_at : null };
    }
    const ahead = await db.prepare(
        'SELECT COUNT(*) AS cnt FROM period_scores WHERE period_type = ? AND period_key = ? AND (xp > ? OR (xp = ? AND updated_at < ?))'
    ).bind(period, periodKey, mine.xp, mine.xp, mine.updated_at).first();
    return {
        xp: mine.xp,
        wordsCount: mine.words_count,
        goalClaimed: Boolean(mine.goal_claimed),
        rank: Number((ahead && ahead.cnt) || 0) + 1,
        updatedAt: mine.updated_at
    };
}

async function fetchPublicLeaderboard(db, period, periodKey, fresh, ctx) {
    const cacheKey = `lb:${period}:${periodKey}`;
    if (!fresh) {
        const cached = await readCachedJson(cacheKey);
        if (cached) return cached;
    }

    const [topRes, countRes] = await db.batch([
        db.prepare(
            `SELECT p.user_id, u.name, u.avatar_color, p.xp, p.words_count
             FROM period_scores p
             INNER JOIN users u ON u.id = p.user_id
             WHERE p.period_type = ? AND p.period_key = ? AND p.xp > 0
             ORDER BY p.xp DESC, p.updated_at ASC
             LIMIT ?`
        ).bind(period, periodKey, LEADERBOARD_LIMIT),
        db.prepare(
            'SELECT COUNT(*) AS cnt FROM period_scores WHERE period_type = ? AND period_key = ? AND xp > 0'
        ).bind(period, periodKey)
    ]);

    const rows = (topRes && Array.isArray(topRes.results)) ? topRes.results : [];
    const top = rows.map((r, idx) => ({
        rank: idx + 1,
        userId: r.user_id,
        name: r.name,
        avatarColor: r.avatar_color || 'blue',
        xp: Number(r.xp || 0),
        wordsCount: Number(r.words_count || 0)
    }));
    const totalParticipants = Number((countRes && countRes.results && countRes.results[0] && countRes.results[0].cnt) || 0);
    const payload = { period, periodKey, top, totalParticipants };
    writeCachedJson(cacheKey, payload, LEADERBOARD_CACHE_TTL_SEC, ctx);
    return payload;
}

function buildPeriodUpsertStatements(db, userId, dayKey, weekKey, addedXp, addedWords, goalFlag, nowMs) {
    const sql = `
        INSERT INTO period_scores (period_type, period_key, user_id, xp, words_count, goal_claimed, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(period_type, period_key, user_id) DO UPDATE SET
            xp = xp + excluded.xp,
            words_count = words_count + excluded.words_count,
            goal_claimed = MAX(goal_claimed, excluded.goal_claimed),
            updated_at = excluded.updated_at
    `;
    return [
        db.prepare(sql).bind('day', dayKey, userId, addedXp, addedWords, goalFlag ? 1 : 0, nowMs),
        db.prepare(sql).bind('week', weekKey, userId, addedXp, addedWords, 0, nowMs),
        db.prepare(sql).bind('all', 'all', userId, addedXp, addedWords, 0, nowMs)
    ];
}

// =============================================================================
// DETERMINISTIC DAILY CHALLENGE GENERATOR (SERVER-SIDE ONLY)
// =============================================================================
function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function seededShuffle(items, rand) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

function normKey(str) {
    return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildDailyChallenge(dayKey) {
    const rand = mulberry32(fnv1a32(`easylearn-daily-challenge-v1:${dayKey}`));
    const core = CHALLENGE_POOL.filter(item => item.c === 1);
    const reading = CHALLENGE_POOL.filter(item => item.c === 0);

    const picked = [];
    const usedWords = new Set();
    const usedTrans = new Set();

    const tryTake = (list, target) => {
        const shuffled = seededShuffle(list, rand);
        let taken = 0;
        for (const item of shuffled) {
            if (taken >= target) break;
            const wk = normKey(item.w);
            const tk = normKey(item.t);
            if (usedWords.has(wk) || usedTrans.has(tk)) continue;
            usedWords.add(wk);
            usedTrans.add(tk);
            picked.push(item);
            taken++;
        }
    };

    tryTake(core, CHALLENGE_CORE_COUNT);
    tryTake(reading, CHALLENGE_COUNT - picked.length);
    if (picked.length < CHALLENGE_COUNT) {
        tryTake(CHALLENGE_POOL, CHALLENGE_COUNT - picked.length);
    }

    const ordered = seededShuffle(picked, rand).slice(0, CHALLENGE_COUNT);
    const dirs = seededShuffle([
        'en-uz', 'en-uz', 'en-uz', 'en-uz', 'en-uz', 'en-uz',
        'uz-en', 'uz-en', 'uz-en', 'uz-en'
    ], rand);

    return ordered.map((item, idx) => {
        const direction = dirs[idx] || 'en-uz';
        const prompt = direction === 'en-uz' ? item.w : item.t;
        const correctText = direction === 'en-uz' ? item.t : item.w;
        const seenOpt = new Set([normKey(correctText)]);
        const distractors = [];

        // Pick 3 unambiguous distractors
        let guard = 0;
        while (distractors.length < 3 && guard < CHALLENGE_POOL.length * 4) {
            guard++;
            const cand = CHALLENGE_POOL[Math.floor(rand() * CHALLENGE_POOL.length)];
            if (!cand || normKey(cand.w) === normKey(item.w)) continue;
            if (normKey(cand.t) === normKey(item.t)) continue;
            const text = direction === 'en-uz' ? cand.t : cand.w;
            const nk = normKey(text);
            if (seenOpt.has(nk)) continue;
            seenOpt.add(nk);
            distractors.push(text);
        }

        const options = seededShuffle([correctText, ...distractors], rand);
        const answerIdx = options.indexOf(correctText);

        return {
            index: idx,
            direction,
            prompt,
            audioWord: direction === 'en-uz' ? item.w : null,
            tag: item.g || 'Umumiy',
            options,
            answerIdx,
            word: item.w,
            translation: item.t,
            example: item.e || '',
            exampleTrans: item.et || ''
        };
    });
}

function sanitizeChallengeQuestions(questions) {
    return questions.map(q => ({
        index: q.index,
        direction: q.direction,
        prompt: q.prompt,
        audioWord: q.audioWord,
        tag: q.tag,
        options: q.options
    }));
}

function buildChallengeReview(questions, pickedAnswers) {
    return questions.map((q, idx) => {
        const pickedIdx = Array.isArray(pickedAnswers) && Number.isInteger(pickedAnswers[idx])
            ? pickedAnswers[idx]
            : -1;
        return {
            index: idx,
            direction: q.direction,
            prompt: q.prompt,
            word: q.word,
            translation: q.translation,
            options: q.options,
            correctIdx: q.answerIdx,
            pickedIdx,
            correct: pickedIdx === q.answerIdx,
            example: q.example,
            exampleTrans: q.exampleTrans
        };
    });
}

async function fetchChallengeLeaderboard(db, dayKey, fresh, ctx) {
    const cacheKey = `ch:${dayKey}`;
    if (!fresh) {
        const cached = await readCachedJson(cacheKey);
        if (cached) return cached;
    }

    const [topRes, countRes] = await db.batch([
        db.prepare(
            `SELECT c.user_id, u.name, u.avatar_color, c.score, c.total, c.duration_ms
             FROM challenge_attempts c
             INNER JOIN users u ON u.id = c.user_id
             WHERE c.day_key = ? AND c.submitted_at IS NOT NULL
             ORDER BY c.score DESC, c.duration_ms ASC, c.submitted_at ASC
             LIMIT ?`
        ).bind(dayKey, CHALLENGE_LEADERBOARD_LIMIT),
        db.prepare(
            'SELECT COUNT(*) AS cnt FROM challenge_attempts WHERE day_key = ? AND submitted_at IS NOT NULL'
        ).bind(dayKey)
    ]);

    const rows = (topRes && Array.isArray(topRes.results)) ? topRes.results : [];
    const top = rows.map((r, idx) => ({
        rank: idx + 1,
        userId: r.user_id,
        name: r.name,
        avatarColor: r.avatar_color || 'blue',
        score: Number(r.score || 0),
        total: Number(r.total || CHALLENGE_COUNT),
        durationMs: Number(r.duration_ms || 0)
    }));
    const totalParticipants = Number((countRes && countRes.results && countRes.results[0] && countRes.results[0].cnt) || 0);
    const payload = { top, totalParticipants };
    writeCachedJson(cacheKey, payload, LEADERBOARD_CACHE_TTL_SEC, ctx);
    return payload;
}

async function fetchChallengeRank(db, dayKey, attempt) {
    if (!attempt || attempt.submitted_at === null) return null;
    const ahead = await db.prepare(
        `SELECT COUNT(*) AS cnt FROM challenge_attempts
         WHERE day_key = ? AND submitted_at IS NOT NULL
           AND (
               score > ?
               OR (score = ? AND duration_ms < ?)
               OR (score = ? AND duration_ms = ? AND submitted_at < ?)
           )`
    ).bind(
        dayKey,
        attempt.score,
        attempt.score, attempt.duration_ms,
        attempt.score, attempt.duration_ms, attempt.submitted_at
    ).first();
    return Number((ahead && ahead.cnt) || 0) + 1;
}

// =============================================================================
// ROUTE HANDLERS
// =============================================================================
async function handleProfileCreate(request, env, cors) {
    const parsed = await readJsonBody(request, MAX_API_BODY_BYTES);
    if (parsed.error) return errorResponse(parsed.error.status, parsed.error.message, cors);

    const validated = validateProfileInput(parsed.data, true);
    if (validated.error) return errorResponse(400, validated.error, cors);

    const id = crypto.randomUUID();
    const token = generateBearerToken();
    const tokenHash = await sha256Hex(token);
    const name = validated.data.name;
    const avatarColor = validated.data.avatarColor || 'blue';
    const now = Date.now();

    await env.DB.prepare(
        'INSERT INTO users (id, token_hash, name, avatar_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(id, tokenHash, name, avatarColor, now, now).run();

    return jsonResponse({
        ok: true,
        token,
        profile: { id, name, avatarColor }
    }, 201, cors);
}

async function handleProfileUpdate(request, env, ctx, cors) {
    const user = await authenticateUser(request, env);
    if (!user) return errorResponse(401, "Profil topilmadi. Qaytadan kirish talab qilinadi.", cors);

    const parsed = await readJsonBody(request, MAX_API_BODY_BYTES);
    if (parsed.error) return errorResponse(parsed.error.status, parsed.error.message, cors);

    const validated = validateProfileInput(parsed.data, false);
    if (validated.error) return errorResponse(400, validated.error, cors);

    const nextName = validated.data.name !== undefined ? validated.data.name : user.name;
    const nextColor = validated.data.avatarColor !== undefined ? validated.data.avatarColor : user.avatar_color;
    const now = Date.now();

    await env.DB.prepare(
        'UPDATE users SET name = ?, avatar_color = ?, updated_at = ? WHERE id = ?'
    ).bind(nextName, nextColor, now, user.id).run();

    invalidateCacheKeys([
        `lb:day:${getUztDateKey(now)}`,
        `lb:week:${getUztWeekKey(now)}`,
        'lb:all:all',
        `ch:${getUztDateKey(now)}`
    ], ctx);

    return jsonResponse({
        ok: true,
        profile: { id: user.id, name: nextName, avatarColor: nextColor }
    }, 200, cors);
}

async function handleProfileGet(request, env, cors) {
    const user = await authenticateUser(request, env);
    if (!user) return errorResponse(401, "Profil topilmadi.", cors);

    const now = Date.now();
    const dayKey = getUztDateKey(now);
    const weekKey = getUztWeekKey(now);

    const [dayInfo, weekRow, allRow, chRow] = await Promise.all([
        fetchUserRankForPeriod(env.DB, 'day', dayKey, user.id),
        env.DB.prepare(
            'SELECT xp, words_count FROM period_scores WHERE period_type = ? AND period_key = ? AND user_id = ? LIMIT 1'
        ).bind('week', weekKey, user.id).first(),
        env.DB.prepare(
            'SELECT xp, words_count FROM period_scores WHERE period_type = ? AND period_key = ? AND user_id = ? LIMIT 1'
        ).bind('all', 'all', user.id).first(),
        env.DB.prepare(
            'SELECT submitted_at FROM challenge_attempts WHERE day_key = ? AND user_id = ? LIMIT 1'
        ).bind(dayKey, user.id).first()
    ]);

    return jsonResponse({
        ok: true,
        profile: { id: user.id, name: user.name, avatarColor: user.avatar_color || 'blue' },
        dayKey,
        weekKey,
        dayXp: dayInfo.xp,
        dayWords: dayInfo.wordsCount,
        dayRank: dayInfo.rank,
        goalClaimed: dayInfo.goalClaimed,
        weekXp: Number((weekRow && weekRow.xp) || 0),
        allXp: Number((allRow && allRow.xp) || 0),
        challengeDone: Boolean(chRow && chRow.submitted_at !== null)
    }, 200, cors);
}

async function handleScoreSubmit(request, env, ctx, cors) {
    const user = await authenticateUser(request, env);
    if (!user) return errorResponse(401, "Profil topilmadi.", cors);

    const parsed = await readJsonBody(request, MAX_API_BODY_BYTES);
    if (parsed.error) return errorResponse(parsed.error.status, parsed.error.message, cors);

    const events = parsed.data.events;
    if (!Array.isArray(events) || events.length === 0 || events.length > 10) {
        return errorResponse(400, "Kamida 1 ta (maksimal 10 ta) mashq natijasi yuboring.", cors);
    }

    let batchId = '';
    if (typeof parsed.data.batchId === 'string') {
        const cleaned = parsed.data.batchId.trim();
        if (/^[a-zA-Z0-9_-]{1,64}$/.test(cleaned)) batchId = cleaned;
    }

    const now = Date.now();
    const dayKey = getUztDateKey(now);
    const weekKey = getUztWeekKey(now);

    if (batchId && user.last_batch_id === batchId) {
        const dayInfo = await fetchUserRankForPeriod(env.DB, 'day', dayKey, user.id);
        return jsonResponse({
            ok: true,
            duplicate: true,
            addedXp: 0,
            addedWords: 0,
            dayXp: dayInfo.xp,
            dayRank: dayInfo.rank
        }, 200, cors);
    }

    // Aggregate per mode
    const byMode = new Map();
    for (const ev of events) {
        if (!ev || typeof ev !== 'object') {
            return errorResponse(400, "Mashq formati noto'g'ri.", cors);
        }
        const mode = String(ev.mode || '').trim();
        const rule = MODE_RULES[mode];
        if (!rule) {
            return errorResponse(400, `Noma'lum mashq turi: ${mode}`, cors);
        }
        const count = Number(ev.count);
        if (!Number.isInteger(count) || count < 1 || count > rule.maxCount) {
            return errorResponse(400, `Mashq soni noto'g'ri (${mode}).`, cors);
        }
        const wordsRaw = ev.wordsCount === undefined
            ? (rule.maxWordsPer === 0 ? 0 : count)
            : Number(ev.wordsCount);
        if (!Number.isInteger(wordsRaw) || wordsRaw < 0 || wordsRaw > count * rule.maxWordsPer) {
            return errorResponse(400, `So'zlar soni noto'g'ri (${mode}).`, cors);
        }
        const prev = byMode.get(mode) || { count: 0, words: 0 };
        prev.count = Math.min(rule.maxCount, prev.count + count);
        prev.words = Math.min(prev.count * rule.maxWordsPer, prev.words + wordsRaw);
        byMode.set(mode, prev);
    }

    const dayRow = await env.DB.prepare(
        'SELECT xp, words_count, goal_claimed, updated_at FROM period_scores WHERE period_type = ? AND period_key = ? AND user_id = ? LIMIT 1'
    ).bind('day', dayKey, user.id).first();

    if (dayRow && (now - Number(dayRow.updated_at || 0)) < SCORE_COOLDOWN_MS) {
        return errorResponse(429, "Juda tez so'rov yuborildi. Birozdan keyin qayta urining.", cors);
    }

    let rawXp = 0;
    let addedWords = 0;
    let goalAwarded = false;
    const alreadyClaimedGoal = Boolean(dayRow && dayRow.goal_claimed);

    for (const [mode, agg] of byMode.entries()) {
        if (mode === 'goal') {
            if (!alreadyClaimedGoal) {
                rawXp += MODE_RULES.goal.xp;
                goalAwarded = true;
            }
            continue;
        }
        rawXp += agg.count * MODE_RULES[mode].xp;
        addedWords += agg.words;
    }

    const currentDayXp = Number((dayRow && dayRow.xp) || 0);
    const remainingCap = Math.max(0, DAILY_XP_CAP - currentDayXp);
    const addedXp = Math.min(rawXp, remainingCap);
    const capped = rawXp > 0 && addedXp < rawXp;

    if (addedXp <= 0) {
        const dayInfo = await fetchUserRankForPeriod(env.DB, 'day', dayKey, user.id);
        return jsonResponse({
            ok: true,
            addedXp: 0,
            addedWords: 0,
            goalAwarded: false,
            capped: rawXp > 0 && remainingCap === 0,
            dayXp: dayInfo.xp,
            dayRank: dayInfo.rank
        }, 200, cors);
    }

    const stmts = buildPeriodUpsertStatements(
        env.DB, user.id, dayKey, weekKey, addedXp, addedWords, goalAwarded, now
    );
    if (batchId) {
        stmts.push(env.DB.prepare('UPDATE users SET last_batch_id = ? WHERE id = ?').bind(batchId, user.id));
    }
    await env.DB.batch(stmts);

    invalidateCacheKeys([`lb:day:${dayKey}`, `lb:week:${weekKey}`, 'lb:all:all'], ctx);

    const dayInfo = await fetchUserRankForPeriod(env.DB, 'day', dayKey, user.id);
    return jsonResponse({
        ok: true,
        addedXp,
        addedWords,
        goalAwarded,
        capped,
        dayXp: dayInfo.xp,
        dayWords: dayInfo.wordsCount,
        dayRank: dayInfo.rank
    }, 200, cors);
}

async function handleLeaderboardGet(request, url, env, ctx, cors) {
    const period = (url.searchParams.get('period') || 'day').trim().toLowerCase();
    if (!ALLOWED_PERIODS.has(period)) {
        return errorResponse(400, "Period faqat 'day', 'week' yoki 'all' bo'lishi mumkin.", cors);
    }
    const fresh = url.searchParams.get('fresh') === '1';
    const now = Date.now();
    const periodKey = getPeriodKey(period, now);

    const [board, user] = await Promise.all([
        fetchPublicLeaderboard(env.DB, period, periodKey, fresh, ctx),
        authenticateUser(request, env)
    ]);

    let me = null;
    if (user) {
        const inTop = board.top.find(r => r.userId === user.id);
        if (inTop && !fresh) {
            me = inTop;
        } else {
            const info = await fetchUserRankForPeriod(env.DB, period, periodKey, user.id);
            me = {
                rank: info.rank,
                userId: user.id,
                name: user.name,
                avatarColor: user.avatar_color || 'blue',
                xp: info.xp,
                wordsCount: info.wordsCount
            };
        }
    }

    return jsonResponse({
        ok: true,
        ...board,
        msUntilReset: getMsUntilNextUztDay(now),
        me
    }, 200, cors);
}

async function handleChallengeToday(request, url, env, ctx, cors) {
    const now = Date.now();
    const dayKey = getUztDateKey(now);
    const fresh = url.searchParams.get('fresh') === '1';

    const [board, user] = await Promise.all([
        fetchChallengeLeaderboard(env.DB, dayKey, fresh, ctx),
        authenticateUser(request, env)
    ]);

    let attempt = null;
    let questions = null;
    let review = null;
    let myRank = null;

    if (user) {
        const row = await env.DB.prepare(
            'SELECT started_at, submitted_at, score, total, duration_ms, xp_awarded, answers_json FROM challenge_attempts WHERE day_key = ? AND user_id = ? LIMIT 1'
        ).bind(dayKey, user.id).first();

        if (row) {
            if (row.submitted_at !== null) {
                let picked = [];
                try { picked = JSON.parse(row.answers_json || '[]'); } catch (_) { }
                const full = buildDailyChallenge(dayKey);
                review = buildChallengeReview(full, picked);
                myRank = await fetchChallengeRank(env.DB, dayKey, row);
                attempt = {
                    status: 'completed',
                    startedAt: Number(row.started_at),
                    submittedAt: Number(row.submitted_at),
                    score: Number(row.score),
                    total: Number(row.total),
                    durationMs: Number(row.duration_ms),
                    xpAwarded: Number(row.xp_awarded)
                };
            } else {
                const full = buildDailyChallenge(dayKey);
                questions = sanitizeChallengeQuestions(full);
                attempt = {
                    status: 'started',
                    startedAt: Number(row.started_at),
                    total: Number(row.total)
                };
            }
        }
    }

    return jsonResponse({
        ok: true,
        dayKey,
        total: CHALLENGE_COUNT,
        serverNow: now,
        msUntilReset: getMsUntilNextUztDay(now),
        attempt,
        questions,
        review,
        myRank,
        top: board.top,
        totalParticipants: board.totalParticipants
    }, 200, cors);
}

async function handleChallengeStart(request, env, cors) {
    const user = await authenticateUser(request, env);
    if (!user) return errorResponse(401, "Challenge boshlash uchun ismingizni kiriting.", cors);

    const now = Date.now();
    const dayKey = getUztDateKey(now);

    const existing = await env.DB.prepare(
        'SELECT started_at, submitted_at, total FROM challenge_attempts WHERE day_key = ? AND user_id = ? LIMIT 1'
    ).bind(dayKey, user.id).first();

    if (existing && existing.submitted_at !== null) {
        return errorResponse(409, "Bugungi challenge allaqachon yakunlangan.", cors);
    }

    let startedAt = now;
    if (existing) {
        startedAt = Number(existing.started_at);
    } else {
        await env.DB.prepare(
            'INSERT OR IGNORE INTO challenge_attempts (day_key, user_id, started_at, total) VALUES (?, ?, ?, ?)'
        ).bind(dayKey, user.id, now, CHALLENGE_COUNT).run();
        const inserted = await env.DB.prepare(
            'SELECT started_at, submitted_at FROM challenge_attempts WHERE day_key = ? AND user_id = ? LIMIT 1'
        ).bind(dayKey, user.id).first();
        if (inserted && inserted.submitted_at !== null) {
            return errorResponse(409, "Bugungi challenge allaqachon yakunlangan.", cors);
        }
        if (inserted) startedAt = Number(inserted.started_at);
    }

    const full = buildDailyChallenge(dayKey);
    return jsonResponse({
        ok: true,
        dayKey,
        startedAt,
        serverNow: now,
        total: full.length,
        questions: sanitizeChallengeQuestions(full)
    }, 200, cors);
}

async function handleChallengeSubmit(request, env, ctx, cors) {
    const user = await authenticateUser(request, env);
    if (!user) return errorResponse(401, "Profil topilmadi.", cors);

    const parsed = await readJsonBody(request, MAX_API_BODY_BYTES);
    if (parsed.error) return errorResponse(parsed.error.status, parsed.error.message, cors);

    const rawAnswers = parsed.data.answers;
    if (!Array.isArray(rawAnswers) || rawAnswers.length !== CHALLENGE_COUNT) {
        return errorResponse(400, `${CHALLENGE_COUNT} ta javob yuborilishi kerak.`, cors);
    }

    const answers = rawAnswers.map(v => (Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1));
    const now = Date.now();
    const dayKey = getUztDateKey(now);
    const weekKey = getUztWeekKey(now);

    const existing = await env.DB.prepare(
        'SELECT started_at, submitted_at FROM challenge_attempts WHERE day_key = ? AND user_id = ? LIMIT 1'
    ).bind(dayKey, user.id).first();

    if (!existing) {
        return errorResponse(400, "Avval bugungi challenge'ni boshlang.", cors);
    }
    if (existing.submitted_at !== null) {
        return errorResponse(409, "Bugungi challenge allaqachon yakunlangan.", cors);
    }

    const full = buildDailyChallenge(dayKey);
    const review = buildChallengeReview(full, answers);
    const score = review.reduce((acc, r) => acc + (r.correct ? 1 : 0), 0);
    const total = full.length;
    const rawElapsed = now - Number(existing.started_at || now);
    const durationMs = Math.max(CHALLENGE_MIN_DURATION_MS, Math.min(CHALLENGE_MAX_DURATION_MS, rawElapsed));
    const xpAwarded = score * CHALLENGE_XP_PER_CORRECT + (score === total ? CHALLENGE_PERFECT_BONUS : 0);

    const upd = await env.DB.prepare(
        `UPDATE challenge_attempts
         SET submitted_at = ?, score = ?, total = ?, duration_ms = ?, xp_awarded = ?, answers_json = ?
         WHERE day_key = ? AND user_id = ? AND submitted_at IS NULL`
    ).bind(now, score, total, durationMs, xpAwarded, JSON.stringify(answers), dayKey, user.id).run();

    const changed = Number((upd && upd.meta && upd.meta.changes) || 0);
    if (changed !== 1) {
        return errorResponse(409, "Bugungi challenge allaqachon yakunlangan.", cors);
    }

    if (xpAwarded > 0) {
        await env.DB.batch(
            buildPeriodUpsertStatements(env.DB, user.id, dayKey, weekKey, xpAwarded, score, false, now)
        );
    }

    invalidateCacheKeys([`ch:${dayKey}`, `lb:day:${dayKey}`, `lb:week:${weekKey}`, 'lb:all:all'], ctx);

    const [rank, board] = await Promise.all([
        fetchChallengeRank(env.DB, dayKey, { score, duration_ms: durationMs, submitted_at: now }),
        fetchChallengeLeaderboard(env.DB, dayKey, true, ctx)
    ]);

    return jsonResponse({
        ok: true,
        dayKey,
        score,
        total,
        durationMs,
        xpAwarded,
        rank,
        top: board.top,
        totalParticipants: board.totalParticipants,
        review
    }, 200, cors);
}

// =============================================================================
// GEMINI PROXY HANDLER (PRESERVED)
// =============================================================================
async function handleGeminiProxy(request, env, cors) {
    if (request.method !== 'POST') {
        return errorResponse(405, 'Method Not Allowed. Use POST.', cors);
    }

    const apiKey = env && typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
    if (!apiKey) {
        return errorResponse(
            503,
            "Serverda GEMINI_API_KEY sozlanmagan. Cloudflare Worker → Settings → Variables and Secrets bo'limiga GEMINI_API_KEY qo'shing.",
            cors
        );
    }

    const parsed = await readJsonBody(request, MAX_GEMINI_BODY_BYTES);
    if (parsed.error) {
        const msg = parsed.error.status === 413 ? 'Rasm hajmi juda katta (maksimal 12 MB).' : parsed.error.message;
        return errorResponse(parsed.error.status, msg, cors);
    }

    const incoming = parsed.data;
    if (incoming.input === undefined) {
        return errorResponse(400, "So'rovda 'input' maydoni yetishmayapti.", cors);
    }

    const requestedModel = typeof incoming.model === 'string' ? incoming.model.trim() : '';
    const safeModel = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-3.1-flash-lite';

    const forwardPayload = {
        model: safeModel,
        input: incoming.input,
        store: false
    };

    if (incoming.response_format && typeof incoming.response_format === 'object') {
        forwardPayload.response_format = incoming.response_format;
    }
    if (typeof incoming.response_mime_type === 'string' && incoming.response_mime_type.trim()) {
        forwardPayload.response_mime_type = incoming.response_mime_type.trim();
    }
    if (typeof incoming.system_instruction === 'string' && incoming.system_instruction.trim()) {
        forwardPayload.system_instruction = incoming.system_instruction.trim();
    }

    if (incoming.generation_config && typeof incoming.generation_config === 'object') {
        const gc = {};
        if (typeof incoming.generation_config.temperature === 'number') {
            gc.temperature = Math.min(2, Math.max(0, incoming.generation_config.temperature));
        }
        if (typeof incoming.generation_config.max_output_tokens === 'number') {
            gc.max_output_tokens = Math.min(16384, Math.max(16, Math.round(incoming.generation_config.max_output_tokens)));
        }
        if (Object.keys(gc).length) {
            forwardPayload.generation_config = gc;
        }
    }

    try {
        const upstream = await fetch(GEMINI_INTERACTIONS_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
            },
            body: JSON.stringify(forwardPayload)
        });

        const upstreamText = await upstream.text();
        return new Response(upstreamText, {
            status: upstream.status,
            headers: {
                'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
                ...cors
            }
        });
    } catch (err) {
        return errorResponse(502, `Gemini serveriga ulanib bo'lmadi: ${(err && err.message) || 'tarmoq xatosi'}`, cors);
    }
}

// =============================================================================
// MAIN WORKER ENTRYPOINT
// =============================================================================
export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const path = url.pathname;

        if (path.startsWith('/api/')) {
            const origin = request.headers.get('Origin') || '';
            const allowed = isOriginAllowed(origin, url, env);
            const cors = buildCorsHeaders(origin, allowed);

            if (path === '/api/health') {
                return jsonResponse(
                    {
                        ok: true,
                        service: 'easylearn-worker',
                        configured: Boolean(env && typeof env.GEMINI_API_KEY === 'string' && env.GEMINI_API_KEY.trim()),
                        dbConfigured: Boolean(env && env.DB),
                        dayKey: getUztDateKey(),
                        weekKey: getUztWeekKey()
                    },
                    200,
                    cors
                );
            }

            if (request.method === 'OPTIONS') {
                return new Response(null, { status: allowed ? 204 : 403, headers: cors });
            }

            if (!allowed) {
                return errorResponse(403, 'Origin ruxsat etilmagan.', cors);
            }

            if (path === '/api/gemini') {
                return handleGeminiProxy(request, env, cors);
            }

            // Competition routes require Cloudflare D1 binding `DB`
            const isCompetitionRoute =
                path === '/api/profile' ||
                path === '/api/profile/update' ||
                path === '/api/score' ||
                path === '/api/leaderboard' ||
                path === '/api/challenge/today' ||
                path === '/api/challenge/start' ||
                path === '/api/challenge/submit';

            if (!isCompetitionRoute) {
                return errorResponse(404, 'API manzili topilmadi.', cors);
            }

            if (!env || !env.DB) {
                return errorResponse(
                    503,
                    "Musobaqa bazasi (Cloudflare D1) hali ulanmagan. wrangler.jsonc da DB bindingni sozlang.",
                    cors
                );
            }

            try {
                if (path === '/api/profile') {
                    if (request.method === 'GET') return await handleProfileGet(request, env, cors);
                    if (request.method === 'POST') return await handleProfileCreate(request, env, cors);
                    return errorResponse(405, 'Method Not Allowed.', cors);
                }
                if (path === '/api/profile/update') {
                    if (request.method !== 'POST') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleProfileUpdate(request, env, ctx, cors);
                }
                if (path === '/api/score') {
                    if (request.method !== 'POST') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleScoreSubmit(request, env, ctx, cors);
                }
                if (path === '/api/leaderboard') {
                    if (request.method !== 'GET') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleLeaderboardGet(request, url, env, ctx, cors);
                }
                if (path === '/api/challenge/today') {
                    if (request.method !== 'GET') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleChallengeToday(request, url, env, ctx, cors);
                }
                if (path === '/api/challenge/start') {
                    if (request.method !== 'POST') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleChallengeStart(request, env, cors);
                }
                if (path === '/api/challenge/submit') {
                    if (request.method !== 'POST') return errorResponse(405, 'Method Not Allowed.', cors);
                    return await handleChallengeSubmit(request, env, ctx, cors);
                }
            } catch (err) {
                console.error(JSON.stringify({
                    event: 'competition_api_error',
                    path,
                    method: request.method,
                    message: err && err.message ? err.message : String(err)
                }));
                return errorResponse(500, "Serverda ichki xatolik yuz berdi. Keyinroq qayta urining.", cors);
            }
        }

        // All other routes serve static assets
        if (env && env.ASSETS) {
            return env.ASSETS.fetch(request);
        }
        return new Response('Not Found', { status: 404 });
    }
};
