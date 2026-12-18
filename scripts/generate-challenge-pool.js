/**
 * Generates challenge-pool.js (ES module bundled into worker.js, excluded from static assets)
 * from packs.js so Daily Challenge grading stays strictly server-side.
 *
 * Usage: node scripts/generate-challenge-pool.js
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const packsSrc = fs.readFileSync(path.join(root, 'packs.js'), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(packsSrc, sandbox, { filename: 'packs.js' });

const packs = Array.isArray(sandbox.window.STARTER_PACKS) ? sandbox.window.STARTER_PACKS : [];
const CORE_IDS = new Set(['pack_a1', 'pack_conversation', 'pack_business', 'pack_travel', 'pack_tech', 'pack_ielts']);
const TAG_LABELS = {
    pack_a1: 'A1–A2',
    pack_conversation: 'So‘zlashuv',
    pack_business: 'Biznes',
    pack_travel: 'Sayohat',
    pack_tech: 'IT',
    pack_ielts: 'IELTS',
    pack_iceman: 'Reading'
};

const seenWords = new Set();
const pool = [];

for (const pack of packs) {
    const isCore = CORE_IDS.has(pack.id);
    const tag = TAG_LABELS[pack.id] || 'Umumiy';
    for (const item of pack.words || []) {
        const w = String(item.word || '').trim();
        const t = String(item.translation || '').trim();
        if (!w || !t || w.length > 48 || t.length > 80) continue;
        const key = w.toLowerCase();
        if (seenWords.has(key)) continue;
        seenWords.add(key);
        const entry = {
            w,
            t,
            g: tag,
            c: isCore ? 1 : 0
        };
        if (item.example) entry.e = String(item.example).trim();
        if (item.exampleTrans) entry.et = String(item.exampleTrans).trim();
        pool.push(entry);
    }
}

const out = [
    '// Auto-generated from packs.js via `node scripts/generate-challenge-pool.js`.',
    '// Do not edit manually. Excluded from public static assets via .assetsignore.',
    `export const CHALLENGE_POOL = ${JSON.stringify(pool)};`,
    ''
].join('\n');

fs.writeFileSync(path.join(root, 'challenge-pool.js'), out, 'utf8');
console.log(`Generated challenge-pool.js with ${pool.length} unique words (${pool.filter(x => x.c === 1).length} core, ${pool.filter(x => x.c === 0).length} reading).`);
