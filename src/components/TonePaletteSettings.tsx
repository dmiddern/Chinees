import { useState } from "react";
import { SettingsGroup } from "./SettingsPanels";

const tones = [1, 2, 3, 4, 5] as const;
type Tone = typeof tones[number];
export type TonePalette = Partial<Record<Tone, string>>;
const lightDefaults: Record<Tone, string> = { 1: "#00852B", 2: "#005BE0", 3: "#F4A261", 4: "#D90000", 5: "#373534" };
const darkDefaults: Record<Tone, string> = { 1: "#43DF75", 2: "#68AAFF", 3: "#F4A261", 4: "#FF6060", 5: "#F0E9E2" };
const examples: Record<Tone, [string,string,string]> = { 1: ["Toon 1 · hoog","妈","mā"], 2: ["Toon 2 · stijgend","麻","má"], 3: ["Toon 3 · dalend-stijgend","马","mǎ"], 4: ["Toon 4 · dalend","骂","mà"], 5: ["Neutrale toon","吗","ma"] };

function normalizeHex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const raw = value.trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(raw)) return undefined;
  return "#" + raw.toUpperCase();
}
export function normalizeTonePalette(value: unknown): TonePalette {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>, result: TonePalette = {};
  tones.forEach(tone => { const hex = normalizeHex(raw[tone]); if (hex) result[tone] = hex; });
  return result;
}
export function applyTonePalette(value: TonePalette) {
  tones.forEach(tone => { const hex = normalizeHex(value[tone]); const key = "--tone-custom-" + tone; if (hex) document.documentElement.style.setProperty(key, hex); else document.documentElement.style.removeProperty(key); });
}
function ToneRow({ tone, value, defaultColor, onChange, onReset, custom }: { tone: Tone; value: string; defaultColor: string; onChange: (hex: string) => void; onReset: () => void; custom: boolean }) {
  const [draft,setDraft] = useState<string | null>(null);
  const displayed = draft ?? value;
  const invalid = draft !== null && !normalizeHex(draft);
  const [label,hanzi,pinyin] = examples[tone];
  return <div className="settings-tone-row">
    <div className="settings-tone-description"><strong>{label}</strong><span className="settings-tone-example" style={{ color: value }}><span lang="zh-CN">{hanzi}</span> <span>{pinyin}</span></span>
      {custom ? <button className="settings-tone-reset" type="button" onClick={() => {setDraft(null);onReset();}}>Herstel {defaultColor}</button> : <span className="settings-tone-preview-label">Standaard</span>}
    </div>
    <input className="settings-tone-picker" type="color" aria-label={"Kies kleur voor " + label} value={value} onChange={event => { setDraft(null); const hex = normalizeHex(event.target.value); if(hex)onChange(hex); }}/>
    <input className="settings-tone-hex" type="text" aria-label={"HEX-kleur voor " + label} aria-invalid={invalid} value={displayed} spellCheck={false} autoCorrect="off" autoCapitalize="characters" maxLength={7}
      onFocus={() => setDraft(value)} onChange={event => {const raw=event.target.value;setDraft(raw);const hex=normalizeHex(raw);if(hex)onChange(hex);}}
      onBlur={() => setDraft(null)} onKeyDown={event => {if(event.key==="Enter")event.currentTarget.blur();}}/>
    {invalid && <p className="settings-tone-error">Gebruik zes hexadecimale tekens, bv. #00852B.</p>}
  </div>;
}
export default function TonePaletteSettings({ value, onChange, dark, enabled }: { value: TonePalette; onChange: (value: TonePalette) => void; dark: boolean; enabled: boolean }) {
  const defaults = dark ? darkDefaults : lightDefaults;
  const [generation,setGeneration]=useState(0);
  return <SettingsGroup title="Eigen toonkleuren">
    <p className="settings-footnote">Tik op het kleurvak of vul rechtstreeks een HEX-code in. Een geldige code wordt meteen opgeslagen. Eigen kleuren gelden in beide thema's.</p>
    {!enabled && <p className="settings-footnote">Toonkleuren staan uit. De voorbeelden blijven zichtbaar; zet toonkleuren aan om je palet toe te passen.</p>}
    <div className="settings-tone-palette">{tones.map(tone => <ToneRow key={tone + ":" + generation} tone={tone} value={value[tone] ?? defaults[tone]} defaultColor={defaults[tone]} custom={Boolean(value[tone])} onChange={hex => onChange({...value,[tone]:hex})} onReset={() => {const next={...value};delete next[tone];onChange(next);}}/>)}</div>
    <button className="button secondary-button settings-tone-reset-all" type="button" onClick={() => {onChange({});setGeneration(generation+1);}}>Herstel alle standaardkleuren</button>
    <p className="settings-footnote">Controleer voldoende contrast in zowel de lichte als de donkere modus. Zonder eigen kleur gebruikt de neutrale toon de gewone tekstkleur.</p>
  </SettingsGroup>;
}
