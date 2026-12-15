import { useState } from "react";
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

const externalStyles: Partial<Record<ChineseFontId, string>> = {
  wenkai: "https://cdn.jsdelivr.net/npm/lxgw-wenkai-gb-web@1.522.0/lxgwwenkaigb-regular/result.css",
  fangsong: "https://cdn.jsdelivr.net/npm/@free-fonts/zhuque-fangsong@1.0.0/zhuque-fangsong.css",
  yozai: "https://fontsapi.zeoseven.com/192/main/result.css",
};
const fontLoads = new Map<ChineseFontId, Promise<void>>();

function loadFont(font: ChineseFont): Promise<void> {
  const existing = fontLoads.get(font.id);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const link = document.createElement("link");
    link.id = `chinese-font-${font.id}`;
    link.rel = "stylesheet";
    link.href = externalStyles[font.id] ?? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.family).replace(/%20/g, "+")}&display=swap`;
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

export default function ChineseFontSettings({ value, onChange }: { value: ChineseFontId; onChange: (value: ChineseFontId) => void }) {
  const [previewState, setPreviewState] = useState<Partial<Record<ChineseFontId, "loading" | "ready" | "error">>>({});
  function loadPreviews() {
    CHINESE_FONTS.forEach(font => {
      setPreviewState(current => ({ ...current, [font.id]: "loading" }));
      void loadFont(font)
        .then(() => document.fonts.load(`400 26px "${font.family}"`, SAMPLE))
        .then(faces => setPreviewState(current => ({ ...current, [font.id]: faces.length ? "ready" : "error" })))
        .catch(() => setPreviewState(current => ({ ...current, [font.id]: "error" })));
    });
  }
  return (
    <details className="settings-collapsible chinese-font-settings" onToggle={event => {
      if (event.currentTarget.open) loadPreviews();
    }}>
      <summary><span>Chinese lettertypes</span><b aria-hidden="true">⌄</b></summary>
      <section className="settings-card chinese-font-content">
        <p className="chinese-font-note">Kies hoe de Chinese karakters worden weergegeven. De keuze wordt automatisch bewaard op dit toestel.</p>
        <div className="chinese-font-options" role="group" aria-label="Chinees lettertype">
          {CHINESE_FONTS.map(font => (
            <button key={font.id} type="button" className="chinese-font-option" aria-pressed={value === font.id}
              onClick={() => onChange(font.id)}>
              <span className="chinese-font-heading">
                <strong>{font.name}</strong>
                <span className="chinese-font-radio" aria-hidden="true">{value === font.id ? "●" : "○"}</span>
              </span>
              <span className="chinese-font-description">{font.style}</span>
              <span className="chinese-font-sample" lang="zh-CN" style={{ fontFamily: fontStack(font) }}>
                {previewState[font.id] === "ready" ? SAMPLE : <small lang="nl" style={{ fontFamily: "system-ui, sans-serif", fontSize: 12 }}>{previewState[font.id] === "error" ? "Voorbeeld niet beschikbaar" : "Lettertype laden…"}</small>}
              </span>
            </button>
          ))}
        </div>
        <p className="chinese-font-note">Lettertypes laden via internet. Zhuque Fangsong is een testversie. Bij ontbrekende karakters wordt een leesbaar standaardlettertype gebruikt. Schrijfvolgorde en toonkleuren blijven ongewijzigd.</p>
      </section>
    </details>
  );
}
