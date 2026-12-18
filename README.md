# Chinees

Mobiele PWA om meer dan 11.000 woorden van de nieuwe HSK-niveaus 1 tot en met 9 te leren.

## Functies

- Chinees naar Nederlands en Nederlands naar Chinees
- Afzonderlijke opvolging van betekenis, uitspraak en schrijfwijze
- Gespreide herhaling op basis van fouten en succesreeksen
- Uitspraak via de Chinese stem van het toestel
- Stroke-orderanimaties en schrijfoefeningen met foutcontrole
- Letterlijke betekenis per karakter als geheugensteun
- Zoekbare woordenlijst met meer dan 11.000 woorden
- Reclamevrije theoriegids met 32 onderwerpen van uitspraak en zinsbouw tot gevorderde grammatica
- Afzonderlijke opvolging van gelezen en begrepen theorieartikelen
- Lokale voortgang en offline PWA

## Lokaal starten

```bash
npm install
npm run dev
```

## Productiebuild

```bash
npm run build
```

De repository is voorbereid voor een Vite-deployment op Vercel.

## Extra voorbeeldzinnen (Tatoeba)

In het bestaande **Zinnen**-venster opent **Extra** de aanvullende voorbeelden.
De eigen HSK1/HSK2-zinnen en de bestaande voorbeeldlogica blijven ongewijzigd.
De app laadt de statische index pas wanneer Extra wordt geopend, zodat de
normale woordenlijst en oefenschermen niet zwaarder worden.

De snapshot (opgehaald op 18 december 2026) is afkomstig van de officiële
[Tatoeba-exports](https://tatoeba.org/en/downloads), met bron- en auteursvermelding
per Chinese zin en vertaling. Tekstgegevens: [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/).
De vereenvoudigde transcriptie en de pinyin-transcriptie worden uit dezelfde
bron gehaald; numerieke toonnotatie wordt omgezet naar toonmarkeringen.
Er worden geen Tatoeba-audiobestanden gekopieerd.

De import selecteert maximaal vijf zinnen per woord op basis van de HSK-woordenlijst
van de app. De volledige zin wordt gesegmenteerd tegen die lijst; onbekende
woorddelen, moeilijkere woorden en niet-passende lezingen worden uitgesloten.
Dit is een automatische woordenschatinschatting, geen officiële grammaticale
HSK-classificatie. Direct gekoppelde Nederlandse vertalingen krijgen voorrang,
met Engelse vertalingen als herkenbaar alternatief.

De index is reproduceerbaar met Python 3 (geen externe Python-pakketten).
Download de volgende officiële bestanden naar één lokale map en geef ze
de lokale namen uit het commando:

```sh
mkdir -p /tmp/tatoeba
cd /tmp/tatoeba
for lang in cmn nld eng; do
  curl -fL "https://downloads.tatoeba.org/exports/per_language/${lang}/${lang}_sentences_detailed.tsv.bz2" -o "${lang}-detailed.tsv.bz2"
done
curl -fL https://downloads.tatoeba.org/exports/per_language/cmn/cmn_transcriptions.tsv.bz2 -o cmn-transcriptions.tsv.bz2
curl -fL https://downloads.tatoeba.org/exports/links.tar.bz2 -o links.tar.bz2
# Terug in de repo:
python3 scripts/import-tatoeba.py /tmp/tatoeba
python3 scripts/test-tatoeba-index.py
```

De grote bronbestanden hoeven niet in Git; alleen de geselecteerde JSON-index
in `public/tatoeba/` wordt bewaard. Er is geen externe API of runtime-download
van Tatoeba nodig.
