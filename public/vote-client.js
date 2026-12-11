const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const room=new URLSearchParams(location.search).get("room")||"";
let voter;try{voter=localStorage.getItem("st:vote:"+room);if(!/^[a-f0-9]{32}$/.test(voter||"")){voter=crypto.randomUUID().replaceAll("-","");localStorage.setItem("st:vote:"+room,voter)}}catch{voter=crypto.randomUUID().replaceAll("-","")}
let player=null;let state=null,selected=new Set(),dirty=false,saving=false,loading=false,limit=60;
async function request(op,body){const res=await fetch("/api/vote/"+room+"/"+op+"?voter="+encodeURIComponent(voter),body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});const d=await res.json();if(!res.ok)throw Error(d.error||"Não foi possível acessar a votação.");return d}
function message(s){$("notice").textContent=s}
function render(){
 if(!state)return;
 $("room").hidden=false;$("players").textContent=state.players.join(" · ");
 $("selected").textContent=selected.size+"/3 selecionados";$("participants").textContent=state.voters+" participante(s) votaram";$("save").disabled=saving||!dirty||player===null;
 const identity=$("identity");identity.replaceChildren(new Option("Selecione seu nome",""));state.participants.forEach((p,i)=>{const opt=new Option(p.name+(p.voted?" · votou":p.claimed?" · vinculado":""),String(i));opt.disabled=p.claimed&&state.myPlayer!==i;identity.add(opt)});if(state.myPlayer!==null)player=state.myPlayer;if(player!==null&&state.participants[player]?.claimed&&state.myPlayer!==player)player=null;identity.value=player===null?"":String(player);identity.disabled=saving||state.myPlayer!==null;
 const attendance=$("attendance");attendance.replaceChildren();state.participants.forEach(p=>{const x=el("span",(p.voted?"✓ ":"○ ")+p.name);x.style.color=p.voted?"var(--green)":"var(--muted)";attendance.append(x)});
 const chosen=$("chosen");chosen.replaceChildren();for(const id of selected){const game=state.games.find(g=>g.id===id);if(!game)continue;const b=el("button",game.name+" ×");b.type="button";b.onclick=()=>toggle(id);chosen.append(b)}
 const rank=state.games.filter(g=>state.counts[g.id]>0).sort((a,b)=>state.counts[b.id]-state.counts[a.id]||a.name.localeCompare(b.name)).slice(0,10);
 $("leaders").replaceChildren();if(!rank.length)$("leaders").append(el("p","Nenhum voto confirmado ainda."));
 rank.forEach((g,i)=>{const row=el("div",undefined,"leader");row.append(el("strong",String(i+1)),el("span",g.name),el("strong",state.counts[g.id]+" voto(s)"));$("leaders").append(row)});
 const q=$("query").value.trim().toLowerCase(),cat=$("category").value;
 const list=state.games.filter(g=>(cat==="all"||g.section===cat)&&g.name.toLowerCase().includes(q));
 const root=$("choices");root.replaceChildren();
 for(const g of list.slice(0,limit)){const card=el("button",undefined,"game vote-game");card.type="button";card.setAttribute("aria-pressed",String(selected.has(g.id)));card.onclick=()=>toggle(g.id);const img=el("img");img.alt="";img.loading="lazy";img.src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+g.id+"/header.jpg";img.onerror=()=>{img.onerror=null;img.src="/cover-placeholder.svg"};const body=el("div",undefined,"body");body.append(el("h3",g.name),el("small",g.section),el("span",(state.counts[g.id]||0)+" voto(s)","vote-count"));card.append(img,body,el("span",selected.has(g.id)?"✓":"+","vote-mark"));root.append(card)}
 $("more").hidden=list.length<=limit;
}
function toggle(id){if(saving)return;if(player===null){message("Selecione seu nome antes de votar.");$("identity").focus();return}if(selected.has(id))selected.delete(id);else{if(selected.size>=3){message("Você pode escolher até 3 jogos. Remova um para trocar.");return}selected.add(id)}dirty=true;message("Confirme seus votos para enviar.");render()}
async function refresh(){if(loading||saving)return;loading=true;try{const d=await request("state");if(saving)return;state=d;if(!dirty)selected=new Set(d.mine);render();if(!dirty)message("")}catch(e){message(e.message)}finally{loading=false}}
$("save").onclick=async()=>{if(saving||player===null)return;saving=true;render();try{state=await request("vote",{voter,player,ids:[...selected]});selected=new Set(state.mine);dirty=false;message("Votos confirmados! Você pode alterar sua escolha.")}catch(e){message(e.message)}finally{saving=false;render()}};
$("identity").onchange=async()=>{if(saving||state.myPlayer!==null)return;const value=$("identity").value;if(value==="")return;const candidate=Number(value);saving=true;render();try{state=await request("claim",{voter,player:candidate});player=state.myPlayer;selected=new Set(state.mine);dirty=false;message("Nome vinculado. Escolha até três jogos.")}catch(e){player=null;message(e.message)}finally{saving=false;render();void refresh()}};
$("query").oninput=$("category").onchange=()=>{limit=60;render()};$("more").onclick=()=>{limit+=60;render()};$("copy").onclick=async()=>{try{await navigator.clipboard.writeText(location.href);message("Link copiado!")}catch{message("Copie o endereço da barra do navegador.")}};
if(/^[a-f0-9]{32}$/.test(room)){void refresh();setInterval(()=>{if(!document.hidden)void refresh()},5000)}else message("Link de votação inválido.");
