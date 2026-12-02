(()=>{
 const openLooks=()=>{if(location.hash==='#looks')document.querySelector('#looks-disclosure').open=true;};window.addEventListener('hashchange',openLooks);document.querySelectorAll('a[href="#looks"]').forEach(a=>a.addEventListener('click',()=>document.querySelector('#looks-disclosure').open=true));openLooks();
 const endpoint='https://oaidyshglizryhqzybmf.supabase.co/functions/v1/customer-profile';
 const publicKey='sb_publishable_vJ3MWZvM1y7buQ0KzVt5fg_KJp2LWVF';
 const storageKey='gm.customer.profile.v1';
 const form=document.querySelector('#profile-form'),saved=document.querySelector('#profile-saved'),error=document.querySelector('#profile-error');
 const labels={interests:{camisetas:'Camisetas',camisas:'Camisas',polos:'Polos',calcas:'Calças',bermudas:'Shorts e bermudas',casacos:'Casacos e blazers',calcados:'Calçados'},occasions:{dia:'Dia a dia',trabalho:'Trabalho',fim:'Fim de semana'},colors:{neutros:'Neutros',claros:'Claros',escuros:'Escuros',terrosos:'Terrosos',coloridos:'Coloridos'}};
 labels.owned=labels.interests;
 let token='',state=null,step=0,queue=[],sending=false,refreshTimer,sessionId=crypto.randomUUID(),deleting=false;
 let behavior=false,lastVisitAt=0;const liked=new Set(),seen=new Set();let productObserver;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 for(const group of Object.keys(labels)){
  const container=form.querySelector('[data-survey-options="'+group+'"]');
  for(const [value,label] of Object.entries(labels[group])){const labelEl=el('label'),input=el('input');input.type='checkbox';input.name=group;input.value=value;labelEl.append(input,el('span',label));container.append(labelEl);}
 }
 async function api(action,body={},sessionToken=token,keepalive=false){
  let response;try{response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,...(sessionToken?{'X-Profile-Token':sessionToken}:{})},body:JSON.stringify({action,...body}),cache:'no-store',keepalive,signal:keepalive?undefined:AbortSignal.timeout(15000)});}catch{throw Error('Não foi possível conectar para salvar seu perfil. Confira a conexão e tente novamente.');}
  const data=await response.json();if(!response.ok){const e=Error(data.error||'Não foi possível consultar seu perfil.');e.status=response.status;throw e;}return data;
 }
 function showStep(value){step=value;form.querySelectorAll('[data-survey-step]').forEach((f,i)=>f.hidden=i!==step);document.querySelector('#survey-back').hidden=step===0;document.querySelector('#survey-next').hidden=step===2;document.querySelector('#survey-save').hidden=step!==2;document.querySelector('#survey-progress').textContent='Etapa '+(step+1)+' de 3 · '+['Seus tamanhos','Seu estilo','Sua seleção'][step];error.textContent='';}
 function readForm(){const d=new FormData(form);return {name:d.get('name'),sizes:Object.fromEntries(['top','bottom','shorts','shoes'].map(k=>[k,d.get(k)])),interests:d.getAll('interests'),owned:d.getAll('owned'),occasions:d.getAll('occasions'),colors:d.getAll('colors'),price:d.get('price')};}
 function fillForm(p){for(const key of ['name','price']){if(key==='price')form.querySelectorAll('[name=price]').forEach(i=>i.checked=i.value===p.price);else form.elements[key].value=p[key]||'';}for(const k of ['top','bottom','shorts','shoes'])form.elements[k].value=p.sizes[k]||'';for(const g of Object.keys(labels))form.querySelectorAll('[name="'+g+'"]').forEach(i=>i.checked=p[g].includes(i.value));form.elements.saveConsent.checked=true;form.elements.behaviorConsent.checked=state.profile.behaviorConsent;}
 function openForm(){form.hidden=false;saved.hidden=true;document.querySelector('#survey-cancel').hidden=!state;if(state)fillForm(state.profile.preferences);showStep(0);}
 document.querySelector('#survey-next').onclick=()=>showStep(step+1);document.querySelector('#survey-back').onclick=()=>showStep(step-1);
 document.querySelector('#edit-profile').onclick=openForm;
 document.querySelector('#survey-cancel').onclick=()=>{form.hidden=true;saved.hidden=false;};
 const sizeText=p=>Object.entries(p.sizes).filter(([,v])=>v).map(([k,v])=>({top:'parte de cima',bottom:'calça',shorts:'shorts',shoes:'calçado'}[k])+': '+v).join(', ');
 function contact(item){const p=state?.profile.preferences;return wa('Olá, Guilherme! '+(p?.name?'Sou '+p.name+'. ':'')+(item?'Gostaria de experimentar '+item.name+' na loja. ':'Quero ajuda para escolher peças e experimentar na loja. ')+(p&&sizeText(p)?'Meus tamanhos: '+sizeText(p)+'. ':'')+'Pode confirmar o preço e a disponibilidade para mim?');}
 function apply(data){
  state=data;behavior=data.profile.behaviorConsent;const p=data.profile.preferences;
  if(!behavior){queue=[];liked.clear();productObserver?.disconnect();}else for(const id of data.interestedIds||[])liked.add(id);
  form.hidden=true;saved.hidden=false;
  document.querySelector('#profile-heading').textContent=p.name?p.name+', vamos encontrar seu próximo look.':'Sua seleção começa por aqui.';
  document.querySelector('#profile-intro-copy').textContent='Suas preferências ficam salvas para a próxima visita neste navegador.';
  document.querySelector('#profile-summary').textContent=[sizeText(p),{promocoes:'Você prefere promoções.',colecao:'Você prefere a coleção a preço cheio.',ambos:'Você quer conhecer promoções e coleção.'}[p.price]].filter(Boolean).join(' · ');
  document.querySelector('#history-summary').textContent=behavior?`${data.summary.visits} acessos, ${data.summary.views} aberturas de peças e ${data.summary.interests} interesses registrados nos últimos 180 dias (até 2.000 interações recentes na seleção).`:'O histórico de navegação está desativado. A seleção usa apenas suas respostas.';
  document.querySelector('#selecao-pessoal').hidden=false;
  document.querySelector('#personal-title').textContent={promocoes:'Promoções para o seu perfil.',colecao:'Coleção para o seu perfil.',ambos:'Peças para o seu próximo look.'}[p.price];
  document.querySelector('#personal-description').textContent=behavior?'Seus tamanhos e respostas, com os interesses da sua navegação.':'Seus tamanhos e preferências orientam esta seleção.';
  document.querySelector('#personal-help').href=contact();
  const products=document.querySelector('#personal-products');products.replaceChildren();productObserver?.disconnect();
  const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  for(const [itemIndex,item] of data.recommendations.entries()){
   const card=el('article',null,'personal-product');card.dataset.productId=item.id;card.hidden=itemIndex>=4;
   const imageButton=el('button',null,'personal-image');imageButton.type='button';imageButton.setAttribute('aria-label','Ver detalhes de '+item.name);
   const img=el('img');img.src=item.image;img.alt='Foto original Foxton: '+item.name;img.loading='lazy';imageButton.append(img);
   const copy=el('div',null,'personal-copy');copy.append(el('h3',item.name));
   if(item.reasons.length)copy.append(el('p',item.reasons.join(' · '),'personal-reason'));
   const price=el('p');if(item.price<item.listPrice)price.append(el('del',money(item.listPrice)),document.createTextNode(' '));price.append(el('strong',money(item.price)));copy.append(price,el('small','Referência online de '+item.checkedAt.split('-').reverse().join('/')+'. Confirme na loja.'));
   const details=el('details'),summary=el('summary','Ver detalhes da peça');details.append(summary,el('p',item.description),el('p','Composição: '+item.composition),el('p','Tamanhos no catálogo consultado: '+item.sizes.join(', ')));
   let started=0;
   details.addEventListener('toggle',()=>{if(details.open){track('product_view',{productId:item.id});started=performance.now();}else if(started){track('view_duration',{productId:item.id,duration:Math.round((performance.now()-started)/1000)});started=0;}});
   imageButton.onclick=()=>{details.open=!details.open;};copy.append(details);
   if(behavior){const interest=el('button',liked.has(item.id)?'Interesse marcado':'Tenho interesse','interest-toggle');interest.type='button';interest.setAttribute('aria-pressed',String(liked.has(item.id)));interest.onclick=()=>{const active=!liked.has(item.id);active?liked.add(item.id):liked.delete(item.id);interest.setAttribute('aria-pressed',String(active));interest.textContent=active?'Interesse marcado':'Tenho interesse';track(active?'product_interest':'product_dismiss',{productId:item.id});void flush(true);};copy.append(interest);}
   const cta=el('a','Quero experimentar com Guilherme','btn');cta.href=contact(item);cta.target='_blank';cta.rel='noopener noreferrer';cta.onclick=()=>track('contact_click',{productId:item.id});copy.append(cta);card.append(imageButton,copy);products.append(card);
  }
  const more=document.querySelector('#personal-more');more.hidden=data.recommendations.length<=4;more.onclick=()=>{products.querySelectorAll('[hidden]').forEach(card=>card.hidden=false);more.hidden=true;};
  document.querySelector('#personal-empty').hidden=data.recommendations.length>0;
  document.querySelector('#ofertas').hidden=p.price==='colecao';
  const ranked=new Map(data.recommendations.map((p,i)=>[p.id,i]));
  document.querySelectorAll('.look').forEach((card,i)=>{const look=LOOKS[i];const score=(p.occasions.includes(look.category)?50:0)+look.products.reduce((n,p)=>n+(ranked.has(p.productId)?12-ranked.get(p.productId):0),0);card.style.order=String(-score);});
  observeProducts();
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(step!==2){showStep(step+1);return;}
  if(!form.reportValidity())return;const button=document.querySelector('#survey-save');button.disabled=true;error.textContent='';
  try{
   // Verify persistence before creating a server profile; never pretend a failed save succeeded.
   localStorage.setItem('gm.storage-check','1');localStorage.removeItem('gm.storage-check');
   const data=await api(state?'save':'create',{preferences:readForm(),saveConsent:form.elements.saveConsent.checked,behaviorConsent:form.elements.behaviorConsent.checked});
   if(data.token){token=data.token;localStorage.setItem(storageKey,token);}
   apply(data);track('visit');document.querySelector('#selecao-pessoal').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(e){error.textContent=e.name==='QuotaExceededError'||e.name==='SecurityError'?'Permita o armazenamento neste navegador para salvar seu perfil.':e.message;}finally{button.disabled=false;}
 });
 function track(type,extra={}){if(!token||!behavior||deleting)return;if(type==='visit'){if(Date.now()-lastVisitAt<1800000)return;lastVisitAt=Date.now();}queue.push({id:crypto.randomUUID(),sessionId,type,...extra});if(queue.length>120)queue.shift();}
 async function flush(keepalive=false){if(sending||!queue.length||!behavior||deleting)return;const batch=queue.splice(0,30);sending=true;try{await api('events',{events:batch},token,true);}catch{if(behavior&&!deleting)queue.unshift(...batch);}finally{sending=false;}}
 function observeProducts(){if(!behavior)return;productObserver=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting&&!document.hidden){const id=entry.target.dataset.productId;if(!seen.has(id)){seen.add(id);track('product_impression',{productId:id});}}},{threshold:.6});document.querySelectorAll('.personal-product').forEach(p=>productObserver.observe(p));}
 const sectionObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)track('section_view',{section:e.target.id});},{threshold:.25});
 for(const id of ['inicio','busca','looks','ofertas','sobre','consultoria','selecao-pessoal']){const section=document.getElementById(id);if(section)sectionObserver.observe(section);}
 document.addEventListener('toggle',e=>{if(e.target.matches?.('.product-details[open]')){const id=e.target.closest('.look-product')?.querySelector('[data-customer-product]')?.dataset.customerProduct;if(id)track('product_view',{productId:id});}},true);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-look]');if(b)track('look_view',{lookId:LOOKS[Number(b.dataset.look)].category});const p=e.target.closest('[data-customer-product]');if(p)track('contact_click',{productId:p.dataset.customerProduct});});
 document.querySelector('#export-profile').onclick=async()=>{try{const data=await api('export');const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='meu-perfil-guilherme.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){toast(e.message);}};
 document.querySelector('#delete-profile').onclick=()=>document.querySelector('#delete-confirmation').hidden=false;
 document.querySelector('#cancel-delete').onclick=()=>document.querySelector('#delete-confirmation').hidden=true;
 document.querySelector('#confirm-delete').onclick=async()=>{deleting=true;try{await api('delete');localStorage.removeItem(storageKey);token='';queue=[];location.reload();}catch(e){deleting=false;toast(e.message);}};
 setInterval(()=>flush(),10000);
 window.addEventListener('pagehide',()=>flush(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden){flush(true);}else if(token){track('visit');clearTimeout(refreshTimer);refreshTimer=setTimeout(async()=>{try{apply(await api('state'));}catch{}},500);}});
 (async()=>{try{token=localStorage.getItem(storageKey)||'';if(token){try{apply(await api('state'));track('visit');return;}catch(e){if(e.status!==401){error.textContent=e.message;form.hidden=false;return;}localStorage.removeItem(storageKey);token='';}}openForm();}catch{form.hidden=false;error.textContent='Permita o armazenamento neste navegador para salvar suas preferências.';}finally{document.querySelector('#profile-loading').hidden=true;}})();
})();
