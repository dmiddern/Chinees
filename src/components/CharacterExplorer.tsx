import { useEffect, useMemo, useRef, useState } from "react";
import type { HskLevel, Word } from "../types";
import { displayWordHanzi, type ScriptMode } from "../lib/scriptMode";
import rawComponents from "./characterComponents.json";
import TonePinyin from "./TonePinyin";
import { baseHanziTones } from "../lib/practiceDirections";
import "./CharacterExplorer.css";

const components = rawComponents as Record<string, string>;
const han = (s: string) => /^[\u2e80-\u2eff\u3400-\u9fff\u{20000}-\u{2ffff}]$/u.test(s);
const glyphs = (s: string) => [...new Set([...s].filter(han))];
// Stop at common standalone components instead of exposing arbitrary stroke shapes.
const atomic = new Set([..."女子口囗人亻水氵火灬木土士日月山田目耳手扌心忄言讠足辶艹宀冫亠刂刀力儿又寸大小工弓巾广门門马馬鱼魚鸟鳥虫米禾竹贝貝金钅雨石王玉车車牛牜羊犭犬衣衤示礻糸纟食饣阝彳攵夂夕父母文方斤气气白黑赤青立止正一二三十川中"]);
export function visualParts(character: string): string[] {
  return atomic.has(character) ? [] : glyphs(components[character] || "").filter(c => c !== character);
}
export function inExplorerScope(word: Word, levels: HskLevel[]) {
  return !word.custom && levels.includes(word.level);
}
type View = { kind: "library" } | { kind: "word"; word: Word } | { kind: "character"; character: string };
type Index = { wordsByCharacter: Map<string, Word[]>; charactersByPart: Map<string, string[]> };
function buildIndex(words: Word[], levels: HskLevel[]): Index {
  const wordsByCharacter = new Map<string, Word[]>();
  const charactersByPart = new Map<string, string[]>();
  for (const word of words) {
    if (!inExplorerScope(word, levels)) continue;
    for (const c of glyphs(displayWordHanzi(word))) {
      const row = wordsByCharacter.get(c);
      if (row) row.push(word);
      else wordsByCharacter.set(c, [word]);
    }
  }
  for (const c of wordsByCharacter.keys()) {
    for (const part of visualParts(c)) {
      const row = charactersByPart.get(part);
      if (row) row.push(c);
      else charactersByPart.set(part, [c]);
    }
  }
  return { wordsByCharacter, charactersByPart };
}
function linkedCount(index: Index, part: string) {
  const ids = new Set<number>();
  for (const c of [part, ...(index.charactersByPart.get(part) || [])]) {
    for (const word of index.wordsByCharacter.get(c) || []) ids.add(word.id);
  }
  return ids.size;
}
export function ExplorerIcon({size = 22}: {size?: number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="6" rx="1.4"/><path d="M12 9v4M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="5" rx="1.4"/><rect x="16" y="16" width="6" height="5" rx="1.4"/></svg>;
}
function ArrowIcon({back=false}: {back?: boolean}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={back?"m15 6-6 6 6 6":"m9 6 6 6-6 6"}/></svg>;
}
function CloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>;
}
export function ColoredHanzi({word}: {word: Word}) {
  const tones = baseHanziTones(word.hanzi, word.pinyin);
  let i = 0;
  return <span className="explorer-colored-hanzi">{[...displayWordHanzi(word)].map((c,k)=>{ const tone = /[\u3400-\u9fff]/u.test(c) ? tones?.[i++] : undefined; return <span key={k} style={{color:tone ? "var(--tone-"+tone+")" : undefined}}>{c}</span>; })}</span>;
}
const viewLabel = (view: View) => view.kind === "library" ? "Bibliotheek" : view.kind === "word" ? displayWordHanzi(view.word) : view.character;
export default function CharacterExplorer({words, levels, scriptMode, initialWord, initialCharacter, onSound, soundIcon, onClose}: {words: Word[]; levels: HskLevel[]; scriptMode: ScriptMode; initialWord: Word | null; initialCharacter?: string; onSound: (word: Word | null, character?: string) => void; soundIcon: React.ReactNode; onClose: () => void}) {
  const [history, setHistory] = useState<View[]>(() => [initialCharacter ? {kind:"character",character:initialCharacter} : initialWord ? {kind:"word",word:initialWord} : {kind:"library"}]);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const view = history[history.length - 1];
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const index = useMemo(() => buildIndex(words,levels),[words,levels,scriptMode]);
  const allComponents = useMemo(() => {
    if (view.kind !== "library") return [];
    return [...index.charactersByPart.keys()].map(c=>({c,count:linkedCount(index,c)})).sort((a,b)=>b.count-a.count || a.c.localeCompare(b.c));
  },[index,view.kind]);
  function go(next: View) {
    setHistory(old=>[...old,next]);
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  function jump(i: number) {
    setHistory(old=>old.slice(0,i+1));
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  const openCharacter = (character: string) => go({kind:"character",character});
  const openWord = (word: Word) => go({kind:"word",word});
  const charClass = "explorer-glyph";
  const countText = (n: number) => n + (n === 1 ? " woord" : " woorden");
  const partTile = (c: string) => <button key={c} type="button" className="explorer-tile" onClick={()=>openCharacter(c)}><span className={charClass} lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}>{c}</span><small>{countText(linkedCount(index,c))}</small></button>;
  const wordRow = (word: Word) => <button type="button" key={word.id} className="explorer-word" onClick={()=>openWord(word)}><span className="explorer-word-hanzi" lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}><ColoredHanzi word={word}/></span><span className="explorer-word-info"><strong><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></strong><small>{word.meaningNl}</small></span><span className="explorer-status">HSK {word.level}</span><ArrowIcon/></button>;
  function wordGroup(group: Word[]) {
    return group.map(wordRow);
  }
  const sortedLevels = [...levels].sort((a,b)=>Number(a === "7-9" ? 7 : a)-Number(b === "7-9" ? 7 : b));
  function levelGroups(group: Word[], character: string) {
    return sortedLevels.map(level=>{
      const items = group.filter(word=>word.level===level);
      return items.length ? <details key={character+":"+level} className="explorer-level-group" open><summary><strong>HSK {level}</strong><small>{countText(items.length)}</small></summary>{wordGroup(items)}</details> : null;
    });
  }
  const library = allComponents.filter(item=>!query.trim() || item.c.includes(query.trim()));
  const character = view.kind === "character" ? view.character : "";
  const related = character ? (index.charactersByPart.get(character)||[]).filter(c=>c!==character).sort((a,b)=>(index.wordsByCharacter.get(b)?.length||0)-(index.wordsByCharacter.get(a)?.length||0)||a.localeCompare(b)) : [];
  const exact = character ? index.wordsByCharacter.get(character)||[] : [];
  const definition = exact.find(w=>displayWordHanzi(w)===character);
  return <dialog ref={dialog} className="character-explorer" aria-labelledby="character-explorer-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="explorer-inner">
      <header className="explorer-header">
        <button type="button" className="words-icon-button" aria-label="Terug" title="Terug" disabled={history.length===1} onClick={()=>jump(history.length-2)}><ArrowIcon back/></button>
        <h2 id="character-explorer-title"><ExplorerIcon size={20}/>Karakterverkenner</h2>
        <button type="button" className="words-icon-button" aria-label="Sluiten" title="Sluiten" onClick={onClose}><CloseIcon/></button>
      </header>
      <div className="explorer-toolbar">
        <nav className="explorer-trail" aria-label="Navigatiepad">{history.map((item,i)=><span key={i}>{i>0&&<ArrowIcon/>}<button type="button" disabled={i===history.length-1} aria-current={i===history.length-1?"page":undefined} onClick={()=>jump(i)}>{viewLabel(item)}</button></span>)}</nav>
        <span className="explorer-filter" title="Aanpassen via Instellingen > Karakterverkenner">HSK {levels.join(" · ")}</span>
      </div>
      <div className="explorer-body" ref={body}>
        {view.kind==="library" && <>
          <div className="explorer-section-heading"><h3>Mijn componenten</h3><small>{library.length}</small></div>
          <input className="explorer-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Zoek component" placeholder="Zoek component, bv. 女"/>
          {library.length ? <div className="explorer-grid">{library.map(item=>partTile(item.c))}</div> : <p className="explorer-empty">Geen componenten gevonden binnen de geselecteerde HSK-niveaus.</p>}
        </>}
        {view.kind==="word" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi"><ColoredHanzi word={view.word}/></div><TonePinyin hanzi={view.word.hanzi} pinyin={view.word.pinyin}/><strong>{view.word.meaningNl}</strong><button type="button" className="explorer-cross-button" onClick={()=>onSound(view.word)}>{soundIcon}Klankverkenner</button></div>
          {glyphs(displayWordHanzi(view.word)).map(c=><section key={c} className="explorer-section">
            <button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><b>Zelfde karakter</b><small>{countText(index.wordsByCharacter.get(c)?.length||0)}</small></span><ArrowIcon/></button>
            {visualParts(c).length>0 ? <><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(c).map(partTile)}</div></> : <p className="explorer-empty">Geen verdere bruikbare opsplitsing.</p>}
          </section>)}
        </>}
        {view.kind==="character" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi">{definition ? <ColoredHanzi word={definition}/> : character}</div>{definition && <><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><strong>{definition.meaningNl}</strong></>}<small>{countText(linkedCount(index,character))} met dit teken of deze component</small><button type="button" className="explorer-cross-button" onClick={()=>onSound(null,character)}>{soundIcon}Klankverkenner</button></div>
          {visualParts(character).length>0 && <section className="explorer-section"><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(character).map(partTile)}</div></section>}
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Zelfde karakter</h3><small>{exact.length}</small></div>{exact.length ? levelGroups(exact,character):<p className="explorer-empty">Geen woorden met dit karakter binnen de geselecteerde HSK-niveaus.</p>}</section>
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Bevat deze component</h3><small>{related.length} karakters</small></div>
            {related.length ? sortedLevels.map(level=>{
              const groups = related.map(c=>({c,items:(index.wordsByCharacter.get(c)||[]).filter(word=>word.level===level)})).filter(group=>group.items.length);
              const total = new Set(groups.flatMap(group=>group.items.map(word=>word.id))).size;
              return groups.length ? <details key={character+":related:"+level} className="explorer-level-group" open>
                <summary><strong>HSK {level}</strong><small>{countText(total)}</small></summary>
                {groups.map(({c,items})=><div className="explorer-related" key={c}><button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><small>{countText(items.length)}</small></span><ArrowIcon/></button>{wordGroup(items)}</div>)}
              </details> : null;
            }) : <p className="explorer-empty">Geen andere karakters met deze component binnen de geselecteerde HSK-niveaus.</p>}
          </section>
        </>}
      </div>
    </div>
  </dialog>;
}
