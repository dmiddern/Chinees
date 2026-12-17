import { useEffect, useMemo, useRef, useState } from "react";
import type { HskLevel, Word } from "../types";
import { displayWordHanzi, type ScriptMode } from "../lib/scriptMode";
import rawComponents from "./characterComponents.json";
import { componentLeaves, isStructured, readPersonalComponents, savePersonalComponents, downloadPersonalComponents, type PersonalComponents } from "../lib/personalComponents";
import TonePinyin from "./TonePinyin";
import { baseHanziTones } from "../lib/practiceDirections";
import "./CharacterExplorer.css";

const components = rawComponents as Record<string, string>;
// Dutch study notes. A visual component is not automatically a semantic radical.
const componentNotes = new Map<string, {reading:string; title:string; explanation:string}>();
for (const [forms, reading, title, explanation] of [
  ["冖","mì · 秃宝盖 tūbǎogài","Afdekking","Radicaal 14. De vorm stelt iets voor dat bedekt. In 学 en 觉 is hij onderdeel van een grotere vereenvoudigde vorm; lees hem daar niet letterlijk als een dak."],
  ["宀","mián · 宝盖头 bǎogàitóu","Dak, huis","Radicaal 40, afkomstig van een dakvorm. Vaak een betekenisaanwijzing voor gebouwen, wonen of wat zich binnenshuis bevindt, zoals 家 en 安."],
  ["⺍","","Drie korte streken","Grafische component bovenaan 学 en 觉. In deze karakters maakt hij deel uit van de vereenvoudiging van een complexere traditionele bovenkant (學, 覺); geen zelfstandig woord of vaste uitspraak."],
  ["见見","jiàn","Zien, waarnemen","In 觉/覺 draagt deze component bij aan het idee van waarnemen; in andere karakters kan zijn rol verschillen."],
  ["彳","chì · 双人旁 shuāngrénpáng","Stap, lopen","Radicaal dat vaak verwijst naar lopen, beweging of handelen, zoals 行, 往 en 待. Niet hetzelfde als 亻."],
  ["㝵","","Rechterdeel van 得","Historische component van 得. De huidige vorm bevat een bovenstuk, een horizontale streep en 寸. Behandel dit niet als 导 (leiden) en leid er niet zomaar een moderne betekenis uit af."],
  ["人亻","rén","Mens","亻 is de linkervorm van 人. Vaak een betekenisaanwijzing voor personen of menselijk handelen, zoals 你 en 住."],
  ["水氵氺","shuǐ","Water","氵 is de gebruikelijke linkervorm van 水. Vaak vloeistoffen of water, zoals 河 en 洗."],
  ["手扌龵","shǒu","Hand","扌 is de linkervorm van 手. Vaak handelingen met de hand, zoals 打 en 找. 龵 is een grafische handvariant."],
  ["心忄⺗","xīn","Hart","忄 is de linkervorm; vaak gevoelens, gedachten of mentale toestanden, zoals 怕 en 想."],
  ["火灬","huǒ","Vuur","灬 is in veel karakters de ondervorm van 火, zoals 热 en 照. Niet elke identieke stippenvorm heeft dezelfde oorsprong."],
  ["言讠訁","yán","Spreken, taal","讠 is de vereenvoudigde linkervorm; vaak taal of spreken, zoals 说 en 语."],
  ["木朩","mù","Boom, hout","De boomvorm staat vaak voor planten, hout of houten voorwerpen, zoals 林 en 杯. 朩 is een vormvariant."],
  ["竹⺮","zhú","Bamboe","⺮ is de bovenvorm; vaak bamboeproducten of voorwerpen die historisch van bamboe werden gemaakt, zoals 笔."],
  ["口","kǒu","Mond","Vaak mond, geluid of spreken, zoals 吃 en 叫. Soms slechts een vorm of klankonderdeel."],
  ["囗","wéi","Omsluiting","Een kader rond andere onderdelen, zoals 国 en 园. Niet verwarren met 口 (mond)."],
  ["女","nǚ","Vrouw","Vaak vrouwen of verwantschap, zoals 妈 en 姐."],
  ["子","zǐ","Kind","Vaak kinderen of verwantschap; ook klankcomponent in bepaalde karakters."],
  ["父","fù","Vader","Verwantschap; in 爸 draagt 父 de betekenis en 巴 de klank."],
  ["母","mǔ","Moeder","Zelfstandig teken voor moeder."],
  ["毋","wú","Niet","Klassiek verbodsteken; niet verwarren met 母."],
  ["日","rì","Zon, dag","Vaak tijd of licht, zoals 明 en 晚."],
  ["月","yuè","Maan, maand","In tijdswoorden kan dit maan betekenen. In veel lichaamskarakters is dezelfde vorm een variant van 肉 (vlees), zoals 腿."],
  ["目","mù","Oog","Vaak kijken of zien, zoals 睛 en 眼."],
  ["耳","ěr","Oor","Vaak horen of oren, zoals 聪 en 职."],
  ["舌","shé","Tong","Kan met spreken, smaak of de tong samenhangen; ook gebruikt als klankcomponent."],
  ["足⻊","zú","Voet","⻊ is de linkervorm; vaak beweging met de voeten, zoals 跑 en 跳."],
  ["辶","chuò · 走之旁 zǒuzhīpáng","Beweging, weg","Vorm van 辵, vaak gaan, richting of afstand, zoals 进 en 远."],
  ["走龰","zǒu","Lopen","龰 is een grafische vorm die met lopen of voetbeweging kan samenhangen; 走 staat bijvoorbeeld in 起."],
  ["土","tǔ","Aarde, grond","Vaak grond, terrein of bouwwerken, zoals 地 en 城."],
  ["士","shì","Geleerde, krijger","Zelfstandig karakter. Bovenste horizontale streep is langer dan de onderste, anders dan 土."],
  ["山","shān","Berg","Vaak bergen of landschap."],
  ["田","tián","Veld","Vaak akkers en landbouw."],
  ["禾","hé","Graanplant","Vaak granen, gewassen of landbouw, zoals 秋 en 种."],
  ["米","mǐ","Rijstkorrel","Vaak granen of voedsel, zoals 粉."],
  ["雨","yǔ","Regen","Vaak weer en neerslag, zoals 雪 en 雷."],
  ["冫","bīng · 两点水 liǎngdiǎnshuǐ","IJs","Vaak kou of bevriezing, zoals 冷. Anders dan 氵, driepuntwater."],
  ["疒","nè · 病字旁 bìngzìpáng","Ziekte","Vaak ziekte of lichamelijke klachten, zoals 病 en 疼."],
  ["穴","xué","Grot, opening","Vaak holtes, openingen of ruimten, zoals 空 en 窗."],
  ["广","yǎn (radicaal)","Beschutting, gebouw","Als radicaal vaak gebouwen of beschutting, zoals 店. Als vereenvoudigd karakter voor 廣 heeft 广 de uitspraak guǎng."],
  ["户戶","hù","Enkele deur, huishouden","Kan met deuren of woningen samenhangen."],
  ["阝","","Heuvel of nederzetting","Links is 阝 de variant van 阜 (fù, heuvel); rechts die van 邑 (yì, nederzetting). De positie bepaalt de herkomst: 院 tegenover 都."],
  ["力","lì","Kracht","Vaak inspanning of kracht, zoals 助 en 动."],
  ["金钅釒","jīn","Metaal, goud","钅 is de vereenvoudigde linkervorm; vaak metalen of metalen voorwerpen, zoals 钱."],
  ["玉王玊","yù (jade) / wáng (koning)","Jade of koning","De vorm 王 links is vaak een jadecomponent, zoals 珠. Als zelfstandig karakter betekent 王 koning."],
  ["石","shí","Steen","Vaak steen of mineralen."],
  ["贝貝","bèi","Schelp","Historisch waren schelpen betaalmiddelen. Vaak geld of waarde, zoals 贵 en 财."],
  ["衣衤","yī","Kleding","衤 is de linkervorm, vaak kleding of textiel, zoals 裤."],
  ["示礻","shì","Teken, ritueel","礻 is de linkervorm; vaak rituelen, godsdienst of offers, zoals 神 en 祝. Niet hetzelfde als 衤."],
  ["食饣飠","shí","Eten","饣 is de vereenvoudigde linkervorm; vaak voedsel of eten, zoals 饭 en 饿."],
  ["糸纟糹","mì (radicaal) / sī (draad)","Zijdedraad","纟 is de vereenvoudigde linkervorm; vaak draad, weefsel of verbinding, zoals 线 en 纸."],
  ["犬犭","quǎn","Hond, dier","犭 is de linkervorm; vaak dieren, zoals 狗 en 猫."],
  ["牛牜⺧","niú","Rund","Vormvarianten van 牛; vaak runderen, zoals 牧."],
  ["鸟鳥","niǎo","Vogel","Vaak vogels, zoals 鸡 en 鸭."],
  ["鱼魚","yú","Vis","Vaak vissen of visproducten."],
  ["隹","zhuī","Vogel","Historisch een vogelcomponent; onder andere in 雀 en 集."],
  ["虫","chóng","Insect, kruipend dier","Vaak insecten en andere kleine dieren."],
  ["豕","shǐ","Varken","Oude varkensvorm; zichtbaar in 家, waarvan de moderne betekenis huis/gezin is."],
  ["车車","chē","Voertuig","Vaak voertuigen of vervoer."],
  ["巾","jīn","Doek","Vaak textiel of doeken, zoals 帽 en 布."],
  ["弓","gōng","Boog","Kan met boog, spanning of buiging samenhangen."],
  ["戈","gē","Oud steek- en slagwapen","Historisch een wapencomponent. Niet elk karakter met 戈 heeft vandaag een wapenbetekenis."],
  ["爪爫⺤","zhǎo","Klauw, hand van boven","De bovenvorm 爫 toont een naar beneden gerichte hand of klauw; vaak grijpen of hanteren."],
  ["又","yòu","Hand (historisch), opnieuw","Historisch een rechterhand; in samengestelde tekens vaak een handeling. Modern zelfstandig woord: opnieuw."],
  ["寸","cùn","Duim, lengtemaat","Historisch met hand en meting verbonden; kan een handcomponent zijn."],
  ["攵⺙攴","pū","Handeling, slaan","Vorm van 攴, vaak handeling of ingrijpen; bijvoorbeeld 教 en 改."],
  ["殳","shū","Slagwapen","Historische component voor handelingen of slaan; precieze rol hangt af van het karakter."],
  ["欠","qiàn","Gapen, tekortkomen","Oude vorm van een mens met open mond; kan met adem of mondhandelingen samenhangen, zoals 吹."],
  ["立","lì","Staan","Zelfstandig karakter en component voor staan of oprichten; soms klankdeel."],
  ["止","zhǐ","Voet (historisch), stoppen","Historisch een voetvorm, tegenwoordig zelfstandig stoppen. In samenstellingen kan het beweging aangeven."],
  ["大","dà","Groot","Historisch een mens met uitgespreide armen; vaak groot, soms een vorm- of klankcomponent."],
  ["小","xiǎo","Klein","Zelfstandig karakter voor klein; ook een grafisch onderdeel in grotere karakters."],
  ["⺌","","Kleine bovenvorm","Grafische vorm die op 小 lijkt. De historische betekenis moet per karakter worden bepaald."],
  ["儿","ér","Benen (component), kind","Als component vaak een menselijke ondervorm; als vereenvoudigd zelfstandig karakter betekent het kind of zoon."],
  ["匕","bǐ","Lepel, dolk","Korte gebogen vorm; historisch niet in elk karakter dezelfde component."],
  ["勹","bāo","Omwikkelen","Omsluitende vorm, onder andere in 包. Niet gelijk aan 冂 of 冖."],
  ["厶","sī","Privé (historische radicalennaam)","Kleine gebogen vorm; niet in elk karakter drager van de betekenis privé."],
  ["冂⺆","jiōng (radicalennaam)","Open kader","Omsluitende vorm met open onderkant. De functie en herkomst hangen af van het karakter."],
  ["匚","fāng","Open doos","Een naar rechts geopende omsluitende vorm."],
  ["凵","kǎn","Open bak","Een naar boven geopende vorm; vooral een grafische aanwijzing."],
  ["彡","shān","Haar, versiering, strepen","Drie schuine strepen; kan haar, tekening of versiering aanduiden."],
  ["八丷","bā (八)","Acht of gespreide vorm","八 betekent acht; 丷 is een verwant ogende bovenvorm die niet automatisch acht betekent."],
  ["卜⺊","bǔ","Waarzeggen","Historisch een teken voor waarzeggerij; in andere karakters soms slechts een vormdeel."],
  ["一","yī","Eén","Eén horizontale streep; als component vaak structureel."],
  ["二","èr","Twee","Twee horizontale strepen; als component niet altijd het getal twee."],
  ["三","sān","Drie","Drie horizontale strepen."],
  ["十","shí","Tien","Kruisvorm; als component niet altijd het getal tien."],
  ["𠀐𠮛𢎨𠂉𢆉𠃜","","Grafische component","Een vorm uit de visuele opsplitsing. Geen vaste moderne betekenis of uitspraak voor alle karakters waarin deze vorm voorkomt."],
  ["𥃲","","Grafische component","Een herkenbaar vormdeel. De vorm op zichzelf is geen betrouwbare aanwijzing voor betekenis of klank."],
  ["夂","zhǐ","Voetvorm","Historische voetvorm; komt onder meer voor in 冬 en 各. Niet automatisch een vaste betekenis in elk teken."],
  ["夕","xī","Avond","Zelfstandig avond; in karakters kan het ook een andere historische rol hebben."],
  ["白","bái","Wit","Zelfstandig wit; in bepaalde karakters een klankcomponent, zoals 柏."],
  ["青","qīng","Blauwgroen","Vaak klankaanwijzing in 请, 清, 情 en 晴; de tonen kunnen verschillen."],
  ["黑","hēi","Zwart","Kan verwijzen naar donkerte of zwart; soms een andere componentfunctie."],
  ["文","wén","Schrift, cultuur","Kan betekenis of klank bijdragen, afhankelijk van het karakter."],
  ["工","gōng","Werk, werktuig","Kan klankcomponent zijn, zoals in 红 (hóng); betekent daar niet werk."],
  ["巴","bā","Zelfstandig teken en klankdeel","Geeft een klankaanwijzing in 爸, 把 en 吧; de toon kan veranderen."],
  ["包","bāo","Inpakken, omhullen","Geeft vaak een klankaanwijzing in 饱, 抱 en 跑; soms met afwijkende beginmedeklinker."],
  ["可","kě","Kunnen, mogen","Kan klankcomponent zijn, zoals 河 en 何."],
  ["各","gè","Elk","Klankcomponent in 格, 客 en 路; de moderne uitspraak kan afwijken."],
  ["者","zhě","Degene die","Klankcomponent in 都, 著 en 煮 met uiteenlopende moderne uitspraken."],
  ["艮","gèn","Trigram, stilhouden","Historische klankcomponent in 很, 跟, 根 en 银."],
  ["令","lìng","Bevel","Klankcomponent in 冷, 铃 en 领; de toon kan variëren."],
  ["交","jiāo","Kruisen, uitwisselen","Klankcomponent in 校, 较 en 郊."],
  ["丁","dīng","Vierde hemelstam","Klankcomponent in 打, 订 en 顶; de huidige uitspraak kan afwijken."],
  ["主","zhǔ","Heer, hoofd","Klankcomponent in 住, 注 en 柱."],
  ["果","guǒ","Vrucht, resultaat","Klankcomponent in 课, 颗 en 裸; uitspraak kan verschillen."],
  ["元","yuán","Oorsprong, yuan","Klankcomponent in 完, 园 en 远."],
  ["完","wán","Voltooien","Kan als klankcomponent optreden, zoals in 院."],
  ["票","piào","Ticket","Klankcomponent in 漂, 飘 en 瓢."],
  ["生","shēng","Leven, groeien","Kan betekenis of klank bijdragen, zoals in 姓 en 星."],
  ["其","qí","Zijn, dat (klassiek)","Klankcomponent in 期, 棋 en 基."],
  ["奇","qí","Bijzonder, oneven","Klankcomponent in 骑, 椅 en 寄."],
  ["反","fǎn","Omgekeerd","Klankcomponent in 饭, 板 en 返."],
  ["合","hé","Samenvoegen","Klankcomponent in 给, 哈 en 蛤; uitspraak kan uiteenlopen."],
  ["召","zhào","Oproepen","Klankcomponent in 照, 招, 超 en 绍."],
  ["乍","zhà","Plotseling","Klankcomponent in 作, 昨 en 炸."],
  ["申","shēn","Uitbreiden, melden","Klankcomponent in 神, 伸 en 审."],
  ["昌","chāng","Voorspoedig","Klankcomponent in 唱."],
  ["景","jǐng","Landschap, licht","Klankcomponent in 影."],
  ["占","zhān / zhàn","Waarzeggen, bezetten","Klankcomponent in 站, 店 en 点."],
  ["勺","sháo","Lepel","Klankcomponent in 的, 约 en 钓; moderne klank kan sterk verschillen."],
  ["至","zhì","Aankomen, tot","Kan met bereiken samenhangen, zoals 到."],
  ["未","wèi","Nog niet","Klankcomponent in 味 en 妹."],
  ["末","mò","Einde","Bovenste streep langer dan de tweede; omgekeerd bij 未."],
  ["乃","nǎi","Dan, namelijk (klassiek)","Klankcomponent in 奶."],
  ["尼","ní","Non (boeddhistisch)","Klankcomponent in 呢 en 泥."],
  ["吾","wú","Ik (klassiek)","Klankcomponent in 语, 悟 en 梧."],
  ["曷","hé","Hoe, waarom (klassiek)","Klankcomponent in 喝, 渴 en 褐."],
  ["丂","kǎo (historisch teken)","Gebogen vorm","Kan als historisch vormdeel voorkomen; geen vaste moderne betekenis in alle karakters."],
  ["丙","bǐng","Derde hemelstam","Klankcomponent in 病 en 柄."],
  ["尓尔爾","ěr","Jij (klassiek)","Kan klankcomponent zijn, zoals in 你 en 弥."],
  ["京","jīng","Hoofdstad","Klankcomponent in 凉, 惊 en 景."],
  ["音","yīn","Klank","Betekenis of klankcomponent in verschillende karakters."],
  ["更","gēng / gèng","Veranderen, nog meer","Kan als klankcomponent optreden, zoals 便 en 硬."],
  ["平","píng","Vlak, gelijk","Klankcomponent in 评 en 苹."],
  ["学學","xué","Leren","Zelfstandig karakter; de vereenvoudigde vorm bevat ⺍, 冖 en 子 als visuele delen."],
  ["觉覺","jué / jiào","Waarnemen / slapen","Jué in 觉得 (vinden, voelen), jiào in 睡觉 (slapen). Bovenkant vereenvoudigd ten opzichte van 覺; 见/見 houdt verband met waarnemen."],
  ["得","dé / de / děi","Verkrijgen; partikel; moeten","Links 彳, rechts 㝵. De uitspraak en functie hangen af van het woord, bijvoorbeeld 得到, 说得好 en 得去."],
  ["友","yǒu","Vriend","Historisch een combinatie van handvormen; modern betekent het vriend, zoals in 朋友."],
  ["巳","sì","Zesde aardse tak","Historisch kalenderteken. Lijkt op 己 en 已, maar de opening en hoogte van de streken verschillen."],
  ["覀襾","","Bovenvorm","Een kaderachtige vorm bovenaan, bijvoorbeeld in 要 en 票. Niet automatisch gelijk aan de betekenis west van 西."],
  ["采","cǎi","Plukken, verzamelen","Historisch een hand boven een plant; ook klankcomponent, bijvoorbeeld in 彩."],
  ["乞","qǐ","Bedelen, vragen","Klankcomponent in 吃 en andere tekens met historisch verwante uitspraak."],
  ["且","qiě","En, bovendien","Klankcomponent in 姐, 组 en 租; moderne klank kan afwijken."],
  ["凶","xiōng","Onheil, gevaarlijk","Kan als klankcomponent optreden, bijvoorbeeld in 汹."],
  ["兀","wù","Hoog, kaal","Historisch zelfstandig teken; als vormdeel kan het een andere functie hebben."],
  ["己","jǐ","Zichzelf","Klankcomponent in 记 en 纪. Niet verwarren met 已 of 巳."],
  ["吊","diào","Ophangen","Zelfstandig karakter; de functie in samengestelde tekens hangt af van de context."],
  ["冋","jiōng","Kaderachtig historisch teken","Vormcomponent in onder andere 同; de precieze betekenis verschilt per karakter."],
  ["哥","gē","Oudere broer","Klankcomponent in 歌, waar 欠 een andere aanwijzing geeft."],
  ["亥","hài","Twaalfde aardse tak","Klankcomponent in 孩, 该 en 刻."],
  ["云雲","yún","Wolk","云 is vereenvoudigd voor 雲 en ook een oud zelfstandig teken; geeft onder meer klank in 运."],
  ["疋","pǐ / shū","Voetvorm, historisch teken","Als component vaak een historische voetvorm; niet automatisch gelijk aan de moderne betekenis van 匹."],
  ["丩","jiū","Verstrengelde vorm","Historische component; in sommige tekens een klank- of vormdeel."],
  ["亽㐄䏍","","Historische vormcomponent","Een grafisch onderdeel van een groter karakter. Geen vaste hedendaagse betekenis voor alle toepassingen."],
  ["夬","guài","Beslissen (historisch)","Klankcomponent in 快, 决 en 块."],
  ["帀","zā","Rondom (historisch)","Historisch vormdeel, niet hetzelfde teken als 巾."],
  ["亡","wáng","Verloren gaan, sterven","Klankcomponent in 忙, 忘 en 望."],
  ["苗","miáo","Zaailing","Klankcomponent in 猫 en 描; betekent daar niet letterlijk zaailing."],
  ["囬回","huí","Terugkeren","囬 is een variant van 回. Het kader maakt de vorm herkenbaar."],
  ["此","cǐ","Dit","Klankcomponent in 些 en 紫; uitspraak kan afwijken."],
  ["刖","yuè","Historische straf","Zelfstandig historisch teken; een visuele aanwezigheid betekent niet automatisch dat deze straf bedoeld wordt."],
  ["戋戔","jiān","Historisch klankdeel","Klankcomponent in 钱, 浅 en 线; uitspraak en toon verschillen."],
  ["执執","zhí","Vasthouden","Zelfstandig teken; kan onderdeel zijn van andere karakters, zoals 热 in de vereenvoudigde vorm."],
  ["冏","jiǒng","Helder (historisch)","Kaderachtige component; komt als vorm- of klankdeel voor."],
  ["玨珏","jué","Twee stukken jade","Een historisch teken voor een paar jadevoorwerpen."],
  ["矢","shǐ","Pijl","Historisch een pijl; kan betekenis of een klankaanwijzing bijdragen."],
  ["垂","chuí","Neerhangen","Klankcomponent in 睡 en 捶."],
  ["兑兌","duì","Inwisselen","Klankcomponent in 说, 税 en 悦; moderne uitspraken variëren."],
  ["免","miǎn","Ontkomen, vrijstellen","Klankcomponent in 晚 en 挽 met afwijkende moderne klanken."],
  ["畏","wèi","Vrezen","Kan klankcomponent zijn, zoals in 喂."],
  ["相","xiāng / xiàng","Elkaar, uiterlijk","Klankcomponent in 想; de moderne toon kan veranderen."],
  ["与與","yǔ","Met, en, geven","与 is de vereenvoudigde vorm van 與; de rol als component hangt van het karakter af."],
  ["射","shè","Schieten","Kan klankcomponent zijn, zoals in 谢."],
  ["亲親","qīn","Nabij, verwant","亲 is de vereenvoudigde vorm van 親; bij grafische overeenkomst is de historische rol niet altijd dezelfde."],
  ["自","zì","Zelf","Historisch een afbeelding van een neus; modern betekent het zelf."],
  ["彐彑","","Haakvorm","Traditionele radicalen- en vormvarianten. Niet elk voorkomen heeft dezelfde oorsprong; geen vaste betekenis als losse moderne component."],
  ["冉","rǎn","Geleidelijk","Historische klankcomponent in enkele tekens; geen algemene betekenissleutel."],
  ["具","jù","Voorwerp, bezitten","Klankcomponent in 惧 en een vormdeel in andere tekens."],
  ["首","shǒu","Hoofd","Historisch een hoofd; kan betekenis of klank bijdragen, afhankelijk van het karakter."],
  ["故","gù","Reden, oud","Zelfstandig teken; als onderdeel kan de functie veranderen."],
  ["阿","ā / ē","Voorvoegsel, historisch klankdeel","In moderne namen en aanspreekvormen vaak ā; kan ook klankcomponent zijn."],
  ["⺈","","Bovenste haakvorm","Een grafische component, vaak mesachtige bovenvorm. Niet in elk karakter dezelfde historische bron."],
  ["邦","bāng","Staat, land","Klankcomponent in 帮."],
  ["另","lìng","Ander","Zelfstandig karakter; onderdeel van 别 in de moderne grafische vorm."],
  ["昔","xī","Vroeger","Klankcomponent in 借 en 错, met veranderde moderne uitspraak."],
  ["司","sī","Beheren","Klankcomponent in 词, 饲 en 伺."],
  ["旦","dàn","Dageraad","De vorm bevat 日 boven een horizontale streep. Ook klankcomponent in 但."],
  ["失","shī","Verliezen","Klankcomponent in 铁 en 跌, met veranderde moderne uitspraak."],
  ["董","dǒng","Beheren, achternaam","Klankcomponent in 懂."],
  ["官","guān","Ambtenaar","Klankcomponent in 管."],
  ["斥","chì","Afwijzen","Klankcomponent in 拆, met afwijkende moderne uitspraak."],
  ["乂","yì","Kruisvorm","Historisch teken; de betekenis verschilt van de functie als grafische component."],
  ["化","huà","Veranderen","Kan betekenis of klank bijdragen, bijvoorbeeld in 花."],
  ["井","jǐng","Waterput","Kan als klankcomponent optreden; de vierkante lijnen zijn herkenbaar."],
  ["酉","yǒu","Wijnvat, tiende aardse tak","Radicaal dat vaak met alcohol of fermentatie samenhangt, zoals 酒."],
  ["尤","yóu","Vooral, bijzonder","Klankcomponent in 优 en 忧."],
  ["非","fēi","Niet, onjuist","Klankcomponent in 排, 悲 en 菲."],
  ["台臺","tái","Platform","台 kan meerdere historische tekens vertegenwoordigen; klankcomponent in 抬 en 治."],
  ["式","shì","Vorm, model","Klankcomponent in 试."],
  ["库庫","kù","Opslagplaats","Zelfstandig teken; als onderdeel van een samengesteld teken kan de functie verschillen."],
  ["监監","jiān / jiàn","Toezicht houden","Klankcomponent in 蓝 en 篮; de uitspraak is historisch verwant."],
  ["求","qiú","Zoeken, verzoeken","Klankcomponent in 球."],
  ["禸","róu","Dierenspoor (radicalennaam)","Historische component, niet automatisch een dierenspoor in elk karakter."],
  ["娄婁","lóu","Historisch klankdeel","Klankcomponent in 楼 en 数; moderne uitspraak kan afwijken."],
  ["氏","shì","Clan, familienaam","Historisch teken; klankcomponent in sommige karakters."],
  ["斿","yóu","Wimpel, historisch klankdeel","Historische component in onder meer 游."],
  ["曼","màn","Lang, uitgestrekt","Klankcomponent in 慢."],
  ["仌","bīng","IJs","Historische schrijfvorm die met ijs samenhangt, verwant aan 冫."],
  ["爻","yáo","Lijn van een trigram","Historisch teken; gekruiste streken die ook in andere karakters voorkomen."],
  ["舍","shè / shě","Verblijfplaats, opgeven","Klankcomponent in 舒."],
  ["予","yǔ","Geven","Klankcomponent in 预."],
  ["肰","rán","Historische component","Komt voor in 然; de historische rol moet in samenhang met het hele karakter worden gelezen."],
  ["冬","dōng","Winter","Klankcomponent in 终."],
  ["易","yì","Veranderen, gemakkelijk","Klankcomponent in 踢 en 锡 met afwijkende moderne uitspraak."],
  ["兆","zhào","Voorteken, biljoen","Klankcomponent in 跳, 桃 en 挑."],
  ["卌","xì","Veertig","Oud getalteken; als component niet automatisch de getalswaarde."],
  ["舛","chuǎn","Tegenovergestelde voetvormen","Historisch een paar voeten in tegengestelde richting; bijvoorbeeld in 舞."],
  ["⺀","","Twee korte streken","Grafisch vormdeel. Geen vaste betekenis of zelfstandige uitspraak in alle karakters."],
  ["布","bù","Doek, verspreiden","Zelfstandig teken; kan als klank- of vormdeel voorkomen."],
  ["肓","huāng","Lichaamsdeel (historisch)","Historische anatomische term."],
  ["夭","yāo","Jong sterven, gebogen vorm","Historisch teken; in samenstellingen kan de rol verschillen."],
  ["彦彥","yàn","Begaafd persoon","Klankcomponent in 颜."],
  ["约約","yuē / yāo","Afspreken, ongeveer","Vereenvoudigde en traditionele vorm; als onderdeel verschilt de rol per teken."],
  ["永","yǒng","Eeuwig","Klankcomponent in 泳."],
  ["取","qǔ","Nemen","Historisch een hand en oor; kan klankcomponent zijn, zoals in 娶."],
  ["艹卄","cǎo (卄: niàn)","Gras, planten","Bovenvorm van 艸 (radicaal 140); vaak planten of plantaardige producten, zoals 花 en 茶. 卄 is als zelfstandig teken niàn (twintig); als bovenvorm is het een grafische variant van 艹."],
  ["刂刀","dāo","Mes","刂 is de rechtervorm van 刀 (radicaal 18); vaak snijden of verdelen, zoals 切, 分, 别 en 刻. In 到 is 刀 juist de klankcomponent (dāo → dào) en geeft 至 de betekenis."],
  ["门門","mén","Deur, poort","Radicaal 169. Vaak toegang of iets binnen een omsluiting, zoals 间 en 闭. In 问 en 闻 is 門 de klankcomponent (mén → wèn / wén); de betekenis komt daar van 口 en 耳."],
  ["羊⺶⺷⺸","yáng","Schaap, geit","Radicaal 123; ⺶, ⺷ en ⺸ zijn vormvarianten. Klankcomponent in 洋 en 样. In 美, 差 en 着 is de vorm herkenbaar, maar de rol is daar grafisch of omstreden."],
  ["斤","jīn","Bijl (historisch)","Radicaal 69. Historisch een bijl; als zelfstandig woord ook een gewichtseenheid (in modern China een halve kilo). Betekenis hakken in 新 en 断; klankcomponent in 近."],
  ["厂⺁","hǎn","Overhangende rots","Radicaal 27; ⺁ is een vormvariant. Als radicaal een overhang of beschutting, zoals in 原. Als vereenvoudigd teken voor 廠 (fabriek) wordt het chǎng uitgesproken."],
  ["亠","tóu","Bovenste streep met punt","Radicaal 8. Structureel bovendeel, zoals in 六, 交, 京 en 高. Geen vaste betekenis in alle samenstellingen."],
  ["寺","sì","Tempel","Klankcomponent in 诗, 持, 待 en 特; de moderne uitspraak verschilt. Het vereenvoudigde 时 bevat 寸, niet 寺; alleen het traditionele 時 bevat 寺."],
  ["也","yě","Ook","Klankcomponent in 地 en 池. In 他 verving 也 een ouder onderdeel (vroeger 佗); 她 werd in de 20e eeuw ingeburgerd als vrouwelijk voornaamwoord naar het model van 他."],
  ["孝","xiào","Kinderlijke eerbied","Historisch ⺹ (老) boven 子: een kind dat een oudere ondersteunt. Het linkerdeel van 教 lijkt op 孝, maar oudere vormen tonen 爻 boven 子; geen betrouwbare moderne klankaanwijzing."],
  ["彔录","lù","Historisch klankdeel","Klankcomponent in 绿 (綠) en 碌. 录 is de vereenvoudigde vorm van zowel 彔 als 錄 (optekenen); in 绿 gaat het om 彔."],
  ["錄","lù","Optekenen","Traditionele vorm van 录 in de betekenis optekenen. Bevat 金 en 彔; 彔 geeft de klank."],
  ["方","fāng","Richting, vierkant, methode","Radicaal 70. Vaak klankcomponent, zoals in 放, 房, 防 en 访."],
  ["马馬","mǎ","Paard","Radicaal 187. Betekenis in 骑; klank in 妈, 吗 en 码."],
  ["页頁","yè","Hoofd; pagina","Radicaal 181. Historisch een hoofd op een lichaam; als component vaak hoofd of gezicht, zoals 题 en 颜. Zelfstandig ook 'pagina'."],
  ["皿","mǐn","Schaal, vat","Radicaal 108. Vaak bakjes of vaatwerk, zoals 盘 en 盒."],
  ["尸","shī","Lichaam (historisch)","Radicaal 44. Historisch een zittende of liggende mens; vaak lichaam of verblijf, zoals 尾, 居 en 屋. In 层 vooral grafisch."],
  ["身","shēn","Lichaam","Radicaal 158, zoals in 身体. In 射 is de linkervorm historisch een vervormde boog met pijl, geen lichaam."],
  ["气氣","qì","Lucht, damp","Radicaal 84. 氣 is de traditionele vorm. Klank in 汽 (stoom, 汽车), met 氵 als betekeniscomponent."],
  ["廴","yǐn","Lange pas","Radicaal 54. Grafisch omsluitend van linksonder, zoals in 建 en 延."],
  ["皮","pí","Huid","Radicaal 107. Klankcomponent in 被, 破, 波 en 披."],
  ["豆","dòu","Boon; offervat (historisch)","Radicaal 151. Historisch een vat op een voet. Klankcomponent in 短 en het traditionele 頭 (头)."],
  ["舟","zhōu","Boot","Radicaal 137. Vaak schepen, zoals 船 en 航."],
  ["聿⺺⺻","yù","Hand met penseel","Radicaal 129; ⺺ en ⺻ zijn vormvarianten. In 建 en in de traditionele vormen 書 (书) en 筆 (笔)."],
  ["里","lǐ","Dorp; afstandsmaat; binnen","Radicaal 166. Klankcomponent in 理, 哩 en 鲤."],
  ["长長","cháng / zhǎng","Lang / groeien","Radicaal 168. Klankcomponent in 张, 帐 en 涨."],
  ["牙","yá","Tand","Radicaal 92. Klankcomponent in 呀, 芽 en 雅. In 穿 is 牙 een betekenisdeel volgens de traditionele analyse, samen met 穴 (opening)."],
  ["歹","dǎi","Overblijfsel, dood","Radicaal 78. Vaak dood of verval, zoals 死. In 列 vooral grafisch."],
  ["风風","fēng","Wind","Radicaal 182. Betekenis in 飘; klank in 疯 en 枫."],
  ["羽","yǔ","Veer","Radicaal 124. Vaak vleugels of veren, zoals 翻 en 扇. Het vereenvoudigde 习 is een overblijfsel van 羽 uit 習."],
  ["丆","","Bovenhoek","Grafisch bovendeel van 石, 而 en 面. Geen eigen historische eenheid."],
  ["𠂇","zuǒ","Linkerhand (historisch)","Basis van 左. In 右 en 有 gaat dezelfde vorm historisch terug op 又; in 布 is hij een vervorming van 父 (klankdeel)."],
  ["𠬝","fú","Onderwerpen (historisch)","Geknielde persoon met een hand erboven. Rechterdeel van 服 en van het traditionele 報 (报)."],
  ["𣥂","","Gespiegelde voet","Ondervorm van 步: een omgekeerde 止. Twee voeten na elkaar betekent stappen."],
  ["𧘇","","Onderhelft van 衣","Ondervorm in 表, 袁 en 衰."],
  ["𤴓","","Variant van 正","Ondervorm in 是 en 定; gaat daar historisch terug op 正."],
  ["龶","","Bovenvorm","Bovenaan 青, 表, 素 en 毒. In 青 gaat hij terug op 生; elders kan de herkomst verschillen."],
  ["䒑","","Bovenvorm","Bovenaan 前, 首 en 兰. Geen vaste betekenis."],
  ["𡗗","","Gedeelde kop","Bovenaan 春, 奏 en 泰; gedeelde vorm in karakters van verschillende herkomst."],
  ["龷","","Bovenvorm","Bovenaan 共 en 黄. Geen vaste betekenis."],
  ["𦣻","","Hoofd (historisch)","Bovenaan 夏; verwant aan 首 en 頁."],
  ["老⺹耂","lǎo","Oud","Verkorte vormen ⺹ en 耂 van 老, bijvoorbeeld in 考 en 孝, met per karakter een eigen historische ontwikkeling."],
  ["肉","ròu","Vlees, lichaamsdeel","Radicaal 130. In veel lichaamskarakters ziet de component eruit als 月, bijvoorbeeld in 腿."],
  ["艸","cǎo","Gras","Radicaal 140. De gebruikelijke bovenvorm is 艹."],
  ["辵","chuò","Gaan, bewegen","Radicaal 162. De veelgebruikte vorm is 辶."],
  ["邑","yì","Nederzetting","Radicaal 163. Rechts in een karakter verschijnt het vaak als 阝."],
  ["阜","fù","Heuvel","Radicaal 170. Links in een karakter verschijnt het vaak als 阝."],
  ["龸","","Bovenvorm van 尚","Bovenaan 尚, 常, 堂 en 党. In 常 en 堂 geeft 尚 de klank."],
  ["𠀎","","Middendeel van 寒 en 塞","Grafisch middendeel van 寒, 塞, 赛 en 寨, en onderdeel van 襄. Via 襄 (xiāng) zit het ook in 嚷, 壤, 攘 en 镶, waar 襄 de klank geeft. Volgens een historische interpretatie gaat de vorm in 寒 terug op een mens tussen stro onder een dak; in andere karakters is de herkomst anders."],
  ["𠃓","als 昜: yáng","Vereenvoudigde vorm van 昜","Vereenvoudigde vorm van 昜 (yáng). Klankcomponent in 汤, 场, 肠, 畅, 扬 en 杨, allemaal met -ang. Via 汤 ook in 烫 en 荡."],
  ["𦉫","","Kader met twee streken","Puur grafische vorm die 皿, 而 en 冊 gemeen hebben, telkens met een andere herkomst: in 皿 een schaal, in 而 een baard, in 冊 samengebonden bamboestrookjes. Komt zo terug in 盘, 盒 en 益 (via 皿) en in 需, 耐 en 端 (via 而)."],
  ["𡰯","als 㕞: shuā","Ingekorte klankcomponent","尸 boven 巾. Ingekorte vorm van 㕞 (shuā), die de klank geeft in 刷 (shuā, borstelen) en daarmee ook in 涮 (shuàn)."],
  ["𡕒","","Gedeelde vorm van 牙 en 旡","Grafische vorm die 牙 en 旡 gemeen hebben, zonder gedeelde herkomst. Via 牙 (tand) in 呀, 芽, 雅, 穿 en 讶; via 旡 (een mens die het hoofd afwendt) in 既, 概, 慨 en 溉."],
  ["𠮦","","Bovendeel van 总","丷 boven 口. Vereenvoudigd restant van 悤 (cōng), de klankcomponent in de traditionele vormen 總 (总) en 聰 (聪)."],
  ["龴","","Kleine haakvorm","Grafische haak met punt, zonder eigen betekenis. Zit in drie belangrijke klankfamilies: 予 (yǔ) in 预, 序 en 野; 甬 (yǒng) in 勇, 通, 痛 en 桶; en de vereenvoudigde rechterkant van 经, 轻, 颈, 径 en 劲 (traditioneel 巠, jīng). Ook in 令 en 矛."],
  ["𨈑","","Zesstreekse vorm van 身","Historische grafische variant van 身 met zes pennentrekken. In de visuele opsplitsing van de moderne 身 ontbreekt hier nog de laatste schuine streek 丿. Geen afzonderlijke betekenissleutel in deze opsplitsing."],
  ["丿","piě","Schuine streek naar links","Een van de basispennentrekken. Wordt van boven naar linksonder geschreven. Als los vormdeel heeft deze streek hier geen zelfstandige betekenis."]
] as string[][]) {
  for (const form of forms) componentNotes.set(form,{reading,title,explanation});
}
const kangxiNumbers: Record<string, number> = {"一":1,"二":7,"亠":8,"人":9,"亻":9,"儿":10,"八":12,"冂":13,"⺆":13,"冖":14,"冫":15,"仌":15,"凵":17,"刀":18,"刂":18,"力":19,"勹":20,"匕":21,"匚":22,"十":24,"卜":25,"⺊":25,"厂":27,"⺁":27,"厶":28,"又":29,"口":30,"囗":31,"土":32,"士":33,"夂":34,"夕":36,"大":37,"女":38,"子":39,"宀":40,"寸":41,"小":42,"尸":44,"山":46,"工":48,"己":49,"巾":50,"广":53,"廴":54,"弓":57,"彐":58,"彑":58,"彡":59,"彳":60,"心":61,"忄":61,"⺗":61,"戈":62,"戶":63,"户":63,"手":64,"扌":64,"龵":64,"攴":66,"攵":66,"⺙":66,"文":67,"斤":69,"方":70,"日":72,"月":74,"木":75,"欠":76,"止":77,"歹":78,"殳":79,"毋":80,"母":80,"氏":83,"气":84,"氣":84,"水":85,"氵":85,"氺":85,"火":86,"灬":86,"爪":87,"爫":87,"⺤":87,"父":88,"爻":89,"牙":92,"牛":93,"牜":93,"⺧":93,"犬":94,"犭":94,"玉":96,"生":100,"田":102,"疋":103,"疒":104,"白":106,"皮":107,"皿":108,"目":109,"矢":111,"石":112,"示":113,"礻":113,"禸":114,"禾":115,"穴":116,"立":117,"竹":118,"⺮":118,"米":119,"糸":120,"纟":120,"糹":120,"羊":123,"⺶":123,"⺷":123,"⺸":123,"羽":124,"老":125,"⺹":125,"耂":125,"耳":128,"聿":129,"⺺":129,"⺻":129,"肉":130,"自":132,"至":133,"舌":135,"舛":136,"舟":137,"艮":138,"艸":140,"艹":140,"卄":140,"虫":142,"衣":145,"衤":145,"襾":146,"覀":146,"見":147,"见":147,"言":149,"讠":149,"訁":149,"豆":151,"豕":152,"貝":154,"贝":154,"走":156,"足":157,"⻊":157,"身":158,"車":159,"车":159,"辵":162,"辶":162,"邑":163,"酉":164,"里":166,"金":167,"钅":167,"釒":167,"長":168,"长":168,"門":169,"门":169,"阜":170,"隹":172,"雨":173,"青":174,"非":175,"音":180,"頁":181,"页":181,"風":182,"风":182,"食":184,"饣":184,"飠":184,"首":185,"馬":187,"马":187,"魚":195,"鱼":195,"鳥":196,"鸟":196,"黑":203};
function ComponentExplanation({character, definition}: {character:string; definition?:Word}) {
  const note = componentNotes.get(character);
  return <div style={{display:"grid",gap:5,lineHeight:1.55,fontSize:14,overflowWrap:"anywhere"}}>
    {character.codePointAt(0)! >= 0x20000 || character==="龴" ? <small>Unicode U+{character.codePointAt(0)!.toString(16).toUpperCase()}</small> : null}
    {character==="阝" ? <small>Radicaal 170 (links) · 163 (rechts)</small> : character==="月" ? <small>Radicaal 74 · 130 bij lichaamsdelen (肉)</small> : character==="王" ? <small>Radicaal 96 indien jadecomponent (玉)</small> : kangxiNumbers[character] ? <small>Kangxi-radicaal {kangxiNumbers[character]}</small> : null}
    {note ? <><strong>{note.title}</strong>{note.reading && <small>{note.reading}</small>}<span>{note.explanation}</span></> : definition ? <><strong>{definition.meaningNl}</strong><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><span>Dit is ook een zelfstandig karakter. De betekenis als onderdeel van een ander karakter kan verschillen; een klank- of betekenisfunctie is niet automatisch gegeven.</span></> : <span>Voor deze component is nog geen betrouwbare afzonderlijke uitleg beschikbaar. De onderstaande verwante karakters tonen waar de vorm voorkomt; de functie kan per karakter verschillen.</span>}
  </div>;
}

const han = (s: string) => /^[\u2e80-\u2eff\u3400-\u9fff\u{20000}-\u{2ffff}]$/u.test(s);
const glyphs = (s: string) => [...new Set([...s].filter(han))];
// Stop at common standalone components instead of exposing arbitrary stroke shapes.
const atomic = new Set([..."女子口囗人亻水氵火灬木土士日月山田目耳手扌心忄言讠足辶艹宀冫亠刂刀力儿又寸大小工弓巾广门門马馬鱼魚鸟鳥虫米禾竹贝貝金钅雨石王玉车車牛牜羊犭犬衣衤示礻糸纟食饣阝彳攵夂夕父母文方斤气气白黑赤青立止正一二三十川中"]);
export function visualParts(character: string, data: Record<string,string> = components): string[] {
  const value = data[character] || "";
  if (atomic.has(character) && !isStructured(value)) return [];
  return componentLeaves(value).filter(c => c !== character);
}
export function inExplorerScope(word: Word, levels: HskLevel[]) {
  return !word.custom && levels.includes(word.level);
}
type View = { kind: "library" } | { kind: "word"; word: Word } | { kind: "character"; character: string };
type Index = { wordsByCharacter: Map<string, Word[]>; charactersByPart: Map<string, string[]> };
function buildIndex(words: Word[], levels: HskLevel[], data: Record<string,string>): Index {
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
    const seen = new Set([c]);
    const queue = visualParts(c,data);
    while (queue.length) {
      const part = queue.pop()!;
      if (seen.has(part)) continue;
      seen.add(part);
      const row = charactersByPart.get(part);
      if (row) row.push(c);
      else charactersByPart.set(part, [c]);
      queue.push(...visualParts(part,data));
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
  const [personal,setPersonal] = useState<PersonalComponents|null>(null);
  const [importing,setImporting] = useState(false);
  const [importMessage,setImportMessage] = useState("");
  const importAbort = useRef<AbortController|null>(null);
  useEffect(()=>{
    let active = true;
    void readPersonalComponents().then(data=>{if(active && data) setPersonal(data);});
    return ()=>{active=false;importAbort.current?.abort();};
  },[]);
  const componentData = personal?.components ?? components;
  async function importComponents() {
    if (importAbort.current) return;
    const controller = new AbortController();
    importAbort.current = controller;
    setImporting(true);
    setImportMessage("");
    try {
      const data = await downloadPersonalComponents(components,controller.signal);
      if (controller.signal.aborted) return;
      setPersonal(data);
      try {
        await savePersonalComponents(data);
        if (!controller.signal.aborted) setImportMessage("Componentendata lokaal opgeslagen.");
      } catch {
        if (!controller.signal.aborted) setImportMessage("Data geladen, maar offline opslag is niet beschikbaar.");
      }
    } catch (error) {
      if (!controller.signal.aborted) setImportMessage(error instanceof Error ? error.message : "Download mislukt.");
    } finally {
      importAbort.current = null;
      if (!controller.signal.aborted) setImporting(false);
    }
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const view = history[history.length - 1];
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  const index = useMemo(() => buildIndex(words,levels,componentData),[words,levels,scriptMode,componentData]);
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
  const partTile = (c: string, occurrence = 0) => <button key={c+":"+occurrence} type="button" className="explorer-tile" onClick={()=>openCharacter(c)}><span className={charClass} lang={scriptMode==="traditional"?"zh-Hant":"zh-Hans"}>{c}</span><small>{countText(linkedCount(index,c))}</small></button>;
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
  const roles = character ? personal?.etymology[character] : undefined;
  const ids = character ? componentData[character] || "" : "";
  const source = character ? personal?.sources[character] : undefined;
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
        {(!personal || view.kind==="library") && <section className="explorer-section">
          <div className="explorer-section-heading"><h3>Componentendata</h3></div>
          <p className="explorer-note">{personal ? Object.keys(personal.components).length.toLocaleString("nl-BE")+" karakterontledingen lokaal beschikbaar." : "Installeer de uitgebreidere IDS-databank eenmalig op dit toestel, met behoud van herhaalde componenten."}</p>
          <button type="button" className="explorer-cross-button" disabled={importing} onClick={()=>void importComponents()}>{importing ? "Bronbestanden laden…" : personal ? "Databank bijwerken" : "IDS-databank installeren"}</button>
          {importMessage && <p className="explorer-note" role="status">{importMessage}</p>}
          <p className="explorer-note">Rechtstreeks van <a href="https://github.com/cjkvi/cjkvi-ids" target="_blank" rel="noreferrer">cjkvi-ids</a> en <a href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noreferrer">Make Me a Hanzi</a>. Data blijft op dit toestel.</p>
        </section>}
        {view.kind==="library" && <>
          <div className="explorer-section-heading"><h3>Mijn componenten</h3><small>{library.length}</small></div>
          <input className="explorer-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Zoek component" placeholder="Zoek component, bv. 女"/>
          {library.length ? <div className="explorer-grid">{library.map(item=>partTile(item.c))}</div> : <p className="explorer-empty">Geen componenten gevonden binnen de geselecteerde HSK-niveaus.</p>}
        </>}
        {view.kind==="word" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi"><ColoredHanzi word={view.word}/></div><TonePinyin hanzi={view.word.hanzi} pinyin={view.word.pinyin}/><strong>{view.word.meaningNl}</strong><button type="button" className="explorer-cross-button" onClick={()=>onSound(view.word)}>{soundIcon}Klankverkenner</button></div>
          {glyphs(displayWordHanzi(view.word)).map(c=><section key={c} className="explorer-section">
            <button type="button" className="explorer-character-heading" onClick={()=>openCharacter(c)}><span className={charClass}>{c}</span><span><b>Zelfde karakter</b><small>{countText(index.wordsByCharacter.get(c)?.length||0)}</small></span><ArrowIcon/></button>
            {visualParts(c,componentData).length>0 ? <><div className="explorer-section-heading"><h3>Componenten</h3></div><div className="explorer-grid">{visualParts(c,componentData).map(partTile)}</div></> : <p className="explorer-empty">Geen verdere bruikbare opsplitsing.</p>}
          </section>)}
        </>}
        {view.kind==="character" && <>
          <div className="explorer-focus"><div className="explorer-focus-hanzi">{definition ? <ColoredHanzi word={definition}/> : character}</div>{definition && <><TonePinyin hanzi={definition.hanzi} pinyin={definition.pinyin}/><strong>{definition.meaningNl}</strong></>}<small>{countText(linkedCount(index,character))} met dit teken of deze component</small><button type="button" className="explorer-cross-button" onClick={()=>onSound(null,character)}>{soundIcon}Klankverkenner</button></div>
          <section className="explorer-section"><div className="explorer-section-heading"><h3>Uitleg component</h3></div><ComponentExplanation character={character} definition={definition || words.find(w=>!w.custom && (w.hanzi===character || displayWordHanzi(w)===character))}/>{exact.length>0 && <><div className="explorer-section-heading" style={{marginTop:16}}><h3>Zelfde karakter</h3><small>{exact.length}</small></div>{levelGroups(exact,character)}</>}</section>
          {visualParts(character,componentData).length>0 && <section className="explorer-section"><div className="explorer-section-heading"><h3>Componenten</h3></div>
            {isStructured(ids) && <p className="explorer-note">IDS: <span className="explorer-word-hanzi">{ids}</span> · {source==="cjkvi" ? "cjkvi-ids" : source==="makeMeAHanzi" ? "Make Me a Hanzi" : "Bestaande data"}</p>}
            {roles && (roles.semantic || roles.phonetic) && <p className="explorer-note">Historische analyse (Make Me a Hanzi): {roles.semantic && <>betekenisdeel <strong>{roles.semantic}</strong>{roles.phonetic && " · "}</>}{roles.phonetic && <>klankdeel <strong>{roles.phonetic}</strong></>}. De zichtbare vereenvoudigde vorm kan afwijken.</p>}<div className="explorer-grid">{visualParts(character,componentData).map(partTile)}</div></section>}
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
