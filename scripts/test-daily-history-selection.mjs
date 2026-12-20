import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

const source = stripTypeScriptTypes(readFileSync(new URL("../src/lib/dailyHistory.ts", import.meta.url), "utf8"));
const { dailyHistoryEntries, dailyLevelSelection, dailyWordLevels } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const words = [{ id: 1, level: 1 }, { id: 2, level: 2 }, { id: 3, level: 2 }, { id: 4, level: "7-9" }];
const history = [
  { date: "2026-12-20", createdAt: 4, levels: [1, 2], wordIds: [1, 2] },
  { date: "2026-12-17", createdAt: 3, levels: [1, 2], wordIds: [1] },
  { date: "2026-11-27", createdAt: 2, levels: [2], wordIds: [3] },
  { date: "2026-11-26", createdAt: 1, levels: ["7-9"], wordIds: [4] },
];
const entries = dailyHistoryEntries(history, words);
const [mixed, only1, only2, advanced] = entries.map(entry => entry.key);
assert.deepEqual(entries.map(entry => entry.levels), [[1, 2], [1], [2], ["7-9"]]);
assert.deepEqual(dailyLevelSelection(entries, 2, []), { keys: [mixed, only2], active: false });
assert.deepEqual(dailyLevelSelection(entries, 2, [only1, mixed]), { keys: [mixed, only2], active: false });
assert.deepEqual(dailyLevelSelection(entries, 2, [only2, mixed]), { keys: [mixed, only2], active: true });
assert.deepEqual(dailyLevelSelection(entries, 1, [mixed, only2]), { keys: [mixed, only1], active: false });
assert.deepEqual(dailyLevelSelection(entries, "7-9", [advanced]), { keys: [advanced], active: true });
assert.deepEqual(dailyLevelSelection(entries, 3, []), { keys: [], active: false });
assert.deepEqual(dailyWordLevels([words[3], words[1], words[0], words[2]]), [1, 2, "7-9"]);
assert.deepEqual(dailyHistoryEntries([{ date: "2026-12-18", createdAt: 5, levels: [2], wordIds: [999] }], words)[0].levels, []);
assert.deepEqual(entries.filter(entry => dailyLevelSelection(entries, 2, []).keys.includes(entry.key)).flatMap(entry => entry.dayWords.map(word => word.id)), [1, 2, 3]);
console.log("HSK daily list selection, mixed lists, exact matching and absent levels: OK");
