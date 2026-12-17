import { useEffect, useMemo, useRef, useState } from "react";
import type { HskLevel, Word } from "../types";
import { displayWordHanzi, type ScriptMode } from "../lib/scriptMode";
import rawComponents from "./characterComponents.json";
import TonePinyin from "./TonePinyin";
import { baseHanziTones } from "../lib/practiceDirections";
import "./CharacterExplorer.css";

const components = rawComponents as Record<string, string>;
// Dutch study notes. A visual component is not automatically a semantic radical.
const componentNotes = new Map<string, {reading:string; title:string; explanation:string}>();
for (const [forms, reading, title, explanation] of [["冖","mì · 秃宝盖 tūbǎogài","Afdekking","Radicaal 14. De vorm stelt iets voor dat bedekt. In 学 en 觉 is hij onderdeel van een grotere vereenvoudigde vorm; lees hem daar niet letterlijk als een dak."],["宀","mián · 宝盖头 bǎogàitóu","Dak, huis","Radicaal 40, afkomstig van een dakvorm. Vaak een betekenisaanwijzing voor gebouwen, wonen of wat zich binnenshuis bevindt, zoals 家 en 安."],["⺍","","Drie korte streken","Grafische component bovenaan 学 en 觉. In deze karakters maakt hij deel uit van de vereenvoudiging van een complexere traditionele bovenkant (學, 覺); geen zelfstandig woord of vaste uitspraak."],["见見","jiàn","Zien, waarnemen","In 觉/覺 draagt deze component bij aan het idee van waarnemen; in andere karakters kan zijn rol verschillen."],["彳","chì · 双人旁 shuāngrénpáng","Stap, lopen","Radicaal dat vaak verwijst naar lopen, beweging of handelen, zoals 行, 往 en 待. Niet hetzelfde als 亻."],["㝵","","Rechterdeel van 得","Historische component van 得. De huidige vorm bevat een bovenstuk, een horizontale streep en 寸. Behandel dit niet als 导 (leiden) en leid er niet zomaar een moderne betekenis uit af."],["人亻","rén","Mens","亻 is de linkervorm van 人. Vaak een betekenisaanwijzing voor personen of menselijk handelen, zoals 你 en 住."],["水氵氺","shuǐ","Water","氵 is de gebruikelijke linkervorm van 水. Vaak vloeistoffen of water, zoals 河 en 洗."],["手扌龵","shǒu","Hand","扌 is de linkervorm van 手. Vaak handelingen met de hand, zoals 打 en 找. 龵 is een grafische handvariant."],["心忄⺗","xīn","Hart","忄 is de linkervorm; vaak gevoelens, gedachten of mentale toestanden, zoals 怕 en 想."],["火灬","huǒ","Vuur","灬 is in veel karakters de ondervorm van 火, zoals 热 en 照. Niet elke identieke stippenvorm heeft dezelfde oorsprong."],["言讠訁","yán","Spreken, taal","讠 is de vereenvoudigde linkervorm; vaak taal of spreken, zoals 说 en 语."],["木朩","mù","Boom, hout","De boomvorm staat vaak voor planten, hout of houten voorwerpen, zoals 林 en 杯. 朩 is een vormvariant."],["艹卄","cǎo","Gras, planten","Bovenvorm van 艸; vaak planten of plantaardige producten, zoals 花 en 茶."],["竹⺮","zhú","Bamboe","⺮ is de bovenvorm; vaak bamboeproducten of voorwerpen die historisch van bamboe werden gemaakt, zoals 笔."],["口","kǒu","Mond","Vaak mond, geluid of spreken, zoals 吃 en 叫. Soms slechts een vorm of klankonderdeel."],["囗","wéi","Omsluiting","Een kader rond andere onderdelen, zoals 国 en 园. Niet verwarren met 口 (mond)."],["女","nǚ","Vrouw","Vaak vrouwen of verwantschap, zoals 妈 en 姐."],["子","zǐ","Kind","Vaak kinderen of verwantschap; ook klankcomponent in bepaalde karakters."],["父","fù","Vader","Verwantschap; in 爸 draagt 父 de betekenis en 巴 de klank."],["母","mǔ","Moeder","Zelfstandig teken voor moeder."],["毋","wú","Niet","Klassiek verbodsteken; niet verwarren met 母."],["日","rì","Zon, dag","Vaak tijd of licht, zoals 明 en 晚."],["月","yuè","Maan, maand","In tijdswoorden kan dit maan betekenen. In veel lichaamskarakters is dezelfde vorm een variant van 肉 (vlees), zoals 腿."],["目","mù","Oog","Vaak kijken of zien, zoals 睛 en 眼."],["耳","ěr","Oor","Vaak horen of oren, zoals 聪 en 职."],["舌","shé","Tong","Kan met spreken, smaak of de tong samenhangen; ook gebruikt als klankcomponent."],["足⻊","zú","Voet","⻊ is de linkervorm; vaak beweging met de voeten, zoals 跑 en 跳."],["辶","chuò · 走之旁 zǒuzhīpáng","Beweging, weg","Vorm van 辵, vaak gaan, richting of afstand, zoals 进 en 远."],["走龰","zǒu","Lopen","龰 is een grafische vorm die met lopen of voetbeweging kan samenhangen; 走 staat bijvoorbeeld in 起."],["土","tǔ","Aarde, grond","Vaak grond, terrein of bouwwerken, zoals 地 en 城."],["士","shì","Geleerde, krijger","Zelfstandig karakter. Bovenste horizontale streep is langer dan de onderste, anders dan 土."],["山","shān","Berg","Vaak bergen of landschap."],["田","tián","Veld","Vaak akkers en landbouw."],["禾","hé","Graanplant","Vaak granen, gewassen of landbouw, zoals 秋 en 种."],["米","mǐ","Rijstkorrel","Vaak granen of voedsel, zoals 粉."],["雨","yǔ","Regen","Vaak weer en neerslag, zoals 雪 en 雷."],["冫","bīng · 两点水 liǎngdiǎnshuǐ","IJs","Vaak kou of bevriezing, zoals 冷. Anders dan 氵, driepuntwater."],["疒","nè · 病字旁 bìngzìpáng","Ziekte","Vaak ziekte of lichamelijke klachten, zoals 病 en 疼."],["穴","xué","Grot, opening","Vaak holtes, openingen of ruimten, zoals 空 en 窗."],["广","yǎn (radicaal)","Beschutting, gebouw","Als radicaal vaak gebouwen of beschutting, zoals 店. Als vereenvoudigd karakter voor 廣 heeft 广 de uitspraak guǎng."],["厂","hǎn (radicaal)","Overhangende rots","Als radicaal een overhang; als vereenvoudigd karakter voor 廠 wordt het chǎng uitgesproken."],["门門","mén","Deur, poort","Vaak toegang of iets binnen een omsluiting, zoals 间 en 问."],["户戶","hù","Enkele deur, huishouden","Kan met deuren of woningen samenhangen."],["阝","","Heuvel of nederzetting","Links is 阝 de variant van 阜 (fù, heuvel); rechts die van 邑 (yì, nederzetting). De positie bepaalt de herkomst: 院 tegenover 都."],["刂刀","dāo","Mes","刂 is de rechtervorm van 刀; vaak snijden of verdelen, zoals 切 en 到."],["力","lì","Kracht","Vaak inspanning of kracht, zoals 助 en 动."],["金钅釒","jīn","Metaal, goud","钅 is de vereenvoudigde linkervorm; vaak metalen of metalen voorwerpen, zoals 钱."],["玉王玊","yù (jade) / wáng (koning)","Jade of koning","De vorm 王 links is vaak een jadecomponent, zoals 珠. Als zelfstandig karakter betekent 王 koning."],["石","shí","Steen","Vaak steen of mineralen."],["贝貝","bèi","Schelp","Historisch waren schelpen betaalmiddelen. Vaak geld of waarde, zoals 贵 en 财."],["衣衤","yī","Kleding","衤 is de linkervorm, vaak kleding of textiel, zoals 裤."],["示礻","shì","Teken, ritueel","礻 is de linkervorm; vaak rituelen, godsdienst of offers, zoals 神 en 祝. Niet hetzelfde als 衤."],["食饣飠","shí","Eten","饣 is de vereenvoudigde linkervorm; vaak voedsel of eten, zoals 饭 en 饿."],["糸纟糹","mì (radicaal) / sī (draad)","Zijdedraad","纟 is de vereenvoudigde linkervorm; vaak draad, weefsel of verbinding, zoals 线 en 纸."],["犬犭","quǎn","Hond, dier","犭 is de linkervorm; vaak dieren, zoals 狗 en 猫."],["牛牜⺧","niú","Rund","Vormvarianten van 牛; vaak runderen, zoals 牧."],["羊⺺","yáng","Schaap, geit","羊 en grafische varianten komen voor in diernamen en andere karakters. Niet elke vorm heeft letterlijk met schapen te maken."],["马馬","mǎ","Paard","Kan betekenis geven, zoals 骑, of klank, zoals 妈 en 吗."],["鸟鳥","niǎo","Vogel","Vaak vogels, zoals 鸡 en 鸭."],["鱼魚","yú","Vis","Vaak vissen of visproducten."],["隹","zhuī","Vogel","Historisch een vogelcomponent; onder andere in 雀 en 集."],["虫","chóng","Insect, kruipend dier","Vaak insecten en andere kleine dieren."],["豕","shǐ","Varken","Oude varkensvorm; zichtbaar in 家, waarvan de moderne betekenis huis/gezin is."],["车車","chē","Voertuig","Vaak voertuigen of vervoer."],["巾","jīn","Doek","Vaak textiel of doeken, zoals 帽 en 布."],["弓","gōng","Boog","Kan met boog, spanning of buiging samenhangen."],["戈","gē","Oud steek- en slagwapen","Historisch een wapencomponent. Niet elk karakter met 戈 heeft vandaag een wapenbetekenis."],["斤⺁","jīn","Bijl (historisch)","斤 stelt historisch een bijl voor; als zelfstandig woord is het ook een gewichtseenheid. ⺁ is een grafische vorm die afhankelijk van het karakter anders kan worden verklaard."],["爪爫⺤","zhǎo","Klauw, hand van boven","De bovenvorm 爫 toont een naar beneden gerichte hand of klauw; vaak grijpen of hanteren."],["又","yòu","Hand (historisch), opnieuw","Historisch een rechterhand; in samengestelde tekens vaak een handeling. Modern zelfstandig woord: opnieuw."],["寸","cùn","Duim, lengtemaat","Historisch met hand en meting verbonden; kan een handcomponent zijn."],["攵⺙攴","pū","Handeling, slaan","Vorm van 攴, vaak handeling of ingrijpen; bijvoorbeeld 教 en 改."],["殳","shū","Slagwapen","Historische component voor handelingen of slaan; precieze rol hangt af van het karakter."],["欠","qiàn","Gapen, tekortkomen","Oude vorm van een mens met open mond; kan met adem of mondhandelingen samenhangen, zoals 吹."],["立","lì","Staan","Zelfstandig karakter en component voor staan of oprichten; soms klankdeel."],["止","zhǐ","Voet (historisch), stoppen","Historisch een voetvorm, tegenwoordig zelfstandig stoppen. In samenstellingen kan het beweging aangeven."],["大","dà","Groot","Historisch een mens met uitgespreide armen; vaak groot, soms een vorm- of klankcomponent."],["小","xiǎo","Klein","Zelfstandig karakter voor klein; ook een grafisch onderdeel in grotere karakters."],["⺌","","Kleine bovenvorm","Grafische vorm die op 小 lijkt. De historische betekenis moet per karakter worden bepaald."],["儿","ér","Benen (component), kind","Als component vaak een menselijke ondervorm; als vereenvoudigd zelfstandig karakter betekent het kind of zoon."],["匕","bǐ","Lepel, dolk","Korte gebogen vorm; historisch niet in elk karakter dezelfde component."],["勹","bāo","Omwikkelen","Omsluitende vorm, onder andere in 包. Niet gelijk aan 冂 of 冖."],["厶","sī","Privé (historische radicalennaam)","Kleine gebogen vorm; niet in elk karakter drager van de betekenis privé."],["亠","","Bovenste streep met punt","Radicaalvorm die in veel karakters structureel is. Geen vaste betekenis in alle samenstellingen."],["冂⺆","jiōng (radicalennaam)","Open kader","Omsluitende vorm met open onderkant. De functie en herkomst hangen af van het karakter."],["匚","fāng","Open doos","Een naar rechts geopende omsluitende vorm."],["凵","kǎn","Open bak","Een naar boven geopende vorm; vooral een grafische aanwijzing."],["彡","shān","Haar, versiering, strepen","Drie schuine strepen; kan haar, tekening of versiering aanduiden."],["八丷","bā (八)","Acht of gespreide vorm","八 betekent acht; 丷 is een verwant ogende bovenvorm die niet automatisch acht betekent."],["卜⺊","bǔ","Waarzeggen","Historisch een teken voor waarzeggerij; in andere karakters soms slechts een vormdeel."],["一","yī","Eén","Eén horizontale streep; als component vaak structureel."],["二","èr","Twee","Twee horizontale strepen; als component niet altijd het getal twee."],["三","sān","Drie","Drie horizontale strepen."],["十","shí","Tien","Kruisvorm; als component niet altijd het getal tien."],["丆𠂇𠀐𠮛𢎨𠂉𠬝𤴓𠃓𣥂𨈑𧘇𠀎𢆉𦉫𠃜𡰯𡕒𠮦","","Grafische component","Een vorm uit de visuele opsplitsing. Geen vaste moderne betekenis of uitspraak voor alle karakters waarin deze vorm voorkomt."],["龶龸䒑龴𥃲𡗗龷𦣻","","Grafische component","Een herkenbaar vormdeel. De vorm op zichzelf is geen betrouwbare aanwijzing voor betekenis of klank."],["夂","zhǐ","Voetvorm","Historische voetvorm; komt onder meer voor in 冬 en 各. Niet automatisch een vaste betekenis in elk teken."],["夕","xī","Avond","Zelfstandig avond; in karakters kan het ook een andere historische rol hebben."],["白","bái","Wit","Zelfstandig wit; in bepaalde karakters een klankcomponent, zoals 柏."],["青","qīng","Blauwgroen","Vaak klankaanwijzing in 请, 清, 情 en 晴; de tonen kunnen verschillen."],["黑","hēi","Zwart","Kan verwijzen naar donkerte of zwart; soms een andere componentfunctie."],["文","wén","Schrift, cultuur","Kan betekenis of klank bijdragen, afhankelijk van het karakter."],["工","gōng","Werk, werktuig","Kan klankcomponent zijn, zoals in 红 (hóng); betekent daar niet werk."],["方","fāng","Richting, vierkant","Vaak klankcomponent, zoals 放, 房 en 防."],["巴","bā","Zelfstandig teken en klankdeel","Geeft een klankaanwijzing in 爸, 把 en 吧; de toon kan veranderen."],["包","bāo","Inpakken, omhullen","Geeft vaak een klankaanwijzing in 饱, 抱 en 跑; soms met afwijkende beginmedeklinker."],["可","kě","Kunnen, mogen","Kan klankcomponent zijn, zoals 河 en 何."],["马","mǎ","Paard","Kan betekenis geven, zoals 骑, of klank, zoals 妈 en 吗."],["也","yě","Ook","Klankcomponent in 他, 她, 地 en 池 met historische klankverwantschap."],["各","gè","Elk","Klankcomponent in 格, 客 en 路; de moderne uitspraak kan afwijken."],["者","zhě","Degene die","Klankcomponent in 都, 著 en 煮 met uiteenlopende moderne uitspraken."],["艮","gèn","Trigram, stilhouden","Historische klankcomponent in 很, 跟, 根 en 银."],["令","lìng","Bevel","Klankcomponent in 冷, 铃 en 领; de toon kan variëren."],["交","jiāo","Kruisen, uitwisselen","Klankcomponent in 校, 较 en 郊."],["丁","dīng","Vierde hemelstam","Klankcomponent in 打, 订 en 顶; de huidige uitspraak kan afwijken."],["主","zhǔ","Heer, hoofd","Klankcomponent in 住, 注 en 柱."],["寺","sì","Tempel","Klankcomponent in 时, 诗, 持 en 待; moderne uitspraak verschilt."],["果","guǒ","Vrucht, resultaat","Klankcomponent in 课, 颗 en 裸; uitspraak kan verschillen."],["元","yuán","Oorsprong, yuan","Klankcomponent in 完, 园 en 远."],["完","wán","Voltooien","Kan als klankcomponent optreden, zoals in 院."],["票","piào","Ticket","Klankcomponent in 漂, 飘 en 瓢."],["生","shēng","Leven, groeien","Kan betekenis of klank bijdragen, zoals in 姓 en 星."],["其","qí","Zijn, dat (klassiek)","Klankcomponent in 期, 棋 en 基."],["奇","qí","Bijzonder, oneven","Klankcomponent in 骑, 椅 en 寄."],["反","fǎn","Omgekeerd","Klankcomponent in 饭, 板 en 返."],["合","hé","Samenvoegen","Klankcomponent in 给, 哈 en 蛤; uitspraak kan uiteenlopen."],["召","zhào","Oproepen","Klankcomponent in 照, 招, 超 en 绍."],["乍","zhà","Plotseling","Klankcomponent in 作, 昨 en 炸."],["申","shēn","Uitbreiden, melden","Klankcomponent in 神, 伸 en 审."],["昌","chāng","Voorspoedig","Klankcomponent in 唱."],["景","jǐng","Landschap, licht","Klankcomponent in 影."],["占","zhān / zhàn","Waarzeggen, bezetten","Klankcomponent in 站, 店 en 点."],["勺","sháo","Lepel","Klankcomponent in 的, 约 en 钓; moderne klank kan sterk verschillen."],["至","zhì","Aankomen, tot","Kan met bereiken samenhangen, zoals 到."],["未","wèi","Nog niet","Klankcomponent in 味 en 妹."],["末","mò","Einde","Bovenste streep langer dan de tweede; omgekeerd bij 未."],["乃","nǎi","Dan, namelijk (klassiek)","Klankcomponent in 奶."],["尼","ní","Non (boeddhistisch)","Klankcomponent in 呢 en 泥."],["吾","wú","Ik (klassiek)","Klankcomponent in 语, 悟 en 梧."],["曷","hé","Hoe, waarom (klassiek)","Klankcomponent in 喝, 渴 en 褐."],["丂","kǎo (historisch teken)","Gebogen vorm","Kan als historisch vormdeel voorkomen; geen vaste moderne betekenis in alle karakters."],["丙","bǐng","Derde hemelstam","Klankcomponent in 病 en 柄."],["尓尔爾","ěr","Jij (klassiek)","Kan klankcomponent zijn, zoals in 你 en 弥."],["京","jīng","Hoofdstad","Klankcomponent in 凉, 惊 en 景."],["音","yīn","Klank","Betekenis of klankcomponent in verschillende karakters."],["更","gēng / gèng","Veranderen, nog meer","Kan als klankcomponent optreden, zoals 便 en 硬."],["平","píng","Vlak, gelijk","Klankcomponent in 评 en 苹."],["方","fāng","Richting","Klankcomponent in 房, 放 en 防."],["学學","xué","Leren","Zelfstandig karakter; de vereenvoudigde vorm bevat ⺍, 冖 en 子 als visuele delen."],["觉覺","jué / jiào","Waarnemen / slapen","Jué in 觉得 (vinden, voelen), jiào in 睡觉 (slapen). Bovenkant vereenvoudigd ten opzichte van 覺; 见/見 houdt verband met waarnemen."],["得","dé / de / děi","Verkrijgen; partikel; moeten","Links 彳, rechts 㝵. De uitspraak en functie hangen af van het woord, bijvoorbeeld 得到, 说得好 en 得去."]] as string[][]) {
  for (const form of forms) componentNotes.set(form,{reading,title,explanation});
}
function ComponentExplanation({character, definition}: {character:string; definition?:Word}) {
  const note = componentNotes.get(character);
  return <div style={{display:"grid",gap:5,lineHeight:1.55,fontSize:14,overflowWrap:"anywhere"}}>
    {note ? <><strong>{note.title}</strong>{note.reading && <small>{note.reading}</small>}<span>{note.explanation}</span></> : definition ? <><strong>{definition.meaningNl}</strong><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><span>Dit is ook een zelfstandig karakter. De betekenis als onderdeel van een ander karakter kan verschillen; een klank- of betekenisfunctie is niet automatisch gegeven.</span></> : <span>Voor deze component is nog geen betrouwbare afzonderlijke uitleg beschikbaar. De onderstaande verwante karakters tonen waar de vorm voorkomt; de functie kan per karakter verschillen.</span>}
  </div>;
}

const han = (s: string) => /^[\u2e80-\u2eff\u3400-\u9fff\u{20000}-\u{2ffff}]$/u.test(s);
const glyphs = (s: string) => [...new Set([...s].filter(han))];
// Stop at common standalone components instead of exposing arbitrary stroke shapes.
const atomic = new Set([..."女子口囗人亻水氵火灬木土士日月山田目耳手扌心忄言讠足辶艹宀冫亠刂刀力儿又寸大小工弓巾广门門马馬鱼魚鸟鳥虫米禾竹贝貝金钅雨石王玉车車牛牜羊犭犬衣衤示礻糸纟食饣阝彳攵夂夕父母文方斤气气白黑赤青立止正一二三十川中"]);
export function visualParts(character: string): string[] {
  return atomic.has(character) ? [] : glyphs(components[character] || "").filter(c => c !== character);
}
export function inExplorerScope(word: Word, levels: HskLevel[]) {
  return !word.custom && levels.includes(word.level);
}
type View = { kind: "library" } | { kind: "word"; word: Word } | { kind: "character"; character: string };
type Index = { wordsByCharacter: Map<string, Word[]>; charactersByPart: Map<string, string[]> };
function buildIndex(words: Word[], levels: HskLevel[]): Index {
  const wordsByCharacter = new Map<string, Word[]>();
  const charactersByPart = new Map<string, string[]>();
  for (const word of words) {
    if (!inExplorerScope(word, levels)) continue;
    for (const c of glyphs(displayWordHanzi(word))) {
      const row = wordsByCharacter.get(c);
      if (row) row.push(word);
      else wordsByCharacter.set(c, [word]);
    }
  }
  for (const c of wordsByCharacter.keys()) {
    for (const part of visualParts(c)) {
      const row = charactersByPart.get(part);
      if (row) row.push(c);
      else charactersByPart.set(part, [c]);
    }
  }
  return { wordsByCharacter, charactersByPart };
}
function linkedCount(index: Index, part: string) {
  const ids = new Set<number>();
  for (const c of [part, ...(index.charactersByPart.get(part) || [])]) {
    for (const word of index.wordsByCharacter.get(c) || []) ids.add(word.id);
  }
  return ids.size;
}
export function ExplorerIcon({size = 22}: {size?: number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="6" rx="1.4"/><path d="M12 9v4M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="5" rx="1.4"/><rect x="16" y="16" width="6" height="5" rx="1.4"/></svg>;
}
function ArrowIcon({back=false}: {back?: boolean}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={back?"m15 6-6 6 6 6":"m9 6 6 6-6 6"}/></svg>;
}
function CloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>;
}
export function ColoredHanzi({word}: {word: Word}) {
  const tones = baseHanziTones(word.hanzi, word.pinyin);
  let i = 0;
  return <span className="explorer-colored-hanzi">{[...displayWordHanzi(word)].map((c,k)=>{ const tone = /[\u3400-\u9fff]/u.test(c) ? tones?.[i++] : undefined; return <span key={k} style={{color:tone ? "var(--tone-"+tone+")" : undefined}}>{c}</span>; })}</span>;
}
const viewLabel = (view: View) => view.kind === "library" ? "Bibliotheek" : view.kind === "word" ? displayWordHanzi(view.word) : view.character;
export default function CharacterExplorer({words, levels, scriptMode, initialWord, initialCharacter, onSound, soundIcon, onClose}: {words: Word[]; levels: HskLevel[]; scriptMode: ScriptMode; initialWord: Word | null; initialCharacter?: string; onSound: (word: Word | null, character?: string) => void; soundIcon: React.ReactNode; onClose: () => void}) {
  const [history, setHistory] = useState<View[]>(() => [initialCharacter ? {kind:"character",character:initialCharacter} : initialWord ? {kind:"word",word:initialWord} : {kind:"library"}]);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const view = history[history.length - 1];
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const index = useMemo(() => buildIndex(words,levels),[words,levels,scriptMode]);
  const allComponents = useMemo(() => {
    if (view.kind !== "library") return [];
    return [...index.charactersByPart.keys()].map(c=>({c,count:linkedCount(index,c)})).sort((a,b)=>b.count-a.count || a.c.localeCompare(b.c));
  },[index,view.kind]);
  function go(next: View) {
    setHistory(old=>[...old,next]);
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  function jump(i: number) {
    setHistory(old=>old.slice(0,i+1));
    setQuery("");
    body.current?.scrollTo(0,0);
  }
  const openCharacter = (character: string) => go({kind:"character",character});
  const openWord = (word: Word) => go({kind:"word",word});
  const charClass = "explorer-glyph";
  const countText = (n: number) => n + (n === 1 ? " woord" : " woorden");
  const partTile = (c: string) => <button key={c} type="button" className="explorer-tile" onClick={()=>openCharacter(c)}><span className={charClass} lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}>{c}</span><small>{countText(linkedCount(index,c))}</small></button>;
  const wordRow = (word: Word) => <button type="button" key={word.id} className="explorer-word" onClick={()=>openWord(word)}><span className="explorer-word-hanzi" lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}><ColoredHanzi word={word}/></span><span className="explorer-word-info"><strong><TonePinyin hanzi={word.hanzi} pinyin={word.pinyin}/></strong><small>{word.meaningNl}</small></span><span className="explorer-status">HSK {word.level}</span><ArrowIcon/></button>;
  function wordGroup(group: Word[]) {
    return group.map(wordRow);
  }
  const sortedLevels = [...levels].sort((a,b)=>Number(a === "7-9" ? 7 : a)-Number(b === "7-9" ? 7 : b));
  function levelGroups(group: Word[], character: string) {
    return sortedLevels.map(level=>{
      const items = group.filter(word=>word.level===level);
      return items.length ? <details key={character+":"+level} className="explorer-level-group" open><summary><strong>HSK {level}</strong><small>{countText(items.length)}</small></summary>{wordGroup(items)}</details> : null;
    });
  }
  const library = allComponents.filter(item=>!query.trim() || item.c.includes(query.trim()));
  const character = view.kind === "character" ? view.character : "";
  const related = character ? (index.charactersByPart.get(character)||[]).filter(c=>c!==character).sort((a,b)=>(index.wordsByCharacter.get(b)?.length||0)-(index.wordsByCharacter.get(a)?.length||0)||a.localeCompare(b)) : [];
  const exact = character ? index.wordsByCharacter.get(character)||[] : [];
  const definition = exact.find(w=>displayWordHanzi(w)===character);
  return <dialog ref={dialog} className="character-explorer" aria-labelledby="character-explorer-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="explorer-inner">
      <header className="explorer-header">
        <button type="button" className="words-icon-button" aria-label="Terug" title="Terug" disabled={history.length===1} onClick={()=>jump(history.length-2)}><ArrowIcon back/></button>
        <h2 id="character-explorer-title"><ExplorerIcon size={20}/>Karakterverkenner</h2>
        <button type="button" className="words-icon-button" aria-label="Sluiten" title="Sluiten" onClick={onClose}><CloseIcon/></button>
      </header>
      <div className="explorer-toolbar">
        <nav className="explorer-trail" aria-label="Navigatiepad">{history.map((item,i)=><span key={i}>{i>0&&<ArrowIcon/>}<button type="button" disabled={i===history.length-1} aria-current={i===history.length-1?"page":undefined} onClick={()=>jump(i)}>{viewLabel(item)}</button></span>)}</nav>
        <span className="explorer-filter" title="Aanpassen via Instellingen > Karakterverkenner">HSK {levels.join(" · ")}</span>
      </div>
      <div className="explorer-body" ref={body}>
        {view.kind==="library" && <>
          <div className="explorer-section-heading"><h3>Mijn componenten</h3><small>{library.length}</small></div>
          <input className="explorer-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Zoek component" placeholder="Zoek component, bv. 女"/>
          {library.length ? <div className="explorer-grid">{library.map(item=>partTile(item.c))}</div> : <p className="explorer-empty">Geen componenten gevonden binnen de geselecteerde HSK-niveaus.</p>}
        </>}
        {view.kind==="word" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi"><ColoredHanzi word={view.word}/></div><TonePinyin hanzi={view.word.hanzi} pinyin={view.word.pinyin}/><strong>{view.word.meaningNl}</strong><button type="button" className="explorer-cross-button" onClick={()=>onSound(view.word)}>{soundIcon}Klankverkenner</button></div>
          {glyphs(displayWordHanzi(view.word)).map(c=><section key={c} className="explorer-section">
            <button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><b>Zelfde karakter</b><small>{countText(index.wordsByCharacter.get(c)?.length||0)}</small></span><ArrowIcon/></button>
            {visualParts(c).length>0 ? <><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(c).map(partTile)}</div></> : <p className="explorer-empty">Geen verdere bruikbare opsplitsing.</p>}
          </section>)}
        </>}
        {view.kind==="character" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi">{definition ? <ColoredHanzi word={definition}/> : character}</div>{definition && <><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><strong>{definition.meaningNl}</strong></>}<small>{countText(linkedCount(index,character))} met dit teken of deze component</small><button type="button" className="explorer-cross-button" onClick={()=>onSound(null,character)}>{soundIcon}Klankverkenner</button></div>
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Uitleg component</h3></div><ComponentExplanation character={character} definition={definition || words.find(w=>!w.custom && (w.hanzi===character || displayWordHanzi(w)===character))}/>{exact.length>0 && <><div className="explorer-section-heading" style={{marginTop:16}}><h3>Zelfde karakter</h3><small>{exact.length}</small></div>{levelGroups(exact,character)}</>}</section>
          {visualParts(character).length>0 && <section className="explorer-section"><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(character).map(partTile)}</div></section>}
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Bevat deze component</h3><small>{related.length} karakters</small></div>
            {related.length ? sortedLevels.map(level=>{
              const groups = related.map(c=>({c,items:(index.wordsByCharacter.get(c)||[]).filter(word=>word.level===level)})).filter(group=>group.items.length);
              const total = new Set(groups.flatMap(group=>group.items.map(word=>word.id))).size;
              return groups.length ? <details key={character+":related:"+level} className="explorer-level-group" open>
                <summary><strong>HSK {level}</strong><small>{countText(total)}</small></summary>
                {groups.map(({c,items})=><div className="explorer-related" key={c}><button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><small>{countText(items.length)}</small></span><ArrowIcon/></button>{wordGroup(items)}</div>)}
              </details> : null;
            }) : <p className="explorer-empty">Geen andere karakters met deze component binnen de geselecteerde HSK-niveaus.</p>}
          </section>
        </>}
      </div>
    </div>
  </dialog>;
}
