import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// These tests exercise the real direction/result logic without loading the dictionary.
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "../data/words" && context.parentURL?.endsWith("/practiceDirections.ts")) {
      return { url: "data:text/javascript,export const wordsData = []", shortCircuit: true };
    }
    if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !/\.[a-z]+$/i.test(specifier)) specifier += ".ts";
    return next(specifier, context);
  },
});
const { sessionPartScores, sessionScore } = await import("../src/lib/practiceResults.ts");
const { makeDirection, directionParts, directionSkill, isDirection } = await import("../src/lib/practiceDirections.ts");
const { createFocusedLearningSession, advanceLearningSession, saveLearningSession, loadLearningSession } = await import("../src/lib/learningSession.ts");
hook.deregister();

const mix = makeDirection(["nl"], ["pinyin", "tone", "zh"]);
const meaningMix = makeDirection(["zh"], ["nl", "pinyin", "tone"]);
const make = (wordId, direction, details) => ({ wordId, direction, correct: false, reason: "combined", ...details });
const results = [
  make(1, mix, { input: "hao3", tones: "hao3", pinyinCorrect: true, toneCorrect: false, writingMistakes: [2] }),
  make(2, mix, { input: "hǎo", tones: "hǎo", pinyinCorrect: false, toneCorrect: true, writingMistakes: [0], manualGrades: { pinyin: true }, correct: true }),
  make(3, meaningMix, { input: "ni", tones: "ni", pinyinCorrect: false, toneCorrect: false, meaning: "test", meaningCorrect: false }),
  make(4, meaningMix, { input: "", tones: "", pinyinCorrect: false, toneCorrect: false, meaning: "goed", meaningCorrect: true }),
  make(5, mix, { reason: "revealed", writingMistakes: [9], pinyinCorrect: false, toneCorrect: false }),
  make(6, mix, { reason: "skipped" }),
  make(7, "zh-pinyin", { reason: "pinyin", input: "hao2" }),
  make(8, "zh-tone", { reason: "tone", input: "hao2" }),
  make(9, "zh-nl", { reason: "meaning", meaning: "goed", meaningCorrect: true, correct: true }),
  make(10, mix, { input: "hǎo", tones: "hǎo", pinyinCorrect: true, toneCorrect: true, writingMistakes: [0], manualGrades: { zh: false } }),
];
const queue = [...results.map(({wordId,direction}) => ({ wordId, direction, skill: directionSkill(direction) })), { wordId: 11, direction: mix, skill: directionSkill(mix) }];
const session = { id:"original", date:"test", title:"Testlijst", direction:mix, wordIds:queue.map(e=>e.wordId), queue, index:queue.length, results:Object.fromEntries(results.map((r,i)=>[i,r])), revealed:false, promptMode:"character", ratings:{} };
const groups = Object.fromEntries(sessionPartScores(session).map(group=>[group.part,group]));
const counts = part => [groups[part].correct,groups[part].incorrect,groups[part].retryExercises.map(e=>e.wordId)];
assert.deepEqual(counts("nl"), [2,1,[3]]);
assert.deepEqual(counts("pinyin"), [3,1,[3]]);
assert.deepEqual(counts("tone"), [2,3,[1,3,8]]);
assert.deepEqual(counts("zh"), [1,2,[1,10]]);
assert.deepEqual(counts("pinyin-tone"), [0,1,[7]]);
for (const group of Object.values(groups)) {
  for (const exercise of group.retryExercises) {
    assert.ok(isDirection(exercise.direction));
    const actual = directionParts(exercise.direction);
    assert.deepEqual(actual.answers, group.part === "pinyin-tone" ? ["pinyin","tone"] : [group.part]);
    const original = results.find(r=>r.wordId===exercise.wordId);
    assert.deepEqual(new Set(actual.sources),new Set(directionParts(original.direction).sources));
  }
}
assert.equal(sessionScore(session).unanswered, 2);
assert.equal(sessionScore(session).revealed, 1);
const focused = createFocusedLearningSession(session, groups.tone.retryExercises, "Tonen");
assert.equal(focused.reviewOrigin, session);
assert.deepEqual([...focused.wordIds].sort(), [1,3,8]);
assert.equal(focused.queue.length,3);
assert.equal(focused.direction,focused.queue[0].direction);
assert.equal(advanceLearningSession(focused).direction,focused.queue[1].direction);
const focusedAgain = createFocusedLearningSession(focused, groups.tone.retryExercises, "Tonen");
assert.equal(focusedAgain.reviewOrigin, session);
assert.equal(focusedAgain.reviewOrigin.reviewOrigin, undefined);
const storage = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable:true, value:{ getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key) },
});
saveLearningSession(focused);
assert.deepEqual(loadLearningSession(), focused);
console.log("Practice breakdown: effective grades, incomplete/revealed/skipped, legacy pinyin, focused directions, session return and storage passed.");
