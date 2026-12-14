import { pronunciationForms } from "../lib/practiceDirections";
import type { SandhiPart } from "../lib/sandhiCore.mjs";

function ToneLine({ parts, spoken = false }: {parts: SandhiPart[]; spoken?: boolean}) {
  return <>{parts.map((part,index) => <span key={index}
    className={spoken && part.changed ? "tone-shifted" : undefined}
    style={{color:part.tone >= 1 && part.tone <= 4 ? "var(--tone-" + part.tone + ")" : undefined}}
    title={spoken && part.changed && part.tone === 5 ? "Neutrale toon (0)" : undefined}>
    {part.text}{spoken && part.changed && part.tone === 5 && <sup className="neutral-tone-mark">0</sup>}
  </span>)}</>;
}

export default function TonePinyin({ hanzi, pinyin }: {hanzi: string; pinyin: string}) {
  const forms = pronunciationForms(hanzi,pinyin);
  return <span className="tone-pinyin" data-base-pinyin={forms.base}>
    <span className="tone-base-line"><ToneLine parts={forms.baseParts}/></span>
    {forms.changed && <span className="tone-detail tone-spoken-line" aria-label={(forms.complex ? "Mogelijke uitspraak: " : "Uitspraak: ") + forms.spoken}><span className="tone-parenthesis">(</span><ToneLine parts={forms.spokenParts} spoken/><span className="tone-parenthesis">)</span></span>}
    {forms.complex && <span className="tone-detail tone-label tone-uncertainty">Derde tonen kunnen variëren volgens woordgroepering.</span>}
    {forms.changed && forms.unknownNeutral && <span className="tone-detail tone-label tone-uncertainty">Niet alle basistonen zijn eenduidig.</span>}
  </span>;
}
