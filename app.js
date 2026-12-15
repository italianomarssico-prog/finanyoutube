const K='rota2028',$=s=>document.querySelector(s),R=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const M='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' '),CAT=['Comida','Mercado','Transporte','Lazer','Outros'];
const num=v=>{v=String(v).trim();if(v.includes(','))v=v.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replace(/\./g,'');return Math.max(0,Number(v)||0)};
const iso=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const dm=s=>s.slice(8)+'/'+s.slice(5,7),mais=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const esc=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
let S=null;try{S=JSON.parse(localStorage.getItem(K))}catch(e){}
let aba='hoje',form='',cat=CAT[0],msg='',rasc={renda:3000,ess:1800,respiro:300,meta:6000,inicio:0,pag:5};
const salvar=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch(e){alert('Não foi possível salvar neste aparelho.')}};
const base=c=>M.map((_,i)=>i<c.inicio?0:c.meta/(12-c.inicio));
const mes=d=>d.getFullYear()<2027?0:d.getFullYear()>2027?11:d.getMonth();
function conta(){const h=new Date(),hj=iso(h),pos=(h.getDay()+6)%7,seg=mais(h,-pos),dias=[0,1,2,3,4,5,6].map(i=>mais(seg,i));
 const teto=dias.reduce((a,d)=>a+(S.c.renda-S.c.ess-S.plano[mes(d)])/new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),0);
 const ini=iso(seg),fim=iso(dias[6]),sem=S.gastos.filter(g=>g.d>=ini&&g.d<=fim);
 const soma=l=>l.reduce((a,x)=>a+x.v,0),antes=soma(sem.filter(g=>g.d<hj)),deHoje=soma(sem.filter(g=>g.d==hj));
 const reservado=soma(S.prev.filter(p=>p.d>=hj&&p.d<=fim));
 const peso=d=>d.getDay()==5||d.getDay()==6?2:1,resto=dias.slice(pos).reduce((a,d)=>a+peso(d),0);
 const parte=Math.max(0,(teto-antes-reservado)*peso(h)/resto);
 return{h,hj,dias,teto,sem,deHoje,reservado,parte,pode:parte-deHoje,sobra:teto-antes-deHoje-reservado}}
const feito=d=>S.dias[d]||S.gastos.some(g=>g.d==d);
function sequencia(){let d=new Date(),n=0;if(!feito(iso(d)))d=mais(d,-1);while(feito(iso(d))){n++;d=mais(d,-1)}return n}
let sel=new Date().getDay();
const NOMES=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
function aviso(){const e=$('#sim');if(!e)return;const v=num($('#v').value),r=conta().sobra-v;e.className=v?'aviso '+(r<0?'mau':'bom'):'';e.textContent=!v?'':r<0?`Estoura o teto em ${R(-r)}. Dá para adiar ou diminuir?`:`Cabe. Vão sobrar ${R(r)} na semana.`;$('#reg').className='cta '+(v&&r<0?'mau':'')}
function hoje(){const c=conta(),d=c.dias[(sel+6)%7],ehHoje=iso(d)==c.hj,dom=sel==0,fds=sel==5||sel==6,gasto=c.sem.reduce((a,g)=>a+g.v,0),r=c.sobra<0;
 let h=`<p class="olho">${ehHoje?'Hoje':'Vendo'} · ${NOMES[sel]}, ${d.getDate()} ${M[d.getMonth()]}</p><h1>${dom?'Radar de Domingo':fds?'Modo Respiro':'Modo Ritmo'}</h1><p class="sub">${dom?'Dez minutos para olhar os próximos dias.':fds?'Lazer sem culpa, dentro do que cabe.':'Um teste de 15 segundos antes de gastar.'}</p>`;
 if(c.h.getDate()==S.c.pag&&ehHoje)h+=`<div class="card"><h2>Caiu o pagamento?</h2>Separe ${R(S.c.ess)} para as contas e ${R(S.plano[mes(c.h)])} para a meta.</div>`;
 h+=`<div class="card"><small>Resta do teto da semana</small><div class="n ${r?'vermelho':''}">${R(c.sobra)}</div><div class="barra ${r?'mau':''}"><i style="width:${Math.max(0,Math.min(100,(c.teto-c.sobra)/c.teto*100||0))}%"></i></div><div class="par"><small>Gasto ${R(gasto)}${c.reservado?' · reservado '+R(c.reservado):''}</small><small>Teto ${R(c.teto)}</small></div>${ehHoje&&!r?`<p class="sub">Para hoje: <b>${R(Math.max(0,c.pode))}</b></p>`:''}</div>`;
 if(dom||c.reservado||form=='prev')h+='';
 const prev=`<div class="card"><h2>Já tem data marcada</h2>${S.prev.filter(p=>p.d).map(p=>`<div class="lin"><span>${esc(p.t)} <small>${dm(p.d)} · ${R(p.v)}</small></span><span><button data-a="paguei" data-i="${S.prev.indexOf(p)}">Paguei</button> <button data-a="delprev" data-i="${S.prev.indexOf(p)}" aria-label="Remover">✕</button></span></div>`).join('')}${form=='prev'?`<input id="pt" placeholder="O que é?"><input id="pv" inputmode="decimal" placeholder="Valor"><input id="pd" type="date" value="${c.hj}" min="${c.hj}"><button class="cta" data-a="prevok">Reservar</button>`:'<button class="cta" data-a="prev">+ Anotar previsão</button>'}</div>`;
 if(dom)h+=prev;
 h+=`<div class="card"><h2>Vai gastar hoje?</h2><label for="v">Valor</label><div class="campo"><span>R$</span><input id="v" inputmode="decimal" placeholder="0,00"></div><input id="desc" aria-label="Descrição" placeholder="Ex.: farmácia, lanche"><p id="sim" role="status"></p><button id="reg" class="cta" data-a="gravar">+ Registrar gasto</button>${msg?`<p role="status">${msg}</p>`:''}</div>`;
 h+=`<div class="card"><h2>Gastos desta semana</h2>${c.sem.slice().reverse().map(g=>`<div class="lin"><span>${esc(g.cat||'Gasto')} <small>· ${dm(g.d)}</small></span><span><b>${R(g.v)}</b> <button class="ico" data-a="del" data-i="${S.gastos.indexOf(g)}" aria-label="Apagar">${svg('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')}</button></span></div>`).join('')||'<small>Nada anotado ainda.</small>'}</div>`;
 return dom?h:h+prev}
function plano(){const ac=S.real.reduce((a,v)=>a+(v||0),0),p=Math.min(100,ac/S.c.meta*100);
 return`<div class="hero"><small>Você já guardou</small><div class="n">${R(ac)}</div><small>${Math.round(p)}% de ${R(S.c.meta)}</small><div class="barra"><i style="width:${p}%"></i></div></div><h2>Mês a mês</h2><p>Escreva quanto conseguiu guardar. Se faltar, o app divide o restante.</p><div class="card">${M.map((m,i)=>`<div class="lin"><span><b>${m}</b><small>${S.real[i]==null?'Planejado':S.real[i]>=S.plano[i]-.01?'Cumprido, plano':'Abaixo do plano'} ${R(S.plano[i])}</small></span><input inputmode="decimal" data-m="${i}" value="${S.real[i]??''}" placeholder="guardei" aria-label="Guardado em ${m}"></div>`).join('')}</div><button class="cta" data-a="redis">Reorganizar os próximos meses</button><p role="status">${msg}</p>`}
function redistribuir(){const ab=M.map((_,i)=>i).filter(i=>i>=S.c.inicio&&S.real[i]==null),cap=Math.max(0,S.c.renda-S.c.ess-S.c.respiro);
 let falta=Math.max(0,S.c.meta-S.real.reduce((a,v)=>a+(v||0),0));
 ab.forEach((i,k)=>{S.plano[i]=Math.min(cap,falta/(ab.length-k));falta-=S.plano[i]});
 msg=falta>.01?`<span class="vermelho">Ainda ficam ${R(falta)} sem caber. Reveja a meta ou o prazo.</span>`:'Pronto. A meta continua de pé.'}
const campos=[['renda','Quanto entra por mês?'],['ess','Quanto vai para contas essenciais?'],['respiro','Quanto quer proteger para lazer por mês?'],['meta','Quanto quer guardar em 2027?'],['pag','Em que dia você recebe?']];
const form_=c=>campos.map(([k,t])=>`<label>${t}<input inputmode="decimal" data-c="${k}" value="${c[k]}"></label>`).join('')+`<label>Começar a guardar em<select data-c="inicio"><option value="0">Janeiro</option><option value="2" ${c.inicio==2?'selected':''}>Março</option></select></label>`;
function valida(c){const a=c.meta/(12-c.inicio);if(c.pag<1||c.pag>31)return'O dia do pagamento vai de 1 a 31.';if(c.renda-c.ess-a<c.respiro)return`Não fecha: guardar ${R(a)} e ter ${R(c.respiro)} de lazer passa do que sobra da renda.`;return''}
const ajustes=()=>`<h1>Meus números</h1>${form_(S.c)}<button class="cta" data-a="cfg">Salvar</button><p>${msg}</p><h2>Backup</h2><button data-a="exp">Exportar</button><label>Importar<input type="file" id="imp" accept=".json"></label><button data-a="reset">Apagar tudo</button>`;
const inicio=()=>`<h1>Saiba todo dia quanto pode gastar sem atrapalhar sua meta.</h1><p>Troque os valores de exemplo pelos seus.</p>${form_(rasc)}<button class="cta" data-a="comecar">Ver quanto posso gastar hoje</button><p class="vermelho">${msg}</p>`;
const svg=p=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
function tela(){if(S)S.dias=S.dias||{};const n=new Date().getDay();
 $('#dias').innerHTML=S&&aba=='hoje'?[1,2,3,4,5,6,0].map(d=>`<button data-d="${d}" class="${d==sel?'on':''} ${d==n?'agora':''}">${NOMES[d].slice(0,3)}</button>`).join(''):'';
 $('#abas').innerHTML=S?[['hoje','Hoje','M12 8a4 4 0 100 8 4 4 0 000-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1'],['plano','Plano','M4 6h16v15H4zM4 10h16M8 3v5M16 3v5'],['ajustes','Ajustes','M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4']].map(([a,t,p])=>`<button data-t="${a}" class="${a==aba?'on':''}">${svg(p)}${t}</button>`).join(''):'';
 $('#app').innerHTML=!S?inicio():{hoje,plano,ajustes}[aba]()}
document.addEventListener('input',e=>{if(e.target.id=='v')aviso()});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const{t,a,i,d}=b.dataset;if(d){sel=+d;msg=form=''}
 if(b.dataset.cat){cat=b.dataset.cat;document.querySelectorAll('[data-cat]').forEach(x=>x.className=x==b?'on':'');return}
 if(t){aba=t;msg=form='';scrollTo(0,0)}
 if(a=='comecar'&&!(msg=valida(rasc))){S={c:rasc,plano:base(rasc),real:Array(12).fill(null),gastos:[],prev:[],dias:{},check:{}};salvar()}
 if(a=='gravar'){const v=num($('#v').value);if(!v)return;S.gastos.push({d:iso(new Date()),v,cat:$('#desc').value.trim()});msg='Gasto registrado.';salvar()}
 if(a=='prev'){form='prev';msg=''}
 if(a=='prevok'){const n=$('#pt').value.trim(),v=num($('#pv').value),d=$('#pd').value;if(!n||!v||!d)return;S.prev.push({t:n,v,d});form='';salvar()}
 if(a=='paguei'){const p=S.prev.splice(i,1)[0];S.gastos.push({d:iso(new Date()),v:p.v,cat:p.t});salvar()}
 if(a=='delprev'){S.prev.splice(i,1);salvar()}
 if(a=='del'){S.gastos.splice(i,1);msg='';salvar()}
 if(a=='redis'){redistribuir();salvar()}
 if(a=='cfg'&&!(msg=valida(S.c))){S.plano=base(S.c);salvar();msg='Salvo. Se já registrou meses, reorganize em Minha meta.'}
 if(a=='exp'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));l.download='rota2028-backup.json';l.click()}
 if(a=='reset'){if(!confirm('Apagar todos os dados deste aparelho?'))return;localStorage.removeItem(K);S=null;aba='hoje';msg=''}
 tela()});
document.addEventListener('change',e=>{const x=e.target,{c,m}=x.dataset;
 if(c){(S?S.c:rasc)[c]=num(x.value);if(S)salvar()}
 if(m){S.real[m]=x.value.trim()===''?null:num(x.value);salvar();msg='';tela()}
 if(x.id=='imp'&&x.files[0])x.files[0].text().then(t=>{try{const o=JSON.parse(t),n=Number.isFinite,data=d=>/^\d{4}-\d\d-\d\d$/.test(d);
  if(![o.plano,o.real].every(l=>l.length==12)||!o.plano.every(n)||!o.real.every(v=>v===null||n(v))||!o.gastos.every(g=>n(g.v)&&data(g.d))||!o.prev.every(p=>n(p.v)&&(!p.d||data(p.d)))||!Object.values(o.c).every(n))throw 0;S=o;salvar();tela()}catch(e){alert('Este arquivo não é um backup válido.')}})});
tela();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
