import assert from 'node:assert/strict';
import { registerHooks, stripTypeScriptTypes } from 'node:module';

import { readFileSync } from 'node:fs';
registerHooks({
 resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') && !specifier.endsWith('.ts')) specifier += '.ts';
  return next(specifier, context);
 },
 load(url, context, next) {
  if (url.endsWith('.ts')) return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(new URL(url),'utf8')) };
  return next(url,context);
 }
});
const { normalizePinyin: n, directions, matchingPromptWords, checkPinyinAnswer } = await import('../src/lib/practiceDirections.ts');
const { createLearningSession, loadLearningSession, saveLearningSession } = await import('../src/lib/learningSession.ts');
const { updateSkill, emptyWordProgress, saveProgress, loadProgress } = await import('../src/lib/progress.ts');
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
for (const [a,b] of [['nǐ hǎo','ni3hao3'],['nǐhǎo','ni3 hao3'],['lǜ','lv4'],['nǚ','nu:3'],['māma','ma1 ma5'],['ma0','ma5'],["xī’ān","xi1 an1"],['NǏ HǍO','ni3 hao3']]) assert.equal(n(a),n(b),a);
assert.notEqual(n('nu3'),n('nǚ'));
assert.notEqual(n('ni hao'),n('nǐ hǎo'));
assert.equal(n('ni9'), '');
assert.equal(n('nǐ4'), '');
const word = { id:1, hanzi:'是', pinyin:'shì', meaningNl:'zijn' };
const other = { id:2, hanzi:'事', pinyin:'shì', meaningNl:'zaak' };
const alternative = { id:3, hanzi:'在', pinyin:'zài', meaningNl:'zijn' };
assert.equal(matchingPromptWords(word,'pinyin-zh',[word,other,alternative]).length,2);
assert.equal(checkPinyinAnswer('zai4',word,'nl-pinyin',[word,other,alternative]),true);
assert.equal(checkPinyinAnswer('shi2',word,'nl-pinyin',[word,other]),false);
for (const direction of directions) {
 const session = createLearningSession('test',[1,2],'Test',direction);
 assert.equal(session.queue.length,2);
 assert.ok(session.queue.every(e => e.direction === direction));
 saveLearningSession(session); assert.deepEqual(loadLearningSession(), session);
}
let progress = { 1: emptyWordProgress() };
progress = updateSkill(progress,1,'meaning',true,'zh-nl');
progress = updateSkill(progress,1,'meaning',false,'pinyin-nl');
assert.equal(progress[1].directions['zh-nl'].correct,1);
assert.equal(progress[1].directions['pinyin-nl'].incorrect,1);
assert.equal(progress[1].meaning.correct,1);
assert.equal(progress[1].meaning.incorrect,1);
saveProgress(progress); assert.deepEqual(loadProgress(),progress);
console.log('Practice directions: normalization, ambiguity, six sessions, legacy progress and persistence passed.');


const { applyPinyinTone: tone } = await import('../src/lib/pinyinInput.ts');
for (const [input, cursor, selectedTone, expected] of [
 ['hao',3,3,'hǎo'], ['ni hao',2,3,'nǐ hao'], ['ni hao',6,3,'ni hǎo'],
 ['nihao',5,3,'nihǎo'], ['liu',3,2,'liú'], ['gui',3,4,'guì'], ['shui',4,3,'shuǐ'],
 ['ou',2,1,'ōu'], ['nǚ',2,4,'nǜ'], ['lv',2,4,'lǜ'], ['nu:',3,3,'nǚ'],
 ['hao3',4,4,'hào'], ['hǎo',3,5,'hao'], ['HAO',3,3,'HǍO'], ['',0,1,''],
 ['ni ',3,3,'nǐ '], ['nihao',2,3,'nǐhao'],
]) assert.equal(tone(input,cursor,cursor,selectedTone).value,expected,input);
assert.deepEqual(tone('ni hao',3,6,3), {value:'ni hǎo',cursor:6});
assert.deepEqual(tone('er',2,2,2), {value:'ér',cursor:2});
assert.deepEqual(tone('ér',2,2,3), {value:'ěr',cursor:2});
assert.deepEqual(tone('er2',3,3,4), {value:'èr',cursor:2});
assert.deepEqual(tone('huar',4,4,1), {value:'huār',cursor:4});
assert.deepEqual(tone('ni ',3,3,3), {value:'nǐ ',cursor:3});
assert.deepEqual(tone('nihao',2,2,3), {value:'nǐhao',cursor:2});
assert.deepEqual(tone('nu:',3,3,3), {value:'nǚ',cursor:2});
console.log('Tone editing: caret, selection, placement, replacement, neutral tone and keyboard aliases passed.');

const { pinyinFeedback: feedback } = await import('../src/lib/practiceDirections.ts');
assert.deepEqual(feedback('ni2 hao3',['nǐ hǎo']).details, ['Lettergreep 1 (ni): toon 2 → toon 3.']);
assert.match(feedback('liang2',['líng']).details[0], /spelling.*liang.*ling/);
assert.equal(feedback('ni hao',['nǐ hǎo']).details.length,2);
assert.match(feedback('ni3',['nǐ hǎo']).details[0], /1 lettergrepen.*2/);
assert.match(feedback('???',['nǐ']).details[0], /geen herkenbare pinyin/);
assert.equal(feedback('zai2',['shì','zài']).expected,'zài');
assert.equal(feedback('ma1',['mā']).details.length,0);
console.log('Specific feedback: tone, spelling, missing tones, syllable count and alternatives passed.');

const { applyPinyinUmlaut: umlaut } = await import('../src/lib/pinyinInput.ts');
assert.equal(umlaut('lu',2,2).value,'lü');
assert.equal(umlaut('lǔ',2,2).value,'lǚ');
assert.equal(umlaut('nu3',3,3).value,'nü3');
assert.equal(umlaut('',0,0).value,'ü');
console.log('Trema application passed.');

const { writingIsAccepted, recordPracticeResult, sessionMistakes, saveLastMistakes, loadLastMistakes, exerciseKey } = await import('../src/lib/practiceResults.ts');
const { saveMistakesAsList, saveCustomLists, loadCustomLists } = await import('../src/lib/customLists.ts');
assert.equal(writingIsAccepted([0]),true);
assert.equal(writingIsAccepted([1,1]),true);
assert.equal(writingIsAccepted([2,0]),false);
assert.equal(writingIsAccepted([0,2]),false);
assert.equal(writingIsAccepted([]),false);
assert.equal(writingIsAccepted([-1]),false);
let attempt = createLearningSession('mistakes-test',[1,2,3],'Test','zh-pinyin');
const firstId = attempt.queue[0].wordId;
attempt = recordPracticeResult(attempt,false,'pinyin',{input:'ni2'});
assert.equal(sessionMistakes(attempt).wordIds[0],firstId);
assert.equal(recordPracticeResult(attempt,true,'pinyin'),attempt); // revisiting is not counted twice
saveLearningSession(attempt);
assert.deepEqual(loadLearningSession().results,attempt.results);
const firstKey = exerciseKey(attempt);
attempt = {...attempt, index:1};
assert.notEqual(exerciseKey(attempt),firstKey);
attempt = recordPracticeResult(attempt,false,'revealed');
attempt = {...attempt, index:2};
attempt = recordPracticeResult(attempt,false,'skipped');
assert.equal(sessionMistakes(attempt).wordIds.length,3);
attempt = {...attempt, queue:[...attempt.queue,{...attempt.queue[0]}],index:3};
attempt = recordPracticeResult(attempt,true,'pinyin'); // later success must preserve first error
assert.equal(sessionMistakes(attempt).wordIds.length,3);
attempt = {...attempt, queue:[...attempt.queue,{...attempt.queue[0]}],index:4};
attempt = recordPracticeResult(attempt,false,'pinyin'); // same word is listed once
assert.equal(sessionMistakes(attempt).wordIds.length,3);
saveLastMistakes(attempt);
const last = loadLastMistakes();
assert.equal(last.results.length,4);
assert.equal(last.direction,'zh-pinyin');
const savedLists = saveMistakesAsList([],last);
assert.deepEqual(savedLists[0].wordIds,last.wordIds);
assert.equal(savedLists[0].direction,'zh-pinyin');
assert.equal(savedLists[0].mistakes.length,4);
assert.equal(saveMistakesAsList(savedLists,last).length,1);
saveCustomLists(savedLists);
assert.deepEqual(loadCustomLists(),savedLists);
assert.equal(saveMistakesAsList([],sessionMistakes(createLearningSession('none',[1],undefined,'zh-nl'))).length,0);
console.log('Automatic mistakes: per-character tolerance, immediate/persisted outcomes, skips, reveal, deduplication, later success, saved lists and remembered direction passed.');

const { advanceLearningSession, removePendingRepeats } = await import('../src/lib/learningSession.ts');
let once = createLearningSession('once',[1,2,3],'Test','zh-pinyin');
once = recordPracticeResult(once,false,'pinyin');
once = advanceLearningSession(once);
assert.equal(once.queue.length,3);
assert.equal(once.index,1);
assert.equal(sessionMistakes(once).wordIds.length,1);
const legacy = {...once, queue:[once.queue[0],once.queue[0],once.queue[1],once.queue[2],once.queue[0]]};
const cleaned = removePendingRepeats(legacy);
assert.equal(cleaned.queue.length,3);
assert.equal(cleaned.queue[cleaned.index].wordId,once.queue[1].wordId);
assert.equal(sessionMistakes(cleaned).wordIds.length,1);
console.log('No automatic repeats: wrong answers keep the queue unchanged; pending legacy repeats are removed.');

const {toneExerciseParts, toneExerciseAnswer, directionSkill, isCombined} = await import("../src/lib/practiceDirections.ts");
assert.equal(directionSkill("zh-tone"),"pronunciation");
assert.equal(isCombined("zh-tone"),false);
assert.deepEqual(toneExerciseParts("nǐhǎo"),[{spelling:"ni",tone:"3"},{spelling:"hao",tone:"3"}]);
assert.equal(toneExerciseAnswer(toneExerciseParts("māma"),"15"),"ma1 ma5");
assert.equal(toneExerciseAnswer(toneExerciseParts("nǚ"),"3"),"nü3");
assert.equal(toneExerciseAnswer(toneExerciseParts("ni3 hao3"),"30"),"");
assert.equal(toneExerciseAnswer(toneExerciseParts("???"),"3"),"");
assert.equal(checkPinyinAnswer("shi4",word,"zh-tone",[word,other,alternative]),true);
assert.equal(checkPinyinAnswer("shi2",word,"zh-tone",[word,other,alternative]),false);
assert.equal(checkPinyinAnswer("zai4",word,"zh-tone",[word,other,alternative]),false);
let tones = createLearningSession("tones",[1],undefined,"zh-tone");
tones = recordPracticeResult(tones,false,"tone",{input:"shi2"});
assert.equal(sessionMistakes(tones).results[0].reason,"tone");
saveLearningSession(tones); assert.deepEqual(loadLearningSession(),tones);
console.log("Tone-only practice: syllables, neutral tone, umlaut, checks and persisted results passed.");

const { displayPinyinTones } = await import('../src/lib/practiceDirections.ts');
for (const [input, expected] of [
  ['fei3 ji1','fěi jī'], ['fei1ji1','fēijī'], ['ma1 ma5','mā ma'], ['ma0','ma'],
  ['lv4','lǜ'], ['gui3','guǐ'], ['liu2','liú'], ['ou1','ōu'],
  ['wanr2','wánr'], ['nǐ hǎo','nǐ hǎo'], ['not pinyin9','not pinyin9'], ['ni3hao4','nǐhào']
]) assert.equal(displayPinyinTones(input),expected,input);

for (const [marked, numeric] of [
  ["xuéxí","xue2 xi2"], ["juéde","jue2 de5"], ["yuèliang","yue4 liang5"],
  ["quèdìng","que4 ding4"], ["xuéxiào","xue2 xiao4"], ["yīnyuè","yin1 yue4"]
]) assert.equal(n(marked),numeric.replaceAll(" ",""),marked);
assert.deepEqual(toneExerciseParts("xuéxí"),[{spelling:"xue",tone:"2"},{spelling:"xi",tone:"2"}]);
assert.equal(toneExerciseAnswer(toneExerciseParts("xuéxí"),"22"),"xue2 xi2");
assert.equal(displayPinyinTones("xue2 xi2"),"xué xí");
assert.equal(tone("xue",3,3,2).value,"xué");
assert.equal(tone("jue",3,3,2).value,"jué");
assert.equal(tone("que",3,3,4).value,"què");
assert.equal(tone("yue",3,3,4).value,"yuè");
const learning = {id:249,hanzi:"学习",pinyin:"xuéxí",meaningNl:"leren"};
assert.equal(checkPinyinAnswer("xue2 xi2",learning,"zh-tone",[learning]),true);
assert.equal(checkPinyinAnswer("xu5 e2 xi2",learning,"zh-tone",[learning]),false);
console.log("Written ue finals: correct segmentation, tone placement and grading passed.");

assert.equal(displayPinyinTones("fei3 ji1","fēijī"),"fěijī");
assert.equal(displayPinyinTones("xue3 xi2","xuéxí"),"xuěxí");
assert.equal(displayPinyinTones("ma1 ma5","māma"),"māma");
assert.equal(displayPinyinTones("ni2 hao3","nǐ hǎo"),"ní hǎo");
assert.equal(displayPinyinTones("xi2 an1","xī’ān"),"xí’ān");
assert.equal(displayPinyinTones("xi1'an1"),"xī'ān");
assert.equal(displayPinyinTones("fei3 ji1","fēijí"),"fěijī");
assert.equal(displayPinyinTones("fei3 qi1","fēijī"),"fěi qī");
console.log("Pinyin feedback preserves dictionary word boundaries and apostrophes without changing selected tones.");

const { pinyinToneSegments, dailyHanziTones } = await import('../src/lib/practiceDirections.ts');
assert.deepEqual(pinyinToneSegments('xiǎoxué'), [{text:'xiǎo',tone:3},{text:'xué',tone:2}]);
assert.deepEqual(pinyinToneSegments('chāoshì'), [{text:'chāo',tone:1},{text:'shì',tone:4}]);
assert.deepEqual(pinyinToneSegments('māma'), [{text:'mā',tone:1},{text:'ma',tone:5}]);
assert.deepEqual(pinyinToneSegments('gèrén'), [{text:'gè',tone:4},{text:'rén',tone:2}]);
assert.deepEqual(pinyinToneSegments('ér'), [{text:'ér',tone:2}]);
assert.equal(pinyinToneSegments("xī’ān / xi1 an1").map(part => part.text).join(""), "xī’ān / xi1 an1");
assert.deepEqual(dailyHanziTones('小学','xiǎoxué'), [3,2]);
assert.deepEqual(dailyHanziTones('超市','chāoshì'), [1,4]);
assert.deepEqual(dailyHanziTones('好玩儿','hǎowánr'), [3,2,2]);
assert.deepEqual(dailyHanziTones('女儿','nǚér'), [3,2]);
console.log('Daily list tone colours preserve spelling and match individual syllables.');

// Configurable prompts and independent spelling/tone answers.
const {makeDirection, directionParts, availableAnswers, checkSpelling, checkTones, isDirection} = await import('../src/lib/practiceDirections.ts');
const listening = makeDirection(['audio'], ['pinyin','zh','nl','tone']);
assert.ok(isDirection(listening));
assert.deepEqual(directionParts(listening), {sources:['audio'], answers:['pinyin','zh','nl','tone']});
assert.deepEqual(availableAnswers(['audio','pinyin']), ['zh','nl','tone']);
assert.equal(makeDirection(['zh','pinyin'], ['tone']), 'zh-tone');
assert.equal(makeDirection(['nl'], ['nl']), null);
assert.equal(checkSpelling('shi',word),true);
assert.equal(checkSpelling('shi2',word),true);
assert.equal(checkTones('shi2',word,true),false);
assert.equal(checkTones('shi4',word,true),true);
assert.equal(checkTones('4',word,false),true);
assert.equal(checkTones('0',word,false),false);
console.log('Configurable audio, source/answer combinations and tone/spelling grading passed.');
