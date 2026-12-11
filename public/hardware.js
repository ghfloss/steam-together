// Conservative model recognition: only compare explicitly recognized parts.
// Scores are coarse relative tiers, not measured FPS or benchmark results.
const cpuRows=[
[1,"i3-2100","i3-2120","fx-4100"],[2,"i5-2400","i5-2500k","i5-3470","i5-3570k","fx-6300"],[3,"i5-4460","i5-4570","i5-4590","i5-6500","i5-6600k","i7-2600k","i7-3770","fx-8350"],[4,"i7-4770","i7-4790","i7-6700k","i5-7400","i5-7500","i5-7600k","ryzen 3 1200","ryzen 3 1300x"],[5,"i7-7700k","i5-8400","i5-9400f","i3-10100","ryzen 5 1400","ryzen 5 1600","ryzen 5 2600","ryzen 7 1700"],[6,"i5-10400f","i5-10400","i7-8700k","i7-9700k","ryzen 5 3600","ryzen 5 3600x","ryzen 7 2700x","ryzen 5 5500"],[7,"i5-11400f","i5-12400f","i5-12400","i7-10700k","ryzen 5 5600","ryzen 5 5600x","ryzen 7 3700x","ryzen 7 5700x"],[8,"i5-12600k","i5-13400f","i7-11700k","ryzen 7 5800x","ryzen 5 7500f","ryzen 5 7600","ryzen 5 7600x","ryzen 9 5900x"],[9,"ryzen 7 5800x3d","ryzen 7 5700x3d","i5-13600k","i5-14600k","i7-12700k","ryzen 7 7700x","ryzen 5 9600x"],[10,"ryzen 7 7800x3d","ryzen 7 9700x","i7-13700k","i7-14700k","i9-13900k","i9-14900k","ryzen 9 7950x"],[11,"ryzen 7 9800x3d","ryzen 9 9950x3d"]];
const gpuRows=[
[1,"gt 730","gt 1030","gtx 650","radeon hd 7750"],[2,"gtx 750 ti","gtx 660","radeon hd 7850","r7 260x"],[3,"gtx 950","gtx 960","gtx 1050","rx 460","rx 560"],[4,"gtx 1050 ti","gtx 970","rx 470","rx 570","gtx 1650"],[5,"gtx 1060","rx 480","rx 580","rx 590","gtx 1650 super"],[6,"gtx 1660","gtx 1660 ti","gtx 1660 super","gtx 1070","rx 5500 xt"],[7,"gtx 1080","rtx 2060","rx 5600 xt","rx 6500 xt","arc a580"],[8,"rtx 2060 super","rtx 2070","rtx 3060","rx 6600","rx 5700 xt","arc a750","arc a770"],[9,"rtx 2070 super","rtx 2080","rtx 3060 ti","rtx 4060","rx 6600 xt","rx 6650 xt","rx 7600"],[10,"rtx 2080 ti","rtx 3070","rtx 3070 ti","rtx 4060 ti","rx 6700 xt","rx 6750 xt","rx 7700 xt"],[11,"rtx 3080","rtx 3080 ti","rtx 4070","rx 6800","rx 6800 xt","rx 7800 xt"],[12,"rtx 3090","rtx 3090 ti","rtx 4070 super","rtx 4070 ti","rx 6900 xt","rx 6950 xt","rx 7900 gre","rtx 5070"],[13,"rtx 4070 ti super","rtx 4080","rtx 4080 super","rx 7900 xt","rx 7900 xtx","rx 9070","rx 9070 xt","rtx 5070 ti"],[14,"rtx 4090","rtx 5080"],[15,"rtx 5090"]];
const entries=rows=>rows.flatMap(([score,...names])=>names.map(name=>({name,score}))).sort((a,b)=>b.name.length-a.name.length);
const cpu=entries(cpuRows),gpu=entries(gpuRows);
export const hardwareOptions={cpu:cpu.map(x=>x.name.toUpperCase()).sort(),gpu:gpu.map(x=>x.name.toUpperCase()).sort()};
const normalize=s=>String(s||"").toLowerCase().replace(/[–—−]/g,"-").replace(/\s+/g," ").trim();
function exact(s,parts){const t=normalize(s);if(/laptop|mobile|notebook|\bmax-q\b/.test(t))return null;return parts.find(x=>new RegExp("(^|[^a-z0-9])"+x.name.replace(/ /g,"\\s+")+"(?=$|[^a-z0-9])").test(t))||null}
function plain(html){const t=document.createElement("template");t.innerHTML=String(html||"").replace(/<br\s*\/?\s*>|<\/li>|<\/p>/gi,"\n");return t.content.textContent||""}
function field(t,labels){return t.split("\n").find(line=>labels.test(line.trim()))||""}
function requirementModels(line,parts){if(!line)return [];const sections=line.split(/\s*(?:\/|\bor\b|\bou\b|\|)\s*/i);const all=sections.map(s=>exact(s,parts));return all.every(Boolean)?all:[]}
function deficits(profile,raw){if(!raw)return [];const t=plain(raw),out=[];
 const ram=field(t,/^(?:memory|mem[oó]ria|ram)\s*:/i).match(/(\d+(?:[.,]\d+)?)\s*(gb|mb)\b/i);
 if(ram){const n=Number(ram[1].replace(",","."))/(ram[2].toLowerCase()==="mb"?1024:1);if(profile.ram<n)out.push("RAM: "+profile.ram+" GB / "+n+" GB")}
 for(const [key,parts,label,regex] of [["cpu",cpu,"Processador",/^(?:processor|processador|cpu)\s*:/i],["gpu",gpu,"Placa de vídeo",/^(?:graphics|video card|placa de v[ií]deo|gr[aá]ficos|gpu)\s*:/i]]){
 const own=exact(profile[key],parts),line=field(t,regex),required=requirementModels(line,parts);
 // Avoid marginal comparisons and unknown alternatives; coarse tiers only.
 if(own&&required.length&&own.score+1<Math.min(...required.map(x=>x.score)))out.push(label+" possivelmente abaixo do exigido");
 }
 const line=field(t,/^(?:graphics|video card|placa de v[ií]deo|gr[aá]ficos|gpu)\s*:/i);const vm=line.match(/(\d+)\s*GB\s*(?:VRAM|video memory|mem[oó]ria de v[ií]deo)/i);
 if(vm&&profile.vram>0&&profile.vram<Number(vm[1])&&!/\bor\b|\bou\b|\//i.test(line))out.push("VRAM: "+profile.vram+" GB / "+vm[1]+" GB");
 return out;
}
export function hardwareWarnings(requirements,profiles,players){if(!requirements)return [];const out=[];for(const p of players){const config=profiles[p.steamid];if(!config)continue;const min=deficits(config,requirements.minimum);const rec=deficits(config,requirements.recommended);if(min.length)out.push({name:p.personaname,level:"minimum",reasons:min});else if(rec.length)out.push({name:p.personaname,level:"recommended",reasons:rec})}return out}
