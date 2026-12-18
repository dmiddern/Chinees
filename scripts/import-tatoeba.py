#!/usr/bin/env python3
"""Build a lazy-loaded example index from Tatoeba's official weekly exports.

Download the four per-language detailed/transcription exports and links.tar.bz2
from https://tatoeba.org/en/downloads (see README), then:
    python3 scripts/import-tatoeba.py /path/to/exports

No generated data changes the existing authored examples. Use actual word-list
levels, select only complete vocabulary segmentations, and match the target's
reading against the source transcription. This is a conservative vocabulary
level estimate, not a certified HSK grammar classification.
"""
import bz2
import collections
import glob
import json
import re
import sys
import tarfile
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "tatoeba"
LIMIT = 5
SHARD = 500
HAN = re.compile(r"[\u3400-\u9fff]")
PUNCT = re.compile(r"[，。！？、；：,.!?;:「」『』“”‘’（）()…—－\-·\s]")
NUMERIC = re.compile(r"[a-züv:]+[0-5]", re.I)
SYLLABLE = re.compile(r"(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|ian|uai|uan|uen|üe|üan|ün|ai|ei|ao|ou|an|en|ia|ie|iu|in|ua|uo|ui|un|ue|[aeiouü])(?:r(?![aeiouü]))?|[mn](?=[0-5\s'’·-]|$)")
MARK = {"\u0304":"1","\u0301":"2","\u030c":"3","\u0300":"4"}

def level(value):
    return 7 if value == "7-9" else int(value)

def normalize_pinyin(value):
    """Same tone/syllable recognition as the app's practiceDirections parser."""
    plain, marks = "", {}
    for c in unicodedata.normalize("NFD", value.lower().replace("u:", "ü").replace("v", "ü")):
        if c == "\u0308":
            plain = plain[:-1] + "ü"
        elif c in MARK:
            marks[len(plain)-1] = MARK[c]
        else:
            plain += c
    result, offset = [], 0
    while offset < len(plain):
        if plain[offset].isspace() or plain[offset] in "'’·-":
            offset += 1
            continue
        match = SYLLABLE.match(plain, offset)
        if not match:
            return ()
        end = match.end()
        tones = [tone for i,tone in marks.items() if offset <= i < end]
        if len(tones) > 1:
            return ()
        tone = tones[0] if tones else "5"
        offset = end
        if offset < len(plain) and plain[offset] in "012345":
            digit = plain[offset] if plain[offset] != "0" else "5"
            if tones and digit != tone:
                return ()
            tone = digit
            offset += 1
        result.append(match.group() + tone)
    return tuple(result)

def mark_syllable(match):
    s = match.group()[:-1].lower().replace("u:", "ü").replace("v", "ü")
    tone = match.group()[-1]
    if tone in "05":
        return s
    if "a" in s:
        i = s.index("a")
    elif "e" in s:
        i = s.index("e")
    elif "ou" in s:
        i = s.index("o")
    else:
        i = max(0, max(s.rfind(v) for v in "aeiouü"))
    return unicodedata.normalize("NFC", s[:i+1] + ["", "\u0304", "\u0301", "\u030c", "\u0300"][int(tone)] + s[i+1:])

def display_pinyin(value):
    value = NUMERIC.sub(mark_syllable, value)
    return re.sub(r"\s+([,.!?;:])", r"\1", value).strip()

def author(value):
    return "" if value in ("", "\\N") else value

def lines(path):
    with bz2.open(path, "rt", encoding="utf-8") as file:
        for line in file:
            yield line.rstrip("\n").split("\t")

def read_paths(data_dir):
    return {key: data_dir / name for key, name in {
        "cmn": "cmn-detailed.tsv.bz2", "nld": "nld-detailed.tsv.bz2",
        "eng": "eng-detailed.tsv.bz2", "transcriptions": "cmn-transcriptions.tsv.bz2",
        "links": "links.tar.bz2"
    }.items()}

def tokenize_run(text, vocab):
    """Choose fewest unknown characters, then fewest (longest) lexical words.

    Segment against the entire HSK vocabulary first, so higher-level compounds
    cannot be disguised as a collection of easier individual characters.
    Unknown lexical items are never admitted.
    """
    n = len(text)
    best = [None] * (n + 1)
    best[n] = (0, 0, [])
    for i in range(n-1, -1, -1):
        for size in range(1, min(12, n-i)+1):
            token = text[i:i+size]
            entry = vocab.get(token)
            if not entry or best[i+size] is None:
                continue
            count, difficulty, tail = best[i+size]
            candidate = (count+1, difficulty+entry, [(token,i,i+size)] + tail)
            if best[i] is None or candidate[:2] < best[i][:2]:
                best[i] = candidate
    return None if best[0] is None else best[0][2]

def tokenize_sentence(sentence, vocab):
    if any(not HAN.fullmatch(c) and not PUNCT.fullmatch(c) for c in sentence):
        return None
    count, tokens = 0, []
    for run in re.findall(r"[\u3400-\u9fff]+", sentence):
        parsed = tokenize_run(run, vocab)
        if parsed is None:
            return None
        tokens.extend((token, count+start, count+end) for token,start,end in parsed)
        count += len(run)
    return tokens if 2 <= count <= 32 else None

def aligned_readings(sentence, transcription):
    syllables = [m.group().lower().replace("u:", "ü").replace("v", "ü") for m in NUMERIC.finditer(transcription)]
    syllables = [s[:-1]+"5" if s.endswith("0") else s for s in syllables]
    if re.search(r"[a-züv]", NUMERIC.sub("", transcription), re.I):
        return None
    hanzi = HAN.findall(sentence)
    reading = []
    pos = 0
    for syl in syllables:
        if pos >= len(hanzi):
            return None
        reading.append(syl)
        pos += 1
        if syl[:-1].endswith("r") and syl[:-1] != "er" and pos < len(hanzi) and hanzi[pos] == "儿":
            reading.append("")
            pos += 1
    return reading if pos == len(hanzi) else None

def key(text):
    return "".join(HAN.findall(text))

def run(data_dir):
    paths = read_paths(data_dir)
    words = sorted((w for p in glob.glob(str(ROOT/"src/data/words*.json"))
                    for w in json.load(open(p, encoding="utf-8"))), key=lambda w:w["id"])
    by_hanzi = collections.defaultdict(list)
    vocab = {}
    for w in words:
        h = w["hanzi"]
        if not h or not all(HAN.fullmatch(c) for c in h):
            continue
        vocab[h] = min(vocab.get(h, 99), level(w["level"]))
        variants = [normalize_pinyin(p.strip()) for p in re.split(r"[/;]",w["pinyin"])]
        by_hanzi[h].append((w, {v for v in variants if v}))
    curated = {}
    hsk1 = json.load(open(ROOT/"src/data/hsk1Examples.json",encoding="utf-8"))
    hsk2 = json.load(open(ROOT/"src/data/hsk2Examples.json",encoding="utf-8"))
    for w in words:
        existing = hsk1.get(w["hanzi"],[]) if w["level"] == 1 else hsk2.get(str(w["id"]),[]) if w["level"] == 2 else []
        curated[w["id"]] = {key(e["chinese"]) for e in existing}
    cmn = {int(r[0]): (r[2], author(r[3])) for r in lines(paths["cmn"]) if len(r) >= 4}
    simplified, pinyin = {}, {}
    for r in lines(paths["transcriptions"]):
        if len(r) < 5: continue
        idx = int(r[0])
        if r[2] == "Hans":
            simplified[idx] = (r[4], author(r[3]))
        elif r[2] == "Latn":
            # Prefer a user-reviewed transcription if multiple rows exist.
            if idx not in pinyin or (author(r[3]) and not pinyin[idx][1]):
                pinyin[idx] = (r[4], author(r[3]))
    print(f"Mandarin source: {len(cmn):,} sentences", flush=True)
    candidates = {}
    for sid, (original, owner) in cmn.items():
        chinese, simp_author = simplified.get(sid,(original,""))
        tokens = tokenize_sentence(chinese, vocab)
        if not tokens or sid not in pinyin: continue
        transcription, pinyin_author = pinyin[sid]
        readings = aligned_readings(chinese, transcription)
        if readings is None: continue
        sentence_level = max(vocab[t] for t,_,_ in tokens)
        targets = set()
        for token,start,end in tokens:
            actual = tuple(r for r in readings[start:end] if r)
            for w, variants in by_hanzi[token]:
                if sentence_level <= level(w["level"]) and actual in variants and key(chinese) not in curated[w["id"]]:
                    targets.add(w["id"])
        if targets:
            candidates[sid] = (chinese, owner, simp_author, display_pinyin(transcription), pinyin_author, sentence_level, targets)
    print(f"Level- and reading-compatible source sentences: {len(candidates):,}", flush=True)

    # Collect direct translation IDs from the official links export; no indirect
    # translations via English, so Dutch examples remain authentic pairs.
    links = collections.defaultdict(set)
    translation_ids = set()
    with tarfile.open(paths["links"], "r|bz2") as archive:
        for member in archive:
            if not member.isfile(): continue
            with archive.extractfile(member) as f:
                for line in f:
                    start = line.find(b"\t")
                    if start < 0: continue
                    a = int(line[:start])
                    if a in candidates:
                        b = int(line[start+1:])
                        links[a].add(b); translation_ids.add(b)
    print(f"Directly linked translation IDs: {len(translation_ids):,}", flush=True)
    translations = {}
    for lang in ("nld","eng"):
        for r in lines(paths[lang]):
            if len(r) < 4: continue
            idx = int(r[0])
            if idx in translation_ids and r[2].strip():
                translations[idx] = (r[2], author(r[3]), "nl" if lang == "nld" else "en")
    # Prefer Dutch, then reviewed pinyin, a natural short sentence, and stable ID.
    best_by_word = collections.defaultdict(list)
    for sid,(chinese,owner,simp_author,pin,pin_author,sentence_level,targets) in candidates.items():
        options = [(idx,translations[idx]) for idx in links.get(sid,()) if idx in translations]
        if not options: continue
        tid, (translation, trans_author, lang) = min(options,key=lambda x:(x[1][2]!="nl",len(x[1][0]),x[0]))
        row = [sid,chinese,pin,translation,lang,owner,tid,trans_author,pin_author,simp_author,sentence_level]
        length = len(key(chinese))
        score = (lang!="nl", not bool(pin_author), abs(length-10), length, sid)
        for wid in targets:
            best_by_word[wid].append((score,row))
    OUT.mkdir(parents=True,exist_ok=True)
    shards = {}
    counts = collections.Counter()
    all_ids = set()
    for w in words:
        wid = w["id"]
        selected, seen = [], set()
        for _, row in sorted(best_by_word.get(wid,()),key=lambda x:x[0]):
            signature = key(row[1])
            if signature in seen: continue
            seen.add(signature)
            selected.append(row)
            if len(selected) == LIMIT: break
        if not selected: continue
        shard = str(wid // SHARD)
        data = shards.setdefault(shard, {"version":1,"rows":[],"words":{},"_ids":{}})
        indices = []
        for row in selected:
            sid = row[0]
            if sid not in data["_ids"]:
                data["_ids"][sid] = len(data["rows"])
                data["rows"].append(row)
            indices.append(data["_ids"][sid]); all_ids.add(sid)
            counts["nl" if row[4]=="nl" else "en"] += 1
        data["words"][str(wid)] = indices
        counts["words"] += 1
        counts["level_"+str(w["level"])] += 1
    # Create all lexical shards (including empty ones) so no-match is not a request error.
    for shard in {str(w["id"] // SHARD) for w in words}:
        data = shards.get(shard,{"version":1,"rows":[],"words":{}})
        data.pop("_ids",None)
        (OUT/f"{shard}.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"Selected {sum(counts[x] for x in ('nl','en')):,} word/sentence pairs, {len(all_ids):,} unique sentences, {len(shards)} populated shards. {dict(counts)}",flush=True)

if __name__ == "__main__":
    run(Path(sys.argv[1]))
