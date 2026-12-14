const K='rota2028',$=s=>document.querySelector(s),R=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const M='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ');
const num=v=>{v=String(v).trim();if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replace(/\./g,'');return Math.max(0,Number(v)||0)};
const iso=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const esc=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
let S=null;try{S=JSON.parse(localStorage.getItem(K))}catch(e){}
let aba='hoje',dia=new Date().getDay(),passo=0,msg='',rasc={renda:3000,ess:1800,respiro:300,meta:6000,inicio:0,pag:5};
const salvar=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){alert('Não foi possível salvar neste aparelho.')}};
const base=c=>M.map((_,i)=>i<c.inicio?0:c.meta/(12-c.inicio));
function novo(c){return{c,plano:base(c),real:Array(12).fill(null),gastos:[],prev:[],check:{}}}
function semana(){const h=new Date(),seg=new Date(h.getFullYear(),h.getMonth(),h.getDate()-(h.getDay()+6)%7);
 let teto=0,resp=0;for(let i=0;i<7;i++){const d=new Date(seg);d.setDate(d.getDate()+i);const m=d.getFullYear()<2027?0:d.getFullYear()>2027?11:d.getMonth(),n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
 teto+=(S.c.renda-S.c.ess-S.plano[m])/n;resp+=S.c.respiro/n}
 const ini=iso(seg),f=new Date(seg);f.setDate(f.getDate()+6);const lista=S.gastos.filter(g=>g.d>=ini&&g.d<=iso(f));
 const gasto=lista.reduce((a,g)=>a+g.v,0);return{ini,teto,resp:Math.max(0,Math.min(resp,teto)),gasto,sobra:teto-gasto,lista}}
const cartao=h=>`<section>${h}</section>`;
function hoje(){const w=semana(),fds=dia==5||dia==6;let h='';
 if(new Date().getDate()==S.c.pag){const m=new Date().getFullYear()<2027?0:new Date().getMonth();h+=cartao(`<h2>Dia de pagamento</h2>1. Separe os essenciais: <b>${R(S.c.ess)}</b><br>2. Guarde para a meta: <b>${R(S.plano[m])}</b><br>3. Livre no mês: <b>${R(S.c.renda-S.c.ess-S.plano[m])}</b>`)}
 const sem=`<div class="barra"><i style="width:${Math.max(0,Math.min(100,w.sobra/w.teto*100||0))}%"></i></div><p>Teto ${R(w.teto)}, gasto ${R(w.gasto)}</p>`;
 if(dia==0){const p=S.prev.reduce((a,x)=>a+x.v,0),ck=S.check[w.ini]||[];
  h+=cartao(`<h1>Radar de domingo, 10 minutos</h1>${['Conferi os gastos da semana','Vi o que entra nos próximos 7 dias','Anotei o que já está previsto','Confirmo o teto da nova semana'].map((t,i)=>`<label class="check"><input type="checkbox" data-ck="${i}" ${ck[i]?'checked':''}>${t}</label>`).join('<br>')}`);
  h+=cartao(`<h2>Previsto nos próximos 7 dias</h2>${S.prev.map((x,i)=>`<div class="lin"><span>${esc(x.t)}: ${R(x.v)}</span><button data-a="delprev" data-i="${i}">Remover</button></div>`).join('')}<input id="pt" placeholder="Ex.: aniversário quinta"><input id="pv" inputmode="decimal" placeholder="Valor"><button data-a="prev">Anotar previsão</button><p class="${p>w.teto?'ruim':'ok'}">Previsto ${R(p)} de um teto aproximado de ${R(w.teto)}.</p>`)}
 else h+=cartao(`<h2>${fds?'Respiro consciente':'Sobra nesta semana'}</h2><div class="n ${w.sobra<0?'ruim':'ok'}">${R(w.sobra)}</div>${sem}${fds?`<p>Seu respiro planejado é de <b>${R(w.resp)}</b> por semana. Cabe agora: <b>${R(Math.max(0,Math.min(w.resp,w.sobra)))}</b>.</p>`:`<p>Reservando o respiro do fim de semana, dá para usar <b class="${w.sobra<w.resp?'ruim':''}">${R(Math.max(0,w.sobra-w.resp))}</b> até quinta.</p>`}`);
 h+=cartao(`<h2>Vai gastar hoje?</h2><input id="v" inputmode="decimal" placeholder="Valor em R$"><div class="duo"><button data-a="sim">Só simular</button><button class="p" data-a="gastei">Gastei</button></div><p id="r" aria-live="polite">${msg}</p>`);
 if(w.lista.length)h+=cartao(`<h2>Gastos da semana</h2>${w.lista.map(g=>`<div class="lin"><span>${g.d.slice(8)}/${g.d.slice(5,7)}: ${R(g.v)}</span><button data-a="del" data-i="${S.gastos.indexOf(g)}">Apagar</button></div>`).join('')}`);
 return h}
function plano(){let ac=0,pl=0,ref=0;const b=base(S.c);
 const linhas=M.map((m,i)=>{ac+=S.real[i]||0;return`<div class="lin"><span><b>${m}</b> plano ${R(S.plano[i])}</span><input inputmode="decimal" data-m="${i}" value="${S.real[i]??''}" placeholder="guardado" aria-label="Guardado em ${m}"></div>`}).join('');
 const marcos=[2,5,8,11].map(i=>`${M[i]}: ${R(b.slice(0,i+1).reduce((a,v)=>a+v,0))}`).join('<br>');
 S.real.forEach((v,i)=>{if(v!=null){ac+=0;pl+=S.plano[i];ref+=v}});
 return cartao(`<h2>Guardado até agora</h2><div class="n ok">${R(ac)}</div><div class="barra"><i style="width:${Math.min(100,ac/S.c.meta*100)}%"></i></div><p>Meta: ${R(S.c.meta)}. Nos meses registrados: ${ref>=pl?'em dia':'faltam '+R(pl-ref)}.</p>`)+cartao(linhas+`<button class="p" data-a="redis">Redistribuir nos próximos meses</button><p aria-live="polite">${msg}</p>`)+cartao(`<h2>Marcos originais</h2>${marcos}`)}
function redistribuir(){const ab=M.map((_,i)=>i).filter(i=>i>=S.c.inicio&&S.real[i]==null),cap=Math.max(0,S.c.renda-S.c.ess-S.c.respiro);
 let falta=Math.max(0,S.c.meta-S.real.reduce((a,v)=>a+(v||0),0));
 ab.forEach((i,k)=>{S.plano[i]=Math.min(cap,falta/(ab.length-k));falta-=S.plano[i]});
 msg=falta>.01?`<span class="ruim">Ainda ficam ${R(falta)} sem caber. Reveja a meta ou o prazo.</span>`:'Plano atualizado. A meta continua de pé.'}
const campos=[['renda','Renda líquida por mês'],['ess','Despesas essenciais por mês'],['respiro','Respiro (lazer) por mês'],['meta','Meta até o fim de 2027'],['pag','Dia do pagamento']];
const campo=([k,t],c)=>`<label>${t}<input inputmode="decimal" data-c="${k}" value="${c[k]}"></label>`;
const inicio=c=>`<label>Começar a guardar em<select data-c="inicio"><option value="0">Janeiro</option><option value="2" ${c.inicio==2?'selected':''}>Março</option></select></label>`;
function valida(c){const a=c.meta/(12-c.inicio);if(c.pag<1||c.pag>31)return'O dia do pagamento vai de 1 a 31.';if(c.renda-c.ess-a<c.respiro)return`Não fecha: guardar ${R(a)} e ter ${R(c.respiro)} de respiro passa do que sobra da renda.`;return''}
function ajustes(){return cartao(`<h2>Meus números</h2>${campos.map(f=>campo(f,S.c)).join('')}${inicio(S.c)}<button class="p" data-a="cfg">Salvar e recalcular plano</button><p class="ruim">${msg}</p>`)+cartao(`<h2>Backup</h2><button data-a="exp">Exportar JSON</button><label>Importar JSON<input type="file" id="imp" accept=".json"></label><button data-a="reset">Resetar para meus números</button>`)}
function onboarding(){const g=[campos.slice(0,2),campos.slice(2,3).concat(campos.slice(4)),campos.slice(3,4)][passo];
 return cartao(`<h1>Passo ${passo+1} de 3</h1><p>Os valores são um exemplo. Troque pelos seus.</p>${g.map(f=>campo(f,rasc)).join('')}${passo==2?inicio(rasc):''}<button class="p" data-a="next">${passo==2?'Começar':'Continuar'}</button><p class="ruim">${msg}</p>`)}
function tela(){$('#dias').innerHTML=S&&aba=='hoje'?[1,2,3,4,5,6,0].map(d=>`<button data-d="${d}" class="${d==dia?'on':''}">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][d]}</button>`).join(''):'';
 $('#abas').innerHTML=S?[['hoje','Hoje'],['plano','Plano 2027'],['ajustes','Ajustes']].map(([a,t])=>`<button data-t="${a}" class="${a==aba?'on':''}">${t}</button>`).join(''):'';
 $('#app').innerHTML=!S?onboarding():{hoje,plano,ajustes}[aba]()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const{d,t,a,i}=b.dataset;
 if(d){dia=+d;msg=''}if(t){aba=t;msg=''}
 if(a=='next'){msg='';if(passo<2)passo++;else if(!(msg=valida(rasc))){S=novo(rasc);salvar()}}
 if(a=='sim'||a=='gastei'){const v=num($('#v').value);if(!v)return;const s=semana().sobra-v;
  msg=s<0?`<b class="ruim">Estoura o teto da semana em ${R(-s)}.</b>`:`<b class="ok">Cabe. Sobram ${R(s)}.</b>`;
  if(a=='gastei'){S.gastos.push({d:iso(new Date()),v});salvar()}}
 if(a=='del'){S.gastos.splice(i,1);msg='';salvar()}
 if(a=='prev'){const v=num($('#pv').value),n=$('#pt').value.trim();if(!n)return;S.prev.push({t:n,v});salvar()}
 if(a=='delprev'){S.prev.splice(i,1);salvar()}
 if(a=='redis'){redistribuir();salvar()}
 if(a=='cfg'){if(!(msg=valida(S.c))){S.plano=base(S.c);salvar();msg='Salvo. Se já registrou meses, toque em Redistribuir no Plano.'}}
 if(a=='exp'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));l.download='rota2028-backup.json';l.click()}
 if(a=='reset'){if(!confirm('Apagar todos os dados deste aparelho?'))return;localStorage.removeItem(K);S=null;passo=0;aba='hoje';msg=''}
 tela()});
document.addEventListener('change',e=>{const x=e.target,{c,m,ck}=x.dataset;
 if(c){(S?S.c:rasc)[c]=num(x.value);if(S)salvar()}
 if(m){S.real[m]=x.value.trim()===''?null:num(x.value);salvar();msg='';tela()}
 if(ck){const k=semana().ini;(S.check[k]=S.check[k]||[])[ck]=x.checked;salvar()}
 if(x.id=='imp'&&x.files[0])x.files[0].text().then(t=>{try{const o=JSON.parse(t),n=v=>Number.isFinite(v);
  if(![o.plano,o.real].every(l=>l.length==12)||!o.plano.every(n)||!o.gastos.every(g=>n(g.v)&&/^\d{4}-\d\d-\d\d$/.test(g.d))||!o.prev.every(p=>n(p.v))||!Object.values(o.c).every(n)||!o.real.every(v=>v===null||n(v))||!o.check)throw 0;S=o;salvar();tela()}catch(e){alert('Este arquivo não é um backup válido do Rota 2028.')}})});
tela();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
