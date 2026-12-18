import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
registerHooks({
 resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') && !extname(specifier)) specifier += '.ts';
  return next(specifier, context);
 },
 load(url, context, next) {
  if (url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(new URL(url), 'utf8') };
  if (url.endsWith('.ts')) return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(new URL(url),'utf8')) };
  return next(url,context);
 }
});
const { makeDirection } = await import('../src/lib/practiceDirections.ts');
const { createLearningSession, loadLearningSession, saveLearningSession } = await import('../src/lib/learningSession.ts');
const { recordPracticeResult, sessionMistakes } = await import('../src/lib/practiceResults.ts');
const { updateSkill, emptyWordProgress } = await import('../src/lib/progress.ts');
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
// Manual grading must change this attempt, not create another one.
const { toggleResultGrade, resultGrade, sessionScore, resultForms } = await import('../src/lib/practiceResults.ts');
const { correctPracticeProgress, reviewSkill } = await import('../src/lib/progress.ts');
const mixed = makeDirection(['nl'], ['pinyin', 'zh', 'tone']);
const reviewedAt = 123456789;
const baseline = emptyWordProgress();
baseline.writing = reviewSkill(reviewSkill(baseline.writing, true, 1), true, 2);
let manual = createLearningSession('manual', [1], undefined, mixed);
manual = recordPracticeResult(manual, false, 'combined', {
  input: 'shi2', pinyinCorrect: false, tones: 'shi2', toneCorrect: true,
  writingMistakes: [2], reviewBefore: baseline, reviewedAt,
});
let manualProgress = updateSkill({1: baseline}, 1, 'pronunciation', false, undefined, false, reviewedAt);
manualProgress = updateSkill(manualProgress, 1, 'writing', false, mixed, false, reviewedAt);
const original = manualProgress;
function toggle(form) {
  const prior = manual.results[0];
  const updated = toggleResultGrade(manual, form);
  manualProgress = correctPracticeProgress(manualProgress, prior, updated.results[0]);
  manual = updated;
}
toggle('zh');
assert.equal(resultGrade(manual.results[0], 'zh'), true);
assert.deepEqual(manual.results[0].writingMistakes, [2]);
assert.deepEqual(manualProgress[1].writing, reviewSkill(baseline.writing, true, reviewedAt));
assert.equal(sessionScore(manual).incorrect, 1);
assert.deepEqual(sessionMistakes(manual).wordIds, [1]);
toggle('pinyin');
assert.equal(resultGrade(manual.results[0], 'tone'), true);
assert.equal(sessionScore(manual).correct, 1);
assert.deepEqual(sessionMistakes(manual).wordIds, []);
assert.equal(manualProgress[1].pronunciation.correct, 1);
assert.equal(manualProgress[1].pronunciation.incorrect, 0);
assert.deepEqual(manualProgress[1].directions[mixed], reviewSkill(emptyWordProgress().writing, true, reviewedAt));
toggle('tone');
assert.equal(resultGrade(manual.results[0], 'pinyin'), true);
assert.equal(sessionScore(manual).incorrect, 1);
assert.equal(manualProgress[1].pronunciation.correct, 0);
assert.equal(manualProgress[1].pronunciation.incorrect, 1);
toggle('tone'); toggle('pinyin'); toggle('zh');
assert.deepEqual(manualProgress, original);
saveLearningSession(manual);
assert.deepEqual(loadLearningSession().results, manual.results);
assert.deepEqual(resultForms('zh-pinyin'), ['pinyin']);
assert.deepEqual(resultForms('zh-tone'), ['tone']);
for (const [direction, reason, form, details] of [
  ['nl-zh','writing','zh',{writingMistakes:[0]}],
  ['zh-pinyin','pinyin','pinyin',{input:'shi4'}],
  ['zh-tone','tone','tone',{input:'shi4'}],
  ['zh-nl','meaning','nl',{meaning:'zijn',meaningCorrect:true}],
]) {
  const start = recordPracticeResult(createLearningSession('single',[1],undefined,direction),true,reason,details);
  const wrong = toggleResultGrade(start, form);
  assert.equal(wrong.results[0].correct,false);
  assert.equal(resultGrade(wrong.results[0],form),false);
  const corrected = toggleResultGrade(wrong,form);
  assert.equal(corrected.results[0].correct,true);
  assert.equal(resultGrade(corrected.results[0],form),true);
  const revealed = recordPracticeResult(createLearningSession('revealed',[1],undefined,direction),false,'revealed');
  assert.equal(toggleResultGrade(revealed,form),revealed);
}
// Older saved results can correct counts without adding another attempt.
const oldResult = recordPracticeResult(createLearningSession('old',[1],undefined,'nl-zh'),false,'writing',{writingMistakes:[3]});
const legacyProgress = updateSkill({},1,'writing',false,'nl-zh');
const legacyCorrected = toggleResultGrade(oldResult,'zh');
const adjusted = correctPracticeProgress(legacyProgress,oldResult.results[0],legacyCorrected.results[0]);
assert.equal(adjusted[1].writing.correct,1);
assert.equal(adjusted[1].writing.incorrect,0);
assert.equal(adjusted[1].directions['nl-zh'].correct,1);
console.log('Manual grading: independent parts, scores, mistake lists, reversible review history and old saved results passed.');
