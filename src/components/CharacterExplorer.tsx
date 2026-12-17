import { useEffect, useMemo, useRef, useState } from "react";
import type { ProgressMap, Word } from "../types";
import { displayWordHanzi, type ScriptMode } from "../lib/scriptMode";
import rawComponents from "../data/characterComponents.json";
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
export function isKnown(word: Word, progress: ProgressMap) {
  const item = progress[word.id];
  return item?.meaning?.status === "known" && item?.pronunciation?.status === "known";
}
type View = { kind: "library" } | { kind: "word"; word: Word } | { kind: "character"; character: string };
type Index = { wordsByCharacter: Map<string, Word[]>; charactersByPart: Map<string, string[]> };
function buildIndex(words: Word[], progress: ProgressMap, knownOnly: boolean): Index {
  const wordsByCharacter = new Map<string, Word[]>();
  const charactersByPart = new Map<string, string[]>();
  for (const word of words) {
    if (knownOnly && !isKnown(word, progress)) continue;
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
function ColoredHanzi({word}: {word: Word}) {
  const tones = baseHanziTones(word.hanzi, word.pinyin);
  let i = 0;
  return <span className="explorer-colored-hanzi">{[...displayWordHanzi(word)].map((c,k)=>{ const tone = /[\u3400-\u9fff]/u.test(c) ? tones?.[i++] : undefined; return <span key={k} style={{color:tone ? "var(--tone-"+tone+")" : undefined}}>{c}</span>; })}</span>;
}
const viewLabel = (view: View) => view.kind === "library" ? "Bibliotheek" : view.kind === "word" ? displayWordHanzi(view.word) : view.character;
export default function CharacterExplorer({words, progress, scriptMode, initialWord, onClose}: {words: Word[]; progress: ProgressMap; scriptMode: ScriptMode; initialWord: Word | null; onClose: () => void}) {
  const [history, setHistory] = useState<View[]>(() => [initialWord ? {kind:"word",word:initialWord} : {kind:"library"}]);
  const [knownOnly, setKnownOnly] = useState(true);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(24);
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const view = history[history.length - 1];
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const index = useMemo(() => buildIndex(words,progress,knownOnly),[words,progress,knownOnly,scriptMode]);
  const allComponents = useMemo(() => {
    if (view.kind !== "library") return [];
    return [...index.charactersByPart.keys()].map(c=>({c,count:linkedCount(index,c)})).sort((a,b)=>b.count-a.count || a.c.localeCompare(b.c));
  },[index,view.kind]);
  function go(next: View) {
    setHistory(old=>[...old,next]);
    setLimit(24);
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  function jump(i: number) {
    setHistory(old=>old.slice(0,i+1));
    setLimit(24);
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  const openCharacter = (character: string) => go({kind:"character",character});
  const openWord = (word: Word) => go({kind:"word",word});
  const charClass = "explorer-glyph";
  const countText = (n: number) => n + (n === 1 ? " woord" : " woorden");
  const partTile = (c: string) => <button key={c} type="button" className="explorer-tile" onClick={()=>openCharacter(c)}><span className={charClass} lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}>{c}</span><small>{countText(linkedCount(index,c))}</small></button>;
  const wordRow = (word: Word) => <button type="button" key={word.id} className="explorer-word" onClick={()=>openWord(word)}><span className="explorer-word-hanzi" lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}><ColoredHanzi word={word}/></span><span className="explorer-word-info"><strong><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></strong><small>{word.meaningNl}</small></span>{!knownOnly && <span className="explorer-status" title={isKnown(word,progress)?"Gekend":"Nog niet gekend"} aria-label={isKnown(word,progress)?"Gekend":"Nog niet gekend"}>{isKnown(word,progress)?"✓":"○"}</span>}<ArrowIcon/></button>;
  function wordGroup(group: Word[]) {
    return <>{group.slice(0,3).map(wordRow)}{group.length>3 && <details className="explorer-more-words"><summary>+ {countText(group.length-3)}</summary>{group.slice(3).map(wordRow)}</details>}</>;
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
        <label className="explorer-filter"><input type="checkbox" checked={knownOnly} onChange={e=>{setKnownOnly(e.target.checked);setLimit(24);}}/><span>Alleen gekend</span></label>
      </div>
      <div className="explorer-body" ref={body}>
        {view.kind==="library" && <>
          <div className="explorer-section-heading"><h3>Mijn componenten</h3><small>{library.length}</small></div>
          <input className="explorer-search" type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(24);}} aria-label="Zoek component" placeholder="Zoek component, bv. 女"/>
          {library.length ? <div className="explorer-grid">{library.slice(0,limit).map(item=>partTile(item.c))}</div> : <p className="explorer-empty">{knownOnly?"Geen passende componenten in je gekende woorden. Zet de filter uit om ook andere woorden te zien.":"Geen componenten gevonden."}</p>}
          {library.length>limit&&<button type="button" className="button secondary-button explorer-load" onClick={()=>setLimit(n=>n+24)}>Meer tonen</button>}
        </>}
        {view.kind==="word" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi"><ColoredHanzi word={view.word}/></div><TonePinyin hanzi={view.word.hanzi} pinyin={view.word.pinyin}/><strong>{view.word.meaningNl}</strong></div>
          {glyphs(displayWordHanzi(view.word)).map(c=><section key={c} className="explorer-section">
            <button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><b>Zelfde karakter</b><small>{countText(index.wordsByCharacter.get(c)?.length||0)}</small></span><ArrowIcon/></button>
            {visualParts(c).length>0 ? <><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(c).map(partTile)}</div></> : <p className="explorer-empty">Geen verdere bruikbare opsplitsing.</p>}
          </section>)}
        </>}
        {view.kind==="character" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi">{definition ? <ColoredHanzi word={definition}/> : character}</div>{definition && <><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><strong>{definition.meaningNl}</strong></>}<small>{countText(linkedCount(index,character))} met dit teken of deze component</small></div>
          {visualParts(character).length>0 && <section className="explorer-section"><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(character).map(partTile)}</div></section>}
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Zelfde karakter</h3><small>{exact.length}</small></div>{exact.length ? wordGroup(exact):<p className="explorer-empty">Geen {knownOnly?"gekende ":""}woorden met dit karakter.</p>}</section>
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Bevat deze component</h3><small>{related.length} karakters</small></div>
            {related.length ? related.slice(0,limit).map(c=><div className="explorer-related" key={c}><button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><small>{countText(index.wordsByCharacter.get(c)?.length||0)}</small></span><ArrowIcon/></button>{wordGroup(index.wordsByCharacter.get(c)||[])}</div>) : <p className="explorer-empty">Geen andere {knownOnly?"gekende ":""}karakters met deze component.</p>}
            {related.length>limit&&<button type="button" className="button secondary-button explorer-load" onClick={()=>setLimit(n=>n+24)}>Meer tonen</button>}
          </section>
        </>}
        <p className="explorer-note">Visuele onderdelen, niet noodzakelijk dezelfde betekenis of uitspraak. <a href="/licenses/character-components.txt" target="_blank" rel="noreferrer">Bron</a></p>
      </div>
    </div>
  </dialog>;
}
