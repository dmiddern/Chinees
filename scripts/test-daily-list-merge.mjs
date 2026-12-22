import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { dailySetKey, dailyHistoryEntries, emptyDailySelection, selectedDailyKeys, selectAllDaily, toggleDailyLevel, toggleDailyList, mergeDailySets } from "../src/lib/dailyHistory.ts";

const first = { date: "2026-12-19", createdAt: 1, levels: [1], wordIds: [10, 11] };
const second = { date: "2026-12-20", createdAt: 2, levels: [1, 2], wordIds: [11, 12] };
const untouched = { date: "2026-12-21", createdAt: 3, levels: [2], wordIds: [13] };
const original = { first, second, untouched };
const snapshot = JSON.stringify(original);
const words = [{ id: 10, level: 1 }, { id: 11, level: 1 }, { id: 12, level: 2 }, { id: 13, level: 2 }];
const entries = dailyHistoryEntries([untouched, second, first], words);

let selection = toggleDailyLevel(entries, emptyDailySelection(), 1);
const keys = selectedDailyKeys(entries, selection);
const selected = entries.filter(entry => keys.has(entry.key)).map(entry => entry.set);
assert.deepEqual(selected, [second, first]);

assert.equal(mergeDailySets(original, []), original);
assert.equal(mergeDailySets(original, [first]), original);
assert.equal(mergeDailySets(original, [first, first]), original);
assert.equal(mergeDailySets(original, [first, { ...second }]), original);

const merged = mergeDailySets(original, selected);
assert.deepEqual(Object.keys(merged).sort(), ["second", "untouched"]);
assert.equal(merged.untouched, untouched);
assert.deepEqual(merged.second, {
  date: second.date,
  createdAt: second.createdAt,
  wordIds: [10, 11, 12],
  levels: [1, 2],
  mergedFromCount: 2,
});
assert.equal(JSON.stringify(original), snapshot);
assert.equal(dailySetKey(merged.second), dailySetKey(second));
assert.deepEqual(JSON.parse(JSON.stringify(merged)), merged);

const updatedEntries = dailyHistoryEntries(Object.values(merged), words);
assert.deepEqual([...selectedDailyKeys(updatedEntries, {
  ...emptyDailySelection(), includedKeys: [dailySetKey(merged.second)],
})], [dailySetKey(merged.second)]);
assert.ok(updatedEntries.find(entry => entry.set === merged.second).levels.includes(2));

selection = selectAllDaily(updatedEntries);
selection = toggleDailyList(updatedEntries, selection, dailySetKey(untouched));
assert.deepEqual([...selectedDailyKeys(updatedEntries, selection)], [dailySetKey(merged.second)]);

const again = mergeDailySets(merged, Object.values(merged));
assert.deepEqual(Object.keys(again), ["untouched"]);
assert.deepEqual(again.untouched.wordIds, [10, 11, 12, 13]);
assert.equal(again.untouched.mergedFromCount, 3);
assert.equal(again.untouched.date, untouched.date);
assert.deepEqual(again.untouched.levels, [1, 2]);
// Exercise the real storage sanitizer and generator against a small vocabulary fixture.
const fixture = [...words, { id: 14, level: 2 }];
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "../data/words" && context.parentURL?.endsWith("/dailySets.ts")) {
      return { url: "data:text/javascript," + encodeURIComponent("export const wordsData = " + JSON.stringify(fixture)), shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const storage = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
});
const { saveDailySets, loadDailySets, createDailySet } = await import("../src/lib/dailySets.ts");
hook.deregister();
saveDailySets(again);
assert.deepEqual(loadDailySets(), again);
const generated = createDailySet(loadDailySets(), fixture, [1, 2], 5, {});
const newSet = Object.values(generated).find(set => !set.mergedFromCount);
assert.deepEqual(newSet.wordIds, [14]);
assert.deepEqual(generated.untouched, again.untouched);

console.log("Daily list merge: selection, deduplication, mixed levels, date, repeat merge, persistence shape and immutability passed.");
