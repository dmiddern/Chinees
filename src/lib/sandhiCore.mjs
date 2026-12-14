/** Analyze tones without changing source vocabulary or neutral-tone spelling. */
export function analyzeSandhi(hanzi,pinyin,parse,format,neutralReading){
  const tokens=[], units=[]; let cursor=0,group=0,hard=false;
  for(const match of pinyin.matchAll(/[\p{L}\p{M}0-5]+/gu)){
    const gap=pinyin.slice(cursor,match.index);
    if(gap)tokens.push({text:gap,tone:0});
    if(/[,，.!?！？。；;：:、…\n]/u.test(gap))hard=true;
    const parsed=parse(match[0]);
    if(!parsed.length||parsed.map(p=>p.text).join("")!==match[0])return null;
    for(const part of parsed){
      const token={...part,group,breakBefore:hard,base:part.tone,spoken:part.tone};
      hard=false;tokens.push(token);units.push(token);
    }
    cursor=match.index+match[0].length;group++;
  }
  if(cursor<pinyin.length)tokens.push({text:pinyin.slice(cursor),tone:0});
  const chars=[...hanzi].filter(c=>/[\u3400-\u9fff]/u.test(c));
  let index=0;
  for(const u of units){
    u.char=chars[index++];
    if(u.spelling!=="er"&&u.spelling.endsWith("r")&&/[儿兒]/u.test(chars[index]||""))index++;
  }
  if(!units.length||index!==chars.length||units.some(u=>!u.char))return null;
  let unknownNeutral=false,complex=false;
  for(let i=0;i<units.length;i++){
    const u=units[i];
    if(u.char==="一"&&u.spelling==="yi")u.base=1;
    else if(u.char==="不"&&u.spelling==="bu")u.base=4;
    else if(u.tone===5){
      const prev=units[i-1];
      const recovered=prev&&prev.char===u.char&&prev.spelling===u.spelling&&!u.breakBefore&&prev.base<5?prev.base:neutralReading(u.char,u.spelling);
      if(recovered>=1&&recovered<=4)u.base=recovered;
      else if(!"的地得了吗呢吧啊呀嘛么麼着著过過们們罢罷啦喽囉".includes(u.char))unknownNeutral=true;
    }
  }
  for(let i=0;i<units.length;i++){
    const u=units[i],next=units[i+1],prev=units[i-1];
    if(u.tone===5)continue; // Preserve attested neutral pronunciation.
    if(u.char==="不"&&u.spelling==="bu"){
      u.spoken=next&&!next.breakBefore&&(next.tone===4||(next.tone===5&&next.base===4))?2:4;
    }
    if(u.char==="一"&&u.spelling==="yi"){
      if(!next||next.breakBefore||prev?.char==="第"||prev?.char==="十"&&!("百千万亿萬億".includes(next.char))||
          (u.tone===1&&"一二三四五六七八九零〇月日号號".includes(next.char)))u.spoken=1;
      else if(next.tone===5&&next.base===5)u.spoken=u.tone;
      else u.spoken=(next.tone===4||next.tone===5&&next.base===4)?2:4;
    }
  }
  // Apply unambiguous third-tone pairs; longer runs depend on prosodic grouping.
  for(let i=0;i<units.length;){
    if(units[i].spoken!==3){i++;continue}
    let end=i+1;while(end<units.length&&!units[end].breakBefore&&units[end].spoken===3)end++;
    if(end-i===2)units[i].spoken=2;
    else if(end-i>2){
      complex=true;
      for(let k=i;k<end-1;k++)if(units[k].group===units[k+1].group)units[k].spoken=2;
      // Use a common contiguous reading if no lexical grouping is available.
      if(new Set(units.slice(i,end).map(u=>u.group)).size===end-i)for(let k=i;k<end-1;k++)units[k].spoken=2;
      else if(units[end-2].spoken===3)units[end-2].spoken=2;
    }
    i=end;
  }
  const parts=mode=>tokens.map(t=>t.tone===0?{text:t.text,tone:0,changed:false}:{text:format(t.text,t.spelling,t[mode]),tone:t[mode],changed:t.base!==t.spoken});
  const baseParts=parts("base"),spokenParts=parts("spoken");
  return {base:baseParts.map(x=>x.text).join(""),spoken:spokenParts.map(x=>x.text).join(""),baseParts,spokenParts,changed:units.some(u=>u.base!==u.spoken),neutral:units.some(u=>u.base!==5&&u.spoken===5),complex,unknownNeutral};
}
