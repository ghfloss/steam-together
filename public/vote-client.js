import {icon,decorate,setIcon,labelIcon} from "./icons.js?v=1";
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const room=new URLSearchParams(location.search).get("room")||"";
let voter;try{voter=localStorage.getItem("st:vote:"+room);if(!/^[a-f0-9]{32}$/.test(voter||"")){voter=crypto.randomUUID().replaceAll("-","");localStorage.setItem("st:vote:"+room,voter)}}catch{voter=crypto.randomUUID().replaceAll("-","")}
let player=null;let state=null,selected=new Set(),dirty=false,saving=false,loading=false,limit=60,mutationVersion=0,refreshTimer=null;
async function request(op,body){const res=await fetch("/api/vote/"+room+"/"+op+"?voter="+encodeURIComponent(voter),body?{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});const d=await res.json();if(!res.ok)throw Error(d.error||"Não foi possível acessar a votação.");return d}
function participantAvatar(p){const picture=el("span",p.name.slice(0,1).toUpperCase(),"participant-avatar");if(p.avatar){const img=el("img");img.alt="";img.src=p.avatar;img.onerror=()=>img.remove();picture.append(img)}return picture}
function voteAvatars(g){const row=el("div",undefined,"result-avatars");const ids=new Set(state.votedBy?.[g.id]||[]);for(const [i,p] of state.participants.entries()){const voted=ids.has(i),slot=el("span",undefined,"result-avatar-slot"+(voted?" voted":""));slot.title=p.name+(voted?" — votou":" — não votou");slot.setAttribute("aria-label",slot.title);if(voted)slot.append(participantAvatar(p));else slot.append(icon("minus"));row.append(slot)}return row}
function roundLimit(){return state?.round===2?1:3}
function voteLabel(n){return n+" "+(n===1?"voto":"votos")}
function message(s){$("notice").textContent=revealing||["waiting","suspense","reveal","empty"].includes(phase())?"":s}
let revealing=false,revealDone=false,revealTimer=null,clockOffset=0,lastPhase=null,winnerSeen=false;
let finalistKey="";
function syncReveal(){
 const show=state.round===2&&!state.winner&&["reveal","voting","suspense"].includes(phase());
 const stage=$("runoffReveal"),cards=$("runoffCards");
 stage.hidden=!show;revealing=phase()==="reveal";
 document.body.classList.toggle("final-round",show);
 if(!show)return;
 const key=state.finalists.join(",");
 if(finalistKey!==key){
 finalistKey=key;cards.replaceChildren();
 state.finalists.forEach((id,i)=>{const g=state.games.find(x=>x.id===id);if(!g)return;
 const card=el("button",undefined,"runoff-card");card.type="button";card.dataset.id=id;
 card.style.setProperty("--reveal-delay",phase()==="reveal"?(i*650)+"ms":"0ms");
 if(phase()==="reveal")card.classList.add("deal-card");
 const img=el("img");img.alt="";const base="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+id+"/",urls=[base+"library_600x900.jpg","https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/library_600x900.jpg",base+"header.jpg","https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg","/cover-placeholder.svg"];let attempt=0;img.onerror=()=>{attempt++;if(attempt>=urls.length){img.onerror=null;return}if(attempt>=2)img.classList.add("cover-fallback");img.src=urls[attempt]};img.src=urls[0];
 card.append(img,el("strong",g.name));card.onclick=()=>toggle(id);cards.append(card);
 });
 }
 for(const card of cards.children){card.disabled=phase()!=="voting"||saving;card.setAttribute("aria-pressed",String(selected.has(card.dataset.id)))}
 $("finalConfirm").disabled=phase()!=="voting"||saving||!dirty||!selected.size;
 $("finalConfirm").hidden=phase()!=="voting";
 $("finalConfirm").textContent=state.mine?.length&&!dirty?"Voto confirmado":"Confirmar voto";
}
function phase(){return state?.phase||"waiting"}
let lastClockKey="",lastDeadlineRefresh=0;
function tickClock(){
 if(!state)return;
 const p=phase(),seconds=Math.max(0,Math.ceil(((state.deadline||0)-Date.now()-clockOffset)/1000)),joined=state.participants.filter(x=>x.claimed).length;
 const key=[p,seconds,joined,state.round,state.myPlayer].join(":");
 if(key!==lastClockKey){
 lastClockKey=key;
 $("roundClock").hidden=state.myPlayer===null||p==="finished";$("lobbyCopy").hidden=p!=="waiting";
 $("clockTitle").textContent=p==="waiting"?"Aguardando jogadores "+joined+"/"+state.players.length:p==="voting"?(state.round===2?"Rodada final":"Primeira rodada"):p==="suspense"?"Revelando resultado…":p==="empty"?"Ninguém votou nessa rodada":"Revelando finalistas";
 $("clockNumber").textContent=p==="voting"?String(seconds).padStart(2,"0"):"";
 $("clockHint").textContent=p==="waiting"?"A votação começa quando todos selecionarem seu perfil.":p==="voting"?"Tempo restante para confirmar seu voto.":p==="empty"?"Reinicie a rodada para tentar novamente.":"";
 $("clockProgress").hidden=p!=="voting";
 if(p==="voting")$("clockProgress").value=seconds/30;
 $("restartRound").hidden=p!=="empty";
 }
 if(state.deadline&&seconds===0&&!loading&&!saving&&Date.now()-lastDeadlineRefresh>=1000){lastDeadlineRefresh=Date.now();void refresh()}
}
setInterval(tickClock,500);
function render(){
 if(!state)return;
 player=state.myPlayer;tickClock();
 const gate=$("identityGate"),listRoot=$("identityList"),needsIdentity=player===null&&!state.winner;
 gate.hidden=!needsIdentity;$("room").hidden=needsIdentity;$("players").textContent="";
 if(needsIdentity){
 listRoot.replaceChildren();state.participants.forEach((p,i)=>{const b=el("button",undefined,"identity-option");b.type="button";b.disabled=saving||p.claimed;b.setAttribute("aria-label",p.name+(p.claimed?" — indisponível":" — selecionar perfil"));const picture=el("span",undefined,"identity-avatar");picture.textContent=p.name.slice(0,1).toUpperCase();if(p.avatar){const img=el("img");img.alt="";img.src=p.avatar;img.onerror=()=>img.remove();picture.append(img)}const info=el("span",undefined,"identity-info");info.append(el("strong",p.name),el("small",p.voted?"Já votou":p.claimed?"Perfil selecionado":"Disponível"));b.append(picture,info,setIcon(el("span",undefined,"identity-mark"),p.claimed?"check":"chevron"));b.onclick=()=>claimIdentity(i);listRoot.append(b)});return;
 }
 const current=$("currentIdentity");current.replaceChildren();if(player===null)current.textContent="Votação encerrada";else current.append(participantAvatar(state.participants[player]),el("span","Você: "+state.players[player]));
 const runoff=state.round===2;syncReveal();const active=phase()==="voting",blocked=!active&&!state.winner;const banner=$("runoffNotice");banner.hidden=true;
 $("runoffDrawNote").textContent=state.tiedCount>3?state.tiedCount+" jogos empataram. Três finalistas foram sorteados.":"";
 $("gameFilters").querySelector(".search-wrap").hidden=runoff;$("category").hidden=runoff;
 document.querySelector(".vote-summary").hidden=blocked||runoff&&!state.winner;$("chosen").hidden=blocked||runoff&&!state.winner;$("gamesHeading").hidden=blocked||runoff&&!state.winner;$("choices").hidden=blocked||runoff&&!state.winner;$("gameFilters").hidden=blocked||runoff&&!state.winner;
 if(runoff){$("query").value="";$("category").value="all";}
 $("gamesHeading").textContent=runoff?"Jogos finalistas":"Todos os jogos";$("selected").textContent=selected.size+"/"+roundLimit()+" selecionados";$("participants").textContent=state.voters+" de "+state.players.length+" votaram";$("rankingPanel").hidden=!state.winner;$("save").disabled=!active||revealing||saving||!dirty||player===null||!selected.size||!!state.winner;
 const attendance=$("attendance"),waiting=phase()==="waiting";attendance.hidden=waiting;document.body.classList.toggle("waiting-room",waiting);
 const lobby=$("lobbyPlayers");lobby.hidden=!waiting;lobby.replaceChildren();
 attendance.replaceChildren();
 state.participants.forEach(p=>{
 if(waiting){const tile=el("div",undefined,"lobby-player"+(p.claimed?" joined":" pending"));const photo=participantAvatar(p);const caption=el("div",undefined,"lobby-name");caption.append(el("span",p.name));if(p.claimed)caption.append(setIcon(el("span",undefined,"lobby-check"),"check"));tile.title=p.claimed?"Já entrou":"Aguardando entrada";tile.setAttribute("aria-label",p.name+" — "+tile.title);tile.append(photo,caption);lobby.append(tile)}
 else{const x=el("div",undefined,"person attendance-person"+(p.voted?" voted":""));x.append(participantAvatar(p),el("span",p.name),setIcon(el("span",undefined,"attendance-status"),p.voted?"check":"clock"));x.title=p.voted?"Já votou":"Aguardando voto";attendance.append(x)}
 });
 const winner=$("winner");winner.hidden=!state.winner;winner.replaceChildren();if(state.winner){const g=state.games.find(x=>x.id===state.winner.id);if(g){
 const art=el("div",undefined,"winner-art"),img=el("img");img.alt="";img.src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+g.id+"/library_hero.jpg";img.onerror=()=>{img.onerror=()=>{img.onerror=null;img.src="/cover-placeholder.svg"};img.src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+g.id+"/header.jpg"};art.append(img);
 const info=el("div",undefined,"winner-info");info.append(decorate(el("div","VENCEDOR DA VOTAÇÃO","winner-eyebrow"),"trophy"),el("h2",g.name,"winner-title"),el("p",voteLabel(state.winner.votes)+(state.winner.tied.length>1?" · Desempate por sorteio entre "+state.winner.tied.length+" jogos":state.winner.round===2?" · Vencedor da segunda rodada":" · Mais votado"),"winner-detail"),voteAvatars(g));
 if(g.missingPlayers?.length)info.append(el("p","Precisa comprar: "+g.missingPlayers.map(i=>state.players[i]).join(", "),"winner-missing"));
 const link=el("a",g.section==="Em comum"?"Jogar agora":"Ver na Steam","button primary");link.href=g.section==="Em comum"?"steam://run/"+g.id:"https://store.steampowered.com/app/"+g.id+"/";decorate(link,g.section==="Em comum"?"play":"cart");info.append(link);winner.append(art,info);if(!winnerSeen){winnerSeen=true;winner.classList.add("winner-revealed");winner.addEventListener("animationend",()=>winner.classList.remove("winner-revealed"),{once:true})}
 }}
 const chosen=$("chosen");chosen.replaceChildren();for(const id of selected){const game=state.games.find(g=>g.id===id);if(!game)continue;const b=el("button",game.name);b.append(icon("x"));b.type="button";b.disabled=!!state.winner;b.onclick=()=>toggle(id);chosen.append(b)}
 const rank=state.games.filter(g=>state.counts[g.id]>0).sort((a,b)=>state.counts[b.id]-state.counts[a.id]||Number(b.id===state.winner?.id)-Number(a.id===state.winner?.id)||a.name.localeCompare(b.name));
 $("leaders").replaceChildren();if(!rank.length)$("leaders").append(el("p","Nenhum voto confirmado ainda."));
 rank.forEach((g,i)=>{const row=el("div",undefined,"result-row"),head=el("div",undefined,"result-row-head");head.append(el("strong",String(i+1).padStart(2,"0"),"result-place"),el("span",g.name,"result-name"),el("strong",voteLabel(state.counts[g.id]),"result-count"));if(g.id===state.winner?.id)row.classList.add("result-first");row.append(head,voteAvatars(g));$("leaders").append(row)});
 const q=$("query").value.trim().toLowerCase(),cat=$("category").value;
 const list=state.games.filter(g=>(!runoff||state.finalists.includes(g.id))&&(cat==="all"||g.section===cat)&&g.name.toLowerCase().includes(q)).sort((a,b)=>runoff?state.finalists.indexOf(a.id)-state.finalists.indexOf(b.id):(b.playtime||0)-(a.playtime||0));
 const root=$("choices");root.replaceChildren();if(blocked||runoff&&!state.winner){$("more").hidden=true;return;}
 for(const g of list.slice(0,limit)){const card=el("button",undefined,"game vote-game");card.type="button";card.disabled=!active||revealing||!!state.winner;card.setAttribute("aria-pressed",String(selected.has(g.id)));card.onclick=()=>toggle(g.id);const img=el("img");img.alt="";img.loading="lazy";img.src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+g.id+"/header.jpg";img.onerror=()=>{img.onerror=null;img.src="/cover-placeholder.svg"};const body=el("div",undefined,"body");body.append(el("h3",g.name),el("small",g.section),el("span",state.winner?(state.counts[g.id]||0)+" voto(s)":"","vote-count"));if(Number.isFinite(g.playtime)){body.append(el("small",new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1}).format(g.playtime/60)+" h jogadas pelo grupo"))}if(g.missingPlayers?.length){const missing=el("small","Precisa comprar: "+g.missingPlayers.map(i=>state.players[i]).join(", "));missing.style.cssText="color:var(--yellow);font-weight:700";body.append(missing);const personList=el("div",undefined,"missing-people");for(const i of g.missingPlayers){const p=state.participants[i];if(!p)continue;const chip=el("div",undefined,"person");chip.append(participantAvatar(p),el("span",p.name));personList.append(chip)}body.append(personList)}card.append(img,body,setIcon(el("span",undefined,"vote-mark"),selected.has(g.id)?"check":"plus"));root.append(card)}
 $("more").hidden=blocked||runoff||revealing||list.length<=limit;
}
function toggle(id){if(phase()!=="voting"||revealing||saving||state?.winner)return;if(player===null){message("Selecione seu nome antes de votar.");$("identityList").querySelector("button:not(:disabled)")?.focus();return}if(selected.has(id))selected.delete(id);else{if(state.round===2){if(!state.finalists.includes(id))return;selected.clear()}else if(selected.size>=3){message("Você pode escolher até 3 jogos. Remova um para trocar.");return}selected.add(id)}dirty=true;message("Confirme seus votos para enviar.");render()}
async function refresh(){if(loading||saving)return;loading=true;const revision=mutationVersion;try{const d=await request("state");clockOffset=d.serverNow?d.serverNow-Date.now():0;if(saving||revision!==mutationVersion)return;const changed=!state||JSON.stringify({...state,serverNow:0})!==JSON.stringify({...d,serverNow:0});const roundChanged=!!state&&(state.round||1)!==(d.round||1);state=d;if(roundChanged){dirty=false;selected=new Set(d.mine);$("query").value="";$("category").value="all";limit=60;}if(d.winner){dirty=false;selected=new Set(d.mine)}else if(!dirty)selected=new Set(d.mine);if(changed)render();else tickClock();if(d.winner)message("Votação encerrada!");else if(!dirty&&d.mine?.length)message("Votos confirmados. Aguardando os demais jogadores…");else if(!dirty)message(d.round===2?"Empate! Escolha um dos jogos finalistas.":"")}catch(e){if(revision===mutationVersion&&!saving)message("Reconectando à sala… "+e.message)}finally{loading=false}}
$("save").onclick=async()=>{if(phase()!=="voting"||revealing||saving||player===null||state.winner||!selected.size)return;saving=true;mutationVersion++;render();try{const previousRound=state.round||1;state=await request("vote",{voter,player,round:previousRound,ids:[...selected]});selected=new Set(state.mine);dirty=false;if((state.round||1)!==previousRound){$("query").value="";$("category").value="all";limit=60;message("Empate! Escolha um dos jogos finalistas.")}else message(state.winner?"Votação encerrada!":"Votos confirmados! Você pode alterar sua escolha até o encerramento.")}catch(e){message(e.message)}finally{saving=false;render();void refresh()}};
async function claimIdentity(candidate){if(saving||!state||state.myPlayer!==null||state.winner)return;saving=true;mutationVersion++;render();try{state=await request("claim",{voter,player:candidate});player=state.myPlayer;selected=new Set(state.mine);dirty=false;message("Nome vinculado. Escolha até três jogos.")}catch(e){message(e.message);try{state=await request("state")}catch{}}finally{saving=false;render();void refresh()}}
$("lobbyCopy").onclick=async()=>{const b=$("lobbyCopy");try{await navigator.clipboard.writeText(location.href);b.textContent="Link copiado!";setTimeout(()=>{b.textContent="Copiar link da votação"},1800)}catch{b.textContent="Copie o endereço da página"}};
$("finalConfirm").onclick=()=>{$("save").click()};
$("restartRound").onclick=async()=>{if(saving)return;saving=true;mutationVersion++;try{state=await request("restart",{voter});clockOffset=state.serverNow-Date.now();selected=new Set();dirty=false;render()}catch(e){$("clockHint").textContent=e.message}finally{saving=false;render();void refresh()}};
$("query").oninput=$("category").onchange=()=>{limit=60;render()};$("more").onclick=()=>{limit+=60;render()};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(location.href);message("Link copiado!")}catch{message("Copie o endereço da barra do navegador.")}};
if(/^[a-f0-9]{32}$/.test(room)){async function poll(){try{await refresh()}finally{refreshTimer=setTimeout(poll,2000)}}void poll();window.addEventListener("focus",()=>void refresh());window.addEventListener("online",()=>void refresh());window.addEventListener("pageshow",()=>void refresh());document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh()});}else message("Link de votação inválido.");
