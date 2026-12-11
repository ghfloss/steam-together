// Each room has isolated, persistent storage. No Steam login required to vote.
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const token=()=>crypto.randomUUID().replaceAll("-","");
function randomIndex(length){const bound=Math.floor(4294967296/length)*length;let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=bound);return n%length}
function drawFinalists(ids){const pool=[...ids],out=[];while(pool.length&&out.length<3)out.push(pool.splice(randomIndex(pool.length),1)[0]);return out}
export class VoteRoom {
 constructor(ctx){this.ctx=ctx}
 async alarm(){await this.ctx.storage.deleteAll()}
 async fetch(req){
 const url=new URL(req.url),op=url.pathname;
 if(op==="/create"&&req.method==="POST"){
 const x=await req.json();
 if(!Array.isArray(x.games)||!x.games.length||x.games.length>3000||!Array.isArray(x.players)||x.players.length<2||x.players.length>8)return reply({error:"Grupo ou lista inválida."},400);
 const games=[...new Map(x.games.filter(g=>/^\d{1,10}$/.test(String(g.id))&&typeof g.name==="string").map(g=>[String(g.id),{id:String(g.id),name:g.name.slice(0,150),playtime:Math.max(0,Math.min(1e9,Math.floor(Number(g.playtime)||0))),section:g.section==="Sugestões"?"Sugestões":"Em comum",missingPlayers:[...new Set((Array.isArray(g.missingPlayers)?g.missingPlayers:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<x.players.length))]}])).values()];
 if(!games.length||games.some(g=>g.section==="Em comum"?g.missingPlayers.length!==0:x.players.length<=4||g.missingPlayers.length!==1))return reply({error:"Lista de jogos ou sugestões inválida."},400);
 const room={games,players:x.players.map(p=>String(typeof p==="object"&&p?p.name:p).slice(0,80)),avatars:x.players.map(p=>{try{const u=new URL(p?.avatar);return u.protocol==="https:"&&["avatars.steamstatic.com","avatars.akamai.steamstatic.com","avatars.cloudflare.steamstatic.com","steamcdn-a.akamaihd.net"].includes(u.hostname)?u.href:""}catch{return ""}}),expires:Date.now()+7*86400000,ballots:{},claims:{}};
 await this.ctx.storage.put("room",room);await this.ctx.storage.setAlarm(room.expires);return reply({ok:true});
 }
 if(op==="/state"||op==="/vote"||op==="/claim"){
 const room=await this.ctx.storage.get("room");if(!room||room.expires<Date.now())return reply({error:"Sala inexistente ou expirada."},404);
 if(op==="/vote"||op==="/claim"){
 if(req.method!=="POST")return reply({error:"Método inválido."},405);
 const x=await req.json();if(op==="/claim")x.ids=[];if(!/^[a-f0-9]{32}$/.test(x.voter||"")||!Array.isArray(x.ids)||x.ids.length>3)return reply({error:"Voto inválido."},400);
 if(!Number.isInteger(x.player)||x.player<0||x.player>=room.players.length)return reply({error:"Selecione seu nome no grupo."},400);
 const allowed=new Set(room.games.map(g=>g.id)),ids=[...new Set(x.ids.map(String))];if(ids.some(id=>!allowed.has(id)))return reply({error:"Jogo inválido."},400);
 const result=await this.ctx.storage.transaction(async tx=>{const current=await tx.get("room");if(!current||current.expires<Date.now())return "Sala expirada.";if(current.winner)return "A votação já foi encerrada.";current.claims??={};const key=String(x.player);const existing=Object.entries(current.claims).find(([k,t])=>t===x.voter);if(existing&&existing[0]!==key)return "Este navegador já está vinculado a outro jogador.";if(current.claims[key]&&current.claims[key]!==x.voter)return "Este jogador já está vinculado a outro navegador.";current.claims[key]=x.voter;if(op==="/vote"){
 const round=current.round||1;
 if((x.round??1)!==round)return "A rodada mudou. Atualize sua escolha.";
 if(!ids.length||ids.length>(round===2?1:3))return round===2?"Escolha apenas um jogo no desempate.":"Escolha de um a três jogos.";
 if(round===2&&ids.some(id=>!current.finalists.includes(id)))return "Escolha um dos jogos empatados.";
 current.ballots[key]=ids;
 if(current.players.every((_,i)=>current.ballots[i]?.length)){
 const totals={};for(const ballot of Object.values(current.ballots))for(const id of ballot)totals[id]=(totals[id]||0)+1;
 const max=Math.max(...Object.values(totals)),tied=Object.keys(totals).filter(id=>totals[id]===max).sort();
 if(round===1&&tied.length>1){current.firstBallots=current.ballots;current.finalists=drawFinalists(tied);current.tiedCount=tied.length;current.round=2;current.ballots={};}
 else {const bound=Math.floor(4294967296/tied.length)*tied.length;let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=bound);current.winner={id:tied[n%tied.length],votes:max,tied,round,finishedAt:Date.now()};}
 }
 }await tx.put("room",current);return null});if(result)return reply({error:result},409);
 }
 const current=await this.ctx.storage.get("room"),counts={};for(const ids of Object.values(current.ballots))for(const id of ids)counts[id]=(counts[id]||0)+1;
 const myKey=Object.entries(current.claims||{}).find(([k,t])=>t===url.searchParams.get("voter"))?.[0];return reply({games:current.games,round:current.round||1,finalists:current.finalists||[],tiedCount:current.tiedCount||current.finalists?.length||0,players:current.players,expires:current.expires,counts:current.winner?counts:{},votedBy:current.winner?Object.fromEntries(Object.keys(counts).map(id=>[id,current.players.flatMap((_,i)=>current.ballots[i]?.includes(id)?[i]:[])])):{},winner:current.winner||null,voters:Object.values(current.ballots).filter(a=>a.length).length,mine:myKey===undefined?[]:current.ballots[myKey]||[],myPlayer:myKey===undefined?null:Number(myKey),participants:current.players.map((name,i)=>({name,avatar:current.avatars?.[i]||"",claimed:!!current.claims?.[i],voted:!!current.ballots[i]?.length}))});
 }
 return reply({error:"Rota inválida."},404);
 }
}
export async function voteRoutes(req,env,owner){
 const u=new URL(req.url);if(!env.VOTE_ROOMS)return reply({error:"Votação ainda não configurada."},503);
 if(req.method==="POST"&&req.headers.get("Origin")!==u.origin)return reply({error:"Origem inválida."},403);
 if(req.method==="POST"&&Number(req.headers.get("Content-Length")||0)>700000)return reply({error:"Lista muito grande."},413);
 if(u.pathname==="/api/vote/create"&&req.method==="POST"){
 if(!owner)return reply({error:"Entre com a Steam para criar a sala."},401);
 const x=await req.json(),id=token(),stub=env.VOTE_ROOMS.get(env.VOTE_ROOMS.idFromName(id));
 const response=await stub.fetch("https://room/create",{method:"POST",body:JSON.stringify(x)});if(!response.ok)return response;return reply({id,url:u.origin+"/vote.html?room="+id});
 }
 const m=u.pathname.match(/^\/api\/vote\/([a-f0-9]{32})\/(state|vote|claim)$/);
 if(!m)return reply({error:"Sala inválida."},404);
 if((m[2]==="state"&&req.method!=="GET")||(m[2]!=="state"&&req.method!=="POST"))return reply({error:"Método inválido."},405);
 const stub=env.VOTE_ROOMS.get(env.VOTE_ROOMS.idFromName(m[1]));
 return stub.fetch("https://room/"+m[2]+u.search,{method:req.method,body:req.method==="POST"?await req.text():undefined});
}
