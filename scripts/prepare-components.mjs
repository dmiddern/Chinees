import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

// Local, explicit migration. No network downloads or automatic production build.
// Review the upstream GPLv2 / LGPLv3+ terms before distributing generated data.
function parseIds(character, ids) {
  if(typeof ids!=="string"||!ids||ids===character||/[？?\u2460-\u2473]/u.test(ids))return null;
  const tokens=[...ids];
  const arity=c=>c==="⿲"||c==="⿳"?3:c==="⿾"||c==="⿿"?1:/^[\u2ff0-\u2fff\u31ef]$/u.test(c)?2:0;
  const isPart=c=>/^[\u2e80-\u2eff\u31c0-\u31e5\u3400-\u9fff\u{20000}-\u{323af}]$/u.test(c);
  if(!arity(tokens[0]))return null;
  let i=0;const parts=[];
  function read(depth){
    if(depth>64||i>=tokens.length)return false;
    const c=tokens[i++];const n=arity(c);
    if(n){for(let j=0;j<n;j++)if(!read(depth+1))return false;return true;}
    if(!isPart(c)||c===character)return false;
    parts.push(c);return true;
  }
  return read(0)&&i===tokens.length&&parts.length?parts:null;
}
function mainlandVariants(variants){
  const parsed=variants.map(v=>{const m=v.trim().match(/^(.*?)\[([A-Z]+)\]$/u);return m?{ids:m[1],regions:m[2]}:{ids:v.trim(),regions:""};});
  return [...parsed.filter(v=>v.regions.includes("G")),...parsed.filter(v=>!v.regions)].map(v=>v.ids);
}
function legacyParts(value){
  return [...(value||"")].filter(c=>/^[\u2e80-\u2eff\u31c0-\u31e5\u3400-\u9fff\u{20000}-\u{323af}]$/u.test(c));
}
function findCycles(result){
  const state=new Map(),stack=[],cycles=[];
  function visit(c){
    state.set(c,1);stack.push(c);
    for(const p of new Set(legacyParts(result[c]))){
      if(!Object.hasOwn(result,p))continue;
      if(state.get(p)===1)cycles.push(stack.slice(stack.indexOf(p)).concat(p).join(" → "));
      else if(!state.has(p))visit(p);
    }
    stack.pop();state.set(c,2);
  }
  for(const c of Object.keys(result))if(!state.has(c))visit(c);
  return cycles;
}

const root = process.cwd();
const write = process.argv.includes("--write");
if (write && (process.argv.includes("--check") || !process.argv.includes("--acknowledge-licenses"))) {
  throw new Error("Write requires --write --acknowledge-licenses, without --check.");
}
const dir = path.join(root, "scripts/data/ids");
const componentDir = path.join(root, "src/components");
const componentsFile = path.join(componentDir, "characterComponents.json");
const mmhFile = path.join(dir, "makemeahanzi-dictionary.txt");
const cjkFile = path.join(dir, "cjkvi-ids.txt");
const [currentRaw, mmhRaw, cjkRaw] = await Promise.all(
  [componentsFile, mmhFile, cjkFile].map(file => fs.readFile(file, "utf8"))
);
const current = JSON.parse(currentRaw);
const mmh = new Map(), cjkvi = new Map();
for (const line of mmhRaw.split(/\r?\n/u)) {
  if (!line.trim()) continue;
  const entry = JSON.parse(line);
  if (entry.character) mmh.set(entry.character, entry);
}
for (const line of cjkRaw.split(/\r?\n/u)) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [, character, ...variants] = line.split("\t");
  if (character && variants.length) cjkvi.set(character, variants.filter(v => v.trim()));
}
const result = Object.create(null), provenance = Object.create(null), etymology = Object.create(null);
const stats = {cjkvi:0, makeMeAHanzi:0, kept:0, added:0, changed:0};
function resolve(character, old) {
  for (const ids of mainlandVariants(cjkvi.get(character) || [])) {
    const parts = parseIds(character, ids);
    if (parts) return {ids, parts, source:"cjkvi"};
  }
  const ids = mmh.get(character)?.decomposition;
  const parts = parseIds(character, ids);
  if (parts) return {ids, parts, source:"makeMeAHanzi"};
  if (old !== undefined) return {ids:old, parts:legacyParts(old), source:"kept"};
  return null;
}
function save(character, item) {
  result[character] = item.ids;
  provenance[character] = {source:item.source, parts:item.parts};
  const e = mmh.get(character)?.etymology;
  if (e?.type) {
    // Historical roles, not necessarily visible in the simplified form. Never use hint.
    etymology[character] = {type:e.type, ...(e.semantic ? {semantic:e.semantic} : {}), ...(e.phonetic ? {phonetic:e.phonetic} : {})};
  }
}
for (const [character, old] of Object.entries(current)) {
  const item = resolve(character, old);
  save(character, item);
  stats[item.source]++;
  if (item.parts.join("") !== legacyParts(old).join("")) stats.changed++;
}
const queue = Object.values(provenance).flatMap(x => x.parts);
const inspected = new Set(Object.keys(result));
while (queue.length) {
  const part = queue.pop();
  if (inspected.has(part)) continue;
  inspected.add(part);
  const item = resolve(part, undefined);
  if (!item) continue;
  save(part, item);
  stats.added++;
  queue.push(...item.parts);
}
const cycles = findCycles(result);
const hash = text => createHash("sha256").update(text).digest("hex");
console.log(JSON.stringify({original:Object.keys(current).length, ...stats, total:Object.keys(result).length, etymology:Object.keys(etymology).length, cycles:cycles.length, cycleExamples:cycles.slice(0,20)}, null, 2));
for (const c of "林森品晶众双太本旧白身寒𡨄场总贵弟眉") console.log(c, current[c] ?? "-", "→", result[c] ?? "-", provenance[c]?.source);
if (cycles.length) throw new Error("Circular component references; review before migration.");
if (!write) {
  console.log("Dry run: no files written.");
} else {
  const output = {
    "characterComponents.json":result,
    "characterComponentSources.json":{
      sources:{
        cjkvi:{url:"https://github.com/cjkvi/cjkvi-ids/blob/master/ids.txt",sha256:hash(cjkRaw),license:"GPLv2; see upstream README"},
        makeMeAHanzi:{url:"https://github.com/skishore/makemeahanzi/blob/master/dictionary.txt",sha256:hash(mmhRaw),license:"LGPL-3.0-or-later; see upstream COPYING"},
        kept:{description:"Existing visual data; provenance not established by this migration"}
      },
      characters:provenance
    },
    "characterEtymology.json":etymology
  };
  for (const [name, data] of Object.entries(output)) await fs.writeFile(path.join(componentDir,name), JSON.stringify(data));
  console.log("Generated three files. Review changes and include upstream license notices and source obligations before distribution.");
}
