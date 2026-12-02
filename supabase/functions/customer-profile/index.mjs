import {validatePreferences,recommend,publicProfile} from '../../../customer/engine.mjs';
const projectUrl=Deno.env.get('SUPABASE_URL');
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const origins=new Set(['https://guilherme-foxton.vercel.app','https://guilherme-moreira-consultor-de-moda.vercel.app','http://localhost:3000']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const eventTypes=new Set(['visit','section_view','product_impression','product_view','product_interest','product_dismiss','look_view','contact_click','view_duration']);
const sections=new Set(['inicio','busca','looks','ofertas','sobre','consultoria','selecao-pessoal']);
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
async function db(path,method='GET',body){
 const r=await fetch(projectUrl+'/rest/v1/'+path,{method,headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json',Prefer:method==='POST'?'return=representation,resolution=ignore-duplicates':'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw Error('database_unavailable');
 return r.status===204?null:await r.json();
}
async function limited(key,max){
 const hour=new Date().toISOString().slice(0,13);
 const count=await db('rpc/customer_rate_limit','POST',{p_key:await sha(key+hour),p_expires:new Date(Date.now()+7200000).toISOString()});
 if(count>max)throw Error('rate_limit');
}
function summary(events){return {visits:events.filter(e=>e.event_type==='visit').length,views:events.filter(e=>e.event_type==='product_view').length,interests:events.filter(e=>e.event_type==='product_interest').length};}
async function state(row){
 const [catalog,events]=await Promise.all([db('customer_catalog?select=data&order=id'),row.behavior_consent?db('customer_events?profile_id=eq.'+row.id+'&select=id,event_type,product_id,look_id,section,duration_seconds,created_at&order=created_at.desc&limit=2000'):Promise.resolve([])]);
 const products=catalog.map(c=>c.data);
 const interests=new Map();for(const e of events){if(['product_interest','product_dismiss'].includes(e.event_type)&&!interests.has(e.product_id))interests.set(e.product_id,e.event_type==='product_interest');}
 return {profile:publicProfile(row),recommendations:recommend(row.preferences,products,events),summary:summary(events),interestedIds:[...interests].filter(([,liked])=>liked).map(([id])=>id)};
}
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origins.has(origin)?origin:'null','Access-Control-Allow-Headers':'content-type,apikey,x-profile-token','Access-Control-Allow-Methods':'POST,OPTIONS','X-Content-Type-Options':'nosniff'};
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(!origins.has(origin))return response({error:'Origem não autorizada.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return response({error:'Método não permitido.'},405);
 try{
  if(!req.headers.get('content-type')?.startsWith('application/json'))return response({error:'Formato inválido.'},415);
  if(Number(req.headers.get('content-length')||0)>24576)return response({error:'Requisição muito grande.'},413);
  const raw=await req.text();if(raw.length>24576)return response({error:'Requisição muito grande.'},413);
  const body=JSON.parse(raw);
  if(!body||typeof body!=='object')return response({error:'Requisição inválida.'},400);
  const token=req.headers.get('x-profile-token')||'';
  if(body.action==='create'){
   await limited('create:'+await sha(req.headers.get('x-forwarded-for')||req.headers.get('x-real-ip')||'shared'),20);
   if(body.saveConsent!==true)return response({error:'Autorize salvar seu perfil para continuar.'},400);
   const preferences=validatePreferences(body.preferences);
   const newToken=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
   const [row]=await db('customer_profiles','POST',{session_hash:await sha(newToken),preferences,behavior_consent:body.behaviorConsent===true});
   return response({token:newToken,...await state(row)},201);
  }
  if(!/^[0-9a-f]{64}$/.test(token))return response({error:'Perfil não encontrado neste navegador.'},401);
  const hash=await sha(token);
  await limited('profile:'+hash,240);
  const [row]=await db('customer_profiles?session_hash=eq.'+hash+'&select=*');
  if(!row)return response({error:'Perfil não encontrado neste navegador.'},401);
  const own='profile_id=eq.'+row.id;
  if(body.action==='state'){
   await db('customer_profiles?id=eq.'+row.id,'PATCH',{last_seen_at:new Date().toISOString()});
   return response(await state(row));
  }
  if(body.action==='save'){
   const preferences=validatePreferences(body.preferences);
   const [updated]=await db('customer_profiles?id=eq.'+row.id,'PATCH',{preferences,behavior_consent:body.behaviorConsent===true,updated_at:new Date().toISOString()});
   if(!updated.behavior_consent)await db('customer_events?'+own,'DELETE');
   return response(await state(updated));
  }
  if(body.action==='delete'){
   await db('customer_profiles?id=eq.'+row.id,'DELETE');
   return response({deleted:true});
  }
  if(body.action==='export')return response({profile:publicProfile(row),events:await db('customer_events?'+own+'&select=event_type,product_id,look_id,section,duration_seconds,created_at&order=created_at.desc&limit=20000')});
  if(body.action==='events'){
   if(!row.behavior_consent)return response({accepted:0});
   if(!Array.isArray(body.events)||body.events.length>30)return response({error:'Lote de eventos inválido.'},400);
   const catalog=await db('customer_catalog?select=id');const ids=new Set(catalog.map(p=>p.id));
   const events=[];
   for(const e of body.events){
    if(!uuid.test(e.id)||!uuid.test(e.sessionId)||!eventTypes.has(e.type))continue;
    if(e.productId&&!ids.has(e.productId))continue;
    if(e.lookId&&!['dia','trabalho','fim'].includes(e.lookId))continue;
    if(e.section&&!sections.has(e.section))continue;
    events.push({id:e.id,session_id:e.sessionId,profile_id:row.id,event_type:e.type,product_id:e.productId||null,look_id:e.lookId||null,section:e.section||null,duration_seconds:e.type==='view_duration'?Math.max(0,Math.min(300,Math.floor(Number(e.duration)||0))):null});
   }
   if(events.length)await db('customer_events?on_conflict=id','POST',events);
   return response({accepted:events.length});
  }
  return response({error:'Ação inválida.'},400);
 }catch(error){
  if(error.message==='rate_limit')return response({error:'Muitas solicitações. Tente novamente mais tarde.'},429);
  if(error instanceof SyntaxError||['Responda a pesquisa para salvar.','Confira os tamanhos selecionados.'].includes(error.message))return response({error:error instanceof SyntaxError?'Requisição inválida.':error.message},400);
  console.error('customer_profile_request_failed');return response({error:'Não foi possível salvar ou consultar o perfil agora. Tente novamente.'},503);
 }
});
