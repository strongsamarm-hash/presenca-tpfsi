"use strict";
const VERSAO="7.4.0",KEY="tpfsi-v1",META="tpfsi-meta",MAXS=30,PREVIA=!!window.tpfsiPrevia,$=s=>document.querySelector(s);
const ST={P:"Presente",A:"Ausente",J:"Justificado",F:"Férias"},S1={P:"presente",A:"ausente",J:"justificado",F:"em férias",x:"sem marcação"},SN={P:"presentes",A:"ausentes",J:"justificados",F:"em férias",x:"sem marcação"},qt=(c,k)=>c[k]+" "+(c[k]==1?S1:SN)[k],PL={P:"presentes",A:"ausentes",J:"justif.",F:"férias"};
// Empresas oferecidas ao adicionar visitante. As digitadas em "Outra" entram na lista depois de usadas.
const EMPRESAS=["Termac","Constec","Higienizadora","CMPC","Montisol","Arclima","Veolia","Pillar","Iluminar","Mansev"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10),br=s=>s.split("-").reverse().join("/");
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const copia=o=>JSON.parse(JSON.stringify(o));
const semana=k=>new Date(k+"T12:00").toLocaleDateString("pt-BR",{weekday:"long"});

/* Dados. team: pessoas da lista fixa (f: foto recortada; o: foto de origem; z,x,y: zoom e centro do recorte). av: tamanho das fotos. reun: reuniões salvas. ficha: a que está sendo preenchida.
   Cada reunião guarda nome e área de quem participou, para o histórico não mudar se a lista mudar. */
let db={v:1,av:"M",team:[],reun:[],ficha:null},meta={},tab="reu",pend=null,q="",hq="",per="tudo",instalar=null,cand=null,fotoDe=null;
try{meta=JSON.parse(localStorage.getItem(META))||{}}catch(e){}
function gmeta(o){Object.assign(meta,o);try{localStorage.setItem(META,JSON.stringify(meta))}catch(e){}}
function nova(){const u=meta.ult||{};return{id:uid(),data:iso(new Date()),hora:"14:00",local:u.local||"",resp:u.resp||"",ass:"",obs:"",m:{},vis:[]}}
const tocada=f=>!!f&&!!(f.ass||f.obs||f.vis.length||Object.keys(f.m).length);

// IndexedDB guarda a cópia principal e as diárias; localStorage é o espelho imediato.
const idb=new Promise((ok,no)=>{const r=indexedDB.open("tpfsi",1);r.onupgradeneeded=()=>{r.result.createObjectStore("kv");r.result.createObjectStore("snaps")};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});idb.catch(()=>{});
const tx=async(st,modo,fn)=>{const d=await idb;return new Promise((ok,no)=>{const t=d.transaction(st,modo),r=fn(t.objectStore(st));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})};
async function guarda(k,s){await tx("snaps","readwrite",o=>o.put(s,k));const ks=(await tx("snaps","readonly",o=>o.getAllKeys())).sort();for(const x of ks.slice(0,Math.max(0,ks.length-MAXS)))await tx("snaps","readwrite",o=>o.delete(x))}
let tdb=0;
function grava(){clearTimeout(tdb);tdb=0;const s=JSON.stringify(db);tx("kv","readwrite",o=>o.put(s,"db")).then(()=>guarda(iso(new Date()),s)).catch(()=>{if(!db.ls)toast("Atenção: não foi possível salvar neste aparelho")})}
// Qualquer alteração nova encerra o "Desfazer" anterior, para ele não apagar o que veio depois.
function save(){$("#msg").style.display="none";db.ts=Date.now();let ok=false;try{localStorage.setItem(KEY,JSON.stringify(db));ok=true}catch(e){try{localStorage.removeItem(KEY)}catch(x){}}
Object.defineProperty(db,"ls",{value:ok,configurable:true,enumerable:false});clearTimeout(tdb);tdb=setTimeout(grava,ok?400:0)}
function toast(t,u,rot){const m=$("#msg");m.innerHTML=`<span>${esc(t)}</span>`;if(u){const b=document.createElement("button");b.textContent=rot||"Desfazer";b.onclick=()=>{m.style.display="none";u()};m.append(b)}m.style.display="flex";clearTimeout(m.t);m.t=setTimeout(()=>m.style.display="none",u?8000:3500)}
function desfaz(){const a=copia(db);return()=>{db=a;save();render()}}
function dialogo(tit,corpo,bts){$("#dlg").innerHTML=`<h2>${esc(tit)}</h2>${corpo}<div class="bt">${bts.map((b,i)=>`<button data-dlg="${i}" class="${b[2]||""}">${esc(b[0])}</button>`).join("")}</div>`;$("#dlg").bts=bts;if(!$("#dlg").open)$("#dlg").showModal()}

function valido(j){const ob=x=>x&&typeof x=="object"&&!Array.isArray(x),pes=m=>ob(m)&&Object.values(m).every(x=>ob(x)&&x.s in ST),tx=(o,...k)=>k.every(c=>o[c]===undefined||typeof o[c]=="string");
const vis=l=>Array.isArray(l)&&l.every(v=>ob(v)&&typeof v.n=="string"&&tx(v,"a","j")&&v.s in ST);
return ob(j)&&Array.isArray(j.team)&&j.team.every(p=>ob(p)&&typeof p.id=="string"&&typeof p.n=="string"&&tx(p,"a")&&["f","o"].every(k=>!p[k]||/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(p[k])))&&Array.isArray(j.reun)&&j.reun.every(r=>ob(r)&&typeof r.id=="string"&&/^\d{4}-\d{2}-\d{2}$/.test(r.data)&&tx(r,"hora","local","resp","ass","obs")&&Array.isArray(r.p)&&r.p.every(x=>ob(x)&&typeof x.id=="string"&&typeof x.n=="string"&&tx(x,"a","j")&&(!x.s||x.s in ST))&&vis(r.vis))&&(!j.ficha||(ob(j.ficha)&&/^\d{4}-\d{2}-\d{2}$/.test(j.ficha.data)&&pes(j.ficha.m)&&vis(j.ficha.vis)))}

// Quem aparece na ficha: a lista fixa e, ao editar uma reunião antiga, quem já saiu da lista.
function gente(f=db.ficha){const ids=new Set(db.team.map(p=>p.id)),velha=f.ed&&db.reun.find(r=>r.id==f.id);
if(!velha)return db.team;const era=new Map(velha.p.map(p=>[p.id,p]));return[...velha.p.map(p=>({...p,f:db.team.find(t=>t.id==p.id)?.f})),...db.team.filter(p=>!era.has(p.id)&&f.m[p.id])]}
function conta(l){const c={P:0,A:0,J:0,F:0,x:0};l.forEach(p=>c[p.s||"x"]++);return c}
const iniciais=n=>{const w=n.trim().split(/\s+/);return((w[0]?.[0]||"")+(w.length>1?w.at(-1)[0]:"")).toUpperCase()};
const foto=p=>p.f?`<img class="av" src="${esc(p.f)}" alt="">`:`<span class="av" aria-hidden="true">${esc(iniciais(p.n))}</span>`;
const botoes=(s,l="PAJF")=>`<div class="st ${l.length==3?"v3":""}">${[...l].map(k=>`<button class="c${k}" data-s="${k}" aria-pressed="${s==k}">${ST[k]}</button>`).join("")}</div>`;
const numeros=c=>`<div class="cont">${Object.keys(ST).filter(k=>c[k]).map(k=>`<span class="c${k}">${qt(c,k)}</span>`).join("")}${c.x?`<span style="--c:var(--mut)">${qt(c,"x")}</span>`:""}</div>`;

const TAM={P:["Pequena","42px"],M:["Média","60px"],G:["Grande","88px"]};
function render(){
document.documentElement.style.setProperty("--av",TAM[db.av]?.[1]||TAM.M[1]);
$("#tabs").innerHTML=[["reu","Reunião"],["his","Histórico"],["ind","Indicadores"],["eq","Equipe"]].map(([k,n])=>`<button data-tab="${k}" class="${tab==k?"on":""}" ${tab==k?'aria-current="page"':""}>${n}</button>`).join("");
if(!db.ficha)db.ficha=nova();aviso();({reu:telaReuniao,his:telaHistorico,ind:telaIndicadores,eq:telaEquipe,bkp:telaBackup})[tab]($("#view"))}
function ir(t){$("#msg").style.display="none";tab=t;pend=null;render();scrollTo(0,0)}

function telaReuniao(v){const f=db.ficha;
if(!db.team.length&&!f.ed){v.innerHTML=`<div class="bx"><h2>Comece pela equipe</h2><p>Cadastre quem participa da reunião de FSI, ou traga tudo de um backup.</p><div class="row"><button class="pri" data-act="varios">Cadastrar equipe</button><button data-act="imp">Importar backup</button></div></div>`+boxInstalar();return}
v.innerHTML=`<div class="topo"><button class="pri" data-act="salvar">${f.ed?"Salvar alterações":"Salvar reunião"}</button><button class="lar" data-act="pdf">Gerar PDF</button></div>`+(f.ed?`<div class="bx ed"><b>Editando a reunião de ${br(f.data)}</b><div class="row"><button data-act="cancela">Cancelar edição</button></div></div>`:"")+
`<div class="g2"><label>Data<input type="date" id="data" value="${esc(f.data)}"></label><label>Horário<input type="time" id="hora" value="${esc(f.hora)}"></label><label>Local<input id="local" list="ll" value="${esc(f.local)}" placeholder="Sala ou área" autocomplete="off"></label><label>Responsável<input id="resp" list="lr" value="${esc(f.resp)}" placeholder="Quem conduz" autocomplete="off"></label></div>
<datalist id="ll">${[...new Set(db.reun.map(r=>r.local).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join("")}</datalist><datalist id="lr">${db.team.map(p=>`<option value="${esc(p.n)}">`).join("")}</datalist>
<div class="stats" id="stats"></div>
<div class="row"><button data-act="todos">Marcar todos presentes</button><button class="f" data-act="pend" id="bpend" aria-pressed="false">Pendentes</button></div>
${gente().length>8?`<input type="search" id="q" placeholder="Buscar nome ou área" aria-label="Buscar nome ou área" value="${esc(q)}" style="margin-bottom:8px">`:""}
<div id="lista"></div>
<h2>Visitantes</h2><div id="visit"></div>
<div class="g2"><input id="vn" placeholder="Nome" aria-label="Nome do visitante" autocomplete="off"><select id="va" aria-label="Empresa do visitante">${opEmpresas()}</select></div><input id="vo" placeholder="Nome da empresa" aria-label="Nome da outra empresa" autocomplete="off" style="margin-top:8px" hidden><div class="row"><button data-act="addv">Adicionar visitante</button></div>
<h2>Registro da reunião</h2><label>Assuntos tratados<textarea id="ass" placeholder="Principais tópicos e orientações">${esc(f.ass)}</textarea></label><label style="margin-top:10px">Observações<textarea id="obs" placeholder="Opcional">${esc(f.obs)}</textarea></label>
<div class="fim"><button data-act="limpar">Limpar ficha</button></div>
<p class="n">O preenchimento fica guardado mesmo se o app fechar. A reunião só entra no histórico quando você toca em salvar.</p>`;lista()}
const cartao=p=>{const x=db.ficha.m[p.id]||{};return`<div class="p m" data-id="${esc(p.id)}"><div class="q">${foto(p)}<div><b>${esc(p.n)}</b><small>${esc(p.a)}</small></div></div>${botoes(x.s)}${x.s=="J"?`<input data-j placeholder="Motivo da justificativa" aria-label="Motivo da justificativa de ${esc(p.n)}" value="${esc(x.j)}">`:""}</div>`};
function empresas(){const l=[...EMPRESAS];for(const x of[...db.reun,db.ficha].flatMap(r=>r.vis))if(x.a&&!l.some(e=>norm(e)==norm(x.a)))l.push(x.a);return l}
const opEmpresas=()=>'<option value="">Empresa</option>'+empresas().map(e=>`<option>${esc(e)}</option>`).join("")+'<option value="+">Outra</option>';
function lista(){const f=db.ficha,l=gente().filter(p=>(!q||norm(p.n+" "+p.a).includes(norm(q)))&&(!pend||pend.has(p.id)));
$("#lista").innerHTML=l.map(cartao).join("")||`<p class="n">${pend&&!q?"Ninguém pendente. Todos foram marcados.":"Nenhum nome encontrado."}</p>`;
$("#visit").innerHTML=f.vis.map((x,i)=>`<div class="p m" data-v="${i}"><div class="q">${foto(x)}<div><b>${esc(x.n)}</b><small>${esc(x.a||"Visitante")}</small></div><button class="x" data-act="delv" aria-label="Remover ${esc(x.n)}">✕</button></div>${botoes(x.s,"PAJ")}</div>`).join("");totais()}
function totais(){const c=conta(gente().map(p=>({s:db.ficha.m[p.id]?.s})));$("#stats").innerHTML=[...Object.entries(PL),["x","pendentes"]].map(([k,n])=>`<div class="c${k}"><b>${c[k]}</b><span>${n}</span></div>`).join("");const b=$("#bpend");b.classList.toggle("pri",!!pend);b.setAttribute("aria-pressed",!!pend)}

function fecha(f){return{id:f.id,data:f.data,hora:f.hora,local:f.local.trim(),resp:f.resp.trim(),ass:f.ass.trim(),obs:f.obs.trim(),p:gente(f).map(({id,n,a})=>({id,n,a:a||"",...(f.m[id]||{})})),vis:copia(f.vis)}}
function salvar(ok){const f=db.ficha;if(!f.data)return toast("Informe a data da reunião");
const falta=gente().filter(p=>!f.m[p.id]).length,outra=db.reun.find(r=>r.data==f.data&&r.id!=f.id);
if(!ok&&falta)return dialogo(falta==1?"Falta marcar 1 pessoa":`Falta marcar ${falta} pessoas`,"<p>Quem ficar sem marcação não entra no cálculo de presença.</p>",[["Ver pendentes",()=>{pend=new Set(gente().filter(p=>!f.m[p.id]).map(p=>p.id));q="";render();$("#bpend").scrollIntoView()},"pri"],["Salvar assim mesmo",()=>salvar("p")],["Voltar"]]);
if(ok!="tudo"&&outra)return dialogo("Já existe reunião nesta data",`<p>Há uma reunião salva em ${br(f.data)}${outra.hora?" às "+esc(outra.hora):""}. Se esta for outra reunião do mesmo dia, salve como nova.</p>`,[["Salvar como nova",()=>salvar("tudo"),"pri"],["Voltar"]]);
const r=fecha(f),i=db.reun.findIndex(x=>x.id==f.id),volta=desfaz();if(i<0)db.reun.push(r);else db.reun[i]=r;gmeta({ult:{local:r.local,resp:r.resp}});db.ficha=null;q="";save();ir("his");toast(i<0?"Reunião salva":"Alterações salvas",()=>{volta();ir("reu")})}
function abrir(id){const r=db.reun.find(x=>x.id==id);if(!r)return;const vai=()=>{const m={};r.p.forEach(p=>{if(p.s)m[p.id]={s:p.s,...(p.j?{j:p.j}:{})}});db.ficha={...copia(r),m,ed:true};delete db.ficha.p;q="";save();ir("reu")};
if(tocada(db.ficha)&&db.ficha.id!=id)dialogo("Há uma ficha em andamento",`<p>A ficha de ${br(db.ficha.data)} ainda não foi salva. Se continuar, ela será descartada.</p>`,[["Voltar para a ficha",()=>ir("reu"),"pri"],["Descartar e editar",vai,"dan"],["Cancelar"]]);else vai()}

function telaHistorico(v){v.innerHTML=db.reun.length?`<input type="search" id="hq" placeholder="Buscar por data, assunto, local ou responsável" aria-label="Buscar no histórico" value="${esc(hq)}"><div id="hl" style="margin-top:10px"></div>`:`<div class="bx"><h2>Nenhuma reunião salva</h2><p>Quando você salvar uma ficha, ela aparece aqui.</p><div class="row"><button class="pri" data-tab="reu">Abrir a ficha</button></div></div>`;if(db.reun.length)hist()}
const ordem=()=>[...db.reun].sort((a,b)=>(b.data+b.hora).localeCompare(a.data+a.hora));
function hist(){$("#hl").innerHTML=ordem().filter(r=>norm([br(r.data),semana(r.data),r.local,r.resp,r.ass,r.obs].join(" ")).includes(norm(hq))).map(r=>`<div class="bx" data-r="${esc(r.id)}"><h2>${br(r.data)}${r.hora?", "+esc(r.hora):""}</h2><small class="n">${esc([semana(r.data),r.local,r.resp].filter(Boolean).join(" · "))}</small>${numeros(conta(r.p))}${r.vis.length?`<p class="n">${r.vis.length} visitante${r.vis.length>1?"s":""}</p>`:""}${r.ass?`<p>${esc(r.ass.length>160?r.ass.slice(0,160)+"…":r.ass)}</p>`:""}<div class="row"><button data-act="abrir">Abrir</button><button data-act="pdfr">PDF</button><button class="dan" data-act="exc">Excluir</button></div></div>`).join("")||'<p class="n">Nenhuma reunião encontrada.</p>'}

const taxa=c=>{const t=c.P+c.A+c.J;return t?Math.round(c.P/t*100):null},pc=n=>n===null?"–":n+"%";
function doPeriodo(){return ordem().filter(r=>per=="tudo"||r.data.startsWith(per))}
function linhas(rs){const m=new Map();rs.forEach(r=>r.p.forEach(p=>{const x=m.get(p.id)||{n:db.team.find(t=>t.id==p.id)?.n||p.n,l:[]};x.l.push(p);m.set(p.id,x)}));return[...m.values()].map(x=>({n:x.n,...conta(x.l)})).sort((a,b)=>a.n.localeCompare(b.n,"pt-BR"))}
function telaIndicadores(v){const pers=[...new Set(db.reun.flatMap(r=>[r.data.slice(0,4),r.data.slice(0,7)]))].sort().reverse();if(per!="tudo"&&!pers.includes(per))per="tudo";
if(!db.reun.length){v.innerHTML='<div class="bx"><h2>Ainda sem indicadores</h2><p>Eles aparecem depois da primeira reunião salva.</p></div>';return}
const rs=doPeriodo(),c=conta(rs.flatMap(r=>r.p)),nome=k=>k.length==4?"Ano de "+k:new Date(k+"-15T12:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
v.innerHTML=`<label>Período<select id="per"><option value="tudo">Todas as reuniões</option>${pers.map(k=>`<option value="${k}" ${k==per?"selected":""}>${nome(k)}</option>`).join("")}</select></label>
<div class="kpi"><div><b>${pc(taxa(c))}</b><span>de presença</span></div><div><b>${rs.length}</b><span>${rs.length==1?"reunião":"reuniões"}</span></div><div><b>${c.A}</b><span>${c.A==1?"ausência":"ausências"}</span></div><div><b>${c.J}</b><span>${c.J==1?"justificada":"justificadas"}</span></div></div>
<p class="n">Presença = presentes ÷ (presentes + ausentes + justificados). Férias, visitantes e pessoas sem marcação ficam fora da conta.</p>
<h2>Últimas reuniões</h2><div class="bx">${rs.slice(0,8).map(r=>{const t=taxa(conta(r.p));return`<div class="bar"><span>${br(r.data).slice(0,5)}</span><i><u style="width:${t||0}%"></u></i><b>${pc(t)}</b></div>`}).join("")}</div>
<h2>Por pessoa</h2><table><thead><tr><th>Nome</th><th>Pres.</th><th>Aus.</th><th>Just.</th><th>Fér.</th><th>%</th></tr></thead><tbody>${linhas(rs).map(x=>`<tr><td>${esc(x.n)}</td><td>${x.P}</td><td>${x.A}</td><td>${x.J}</td><td>${x.F}</td><td>${pc(taxa(x))}</td></tr>`).join("")}</tbody></table><div class="row"><button data-act="csv">Baixar planilha (CSV)</button></div>`}

function telaEquipe(v){v.innerHTML=`<div class="row"><button class="pri" data-act="addp">Adicionar pessoa</button><button data-act="varios">Adicionar várias</button></div>${db.team.length?`<div class="tm"><span id="ltm">Tamanho das fotos</span><div role="group" aria-labelledby="ltm">${Object.entries(TAM).map(([k,[n]])=>`<button data-tam="${k}" aria-pressed="${db.av==k}">${n}</button>`).join("")}</div></div><p class="n">${db.team.length} ${db.team.length==1?"pessoa":"pessoas"} na lista fixa. Toque no círculo para colocar ou ajustar a foto.</p>`:""}`+db.team.map(p=>`<div class="p q" data-id="${esc(p.id)}"><button class="bf" data-act="fotop" aria-label="${p.f?"Ajustar":"Adicionar"} foto de ${esc(p.n)}">${foto(p)}</button><div><b>${esc(p.n)}</b><small>${esc(p.a||"Sem área")}</small></div><button data-act="editp" aria-label="Editar ${esc(p.n)}">Editar</button></div>`).join("")}
/* Edição de pessoa. fotoDe é o rascunho; volta diz para onde ir depois da foto (a janela da pessoa ou direto para a lista). */
function pessoa(id,ras){const p=db.team.find(x=>x.id==id),i=db.team.indexOf(p),t=ras||(id?copia(p):{n:"",a:"",f:""});fotoDe=t;t.volta=()=>pessoa(id,t);
dialogo(id?"Editar pessoa":"Nova pessoa",`<div class="q">${foto({...t,n:t.n||"?"})}<div class="row" style="flex-wrap:wrap;margin:0"><button data-act="foto">${t.f?"Trocar foto":"Escolher foto"}</button>${t.f?'<button data-act="ajusta">Ajustar foto</button>':""}</div></div><label>Nome<input id="pn" value="${esc(t.n)}" autocomplete="off"></label><label>Área ou empresa<input id="pa" value="${esc(t.a)}" autocomplete="off"></label>${id&&db.team.length>1?`<label>Posição na lista<select id="pp">${db.team.map((_,k)=>`<option value="${k}" ${k==(t.pos??i)?"selected":""}>${k+1}</option>`).join("")}</select></label>`:""}`,
[["Salvar",()=>{lePessoa();const{n,a}=t;if(!n){toast("Informe o nome");return false}if(db.team.some(x=>x.id!=id&&norm(x.n)==norm(n)&&norm(x.a)==norm(a))){toast("Essa pessoa já está na lista");return false}const novo=limpaP({...t,id:id||uid()});if(id){db.team.splice(i,1);db.team.splice(t.pos??i,0,novo)}else db.team.push(novo);save();render()},"pri"],...(id?[["Remover da lista",()=>{const volta=desfaz();db.team.splice(i,1);if(!db.ficha.ed)delete db.ficha.m[id];save();render();toast(p.n+" saiu da lista. O histórico foi mantido.",volta)},"dan"]]:[]),["Cancelar"]])}
function lePessoa(){if(!$("#pn"))return;fotoDe.n=$("#pn").value.trim();fotoDe.a=$("#pa").value.trim();if($("#pp"))fotoDe.pos=+$("#pp").value}
const limpaP=({id,n,a,f,o,z,x,y})=>({id,n,a,f:f||"",...(f&&o?{o,z,x,y}:{})});

/* Ajuste da foto. z=1 preenche o círculo; menor que 1 mostra a foto inteira. x,y: centro do recorte, de 0 a 1. */
async function lerImg(src){const i=new Image();i.src=src;await i.decode();return i}
async function reduz(arq){const u=URL.createObjectURL(arq);try{const i=await lerImg(u),e=Math.min(1,480/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(i.naturalWidth*e));c.height=Math.max(1,Math.round(i.naturalHeight*e));const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.82)}finally{URL.revokeObjectURL(u)}}
function prende(k,img){const w=img.naturalWidth,h=img.naturalHeight,m=Math.min(w,h);k.z=Math.min(4,Math.max(m/Math.max(w,h),k.z));for(const[e,l]of[["x",w],["y",h]]){const meio=m/(2*k.z*l);k[e]=meio>=.5?.5:Math.min(1-meio,Math.max(meio,k[e]))}}
function pinta(c,img,k){const S=c.width,w=img.naturalWidth,h=img.naturalHeight,e=S/Math.min(w,h)*k.z,g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,S,S);g.drawImage(img,S/2-k.x*w*e,S/2-k.y*h*e,w*e,h*e)}
async function ajustar(src,k){const t=fotoDe;let img;try{img=await lerImg(src)}catch(e){return toast("Não foi possível ler essa imagem")}
k={z:k?.z??1,x:k?.x??.5,y:k?.y??.5};prende(k,img);const min=Math.min(img.naturalWidth,img.naturalHeight)/Math.max(img.naturalWidth,img.naturalHeight);
dialogo("Ajustar foto",`<canvas id="cv" width="480" height="480" tabindex="0" role="img" aria-label="Prévia da foto. Use as setas para mover."></canvas><p class="n" style="text-align:center;margin:6px 0">Arraste para mover. Use dois dedos ou a barra para o zoom.</p><div class="zm"><button id="zo" aria-label="Diminuir zoom">−</button><input type="range" id="zz" aria-label="Zoom" min="${min}" max="4" step="0.01"><button id="zi" aria-label="Aumentar zoom">+</button></div><div class="row"><button id="zt">Foto inteira</button><button id="zc">Centralizar</button></div><div class="row"><button data-act="foto">Trocar foto</button>${t.f?'<button class="dan" data-act="semfoto">Remover foto</button>':""}</div>`,
[["Usar foto",()=>{const c=document.createElement("canvas");c.width=c.height=240;pinta(c,img,k);Object.assign(t,{f:c.toDataURL("image/jpeg",.85),o:src,...k});t.volta()},"pri"],["Cancelar",()=>{if($("#dlg").pes)t.volta()}]]);
$("#dlg").pes=!t.direto;const c=$("#cv"),des=()=>{prende(k,img);pinta(c,img,k);$("#zz").value=k.z},zoom=f=>{k.z*=f;des()};
$("#zz").oninput=e=>{k.z=+e.target.value;des()};$("#zo").onclick=()=>zoom(1/1.15);$("#zi").onclick=()=>zoom(1.15);$("#zt").onclick=()=>{k.z=min;des()};$("#zc").onclick=()=>{Object.assign(k,{z:1,x:.5,y:.5});des()};
const move=(dx,dy)=>{const e=c.clientWidth/Math.min(img.naturalWidth,img.naturalHeight)*k.z;k.x-=dx/(img.naturalWidth*e);k.y-=dy/(img.naturalHeight*e);des()};
const pt=new Map(),dist=()=>{const[a,b]=[...pt.values()];return Math.hypot(a.x-b.x,a.y-b.y)||1};
c.onpointerdown=e=>{try{c.setPointerCapture(e.pointerId)}catch(x){}pt.set(e.pointerId,{x:e.clientX,y:e.clientY})};
c.onpointermove=e=>{const a=pt.get(e.pointerId);if(!a||pt.size>2)return;const n={x:e.clientX,y:e.clientY},d=pt.size==2?dist():0;pt.set(e.pointerId,n);if(d)k.z*=dist()/d;move((n.x-a.x)/pt.size,(n.y-a.y)/pt.size)};
c.onpointerup=c.onpointercancel=e=>pt.delete(e.pointerId);c.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.08:1/1.08)};
c.onkeydown=e=>{const v={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key];if(v){e.preventDefault();move(...v)}};des()}

// Lê "nome, área" por linha. Só o primeiro separador conta: "Ana, Alumar - HS" fica com a área "Alumar - HS".
const lerLista=x=>x.split("\n").map(l=>{const m=l.match(/\s*[,;\t—–]\s*|\s+-\s+/);return m?{n:l.slice(0,m.index).trim(),a:l.slice(m.index+m[0].length).trim()}:{n:l.trim(),a:""}}).filter(p=>p.n);
/* Arquivo de equipe: {"equipe":"nome, área\n..."}. Atualiza pelo nome, sem mexer em fotos nem no histórico. */
function juntaEquipe(txt){const l=lerLista(txt).slice(0,200);if(!l.length)return toast("O arquivo não tem nomes");
const acha=p=>db.team.find(t=>norm(t.n)==norm(p.n)),nv=l.filter(p=>!acha(p)),mu=l.filter(p=>{const t=acha(p);return t&&p.a&&t.a!=p.a});if(!nv.length&&!mu.length)return toast("Essa equipe já está cadastrada");
const fora=db.team.filter(t=>!l.some(p=>norm(p.n)==norm(t.n)));
dialogo("Cadastrar equipe",`<p>${nv.length} ${nv.length==1?"pessoa nova":"pessoas novas"}${mu.length?` e ${mu.length} com área atualizada`:""}.${fora.length?` Continuam na lista: ${esc(fora.map(t=>t.n).join(", "))}.`:""}</p><div class="ls">${l.map(p=>`<div><b>${esc(p.n)}</b><br><small class="n">${esc(p.a)}</small></div>`).join("")}</div>`,[["Cadastrar",()=>{const volta=desfaz(),usa=new Set(),ord=l.map(p=>{let t=db.team.find(t=>norm(t.n)==norm(p.n)&&!usa.has(t.id));if(t)t.a=p.a||t.a;else t={id:uid(),n:p.n,a:p.a,f:""};usa.add(t.id);return t});db.team=[...ord,...db.team.filter(t=>!usa.has(t.id))];save();ir("eq");toast("Equipe cadastrada",volta)},"pri"],["Cancelar"]])}
function varios(){dialogo("Adicionar várias pessoas",'<label>Uma pessoa por linha: nome, vírgula, área<textarea id="vt" style="min-height:170px" placeholder="Maria Silva, Manutenção&#10;João Souza, Operação"></textarea></label>',[["Adicionar",()=>{let n=0,rep=0;lerLista($("#vt").value).forEach(({n:nm,a:ar})=>{if(db.team.some(p=>norm(p.n)==norm(nm)&&norm(p.a)==norm(ar))){rep++;return}db.team.push({id:uid(),n:nm,a:ar,f:""});n++});if(!n){toast(rep?"Essas pessoas já estão na lista":"Digite pelo menos um nome");return false}save();render();toast(`${n} ${n==1?"pessoa adicionada":"pessoas adicionadas"}${rep?`, ${rep} já na lista`:""}`)},"pri"],["Cancelar"]])}

function pdf(r){if(PREVIA)return toast("O PDF funciona na versão instalada, não nesta prévia");const c=conta(r.p);
$("#rel").innerHTML=`<div class="cab"><img src="logo.png" alt=""><div><h1>Lista de Presença</h1><p>TPFSI Refinaria · Reunião de FSI</p></div></div><p><b>Data:</b> ${br(r.data)} (${semana(r.data)})   <b>Horário:</b> ${esc(r.hora||"–")}</p><p><b>Local:</b> ${esc(r.local||"–")}   <b>Responsável:</b> ${esc(r.resp||"–")}</p><p><b>Resumo:</b> ${["P","A","J","F",...(c.x?["x"]:[])].map(k=>qt(c,k)).join(", ")}. Presença: ${pc(taxa(c))}.</p>${r.ass?`<h2>Assuntos tratados</h2><p>${esc(r.ass)}</p>`:""}${r.obs?`<h2>Observações</h2><p>${esc(r.obs)}</p>`:""}<h2>Participantes e situação</h2>${[...r.p.map(p=>({...p,f:db.team.find(t=>t.id==p.id)?.f})),...r.vis.map(x=>({...x,v:1}))].map(p=>`<div class="pl">${p.f?`<img class="pa" src="${esc(p.f)}" alt="">`:`<span class="pa">${p.v?"Visit.":esc(iniciais(p.n))}</span>`}<div class="pn"><b>${esc(p.n)}</b><small>${esc([p.a,p.s=="J"&&p.j?"Motivo: "+p.j:""].filter(Boolean).join(" · "))}</small></div><div class="ps">${Object.entries(ST).map(([k,n])=>`<span class="${p.s==k?"s"+k:""}">${n}</span>`).join("")}</div></div>`).join("")}`;
const t=document.title;document.title="presenca-tpfsi-"+r.data;
// Espera o logo e as fotos carregarem, para não saírem em branco.
Promise.allSettled([...document.querySelectorAll("#rel img")].map(i=>i.decode())).then(()=>{print();setTimeout(()=>document.title=t,1500)})}
async function arquivo(nome,txt,tipo){if(PREVIA){toast("Baixar arquivos funciona na versão instalada, não nesta prévia");return false}const a=document.createElement("a"),u=URL.createObjectURL(new Blob([txt],{type:tipo}));a.href=u;a.download=nome;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);return true}
// Aspas em tudo, e apóstrofo antes de = + - @ para a planilha não ler o nome como fórmula.
const cel=x=>{let s=String(x??"");if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
function csv(){arquivo(`presenca-tpfsi-${per}.csv`,"\ufeff"+[["Nome","Presenças","Ausências","Justificadas","Férias","Sem marcação","% presença"],...linhas(doPeriodo()).map(x=>[x.n,x.P,x.A,x.J,x.F,x.x,taxa(x)??""])].map(l=>l.map(cel).join(";")).join("\r\n"),"text/csv;charset=utf-8")}

const nomeB=()=>"backup-tpfsi-"+iso(new Date()),feito=()=>{gmeta({bkp:Date.now()});render()};
// O Chrome do Android não compartilha .json; por isso o envio usa .txt com o mesmo conteúdo.
async function enviar(){const f=new File([JSON.stringify(db)],nomeB()+".txt",{type:"text/plain"});if(!PREVIA&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f],title:"Backup Lista de Presença TPFSI"});feito();toast("Backup enviado")}catch(e){if(e.name!="AbortError")toast("Não foi possível enviar. Use Baixar.")}}else baixar()}
async function baixar(){if(await arquivo(nomeB()+".json",JSON.stringify(db),"application/json")){feito();toast("Backup gerado. Confira em Downloads.")}}
function aviso(){const a=$("#aviso"),d=meta.bkp?Math.floor((Date.now()-meta.bkp)/864e5):null;a.hidden=!db.reun.length||tab=="bkp"||(d!==null&&d<30)||(meta.adiar||0)>Date.now();if(!a.hidden)a.innerHTML=`<span>${d===null?"Você ainda não fez backup fora deste aparelho.":`Último backup há ${d} dias.`}</span><button data-tab="bkp">Fazer</button><button class="x" data-act="adiar" aria-label="Lembrar depois">✕</button>`}
const boxInstalar=()=>instalar?'<div class="bx"><h2>Instalar no aparelho</h2><p>Abre em tela cheia e funciona sem internet.</p><div class="row"><button class="pri" data-act="inst">Instalar</button></div></div>':"";
function telaBackup(v){v.innerHTML=boxInstalar()+`<div class="bx"><h2>Backup fora do aparelho</h2><p>${meta.bkp?"Último: "+new Date(meta.bkp).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"}):"Nenhum backup feito ainda."}</p><div class="row"><button class="pri" data-act="env">Enviar</button><button data-act="bkp">Baixar</button></div><p class="n">Os dados ficam só neste aparelho. Guarde o backup no Drive ou no seu e-mail.</p></div><div class="bx"><h2>Restaurar</h2><p>Traga a equipe e as reuniões de um arquivo de backup.</p><div class="row"><button data-act="imp">Importar backup</button></div></div><div class="bx"><h2>Cópias automáticas</h2><p class="n">Uma por dia de uso, neste aparelho. Ficam as últimas ${MAXS}.</p><div id="snaps">Carregando…</div></div><p class="n">Versão ${VERSAO}</p>`;
tx("snaps","readonly",o=>o.getAllKeys()).then(ks=>{const e=$("#snaps");if(e)e.innerHTML=ks.sort().reverse().map(k=>`<div class="row" style="align-items:center"><span>${esc(br(k.slice(0,10)))}${k.length>10?" "+esc(k.slice(11))+", antes de importar":""}</span><button class="f" data-snap="${esc(k)}">Restaurar</button></div>`).join("")||"Nenhuma ainda."}).catch(()=>{const e=$("#snaps");if(e)e.textContent="Não disponível neste navegador."})}
function previa(j,tit){cand=j;const d=x=>`${x.team.length} pessoas, ${x.reun.length} reuniões`,tem=db.team.length||db.reun.length;dialogo(tit,`<p><b>No arquivo:</b> ${d(j)}.</p><p><b>Neste aparelho:</b> ${d(db)}.</p>`,[...(tem?[["Juntar os dois",()=>aplica(true),"pri"],["Substituir tudo pelo arquivo",()=>aplica(false),"dan"]]:[["Importar",()=>aplica(false),"pri"]]),["Cancelar"]])}
function junta(a,b){const r=copia(a),mapa={};b.team.forEach(p=>{const i=r.team.find(x=>x.id==p.id)||r.team.find(x=>norm(x.n)==norm(p.n)&&norm(x.a)==norm(p.a));if(i){mapa[p.id]=i.id;if(!i.f&&p.f)for(const k of["f","o","z","x","y"])i[k]=p[k]}else r.team.push(p)});b.reun.forEach(x=>{if(r.reun.some(y=>y.id==x.id))return;x=copia(x);x.p.forEach(p=>p.id=mapa[p.id]||p.id);r.reun.push(x)});return r}
async function aplica(j2){const volta=desfaz(),t=new Date();if(db.team.length||db.reun.length)try{await guarda(iso(t)+" "+t.toTimeString().slice(0,8),JSON.stringify(db))}catch(e){}
db=j2?junta(db,cand):copia(cand);arruma(db);cand=null;save();ir("reu");toast(j2?"Dados juntados":"Backup importado",volta)}
function arruma(d){d.v=1;d.ficha=d.ficha||null;if(!(d.av in TAM))d.av="M";d.team.forEach(p=>{p.a=p.a||"";p.f=p.f||"";for(const k of["z","x","y"])if(!Number.isFinite(p[k]))delete p[k]});for(const r of[...d.reun,...(d.ficha?[d.ficha]:[])])for(const k of["hora","local","resp","ass","obs"])r[k]=r[k]||"";
// A 7.2.0 oferecia "Aclima", com erro de grafia.
for(const r of[...d.reun,...(d.ficha?[d.ficha]:[])])for(const x of r.vis)if(x.a=="Aclima")x.a="Arclima";return d}

const ACT={
varios,addp:()=>pessoa(),imp:()=>$("#file").click(),env:enviar,bkp:baixar,csv,
editp:b=>pessoa(b.closest("[data-id]").dataset.id),foto(){lePessoa();$("#foto").click()},ajusta(){lePessoa();ajustar(fotoDe.o||fotoDe.f,fotoDe.o&&fotoDe)},
fotop(b){const p=db.team.find(x=>x.id==b.closest("[data-id]").dataset.id),t=fotoDe=copia(p);t.direto=true;t.volta=()=>{const v=desfaz();db.team[db.team.findIndex(x=>x.id==p.id)]=limpaP(t);save();const y=scrollY;render();scrollTo(0,y);toast(t.f?"Foto salva":"Foto removida",v)};p.f?ACT.ajusta():ACT.foto()},
semfoto(){for(const k of["f","o","z","x","y"])delete fotoDe[k];$("#dlg").close();fotoDe.volta()},
todos(){const f=db.ficha,l=gente().filter(p=>!f.m[p.id]);if(!l.length)return toast("Todos já estão marcados");const v=desfaz();l.forEach(p=>f.m[p.id]={s:"P"});save();lista();toast(`${l.length} ${l.length==1?"marcado como presente":"marcados como presentes"}`,v)},
pend(){pend=pend?null:new Set(gente().filter(p=>!db.ficha.m[p.id]).map(p=>p.id));lista()},
addv(){const n=$("#vn").value.trim(),e=$("#va"),o=$("#vo");let a=e.value;if(!n){toast("Informe o nome do visitante");return $("#vn").focus()}if(a=="+"){a=o.value.trim();if(!a){toast("Informe o nome da empresa");return o.focus()}a=empresas().find(x=>norm(x)==norm(a))||a}
db.ficha.vis.push({n,a,s:"P"});save();$("#vn").value=o.value="";o.hidden=true;e.innerHTML=opEmpresas();lista();$("#vn").focus()},
delv(b){const v=desfaz();db.ficha.vis.splice(+b.closest("[data-v]").dataset.v,1);save();lista();toast("Visitante removido",v)},
salvar:()=>salvar(),
limpar(){const v=desfaz();if(db.ficha.ed)return dialogo("Cancelar a edição?","<p>A reunião continua no histórico como estava antes.</p>",[["Cancelar edição",()=>ACT.cancela(),"pri"],["Continuar editando"]]);db.ficha=nova();pend=null;q="";save();render();scrollTo(0,0);toast("Ficha limpa",v)},
cancela(){const v=desfaz();db.ficha=null;save();ir("his");toast("Edição cancelada",v)},
pdf:()=>pdf(fecha(db.ficha)),pdfr:b=>pdf(db.reun.find(r=>r.id==b.closest("[data-r]").dataset.r)),abrir:b=>abrir(b.closest("[data-r]").dataset.r),
exc(b){const id=b.closest("[data-r]").dataset.r,r=db.reun.find(x=>x.id==id);dialogo("Excluir reunião?",`<p>A reunião de ${br(r.data)} sai do histórico e dos indicadores.</p>`,[["Excluir",()=>{const v=desfaz();db.reun=db.reun.filter(x=>x.id!=id);if(db.ficha?.id==id)db.ficha=null;save();render();toast("Reunião excluída",v)},"dan"],["Cancelar"]])},
adiar(){gmeta({adiar:Date.now()+7*864e5});render()},inst(){const p=instalar;instalar=null;p?.prompt();render()}};
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.closest("#msg"))return;const a=b.dataset;
if(a.dlg!==undefined){const fn=$("#dlg").bts[a.dlg][1];$("#dlg").close();if(fn&&fn()===false)$("#dlg").showModal();return}
if(a.tab)return ir(a.tab);if(a.act)return ACT[a.act](b);
if(a.tam){db.av=a.tam;save();const y=scrollY;render();scrollTo(0,y);return $(`[data-tam=${a.tam}]`).focus({preventScroll:true})}
if(a.snap)return tx("snaps","readonly",o=>o.get(a.snap)).then(s=>previa(JSON.parse(s),"Cópia de "+br(a.snap.slice(0,10))));
if(a.s){$("#msg").style.display="none";const c=b.closest(".p"),v=c.dataset.v;
if(v!==undefined){db.ficha.vis[v].s=a.s;c.querySelectorAll("[data-s]").forEach(x=>x.setAttribute("aria-pressed",x==b));save();return}
const id=c.dataset.id,x=db.ficha.m[id];if(x?.s==a.s)delete db.ficha.m[id];else db.ficha.m[id]={s:a.s};save();
c.outerHTML=cartao(gente().find(p=>p.id==id));const n=$(`#lista [data-id="${CSS.escape(id)}"]`);n.querySelector(a.s=="J"&&db.ficha.m[id]?"[data-j]":`[data-s=${a.s}]`).focus({preventScroll:true});totais()}});
document.addEventListener("input",e=>{const t=e.target;
if(["local","resp","ass","obs"].includes(t.id)){db.ficha[t.id]=t.value;save()}
else if(t.id=="q"){q=t.value;lista()}else if(t.id=="hq"){hq=t.value;hist()}
else if("j"in t.dataset){db.ficha.m[t.closest("[data-id]").dataset.id].j=t.value;save()}});
document.addEventListener("change",async e=>{const t=e.target;
if(t.id=="data"){if(t.value){db.ficha.data=t.value;save()}else t.value=db.ficha.data}
if(t.id=="va"){const o=$("#vo");o.hidden=t.value!="+";if(!o.hidden)o.focus()}
if(t.id=="hora"){db.ficha.hora=t.value;save()}
if(t.id=="per"){per=t.value;render()}
if(t.id=="foto"&&t.files[0]){try{await ajustar(await reduz(t.files[0]))}catch(x){toast("Não foi possível ler essa imagem")}t.value=""}
if(t.id=="file"&&t.files[0]){try{const j=JSON.parse((await t.files[0].text()).replace(/^\ufeff/,""));if(typeof j?.equipe=="string")juntaEquipe(j.equipe);else{if(!valido(j))throw 0;previa(j,"Importar backup")}}catch(x){toast("Este arquivo não é um backup deste app")}t.value=""}});
document.addEventListener("keydown",e=>{if(e.key=="Enter"&&(e.target.id=="vn"||e.target.id=="vo")){e.preventDefault();ACT.addv()}});
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(tdb)grava()}else if(db.ficha&&!db.ficha.ed&&!tocada(db.ficha)&&db.ficha.data<iso(new Date())){db.ficha.data=iso(new Date());save();if(tab=="reu")render()}});
window.addEventListener("storage",e=>{if(e.key==KEY&&e.newValue)try{const j=JSON.parse(e.newValue);if(valido(j)){clearTimeout(tdb);tdb=0;db=arruma(j);render()}}catch(x){}});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();instalar=e;if(tab=="bkp"||!db.team.length)render()});
window.addEventListener("appinstalled",()=>{instalar=null;toast("App instalado")});
async function inicia(){const le=s=>{try{const j=JSON.parse(s);return valido(j)?j:null}catch(e){return null}};let a=null,b=null;try{a=le(localStorage.getItem(KEY))}catch(e){}try{b=le(await tx("kv","readonly",o=>o.get("db")))}catch(e){}
const m=a&&b?((a.ts||0)>=(b.ts||0)?a:b):a||b||window.tpfsiPrevia;if(m)db=arruma(copia(m));if(db.ficha&&!db.ficha.ed&&!tocada(db.ficha))db.ficha.data=iso(new Date());render();navigator.storage?.persist?.().catch(()=>{});
if("serviceWorker"in navigator&&!PREVIA)try{const g=await navigator.serviceWorker.register("sw.js"),tinha=!!navigator.serviceWorker.controller,av=w=>toast("Nova versão disponível",()=>{navigator.serviceWorker.addEventListener("controllerchange",()=>location.reload(),{once:true});w.postMessage("troca")},"Atualizar");if(g.waiting&&tinha)av(g.waiting);g.addEventListener("updatefound",()=>{const w=g.installing;w.addEventListener("statechange",()=>{if(w.state=="installed"&&navigator.serviceWorker.controller)av(w)})})}catch(e){}}
inicia();
