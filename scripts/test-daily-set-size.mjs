import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/lib/dailySets.ts', import.meta.url), 'utf8'))
  .replace(/import\s*\{\s*wordsData\s*\}\s*from\s*["'][^"']+["'];?/, 'const wordsData = [];');
const { createDailySet } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const words = Array.from({length: 30}, (_, i) => ({id: i + 1, level: 1}));
const skill = {correct: 1, incorrect: 0, dueAt: 0};
const progress = Object.fromEntries(words.map(w => [w.id, {meaning: skill, pronunciation: skill, writing: skill}]));
const getNewList = (before, after) => Object.entries(after).find(([key]) => !(key in before))?.[1];

// All words are due: the 30% preference must not cap a list at six.
const full = createDailySet({}, words, [1], 20, progress);
const first = getNewList({}, full);
assert.equal(first.wordIds.length, 20);
assert.equal(new Set(first.wordIds).size, 20);

// Mix previously studied and new words.
const mixed = getNewList({}, createDailySet({}, words, [1], 20, Object.fromEntries(Object.entries(progress).slice(0, 25))));
assert.equal(mixed.wordIds.length, 20);

// Only ten unused words remain: don't repeat words or use other HSK levels.
const next = createDailySet(full, [...words, {id: 31, level: 2}, {id: 32, level: 1, custom: true}], [1], 20, progress);
const second = getNewList(full, next);
assert.equal(second.wordIds.length, 10);
assert.ok(second.wordIds.every(id => id <= 30 && !first.wordIds.includes(id)));
assert.equal(createDailySet(next, words, [1], 20, progress), next);
console.log('Daily list size, review fallback, HSK restriction and no duplicate words: OK');
