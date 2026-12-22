import type { PracticeResult } from "./practiceResults";
import { directionSkill, isDirection, makeDirection } from "./practiceDirections";
import type { Direction, HskLevel, Skill, Word } from "../types";

const STORAGE_KEY = "chinees.learning-session.v1";
export const TEST_SESSION_KEY = "chinees.test-session.v1";

export interface LearningExercise {
  wordId: number;
  direction: Direction;
  skill: Skill;
}

export interface LearningSession {
  id?: string;
  test?: true;
  results?: Record<number, PracticeResult>;
  reviewOrigin?: LearningSession;
  date: string;
  title?: string;
  direction: Direction;
  wordIds: number[];
  queue: LearningExercise[];
  index: number;
  pendingPinyin?: { key: string; input: string; meaning?: string; tones?: string; writingMistakes?: number[]; answerWordId: number };
  revealed: boolean;
  promptMode: "character" | "strokes";
  ratings: Partial<Record<Skill, boolean>>;
}

const shuffle = <T,>(items: T[]) => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
};

export function createLearningSession(
  date: string,
  wordIds: number[],
  title: string | undefined,
  direction: Direction,
): LearningSession {
  const exercises: LearningExercise[] = wordIds.map(wordId => ({ wordId, direction, skill: directionSkill(direction) }));
  const queue = shuffle(exercises);

  return {
    id: crypto.randomUUID(),
    date,
    title,
    direction,
    wordIds: [...wordIds],
    queue,
    index: 0,
    revealed: false,
    promptMode: "character",
    ratings: {},
  };
}

/** Only use existing words from generated day lists, once per word. */
export function testWordIds(sets: { wordIds: number[] }[], words: Word[], levels: HskLevel[]): number[] {
  const eligible = new Set(words.filter(word => !word.custom && levels.includes(word.level)).map(word => word.id));
  return [...new Set(sets.flatMap(set => set.wordIds))].filter(id => eligible.has(id));
}

// The nine core NL/hanzi/pinyin directions, plus a dedicated tone question.
// Spelling and tones retain their separate grades through the flexible directions.
export const testDirections: Direction[] = [
  "zh-nl", "nl-zh", "pinyin-zh", "pinyin-nl", "zh-tone",
  makeDirection(["zh"], ["pinyin", "tone"])!,
  makeDirection(["nl"], ["pinyin", "tone"])!,
  makeDirection(["nl"], ["pinyin", "tone", "zh"])!,
  makeDirection(["zh"], ["nl", "pinyin", "tone"])!,
  makeDirection(["pinyin"], ["nl", "zh"])!,
];

/** Sample without replacement; use a shuffled direction bag to avoid consecutive identical directions. */
export function createTestSession(pool: number[], count: number): LearningSession | null {
  if (!Number.isInteger(count) || count < 1) return null;
  const unique = [...new Set(pool)];
  if (count > unique.length) return null;
  const wordIds = shuffle(unique).slice(0, count);
  let bag: Direction[] = [];
  let previous: Direction | undefined;
  const queue = wordIds.map(wordId => {
    if (!bag.length) {
      bag = shuffle(testDirections);
      if (bag[0] === previous) [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    const direction = bag.shift()!;
    previous = direction;
    return { wordId, direction, skill: directionSkill(direction) };
  });
  return {
    id: crypto.randomUUID(), date: `test:${Date.now()}`, title: "Toets", test: true,
    direction: queue[0].direction, wordIds, queue, index: 0,
    revealed: false, promptMode: "character", ratings: {},
  };
}

export function activeLearningStorageKey(): string {
  return typeof document !== "undefined" && document.querySelector('.learn-page[data-test-session="true"]')
    ? TEST_SESSION_KEY : STORAGE_KEY;
}

/** Start a shuffled component-only retry, retaining the completed result to return to. */
export function createFocusedLearningSession(origin: LearningSession, exercises: LearningExercise[], title: string): LearningSession {
  const unique = [...new Map(exercises.map(exercise => [exercise.wordId, exercise])).values()];
  const queue = shuffle(unique);
  const direction = queue[0]?.direction ?? origin.direction;
  const session = createLearningSession(`mistakes:focused:${crypto.randomUUID()}`, unique.map(exercise => exercise.wordId), title, direction);
  return { ...session, queue, ...(origin.test ? { test: true as const } : {}), reviewOrigin: origin.reviewOrigin ?? origin };
}

export function loadLearningSession(storageKey = STORAGE_KEY): LearningSession | null {
  try {
    const session = JSON.parse(localStorage.getItem(storageKey) || "null") as LearningSession | null;
    if (!session || !Array.isArray(session.queue) || !Array.isArray(session.wordIds)) return null;
    if (!isDirection(session.direction) || session.queue.some((exercise) => (
      !exercise.skill || !isDirection(exercise.direction)
    ))) return null;
    // Older versions graded moving past an unanswered card as an incorrect attempt.
    if (session.results) {
      for (const index of Object.keys(session.results).map(Number)) {
        if (session.results[index].reason !== "skipped") continue;
        delete session.results[index];
        if (index === session.index) session.revealed = false;
      }
    }
    return removePendingRepeats(session);
  } catch {
    return null;
  }
}

export function saveLearningSession(session: LearningSession | null, storageKey = STORAGE_KEY) {
  if (!session) {
    localStorage.removeItem(storageKey);
    return;
  }
  localStorage.setItem(storageKey, JSON.stringify(session));
}

export function sessionMatches(
  session: LearningSession | null,
  date: string,
  wordIds: number[],
  direction?: Direction,
) {
  return session?.date === date
    && (direction === undefined || session.direction === direction)
    && session.wordIds.length === wordIds.length
    && session.wordIds.every((wordId, index) => wordId === wordIds[index]);
}

export function changeLearningDirection(session: LearningSession, direction: Direction): LearningSession {
  if (session.test || session.direction === direction) return session;

  let index = session.index;
  while (index < session.queue.length && session.results?.[index]) index += 1;
  const queue = session.queue.map((exercise, position) =>
    position < index || session.results?.[position]
      ? exercise
      : { ...exercise, direction, skill: directionSkill(direction) }
  );
  return { ...session, pendingPinyin: undefined, direction, queue, index, revealed: false, promptMode: "character", ratings: {} };
}

export function advanceLearningSession(session: LearningSession): LearningSession {
  return { ...session, pendingPinyin: undefined, index: session.index + 1, direction: session.test || session.reviewOrigin ? (session.queue[session.index + 1]?.direction ?? session.direction) : session.direction, revealed: false, promptMode: "character", ratings: {} };
}

// Older sessions may still contain automatically inserted repeats. Keep past
// results, but remove those repeats from the remaining questions on resume.
export function removePendingRepeats(session: LearningSession): LearningSession {
  const seen = new Set(session.queue.slice(0,session.index).map(exercise => exercise.wordId));
  const queue = session.queue.slice(0,session.index);
  const results = { ...session.results };
  Object.keys(results).forEach(index => { if (Number(index) >= session.index) delete results[Number(index)]; });
  let currentRemoved = false;
  session.queue.slice(session.index).forEach((exercise,offset) => {
    if (seen.has(exercise.wordId)) { if (offset === 0) currentRemoved = true; return; }
    seen.add(exercise.wordId);
    const newIndex = queue.length;
    queue.push(exercise);
    const result = session.results?.[session.index + offset];
    if (result) results[newIndex] = result;
  });
  if (queue.length === session.queue.length) return session;
  return { ...session, queue, results, ...(currentRemoved ? { revealed:false, ratings:{} } : {}) };
}
