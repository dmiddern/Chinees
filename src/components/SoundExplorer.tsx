import { useEffect, useMemo, useRef, useState } from "react";
import type { HskLevel, Word } from "../types";
import { displayWordHanzi, type ScriptMode } from "../lib/scriptMode";
import { buildSoundIndex, normalizeSoundQuery, relatedSounds, wordReadings, wordReadingVariants } from "../lib/soundExplorer";
import { displayPinyinTones } from "../lib/practiceDirections";
import { speakMandarin } from "../lib/speech";
import { ExplorerIcon } from "./CharacterExplorer";
import "./SoundExplorer.css";

export function SoundIcon({size=22}: {size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/></svg>;
}
function Chevron({back=false}:{back?:boolean}){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={back?"m15 6-6 6 6 6":"m9 6 6 6-6 6"}/></svg>;}
function Speaker(){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6a8 8 0 0 1 0 12"/></svg>;}
type View={kind:"library"}|{kind:"sound";spelling:string}|{kind:"word";word:Word}|{kind:"character";character:string};
const label=(v:View)=>v.kind==="library"?"Klanken":v.kind==="sound"?v.spelling:v.kind==="word"?displayWordHanzi(v.word):v.character;
const countText=(n:number)=>n+(n===1?" woord":" woorden");
const marked=(s:string,t:number)=>displayPinyinTones(s+t);
function DictionaryPinyin({word}:{word:Word}){
  const variants=wordReadingVariants(word);
  return <span className="tone-pinyin">{variants.length?variants.map((parts,i)=><span key={i}>{i>0?" / ":""}{parts.map((r,j)=><span key={j} style={{color:"var(--tone-"+r.tone+")"}}>{j>0?" ":""}{marked(r.spelling,r.tone)}</span>)}</span>):word.pinyin}</span>;
}
function DictionaryHanzi({word}:{word:Word}){
  const readings=wordReadingVariants(word)[0]||[];
  let offset=0,previousTone:number|undefined;
  return <span className="explorer-colored-hanzi">{[...displayWordHanzi(word)].map((c,i)=>{
    const reading=readings[offset];
    let tone:number|undefined;
    if(reading?.character===c){tone=reading.tone;offset++;previousTone=tone;}
    else if(/[儿兒]/.test(c)&&readings[offset-1]?.spelling.endsWith("r"))tone=previousTone;
    return <span key={i} style={{color:tone?"var(--tone-"+tone+")":undefined}}>{c}</span>;
  })}</span>;
}
export default function SoundExplorer({words,levels,scriptMode,initialWord,initialCharacter,speechRate,onClose,onCharacter}:{
  words:Word[];levels:HskLevel[];scriptMode:ScriptMode;initialWord:Word|null;initialCharacter?:string; speechRate:number;onClose:()=>void;onCharacter:(character:string)=>void;
}){
  const [history,setHistory]=useState<View[]>(()=>[initialCharacter?{kind:"character",character:initialCharacter}:initialWord?{kind:"word",word:initialWord}:{kind:"library"}]);
  const [query,setQuery]=useState("");
  const dialog=useRef<HTMLDialogElement>(null),body=useRef<HTMLDivElement>(null);
  const view=history[history.length-1];
  useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();};},[]);
  const index=useMemo(()=>buildSoundIndex(words,levels),[words,levels,scriptMode]);
  const sounds=useMemo(()=>[...index.keys()].sort((a,b)=>a.localeCompare(b,"zh-Latn-pinyin")),[index]);
  const sortedLevels=[...levels].sort((a,b)=>(a==="7-9"?7:a)-(b==="7-9"?7:b));
  const go=(v:View)=>{setHistory(old=>[...old,v]);setQuery("");body.current?.scrollTo(0,0);};
  const jump=(i:number)=>{setHistory(old=>old.slice(0,i+1));setQuery("");body.current?.scrollTo(0,0);};
  const openSound=(spelling:string)=>go({kind:"sound",spelling});
  const soundCount=(s:string)=>new Set([...(index.get(s)?.values()||[])].flatMap(chars=>[...chars.values()].flatMap(list=>list.map(w=>w.id)))).size;
  const tile=(s:string)=><button type="button" className="explorer-tile sound-tile" key={s} onClick={()=>openSound(s)}><strong>{s}</strong><small>{countText(soundCount(s))}</small></button>;
  const wordRow=(w:Word)=><div className="sound-word-row" key={w.id}><button type="button" className="explorer-word" onClick={()=>go({kind:"word",word:w})}><span className="explorer-word-hanzi"><DictionaryHanzi word={w}/></span><span className="explorer-word-info"><strong><DictionaryPinyin word={w}/></strong><small>{w.meaningNl}</small></span><span className="explorer-status">HSK {w.level}</span><Chevron/></button><button type="button" className="words-icon-button sound-play" title="Luister" aria-label={"Luister naar "+displayWordHanzi(w)} onClick={()=>speakMandarin(w.hanzi,speechRate)}><Speaker/></button></div>;
  const characterReadings=useMemo(()=>{
    if(view.kind!=="character")return [];
    return sounds.flatMap(spelling=>[...(index.get(spelling)?.entries()||[])].filter(([,chars])=>chars.has(view.character)).map(([tone,chars])=>({spelling,tone,words:chars.get(view.character)||[]})));
  },[view,index,sounds]);
  const active=view.kind==="sound"?view.spelling:"";
  const related=active?relatedSounds(active,sounds):null;
  const filtered=sounds.filter(s=>s.includes(normalizeSoundQuery(query)));
  const toneNames=["","Eerste toon","Tweede toon","Derde toon","Vierde toon","Neutrale toon"];
  return <dialog ref={dialog} className="character-explorer sound-explorer" aria-labelledby="sound-explorer-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="explorer-inner">
      <header className="explorer-header"><button type="button" className="words-icon-button" aria-label="Terug" disabled={history.length===1} onClick={()=>jump(history.length-2)}><Chevron back/></button><h2 id="sound-explorer-title"><SoundIcon size={20}/>Klankverkenner</h2><button type="button" className="words-icon-button" onClick={onClose} aria-label="Sluiten">✕</button></header>
      <div className="explorer-toolbar"><nav className="explorer-trail" aria-label="Navigatiepad">{history.map((v,i)=><span key={i}>{i>0&&<Chevron/>}<button type="button" disabled={i===history.length-1} onClick={()=>jump(i)}>{label(v)}</button></span>)}</nav><span className="explorer-filter">HSK {levels.join(" · ")}</span></div>
      <div className="explorer-body" ref={body}>
        {view.kind==="library"&&<><div className="explorer-section-heading"><h3>Klanken</h3><small>{filtered.length}</small></div><input className="explorer-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Zoek pinyin, bv. shi" aria-label="Zoek pinyin"/>{filtered.length?<div className="explorer-grid">{filtered.map(tile)}</div>:<p className="explorer-empty">Geen klanken gevonden.</p>}</>}
        {view.kind==="word"&&<><div className="explorer-focus"><div className="explorer-focus-hanzi"><DictionaryHanzi word={view.word}/></div><DictionaryPinyin word={view.word}/><strong>{view.word.meaningNl}</strong></div><div className="explorer-grid">{wordReadings(view.word).map(r=><button type="button" className="explorer-tile" key={r.character+r.spelling+r.tone} onClick={()=>openSound(r.spelling)}><span className="explorer-glyph">{r.character}</span><strong style={{color:"var(--tone-"+r.tone+")"}}>{marked(r.spelling,r.tone)}</strong></button>)}</div></>}
        {view.kind==="character"&&<><div className="explorer-focus"><div className="explorer-focus-hanzi">{view.character}</div><button type="button" className="words-icon-button" title="Karakterverkenner" aria-label="Karakterverkenner" onClick={()=>onCharacter(view.character)}><ExplorerIcon/></button></div>{characterReadings.length?characterReadings.map(r=><section className="explorer-section" key={r.spelling+r.tone}><button type="button" className="sound-reading-button" onClick={()=>openSound(r.spelling)}><strong style={{color:"var(--tone-"+r.tone+")"}}>{marked(r.spelling,r.tone)}</strong><Chevron/></button>{r.words.map(wordRow)}</section>):<p className="explorer-empty">Geen uitspraak in de geselecteerde HSK-niveaus.</p>}</>}
        {view.kind==="sound"&&<><div className="explorer-focus"><div className="sound-focus">{view.spelling}</div><small>{countText(soundCount(view.spelling))}</small></div>
          {[1,2,3,4,5].map(tone=>{
            const chars=index.get(view.spelling)?.get(tone);if(!chars?.size)return null;
            return <section className="explorer-section sound-tone-section" key={view.spelling+tone}><div className="sound-tone-heading"><strong style={{color:"var(--tone-"+tone+")"}}>{marked(view.spelling,tone)}</strong><small>{toneNames[tone]} · {chars.size} karakters</small></div>
              {sortedLevels.map(level=>{
                const groups=[...chars].map(([character,list])=>({character,list:list.filter(w=>w.level===level)})).filter(g=>g.list.length).sort((a,b)=>a.character.localeCompare(b.character));
                if(!groups.length)return null;
                return <details className="explorer-level-group" key={view.spelling+tone+":"+level} open><summary><strong>HSK {level}</strong><small>{countText(new Set(groups.flatMap(g=>g.list.map(w=>w.id))).size)}</small></summary>{groups.map(({character,list})=><div className="explorer-related" key={character}><div className="sound-character-header"><button type="button" className="explorer-character-heading" onClick={()=>go({kind:"character",character})}><span className="explorer-glyph" style={{color:"var(--tone-"+tone+")"}}>{character}</span><span><small>{list.find(w=>displayWordHanzi(w)===character)?.meaningNl||countText(list.length)}</small></span><Chevron/></button><button type="button" className="words-icon-button" title="Karakterverkenner" aria-label={"Karakterverkenner "+character} onClick={()=>onCharacter(character)}><ExplorerIcon size={19}/></button></div>{list.map(wordRow)}</div>)}</details>;
              })}
            </section>;
          })}
          {!index.has(view.spelling)&&<p className="explorer-empty">Geen woorden met deze klank binnen de geselecteerde HSK-niveaus.</p>}
          {related&&([["Vergelijkbare klanken",related.similar],["Zelfde beginklank",related.initial],["Zelfde eindklank",related.final]] as const).map(([title,items])=>items.length?<details className="explorer-section sound-related" key={title}><summary>{title} <small>{items.length}</small></summary><div className="explorer-grid">{items.map(tile)}</div></details>:null)}
        </>}
      </div>
    </div>
  </dialog>;
}
