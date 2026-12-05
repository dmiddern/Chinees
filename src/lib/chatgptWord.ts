import type { Word } from "../types";

export function wordExplanationPrompt(word: Pick<Word, "hanzi" | "pinyin" | "meaningNl">): string {
  return [
    "Ik leer Mandarijn (vereenvoudigde karakters) en wil dit woord goed begrijpen en onthouden.",
    "Woord: " + word.hanzi,
    "Pinyin: " + word.pinyin,
    "Betekenis in mijn woordenlijst: " + word.meaningNl,
    "",
    "Antwoord in het Nederlands, compact maar inhoudelijk grondig, met deze vaste structuur:",
    "1. Betekenis: letterlijke en gangbare betekenis; nuances en eventuele correctie van mijn woordenlijst.",
    "2. Grammatica: woordsoort, gebruik, zinspositie, typische constructies en verwarring met vergelijkbare woorden.",
    "3. Etymologie: analyse per karakter, radicaal, betekenisgevende en klankgevende componenten, oorspronkelijke betekenis en historische ontwikkeling voor zover betrouwbaar bekend. Maak expliciet onderscheid tussen bewezen etymologie, onzekerheid en moderne interpretatie.",
    "4. Ezelsbruggetjes: per karakter een concrete visuele of verhalende mnemonic, plus een geheugensteun voor het volledige woord en eventueel de uitspraak. Benoem verzonnen associaties als geheugensteuntjes, niet als etymologie.",
    "5. Tonen: per lettergreep de pinyin met accent, toonnummer en toonverloop (1 vlak, 2 stijgend, 3 laag/dalend-stijgend, 4 dalend, 5 neutraal). Leg eventuele toonverandering in natuurlijke spraak uit en geef een passende toonmnemonic. Gebruik groen voor toon 1, blauw voor 2, oranje voor 3, rood voor 4 en grijs voor 5, eventueel met gekleurde symbolen.",
    "6. Voorbeelden: 2 à 3 korte natuurlijke zinnen, bij voorkeur met HSK 1-woorden, telkens in hanzi, pinyin en Nederlands. Markeer eventuele woorden boven HSK 1.",
    "Verzin geen historische feiten. Houd de uitleg geschikt voor een beginnende leerder."
  ].join("\n");
}

export function wordExplanationUrl(word: Pick<Word, "hanzi" | "pinyin" | "meaningNl">): string {
  return "https://chatgpt.com/?q=" + encodeURIComponent(wordExplanationPrompt(word));
}
