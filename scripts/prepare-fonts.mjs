import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, basename, resolve, relative, extname } from "node:path";

const fonts = [
  ["default", "Noto Serif SC", "@fontsource/noto-serif-sc", "400.css"],
  ["sans", "Noto Sans SC", "@fontsource/noto-sans-sc", "400.css"],
  ["kai", "Ma Shan Zheng", "@fontsource/ma-shan-zheng", "400.css"],
  ["xiaowei", "ZCOOL XiaoWei", "@fontsource/zcool-xiaowei", "400.css"],
  ["kuaile", "ZCOOL KuaiLe", "@fontsource/zcool-kuaile", "400.css"],
  ["qingke", "ZCOOL QingKe HuangYou", "@fontsource/zcool-qingke-huangyou", "400.css"],
  ["longcang", "Long Cang", "@fontsource/long-cang", "400.css"],
  ["liujian", "Liu Jian Mao Cao", "@fontsource/liu-jian-mao-cao", "400.css"],
  ["wenkai", "LXGW WenKai GB", "lxgw-wenkai-gb-web", "lxgwwenkaigb-regular/result.css"],
  ["fangsong", "Zhuque Fangsong", "@free-fonts/zhuque-fangsong", ""],
  ["yozai", "Yozai", "@chinese-fonts/yozai", ""],
  ["zhimang", "Zhi Mang Xing", "@fontsource/zhi-mang-xing@5.3.0", "400.css"],
];
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const result = await Promise.all(entries.map(e => e.isDirectory() ? walk(join(dir,e.name)) : join(dir,e.name)));
  return result.flat();
}
const root = resolve("public/fonts");
await mkdir(root,{recursive:true});
for (const [id,family,pkg,preferred] of fonts) {
  const temp=await mkdtemp(join(tmpdir(),"chinees-font-"));
  try {
    const out=JSON.parse(execFileSync("npm",["pack",pkg,"--ignore-scripts","--json","--pack-destination",temp],{encoding:"utf8",maxBuffer:32*1024*1024}))[0];
    execFileSync("tar",["-xzf",join(temp,out.filename),"-C",temp]);
    const packageRoot=join(temp,"package");
    const paths=await walk(packageRoot);
    const candidates=preferred ? [join(packageRoot,preferred)] : paths.filter(p=>p.endsWith(".css")&&!p.endsWith(".min.css")).sort((a,b)=>{
      const score=p=> (/regular|normal|400/i.test(p)?10:0) + (/results?\.css$/.test(p)?5:0) - (/bold|light|medium|thin|italic|500|600|700/i.test(p)?20:0);
      return score(b)-score(a);
    });
    let selected,css;
    for (const candidate of candidates) {
      try {
        const content=await readFile(candidate,"utf8");
        if (/@font-face\s*\{/i.test(content)&&/url\(/i.test(content)) { selected=candidate; css=content; break; }
      } catch {}
    }
    if (!selected) throw Error("No usable @font-face CSS");
    const dest=join(root,id);
    await mkdir(dest,{recursive:true});
    const replacements=new Map();
    for (const match of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const url=match[2].trim();
      if (url.startsWith("data:")) continue;
      if (/^(https?:|\/\/|\/)/i.test(url)) throw Error("Unexpected external font URL: "+url);
      const asset=resolve(dirname(selected),url.split(/[?#]/)[0]);
      if (!asset.startsWith(packageRoot+"/")) throw Error("Invalid font asset");
      const target=relative(packageRoot,asset).replaceAll("\\","/");
      const targetPath=join(dest,target);
      await mkdir(dirname(targetPath),{recursive:true});
      await copyFile(asset,targetPath);
      replacements.set(match[0],`url("./${target}")`);
    }
    for (const [before,after] of replacements) css=css.replaceAll(before,after);
    css=css.replace(/font-family\s*:\s*[^;]+;/gi,`font-family: "${family}";`);
    css=css.replace(/font-display\s*:\s*[^;]+;/gi,"font-display: swap;");
    await writeFile(join(dest,"font.css"),css);
    const licenses=paths.filter(p=>/^(license|ofl|copying)(\.|$)/i.test(basename(p)));
    for (const [i,license] of licenses.entries()) await copyFile(license,join(dest,`LICENSE-${i}-${basename(license)}`));
    console.log(`FONT READY ${id}: ${out.name}@${out.version}, ${replacements.size} assets, ${relative(packageRoot,selected)}`);
  } finally { await rm(temp,{recursive:true,force:true}); }
}

/* Standalone, unmodified fonts. Use immutable upstream commits and copy the
   corresponding license notices alongside the served assets. */
const standalone = [
  { id: "jason1", family: "Jason Handwriting 1", url: "https://raw.githubusercontent.com/jasonhandwriting/JasonHandwriting/e488583c07077850aa4a2a6280baa20374cccde2/JasonHandwriting1.ttf", size: 8921060, gitBlob: "da8ebc797131f8b1f528ab9d241041fcfbffd8b8" },
  { id: "jason8", family: "Jason Handwriting 8", url: "https://raw.githubusercontent.com/jasonhandwriting/JasonHandwriting/e488583c07077850aa4a2a6280baa20374cccde2/JasonHandwriting8.ttf", size: 8030664, gitBlob: "c7f4a3ed73cc3a498d2a897108212be03e19e1c8" },
  { id: "seal", family: "JFZSKSealScript", url: "https://raw.githubusercontent.com/SuperMate-Ai/JFZSKSealScript/a12bf04c0413da28e46cba3d16184ac91ad1bc96/fonts/JFZSKSealScript_V2.5.ttf", size: 1892668, gitBlob: "ed88bdbcebbc8fa24af5b88d55c80e4130d5afe1" },
  { id: "lishu", family: "Alimama DaoLiTi", url: "https://raw.githubusercontent.com/eternity6666/FontCollect/a0114fa29de7a21da353a1fcb4b5e16c7ae6610f/AlimamaDaoLiTi.ttf", size: 5159736, gitBlob: "c09e0842b03be1dfae31fd0e5304c2ffe46568fd" }
];
const { createHash } = await import("node:crypto");
for (const font of standalone) {
  const dest = join(root, font.id);
  await mkdir(dest, {recursive:true});
  const response = await fetch(font.url, {signal: AbortSignal.timeout(60000)});
  if (!response.ok) throw Error("Font download failed: "+font.id+" "+response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  if (bytes.length !== font.size || hash !== font.gitBlob || bytes.readUInt32BE(0) !== 0x00010000) throw Error("Unexpected font bytes: "+font.id);
  await writeFile(join(dest,"regular.ttf"),bytes);
  await writeFile(join(dest,"font.css"),'@font-face { font-family: "'+font.family+'"; src: url("./regular.ttf") format("truetype"); font-style: normal; font-weight: 400; font-display: swap; }');
  console.log("FONT READY "+font.id+": "+bytes.length+" bytes, verified Git blob");
}

/* Unmodified pen handwriting TTFs from pinned packages. The original authors
   allow free use, with no modification or direct resale. Keep attribution and
   the source license statements with each locally served webfont. */
const penFonts = [
  { id: "ramega", family: "Ramega ZhangQingpingYingbiXingshu", pkg: "@fontpkg/ramega-zhang-qingping-yingbi-xingshu@1.1.0", file: "瑞美加张清平行楷.ttf", size: 10549396, sha256: "df9bdf0601e69eaa2c875fee0d0f1896f69255a22ef2f5f7c15752cfece6aa24" },
  { id: "shangqian", family: "PING FANG SHAGN SHANG QIAN", pkg: "@fontpkg/ping-fang-shagn-shang-qian@1.0.0", file: "PingFangShangShangQianTi-2.ttf", size: 3568444, sha256: "8b2cf9d3b620dc2a65df85df8b6b361ed6d24d6ce082f3d4d37b72b8283bfb77" },
];
for (const font of penFonts) {
  const temp = await mkdtemp(join(tmpdir(), "chinees-pen-font-"));
  try {
    const out = JSON.parse(execFileSync("npm", ["pack", font.pkg, "--ignore-scripts", "--json", "--pack-destination", temp], { encoding: "utf8", maxBuffer: 8*1024*1024 }))[0];
    const bytes = execFileSync("tar", ["-xOzf", join(temp, out.filename), "package/"+font.file], { maxBuffer: 20*1024*1024 });
    if (bytes.length !== font.size || bytes.readUInt32BE(0) !== 0x00010000 || createHash("sha256").update(bytes).digest("hex") !== font.sha256) throw Error("Unexpected font bytes: "+font.id);
    const dest = join(root, font.id);
    await mkdir(dest, { recursive:true });
    await writeFile(join(dest, "regular.ttf"), bytes);
    await writeFile(join(dest, "font.css"), '@font-face { font-family: "'+font.family+'"; src: url("./regular.ttf") format("truetype"); font-style: normal; font-weight: 400; font-display: swap; }');
    console.log("FONT READY "+font.id+": "+bytes.length+" bytes, verified SHA256");
  } finally { await rm(temp, { recursive:true, force:true }); }
}

/* CaoShu Simp2Trad, mikhailcai / LXGW. Mirror the documented webfont
   distribution into the app; only accept font-face rules and WOFF2 assets. */
{
  const source = new URL("https://fontsapi.zeoseven.com/107/main/result.css");
  const dest = join(root, "kuangcao");
  await mkdir(dest,{recursive:true});
  const response = await fetch(source, {signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw Error("Kuangcao CSS download: "+response.status);
  const css = await response.text();
  const rules = css.match(/@font-face\s*\{[^{}]*\}/gi) || [];
  if (!rules.length) throw Error("Kuangcao: no font-face rules");
  const assets = new Map();
  const localRules = rules.map(rule => {
    const urls = [...rule.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)];
    if (!urls.length) throw Error("Kuangcao: missing font source");
    const sources = urls.map(match => {
      const url = new URL(match[2].trim(), response.url || source.href);
      if (url.protocol !== "https:" || !/(^|\.)zeoseven\.com$/i.test(url.hostname) || !/\.woff2$/i.test(url.pathname)) throw Error("Unexpected Kuangcao source: "+url.href);
      if (!assets.has(url.href)) assets.set(url.href, "part-"+assets.size+".woff2");
      return 'url("./'+assets.get(url.href)+'") format("woff2")';
    });
    const unicode = rule.match(/unicode-range\s*:\s*([^;}]+)/i)?.[1]?.trim();
    if (unicode && !/^(?:U\+[0-9A-F?]+(?:-[0-9A-F]+)?\s*,?\s*)+$/i.test(unicode)) throw Error("Invalid unicode range");
    return '@font-face{font-family:"CaoShu Simp2Trad";font-style:normal;font-weight:400;font-display:swap;src:'+sources.join(",")+';'+(unicode?'unicode-range:'+unicode+';':'')+'}';
  });
  const pending = [...assets.entries()];
  if (!pending.length || pending.length>1000) throw Error("Unexpected Kuangcao asset count");
  let total=0;
  for(let i=0;i<pending.length;i+=12) await Promise.all(pending.slice(i,i+12).map(async ([url,name]) => {
    const res=await fetch(url,{signal:AbortSignal.timeout(30000)});
    if(!res.ok) throw Error("Kuangcao font download: "+res.status);
    const bytes=Buffer.from(await res.arrayBuffer());
    if(bytes.length<48||bytes.length>25*1024*1024||bytes.toString("ascii",0,4)!=="wOF2") throw Error("Invalid Kuangcao WOFF2");
    total+=bytes.length;
    await writeFile(join(dest,name),bytes);
  }));
  await writeFile(join(dest,"font.css"),localRules.join("\n"));
  console.log("FONT READY kuangcao: "+assets.size+" WOFF2 assets, "+total+" bytes");
}
