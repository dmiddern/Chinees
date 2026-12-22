import type { Direction, Skill, WordProgress } from "../types";
import { directionParts, directionSkill, isFlexible, makeDirection, type AnswerForm } from "./practiceDirections";
import type { LearningExercise, LearningSession } from "./learningSession";

export type ResultReason = "meaning" | "pinyin" | "tone" | "combined" | "writing" | "revealed" | "skipped";
export interface PracticeResult {
  wordId: number;
  direction: Direction;
  correct: boolean;
  reason: ResultReason;
  input?: string;
  meaning?: string;
  meaningCorrect?: boolean;
  pinyinCorrect?: boolean;
  tones?: string;
  toneCorrect?: boolean;
  answerWordId?: number;
  writingMistakes?: number[];
  automaticCorrect?: boolean;
  manualGrades?: Partial<Record<AnswerForm, boolean>>;
  reviewBefore?: WordProgress;
  reviewedAt?: number;
}
export interface PracticeMistakes {
  id: string;
  direction: Direction;
  wordIds: number[];
  results: PracticeResult[];
}
const LAST_KEY = "chinees.last-practice-mistakes.v1";
export function exerciseKey(session: LearningSession): string {
  return `${session.id || session.date}:${session.direction}:${session.index}:${session.queue[session.index]?.wordId}`;
}
export function writingIsAccepted(mistakes: number[]): boolean {
  return mistakes.length > 0 && mistakes.every(count => Number.isInteger(count) && count >= 0 && count <= 1);
}
export function recordPracticeResult(session: LearningSession, correct: boolean, reason: ResultReason, details: Partial<Pick<PracticeResult, "input" | "meaning" | "meaningCorrect" | "writingMistakes" | "pinyinCorrect" | "tones" | "toneCorrect" | "answerWordId" | "reviewBefore" | "reviewedAt">> = {}): LearningSession {
  const exercise = session.queue[session.index];
  if (!exercise || session.results?.[session.index]) return session;
  return { ...session, results: { ...session.results, [session.index]: { wordId: exercise.wordId, direction: exercise.direction, correct, reason, ...details } } };
}
/** Legacy pinyin includes the tones; newer mixed directions grade them separately. */
export function resultForms(direction: Direction): AnswerForm[] {
  const { answers } = directionParts(direction);
  return answers.filter(form => form !== "tone" || direction === "zh-tone" || isFlexible(direction));
}

export function automaticGrade(result: PracticeResult, form: AnswerForm): boolean | null {
  switch (form) {
    case "zh":
      if (result.reason === "writing") return result.automaticCorrect ?? result.correct;
      return result.writingMistakes?.length ? writingIsAccepted(result.writingMistakes) : null;
    case "nl":
      return result.meaningCorrect ?? (result.reason === "meaning" ? (result.automaticCorrect ?? result.correct) : null);
    case "pinyin":
      return result.pinyinCorrect ?? (result.reason === "pinyin" ? (result.automaticCorrect ?? result.correct) : null);
    case "tone":
      return result.toneCorrect ?? (result.reason === "tone" ? (result.automaticCorrect ?? result.correct) : null);
  }
}

export function resultGrade(result: PracticeResult, form: AnswerForm): boolean | null {
  return result.manualGrades?.[form] ?? automaticGrade(result, form);
}

export function resultSkillGrades(result: PracticeResult): Partial<Record<Skill, boolean>> {
  const forms = resultForms(result.direction);
  const passed = (form: AnswerForm) => resultGrade(result, form) === true;
  return {
    ...(forms.includes("nl") ? { meaning: passed("nl") } : {}),
    ...(forms.includes("pinyin") || forms.includes("tone") ? {
      pronunciation: (!forms.includes("pinyin") || passed("pinyin")) && (!forms.includes("tone") || passed("tone")),
    } : {}),
    ...(forms.includes("zh") ? { writing: passed("zh") } : {}),
  };
}

/** Keep the submitted answers and automatic grades intact; replace only this card's effective grade. */
export function toggleResultGrade(session: LearningSession, form: AnswerForm): LearningSession {
  const current = session.results?.[session.index];
  if (!current || current.reason === "revealed" || current.reason === "skipped" || !resultForms(current.direction).includes(form)) return session;
  const manualGrades = { ...current.manualGrades };
  const next = resultGrade(current, form) !== true;
  const automatic = automaticGrade(current, form);
  if (next === automatic) delete manualGrades[form];
  else manualGrades[form] = next;
  const result = { ...current, automaticCorrect: current.automaticCorrect ?? current.correct, manualGrades };
  result.correct = resultForms(result.direction).every(key => resultGrade(result, key) === true);
  return { ...session, results: { ...session.results, [session.index]: result } };
}

export function sessionMistakes(session: LearningSession): PracticeMistakes {
  const results = Object.values(session.results || {}).filter(result => !result.correct);
  return { id: session.id || session.date, direction: session.direction, wordIds: [...new Set(results.map(result => result.wordId))], results };
}
export function saveLastMistakes(session: LearningSession) {
  localStorage.setItem(LAST_KEY, JSON.stringify(sessionMistakes(session)));
}
export function loadLastMistakes(): PracticeMistakes | null {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_KEY) || "null");
    return value && Array.isArray(value.wordIds) && Array.isArray(value.results) ? value : null;
  } catch { return null; }
}

export interface PracticeScore {
  total: number;
  correct: number;
  incorrect: number;
  revealed: number;
  unanswered: number;
  percent: number;
}

/** Count each queued card once, from its recorded result rather than lifetime stats.
 *  Unanswered cards count in the denominator but not as incorrect attempts. */
export function sessionScore(session: LearningSession): PracticeScore {
  let correct = 0, incorrect = 0, revealed = 0, unanswered = 0;
  session.queue.forEach((exercise, index) => {
    const result = session.results?.[index];
    if (!result || result.wordId !== exercise.wordId || result.reason === "skipped") unanswered++;
    else if (result.reason === "revealed") revealed++;
    else if (result.correct) correct++;
    else incorrect++;
  });
  const total = session.queue.length;
  return { total, correct, incorrect, revealed, unanswered, percent: total ? Math.round(correct / total * 100) : 0 };
}

export type PracticePart = AnswerForm | "pinyin-tone";
export const practicePartLabels: Record<PracticePart, string> = {
  nl: "Betekenis",
  pinyin: "Pinyin (spelling)",
  tone: "Tonen",
  zh: "Schrijfwijze",
  "pinyin-tone": "Pinyin + tonen",
};
export interface PracticePartScore {
  part: PracticePart;
  correct: number;
  incorrect: number;
  retryExercises: LearningExercise[];
}

/** Aggregate only actually graded answers. Old pinyin results combined spelling and tones. */
export function sessionPartScores(session: LearningSession): PracticePartScore[] {
  const groups = new Map<PracticePart, PracticePartScore>();
  session.queue.forEach((exercise, index) => {
    const result = session.results?.[index];
    if (!result || result.wordId !== exercise.wordId || result.reason === "skipped" || result.reason === "revealed") return;
    for (const form of resultForms(result.direction)) {
      const legacyPinyin = form === "pinyin" && !isFlexible(result.direction);
      const part: PracticePart = legacyPinyin ? "pinyin-tone" : form;
      let grade = resultGrade(result, form);
      if (grade === null && result.correct) grade = true;
      // A partially submitted combined card can record false for an empty answer.
      // Keep that distinct from an actual mistake unless manually graded.
      const entered = form === "nl" ? result.meaning : form === "tone" ? result.tones : form === "pinyin" ? result.input : undefined;
      if (grade === false && result.reason === "combined" && result.manualGrades?.[form] === undefined &&
          (entered?.trim() === "" || (form === "zh" && !result.writingMistakes?.length))) continue;
      if (grade === null) continue;
      const group: PracticePartScore = groups.get(part) ?? { part, correct: 0, incorrect: 0, retryExercises: [] };
      groups.set(part, group);
      if (grade) { group.correct++; continue; }
      group.incorrect++;
      const { sources } = directionParts(result.direction);
      // Keep the original question cues, but request only the failed component.
      // With pinyin as a prompt, the tone-only exercise hides its tone marks.
      const direction = makeDirection(sources, legacyPinyin ? ["pinyin", "tone"] : [form]);
      if (direction && !group.retryExercises.some(item => item.wordId === exercise.wordId)) {
        group.retryExercises.push({ wordId: exercise.wordId, direction, skill: directionSkill(direction) });
      }
    }
  });
  const order: PracticePart[] = ["nl", "pinyin", "tone", "zh", "pinyin-tone"];
  return order.flatMap(part => groups.has(part) ? [groups.get(part)!] : []);
}
