import { exerciseKey, writingIsAccepted, recordPracticeResult, resultForms, resultGrade, toggleResultGrade, sessionScore, sessionMistakes, sessionPartScores, practicePartLabels, saveLastMistakes, loadLastMistakes, type PracticeScore, type PracticePartScore, type ResultReason, type PracticeResult } from "./lib/practiceResults";
import { applyPinyinTone, applyPinyinUmlaut } from "./lib/pinyinInput";
import TonePinyin from "./components/TonePinyin";
import CharacterExplorer, { ExplorerIcon } from "./components/CharacterExplorer";
import SoundExplorer, { SoundIcon } from "./components/SoundExplorer";
import { acceptedWordPinyin, baseHanziTones, basePinyin, formLabels, answerLabels, promptForms, availableAnswers, directionParts, makeDirection, isFlexible, checkSpelling, checkTones, isCombined, checkMeaning, directions, directionLabels, promptValue, matchingPromptWords, checkPinyinAnswer, pinyinFeedback, toneExerciseParts, toneExerciseAnswer, displayPinyinTones, normalizePinyin, pinyinToneSegments, dailyHanziTones } from "./lib/practiceDirections";
import type { PromptForm, AnswerForm } from "./lib/practiceDirections";
import { useEffect, useMemo, useRef, useState } from "react";
import ChineseFontSettings, { applyChineseFont, preloadChineseFonts } from "./components/ChineseFontSettings";
import { normalizeChineseFont, fontLabel, chineseFontStack, DEFAULT_QUICK_FONTS, normalizeQuickFonts, quickFontCycle, resolveQuickFont, nextQuickFont, type ChineseFontId, type QuickFontMode } from "./lib/chineseFonts";
import { WritingSettings, DataSettings, SettingsGroup, SettingsRow, SettingsToggle, type ThemePreference } from "./components/SettingsPanels";
import "./components/SettingsPanels.css";
import TonePaletteSettings, { normalizeTonePalette, applyTonePalette, type TonePalette } from "./components/TonePaletteSettings";
import { DEFAULT_WORD_PROMPT, loadWordPromptTemplate, saveWordPromptTemplate, wordExplanationPrompt, wordExplanationUrl } from "./lib/chatgptWord";
import { createPortal, flushSync } from "react-dom";
import { wordsData } from "./data/words";
import { displayHanzi, displayWordHanzi, setScriptMode, scriptLang, toSimplified, traditionalWord, type ScriptMode } from "./lib/scriptMode";
import { literalGlosses } from "./data/literalGlosses";
import { articleKinds, articleLevels, articleSources, articles, type Article, type ArticleKind, type ArticleLevel } from "./data/articles";
import HanziPractice, { StrokeOrderPreview } from "./components/HanziPractice";
import ListManager from "./components/ListManager";
import { loadArticleProgress, recordArticleQuiz, saveArticleProgress, updateArticleProgress, type ArticleProgressMap } from "./lib/articleProgress";
import { createCustomList, saveMistakesAsList, loadCustomLists, saveCustomLists, toggleWordInList, type CustomWordList } from "./lib/customLists";
import { exercisesForArticle, relatedWordsForArticle } from "./lib/course";
import { clearDailySets, createDailySet, loadDailySets, localDateKey, saveDailySets, type DailySet, type DailySetMap } from "./lib/dailySets";
import { dailySetKey, dailyWordLevels, dailyHistoryEntries, emptyDailySelection, selectedDailyKeys, selectAllDaily, toggleDailyLevel, toggleDailyList, mergeDailySets, type DailySelection } from "./lib/dailyHistory";
import { changeLearningDirection, createLearningSession, createFocusedLearningSession, advanceLearningSession, loadLearningSession, saveLearningSession, sessionMatches, createTestSession, testWordIds, TEST_SESSION_KEY, type LearningSession } from "./lib/learningSession";
import { emptyWordProgress, loadProgress, loadSettings, saveProgress, saveSettings, updateSkill, correctPracticeProgress } from "./lib/progress";
import { searchWords } from "./lib/search";
import { addCustomWord, loadCustomWords, type NewCustomWord } from "./lib/customWords";
import { speakMandarin } from "./lib/speech";
import { curatedExamplesForWord, examplesForWord } from "./lib/wordExamples";
import type { ContextualWordExample } from "./lib/wordExamples";
import { extraExamplesForWord, tatoebaSentenceUrl, type TatoebaExample } from "./lib/tatoebaExamples";
import type { Direction, HskLevel, ProgressMap, Skill, Word } from "./types";

type Tab = "home" | "learn" | "guide" | "words" | "lists" | "write" | "test" | "test-session" | "sentences" | "settings";

interface Settings {
  chineseFont: ChineseFontId;
  scriptMode: ScriptMode;
  hanziScale: number;
  pinyinScale: number;
  toneColors: boolean;
  tonePalette: TonePalette;
  quickFonts: ChineseFontId[];
  toneHints: boolean;
  showSandhi: boolean;
  dailyGoal: number;
  levels: HskLevel[];
  explorerLevels: HskLevel[] | null;
  soundExplorerLevels: HskLevel[] | null;
  direction: Direction;
  speechRate: number;
  drawingPrecision: "relaxed" | "normal" | "precise";
}

const words = [...(wordsData as Word[]), ...loadCustomWords()];
const hskLevels: HskLevel[] = [1, 2, 3, 4, 5, 6, "7-9"];
const DEFAULT_DAILY_GOAL = 5;
function normalizeDailyGoal(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(5, Math.min(50, Math.round(value / 5) * 5))
    : DEFAULT_DAILY_GOAL;
}
const singleCharacterMeanings = new Map(
  words
    .filter((word) => [...word.hanzi].length === 1)
    .map((word) => [word.hanzi, word.meaningNl.split(";")[0].trim()]),
);

function literalMeaning(word: Word) {
  if ([...word.hanzi].length === 1) return word.meaningNl.split(";")[0].trim();
  return [...word.hanzi]
    .filter((character) => /[\u3400-\u9fff]/.test(character))
    .map((character) => `${character} ${singleCharacterMeanings.get(character) || literalGlosses[character] || "betekenisdragend deel"}`)
    .join(" + ");
}
const defaultSettings: Settings = {
  chineseFont: "default",
  scriptMode: "simplified",
  hanziScale: 100,
  pinyinScale: 100,
  toneColors: true,
  tonePalette: {},
  quickFonts: [...DEFAULT_QUICK_FONTS],
  toneHints: false,
  showSandhi: true,
  dailyGoal: DEFAULT_DAILY_GOAL,
  levels: [1],
  explorerLevels: null,
  soundExplorerLevels: null,
  direction: "zh-nl",
  speechRate: 0.72,
  drawingPrecision: "normal",
};

type IconName = "test" | "learn" | "theory" | "words" | "lists" | "write" | "settings" | "plus" | "speaker" | "info" | "search" | "pencil" | "bookmark" | "bookmark-filled" | "save" | "share" | "copy" | "external" | "back";
function MonoIcon({ name, size = 22 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  return <svg {...common}>
    {name === "learn" && <><path d="M4 5.5h7a3 3 0 0 1 3 3V20a3 3 0 0 0-3-3H4z"/><path d="M20 5.5h-4a3 3 0 0 0-3 3M16 17h4V5.5"/></>}
    {name === "theory" && <><path d="M8 3h9l4 4v14H8z"/><path d="M17 3v5h4M11 12h7M11 16h7M4 7v14"/></>}
    {name === "words" && <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h6M7 17h9"/></>}
    {name === "lists" && <><path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1.5 1.5L7 4m-4 8 1.5 1.5L7 10m-4 8 1.5 1.5L7 16"/></>}
    {name === "test" && <><rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1" fill="var(--background)"/><path d="m8 11 2 2 4-4M8 17h8"/></>}
    {name === "write" && <><path d="M4 20h16M5 16l-.5 3.5L8 19l11-11-3-3z"/><path d="m14 7 3 3"/></>}
    {name === "settings" && <><circle cx="12" cy="12" r="3"/><path d="m19 13 2 1-1.5 3-2.1-.5c-.5.5-1 .8-1.6 1L15 20h-3l-.6-2.5c-.6-.2-1.2-.5-1.7-1l-2.1.5L6 14l2-1a7 7 0 0 1 0-2l-2-1 1.6-3 2.1.5c.5-.5 1.1-.8 1.7-1L12 4h3l.8 2.5c.6.2 1.1.5 1.6 1l2.1-.5L21 10l-2 1a8 8 0 0 1 0 2Z" transform="translate(-1.5)"/></>}
    {name === "plus" && <path d="M12 5v14M5 12h14"/>}
    {name === "back" && <path d="m15 5-7 7 7 7"/>}
    {name === "copy" && <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/></>}
    {name === "external" && <><path d="M13 4h7v7M20 4l-9 9"/><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"/></>}
    {name === "share" && <><path d="M12 15V3m-4 4 4-4 4 4"/><path d="M8 10H5v11h14V10h-3"/></>}
    {name === "save" && <><path d="M4 3h14l3 3v15H3V3z"/><path d="M7 3v7h10V3M7 21v-8h10v8M14 3v5"/></>}
    {(name === "bookmark" || name === "bookmark-filled") && <path d="M6 4.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V21l-6-4-6 4z" fill={name === "bookmark-filled" ? "currentColor" : "none"}/>} 
    {name === "speaker" && <><path d="M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6a8 8 0 0 1 0 12"/></>}
    {name === "info" && <><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></>}
    {name === "search" && <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>}
    {name === "pencil" && <><path d="m4 20 4-.8L20 7.2l-3.2-3.2L4.8 16zM15 6l3.2 3.2"/></>}
  </svg>;
}

const navItems: { id: Tab; label: string; icon: IconName }[] = [
  { id: "home", label: "Leren", icon: "learn" },
  { id: "guide", label: "Theorie", icon: "theory" },
  { id: "words", label: "Woorden", icon: "words" },
  { id: "sentences", label: "Zinnen", icon: "theory" },
  { id: "lists", label: "Lijsten", icon: "lists" },
  { id: "test", label: "Toets", icon: "test" },
];

function levelLabel(level: HskLevel, custom = false) {
  return custom ? "⊕" : `HSK ${level}`;
}

function App() {
  const [tab, setTab] = useState<Tab>("home");
  const inPractice = tab === "learn" || tab === "test-session";
  const [lastMainTab, setLastMainTab] = useState<Tab>("home");
  const [theme, setTheme] = useState<ThemePreference>(() => { const saved = localStorage.getItem("chinees.theme"); return saved === "light" || saved === "dark" ? saved : "system"; });
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => { const media = window.matchMedia("(prefers-color-scheme: dark)"); const change = () => setSystemDark(media.matches); media.addEventListener("change", change); return () => media.removeEventListener("change", change); }, []);
  const effectiveTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  const openSettings = () => { if (tab !== "settings") setLastMainTab(tab); setTab("settings"); };
  useEffect(() => { localStorage.setItem("chinees.theme", theme); document.documentElement.dataset.appTheme = effectiveTheme; }, [theme, effectiveTheme]);
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress());
  const [settings, setSettings] = useState<Settings>(() => {
    const { quickFonts, randomFonts, ...stored } = loadSettings({ ...defaultSettings, quickFonts: undefined as unknown, randomFonts: undefined as unknown });
    const scale = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? Math.min(140, Math.max(80, value)) : 100;
    const explorerLevels = Array.isArray(stored.explorerLevels) ? hskLevels.filter(level => stored.explorerLevels?.includes(level)) : null;
    const soundLevels = Array.isArray(stored.soundExplorerLevels) ? hskLevels.filter(level => stored.soundExplorerLevels?.includes(level)) : null;
    return { ...stored, soundExplorerLevels: soundLevels?.length ? soundLevels : null, explorerLevels: explorerLevels?.length ? explorerLevels : null, scriptMode: stored.scriptMode === "traditional" ? "traditional" : "simplified", dailyGoal: normalizeDailyGoal(stored.dailyGoal), chineseFont: normalizeChineseFont(stored.chineseFont), tonePalette: normalizeTonePalette(stored.tonePalette), hanziScale: scale(stored.hanziScale), pinyinScale: scale(stored.pinyinScale), quickFonts: normalizeQuickFonts(quickFonts ?? (Array.isArray(randomFonts) && randomFonts.length ? randomFonts : DEFAULT_QUICK_FONTS)) };
  });
  setScriptMode(settings.scriptMode);
  const [dailySets, setDailySets] = useState<DailySetMap>(() => loadDailySets());
  const [articleProgress, setArticleProgress] = useState<ArticleProgressMap>(() => loadArticleProgress());
  const [customLists, setCustomLists] = useState<CustomWordList[]>(() => loadCustomLists());
  const [learningSession, setLearningSession] = useState<LearningSession | null>(() => loadLearningSession());
  const [testSession, setTestSession] = useState<LearningSession | null>(() => loadLearningSession(TEST_SESSION_KEY));
  const [testLevels, setTestLevels] = useState<HskLevel[] | null>(null);
  const [testCount, setTestCount] = useState<string | null>(null);
  useEffect(() => saveLearningSession(testSession, TEST_SESSION_KEY), [testSession]);
  const [selectedDay, setSelectedDay] = useState<DailySet | null>(null);
  const [selectedWord, setSelectedWord] = useState<Word | null>(null);
  const [explorer, setExplorer] = useState<{ kind: "character" | "sound"; word: Word | null; character?: string } | null>(null);
  const openExplorer = (word: Word | null = null, character?: string) => setExplorer({ kind: "character", word, character });
  const openSoundExplorer = (word: Word | null = null, character?: string) => setExplorer({ kind: "sound", word, character });
  const [writingWord, setWritingWord] = useState<Word | null>(null);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);

  useEffect(() => saveProgress(progress), [progress]);
  useEffect(() => {
    saveSettings(settings);
    document.documentElement.dataset.chineseScript = settings.scriptMode;
    applyChineseFont(settings.chineseFont);
    document.documentElement.style.setProperty("--hanzi-scale", String(settings.hanziScale / 100));
    document.documentElement.style.setProperty("--pinyin-scale", String(settings.pinyinScale / 100));
    document.documentElement.dataset.toneColorPreference = settings.toneColors ? "on" : "off";
    applyTonePalette(settings.tonePalette);
    preloadChineseFonts(settings.quickFonts);
    document.documentElement.dataset.toneHints = settings.toneHints ? "on" : "off";
    document.documentElement.dataset.sandhi = settings.showSandhi ? "on" : "off";
  }, [settings]);
  useEffect(() => saveDailySets(dailySets), [dailySets]);
  useEffect(() => saveArticleProgress(articleProgress), [articleProgress]);
  useEffect(() => saveCustomLists(customLists), [customLists]);
  const [lastMistakes, setLastMistakes] = useState(loadLastMistakes);
  useEffect(() => {
    saveLearningSession(learningSession);
    if (learningSession && !learningSession.reviewOrigin && learningSession.index >= learningSession.queue.length) {
      saveLastMistakes(learningSession);
      setLastMistakes(sessionMistakes(learningSession));
    }
  }, [learningSession]);

  useEffect(() => {
    const listener = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", listener);
    return () => window.removeEventListener("beforeinstallprompt", listener);
  }, []);

  const levelWords = useMemo(
    () => words.filter((word) => !word.custom && settings.levels.includes(word.level)),
    [settings.levels],
  );

  const todaySet = useMemo(
    () => Object.values(dailySets)
      .filter((set) => set.date === localDateKey())
      .sort((a, b) => b.createdAt - a.createdAt)[0],
    [dailySets],
  );
  const todayWords = useMemo(
    () => (todaySet?.wordIds || []).map((id) => words.find((word) => word.id === id)).filter((word): word is Word => Boolean(word)),
    [todaySet],
  );
  const dailyHistory = useMemo(
    () => Object.values(dailySets).sort((a, b) => b.createdAt - a.createdAt),
    [dailySets],
  );
  const todayCompleted = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return todayWords.filter((word) => {
      const item = progress[word.id];
      return item
        && (
          (item.meaning.lastReviewedAt || 0) >= startOfToday.getTime()
          || (
            (item.pronunciation.lastReviewedAt || 0) >= startOfToday.getTime()
            && (item.writing.lastReviewedAt || 0) >= startOfToday.getTime()
          )
        );
    }).length;
  }, [progress, todayWords]);

  const stats = useMemo(() => {
    const available = words.filter((word) => !word.custom && settings.levels.includes(word.level));
    const known = available.filter((word) => {
      const item = progress[word.id];
      return item?.meaning.status === "known" && item?.pronunciation.status === "known";
    }).length;
    const learning = available.filter((word) => {
      const item = progress[word.id];
      return item && (item.meaning.status === "learning" || item.pronunciation.status === "learning");
    }).length;
    const reviews = available.filter((word) => {
      const item = progress[word.id];
      return item && Math.min(item.meaning.dueAt, item.pronunciation.dueAt) <= Date.now()
        && (item.meaning.correct + item.meaning.incorrect + item.pronunciation.correct + item.pronunciation.incorrect > 0);
    }).length;
    return { total: available.length, known, learning, newCount: available.length - known - learning, reviews };
  }, [progress, settings.levels]);

  function updateSettings(patch: Partial<Settings>) {
    if (patch.scriptMode && patch.scriptMode !== settings.scriptMode) {
      const resetWritingDraft = (current: LearningSession | null) => {
        if (!current?.pendingPinyin?.writingMistakes || current.revealed) return current;
        const word = words.find(item => item.id === current.pendingPinyin?.answerWordId) ?? words.find(item => item.id === current.queue[current.index]?.wordId);
        if (!word) return current;
        const simplified = word.custom ? toSimplified(word.hanzi) : word.hanzi;
        if (traditionalWord(word) === simplified) return current;
        return { ...current, pendingPinyin: { ...current.pendingPinyin, writingMistakes: undefined } };
      };
      setLearningSession(resetWritingDraft);
      setTestSession(resetWritingDraft);
    }
    setSettings((current) => ({ ...current, ...patch }));
  }

  function toggleLevel(level: HskLevel) {
    const levels = settings.levels.includes(level)
      ? settings.levels.filter((item) => item !== level)
      : [...settings.levels, level].sort(
        (a, b) => hskLevels.indexOf(a) - hskLevels.indexOf(b),
      ) as HskLevel[];
    if (levels.length) updateSettings({ levels });
  }

  async function installApp() {
    if (!installPrompt) return;
    const prompt = installPrompt as Event & { prompt: () => Promise<void> };
    await prompt.prompt();
    setInstallPrompt(null);
  }

  function rate(wordId: number, skill: Skill, correct: boolean, direction?: Direction, directionCorrect = correct, reviewedAt?: number) {
    setProgress((current) => updateSkill(current, wordId, skill, correct, direction, directionCorrect, reviewedAt));
  }

  function generateDailySet() {
    const next = createDailySet(dailySets, levelWords, settings.levels, settings.dailyGoal, progress);
    const created = Object.entries(next).find(([key]) => !(key in dailySets))?.[1];
    if (!created) {
      window.alert("Er zijn geen ongebruikte woorden meer binnen de geselecteerde HSK-niveaus. Kies een extra niveau of verwijder een eerdere daglijst.");
      return;
    }
    setDailySets(next);
    if (created.wordIds.length < settings.dailyGoal) {
      window.alert(`Er zijn nog maar ${created.wordIds.length} ongebruikte woorden binnen de geselecteerde HSK-niveaus. Daarom bevat deze daglijst minder dan ${settings.dailyGoal} woorden.`);
    }
  }

  function startToday(direction: Direction) {
    if (!todaySet?.wordIds.length) return;
    updateSettings({ direction });
    setLearningSession((current) => (
      current && sessionMatches(current, todaySet.date, todaySet.wordIds) &&
        (current.index < current.queue.length || current.direction === direction)
        ? changeLearningDirection(current, direction)
        : createLearningSession(todaySet.date, todaySet.wordIds, "vandaag", direction)
    ));
    setTab("learn");
  }

  function startDailySetReview(sets: DailySet[], direction: Direction) {
    const sortedSets = [...sets].sort((a, b) => a.date.localeCompare(b.date));
    const wordIds = [...new Set(sortedSets.flatMap((set) => set.wordIds))];
    if (!wordIds.length) return;
    updateSettings({ direction });
    const setIds = sortedSets.map((set) => `${set.date}:${set.createdAt}`);
    const title = sortedSets.length === 1
      ? (sortedSets[0].mergedFromCount ? "Samengevoegde lijst" : formatDailyDate(sortedSets[0].date).toLocaleLowerCase("nl-BE"))
      : `${sortedSets.length} geselecteerde lijsten`;
    openListSession(`review:${setIds.join(",")}`, wordIds, title, direction);
    setSelectedDay(null);
  }

  function openListSession(key: string, wordIds: number[], title: string, direction: Direction = settings.direction) {
    if (!wordIds.length) return;
    setLearningSession(current => {
      if (current && current.index < current.queue.length && sessionMatches(current, key, wordIds)) {
        return changeLearningDirection(current, direction);
      }
      return createLearningSession(key, wordIds, title, direction);
    });
    setTab("learn");
  }

  return (
    <div className="app-shell" data-app-theme={effectiveTheme}>
      {!inPractice && tab !== "words" && <header className="topbar">
        <button className="brand" onClick={() => setTab("home")} aria-label="Ga naar vandaag">
          <span className="brand-mark">中</span>
          <span>
            <strong>Chinees</strong>
            <small>HSK 1 · 2 · 3 · 4 · 5 · 6 · 7-9</small>
          </span>
        </button>
        <div className="topbar-actions">
          {tab !== "settings" && <button className="global-settings-button" type="button" aria-label="Karakterverkenner" title="Karakterverkenner" onClick={() => openExplorer()}><ExplorerIcon /></button>}
          {tab !== "settings" && <button className="global-settings-button" type="button" aria-label="Klankverkenner" title="Klankverkenner" onClick={() => openSoundExplorer()}><SoundIcon /></button>}
          {installPrompt && <button className="install-button" onClick={installApp}>Installeer</button>}
          {tab === "settings" ? (
            <button className="global-settings-button" type="button" aria-label="Terug naar vorig scherm" onClick={() => setTab(lastMainTab)}>✕</button>
          ) : (
            <button className="global-settings-button" type="button" aria-label="Instellingen" onClick={openSettings}><MonoIcon name="settings" /></button>
          )}
        </div>
      </header>}

      <main>
        {tab === "home" && (
          <Home
            session={learningSession}
            onResume={() => setTab("learn")}
            lastMistakes={lastMistakes}
            onRetryMistakes={() => { if (lastMistakes) openListSession(`mistakes:${lastMistakes.id}`, lastMistakes.wordIds, "Nog oefenen", lastMistakes.direction); }}
            stats={stats}
            settings={settings}
            todayWords={todayWords}
            todayCompleted={todayCompleted}
            history={dailyHistory}
            onStart={startToday}
            onGenerate={generateDailySet}
            onPracticeDays={startDailySetReview}
            onMergeDays={(sets) => {
              setDailySets(current => mergeDailySets(current, sets));
              setSelectedDay(current => current && sets.includes(current) ? null : current);
            }}
            onDeleteDays={(sets) => {
              const selected = new Set(sets);
              setDailySets(current => Object.fromEntries(Object.entries(current).filter(([, set]) => !selected.has(set))));
              setSelectedDay(current => current && selected.has(current) ? null : current);
            }}
            onWrite={() => setTab("write")}
            onToggleLevel={toggleLevel}
            onOpenDay={setSelectedDay}
          />
        )}
        {inPractice && (
          <Learn
            key={tab}
            onExplore={openExplorer}
            onSoundExplore={openSoundExplorer}
            onToneHintsChange={toneHints => updateSettings({ toneHints })}
            onSandhiChange={showSandhi => updateSettings({ showSandhi })}
            onScriptModeChange={scriptMode => updateSettings({ scriptMode })}
            onSaveMistakes={(completed) => setCustomLists(current => saveMistakesAsList(current, sessionMistakes(completed)))}
            progress={progress}
            session={tab === "test-session" ? testSession : learningSession}
            settings={settings}
            onSessionChange={tab === "test-session" ? setTestSession : setLearningSession}
            onRate={rate}
            onCorrectResult={(previous, corrected) => setProgress(current => correctPracticeProgress(current, previous, corrected))}
            lists={customLists}
            onSaveBookmarkChanges={(wordId, selectedIds, pendingLists) => {
              setCustomLists((current) => {
                const updated = current.map((list) => {
                  const hasWord = list.wordIds.includes(wordId);
                  const shouldHaveWord = selectedIds.includes(list.id);
                  if (hasWord === shouldHaveWord) return list;
                  return {
                    ...list,
                    wordIds: shouldHaveWord ? [...list.wordIds, wordId] : list.wordIds.filter((id) => id !== wordId),
                    updatedAt: Date.now(),
                  };
                });
                return [...updated, ...pendingLists.map((list) => ({
                  ...list,
                  wordIds: selectedIds.includes(list.id) ? [wordId] : [],
                }))];
              });
            }}
            onExit={() => setTab(tab === "test-session" ? "test" : "home")}
          />
        )}
        {tab === "sentences" && <SentencePractice speechRate={settings.speechRate} dailySets={dailySets} showSandhi={settings.showSandhi} onSandhiChange={showSandhi => updateSettings({ showSandhi })} />}
        {tab === "guide" && (
          <ArticleGuide
            progress={articleProgress}
            onSelectWord={setSelectedWord}
            onResetArticle={(id) => setArticleProgress(current => { const next = { ...current }; delete next[id]; return next; })}
            speechRate={settings.speechRate}
            onPractice={(wordIds, title) => openListSession(`article:${title}`, wordIds, title)}
            onProgress={(articleId, patch) => (
              setArticleProgress((current) => updateArticleProgress(current, articleId, patch))
            )}
            onQuiz={(articleId, correct) => (
              setArticleProgress((current) => recordArticleQuiz(current, articleId, correct))
            )}
          />
        )}
        {tab === "words" && (
          <WordList
            onExplore={() => openExplorer()}
            onSoundExplore={() => openSoundExplorer()}
            onSelect={setSelectedWord}
            onSpeak={(word) => speakMandarin(word.hanzi, settings.speechRate)}
            onOpenSettings={openSettings}
            onAddWord={(input) => {
              if (addCustomWord(input)) window.location.reload();
            }}
          />
        )}
        {tab === "lists" && (
          <ListManager
            lists={customLists}
            words={words}
            onCreate={(name) => {
              const created = createCustomList([], name)[0];
              if (!created) return;
              setCustomLists(current => [...current, created]);
              return created.id;
            }}
            onDelete={(listId) => setCustomLists((current) => current.filter((list) => list.id !== listId))}
            onToggleWord={(listId, wordId) => setCustomLists((current) => toggleWordInList(current, listId, wordId))}
            onReplaceWords={(listId, wordIds) => setCustomLists((current) => current.map((list) => list.id === listId ? { ...list, wordIds: [...new Set(wordIds)], updatedAt: Date.now() } : list))}
            onPractice={(list) => openListSession(`custom:${list.id}`, list.wordIds, list.name, list.direction)}
          />
        )}
        {tab === "test" && <TestSetup
          history={dailyHistory}
          session={testSession}
          selectedLevels={testLevels}
          onLevelsChange={setTestLevels}
          requestedCount={testCount}
          onCountChange={setTestCount}
          onResume={() => setTab("test-session")}
          onWrite={() => { setWritingWord(null); setTab("write"); }}
          onStart={(pool, count) => {
            if (testSession && testSession.index < testSession.queue.length && !window.confirm("Je lopende toets vervangen door een nieuwe toets?")) return;
            const next = createTestSession(pool, count);
            if (!next) return;
            setTestSession(next);
            setTab("test-session");
          }}
        />}
        {tab === "write" && (
          <Writing
            words={words.filter((word) => word.custom || settings.levels.includes(word.level))}
            initialWord={writingWord}
            rate={settings.speechRate}
            drawingPrecision={settings.drawingPrecision}
            onRate={(wordId, correct) => rate(wordId, "writing", correct)}
          />
        )}
        {tab === "settings" && (
          <SettingsView
            settings={settings}
            theme={theme}
            onThemeChange={setTheme}
            onChange={updateSettings}
            onToggleLevel={toggleLevel}
            onReset={() => {
              if (window.confirm("Wil je alle leerresultaten en bewaarde daglijsten verwijderen?")) {
                setProgress({});
                setDailySets({});
                setArticleProgress({});
                setLearningSession(null);
                setTestSession(null);
                clearDailySets();
              }
            }}
          />
        )}
      </main>

      {!inPractice && <nav className="bottom-nav" aria-label="Hoofdnavigatie">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={tab === item.id || (tab === "write" && item.id === "test") ? "active" : ""}
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id || (tab === "write" && item.id === "test") ? "page" : undefined}
          >
            <span aria-hidden="true"><MonoIcon name={item.icon} size={21} /></span>
            {item.label}
          </button>
        ))}
      </nav>}

      {explorer?.kind === "character" && <CharacterExplorer words={words} levels={settings.explorerLevels ?? settings.levels} scriptMode={settings.scriptMode} initialWord={explorer.word} initialCharacter={explorer.character} onSound={openSoundExplorer} soundIcon={<SoundIcon size={20}/>} onClose={() => setExplorer(null)} />}
      {explorer?.kind === "sound" && <SoundExplorer words={words} levels={settings.soundExplorerLevels ?? settings.levels} scriptMode={settings.scriptMode} initialWord={explorer.word} initialCharacter={explorer.character} speechRate={settings.speechRate} onCharacter={character=>openExplorer(null,character)} onClose={()=>setExplorer(null)} />}
      {selectedWord && (
        <WordSheet
          word={selectedWord}
          settings={settings}
          onSettingsChange={updateSettings}
          onExplore={() => openExplorer(selectedWord)}
          onSoundExplore={() => openSoundExplorer(selectedWord)}
          progress={progress[selectedWord.id] || emptyWordProgress()}
          speechRate={settings.speechRate}
          lists={customLists}
          onToggleWord={(listId, wordId) => setCustomLists((current) => toggleWordInList(current, listId, wordId))}
          onClose={() => setSelectedWord(null)}
          onWrite={() => {
            setWritingWord(selectedWord);
            setSelectedWord(null);
            setTab("write");
          }}
          onNotesChange={(notes) => {
            setProgress((current) => ({
              ...current,
              [selectedWord.id]: {
                ...(current[selectedWord.id] || emptyWordProgress()),
                notes,
              },
            }));
          }}
        />
      )}

      {selectedDay && (
        <DailySetSheet
          set={selectedDay}
          settings={settings}
          onClose={() => setSelectedDay(null)}
          onPractice={(direction) => startDailySetReview([selectedDay], direction)}
          onSelect={(word) => {
            setSelectedDay(null);
            setSelectedWord(word);
          }}
        />
      )}
    </div>
  );
}

function TestSetup({ history, session, selectedLevels, onLevelsChange, requestedCount, onCountChange, onResume, onStart, onWrite }: {
  history: DailySet[];
  session: LearningSession | null;
  selectedLevels: HskLevel[] | null;
  onLevelsChange: (levels: HskLevel[] | null) => void;
  requestedCount: string | null;
  onCountChange: (count: string) => void;
  onResume: () => void;
  onStart: (pool: number[], count: number) => void;
  onWrite: () => void;
}) {
  const availableLevels = useMemo(() => hskLevels.filter(level => testWordIds(history, words, [level]).length > 0), [history]);
  const levels = (selectedLevels ?? availableLevels).filter(level => availableLevels.includes(level));
  const pool = useMemo(() => testWordIds(history, words, levels), [history, levels]);
  const count = requestedCount ?? String(Math.min(20, pool.length || 20));
  const setCount = onCountChange;
  const validCount = Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= pool.length;
  const active = session && session.index < session.queue.length;
  useEffect(() => {
    if (pool.length && Number(count) > pool.length) onCountChange(String(pool.length));
  }, [pool.length, count, onCountChange]);
  return <div className="page test-page">
    {session && <section className="practice-shortcuts test-resume" aria-label="Laatste toets"><div>
      <button type="button" onClick={onResume}><strong>{active ? "Hervat je toets" : "Bekijk je laatste toets"}</strong><small>{active ? `Woord ${session.index + 1} van ${session.queue.length}` : `${sessionScore(session).percent}% correct · ${session.queue.length} woorden`}</small></button>
    </div></section>}
    <form className="today-card test-setup" onSubmit={event => { event.preventDefault(); if (validCount) onStart(pool, Number(count)); }}>
      <h1>Nieuwe toets</h1>
      <div className="test-setup-heading"><span>HSK-niveaus</span><button type="button" className="text-button" onClick={() => onLevelsChange(levels.length === availableLevels.length ? [] : null)} disabled={!availableLevels.length}>{levels.length === availableLevels.length ? "Wis selectie" : "Selecteer alles"}</button></div>
      <div className="test-levels" role="group" aria-label="HSK-niveaus">
        {hskLevels.map(level => <button type="button" key={level} className={levels.includes(level) ? "active" : ""} disabled={!availableLevels.includes(level)} aria-pressed={levels.includes(level)} onClick={() => onLevelsChange(levels.includes(level) ? levels.filter(item => item !== level) : [...levels, level])}>HSK {level}</button>)}
      </div>
      <div className="test-setup-heading"><label htmlFor="test-word-count">Aantal woorden</label><small>{pool.length} beschikbaar</small></div>
      <input id="test-word-count" className="test-word-count" type="number" inputMode="numeric" min={1} max={pool.length || 1} step={1} required value={count} onChange={event => setCount(event.target.value)} disabled={!pool.length}/>
      <div className="test-presets" role="group" aria-label="Aantal woorden kiezen">
        {[10, 20, 30, 50].filter(n => n < pool.length).map(n => <button type="button" key={n} aria-pressed={Number(count) === n} onClick={() => setCount(String(n))}>{n}</button>)}
        {pool.length > 0 && <button type="button" aria-pressed={Number(count) === pool.length} onClick={() => setCount(String(pool.length))}>Alles</button>}
      </div>
      {!pool.length && <p className="test-empty" role="status">{availableLevels.length ? "Selecteer minstens één HSK-niveau." : "Maak eerst een daglijst aan."}</p>}
      <button className="button primary-button" type="submit" disabled={!validCount}>Start toets</button>
    </form>
    <button className="text-button" type="button" onClick={onWrite}>Alleen schrijven oefenen</button>
  </div>;
}

function Home({
  session,
  onResume,
  lastMistakes,
  onRetryMistakes,
  stats,
  settings,
  todayWords,
  todayCompleted,
  history,
  onStart,
  onGenerate,
  onPracticeDays,
  onMergeDays,
  onDeleteDays,
  onWrite,
  onToggleLevel,
  onOpenDay,
}: {
  session: LearningSession | null;
  onResume: () => void;
  lastMistakes: ReturnType<typeof loadLastMistakes>;
  onRetryMistakes: () => void;
  stats: { total: number; known: number; learning: number; newCount: number; reviews: number };
  settings: Settings;
  todayWords: Word[];
  todayCompleted: number;
  history: DailySet[];
  onStart: (direction: Direction) => void;
  onGenerate: () => void;
  onPracticeDays: (sets: DailySet[], direction: Direction) => void;
  onMergeDays: (sets: DailySet[]) => void;
  onDeleteDays: (sets: DailySet[]) => void;
  onWrite: () => void;
  onToggleLevel: (level: HskLevel) => void;
  onOpenDay: (set: DailySet) => void;
}) {
  const [dailySelection, setDailySelection] = useState<DailySelection>(emptyDailySelection);
  const [hiddenResume, setHiddenResume] = useState(() => localStorage.getItem("chinees.hidden-resume"));
  const [hiddenRetry, setHiddenRetry] = useState(() => localStorage.getItem("chinees.hidden-retry"));
  const active = session && session.index < session.queue.length ? session : null;
  const resumeId = active?.id || active?.date;
  const retryInProgress = active?.date.startsWith("mistakes:");
  const showResume = active && resumeId !== hiddenResume;
  const showRetry = lastMistakes && lastMistakes.wordIds.length > 0 && !retryInProgress && lastMistakes.id !== hiddenRetry;

  function hideRetry() {
    if (!lastMistakes) return;
    localStorage.setItem("chinees.hidden-retry", lastMistakes.id);
    setHiddenRetry(lastMistakes.id);
  }

  function hideResume() {
    if (!resumeId) return;
    localStorage.setItem("chinees.hidden-resume", resumeId);
    setHiddenResume(resumeId);
    if (retryInProgress) hideRetry();
  }

  const percentage = todayWords.length ? Math.round((todayCompleted / todayWords.length) * 100) : 0;
  const historyEntries = useMemo(() => dailyHistoryEntries(history, words), [history]);
  const selectedSetKeys = selectedDailyKeys(historyEntries, dailySelection);
  const selectedSets = history.filter((set) => selectedSetKeys.has(dailySetKey(set)));
  const selectedWordCount = new Set(selectedSets.flatMap((set) => set.wordIds)).size;
  const allSelected = history.length > 0 && selectedSets.length === history.length;
  const levelSelections = hskLevels.filter(level => historyEntries.some(entry => entry.levels.includes(level)));

  function mergeSelectedSets() {
    if (selectedSets.length < 2) return;
    if (!window.confirm(`${selectedSets.length} daglijsten vervangen door één lijst met ${selectedWordCount} unieke woorden?\nDe datum van de meest recente lijst en je leervoortgang blijven behouden.`)) return;
    const latest = [...selectedSets].sort((a, b) => b.createdAt - a.createdAt)[0];
    onMergeDays(selectedSets);
    setDailySelection({ ...emptyDailySelection(), includedKeys: [dailySetKey(latest)] });
  }

  function deleteSelectedSets() {
    const count = selectedSets.length;
    if (!count) return;
    if (!window.confirm(`${count === 1 ? "De geselecteerde daglijst" : `${count} geselecteerde daglijsten`} verwijderen?\nJe leervoortgang blijft behouden.`)) return;
    onDeleteDays(selectedSets);
    setDailySelection(emptyDailySelection());
  }

  function toggleSet(set: DailySet) {
    setDailySelection(current => toggleDailyList(historyEntries, current, dailySetKey(set)));
  }

  return (
    <div className="page home-page">
      <section className="hero-card">
        <div>
          <p className="eyebrow">Jouw leermoment</p>
          <h1>Leer Chinees</h1>
          <p className="hero-copy">Oefen betekenis, uitspraak en schrijfwijze afzonderlijk op jouw tempo.</p>
        </div>
        <div className="hero-character" aria-hidden="true">学</div>
      </section>

      <section className="level-selector" aria-label="Actieve niveaus">
        {hskLevels.map((level) => (
          <button
            key={level}
            className={settings.levels.includes(level as HskLevel) ? "active" : ""}
            onClick={() => onToggleLevel(level as HskLevel)}
          >
            HSK {level}
          </button>
        ))}
      </section>

      {(showResume || showRetry) && <section className="practice-shortcuts" aria-label="Laatste oefeningen">
        {showResume && <div>
          <button onClick={onResume}><strong>{retryInProgress ? "Hervat je foutenoefening" : `Hervat ${active.title || "je woordenlijst"}`}</strong><small>Woord {active.index + 1} van {active.queue.length}</small></button>
          <button onClick={hideResume} aria-label="Hervatten verbergen">×</button>
        </div>}
        {showRetry && <div>
          <button onClick={onRetryMistakes}><strong>Oefen je laatste fouten</strong><small>{lastMistakes.wordIds.length} {lastMistakes.wordIds.length === 1 ? "woord" : "woorden"}</small></button>
          <button onClick={hideRetry} aria-label="Laatste fouten verbergen">×</button>
        </div>}
      </section>}

      <section className="today-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Vandaag</p>
            <h2>{todayWords.length ? `${todayCompleted} van ${todayWords.length} afgerond` : "Je daglijst wordt klaargezet"}</h2>
          </div>
          <div className="goal-ring" style={{ "--progress": `${percentage * 3.6}deg` } as React.CSSProperties}>
            <strong>{percentage}%</strong>
          </div>
        </div>
        {todayWords.length || selectedSets.length ? (
          <PracticeDirectionButtons
            onChoose={(direction) => selectedSets.length > 0 ? onPracticeDays(selectedSets, direction) : onStart(direction)}
            initialDirection={settings.direction}
            onGenerate={onGenerate}
            onPracticeSelected={selectedSets.length > 0 ? () => onPracticeDays(selectedSets, settings.direction) : undefined}
            selectedWordCount={selectedWordCount}
          />
        ) : (
          <div className="practice-direction-heading empty">
            <p>Nog geen daglijst</p>
            {selectedSets.length > 0 && (
              <button className="icon-action daily-selected-play" type="button" onClick={() => onPracticeDays(selectedSets, settings.direction)} aria-label={`Oefen ${selectedWordCount} geselecteerde woorden`} title={`Oefen ${selectedWordCount} geselecteerde woorden`}>▶</button>
            )}
            <button className="icon-action primary daily-generate-button" type="button" onClick={onGenerate} aria-label="Nieuwe daglijst" title="Nieuwe daglijst">＋</button>
          </div>
        )}
        <button className="text-button" onClick={onWrite}>Of oefen eerst je schrijfwijze</button>
      </section>

      <section className="stats-grid" aria-label="Voortgang">
        <StatCard value={stats.known} label="Gekend" tone="success" />
        <StatCard value={stats.learning} label="Bezig" tone="warning" />
        <StatCard value={stats.newCount} label="Nieuw" tone="neutral" />
      </section>

      <section className="daily-history">
        <div className="section-heading">
          <h2>Daglijsten</h2>
          {history.length > 0 && (
            <div className="daily-history-actions">
              <button
                type="button"
                className="daily-select-all"
                onClick={() => setDailySelection(allSelected ? emptyDailySelection() : selectAllDaily(historyEntries))}
              >
                {allSelected ? "Wis selectie" : "Selecteer alles"}
              </button>
              {selectedSets.length > 1 && <button type="button" className="daily-merge-selected" onClick={mergeSelectedSets} aria-label={`Voeg ${selectedSets.length} geselecteerde daglijsten samen`} title="Samenvoegen tot één daglijst">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4v4a4 4 0 0 0 4 4h12M4 20v-4a4 4 0 0 1 4-4M16 8l4 4-4 4"/></svg>
              </button>}
              {selectedSets.length > 0 && <button type="button" className="daily-delete-selected" onClick={deleteSelectedSets} aria-label={`Verwijder ${selectedSets.length} geselecteerde daglijsten`} title="Verwijder selectie">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" /></svg>
                <span>{selectedSets.length}</span>
              </button>}
            </div>
          )}
        </div>
        {levelSelections.length > 0 && (
          <div className="filter-chips daily-history-levels" role="group" aria-label="Selecteer daglijsten per HSK-niveau">
            {levelSelections.map(level => (
              <button
                key={level}
                type="button"
                className={dailySelection.levels.includes(level) ? "active" : ""}
                aria-pressed={dailySelection.levels.includes(level)}
                aria-label={`Alle daglijsten met HSK ${level}`}
                onClick={() => setDailySelection(current => toggleDailyLevel(historyEntries, current, level))}
              >
                HSK {level}
              </button>
            ))}
          </div>
        )}
        <div className="daily-history-list">
          {historyEntries.map(({ set, key, dayWords, levels }) => {
            const selected = selectedSetKeys.has(key);
            return (
              <div className={`daily-history-row ${selected ? "selected" : ""}`} key={key}>
                <button
                  className="daily-day-select"
                  onClick={() => toggleSet(set)}
                  aria-pressed={selected}
                  aria-label={`${formatDailyDate(set.date)} ${selected ? "uit selectie verwijderen" : "selecteren"}`}
                >
                  <span className="daily-check" aria-hidden="true">{selected ? "✓" : ""}</span>
                  <span>
                    <strong>{formatDailyDate(set.date)} · {new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(set.createdAt))}</strong>
                    <small>{dayWords.length} woorden{levels.length > 0 && ` · HSK ${levels.join(", ")}`}{set.mergedFromCount && ` · ${set.mergedFromCount} lijsten samengevoegd`}</small>
                  </span>
                  <span className="daily-word-preview">{dayWords.slice(0, 5).map(displayWordHanzi).join(" · ")}</span>
                </button>
                <button className="daily-day-open" onClick={() => onOpenDay(set)} aria-label={`Bekijk ${formatDailyDate(set.date)}`}>
                  <span aria-hidden="true">›</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function formatDailyDate(date: string) {
  const today = localDateKey();
  const yesterday = localDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (date === today) return "Vandaag";
  if (date === yesterday) return "Gisteren";
  return new Intl.DateTimeFormat("nl-BE", { weekday: "short", day: "numeric", month: "long" })
    .format(new Date(`${date}T12:00:00`));
}

function StatCard({ value, label, tone }: { value: number; label: string; tone: string }) {
  return (
    <div className={`stat-card ${tone}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function PracticeDirectionButtons({
  onChoose,
  initialDirection,
  onGenerate,
  onPracticeSelected,
  selectedWordCount = 0,
}: {
  onChoose: (direction: Direction) => void;
  initialDirection: Direction;
  onGenerate?: () => void;
  onPracticeSelected?: () => void;
  selectedWordCount?: number;
}) {

  return (
    <div className="home-directions">
      <div className="direction-toolbar">
        <h2>{onPracticeSelected ? "Selectie oefenen" : "Daglijst oefenen"}</h2>
        {onPracticeSelected && (
          <button className="icon-action daily-selected-play" type="button" onClick={onPracticeSelected} aria-label={`Oefen ${selectedWordCount} geselecteerde woorden`} title={`Oefen ${selectedWordCount} geselecteerde woorden`}>▶</button>
        )}
        {onGenerate && (
          <button className="icon-action primary daily-generate-button" type="button" onClick={onGenerate} aria-label="Nieuwe daglijst" title="Nieuwe daglijst">＋</button>
        )}
      </div>
      <DirectionPicker initialDirection={initialDirection} onApply={onChoose} actionLabel="Start oefenen" />
    </div>
  );
}

function DirectionPicker({ initialDirection, onApply, actionLabel = "Toepassen" }: { initialDirection: Direction; onApply: (direction: Direction) => void; actionLabel?: string }) {
  const [sources, setSources] = useState<PromptForm[]>(() => directionParts(initialDirection).sources);
  const [answers, setAnswers] = useState<AnswerForm[]>(() => directionParts(initialDirection).answers);
  const available = availableAnswers(sources);
  const direction = makeDirection(sources, answers);
  function toggleSource(form: PromptForm) {
    const next = sources.includes(form) ? sources.filter(value => value !== form) : [...sources, form];
    if (!next.length) return;
    setSources(next);
    setAnswers(answers.filter(value => availableAnswers(next).includes(value)));
  }
  return <div className="direction-picker">
    <fieldset><legend>Wat krijg je aangeboden?</legend>
      <div className="direction-choice-grid">{promptForms.map(form => <button key={form} type="button" aria-pressed={sources.includes(form)} onClick={() => toggleSource(form)}>
        {form === "audio" && <MonoIcon name="speaker" size={18}/>} {formLabels[form]} {sources.includes(form) && <span aria-hidden="true">✓</span>}
      </button>)}</div>
    </fieldset>
    <fieldset><legend>Wat moet je antwoorden?</legend>
      <div className="direction-choice-grid">{available.map(form => <button key={form} type="button" aria-pressed={answers.includes(form)} onClick={() => setAnswers(current => current.includes(form) ? current.filter(value => value !== form) : [...current, form])}>
        {answerLabels[form]} {answers.includes(form) && <span aria-hidden="true">✓</span>}
      </button>)}</div>
    </fieldset>
    <p className="direction-preview" aria-live="polite">{direction ? directionLabels[direction] : "Kies minstens één antwoord"}</p>
    <button className="button primary-button full-button" type="button" disabled={!direction} onClick={() => direction && onApply(direction)}>{actionLabel}</button>
  </div>;
}

const toneButtonPaths = ["M5 12H23", "M7 19L21 5", "M5 7L14 21L23 7", "M7 5L21 19"];
function PinyinToneIcon({ tone }: { tone: number | "ü" }) {
  if (tone === "ü") return <svg className="pinyin-tone-icon" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true"><circle cx="8" cy="14" r="3.5" /><circle cx="20" cy="14" r="3.5" /></svg>;
  return <svg className="pinyin-tone-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth={tone === 5 ? "2.5" : "3.5"} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{color: tone === 5 ? "var(--tone-custom-5, var(--secondary))" : `var(--tone-${tone})`}}>
    {tone === 5 ? <><circle cx="14" cy="14" r="8" /><path d="M5 23L23 5" /></> : <path d={toneButtonPaths[tone - 1]} />}
  </svg>;
}

function PinyinToneButtons({ onChoose, selected, editing = false }: { onChoose: (tone: number | "ü") => void; selected?: number; editing?: boolean }) {
  const choices: (number | "ü")[] = editing ? [1,2,3,4,"ü",5] : [1,2,3,4,5];
  return <>{choices.map(tone => {
    const label = tone === "ü" ? "Trema toepassen" : tone === 5 ? "Neutrale toon" : `Toon ${tone}`;
    return <button key={tone} type="button" className={tone === 5 ? "pinyin-neutral-button" : undefined}
      aria-label={label} title={label} aria-pressed={editing ? undefined : selected === tone}
      onMouseDown={editing ? event => event.preventDefault() : undefined} onClick={() => onChoose(tone)}>
      <PinyinToneIcon tone={tone} />
    </button>;
  })}</>;
}

function DisplayToggle({ label, enabled, onChange, icon, disabled = false }: { label: string; enabled: boolean; onChange: (enabled: boolean) => void; icon: "hint" | "pronunciation"; disabled?: boolean }) {
  return <button type="button" className="display-toggle" aria-label={label} aria-pressed={enabled} disabled={disabled}
    title={disabled ? "Toonhint beschikbaar na het antwoord" : label + (enabled ? " aan" : " uit")}
    onClick={() => onChange(!enabled)}>
    <span className="display-toggle-pill">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {icon === "hint" ? <path d="M2 14l5-8 5 8 6-8"/> : <><path d="M5 8a5.5 5.5 0 0 1 11 0c0 3-2.6 4-4.1 5.8C10.8 15 11 18 8.5 18A2.5 2.5 0 0 1 6 15.5"/><path d="M8 8a2.5 2.5 0 0 1 5 0c0 1.5-1.6 2-2.5 3"/></>}
      </svg>

    </span>
  </button>;
}

function ToneHintSwitch({ enabled, onChange, disabled = false }: { enabled: boolean; onChange: (enabled: boolean) => void; disabled?: boolean }) {
  return <DisplayToggle label="Toonhint" enabled={enabled} onChange={onChange} icon="hint" disabled={disabled}/>;
}

function SandhiSwitch({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  return <DisplayToggle label="Uitspraak" enabled={enabled} onChange={onChange} icon="pronunciation"/>;
}

function ScriptSwitch({ mode, onChange }: { mode: ScriptMode; onChange: (mode: ScriptMode) => void }) {
  const traditional = mode === "traditional";
  return <button type="button" className="display-toggle script-display-toggle" aria-label="Vereenvoudigde karakters" aria-pressed={!traditional}
    title={traditional ? "Traditioneel · wissel naar vereenvoudigd" : "Vereenvoudigd · wissel naar traditioneel"}
    onClick={() => onChange(traditional ? "simplified" : "traditional")}>
    <span className="display-toggle-pill"><span className="script-toggle-symbol" lang={traditional ? "zh-Hant" : "zh-Hans"} aria-hidden="true">{traditional ? "繁" : "简"}</span></span>
  </button>;
}

const quickFontSymbols: Record<QuickFontMode, string> = {
  normal: "字", default: "宋", sans: "黑", wenkai: "楷", fangsong: "仿", yozai: "文",
  jason1: "手", jason8: "写", kai: "楷", xiaowei: "文", kuaile: "圆", qingke: "黑",
  longcang: "行", liujian: "草", kuangcao: "草", zhimang: "行", ramega: "笔", shangqian: "连", lishu: "隶", seal: "篆",
};

function QuickFontSwitch({ mode, defaultFont, selected, onChange }: { mode: QuickFontMode; defaultFont: ChineseFontId; selected: ChineseFontId[]; onChange: (mode: QuickFontMode) => void }) {
  const cycle = quickFontCycle(defaultFont, selected);
  const next = nextQuickFont(mode, defaultFont, selected);
  const label = (value: QuickFontMode) => value === "normal" ? fontLabel(defaultFont) : fontLabel(value);
  const note = mode === "kuangcao" ? " · traditionele kalligrafische vormen, ook bij vereenvoudigde invoer" : "";
  const description = "Lettertype: " + label(mode) + note + (cycle.length > 1 ? ". Volgende: " + label(next) : ". Geen extra lettertypes geselecteerd");
  return <button type="button" className="display-toggle quick-font-toggle" data-font-mode={mode} aria-label={description} title={description} disabled={cycle.length < 2} onClick={() => onChange(next)}>
    <span className="display-toggle-pill"><span className="script-toggle-symbol" lang="zh" aria-hidden="true">{quickFontSymbols[mode]}</span></span>
  </button>;
}

function PracticeScoreCard({ score, unit = "woorden" }: { score: PracticeScore; unit?: "woorden" | "zinnen" }) {
  const segments = [
    { label: "Correct", value: score.correct, kind: "correct" },
    { label: "Fout", value: score.incorrect, kind: "incorrect" },
    { label: "Antwoord getoond", value: score.revealed, kind: "revealed" },
    { label: "Niet beantwoord", value: score.unanswered, kind: "unanswered" },
  ].filter(item => item.kind === "correct" || item.kind === "incorrect" || item.value > 0);
  return <section className="practice-score-card" aria-label="Eindscore">
    <div className="practice-score-heading">
      <span className="practice-score-caption">Eindscore</span>
      <strong className="practice-score-percent">{score.percent}%</strong>
      <span className="practice-score-fraction">{score.correct} / {score.total} {unit} correct</span>
    </div>
    <div className="practice-score-bar" role="img" aria-label={score.percent + "% correct"}>
      {segments.filter(item => item.value > 0).map(item => <span key={item.kind} className={"score-segment " + item.kind} style={{width: (score.total ? item.value / score.total * 100 : 0) + "%"}} />)}
    </div>
    <div className="practice-score-counts">
      {segments.map(item => <div key={item.kind}><span className={"score-dot " + item.kind}/><span>{item.label}</span><strong>{item.value}</strong></div>)}
    </div>
  </section>;
}

function PracticePartBreakdown({ scores, onRetry }: { scores: PracticePartScore[]; onRetry: (score: PracticePartScore) => void }) {
  if (!scores.length) return null;
  return <section className="practice-part-breakdown" aria-label="Resultaat per onderdeel">
    <h2>Per onderdeel</h2>
    {scores.map(score => {
      const label = practicePartLabels[score.part];
      const total = score.correct + score.incorrect;
      const retryCount = score.retryExercises.length;
      return <div key={score.part} className="practice-part-row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto 44px" }}>
        <div className="practice-part-label">
          <span>{label}</span>
          <div className="practice-part-track" aria-hidden="true"><div style={{ width: `${score.correct / total * 100}%` }}/></div>
        </div>
        <strong className={score.incorrect ? "" : "practice-part-perfect"} aria-label={`${score.correct} van ${total} goed`}>{score.correct}/{total}</strong>
        {retryCount > 0 ? <button type="button" className="practice-part-retry" onClick={() => onRetry(score)} aria-label={`Oefen ${retryCount} woorden met fouten bij ${label}`} title={`Oefen ${retryCount} woorden met fouten bij ${label}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1M20 4v7h-7"/></svg>
        </button> : score.incorrect === 0 ? <span className="practice-part-check" aria-label="Geen fouten">✓</span> : <span/>}
      </div>;
    })}
  </section>;
}

type AnswerStatus = "correct" | "incorrect" | "unanswered" | "revealed";
function AnswerStatusItem({ label, status, onToggle }: {label: string; status: AnswerStatus; onToggle?: () => void}) {
  const description = {correct:"correct", incorrect:"fout", unanswered:"niet ingevuld", revealed:"antwoord getoond"}[status];
  const accessibleLabel = status === "revealed" ? description : label + ": " + description;
  const content = <>
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {status === "correct" ? <><circle cx="10" cy="10" r="8"/><path d="m6 10 2.7 2.7L14 7.5"/></> : status === "incorrect" ? <><circle cx="10" cy="10" r="8"/><path d="m7 7 6 6m0-6-6 6"/></> : status === "revealed" ? <><path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10Z"/><circle cx="10" cy="10" r="2.3"/></> : <><circle cx="10" cy="10" r="8"/><path d="M6.5 10h7"/></>}
    </svg>
    <span>{label}</span>
  </>;
  const className = "answer-status-item " + status;
  return onToggle
    ? <button type="button" className={className} aria-label={accessibleLabel} aria-pressed={status === "correct"} title={accessibleLabel + " · tik om te wijzigen"} onClick={onToggle}>{content}</button>
    : <span className={className} aria-label={accessibleLabel} title={accessibleLabel}>{content}</span>;
}

// Show the submitted reading, not the dictionary's tones or natural pronunciation.
function FeedbackPinyin({ value, reference, toneColors }: {value: string; reference?: string; toneColors: boolean}) {
  const pinyin = displayPinyinTones(value, reference);
  if (!toneColors || !normalizePinyin(pinyin)) return <>{pinyin}</>;
  return <>{pinyinToneSegments(pinyin).map((part, index) => <span key={index} style={{color: /[a-zü]/i.test(part.text.normalize("NFD")) ? "var(--tone-" + part.tone + ")" : undefined}}>{part.text}</span>)}</>;
}

function Learn({
  onExplore,
  onSoundExplore,
  onToneHintsChange,
  onSandhiChange,
  onScriptModeChange,
  onSaveMistakes,
  progress,
  session,
  settings,
  onSessionChange,
  onRate,
  onCorrectResult,
  lists,
  onSaveBookmarkChanges,
  onExit,
}: {
  onExplore: (word: Word) => void;
  onSoundExplore: (word: Word) => void;
  onToneHintsChange: (enabled: boolean) => void;
  onSandhiChange: (enabled: boolean) => void;
  onScriptModeChange: (mode: ScriptMode) => void;
  onSaveMistakes: (session: LearningSession) => void;
  progress: ProgressMap;
  session: LearningSession | null;
  settings: Settings;
  onSessionChange: (session: LearningSession) => void;
  onRate: (id: number, skill: Skill, correct: boolean, direction?: Direction, directionCorrect?: boolean, reviewedAt?: number) => void;
  onCorrectResult: (previous: PracticeResult, corrected: PracticeResult) => void;
  lists: CustomWordList[];
  onSaveBookmarkChanges: (wordId: number, selectedIds: string[], pendingLists: CustomWordList[]) => void;
  onExit: () => void;
}) {
  const [quickFontChoice, setQuickFont] = useState<QuickFontMode>("normal");
  const quickFont = resolveQuickFont(quickFontChoice, settings.chineseFont, settings.quickFonts);
  const pinyinInputRef = useRef<HTMLInputElement>(null);
  const meaningInputRef = useRef<HTMLInputElement>(null);
  function navigateWithInputFocus(action: () => void) {
    // Mount the next input within the tap handler so mobile browsers can open the keyboard.
    flushSync(action);
    const input = pinyinInputRef.current ?? meaningInputRef.current;
    if (input && !input.closest(".combined-card")) input.focus({ preventScroll: true });
  }
  const [singlePinyin, setSinglePinyin] = useState("");
  const pending = session && session.pendingPinyin?.key === exerciseKey(session) ? session.pendingPinyin : undefined;
  const direction = session?.queue[session.index]?.direction;
  const combined = isCombined(direction);
  const flexible = isFlexible(direction);
  const { sources, answers } = directionParts(direction);
  const toneOnly = direction === "zh-tone";
  const needsMeaning = answers.includes("nl");
  const needsPinyin = answers.includes("pinyin");
  const needsWriting = answers.includes("zh");
  const needsTone = answers.includes("tone");
  const separateTone = flexible && needsTone && !needsPinyin;
  const toneInput = pending?.tones ?? "";
  const meaningInput = pending?.meaning ?? "";
  const pinyinInput = combined || flexible ? pending?.input ?? "" : singlePinyin;

  function saveAnswerDraft(input: string, writingMistakes = pending?.writingMistakes, meaning = meaningInput, tones = toneInput) {
    if (!session) return;
    const answerWordId = pending?.answerWordId ?? session.queue[session.index].wordId;
    onSessionChange({ ...session, pendingPinyin: {
      key: exerciseKey(session), input, meaning, tones, answerWordId, writingMistakes,
    } });
  }

  function setPinyinInput(input: string) {
    if (combined || flexible) saveAnswerDraft(input);
    else setSinglePinyin(input);
  }
  function editPinyin(tone: number | "ü") {
    const input = pinyinInputRef.current;
    if (!input) return;
    const start = input.selectionStart ?? pinyinInput.length;
    const end = input.selectionEnd ?? start;
    const edit = tone === "ü"
      ? applyPinyinUmlaut(pinyinInput, start, end)
      : applyPinyinTone(pinyinInput, start, end, tone);
    flushSync(() => setPinyinInput(edit.value));
    input.focus({ preventScroll: true });
    input.setSelectionRange(edit.cursor, edit.cursor);
  }
  const currentResult = session?.results?.[session.index];
  const pinyinCorrect = currentResult ? resultGrade(currentResult, toneOnly ? "tone" : "pinyin") : null;
  function toggleGrade(form: AnswerForm) {
    if (!session || !currentResult) return;
    const updated = toggleResultGrade(session, form);
    if (updated === session) return;
    const corrected = updated.results?.[session.index];
    if (!corrected) return;
    onCorrectResult(currentResult, corrected);
    onSessionChange(updated);
  }
  const [mistakesSaved, setMistakesSaved] = useState(false);
  useEffect(() => setMistakesSaved(false), [session?.id]);
  function recordOutcome(correct: boolean, reason: ResultReason, details: Pick<PracticeResult,"input" | "writingMistakes" | "meaning" | "meaningCorrect" | "answerWordId"> = {}) {
    if (!session || session.results?.[session.index]) return session;
    const exercise = session.queue[session.index];
    const reviewedAt = Date.now();
    const reviewBefore = progress[exercise.wordId] || emptyWordProgress();
    const record = (correct: boolean, reason: ResultReason, data: Parameters<typeof recordPracticeResult>[3] = {}) =>
      recordPracticeResult(session, correct, reason, { ...data, reviewBefore, reviewedAt });
    const rateResult = (skill: Skill, passed: boolean, direction?: Direction, directionCorrect = passed) =>
      onRate(exercise.wordId, skill, passed, direction, directionCorrect, reviewedAt);
    const promptWord = words.find(candidate => candidate.id === exercise.wordId);
    const candidates = (combined || flexible) && promptWord ? matchingPromptWords(promptWord, exercise.direction, words) : [];
    // The stroke quiz fixes the written word. With two text answers, accept any matching reading and meaning of the same word.
    const choices = needsWriting ? [promptWord].filter((w): w is Word => !!w) : candidates;
    if (flexible && promptWord) {
      const grading = (candidate: Word) => ({
        spelling: !needsPinyin || checkSpelling(pinyinInput, candidate),
        tone: !needsTone || (checkTones(needsPinyin ? pinyinInput : toneInput, candidate, needsPinyin) && (!needsPinyin || !checkSpelling(pinyinInput, candidate) || checkPinyinAnswer(pinyinInput, candidate, exercise.direction, [candidate]))),
        meaning: !needsMeaning || checkMeaning(meaningInput, candidate),
      });
      const target = choices.find(candidate => Object.values(grading(candidate)).every(Boolean)) ?? promptWord;
      const grades = grading(target);
      const writingMistakes = details.writingMistakes ?? pending?.writingMistakes;
      const writingCorrect = !needsWriting || writingIsAccepted(writingMistakes || []);
      const correct = reason !== "revealed" && grades.spelling && grades.tone && grades.meaning && writingCorrect;
      const updated = record(correct, reason === "revealed" ? reason : "combined", {
        ...details, input: needsPinyin ? pinyinInput : undefined, pinyinCorrect: needsPinyin ? grades.spelling : undefined,
        tones: needsTone ? (needsPinyin ? pinyinInput : toneInput) : undefined, toneCorrect: needsTone ? grades.tone : undefined,
        meaning: needsMeaning ? meaningInput : undefined, meaningCorrect: needsMeaning ? grades.meaning : undefined,
        writingMistakes, answerWordId: target.id,
      });
      if (updated !== session) {
        const skills: [Skill, boolean][] = [];
        if (needsMeaning) skills.push(["meaning", grades.meaning]);
        if (needsPinyin || needsTone) skills.push(["pronunciation", grades.spelling && grades.tone]);
        if (needsWriting) skills.push(["writing", writingCorrect]);
        skills.forEach(([skill, passed], index) => rateResult(skill, reason !== "revealed" && passed, index === skills.length - 1 ? exercise.direction : undefined, correct));
      }
      return updated;
    }
    const pronunciationMatches = (candidate: Word) => !needsPinyin || checkPinyinAnswer(pinyinInput, candidate, exercise.direction, [candidate]);
    const target = choices.find(w => pronunciationMatches(w) && (!needsMeaning || checkMeaning(meaningInput, w)))
      ?? choices.find(w => needsMeaning && checkMeaning(meaningInput, w)) ?? promptWord;
    const pronunciationCorrect = !!target && pronunciationMatches(target);
    const meaningCorrect = !!target && checkMeaning(meaningInput, target);
    const writingMistakes = details.writingMistakes ?? pending?.writingMistakes;
    const writingCorrect = writingIsAccepted(writingMistakes || []);
    const combinedCorrect = reason === "combined" && (!needsPinyin || pronunciationCorrect)
      && (!needsWriting || writingCorrect) && (!needsMeaning || meaningCorrect);
    const updated = record(combined ? combinedCorrect : correct, reason, combined ? {
      ...details, writingMistakes, input: pinyinInput, pinyinCorrect: needsPinyin && pinyinInput.trim() ? pronunciationCorrect : undefined,
      meaning: needsMeaning ? meaningInput : undefined, meaningCorrect: needsMeaning ? meaningCorrect : undefined, answerWordId: target?.id,
    } : details);
    if (updated !== session) {
      if (combined) {
        if (needsMeaning) rateResult("meaning", meaningCorrect);
        if (needsPinyin) rateResult("pronunciation", pronunciationCorrect, needsWriting ? undefined : exercise.direction, combinedCorrect);
        if (needsWriting) rateResult("writing", writingCorrect, exercise.direction, combinedCorrect);
      } else {
        rateResult(exercise.skill, correct, exercise.direction);
      }
    }
    return updated;
  }
  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ key: string; mistakes: number[] }>).detail;
      if (!session || session.revealed || !detail || detail.key !== exerciseKey(session)) return;
      const count = [...displayHanzi(words.find(word => word.id === (pending?.answerWordId ?? session.queue[session.index]?.wordId))?.hanzi || "")].filter(char => /[\u3400-\u9fff]/.test(char)).length;
      if (!Array.isArray(detail.mistakes) || detail.mistakes.length !== count) return;
      if (combined) {
        saveAnswerDraft(pinyinInput, detail.mistakes);
        return;
      }
      const updated = recordOutcome(writingIsAccepted(detail.mistakes), "writing", { writingMistakes: detail.mistakes });
      if (updated) onSessionChange({ ...updated, revealed: true });
    };
    window.addEventListener("chinees:writing-result", listener);
    return () => window.removeEventListener("chinees:writing-result", listener);
  }, [session, onRate, onSessionChange, pinyinInput, meaningInput, toneInput]);
  useEffect(() => { if (!session?.revealed) { setSinglePinyin(""); } }, [session?.index, session?.direction, session?.date, session?.revealed]);
  const audioWord = session && !session.revealed && sources.includes("audio") ? words.find(word => word.id === session.queue[session.index]?.wordId) : undefined;
  const [audioFailed, setAudioFailed] = useState(false);
  useEffect(() => {
    setAudioFailed(false);
    if (!audioWord) return;
    setAudioFailed(!speakMandarin(audioWord.hanzi, settings.speechRate));
    return () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); };
  }, [audioWord?.id, session?.index, direction, settings.speechRate]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [answerWritingOpen, setAnswerWritingOpen] = useState(false);
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const [bookmarkSelectedIds, setBookmarkSelectedIds] = useState<string[]>([]);
  const [pendingBookmarkLists, setPendingBookmarkLists] = useState<CustomWordList[]>([]);
  const [bookmarkLastTouched, setBookmarkLastTouched] = useState<string | null>(null);
  const [newListName, setNewListName] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
          event.defaultPrevented || event.isComposing || event.repeat ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      if (settingsOpen || answerWritingOpen || bookmarkOpen ||
          document.querySelector('[aria-modal="true"], .examples-modal-backdrop, .word-sheet')) return;
      const target = event.target;
      if (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest("input, textarea, select, [role='textbox'], [role='slider'], [role='tablist'], [role='radiogroup']"))) return;
      const button = document.querySelector<HTMLButtonElement>(
        event.key === "ArrowRight"
          ? ".learn-page .session-nav-next"
          : ".learn-page .session-nav-prev"
      );
      if (!button || button.disabled) return;
      event.preventDefault();
      button.click();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, answerWritingOpen, bookmarkOpen]);

  function openBookmarkSheet() {
    if (!session?.queue[session.index]) return;
    const wordId = session.queue[session.index].wordId;
    setBookmarkSelectedIds(lists.filter((list) => list.wordIds.includes(wordId)).map((list) => list.id));
    setPendingBookmarkLists([]);
    setBookmarkLastTouched(null);
    setNewListName("");
    setBookmarkOpen(true);
  }

  function cancelBookmarkChanges() {
    setBookmarkOpen(false);
    setPendingBookmarkLists([]);
    setNewListName("");
  }
  function rememberSaveList(listId: string) {
    localStorage.setItem("chinees.last-custom-list.v1", listId);
  }

  function exitSession() {
    if (session && session.index < session.queue.length &&
        !window.confirm(session.test ? "Toets verlaten? Je voortgang blijft bewaard." : "Oefensessie verlaten? Je voortgang blijft bewaard.")) return;
    setSettingsOpen(false);
    onExit();
  }

  function restart() {
    if (!session) return;
    if (session.reviewOrigin) onSessionChange(createFocusedLearningSession(session.reviewOrigin, session.queue, session.title || "Gericht oefenen"));
    else if (session.test) { const next = createTestSession(session.wordIds, session.wordIds.length); if (next) onSessionChange(next); }
    else onSessionChange(createLearningSession(session.date, session.wordIds, session.title, session.direction));
  }

  if (!session?.queue.length) return <EmptyState title="Je daglijst wordt klaargezet" text="Ga even terug naar Vandaag en open de leersessie opnieuw." />;
  const exercise = session.queue[session.index];
  if (!exercise) {
    const score = sessionScore(session);
    const mistakes = sessionMistakes(session);
    const partScores = sessionPartScores(session);
    const saved = mistakesSaved || lists.some(list => list.mistakeSessionId === mistakes.id);
    return (
      <div className="page daily-complete">
        <p className="eyebrow">{session.test && !session.reviewOrigin ? "Toets voltooid" : "Oefenlijst voltooid"}</p>
        <h1>{session.title || "Resultaat"}</h1>
        {!session.test && <p className="practice-score-directions">{[...new Set(session.queue.map(exercise => directionLabels[exercise.direction]))].join(" · ")}</p>}
        <PracticeScoreCard score={score}/>
        <PracticePartBreakdown scores={partScores} onRetry={part => onSessionChange(createFocusedLearningSession(session, part.retryExercises, practicePartLabels[part.part]))}/>
        <div className="completion-actions" role="group" aria-label="Volgende actie">
          {mistakes.wordIds.length > 0 ? <>
            <button type="button" className="button primary-button completion-primary" onClick={() => onSessionChange(session.test || session.reviewOrigin ? createFocusedLearningSession(session.reviewOrigin ?? session, session.queue.filter(exercise => mistakes.wordIds.includes(exercise.wordId)), session.reviewOrigin ? session.title || "Gericht oefenen" : "Nog oefenen") : createLearningSession(`mistakes:${Date.now()}`, mistakes.wordIds, "Nog oefenen", session.direction))}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1M20 4v7h-7"/></svg>
              <span>Oefen mijn fouten <small>{mistakes.wordIds.length} {mistakes.wordIds.length === 1 ? "woord" : "woorden"}</small></span><span className="completion-arrow" aria-hidden="true">›</span>
            </button>
            <div className="completion-secondary">
              <button type="button" disabled={saved} onClick={() => { onSaveMistakes(session); setMistakesSaved(true); }}><MonoIcon name={saved ? "bookmark-filled" : "bookmark"} size={21}/><span>{saved ? "Bewaard" : "Bewaar fouten"}</span></button>
              <button type="button" onClick={restart}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1M20 4v7h-7"/></svg><span>Hele lijst opnieuw</span></button>
              <button type="button" onClick={onExit}><MonoIcon name="learn" size={21}/><span>{session.test ? "Terug naar Toets" : "Terug naar Leren"}</span></button>
            </div>
          </> : <>
            <button type="button" className="button primary-button completion-primary" onClick={onExit}><MonoIcon name="learn" size={21}/><span>{session.test ? "Terug naar Toets" : "Terug naar Leren"}</span><span className="completion-arrow" aria-hidden="true">›</span></button>
            <div className="completion-secondary single-action"><button type="button" onClick={restart}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6.1M20 4v7h-7"/></svg><span>Hele lijst opnieuw</span></button></div>
          </>}
        </div>
        {session.reviewOrigin && <button type="button" className="button secondary-button completion-return" onClick={() => onSessionChange(session.reviewOrigin!)}>Terug naar resultaat</button>}

      </div>
    );
  }
  const word = words.find((item) => item.id === (currentResult?.answerWordId ?? pending?.answerWordId ?? exercise.wordId));
  if (!word) return <EmptyState title="Dit woord is niet beschikbaar" text="Start de daglijst opnieuw om verder te oefenen." />;
  const activeSession: LearningSession = session;
  const activeWord: Word = word;

  function previous() {
    if (activeSession.index === 0) return;
    onSessionChange({
      ...activeSession,
      index: activeSession.index - 1,
      direction: activeSession.test || activeSession.reviewOrigin ? activeSession.queue[activeSession.index - 1].direction : activeSession.direction,
      revealed: !!activeSession.results?.[activeSession.index - 1],
      promptMode: "character",
      ratings: {},
    });
  }

  function submitTextAnswers(allowIncomplete = false) {
    if (activeSession.revealed) return;
    if (flexible) {
      if (!allowIncomplete && ((needsPinyin && !pinyinInput.trim()) || (needsMeaning && !meaningInput.trim()) || (separateTone && !/^[1-5]+$/.test(toneSelection)) || (needsWriting && !pending?.writingMistakes))) return;
      const updated = recordOutcome(true, "combined");
      if (updated) onSessionChange({ ...updated, revealed: true });
      return;
    }
    if (!allowIncomplete && ((needsPinyin && !pinyinInput.trim()) || (needsMeaning && !meaningInput.trim()))) return;
    if (combined) {
      if (!allowIncomplete && needsWriting && !pending?.writingMistakes) {
        pinyinInputRef.current?.blur();
        return;
      }
      const updated = recordOutcome(true, "combined");
      if (updated) onSessionChange({ ...updated, revealed: true });
      return;
    }
    if (needsMeaning) {
      const match = promptMatches.find(candidate => checkMeaning(meaningInput, candidate));
      const updated = recordOutcome(!!match, "meaning", { meaning: meaningInput, meaningCorrect: !!match, answerWordId: match?.id });
      if (updated) onSessionChange({ ...updated, revealed: true });
      return;
    }
    const updated = recordOutcome(checkPinyinAnswer(pinyinInput, activeWord, exercise.direction, words), "pinyin", { input: pinyinInput });
    if (updated) onSessionChange({ ...updated, revealed: true });
  }

  function next() {
    if (!activeSession.revealed && !currentResult) {
      const writingStarted = needsWriting && (Boolean(pending?.writingMistakes?.length) ||
        Boolean(document.querySelector(".flashcard .stroke-quiz-practice [data-writing-attempted='true']")));
      if (flexible && ((needsPinyin && pinyinInput.trim()) || (needsMeaning && meaningInput.trim()) || (separateTone && /[1-5]/.test(toneSelection)) || writingStarted)) {
        submitTextAnswers(true);
        return;
      }
      if (toneOnly && /[1-5]/.test(toneSelection)) {
        const answer = toneExerciseAnswer(toneParts, toneSelection);
        const match = answer ? promptMatches.find(candidate => checkPinyinAnswer(answer, candidate, exercise.direction, [candidate])) : undefined;
        const partialAnswer = toneParts.map((part, index) => /[1-5]/.test(toneSelection[index]) ? part.spelling + toneSelection[index] : "").filter(Boolean).join(" ");
        const updated = recordOutcome(!!match, "tone", { input: answer || partialAnswer, answerWordId: match?.id });
        if (updated) onSessionChange({ ...updated, revealed: true });
        return;
      }
      if ((needsPinyin && pinyinInput.trim()) || (needsMeaning && meaningInput.trim()) || (combined && writingStarted)) {
        submitTextAnswers(true);
        return;
      }
      if (writingStarted) {
        const updated = recordOutcome(false, "writing");
        if (updated) onSessionChange({ ...updated, revealed: true });
        return;
      }
    }
    const advanced = advanceLearningSession(activeSession);
    onSessionChange({ ...advanced, revealed: !!advanced.results?.[advanced.index] });
  }

  function switchDirection(direction: Direction) {
    if (direction === activeSession.direction) { setSettingsOpen(false); return; }
    onSessionChange(changeLearningDirection(activeSession, direction));
    setSettingsOpen(false);
  }

  function shuffleRemaining() {
    const queue = [...activeSession.queue];
    const positions = queue.map((_, index) => index).filter(index => index > activeSession.index && !activeSession.results?.[index]);
    const rest = positions.map(index => queue[index]);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    positions.forEach((position, index) => { queue[position] = rest[index]; });
    onSessionChange({ ...activeSession, queue });
    setSettingsOpen(false);
  }

  const selectedListCount = activeSession.date.startsWith("review:")
    ? activeSession.date.slice("review:".length).split(",").filter(Boolean).length
    : null;

  const hanziStyle = { "--characters": Math.max([...displayWordHanzi(word)].length, 1) } as React.CSSProperties;
  const promptMatches = matchingPromptWords(word, exercise.direction, words);
  const toneParts = toneOnly || separateTone ? toneExerciseParts(basePinyin(word.hanzi,word.pinyin)) : [];
  // Ignore older drafts whose syllable count was produced by the previous parser.
  const rawToneDraft = separateTone ? toneInput : pending?.input ?? "";
  const toneDraft = rawToneDraft.length === toneParts.length ? rawToneDraft : "";
  const toneSelection = toneParts.map((_, index) => toneDraft[index] || "0").join("");
  const enteredPronunciation = flexible && currentResult && currentResult.reason !== "revealed"
    ? needsPinyin && currentResult.input?.trim() && (resultGrade(currentResult, "pinyin") !== true || (needsTone && resultGrade(currentResult, "tone") !== true))
      ? currentResult.input
      : separateTone && resultGrade(currentResult, "tone") !== true && currentResult.tones?.trim()
        ? toneExerciseAnswer(toneParts, currentResult.tones) || currentResult.tones
        : ""
    : "";
  const feedbackInput = currentResult?.input ?? pinyinInput;
  const feedback = !flexible && currentResult?.reason !== "revealed" && pinyinCorrect === false ? pinyinFeedback(feedbackInput, promptMatches.flatMap(acceptedWordPinyin)) : null;
  const literal = literalMeaning(word);
  const showLiteral = [...word.hanzi].length > 1 &&
    literal.trim().toLocaleLowerCase("nl-BE") !== word.meaningNl.trim().toLocaleLowerCase("nl-BE");
  const storedInLists = lists.some((list) => list.wordIds.includes(word.id));
  const savedBookmarkIds = lists.filter((list) => list.wordIds.includes(word.id)).map((list) => list.id);
  const bookmarkDirty = pendingBookmarkLists.length > 0 ||
    savedBookmarkIds.length !== bookmarkSelectedIds.filter((id) => lists.some((list) => list.id === id)).length ||
    savedBookmarkIds.some((id) => !bookmarkSelectedIds.includes(id));
  function saveBookmarkChanges() {
    if (!bookmarkDirty) return;
    onSaveBookmarkChanges(activeWord.id, bookmarkSelectedIds, pendingBookmarkLists);
    if (bookmarkLastTouched && bookmarkSelectedIds.includes(bookmarkLastTouched)) {
      rememberSaveList(bookmarkLastTouched);
    }
    setBookmarkOpen(false);
    setPendingBookmarkLists([]);
    setNewListName("");
  }

  return (
    <div className="page learn-page" data-test-session={session.test ? "true" : undefined}>
      <header className="session-toolbar">
        <button className="session-icon-button session-exit-button" type="button" aria-label="Sessie verlaten" title="Sessie verlaten" onClick={exitSession}>✕</button>
        <div className="session-progress" role="progressbar" aria-label="Voortgang oefensessie" aria-valuemin={0} aria-valuemax={session.queue.length} aria-valuenow={session.index + 1}>
          <div className="session-progress-track"><div className="session-progress-fill" style={{ width: `${(session.index + 1) / session.queue.length * 100}%` }} /></div>
          <span>{session.index + 1} / {session.queue.length}</span>
        </div>
        <button className="session-icon-button session-settings-button" type="button" aria-label="Instellingen" title="Sessie-instellingen" onClick={() => setSettingsOpen(true)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="23" height="23"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 15 .1.1 1.4 1.1-1.5 2.6-1.7-.5a8.6 8.6 0 0 1-1.8 1l-.4 1.7h-3l-.4-1.7a8.4 8.4 0 0 1-1.8-1l-1.7.5-1.5-2.6 1.4-1.1a8 8 0 0 1 0-2.1l-1.4-1.1 1.5-2.6 1.7.5a8.5 8.5 0 0 1 1.8-1L12.5 7h3l.4 1.8a8.4 8.4 0 0 1 1.8 1l1.7-.5 1.5 2.6-1.4 1.1a8 8 0 0 1-.1 2Z" transform="translate(-2.1 -2)" /></svg>
        </button>
      </header>

      <section style={quickFont !== "normal" ? { "--hanzi-font": chineseFontStack(quickFont) } as React.CSSProperties : undefined} data-exercise-key={exerciseKey(session)} data-writing-hanzi={!session.revealed && needsWriting ? displayWordHanzi(word) : undefined} data-writing-completed={!session.revealed && combined && pending?.writingMistakes ? JSON.stringify(pending.writingMistakes) : undefined} className={`flashcard ${combined ? "combined-card" : ""} ${session.revealed ? "revealed" : ""}`}>
        <div className="flashcard-meta">
          <div className="display-controls" role="group" aria-label="Weergave">
            <ToneHintSwitch enabled={settings.toneHints} onChange={onToneHintsChange} disabled={(toneOnly || (flexible && (needsTone || needsPinyin))) && !session.revealed}/>
            <SandhiSwitch enabled={settings.showSandhi} onChange={onSandhiChange}/>
            <ScriptSwitch mode={settings.scriptMode} onChange={onScriptModeChange}/>
            <QuickFontSwitch mode={quickFont} defaultFont={settings.chineseFont} selected={settings.quickFonts} onChange={setQuickFont}/>
          </div>
          <span className="flashcard-hsk-tag">{levelLabel(word.level, word.custom)}</span>
          <button className="card-bookmark-button" type="button" aria-label="Bewaren in lijst" title="Bewaren in lijst" aria-pressed={storedInLists} onClick={openBookmarkSheet}>
            <MonoIcon name={storedInLists ? "bookmark-filled" : "bookmark"} size={20} />
          </button>
        </div>
        <div className="flashcard-scroll">
          {(session.revealed || (!toneOnly && sources.includes("zh"))) && (
            <div className="prompt-mode-toggle" aria-label="Weergave van het Chinese woord">
              <button type="button" className={session.promptMode === "character" ? "active" : ""}
                onClick={() => onSessionChange({ ...session, promptMode: "character" })}>Karakter</button>
              <button type="button" className={session.promptMode === "strokes" ? "active" : ""}
                onClick={() => onSessionChange({ ...session, promptMode: "strokes" })}>Schrijfvolgorde</button>
            </div>
          )}
          {!session.revealed ? (
            <>
              <p className="card-instruction">{directionLabels[exercise.direction]}</p>
              {flexible ? <div className="flexible-prompt" data-tone-colors={needsTone || needsPinyin ? "off" : undefined}>
                {sources.includes("audio") && <button className="button secondary-button audio-prompt" type="button" onClick={() => setAudioFailed(!speakMandarin(word.hanzi, settings.speechRate))}><MonoIcon name="speaker" size={30}/> {audioFailed ? "Audio niet beschikbaar · probeer opnieuw" : "Opnieuw luisteren"}</button>}
                {sources.includes("zh") && (session.promptMode === "strokes" ? <StrokeOrderPreview hanzi={displayWordHanzi(word)}/> : <div className="prompt-hanzi" style={hanziStyle}>{displayWordHanzi(word)}</div>)}
                {sources.includes("pinyin") && <div className="prompt-meaning" lang="zh-Latn">{needsTone ? basePinyin(word.hanzi,word.pinyin).normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g,"").normalize("NFC").replace(/[0-5]/g,"") : <TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/>}</div>}
                {sources.includes("nl") && <div className="prompt-meaning" lang="nl">{word.meaningNl}</div>}
              </div> : exercise.direction.startsWith("zh-")
                ? (session.promptMode === "character" ? <div key={exercise.direction + String(settings.toneHints)} className="prompt-hanzi" data-tone-colors={toneOnly || (needsPinyin && !settings.toneHints) ? "off" : undefined} style={hanziStyle}>{displayWordHanzi(word)}</div> : <StrokeOrderPreview hanzi={displayWordHanzi(word)} />)
                : <div className={"prompt-meaning" + (exercise.direction.startsWith("nl-") && (word.meaningNl.length > 42 || word.meaningNl.split(/\s+/).some(part => part.length > 18)) ? " long-prompt" : "")} lang={exercise.direction.startsWith("nl-") ? "nl" : "zh-Latn"}>{exercise.direction.startsWith("pinyin-") ? <TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/> : displayHanzi(promptValue(word, exercise.direction))}</div>}
              {toneOnly && <div className="pinyin-answer-form" data-tone-colors="off">
                {toneParts.length ? <>
                  {toneParts.map((part, index) => <div key={index}>
                    <p style={{fontSize: "1.35rem", fontWeight: 650, margin: "8px 0"}}>{part.spelling}</p>
                    <div className="pinyin-tone-toolbar" role="group" aria-label={`Toon voor ${part.spelling}, lettergreep ${index + 1}`}>
                      <PinyinToneButtons selected={Number(toneSelection[index])} onChoose={tone => {
                        if (typeof tone !== "number") return;
                        const selection = toneSelection.slice(0,index) + String(tone) + toneSelection.slice(index + 1);
                        const answer = toneExerciseAnswer(toneParts, selection);
                        if (!answer) {
                          saveAnswerDraft(selection);
                          return;
                        }
                        const match = promptMatches.find(candidate => checkPinyinAnswer(answer, candidate, exercise.direction, [candidate]));
                        const updated = recordOutcome(!!match, "tone", {input: answer, answerWordId: match?.id});
                        if (updated) onSessionChange({...updated, revealed: true});
                      }} />
                    </div>
                  </div>)}
                </> : <p>Geen herkenbare pinyin voor deze toonoefening. Ga naar de volgende kaart.</p>}
              </div>}
              {separateTone && <div className="pinyin-answer-form" data-tone-colors="off">{toneParts.map((part,index) => <div key={index}>{sources.includes("pinyin") && <p>{part.spelling}</p>}<div className="pinyin-tone-toolbar" role="group" aria-label={`Toon voor lettergreep ${index+1}`}><PinyinToneButtons selected={Number(toneSelection[index])} onChoose={tone => { if(typeof tone === "number") saveAnswerDraft(pinyinInput, pending?.writingMistakes, meaningInput, toneSelection.slice(0,index) + String(tone) + toneSelection.slice(index+1)); }}/></div></div>)}</div>}
              {(needsPinyin || needsMeaning || (flexible && separateTone)) && <form id="practice-answer-form" className="pinyin-answer-form" onSubmit={event => {
                event.preventDefault();
                submitTextAnswers();
              }}>
                {needsMeaning && <>
                  <label htmlFor="meaning-answer">NL</label>
                  <input id="meaning-answer" ref={meaningInputRef} autoFocus={!combined} placeholder="Typ de Nederlandse betekenis" lang="nl" aria-label="Nederlandse betekenis" value={meaningInput}
                    onChange={event => saveAnswerDraft(pinyinInput, pending?.writingMistakes, event.target.value)} autoComplete="off" />
                </>}
                {needsPinyin && <>
                {combined && <label htmlFor="pinyin-answer">拼音</label>}
                <input autoFocus={!combined} ref={pinyinInputRef} aria-label="Pinyinantwoord" id="pinyin-answer" value={pinyinInput} onChange={event => setPinyinInput(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
                {(!flexible || needsTone) && <div className="pinyin-tone-toolbar" role="group" aria-label="Toon toepassen">
                  <PinyinToneButtons editing onChoose={editPinyin} />
                </div>}
                </>}
              </form>}
              {combined && <>
                {needsWriting && <div className="combined-writing" onPointerDown={() => pinyinInputRef.current?.blur()}>
                  <strong>汉字</strong>
                  <div className="combined-writing-target" />
                </div>}
              </>}
              {(!toneOnly || toneParts.length > 0) && <div className={"practice-answer-actions" + (needsPinyin || needsMeaning || separateTone ? " has-check" : "")} role="group" aria-label="Antwoordacties">
                {(needsPinyin || needsMeaning || separateTone) && <button className="button primary-button practice-check-button" type="submit" form="practice-answer-form" aria-label="Controleer antwoord" title="Controleer antwoord"
                  disabled={Boolean((needsPinyin && !pinyinInput.trim()) || (needsMeaning && !meaningInput.trim()) || (combined && needsWriting && !pending?.writingMistakes) || (separateTone && !/^[1-5]+$/.test(toneSelection)))}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>
                </button>}
                <button type="button" className="button reveal-button practice-reveal-button" aria-label="Toon het antwoord" title="Toon het antwoord" onClick={() => { const updated = recordOutcome(false, "revealed"); if (updated) onSessionChange({ ...updated, revealed: true }); }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                  {!(needsPinyin || needsMeaning || separateTone) && <span>Toon antwoord</span>}
                </button>
              </div>}
            </>
          ) : (
            <div className="answer-block">
              {currentResult && <div className="answer-status-row" role="group" aria-label="Antwoordresultaat">
                {currentResult.reason === "revealed" ? <AnswerStatusItem label="Antwoord getoond" status="revealed"/> : resultForms(currentResult.direction)
                  .sort((a, b) => ["zh", "tone", "pinyin", "nl"].indexOf(a) - ["zh", "tone", "pinyin", "nl"].indexOf(b))
                  .map(form => {
                    const grade = resultGrade(currentResult, form);
                    const answered = form === "zh" ? currentResult.reason === "writing" || !!currentResult.writingMistakes?.length
                      : form === "nl" ? !!currentResult.meaning?.trim()
                      : form === "tone" && !toneOnly ? !!currentResult.tones?.trim() : !!currentResult.input?.trim();
                    const status = grade === true ? "correct" : currentResult.manualGrades?.[form] === false || answered ? "incorrect" : "unanswered";
                    const label = { zh: "汉字", tone: toneOnly ? "Tonen" : "Toon", pinyin: "Pinyin", nl: "NL" }[form];
                    return <AnswerStatusItem key={form} label={label} status={status} onToggle={() => toggleGrade(form)}/>;
                  })}
              </div>}
              {(currentResult?.reason === "meaning" || currentResult?.reason === "combined") && needsMeaning && resultGrade(currentResult, "nl") !== true && <p className="answer-meaning-correction">{currentResult.meaning?.trim() ? <>Jouw antwoord: <b>{currentResult.meaning}</b></> : "Nederlands niet ingevuld"}</p>}
              {currentResult?.reason === "combined" && needsPinyin && resultGrade(currentResult, "pinyin") !== true && !currentResult.input?.trim() && <p className="answer-meaning-correction">Pinyin niet ingevuld</p>}
              {currentResult?.reason === "combined" && needsWriting && resultGrade(currentResult, "zh") !== true && !currentResult.writingMistakes?.length && <p className="answer-meaning-correction">汉字 niet ingevuld</p>}
              {enteredPronunciation && <p className="answer-meaning-correction">Jouw antwoord: <b><FeedbackPinyin value={enteredPronunciation} reference={basePinyin(word.hanzi, word.pinyin)} toneColors={settings.toneColors}/></b></p>}
              {feedback && currentResult?.reason !== "revealed" && <section className="pinyin-feedback-error" aria-label="Antwoord verbeteren">
                <p>Jouw antwoord: <b><FeedbackPinyin value={feedbackInput} reference={feedback.expected} toneColors={settings.toneColors}/></b></p>
                <p>Juiste antwoord: <b><FeedbackPinyin value={feedback.expected} toneColors={settings.toneColors}/></b></p>
                {feedback.details.length > 0 && <details><summary>Toelichting</summary><ul>{feedback.details.map((detail,index) => <li key={index}>{detail}</li>)}</ul></details>}
              </section>}
              {promptMatches.length > 1 && <details><summary>Geldige opgeslagen antwoorden</summary>{promptMatches.map(candidate => <p key={candidate.id}>{displayWordHanzi(candidate)} · {candidate.pinyin} · {candidate.meaningNl}</p>)}</details>}
              {session.promptMode === "strokes"
                ? <StrokeOrderPreview hanzi={displayWordHanzi(word)} />
                : <div className="answer-hanzi" style={hanziStyle}>{displayWordHanzi(word)}</div>}
              <div className="answer-pronunciation">
                <span className="answer-pinyin"><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></span>
              </div>
              <div className="answer-meaning" lang="nl">{word.meaningNl}</div>
              {showLiteral && <p className="answer-literal">Letterlijk: {displayHanzi(literal)}</p>}
              <WordActions key={word.id} word={word} speechRate={settings.speechRate} onWrite={() => setAnswerWritingOpen(true)} onExplore={() => onExplore(word)} onSoundExplore={()=>onSoundExplore(word)} />
            </div>
          )}
        </div>
      </section>

      <nav className="session-bottom-nav" aria-label="Kaartnavigatie">
        <button className="session-nav-button session-nav-prev" type="button" onClick={() => navigateWithInputFocus(previous)} disabled={session.index === 0} aria-label="Vorige kaart" title="Vorige kaart">‹</button>
        <span className="session-bottom-counter">{session.index + 1} / {session.queue.length}</span>
        <button className="session-nav-button session-nav-next" type="button" onClick={() => navigateWithInputFocus(next)} aria-label="Volgende kaart" title="Volgende kaart">›</button>
      </nav>

      {answerWritingOpen && session.revealed && (
        <div className="session-sheet-backdrop" onClick={() => setAnswerWritingOpen(false)}>
          <section className="session-sheet answer-writing-sheet" role="dialog" aria-modal="true" aria-labelledby="answer-writing-title" onClick={event => event.stopPropagation()}>
            <div className="session-sheet-handle" aria-hidden="true" />
            <div className="session-sheet-heading">
              <h2 id="answer-writing-title">Schrijfwijze · {displayWordHanzi(word)}</h2>
              <button type="button" className="session-icon-button" aria-label="Sluiten" onClick={() => setAnswerWritingOpen(false)}>✕</button>
            </div>
            <HanziPractice key={word.id} hanzi={displayWordHanzi(word)} precision={settings.drawingPrecision} />
          </section>
        </div>
      )}

      {bookmarkOpen && (
        <div className="session-sheet-backdrop" onClick={cancelBookmarkChanges}>
          <section className="session-sheet session-bookmark-sheet" role="dialog" aria-modal="true" aria-labelledby="bookmark-sheet-title" onClick={(event) => event.stopPropagation()}>
            <div className="session-sheet-handle" aria-hidden="true" />
            <div className="session-sheet-heading">
              <h2 id="bookmark-sheet-title">Bewaren in lijst</h2>
              <div className="bookmark-sheet-actions">
                <button type="button" className="session-icon-button bookmark-save-button" aria-label="Opslaan" title="Opslaan en sluiten" disabled={!bookmarkDirty} onClick={saveBookmarkChanges}>
                  <MonoIcon name="save" size={21} />
                </button>
                <button type="button" className="session-icon-button" aria-label="Terug zonder opslaan" title="Terug zonder opslaan" onClick={cancelBookmarkChanges}>✕</button>
              </div>
            </div>
            <p className="session-sheet-label">Selecteer een of meerdere lijsten voor {displayWordHanzi(word)}.</p>
            <div className="bookmark-list-options">
              {[...lists, ...pendingBookmarkLists].map((list) => (
                <label key={list.id}>
                  <input
                    type="checkbox"
                    checked={bookmarkSelectedIds.includes(list.id)}
                    onChange={(event) => {
                      setBookmarkSelectedIds((current) => event.target.checked
                        ? [...current, list.id]
                        : current.filter((id) => id !== list.id));
                      setBookmarkLastTouched(list.id);
                    }}
                  />
                  <span>{list.name}</span>
                </label>
              ))}
              {lists.length === 0 && pendingBookmarkLists.length === 0 && <p>Je hebt nog geen eigen lijsten.</p>}
            </div>
            <form className="bookmark-new-list" onSubmit={(event) => {
              event.preventDefault();
              const name = newListName.trim();
              if (!name) return;
              const alreadyNamed = [...lists, ...pendingBookmarkLists].some((list) => list.name.toLocaleLowerCase("nl-BE") === name.toLocaleLowerCase("nl-BE"));
              if (alreadyNamed) return;
              const pending = createCustomList([], name)[0];
              setPendingBookmarkLists((current) => [...current, pending]);
              setBookmarkSelectedIds((current) => [...current, pending.id]);
              setBookmarkLastTouched(pending.id);
              setNewListName("");
            }}>
              <input value={newListName} onChange={(event) => setNewListName(event.target.value)} placeholder="Naam nieuwe lijst" aria-label="Naam nieuwe lijst" />
              <button type="submit" disabled={!newListName.trim()}>+ Nieuwe lijst</button>
            </form>
            {bookmarkDirty && <p className="bookmark-unsaved-hint" role="status">Niet-opgeslagen wijzigingen</p>}
          </section>
        </div>
      )}

      {settingsOpen && (
        <div className="session-sheet-backdrop" onClick={() => setSettingsOpen(false)}>
          <section className="session-sheet" role="dialog" aria-modal="true" aria-labelledby="session-sheet-title" onClick={(event) => event.stopPropagation()}>
            <div className="session-sheet-handle" aria-hidden="true" />
            <div className="session-sheet-heading">
              <h2 id="session-sheet-title">Sessie-instellingen</h2>
              <button className="session-icon-button" type="button" aria-label="Sluit instellingen" onClick={() => setSettingsOpen(false)}>✕</button>
            </div>
            <details><summary>Resultaten per richting in deze reeks</summary>
              {directions.filter(direction => session.queue.some(exercise => exercise.direction === direction)).map(direction => {
                const scores = session.wordIds.map(id => progress[id]?.directions?.[direction]);
                const testResults = Object.values(session.results ?? {}).filter(result => result.direction === direction && result.reason !== "skipped");
                const correct = session.test ? testResults.filter(result => result.correct).length : scores.reduce((sum, score) => sum + (score?.correct || 0), 0);
                const incorrect = session.test ? testResults.filter(result => !result.correct && result.reason !== "revealed").length : scores.reduce((sum, score) => sum + (score?.incorrect || 0), 0);
                return <p key={direction}>{directionLabels[direction]}: {correct} goed · {incorrect} fout</p>;
              })}
            </details>
            {!session.test && <><p className="session-sheet-label">Oefenrichting</p>
            <DirectionPicker initialDirection={session.direction} onApply={switchDirection}/></>}
            <div className="session-sheet-info">
              <span>{selectedListCount !== null ? "Geselecteerde daglijsten" : "Reeks"}</span>
              <strong>{selectedListCount !== null ? selectedListCount : (session.title || "Daglijst")}</strong>
            </div>
            {!session.test && <button type="button" className="session-shuffle-button" onClick={shuffleRemaining} disabled={session.index >= session.queue.length - 2}>Schud resterende woorden</button>}
          </section>
        </div>
      )}
    </div>
  );
}

function PronunciationRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Opnemen wordt niet ondersteund door deze browser.");
      return;
    }
    try {
      setError("");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start();
      setRecording(true);
    } catch {
      setError("Geef microfoontoegang om je uitspraak op te nemen.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  return (
    <div className="pronunciation-recorder">
      <button type="button" className={`button secondary-button ${recording ? "recording" : ""}`} onClick={recording ? stopRecording : startRecording}>
        {recording ? "■ Stop opname" : "● Neem je uitspraak op"}
      </button>
      {audioUrl && <audio controls src={audioUrl} />}
      {error && <small>{error}</small>}
    </div>
  );
}

function SkillRating({ label, value, onRate }: { label: string; value?: boolean; onRate: (value: boolean) => void }) {
  return (
    <div className="skill-rating">
      <span>{label}</span>
      <div>
        <button className={value === false ? "selected no" : ""} onClick={() => onRate(false)} aria-label={`${label} niet gekend`}>×</button>
        <button className={value === true ? "selected yes" : ""} onClick={() => onRate(true)} aria-label={`${label} gekend`}>✓</button>
      </div>
    </div>
  );
}

type SentenceCard = {
  id: string;
  wordId: number;
  level: HskLevel;
  word: string;
  chinese: string;
  pinyin: string;
  dutch: string;
  grammar?: string;
  gloss?: string;
};
type SentencePracticeState = {
  direction: Direction;
  queue: string[];
  index: number;
  revealed: boolean;
  known: number;
  missed: number;
  results: Record<string, boolean>;
};
const sentenceCards: SentenceCard[] = words
  .filter((word) => !word.custom)
  .flatMap((word) => curatedExamplesForWord(word).map((example, index) => ({
    id: `${word.id}:${index}`,
    wordId: word.id,
    level: word.level,
    word: word.hanzi,
    ...example,
  })));
const sentenceById = new Map(sentenceCards.map((sentence) => [sentence.id, sentence]));
const SENTENCE_PRACTICE_KEY = "chinees.sentence-practice.v1";

function shuffleSentenceCards(cards: SentenceCard[]) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function restoreSentencePractice(): SentencePracticeState | null {
  try {
    const saved = localStorage.getItem(SENTENCE_PRACTICE_KEY);
    if (!saved) return null;
    const value = JSON.parse(saved) as SentencePracticeState;
    if (!Array.isArray(value.queue) || !value.queue.length || value.queue.some((id) => !sentenceById.has(id))) return null;
    if (!Number.isInteger(value.index) || value.index < 0 || value.index > value.queue.length) return null;
    if (value.direction !== "zh-nl" && value.direction !== "nl-zh") return null;
    return { ...value, results: value.results || {}, known: value.known || 0, missed: value.missed || 0, revealed: Boolean(value.revealed) };
  } catch {
    return null;
  }
}

function SentencePractice({ speechRate, dailySets, showSandhi, onSandhiChange }: { speechRate: number; dailySets: DailySetMap; showSandhi: boolean; onSandhiChange: (enabled: boolean) => void }) {
  const [direction, setDirection] = useState<Direction>("zh-nl");
  const [count, setCount] = useState("10");
  const [level, setLevel] = useState<HskLevel | "all">("all");
  const [onlyLearned, setOnlyLearned] = useState(false);
  const learnedWordIds = new Set(Object.values(dailySets).flatMap((set) => set.wordIds));
  const available = sentenceCards.filter((card) => (level === "all" || card.level === level)
    && (!onlyLearned || learnedWordIds.has(card.wordId)));
  const requestedCount = Number(count);
  const validCount = Number.isInteger(requestedCount) && requestedCount >= 1;
  const sessionCount = validCount ? Math.min(requestedCount, available.length) : 0;
  const [session, setSession] = useState<SentencePracticeState | null>(restoreSentencePractice);
  const [showDetails, setShowDetails] = useState(false);
  const [writingCharacter, setWritingCharacter] = useState<string | null>(null);

  useEffect(() => {
    if (session) localStorage.setItem(SENTENCE_PRACTICE_KEY, JSON.stringify(session));
    else localStorage.removeItem(SENTENCE_PRACTICE_KEY);
  }, [session]);

  function startSession() {
    if (!sessionCount) return;
    const shuffled = shuffleSentenceCards(available);
    const limit = sessionCount;
    setSession({ direction, queue: shuffled.slice(0, limit).map((item) => item.id),
      index: 0, revealed: false, known: 0, missed: 0, results: {} });
    setShowDetails(false);
    setWritingCharacter(null);
  }

  function recordAnswer(correct: boolean) {
    if (!session || !session.revealed) return;
    const id = session.queue[session.index];
    const prior = session.results[id];
    setSession({ ...session, index: session.index + 1, revealed: false,
      known: session.known - (prior === true ? 1 : 0) + (correct ? 1 : 0),
      missed: session.missed - (prior === false ? 1 : 0) + (correct ? 0 : 1),
      results: { ...session.results, [id]: correct } });
    setShowDetails(false);
    setWritingCharacter(null);
  }

  const current = session && session.index < session.queue.length
    ? sentenceById.get(session.queue[session.index])
    : null;
  const completed = session && session.index >= session.queue.length;
  return (
    <div className="sentence-practice-page">
      <header className="sentence-practice-heading">
        <p className="eyebrow">Oefenen</p>
        <h1>Voorbeeldzinnen</h1>
      </header>
      {!session && (
        <section className="sentence-practice-panel">
          <fieldset className="sentence-practice-fieldset">
            <legend>Oefenrichting</legend>
            <label><input type="radio" name="sentence-direction" checked={direction === "zh-nl"} onChange={() => setDirection("zh-nl")} /> Chinees → Nederlands</label>
            <label><input type="radio" name="sentence-direction" checked={direction === "nl-zh"} onChange={() => setDirection("nl-zh")} /> Nederlands → Chinees</label>
          </fieldset>
          <fieldset className="sentence-practice-fieldset">
            <legend>HSK-niveau</legend>
            <select aria-label="HSK-niveau" value={level} onChange={(event) => setLevel(event.target.value === "all" ? "all" : event.target.value === "7-9" ? "7-9" : Number(event.target.value) as HskLevel)}>
              <option value="all">Alle niveaus</option>
              {hskLevels.map((item) => <option key={item} value={item}>{levelLabel(item)}</option>)}
            </select>
          </fieldset>
          <fieldset className="sentence-practice-fieldset">
            <legend>Woorden</legend>
            <label><input type="checkbox" checked={onlyLearned} onChange={(event) => setOnlyLearned(event.target.checked)} /> Enkel reeds geleerde woorden</label>
            {onlyLearned && <small>Woorden die voorkomen in minstens één daglijst onder Leren.</small>}
          </fieldset>
          <fieldset className="sentence-practice-fieldset">
            <legend>Aantal zinnen</legend>
            <input aria-label="Aantal zinnen" aria-describedby="sentence-maximum" type="number" min={1} max={available.length} step={1} value={count}
              disabled={!available.length} onChange={(event) => setCount(event.target.value)} />
            <span id="sentence-maximum" role="status">Maximum: {available.length}</span>
          </fieldset>
          {!available.length && <p role="status">{onlyLearned ? "Geen gecureerde voorbeeldzinnen voor geleerde woorden binnen dit HSK-filter." : "Nog geen gecureerde voorbeeldzinnen voor dit HSK-niveau."}</p>}
          {available.length > 0 && !validCount && <p role="status">Vul een geheel aantal van minstens 1 in.</p>}
          <button type="button" className="button primary-button full-button" disabled={!sessionCount} onClick={startSession}>
            {validCount && requestedCount > available.length && available.length > 0 ? `Start met oefenen (${sessionCount} zinnen)` : "Start met oefenen"}
          </button>
        </section>
      )}
      {session && (
        <section className="sentence-practice-panel">
          <div className="sentence-practice-session-top">
            <span>{completed ? "Afgerond" : `Zin ${session.index + 1} van ${session.queue.length}`}</span>
            {!completed && <div className="display-controls sentence-display-controls"><SandhiSwitch enabled={showSandhi} onChange={onSandhiChange}/></div>}
            <button type="button" className="sentence-practice-reset" onClick={() => {
              if (window.confirm("De huidige oefensessie beëindigen?")) setSession(null);
            }}>Nieuwe sessie</button>
          </div>
          <div className="sentence-practice-progress" role="progressbar" aria-valuemin={0} aria-valuemax={session.queue.length} aria-valuenow={session.index}>
            <span style={{ width: `${(session.index / session.queue.length) * 100}%` }} />
          </div>
          {completed ? (
            <div className="sentence-practice-finished">
              <h2>Oefensessie voltooid</h2>
              <PracticeScoreCard unit="zinnen" score={{total:session.queue.length, correct:session.known, incorrect:session.missed, revealed:0, unanswered:Math.max(0,session.queue.length-session.known-session.missed), percent:session.queue.length ? Math.round(session.known/session.queue.length*100) : 0}}/>
              <button type="button" className="button primary-button full-button" onClick={() => setSession(null)}>Nog eens oefenen</button>
            </div>
          ) : current && (
            <>
              <p className="sentence-practice-question">{session.direction === "zh-nl" ? "Wat betekent deze zin?" : "Hoe zeg je dit in het Chinees?"}</p>
              <div className={session.direction === "zh-nl" ? "sentence-practice-prompt hanzi" : "sentence-practice-prompt"} lang={session.direction === "zh-nl" ? scriptLang() : "nl"}>
                {session.direction === "zh-nl" ? displayHanzi(current.chinese) : current.dutch}
              </div>
              {session.direction === "zh-nl" && (
                <button type="button" className="sentence-practice-audio" onClick={() => speakMandarin(current.chinese, speechRate)}>
                  <MonoIcon name="speaker" size={19} /> Beluister de zin
                </button>
              )}
              {!session.revealed ? (
                <button type="button" className="button primary-button full-button" onClick={() => setSession({ ...session, revealed: true })}>Toon het antwoord</button>
              ) : (
                <div className="sentence-practice-answer">
                  <div className="sentence-practice-answer-chinese" lang={scriptLang()}>
                    {[...displayHanzi(current.chinese)].map((char, index) => /[\u3400-\u9fff]/.test(char)
                      ? <button type="button" key={index} className="examples-character"
                          onClick={() => setWritingCharacter(char)} aria-label={`Bekijk schrijfvolgorde van ${char}`} style={{color:(() => { const tone = baseHanziTones(current.chinese,current.pinyin)?.[[...current.chinese.slice(0,index)].filter(c => /[\u3400-\u9fff]/.test(c)).length]; return tone && tone <= 5 ? "var(--tone-" + tone + ")" : undefined; })()}}>{char}</button>
                      : <span key={index}>{char}</span>)}
                    <button className="sentence-practice-inline-audio" type="button"
                      onClick={() => speakMandarin(current.chinese, speechRate)} aria-label="Beluister de zin">
                      <MonoIcon name="speaker" size={20} />
                    </button>
                  </div>
                  <p className="sentence-practice-pinyin"><TonePinyin hanzi={current.chinese} pinyin={current.pinyin}/></p>
                  <p className="sentence-practice-translation">{current.dutch}</p>
                  <button type="button" className="sentence-practice-details-toggle"
                    aria-expanded={showDetails} onClick={() => setShowDetails(!showDetails)}>
                    Grammatica en gebruik {showDetails ? "⌃" : "⌄"}
                  </button>
                  {showDetails && (
                    <div className="sentence-practice-grammar">
                      <p>{current.grammar && displayHanzi(current.grammar)}</p>{current.gloss && <small>{displayHanzi(current.gloss)}</small>}
                    </div>
                  )}
                  <div className="sentence-practice-rating" role="group" aria-label="Zelfbeoordeling">
                    <button type="button" onClick={() => recordAnswer(false)}>Wist ik niet</button>
                    <button type="button" onClick={() => recordAnswer(true)}>Wist ik</button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
      {writingCharacter && createPortal(
        <div className="examples-modal-backdrop" onClick={() => setWritingCharacter(null)}>
          <section className="examples-writing-panel" role="dialog" aria-modal="true"
            aria-label={`Schrijfvolgorde van ${writingCharacter}`} onClick={(event) => event.stopPropagation()}>
            <button type="button" className="examples-writing-close" onClick={() => setWritingCharacter(null)} aria-label="Sluiten">×</button>
            <h3>Schrijfvolgorde · {writingCharacter}</h3>
            <StrokeOrderPreview hanzi={writingCharacter} />
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}

function WordExampleCard({ word, speechRate }: { word: Word; speechRate: number }) {
  const [open, setOpen] = useState(false);
  const [writingCharacter, setWritingCharacter] = useState<string | null>(null);
  const examples = examplesForWord(word);
  const [extraOpen, setExtraOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [extraState, setExtraState] = useState<"loading" | "ready" | "error">("loading");
  const [extraExamples, setExtraExamples] = useState<TatoebaExample[]>([]);
  const [retry, setRetry] = useState(0);
  const sentenceKey = (text: string) => text.replace(/[^\u3400-\u9fff]/g, "");
  const shownExamples: (ContextualWordExample & { tatoeba?: TatoebaExample })[] = extraOpen
    ? extraExamples.filter(example => !examples.some(existing => sentenceKey(existing.chinese) === sentenceKey(example.chinese)))
      .map(example => ({ chinese: example.chinese, pinyin: example.pinyin, dutch: example.translation, tatoeba: example }))
    : examples;

  function closeExamples() {
    setWritingCharacter(null);
    setSourcesOpen(false);
    setExtraOpen(false);
    setOpen(false);
  }

  useEffect(() => {
    if (!open || !extraOpen) return;
    let active = true;
    setExtraState("loading");
    extraExamplesForWord(word).then(result => {
      if (!active) return;
      setExtraExamples(result);
      setExtraState("ready");
    }).catch(() => {
      if (active) setExtraState("error");
    });
    return () => { active = false; };
  }, [open, extraOpen, word.id, retry]);


  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (writingCharacter) setWritingCharacter(null);
        else if (sourcesOpen) setSourcesOpen(false);
        else if (extraOpen) setExtraOpen(false);
        else setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, writingCharacter, extraOpen, sourcesOpen]);

  return (
    <>
      <button type="button" className="word-examples-action"
        onClick={() => setOpen(true)} aria-label={`Voorbeelden voor ${displayWordHanzi(word)} bekijken`} title="Voorbeeldzinnen">
        <MonoIcon name="words" size={22} /><span>Zinnen</span>
      </button>
      {open && createPortal(
        <div className="examples-modal-backdrop" onClick={closeExamples}>
          <section className="examples-modal" role="dialog" aria-modal="true"
            aria-label={`${sourcesOpen ? "Bronnen" : extraOpen ? "Extra voorbeelden" : "Voorbeelden"} voor ${displayWordHanzi(word)}`} onClick={(event) => event.stopPropagation()}>
            <header className="examples-modal-header">
              <div><h2>{sourcesOpen ? "Bronnen" : extraOpen ? "Extra" : "Voorbeelden"} · {displayWordHanzi(word)}</h2><span><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/> · {word.meaningNl}</span></div>
              <div className="examples-header-actions">
                {sourcesOpen ? <button type="button" className="examples-icon-button" onClick={() => setSourcesOpen(false)} aria-label="Terug naar extra voorbeelden" title="Terug"><MonoIcon name="back"/></button>
                  : extraOpen ? <>
                    <button type="button" className="examples-icon-button" onClick={() => { setWritingCharacter(null); setExtraOpen(false); }} aria-label="Terug naar voorbeelden" title="Terug"><MonoIcon name="back"/></button>
                    {extraState === "ready" && shownExamples.length > 0 && <button type="button" className="examples-icon-button" onClick={() => setSourcesOpen(true)} aria-label="Bronnen en licentie" title="Bronnen en licentie"><MonoIcon name="info"/></button>}
                  </> : !word.custom && <button type="button" className="examples-icon-button" onClick={() => { setExtraState("loading"); setExtraOpen(true); }} aria-label="Extra voorbeeldzinnen openen" title="Extra voorbeeldzinnen"><MonoIcon name="plus"/></button>}
                <button type="button" onClick={closeExamples} aria-label="Sluiten">×</button>
              </div>
            </header>
            <div className="examples-modal-body">
              {!sourcesOpen && extraOpen && (extraState !== "ready" || shownExamples.length === 0) && <div className="examples-extra-info">
                {extraState === "loading" && <p role="status">Extra zinnen laden…</p>}
                {extraState === "error" && <p role="alert">Extra zinnen konden niet worden geladen. <button type="button" className="examples-extra-label" onClick={() => setRetry(value => value + 1)}>Opnieuw</button></p>}
                {extraState === "ready" && shownExamples.length === 0 && <p>Geen extra zinnen gevonden binnen dit HSK-niveau.</p>}
              </div>}
              {sourcesOpen && <div className="examples-attribution">
                <p>Bron: <a href="https://tatoeba.org" target="_blank" rel="noopener noreferrer">Tatoeba</a> · <a href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noopener noreferrer">CC BY 2.0 FR</a>. Chinees in vereenvoudigd schrift; pinyin met toonmarkeringen. Niveau en lezingen zijn automatisch geselecteerd.</p>
                {shownExamples.flatMap(example => example.tatoeba ? [<section className="examples-attribution-item" key={example.tatoeba.id}>
                  <strong lang={scriptLang()}>{displayHanzi(example.chinese)}</strong>
                  <div className="examples-extra-source">
                    <a href={tatoebaSentenceUrl(example.tatoeba.id)} target="_blank" rel="noopener noreferrer">Tatoeba: {example.tatoeba.author || "bijdragers"}</a>
                    {" · "}<a href={tatoebaSentenceUrl(example.tatoeba.translationId)} target="_blank" rel="noopener noreferrer">Vertaling: {example.tatoeba.translationAuthor || "bijdragers"}</a>
                    {example.tatoeba.pinyinAuthor && ` · Pinyin: ${example.tatoeba.pinyinAuthor}`}
                    {example.tatoeba.simplifiedAuthor && ` · Vereenvoudigd: ${example.tatoeba.simplifiedAuthor}`}
                  </div>
                </section>] : [])}
              </div>}
              {!sourcesOpen && (!extraOpen || extraState === "ready") && shownExamples.map((example, index) => (
                <section className="examples-modal-item" key={`${example.chinese}-${index}`}>
                  {!extraOpen && (example.meaning || examples.length > 1) && <div className="examples-modal-number">{example.meaning ?? `Betekenis of gebruik ${index + 1}`}{example.reading ? ` · ${example.reading}` : ""}</div>}
                  <div className="examples-modal-sentence">
                    <div className="examples-modal-hanzi" lang={scriptLang()}>
                      {[...displayHanzi(example.chinese)].map((char, i) => /[\u3400-\u9fff]/.test(char)
                        ? <button type="button" className="examples-character" key={i}
                            onClick={() => setWritingCharacter(char)} aria-label={`Bekijk schrijfvolgorde van ${char}`}
                            style={{ color: (() => { const tone = baseHanziTones(example.chinese,example.pinyin)?.[[...example.chinese.slice(0, i)].filter((c) => /[\u3400-\u9fff]/.test(c)).length] || example.toneNumbers?.[[...example.chinese.slice(0, i)].filter((c) => /[\u3400-\u9fff]/.test(c)).length]; return tone && tone <= 5 ? `var(--tone-${tone})` : undefined; })() }}>{char}</button>
                        : <span key={i}>{char}</span>)}
                    </div>
                    <button type="button" className="examples-modal-speaker" onClick={() => speakMandarin(example.chinese, speechRate)}
                      aria-label="Luister naar deze voorbeeldzin"><MonoIcon name="speaker" size={21}/></button>
                  </div>
                  <p className="examples-modal-pinyin"><TonePinyin hanzi={example.chinese} pinyin={example.pinyin}/></p>
                  <p className="examples-modal-translation" lang={example.tatoeba?.language ?? "nl"}>{example.tatoeba?.language === "en" && <span className="examples-language-tag">EN </span>}{example.dutch}</p>
                  {example.gloss && <p className="examples-modal-gloss">{displayHanzi(example.gloss)}</p>}
                  {example.grammar && <div className="examples-modal-grammar"><strong>Grammatica en gebruik</strong><p>{displayHanzi(example.grammar)}</p></div>}
                </section>
              ))}
            </div>
            {writingCharacter && <div className="examples-writing-overlay" onClick={() => setWritingCharacter(null)}>
              <div className="examples-writing-panel" onClick={(event) => event.stopPropagation()}>
                <button type="button" className="examples-writing-close" onClick={() => setWritingCharacter(null)} aria-label="Schrijfvolgorde sluiten">×</button>
                <h3>Schrijfvolgorde · {writingCharacter}</h3>
                <StrokeOrderPreview hanzi={writingCharacter}/>
              </div>
            </div>}
          </section>
        </div>,
        document.body
      )}
    </>
  );
}

function ArticleGuide({
  progress,
  speechRate,
  onProgress,
  onQuiz,
  onPractice,
  onSelectWord,
  onResetArticle,
}: {
  progress: ArticleProgressMap;
  onSelectWord: (word: Word) => void;
  onResetArticle: (id: string) => void;
  speechRate: number;
  onProgress: (articleId: string, patch: { read?: boolean; understood?: boolean }) => void;
  onQuiz: (articleId: string, correct: boolean) => void;
  onPractice: (wordIds: number[], title: string) => void;
}) {
  const [unknownCharacter, setUnknownCharacter] = useState<string | null>(null);
  function linkedText(value: string, convert = false) {
    return value.split(/([\u3400-\u9fff]+)/g).flatMap<React.ReactNode>((part, index) => {
      if (!/^[\u3400-\u9fff]+$/.test(part)) return [part];
      const result: React.ReactNode[] = [];
      let offset = 0;
      while (offset < part.length) {
        let match: Word | undefined;
        let length = part.length - offset;
        for (; length > 0; length--) {
          match = words.find(word => word.hanzi === part.slice(offset, offset + length));
          if (match) break;
        }
        const token = match ? match.hanzi : part[offset];
        const visibleToken = convert ? displayHanzi(part).slice(offset, offset + token.length) : token;
        const entry = match;
        result.push(<button type="button" className="examples-character" style={{font: "inherit", color: "inherit", padding: 0, display: "inline", textDecoration: "underline", lineHeight: 1, verticalAlign: "baseline"}} key={`${index}-${offset}`} onClick={() => entry ? onSelectWord(entry) : setUnknownCharacter(visibleToken)} aria-label={`Bekijk ${visibleToken}`}>{visibleToken}</button>);
        offset += token.length;
      }
      return result;
    });
  }
  const [selected, setSelected] = useState<Article | null>(null);
  const [level, setLevel] = useState<"Alles" | ArticleLevel>("Alles");
  const [kind, setKind] = useState<"Alles" | ArticleKind>("Alles");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<number, number>>({});

  const filtered = articles.filter((item) => (
    (level === "Alles" || item.level === level)
    && (kind === "Alles" || item.kind === kind)
    && (!onlyOpen || !progress[item.id]?.understood)
  ));
  const openTopics = filtered.filter((item) => !progress[item.id]?.understood);
  const studiedTopics = filtered.filter((item) => progress[item.id]?.understood);
  const readCount = articles.filter((item) => progress[item.id]?.read).length;
  const understoodCount = articles.filter((item) => progress[item.id]?.understood).length;
  const percentage = Math.round((understoodCount / articles.length) * 100);

  function openArticle(item: Article) {
    flushSync(() => { setSelected(item); setExerciseAnswers({}); setUnknownCharacter(null); });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    requestAnimationFrame(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); });
  }

  if (selected) {
    const itemProgress = progress[selected.id] || { read: false, understood: false };
    const courseExercises = exercisesForArticle(selected);
    const relatedWords = relatedWordsForArticle(selected, words);
    const currentIndex = articles.findIndex((item) => item.id === selected.id);
    const previous = articles[currentIndex - 1];
    const next = articles[currentIndex + 1];
    return (
      <article className="page article-reader">
        <button className="article-back" onClick={() => setSelected(null)}>
          <span aria-hidden="true">←</span> Alle onderwerpen
        </button>

        <header className="article-header">
          <div className="article-meta">
            <span>{selected.level}</span>
            <span>{selected.hsk}</span>
            <span>{selected.kind}</span>
            <span>{selected.minutes} min</span>
          </div>
          <div className="article-title-character" aria-hidden="true">{displayHanzi(selected.chineseTitle)}</div>
          <p className="eyebrow">Onderwerp {selected.order} van {articles.length}</p>
          <h1>{selected.title}</h1>
          <label style={{display: "inline-flex", alignItems: "center", gap: 8, position: "relative", zIndex: 2, margin: "8px 0 12px", cursor: "pointer", fontSize: 14}}>
            <input type="checkbox" checked={itemProgress.understood} onChange={(event) => {
              if (event.target.checked) onProgress(selected.id, { read: true, understood: true });
              else { onResetArticle(selected.id); setExerciseAnswers({}); }
            }} />
            Afgerond
          </label>
          <p className="article-lead">{linkedText(selected.summary)}</p>
        </header>

        <section className="article-body">
          <h2>Uitleg</h2>
          {selected.explanation.map((paragraph) => <p key={paragraph}>{linkedText(paragraph)}</p>)}
        </section>

        {selected.deepDive?.length ? (
          <section className="article-body deep-dive-card">
            <p className="eyebrow">Meer diepgang</p>
            <h2>Nuance en werkelijk gebruik</h2>
            {selected.deepDive.map((paragraph) => <p key={paragraph}>{linkedText(paragraph)}</p>)}
          </section>
        ) : null}

        <section className="article-body">
          <h2>Patronen</h2>
          <div className="pattern-list">
            {selected.patterns.map((pattern) => (
              <div key={pattern.formula}>
                <strong>{linkedText(pattern.formula)}</strong>
                <p>{linkedText(pattern.meaning)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="article-body">
          <h2>Voorbeelden</h2>
          <div className="article-examples">
            {selected.examples.map((example) => (
              <div key={`${example.chinese}-${example.pinyin}`} className="article-example">
                <div>
                  <strong>{linkedText(example.chinese, true)}</strong>
                  <span>{example.pinyin}</span>
                  <p>{example.dutch}</p>
                  {example.note && <small>{linkedText(example.note)}</small>}
                  {example.analysis && <small className="example-analysis">{linkedText(example.analysis)}</small>}
                </div>
                <button
                  className="article-audio"
                  onClick={() => speakMandarin(example.chinese, speechRate)}
                  aria-label={`Luister naar ${example.chinese}`}
                >
                  ◖))
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="article-body remember-card">
          <h2>Onthoud dit</h2>
          <ul>
            {selected.remember.map((item) => <li key={item}>{linkedText(item)}</li>)}
          </ul>
        </section>

        {selected.pitfalls?.length ? (
          <section className="article-body pitfalls-card">
            <p className="eyebrow">Vermijd deze fouten</p>
            <h2>Veelgemaakte fouten</h2>
            <ul>
              {selected.pitfalls.map((item) => <li key={item}>{linkedText(item)}</li>)}
            </ul>
          </section>
        ) : null}

        {selected.practiceSteps?.length ? (
          <section className="article-body practice-plan-card">
            <p className="eyebrow">Actief verwerken</p>
            <h2>Zo oefen je dit onderwerp</h2>
            <ol>
              {selected.practiceSteps.map((item) => <li key={item}>{linkedText(item)}</li>)}
            </ol>
          </section>
        ) : null}

        {selected.dialogue?.length ? (
          <section className="article-body">
            <h2>Mini-dialoog</h2>
            <div className="article-dialogue">
              {selected.dialogue.map((line, index) => (
                <div key={`${line.speaker}-${index}`}>
                  <span>{line.speaker}</span>
                  <div>
                    <strong>{linkedText(line.chinese, true)}</strong>
                    <small>{line.pinyin}</small>
                    <p>{line.dutch}</p>
                  </div>
                  <button className="article-audio" onClick={() => speakMandarin(line.chinese, speechRate)} aria-label={`Luister naar ${line.chinese}`}>◖))</button>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {selected.culture?.length ? (
          <section className="article-body culture-card">
            <p className="eyebrow">Taal in context</p>
            <h2>Cultuur- en gebruiksnotitie</h2>
            {selected.culture.map((paragraph) => <p key={paragraph}>{linkedText(paragraph)}</p>)}
          </section>
        ) : null}

        {courseExercises.length ? (
          <section className="article-body">
            <h2>Controleer en herhaal</h2>
            <p className="exercise-intro">Elke les bevat meerdere vragen. Foute antwoorden kun je meteen opnieuw proberen en later opnieuw herhalen.</p>
            <div className="article-exercises">
              {courseExercises.map((exercise, exerciseIndex) => {
                const chosen = exerciseAnswers[exerciseIndex];
                const answered = chosen !== undefined;
                return (
                  <div key={exercise.question} className="article-exercise">
                    <strong>{linkedText(exercise.question)}</strong>
                    <div>
                      {exercise.options.map((option, optionIndex) => (
                        <button
                          key={option}
                          className={[
                            answered && optionIndex === exercise.answer ? "correct" : "",
                            answered && optionIndex === chosen && chosen !== exercise.answer ? "incorrect" : "",
                          ].filter(Boolean).join(" ")}
                          onClick={() => {
                            if (!answered) onQuiz(selected.id, optionIndex === exercise.answer);
                            setExerciseAnswers((current) => ({ ...current, [exerciseIndex]: optionIndex }));
                          }}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    {answered && <p className={chosen === exercise.answer ? "exercise-good" : "exercise-try"}>{linkedText(exercise.explanation)}</p>}
                  </div>
                );
              })}
            </div>
            {(itemProgress.quizAttempts || 0) > 0 && (
              <p className="quiz-history">
                Over alle pogingen: <strong>{itemProgress.quizCorrect || 0} van {itemProgress.quizAttempts} juist</strong>
              </p>
            )}
          </section>
        ) : null}

        {relatedWords.length ? (
          <section className="article-body related-words">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Van theorie naar praktijk</p>
                <h2>Oefen de kernwoorden</h2>
              </div>
              <span>{relatedWords.length} woorden</span>
            </div>
            <div className="related-word-grid">
              {relatedWords.map((word) => (
                <div key={word.id} role="button" tabIndex={0} aria-label={`Open woordkaart voor ${displayWordHanzi(word)}`} onClick={() => onSelectWord(word)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelectWord(word); } }} style={{cursor: "pointer"}}>
                  <strong style={{lineHeight: 1.4, overflow: "visible", textDecoration: "none"}}>{displayWordHanzi(word)}</strong>
                  <span>{word.pinyin}</span>
                  <small>{word.meaningNl}</small>
                </div>
              ))}
            </div>
            <button className="button primary-button full-button" onClick={() => onPractice(relatedWords.map((word) => word.id), selected.title)}>
              Oefen deze leswoorden <span aria-hidden="true">→</span>
            </button>
          </section>
        ) : null}

        <nav className="article-pagination" aria-label="Vorige en volgende onderwerp">
          {previous ? (
            <button onClick={() => openArticle(previous)}>
              <small>Vorige</small>
              <strong>← {previous.title}</strong>
            </button>
          ) : <span />}
          {next ? (
            <button onClick={() => openArticle(next)}>
              <small>Volgende</small>
              <strong>{next.title} →</strong>
            </button>
          ) : <span />}
        </nav>
        {unknownCharacter && createPortal(<div className="examples-modal-backdrop" onClick={() => setUnknownCharacter(null)}><section className="examples-writing-panel" role="dialog" aria-modal="true" aria-label={`Karakter ${unknownCharacter}`} onClick={event => event.stopPropagation()}><button type="button" className="examples-writing-close" onClick={() => setUnknownCharacter(null)} aria-label="Sluiten">×</button><h3>{unknownCharacter}</h3><p>{literalGlosses[toSimplified(unknownCharacter)] || "Geen afzonderlijk woord in de woordenlijst."}</p><StrokeOrderPreview hanzi={unknownCharacter}/></section></div>, document.body)}
      </article>
    );
  }

  return (
    <div className="page article-guide">
      <section className="guide-hero">
        <div>
          <p className="eyebrow">Leerlijn</p>
          <h1>Begrijp hoe Chinees werkt</h1>
          <p>Van klanken en zinsbouw tot natuurlijke gesprekken en gevorderde constructies.</p>
        </div>
        <div className="guide-progress" style={{ "--progress": `${percentage * 3.6}deg` } as React.CSSProperties}>
          <strong>{percentage}%</strong>
          <span>begrepen</span>
        </div>
      </section>

      <div className="guide-stats">
        <span><strong>{articles.length}</strong> onderwerpen</span>
        <span><strong>{readCount}</strong> gelezen</span>
        <span><strong>{understoodCount}</strong> begrepen</span>
      </div>

      <section className="guide-filters" aria-label="Filter onderwerpen">
        <div>
          <span>Niveau</span>
          <div className="filter-chips">
            {(["Alles", ...articleLevels] as const).map((item) => (
              <button key={item} className={level === item ? "active" : ""} onClick={() => setLevel(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span>Soort</span>
          <div className="filter-chips">
            {(["Alles", ...articleKinds] as const).map((item) => (
              <button key={item} className={kind === item ? "active" : ""} onClick={() => setKind(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>
        <label className="open-filter">
          <input type="checkbox" checked={onlyOpen} onChange={(event) => setOnlyOpen(event.target.checked)} />
          Toon alleen wat ik nog niet begrijp
        </label>
      </section>

      <div className="article-section-heading">
        <div>
          <p className="eyebrow">Jouw route</p>
          <h2>{openTopics.length ? `${openTopics.length} nog te bestuderen` : "Alles bestudeerd"}</h2>
        </div>
        {(level !== "Alles" || kind !== "Alles" || onlyOpen) && (
          <button onClick={() => { setLevel("Alles"); setKind("Alles"); setOnlyOpen(false); }}>Wis filters</button>
        )}
      </div>

      {openTopics.length > 0 && (
        <>
          <div className="next-topic-label">
            <span>Volgende onderwerp</span>
            <strong>{openTopics[0].order} van {articles.length}</strong>
          </div>
          <section className="article-grid open-topics-grid">
            {openTopics.map((item, index) => {
              const itemProgress = progress[item.id];
              return (
                <button className={`article-tile ${index === 0 ? "next-topic" : ""}`} key={item.id} onClick={() => openArticle(item)}>
                  <span className="article-order">{String(item.order).padStart(2, "0")}</span>
                  <span className="article-kind">{item.kind}</span>
                  <strong className="article-tile-hanzi">{displayHanzi(item.chineseTitle)}</strong>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <span className="article-tile-footer">
                    <span>{item.level} · {item.minutes} min</span>
                    {itemProgress?.read ? <b>Gelezen</b> : <b>{index === 0 ? "Bestudeer nu →" : "Open →"}</b>}
                  </span>
                </button>
              );
            })}
          </section>
        </>
      )}

      {!onlyOpen && studiedTopics.length > 0 && (
        <details className="studied-topics">
          <summary>
            <span><strong>Bestudeerde onderwerpen</strong><small>{studiedTopics.length} onderwerpen</small></span>
            <span className="studied-chevron" aria-hidden="true">⌄</span>
          </summary>
          <section className="article-grid studied-article-grid">
            {studiedTopics.map((item) => (
              <button className="article-tile understood" key={item.id} onClick={() => openArticle(item)}>
                <span className="article-order">{String(item.order).padStart(2, "0")}</span>
                <span className="article-kind">{item.kind}</span>
                <strong className="article-tile-hanzi">{displayHanzi(item.chineseTitle)}</strong>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <span className="article-tile-footer">
                  <span>{item.level} · {item.minutes} min</span>
                  <b className="complete-badge">✓ Begrepen</b>
                </span>
              </button>
            ))}
          </section>
        </details>
      )}

      {!filtered.length && (
        <div className="guide-empty">
          <strong>Alles in deze selectie is begrepen.</strong>
          <p>Wis de filters om je volledige leerlijn opnieuw te bekijken.</p>
        </div>
      )}

      <section className="article-sources">
        <p className="eyebrow">Bronnen en aanpak</p>
        <h2>Zelf geschreven, inhoudelijk gecontroleerd</h2>
        <p>De Nederlandse uitleg en voorbeelden zijn voor deze app geschreven. De ordening en grammaticale dekking zijn gecontroleerd aan de hand van deze open bronnen.</p>
        {articleSources.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
            <span><strong>{source.label}</strong><small>{source.detail}</small></span>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </section>
    </div>
  );
}

function WordList({
  onExplore,
  onSoundExplore,
  onSelect,
  onSpeak,
  onOpenSettings,
  onAddWord,
}: {
  onExplore: () => void;
  onSoundExplore: () => void;
  onSelect: (word: Word) => void;
  onSpeak: (word: Word) => void;
  onOpenSettings: () => void;
  onAddWord: (input: NewCustomWord) => void;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<"all" | HskLevel | "custom">("all");
  const [showAddWord, setShowAddWord] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [newHanzi, setNewHanzi] = useState("");
  const [newPinyin, setNewPinyin] = useState("");
  const [newMeaning, setNewMeaning] = useState("");

  const filtered = useMemo(() => searchWords(words.filter((word) => (
    level === "all" || (level === "custom" ? word.custom : !word.custom && word.level === level)
  )), query), [query, level]);
  const formatter = new Intl.NumberFormat("nl-BE");
  const isFiltered = query.trim().length > 0 || level !== "all";
  const number = formatter.format(filtered.length);
  return (
    <div className="page words-page">
      <header className="words-compact-header">
        <div className="words-header-title"><span className="words-header-mark" aria-hidden="true">词</span><h1>Woorden</h1></div>
        <div className="words-header-actions">
          <button className="words-icon-button" type="button" aria-label="Karakterverkenner" title="Karakterverkenner" onClick={onExplore}><ExplorerIcon /></button>
          <button className="words-icon-button" type="button" aria-label="Klankverkenner" title="Klankverkenner" onClick={onSoundExplore}><SoundIcon /></button>
          <button className="words-icon-button" type="button" aria-label="Instellingen" title="Instellingen" onClick={onOpenSettings}><MonoIcon name="settings" /></button>
          <button className="words-icon-button words-add-button" type="button" aria-label="Eigen woord toevoegen" title="Eigen woord toevoegen" onClick={() => setShowAddWord((value) => !value)}><MonoIcon name="plus" /></button>
        </div>
      </header>
      {showAddWord && (
        <form className="add-word-panel" onSubmit={(event) => {
          event.preventDefault();
          if (!newHanzi.trim() || !newPinyin.trim() || !newMeaning.trim()) return;
          onAddWord({ hanzi: newHanzi, pinyin: newPinyin, meaningNl: newMeaning });
        }}>
          <h2>Eigen woord toevoegen</h2>
          <input value={newHanzi} onChange={(event) => setNewHanzi(event.target.value)} placeholder="Chinees, bv. 美国" autoComplete="off" />
          <input value={newPinyin} onChange={(event) => setNewPinyin(event.target.value)} placeholder="Pinyin, bv. Měiguó" autoComplete="off" />
          <input value={newMeaning} onChange={(event) => setNewMeaning(event.target.value)} placeholder="Betekenis, bv. Amerika" autoComplete="off" />
          <button type="submit" className="button primary-button">Toevoegen</button>
        </form>
      )}
      <div className="search-box words-search-box">
        <MonoIcon name="search" size={20} />
        <input aria-label="Zoek Chinees, pinyin of betekenis" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zoek Chinees, pinyin of betekenis" />
      </div>
      <div className="filter-chips words-filters" role="group" aria-label="HSK-filter">
        {(["all", ...hskLevels, "custom"] as const).map((item) => (
          <button type="button" aria-pressed={level === item} className={level === item ? "active" : ""} key={item} onClick={() => setLevel(item)}>
            {item === "all" ? "Alles" : item === "custom" ? "Eigen woorden" : `HSK ${item}`}
          </button>
        ))}
      </div>
      <div className="words-result-summary">
        <p aria-live="polite" className="result-count">{number} {isFiltered ? (filtered.length === 1 ? "resultaat" : "resultaten") : "woorden"}</p>
        <button type="button" className="words-info-button" aria-label="Uitleg toonkleuren" title="Uitleg toonkleuren" onClick={() => setLegendOpen(true)}><MonoIcon name="info" size={20} /></button>
      </div>
      <div className="word-list">
        {filtered.map((word) => {
          const literal = literalMeaning(word);
          const showLiteral = [...word.hanzi].length > 1 && literal.trim().toLocaleLowerCase("nl-BE") !== word.meaningNl.trim().toLocaleLowerCase("nl-BE");
          return (
            <article className="word-row" key={word.id}>
              <button className="word-main" type="button" onClick={() => onSelect(word)}>
                <span className="word-hanzi">{displayWordHanzi(word)}</span>
                <span className="word-info">
                  <strong><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/>{word.custom ? <span className="custom-word-mark" title="Eigen woord"> ⊕</span> : null}</strong>
                  <small>{word.meaningNl}</small>
                  {showLiteral && <small className="literal-preview">Letterlijk: {displayHanzi(literal)}</small>}
                </span>
              </button>
              <button className="row-audio" type="button" onClick={() => onSpeak(word)} aria-label={`Uitspraak afspelen: ${displayWordHanzi(word)}`} title="Uitspraak afspelen"><MonoIcon name="speaker" size={21} /></button>
            </article>
          );
        })}
      </div>
      {legendOpen && (
        <div className="words-sheet-backdrop" onClick={() => setLegendOpen(false)}>
          <section className="words-legend-sheet" role="dialog" aria-modal="true" aria-labelledby="words-legend-title" onClick={(event) => event.stopPropagation()}>
            <div className="words-sheet-handle" aria-hidden="true" />
            <div className="words-sheet-heading"><h2 id="words-legend-title">Toonkleuren</h2><button className="words-icon-button" type="button" onClick={() => setLegendOpen(false)} aria-label="Sluiten">✕</button></div>
            <p>De kleuren tonen de uitspraaktoon van elk karakter.</p>
            {([
              ["1", "Eerste toon", "mā", "mandarin-tone-one"],
              ["2", "Tweede toon", "má", "mandarin-tone-two"],
              ["3", "Derde toon", "mǎ", "mandarin-tone-three"],
              ["4", "Vierde toon", "mà", "mandarin-tone-four"],
              ["5", "Neutrale toon", "ma", "mandarin-tone-neutral"],
            ] as const).map(([tone, name, example, color]) => (
              <div className="words-tone-row" key={tone}><span className={`words-tone-swatch ${color}`} /><strong>{name}</strong><span>{example}</span></div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}

function Writing({ words, initialWord, rate, drawingPrecision, onRate }: { words: Word[]; initialWord: Word | null; rate: number; drawingPrecision: Settings["drawingPrecision"]; onRate: (wordId: number, correct: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [word, setWord] = useState<Word>(() => initialWord || words[0] || (wordsData as Word[])[0]);
  useEffect(() => {
    if (initialWord) setWord(initialWord);
  }, [initialWord]);
  const matches = query
    ? searchWords(words, query).slice(0, 8)
    : [];

  return (
    <div className="page writing-page">
      <div className="page-title-row">
        <div><p className="eyebrow">Schrijfoefening</p><h1>Schrijf met je vinger</h1></div>
      </div>
      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Kies een woord of karakter" />
      </label>
      {matches.length > 0 && (
        <div className="writing-results">
          {matches.map((item) => (
            <button key={item.id} onClick={() => { setWord(item); setQuery(""); }}>
              <strong>{displayWordHanzi(item)}</strong><span>{item.pinyin} · {item.meaningNl}</span>
            </button>
          ))}
        </div>
      )}
      <div className="writing-word-heading">
        <div>
          <strong>{displayWordHanzi(word)}</strong>
          <span>{word.pinyin}</span>
          <small>{word.meaningNl}</small>
          <small className="literal-preview">Letterlijk: {displayHanzi(literalMeaning(word))}</small>
        </div>
        <button className="audio-button compact" onClick={() => speakMandarin(word.hanzi, rate)}>◖))</button>
      </div>
      <HanziPractice
        hanzi={displayWordHanzi(word)}
        precision={drawingPrecision}
        onComplete={(mistakes) => onRate(word.id, mistakes <= 1)}
      />
    </div>
  );
}

function ChatGPTPromptSettings() {
  const [saved, setSaved] = useState(loadWordPromptTemplate);
  const [draft, setDraft] = useState(saved);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const previewWord = { hanzi: "小学", pinyin: "xiǎoxué", meaningNl: "lagere school", level: 1 as const };
  const dirty = draft.trim() !== saved;
  const missingWord = !draft.includes("{hanzi}");
  function persist(template: string) {
    try {
      saveWordPromptTemplate(template);
      const current = loadWordPromptTemplate();
      setSaved(current);
      setDraft(current);
      setError(false);
      setMessage("Prompt opgeslagen.");
    } catch {
      setError(true);
      setMessage("Opslaan mislukt. Controleer of lokale opslag beschikbaar is.");
    }
  }
  return <div className="prompt-settings">
    <div className="settings-card prompt-settings-content">
      
      <div className="prompt-variable-list">
        {[
          ["{hanzi}", "Chinese karakters"], ["{pinyin}", "Uitspraak"], ["{betekenis}", "Betekenis"],
          ["{hsk}", "HSK-niveau"], ["{niveauRegel}", "Woordenschat op het juiste niveau"],
        ].map(([token, description]) => <div key={token}><code>{token}</code><span>{description}</span></div>)}
      </div>
      <label className="prompt-editor-label" htmlFor="chatgpt-prompt-editor"><strong>Prompt</strong></label>
      <textarea id="chatgpt-prompt-editor" className="chatgpt-prompt-editor" value={draft} rows={14}
        onChange={event => { setDraft(event.target.value); setMessage(""); setError(false); }} />
      {missingWord && <p className="prompt-setting-warning">{"{hanzi}"} is verplicht.</p>}
      <div className="prompt-settings-buttons">
        <button type="button" className="button primary-button" disabled={!dirty || !draft.trim() || missingWord} onClick={() => persist(draft)}>Opslaan</button>
        <button type="button" className="button secondary-button" disabled={draft === DEFAULT_WORD_PROMPT} onClick={() => {
          setDraft(DEFAULT_WORD_PROMPT); setMessage("Standaardprompt geladen. Nog niet opgeslagen."); setError(false);
        }}>Standaard</button>
      </div>
      {message && <p role="status" className={error ? "prompt-setting-warning" : "prompt-setting-message"}>{message}</p>}
      <details className="prompt-preview">
        <summary>Voorbeeld met 小学</summary>
        <pre>{wordExplanationPrompt(previewWord, draft)}</pre>
      </details>
      <a className="button secondary-button prompt-test-link" href={wordExplanationUrl(previewWord, draft)} target="_blank" rel="noopener noreferrer"
        onClick={event => { if (!draft.trim() || missingWord) event.preventDefault(); }} aria-disabled={!draft.trim() || missingWord}>Test in ChatGPT <MonoIcon name="external" size={16} /></a>
      
    </div>
  </div>;
}

function SettingsView({ settings, theme, onThemeChange, onChange, onToggleLevel, onReset }: {
  settings: Settings; theme: ThemePreference; onThemeChange: (theme: ThemePreference) => void;
  onChange: (patch: Partial<Settings>) => void; onToggleLevel: (level: HskLevel) => void; onReset: () => void;
}) {
  type Screen = "levels" | "explorer" | "soundExplorer" | "daily" | "practice" | "theme" | "fonts" | "size" | "tones" | "audio" | "writing" | "prompt" | "data" | "about";
  const [screen, setScreen] = useState<Screen | null>(null);
  const titles: Record<Screen, string> = { levels: "HSK-niveaus", explorer: "Karakterverkenner", soundExplorer: "Klankverkenner", daily: "Daglijsten", practice: "Oefenvoorkeuren", theme: "Thema", fonts: "Chinese lettertypes", size: "Tekstgrootte", tones: "Tonen en hints", audio: "Uitspraak en audio", writing: "Schrijfoefeningen", prompt: "ChatGPT-prompt", data: "Gegevens en back-up", about: "Over de app" };
  const themeName = { system: "Systeem", light: "Licht", dark: "Donker" }[theme];
  const row = (id: Screen, icon: string, value?: string) => <SettingsRow label={titles[id]} icon={icon} value={value} onClick={() => setScreen(id)} />;
  return <div className="page settings-page settings-native">
    <div className="settings-native-header">
      {screen && <button type="button" className="settings-back" onClick={() => setScreen(null)} aria-label="Terug naar instellingen">‹ Instellingen</button>}
      <h1>{screen ? titles[screen] : "Instellingen"}</h1>
    </div>
    {!screen && <>
      <SettingsGroup title="Leren">
        {row("levels", "levels", settings.levels.map(level => "HSK " + level).join(", "))}
        {row("explorer", "explorer", settings.explorerLevels ? settings.explorerLevels.map(level => "HSK " + level).join(", ") : "Volgt HSK-niveaus")}
        {row("soundExplorer", "soundExplorer", settings.soundExplorerLevels ? settings.soundExplorerLevels.map(level => "HSK " + level).join(", ") : "Volgt HSK-niveaus")}
        {row("daily", "daily", settings.dailyGoal + " woorden")}
        {row("practice", "practice", directionLabels[settings.direction] || "Aangepast")}
      </SettingsGroup>
      <SettingsGroup title="Weergave">
        {row("theme", "theme", themeName)}
        <SettingsToggle label="Vereenvoudigde karakters" description={settings.scriptMode === "traditional" ? "繁體 · Traditioneel" : "简体 · Vereenvoudigd"} checked={settings.scriptMode === "simplified"} onChange={simplified => onChange({ scriptMode: simplified ? "simplified" : "traditional" })}/>
        {row("fonts", "font", fontLabel(settings.chineseFont))}
        {row("size", "size", settings.hanziScale + "% / " + settings.pinyinScale + "%")}
        {row("tones", "tones", settings.toneHints ? "Hints aan" : "Hints uit")}
      </SettingsGroup>
      <SettingsGroup title="Uitspraak en schrijven">
        {row("audio", "audio", Math.round(settings.speechRate * 100) + "%")}
        {row("writing", "writing")}
      </SettingsGroup>
      <SettingsGroup title="Geavanceerd">
        {row("prompt", "prompt")}
        {row("data", "data")}
        {row("about", "about")}
      </SettingsGroup>
      
    </>}
    {screen === "levels" && <section className="settings-card"><div className="level-selector left">{hskLevels.map(level => <button type="button" key={level} aria-pressed={settings.levels.includes(level)} className={settings.levels.includes(level) ? "active" : ""} onClick={() => onToggleLevel(level)}>HSK {level}</button>)}</div></section>}
    {screen === "explorer" && <>
      <SettingsGroup title="Woordenschat">
        <SettingsToggle label="Volg actieve HSK-niveaus" description="Gebruik automatisch dezelfde niveaus als bij Leren." checked={settings.explorerLevels === null} onChange={follow => onChange({ explorerLevels: follow ? null : [...settings.levels] })}/>
      </SettingsGroup>
      <SettingsGroup title="HSK-niveaus voor verbanden">
        <div className="settings-choice-list">{hskLevels.map(level => {
          const selected = (settings.explorerLevels ?? settings.levels).includes(level);
          return <button type="button" key={level} aria-pressed={selected} disabled={settings.explorerLevels === null || (selected && settings.explorerLevels.length === 1)} onClick={() => {
            const current = settings.explorerLevels ?? settings.levels;
            const next = hskLevels.filter(item => item === level ? !selected : current.includes(item));
            if (next.length) onChange({ explorerLevels: next });
          }}>HSK {level}<span>{selected ? "✓" : ""}</span></button>;
        })}</div>
      </SettingsGroup>
      <p className="settings-footnote">Alle woorden uit deze niveaus tellen mee, ongeacht je leerresultaten. Deze keuze verandert je oefeningen en daglijsten niet.</p>
    </>}
    {screen === "soundExplorer" && <>
      <SettingsGroup title="Woordenschat">
        <SettingsToggle label="Volg actieve HSK-niveaus" description="Gebruik automatisch dezelfde niveaus als bij Leren." checked={settings.soundExplorerLevels === null} onChange={follow => onChange({ soundExplorerLevels: follow ? null : [...settings.levels] })}/>
      </SettingsGroup>
      <SettingsGroup title="HSK-niveaus voor klanken">
        <div className="settings-choice-list">{hskLevels.map(level => {
          const selected = (settings.soundExplorerLevels ?? settings.levels).includes(level);
          return <button type="button" key={level} aria-pressed={selected} disabled={settings.soundExplorerLevels === null || (selected && settings.soundExplorerLevels.length === 1)} onClick={() => {
            const current = settings.soundExplorerLevels ?? settings.levels;
            const next = hskLevels.filter(item => item === level ? !selected : current.includes(item));
            if (next.length) onChange({ soundExplorerLevels: next });
          }}>HSK {level}<span>{selected ? "✓" : ""}</span></button>;
        })}</div>
      </SettingsGroup>
      <p className="settings-footnote">Alle woorden uit deze niveaus tellen mee, ongeacht je leerresultaten. Deze keuze verandert je oefeningen en daglijsten niet.</p>
    </>}
    {screen === "daily" && <section className="settings-card"><label><span><strong>Woorden per daglijst</strong><small>{settings.dailyGoal}</small></span><input type="range" min="5" max="50" step="5" value={settings.dailyGoal} onChange={event => onChange({ dailyGoal: normalizeDailyGoal(Number(event.target.value)) })}/></label><p className="settings-footnote">Alleen voor nieuwe daglijsten.</p></section>}
    {screen === "practice" && <section className="settings-card"><div className="settings-choice-list">{directions.map(direction => <button type="button" key={direction} aria-pressed={settings.direction === direction} onClick={() => onChange({ direction })}>{directionLabels[direction] || direction}<span>{settings.direction === direction ? "✓" : ""}</span></button>)}</div></section>}
    {screen === "theme" && <section className="settings-card settings-choice-list">{(["system","light","dark"] as const).map(item => <button type="button" key={item} aria-pressed={theme === item} onClick={() => onThemeChange(item)}>{{ system: "Volg systeeminstellingen", light: "Licht", dark: "Donker" }[item]}<span>{theme === item ? "✓" : ""}</span></button>)}</section>}
    {screen === "fonts" && <ChineseFontSettings value={settings.chineseFont} onChange={chineseFont => onChange({ chineseFont })} quickFonts={settings.quickFonts} onQuickFontsChange={quickFonts => onChange({ quickFonts })}/>}
    {screen === "size" && <section className="settings-card">
      <div className="settings-size-preview"><div className="settings-hanzi-example" lang={scriptLang()}>{displayHanzi("我爱学中文。")}</div><div className="settings-pinyin-example"><TonePinyin hanzi="我爱学中文" pinyin="wǒ ài xué zhōng wén"/></div></div>
      <label><span><strong>Chinese karakters</strong><small>{settings.hanziScale}%</small></span><input type="range" min="80" max="140" step="10" value={settings.hanziScale} onChange={event => onChange({ hanziScale: Number(event.target.value) })}/></label>
      <label><span><strong>Pinyin</strong><small>{settings.pinyinScale}%</small></span><input type="range" min="80" max="140" step="10" value={settings.pinyinScale} onChange={event => onChange({ pinyinScale: Number(event.target.value) })}/></label>
      <button className="button secondary-button" type="button" onClick={() => onChange({ hanziScale: 100, pinyinScale: 100 })}>Standaardgrootte</button>
    </section>}
    {screen === "tones" && <><SettingsGroup title="Visuele ondersteuning"><SettingsToggle label="Toonkleuren" checked={settings.toneColors} onChange={toneColors => onChange({ toneColors })}/><SettingsToggle label="Visuele toonhints" checked={settings.toneHints} onChange={toneHints => onChange({ toneHints })}/><SettingsToggle label="Natuurlijke uitspraak (sandhi)" description="Gesproken tonen naast de oorspronkelijke." checked={settings.showSandhi} onChange={showSandhi => onChange({ showSandhi })}/></SettingsGroup><TonePaletteSettings value={settings.tonePalette} onChange={tonePalette => onChange({ tonePalette })} dark={theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)} enabled={settings.toneColors}/></>}
    {screen === "audio" && <section className="settings-card"><label><span><strong>Uitspraaksnelheid</strong><small>{Math.round(settings.speechRate * 100)}%</small></span><input type="range" min="0.5" max="1" step="0.05" value={settings.speechRate} onChange={event => onChange({ speechRate: Number(event.target.value) })}/></label><button className="button secondary-button" type="button" onClick={() => speakMandarin("我爱学中文", settings.speechRate)}>▶ Voorbeeld beluisteren</button></section>}
    {screen === "writing" && <WritingSettings/>}
    {screen === "prompt" && <ChatGPTPromptSettings/>}
    {screen === "data" && <DataSettings words={words} onReset={onReset}/>}
    {screen === "about" && <section className="settings-card"><h2>Chinees leren</h2><p>HSK 1 tot en met 9, volgens de nieuwe HSK-standaard.</p><details className="settings-advanced-details"><summary>App installeren</summary><p>iPhone: Safari → Delen → Zet op beginscherm.</p><p>Android: browsermenu → App installeren.</p></details><p className="settings-footnote">Gegevens en voorkeuren worden lokaal bewaard.</p></section>}
  </div>;
}

function WordSheet({
  word,
  settings,
  onSettingsChange,
  onExplore,
  onSoundExplore,
  progress,
  speechRate,
  lists,
  onToggleWord,
  onClose,
  onWrite,
  onNotesChange,
}: {
  word: Word;
  settings: Settings;
  onSettingsChange: (patch: Partial<Settings>) => void;
  onExplore: () => void;
  onSoundExplore: () => void;
  progress: ReturnType<typeof emptyWordProgress>;
  speechRate: number;
  lists: CustomWordList[];
  onToggleWord: (listId: string, wordId: number) => void;
  onClose: () => void;
  onWrite: () => void;
  onNotesChange: (notes: string) => void;
}) {
  const [quickFontChoice, setQuickFont] = useState<QuickFontMode>("normal");
  const quickFont = resolveQuickFont(quickFontChoice, settings.chineseFont, settings.quickFonts);
  const visibleHanzi = displayWordHanzi(word);
  const hanziStyle = {
    "--characters": Math.max([...visibleHanzi].length, 1),
    ...(quickFont !== "normal" ? { "--hanzi-font": chineseFontStack(quickFont) } : {}),
  } as React.CSSProperties;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <article className="word-sheet" onClick={(event) => event.stopPropagation()}>
        <header style={{ display: "grid", gridTemplateColumns: "minmax(max-content, 1fr) auto minmax(38px, 1fr)", alignItems: "center", gap: 4 }}>
          <div className="display-controls" role="group" aria-label="Weergave">
            <ToneHintSwitch enabled={settings.toneHints} onChange={toneHints => onSettingsChange({ toneHints })}/>
            <SandhiSwitch enabled={settings.showSandhi} onChange={showSandhi => onSettingsChange({ showSandhi })}/>
            <ScriptSwitch mode={settings.scriptMode} onChange={scriptMode => onSettingsChange({ scriptMode })}/>
            <QuickFontSwitch mode={quickFont} defaultFont={settings.chineseFont} selected={settings.quickFonts} onChange={setQuickFont}/>
          </div>
          <span className="level-chip">{levelLabel(word.level)}</span>
          <button type="button" className="sheet-close" style={{ position: "static", justifySelf: "end" }} onClick={onClose} aria-label="Sluiten">×</button>
        </header>
        <div key={word.id + ":" + settings.scriptMode} className="sheet-hanzi" style={hanziStyle}>{visibleHanzi}</div>
        <div className="sheet-pinyin"><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></div>
        <div className="sheet-meaning" lang="nl">{word.meaningNl}</div>
        <div className="literal-meaning sheet-literal"><span>Letterlijk</span>{displayHanzi(literalMeaning(word))}</div>
        <p className="word-type">{word.wordType}</p>
        <WordActions key={word.id} word={word} speechRate={speechRate} onWrite={onWrite} onExplore={onExplore} onSoundExplore={onSoundExplore} />
        {lists.length > 0 && (
          <details className="word-sheet-lists">
            <summary>Toevoegen aan mijn lijsten</summary>
            {lists.map((list) => (
              <label key={list.id}><input type="checkbox" checked={list.wordIds.includes(word.id)} onChange={() => onToggleWord(list.id, word.id)} /> {list.name}</label>
            ))}
          </details>
        )}
        <div className="skill-summary">
          <SkillSummary label="Betekenis" status={progress.meaning.status} />
          <SkillSummary label="Uitspraak" status={progress.pronunciation.status} />
          <SkillSummary label="Schrijfwijze" status={progress.writing.status} />
        </div>
        <label className="notes-field">
          <span>Eigen geheugensteun of voorbeeldzin</span>
          <textarea
            value={progress.notes}
            onChange={(event) => onNotesChange(event.target.value)}
            placeholder="Bijvoorbeeld: 爱好 = houden van + goed"
            rows={3}
          />
        </label>
 
      </article>
    </div>
  );
}

function SkillSummary({ label, status }: { label: string; status: string }) {
  const names: Record<string, string> = { new: "Nieuw", learning: "Bezig", known: "Gekend" };
  return <div><span>{label}</span><strong className={status}>{names[status]}</strong></div>;
}

function WordActions({ word, speechRate, onWrite, onExplore, onSoundExplore }: { word: Word; speechRate: number; onWrite: () => void; onExplore: () => void; onSoundExplore: () => void }) {
  return (
    <div className="word-detail-actions explorer-actions" role="group" aria-label="Woordacties">
    <button type="button" onClick={() => speakMandarin(word.hanzi, speechRate)} aria-label="Luister naar de uitspraak">
      <MonoIcon name="speaker" size={22} /><span>Luister</span>
    </button>
    <button type="button" onClick={onWrite} aria-label="Oefen de schrijfwijze">
      <MonoIcon name="pencil" size={22} /><span>Schrijf</span>
    </button>
    <WordExampleCard word={word} speechRate={speechRate} />
    <a className="sheet-wiktionary" href={`https://en.wiktionary.org/wiki/Special:Search?search=${encodeURIComponent(displayWordHanzi(word))}`} target="_blank" rel="noopener noreferrer" aria-label="Open Wiktionary">
      <MonoIcon name="external" size={22} /><span>Wiki</span>
    </a>
    <ChatGPTWordLink word={word} labelled />
    <CopyWord word={word} />
    <button type="button" onClick={onExplore} aria-label="Ontdek karakterverbanden" title="Karakterverbanden"><ExplorerIcon /><span>Verband</span></button>
    <button type="button" onClick={onSoundExplore} aria-label="Ontdek klankverbanden" title="Klankverkenner"><SoundIcon /><span>Klank</span></button>
  </div>
  );
}

function ChatGPTWordLink({ word, labelled = false }: { word: Word; labelled?: boolean }) {
  return <a className="chatgpt-word-share" href={wordExplanationUrl(word)} target="_blank" rel="noopener noreferrer"
    aria-label={`Vraag uitleg over ${displayWordHanzi(word)} aan ChatGPT`} title="Uitleg in ChatGPT">
    <MonoIcon name="share" size={labelled ? 22 : 21} />
    {labelled && <span>ChatGPT</span>}
  </a>;
}

function CopyWord({ word }: { word: Word }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className="chatgpt-copy-prompt" aria-label={copied ? `${displayWordHanzi(word)} gekopieerd` : `Kopieer ${displayWordHanzi(word)}`} title={copied ? "Woord gekopieerd" : "Kopieer Chinese karakters"} onClick={async () => {
    try {
      await navigator.clipboard.writeText(displayWordHanzi(word));
      setCopied(true);
    } catch {
      window.prompt("Kopieer dit woord:", displayWordHanzi(word));
    }
  }}><MonoIcon name={copied ? "save" : "copy"} size={22} /><span>Kopieer</span></button>;
}

function DailySetSheet({
  set,
  settings,
  onClose,
  onPractice,
  onSelect,
}: {
  set: DailySet;
  settings: Settings;
  onClose: () => void;
  onPractice: (direction: Direction) => void;
  onSelect: (word: Word) => void;
}) {
  const dayWords = set.wordIds.map((id) => words.find((word) => word.id === id)).filter((word): word is Word => Boolean(word));
  const levels = dailyWordLevels(dayWords);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <article className="word-sheet daily-set-sheet" onClick={(event) => event.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Sluiten">×</button>
        <p className="eyebrow">{set.mergedFromCount ? "Samengevoegde daglijst" : "Daglijst"}</p>
        <h2>{formatDailyDate(set.date)}</h2>
        <p className="daily-set-meta">{dayWords.length} woorden{levels.length > 0 && ` · HSK ${levels.join(", ")}`}</p>
        <div className="daily-set-practice">
          <button className="button primary-button full-button" onClick={() => onPractice(settings.direction)}>
            Oefenen <span aria-hidden="true">▶</span>
          </button>
        </div>
        <div className="daily-set-words">
          {dayWords.map((word, index) => {
            const tones = dailyHanziTones(word.hanzi, word.pinyin);
            let characterIndex = 0;
            const toneStyle = (tone: number) => ({ color: tone >= 1 && tone <= 5 ? `var(--tone-${tone})` : "var(--primary)" });
            return <div className="daily-set-row" key={word.id}><button onClick={() => onSelect(word)}>
              <span>{index + 1}</span>
              <strong data-tone-colors="off">{[...displayWordHanzi(word)].map((character, i) =>
                <span key={i} style={toneStyle(/[\u3400-\u9fff]/u.test(character) ? tones[characterIndex++] : 5)}>{character}</span>
              )}</strong>
              <span><b><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></b><small>{word.meaningNl}</small></span>
              <span aria-hidden="true">›</span>
            </button><ChatGPTWordLink word={word} /></div>;
          })}
        </div>
      </article>
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="page empty-state"><div className="hero-character">学</div><h1>{title}</h1><p>{text}</p></div>;
}

export default App;
