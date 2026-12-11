import {hardwareOptions,hardwareWarnings} from "./hardware.js?v=1";
import {icon,decorate,setIcon,labelIcon} from "./icons.js?v=1";
const $=id=>document.getElementById(id);
const catalog={42700:{"coop":4},271590:{"online":30},397900:{"pvp":4},437920:{"pvp":4,"local":4},455120:{"coop":2},476600:{"coop":4,"pvp":4},476620:{"pvp":4},559650:{"pvp":16},578080:{"pvp":4},1172620:{"coop":4},1222700:{"coop":2,"local":2},1422450:{"pvp":6},1445790:{"pvp":6,"local":6},2215430:{"coop":4},2807960:{"pvp":4},3240220:{"online":30},3527290:{"coop":4},4704690:{"pvp":10},1455630:{pvp:4,local:4},393380:{pvp:9},470220:{pvp:4},4000:{online:128},674940:{pvp:4,local:4},1782210:{pvp:35},550:{coop:4},892970:{coop:10},739630:{coop:4},1426210:{coop:2,local:2},620:{coop:2,local:2},548430:{coop:4},105600:{coop:8},413150:{coop:8},108600:{coop:4},1623730:{coop:4},1245620:{coop:3},730:{pvp:5},1172470:{pvp:3},252490:{pvp:8},346110:{coop:8},1326470:{coop:8},242760:{coop:8},1364780:{pvp:2,local:2},582010:{coop:4},1446780:{coop:4},553850:{coop:4},1966720:{coop:4},2881650:{coop:4},2357570:{pvp:5},1281930:{coop:8},427520:{coop:8},526870:{coop:4},632360:{coop:4},394360:{pvp:8},289070:{pvp:8},286160:{coop:8},387990:{coop:4},1158310:{pvp:8},1222670:{},1091500:{}};
let group=[],friends=[],size=2,games=[],busy=false,version=0;
const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
async function api(path,q={}){const r=await fetch("/api/"+path+"?"+new URLSearchParams(q));const d=await r.json();if(!r.ok)throw Error(d.error||"Falha na consulta");return d}

let accountKey="guest",savedGroups=[],favorites=[],ownProfile=null,friendLoadRun=0,recentMembers=[];
function readSaved(key){try{return JSON.parse(localStorage.getItem("st:"+accountKey+":"+key)||"[]")}catch{return []}}
function persist(){try{localStorage.setItem("st:"+accountKey+":groups",JSON.stringify(savedGroups));localStorage.setItem("st:"+accountKey+":favorites",JSON.stringify(favorites));return true}catch{status("Não foi possível salvar neste navegador.");return false}}
function loadSaved(id){accountKey=id||"guest";savedGroups=readSaved("groups");favorites=readSaved("favorites");const recent=readSaved("recentMembers");recentMembers=Array.isArray(recent)?recent.filter(id=>typeof id==="string"&&/^\d{17}$/.test(id)):[];drawSaved()}
function drawSaved(){const groups=$("savedGroups"),fav=$("favoriteGames");groups.replaceChildren();fav.replaceChildren();$("groupCount").textContent=savedGroups.length;$("favoriteCount").textContent=favorites.length;
if(!savedGroups.length)groups.append(node("p","Nenhum grupo salvo."));
for(const g of savedGroups){const row=node("div",null,"nav-entry"),b=node("button",g.name+" · "+g.players.length),del=setIcon(node("button",null,"remove-action"),"x");b.onclick=async()=>{try{status("Carregando grupo…");const profiles=await Promise.all(g.players.map(id=>api("profile",{q:id})));group=profiles;reset();drawGroup();void loadFriends();closeNav();status("")}catch(e){status(e.message)}};del.title="Excluir grupo";del.onclick=()=>{savedGroups=savedGroups.filter(x=>x!==g);persist();drawSaved()};row.append(b,del);groups.append(row)}
if(!favorites.length)fav.append(node("p","Nenhum favorito."));
for(const g of favorites){const row=node("div",null,"nav-entry"),a=node("a",g.name),del=setIcon(node("button",null,"remove-action"),"x");a.href="https://store.steampowered.com/app/"+g.appid+"/";a.target="_blank";a.rel="noopener noreferrer";del.title="Remover favorito";del.onclick=()=>{toggleFavorite(g);render()};row.append(a,del);fav.append(row)}}
function toggleFavorite(g){const id=String(g.appid);if(favorites.some(x=>String(x.appid)===id))favorites=favorites.filter(x=>String(x.appid)!==id);else favorites.push({appid:g.appid,name:g.name});persist();drawSaved()}
function closeNav(){document.querySelectorAll("dialog[open]").forEach(d=>d.close())}
function openPicker(id){closeNav();const d=$(id);d.showModal();if(id==="navFriends")$("friendSearch").focus()}
$("inlineFriends").onclick=()=>openPicker("navFriends");
$("navGroupsButton").onclick=()=>openPicker("navGroups");
$("navFavoritesButton").onclick=()=>openPicker("navFavorites");
for(const d of document.querySelectorAll("dialog")){d.querySelectorAll(".dialog-close,.dialog-done").forEach(b=>b.onclick=()=>d.close());d.addEventListener("click",e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})}
$("saveGroup").onclick=()=>{if(group.length<2){$("groupMessage").textContent="Selecione pelo menos dois jogadores.";return}const name=$("groupName").value.trim();if(!name){$("groupMessage").textContent="Digite um nome.";return}const entry={name,players:group.map(p=>p.steamid)};savedGroups=savedGroups.filter(g=>g.name!==name);savedGroups.push(entry);$("groupMessage").textContent=persist()?"Grupo salvo.":"Não foi possível salvar.";$("groupName").value="";drawSaved()};

function status(s){$("status").textContent=s}
function avatar(p){const img=node("img");img.src=p.avatarfull||p.avatar||"";img.alt="";return img}
function reset(){pcRun++;pcProfiles=pcSelf?{[accountKey]:pcSelf}:{};clearVoteLink();discoveryLibraries=null;discoveryBusy=false;discoveryStarted=false;discoveryStatus("");discoveryButton();version++;verifiedVersion=-1;updateVoteAvailability();recommendationRun++;recommendations=[];recommendationState="";games=[];$("results").hidden=true;$("emptyState").hidden=false;status("")}
function drawGroup(){saveLastGroup();updatePlayerCount();const root=$("group");root.replaceChildren();group.forEach((p,i)=>{const el=node("div",null,"person");const b=setIcon(node("button",null,"remove-action"),"x");b.title="Remover "+p.personaname;b.onclick=()=>{group.splice(i,1);reset();drawGroup();if(i===0)loadFriends();};el.append(avatar(p),node("span",p.personaname),b);root.append(el)});drawFriends()}
function add(p){if(group.some(x=>x.steamid===p.steamid))return;if(group.length>=8){status("Máximo de 8 perfis.");return}group.push(p);reset();drawGroup();if(group.length===1)loadFriends()}
async function loadFriends(){const run=++friendLoadRun,id=ownProfile?.steamid||(accountKey!=="guest"?accountKey:group[0]?.steamid);friends=[];$("friendHint").hidden=!!id;drawFriends();if(!id)return;try{const f=await api("friends",{id});if(run!==friendLoadRun)return;friends=f.sort((a,b)=>Number(!!b.personastate)-Number(!!a.personastate)||a.personaname.localeCompare(b.personaname));drawFriends()}catch(e){if(run===friendLoadRun){drawFriends();$("friends").append(node("p","Lista de amigos indisponível. Você ainda pode adicionar perfis pelo link.","friend-empty"))}}}
function drawFriends(){const root=$("friends");const scroll=root.scrollTop;root.replaceChildren();const q=$("friendSearch").value.trim().toLowerCase();const profiles=ownProfile?[ownProfile,...friends.filter(f=>f.steamid!==ownProfile.steamid)]:friends;const currentIds=new Set(group.map(p=>p.steamid)),previousIds=new Set(savedGroups.flatMap(g=>g.players||[])),recentRank=new Map(recentMembers.map((id,i)=>[id,i]));const priority=p=>p.steamid===ownProfile?.steamid?0:currentIds.has(p.steamid)?1:recentRank.has(p.steamid)||previousIds.has(p.steamid)?2:3;const filtered=profiles.filter(f=>f.personaname.toLowerCase().includes(q)||(ownProfile&&f.steamid===ownProfile.steamid&&"meu perfil".includes(q))).sort((a,b)=>priority(a)-priority(b)||((recentRank.get(a.steamid)??1e6)-(recentRank.get(b.steamid)??1e6))||Number(!!b.personastate)-Number(!!a.personastate)||a.personaname.localeCompare(b.personaname,"pt-BR"));for(const f of filtered){const selected=group.some(p=>p.steamid===f.steamid),b=node("button",null,"friend-option"+(selected?" active":""));b.type="button";b.setAttribute("aria-pressed",String(selected));const info=node("span",null,"friend-info");info.append(node("span",f.personaname,"friend-name"),node("small",ownProfile&&f.steamid===ownProfile.steamid?"Meu perfil":f.personastate?"Online":"Offline","friend-state"));const mark=setIcon(node("span",null,"friend-mark"),selected?"check":"plus");b.append(avatar(f),info,mark);b.onclick=()=>{if(selected){group=group.filter(p=>p.steamid!==f.steamid);reset();drawGroup()}else {const before=group.length;add(f);if(group.length>before){$("friendSearch").value="";drawFriends();root.scrollTop=0;$("friendSearch").focus({preventScroll:true})}}};root.append(b)}if(!filtered.length)root.append(node("p",q?"Nenhum amigo encontrado.":"Nenhum amigo disponível.","friend-empty"));root.scrollTop=scroll}
$("friendSearch").oninput=()=>{drawFriends();$("friends").scrollTop=0};
$("addForm").onsubmit=async e=>{e.preventDefault();try{status("Buscando perfil…");add(await api("profile",{q:$("profile").value}));$("profile").value="";status("")}catch(e){status(e.message)}};
function updatePlayerCount(){size=Math.max(2,group.length);$("playerCount").textContent=group.length+" "+(group.length===1?"jogador":"jogadores");render()}
updatePlayerCount();
function ownership(g,body){for(const [label,owned] of [["Possuem",true],["Não possuem",false]]){const people=group.filter(p=>g.owners.includes(p.steamid)===owned);if(!people.length)continue;const section=node("div",null,"ownership");section.append(decorate(node("strong",label+" ("+people.length+")"),owned?"users":"cart"));const grid=node("div",null,"ownership-grid");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 8px;margin-top:8px";for(const p of people){const row=node("div",null,"owner-row");row.style.cssText="display:flex;align-items:center;gap:6px;min-width:0;font-size:11px";const image=avatar(p);image.style.cssText="width:25px;height:25px;flex:0 0 25px;aspect-ratio:1;object-fit:cover;border-radius:5px";const name=node("span",p.personaname);name.title=p.personaname;name.style.cssText="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";row.append(image,name);grid.append(row)}section.append(grid);body.append(section)}}
function isGame(g){return !/^(?:soundpad|sound pad|wallpaper engine|playclaw|play claw)(?:\b|$)/i.test((g.name||"").trim())&&![629520,431960,237870].includes(Number(g.appid))&&(!g.details?.type||g.details.type==="game")}
function multiplayerAllowed(g){const cats=g.details?.categories;return isGame(g)&&g.multiplayer!==false&&!(Array.isArray(cats)&&cats.includes(2)&&!cats.some(x=>[1,9,20,24,27,36,37,38,39,44,47,49].includes(x)))}
function modes(g){if(!multiplayerAllowed(g))return [];const c=g.caps??catalog[g.appid];if(!c)return null;return Object.entries(c).filter(([m,max])=>max>=size&&($("mode").value==="all"||m===$("mode").value))}
function compatible(g){return (modes(g)||[]).length>0}
function missing(g){return group.length-g.owners.length}

let recommendations=[],recommendationState="",recommendationRun=0;
const discoveryIds=[...new Set([...Object.keys(catalog).map(Number),1172620,252950,440,570,578080,359550,381210,271590,1593500,1811260,1229490,1245620,1144200,1361210,1172470,1097150,945360,1222670,1174180,582010,1091500,1237970,1599340,1938090,236390,224260,238960,230410,1085660,221100,394360,281990,294100,8930,289070,227300,270880,304930,10180,444090,444200,774171,311210,1293830,1551360,1240440,976730,4000,304050,438100,1829350,1623730,1332010,1966720,2881650,892970,1203220,286160,431960,632360,674940,674940,1422450,1985810,1170950,1604030,990080,1097150,1203620,1716740,1818450])];
const genreKey=x=>Array.isArray(x?.genreIds)&&x.genreIds.length?x.genreIds:[];
let discoveryLibraries=null,discoveryBusy=false,discoveryStarted=false;
function discoveryStatus(text){recommendationState=text;const status=$("discoveryStatus");if(status)status.textContent=text}
function discoveryButton(){const b=$("discoverGames");if(!b)return;b.disabled=discoveryBusy||!discoveryLibraries;labelIcon(b,discoveryBusy?"refresh":"search",discoveryBusy?"Buscando sugestões…":discoveryStarted?"Buscar novamente":"Descobrir novos jogos")}
async function recommend(libs,v){
 const run=++recommendationRun;discoveryBusy=true;discoveryStarted=true;recommendations=[];$("discoveryTrack").scrollLeft=0;discoveryButton();discoveryStatus("Analisando os 30 jogos mais jogados pelo grupo…");render();
 const active=()=>v===version&&run===recommendationRun;
 const confirmed=[],alternatives=[],unrated=[];
 let inspected=0,errors=0,noCapacity=0,badReviews=0;
 try{
 const union=new Map();
 for(const lib of libs)for(const g of lib){const id=String(g.appid);if(!union.has(id))union.set(id,{appid:id,name:g.name,playtime:0,maxPlaytime:0,owners:0});const x=union.get(id),minutes=Number(g.playtime_forever)||0;x.playtime+=minutes;x.maxPlaytime=Math.max(x.maxPlaytime,minutes);x.owners++}
 const top=[...union.values()].filter(g=>g.playtime>0&&isGame(g)).sort((a,b)=>b.playtime-a.playtime).slice(0,30),meta=new Map(),knownGames=new Map(games.map(g=>[String(g.appid),g]));
 const freshPromise=api("discovery/candidates").catch(()=>[]);
 for(let i=0;i<top.length;i+=8){if(!active())return;await Promise.all(top.slice(i,i+8).map(async g=>{try{const d=knownGames.get(g.appid)?.details;meta.set(g.appid,genreKey(d).length?d:await api("game",{id:g.appid}))}catch{}}))}
 if(!active())return;
 const weights=new Map();for(const g of top){const genres=genreKey(meta.get(g.appid));for(const tag of genres)weights.set(tag,(weights.get(tag)||0)+Math.log1p(g.playtime/60)/Math.max(1,genres.length))}
 const total=[...weights.values()].reduce((a,b)=>a+b,0)||1;
 const fresh=await freshPromise;
 if(!active())return;
 const fits=caps=>Object.entries(caps||{}).some(([m,n])=>["coop","pvp","online"].includes(m)&&Number.isFinite(n)&&n>=libs.length);
 const eligible=id=>!catalog[id]||fits(catalog[id]);
 const owned=[...union.values()].filter(g=>isGame(g)&&eligible(g.appid)).sort((a,b)=>Number(fits(knownGames.get(b.appid)?.caps||catalog[b.appid]))-Number(fits(knownGames.get(a.appid)?.caps||catalog[a.appid]))||b.owners-a.owners||a.playtime-a.playtime);
 const external=[...new Set([...discoveryIds,...fresh].map(String))].filter(eligible);
 const allCandidates=[...new Set([...owned.slice(0,35).map(g=>g.appid),...external.slice(0,65),...owned.slice(35,180).map(g=>g.appid),...external.slice(65,140)])];
 const candidates=allCandidates.sort((a,b)=>Number(fits(knownGames.get(b)?.caps??catalog[b]))-Number(fits(knownGames.get(a)?.caps??catalog[a])));
 const rank=(a,b)=>b.affinity-a.affinity||a.name.localeCompare(b.name);
 const publish=()=>{const primary=confirmed.sort(rank),extra=alternatives.sort(rank);recommendations=[...primary,...extra].slice(0,24);if(!recommendations.length&&unrated.length)recommendations=unrated.sort(rank).slice(0,6);queueRender()};
 for(let i=0;i<candidates.length;i+=8){
 if(!active())return;
 await Promise.all(candidates.slice(i,i+8).map(async id=>{try{
 const existing=knownGames.get(id),known=existing?.caps??catalog[id];if(existing?.multiplayer===false||(known&&Object.keys(known).length&&!fits(known)))return;
 let details=existing?.details||meta.get(id);if(!details?.type)details=await api("game",{id});if(details.type!=="game"||!details.categories?.some(x=>[1,9,20,36,38,47,49].includes(x)))return;
 let caps=known;if(!fits(caps)){const d=await api("capacity",{id});if(d.multiplayer===false)return;caps=d.caps;}
 if(!fits(caps)){noCapacity++;return;}
 let quality;try{quality=await api("discovery/quality",{id})}catch{errors++;quality={positive:null,reviews:0,players:null,recentReviews:null}}
 if(!active())return;
 if(quality.positive!==null&&quality.positive<70){badReviews++;return}
 const history=union.get(id),playtime=history?.playtime||0,owners=libs.flatMap((lib,j)=>lib.some(g=>String(g.appid)===id)?[group[j].steamid]:[]);
 const tags=genreKey(details),match=tags.reduce((sum,tag)=>sum+(weights.get(tag)||0),0)/total;
 const activity=Math.min(1,Math.log1p(quality.players||0)/Math.log1p(5000)),rating=(quality.positive||0)/100,novelty=1/(1+playtime/(600*libs.length));
 const score=.25*match+.30*rating+.15*activity+.20*owners.length/libs.length+.10*novelty;
 const overlap=top.filter(g=>genreKey(meta.get(g.appid)).some(t=>tags.includes(t))).slice(0,3).map(g=>g.name);
 const g={appid:id,name:details.name,owners,caps,details,playtime,priceDone:true,affinity:score,reason:overlap.join(", "),quality,discoveryType:owners.length?"forgotten":"new"};
 const little=playtime<=600*libs.length&&(history?.maxPlaytime||0)<=1200;
 if(quality.positive===null){g.discoveryNote="Avaliações indisponíveis · sugestão alternativa";unrated.push(g)}
 else if(quality.positive>=80&&quality.reviews>=20&&little)confirmed.push(g);
 else{g.discoveryNote=!little?"Vale jogar novamente":"Critérios ampliados · avaliações verificadas";alternatives.push(g)}
 }catch{errors++}finally{inspected++}}));
 if(!active())return;publish();discoveryStatus(recommendations.length?recommendations.length+" sugestões encontradas · buscando mais…":"Buscando jogos compatíveis…");
 if(confirmed.filter(pcAllowed).length>=12||(i>=48&&[...confirmed,...alternatives].filter(pcAllowed).length>=8)||(i>=96&&recommendations.filter(pcAllowed).length>=6))break;
 if(i+8<candidates.length)await new Promise(r=>setTimeout(r,80));
 }
 if(active()){
 // Last resort: previously verified compatible library games. Never invent reviews or capacity.
 if(!recommendations.length){for(const g of games.filter(g=>g.checked&&!g.lookupError&&g.multiplayer!==false&&fits(g.caps??catalog[g.appid])).sort((a,b)=>b.owners.length-a.owners.length||b.playtime-a.playtime).slice(0,6)){if(badReviews&&unrated.some(x=>String(x.appid)===String(g.appid)))continue;try{const q=await api("discovery/quality",{id:g.appid});if(q.positive!==null&&q.positive<70)continue;unrated.push({...g,quality:q,discoveryType:"forgotten",discoveryNote:q.positive===null?"Avaliações indisponíveis · alternativa compatível":"Vale jogar novamente",affinity:0})}catch{}}if(active())publish()}
 if(!active())return;
 discoveryStatus(recommendations.length?"Sugestões prontas.":"Nenhum jogo compatível encontrado. Tente buscar novamente.");
 }
 }catch(e){if(active())discoveryStatus("Não foi possível concluir a busca: "+e.message)}
 finally{if(active()){discoveryBusy=false;discoveryButton();queueRender()}}
}
$("discoverGames")?.addEventListener("click",()=>{if(!discoveryBusy&&discoveryLibraries)void recommend(discoveryLibraries,version)});

const visibleLimits={};let renderTimer=null;function queueRender(){if(renderTimer)return;renderTimer=setTimeout(()=>{renderTimer=null;render()},900)}
function renderAffinity(){
 const root=$("affinityList"),panel=$("affinityPanel");if(!root||!panel)return;root.replaceChildren();
 const eligible=games.filter(g=>g.checked&&!g.lookupError&&multiplayerAllowed(g)&&pcAllowed(g)&&g.playtime>=600&&(missing(g)===0||(group.length>4&&missing(g)===1))&&Object.entries(g.caps??catalog[g.appid]??{}).some(([m,n])=>["coop","pvp","online"].includes(m)&&Number.isFinite(n)&&n>=group.length));
 panel.hidden=false;
 if(!eligible.length){root.append(node("p",checking||verifiedVersion!==version?"Analisando a compatibilidade e o histórico do grupo…":"Nenhum jogo elegível para recomendar neste grupo.","affinity-empty"));return}
 const maxHours=Math.max(1,...eligible.map(g=>Math.log1p(g.playtime/60))),maxRecent=Math.max(1,...eligible.map(g=>Math.log1p((g.recent||0)/60)));
 const ranked=eligible.map(g=>({g,score:Math.round(100*(.45*g.owners.length/group.length+.25*Math.log1p(g.playtime/60)/maxHours+.15*Math.log1p((g.recent||0)/60)/maxRecent+.15*(g.activePlayers||0)/group.length))})).sort((a,b)=>b.g.playtime-a.g.playtime||b.score-a.score||a.g.name.localeCompare(b.g.name,"pt-BR")).slice(0,3);
 const fmt=n=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1}).format(n);
 for(const {g,score} of ranked){const row=node("article",null,"affinity-row"+(missing(g)?" needs-copy":"")),art=node("img");art.alt="";art.loading="lazy";art.src=g.details?.header_image||"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+g.appid+"/header.jpg";art.onerror=()=>{art.onerror=null;art.src="/cover-placeholder.svg"};const info=node("div",null,"affinity-info"),head=node("div",null,"affinity-row-head"),scoreText=node("strong",score+"%","affinity-score");head.append(node("h3",g.name),scoreText);const bar=node("div",null,"affinity-track"),fill=node("div",null,"affinity-fill");fill.style.width=score+"%";bar.setAttribute("role","meter");bar.setAttribute("aria-label","Afinidade estimada");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");bar.setAttribute("aria-valuenow",String(score));bar.append(fill);const meta=node("div",null,"affinity-meta");meta.append(node("span",missing(g)?"Falta para "+group.filter(p=>!g.owners.includes(p.steamid)).map(p=>p.personaname).join(", "):"Todos possuem","affinity-ownership"),node("span",fmt(g.playtime/60)+" h no grupo"));info.append(head,bar,meta);pcWarningBox(g,info);const link=node("a",missing(g)?"Ver na Steam ↗":"Jogar agora","button affinity-action");link.href=missing(g)?"https://store.steampowered.com/app/"+g.appid+"/":"steam://run/"+g.appid;if(missing(g)){link.target="_blank";link.rel="noopener noreferrer"}labelIcon(link,missing(g)?"cart":"play",link.textContent.replace(" ↗",""));row.append(art,info,link);root.append(row)}
}
function render(){if($("results").hidden)return;renderAffinity();const common=games.filter(g=>!missing(g)&&pcAllowed(g)),ready=common.filter(compatible),suggest=games.filter(g=>missing(g)&&compatible(g)&&pcAllowed(g));$("stats").replaceChildren();const verified=games.filter(g=>g.checked||g.multiplayer===false||(catalog[g.appid]&&Object.keys(catalog[g.appid]).length===0)).length;const onlineReady=ready.filter(g=>g.checked&&!g.lookupError&&Object.entries(g.caps??catalog[g.appid]??{}).some(([m,n])=>["coop","pvp","online"].includes(m)&&n>=group.length));const oneCopy=suggest.filter(g=>g.checked&&!g.lookupError&&missing(g)===1&&Object.entries(g.caps??catalog[g.appid]??{}).some(([m,n])=>["coop","pvp","online"].includes(m)&&n>=group.length));for(const [n,l,desc,symbol] of [[onlineReady.length,"Prontos para jogar","Todos possuem e podem jogar juntos","gamepad"],[oneCopy.length,"Falta apenas 1 cópia","Só um integrante precisa adquirir o jogo","cart"],[verified+" / "+games.length,"Jogos analisados","Verificação de compatibilidade","search"]]){const e=node("div",null,"stat"),label=node("small",null,"stat-label");labelIcon(label,symbol,l);e.append(label,node("strong",n),node("p",desc,"stat-description"));$("stats").append(e)}
const q=$("search").value.toLowerCase();const matches=g=>pcAllowed(g)&&multiplayerAllowed(g)&&g.name.toLowerCase().includes(q);const sort=(a,b)=>b.playtime-a.playtime||a.name.localeCompare(b.name,'pt-BR');const sections=[["Em comum",ready.filter(matches).sort(sort)],["Falta comprar",suggest.filter(matches).sort(sort)],["Não compatíveis",games.filter(g=>matches(g)&&!!(g.caps??catalog[g.appid])&&Object.keys(g.caps??catalog[g.appid]).length&&!compatible(g)).sort(sort)],["Pesquisa",games.filter(g=>matches(g)&&g.checked&&!(g.caps??catalog[g.appid])&&g.multiplayer!==false).sort(sort)],...(discoveryStarted?[["Sugestões para o grupo",recommendations.filter(g=>pcAllowed(g)&&multiplayerAllowed(g)&&compatible(g))]]:[])];const root=$("games"),track=$("discoveryTrack"),carousel=$("discoveryCarousel");const previousScroll=track.scrollLeft;root.replaceChildren();track.replaceChildren();carousel.hidden=!discoveryStarted;root.classList.remove("games");for(const [label,list] of sections){const section=node("section");section.style.margin="28px 0 40px";const heading=node("h2",label+" ("+list.length+")");heading.style.marginBottom="16px";const isDiscovery=label==="Sugestões para o grupo";const grid=isDiscovery?track:node("div",null,"games");if(!isDiscovery)section.append(heading);if(label==="Jogos esquecidos na biblioteca"||label==="Novos jogos para descobrir"){const desc=node("p",label==="Jogos esquecidos na biblioteca"?"Jogos da biblioteca para descobrir ou voltar a jogar.":"Novos títulos compatíveis, priorizando boas avaliações.");desc.style.marginBottom="12px";section.append(desc)}if(!isDiscovery){section.append(grid);root.append(section)}for(const g of list.slice(0,visibleLimits[label]||36)){const ok=compatible(g),m=missing(g),el=node("article",null,"game "+(ok?(m?"missing":"ok"):"")),img=node("img");img.loading="lazy";img.alt="Capa de "+g.name;const id=String(g.appid);const coverUrls=[g.details?.header_image,"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+id+"/header.jpg","https://cdn.akamai.steamstatic.com/steam/apps/"+id+"/header.jpg","https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg","https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+id+"/capsule_616x353.jpg"].filter(Boolean);let coverIndex=0;img.onerror=()=>{coverIndex++;if(coverIndex<coverUrls.length){img.src=coverUrls[coverIndex];return}img.onerror=null;img.src="/cover-placeholder.svg"};img.src=coverUrls[0];const body=node("div",null,"body");const titleRow=node("div",null,"game-title-row"),heart=setIcon(node("button",null,"favorite-toggle"),"heart",favorites.some(x=>String(x.appid)===String(g.appid)));heart.type="button";heart.setAttribute("aria-label","Alternar favorito: "+g.name);heart.title="Favorito";heart.onclick=()=>{toggleFavorite(g);setIcon(heart,"heart",favorites.some(x=>String(x.appid)===String(g.appid)))};titleRow.append(node("h3",g.name),heart);const flag=node("div",ok?(m?"Faltam "+m+" cópia(s)":"Compatível com "+size+" jogadores"):(g.caps??catalog[g.appid])?"Não compatível neste filtro":g.checking?"Consultando fontes…":g.multiplayer?"Multiplayer":"","flag");if(flag.textContent)decorate(flag,ok?(m?"cart":"shield"):g.checking?"refresh":"gamepad");body.append(titleRow,flag);pcWarningBox(g,body);const caps=g.caps??catalog[g.appid];if(caps&&Object.keys(caps).length){const modes=node("div",null,"capacity-modes");modes.style.cssText="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0";for(const [k,v] of Object.entries(caps)){const label=({coop:"Co-op",pvp:"PvP",local:"Local",online:"Online",lan:"LAN"})[k]||k;const chip=node("span",null,"capacity-mode");chip.style.cssText="display:inline-flex;align-items:center;gap:5px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:12px;line-height:1.2;color:var(--muted)";chip.title=label+": até "+v+" jogadores";chip.setAttribute("aria-label",chip.title);const modeIcon=icon("users");const count=node("strong",String(v));count.style.color=v>=size?"var(--green)":"var(--muted)";chip.append(modeIcon,count,node("span",label));modes.append(chip)}body.append(modes)}if(!caps){const research=node("a","Pesquisar capacidade ↗");research.href="https://www.google.com/search?q="+encodeURIComponent(g.name+" maximum players online co-op multiplayer PC");research.target="_blank";research.rel="noopener noreferrer";body.append(research)}if(g.quality){const quality=node("div",null,"discovery-quality");quality.append(node("strong",g.discoveryType==="forgotten"?(g.owners.length===group.length?"Todos possuem · pouco explorado":"Já está na biblioteca de "+g.owners.length+" integrante(s)"):"Novo para o grupo"));quality.append(decorate(node("span",g.quality.positive===null?"Avaliações indisponíveis":g.quality.positive+"% positivas · "+g.quality.reviews.toLocaleString("pt-BR")+" avaliações"),"check"));if(g.quality.players!==null)quality.append(decorate(node("span",g.quality.players.toLocaleString("pt-BR")+" jogadores agora"),"users"));if(g.quality.recentReviews!==null)quality.append(node("span",g.quality.recentReviews.toLocaleString("pt-BR")+" avaliações recentes (consulta Steam)"));body.append(quality)}if(g.discoveryNote)body.append(node("small",g.discoveryNote,"discovery-note"));if(g.reason){const reason=node("small","Afinidade com: "+g.reason);body.append(reason)}ownership(g,body);if(g.owners.length){const hours=node("small",new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1}).format(g.playtime/60)+" h jogadas pelo grupo");hours.title="Soma das horas registradas na Steam de todos os integrantes";decorate(hours,"clock");body.append(hours)}const pricing=g.pricing||(g.details?.free?{free:true}:g.details?.price?{price:g.details.price,discount:g.details.discount}:null);const priceRow=node("div",null,"price-row");priceRow.style.cssText="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 8px";if(pricing?.discount>0){const discount=node("strong","-"+pricing.discount+"%");discount.style.cssText="color:#b6ef81;background:#315329;padding:5px 7px;border-radius:5px";priceRow.append(discount);if(pricing.original){const original=node("s",pricing.original);original.style.color="var(--muted)";priceRow.append(original)}}const price=node("strong",pricing?.free?"Gratuito":pricing?.price||(g.priceDone?"Ver preço na Steam":"Buscando preço…"));price.style.fontSize="15px";priceRow.append(price);body.append(priceRow);const canPlay=ok&&!m,action=canPlay?"Jogar agora":!ok?"Ver na Steam":pricing?.free?"Jogar na Steam":"Adicionar ao carrinho";const link=node("a",null,"button");link.href=canPlay?"steam://run/"+g.appid:"https://store.steampowered.com/app/"+g.appid+"/?cc=br";if(!canPlay)link.target="_blank";link.rel="noopener noreferrer";link.title=action;link.setAttribute("aria-label",action+": "+g.name);link.style.cssText="width:100%;min-height:40px;text-align:center;margin-top:8px;font-size:12px";labelIcon(link,canPlay?"play":!ok?"external":pricing?.free?"play":"cart",action);body.append(link);el.append(img,body);grid.append(el)}if(!list.length&&!isDiscovery)grid.append(node("p","Nenhum jogo nesta categoria."));if(!isDiscovery&&list.length>(visibleLimits[label]||36)){const more=decorate(node("button","Mostrar mais"),"down");more.style.marginTop="14px";more.onclick=()=>{visibleLimits[label]=(visibleLimits[label]||36)+36;render()};section.append(more)}}track.scrollLeft=previousScroll;updateDiscoveryArrows();}
function updateDiscoveryArrows(){const t=$("discoveryTrack");$("discoveryPrev").disabled=t.scrollLeft<2;$("discoveryNext").disabled=t.scrollLeft+t.clientWidth>=t.scrollWidth-2;}
for(const [id,dir] of [["discoveryPrev",-1],["discoveryNext",1]])$(id).onclick=()=>{const t=$("discoveryTrack"),card=t.querySelector(".game");t.scrollBy({left:dir*((card?.getBoundingClientRect().width||t.clientWidth)+16),behavior:"smooth"})};$("discoveryTrack").addEventListener("scroll",updateDiscoveryArrows,{passive:true});window.addEventListener("resize",updateDiscoveryArrows);
$("search").oninput=render;$("mode").onchange=render;$("more").hidden=false;$("more").onclick=()=>verifyMore();
let priceRun=0;
async function loadPrices(){
 const run=++priceRun,v=version;
 const list=games.filter(g=>isGame(g)&&(compatible(g)||g.multiplayer||g.owners.length===group.length)).sort((a,b)=>missing(a)-missing(b)||b.playtime-a.playtime);
 for(let i=0;i<list.length;i+=20){
 if(v!==version||run!==priceRun)return;
 const batch=list.slice(i,i+20);
 try{const d=await api("prices",{ids:batch.map(g=>g.appid).join(",")});for(const g of batch){if(d[g.appid])g.pricing=d[g.appid];g.priceDone=true}}catch{for(const g of batch)g.priceDone=true}
 if(v!==version)return;queueRender();
 if(i+20<list.length)await new Promise(r=>setTimeout(r,250));
 }
 const missingPrices=list.filter(g=>!g.pricing&&!g.details);
 for(let i=0;i<missingPrices.length;i+=2){
 if(v!==version||run!==priceRun)return;
 await Promise.all(missingPrices.slice(i,i+2).map(async g=>{try{g.details=await api("game",{id:g.appid})}catch{}}));
 if(v!==version)return;render();
 if(i+2<missingPrices.length)await new Promise(r=>setTimeout(r,1000));
 }
}
let checking=false,verifiedVersion=-1,creatingVote=false;
function updateVoteAvailability(){const b=$("createVote");const ready=verifiedVersion===version&&!checking&&!busy&&!$("results").hidden;const eligible=ready&&games.some(g=>g.checked&&!g.lookupError&&multiplayerAllowed(g)&&pcAllowed(g)&&g.playtime>=600&&(missing(g)===0||(group.length>4&&missing(g)===1))&&Object.entries(g.caps??catalog[g.appid]??{}).some(([mode,n])=>["coop","pvp","online"].includes(mode)&&Number.isFinite(n)&&n>=group.length));b.disabled=creatingVote||!eligible;labelIcon(b,creatingVote||!ready?"refresh":"vote",creatingVote?"Criando votação…":!ready?"Verificando jogos…":eligible?"Criar votação e compartilhar":"Nenhum jogo elegível para votação");}
async function verifyMore(){
 if(checking)return;
 const v=version;
 const pending=games.filter(g=>!g.checked&&(!catalog[g.appid]||Object.keys(catalog[g.appid]).length>0)).sort((a,b)=>missing(a)-missing(b)||b.playtime-a.playtime);
 if(!pending.length){verifiedVersion=v;labelIcon($("more"),"check","Consultas concluídas");updateVoteAvailability();return}
 checking=true;verifiedVersion=-1;updateVoteAvailability();$("more").disabled=true;let count=0;
 try{
 for(let i=0;i<pending.length;i+=6){
 if(v!==version)break;
 const batch=pending.slice(i,i+6);batch.forEach(g=>g.checking=true);
 labelIcon($("more"),"refresh","Verificando "+count+" / "+pending.length);queueRender();
 await Promise.all(batch.map(async g=>{try{
 const d=await api("capacity",{id:g.appid});
 if(d.multiplayer===false){g.caps={}}else if(d.caps!==null&&d.caps!==undefined){g.caps={...d.caps,...(catalog[g.appid]||{})};if(Number(g.appid)===730)g.caps={pvp:5};g.source=d.source;g.sourceName=d.sourceName}
 g.multiplayer=d.multiplayer; if(d.details)g.details=d.details;
 g.checked=true;
 }catch{g.checked=true;g.lookupError=true}finally{g.checking=false;count++}}));
 if(v!==version)break;
 labelIcon($("more"),"refresh","Verificando "+count+" / "+pending.length);
 queueRender();if(i+6<pending.length)await new Promise(r=>setTimeout(r,350));
 }
 }finally{
 checking=false;$("more").disabled=false;
 if(v===version){verifiedVersion=v;updateVoteAvailability();labelIcon($("more"),"refresh","Repetir consultas sem resultado");$("more").onclick=()=>{games.filter(g=>g.lookupError||(!g.caps&&!catalog[g.appid])).forEach(g=>{g.checked=false;g.lookupError=false});void verifyMore()};render()}
 else if(!$("results").hidden)void verifyMore();
 }
}
$("compare").onclick=async()=>{if(busy)return;if(group.length<2){status("Adicione pelo menos dois perfis.");return}busy=true;verifiedVersion=-1;updateVoteAvailability();$("compare").disabled=true;const v=version,players=[...group];try{status("Consultando bibliotecas…");const libs=await Promise.all(players.map(async p=>{try{return await api("library",{id:p.steamid})}catch(e){throw Error(p.personaname+": "+e.message)}}));if(v!==version)return;const map=new Map;libs.forEach((lib,i)=>lib.forEach(g=>{if(!map.has(g.appid))map.set(g.appid,{appid:g.appid,name:g.name||"App "+g.appid,owners:[],playtime:0,recent:0,activePlayers:0});const x=map.get(g.appid);x.owners.push(players[i].steamid);x.playtime+=g.playtime_forever||0;x.recent+=g.playtime_2weeks||0;if((g.playtime_forever||0)>0)x.activePlayers++}));games=[...map.values()].filter(g=>g.playtime>=600&&isGame(g));$("results").hidden=false;$("emptyState").hidden=true;status("Comparação concluída.");discoveryLibraries=libs;discoveryBusy=false;discoveryStarted=false;recommendationRun++;recommendations=[];discoveryStatus("");discoveryButton();render();void refreshPC();void verifyMore().finally(()=>{if(v===version)void loadPrices()});void loadPrices()}catch(e){status(e.message)}finally{busy=false;$("compare").disabled=false;updateVoteAvailability()}};
function saveLastGroup(){try{recentMembers=[...new Set([...group.map(p=>p.steamid),...recentMembers])].slice(0,500);localStorage.setItem("st:"+accountKey+":recentMembers",JSON.stringify(recentMembers));localStorage.setItem("st:"+accountKey+":lastGroup",JSON.stringify(group.map(p=>({steamid:p.steamid,personaname:p.personaname,avatar:p.avatar,avatarfull:p.avatarfull}))))}catch{}}

// Hardware profile UI and per-group compatibility.
let pcProfiles={},pcRun=0,pcSelf=null,pcPrefs={enabled:false,scope:"group",level:"minimum"};
function pcPreferences(){
 try{const p=JSON.parse(localStorage.getItem("st:"+accountKey+":hardwareFilter")||"null");if(p)pcPrefs={enabled:p.enabled===true,scope:p.scope==="me"?"me":"group",level:p.level==="recommended"?"recommended":"minimum"}}catch{}
 $("hardwareEnabled").checked=pcPrefs.enabled;$("hardwareScope").value=pcPrefs.scope;$("hardwareLevel").value=pcPrefs.level;pcControls();
}
function pcControls(){
 $("hardwareScope").disabled=!pcPrefs.enabled;$("hardwareLevel").disabled=!pcPrefs.enabled;
}
function pcPlayers(){return pcPrefs.scope==="me"?[ownProfile||{steamid:accountKey,personaname:"Seu PC"}]:group}
const pcWarningCache=new WeakMap();
function pcWarnings(g,players=group){const old=pcWarningCache.get(g),req=g.details?.requirements;const key=players.map(p=>p.steamid).join(",");if(old&&old.req===req&&old.profiles===pcProfiles&&old.key===key)return old.warnings;const warnings=hardwareWarnings(req,pcProfiles,players);pcWarningCache.set(g,{req,profiles:pcProfiles,key,warnings});return warnings}
function pcAllowed(g){return !pcPrefs.enabled||!pcWarnings(g,pcPlayers()).some(w=>w.level==="minimum"||pcPrefs.level==="recommended")}
function pcWarningBox(g,body){for(const w of pcWarnings(g)){const e=node("div",null,"hardware-warning "+w.level);const title=node("strong",w.name+" · "+(w.level==="minimum"?"Pode não rodar":"Possível baixo desempenho"));e.append(title,node("small",w.reasons.join(" · ")));body.append(e)}}
async function refreshPC(){
 const run=++pcRun,ids=group.map(p=>p.steamid),v=version;
 pcProfiles=pcSelf&&accountKey!=="guest"?{[accountKey]:pcSelf}:{};
 if(accountKey==="guest"){ $("hardwareStatus").textContent="Entre com a Steam para usar configurações salvas.";return}
 try{
 const result=ids.length?await api("hardware/group",{ids:ids.join(",")}):{};
 if(run!==pcRun||v!==version)return;
 pcProfiles={...result,...(pcSelf?{[accountKey]:pcSelf}:{})};
 $("hardwareStatus").textContent="";
 }catch{if(run!==pcRun||v!==version)return;$("hardwareStatus").textContent="Não foi possível consultar os PCs dos amigos."}
 if(run===pcRun&&v===version){render();updateVoteAvailability()}
}
async function pcRequest(method="GET",data){const res=await fetch("/api/hardware/me",{method,headers:{"Content-Type":"application/json"},...(data?{body:JSON.stringify(data)}:{})});const d=await res.json();if(!res.ok)throw Error(d.error||"Não foi possível acessar o perfil.");return d}
function fillPC(p){$("hardwareCPU").value=p?.cpu||"";$("hardwareGPU").value=p?.gpu||"";$("hardwareRAM").value=p?.ram||"";$("hardwareVRAM").value=p?.vram||"";$("hardwareResolution").value=p?.resolution||"1080";$("hardwareShared").checked=p?p.shared===true:false;$("hardwareDelete").disabled=!p}
function pcFormBusy(b){$("hardwareSave").disabled=b;$("hardwareDelete").disabled=b||!pcSelf}
for(const key of ["cpu","gpu"]){const list=$(key==="cpu"?"hardwareCPUList":"hardwareGPUList");for(const value of hardwareOptions[key]){const o=document.createElement("option");o.value=value;list.append(o)}}
$("profileButton").onclick=async()=>{
 if(accountKey==="guest"){location.href="/auth/login";return}
 closeNav();$("hardwareIdentity").textContent=ownProfile?.personaname||"Conta Steam vinculada";$("hardwareProfile").showModal();$("hardwareFormStatus").textContent="Carregando configuração…";pcFormBusy(true);
 try{pcSelf=await pcRequest();fillPC(pcSelf);$("hardwareFormStatus").textContent=""}catch(e){$("hardwareFormStatus").textContent=e.message}finally{pcFormBusy(false)}
};
$("hardwareClose").onclick=()=>$("hardwareProfile").close();
$("hardwareForm").onsubmit=async e=>{e.preventDefault();pcFormBusy(true);$("hardwareFormStatus").textContent="Salvando…";
 try{pcSelf=await pcRequest("POST",{cpu:$("hardwareCPU").value,gpu:$("hardwareGPU").value,ram:Number($("hardwareRAM").value),vram:Number($("hardwareVRAM").value),resolution:$("hardwareResolution").value,shared:$("hardwareShared").checked});fillPC(pcSelf);$("hardwareFormStatus").textContent="Configuração salva na sua conta Steam.";void refreshPC()}catch(e){$("hardwareFormStatus").textContent=e.message}finally{pcFormBusy(false)}};
$("hardwareDelete").onclick=async()=>{if(!confirm("Excluir sua configuração de PC?"))return;pcFormBusy(true);try{await pcRequest("DELETE");pcSelf=null;fillPC(null);$("hardwareFormStatus").textContent="Configuração excluída.";void refreshPC()}catch(e){$("hardwareFormStatus").textContent=e.message}finally{pcFormBusy(false)}};
for(const id of ["hardwareEnabled","hardwareScope","hardwareLevel"])$(id).onchange=()=>{pcPrefs={enabled:$("hardwareEnabled").checked,scope:$("hardwareScope").value,level:$("hardwareLevel").value};try{localStorage.setItem("st:"+accountKey+":hardwareFilter",JSON.stringify(pcPrefs))}catch{}pcControls();render();updateVoteAvailability()};

(async()=>{try{const me=await api("me");loadSaved(me.id);pcPreferences();if(me.id){try{pcSelf=await pcRequest()}catch{}}if(me.id){labelIcon($("login"),"logout","Sair da Steam");$("login").href="/auth/logout";try{ownProfile=await api("profile",{q:me.id})}catch{}drawFriends();void loadFriends()}const key="st:"+accountKey+":lastGroup";let last=null;try{last=JSON.parse(localStorage.getItem(key))}catch{}if(Array.isArray(last)){group=last.filter(p=>p&&/^\d{17}$/.test(p.steamid)&&typeof p.personaname==="string").slice(0,8);drawGroup();if(group.length){void loadFriends();const previous=group.slice();const fresh=await Promise.all(previous.map(p=>api("profile",{q:p.steamid}).catch(()=>p)));if(group.length===previous.length&&group.every((p,i)=>p.steamid===previous[i].steamid)){group=fresh;drawGroup()}}}else if(me.id){add(ownProfile||await api("profile",{q:me.id}))}}catch(e){status(e.message)}})();


const panel=$("groupPanel"),expand=$("expandGroup"),anchor=$("groupAnchor");
let override=null,lastPinned=false,scheduled=false;
function updatePanel(){const pinned=anchor.getBoundingClientRect().top<0;if(pinned!==lastPinned){override=null;lastPinned=pinned}const compact=false;panel.classList.toggle("compact",compact);expand.setAttribute("aria-expanded",String(!compact));expand.setAttribute("aria-label",compact?"Expandir configuração":"Recolher configuração")}
expand.onclick=()=>{override=!panel.classList.contains("compact");updatePanel()};
window.addEventListener("scroll",()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;updatePanel()})}},{passive:true});updatePanel();

function clearVoteLink(){$("voteLink").value="";for(const id of ["voteLink","copyVote","openVote"])$(id).hidden=true;$("voteStatus").textContent=""}
$("createVote").onclick=async()=>{if(verifiedVersion!==version||checking||busy||creatingVote)return;const b=$("createVote"),v=version;creatingVote=true;updateVoteAvailability();clearVoteLink();try{const ordered=[...games].filter(g=>g.checked&&!g.lookupError&&multiplayerAllowed(g)&&pcAllowed(g)&&g.playtime>=600&&Object.entries(g.caps??catalog[g.appid]??{}).some(([mode,n])=>["coop","pvp","online"].includes(mode)&&Number.isFinite(n)&&n>=group.length)).sort((a,b)=>b.playtime-a.playtime||a.name.localeCompare(b.name,"pt-BR"));const list=ordered.filter(g=>missing(g)===0||(group.length>4&&missing(g)===1)).map(g=>({id:g.appid,name:g.name,section:missing(g)?"Sugestões":"Em comum",playtime:g.playtime,missingPlayers:group.flatMap((p,i)=>g.owners.includes(p.steamid)?[]:[i])}));if(!list.length)throw Error("Nenhum jogo elegível. Aguarde a verificação de compatibilidade.");if(list.length>3000)throw Error("A sala suporta até 3.000 jogos.");const res=await fetch("/api/vote/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({players:group.map(p=>({name:p.personaname,avatar:p.avatarfull||p.avatar||""})),games:list})});const d=await res.json();if(!res.ok)throw Error(d.error||"Falha ao criar sala.");if(v!==version)return;$("voteLink").value=d.url;$("openVote").href=d.url;for(const id of ["voteLink","copyVote","openVote"])$(id).hidden=false;$("voteStatus").textContent="Sala criada. Compartilhe o link com seus amigos.";try{await navigator.clipboard.writeText(d.url)}catch{}location.assign(d.url)}catch(e){$("voteStatus").textContent=e.message}finally{creatingVote=false;updateVoteAvailability()}};
$("copyVote").onclick=async()=>{try{await navigator.clipboard.writeText($("voteLink").value);$("voteStatus").textContent="Link copiado!"}catch{$("voteLink").select();$("voteStatus").textContent="Copie com Ctrl+C."}};
