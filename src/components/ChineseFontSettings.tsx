import "./ChineseFontSettings.css";

const CHINESE_FONTS = [
  { id: "default", name: "Standaard", style: "Huidige weergave", family: "" },
  { id: "sans", name: "Noto Sans SC", style: "Strak modern drukschrift · 黑体", family: "Noto Sans SC" },
  { id: "serif", name: "Noto Serif SC", style: "Klassiek boekschrift · 宋体", family: "Noto Serif SC" },
  { id: "kai", name: "Ma Shan Zheng", style: "Klassiek penseelschrift · 楷书", family: "Ma Shan Zheng" },
  { id: "xiaowei", name: "ZCOOL XiaoWei", style: "Elegant, decoratief drukschrift", family: "ZCOOL XiaoWei" },
  { id: "kuaile", name: "ZCOOL KuaiLe", style: "Speels en afgerond", family: "ZCOOL KuaiLe" },
  { id: "qingke", name: "ZCOOL QingKe HuangYou", style: "Geometrisch en hoekig", family: "ZCOOL QingKe HuangYou" },
  { id: "longcang", name: "Long Cang", style: "Los, expressief handschrift", family: "Long Cang" },
  { id: "liujian", name: "Liu Jian Mao Cao", style: "Snelle, cursieve kalligrafie", family: "Liu Jian Mao Cao" },
] as const;

export type ChineseFontId = typeof CHINESE_FONTS[number]["id"];
type ChineseFont = typeof CHINESE_FONTS[number];

const FALLBACK = '"Noto Serif SC", "Songti SC", "PingFang SC", serif';
const SAMPLE = "我爱学中文，今天很开心。";

export function normalizeChineseFont(value: unknown): ChineseFontId {
  return CHINESE_FONTS.find(font => font.id === value)?.id ?? "default";
}

function fontStack(font: ChineseFont): string {
  return font.family ? `"${font.family}", ${FALLBACK}` : FALLBACK;
}

function loadFont(font: ChineseFont) {
  if (!font.family || document.getElementById(`chinese-font-${font.id}`)) return;
  const link = document.createElement("link");
  link.id = `chinese-font-${font.id}`;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.family).replace(/%20/g, "+")}&display=swap`;
  link.addEventListener("error", () => link.remove(), { once: true });
  document.head.append(link);
}

export function applyChineseFont(value: ChineseFontId) {
  const font = CHINESE_FONTS.find(item => item.id === value) ?? CHINESE_FONTS[0];
  loadFont(font);
  document.documentElement.dataset.chineseFont = font.id;
  document.documentElement.style.setProperty("--hanzi-font", fontStack(font));
}

export default function ChineseFontSettings({ value, onChange }: { value: ChineseFontId; onChange: (value: ChineseFontId) => void }) {
  return (
    <details className="settings-collapsible chinese-font-settings" onToggle={event => {
      if (event.currentTarget.open) CHINESE_FONTS.forEach(loadFont);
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
              <span className="chinese-font-sample" lang="zh-CN" style={{ fontFamily: fontStack(font) }}>{SAMPLE}</span>
            </button>
          ))}
        </div>
        <p className="chinese-font-note">Nieuwe lettertypes laden via internet. Bij ontbrekende karakters wordt een leesbaar standaardlettertype gebruikt. Schrijfvolgorde en toonkleuren blijven ongewijzigd.</p>
      </section>
    </details>
  );
}
