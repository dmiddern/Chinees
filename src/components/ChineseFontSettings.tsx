import { useEffect, useState } from "react";
import "./ChineseFontSettings.css";
import { displayHanzi, scriptLang } from "../lib/scriptMode";

import { CHINESE_FONTS, fontStack, type ChineseFont, type ChineseFontId } from "../lib/chineseFonts";

const SAMPLE = "我爱学中文，今天很开心。";

const fontLoads = new Map<ChineseFontId, Promise<void>>();

function loadFont(font: ChineseFont): Promise<void> {
  const existing = fontLoads.get(font.id);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const link = document.createElement("link");
    link.id = `chinese-font-${font.id}`;
    link.rel = "stylesheet";
    link.href = `/fonts/${font.id}/font.css`;
    link.onload = () => resolve();
    link.onerror = () => { link.remove(); reject(new Error("Lettertype niet beschikbaar")); };
    document.head.append(link);
  }).catch((error: unknown) => { fontLoads.delete(font.id); throw error; });
  fontLoads.set(font.id, promise);
  return promise;
}

export function applyChineseFont(value: ChineseFontId) {
  const font = CHINESE_FONTS.find(item => item.id === value) ?? CHINESE_FONTS[0];
  void loadFont(font).catch(() => undefined);
  document.documentElement.dataset.chineseFont = font.id;
  document.documentElement.style.setProperty("--hanzi-font", fontStack(font));
}

export function preloadChineseFonts(ids: ChineseFontId[]) { ids.forEach(id => { const font = CHINESE_FONTS.find(item => item.id === id); if (font) void loadFont(font).catch(() => undefined); }); }

export default function ChineseFontSettings({ value, onChange, quickFonts, onQuickFontsChange }: { value: ChineseFontId; onChange: (value: ChineseFontId) => void; quickFonts: ChineseFontId[]; onQuickFontsChange: (value: ChineseFontId[]) => void }) {
  const [sample, setSample] = useState(() => displayHanzi(SAMPLE));
  const groups = [
    { title: "宋体 · sòngtǐ", description: "Klassiek drukschrift", difficulty: "Zeer goed leesbaar", ids: ["default","xiaowei"] },
    { title: "黑体 · hēitǐ", description: "Modern schreefloos drukschrift", difficulty: "Zeer goed leesbaar", ids: ["sans","qingke"] },
    { title: "仿宋 · fǎngsòng", description: "Elegant traditioneel drukschrift", difficulty: "Goed leesbaar", ids: ["fangsong"] },
    { title: "楷书 · kǎishū", description: "Regelmatig penseelschrift en verwante stijlen", difficulty: "Goed leesbaar", ids: ["wenkai","kai"] },
    { title: "手写体 · shǒuxiětǐ", description: "Modern handschrift", difficulty: "Goed leesbaar", ids: ["yozai","jason1","jason8"] },
    { title: "圆体 · yuántǐ", description: "Afgeronde, speelse vormen", difficulty: "Goed leesbaar", ids: ["kuaile"] },
    { title: "行书 · xíngshū", description: "Vloeiend, halfcursief handschrift", difficulty: "Moeilijker", ids: ["zhimang","longcang"] },
    { title: "草书 · cǎoshū", description: "Sterk cursieve kalligrafie", difficulty: "Zeer moeilijk", ids: ["liujian"] },
    { title: "狂草 · kuángcǎo", description: "Extreme, expressieve cursieve kalligrafie", difficulty: "Extreem moeilijk", ids: ["kuangcao"] },
    { title: "隶书 · lìshū", description: "Kanselarijschrift en verwante vormen", difficulty: "Moeilijker", ids: ["lishu"] },
    { title: "篆书 · zhuànshū", description: "Historisch zegelschrift", difficulty: "Zeer moeilijk", ids: ["seal"] },
  ];
  const [previewState, setPreviewState] = useState<Partial<Record<ChineseFontId, "loading" | "ready" | "error">>>({});
  useEffect(() => {
    CHINESE_FONTS.forEach(font => {
      setPreviewState(current => ({ ...current, [font.id]: "loading" }));
      void loadFont(font)
        .then(async () => {
          if (document.fonts?.load) await document.fonts.load(`400 26px "${font.family}"`, displayHanzi(SAMPLE));
        })
        .then(() => setPreviewState(current => ({ ...current, [font.id]: "ready" })))
        .catch(() => setPreviewState(current => ({ ...current, [font.id]: "error" })));
    });
  }, []);
  return (
    <div className="chinese-font-settings">
      <section className="settings-card chinese-font-content">
        
        <label className="settings-sample-input"><strong>Voorbeeldtekst</strong><input value={sample} maxLength={70} onChange={event => setSample(event.target.value)} placeholder={displayHanzi(SAMPLE)}/></label>
        <p className="settings-footnote">Vink aan welke lettertypes je met de knop 字 tijdens het oefenen wilt doorlopen. Je standaardlettertype is altijd inbegrepen. Ontbrekende karakters verschijnen in het standaardlettertype.</p>
        {groups.map(group => <section key={group.title}><h3>{group.title}</h3><p className="chinese-font-group-description">{group.description} · {group.difficulty}</p><div className="chinese-font-options" role="group" aria-label={group.title}>
          {CHINESE_FONTS.filter(font => group.ids.includes(font.id)).map(font => <div key={font.id} className="settings-font-item">
            <button type="button" className="chinese-font-option" aria-pressed={value === font.id}
              onClick={() => onChange(font.id)}>
              <span className="chinese-font-heading">
                <strong>{font.name}</strong>
                <span className="chinese-font-radio" aria-hidden="true">{value === font.id ? "●" : "○"}</span>
              </span>
              <span className="chinese-font-description">{font.style}</span>
              <span className="chinese-font-sample" lang={scriptLang()} style={{ fontFamily: fontStack(font) }}>
                {sample || displayHanzi(SAMPLE)}
                {previewState[font.id] !== "ready" && <small lang="nl" style={{ display: "block", fontFamily: "system-ui, sans-serif", fontSize: 11 }}>{previewState[font.id] === "error" ? "Laden mislukt" : "Lettertype laden…"}</small>}
              </span>
            </button>
            <label className="settings-font-random"><input type="checkbox" aria-label={`${font.name} in oefentoggle`} checked={font.id === value || quickFonts.includes(font.id)} disabled={font.id === value} onChange={event => onQuickFontsChange(event.target.checked ? [...quickFonts, font.id] : quickFonts.filter(id => id !== font.id))}/> {font.id === value ? "Standaard in toggle" : "In oefentoggle"}</label>
          </div>)}
        </div></section>)}
        
      </section>
    </div>
  );
}
