# GT NEON 6 — Cidade Neon · mapa do código

O jogo era um `index.html` único de ~13.980 linhas. Foi modularizado sem
mudar comportamento: o HTML ficou só com a estrutura da página, o CSS foi
pra `assets/css/style.css` e o JavaScript foi dividido nos 18 módulos
abaixo, na mesma ordem em que o código executava no arquivo único.

## Como carrega

O `index.html` carrega `assets/three.min.js` e depois os módulos
`01`–`18`, todos com `defer`: baixam em paralelo e executam em ordem,
depois do HTML parseado. Todos compartilham o **escopo global**, igual ao
arquivo único original (que rodava dentro de uma função `__init()`):
`var` e `function` declarados num módulo são visíveis nos seguintes.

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
| 11 | `11-mundo-vivo.js` | Pedestres, ciclo dia/noite, partículas, explosões, natação |
| 12 | `12-combate-e-socio.js` | Ordens pro sócio, roda de armas, mira, cobertura, soco, props |
| 13 | `13-missoes-secundarias-cenarios.js` | Cenários e atores das missões secundárias 01–05 |
| 14 | `14-missoes-secundarias-logica.js` | Lógica das missões secundárias 01–05 |
| 15 | `15-camera-e-hud.js` | Câmera, HUD, minimapa, animação ambiente |
| 16 | `16-cutscene-abertura.js` | Cutscene de abertura e a fuga |
| 17 | `17-final-e-modo-foto.js` | Final triste cinematográfico e modo foto |
| 18 | `18-loop-principal.js` | Loop principal, resize/orientação, enquadramento inicial |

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
