import type { DailySet } from "./dailySets";
import type { HskLevel, Word } from "../types";

export const dailySetKey = (set: DailySet) => `${set.date}:${set.createdAt}`;

export function dailyWordLevels(words: readonly Pick<Word, "level">[]): HskLevel[] {
  return [...new Set(words.map(word => word.level))]
    .sort((a, b) => parseInt(String(a), 10) - parseInt(String(b), 10));
}

export function dailyHistoryEntries(history: DailySet[], words: Word[]) {
  const wordsById = new Map(words.map(word => [word.id, word]));
  return history.map(set => {
    const dayWords = set.wordIds.map(id => wordsById.get(id)).filter((word): word is Word => Boolean(word));
    return { set, key: dailySetKey(set), dayWords, levels: dailyWordLevels(dayWords) };
  });
}

export function dailyLevelSelection(
  entries: ReturnType<typeof dailyHistoryEntries>,
  level: HskLevel,
  selectedKeys: readonly string[],
) {
  const keys = entries.filter(entry => entry.levels.includes(level)).map(entry => entry.key);
  const selected = new Set(selectedKeys);
  const active = keys.length > 0 && selected.size === keys.length && keys.every(key => selected.has(key));
  return { keys, active };
}
