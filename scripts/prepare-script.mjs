import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, cp, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const temp = await mkdtemp(join(tmpdir(),"chinees-opencc-"));
try {
  const pkg=JSON.parse(execFileSync("npm",["pack","opencc-js@1.0.5","--ignore-scripts","--json","--pack-destination",temp],{encoding:"utf8",maxBuffer:16*1024*1024}))[0];
  execFileSync("tar",["-xzf",join(temp,pkg.filename),"-C",temp]);
  const source=join(temp,"package"), dest=resolve("src/generated/opencc");
  await mkdir(dest,{recursive:true});
  await cp(join(source,"dist/esm"),dest,{recursive:true});
  await writeFile(join(dest,"package.json"),'{"type":"module"}');
  await writeFile(join(dest,"full.d.ts"),'export function Converter(options: {from: string; to: string}): (text: string) => string;\n');
  const licenseDir=resolve("public/licenses/opencc-js");
  await mkdir(licenseDir,{recursive:true});
  for(const name of await readdir(source)) if(/^(license|notice|copying)([.\-_]|$)/i.test(name)) await cp(join(source,name),join(licenseDir,name),{recursive:true});
  const OpenCC=await import("../src/generated/opencc/full.js");
  const traditional=OpenCC.Converter({from:"cn",to:"t"}), simplified=OpenCC.Converter({from:"t",to:"cn"});
  if(traditional("学习汉语")!=="學習漢語" || simplified("學習漢語")!=="学习汉语" || traditional("头发")!=="頭髮") throw Error("OpenCC conversion smoke test failed");
  console.log("OPENCC READY: "+pkg.version+", phrase conversion tests passed.");
} finally { await rm(temp,{recursive:true,force:true}); }
