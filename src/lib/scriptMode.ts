import { toTraditional,toSimplified,traditionalWord } from "./scriptCore.mjs";
export {toTraditional,toSimplified,traditionalWord};
export type ScriptMode="simplified"|"traditional";
type ScriptWord={hanzi:string;pinyin?:string;meaningNl?:string;custom?:boolean};
let active:ScriptMode="simplified";
try { active=JSON.parse(localStorage.getItem("chinees.settings.v1")||"{}").scriptMode==="traditional"?"traditional":"simplified"; } catch {}
export function setScriptMode(value:ScriptMode){active=value;}
export function getScriptMode(){return active;}
export function scriptLang(){return active==="traditional"?"zh-Hant":"zh-Hans";}
export function displayHanzi(text:string){return active==="traditional"?toTraditional(text):text;}
export function displayWordHanzi(word:ScriptWord){return active==="traditional"?traditionalWord(word):word.custom?toSimplified(word.hanzi):word.hanzi;}
