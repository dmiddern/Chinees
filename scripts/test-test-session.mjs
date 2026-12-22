import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const hook = registerHooks({ resolve(specifier, context, next) {
  if (specifier === "../data/words" && context.parentURL?.endsWith("/practiceDirections.ts")) return { url: "data:text/javascript,export const wordsData = []", shortCircuit: true };
  if (specifier.startsWith(".") && context.parentURL?.endsWith(".ts") && !/\.[a-z]+$/i.test(specifier)) specifier += ".ts";
  return next(specifier, context);
}});
const { createTestSession, testWordIds, testDirections, createLearningSession, advanceLearningSession, changeLearningDirection, createFocusedLearningSession, loadLearningSession, saveLearningSession, TEST_SESSION_KEY } = await import("../src/lib/learningSession.ts");
const { isDirection, directionSkill } = await import("../src/lib/practiceDirections.ts");
const { sessionScore, recordPracticeResult } = await import("../src/lib/practiceResults.ts");
hook.deregister();
const words = [{ id:1, level:1 }, { id:2, level:2 }, { id:3, level:2 }, { id:4, level:1 }, { id:5, level:2, custom:true }, { id:6, level:2 }];
const lists = [{wordIds:[1,2,2,5,999]},{wordIds:[2,3,4]}];
assert.deepEqual(testWordIds(lists,words,[2]),[2,3]);
assert.deepEqual(testWordIds(lists,words,[1,2]),[1,2,3,4]);
assert.deepEqual(testWordIds(lists,words,[]),[]);
assert.equal(createTestSession([1,1,2],3),null);
assert.equal(createTestSession([1,2],0),null);
assert.equal(createTestSession([1,2],1.5),null);
assert.equal(new Set(testDirections).size,10);
assert.ok(testDirections.every(isDirection));
const pool = Array.from({length:100},(_,i)=>i+1);
const original = [...pool];
const samples = new Set();
for(let run=0;run<100;run++) {
  const session = createTestSession(pool,25);
  samples.add(session.wordIds.join(","));
  assert.equal(session.queue.length,25);
  assert.equal(new Set(session.wordIds).size,25);
  assert.ok(session.queue.every(e => pool.includes(e.wordId) && isDirection(e.direction) && e.skill === directionSkill(e.direction)));
  assert.equal(new Set(session.queue.slice(0,10).map(e=>e.direction)).size,10);
  assert.ok(session.queue.every((e,i) => i===0 || e.direction!==session.queue[i-1].direction));
  let current = session;
  assert.equal(changeLearningDirection(current,"zh-nl"),current);
  for(let i=0;i<25;i++) {
    assert.equal(current.direction,current.queue[i].direction);
    current = advanceLearningSession(recordPracticeResult(current, true, "meaning"));
  }
  assert.equal(sessionScore(current).correct,25);
  const retry = createFocusedLearningSession(current,current.queue.slice(0,3),"Nog oefenen");
  assert.equal(retry.test,true);
  assert.equal(retry.reviewOrigin,current);
  assert.equal(advanceLearningSession(retry).direction,retry.queue[1].direction);
}
assert.deepEqual(pool,original);
assert.ok(samples.size>1);
const storage = new Map();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)}});
const regular = createLearningSession("today",[1,2],"Vandaag","zh-nl");
const test = createTestSession(pool,12);
saveLearningSession(regular);
saveLearningSession(test,TEST_SESSION_KEY);
assert.deepEqual(loadLearningSession(),regular);
assert.deepEqual(loadLearningSession(TEST_SESSION_KEY),test);
saveLearningSession(null,TEST_SESSION_KEY);
assert.deepEqual(loadLearningSession(),regular);
assert.equal(loadLearningSession(TEST_SESSION_KEY),null);
console.log("Toets: HSK/daglijstpool, aantallen, unieke steekproef, gemengde richtingen, voortgang, retries en gescheiden opslag geslaagd.");
