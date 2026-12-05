import type { Word } from "../types";

type PromptWord = Pick<Word, "hanzi" | "pinyin" | "meaningNl" | "level" | "custom">;
const STORAGE_KEY = "chinees.chatgpt-word-prompt.v1";

export const DEFAULT_WORD_PROMPT = [
    "Ik leer Mandarijn (vereenvoudigde karakters) en wil dit woord goed begrijpen en onthouden.",
    "Woord: {hanzi}",
    "Pinyin: {pinyin}",
    "Betekenis in mijn woordenlijst: {betekenis}",
    "Niveau in mijn woordenlijst: {hsk}",
    "",
    "Antwoord in het Nederlands, compact maar inhoudelijk grondig, met deze vaste structuur:",
    "1. Betekenis: letterlijke en gangbare betekenis; nuances en eventuele correctie van mijn woordenlijst.",
    "2. Grammatica: woordsoort, gebruik, zinspositie, typische constructies en verwarring met vergelijkbare woorden.",
    "3. Etymologie: analyse per karakter, radicaal, betekenisgevende en klankgevende componenten, oorspronkelijke betekenis en historische ontwikkeling voor zover betrouwbaar bekend. Maak expliciet onderscheid tussen bewezen etymologie, onzekerheid en moderne interpretatie.",
    "4. Ezelsbruggetjes: per karakter een concrete visuele of verhalende mnemonic, plus een geheugensteun voor het volledige woord en eventueel de uitspraak. Benoem verzonnen associaties als geheugensteuntjes, niet als etymologie.",
    "5. Tonen: per lettergreep de pinyin met accent, toonnummer en toonverloop (1 vlak, 2 stijgend, 3 laag/dalend-stijgend, 4 dalend, 5 neutraal). Leg eventuele toonverandering in natuurlijke spraak uit en geef een passende toonmnemonic. Gebruik groen voor toon 1, blauw voor 2, oranje voor 3, rood voor 4 en grijs voor 5, eventueel met gekleurde symbolen.",
    "6. Voorbeelden: 2 à 3 korte natuurlijke zinnen met het doelwoord, telkens in hanzi, pinyin en Nederlands. {niveauRegel}",
    "7. Vertaaloefeningen: geef precies vijf nieuwe, natuurlijke zinnen waarin het doelwoord centraal staat. Drie van Nederlands naar Mandarijn en twee van Mandarijn naar Nederlands. Varieer de context en grammaticale constructie, van eenvoudig naar iets moeilijker. {niveauRegel} Geef bij de Chinees-Nederlandse oefeningen alleen hanzi, zonder pinyin. Nummer de vijf oefeningen en toon nog geen oplossingen of hints die het antwoord verklappen. Wacht op mijn antwoorden, verbeter ze daarna met uitleg, correcte hanzi, pinyin en vertaling; accepteer ook andere natuurlijke formuleringen.",
    "Verzin geen historische feiten. Stem de uitleg af op het niveau van het gekozen woord."
  ].join("\n");

export function loadWordPromptTemplate(): string {
  try {
    return localStorage.getItem(STORAGE_KEY)?.trim() || DEFAULT_WORD_PROMPT;
  } catch {
    return DEFAULT_WORD_PROMPT;
  }
}

export function saveWordPromptTemplate(template: string): void {
  if (!template.trim()) throw new Error("De prompt mag niet leeg zijn.");
  if (template.trim() === DEFAULT_WORD_PROMPT) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, template.trim());
}

export function wordExplanationPrompt(word: PromptWord, template = loadWordPromptTemplate()): string {
  const level = word.custom ? null : "HSK " + word.level;
  const vocabularyRule = level
    ? "Gebruik voornamelijk woordenschat en grammatica van " + level + " of lager (volgens het nieuwe HSK-systeem met niveaus 1 t/m 9). Markeer uitzonderlijke woorden boven dit niveau met hun HSK-niveau en vertaling, of vermeld het als het niveau onzeker is."
    : "Dit is een eigen woord zonder betrouwbaar vastgesteld HSK-niveau. Schat het passende HSK-niveau in, benoem die schatting en gebruik voornamelijk woordenschat en grammatica van dat niveau of lager. Markeer moeilijkere woorden en geef hun vertaling.";
  const values: Record<string, string> = {
    hanzi: word.hanzi, pinyin: word.pinyin, betekenis: word.meaningNl,
    hsk: level ?? "eigen woord, geen vastgesteld HSK-niveau", niveauRegel: vocabularyRule,
  };
  return template.replace(/\{(hanzi|pinyin|betekenis|hsk|niveauRegel)\}/g, (_, key: string) => values[key]);
}

export function wordExplanationUrl(word: PromptWord, template = loadWordPromptTemplate()): string {
  return "https://chatgpt.com/?q=" + encodeURIComponent(wordExplanationPrompt(word, template));
}
