import type { Direction, ProgressMap, Skill, SkillProgress, WordProgress } from "../types";

import { resultSkillGrades, type PracticeResult } from "./practiceResults";

const STORAGE_KEY = "chinees.progress.v1";
const SETTINGS_KEY = "chinees.settings.v1";

export const emptySkill = (): SkillProgress => ({
  status: "new",
  correct: 0,
  incorrect: 0,
  streak: 0,
  dueAt: 0,
});

export const emptyWordProgress = (): WordProgress => ({
  meaning: emptySkill(),
  pronunciation: emptySkill(),
  writing: emptySkill(),
  notes: "",
  favorite: false,
});

export function loadProgress(): ProgressMap {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as ProgressMap;
  } catch {
    return {};
  }
}

export function saveProgress(progress: ProgressMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

export function loadSettings<T>(defaults: T): T {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: unknown) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function reviewSkill(current: SkillProgress, correct: boolean, now = Date.now()): SkillProgress {
  const streak = correct ? current.streak + 1 : 0;
  const intervalHours = correct ? [4, 12, 24, 72, 168, 336][Math.min(streak - 1, 5)] : 1;
  const correctCount = current.correct + (correct ? 1 : 0);
  const incorrectCount = current.incorrect + (correct ? 0 : 1);
  const attempts = correctCount + incorrectCount;
  const accuracy = attempts ? correctCount / attempts : 0;
  const status = streak >= 4 && accuracy >= 0.75 ? "known" : attempts ? "learning" : "new";

  return {
    status,
    correct: correctCount,
    incorrect: incorrectCount,
    streak,
    dueAt: now + intervalHours * 60 * 60 * 1000,
    lastReviewedAt: now,
  };
}

export function updateSkill(progress: ProgressMap, wordId: number, skill: Skill, correct: boolean, direction?: Direction, directionCorrect = correct, reviewedAt = Date.now()): ProgressMap {
  const word = progress[wordId] || emptyWordProgress();
  return {
    ...progress,
    [wordId]: {
      ...word,
      ...(direction ? { directions: { ...word.directions, [direction]: reviewSkill(word.directions?.[direction] || emptySkill(), directionCorrect, reviewedAt) } } : {}),
      [skill]: reviewSkill(word[skill], correct, reviewedAt),
    },
  };
}

export { directionSkill as skillForDirection } from "./practiceDirections";

/** Correct an existing attempt without incrementing its attempt count. New results
 * retain the pre-review snapshot so their streak and interval are exactly reversible.
 * For older results or intervening reviews, retain the later review's scheduling. */
function replaceReview(current: SkillProgress, before: SkillProgress | undefined, previous: boolean, corrected: boolean, reviewedAt?: number): SkillProgress {
  if (previous === corrected) return current;
  if (before && reviewedAt !== undefined && current.lastReviewedAt === reviewedAt &&
      current.correct === before.correct + Number(previous) &&
      current.incorrect === before.incorrect + Number(!previous)) {
    return reviewSkill(before, corrected, reviewedAt);
  }
  if ((previous ? current.correct : current.incorrect) < 1) return current;
  const correct = current.correct + Number(corrected) - Number(previous);
  const incorrect = current.incorrect + Number(!corrected) - Number(!previous);
  // A legacy review has no saved baseline. Do not invent a prior streak or
  // overwrite scheduling from a possibly newer attempt.
  const streak = Math.min(current.streak, correct);
  const status = streak >= 4 && correct / (correct + incorrect) >= 0.75 ? "known" : "learning";
  return { ...current, correct, incorrect, streak, status };
}

export function correctPracticeProgress(progress: ProgressMap, previous: PracticeResult, corrected: PracticeResult): ProgressMap {
  const word = progress[previous.wordId];
  if (!word) return progress;
  const oldGrades = resultSkillGrades(previous);
  const newGrades = resultSkillGrades(corrected);
  const updated = { ...word };
  for (const skill of ["meaning", "pronunciation", "writing"] as const) {
    const oldGrade = oldGrades[skill], newGrade = newGrades[skill];
    if (oldGrade === undefined || newGrade === undefined) continue;
    updated[skill] = replaceReview(word[skill], previous.reviewBefore?.[skill], oldGrade, newGrade, previous.reviewedAt);
  }
  const direction = previous.direction;
  const currentDirection = word.directions?.[direction];
  if (currentDirection && previous.correct !== corrected.correct) {
    updated.directions = { ...word.directions, [direction]: replaceReview(currentDirection, previous.reviewBefore?.directions?.[direction] ?? (previous.reviewBefore ? emptySkill() : undefined), previous.correct, corrected.correct, previous.reviewedAt) };
  }
  return { ...progress, [previous.wordId]: updated };
}
