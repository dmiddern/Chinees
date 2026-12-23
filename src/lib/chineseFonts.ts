export const CHINESE_FONTS = [
  { id: "default", name: "Standaard · Noto Serif SC", style: "Klassiek boekschrift · 宋体", family: "Noto Serif SC" },
  { id: "sans", name: "Noto Sans SC", style: "Strak modern drukschrift · 黑体", family: "Noto Sans SC" },
  { id: "wenkai", name: "LXGW WenKai GB", style: "Sierlijk, helder handschrift · 文楷", family: "LXGW WenKai GB" },
  { id: "fangsong", name: "Zhuque Fangsong (bèta)", style: "Fijn, elegant klassiek schrift · 仿宋", family: "Zhuque Fangsong" },
  { id: "jason1", name: "Jason Handwriting 1 · 清松手写体1", style: "Natuurlijk, afgerond handschrift met balpen", family: "Jason Handwriting 1" },
  { id: "jason8", name: "Jason Handwriting 8 · 清松手写体8", style: "Los, spontaan handschrift met balpen", family: "Jason Handwriting 8" },
  { id: "yozai", name: "Yozai", style: "Vriendelijk, natuurlijk handschrift", family: "Yozai" },
  { id: "kai", name: "Ma Shan Zheng", style: "Klassiek penseelschrift · 楷书", family: "Ma Shan Zheng" },
  { id: "xiaowei", name: "ZCOOL XiaoWei", style: "Elegant, decoratief drukschrift", family: "ZCOOL XiaoWei" },
  { id: "kuaile", name: "ZCOOL KuaiLe", style: "Speels en afgerond", family: "ZCOOL KuaiLe" },
  { id: "qingke", name: "ZCOOL QingKe HuangYou", style: "Geometrisch en hoekig", family: "ZCOOL QingKe HuangYou" },
  { id: "longcang", name: "Long Cang", style: "Los, expressief handschrift", family: "Long Cang" },
  { id: "liujian", name: "Liu Jian Mao Cao", style: "Snelle, cursieve kalligrafie", family: "Liu Jian Mao Cao" },
  { id: "kuangcao", name: "CaoShu Simp2Trad · 草书", style: "Expressieve cursieve kalligrafie naar Sun Guoting, door mikhailcai / LXGW. Vereenvoudigde invoer, traditionele schriftvormen.", family: "CaoShu Simp2Trad" },
  { id: "zhimang", name: "Zhi Mang Xing · 志莽行书", style: "Traditioneel vloeiend penseelschrift", family: "Zhi Mang Xing" },
  { id: "ramega", name: "Ramega Zhang Qingping · 瑞美加张清平硬笔行书", style: "Vloeiend, halfcursief penhandschrift", family: "Ramega ZhangQingpingYingbiXingshu" },
  { id: "shangqian", name: "Pingfang Shangshangqian · 平方上上谦体", style: "Snel, compact penhandschrift met verbonden streken", family: "PING FANG SHAGN SHANG QIAN" },
  { id: "lishu", name: "Alimama DaoLiTi · 阿里妈妈刀隶体", style: "Modern lettertype tussen kanselarijschrift en regulier schrift; © Alibaba", family: "Alimama DaoLiTi" },
  { id: "seal", name: "Jingfeng Zhongshan · 敬峰中山王篆", style: "Historisch zegelschrift; beperkt aantal karakters, overige in standaardlettertype", family: "JFZSKSealScript" },
] as const;

export type ChineseFontId = typeof CHINESE_FONTS[number]["id"];
export type ChineseFont = typeof CHINESE_FONTS[number];

const FALLBACK = '"Songti SC", "PingFang SC", serif';

export function normalizeChineseFont(value: unknown): ChineseFontId {
  return CHINESE_FONTS.find(font => font.id === value)?.id ?? "default"; // Includes migration from the old serif option.
}

export function fontStack(font: ChineseFont): string {
  return font.family ? `"${font.family}", ${FALLBACK}` : FALLBACK;
}


export const DEFAULT_QUICK_FONTS: ChineseFontId[] = ["longcang", "kuangcao"];
export type QuickFontMode = "normal" | ChineseFontId;

export function normalizeQuickFonts(value: unknown): ChineseFontId[] {
  if (!Array.isArray(value)) return [...DEFAULT_QUICK_FONTS];
  return [...new Set(value.filter((id): id is ChineseFontId => CHINESE_FONTS.some(font => font.id === id)))];
}

export function quickFontCycle(defaultFont: ChineseFontId, selected: ChineseFontId[]): QuickFontMode[] {
  return ["normal", ...normalizeQuickFonts(selected).filter(id => id !== defaultFont)];
}

export function resolveQuickFont(mode: QuickFontMode, defaultFont: ChineseFontId, selected: ChineseFontId[]): QuickFontMode {
  return quickFontCycle(defaultFont, selected).includes(mode) ? mode : "normal";
}

export function nextQuickFont(mode: QuickFontMode, defaultFont: ChineseFontId, selected: ChineseFontId[]): QuickFontMode {
  const cycle = quickFontCycle(defaultFont, selected);
  const index = cycle.indexOf(mode);
  return cycle[(Math.max(0, index) + 1) % cycle.length];
}

export function chineseFontStack(id: ChineseFontId): string {
  return fontStack(CHINESE_FONTS.find(font => font.id === id) ?? CHINESE_FONTS[0]);
}

export function fontLabel(id: ChineseFontId) {
  return CHINESE_FONTS.find(font => font.id === id)?.name ?? "Standaard";
}
