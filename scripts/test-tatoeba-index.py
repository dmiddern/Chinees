#!/usr/bin/env python3
"""Check all generated rows, HSK ceilings, direct-index integrity and deduplication."""
import glob
import importlib.util
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("importer", root / "scripts/import-tatoeba.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
words = {w["id"]: w for f in glob.glob(str(root/"src/data/words*.json")) for w in json.load(open(f,encoding="utf-8"))}
vocab = {}
for w in words.values():
    vocab[w["hanzi"]] = min(vocab.get(w["hanzi"],99),mod.level(w["level"]))
counts = {"nl":0,"en":0,"words":0}
levels = set()
for file in (root/"public/tatoeba").glob("*.json"):
    shard = json.load(open(file,encoding="utf-8"))
    assert shard["version"] == 1
    for wid, indices in shard["words"].items():
        word = words[int(wid)]
        assert int(wid)//mod.SHARD == int(file.stem)
        assert 1 <= len(indices) <= mod.LIMIT
        assert len(indices) == len(set(indices))
        levels.add(str(word["level"]))
        seen = set()
        for index in indices:
            sid, chinese, pinyin, translation, lang, owner, tid, trans_author, pinyin_author, simp_author, estimated = shard["rows"][index]
            assert sid > 0 and tid > 0 and chinese and pinyin and translation
            assert lang in ("nl","en")
            assert estimated <= mod.level(word["level"])
            tokens = mod.tokenize_sentence(chinese,vocab)
            assert tokens and any(token == word["hanzi"] for token,_,_ in tokens)
            assert estimated == max(vocab[token] for token,_,_ in tokens)
            assert mod.key(chinese) not in seen
            seen.add(mod.key(chinese))
            counts[lang] += 1
        counts["words"] += 1
assert levels == {"1","2","3","4","5","6","7-9"}
assert counts["words"] > 6000 and counts["nl"] > 5000 and counts["en"] > 0
assert mod.tokenize_run("银行",{"银":1,"行":1,"银行":3}) == [("银行",0,2)]
assert mod.tokenize_run("未知",{"知":1}) is None
print("Tatoeba index validated:",counts,"all HSK levels")
