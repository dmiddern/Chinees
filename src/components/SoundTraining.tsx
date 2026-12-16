import { useEffect, useMemo, useRef, useState } from "react";
import type { HskLevel, ProgressMap, Word } from "../types";
import { basePinyin, checkMeaning, pinyinToneSegments } from "../lib/practiceDirections";
import { displayHanzi, displayWordHanzi, scriptLang } from "../lib/scriptMode";
import { speakMandarin } from "../lib/speech";
import { curatedExamplesForWord } from "../lib/wordExamples";
import { applyPinyinTone, applyPinyinUmlaut } from "../lib/pinyinInput";
import { canHearApart, compareSounds, hanziMatches, loadSoundHistory, pairKey, pinyinMatches, rankedNeighbors, recordSoundPair, saveSoundHistory, shuffle, soundLabels, soundWords, type SoundKind, type SoundWord, type SoundHistory } from "../lib/soundTraining";
import "./SoundTraining.css";

type Mode="duel"|"new"|"mistakes"|"families";
type Format="write"|"meaning"|"choice"|"audio"|"context";
type Scope="studied"|"known"|"level";
type Question={id:number;options:number[]};
type Answer={correct:boolean;confused?:number;skipped?:boolean;input?:string};
type Run={mode:Mode;format:Format;questions:Question[];index:number;answers:Record<number,Answer>;family?:string};
type Props={words:Word[];progress:ProgressMap;levels:HskLevel[];studiedIds:number[];todayIds:number[];speechRate:number;toneColors:boolean;toneHints:boolean;onToneHintsChange:(value:boolean)=>void;onExit:()=>void};
const modeLabels:Record<Mode,string>={duel:"Klankduel",new:"Nieuwe woorden",mistakes:"Mijn verwarringen",families:"Klankfamilies"};
const formatLabels:Record<Format,string>={write:"NL → 汉字 + 拼音",meaning:"汉字 → NL",choice:"Meerkeuze",audio:"Audio → 拼音",context:"Zin → 汉字"};
const KINDS:SoundKind[]=["same","tone","initial","final"];
const RUN_KEY="chinees.sound-run.v1", PREF_KEY="chinees.sound-settings.v1";
function loadRun():Run|null{try{const r=JSON.parse(localStorage.getItem(RUN_KEY)||"null");return r&&Array.isArray(r.questions)&&r.answers?r:null;}catch{return null;}}
function loadPrefs():{scope:Scope;format:Format;kinds:SoundKind[]}{try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||"null");if(p&&["studied","known","level"].includes(p.scope)&&p.format in formatLabels&&Array.isArray(p.kinds)&&p.kinds.length)return p;}catch{}return {scope:"studied",format:"write",kinds:KINDS};}
function Pinyin({word,colors}:{word:Word;colors:boolean}){return <span className="sound-pinyin">{pinyinToneSegments(basePinyin(word.hanzi,word.pinyin)).map((p,i)=><span key={i} style={{color:colors?"var(--tone-"+p.tone+")":undefined}}>{p.text}</span>)}</span>;}
function Hanzi({word}:{word:Word}){return <span className="sound-hanzi" lang={scriptLang()}>{displayWordHanzi(word)}</span>;}
const equivalentMeaning=(a:Word,b:Word)=>checkMeaning(a.meaningNl,b)||checkMeaning(b.meaningNl,a);
const compactMeaning=(w:Word)=>w.meaningNl;
function contextExample(w:Word){
  return curatedExamplesForWord(w).find(e=>e.chinese.includes(w.hanzi)&&e.chinese.split(w.hanzi).length===2&&!!e.dutch);
}
function buildRun(mode:Mode,format:Format,pool:SoundWord[],today:SoundWord[],kinds:SoundKind[],history:SoundHistory,family?:string):Run|null{
  const fresh=new Set(today.map(w=>w.word.id));
  const all=mode==="new"?[...new Map([...pool,...today].map(w=>[w.word.id,w])).values()]:pool;
  const byId=new Map(all.map(w=>[w.word.id,w]));
  const targets=mode==="new"?today:mode==="families"?all.filter(w=>w.family===family):shuffle(all);
  const pairs=new Map<string,[number,number]>();
  const distinct=(a:SoundWord,b:SoundWord)=>format==="audio"?canHearApart(a,b):format==="context"?!!contextExample(a.word)&&!!contextExample(b.word)&&!equivalentMeaning(a.word,b.word):format==="choice"?!equivalentMeaning(a.word,b.word):true;
  const eligible=(a:SoundWord,b:SoundWord)=>{
    if(!distinct(a,b))return false;
    const pair=compareSounds(a,b);
    return !!pair&&kinds.includes(pair.kind)&&(mode!=="new"||fresh.has(a.word.id)!==fresh.has(b.word.id))&&(mode!=="families"||a.family===b.family)&&(mode!=="mistakes"||!!history.pairs[pairKey(a.word.id,b.word.id)]?.errors);
  };
  if(mode==="mistakes"){
    for(const p of Object.values(history.pairs).filter(p=>p.errors>0).sort((a,b)=>(b.errors-b.correct)-(a.errors-a.correct)||b.last-a.last)){
      const a=byId.get(p.a),b=byId.get(p.b);
      if(a&&b&&eligible(a,b))pairs.set(pairKey(p.a,p.b),[p.a,p.b]);
      if(pairs.size>=20)break;
    }
  }else{
    for(const a of targets){
      const neighbors=rankedNeighbors(a,all,kinds,history).filter(({other})=>eligible(a,other));
      for(const {other} of neighbors.slice(0,mode==="new"?2:1)){
        pairs.set(pairKey(a.word.id,other.word.id),[a.word.id,other.word.id]);
      }
      if(pairs.size>=20&&mode!=="families")break;
    }
  }
  const questions:Question[]=[];
  const selected=new Set<number>();
  for(const [a,b] of pairs.values()){
    const pairIds=[a,b].filter(id=>!selected.has(id));
    if(mode!=="families"&&questions.length+pairIds.length>20)continue;
    for(const id of pairIds){
      const target=byId.get(id)!;
      const options=[id,id===a?b:a];
      for(const {other} of rankedNeighbors(target,all,kinds,history)){
        if(options.length>=4)break;
        if(!options.includes(other.word.id)&&eligible(target,other)&&options.every(oid=>format!=="audio"||canHearApart(byId.get(oid)!,other)))options.push(other.word.id);
      }
      questions.push({id,options:shuffle(options)});selected.add(id);
    }
  }
  if(!questions.length)return null;
  return {mode,format,questions:shuffle(questions),index:0,answers:{},family};
}
export default function SoundTraining({words,progress,levels,studiedIds,todayIds,speechRate,toneColors,toneHints,onToneHintsChange,onExit}:Props){
  const [prefs,setPrefs]=useState(loadPrefs);
  const {scope,format,kinds}=prefs;
  const [history,setHistory]=useState(loadSoundHistory);
  const [run,setRun]=useState<Run|null>(loadRun);
  const [view,setView]=useState<"home"|"practice"|"atlas"|"families"|"mistakes">("home");
  const [query,setQuery]=useState("");
  const [atlasKind,setAtlasKind]=useState<"words"|"syllables">("words");
  const [limit,setLimit]=useState(60);
  const [pinyin,setPinyin]=useState("");
  const [hanzi,setHanzi]=useState("");
  const [meaning,setMeaning]=useState("");
  const [error,setError]=useState("");
  const pinyinRef=useRef<HTMLInputElement>(null);
  const attempted=useRef(false);
  const [played,setPlayed]=useState(false);
  const [audioError,setAudioError]=useState(false);
  const wordMap=useMemo(()=>new Map(words.map(w=>[w.id,w])),[words]);
  const pool=useMemo(()=>{
    const ids=new Set(studiedIds);
    return soundWords(words.filter(w=>{
      const p=progress[w.id];
      const active=w.custom||levels.includes(w.level);
      if(!active)return false;
      if(scope==="level")return true;
      if(scope==="known")return p?.meaning.status==="known"&&p?.pronunciation.status==="known";
      return ids.has(w.id)||!!p&&[p.meaning,p.pronunciation,p.writing].some(s=>s.status!=="new");
    }));
  },[words,progress,levels,studiedIds,scope]);
  const today=useMemo(()=>soundWords(todayIds.flatMap(id=>{const w=wordMap.get(id);return w?[w]:[]})),[todayIds,wordMap]);
  const poolIds=useMemo(()=>new Set(pool.map(w=>w.word.id)),[pool]);
  const groups=useMemo(()=>{
    const map=new Map<string,SoundWord[]>();
    for(const word of pool){const group=map.get(word.family)||[];group.push(word);map.set(word.family,group);}
    return [...map.entries()].sort(([a],[b])=>a.localeCompare(b));
  },[pool]);
  const syllables=useMemo(()=>{
    const map=new Map<string,Map<string,{word:Word;tone:string;character:string}>>();
    for(const entry of pool)for(const parts of entry.readings){
      const chars=[...entry.word.hanzi];
      parts.forEach((part,index)=>{
        const character=chars.length===parts.length?chars[index]:entry.word.hanzi;
        const group=map.get(part.spelling)||new Map();
        const key=character+":"+part.tone+":"+entry.word.id;
        group.set(key,{word:entry.word,tone:part.tone,character});map.set(part.spelling,group);
      });
    }
    return [...map.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([key,map])=>[key,[...map.values()]] as const);
  },[pool]);
  const mistakes=useMemo(()=>Object.values(history.pairs).filter(p=>p.errors>0&&poolIds.has(p.a)&&poolIds.has(p.b)).sort((a,b)=>(b.errors-b.correct)-(a.errors-a.correct)||b.last-a.last),[history,poolIds]);
  useEffect(()=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch{}},[prefs]);
  useEffect(()=>{saveSoundHistory(history);},[history]);
  useEffect(()=>{try{if(run)localStorage.setItem(RUN_KEY,JSON.stringify(run));else localStorage.removeItem(RUN_KEY);}catch{}},[run]);
  const question=run?.questions[run.index];
  const targetWord=question?wordMap.get(question.id):undefined;
  const target=targetWord?soundWords([targetWord])[0]:undefined;
  const options=question?soundWords(question.options.flatMap(id=>{const w=wordMap.get(id);return w?[w]:[]})):[];
  const answer=run?.answers[run.index];
  const complete=!!run&&run.index>=run.questions.length;
  const canResume=!!run&&!complete&&!!target;
  useEffect(()=>{setPinyin("");setHanzi("");setMeaning("");setPlayed(false);setAudioError(false);attempted.current=false;},[run?.index,run?.questions]);
  function start(mode:Mode,family?:string){
    const next=buildRun(mode,format,pool,today,kinds,history,family);
    if(!next){setError(mode==="new"?"Geen klankparen met je daglijst.":"Geen klankparen met deze filters.");return;}
    setError("");setRun(next);setView("practice");
  }
  function back(){
    setError("");
    if(view==="home")onExit();else setView("home");
  }
  function play(word:Word){if(!speakMandarin(word.hanzi,speechRate)){setAudioError(true);return;}setPlayed(true);setAudioError(false);}
  function submit(choice?:SoundWord,skip=false){
    if(!run||!target||answer||attempted.current)return;
    const mode=run.format;
    if(!skip&&mode==="write"&&(!pinyin.trim()||!hanzi.trim()))return;
    if(!skip&&mode==="meaning"&&!meaning.trim())return;
    if(!skip&&(mode==="choice"||mode==="audio"||mode==="context")&&!choice)return;
    const samePrompt=mode==="write"?pool.filter(w=>equivalentMeaning(w.word,target.word)):mode==="meaning"?pool.filter(w=>hanziMatches(target.word.hanzi,w.word)):[];
    const valid=[target,...samePrompt];
    const correct=!skip&&(mode==="write"?valid.some(w=>hanziMatches(hanzi,w.word)&&pinyinMatches(pinyin,w)):mode==="meaning"?valid.some(w=>checkMeaning(meaning,w.word)):choice?.word.id===target.word.id);
    let confused:number|undefined;
    if(!correct&&!skip){
      if(choice)confused=choice.word.id;
      else {
        const candidates=pool.filter(w=>w.word.id!==target.word.id&&compareSounds(target,w)&&(
          mode==="write"?(hanziMatches(hanzi,w.word)&&!hanziMatches(hanzi,target.word)||pinyinMatches(pinyin,w)&&!pinyinMatches(pinyin,target)):
          checkMeaning(meaning,w.word)&&!checkMeaning(meaning,target.word)
        ));
        if(candidates.length===1)confused=candidates[0].word.id;
      }
    }
    attempted.current=true;
    if(confused!==undefined)setHistory(h=>recordSoundPair(h,target.word.id,confused!,false));
    else if(correct){
      const contrasted=mode==="choice"||mode==="audio"||mode==="context"
        ?options.filter(w=>w.word.id!==target.word.id).map(w=>w.word.id)
        :run.questions.slice(0,run.index).filter((q,i)=>run.answers[i]?.correct&&q.id!==target.word.id).map(q=>q.id);
      setHistory(h=>[...new Set(contrasted)].reduce((next,id)=>recordSoundPair(next,target.word.id,id,true),h));
    }
    setRun({...run,answers:{...run.answers,[run.index]:{correct,confused,skipped:skip,input:mode==="write"?hanzi+" · "+pinyin:mode==="meaning"?meaning:undefined}}});
  }
  function next(){if(run&&answer)setRun({...run,index:run.index+1});}
  function editTone(tone:number){const el=pinyinRef.current;if(!el)return;const pos=el.selectionStart??pinyin.length;const end=el.selectionEnd??pos;const edit=tone===0?applyPinyinUmlaut(pinyin,pos,end):applyPinyinTone(pinyin,pos,end,tone);setPinyin(edit.value);requestAnimationFrame(()=>{el.focus();el.setSelectionRange(edit.cursor,edit.cursor);});}
  const wordCard=(word:Word)=><><Hanzi word={word}/><Pinyin word={word} colors={toneColors}/><small>{compactMeaning(word)}</small></>;
  const filtered=groups.filter(([key,list])=> (view!=="families"||list.length>=2)&&(!query||key.includes(query.toLowerCase().trim())||list.some(w=>w.word.hanzi.includes(query)||w.word.meaningNl.toLowerCase().includes(query.toLowerCase()))));
  const filteredSyllables=syllables.filter(([key,list])=>!query||key.includes(query.toLowerCase().trim())||list.some(w=>w.word.hanzi.includes(query)||w.word.meaningNl.toLowerCase().includes(query.toLowerCase())));
  const totalCorrect=run?Object.values(run.answers).filter(a=>a.correct).length:0;
  return <section className="page sound-page">
    <header className="sound-header"><button type="button" className="sound-icon" onClick={back} aria-label="Terug">‹</button><strong>{view==="home"?"Klanktraining":view==="practice"?(run?modeLabels[run.mode]:"Klanktraining"):view==="atlas"?"Klankenatlas":view==="families"?"Klankfamilies":"Mijn verwarringen"}</strong>{view==="practice"?<button type="button" className="sound-icon" aria-label="Toonhint" title="Toonhint aan/uit" aria-pressed={toneHints} onClick={()=>onToneHintsChange(!toneHints)}>↗</button>:<span/>}</header>
    {view==="home"&&<>
      {canResume&&<button className="sound-resume" onClick={()=>setView("practice")}><span>Hervat {modeLabels[run!.mode].toLowerCase()}</span><strong>{run!.index+1}/{run!.questions.length} ›</strong></button>}
      <div className="sound-segment" aria-label="Woorden">{(["studied","known","level"] as Scope[]).map(s=><button key={s} aria-pressed={scope===s} onClick={()=>{setPrefs(p=>({...p,scope:s}));setError("");}}>{s==="studied"?"Mijn woorden":s==="known"?"Gekend":"HSK"}</button>)}</div>
      <div className="sound-tiles">
        <button onClick={()=>start("duel")}><span className="sound-symbol">对</span><strong>Klankduel</strong><span>›</span></button>
        <button onClick={()=>start("new")}><span className="sound-symbol">新</span><strong>Nieuwe woorden</strong><small>{today.length}</small><span>›</span></button>
        <button onClick={()=>{setView("families");setQuery("");setLimit(60);}}><span className="sound-symbol">音</span><strong>Klankfamilies</strong><span>›</span></button>
        <button onClick={()=>setView("mistakes")}><span className="sound-symbol">↔</span><strong>Mijn verwarringen</strong><small>{mistakes.length}</small><span>›</span></button>
        <button onClick={()=>{setView("atlas");setQuery("");setLimit(60);}}><span className="sound-symbol">表</span><strong>Klankenatlas</strong><span>›</span></button>
      </div>
      <div className="sound-segment sound-formats" aria-label="Oefenvorm">{(Object.keys(formatLabels) as Format[]).map(f=><button key={f} aria-pressed={format===f} onClick={()=>{setPrefs(p=>({...p,format:f}));setError("");}}>{formatLabels[f]}</button>)}</div>
      <div className="sound-filters" aria-label="Klankovereenkomst">{KINDS.map(k=><button key={k} aria-pressed={kinds.includes(k)} onClick={()=>{setError("");setPrefs(p=>{const next=p.kinds.includes(k)?p.kinds.filter(v=>v!==k):[...p.kinds,k];return {...p,kinds:next.length?next:p.kinds};});}}>{soundLabels[k]}</button>)}</div>
      <small className="sound-count">{pool.length} woorden</small>
    </>}
    {error&&<p className="sound-error" role="status">{error}</p>}
    {(view==="atlas"||view==="families")&&<>
      {view==="atlas"&&<div className="sound-segment">{(["words","syllables"] as const).map(v=><button key={v} aria-pressed={atlasKind===v} onClick={()=>{setAtlasKind(v);setLimit(60);}}>{v==="words"?"Woorden":"Lettergrepen"}</button>)}</div>}
      <input className="sound-search" aria-label="Zoeken" placeholder="拼音 · 汉字 · NL" value={query} onChange={e=>{setQuery(e.target.value);setLimit(60);}}/>
      {view==="atlas"&&atlasKind==="syllables"?<>
        <div className="sound-atlas">{filteredSyllables.slice(0,limit).map(([key,list])=><article key={key} className="sound-group">
          <div className="sound-group-title"><strong>{key}</strong><small>{new Set(list.map(item=>item.word.id)).size}</small></div>
          <div className="sound-syllable-tones">{["1","2","3","4","5"].map(t=>{const entries=list.filter(w=>w.tone===t);return <div key={t}><strong style={{color:toneColors?"var(--tone-"+t+")":undefined}}>{t}</strong>{entries.map(e=><button key={e.word.id+":"+e.character} onClick={()=>play(e.word)} aria-label={"Beluister "+e.word.hanzi} title={e.word.meaningNl}><span lang={scriptLang()}>{displayHanzi(e.character)}</span>{e.word.hanzi!==e.character&&<small>{displayWordHanzi(e.word)}</small>}</button>)}</div>;})}</div>
        </article>)}</div>
        {!filteredSyllables.length&&<p className="sound-empty">Geen klanken.</p>}
        {filteredSyllables.length>limit&&<button className="sound-secondary" onClick={()=>setLimit(n=>n+60)}>Meer · {filteredSyllables.length-limit}</button>}
      </>:<>
      <div className="sound-atlas">{filtered.slice(0,limit).map(([family,list])=><article key={family} className="sound-group">
        <div className="sound-group-title"><strong>{family}</strong><small>{list.length}</small>{list.length>=2&&<button className="sound-icon" aria-label={"Oefen "+family} onClick={()=>start("families",family)}>▶</button>}</div>
        <div className="sound-family-words">{list.slice().sort((a,b)=>a.readings[0].map(p=>p.tone).join("").localeCompare(b.readings[0].map(p=>p.tone).join(""))).map(w=><button key={w.word.id} onClick={()=>play(w.word)} aria-label={"Beluister "+w.word.hanzi}>{wordCard(w.word)}</button>)}</div>
      </article>)}</div>
      {!filtered.length&&<p className="sound-empty">Geen klankfamilies.</p>}
      {filtered.length>limit&&<button className="sound-secondary" onClick={()=>setLimit(n=>n+60)}>Meer · {filtered.length-limit}</button>}
      </>}
      {audioError&&<p role="status">Audio niet beschikbaar.</p>}
    </>}
    {view==="mistakes"&&<>
      {mistakes.length>0&&<button className="sound-primary" onClick={()=>start("mistakes")}>Oefenen ▶</button>}
      <div className="sound-mistakes">{mistakes.map(p=>{const a=wordMap.get(p.a),b=wordMap.get(p.b);if(!a||!b)return null;return <article key={pairKey(p.a,p.b)}><div className="sound-pair"><button onClick={()=>play(a)}>{wordCard(a)}</button><span>↔</span><button onClick={()=>play(b)}>{wordCard(b)}</button></div><small>{p.errors} × verward{p.correct>0?" · "+p.correct+" × onderscheiden":""}</small></article>;})}</div>
      {!mistakes.length&&<p className="sound-empty">Nog geen verwarringsparen.</p>}
    </>}
    {view==="practice"&&run&&complete&&<div className="sound-summary">
      <strong>{totalCorrect}/{run.questions.length}</strong><span>{Math.round(totalCorrect/run.questions.length*100)}%</span>
      <button className="sound-primary" onClick={()=>{const failed=run.questions.filter((_,i)=>!run.answers[i]?.correct);if(failed.length){setRun({...run,questions:shuffle(failed),index:0,answers:{}});}else start(run.mode,run.family);}}>{totalCorrect<run.questions.length?"Herhaal fouten":"Opnieuw"}</button>
      <button className="sound-secondary" onClick={()=>{setRun(null);setView("home");}}>Klaar</button>
    </div>}
    {view==="practice"&&run&&!complete&&target&&<>
      <div className="sound-progress"><div><i style={{width:(run.index/run.questions.length*100)+"%"}}/></div><small>{run.index+1}/{run.questions.length}</small></div>
      <div className="sound-prompt">
        {run.family&&<small>{run.family}</small>}
        {run.format==="audio"?<button className="sound-play" aria-label="Beluister woord" onClick={()=>play(target.word)}>🔊</button>:run.format==="meaning"?<Hanzi word={target.word}/>:run.format==="context"?<><h2 lang={scriptLang()}>{displayHanzi(contextExample(target.word)?.chinese.replace(target.word.hanzi,"□□")||"")}</h2><small>{contextExample(target.word)?.dutch}</small></>:<h2>{target.word.meaningNl}</h2>}
        {run.format!=="audio"&&toneHints&&<small>{target.readings[0].map(p=>["","→","↗","↘↗","↘","·"][Number(p.tone)]).join("  ")}</small>}
        {audioError&&<small role="status">Audio niet beschikbaar.</small>}
      </div>
      {!answer&&<form className="sound-answer" onSubmit={e=>{e.preventDefault();submit();}}>
        {run.format==="write"&&<>
          <input aria-label="Hanzi" lang={scriptLang()} placeholder="汉字" value={hanzi} onChange={e=>setHanzi(e.target.value)} autoComplete="off"/>
          <input ref={pinyinRef} aria-label="Pinyin" placeholder="拼音" value={pinyin} onChange={e=>setPinyin(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false}/>
          <div className="sound-tone-keys">{[1,2,3,4,5,0].map(t=><button type="button" key={t} onPointerDown={e=>e.preventDefault()} onClick={()=>editTone(t)} style={{color:t&&toneColors?"var(--tone-"+t+")":undefined}} aria-label={t?"Toon "+t:"Ü"}>{["ü","ā","á","ǎ","à","a"][t]}</button>)}</div>
        </>}
        {run.format==="meaning"&&<input aria-label="Nederlands" placeholder="NL" value={meaning} onChange={e=>setMeaning(e.target.value)} autoComplete="off"/>}
        {(run.format==="choice"||run.format==="audio"||run.format==="context")&&<div className="sound-options">{options.map(w=><button type="button" key={w.word.id} disabled={run.format==="audio"&&!played} onClick={()=>submit(w)}>{run.format!=="audio"&&<Hanzi word={w.word}/>}<Pinyin word={w.word} colors={toneColors}/></button>)}</div>}
        {(run.format==="write"||run.format==="meaning")&&<button type="submit" className="sound-primary" disabled={run.format==="write"?!(pinyin.trim()&&hanzi.trim()):!meaning.trim()}>Controleer</button>}
        <button type="button" className="sound-secondary" onClick={()=>submit(undefined,true)}>Toon antwoord</button>
      </form>}
      {answer&&<div className="sound-feedback">
        <div className="sound-verdict" role="status">{answer.correct?"✓":answer.skipped?"·":"✕"}</div>
        {answer.input&&!answer.correct&&!answer.skipped&&<small className="sound-user-answer">{answer.input}</small>}
        <div className="sound-pair"><button onClick={()=>play(target.word)}>{wordCard(target.word)}</button>{answer.confused!==undefined&&wordMap.has(answer.confused)&&<><span>↔</span><button onClick={()=>play(wordMap.get(answer.confused!)!)}>{wordCard(wordMap.get(answer.confused!)!)}</button></>}</div>
        {answer.confused===undefined&&<div className="sound-contrast">{options.filter(w=>w.word.id!==target.word.id).slice(0,2).map(w=><button key={w.word.id} onClick={()=>play(w.word)}>{wordCard(w.word)}</button>)}</div>}
        <button className="sound-primary" onClick={next}>{run.index+1===run.questions.length?"Resultaat":"Volgende"} ›</button>
      </div>}
    </>}
    {view==="practice"&&!complete&&!target&&<button className="sound-secondary" onClick={()=>{setRun(null);setView("home");}}>Terug</button>}
  </section>;
}
