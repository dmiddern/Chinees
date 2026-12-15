import type { Direction, Skill, Word } from "../types";
import { wordsData } from "../data/words";
import { analyzeSandhi, type SandhiForms } from "./sandhiCore.mjs";
export const formLabels = { audio: "Audio", pinyin: "拼音", zh: "汉字", nl: "NL" } as const;
export type PromptForm = keyof typeof formLabels;
export type AnswerForm = Exclude<PromptForm, "audio"> | "tone";
export const answerLabels = { pinyin: "拼音", zh: "汉字", nl: "NL", tone: "Toon" } as const;
export const promptForms: PromptForm[] = ["audio", "pinyin", "zh", "nl"];
export const answerForms: AnswerForm[] = ["pinyin", "zh", "nl", "tone"];
const legacyDirections: Direction[] = ["zh-nl", "nl-zh", "zh-pinyin", "pinyin-zh", "nl-pinyin", "pinyin-nl", "nl-pinyin-zh", "zh-nl-pinyin", "pinyin-nl-zh", "zh-tone"];
export function directionParts(direction?: Direction): { sources: PromptForm[]; answers: AnswerForm[] } {
  if (direction === "zh-tone") return { sources: ["zh", "pinyin"], answers: ["tone"] };
  if (direction?.startsWith("mix:")) {
    const [sources, answers] = direction.slice(4).split(">");
    return { sources: (sources || "").split("+") as PromptForm[], answers: (answers || "").split("+") as AnswerForm[] };
  }
  const [source, ...targets] = (direction || "zh-nl").split("-");
  const answers = targets as AnswerForm[];
  if (answers.includes("pinyin")) answers.push("tone"); // Legacy Pinyin required tones.
  return { sources: [source as PromptForm], answers };
}
export function availableAnswers(sources: PromptForm[]): AnswerForm[] {
  return answerForms.filter(answer => answer === "tone" || !sources.includes(answer));
}
export function makeDirection(sources: PromptForm[], answers: AnswerForm[]): Direction | null {
  const given = promptForms.filter(form => sources.includes(form));
  const expected = availableAnswers(given).filter(form => answers.includes(form));
  if (!given.length || !expected.length) return null;
  // Retain legacy keys when the exercise is semantically identical.
  const legacy = legacyDirections.find(direction => {
    const parts = directionParts(direction);
    if (parts.answers.includes("pinyin")) return false; // New spelling and tone scores are tracked separately.
    return parts.sources.length === given.length && given.every(form => parts.sources.includes(form))
      && parts.answers.length === expected.length && expected.every(form => parts.answers.includes(form));
  });
  return legacy || `mix:${given.join("+")}>${expected.join("+")}`;
}
export function isFlexible(direction?: Direction) { return !!direction?.startsWith("mix:"); }
export const directions: Direction[] = [...legacyDirections];
for (let mask = 1; mask < 1 << promptForms.length; mask++) {
  const sources = promptForms.filter((_, i) => mask & (1 << i));
  const options = availableAnswers(sources);
  for (let target = 1; target < 1 << options.length; target++) {
    const direction = makeDirection(sources, options.filter((_, i) => target & (1 << i)));
    if (direction && !directions.includes(direction)) directions.push(direction);
  }
}
export const directionLabels = Object.fromEntries(directions.map(direction => {
  const {sources, answers} = directionParts(direction);
  return [direction, sources.map(form => formLabels[form]).join(" + ") + " → " + answers.map(form => answerLabels[form]).join(" + ")];
})) as Record<Direction, string>;
export function isCombined(direction?: Direction) {
  if (!direction) return false;
  const { answers } = directionParts(direction);
  return answers.filter(answer => answer !== "tone" || !answers.includes("pinyin")).length > 1 || (isFlexible(direction) && answers.includes("tone") && answers.includes("pinyin"));
}
export function pinyinSpelling(value: string) {
  return normalizePinyin(value).replace(/[1-5]/g, "");
}
export function checkSpelling(input: string, word: Word): boolean {
  const actual = pinyinSpelling(input);
  return !!actual && acceptedWordPinyin(word).some(variant => pinyinSpelling(variant) === actual);
}
export function checkTones(input: string, word: Word, fromPinyin: boolean): boolean {
  const actual = fromPinyin ? normalizePinyin(input).replace(/[^1-5]/g, "") : input;
  return !!actual && acceptedWordPinyin(word).some(variant => normalizePinyin(variant).replace(/[^1-5]/g, "") === actual);
}
export function checkMeaning(input: string, word: Word): boolean {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("nl").replace(/\s+/g, " ");
  const answer = normalize(input);
  return !!answer && [word.meaningNl, ...word.meaningNl.split(/[;,]/)].some(value => normalize(value) === answer);
}
export const isDirection = (value: unknown): value is Direction => directions.includes(value as Direction);
export function directionSkill(direction: Direction): Skill { const {answers} = directionParts(direction); return answers.includes("zh") ? "writing" : answers.includes("pinyin") || answers.includes("tone") ? "pronunciation" : "meaning"; }
export function promptValue(word: Word, direction: Direction): string { const {sources} = directionParts(direction); return sources.includes("zh") ? word.hanzi : sources.includes("pinyin") ? word.pinyin : sources.includes("nl") ? word.meaningNl : ""; }
export function normalizePinyin(value: string): string {
 const marks: Record<string,string> = { "̄": "1", "́": "2", "̌": "3", "̀": "4" };
 const text = value.toLowerCase().replace(/u:/g,"ü").replace(/v/g,"ü").normalize("NFD");
 let plain = "";
 const toneAt = new Map<number,string>();
 for (const c of text) {
   if (c === "̈") plain = plain.slice(0,-1) + "ü";
   else if (marks[c]) toneAt.set(plain.length - 1, marks[c]);
   else plain += c;
 }
 // A final r belongs to the syllable unless it starts the next one (as in gèrén).
 const syllable = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|ian|uai|uan|uen|üe|üan|ün|ai|ei|ao|ou|an|en|ia|ie|iu|in|ua|uo|ui|un|ue|[aeiouü])(?:r(?![aeiouü]))?|[mn](?=[0-5\s'’·-]|$)/gy;
 let result = "", offset = 0;
 while (offset < plain.length) {
   if (/[\s'’·-]/.test(plain[offset])) { offset++; continue; }
   syllable.lastIndex = offset;
   const match = syllable.exec(plain);
   if (!match) return "";
   const end = syllable.lastIndex;
   const tones = [...toneAt].filter(([index]) => index >= offset && index < end).map(([,tone]) => tone);
   if (tones.length > 1) return "";
   let tone = tones[0] || "5";
   offset = end;
   if (/[0-5]/.test(plain[offset] || "!")) {
     const digit = plain[offset++] === "0" ? "5" : plain[offset - 1];
     if (tones.length && digit !== tone) return "";
     tone = digit;
   }
   result += match[0] + tone;
 }
 return result;
}

/** Display numeric pinyin with standard tone marks, without correcting spelling or tone. */
export function displayPinyinTones(value: string, reference?: string): string {
  if (!/[0-5]/.test(value)) return value;
  const normalized = normalizePinyin(value);
  if (!normalized) return value;
  const marks = ["", "\u0304", "\u0301", "\u030c", "\u0300", ""];
  const marked = [...normalized.matchAll(/([a-zü]+)([1-5])/g)].map(([, spelling, tone]) => {
    const mark = marks[Number(tone)];
    if (!mark) return spelling;
    let index = spelling.indexOf("a");
    if (index < 0) index = spelling.indexOf("e");
    if (index < 0 && spelling.includes("ou")) index = spelling.indexOf("o");
    if (index < 0) index = Math.max(...[..."aeiouü"].map(vowel => spelling.lastIndexOf(vowel)));
    if (index < 0) index = 0; // Syllabic m or n.
    return (spelling.slice(0,index + 1) + mark + spelling.slice(index + 1)).normalize("NFC");
  });
  // Keep the dictionary's word boundaries if only the tones differ. Otherwise
  // preserve the user's own separators rather than inventing new word breaks.
  const spelling = (text: string) => normalizePinyin(text).replace(/[1-5]/g, "");
  const template = reference && spelling(reference) === spelling(value) ? reference : value;
  let offset = 0;
  const formatted = template.split(/([\s'’·-]+)/).map(chunk => {
    if (!chunk || /^[\s'’·-]+$/.test(chunk)) return chunk;
    const count = (normalizePinyin(chunk).match(/[1-5]/g) || []).length;
    const part = marked.slice(offset, offset + count).join("");
    offset += count;
    return part;
  }).join("");
  return offset === marked.length ? formatted : value;
}

export function matchingPromptWords(word: Word, direction: Direction, stored: Word[]): Word[] {
 if (direction === "zh-tone") {
   const spelling = toneExerciseParts(word.pinyin).map(part => part.spelling).join(" ");
   return stored.filter(w => w.hanzi === word.hanzi && pinyinVariants(w.pinyin).some(variant => toneExerciseParts(variant).map(part => part.spelling).join(" ") === spelling));
 }
 const { sources, answers } = directionParts(direction);
 const key = (w: Word) => sources.map(source => source === "audio" ? normalizePinyin(w.pinyin.split("/")[0]) : source === "pinyin" ? (answers.includes("tone") ? pinyinSpelling(basePinyin(w.hanzi,w.pinyin)) : normalizePinyin(basePinyin(w.hanzi,w.pinyin))) : source === "zh" ? w.hanzi : w.meaningNl.trim().toLocaleLowerCase("nl")).join("\u0000");
 return stored.filter(w => key(w) === key(word));
}
export function toneExerciseParts(text: string): { spelling: string; tone: string }[] {
  // Use the same normalization as the ordinary pinyin exercise, preserving ü and syllable boundaries.
  for (const variant of text.split("/")) {
    const normalized = normalizePinyin(variant.trim());
    if (normalized) return [...normalized.matchAll(/([a-zü]+)([1-5])/g)].map(match => ({ spelling: match[1], tone: match[2] }));
  }
  return [];
}

/** Keep dictionary spelling and punctuation intact while colouring whole syllables. */
export function pinyinToneSegments(pinyin: string): { text: string; tone: number }[] {
  return pinyin.split(/([/\s'’·-]+)/u).flatMap(chunk => {
    const parts = toneExerciseParts(chunk);
    if (!parts.length) return [{ text: chunk, tone: 5 }];
    const segments: { text: string; tone: number }[] = [];
    let offset = 0;
    for (const part of parts) {
      const expected = part.spelling + part.tone;
      let end = offset;
      for (let i = offset + 1; i <= chunk.length; i++) {
        if (normalizePinyin(chunk.slice(offset, i)) === expected) end = i;
      }
      if (end === offset) return [{ text: chunk, tone: 5 }];
      segments.push({ text: chunk.slice(offset, end), tone: Number(part.tone) });
      offset = end;
    }
    return offset === chunk.length ? segments : [{ text: chunk, tone: 5 }];
  });
}

/** Map the base reading to characters, including punctuation and erhua within sentences. */
export function baseHanziTones(hanzi: string, pinyin: string): number[] | null {
  const characters = [...hanzi].filter(character => /[\u3400-\u9fff]/u.test(character));
  const parts = pronunciationForms(hanzi,pinyin.split("/")[0].trim()).baseParts.filter(part => part.tone >= 1 && part.tone <= 5);
  const tones: number[] = [];
  for (const part of parts) {
    if (tones.length >= characters.length) return null;
    tones.push(part.tone);
    const spelling = toneExerciseParts(part.text)[0]?.spelling;
    if (spelling && spelling !== "er" && spelling.endsWith("r") && /[儿兒]/u.test(characters[tones.length] || "")) {
      tones.push(part.tone);
    }
  }
  return tones.length === characters.length ? tones : null;
}
export function dailyHanziTones(hanzi: string, pinyin: string): number[] {
  return baseHanziTones(hanzi,pinyin) ?? [...hanzi].filter(character => /[\u3400-\u9fff]/u.test(character)).map(() => 5);
}

export function toneExerciseAnswer(parts: ReturnType<typeof toneExerciseParts>, selected: string): string {
  if (!parts.length || selected.length !== parts.length || !/^[1-5]+$/.test(selected)) return "";
  return parts.map((part,index) => part.spelling + selected[index]).join(" ");
}

function pinyinVariants(text: string): string[] {
  return text.split("/").map(variant => variant.trim()).filter(Boolean);
}

export function checkPinyinAnswer(input: string, word: Word, direction: Direction, stored: Word[]): boolean {
 const answer = normalizePinyin(input);
 return !!answer && matchingPromptWords(word,direction,stored).some(w => acceptedWordPinyin(w).some(variant => normalizePinyin(variant) === answer));
}

export function pinyinFeedback(input: string, expected: string[]): { expected: string; details: string[] } {
  const syllables = (text: string) => [...normalizePinyin(text).matchAll(/([a-zü]+)([1-5])/g)].map(match => ({ spelling: match[1], tone: match[2] }));
  const entered = syllables(input);
  // Prefer an alternative with matching spelling before explaining tone differences.
  const ranked = expected.flatMap(pinyinVariants).map(text => {
    const target = syllables(text);
    const score = Math.abs(target.length - entered.length) * 10
      + target.reduce((sum, part, index) => sum + (part.spelling !== entered[index]?.spelling ? 3 : part.tone !== entered[index]?.tone ? 1 : 0), 0);
    return { text, target, score };
  }).sort((a,b) => a.score - b.score);
  const best = ranked[0];
  if (!best) return { expected: "", details: ["Bekijk het juiste antwoord hieronder."] };
  if (!normalizePinyin(input)) return { expected: best.text, details: ["Je invoer is geen herkenbare pinyin. Vergelijk de spelling met het juiste antwoord."] };
  if (entered.length !== best.target.length) return { expected: best.text, details: [`Je antwoord heeft ${entered.length} lettergrepen; het juiste antwoord heeft er ${best.target.length}.`] };
  const toneName = (tone: string) => tone === "5" ? "neutrale toon" : `toon ${tone}`;
  const details: string[] = [];
  best.target.forEach((part,index) => {
    const actual = entered[index];
    if (actual.spelling !== part.spelling) details.push(`Lettergreep ${index + 1}: spelling ‘${actual.spelling}’ → ‘${part.spelling}’.`);
    if (actual.tone !== part.tone) details.push(`Lettergreep ${index + 1} (${part.spelling}): ${toneName(actual.tone)} → ${toneName(part.tone)}.`);
  });
  return { expected: best.text, details };
}

/** Basistonen and natural pronunciation are separate layers. Original data is retained. */
const neutralOverrides: Record<string, number> = {
  "上:shang":4,"下:xia":4,"爸:ba":4,"妈:ma":1,"哥:ge":1,"姐:jie":3,"弟:di":4,"妹:mei":4,
  "爷:ye":2,"奶:nai":3,"友:you":3,"候:hou":4,"子:zi":3,"个:ge":4,"東:dong":1,"西:xi":1,
  "服:fu":2,"息:xi":1,"欢:huan":1,"意:yi":4,"思:si":1,"白:bai":2,"气:qi":4,"生:sheng":1,
  "头:tou":2,"边:bian":1,"面:mian":4,"里:li":3,"巴:ba":1,"嘴:zui":3,"亮:liang":4,
  "净:jing":4,"楚:chu":3,"福:fu":2,"宜:yi":2,"实:shi":2,"识:shi":2,"道:dao":4,
  "谢:xie":4,"玩:wan":2,"害:hai":4,"烦:fan":2,"么:me":5,"們:men":5,"们:men":5,
};
let neutralIndex: Map<string, Set<number>> | undefined;
function neutralBase(char: string, spelling: string): number {
  // Grammatical particles are neutral in their own right; do not assign an unrelated reading.
  if ("的地得了吗呢吧啊呀嘛么麼着著过過们們罢罷啦喽囉".includes(char)) return 5;
  const key = char + ":" + spelling;
  if (neutralOverrides[key]) return neutralOverrides[key];
  if (!neutralIndex) {
    neutralIndex = new Map();
    for (const word of wordsData) {
      if ([...word.hanzi].length !== 1) continue;
      for (const variant of word.pinyin.split("/")) {
        const parts = toneExerciseParts(variant);
        if (parts.length !== 1 || parts[0].tone === "5") continue;
        const k = word.hanzi + ":" + parts[0].spelling;
        const options = neutralIndex.get(k) || new Set<number>();
        options.add(Number(parts[0].tone)); neutralIndex.set(k, options);
      }
    }
  }
  const options = neutralIndex.get(key);
  return options?.size === 1 ? [...options][0] : 5;
}
function parseSandhiChunk(chunk: string) {
  const segments = pinyinToneSegments(chunk);
  const parts = segments.map(segment => {
    const parsed = toneExerciseParts(segment.text);
    return parsed.length === 1 ? { ...segment, spelling: parsed[0].spelling, tone: Number(parsed[0].tone) } : null;
  });
  return parts.every(p => p !== null) ? parts.filter((p): p is NonNullable<typeof p> => p !== null) : [];
}
function formatSandhiPart(original: string, spelling: string, tone: number): string {
  const parsed = toneExerciseParts(original);
  if (parsed.length === 1 && Number(parsed[0].tone) === tone && !/[0-5]/.test(original)) return original;
  const marked = displayPinyinTones(spelling + tone);
  return original[0] === original[0]?.toUpperCase() ? marked[0]?.toUpperCase() + marked.slice(1) : marked;
}
const sandhiCache = new Map<string, SandhiForms>();
export function pronunciationForms(hanzi: string, pinyin: string): SandhiForms {
  const key = hanzi + "\u0000" + pinyin;
  const cached = sandhiCache.get(key);
  if (cached) return cached;
  const variants = pinyin.split(/(\s*\/\s*)/);
  const analyzed = variants.map((variant, index): SandhiForms => {
    const analysis = index % 2 === 0 ? analyzeSandhi(hanzi, variant, parseSandhiChunk, formatSandhiPart, neutralBase) : null;
    if (analysis) return analysis;
    const parts = [{text: variant, tone: 0, changed: false}];
    return {base:variant, spoken:variant, baseParts:parts, spokenParts:parts, changed:false, neutral:false, complex:false, unknownNeutral:false};
  });
  const result = {
    base: analyzed.map(a=>a.base).join(""), spoken: analyzed.map(a=>a.spoken).join(""),
    baseParts: analyzed.flatMap(a=>a.baseParts), spokenParts: analyzed.flatMap(a=>a.spokenParts),
    changed: analyzed.some(a=>a.changed), neutral: analyzed.some(a=>a.neutral),
    complex: analyzed.some(a=>a.complex), unknownNeutral: analyzed.some(a=>a.unknownNeutral),
  };
  if (sandhiCache.size > 20000) sandhiCache.clear();
  sandhiCache.set(key,result);
  return result;
}
export function basePinyin(hanzi: string, pinyin: string): string { return pronunciationForms(hanzi,pinyin).base; }
export function acceptedWordPinyin(word: Word): string[] {
  return [...new Set(pinyinVariants(word.pinyin).flatMap(variant => {
    const forms = pronunciationForms(word.hanzi, variant);
    return [variant, forms.base, forms.spoken];
  }))];
}
