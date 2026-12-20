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

type HistoryEntries = ReturnType<typeof dailyHistoryEntries>;

export interface DailySelection {
  levels: HskLevel[];
  includedKeys: string[];
  excludedKeys: string[];
}

export function emptyDailySelection(): DailySelection {
  return { levels: [], includedKeys: [], excludedKeys: [] };
}

export function selectedDailyKeys(entries: HistoryEntries, selection: DailySelection): Set<string> {
  const included = new Set(selection.includedKeys);
  const excluded = new Set(selection.excludedKeys);
  return new Set(entries.filter(entry =>
    !excluded.has(entry.key) &&
    (included.has(entry.key) || entry.levels.some(level => selection.levels.includes(level)))
  ).map(entry => entry.key));
}

export function selectAllDaily(entries: HistoryEntries): DailySelection {
  return {
    levels: [...new Set(entries.flatMap(entry => entry.levels))],
    includedKeys: entries.filter(entry => entry.levels.length === 0).map(entry => entry.key),
    excludedKeys: [],
  };
}

export function toggleDailyLevel(entries: HistoryEntries, selection: DailySelection, level: HskLevel): DailySelection {
  if (selection.levels.includes(level)) {
    return { ...selection, levels: selection.levels.filter(item => item !== level) };
  }
  const keys = new Set(entries.filter(entry => entry.levels.includes(level)).map(entry => entry.key));
  if (!keys.size) return selection;
  return {
    ...selection,
    levels: [...selection.levels, level],
    excludedKeys: selection.excludedKeys.filter(key => !keys.has(key)),
  };
}

export function toggleDailyList(entries: HistoryEntries, selection: DailySelection, key: string): DailySelection {
  const entry = entries.find(item => item.key === key);
  if (!entry) return selection;
  const covered = entry.levels.some(level => selection.levels.includes(level));
  const selected = selectedDailyKeys(entries, selection).has(key);
  if (selected) {
    return {
      ...selection,
      includedKeys: selection.includedKeys.filter(item => item !== key),
      excludedKeys: covered ? [...new Set([...selection.excludedKeys, key])] : selection.excludedKeys,
    };
  }
  return {
    ...selection,
    includedKeys: covered ? selection.includedKeys : [...new Set([...selection.includedKeys, key])],
    excludedKeys: selection.excludedKeys.filter(item => item !== key),
  };
}
