import type { HskLevel, Word } from "../types";
import { displayWordHanzi } from "./scriptMode";
import { toneExerciseParts, pronunciationForms } from "./practiceDirections";

export type Reading = { character: string; spelling: string; tone: number };
export type SoundIndex = Map<string, Map<number, Map<string, Word[]>>>;
const han = (text: string) => [...text].filter(c=>/[\u3400-\u9fff]/u.test(c));
// Lexical readings of reduced syllables not yet covered by the shared base-tone dictionary.
// Keep genuinely neutral readings (e.g. 匙 shi in 钥匙) rather than invent a tone.
const lexicalTones: Record<string,number> = {
  "系:xi":4,"诉:su":4,"情:qing":2,"睛:jing":1,"夫:fu":1,"方:fang":1,"朵:duo":3,"叔:shu":1,"李:li":3,
  "膊:bo":2,"娘:niang":2,"士:shi":4,"嗽:sou":4,"萄:tao":2,"戚:qi":1,"闹:nao":4,"务:wu":4,
  "量:liang":2,"傅:fu":4,"悉:xi":1,"话:hua":4,"星:xing":1,"晨:chen":2,"璃:li":2,"腐:fu":3,
  "伍:wu":3,"究:jiu":1,"袋:dai":4,"姥:lao":3,"婆:po":2,"食:shi":2,"瑰:gui":1,"乎:hu":1,
  "笼:long":2,"姑:gu":1,"矩:ju":3,"舅:jiu":4,"虎:hu":3,"形:xing":2,"父:fu":4,"数:shu":4,
  "娃:wa":2,"甥:sheng":1,"屈:qu":1,"妇:fu":4,"稼:jia":4,"物:wu":4,"酬:chou":2,"司:si":1,
  "袱:fu":2,"菇:gu":1,"执:zhi":2,"悠:you":1,"叭:ba":1,"篷:peng":2,"掌:zhang":3,"狸:li":2,
  "丹:dan":1,"筝:zheng":1,"蝇:ying":2,"敞:chang":3,"婿:xu":4,"剔:ti":1,"枉:wang":3,
  "叨:dao":1,"屉:ti":4,"忽:hu":1,"罕:han":3,"材:cai":2,"势:shi":4,"咕:gu":1,"嗦:suo":1,
  "瘩:da":2,"朗:lang":3,"猩:xing":1,"坊:fang":1,"搁:ge":1,"示:shi":4,"裳:shang":5,
  "唬:hu":3,"跷:qiao":1,"窿:long":2,"伯:bo":2,"索:suo":3,"帚:zhou":3,"赘:zhui":4,
  "唤:huan":4,"王:wang":2,"结:jie":2,"妆:zhuang":1,"荡:dang":4,"妒:du":4,"唆:suo":1
};
// Explicit boundaries where the general pinyin parser would greedily absorb a consonant.
const boundaries: Record<string,string> = {"姑娘":"gū niang","热闹":"rè nao","耽搁":"dān ge"};
export function wordReadingVariants(word: Word): Reading[][] {
  const chars=han(displayWordHanzi(word));
  const sourceChars=han(word.hanzi);
  if(chars.length!==sourceChars.length)return [];
  const found: Reading[][]=[];
  for(const variant of (boundaries[word.hanzi]??word.pinyin).split("/")){
    const raw=variant.trim().split(/[\s'’·,，.!?！？。；;：、-]+/u).filter(Boolean).map(chunk=>toneExerciseParts(chunk));
    if(raw.some(parts=>!parts.length))continue;
    const units=raw.flat();
    const base=pronunciationForms(word.hanzi,variant.trim()).baseParts.filter(p=>p.tone>=1&&p.tone<=5);
    let offset=0;
    const aligned: Reading[]=[];
    for(const [i,unit] of units.entries()){
      const sourceCharacter=sourceChars[offset];
      const character=chars[offset++];
      if(!character)break;
      const suffix=unit.spelling!=="er"&&unit.spelling.endsWith("r")&&/[儿兒]/u.test(chars[offset]||"");
      if(suffix)offset++;
      // Only lexical tones, never the reduced/spoken variant.
      const baseTone=base.length===units.length?base[i].tone:Number(unit.tone);
      const tone=unit.tone==="5"?(lexicalTones[sourceCharacter+":"+unit.spelling]??baseTone):baseTone;
      aligned.push({character,spelling:unit.spelling,tone});
    }
    if(offset===chars.length&&aligned.length===units.length&&aligned.length)found.push(aligned);
  }
  return found;
}
export function wordReadings(word: Word): Reading[] {
  const found=new Map<string,Reading>();
  for(const aligned of wordReadingVariants(word))for(const reading of aligned)
    found.set(reading.character+":"+reading.spelling+":"+reading.tone,reading);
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
