import { useEffect, useState } from "react";
import "./ChineseFontSettings.css";

const CHINESE_FONTS = [
  { id: "default", name: "Standaard · Noto Serif SC", style: "Klassiek boekschrift · 宋体", family: "Noto Serif SC" },
  { id: "sans", name: "Noto Sans SC", style: "Strak modern drukschrift · 黑体", family: "Noto Sans SC" },
  { id: "wenkai", name: "LXGW WenKai GB", style: "Sierlijk, helder handschrift · 文楷", family: "LXGW WenKai GB" },
  { id: "fangsong", name: "Zhuque Fangsong", style: "Fijn, elegant klassiek schrift · 仿宋", family: "Zhuque Fangsong" },
  { id: "yozai", name: "Yozai", style: "Vriendelijk, natuurlijk handschrift", family: "Yozai" },
  { id: "kai", name: "Ma Shan Zheng", style: "Klassiek penseelschrift · 楷书", family: "Ma Shan Zheng" },
  { id: "xiaowei", name: "ZCOOL XiaoWei", style: "Elegant, decoratief drukschrift", family: "ZCOOL XiaoWei" },
  { id: "kuaile", name: "ZCOOL KuaiLe", style: "Speels en afgerond", family: "ZCOOL KuaiLe" },
  { id: "qingke", name: "ZCOOL QingKe HuangYou", style: "Geometrisch en hoekig", family: "ZCOOL QingKe HuangYou" },
  { id: "longcang", name: "Long Cang", style: "Los, expressief handschrift", family: "Long Cang" },
  { id: "liujian", name: "Liu Jian Mao Cao", style: "Snelle, cursieve kalligrafie", family: "Liu Jian Mao Cao" },
] as const;

export type ChineseFontId = typeof CHINESE_FONTS[number]["id"];
type ChineseFont = typeof CHINESE_FONTS[number];

const FALLBACK = '"Songti SC", "PingFang SC", serif';
const SAMPLE = "我爱学中文，今天很开心。";

export function normalizeChineseFont(value: unknown): ChineseFontId {
  return CHINESE_FONTS.find(font => font.id === value)?.id ?? "default"; // Includes migration from the old serif option.
}

function fontStack(font: ChineseFont): string {
  return font.family ? `"${font.family}", ${FALLBACK}` : FALLBACK;
}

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

export function fontLabel(id: ChineseFontId) { return CHINESE_FONTS.find(font => font.id === id)?.name ?? "Standaard"; }
export function preloadChineseFonts(ids: ChineseFontId[]) { ids.forEach(id => { const font = CHINESE_FONTS.find(item => item.id === id); if (font) void loadFont(font).catch(() => undefined); }); }
export function exerciseFont(ids: ChineseFontId[], key: string) { let hash = 0; for (const char of key) hash = (Math.imul(31, hash) + char.charCodeAt(0)) >>> 0; return fontStack(CHINESE_FONTS.find(font => font.id === ids[hash % ids.length]) ?? CHINESE_FONTS[0]); }

export default function ChineseFontSettings({ value, onChange, randomFonts, onRandomFontsChange }: { value: ChineseFontId; onChange: (value: ChineseFontId) => void; randomFonts: ChineseFontId[]; onRandomFontsChange: (value: ChineseFontId[]) => void }) {
  const [sample, setSample] = useState(SAMPLE);
  const groups = [{ title: "Drukschrift", ids: ["default","sans","fangsong","xiaowei","qingke","kuaile"] }, { title: "Handschrift", ids: ["wenkai","yozai"] }, { title: "Kalligrafie", ids: ["kai","longcang","liujian"] }];
  const [previewState, setPreviewState] = useState<Partial<Record<ChineseFontId, "loading" | "ready" | "error">>>({});
  useEffect(() => {
    CHINESE_FONTS.forEach(font => {
      setPreviewState(current => ({ ...current, [font.id]: "loading" }));
      void loadFont(font)
        .then(async () => {
          if (document.fonts?.load) await document.fonts.load(`400 26px "${font.family}"`, SAMPLE);
        })
        .then(() => setPreviewState(current => ({ ...current, [font.id]: "ready" })))
        .catch(() => setPreviewState(current => ({ ...current, [font.id]: "error" })));
    });
  }, []);
  return (
    <div className="chinese-font-settings">
      <section className="settings-card chinese-font-content">
        <p className="chinese-font-note">Kies hoe de Chinese karakters worden weergegeven. De keuze wordt automatisch bewaard op dit toestel.</p>
        <label className="settings-sample-input"><strong>Voorbeeldtekst</strong><input value={sample} maxLength={70} onChange={event => setSample(event.target.value)} placeholder={SAMPLE}/></label>
        <p className="settings-footnote">Vink minstens twee lettertypes aan om ze tijdens woordoefeningen af te wisselen. Zonder selectie blijft je vaste lettertype actief.</p>
        {groups.map(group => <section key={group.title}><h3>{group.title}</h3><div className="chinese-font-options" role="group" aria-label={group.title}>
          {CHINESE_FONTS.filter(font => group.ids.includes(font.id)).map(font => <div key={font.id} className="settings-font-item">
            <button type="button" className="chinese-font-option" aria-pressed={value === font.id}
              onClick={() => onChange(font.id)}>
              <span className="chinese-font-heading">
                <strong>{font.name}</strong>
                <span className="chinese-font-radio" aria-hidden="true">{value === font.id ? "●" : "○"}</span>
              </span>
              <span className="chinese-font-description">{font.style}</span>
              <span className="chinese-font-sample" lang="zh-CN" style={{ fontFamily: fontStack(font) }}>
                {sample || SAMPLE}
                {previewState[font.id] !== "ready" && <small lang="nl" style={{ display: "block", fontFamily: "system-ui, sans-serif", fontSize: 11 }}>{previewState[font.id] === "error" ? "Standaardweergave (laden mislukt)" : "Lettertype laden…"}</small>}
              </span>
            </button>
            <label className="settings-font-random"><input type="checkbox" checked={randomFonts.includes(font.id)} onChange={event => onRandomFontsChange(event.target.checked ? [...randomFonts, font.id] : randomFonts.filter(id => id !== font.id))}/> Afwisselen</label>
          </div>)}
        </div></section>)}
        {randomFonts.length > 0 && <button type="button" className="button secondary-button" onClick={() => onRandomFontsChange([])}>Stop afwisselen</button>}
        <p className="chinese-font-note">Lettertypes worden vanuit de app geladen. Zhuque Fangsong is een testversie. Bij ontbrekende karakters wordt een leesbaar standaardlettertype gebruikt. Schrijfvolgorde en toonkleuren blijven ongewijzigd.</p>
      </section>
    </div>
  );
}
