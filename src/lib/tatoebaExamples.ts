import type { Word } from "../types";

export interface TatoebaExample {
  id: number;
  chinese: string;
  pinyin: string;
  translation: string;
  language: "nl" | "en";
  author: string;
  translationId: number;
  translationAuthor: string;
  pinyinAuthor: string;
  simplifiedAuthor: string;
  estimatedLevel: number;
}

type Row = [number, string, string, string, "nl" | "en", string, number, string, string, string, number];
type Shard = { version: 1; rows: Row[]; words: Record<string, number[]> };
const shards = new Map<number, Promise<Shard>>();
const shardSize = 500;

function readShard(id: number): Promise<Shard> {
  const cached = shards.get(id);
  if (cached) return cached;
  const request = fetch(`${import.meta.env.BASE_URL}tatoeba/${id}.json`).then(async response => {
    if (!response.ok) throw new Error("Tatoeba-voorbeelden niet beschikbaar");
    const data = await response.json() as Shard;
    if (data.version !== 1 || !Array.isArray(data.rows) || !data.words) throw new Error("Ongeldige Tatoeba-index");
    return data;
  }).catch(error => {
    shards.delete(id); // A temporary connection problem must not poison the cache.
    throw error;
  });
  shards.set(id, request);
  return request;
}

export async function extraExamplesForWord(word: Word): Promise<TatoebaExample[]> {
  if (word.custom) return [];
  const shard = await readShard(Math.floor(word.id / shardSize));
  const indices = shard.words[word.id] ?? [];
  const level = word.level === "7-9" ? 7 : word.level;
  return indices.flatMap(index => {
    const row = shard.rows[index];
    if (!row || row[10] > level) return [];
    const [id, chinese, pinyin, translation, language, author, translationId, translationAuthor, pinyinAuthor, simplifiedAuthor, estimatedLevel] = row;
    return [{ id, chinese, pinyin, translation, language, author, translationId, translationAuthor, pinyinAuthor, simplifiedAuthor, estimatedLevel }];
  });
}

export function tatoebaSentenceUrl(id: number) {
  return `https://tatoeba.org/en/sentences/show/${id}`;
}
