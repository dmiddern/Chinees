import type { Word } from "../types";
import type { LearningSession } from "./learningSession";
import { acceptedWordPinyin, basePinyin, checkMeaning, directionParts, normalizePinyin } from "./practiceDirections";
import { toSimplified } from "./scriptMode";

export type SoundKind = "same" | "tone" | "initial" | "final";
export const soundLabels: Record<SoundKind,string> = {same:"Identiek",tone:"Tonen",initial:"Beginklank",final:"Eindklank"};
type Part = { spelling: string; tone: string };
export type SoundWord = {word:Word; readings:Part[][]; family:string; audio:Set<string>};
export type SoundPair = {a:number;b:number;kind:SoundKind;distance:number};
export type Confusion = {a:number;b:number;errors:number;correct:number;last:number};
export type SoundHistory = {pairs:Record<string,Confusion>;seen:string[]};
const KEY = "chinees.sound-history.v1";
export const pairKey = (a:number,b:number) => [a,b].sort((x,y)=>x-y).join(":");
export const shuffle = <T,>(items:T[]):T[] => {
  const copy = [...items];
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
};
function reading(text:string):Part[] {
  return [...normalizePinyin(text).matchAll(/([a-zü]+)([1-5])/g)].map(([,spelling,tone])=>({spelling,tone}));
}
const familyOf = (parts:Part[]) => parts.map(p=>p.spelling).join(" ");
export function soundWords(words:Word[]):SoundWord[] {
  return words.flatMap(word=>{
    const readings=basePinyin(word.hanzi,word.pinyin).split("/").map(reading).filter(p=>p.length);
    return readings.length?[{word,readings,family:familyOf(readings[0]),audio:new Set(acceptedWordPinyin(word).map(normalizePinyin).filter(Boolean))}]:[];
  });
}
const initial = (s:string) => s.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/)?.[0] || "";
const initialGroups = [["z","zh"],["c","ch"],["s","sh"],["z","c","s"],["zh","ch","sh","r"],["j","q","x"],["l","n"],["b","p"],["d","t"],["g","k"]];
const finalGroups = [["an","ang"],["en","eng"],["in","ing"],["ian","iang"],["uan","uang"],["uen","ueng"],["un","ong"],["ai","ei"],["u","ü"]];
function closeInitial(a:string,b:string) {
  return initialGroups.some(g=>g.includes(a)&&g.includes(b));
}
function closeFinal(a:string,b:string) {
  return finalGroups.some(g=>g.includes(a)&&g.includes(b));
}
export function compareSounds(a:SoundWord,b:SoundWord):SoundPair|null {
  if(a.word.id===b.word.id || toSimplified(a.word.hanzi)===toSimplified(b.word.hanzi))return null;
  let best:SoundPair|null=null;
  for(const x of a.readings)for(const y of b.readings){
    if(x.length!==y.length)continue;
    const differences=x.map((p,i)=>p.spelling===y[i].spelling?null:i).filter((i):i is number=>i!==null);
    const tones=x.reduce((n,p,i)=>n+Number(p.tone!==y[i].tone),0);
    let kind:SoundKind, distance:number;
    if(!differences.length){kind=tones?"tone":"same";distance=tones?1+tones/10:0;}
    else if(differences.length===1){
      const i=differences[0], s=x[i].spelling,t=y[i].spelling, si=initial(s),ti=initial(t),sf=s.slice(si.length),tf=t.slice(ti.length);
      if(sf===tf&&closeInitial(si,ti)){kind="initial";distance=2+tones/10;}
      else if(si===ti&&closeFinal(sf,tf)){kind="final";distance=2+tones/10;}
      else continue;
    }else continue;
    if(!best||distance<best.distance)best={a:a.word.id,b:b.word.id,kind,distance};
  }
  return best;
}
export function canHearApart(a:SoundWord,b:SoundWord) {
  return ![...a.audio].some(p=>b.audio.has(p));
}
export function loadSoundHistory():SoundHistory {
  try{const h=JSON.parse(localStorage.getItem(KEY)||"null");if(h&&h.pairs&&Array.isArray(h.seen))return h;}catch{}
  return {pairs:{},seen:[]};
}
export function saveSoundHistory(history:SoundHistory) {
  try{localStorage.setItem(KEY,JSON.stringify(history));}catch{}
}
export function recordSoundPair(history:SoundHistory,a:number,b:number,correct:boolean):SoundHistory {
  const key=pairKey(a,b),old=history.pairs[key];
  if(correct&&!old)return history;
  return {...history,pairs:{...history.pairs,[key]:{a,b,errors:(old?.errors||0)+Number(!correct),correct:(old?.correct||0)+Number(correct),last:Date.now()}}};
}
export function pinyinMatches(input:string,word:SoundWord) {
  const value=normalizePinyin(input);
  return !!value&&word.audio.has(value);
}
export function hanziMatches(input:string,word:Word) {
  return toSimplified(input.trim().replace(/\s/g,""))===toSimplified(word.hanzi);
}
export function rankedNeighbors(target:SoundWord,pool:SoundWord[],kinds:SoundKind[],history:SoundHistory) {
  return pool.flatMap(other=>{
    const pair=compareSounds(target,other);
    return pair&&kinds.includes(pair.kind)?[{other,pair}]:[];
  }).sort((x,y)=>{
    const priority=(p:SoundPair)=>{const h=history.pairs[pairKey(p.a,p.b)];return p.distance-Math.min(2,Math.max(0,(h?.errors||0)-(h?.correct||0))*.25);};
    return priority(x.pair)-priority(y.pair);
  });
}
/** Only record an actual, uniquely identifiable alternative; never guess from a blank or partial answer. */
export function ingestSoundMistakes(session:LearningSession|null,words:Word[]) {
  if(!session?.results)return;
  let h=loadSoundHistory();
  let changed=false;
  const seen=new Set(h.seen);
  const pool=soundWords(words);
  for(const [index,result] of Object.entries(session.results)){
    const key=(session.id||session.date)+":"+index+":"+result.direction+":"+result.wordId;
    if(seen.has(key)||result.correct||result.reason==="revealed"||result.reason==="skipped")continue;
    seen.add(key);changed=true;
    const target=pool.find(w=>w.word.id===result.wordId);
    if(!target)continue;
    const forms=directionParts(result.direction).answers;
    const value=(result.input||"").trim(),meaning=(result.meaning||(!forms.includes("pinyin")&&!forms.includes("zh")?value:"")).trim();
    const matches=pool.filter(w=>w.word.id!==target.word.id&&compareSounds(target,w)&&(
      (forms.includes("nl")&&!!meaning&&!checkMeaning(meaning,target.word)&&checkMeaning(meaning,w.word))||
      (forms.includes("pinyin")&&!!value&&!pinyinMatches(value,target)&&pinyinMatches(value,w))||
      (forms.includes("zh")&&!!value&&!hanziMatches(value,target.word)&&hanziMatches(value,w.word))
    ));
    if(matches.length===1)h=recordSoundPair(h,target.word.id,matches[0].word.id,false);
  }
  if(changed)saveSoundHistory({...h,seen:[...seen].slice(-1500)});
}
