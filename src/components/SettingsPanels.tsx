import { useState, type ReactNode } from "react";
import { loadHanziPracticeSettings, defaultHanziPracticeSettings, saveHanziPracticeSettings, type HanziPracticeSettings } from "../lib/hanziPracticeSettings";
import { loadCustomLists } from "../lib/customLists";
import { loadDailySets } from "../lib/dailySets";
import type { Word } from "../types";
export type ThemePreference = "system" | "light" | "dark";
const icons: Record<string,string> = { levels:"▤",daily:"▦",practice:"↻",theme:"◐",font:"字",size:"Aa",tones:"♪",audio:"◖",writing:"✎",prompt:"✧",data:"⇩",about:"ⓘ" };
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) { return <section className="native-settings-group"><h2>{title}</h2><div className="native-settings-rows">{children}</div></section>; }
export function SettingsRow({label,icon,value,onClick}:{label:string;icon:string;value?:string;onClick:()=>void}) { return <button type="button" className="native-settings-row" onClick={onClick}><span className="native-settings-icon" aria-hidden="true">{icons[icon]}</span><span className="native-settings-label">{label}</span>{value && <span className="native-settings-value">{value}</span>}<span className="native-settings-chevron" aria-hidden="true">›</span></button>; }
export function SettingsToggle({label,description,checked,onChange}:{label:string;description?:string;checked:boolean;onChange:(value:boolean)=>void}) { return <label className="native-settings-toggle"><span><strong>{label}</strong>{description && <small>{description}</small>}</span><input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)}/></label>; }

const fields = [
 ["leniency","Tolerantie voor afwijkingen",0.1,3,0.05],
 ["showHintAfterMisses","Hint na fouten (0 = uit)",0,20,1],
 ["markStrokeCorrectAfterMisses","Automatisch goed na fouten (0 = uit)",0,20,1],
 ["quizStartStrokeNum","Start bij streek",0,50,1],
 ["strokeAnimationSpeed","Animatiesnelheid",0.1,5,0.1],
 ["strokeHighlightSpeed","Hintsnelheid",0.1,5,0.1],
 ["strokeFadeDuration","Vervaging (ms)",0,3000,50],
 ["delayBetweenStrokes","Pauze tussen streken (ms)",0,3000,50],
 ["delayBetweenLoops","Pauze tussen herhalingen (ms)",0,5000,100],
 ["drawingWidth","Tekendikte",1,20,1]
] as const;
const toggles = [["acceptBackwardsStrokes","Omgekeerde streken accepteren"],["highlightOnComplete","Markeer bij voltooiing"],["showOutline","Omtrek tonen"],["showCharacter","Karakter tonen"]] as const;
export function WritingSettings() {
 const [value,setValue]=useState(loadHanziPracticeSettings);
 function update(patch:Partial<HanziPracticeSettings>){const next={...value,...patch};saveHanziPracticeSettings(next);setValue(next);}
 return <><SettingsGroup title="Nauwkeurigheid"><div className="settings-choice-list">{([["Soepel",1.5],["Normaal",1],["Strikt",0.7]] as const).map(([label,leniency])=><button type="button" key={label} aria-pressed={value.leniency===leniency} onClick={()=>update({leniency})}>{label}<span>{value.leniency===leniency?"✓":""}</span></button>)}</div><p className="settings-footnote">Bepaalt hoe nauwkeurig je de streken moet tekenen. Andere parameters blijven behouden.</p></SettingsGroup>
 <SettingsGroup title="Geavanceerd"><details className="settings-advanced-details"><summary>Alle schrijfparameters</summary><div className="settings-advanced-fields">{fields.map(([key,label,min,max,step])=><label key={key} className="settings-number-row"><span>{label}</span><input type="number" min={min} max={max} step={step} value={value[key]===false?0:Number(value[key])} onChange={event=>{const n=event.target.valueAsNumber;if(!Number.isFinite(n))return;const bounded=Math.min(max,Math.max(min,n));update({[key]:bounded===0&&(key==="showHintAfterMisses"||key==="markStrokeCorrectAfterMisses")?false:bounded});}}/></label>)}{toggles.map(([key,label])=><SettingsToggle key={key} label={label} checked={value[key]} onChange={checked=>update({[key]:checked})}/>)}</div></details></SettingsGroup>
 <button className="button secondary-button" type="button" onClick={()=>{if(window.confirm("Alle schrijfinstellingen terugzetten?"))update(defaultHanziPracticeSettings);}}>Herstel standaardwaarden</button></>;
}
const allowedKey = (key:string) => /^(chinees[.\-]|chinese-custom-words-v1$)/.test(key);
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
function snapshot(){const entries:Record<string,string>={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key&&allowedKey(key)){const value=localStorage.getItem(key);if(value!==null)entries[key]=value;}}return entries;}
function download(name:string,content:string,mime:string){const url=URL.createObjectURL(new Blob([content],{type:mime}));const link=document.createElement("a");link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function validateBackup(value:unknown):Record<string,string>{
 if(!object(value)||value.format!=="chinees-backup"||value.version!==1||!object(value.entries))throw Error("Dit is geen geldige Chinees-back-up.");
 const entries:Record<string,string>={};
 for(const [key,raw] of Object.entries(value.entries)){if(!allowedKey(key)||typeof raw!=="string")throw Error("Ongeldige opslaggegevens.");if(key==="chinees.theme"){if(!["light","dark","system"].includes(raw))throw Error("Ongeldig thema.");}
 else if(["chinees.progress.v1","chinees.settings.v1","chinees.daily-sets.v1","chinees-article-progress-v1","chinees.hanzi-practice.v1","chinese-custom-words-v1","chinees.custom-lists.v1","chinees.learning-session.v1","chinees.sentence-practice.v1","chinees.last-practice-mistakes.v1"].includes(key)){const parsed:unknown=JSON.parse(raw);
 if(["chinees.progress.v1","chinees.settings.v1","chinees.daily-sets.v1","chinees-article-progress-v1","chinees.hanzi-practice.v1"].includes(key)&&!object(parsed))throw Error("Ongeldige gegevens voor "+key);
 if(["chinese-custom-words-v1","chinees.custom-lists.v1"].includes(key)&&!Array.isArray(parsed))throw Error("Ongeldige woorden of lijsten.");
 if(key==="chinees.progress.v1"&&object(parsed)&&Object.values(parsed).some(item=>!object(item)||!object(item.meaning)||!object(item.pronunciation)||!object(item.writing)))throw Error("Ongeldige leerresultaten.");
 if(key==="chinees.settings.v1"&&object(parsed)&&(!Array.isArray(parsed.levels)||!parsed.levels.length||parsed.levels.some(level=>![1,2,3,4,5,6,"7-9"].includes(level as never))))throw Error("Ongeldige HSK-niveaus.");
 }entries[key]=raw;}
 if(!Object.keys(entries).length)throw Error("De back-up is leeg.");return entries;
}
function restore(entries:Record<string,string>){const previous=snapshot();try{for(const key of Object.keys(previous))localStorage.removeItem(key);for(const [key,value] of Object.entries(entries))localStorage.setItem(key,value);}catch(error){for(const key of Object.keys(entries))localStorage.removeItem(key);for(const [key,value] of Object.entries(previous))localStorage.setItem(key,value);throw error;}window.location.reload();}
export function DataSettings({words,onReset}:{words:Word[];onReset:()=>void}){
 const [selected,setSelected]=useState<string[]>([]);const [message,setMessage]=useState("");const [pending,setPending]=useState<Record<string,string>|null>(null);
 const [days]=useState(loadDailySets);const [lists]=useState(loadCustomLists);
 const groups=[{title:"HSK-niveaus",items:([1,2,3,4,5,6,"7-9"] as const).map(level=>({id:"hsk:"+level,label:"HSK "+level,ids:words.filter(w=>!w.custom&&w.level===level).map(w=>w.id)}))},{title:"Daglijsten",items:Object.entries(days).sort((a,b)=>b[0].localeCompare(a[0])).map(([key,day])=>({id:"day:"+key,label:day.date+" · "+new Date(day.createdAt).toLocaleTimeString("nl-BE",{hour:"2-digit",minute:"2-digit"}),ids:day.wordIds}))},{title:"Eigen lijsten",items:lists.map(list=>({id:"list:"+list.id,label:list.name,ids:list.wordIds}))},{title:"Eigen woorden",items:[{id:"custom",label:"Eigen woorden",ids:words.filter(w=>w.custom).map(w=>w.id)}]}];
 const ids=new Set(groups.flatMap(g=>g.items.filter(i=>selected.includes(i.id)).flatMap(i=>i.ids)));
 function csv(){const cell=(value:string)=>'"'+value.replaceAll('"','""')+'"';const rows=[["Chinees","Pinyin","Vertaling"],...words.filter(w=>ids.has(w.id)).map(w=>[w.hanzi,w.pinyin,w.meaningNl])];download("chinees-woorden.csv","\uFEFF"+rows.map(row=>row.map(cell).join(";")).join("\r\n"),"text/csv;charset=utf-8");}
 return <><SettingsGroup title="Volledige back-up"><div className="settings-data-block"><p>Bewaar je leerresultaten, daglijsten, eigen woorden, instellingen en lokale oefensessies als JSON-bestand.</p><button className="button primary-button" type="button" onClick={()=>{try{download("chinees-backup-"+new Date().toISOString().slice(0,10)+".json",JSON.stringify({format:"chinees-backup",version:1,createdAt:new Date().toISOString(),entries:snapshot()},null,2),"application/json");setMessage("Back-up aangemaakt.");}catch{setMessage("Back-up maken mislukt.");}}}>Maak back-up</button><label className="settings-file-label">Herstel uit back-up<input type="file" accept=".json,application/json" onChange={async event=>{const file=event.target.files?.[0];if(!file)return;setPending(null);try{if(file.size>15*1024*1024)throw Error("Bestand is te groot.");setPending(validateBackup(JSON.parse(await file.text())));setMessage("Back-up gecontroleerd. Bevestig om huidige gegevens te vervangen.");}catch(error){setMessage(error instanceof Error?error.message:"Ongeldig bestand.");}event.target.value="";}}/></label>{pending&&<div className="settings-data-block"><strong>Herstellen vervangt je huidige lokale gegevens.</strong><button className="button secondary-button" type="button" onClick={()=>{if(window.confirm("Huidige gegevens vervangen door de back-up?"))try{restore(pending);}catch{setMessage("Herstellen mislukt. De vorige gegevens zijn teruggezet voor zover mogelijk.");}}}>Bevestig herstel</button><button type="button" className="button secondary-button" onClick={()=>setPending(null)}>Annuleren</button></div>}{message&&<p role="status">{message}</p>}</div></SettingsGroup>
 <SettingsGroup title="Woorden exporteren (CSV)"><div className="settings-data-block"><p>Vink bronnen aan. Dubbele woorden worden automatisch samengevoegd.</p>{groups.map(group=><details key={group.title} className="settings-export-group"><summary>{group.title} ({group.items.length})</summary><button type="button" className="text-button" onClick={()=>setSelected(current=>group.items.every(i=>current.includes(i.id))?current.filter(id=>!group.items.some(i=>i.id===id)):[...new Set([...current,...group.items.map(i=>i.id)])])}>Alles selecteren / wissen</button>{group.items.map(item=><SettingsToggle key={item.id} label={item.label+" ("+item.ids.length+")"} checked={selected.includes(item.id)} onChange={checked=>setSelected(current=>checked?[...current,item.id]:current.filter(id=>id!==item.id))}/>)}</details>)}<button className="button primary-button" type="button" disabled={!ids.size} onClick={csv}>Exporteer CSV · {ids.size} woorden</button></div></SettingsGroup>
 <SettingsGroup title="Gegevens wissen"><div className="settings-data-block"><p>Verwijdert ook bewaarde daglijsten. Maak eerst een back-up.</p><button className="settings-delete" type="button" onClick={onReset}>Wis alle leerresultaten</button></div></SettingsGroup></>;
}
