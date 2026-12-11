import {hardwareRoutes} from "./hardware.js";
export {HardwareProfile} from "./hardware.js";
import {voteRoutes} from "./vote.js";
export {VoteRoom} from "./vote.js";
const steam = "https://api.steampowered.com/";
const openid = "https://steamcommunity.com/openid/login";
const json = (data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const valid = id=>/^\d{17}$/.test(id);
const cookie=(req,name)=>req.headers.get("Cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)||"";
async function sign(value,env){
 if(!env.SESSION_SECRET) throw Error("Configure SESSION_SECRET no servidor.");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,"0")).join("");
}
async function session(req,env){
 const [id,expires,sig]=cookie(req,"st_session").split(".");
 if(!valid(id)||Number(expires)<Date.now()||!sig)return null;
 const expected=await sign(id+"."+expires,env);
 let diff=expected.length^sig.length;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^(sig.charCodeAt(i)||0);
 return diff===0?id:null;
}
async function api(env,path,params={}){
 if(!env.STEAM_API_KEY)throw Error("Configure STEAM_API_KEY no Cloudflare.");
 const u=new URL(path,steam);u.search=new URLSearchParams({key:env.STEAM_API_KEY,...params});
 const r=await fetch(u,{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("Steam indisponível ou dados privados ("+r.status+").");
 return r.json();
}
async function resolve(env,input){
 input=input.trim();if(valid(input))return input;
 if(input.includes("/")){
 const u=new URL(input.startsWith("http")?input:"https://"+input);
 if(u.hostname!=="steamcommunity.com"&&u.hostname!=="www.steamcommunity.com")throw Error("Use um perfil de steamcommunity.com.");
 const m=u.pathname.match(/^\/(id|profiles)\/([^/]+)\/?$/);
 if(!m)throw Error("Link de perfil inválido.");
 if(m[1]==="profiles"){if(valid(m[2]))return m[2];throw Error("SteamID inválido.");}
 input=m[2];
 }
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(input))throw Error("Perfil inválido.");
 const d=await api(env,"ISteamUser/ResolveVanityURL/v1/",{vanityurl:input});
 if(d.response?.success!==1)throw Error("Perfil não encontrado.");
 return d.response.steamid;
}
async function summaries(env,ids){
 const all=[];for(let i=0;i<ids.length;i+=100){const d=await api(env,"ISteamUser/GetPlayerSummaries/v2/",{steamids:ids.slice(i,i+100).join(",")});all.push(...(d.response?.players||[]));}return all;
}
async function store(id,language="brazilian"){
 const u=new URL("https://store.steampowered.com/api/appdetails");u.search=new URLSearchParams({appids:id,cc:"br",l:language});
 const r=await fetch(u,{signal:AbortSignal.timeout(12000),cf:{cacheTtl:3600,cacheEverything:true}});if(!r.ok)throw Error("Loja indisponível.");
 const d=(await r.json())[id];if(!d?.success)throw Error("Jogo sem informações na loja.");
 const x=d.data;return {id:Number(id),name:x.name,type:x.type,genres:(x.genres||[]).map(g=>g.description),genreIds:(x.genres||[]).map(g=>String(g.id)),requirements:{minimum:typeof x.pc_requirements?.minimum==="string"?x.pc_requirements.minimum.slice(0,12000):"",recommended:typeof x.pc_requirements?.recommended==="string"?x.pc_requirements.recommended.slice(0,12000):""},header_image:x.header_image,categories:(x.categories||[]).map(c=>c.id),price:x.price_overview?.final_formatted||null,free:x.is_free,discount:x.price_overview?.discount_percent||0,description:[x.short_description,x.about_the_game,x.detailed_description].filter(Boolean).join("\n").replace(/<[^>]*>/g," ").slice(0,40000)};
}

async function wikiCapacity(id){
 const u=new URL("https://www.pcgamingwiki.com/w/api.php");
 u.search=new URLSearchParams({action:"parse",format:"json",prop:"wikitext",redirects:"1",page:""});
 const redirect=await fetch("https://www.pcgamingwiki.com/api/appid.php?appid="+id,{redirect:"follow",signal:AbortSignal.timeout(10000),cf:{cacheTtl:86400,cacheEverything:true}});
 const final=new URL(redirect.url);if(final.hostname!=="www.pcgamingwiki.com"||!final.pathname.startsWith("/wiki/"))throw Error("Wiki sem jogo correspondente.");
 const page=decodeURIComponent(final.pathname.slice(6)).replaceAll("_"," ");await redirect.body?.cancel();
 u.searchParams.set("page",page);
 const r=await fetch(u,{signal:AbortSignal.timeout(10000),cf:{cacheTtl:86400,cacheEverything:true}});
 if(!r.ok)throw Error("Wiki indisponível.");
 const w=(await r.json()).parse?.wikitext?.["*"]||"";
 const caps={};let ambiguous=false;
 for(const [field,mode] of [["online play","online"],["local play","local"],["LAN play","lan"]]){
 const p=w.match(new RegExp("\\|\\s*"+field+"\\s*players\\s*=\\s*([^\\n|}]+)","i"));
 const m=w.match(new RegExp("\\|\\s*"+field+"\\s*modes\\s*=\\s*([^\\n|}]+)","i"));
 const raw=p?.[1]?.trim()||"";if(!/^\d{1,4}$/.test(raw)){if(raw)ambiguous=true;continue}
 const n=Number(raw);if(n<2)continue;
 if(mode==="local")caps.local=n;
 else if(mode==="lan")caps.lan=n;
 else {const modes=m?.[1]||"";if(/co-op|cooperative/i.test(modes)&&!/versus|competitive|pvp/i.test(modes))caps.coop=n;else if(/versus|competitive|pvp/i.test(modes)&&!/co-op|cooperative/i.test(modes))caps.pvp=n;else caps.online=n;}
 }
 return {caps,source:final.href,ambiguous};
}



async function coopArchive(id){
 const url="https://nebukam.github.io/steam-db/app/"+id+"/infos.json";
 const r=await fetch(url,{signal:AbortSignal.timeout(8000),cf:{cacheTtl:86400,cacheEverything:true}});
 if(!r.ok)return null;
 const d=await r.json();if(String(d.appid)!==String(id)||!d.cooptimus)return null;
 const x=d.cooptimus,caps={};
 for(const [field,mode] of [["online","coop"],["local","local"],["lan","lan"]]){
 const n=Number(x[field]);if(Number.isInteger(n)&&n>=2&&n<=1000)caps[mode]=n;
 }
 if(!Object.keys(caps).length)return null;
 return {caps,source:url,sourceName:"Co-Optimus (arquivo 2021)",multiplayer:true};
}
async function cargoCapacity(id){
 const u=new URL("https://www.pcgamingwiki.com/w/api.php");
 u.search=new URLSearchParams({action:"cargoquery",format:"json",tables:"Game=G,Multiplayer=M",join_on:"G._pageName=M._pageName",fields:"G._pageName=page,M.Online_players=online,M.Online_modes=modes,M.Local_players=local,M.LAN_players=lan",where:'G.Steam_AppID HOLDS "'+id+'"',limit:"5"});
 const r=await fetch(u,{signal:AbortSignal.timeout(8000),cf:{cacheTtl:86400,cacheEverything:true}});
 if(!r.ok)return null;
 const rows=(await r.json()).cargoquery||[];if(rows.length!==1)return null;
 const x=rows[0].title||{},caps={};
 for(const field of ["online","local","lan"]){
 const raw=String(x[field]||"").trim();const m=raw.match(/^(?:up to\s+)?(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?$/i);
 if(!m)continue;const n=Number(m[2]||m[1]);if(n<2)continue;
 let mode=field;if(field==="online"){const s=String(x.modes||"");const co=/co-op|cooperative/i.test(s),pvp=/versus|competitive|pvp/i.test(s);if(co&&!pvp)mode="coop";if(pvp&&!co)mode="pvp";}
 caps[mode]=n;
 }
 if(!Object.keys(caps).length)return null;
 return {caps,source:"https://www.pcgamingwiki.com/wiki/"+encodeURIComponent(String(x.page||"").replaceAll(" ","_")),sourceName:"PCGamingWiki (Cargo)",multiplayer:true};
}

async function capacity(id){
 if(String(id)==="730"){const details=await store(id,"english").catch(()=>null);return {details:details?{...details,description:undefined}:undefined,caps:{pvp:5},multiplayer:true,source:"https://store.steampowered.com/app/730/CounterStrike_2/",sourceName:"Capacidade competitiva (5 por equipe)"};}
 const [cargo,wiki,details]=await Promise.all([cargoCapacity(id).catch(()=>null),wikiCapacity(id).catch(()=>null),store(id,"english").catch(()=>null)]);
 if(details?.type&&details.type!=="game")return {caps:{},multiplayer:false,details:{...details,description:undefined}};
 if(details?.categories?.includes(2)&&!details.categories.some(x=>[1,9,20,24,27,36,37,38,39,44,47,49].includes(x)))return {caps:{},multiplayer:false,details:{...details,description:undefined}};
 if(cargo)return {...cargo,details:details?{...details,description:undefined}:undefined};
 if(wiki&&Object.keys(wiki.caps).length)return {...wiki,sourceName:"PCGamingWiki",details:details?{...details,description:undefined}:undefined};
 if(!details){let archive=null;try{archive=await coopArchive(id)}catch{}if(archive)return archive;return {caps:null,multiplayer:null};}
 const categories=details.categories, caps={};
 const onlineCoop=categories.includes(38),onlinePvp=categories.includes(36);
 const multiplayer=categories.some(x=>[1,9,20,24,27,36,37,38,39,44,47,49].includes(x));
 const desc=details.description.replace(/&nbsp;|&#160;/g," ").replace(/\s+/g," ");
 // Explicit capacities only. Accept numeric ranges, number words, and player-count phrases.
 const numbers={two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,sixteen:16,twenty:20};
 const token="(?:\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|sixteen|twenty)";
 const nval=s=>numbers[s.toLowerCase()]||Number(s);
 const patterns=[
 new RegExp("\\b(?:up to|maximum of|max(?:imum)?\\.?|supports?|accommodates?)\\s+("+token+")\\s*[- ]?players?\\b","gi"),
 new RegExp("\\b("+token+")\\s*(?:[-–—]|to)\\s*("+token+")\\s*[- ]?players?\\b","gi"),
 new RegExp("\\b("+token+")[\\s-]+player\\s+(?:online\\s+|local\\s+)?(?:co-op|cooperative|multiplayer|pvp)\\b","gi")
 ];
 const matches=patterns.flatMap(re=>[...desc.matchAll(re)].map(m=>({n:nval(m[2]||m[1]),context:desc.slice(Math.max(0,m.index-65),m.index+m[0].length+65).toLowerCase()}))).filter(x=>x.n>=2&&x.n<=128);
 const invite=new RegExp("\\b(?:invite|play with|team up with|join)\\s+(?:up to\\s+)?("+token+")\\s+other\\s+(?:players|friends|scouts|people)\\b","gi");
 for(const m of desc.matchAll(invite)){const n=nval(m[1])+1;if(n>=2&&n<=128)matches.push({n,context:desc.slice(Math.max(0,m.index-65),m.index+m[0].length+65).toLowerCase()})}
 const groupSize=new RegExp("\\b(?:squads?|parties|party|crews?|teams?|groups?|lobbies|lobby)\\s+(?:of|with|for|of up to|with up to)\\s+("+token+")\\s*(?:players|friends|members|people)\\b","gi");
 const versus=new RegExp("\\b("+token+")\\s*(?:v|vs\\.?|versus)\\s*("+token+")\\b","gi");
 for(const m of desc.matchAll(groupSize)){const n=nval(m[1]);if(n>=2&&n<=128)matches.push({n,context:desc.slice(Math.max(0,m.index-65),m.index+m[0].length+65).toLowerCase()})}
 for(const m of desc.matchAll(versus)){const n=Math.max(nval(m[1]),nval(m[2]));if(n>=2&&n<=128)matches.push({n,context:"online competitive team "+desc.slice(Math.max(0,m.index-45),m.index+m[0].length+45).toLowerCase()})}
 const values=[...new Set(matches.map(x=>x.n))];
 const hasLocal=categories.some(x=>[24,37,39,44].includes(x));
 const hasOnline=onlineCoop||onlinePvp||categories.includes(1)||categories.includes(9)||categories.includes(20);
 const assign=(mode,n)=>{if(caps[mode]===undefined)caps[mode]=n;else if(caps[mode]!==n)caps[mode]=null};
 if(multiplayer&&values.length===1){
 const n=values[0];
 if(hasOnline&&!hasLocal)assign(onlineCoop&&!onlinePvp?"coop":onlinePvp&&!onlineCoop?"pvp":"online",n);
 else if(hasLocal&&!hasOnline)assign("local",n);
 else if(hasOnline&&hasLocal){
 for(const m of matches){const local=/\blocal\b|split.screen|couch/.test(m.context),online=/\bonline\b|internet/.test(m.context);
 if(local)assign("local",n);
 if(online)assign(onlineCoop&&!onlinePvp?"coop":onlinePvp&&!onlineCoop?"pvp":"online",n);}
 }
 }
 for(const k of Object.keys(caps))if(caps[k]===null)delete caps[k];
 if(!Object.keys(caps).length&&multiplayer){let archive=null;try{archive=await coopArchive(id)}catch{}if(archive)return {...archive,details:{...details,description:undefined}};}
 return {caps:Object.keys(caps).length?caps:(!multiplayer&&categories.includes(2)?{}:null),source:"https://store.steampowered.com/app/"+id+"/",sourceName:"Steam",multiplayer,details:{...details,description:undefined}};
}

async function discoveryCandidates(){
 const feeds=await Promise.allSettled([
 fetch("https://store.steampowered.com/api/featuredcategories?cc=br&l=english",{signal:AbortSignal.timeout(10000),cf:{cacheEverything:true,cacheTtl:1800}}).then(async r=>{if(!r.ok)throw Error("Loja indisponível");const d=await r.json();return ["top_sellers","new_releases","specials"].flatMap(k=>(d[k]?.items||[]).map(g=>g.id))}),
 fetch("https://store.steampowered.com/search/results/?query=&start=0&count=60&dynamic_data=&sort_by=_ASC&filter=topsellers&category1=998&category2=38&infinite=1&cc=br&l=english",{signal:AbortSignal.timeout(10000),cf:{cacheEverything:true,cacheTtl:1800}}).then(async r=>{if(!r.ok)throw Error("Busca indisponível");const d=await r.json();return [...String(d.results_html||"").matchAll(/data-ds-appid="(\d+)"/g)].map(m=>m[1])})
 ]);return [...new Set(feeds.flatMap(x=>x.status==="fulfilled"?x.value:[]).map(String).filter(id=>/^\d{1,10}$/.test(id)))].slice(0,80)
}
async function discoveryQuality(id,env){
 const reviewUrl="https://store.steampowered.com/appreviews/"+id+"?json=1&language=all&purchase_type=all&filter=all&num_per_page=0";
 const recentUrl="https://store.steampowered.com/appreviews/"+id+"?json=1&language=all&purchase_type=all&filter=recent&day_range=30&num_per_page=0";
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(10000),cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)throw Error("Dados indisponíveis");return r.json()};
 const [all,recent,activity]=await Promise.allSettled([get(reviewUrl),get(recentUrl),api(env,"ISteamUserStats/GetNumberOfCurrentPlayers/v1/",{appid:id})]);
 const q=all.status==="fulfilled"&&all.value.success===1?all.value.query_summary:null;
 if(!q||!Number.isFinite(q.total_reviews)||q.total_reviews<=0)return {positive:null,reviews:0,players:null,recentReviews:null};
 const rq=recent.status==="fulfilled"&&recent.value.success===1?recent.value.query_summary:null;
 const a=activity.status==="fulfilled"?activity.value?.response:null;
 return {positive:Math.round(100*q.total_positive/q.total_reviews),reviews:q.total_reviews,players:a?.result===1&&Number.isFinite(a.player_count)?a.player_count:null,recentReviews:Number.isFinite(rq?.total_reviews)?rq.total_reviews:null}
}

async function prices(ids){
 const u=new URL("https://store.steampowered.com/api/appdetails");
 u.search=new URLSearchParams({appids:ids.join(","),cc:"br",l:"brazilian",filters:"price_overview"});
 const r=await fetch(u,{signal:AbortSignal.timeout(15000),cf:{cacheEverything:true,cacheTtl:900}});
 if(!r.ok)throw Error("Preços temporariamente indisponíveis.");
 const data=await r.json(),out={};
 for(const id of ids){const x=data?.[id]?.data?.price_overview;if(x&&x.currency==="BRL"&&Number.isFinite(x.final))out[id]={price:x.final_formatted||new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(x.final/100),original:x.initial_formatted||null,discount:x.discount_percent||0,free:x.final===0};}
 return out;
}

export default {async fetch(req,env,ctx){
 const u=new URL(req.url),p=u.pathname;
 try{
 if(p==="/auth/login"){
 const state=crypto.randomUUID();
 const target=new URL(openid);
 target.search=new URLSearchParams({"openid.ns":"http://specs.openid.net/auth/2.0","openid.mode":"checkid_setup","openid.return_to":u.origin+"/auth/callback?state="+state,"openid.realm":u.origin+"/","openid.identity":"http://specs.openid.net/auth/2.0/identifier_select","openid.claimed_id":"http://specs.openid.net/auth/2.0/identifier_select"});
 return new Response(null,{status:302,headers:{Location:target.href,"Set-Cookie":"st_state="+state+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600"}});
 }
 if(p==="/auth/callback"){
 const state=u.searchParams.get("state"),claimed=u.searchParams.get("openid.claimed_id")||"";
 const id=claimed.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/)?.[1];
 if(!state||state!==cookie(req,"st_state")||!id||u.searchParams.get("openid.op_endpoint")!==openid||u.searchParams.get("openid.return_to")!==u.origin+"/auth/callback?state="+state||u.searchParams.get("openid.identity")!==claimed)throw Error("Login Steam inválido.");
 const fields=new URLSearchParams([...u.searchParams].filter(([k])=>k.startsWith("openid.")));fields.set("openid.mode","check_authentication");
 const r=await fetch(openid,{method:"POST",body:fields});if(!r.ok||!/^is_valid:true\s*$/m.test(await r.text()))throw Error("Steam não validou o login.");
 const value=id+"."+(Date.now()+7*86400000),headers=new Headers({Location:"/"});
 headers.append("Set-Cookie","st_session="+value+"."+await sign(value,env)+"; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800");
 headers.append("Set-Cookie","st_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
 return new Response(null,{status:302,headers});
 }
 if(p==="/auth/logout")return new Response(null,{status:302,headers:{Location:"/","Set-Cookie":"st_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"}});
 if(p.startsWith("/api/vote/"))return await voteRoutes(req,env,p==="/api/vote/create"?await session(req,env):null);
 if(p.startsWith("/api/hardware/"))return await hardwareRoutes(req,env,await session(req,env));
 if(p==="/api/me")return json({id:await session(req,env)});
 if(p==="/api/profile"){
 const id=await resolve(env,u.searchParams.get("q")||"");const [profile]=await summaries(env,[id]);if(!profile)throw Error("Perfil não encontrado.");return json(profile);
 }
 if(p==="/api/friends"){
 const id=u.searchParams.get("id");if(!valid(id))throw Error("SteamID inválido.");
 const d=await api(env,"ISteamUser/GetFriendList/v1/",{steamid:id,relationship:"friend"});
 return json(await summaries(env,(d.friendslist?.friends||[]).map(f=>f.steamid)));
 }
 if(p==="/api/library"){
 const id=u.searchParams.get("id");if(!valid(id))throw Error("SteamID inválido.");
 const d=await api(env,"IPlayerService/GetOwnedGames/v1/",{steamid:id,include_appinfo:"1",include_played_free_games:"1"});
 if(typeof d.response?.game_count!=="number")throw Error("Biblioteca privada ou indisponível.");
 return json(d.response.games||[]);
 }
 if(p==="/api/capacity"){const id=u.searchParams.get("id");if(!/^\d{1,10}$/.test(id||""))throw Error("AppID inválido.");const key=new Request(u.origin+"/cache/capacity-v9/"+id);const cached=await caches.default.match(key);if(cached)return cached;const data=await capacity(id);const response=Response.json(data,{headers:{"Cache-Control":"public, max-age="+(data.caps?86400:900)}});ctx.waitUntil(caches.default.put(key,response.clone()).catch(()=>{}));return response;}
 if(p==="/api/prices"){const ids=[...new Set((u.searchParams.get("ids")||"").split(","))];if(ids.length>20||ids.some(id=>!/^\d{1,10}$/.test(id)))throw Error("AppIDs inválidos.");return json(await prices(ids));}
 if(p==="/api/discovery/candidates")return json(await discoveryCandidates());
 if(p==="/api/discovery/quality"){const id=u.searchParams.get("id");if(!/^\d{1,10}$/.test(id||""))throw Error("AppID inválido.");const key=new Request(u.origin+"/cache/discovery-quality-v1/"+id);const cached=await caches.default.match(key);if(cached)return cached;const data=await discoveryQuality(id,env);const response=Response.json(data,{headers:{"Cache-Control":"public, max-age=900"}});ctx.waitUntil(caches.default.put(key,response.clone()).catch(()=>{}));return response;}
 if(p==="/api/game"){const id=u.searchParams.get("id");if(!/^\d{1,10}$/.test(id||""))throw Error("AppID inválido.");return json(await store(id));}
 if(p.startsWith("/api/")||p.startsWith("/auth/"))return json({error:"Rota não encontrada."},404);
 return env.ASSETS.fetch(req);
 }catch(e){return json({error:e.message||"Erro inesperado."},400);}
}};
