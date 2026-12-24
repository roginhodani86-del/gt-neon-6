# GT NEON 6 — Cidade Neon · mapa do código

O jogo era um `index.html` único de ~13.980 linhas. Foi modularizado sem
mudar comportamento: o HTML ficou só com a estrutura da página, o CSS foi
pra `assets/css/style.css` e o JavaScript foi dividido nos módulos
abaixo, na mesma ordem em que o código executava no arquivo único.

## Como carrega

Abertura em etapas (diretor 23/12, carregamento lento): o boot inline no
fim do `index.html` baixa `assets/three.min.js` e os módulos `01`–`22` em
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
