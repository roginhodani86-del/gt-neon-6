# GT NEON 6 — Cidade Neon · mapa do código

O jogo era um `index.html` único de ~13.980 linhas. Foi modularizado sem
mudar comportamento: o HTML ficou só com a estrutura da página, o CSS foi
pra `assets/css/style.css` e o JavaScript foi dividido nos módulos
abaixo, na mesma ordem em que o código executava no arquivo único.

## Como carrega

Abertura em etapas (diretor 23/12, carregamento lento): o boot inline no
fim do `index.html` baixa `assets/three.min.js` e os módulos `01`–`24` em
paralelo (preload, prioridade baixa), mas **executa um por vez, na mesma
ordem de sempre**, respirando entre cada etapa. O menu aparece antes dos
sistemas pesados (toque pula a abertura; sem toque, ela termina e o menu
libera mesmo com o mundo montando), a barra do dock mostra **progresso
real** por etapa concluída, JOGAR/NOVO JOGO durante a montagem guarda o
pedido e entra ao ficar pronto, e se passar de ~20s aparece aviso com
**TENTAR DE NOVO**. `window.__gtBoot` guarda estado/tempos por etapa.
Todos compartilham o **escopo global**, igual ao arquivo único original:
`var` e `function` declarados num módulo são visíveis nos seguintes.
TV/aparelho fraco (UA de TV, GPU software/fraca, pouca RAM/núcleos ou
teto detectado baixo) ganha o mesmo teto mediano legível do celular no
módulo 01 — sem virar interface de toque e sem pixelar; PC forte não muda.
Sons são **locais** e só depois do menu/mundo pronto: amostras em fila
espaçada, vozes preguiçosas na fila do `preloadVoices`, tema do menu sem
pré-baixar 6,4 MB na abertura.

## Módulos

| # | Arquivo | O que tem |
|---|---------|-----------|
| 01 | `01-nucleo.js` | Helpers, detecção de hardware, renderer, céu, sol, nuvens, luzes |
| 02 | `02-texturas.js` | Texturas procedurais, materiais cacheados, helpers de relevo/estradas |
| 03 | `03-terreno-e-ruas.js` | Terreno, mar, grade de ruas, rodovias, pontes, marina, floresta |
| 04 | `04-predios-e-props.js` | Prédios, casas, praça, palmeiras, postes, semáforos, landmarks |
| 05 | `05-mansao.js` | Interior jogável da mansão da Lúcia |
| 06 | `06-personagens-e-carros.js` | Protagonistas, pedestres, carros, trânsito inicial, pickups |
| 07 | `07-audio.js` | Áudio com amostras reais (motor, cidade, rádio, vozes, efeitos) |
| 08 | `08-estado-e-missoes.js` | Estado do jogo, capítulo 1, progresso salvo, garagem |
| 09 | `09-controles-e-fisica.js` | Teclado, mouse, toque, joystick, helpers de física/colisão |
| 10 | `10-jogador-e-direcao.js` | Update a pé, direção, trânsito e IA da polícia |
| 11 | `11-mundo-vivo.js` | Pedestres, ciclo dia/noite, partículas, explosões, natação; **Fumaça do escapamento dinâmico** (10 níveis pela saúde: cor cinza→preta gradual, densidade/quantidade, falha do motor nível 2+) e **Detector de batidas** (`classifyImpact`: encostão/raspão = só arranhão no ponto exato sem subir nível; leve/média poucos níveis; pancada de longe pula pra 8–9 com amassadão e vidros estilhaçando; nível 10 = extremo/acumulado; oficina restaura tudo) |
| 12 | `12-combate-e-socio.js` | Ordens pro sócio, roda de armas, mira, cobertura, soco, props |
| 13 | `13-missoes-secundarias-cenarios.js` | Cenários e atores das missões secundárias 01–05 |
| 14 | `14-missoes-secundarias-logica.js` | Lógica das missões secundárias 01–05 |
| 15 | `15-camera-e-hud.js` | Câmera, HUD, minimapa, animação ambiente |
| 16 | `16-cutscene-abertura.js` | Cutscene de abertura e a fuga |
| 17 | `17-final-e-modo-foto.js` | Final triste cinematográfico e modo foto |
| 18 | `18-expansao-e-sistemas.js` | Expansão do norte (Parque do Passeio, Vila Seca 21 casas, Condomínio Vista Alta, Porto Alto 33+33 e 3 parques), gente nos veículos, polícia a pé, mapa completo do ESC |
| 19 | `19-loop-principal.js` | Loop principal, resize/orientação, enquadramento inicial |
| 20 | `20-clima-e-vidro.js` | Rodada 23/12/2026: vidro que trinca progressivo (01), estilhaço com física + som ao pisar (02), reflexo do asfalto molhado (03), chuva/poça/respingo/trovão (04), neblina volumétrica (05) + opções no ESC; + ciclo de clima (06). Aprimorado na etapa 3 de 23/12: teia/craquelé polidos, tiro quebra lateral, painel cede antes de cair; estilhaço repousa SOBRE a grama (não some sob os tufos) com quique por superfície; faixa de reflexo alongada em 3 amostras, poça secando, `wetForceReflection(true)` força o reflexo em sessão de teste/print sem mudar o padrão; relâmpago clareia o céu (`uFlash`), trovão abafado no carro; neblina densa de madrugada/pós-chuva + ESC DENSA |
| 21 | `21-graficos-e-vegetacao.js` | Rodada extra 23/12/2026: textura alta/4K opcional com redesenho real e estimativa de VRAM (07), parallax POM em parede/calçada/asfalto/telhado/pedra/tronco/terreno/expansão (08), grama que dobra com player/sócio/pedestre/carro + rastro (09), copas no vento do clima + folha caindo perto do player (10); **seção EXPERIMENTAIS do ESC estilo Minecraft** (nome/descrição/peso/ATIVAR-DESATIVAR com confirmação: 4K, parallax, reflexo molhado, neblina densa, chuva no máximo, grama, folhas — pesado nasce desligado/automático seguro) |
| 22 | `22-vida-urbana.js` | Rodada 24/12/2026 itens 11–15: pombos ciscando na praça que levantam em revoada em onda e pousam de novo + rolinhas em círculo com arrulho suave (11, NADA de gaivota); cachorro farejando/abanando que late e desvia do carro + gato de rabo alto que senta, lambe a pata, mia baixinho e foge de susto (12); guarda-chuva que abre na chuva, inclina no vento e fecha quando seca, quem não tem acelera o passo (13); dupla conversando gesticulando com balãozinho (perigo encerra) e pedestre no celular de cabeça baixa (14); 8 vitrines com interior por tipo de loja, toldo, ABERTO e letreiro neon com nome nas fachadas das avenidas, brilho quente à noite e neon do café piscando (15). Quantidade de bicho pelo detector; ESC > Experimentais: Vida urbana no máximo |
| 23 | `23-transito-vivo.js` | Rodada 25/12/2026 itens 16–25: semáforo de pedestre com boneco/mão/contagem + zebra nas 4 travessias e pedestre que espera/atravessa/apressa (16); trânsito buzina (horn.mp3 real, tom por veículo) e xinga em balão quando preso/fechado (17); motorista desvia de carro parado/pedestre/pregos conferindo o lado livre, sem lado freia (18); moto do trânsito empina em reta e corta giro no semáforo, jogador empina com Shift+acelerador e corta giro parado acelerando (19); caminhão de carga novo roubável com lona amarrada/aba tremulando ou carga aberta de caixas/barris (20); ônibus urbano com 2 pontos (abrigo/placa), porta dobrável, gente desce e sobe andando (21); metrô elevado estilo Metromover no canteiro da avenida da praça com estação e trem de 2 carros que para (22); barcos navegando em elipse com esteira em V e rastro de espuma, colisor acompanha (23); holofote do helicóptero policial trava com atraso, varre a rua quando perde o jogador, poeira no facho, forte à noite (24); cão policial K9 com condutor a partir de 3 estrelas a pé (late dog.mp3 real, morde a barra e segura) + faixa de pregos com luzinhas âmbar/cones e aviso à frente (25). ESC > Experimentais: Trânsito vivo no máximo. Nenhum som sintetizado novo |
| 24 | `24-emergencia-e-combate.js` | Rodada extra 25/12/2026 itens 26–30 (adiantando 26/12): ambulância pra ferido/atropelado e bombeiro pra incêndio/explosão — nasce numa rua perto, sirene real (siren.mp3) com Doppler próprio, luzes, para perto sem bloquear missão, equipe desce e age (paramédico ajoelha, trata e o ferido levanta; bombeiro joga água com vapor até apagar, salva carro antes de explodir), depois vai embora e limpa; jogador pode pegar a unidade (equipe foge) (26); fogo com chama animada, fumaça subindo e escurecendo, faísca com gravidade, luz tremulando (pool de 3 no PC, 1 no mobile), marca queimada, dano/reação, propagação contida (barril explode, caixa pega fogo, carro vizinho esquenta) e extinção por combustível/chuva/água — PC ALTO/ULTRA cheio, mobile reduzido (27); explosão por cima do `explodeAt` existente: clarão, anel/coluna de poeira, destroço com quique, onda empurrando no anel externo, fogo residual — regra do carro explodindo com jogador dentro, bombas e câmera lenta intactas (28); tiro com clarão + luz curta na boca da arma, cápsula ejetando com física/quique/tinido de amostra real, furo por material preso na superfície (lataria/parede/chão, nunca flutuando), leque visual da 12 (29); recuo por arma (12 > pistola > fuzil, subida no contínuo com teto) com recuperação suave e mira balançando por respiração/passo casada com a direção do tiro — sem decidir arma em 1ª pessoa no carro, sem botão de mira novo (30). ESC > Experimentais: Emergência e combate no máximo. Nenhum som sintetizado novo |
| 25 | `25-corpo-e-carro.js` | Rodada extra 25/12/2026 LOTE 1 itens 31–40: recarga/troca de arma animada com carregador (31), esquiva+contra no soco (32), ragdoll com peso (33), ferimento progressivo (34), roupa molha/seca (35), pegada molhada (36), rastro de pneu/burnout (37), suspensão por roda nos vizinhos (38), peça caindo com física (39), farol quebra/pisca (40). Detalhe na seção do lote 1 no fim |
| 26 | `26-cidade-viva.js` | Rodada extra 25/12/2026 LOTE 2 itens 41–50: rádio locutor/notícia do crime (41), celular do jogo sem pausar (42), modo foto filtro/pose/PNG (43), interiores loja/posto/garagem (44), casa comprável Vista Alta (45), missão por região (46), corrida de rua com apostas (47), 25 colecionáveis (48), som 3D com eco (49), mundo contínuo/streaming (50). Detalhe na seção do lote 2 no fim |
| 27 | `27-ambiente-vivo.js` | Rodada 26/12/2026 itens 51–60: pacote de 29 sons reais novos e específicos em `assets/sfx/` (Wikimedia Commons, licenças no cabeçalho do módulo; item 51 que substituiu o ray tracing) com gatilho no mundo (passo terra/píer/lama, moeda/caixa, galo/grilo/sapo/pássaro, sino, metrô, fogo, lata, placa, varal, granizo, vento) + ciclista da orla com campainha; sombra suave em tudo (PCFSoft, penumbra, recebe/projeta por tamanho, caixa justa no PC, celular mantém degrau); iluminação global aproximada por rebote do chão/céu/neon; névoa de calor no asfalto ao meio-dia seco; poeira na terra seca; lama que gruda/espirra/deixa rastro/suja lateral e lava na água; granizo em tempestade com quique, mancha que derrete e pedestre correndo; lixo/folha/lata no vento; toldo/plaquinha das vitrines e placas penduradas balançando/rangendo; varal das 21 casas da Vila Seca com fio cedendo e roupa ondulando (pesada na chuva). ESC > Experimentais: Ambiente vivo no máximo. Nenhum som sintetizado novo |
| 28 | `28-registro-npcs.js` | Correção 26/12/2026 (reteste do diretor: ciclista de trás pra frente, rodas a 90°, NPC novo parado e sem soco): **registro central de NPCs** — catálogo `NPC_TYPES` declara num lugar só nome/onde/movimento/função/espera/soco+reação/tiro/carro/polícia/conversa de cada tipo; `npcRegister()` registra quem nasce fora de `peds[]` (ciclista, passageiro do ônibus, paramédico, bombeiro, K9, atendente, NPC de missão secundária/regional — regional ganhou pessoa no marcador) e o registro cuida de espera viva, queda, fuga, volta ao posto e retomada sem quebrar missão/atendimento; combate (12/13) e loop (19) consultam o registro; validação reprova tipo sem movimento/espera/reação a soco. Antigos que já funcionavam (pedestre, guarda-chuva/celular/conversa em `peds[]`, policial a pé, ator, motorista, animais, sócio) mapeados como legado no catálogo. Ciclista corrigido no módulo 27 (rumo = tangente da rota, rodas no plano YZ do quadro girando no sentido do movimento, guidão na frente, sombra de contato) |
| 29 | `29-agua-e-ceu.js` | Rodada 27/12/2026 itens 61–70: churrasqueiras do Parque do Passeio (brasa pulsando, fumaça derivando no vento, estalo real); piscina das casas ricas de Vista Alta via `POOL_SPECS` (módulo 18) ondulando com cáustica/anéis/brilho do sol e azul aceso à noite; cachoeira no lago do Parque (lâmina, névoa, espuma) + correnteza do rio (filetes rio abaixo, empurrão em quem nada); onda/espuma da praia avançando e recuando; areia molhada escurecendo com onda+maré e pé molhado marcando a areia; lens flare pela direção real do sol com fade por prédio/nuvem/eclipse (substitui o fixo do módulo 06); lua com crateras/mares + maré mexendo no nível do mar; Via Láctea + estrela cadente à noite; eclipse solar raro (1 dia em 5, meio da manhã, escurece o dia com aviso); relâmpago desenhado + clarão geral da cena. ESC > Experimentais: Água e céu no máximo. Nenhum NPC novo, nenhum som sintetizado novo |
| 30 | `30-som-e-cidade.js` | Rodada 28/12/2026 itens 71–80: trovão com atraso/direção/grave pela distância + rolamento (gancho no 20); eco do tiro rebatendo nos prédios conforme paredes perto (gancho no disparo do 13); Doppler na sirene da polícia (gancho no 10, igual ambulância do 24); rádio com estática no portal do Túnel da Serra na rodovia norte + sinal fraco sob ponte/cânion; buzina por tipo também no carro do jogador (tom no 07, chamadores 09/12); alarme + pisca-alerta ao bater em carro parado; vitrine de vidro do banco/hospital/delegacia quebrando com estilhaço, sino real e estrela com testemunha (soco no 12, tiro no 13, batida no 30); Banco Neon norte da praça com caixa eletrônico e cofre assaltáveis canalizando perto (arma, alarme, estrela, cooldown); câmeras CCTV girando com cone que flagra assalto/procurado; Hospital Neon (cura paga) e Delegacia (fiança limpa ficha baixa) sul da praça. Gente nova registrada no catálogo do 28 (caixa-banco, seguranca-banco, enfermeiro, delegado). ESC > Experimentais: Som e cidade no máximo. Nenhum som sintetizado novo |

## Sons novos da rodada 23/12/2026 (reais, fonte livre)

Itens 06–10 e o aprimoramento dos itens 01–05 não trouxeram som novo: chuva/trovão/vidro reutilizam as amostras reais abaixo e nenhum som sintetizado foi acrescentado. Sombra de contato (feedback do diretor, carro flutuando): `contactShadowFactor()` no módulo 01 — blob sempre visível sob carros/personagens/props/prédios, mais forte sem mapa de sombra e no asfalto molhado, por cima da poça (renderOrder 2), fica no chão quando carro voa/personagem pula.

Baixados do Wikimedia Commons, arquivos locais em `assets/`:

| Arquivo | Origem | Licença |
|---------|--------|---------|
| `glass.mp3` | "Glass breaking" 1–3, Gravity Sound | CC BY 4.0 |
| `glassstep.mp3` | "Walking on gravel", Gravity Sound (filtrado p/ crocância) | CC BY 4.0 |
| `rain.mp3` | "Rain on leaves", Gravity Sound (loop cruzado sem emenda) | CC BY 4.0 |
| `thunder.mp3` | "Thunder 01", Amuzujoe | CC BY-SA 4.0 |
| `dog.mp3` | "Barking of a dog 2", Amada44 (cortado p/ 2 latidos) | CC BY-SA |
| `cat.mp3` | "Felis silvestris catus meows", Tobias Puderer (1 miado) | CC BY-SA 3.0 |
| `dove.mp3` | "Dove cooing", mary905 (arrulho suave; gaivota proibida pelo diretor) | Domínio público |

## Regras pra editar sem quebrar

1. **Não reordenar os módulos** nem os `<script>` no `index.html`: código
   de topo executa na ordem de carregamento (o mundo é construído assim).
2. **Funções adiantadas**: 8 funções moram num módulo anterior ao original
   (`propType`/`registerProp` no 04, `nearestCar`/`sideMoveLocked` no 08,
   `currentWeapon`/`buildWheel`/`updateWheel`/`toggleWheel` no 09) porque
   no arquivo único elas eram *hoisted* e módulos anteriores já as chamam
   durante a construção do mundo. Nos lugares originais ficou um comentário
   apontando pra onde foram.
3. **Pré-declarações no 01**: 18 `var` são pré-declaradas (sem valor) no
   topo do módulo 01 pelo mesmo motivo de hoisting; a declaração com valor
   continua no módulo de cada uma. Ao criar uma variável nova que um módulo
   anterior precise ler durante o carregamento, pré-declare lá também.
4. Código novo de topo num módulo só pode chamar funções/variáveis de
   módulos anteriores (ou do próprio). Dentro de funções chamadas durante
   o gameplay, pode usar qualquer módulo — a essa altura todos carregaram.
5. Cada módulo começa com `"use strict";` — manter.

## Rodada de correção de bugs — 24/12/2026 (1h, ordem do diretor)

1. **Botão do carro no celular**: a regra `body.mobile .tbtn{display:none}`
   escondia ENTRAR/SAIR/PULAR/CÂM/TROCAR. Agora ENTRAR aparece perto de
   carro dirigível (5,6 m) e SAIR fica sempre visível dentro do carro,
   retrato e paisagem; PULAR/FREIO, CÂM e TROCAR voltaram sem sobrepor
   joystick/minimapa/HUD. PC segue no E.
2. **Soco em NPC andando**: mira automática (vira pro alvo + passinho),
   bloqueio por parede/carro (`punchBlocked`), impacto na câmera e
   reação ao levantar (valentão revida, resto foge) via `_afterDown`.
   Soco no sócio com falas preservado.
3. **Colisão**: colisores girados (`rot`) em `collideCircle`/
   `pointInCollider` (casas da expansão, garagem, puxadinho, bancos);
   cerca-viva da mansão/jardim do condomínio e cerca da Vila Seca
   sólidas com vão na passagem; postes de placa no lugar do bloco
   invisível central; carro sólido a pé no formato real (caixa girada);
   corpo do pedestre sólido. Prédios/vitrines/posto/bombas/mansão já
   tinham colisor e foram conferidos; props derrubáveis intactos.
4. **Objetivo no celular**: caixa de objetivo + minimapa voltaram
   (estavam escondidos com o `#hud`); marcador no mundo já existia.
5. **Buzina nova** (exceção autorizada só pra buzina): síntese original
   dual-tone 370+440 Hz com harmônicos, segurar = contínua (H no PC,
   botão BUZINA no celular). Nenhum carro foi alterado.
6. **Grama do começo**: o gramado da mansão ficava fora dos tufos do
   item 9 (rejeitado por estar dentro do polígono da cidade) — agora
   entra e dobra a pé e de carro. Cerca-viva ganhou colisor; gramado
   baixo continua atravessável, dobrando.
7. **Frente da mansão**: o caminhozinho era faixa com fade desenhada
   antes do gramado e fundia com a grama. Agora é pedra clara com
   borda escura por cima do gramado, alinhado porta → rua, e tufo/
   flor não nasce sobre ele. Mansão não foi movida.
8. **Vento nas árvores**: balanço do item 10 existia mas era ~12 cm no
   topo (invisível no celular). Amplitude por aparelho no shader
   (PC 2,15x, celular 1,55x, pinheiro 0,55x), rajada ocasional no
   clima e queda por distância no shader. Sem custo de CPU por árvore.
9. **MODO PC / MODO MOBILE** no menu principal (+ ESC sincronizado,
   persistido; automático = detector). PC: alta otimizada GTX 970,
   textura ALTA (4K só manual), item 10 completo. Mobile: versão
   simplificada — vento mínimo/perto, folhas esparsas, reflexo/
   parallax/neblina/chuva reduzidos pelo degrau, textura teto
   mediano, densidade longe reduzida; nunca pixelado, nunca perde
   botão/objetivo/colisão. Forçar PC no celular avisa que pode
   travar/esquentar. **Cacos de vidro**: PC 44 cacos/52s com quique;
   mobile 9–14 cacos/14s, queda simples recalculando a superfície
   todo frame (não atravessa chão), assenta, some e croca ao pisar.
10. **Céu PC + detalhamento**: nuvens FBM no shader do céu (cumulus
    topo quente/base cinza, silver lining, cirrus; cobertura pelo
    clima) — ALTO/ULTRA cheias, MÉDIO macias, BAIXO/mobile barato.
    Seletor DETALHE AUTO/BAIXO/MÉDIO/ALTO/ULTRA no menu + ESC,
    persistido; AUTO = PC ALTO otimizado, celular MÉDIO legível.
    ULTRA avisa em qualquer aparelho; 4K só onde cabe.
11. **Veículos refeitos — Miami** (24/12, 510 referências em 17
    categorias; padrões sem copiar marca/logo/modelo): mesma quantidade
    de tipos — 8 dirigíveis (sedã de trânsito claro/cromado, esportivo
    supercarro Ocean Drive largo/baixo com asa/neon embaixo, picape alta
    de grade grande e caçamba funda, táxi amarelo xadrez com calota e
    letreiro na porta, viatura SUV alta faixa azul com holofote e roda de
    aço, moto esportiva de praia com aro colorido, food truck pastel de
    orla com luzinhas, guincho com chevron/escapamento vertical) + barco
    e helicóptero policial polidos. Silhueta/proporção própria por tipo
    (tabela `VEH_SPEC` no módulo 06), farol/lanterna com assinatura,
    grade genérica sem logo, roda desenhada por categoria, paleta de
    Miami por classe e trânsito com sedã/picape dominantes. Silhueta vale
    no simples (mobile) e no detalhado (PC); simples com metade dos
    vértices de antes (roundedBox 1 segmento). Colisão, dano/deformação,
    vidro, fumaça, ocupantes, entrar/sair, buzina e LOD preservados —
    proxy de LOD agora mantém a silhueta do tipo.
    Verificação headless (sem print, ordem do diretor): 8 tipos ×
    simples/detalhado instanciados com o THREE do jogo — 160/160
    (rodas, painéis de vidro, dims, bbox, LOD, deformação com vidro
    junto e blob/neon fora); lógica da rodada 28/28 (ENTRAR/SAIR e
    rótulos, soco em NPC andando fora do rumo, colisão amostral incl.
    colisor girado, seletores MODO/DETALHE persistidos e inválidos
    rejeitados, 14 cacos mobile assentando exatos na superfície em
    ladeira, objetivo/minimapa/botões no HTML+CSS retrato e paisagem).
    Gameplay filmado no aparelho continua dependendo do teste do diretor.
12. **Nuvem volumétrica PC** (24/12, 240 referências em 8 categorias):
    raymarch curto (10–22 passos por DETALHE) numa camada y=185–345 no
    shader do céu, ruído fbm 3D, base achatada, topo arredondado,
    auto-sombra (amostra em direção ao sol), silver lining, pôr do sol
    tingindo por baixo, base escura de tempestade, cirrus fino separado,
    cobertura/vento do ciclo de clima (mesmo vento das árvores).
    MODO PC ALTO/ULTRA liga; MÉDIO reduz passos; BAIXO/MOBILE céu FBM
    simplificado; forçar PC no celular liga com passos contidos.
    Raymarch em render target de MEIA resolução (metade do buffer de
    desenho, half-float), composto no shader do céu; saída antecipada
    quando a nuvem fecha. Custo estimado GTX 970: ~1/4 dos pixels do
    céu × 15–17 passos no ALTO — só o teste no PC confirma o FPS.
    Auditoria das alegações da rodada (diretor incrédulo, com razão):
    núcleo provado por teste headless — ENTRAR/SAIR+rótulos, soco em NPC
    andando, colisão amostral por região + vão da cerca-viva, objetivo/
    distância/marcador, buzina 370+440, grama/caminho da mansão, vento
    PC>mobile, seletores MODO/DETALHE/META FPS persistidos, cacos mobile
    assentando, nuvem por modo/detalhe e cobertura por fase do clima.
    Achado e corrigido na auditoria: chips MODO/DETALHE estavam mortos
    até o módulo 01 carregar (agora têm fiação antecipada igual à
    qualidade/meta). Visual no aparelho (nuvem, vento, grama, botões em
    retrato/paisagem) só o teste do diretor confirma.

## Correção urgente — noite de 24/12/2026 (teste do diretor REPROVOU)

O diretor testou no aparelho e reprovou três coisas que o teste de
lógica tinha dado como prontas. Registrado sem enfeite: **não estava
pronto**. Causas achadas e correções:

1. **Botão ENTRAR sumia**: a visibilidade dependia de classe `.show`
   num CSS externo + raio curto de 5,6 m até o centro do carro
   (viatura excluída sempre, veículo grande longe do centro) + o loop
   principal chegar até a atualização da interface. Agora estado
   único `carEnterState/updateCarButton` (módulo 09): raio de 5,5 m
   até a **carroceria**, qualquer carro parado/dirigível (viatura
   parada dá pra tomar, policial desce), motivo curto na tela quando
   não dá (DESTROÇO/RÁPIDO!/VIATURA/BLOQUEIO), visibilidade forçada
   por estilo inline, vigia por intervalo independente do loop e
   resgate se o aparelho de toque for detectado como PC. SAIR sempre
   visível dentro do carro. Botão maior (92 px, 72 px em tela baixa).
2. **Grama atravessando concreto**: a grama nascia **antes** das ruas
   da grade existirem (`ROAD_SEGMENTS` monta depois no módulo 03),
   então `onGridRoad()` respondia sempre "não" ao plantar; e o
   retângulo da mansão incluía driveway, calçada e laje da cidade, e
   o da praça incluía o deck de concreto. Máscara nova por superfície
   (`grassSurfaceOK/grassTuftOK`, módulo 03): na cidade só gramado de
   verdade (frente da mansão, parque oeste, canteiros da praça, faixa
   do calçadão), fora só terra/relva; nunca asfalto, calçada,
   concreto, caminho de pedra, driveway/garagem, deck, píer, pátio
   de posto/oficina, fonte ou areia — com anel de 1,18 m pra lâmina
   e a dobra não cruzarem a borda. Textura do gramado e florzinhas
   usam a mesma máscara. Grama que dobra só existe onde há tufo.
3. **Alarme era a buzina**: soco no carro disparava `sfx('horn')`
   (dual-tone 370+440). Alarme agora é sirene eletrônica própria
   (`carAlarm`, módulo 07): 6 chirps alternados subindo/descendo,
   ~2,6 s, para sozinho, volume pela distância, trava anti-spam de
   9 s por carro, não toca no carro da Lúcia/do jogador nem ao
   entrar nele. Gatilhos: soco e tiro em carro estacionado alheio.
   Buzina dual-tone continua só no botão BUZINA/tecla H (e nos usos
   de roteiro: distração da secundária e trânsito da cutscene).

Verificação headless com o código real extraído dos módulos: 50/50
(máscara em 25 pontos + varredura da cidade sem tufo sobre asfalto
fora de gramado, estado do botão em 13 cenários incl. spawn/driveway,
alarme sem 370/440 e com travas). Gameplay no aparelho continua
sendo o veredito — aguardando reteste do diretor. **Não publicado no
GitHub** sem nova aprovação dele.

## Rodada extra 25/12/2026 — LOTE 1, itens 31–40 (módulo 25)

Ordem do diretor: mais dez itens e, terminando, mais dez. Backup antes:
`backups/gt-neon-6-antes-itens-31-40-20261225.zip`. Módulo novo
`25-corpo-e-carro.js` (loader sequencial preservado, etapa nova no fim),
tick no loop depois do 24. Nenhum som sintetizado novo (fatias reais de
door/crash/skid/ocean). Arma em 1ª pessoa dentro do carro continua NÃO
decidida. **Não publicado no GitHub** sem aprovação dele.

- **31 Recarregar/trocar arma**: carregador por arma (pistola 12, fuzil
  30, 12 = 6) sobre a munição total do save; R a pé recarrega (no carro
  R segue rádio), recarga automática ao esvaziar, arma abaixa/inclina,
  carregador cai e o novo sobe, ferrolho fecha, HUD mostra
  carregador/reserva; não atira durante recarga nem troca (clique seco);
  troca de arma com animação curta e cancela recarga.
- **32 Esquiva/contra**: NPC alerta desvia com passo lateral inclinando
  (chance por temperamento; policial > valentão > medroso), valentão/
  policial contra-ataca; jogador rápido de lado esquiva do contra.
  Sócio intocado — falas exatas preservadas.
- **33 Ragdoll peso**: gravidade forte, quique curto com poeira/som,
  membros debatendo e relaxando, assenta exato no chão, levanta com
  esforço no fim do timer se tiver vida, fica se morreu. Só perto do
  jogador (mobile alcance menor).
- **34 Ferimento progressivo**: estágios pela fração de vida — leve,
  moderado (manca, segura o lado, mais lento), grave (sangue contido
  no chão, bem lento); jogador com vinheta contida e aviso; cura
  (ambulância do 26/kit) volta estágio a estágio.
- **35 Roupa molha/seca**: chuva/água escurecem e dão brilho ao tecido
  (material clonado por pessoa, modelo intacto), ombros pesam, gotas
  escorrem encharcado; seca com tempo/sol (noite mais devagar).
- **36 Pegada molhada**: encharcado deixa pegada escura em
  asfalto/calçada/píer (máscara por superfície), secando até sumir.
- **37 Rastro de pneu/burnout**: marca em derrapagem (4 rodas),
  frenagem forte e burnout (freio de mão + acelerador parado segura o
  carro, fumaça branca, aviso); só piso duro, some com o tempo,
  mobile com pool menor.
- **38 Suspensão por roda**: carros vizinhos em movimento ganham mola
  individual por roda com velocidade própria (sobe na lombada, estica
  no buraco, dentro do curso), carroceria inclina pela compressão de
  cada lado; jogador mantém o sistema completo existente.
- **39 Peça caindo**: pancada forte solta para-choque/capô/retrovisor/
  porta conforme lado e força, com física (voa, quica, assenta, some)
  e vão escuro no carro; oficina restaura. Detector de batidas e
  fumaça dinâmica intactos; soco/tiro não soltam peça.
- **40 Farol quebra/pisca**: material próprio por farol/lanterna na
  1ª pancada; média pisca falhando, forte/tiro quebra apagado e o
  outro lado falha; feixe e SpotLight enfraquecem; oficina restaura.

Verificação: `node --check` em todos os módulos OK; lógica pura do
módulo 25 extraída e testada 40/40; simulação headless com stubs do
tick inteiro (recarga bloqueando tiro, esquiva+contra, ragdoll
assentando, estágio grave, roupa/pegada, burnout, suspensão, peça/
farol e restauração na oficina) 24/24. Visual, sensação e FPS no
aparelho: só o reteste do diretor confirma.

## Rodada extra 25/12/2026 — LOTE 2, itens 41–50 (módulo 26)

Só começou depois do lote 1 (31–40) verificado, ZIP reconstruído
(SHA-256 f9425bc5…) e backup `backups/gt-neon-6-antes-itens-41-50-20261225.zip`.
Módulo novo `26-cidade-viva.js`, etapa nova no fim do loader sequencial,
tick depois do 25. Capítulo 1, 5 secundárias roteirizadas, menu antigo,
ESC, MODO/DETALHE/META FPS, modo foto ULTRA e saves existentes intactos
(progresso novo em chave própria `gtneon6-cidade-viva-v1`, zerada junto
no NOVO JOGO). **Não publicado no GitHub** sem aprovação dele.

- **41 Rádio locutor**: crime do jogador (gancho no `addWanted`) e
  explosão viram plantão da Neon FM; notícia da cidade a cada ~1 min
  (trânsito, tempo pelo clima real, corrida, estrela neon, casa,
  posto, Porto Alto, Vila Seca). Banner na tela + voz do aparelho em
  pt-BR (`speechSynthesis`) com o rádio ligado no carro, música abaixa
  pro locutor. Sem player externo/música nova.
- **42 Celular do jogo**: T ou botão 📱, painel no canto sem pausar —
  contatos (ligar pro sócio com fala, oficina, corrida), mensagens
  (notícias + objetivo), mapa (região atual, estrelas, casa, objetivo)
  e foto.
- **43 Modo foto**: Y ou pelo celular — 5 filtros (Normal/Neon/Pôr do
  sol/Noir/Vintage via CSS no canvas), 5 poses pros dois, ângulo e
  zoom contidos, baixar PNG renderizando o quadro na hora. Modo foto
  ULTRA do menu preservado.
- **44 Interiores**: loja de conveniência fechada em volta do balcão/
  prateleiras/atendente existentes (paredes, teto, porta no meio,
  geladeira, faixa ABERTO; E compra lanche $20 cura +30); quiosque do
  frentista no Posto Neon com placa de preço e atendente animado;
  Garagem do Júlio com elevador, pilha de pneus, painel de
  ferramentas, luz de teto e E pro Júlio consertar o carro ($200,
  restaura peça/farol/amassado). Colisão e saída claras.
- **45 Casa comprável**: Vista Alta (675,-675), placa VENDE-SE
  $250.000, compra com dinheiro do jogo, save persistido, placa vira
  SUA CASA, interior com sofá/cama/TV/cozinha, cura lenta dentro,
  E dorme (vida cheia + relógio), garagem coberta ao lado. Mansão da
  Lúcia intacta.
- **46 Missão por região**: 5 curtas com marcador `!` e objetivo
  próprios — Neon Bay (entrega na praia $3.000), Parque (câmera no
  lago $4.000), Vila Seca (remédio $5.000), Vista Alta (foto da
  mansão $8.000), Porto Alto (caixa do porto $10.000); ir e voltar,
  save por região, bônus $25.000 fechando as 5.
- **47 Corrida de rua com apostas**: largada na praça de carro, aposta
  $500/$2.000 conforme a grana, contagem, 6 checkpoints, oponente
  dirigindo o mesmo trajeto com borracha leve; ganhar paga o dobro,
  perder perde a aposta. Notícia na Neon FM.
- **48 Colecionáveis**: 25 estrelas neon girando (5 por região),
  contador no toast e no celular, bônus $5.000 por região e $50.000
  completando, save persistido, streaming por distância.
- **49 Som 3D com eco**: `cvPlay3D` com volume por distância e eco
  curto de amostra real em loja/posto/garagem/beco/torre/galpão/casa;
  sons do jogo ouvidos nesses lugares também ganham eco (com trava
  anti-spam). Nenhum som sintetizado novo.
- **50 Mundo contínuo**: regiões ligadas por estrada sem tela (já era
  assim; loader inicial sequencial preservado), streaming por
  distância ligando/desligando colecionáveis/marcadores/atendentes/
  placa, aviso de região descoberta ao atravessar, LOD existente
  mantido.

Verificação: `node --check` em todos os módulos OK; lógica pura +
simulação headless com stubs do módulo 26 (notícia de crime, locutor,
celular, foto/filtro/pose/câmera, compra+dormir na casa com save,
colecionável, missão regional completa pagando, corrida ganhando e
perdendo aposta, oponente dirigindo, região descoberta) 36/36.
Visual, voz do locutor no aparelho, encaixe dos interiores/casa no
terreno e FPS: só o reteste do diretor confirma.

## Registro central de NPCs (módulo 28) — tabela de tipos

Correção de 26/12/2026 a partir do reteste do diretor. Regra da casa:
NPC novo só entra declarando o tipo em `NPC_TYPES` (módulo 28) com
movimento/rota, espera viva e reação a soco — `npcValidateRegistry()`
reprova quem faltar e o spawn grita no console. Quem nasce fora de
`peds[]` chama `npcRegister({type, mesh, owner, home, resume})` e
ganha queda/fuga/volta ao posto pelo registro; essencial de
missão/atendimento nunca some nem quebra a missão. Legado = já
funcionava no sistema próprio e ficou mapeado, sem reescrita.

| Tipo | Onde | Movimento / espera | Soco → reação | Sistema |
|---|---|---|---|---|
| pedestre | calçadas/praia/norte | anda pela calçada até um destino | cai (ragdoll), levanta, foge ou revida | legado `peds[]` |
| guarda-chuva | calçadas (1/3) | anda; abre na chuva, inclina no vento | sem esquiva: cai, guarda-chuva fecha, foge | legado `peds[]`+22 |
| celular | calçadas (1/3) | anda olhando a tela acesa | distraído, sem esquiva: cai e foge | legado `peds[]`+22 |
| conversa | praça/calçadas | dupla gesticulando 8–17s, depois anda | sem esquiva: cai; parceiro foge | legado `peds[]`+22 |
| ciclista | volta da praça/orla | pedala pra frente, rodas no plano do quadro, campainha | cai com a bike, levanta, foge pedalando, volta à rota | registro (27+28) |
| passageiro-onibus | pontos e porta do ônibus | espera acenando, sobe/desce andando | cai, foge, volta pro ponto e pega o próximo | registro (23+28) |
| paramedico | ambulância na ocorrência | corre ao ferido, ajoelha e trata | cai, foge um pouco, volta a tratar | registro (24+28) |
| bombeiro | caminhão no incêndio | corre ao fogo, joga água até apagar | cai, foge um pouco, volta a apagar | registro (24+28) |
| condutor-k9 | 3+ estrelas a pé | patrulha/persegue com o cão | esquiva, contra-ataca, persegue | legado policial `peds[]` |
| k9 | com o condutor | persegue, late, morde e segura | ganido, cai de lado, volta pro condutor | registro (23+28) |
| atendente | posto/loja/garagem | no posto, olha e acena pra quem chega | cai, foge um pouco, volta pro posto | registro (26+28) |
| missao-secundaria | marcadores numerados | no ponto, olha e acena | cai, foge um pouco, volta; missão intacta | registro (13+28) |
| missao-regional | 1 por região | no marcador, acenando | cai, foge um pouco, volta; missão intacta | registro (28) |
| ator-missao | cenas das secundárias | roteiro: persegue/atira/foge/rende | cambaleia, perde vida, pode cair | legado `SIDE.actors` |
| policial-pe | patrulha/viatura | patrulha, persegue, prende | esquiva, contra-ataca, persegue | legado `peds[]` |
| motorista | veículos do trânsito | dirige, desvia, buzina/xinga; roubado foge a pé | no carro amassa+alarme; a pé cai e foge | legado ocupantes+`peds[]` |
| cachorro/gato | praça/calçadas/praia | fareja/anda; senta e lambe a pata | susto: foge de perto do soco | legado URBAN (22) + susto (28) |
| pombo/rolinha | praça/praia | cisca e voa em revoada; círculo na praia | susto: levanta voo | legado URBAN (22) + susto (28) |
| socio | segue o jogador | segue/ordens (B) | cena falada exata do diretor | legado (10/12) |

## Rodada 29/12/2026 — itens 81–90 (módulo 31)

Módulo novo `31-lugares-vivos.js`, etapa nova no fim do loader
sequencial (32 etapas), tick depois do 30, `SETTINGS.placesLife`
+ item Experimentais "Lugares vivos no máximo". Base corrigida
de 26/12 + itens 61–80: ciclista (27) e registro de NPCs
intactos; 12 fichas novas no catálogo `NPC_TYPES` (módulo 28:
mecanico, lavador, frentista, atendente-drive, bilheteiro, dj,
seguranca-boate, dancarino, torcedor, piloto, estivador,
morador-vila — 37 tipos, validação zero erro). Nenhum som
sintetizado novo: só amostras reais existentes (metalclang,
watertap, splashjump, cashregister, coins, radio, city, bells,
engine). **Não publicado** sem "publica" novo do diretor.

- **81 Oficina mecânico animado**: na Garagem do Júlio, carro no
  elevador sobe/segura/desce e o mecânico solda com faísca,
  confere e aperta (metal real), registrado.
- **82 Lava-jato**: arco ao lado da oficina, escovas girando e
  jato; de carro, E lava por $50 ($25 se já limpo) e zera a lama
  do item 56 — não conserta dano (isso é oficina).
- **83 Posto frentista/preço**: totem com preço vivo mudando
  devagar, frentista andando bomba↔quiosque com rumo no passo;
  de carro, E abastece pagando por litro e enche o tanque.
- **84 Drive-thru**: prédio nordeste da praça com janela,
  cardápio e pista; E pede o Combo Neon ($35, cura +45) sem
  sair do carro.
- **85 Cinema filme**: Cinema Neon leste da praça, tela com
  filme animado em cartaz (troca de filme), cadeiras, bilheteira;
  ingresso $40 descansa +15.
- **86 Boate música abafada fora**: Boate Neon oeste da praça,
  pista colorida, DJ, dançarinos e segurança; música é a
  gravação real do rádio com filtro — fora abafada na parede,
  dentro clara.
- **87 Estádio torcida**: sul de Vista Alta, arquibancadas,
  campo, traves, torcedores pulando com bandeira; gol de vez em
  quando e a torcida explode.
- **88 Aeroporto avião**: leste do Parque, pista seguindo o
  terreno, torre, terminal, piloto; avião taxia, decola, voa em
  volta e pousa com o nariz sempre no sentido do voo.
- **89 Porto guindaste/container**: canto de Porto Alto,
  guindaste gira e levanta container no cabo, pilhas coloridas,
  estivador conferindo a carga.
- **90 Vila beco/escadaria**: Vila Seca, beco entre muros com
  varal, escadaria de 9 degraus pro mirante e moradores
  conversando no beco.

Verificação: `node --check` nos 31 módulos OK; simulação
headless com stubs + registro real do módulo 28: 49/49 (lógica
pura, construção, 12 tipos registrados, tick nos 10 lugares,
avião avançando com nariz no rumo, boate abafada fora/clara
dentro, lavar/abastecer/drive-thru/ingresso pagando e curando,
mecânico apanhando pelo registro). Âncoras do loader = etapas
(32). Visual, encaixe dos lugares novos no terreno, performance
na GTX 970/celular e o ouvido do diretor: só o teste dele
confirma.

- `32-fila-visual.js` — fila visual completa (29/12): normal/roughness map gerados, ambiente PMREM por fase, bloom calibrado, vitrine planar, chuva na GPU, god rays + cone de farol, motion blur e color grading com looks. Pesado no automático seguro/Experimentais.

## Rodada 30/12/2026 — itens 91–100 (módulo 33) — LISTA FECHADA 100/100

Módulo novo `33-final-da-lista.js`, etapa nova no fim do loader
sequencial (34 etapas), tick depois do 31, `SETTINGS.finalLife`
+ item Experimentais "Final da lista no máximo". Base itens
1–90 + fila visual (32): ciclista e registro de NPCs intactos;
8 fichas novas no catálogo `NPC_TYPES` (módulo 28:
caseira-mansao, porteiro-elevador, instrutor-paraquedas,
mergulhadora, pescador-pier, animal-selvagem, cavalo-rural,
fazendeiro — 45 tipos, validação zero erro). Nenhum som
sintetizado novo: só amostras reais existentes.

- **91 Mansão completa**: closet, banheira, academia, escritório
  e cofre na Mansão Lúcia, caseira espanando (registrada);
  dormir cura tudo, banho dá vida/armadura, cofre paga renda.
- **92 Elevador prédio alto**: Torre Neon de 18 andares com
  cabine de vidro que sobe levando o jogador ao topo (porteiro).
- **93 Paraquedas/wingsuit**: instrutor no topo entrega o equipo;
  salto pelo vão sul, E abre o velame e plana, wingsuit rápido,
  abre sozinho perto do chão se esquecer.
- **94 Mergulho peixe/tesouro**: cardume animado e baú no fundo
  da baía; mergulhar gasta fôlego, baú paga $5.000 na 1ª vez.
- **95 Pesca no píer**: pescador registrado, linha e boia,
  fisgada com janela pra recolher, peixe vendido na hora.
- **96 Animal selvagem**: veado na mata pasta, alerta e foge
  galopando com rumo no sentido do passo; registrado.
- **97 Cavalo rural**: curral e fazendeiro; montar (E) e galopar.
- **98 Trator/colheitadeira**: dirigir colhendo o trigo da
  Fazenda Neon; fileira colhida paga e volta a crescer.
- **99 Evento aleatório**: carro quebrado, carteira perdida e
  corrida relâmpago perto do jogador, com prêmio ao resolver.
- **100 Reputação**: ajudar sobe, crime derruba; cidade saúda ou
  evita, preço muda, título de herói a terror de Neon Bay.

Verificação: `node --check` nos 33 módulos OK; simulação
headless com stubs + registro real do módulo 28: 66/66.
**Não publicado** sem "publica" novo do diretor — o link segue
servindo itens 1–90 + fila visual. Depois da lista (sem ordem
nova, não adiantar): 100+ carros, 300+ sons, 5 pontos de ouro.

## Acabamento 30/12/2026 — veredito do diretor (módulo 34)
Não é item novo: sensação dos primeiros minutos. Capítulo 1 virou
cadeia guiada curta (carro ao lado → entra → praça → oficina...),
objetivo maior com seta de direção, distância e dica de tecla/botão,
banner "NOVO OBJETIVO" com som real de moedas. Animação com curva
(swing em smoothstep, braço atrasado, quadril em dois tempos, soco
com overshoot, arrancar/frear assimétrico). Polícia sem travar:
spawn em uma varredura só, nascimento escalonado (1 a cada 0,9 s),
teto de 3 viaturas no mobile/fraco; trânsito/pedestre longe não
simula. Sons reais nas ações mudas: soco=canhit, missão=coins,
UI=cashregister (Wikimedia, licenças no módulo 27). Calibragem:
exposição base menor, bloom mais contido, sombra de contato mais
presente. Fluidez > beleza quando houver troca (critério dele).
Verificação: node --check nos 34 módulos OK; simulação da cadeia
de missões/seta/easing/teto 19/19. Não publicado sem ok dele.

## Animação de pessoa 30/12/2026 — ordem do diretor
"Não é uma curva única; estuda como o braço se move", "parece uma
parede que anda", "muito neutras, sem contexto" e cutscene neutra.
Pesquisa: amplitude do balanço cresce com a velocidade e ombro,
cotovelo e punho mudam juntos (Kim et al., Appl. Sci. 2025; Graham
& Nantel, Gait & Posture 2023); cotovelo com ROM de flexão ~29,7°
no andar, flexiona no avanço e estende no recuo (Clin Shoulder
Elbow 2023); correndo cotovelo ~90° (85–110° na prática); tórax
contra-gira em relação às pernas (fase relativa 157–178°, Bruijn
et al.), quadril entra em fase com a perna ao acelerar, sequência
quadril→lombar→tórax; cabeça compensada e estável. Animação:
follow-through/overlap, antecipação, easing por articulação,
contra-rotação quadril/ombro ~5–15° no andar.
Aplicado (módulo 05, animatePerson/gaitPose): curvas separadas por
articulação com fase/easing próprios — ombro, cotovelo atrasado,
quadril girando/rolando/deslocando, tronco contra-girando
desencontrado, cabeça estável, cintura escapular subindo/projetando
no avanço. Contexto: espera viva (respiração, troca de peso, olhar),
intenção ao arrancar/parar (mola de tronco com overshoot) e virar
(tronco/cabeça lideram, corpo banca), reação a soco/colisão com
recuo, guarda e recuperação (startHitReaction, ligado em npcHit e
pedKnock; ragdoll recua antes de debater). Cutscene (módulo 16):
dolly em arco com smootherstep, olhar atrasado, micro-movimento
vivo em posição/olhar/roll, pan interior com easing, fala com corpo
respirando, sentado com peso/vibração, andar da cena com velocidade
seguindo a curva. Roteiro, falas, duração, pulável e final triste
intactos. Sem captura de movimento nem esqueleto completo: é
procedural informado por biomecânica, não animação de pessoa real.
Não publicado sem ok do diretor.

## 30/12/2026 — bonecos duros, pulo, soco e carro que some (veredito dele + amigos/primos)
Diagnóstico: amplitude do andar só abria a 3,4 m/s (NPC anda 1,1–1,9: braço
balancava 8–13°), sem tornozelo/punho/coluna/pescoço, pé soldado na canela,
parado reto e paralelo, pose trocando num frame, soco com snap no 1º frame,
pulo era pose fixa instantânea. Correção: articulações novas (tornozelo,
punho, lombar, pescoço), membros afunilados, amplitude legível no celular
(braço 22°→49° ROM no andar do NPC), parado assimétrico com flexão mínima,
transição suave entre estados, músculo sutil no esforço, pulo com
antecipação/subida/ápice/queda/pouso absorvido, soco entrando em ~0,07s.
Carro: limite do mapa não reseta mais em banda larga perto da montanha;
reset/morte trazem o último carro pra frente da mansão com aviso; carro em
água rasa não teleporta calado (só fundo, com aviso); marcador C do último
carro no minimapa.

## 30/12/2026 (noite) — os 8 termos da chaleira (módulo 35)
Ordem do diretor: "Termina todossssssss". 1 Bordas arredondadas:
malhas caixa já construídas trocam por RoundedBox seg. 1–2 com
cache por dimensão (colisão AABB intacta); fora instanciado,
chão/rua gigante fino, transparente e deformável. 2+4 Textura
fotográfica real + roughness/normal reais (512px, ~1,1 MB) em
asfalto, calçada/concreto, grama/lawn, areia, parede/pedra,
telhado, madeira (piso/píer/caixa) e metal; procedural continua
de reserva se o asset falhar. 3 HDRI fotográfico real 1k com
parser Radiance próprio, PMREM, intensidade por fase (manda no
entardecer, recua dia/noite; rebake gerado do módulo 32 não
sobrescreve). 5 Clearcoat em vidro, piso polido e letreiro
(além do carro). 6 PCFSoft + radius, mapa até 2048 no PC,
caminho leve no celular. 7 Profundidade de campo própria sobre
o depth do composer, foco no player; Experimentais, auto só PC
forte, fraco sem. 8 ACES com fator contínuo por fase (dia
0,95×, noite 1,06×, limitado 0,5–1,12).
Licenças (tudo CC0, sem crédito obrigatório): texturas
ambientCG — Asphalt011, PavingStones138, Concrete046, Grass001,
Ground054, RoofingTiles006, Planks037A, DiamondPlate009
(ambientcg.com, CC0 1.0); HDRI "Belfast Sunset (Pure Sky)" do
Poly Haven (polyhaven.com, CC0), arquivo sunset-1k.hdr.
Assets em assets/tex-real/ (25 arquivos, ~2,3 MB).
Verificação: node --check nos 35 módulos; parser HDRI testado
(1024×512, pico 44,5); simulação de raio/ACES/DOF. Sem GPU:
sensação/visual/FPS só o olho do diretor confirma. Não
publicado sem ok dele (inclui a correção bonecos/carro).

## 31/12/2026 — soco refinado com medição de pose
Vídeo do diretor lido quadro a quadro (771 quadros, rtmlib/RTMPose
CPU; esqueleto em todos os quadros amostrados no teste inicial).
Correções na leitura: mediana de 3 quadros (30 quadros com alguma
junta corrigida >15px), quadros com cotovelo <40° descartados como
colapso de rastreio (E 51, D 71), ciclos conferidos visualmente.
6 ciclos limpos: preparação mediana 0,14s, extensão 0,08–0,10s,
recuperação 0,36s, total ~0,60s (antes estimado 0,18/0,15/0,2 em
0,54s). Cotovelo: guarda ~112° internos, impacto 115–180° (hook
dobrado, reto quase estica). Joelhos quase retos (mediana
171–173°). Tronco gira muito, quadril bem menos. Outra mão vira
contrapeso quase reto (160–180°). Aplicado nos módulos 05/12:
duração 0,60s, impacto ~0,24s, cooldown 0,50s. Leitura 2D: sem
precisão 3D inventada; sensação só o teste dele confirma. Não
publicado sem ok dele.
