import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const schemaSql = fs.readFileSync(path.join(root, 'migrations', '0001_competition.sql'), 'utf8');

/** Minimal faithful Cloudflare D1 adapter backed by node:sqlite */
function createMockD1() {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec('PRAGMA foreign_keys = ON;');
    sqlite.exec(schemaSql);

    function wrapStmt(sql, params = []) {
        return {
            _sql: sql,
            _params: params,
            bind(...next) {
                return wrapStmt(sql, next);
            },
            async first() {
                const stmt = sqlite.prepare(sql);
                const row = stmt.get(...params);
                return row === undefined ? null : row;
            },
            async all() {
                const stmt = sqlite.prepare(sql);
                const results = stmt.all(...params);
                return { success: true, results, meta: {} };
            },
            async run() {
                const stmt = sqlite.prepare(sql);
                const info = stmt.run(...params);
                return {
                    success: true,
                    results: [],
                    meta: {
                        changes: Number(info.changes || 0),
                        last_row_id: Number(info.lastInsertRowid || 0)
                    }
                };
            }
        };
    }

    return {
        _sqlite: sqlite,
        prepare(sql) {
            return wrapStmt(sql);
        },
        async batch(stmts) {
            sqlite.exec('BEGIN IMMEDIATE;');
            const out = [];
            try {
                for (const s of stmts) {
                    const trimmed = s._sql.trim().toUpperCase();
                    if (trimmed.startsWith('SELECT')) {
                        out.push(await s.all());
                    } else {
                        out.push(await s.run());
                    }
                }
                sqlite.exec('COMMIT;');
                return out;
            } catch (err) {
                sqlite.exec('ROLLBACK;');
                throw err;
            }
        }
    };
}

function makeCtx() {
    const pending = [];
    return {
        waitUntil(p) { pending.push(p); },
        async flush() { await Promise.allSettled(pending); }
    };
}

async function req(env, urlPath, { method = 'GET', token = '', body, origin = 'https://easylearn.yokubov.workers.dev' } = {}) {
    const headers = { 'Origin': origin };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const request = new Request(`https://easylearn.yokubov.workers.dev${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const ctx = makeCtx();
    const res = await worker.fetch(request, env, ctx);
    await ctx.flush();
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) { }
    return { status: res.status, headers: res.headers, json, text };
}

test('health, unbound DB 503, and CORS headers', async () => {
    const h0 = await req({}, '/api/health');
    assert.equal(h0.status, 200);
    assert.equal(h0.json.ok, true);
    assert.equal(h0.json.dbConfigured, false);
    assert.match(h0.json.dayKey, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(h0.json.weekKey, /^\d{4}-W\d{2}$/);

    const noDb = await req({}, '/api/leaderboard?period=day');
    assert.equal(noDb.status, 503);

    const opt = await req({}, '/api/profile', { method: 'OPTIONS' });
    assert.equal(opt.status, 204);
    assert.match(opt.headers.get('Access-Control-Allow-Headers') || '', /Authorization/);

    const badOrigin = await req({}, '/api/leaderboard', { origin: 'https://evil.example' });
    assert.equal(badOrigin.status, 403);

    // /api/gemini remains independent of DB
    const gem = await req({}, '/api/gemini', { method: 'POST', body: { input: 'hi' } });
    assert.equal(gem.status, 503);
    assert.match(gem.json.error.message, /GEMINI_API_KEY/);
});

test('profile creation, validation, duplicate names, hashed tokens, and update', async () => {
    const DB = createMockD1();
    const env = { DB };

    // Validation
    assert.equal((await req(env, '/api/profile', { method: 'POST', body: { name: 'A' } })).status, 400);
    assert.equal((await req(env, '/api/profile', { method: 'POST', body: { name: '   ' } })).status, 400);
    assert.equal((await req(env, '/api/profile', { method: 'POST', body: { name: 'x'.repeat(25) } })).status, 400);
    assert.equal((await req(env, '/api/profile', { method: 'POST', body: { name: 'Ali', avatarColor: 'neon' } })).status, 400);

    // Duplicate display names allowed
    const a1 = await req(env, '/api/profile', { method: 'POST', body: { name: '  Ali   Vali ', avatarColor: 'teal' } });
    const a2 = await req(env, '/api/profile', { method: 'POST', body: { name: 'Ali Vali', avatarColor: 'amber' } });
    assert.equal(a1.status, 201);
    assert.equal(a2.status, 201);
    assert.equal(a1.json.profile.name, 'Ali Vali');
    assert.notEqual(a1.json.profile.id, a2.json.profile.id);
    assert.notEqual(a1.json.token, a2.json.token);

    // Token is hashed in D1
    const rawRow = DB._sqlite.prepare('SELECT token_hash FROM users WHERE id = ?').get(a1.json.profile.id);
    assert.ok(rawRow.token_hash && rawRow.token_hash.length === 64);
    assert.notEqual(rawRow.token_hash, a1.json.token);

    // Update requires auth
    assert.equal((await req(env, '/api/profile/update', { method: 'POST', body: { name: 'New' } })).status, 401);
    assert.equal((await req(env, '/api/profile/update', { method: 'POST', token: 'wrong', body: { name: 'New' } })).status, 401);

    const upd = await req(env, '/api/profile/update', {
        method: 'POST',
        token: a1.json.token,
        body: { name: 'Jasur', avatarColor: 'rose' }
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.json.profile.name, 'Jasur');
    assert.equal(upd.json.profile.avatarColor, 'rose');

    const getMe = await req(env, '/api/profile', { token: a1.json.token });
    assert.equal(getMe.status, 200);
    assert.equal(getMe.json.profile.name, 'Jasur');
    assert.equal(getMe.json.dayXp, 0);
    assert.equal(getMe.json.dayRank, null);
});

test('XP scoring, server calculation, goal once/day, idempotency, cooldown, cap, and leaderboard ranking', async () => {
    const DB = createMockD1();
    const env = { DB };

    const u1 = (await req(env, '/api/profile', { method: 'POST', body: { name: 'Madina', avatarColor: 'blue' } })).json;
    const u2 = (await req(env, '/api/profile', { method: 'POST', body: { name: 'Sardor', avatarColor: 'green' } })).json;
    const u3 = (await req(env, '/api/profile', { method: 'POST', body: { name: 'Kamol', avatarColor: 'violet' } })).json;

    // Invalid requests
    assert.equal((await req(env, '/api/score', { method: 'POST', body: { events: [] } })).status, 401);
    assert.equal((await req(env, '/api/score', { method: 'POST', token: u1.token, body: { events: [] } })).status, 400);
    assert.equal((await req(env, '/api/score', { method: 'POST', token: u1.token, body: { events: [{ mode: 'flashcards', count: 5 }] } })).status, 400);
    assert.equal((await req(env, '/api/score', { method: 'POST', token: u1.token, body: { events: [{ mode: 'quiz', count: 0 }] } })).status, 400);

    // Server calculates XP, ignores spoofed raw xp; goal without wordsCount works
    const s1 = await req(env, '/api/score', {
        method: 'POST',
        token: u1.token,
        body: {
            batchId: 'batch-1',
            xp: 99999,
            events: [
                { mode: 'quiz', count: 2, wordsCount: 2 },     // 6
                { mode: 'fill', count: 1, wordsCount: 1 },     // 4
                { mode: 'writing', count: 2, wordsCount: 2 },  // 10
                { mode: 'match', count: 1, wordsCount: 6 },    // 10
                { mode: 'goal', count: 1 }                     // 20
            ]
        }
    });
    assert.equal(s1.status, 200);
    assert.equal(s1.json.addedXp, 50);
    assert.equal(s1.json.addedWords, 11);
    assert.equal(s1.json.goalAwarded, true);
    assert.equal(s1.json.dayRank, 1);

    // Duplicate batchId is idempotent
    const dup = await req(env, '/api/score', {
        method: 'POST',
        token: u1.token,
        body: { batchId: 'batch-1', events: [{ mode: 'quiz', count: 2 }] }
    });
    assert.equal(dup.status, 200);
    assert.equal(dup.json.duplicate, true);
    assert.equal(dup.json.addedXp, 0);

    // Immediate next request hits 429 cooldown
    const fast = await req(env, '/api/score', {
        method: 'POST',
        token: u1.token,
        body: { batchId: 'batch-2', events: [{ mode: 'quiz', count: 1 }] }
    });
    assert.equal(fast.status, 429);

    // Backdate u1 updated_at to simulate waiting > cooldown
    DB._sqlite.prepare('UPDATE period_scores SET updated_at = updated_at - 5000 WHERE user_id = ?').run(u1.profile.id);

    // Goal cannot be claimed twice in same day
    const g2 = await req(env, '/api/score', {
        method: 'POST',
        token: u1.token,
        body: { batchId: 'batch-2', events: [{ mode: 'goal', count: 1 }] }
    });
    assert.equal(g2.status, 200);
    assert.equal(g2.json.addedXp, 0);
    assert.equal(g2.json.goalAwarded, false);

    // u2 gets same 50 XP AFTER u1 -> u1 stays #1 (tie-break: earlier updated_at)
    const s2 = await req(env, '/api/score', {
        method: 'POST',
        token: u2.token,
        body: { batchId: 'u2-1', events: [{ mode: 'writing', count: 10, wordsCount: 10 }] }
    });
    assert.equal(s2.status, 200);
    assert.equal(s2.json.addedXp, 50);

    const lbDay = await req(env, '/api/leaderboard?period=day&fresh=1', { token: u3.token });
    assert.equal(lbDay.status, 200);
    assert.equal(lbDay.json.totalParticipants, 2);
    assert.equal(lbDay.json.top[0].userId, u1.profile.id);
    assert.equal(lbDay.json.top[1].userId, u2.profile.id);
    assert.equal(lbDay.json.me.rank, null);
    assert.equal(lbDay.json.me.xp, 0);

    // Week and all also reflect 50 XP
    const lbWeek = await req(env, '/api/leaderboard?period=week');
    const lbAll = await req(env, '/api/leaderboard?period=all');
    assert.equal(lbWeek.json.top[0].xp, 50);
    assert.equal(lbAll.json.top[0].xp, 50);
    assert.equal((await req(env, '/api/leaderboard?period=month')).status, 400);

    // Daily cap at 600 XP
    DB._sqlite.prepare('UPDATE period_scores SET xp = 590, updated_at = updated_at - 5000 WHERE user_id = ?').run(u2.profile.id);
    const capped = await req(env, '/api/score', {
        method: 'POST',
        token: u2.token,
        body: { batchId: 'u2-cap', events: [{ mode: 'writing', count: 10, wordsCount: 10 }] } // raw 50, only 10 left
    });
    assert.equal(capped.status, 200);
    assert.equal(capped.json.addedXp, 10);
    assert.equal(capped.json.dayXp, 600);
    assert.equal(capped.json.capped, true);
});

test('Daily Challenge determinism, no answer leak, resume, grading, bonus, tie-break, and double-submit guard', async () => {
    const DB = createMockD1();
    const env = { DB };

    const u1 = (await req(env, '/api/profile', { method: 'POST', body: { name: 'Aziza' } })).json;
    const u2 = (await req(env, '/api/profile', { method: 'POST', body: { name: 'Bekzod' } })).json;

    // Guest can view today's overview, cannot start
    const guestToday = await req(env, '/api/challenge/today');
    assert.equal(guestToday.status, 200);
    assert.equal(guestToday.json.total, 10);
    assert.equal(guestToday.json.attempt, null);
    assert.equal(guestToday.json.questions, null);
    assert.equal((await req(env, '/api/challenge/start', { method: 'POST', body: {} })).status, 401);

    // Submit before start fails
    assert.equal((await req(env, '/api/challenge/submit', { method: 'POST', token: u1.token, body: { answers: Array(10).fill(0) } })).status, 400);

    // Start returns identical questions to u1 and u2, with NO answerIdx
    const st1 = await req(env, '/api/challenge/start', { method: 'POST', token: u1.token, body: {} });
    const st2 = await req(env, '/api/challenge/start', { method: 'POST', token: u2.token, body: {} });
    assert.equal(st1.status, 200);
    assert.equal(st2.status, 200);
    assert.equal(st1.json.questions.length, 10);
    assert.deepEqual(st1.json.questions, st2.json.questions);
    for (const q of st1.json.questions) {
        assert.equal(q.answerIdx, undefined);
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options.map(o => o.trim().toLowerCase())).size, 4);
        if (q.direction === 'uz-en') assert.equal(q.audioWord, null);
        if (q.direction === 'en-uz') assert.ok(q.audioWord);
    }

    // Re-calling start preserves original startedAt
    const st1Again = await req(env, '/api/challenge/start', { method: 'POST', token: u1.token, body: {} });
    assert.equal(st1Again.json.startedAt, st1.json.startedAt);

    // Today while started returns questions without answerIdx
    const mid = await req(env, '/api/challenge/today', { token: u1.token });
    assert.equal(mid.json.attempt.status, 'started');
    assert.equal(mid.json.questions.length, 10);
    assert.equal(mid.json.questions[0].answerIdx, undefined);

    // Wrong length rejected
    assert.equal((await req(env, '/api/challenge/submit', { method: 'POST', token: u1.token, body: { answers: [0, 1] } })).status, 400);

    // Make u1 slower (40s) and submit all zeros
    DB._sqlite.prepare('UPDATE challenge_attempts SET started_at = ? WHERE user_id = ?').run(Date.now() - 40000, u1.profile.id);
    const sub1 = await req(env, '/api/challenge/submit', {
        method: 'POST',
        token: u1.token,
        body: { answers: Array(10).fill(0) }
    });
    assert.equal(sub1.status, 200);
    assert.equal(sub1.json.total, 10);
    assert.ok(sub1.json.durationMs >= 39000);
    assert.equal(sub1.json.review.length, 10);

    // Double submit blocked
    const sub1Dup = await req(env, '/api/challenge/submit', {
        method: 'POST',
        token: u1.token,
        body: { answers: Array(10).fill(0) }
    });
    assert.equal(sub1Dup.status, 409);

    // Re-start after completion blocked
    assert.equal((await req(env, '/api/challenge/start', { method: 'POST', token: u1.token, body: {} })).status, 409);

    // u2 gets 10/10 -> 10*5 + 15 = 65 XP and ranks #1
    const perfectAnswers = sub1.json.review.map(r => r.correctIdx);
    DB._sqlite.prepare('UPDATE challenge_attempts SET started_at = ? WHERE user_id = ?').run(Date.now() - 12000, u2.profile.id);
    const sub2 = await req(env, '/api/challenge/submit', {
        method: 'POST',
        token: u2.token,
        body: { answers: perfectAnswers }
    });
    assert.equal(sub2.status, 200);
    assert.equal(sub2.json.score, 10);
    assert.equal(sub2.json.xpAwarded, 65);
    assert.equal(sub2.json.rank, 1);
    assert.equal(sub2.json.top[0].userId, u2.profile.id);

    // Verify challenge XP rolled into daily leaderboard
    const lb = await req(env, '/api/leaderboard?period=day&fresh=1');
    const u2Row = lb.json.top.find(r => r.userId === u2.profile.id);
    assert.equal(u2Row.xp, 65);
    assert.equal(u2Row.wordsCount, 10);
});

test('all static DOM IDs referenced by competition.js exist in index.html', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const comp = fs.readFileSync(path.join(root, 'competition.js'), 'utf8');
    // Match getElementById inside cacheDOM and updateHeaderPill/pulseRankPill (exclude dynamic IDs rendered inside innerHTML)
    const dynamicIds = new Set(['challengeTimerText', 'chSpeakBtn', 'btnCompJoin', 'btnCompEditProfile']);
    const ids = new Set();
    for (const m of comp.matchAll(/getElementById\('([^']+)'\)/g)) {
        if (!dynamicIds.has(m[1])) ids.add(m[1]);
    }
    assert.ok(ids.size >= 15);
    for (const id of ids) {
        assert.ok(html.includes(`id="${id}"`), `Missing id="${id}" in index.html`);
    }
});
