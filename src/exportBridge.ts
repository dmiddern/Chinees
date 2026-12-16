import { displayWordHanzi } from "./lib/scriptMode";
import { wordsData } from "./data/words";

declare global {
  interface Window {
    __chineesWords?: typeof wordsData;
    __chineesDisplayWord?: typeof displayWordHanzi;
  }
}

window.__chineesWords = wordsData;
window.__chineesDisplayWord = displayWordHanzi;
window.dispatchEvent(new Event("chinees:words-ready"));

export {};
