# Perfis e seleção pessoal — versão de 02/12/2026

A pesquisa de três etapas substitui a busca que enviava visitantes à loja online. Salva nome opcional, tamanhos independentes (parte de cima, calça, shorts por letras e calçados), interesses, tipos de peças já possuídas, ocasiões, cores e preferência entre promoções, coleção ou ambos. Nenhum CPF, email ou telefone é necessário nesta versão. Os CTAs convidam o cliente a experimentar as peças na loja com Guilherme, via WhatsApp. Preço e estoque físico dependem de confirmação no atendimento.

O banco dedicado é o projeto Supabase `oaidyshglizryhqzybmf`, em São Paulo. A função `customer-profile` é a única porta de acesso do visitante. Gera uma chave aleatória de 256 bits, armazenada neste navegador, e guarda apenas seu hash no banco. A chave autoriza exclusivamente o próprio perfil. Não há recuperação automática em outro aparelho, associação por nome ou autenticação por CPF. A chave de serviço é fornecida pelo runtime da Edge Function e nunca é enviada ao cliente ou ao GitHub; apenas a chave publicável aparece no frontend. As tabelas têm RLS e nenhum acesso `anon`/`authenticated`; a função verifica a chave de perfil, valida os campos, restringe origens e limita requisições.

O consentimento para salvar respostas é separado do consentimento opcional para usar navegação. Sem este último, só a pesquisa orienta a seleção. Com ele, registram-se visitas, impressões, abertura de detalhes, interesse/desinteresse, tempo de visualização, abertura de looks, seções vistas e cliques para atendimento. A contagem de visitas não aumenta em cada troca rápida de aba. Lotes têm IDs para deduplicação e a revogação do consentimento apaga o histórico do próprio perfil; um trigger bloqueia gravações que concorrem com essa revogação. Os clientes podem editar, exportar ou apagar seus dados. A exclusão automática por prazo não foi ativada: revisão automática exigiu aprovação explícita dos prazos pelo proprietário. Até essa decisão, perfil e histórico são mantidos até exclusão solicitada.

As recomendações usam regras explícitas em `customer/engine.mjs`: preferências declaradas, compatibilidade com tamanhos consultados, tipos de peça já possuídos e afinidade derivada dos eventos (interesse e contato têm peso maior que impressão). Os sinais decaem com meia-vida de 30 dias; eventos com mais de 180 dias não influenciam a seleção. Isto não treina um modelo de IA nem altera sozinho os tamanhos declarados. Promoções/coleção respeitam a escolha expressa do cliente. O catálogo inicial tem nove produtos dos looks atuais, consultados em 26/11; a data fica visível e não representa estoque físico. O catálogo personalizado ainda não tem atualização automática a partir das ofertas. Não foram ativadas notificações fora do site.

`customer_catalog` mantém os dados das peças; `customer_profiles` as respostas; `customer_events` a trajetória com sessão e horário; `customer_journey_report` é uma visão privada para análise pelo proprietário no SQL Editor do Supabase. A fonte está em `customer/` e `supabase/`. Não existe uma tela administrativa pública. Para consultar o resumo como proprietário: `select * from public.customer_journey_report order by last_seen_at desc;`. Para acompanhar uma trajetória, filtrar `customer_events` por `profile_id` e ordenar por `created_at`.

Validação: build e 11 testes automatizados; integração real com dois perfis comprovando persistência, isolamento, deduplicação, filtros de preço e revogação; tentativa de leitura direta das tabelas com chave publicável negada. QA do navegador em 390×844 verificou pesquisa, marcação de interesse, retorno do perfil, ausência de overflow horizontal e exclusão. O Chromium de teste não reconheceu o certificado do proxy para fontes/imagem externas e para o Supabase; o teste de interface encaminhou as chamadas à API real por um cliente HTTPS que valida os certificados do ambiente. Essa adaptação foi exclusiva do teste, sem alterações de validação TLS no site. Os testes criaram e removeram somente perfis técnicos.

---

# Guilherme Moreira — curadoria de moda

Site responsivo em português, com Cloudflare Worker ESM sem dependências.

## Compilar

Execute `node build.mjs`. O código fonte da página está em `page.html`; a seleção editorial está em `looks.json`; a integração de ofertas está em `worker.js`.

## Conteúdo e atendimento

WhatsApp: +55 48 98815-1276. Código do vendedor: A6NJ. Os links incluem UTMs para identificar a origem da navegação. O código de vendedor deve ser informado pelo comprador no campo correspondente da Foxton; nenhum parâmetro de atribuição não documentado foi inventado. As fotos dos looks mostram modelos da Foxton; a seção Sobre mim exibe o retrato pessoal fornecido por Guilherme Moreira.

## Ofertas

`GET /api/offers` consulta a página pública inicial da Foxton e reproduz até três cards cujo link contém `oferta-`. Preserva imagens e destinos, restringe os domínios aceitos e não cria preços ou descontos. O cache em memória do processo e o cache HTTP expiram em até uma hora. A hospedagem não permite a API caches.default; o serviço não depende dela. Novos processos podem consultar a fonte antes desse prazo. A primeira visita após expirar atualiza os dados, inclusive em dias diferentes; não depende de uma tarefa manual diária nem de uma nova publicação. Não há rotina agendada enquanto o site está sem visitantes. Se a fonte falhar ou mudar, a página oferece acesso à Foxton sem exibir ofertas antigas como atuais.

## Validação

Verificados: sintaxe do Worker e do JavaScript da página, extração dos três cards reais da fonte, rejeição de domínios externos, respostas HTTP, erro da fonte e cache. QA visual em navegador não executado: runtime `cua_repl.js` indisponível neste ambiente. Os helpers locais do plugin Sites também não estão instalados; fonte sincronizada com Git e pacote tar equivalente criado a partir do mesmo commit.

## Refinamento visual e benefícios

Código A6NJ: até 15% de desconto e frete grátis em peças selecionadas, conforme informado pelo proprietário. As condições vigentes são confirmadas na Foxton. Todas as setas de navegação são SVG com stroke currentColor.

`motion.css` e `motion.js` implementam título por linhas, revelação por IntersectionObserver, paralaxe limitado na foto principal, progresso de leitura, interações e FAQ em cards com altura animada e expansão exclusiva. A preferência de movimento reduzido desativa os efeitos. O build injeta os dois arquivos no HTML e no Worker, sem dependências externas de animação.

Validação desta revisão: sintaxe da página e do Worker, substituição completa das setas, benefício corrigido, estrutura dos cards e simulação do FAQ (abrir, fechar, exclusividade, interrupção de animação e movimento reduzido). QA visual em navegador continua indisponível por ausência de cua_repl.js.

## Correção de carregamento em produção

Identificado HTTP 500 em `/api/offers`: o ambiente Sites bloqueia acesso ao cache padrão do Worker. Substituído por cache em memória com prazo de uma hora, deduplicação de consultas simultâneas e cache HTTP. Falhas da fonte retornam 503 sem impedir a página. O caminho de carregamento foi verificado no serviço publicado.

## Painel Minha seleção

A seção `#busca` oferece filtros múltiplos de categorias e tamanhos. O formulário GET nativo abre `/roupas` no site oficial da Foxton em nova aba e envia cada seleção como um parâmetro `facets` separado. Funciona sem JavaScript; com JavaScript, exibe resumo em tempo real, chips removíveis, contagem e botão de limpar. Os filtros não exigem conta e não são armazenados.

Categorias verificadas na configuração pública da página `/roupas`: bermudas-e-shorts, camisas, camisetas, polos, calcas e casacos-e-jaquetas, com a chave `category-2`. Tamanhos usam `tamanho/m`, `tamanho/40` etc. Os tamanhos selecionados se aplicam ao conjunto da busca, como alternativas, sem criar pares obrigatórios por categoria.

O exemplo bermudas + camisas + M + 40 foi consultado na Foxton: as quatro facets aparecem no estado da página retornada e os produtos têm categorias Camisas e Bermudas e Shorts. `tests/search.test.mjs` cobre o exemplo, busca parcial, busca vazia, normalização e equivalência entre envio nativo e URL gerada.

## Menu suspenso completo de filtros

O painel foi substituído por um card compacto com `details#filter-menu` inicialmente recolhido. Cada grupo abre suas opções por disclosure nativo; com JavaScript, apenas um grupo permanece expandido. O menu fecha ao concluir, clicar fora ou pressionar Escape. As seleções ficam em uma linha de chips com rolagem horizontal, evitando aumentar a altura do card.

Catálogo atual verificado no endpoint público usado pela Foxton: `https://foxton.myvtex.com/_v/proxy/search/facets?selectedFacets=productclusterids%2F167&sort=score%3Adesc&base=roupas&page=1&count=12`, com a origem pública `https://server-request-foxton.myvtex.com` utilizada pela implementação da própria loja. As chaves dos grupos foram verificadas também na configuração pública do menu de filtros da Foxton. `filter-catalog.js` contém a fotografia das opções consultadas nesta revisão: 10 categorias, 15 tecidos, 15 cores, 16 tamanhos, faixa de preço entre R$ 52,20 e R$ 5.498,00 e 7 ordenações. Não há consulta periódica das opções de filtros; atualizar o catálogo neste arquivo se a loja alterar sua taxonomia.

A faixa de preço usa `facets=price/min:max`, aceita um único limite e valida mínimos, máximos e ordem. Os demais grupos usam as chaves `category-2`, `materia-prima`, `cores-filtraveis` e `tamanho`. A seleção múltipla repete `facets`. O parâmetro `sort` mantém a sintaxe oficial. Sem JavaScript, os disclosures, os checkboxes e a ordenação continuam disponíveis; a faixa de preço exige JavaScript para compor o valor da facet.

Validado: 7 testes de busca, regressão do serviço de ofertas, sintaxe do build, regressões de FAQ e consulta HTTP 200 da Foxton confirmando, no estado retornado, camisas + linho + verde + M + preço 100:1000 com ordenação price:asc. Inspeção visual em navegador permanece indisponível neste ambiente.

## Retrato pessoal

A foto fornecida pelo proprietário está em `assets/guilherme-moreira-v1.jpg`, preservada sem edições. O build incorpora os bytes ao Worker, que atende `/assets/guilherme-moreira-v1.jpg` como image/jpeg com cache versionado. A seção Sobre mim substitui o monograma pelo retrato com legenda e enquadramento via object-fit/object-position em desktop e celular. Verificados HTTP 200, igualdade dos bytes com o original, resposta HEAD e referência no HTML. Inspeção visual no navegador permanece indisponível.

## Curadoria de looks — 26/11/2026

A seção de inspirações reúne três looks completos (dia a dia, trabalho casual e fim de semana), com nove produtos exclusivos do catálogo público da Foxton. A consulta às páginas `/novidades-foxton` e `/calcados` em 26/11/2026 forneceu links canônicos, preços, composição e variantes disponíveis. Os preços registrados não incluem cupom adicional; a interface apresenta a data e pede a confirmação das condições na loja. Não existe atualização automática desta seleção editorial.

As três imagens `assets/look-*-20261126.webp` são composições ilustrativas com IA feitas por um agente de edição a partir de fotos oficiais das peças. As fotos originais são exibidas nos detalhes de cada produto, com seus URLs de origem em `looks.json`. A calça Estivador Natural, a camisa Roman e os calçados não tinham fotos com modelo nas imagens disponibilizadas pelo catálogo consultado; foram usadas referências de produto. Cada look inclui todos os itens visíveis da combinação e oferece compra individual no site oficial, com os UTMs já utilizados pelo projeto.

O build copia as imagens para o site estático e também as incorpora ao Worker para preservar os dois formatos de hospedagem. `look-details.css` define a apresentação dos cards de produto e das montagens. Validação: build, sintaxe do JavaScript e testes existentes; fluxo no navegador com filtros por ocasião e abertura dos três looks (3, 4 e 3 peças).
