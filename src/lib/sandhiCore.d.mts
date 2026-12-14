export type SandhiPart = { text: string; tone: number; changed: boolean };
export type SandhiForms = {base: string; spoken: string; baseParts: SandhiPart[]; spokenParts: SandhiPart[]; changed: boolean; neutral: boolean; complex: boolean; unknownNeutral: boolean};
export function analyzeSandhi(hanzi: string, pinyin: string, parse: (chunk: string) => {text: string; tone: number; spelling: string}[], format: (text: string, spelling: string, tone: number) => string, neutralReading: (char: string, spelling: string) => number): SandhiForms | null;
