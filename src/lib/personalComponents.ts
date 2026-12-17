// Personal, device-local IDS data. Upstream files are never bundled or uploaded.
export type ComponentSource = "cjkvi" | "makeMeAHanzi" | "kept";
export type HistoricalRole = { type: string; semantic?: string; phonetic?: string };
export type PersonalComponents = {
  version: 1;
  components: Record<string, string>;
  sources: Record<string, ComponentSource>;
  etymology: Record<string, HistoricalRole>;
  importedAt: string;
};
type DictionaryEntry = { character: string; decomposition?: string; etymology?: HistoricalRole };
export const componentSources = {
  cjkvi: "https://raw.githubusercontent.com/cjkvi/cjkvi-ids/master/ids.txt",
  makeMeAHanzi: "https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt"
};
const part = (c: string) => /^[\u2e80-\u2eff\u31c0-\u31e5\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{323af}]$/u.test(c);
const arity = (c: string) => c === "⿲" || c === "⿳" ? 3 : c === "⿾" || c === "⿿" ? 1 : /^[\u2ff0-\u2fff\u31ef]$/u.test(c) ? 2 : 0;
export const isStructured = (s: string) => Boolean(s && arity([...s][0]));
export const componentLeaves = (s: string) => [...s].filter(part);
export function validIds(character: string, ids?: string): boolean {
  if (!ids || ids === character || /[？?\u2460-\u2473]/u.test(ids) || !isStructured(ids)) return false;
  const tokens = [...ids];
  let i = 0;
  function read(depth: number): boolean {
    if (depth > 64 || i >= tokens.length) return false;
    const c = tokens[i++];
    const n = arity(c);
    if (!n) return part(c) && c !== character;
    for (let j = 0; j < n; j++) if (!read(depth + 1)) return false;
    return true;
  }
  return read(0) && i === tokens.length;
}
export function mainlandVariants(variants: string[]): string[] {
  const values = variants.map(v => {
    const m = v.trim().match(/^(.*?)\[([A-Z]+)\]$/u);
    return m ? { ids: m[1], regions: m[2] } : { ids: v.trim(), regions: "" };
  });
  return [...values.filter(v => v.regions.includes("G")), ...values.filter(v => !v.regions)].map(v => v.ids);
}
export function buildPersonalComponents(current: Record<string, string>, cjkRaw: string, mmhRaw: string): PersonalComponents {
  const cjk = new Map<string, string[]>(), mmh = new Map<string, DictionaryEntry>();
  for (const line of cjkRaw.split(/\r?\n/u)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [, character, ...variants] = line.split("\t");
    if (character && variants.length) cjk.set(character, variants);
  }
  for (const line of mmhRaw.split(/\r?\n/u)) {
    if (!line.trim()) continue;
    const e = JSON.parse(line) as DictionaryEntry;
    if (e.character) mmh.set(e.character, e);
  }
  if (cjk.size < 1000 || mmh.size < 1000) throw new Error("Onvolledige bronbestanden.");
  const components: Record<string,string> = Object.create(null);
  const sources: Record<string,ComponentSource> = Object.create(null);
  const etymology: Record<string,HistoricalRole> = Object.create(null);
  function resolve(c: string, old?: string) {
    for (const ids of mainlandVariants(cjk.get(c) || [])) {
      if (validIds(c, ids)) { components[c] = ids; sources[c] = "cjkvi"; return; }
    }
    const ids = mmh.get(c)?.decomposition;
    if (ids && validIds(c, ids)) { components[c] = ids; sources[c] = "makeMeAHanzi"; return; }
    if (old !== undefined) { components[c] = old; sources[c] = "kept"; }
  }
  // Verified visual correction, retained even if an upstream decomposition differs.
  const overrides: Record<string,string> = { "身": "𨈑丿" };
  for (const [c, old] of Object.entries(current)) resolve(c, overrides[c] ?? old);
  for (const [c, ids] of Object.entries(overrides)) { components[c] = ids; sources[c] = "kept"; }
  const queue = Object.values(components).flatMap(componentLeaves);
  const visited = new Set(Object.keys(components));
  while (queue.length) {
    const c = queue.pop()!;
    if (visited.has(c)) continue;
    visited.add(c);
    resolve(c);
    if (components[c]) queue.push(...componentLeaves(components[c]));
  }
  // Reject cyclic decompositions while preserving the original safe data where possible.
  const state = new Map<string,number>(), stack: string[] = [], cyclic = new Set<string>();
  function visit(c: string) {
    state.set(c,1); stack.push(c);
    for (const p of new Set(componentLeaves(components[c] || ""))) {
      if (!components[p]) continue;
      if (state.get(p) === 1) for (const member of stack.slice(stack.indexOf(p))) cyclic.add(member);
      else if (!state.has(p)) visit(p);
    }
    stack.pop(); state.set(c,2);
  }
  for (const c of Object.keys(components)) if (!state.has(c)) visit(c);
  // Remove cyclic edges altogether, avoiding cycles even across legacy and new data.
  for (const c of cyclic) { delete components[c]; delete sources[c]; }
  for (const [c,e] of mmh) if (e.etymology?.type) {
    const {type,semantic,phonetic} = e.etymology;
    etymology[c] = {type, ...(semantic ? {semantic} : {}), ...(phonetic ? {phonetic} : {})};
  }
  return {version:1,components,sources,etymology,importedAt:new Date().toISOString()};
}
const dbName = "chinees-personal-ids-v1";
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open(dbName,1);
    req.onupgradeneeded = () => req.result.createObjectStore("data");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function readPersonalComponents(): Promise<PersonalComponents | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve,reject) => {
      const tx = db.transaction("data","readonly");
      const req = tx.objectStore("data").get("ids");
      req.onsuccess = () => resolve(req.result?.version === 1 ? req.result : null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch { return null; }
}
export async function savePersonalComponents(data: PersonalComponents): Promise<void> {
  const db = await openDb();
  return new Promise((resolve,reject) => {
    const tx = db.transaction("data","readwrite");
    tx.objectStore("data").put(data,"ids");
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function downloadPersonalComponents(current: Record<string,string>, signal?: AbortSignal): Promise<PersonalComponents> {
  const [cjk,mmh] = await Promise.all(Object.values(componentSources).map(async url => {
    const response = await fetch(url,{signal,cache:"no-cache",credentials:"omit"});
    if (!response.ok) throw new Error("Bronbestand niet bereikbaar ("+response.status+").");
    return response.text();
  }));
  return buildPersonalComponents(current,cjk,mmh);
}
