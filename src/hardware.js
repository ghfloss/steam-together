// Hardware profiles: per-account storage, owner-only writes, opt-in friend sharing.
export class HardwareProfile {
 constructor(ctx){this.ctx=ctx}
 async fetch(req){
  const path=new URL(req.url).pathname;
  if(path==="/get")return Response.json(await this.ctx.storage.get("profile")||null);
  if(path==="/delete"){await this.ctx.storage.delete("profile");return Response.json({ok:true})}
  if(path==="/save"){const p=await req.json();await this.ctx.storage.put("profile",p);return Response.json(p)}
  return new Response(null,{status:404});
 }
}
export async function hardwareRoutes(req,env,owner){
 const reply=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
 if(!owner)return reply({error:"Entre com a Steam."},401);
 if(!env.HARDWARE_PROFILES)return reply({error:"Perfis ainda indisponíveis."},503);
 const u=new URL(req.url),stub=id=>env.HARDWARE_PROFILES.get(env.HARDWARE_PROFILES.idFromName(id));
 const read=async id=>(await stub(id).fetch("https://profile/get")).json();
 if(req.method!=="GET"&&req.headers.get("Origin")!==u.origin)return reply({error:"Origem inválida."},403);
 if(u.pathname==="/api/hardware/me"){
  if(req.method==="GET")return reply(await read(owner));
  if(req.method==="DELETE")return stub(owner).fetch("https://profile/delete",{method:"POST"});
  if(req.method!=="POST")return reply({error:"Método inválido."},405);
  const raw=await req.text();if(raw.length>4000)return reply({error:"Dados muito grandes."},413);
  const p=JSON.parse(raw),cpu=String(p.cpu||"").trim().slice(0,100),gpu=String(p.gpu||"").trim().slice(0,100),ram=Number(p.ram),vram=Number(p.vram||0);
  if(!cpu||!gpu||!Number.isFinite(ram)||ram<1||ram>512||!Number.isFinite(vram)||vram<0||vram>128)return reply({error:"Preencha CPU, GPU e memória válidas."},400);
  return stub(owner).fetch("https://profile/save",{method:"POST",body:JSON.stringify({cpu,gpu,ram,vram,resolution:["1080","1440","2160"].includes(p.resolution)?p.resolution:"1080",shared:p.shared===true,updatedAt:Date.now()})});
 }
 if(u.pathname==="/api/hardware/group"&&req.method==="GET"){
  const ids=[...new Set((u.searchParams.get("ids")||"").split(",").filter(Boolean))];
  if(ids.length>8||ids.some(id=>!/^\d{17}$/.test(id)))return reply({error:"Grupo inválido."},400);
  let friends=new Set();if(ids.some(id=>id!==owner)){
   try{const url=new URL("https://api.steampowered.com/ISteamUser/GetFriendList/v1/");url.search=new URLSearchParams({key:env.STEAM_API_KEY,steamid:owner,relationship:"friend"});const res=await fetch(url,{signal:AbortSignal.timeout(10000)});if(res.ok)friends=new Set(((await res.json()).friendslist?.friends||[]).map(f=>f.steamid))}catch{}
  }
  const out={};await Promise.all(ids.filter(id=>id===owner||friends.has(id)).map(async id=>{try{const p=await read(id);if(p&&(id===owner||p.shared))out[id]=p}catch{}}));return reply(out);
 }
 return reply({error:"Rota inválida."},404);
}
