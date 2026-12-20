import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const source = stripTypeScriptTypes(readFileSync(new URL("../src/lib/dailyHistory.ts", import.meta.url), "utf8"));
const { dailyHistoryEntries, dailyWordLevels, emptyDailySelection, selectedDailyKeys, selectAllDaily, toggleDailyLevel, toggleDailyList } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const words = [{ id: 1, level: 1 }, { id: 2, level: 2 }, { id: 3, level: 2 }, { id: 4, level: "7-9" }];
const history = [
  { date: "2026-12-20", createdAt: 4, levels: [1, 2], wordIds: [1, 2] },
  { date: "2026-12-17", createdAt: 3, levels: [1, 2], wordIds: [1] },
  { date: "2026-11-27", createdAt: 2, levels: [2], wordIds: [3] },
  { date: "2026-11-26", createdAt: 1, levels: ["7-9"], wordIds: [4] },
  { date: "2026-11-25", createdAt: 0, levels: [2], wordIds: [999] },
];
const entries = dailyHistoryEntries(history, words);
const [mixed, only1, only2, advanced, empty] = entries.map(entry => entry.key);
const chosen = selection => [...selectedDailyKeys(entries, selection)];
assert.deepEqual(entries.map(entry => entry.levels), [[1, 2], [1], [2], ["7-9"], []]);
assert.deepEqual(dailyWordLevels([words[3], words[1], words[0], words[2]]), [1, 2, "7-9"]);

let selection = emptyDailySelection();
selection = toggleDailyLevel(entries, selection, 1);
assert.deepEqual(chosen(selection), [mixed, only1]);
selection = toggleDailyLevel(entries, selection, 2);
assert.deepEqual(selection.levels, [1, 2]);
assert.deepEqual(chosen(selection), [mixed, only1, only2]);
selection = toggleDailyLevel(entries, selection, 1);
assert.deepEqual(selection.levels, [2]);
assert.deepEqual(chosen(selection), [mixed, only2]);
selection = toggleDailyLevel(entries, selection, 2);
assert.deepEqual(chosen(selection), []);
assert.deepEqual(toggleDailyLevel(entries, selection, 3), selection);

// A manually selected unrelated list remains selected when a level is toggled off.
selection = toggleDailyList(entries, selection, advanced);
selection = toggleDailyLevel(entries, selection, 1);
selection = toggleDailyLevel(entries, selection, 2);
selection = toggleDailyLevel(entries, selection, 1);
assert.deepEqual(chosen(selection), [mixed, only2, advanced]);
// Individual deselection is possible even within an active level.
selection = toggleDailyList(entries, selection, mixed);
assert.deepEqual(chosen(selection), [only2, advanced]);
assert.deepEqual(selection.levels, [2]);
selection = toggleDailyList(entries, selection, mixed);
assert.deepEqual(chosen(selection), [mixed, only2, advanced]);
selection = toggleDailyLevel(entries, selection, 2);
assert.deepEqual(chosen(selection), [advanced]);

selection = selectAllDaily(entries);
assert.deepEqual(chosen(selection), [mixed, only1, only2, advanced, empty]);
assert.deepEqual(chosen(toggleDailyLevel(entries, selection, 2)), [mixed, only1, advanced, empty]);
assert.deepEqual(chosen(emptyDailySelection()), []);

// When both levels have exactly the same list, the toggles remain independent.
const overlapping = entries.slice(0, 1);
selection = toggleDailyLevel(overlapping, emptyDailySelection(), 1);
selection = toggleDailyLevel(overlapping, selection, 2);
selection = toggleDailyLevel(overlapping, selection, 1);
assert.deepEqual(selection.levels, [2]);
assert.deepEqual([...selectedDailyKeys(overlapping, selection)], [mixed]);
console.log("Independent HSK toggles, mixed lists, select all and manual overrides: OK");
