import * as OpenCC from "../generated/opencc/full.js";
const s2t = OpenCC.Converter({from:"cn",to:"t"});
const t2s = OpenCC.Converter({from:"t",to:"cn"});
const hasHanzi = /[\u3400-\u9fff]/u;
const traditionalCache = new Map(), simplifiedCache = new Map();
function cachedConvert(text, converter, cache) {
  if (!hasHanzi.test(text)) return text;
  if (cache.has(text)) return cache.get(text);
  const converted = converter(text);
  if(cache.size < 30000) cache.set(text,converted);
  return converted;
}
export function toTraditional(text){return cachedConvert(text,s2t,traditionalCache);}
export function toSimplified(text){return cachedConvert(text,t2s,simplifiedCache);}
// OpenCC has phrase dictionaries, but individual polysemous words in a learner's
// dictionary sometimes need their reading or meaning to choose the right form.
export function traditionalWord(word){
  const h=word.hanzi, p=(word.pinyin||"").toLowerCase(), m=(word.meaningNl||"").toLowerCase();
  if(h==="只") return /zhī|zhi1/.test(p)&&!/zhǐ|zhi3/.test(p) || /maatwoord|telwoord/.test(m)&&!/alleen|slechts/.test(m) ? "隻" : "只";
  if(h==="发") return /fà|fa4/.test(p)&&!/fā|fa1/.test(p) || /haar/.test(m)&&!/sturen|uitgeven/.test(m) ? "髮" : "發";
  if(h==="后") return /koningin|keizerin/.test(m)&&!/achter|na /.test(m) ? "后" : "後";
  if(h==="干") return /gàn|gan4/.test(p) ? "幹" : /droog|drogen/.test(m) ? "乾" : "干";
  if(h==="面") return /noedel|meel|bloem/.test(m)&&!/vlak|gezicht|zijde/.test(m) ? "麵" : "面";
  if(h==="系") return /jì|ji4/.test(p) ? "繫" : /systeem|afdeling|faculteit/.test(m) ? "系" : toTraditional(h);
  if(h==="钟") return /klok|uur|tijd|minuut|bel/.test(m) ? "鐘" : toTraditional(h);
  return toTraditional(h);
}
