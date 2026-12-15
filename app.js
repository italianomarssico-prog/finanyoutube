const K='rota2028',$=s=>document.querySelector(s),R=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const M='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
const CAT={s:['Comida','Mercado','Transporte','Lazer','Saúde','Outros','Meta'],e:['Salário','Extra','Outros']};
const num=v=>{v=String(v).replace(/[^\d.,]/g,'');if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replace(/\./g,'');return Number(v)||0};
const iso=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ym=()=>iso(new Date()).slice(0,7),soma=l=>l.reduce((a,x)=>a+x.v,0);
const fmtMes=m=>{const[a,n]=m.split('-').map(Number);return`${M[n-1]} ${a}`};
const addMes=(m,delta)=>{const[a,n]=m.split('-').map(Number),tot=a*12+(n-1)+delta;return Math.floor(tot/12)+'-'+String((tot%12)+1).padStart(2,'0')};
const diffMes=(m1,m2)=>{const[a1,n1]=m1.split('-').map(Number),[a2,n2]=m2.split('-').map(Number);return(a2-a1)*12+(n2-n1)};
function addMesData(dStr,k){if(!k)return dStr;const[y,m,day]=dStr.split('-').map(Number),tYm=addMes(`${y}-${String(m).padStart(2,'0')}`,k),[ty,tm]=tYm.split('-').map(Number),max=new Date(ty,tm,0).getDate();return`${tYm}-${String(Math.min(day,max)).padStart(2,'0')}`}

// --- Configuração Supabase ---
const SB_URL='https://kscyuhjkospbhzttqpdw.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtzY3l1aGprb3NwYmh6dHRxcGR3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNDA2NzgsImV4cCI6MjExMjkxNjY3OH0.2G2XVZ4tCgGoDHfD38KDGncaV7PqGrX_0lIdFzRCodI';
const MODO_VENDA=false; // Mude para true quando ativar o webhook Kiwify/Hotmart para fechar cadastro aberto
let sb=null,usr=null,syncTimer=null,syncStatus='',loginMode=false,pulling=false,subExpired=false;
if(window.supabase){
  try{sb=window.supabase.createClient(SB_URL,SB_KEY)}catch(e){console.error(e)}
}

// --- Instalação PWA ---
let deferredPrompt=null,pwaModal=false,pwaDismissed=localStorage.getItem(K+'_inst_ok')==='1';
const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;tela()});
window.addEventListener('appinstalled',()=>{deferredPrompt=null;pwaDismissed=true;try{localStorage.setItem(K+'_inst_ok','1')}catch(e){}tela()});

let S=null;try{S=JSON.parse(localStorage.getItem(K))}catch(e){}
let aba='hoje',form=null,tipo='s',cat='Comida',extMes=ym();

const setSyncStatus=msg=>{
  syncStatus=msg;
  const el=$('#sync-status');
  if(el)el.textContent=msg;
};

// --- Sincronização Local-First + Supabase (Otimizada para baixo tráfego) ---
const SYNC_KEY=K+'_sync',PROF_KEY=K+'_prof',DIRTY_KEY=K+'_dirty';
const salvarLocal=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){alert('Não foi possível salvar.')}};
const salvar=()=>{salvarLocal();try{localStorage.setItem(DIRTY_KEY,'1')}catch(e){}syncToCloud()};

async function checkProfile(force=false){
  if(!sb||!usr)return;
  try{
    if(!force){
      const raw=localStorage.getItem(PROF_KEY);
      if(raw){const c=JSON.parse(raw);if(Date.now()-c.ts<86400000){subExpired=!!c.exp;return}}
    }
    const{data}=await sb.from('profiles').select('subscription_status,expires_at').eq('id',usr.id).maybeSingle();
    subExpired=!!(data&&data.expires_at&&(data.subscription_status==='expired'||new Date(data.expires_at)<new Date()));
    try{localStorage.setItem(PROF_KEY,JSON.stringify({ts:Date.now(),exp:subExpired}))}catch(e){}
  }catch(e){}
}

async function pushToCloud(){
  if(!sb||!usr||!S)return;
  try{
    setSyncStatus('Salvando backup...');
    const nowIso=new Date().toISOString();
    const{error}=await sb.from('user_data').upsert({
      user_id:usr.id,
      data:S,
      updated_at:nowIso
    });
    if(!error){
      try{localStorage.setItem(SYNC_KEY,nowIso);localStorage.removeItem(DIRTY_KEY)}catch(e){}
      setSyncStatus('Backup salvo na nuvem');
    }else{
      setSyncStatus('Erro ao salvar na nuvem');
    }
  }catch(e){
    setSyncStatus('Sem conexão (salvo no aparelho)');
  }
}

function syncToCloud(){
  if(!sb||!usr||!S)return;
  clearTimeout(syncTimer);
  syncTimer=setTimeout(pushToCloud,15000);
}

async function pullFromCloud(force=false){
  if(!sb||!usr||pulling)return;
  pulling=true;
  try{
    await checkProfile(force);
    if(!force&&S&&localStorage.getItem(DIRTY_KEY)==='1'){
      await pushToCloud();
      return;
    }
    const localSync=localStorage.getItem(SYNC_KEY)||'';
    if(!force&&S&&localSync){
      const{data:metaRow,error:metaErr}=await sb.from('user_data').select('updated_at').eq('user_id',usr.id).maybeSingle();
      if(metaErr){setSyncStatus('Modo local (nuvem indisponível)');return}
      if(!metaRow||!metaRow.updated_at||Date.parse(metaRow.updated_at)<=Date.parse(localSync)){
        setSyncStatus('Dados em dia');
        return;
      }
    }
    setSyncStatus('Baixando backup da nuvem...');
    const{data,error}=await sb.from('user_data').select('data,updated_at').eq('user_id',usr.id).maybeSingle();
    if(error){
      setSyncStatus('Modo local (nuvem indisponível)');
    }else if(data&&data.data&&Object.keys(data.data).length>0){
      S=migrar(data.data);
      salvarLocal();
      try{localStorage.setItem(SYNC_KEY,data.updated_at||new Date().toISOString());localStorage.removeItem(DIRTY_KEY)}catch(e){}
      loginMode=false;
      setSyncStatus('Backup restaurado da nuvem');
      tela();
    }else if(S){
      await pushToCloud();
    }else{
      setSyncStatus('Pronto para começar');
    }
  }catch(e){
    setSyncStatus('Modo local (sem internet)');
  }finally{
    pulling=false;
  }
}

document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&localStorage.getItem(DIRTY_KEY)==='1')pushToCloud()});

async function initAuth(){
  if(!sb)return;
  try{
    const{data:{session}}=await sb.auth.getSession();
    usr=session?session.user:null;
    if(usr){await pullFromCloud(false);tela()}
    sb.auth.onAuthStateChange(async(evt,session)=>{
      usr=session?session.user:null;
      if(evt==='SIGNED_IN'&&usr){await pullFromCloud(!S);tela()}
      else if(evt==='SIGNED_OUT'){usr=null;subExpired=false;setSyncStatus('');tela()}
    });
  }catch(e){console.error(e)}
}

function migrar(o){if(!o||o.lanc)return o;try{localStorage.setItem(K+'_antigo',JSON.stringify(o))}catch(e){}
 return{c:{renda:o.c.renda,meta:o.c.meta,inicio:o.c.inicio,desde:ym(),metaInicio:'2027-'+String((o.c.inicio||0)+1).padStart(2,'0'),prazo:12-(o.c.inicio||0)},contas:o.c.ess?[{n:'Contas essenciais',v:o.c.ess,dia:o.c.pag||5,pagas:{}}]:[],antes:(o.real||[]).reduce((a,v)=>a+(v||0),0),prev:o.prev||[],lanc:(o.gastos||[]).map(g=>({d:g.d,v:g.v,t:'s',cat:'Outros',desc:g.cat||''}))}}
S=migrar(S);

const metaCfg=()=>{
  const m0=S.c.metaInicio||('2027-'+String((S.c.inicio||0)+1).padStart(2,'0'));
  const prazo=Math.max(1,Number(S.c.prazo)||(12-(S.c.inicio||0)));
  return{m0,prazo};
};
const doMes=m=>S.lanc.filter(l=>l.d.startsWith(m));
const guardado=ate=>(S.antes||0)+soma(S.lanc.filter(l=>l.cat=='Meta'&&l.t=='s'&&l.d.slice(0,7)<ate));
function aporte(m){
  if(!S.c.meta)return 0;
  const{m0,prazo}=metaCfg(),idx=diffMes(m0,m);
  if(idx<0||idx>=prazo)return 0;
  return Math.max(0,S.c.meta-guardado(m))/(prazo-idx);
}
function mes(m){const l=doMes(m),ent=l.filter(x=>x.t=='e'),sal=soma(ent.filter(x=>x.cat=='Salário'));
 const entra=Math.max(S.c.renda,sal)+soma(ent.filter(x=>x.cat!='Salário')),contas=soma(S.contas),meta=Math.max(aporte(m),soma(l.filter(x=>x.cat=='Meta'&&x.t=='s')));
 const dia=l.filter(x=>x.t=='s'&&x.cat!='Meta'&&!x.conta);return{entra,contas,meta,dia,livre:entra-contas-meta,gasto:soma(dia)}}
function divida(m){let d=0,[a,n]=S.c.desde.split('-').map(Number);for(let k=a+'-'+String(n).padStart(2,'0');k<m;){const x=mes(k);d=Math.min(0,x.livre-x.gasto+d);if(++n>12){n=1;a++}k=a+'-'+String(n).padStart(2,'0')}return d}
function conta(){const h=new Date(),hj=iso(h),m=ym(),x=mes(m),deve=divida(m),faltam=new Date(h.getFullYear(),h.getMonth()+1,0).getDate()-h.getDate()+1;
 const deHoje=soma(x.dia.filter(l=>l.d==hj)),disp=x.livre+deve-x.gasto,porDia=Math.max(0,(disp+deHoje)/faltam);return{...x,h,m,deve,disp,faltam,pode:porDia-deHoje,deHoje,hj}}

const card=(t,h)=>`<div class="card">${t?`<h2>${t}</h2>`:''}${h}</div>`,linha=(a,b)=>`<div class="lin"><span>${a}</span><span>${b}</span></div>`;

function bannerInstalar(){
  if(isStandalone()||pwaDismissed)return'';
  return card('',`<div class="par"><div><b>Instale o Rota 2028 no celular</b><br><small>${isIOS()?'Toque para ver como colocar na tela inicial':'Acesse em 1 toque, em tela cheia e offline'}</small></div><button class="ico" data-a="dispInst" aria-label="Fechar">✕</button></div><button class="cta" style="margin-top:12px" data-a="instalar">Instalar App</button>`);
}

function hoje(){const c=conta(),ruim=c.pode<0||c.disp<0;
 const venc=S.contas.map((x,i)=>({...x,i})).filter(x=>!x.pagas[c.m]).sort((a,b)=>a.dia-b.dia);
 return`<p class="olho">Hoje · ${c.h.getDate()} ${M[c.h.getMonth()]}</p><h1>${ruim?'Hora de segurar':'Você está no rumo'}</h1>`+
 card('',`<small>${ruim?'Passou do limite em':'Pode gastar hoje'}</small><div class="n ${ruim?'vermelho':''}">${R(Math.abs(c.disp<0?c.disp:c.pode))}</div><small>${c.disp<0?'O mês está no negativo. O que faltar entra no próximo.':`${R(c.disp)} livres para ${c.faltam} dia(s)`}</small>`)+
 bannerInstalar()+
 card('Seu mês',linha('Entradas',R(c.entra))+linha('Contas fixas','− '+R(c.contas))+linha('Meta','− '+R(c.meta))+(c.deve?linha('Atraso anterior','− '+R(-c.deve)):'')+linha('Gastos do dia a dia','− '+R(c.gasto))+linha('<b>Livre</b>',`<b class="${c.disp<0?'vermelho':''}">${R(c.disp)}</b>`))+
 card('Contas a pagar',venc.map(x=>linha(`${esc(x.n)} <small>dia ${x.dia}${x.dia<c.h.getDate()?' · <span class="vermelho">venceu</span>':''}</small>`,`<button data-a="pagar" data-i="${x.i}">Paguei ${R(x.v)}</button>`)).join('')||'<small>Tudo pago neste mês.</small>')}

function extrato(){
 const l=doMes(extMes).sort((a,b)=>b.d.localeCompare(a.d));
 const ent=soma(l.filter(x=>x.t=='e')),sai=soma(l.filter(x=>x.t=='s'));
 return`<h1>Extrato</h1>`+
 `<div class="mes-nav"><button data-a="prevM" aria-label="Mês anterior">◀</button><b>${fmtMes(extMes)}</b><button data-a="nextM" aria-label="Próximo mês">▶</button></div>`+
 card('',`<div class="par"><div><small>Entradas</small><br><b class="verde">+ ${R(ent)}</b></div><div style="text-align:right"><small>Saídas</small><br><b>− ${R(sai)}</b></div></div>`)+
 card('Lançamentos',l.map(x=>{const idx=S.lanc.indexOf(x);return linha(`${esc(x.desc||x.cat)} <small>${esc(x.cat)} · ${x.d.slice(8)}/${x.d.slice(5,7)}</small>`,`<span><b class="${x.t=='e'?'verde':''}">${x.t=='e'?'+':'−'} ${R(x.v)}</b> <button class="ico" data-a="edit" data-i="${idx}" aria-label="Editar">✎</button><button class="ico" data-a="del" data-i="${idx}" aria-label="Apagar">✕</button></span>`)}).join('')||'<small>Nenhum lançamento neste mês. Toque no + para anotar.</small>')}

function analise(){
 const c=conta(),diaHoje=c.h.getDate(),diasMes=new Date(c.h.getFullYear(),c.h.getMonth()+1,0).getDate();
 const media=c.gasto/diaHoje;
 let ritmoHtml='';
 if(c.disp<0){
  const rec=Math.abs(c.disp)/c.faltam;
  ritmoHtml=`<div class="aviso mau"><b>Mês no negativo em ${R(Math.abs(c.disp))}</b><br>Para voltar para o azul até o fim do mês, segure os gastos livres e tente repor cerca de ${R(rec)}/dia.</div>`;
 }else if(c.gasto===0){
  ritmoHtml=`<div class="aviso info"><b>Sem gastos livres ainda</b><br>Você tem ${R(c.pode)} disponíveis por dia até o fim do mês.</div>`;
 }else{
  const diasFolego=media>0?c.disp/media:999;
  if(diasFolego>=Math.max(0,c.faltam-1)){
   const sobra=Math.max(0,c.disp-media*Math.max(0,c.faltam-1));
   ritmoHtml=`<div class="aviso bom"><b>Ritmo saudável (${R(media)}/dia)</b><br>Mantendo essa média, você fecha o mês no azul com folga estimada de ${R(sobra)}.</div>`;
  }else{
   const diaAcaba=Math.min(diasMes,Math.max(diaHoje,Math.floor(diaHoje+diasFolego)));
   ritmoHtml=`<div class="aviso mau"><b>Atenção ao ritmo (${R(media)}/dia)</b><br>Nesse ritmo, seu dinheiro livre acaba por volta do <b>dia ${diaAcaba}</b>. Tente ficar em até <b>${R(Math.max(0,c.pode))}/dia</b>.</div>`;
  }
 }

 const mAnt=addMes(c.m,-1),ant=mes(mAnt);
 const antAteHoje=soma(ant.dia.filter(x=>Number(x.d.slice(8))<=diaHoje));
 let compHtml='<small>Ainda não há dados do mês passado até o dia '+diaHoje+' para comparar.</small>';
 if(antAteHoje>0){
  const diff=c.gasto-antAteHoje,pct=Math.round(Math.abs(diff)/antAteHoje*100);
  compHtml=diff>0
   ?`<p style="margin:0">Até o dia ${diaHoje}, você gastou <b class="vermelho">${pct}% a mais</b> (${R(c.gasto)}) que no mesmo período de ${fmtMes(mAnt)} (${R(antAteHoje)}).</p>`
   :`<p style="margin:0">Até o dia ${diaHoje}, você gastou <b class="verde">${pct}% a menos</b> (${R(c.gasto)}) que no mesmo período de ${fmtMes(mAnt)} (${R(antAteHoje)}).</p>`;
 }

 const porCat={};
 c.dia.forEach(x=>{porCat[x.cat]=(porCat[x.cat]||0)+x.v});
 const cats=Object.entries(porCat).sort((a,b)=>b[1]-a[1]);
 const catHtml=cats.length
  ?cats.map(([nome,val])=>{const pct=c.gasto?Math.round(val/c.gasto*100):0;return`<div class="cat-item"><div class="par"><span><b>${esc(nome)}</b></span><span>${R(val)} <small>(${pct}%)</small></span></div><div class="barra"><i style="width:${pct}%"></i></div></div>`}).join('')
  :'<small>Anote seus gastos para ver o raio-x por categoria.</small>';

 const prox=S.contas.filter(x=>!x.pagas[c.m]&&x.dia<=diaHoje+5).sort((a,b)=>a.dia-b.dia);
 const alertHtml=prox.length
  ?prox.map(x=>linha(`${esc(x.n)} <small>dia ${x.dia}</small>`,x.dia<diaHoje?`<span class="vermelho">Vencida · ${R(x.v)}</span>`:`<span>Vence em breve · ${R(x.v)}</span>`)).join('')
  :'<small>Nenhuma conta vencendo nos próximos 5 dias.</small>';

 return`<p class="olho">Raio-X · ${fmtMes(c.m)}</p><h1>Análise</h1>`+
  card('Ritmo do mês',ritmoHtml+compHtml)+
  card('Para onde está indo',catHtml)+
  card('Radar de contas',alertHtml);
}

function meta(){
 const{m0,prazo}=metaCfg();
 const g=guardado('9999'),p=Math.min(100,g/S.c.meta*100||0);
 const atual=ym(),prox=diffMes(m0,atual)<0?m0:atual;
 const fim=addMes(m0,prazo-1);
 const marcos=[0.25,0.5,0.75,1].map(f=>{
  const passo=Math.max(1,Math.round(prazo*f));
  const mAlvo=addMes(m0,passo-1);
  const vAlvo=Math.round((S.c.meta*passo/prazo)*100)/100;
  return linha(fmtMes(mAlvo),`<b>${R(vAlvo)}</b>`);
 }).join('');

 return`<h1>Sua meta</h1>`+
  card('',`<small>Guardado até aqui</small><div class="n">${R(g)}</div><div class="barra"><i style="width:${p}%"></i></div><small>${Math.round(p)}% de ${R(S.c.meta)} · ${fmtMes(m0)} a ${fmtMes(fim)}</small><p>${g>=S.c.meta?'Meta alcançada! Parabéns!':diffMes(m0,atual)>=prazo?'Prazo da meta concluído.':`Guarde <b>${R(aporte(prox))}</b> por mês. Se um mês apertar, o valor se ajusta sozinho nos seguintes.`}</p><button class="cta" data-a="guardar">Guardar dinheiro</button>`)+
  (S.c.meta?card('Marcos da rota',marcos):'');
}

const campo=(id,t,v='',tp='decimal',placeholder='',extra='')=>`<label>${t}<input id="${id}" inputmode="${tp}" type="${tp==='password'?'password':tp==='email'?'email':tp==='month'?'month':'text'}" value="${esc(v)}" placeholder="${esc(placeholder)}" ${extra}></label>`;

const authForm=(isRestore=false)=>
  `<p style="margin:0 0 12px"><small>${isRestore?'Entre com seu e-mail de acesso para restaurar seu backup da nuvem.':'Entre com seu e-mail de acesso para manter seu backup na nuvem.'}</small></p>`+
  campo('semail','E-mail','','email','seu@email.com')+
  campo('spass','Senha','','password','••••••••')+
  `<p><small id="sync-status">${esc(syncStatus)}</small></p>`+
  `<button class="cta" data-a="login">Entrar</button>`+
  (isRestore?'<button class="cta sec" data-a="voltarInicio" style="margin-top:8px">Voltar</button>':(MODO_VENDA?'':'<button class="cta sec" data-a="signup" style="margin-top:8px">Criar Conta (Teste)</button>'));

function ajustes(){
  const{m0,prazo}=metaCfg();
  const nuvemHtml=usr
    ?`<p><small>Conectado como:</small><br><b>${esc(usr.email)}</b></p><p><small id="sync-status">${esc(syncStatus||'Backup na nuvem ativo')}</small></p><div class="chips"><button data-a="syncnow">Salvar na nuvem</button><button data-a="pullnow">Restaurar</button><button class="sec" data-a="logout">Sair</button></div>`
    :authForm(false);

  const instCard=!isStandalone()?card('Aplicativo no Celular','<small>Instale na tela inicial para usar em tela cheia, com ícone próprio e sem barra do navegador.</small><button class="cta" style="margin-top:10px" data-a="instalar">Instalar App</button>'):'';

  return`<h1>Ajustes</h1>`+
   instCard+
   card('Nuvem & Backup',nuvemHtml)+
   card('Base e Meta',campo('renda','Salário esperado por mês',S.c.renda)+campo('mt','Meta total para guardar',S.c.meta)+`<div class="grid2">${campo('m0','Início da meta',m0,'month')}${campo('prz','Duração (meses)',prazo,'numeric')}</div>`+'<button class="cta" data-a="base">Salvar</button>')+
   card('Contas fixas',S.contas.map((x,i)=>linha(`${esc(x.n)} <small>dia ${x.dia}</small>`,`${R(x.v)} <button class="ico" data-a="delc" data-i="${i}" aria-label="Remover">✕</button>`)).join('')+campo('cn','Nome','','text')+campo('cv','Valor')+campo('cd','Dia do vencimento','','numeric')+'<button class="cta" data-a="addc">Adicionar conta</button>')+
   card('Backup Local','<button data-a="exp">Exportar JSON</button> <label>Importar JSON<input type="file" id="imp" accept=".json"></label> <button data-a="reset">Apagar tudo</button>');
}

const inicio=()=>loginMode
  ?`<h1>Entrar na conta</h1>`+card('',authForm(true))
  :`<h1>Vamos montar seu mês</h1>`+bannerInstalar()+card('',campo('renda','Quanto você recebe por mês?')+campo('ess','Soma das contas fixas (depois dá para detalhar)')+campo('ja','Quanto já gastou neste mês, fora as contas?')+campo('mt','Quanto quer guardar na sua meta?','6000')+'<button class="cta" data-a="comecar">Começar</button><button class="cta sec" data-a="irLogin" style="margin-top:8px">Já tenho conta (restaurar dados)</button>');

const folha=()=>{
 const edit=form.idx>=0;
 const parcOpts=Array.from({length:12},(_,k)=>`<option value="${k+1}" ${form.parc==k+1?'selected':''}>${k===0?'1x (à vista)':`${k+1}x parcelado`}</option>`).join('');
 const hj=iso(new Date()),ont=iso(new Date(Date.now()-86400000));
 return`<div class="fundo"><div class="card folha">`+
 `<div class="chips"><button data-tp="s" class="${tipo=='s'?'on':''}">Saída</button><button data-tp="e" class="${tipo=='e'?'on':''}">Entrada</button></div>`+
 `<div class="campo"><span>R$</span><input id="v" inputmode="decimal" placeholder="0,00" value="${esc(form.v||'')}" aria-label="Valor"></div>`+
 `<div class="chips">${CAT[tipo].map(x=>`<button data-cat="${x}" class="${x==cat?'on':''}">${x}</button>`).join('')}</div>`+
 `<div class="chips"><button data-dt="${hj}" class="${form.d==hj?'on':''}">Hoje</button><button data-dt="${ont}" class="${form.d==ont?'on':''}">Ontem</button></div>`+
 `<input type="date" id="dt" value="${form.d}">`+
 (!edit&&tipo=='s'&&cat!='Meta'?`<label>Pagamento<select id="parc">${parcOpts}</select></label>`:'')+
 `<input id="desc" placeholder="Descrição (opcional)" value="${esc(form.desc||'')}">`+
 `<div id="sim"></div>`+
 `<button class="cta" data-a="gravar">${edit?'Atualizar':'Salvar'}</button><button class="cta sec" data-a="fechar">Cancelar</button></div></div>`;
};

const modalPwa=()=>{
 const guia=isIOS()
  ?`<p>No iPhone/iPad (Safari), a instalação leva 10 segundos:</p><ol style="padding-left:20px;margin:0 0 16px"><li>Toque no ícone de <b>Compartilhar</b> (quadrado com seta para cima, na barra inferior).</li><li>Role para baixo e toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b> no canto superior.</li></ol>`
  :`<p>Para instalar na tela inicial:</p><ol style="padding-left:20px;margin:0 0 16px"><li>Toque no menu <b>⋮</b> do navegador (canto superior direito).</li><li>Escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.</li></ol>`;
 return`<div class="fundo"><div class="card folha"><h2>Instalar Rota 2028</h2>${guia}<button class="cta" data-a="fecharPwa">Entendi</button></div></div>`;
};

const telaExpirada=()=>`<h1>Assinatura expirada</h1>`+card('',`<p>Seu período anual de acesso ao <b>Rota 2028</b> chegou ao fim. Seus dados continuam salvos com segurança na nuvem.</p><p><small>Renove sua assinatura para continuar usando a sincronização.</small></p><button class="cta sec" data-a="logout">Sair da Conta</button>`);

function atualizarSim(){
 const el=$('#sim');if(!el||!S)return;
 const v=num($('#v')?.value),parc=Number($('#parc')?.value||1),d=$('#dt')?.value||iso(new Date());
 if(!v){el.innerHTML='';return}
 if(tipo=='e'){
  el.innerHTML=`<div class="aviso bom">Adiciona <b>+${R(v)}</b> ao seu saldo livre de ${fmtMes(d.slice(0,7))}.</div>`;
  return;
 }
 if(cat=='Meta'){
  el.innerHTML=`<div class="aviso bom">Reserva <b>${R(v)}</b> para sua meta!</div>`;
  return;
 }
 const c=conta(),valEsteMes=d.slice(0,7)===c.m?(parc>1?v/parc:v):0;
 let oldInMonth=0,oldToday=0;
 if(form&&form.idx>=0){
  const old=S.lanc[form.idx];
  if(old&&old.t=='s'&&old.cat!='Meta'&&!old.conta){
   if(old.d.slice(0,7)===c.m)oldInMonth=old.v;
   if(old.d===c.hj)oldToday=old.v;
  }
 }
 const newDisp=c.disp+oldInMonth-valEsteMes;
 const parcTxt=parc>1?`<br><small>${parc}x de ${R(v/parc)} (neste e nos próximos ${parc-1} meses)</small>`:'';
 if(d.slice(0,7)!==c.m){
  el.innerHTML=`<div class="aviso info">Será lançado em <b>${fmtMes(d.slice(0,7))}</b> (${R(parc>1?v/parc:v)}).${parcTxt}</div>`;
  return;
 }
 const newPodeHoje=d===c.hj?(c.pode+oldToday-valEsteMes):((newDisp+c.deHoje-oldToday)/c.faltam-c.deHoje+oldToday);
 const novoDiario=Math.max(0,newDisp/c.faltam);
 if(newDisp<0){
  el.innerHTML=`<div class="aviso mau">Estoura o mês em <b>${R(Math.abs(newDisp))}</b> (vai descontar do próximo).${parcTxt}</div>`;
 }else if(d===c.hj&&newPodeHoje<0){
  el.innerHTML=`<div class="aviso mau">Passa do limite de hoje em <b>${R(Math.abs(newPodeHoje))}</b>, mas o mês fecha no azul (${R(novoDiario)}/dia nos próximos dias).${parcTxt}</div>`;
 }else{
  const sobraHj=d===c.hj?newPodeHoje:Math.max(0,c.pode);
  el.innerHTML=`<div class="aviso bom">Cabe no plano! Sobram <b>${R(sobraHj)}</b> hoje e média de <b>${R(novoDiario)}/dia</b> no mês.${parcTxt}</div>`;
 }
}

function tela(){
 if(S&&subExpired){
  $('#topo').innerHTML=`<div class="marca"><span class="dot" style="background:#ff0046"></span>Rota 2028</div>`;
  $('#abas').innerHTML='';
  $('#app').innerHTML=telaExpirada();
  return;
 }
 $('#topo').innerHTML=S
  ?`<div class="marca"><span class="dot"></span>Rota 2028</div><div class="topo-acoes">${!isStandalone()&&deferredPrompt?'<button class="pill verde-bg" data-a="instalar">Instalar</button>':''}<button class="pill ${aba=='ajustes'?'on':''}" data-aba="ajustes">⚙ Ajustes</button></div>`
  :'';
 $('#abas').innerHTML=S
  ?[['hoje','Hoje'],['extrato','Extrato'],['+','+'],['analise','Análise'],['meta','Meta']].map(([a,t])=>`<button data-aba="${a}" class="${a=='+'?'mais':a==aba?'on':''}" ${a=='+'?'aria-label="Anotar"':''}>${t}</button>`).join('')
  :'';
 $('#app').innerHTML=(S?{hoje,extrato,analise,meta,ajustes}[aba]()+(form?folha():''):inicio())+(pwaModal?modalPwa():'');
 if(form)atualizarSim();
}

const abrir=(t,c)=>{tipo=t;cat=c;form={idx:-1,d:iso(new Date()),parc:1,v:'',desc:''};tela();$('#v').focus()};
const abrirEdit=idx=>{
 const l=S.lanc[idx];if(!l)return;
 tipo=l.t;cat=CAT[tipo].includes(l.cat)?l.cat:CAT[tipo][0];
 form={idx,d:l.d,parc:1,v:String(l.v).replace('.',','),desc:l.desc||''};
 tela();$('#v').focus();
};

document.addEventListener('input',e=>{if(e.target.id=='v')atualizarSim()});

document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const{a,i,aba:ir,tp,dt}=b.dataset;
  if(ir=='+')return abrir('s','Comida');
  if(ir){aba=ir;form=null;scrollTo(0,0)}
  if(form&&(tp||b.dataset.cat||dt)){
    form.v=$('#v').value;form.desc=$('#desc').value;form.d=dt||$('#dt').value||iso(new Date());
    if($('#parc'))form.parc=Number($('#parc').value)||1;
    if(tp){tipo=tp;cat=CAT[tp][0]}else if(b.dataset.cat)cat=b.dataset.cat;
    tela();return;
  }
  if(a=='guardar')return abrir('s','Meta');
  if(a=='fechar')form=null;
  if(a=='edit')return abrirEdit(Number(i));
  if(a=='prevM'){extMes=addMes(extMes,-1);tela();return}
  if(a=='nextM'){extMes=addMes(extMes,1);tela();return}
  if(a=='irLogin'){loginMode=true;tela();return}
  if(a=='voltarInicio'){loginMode=false;tela();return}
  if(a=='dispInst'){pwaDismissed=true;try{localStorage.setItem(K+'_inst_ok','1')}catch(e){}tela();return}
  if(a=='fecharPwa'){pwaModal=false;tela();return}
  if(a=='instalar'){
    if(deferredPrompt){
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt=null;
    }else{
      pwaModal=true;
    }
    tela();return;
  }

  if(a=='gravar'){
    const v=num($('#v').value),d=$('#dt').value||iso(new Date()),desc=$('#desc').value.trim();
    if(!v)return alert('Informe um valor.');
    if(form.idx>=0){
      const old=S.lanc[form.idx];
      S.lanc[form.idx]={...old,d,v,t:old.conta?'s':tipo,cat:old.conta?'Conta':cat,desc};
    }else{
      const parc=(tipo=='s'&&cat!='Meta'&&$('#parc'))?(Number($('#parc').value)||1):1;
      if(parc>1){
        const pVal=Math.floor((v/parc)*100)/100,firstVal=Math.round((v-pVal*(parc-1))*100)/100;
        const pid=Date.now();
        for(let k=0;k<parc;k++){
          S.lanc.push({d:addMesData(d,k),v:k===0?firstVal:pVal,t:'s',cat,desc:`${desc||cat} (${k+1}/${parc})`,parc:{id:pid,n:k+1,tot:parc}});
        }
      }else{
        S.lanc.push({d,v,t:tipo,cat,desc});
      }
    }
    form=null;salvar();
  }

  if(a=='comecar'){
    const renda=num($('#renda').value),ess=num($('#ess').value),ja=num($('#ja').value),atual=ym();
    if(!renda)return alert('Informe quanto você recebe.');
    const m0=atual<'2027-01'?'2027-01':atual;
    S={c:{renda,meta:num($('#mt').value),inicio:0,desde:atual,metaInicio:m0,prazo:12},contas:ess?[{n:'Contas fixas',v:ess,dia:5,pagas:{}}]:[],antes:0,prev:[],lanc:ja?[{d:atual+'-01',v:ja,t:'s',cat:'Outros',desc:'Gastos antes do app'}]:[]};
    salvar();
  }
  if(a=='pagar'){const x=S.contas[i],m=ym();x.pagas[m]=true;S.lanc.push({d:iso(new Date()),v:x.v,t:'s',cat:'Conta',desc:x.n,conta:{i:+i,m,n:x.n}});salvar()}
  if(a=='del'){if(!confirm('Apagar este lançamento?'))return;const[l]=S.lanc.splice(i,1);if(l.conta){const x=S.contas.find(y=>y.n==l.conta.n);if(x)delete x.pagas[l.conta.m]}salvar()}
  if(a=='base'){
    S.c.renda=num($('#renda').value);S.c.meta=num($('#mt').value);
    const m0=$('#m0')?.value,prz=Math.max(1,Math.min(60,Number($('#prz')?.value)||12));
    if(m0&&/^\d{4}-\d\d$/.test(m0))S.c.metaInicio=m0;
    S.c.prazo=prz;
    salvar();alert('Salvo.');
  }
  if(a=='addc'){const n=$('#cn').value.trim(),v=num($('#cv').value),dia=num($('#cd').value);if(!n||!v||dia<1||dia>31)return alert('Preencha nome, valor e dia (1 a 31).');S.contas.push({n,v,dia,pagas:{}});salvar()}
  if(a=='delc'){if(!confirm('Remover esta conta?'))return;S.contas.splice(i,1);salvar()}
  if(a=='exp'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));l.download='rota2028-backup.json';l.click()}
  if(a=='reset'){if(!confirm('Apagar todos os dados?'))return;localStorage.removeItem(K);localStorage.removeItem(SYNC_KEY);localStorage.removeItem(DIRTY_KEY);S=null;aba='hoje';loginMode=false}

  // --- Handlers do Supabase ---
  if(a=='login'){
    if(!sb)return alert('Sem conexão com o servidor. Tente novamente online.');
    const email=$('#semail')?.value?.trim(),password=$('#spass')?.value;
    if(!email||!password)return alert('Digite e-mail e senha.');
    setSyncStatus('Entrando...');
    const{data,error}=await sb.auth.signInWithPassword({email,password});
    if(error){alert('Erro ao entrar: '+error.message);setSyncStatus('')}
    else{usr=data.user;loginMode=false;await pullFromCloud(!S)}
  }
  if(a=='signup'){
    if(!sb)return alert('Sem conexão com o servidor. Tente novamente online.');
    const email=$('#semail')?.value?.trim(),password=$('#spass')?.value;
    if(!email||!password)return alert('Digite e-mail e senha.');
    if(password.length<6)return alert('A senha deve ter pelo menos 6 caracteres.');
    setSyncStatus('Criando conta...');
    const{data,error}=await sb.auth.signUp({email,password});
    if(error){alert('Erro ao criar conta: '+error.message);setSyncStatus('')}
    else if(data.session){
      usr=data.user;
      await pushToCloud();
      alert('Conta criada e sincronizada na nuvem!');
    }else{
      setSyncStatus('Confirme seu e-mail para ativar a nuvem.');
      alert('Conta criada! Verifique sua caixa de entrada para confirmar o e-mail.');
    }
  }
  if(a=='logout'){
    if(sb)await sb.auth.signOut();
    usr=null;subExpired=false;localStorage.removeItem(SYNC_KEY);localStorage.removeItem(PROF_KEY);localStorage.removeItem(DIRTY_KEY);setSyncStatus('');alert('Você saiu da conta.');
  }
  if(a=='syncnow'){
    if(!sb)return alert('Sem conexão com o servidor.');
    await pushToCloud();
    return;
  }
  if(a=='pullnow'){
    if(!sb)return alert('Sem conexão com o servidor.');
    await pullFromCloud(true);
    return;
  }

  tela();
});

document.addEventListener('change',e=>{
  const x=e.target;
  if(x.id=='dt'||x.id=='parc')atualizarSim();
  if(x.id=='imp'&&x.files[0])x.files[0].text().then(t=>{try{const o=migrar(JSON.parse(t)),n=Number.isFinite;
   if(!o.lanc.every(l=>n(l.v)&&/^\d{4}-\d\d-\d\d$/.test(l.d))||!o.contas.every(c=>n(c.v)&&n(c.dia)&&c.pagas)||!n(o.c.renda)||!n(o.c.meta)||!n(o.c.inicio)||!/^\d{4}-\d\d$/.test(o.c.desde))throw 0;S=o;salvar();tela()}catch(e){alert('Backup inválido.')}})
});
if(S)salvarLocal();tela();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
initAuth();
