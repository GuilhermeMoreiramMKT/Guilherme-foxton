import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildFoxtonSearchUrl,normalizeSearchSelection} from '../search.js';

test('exemplo do cliente preserva categorias e tamanhos como quatro facets repetidas',()=>{
 const url=new URL(buildFoxtonSearchUrl({categories:['bermudas-e-shorts','camisas'],sizes:['m','40']}));
 assert.equal(url.origin,'https://www.foxtonbrasil.com.br');assert.equal(url.pathname,'/roupas');
 assert.deepEqual(url.searchParams.getAll('facets'),['category-2/bermudas-e-shorts','category-2/camisas','tamanho/m','tamanho/40']);
 assert.equal(url.searchParams.get('page'),'1');assert.equal(url.searchParams.get('utm_campaign'),'A6NJ');
});
test('permite categorias ou tamanhos isolados e busca sem filtros',()=>{
 assert.deepEqual(new URL(buildFoxtonSearchUrl({sizes:['40']})).searchParams.getAll('facets'),['tamanho/40']);
 assert.deepEqual(new URL(buildFoxtonSearchUrl({categories:['camisas']})).searchParams.getAll('facets'),['category-2/camisas']);
 assert.deepEqual(new URL(buildFoxtonSearchUrl()).searchParams.getAll('facets'),[]);
});
test('remove duplicatas e valores não suportados sem alterar destino',()=>{
 const selected=normalizeSearchSelection({categories:['camisas','camisas','https://evil.example'],sizes:['m','m','999']});assert.deepEqual(selected.categories,['camisas']);assert.deepEqual(selected.sizes,['m']);assert.deepEqual(selected.fabrics,[]);assert.deepEqual(selected.colors,[]);
});
test('pesquisa substitui busca externa e oferece opções de privacidade',()=>{const html=fs.readFileSync('dist/public/index.html','utf8');assert(html.includes('id="profile-form"'));assert(html.includes('name="saveConsent" required'));assert(html.includes('name="behaviorConsent"'));assert(!html.includes('id="search-form"'));});
 test('tecido, cor, preço e ordenação usam as chaves oficiais sem perder os demais filtros',()=>{
 const url=new URL(buildFoxtonSearchUrl({categories:['camisas'],sizes:['m'],fabrics:['linho'],colors:['verde'],price:{min:100,max:1000},sort:'price:asc'}));
 assert.deepEqual(url.searchParams.getAll('facets'),['category-2/camisas','materia-prima/linho','cores-filtraveis/verde','tamanho/m','price/100:1000']);assert.equal(url.searchParams.get('sort'),'price:asc');
 });
 test('valida os dois limites de preço e completa o limite não informado',()=>{
 assert.equal(new URL(buildFoxtonSearchUrl({price:{min:'',max:300}})).searchParams.getAll('facets')[0],'price/52.2:300');
 for(const price of [{min:400,max:200},{min:-1,max:100},{min:200,max:99999},{min:'nope',max:500}])assert.throws(()=>buildFoxtonSearchUrl({price}),RangeError);
 });
