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
