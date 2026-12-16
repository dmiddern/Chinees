import HanziWriter from "hanzi-writer";
import { loadHanziPracticeSettings } from "./hanziPracticeSettings";
const HANZI = /[\u3400-\u9fff]/;

declare global {
  interface Window {
    __strokeQuizPatchInstalled?: boolean;
  }
}

function addStyles() {
  if (document.getElementById("stroke-quiz-patch-css")) return;
  const style = document.createElement("style");
  style.id = "stroke-quiz-patch-css";
  style.textContent = `
    .stroke-quiz-practice{margin:12px 0 14px;padding:14px;border:1px solid #ddd8d2;border-radius:18px;background:#fffdfa;min-width:0}
    .stroke-quiz-row{display:grid;grid-template-columns:1fr;gap:12px;min-width:0;width:100%}
    .stroke-quiz-row[data-count="2"]{grid-template-columns:repeat(2,minmax(0,1fr))}
    .stroke-quiz-row[data-count="3"],.stroke-quiz-row[data-count="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}
    .stroke-quiz-box{display:grid;grid-template-rows:auto 2.7em;gap:7px;min-width:0;width:100%;align-content:start}
    .stroke-quiz-target{width:100%;max-width:100%;aspect-ratio:1;border:1.5px solid #cfc8c0;border-radius:15px;background:#fff;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;min-width:0}
    .stroke-quiz-target svg{touch-action:none;display:block;max-width:100%}
    .stroke-quiz-status{text-align:center;color:#6d6863;height:2.7em;font-size:.88rem;line-height:1.25;min-width:0;max-width:100%;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:0 .25em;box-sizing:border-box}
    .stroke-quiz-status.is-error{color:#a54438;font-weight:700}
    .stroke-quiz-status.is-complete{color:#39705d;font-weight:700}
  `;
  document.head.append(style);
}

function installQuiz(
  target: HTMLElement,
  character: string,
  status: HTMLElement,
  onComplete: (mistakes: number) => void,
  completedMistakes?: number,
) {
  const start = () => {
    if (!target.isConnected || target.dataset.ready === "true") return;
    const measured = Math.floor(target.getBoundingClientRect().width);
    if (measured < 40) {
      requestAnimationFrame(start);
      return;
    }

    target.dataset.ready = "true";
    const size = measured;
    const settings = loadHanziPracticeSettings();
    const missesPerStroke = new Map<number, number>();

    const writer = HanziWriter.create(target, character, {
      width: size,
      height: size,
      padding: 12,
      showCharacter: completedMistakes !== undefined,
      showOutline: false,
      strokeColor: "#373534",
      radicalColor: "#a66a57",
      drawingColor: "#373534",
      drawingWidth: settings.drawingWidth,
      strokeAnimationSpeed: settings.strokeAnimationSpeed,
      strokeHighlightSpeed: settings.strokeHighlightSpeed,
      strokeFadeDuration: settings.strokeFadeDuration,
      delayBetweenStrokes: settings.delayBetweenStrokes,
      delayBetweenLoops: settings.delayBetweenLoops,
      highlightColor: "#b06b55",
      highlightCompleteColor: "#39705d",
      onLoadCharDataError: () => { status.className = "stroke-quiz-status is-error"; status.textContent = "Geen schrijfdata beschikbaar"; },
      charDataLoader: async (char) => {
        const response = await fetch(`/hanzi-data/${encodeURIComponent(char)}.json`);
        if (!response.ok) throw new Error(`Geen schrijfdata voor ${char}`);
        return response.json();
      },
    });

    if (completedMistakes !== undefined) {
      status.className = "stroke-quiz-status is-complete";
      status.textContent = completedMistakes === 0 ? "Perfect, foutloos" : `Klaar, ${completedMistakes} fout${completedMistakes === 1 ? "" : "en"}`;
      return;
    }

    writer.quiz({
      showHintAfterMisses: settings.showHintAfterMisses,
      markStrokeCorrectAfterMisses: settings.markStrokeCorrectAfterMisses,
      highlightOnComplete: settings.highlightOnComplete,
      leniency: settings.leniency,
      quizStartStrokeNum: settings.quizStartStrokeNum,
      acceptBackwardsStrokes: settings.acceptBackwardsStrokes,
      onMistake: (data) => {
        target.dataset.writingAttempted = "true";
        const count = (missesPerStroke.get(data.strokeNum) || 0) + 1;
        missesPerStroke.set(data.strokeNum, count);
        status.className = "stroke-quiz-status is-error";
        const hint = settings.showHintAfterMisses;
        status.textContent = hint && count >= hint ? "Hint getoond" : `Niet juist · poging ${count}${hint ? "/" + hint : ""}`;
      },
      onCorrectStroke: (data) => {
        target.dataset.writingAttempted = "true";
        missesPerStroke.delete(data.strokeNum);
        status.className = "stroke-quiz-status";
        status.textContent = `Juist — streek ${data.strokeNum + 1}`;
      },
      onComplete: (summary) => {
        target.dataset.writingAttempted = "true";
        status.className = "stroke-quiz-status is-complete";
        status.textContent = summary.totalMistakes === 0
          ? "Perfect — foutloos"
          : `Klaar — ${summary.totalMistakes} fout${summary.totalMistakes === 1 ? "" : "en"}`;
        onComplete(summary.totalMistakes);
      },
    });
  };

  requestAnimationFrame(start);
}

function enhancePractice() {
  const card = document.querySelector(".flashcard") as HTMLElement | null;
  const hanzi = card?.dataset.writingHanzi;
  const existing = document.querySelector(".stroke-quiz-practice") as HTMLElement | null;

  document.querySelectorAll(".blank-practice").forEach((element) => element.remove());

  if (!card || !hanzi) {
    existing?.remove();
    return;
  }

  const wordKey = (card.dataset.exerciseKey || "") + "|" + hanzi;
  const completedMistakes: number[] | undefined = card.dataset.writingCompleted !== undefined
    ? JSON.parse(card.dataset.writingCompleted)
    : undefined;
  if (existing?.dataset.wordId === wordKey && card.contains(existing)) {
    return;
  }

  existing?.remove();
  delete card.dataset.writingCorrect;
  delete card.dataset.writingMistakes;

  const wrapper = document.createElement("section");
  wrapper.className = "stroke-quiz-practice";
  wrapper.dataset.wordId = wordKey;
  wrapper.setAttribute("aria-label", "Interactieve schrijfoefening");

  const characters = [...hanzi].filter((character) => HANZI.test(character));

  const row = document.createElement("div");
  row.className = "stroke-quiz-row";
  row.dataset.count = String(characters.length);

  const results = new Map<number, number>();
  const exerciseKey = card.dataset.exerciseKey;

  characters.forEach((character, index) => {
    const box = document.createElement("div");
    box.className = "stroke-quiz-box";

    const target = document.createElement("div");
    target.className = "stroke-quiz-target";
    target.setAttribute("aria-label", `Schrijfoefening karakter ${index + 1}`);

    const status = document.createElement("div");
    status.className = "stroke-quiz-status";
    status.textContent = `Karakter ${index + 1} — teken streek 1`;

    box.append(target, status);
    row.append(box);
    installQuiz(target, character, status, (mistakes) => {
      if (!target.isConnected || !card.isConnected || card.dataset.exerciseKey !== exerciseKey) return;
      results.set(index, mistakes);
      if (results.size !== characters.length) return;

      window.dispatchEvent(new CustomEvent("chinees:writing-result", {
        detail: { key: exerciseKey, mistakes: characters.map((_, index) => results.get(index)!) },
      }));
    }, completedMistakes?.[index]);
  });

  wrapper.append(row);

  const reveal = card.querySelector(".reveal-button");
  const answer = card.querySelector(".answer-block");
  const host = card.querySelector(".combined-writing-target");
  if (host) host.append(wrapper);
  else if (reveal) (reveal.closest(".practice-answer-actions") || reveal).before(wrapper);
  else if (answer) answer.before(wrapper);
  else card.append(wrapper);
}

export function installStrokeQuizPatch() {
  if (window.__strokeQuizPatchInstalled) return;
  window.__strokeQuizPatchInstalled = true;
  addStyles();

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      enhancePractice();
      });
  };

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-exercise-key", "data-writing-hanzi", "data-writing-completed"] });
  window.addEventListener("storage", schedule);
  schedule();
}
