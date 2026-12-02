export const CATEGORIES=['camisetas','camisas','polos','calcas','bermudas','casacos','calcados'];
export const OCCASIONS=['dia','trabalho','fim'];
export const COLORS=['neutros','claros','escuros','terrosos','coloridos'];
const select=(v,allowed)=>Array.isArray(v)?[...new Set(v.filter(x=>allowed.includes(x)))].slice(0,10):[];
export function validatePreferences(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Responda a pesquisa para salvar.');
 const sizes=input.sizes||{};
 const options={top:['PP','P','M','G','GG','XG','XXG','XXXG'],shorts:['PP','P','M','G','GG','XG','XXG','XXXG'],bottom:['36','38','40','42','44','46','48','50','52','54'],shoes:['36','37','38','39','40','41','42','43','44','45','46']};
 const cleanSizes={};for(const [k,values] of Object.entries(options)){
  if(sizes[k]&&!values.includes(sizes[k]))throw Error('Confira os tamanhos selecionados.');
  cleanSizes[k]=values.includes(sizes[k])?sizes[k]:'';
 }
 const price=['promocoes','colecao','ambos'].includes(input.price)?input.price:'ambos';
 return {name:typeof input.name==='string'?input.name.replace(/[<>\x00-\x1f]/g,'').trim().slice(0,60):'',sizes:cleanSizes,interests:select(input.interests,CATEGORIES),owned:select(input.owned,CATEGORIES),occasions:select(input.occasions,OCCASIONS),colors:select(input.colors,COLORS),price};
}
const weights={product_impression:.15,product_view:1,product_interest:5,product_dismiss:-5,contact_click:7,view_duration:.6};
export function recommend(preferences,catalog,events=[],now=Date.now()){
 const p=validatePreferences(preferences),history=new Map(),affinity=new Map();
 const byId=new Map(catalog.map(x=>[x.id,x]));
 for(const e of events){
  const item=byId.get(e.product_id);if(!item||!weights[e.event_type])continue;
  const age=Math.max(0,(now-Date.parse(e.created_at))/86400000);if(!Number.isFinite(age)||age>180)continue;
  const weight=weights[e.event_type]*Math.pow(.5,age/30);
  history.set(item.id,Math.max(-10,Math.min(15,(history.get(item.id)||0)+weight)));
  affinity.set(item.category,Math.max(-5,Math.min(8,(affinity.get(item.category)||0)+weight*.3)));
 }
 const ranked=[];
 for(const item of catalog){
  const sale=item.price<item.listPrice;
  if(p.price==='promocoes'&&!sale||p.price==='colecao'&&sale)continue;
  const sizeGroup=item.category==='calcados'?'shoes':['calcas','bermudas'].includes(item.category)?'bottom':'top';
  // Shorts may use letter sizing instead of trouser numbers; unknown equivalents are never inferred.
  const desired=item.sizeGroup==='top'&&sizeGroup==='bottom'?p.sizes.shorts:p.sizes[sizeGroup];
  const sizes=Array.isArray(item.sizes)?item.sizes:[];
  if(desired&&sizes.length&&!sizes.includes(desired))continue;
  let score=p.owned.includes(item.category)?1:0;const reasons=[];
  if(p.interests.includes(item.category)){score+=8;reasons.push('Peça do seu interesse');}
  if(p.occasions.some(x=>item.occasions.includes(x))){score+=4;reasons.push('Combina com sua rotina');}
  if(p.colors.some(x=>item.colorTags.includes(x))){score+=3;reasons.push('Cores que você prefere');}
  if(desired&&sizes.includes(desired)){score+=2;reasons.push('Seu tamanho na consulta do catálogo');}
  const learned=(history.get(item.id)||0)+(affinity.get(item.category)||0);score+=learned;
  if(learned>1)reasons.push('Pelas peças que despertaram seu interesse');
  ranked.push({...item,score,reasons:reasons.slice(0,3),suggestedSize:desired||null});
 }
 return ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,12);
}
export function publicProfile(row){return {id:row.id,preferences:row.preferences,behaviorConsent:row.behavior_consent,createdAt:row.created_at,lastSeenAt:row.last_seen_at};}
