import type { HskLevel, Word } from "../types";
import { displayWordHanzi } from "./scriptMode";
import { toneExerciseParts, pronunciationForms } from "./practiceDirections";

export type Reading = { character: string; spelling: string; tone: number };
export type SoundIndex = Map<string, Map<number, Map<string, Word[]>>>;
const han = (text: string) => [...text].filter(c=>/[\u3400-\u9fff]/u.test(c));
export function wordReadings(word: Word): Reading[] {
  const chars=han(displayWordHanzi(word));
  if(chars.length!==han(word.hanzi).length)return [];
  const found=new Map<string,Reading>();
  for(const variant of word.pinyin.split("/")){
    const raw=variant.trim().split(/[\s'’·,，.!?！？。；;：、-]+/u).filter(Boolean).map(chunk=>toneExerciseParts(chunk));
    if(raw.some(parts=>!parts.length))continue;
    const units=raw.flat();
    const base=pronunciationForms(word.hanzi,variant.trim()).baseParts.filter(p=>p.tone>=1&&p.tone<=5);
    let offset=0;
    const aligned: Reading[]=[];
    for(const [i,unit] of units.entries()){
      const character=chars[offset++];
      if(!character)break;
      const suffix=unit.spelling!=="er"&&unit.spelling.endsWith("r")&&/[儿兒]/u.test(chars[offset]||"");
      if(suffix)offset++;
      // Keep neutral syllables as listed. Normalize contextual 一/不 to their lexical tones.
      const tone=unit.tone==="5"?5:base.length===units.length?base[i].tone:Number(unit.tone);
      aligned.push({character,spelling:suffix?unit.spelling.slice(0,-1):unit.spelling,tone});
    }
    if(offset!==chars.length||aligned.length!==units.length)continue;
    for(const reading of aligned)found.set(reading.character+":"+reading.spelling+":"+reading.tone,reading);
  }
  return [...found.values()];
}
export function buildSoundIndex(words: Word[], levels: HskLevel[]): SoundIndex {
  const index: SoundIndex=new Map();
  for(const word of words){
    if(word.custom||!levels.includes(word.level))continue;
    for(const {character,spelling,tone} of wordReadings(word)){
      let tones=index.get(spelling);if(!tones){tones=new Map();index.set(spelling,tones);}
      let chars=tones.get(tone);if(!chars){chars=new Map();tones.set(tone,chars);}
      let list=chars.get(character);if(!list){list=[];chars.set(character,list);}
      if(!list.some(w=>w.id===word.id))list.push(word);
    }
  }
  return index;
}
export function normalizeSoundQuery(query:string){
  return query.toLowerCase().trim().replace(/u:|v/g,"ü").normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g,"").normalize("NFC").replace(/[0-5]/g,"");
}
export function initialFinal(spelling:string): [string,string] {
  const initial=spelling.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/)?.[0]||"";
  return [initial,spelling.slice(initial.length)];
}
export function relatedSounds(spelling:string,available:string[]){
  const [initial,final]=initialFinal(spelling);
  const pairs=[["z","c","s","zh","ch","sh"],["j","q","x"],["n","l"],["f","h"],["b","p"],["d","t"],["g","k"]];
  const similar=available.filter(s=>s!==spelling&&initialFinal(s)[1]===final&&pairs.some(p=>p.includes(initial)&&p.includes(initialFinal(s)[0])));
  return {similar,initial:available.filter(s=>s!==spelling&&initialFinal(s)[0]===initial&&!similar.includes(s)),final:available.filter(s=>s!==spelling&&initialFinal(s)[1]===final&&!similar.includes(s))};
}
