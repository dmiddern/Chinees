import type { Direction, Skill, Word } from "../types";
export const formLabels = { nl: "NL", zh: "汉字", pinyin: "拼音" } as const;
export const directions: Direction[] = ["zh-nl", "nl-zh", "zh-pinyin", "pinyin-zh", "nl-pinyin", "pinyin-nl", "nl-pinyin-zh", "zh-nl-pinyin", "pinyin-nl-zh", "zh-tone"];
export const directionLabels: Record<Direction, string> = {
  "zh-nl": "汉字 → NL", "nl-zh": "NL → 汉字",
  "zh-pinyin": "汉字 → 拼音", "pinyin-zh": "拼音 → 汉字",
  "nl-pinyin": "NL → 拼音", "pinyin-nl": "拼音 → NL",
  "nl-pinyin-zh": "NL → 拼音 + 汉字", "zh-nl-pinyin": "汉字 → NL + 拼音",
  "pinyin-nl-zh": "拼音 → NL + 汉字",
  "zh-tone": "汉字 + 拼音 → Toon",
};

export function isCombined(direction?: Direction) {
  return direction?.split("-").length === 3;
}

export function checkMeaning(input: string, word: Word): boolean {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("nl").replace(/\s+/g, " ");
  const answer = normalize(input);
  return !!answer && [word.meaningNl, ...word.meaningNl.split(/[;,]/)].some(value => normalize(value) === answer);
}
export const isDirection = (value: unknown): value is Direction => directions.includes(value as Direction);
export function directionSkill(direction: Direction): Skill { return direction === "zh-tone" || direction.endsWith("pinyin") ? "pronunciation" : direction.endsWith("zh") ? "writing" : "meaning"; }
export function promptValue(word: Word, direction: Direction): string { return direction.startsWith("zh-") ? word.hanzi : direction.startsWith("pinyin-") ? word.pinyin : word.meaningNl; }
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
 const key = (w: Word) => direction.startsWith("pinyin-") ? normalizePinyin(w.pinyin) : promptValue(w,direction).trim().toLocaleLowerCase("nl");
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

export function dailyHanziTones(hanzi: string, pinyin: string): number[] {
  const characters = [...hanzi].filter(character => /[\u3400-\u9fff]/u.test(character));
  const parts = toneExerciseParts(pinyin);
  const tones = parts.map(part => Number(part.tone));
  if (characters.length === tones.length) return tones;
  // 儿 can be a written suffix rather than a separate pronounced syllable.
  if (characters.length === tones.length + 1 && /[儿兒]/u.test(characters.at(-1) || "") &&
      parts.at(-1)?.spelling.endsWith("r")) return [...tones, tones.at(-1)!];
  return characters.map(() => 5);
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
 return !!answer && matchingPromptWords(word,direction,stored).some(w => pinyinVariants(w.pinyin).some(variant => normalizePinyin(variant) === answer));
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
