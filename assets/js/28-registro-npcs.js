/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 28
   REGISTRO CENTRAL DE NPCS (correção 26/12, reteste do diretor)

   O diretor reprovou: NPC novo parado igual estátua e sem dar
   pra dar soco. Causa: cada rodada criava gente fora do sistema
   de pedestres (peds[]), e o soco só enxergava peds[] e atores.
   Quem nascia fora ficava invisível pro combate.

   Agora todo tipo de NPC declara num lugar só (NPC_TYPES):
   nome, onde aparece, movimento/rota, função, animação de
   espera e o que dá pra fazer com ele (soco e como reage,
   tiro, carro, polícia, conversa/missão). Quem nasce fora de
   peds[] se registra com npcRegister() e ganha, pelo registro:
   espera viva, queda/ragdoll ao apanhar, fuga, volta pro posto
   e retomada da função — NPC essencial de missão/atendimento
   reage sem sumir nem quebrar a missão. Tipo sem movimento,
   sem espera ou sem reação a soco reprova na validação
   (npcValidateRegistry) e grita no console: não entra calado.

   NPC antigo que já funcionava (pedestre, policial a pé, ator
   de missão, sócio das falas) está mapeado no catálogo como
   legado, com o sistema que cuida dele — sem reescrever o que
   funciona. Spawn, atualização (loop 19) e combate (módulos
   12/13) consultam este registro.
   ============================================================ */
"use strict";

/* ---------- catálogo único de tipos ---------- */
var NPC_TYPES={
  'pedestre':{nome:'Pedestre',legado:true,sistema:'peds[] (módulos 06/11/12)',
    onde:'calçadas das avenidas, praia e expansão norte',
    movimento:'anda até um destino pela calçada, atravessa na esquina',
    funcao:'vida da cidade; testemunha de crime',
    espera:'não espera: está sempre andando',
    soco:{reage:true,como:'cai (ragdoll), levanta e foge ou revida se valentão'},
    tiro:'cai e pode chamar ambulância',carro:'atropelado com ragdoll',
    policia:'testemunha chama a polícia',conversa:'não'},
  'guarda-chuva':{nome:'Pedestre de guarda-chuva',legado:true,
    sistema:'peds[] + item 13 (módulo 22)',
    onde:'calçadas (1 em cada 3 pedestres)',
    movimento:'anda pela calçada igual pedestre; abre o guarda-chuva na chuva e inclina contra o vento',
    funcao:'vida urbana no clima',espera:'andando; guarda-chuva fechado na mão quando seco',
    soco:{reage:true,como:'sem esquiva: cai, o guarda-chuva fecha, levanta e foge'},
    tiro:'igual pedestre',carro:'igual pedestre',
    policia:'testemunha',conversa:'não'},
  'celular':{nome:'Pedestre no celular',legado:true,
    sistema:'peds[] + item 14 (módulo 22)',
    onde:'calçadas (1 em cada 3 pedestres)',
    movimento:'anda de cabeça baixa rolando a tela acesa; guarda o celular na chuva',
    funcao:'vida urbana',espera:'andando, polegar rolando a tela',
    soco:{reage:true,como:'distraído, não esquiva: cai, levanta e foge'},
    tiro:'igual pedestre',carro:'igual pedestre',
    policia:'testemunha',conversa:'não'},
  'conversa':{nome:'Dupla conversando',legado:true,
    sistema:'peds[] estado urban + item 14 (módulo 22)',
    onde:'praça, calçadas; duplas novas se formam quando dois se cruzam',
    movimento:'para frente a frente por 8–17s gesticulando, depois cada um segue andando',
    funcao:'vida urbana',espera:'gesticula, balãozinho, peso trocando de pé, cabeça concordando',
    soco:{reage:true,como:'sem esquiva: cai; o parceiro encerra a conversa e foge'},
    tiro:'igual pedestre',carro:'igual pedestre; perigo de carro encerra a conversa',
    policia:'testemunha',conversa:'conversam entre si'},
  'ciclista':{nome:'Ciclista da orla',onde:'volta elíptica em volta da praça/orla',
    movimento:'pedala a rota da orla olhando pra frente, rodas girando no sentido do deslocamento, campainha perto do jogador',
    funcao:'causa visível do som de campainha (item 51)',
    espera:'não espera: está sempre pedalando',
    soco:{reage:true,como:'cai com a bicicleta, levanta, foge pedalando e volta pra rota'},
    tiro:'cai com a bike e foge pedalando',carro:'derrubado com a bike, levanta e foge',
    policia:'testemunha chama',conversa:'não'},
  'passageiro-onibus':{nome:'Passageiro do ônibus',onde:'pontos da avenida e porta do ônibus (item 21)',
    movimento:'espera no ponto, sobe quando o ônibus para; quem desce anda pra calçada',
    funcao:'transporte vivo',espera:'balançando no ponto, olhando pra rua, acena quando o jogador chega perto',
    soco:{reage:true,como:'cai, levanta e foge; quem esperava volta pro ponto e ainda pega o próximo ônibus'},
    tiro:'cai e foge',carro:'atropelado, levanta e foge',
    policia:'testemunha',conversa:'não'},
  'paramedico':{nome:'Paramédico',essencial:true,onde:'desce da ambulância na ocorrência (item 26)',
    movimento:'desce, corre até o ferido, ajoelha e trata, volta pra ambulância',
    funcao:'levanta ferido/atropelado e cura o jogador machucado',
    espera:'tratando ajoelhado, braços trabalhando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta a tratar — a ocorrência não quebra'},
    tiro:'cai e volta ao trabalho',carro:'desvia/é derrubado e volta',
    policia:'testemunha',conversa:'não'},
  'bombeiro':{nome:'Bombeiro',essencial:true,onde:'desce do caminhão no incêndio (item 26)',
    movimento:'desce, corre até o fogo, joga água até apagar, volta pro caminhão',
    funcao:'apaga incêndio e salva carro antes de explodir',
    espera:'segurando a mangueira, jato de água e vapor',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta a apagar o fogo'},
    tiro:'cai e volta ao trabalho',carro:'desvia/é derrubado e volta',
    policia:'testemunha',conversa:'não'},
  'condutor-k9':{nome:'Condutor do K9',legado:true,sistema:'policial a pé em peds[] (módulos 18/23)',
    onde:'chega com o cão a partir de 3 estrelas, jogador a pé',
    movimento:'patrulha e persegue igual policial a pé',
    funcao:'polícia',espera:'patrulhando',
    soco:{reage:true,como:'policial: pode esquivar, contra-ataca e persegue'},
    tiro:'persegue e atira nas estrelas altas',carro:'desvia e persegue',
    policia:'é a polícia',conversa:'não'},
  'k9':{nome:'Cão policial K9',onde:'com o condutor, 3+ estrelas (item 25)',
    movimento:'persegue o jogador mais rápido que o policial, late, morde e segura',
    funcao:'polícia',espera:'farejando, rabo abanando',
    soco:{reage:true,como:'ganido, cai de lado, levanta e volta pro condutor antes de perseguir de novo'},
    tiro:'foge pro condutor',carro:'desvia do carro',
    policia:'é a polícia',conversa:'não'},
  'atendente':{nome:'Atendente/frentista',essencial:true,onde:'posto, loja e garagem (item 44)',
    movimento:'fica no posto de atendimento, olha pro jogador que chega e acena',
    funcao:'atendimento e interação (E)',espera:'respirando, peso trocando, olhando quem chega, acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro posto — atendimento continua'},
    tiro:'cai e volta pro posto',carro:'não é alcançado de carro dentro do interior',
    policia:'testemunha',conversa:'sim, pelo prompt de interação'},
  'caixa-banco':{nome:'Caixa do banco',essencial:true,onde:'balcão do Banco Neon, norte da praça (itens 78-79)',
    movimento:'fica atrás do balcão, olha quem entra e acena',
    funcao:'atendimento do banco; testemunha do assalto',espera:'respirando, peso trocando, olhando quem chega, acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro balcão — banco não fecha'},
    tiro:'cai e volta pro balcão',carro:'não é alcançado de carro dentro do banco',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'seguranca-banco':{nome:'Segurança do banco',essencial:true,onde:'porta do Banco Neon (item 79)',
    movimento:'vigia a porta e o caixa eletrônico, olha quem chega',
    funcao:'vigilância do banco',espera:'postura firme, olhando a rua, acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro posto de vigia'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'enfermeiro':{nome:'Enfermeira do hospital',essencial:true,onde:'recepção do Hospital Neon, sul da praça (item 80)',
    movimento:'fica na recepção, olha quem chega e acena',
    funcao:'tratamento pago que enche a vida',espera:'respirando, peso trocando, olhando quem chega, acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra recepção — hospital não fecha'},
    tiro:'cai e volta pra recepção',carro:'não é alcançada de carro dentro do hospital',
    policia:'testemunha',conversa:'sim, pelo prompt de interação'},
  'delegado':{nome:'Delegado',essencial:true,onde:'balcão da delegacia, sul da praça (item 80)',
    movimento:'fica atrás do balcão, de olho na cela e em quem entra',
    funcao:'fiança que limpa ficha baixa',espera:'postura firme, olhando quem chega, acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro balcão — delegacia não fecha'},
    tiro:'cai e volta ao balcão',carro:'não é alcançado de carro dentro da delegacia',
    policia:'é a polícia: testemunha do crime',conversa:'sim, pelo prompt de interação'},
  'mecanico':{nome:'Mecânico da oficina',essencial:true,onde:'Garagem do Júlio, elevador (item 81)',
    movimento:'fica no elevador soldando, conferindo e apertando; carro sobe e desce',
    funcao:'oficina viva; conversa pelo prompt',espera:'soldando com faísca, conferindo a peça, apertando com barulho de metal',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro elevador — oficina não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'lavador':{nome:'Lavador do lava-jato',essencial:true,onde:'arco do Lava-Jato Neon (item 82)',
    movimento:'fica na entrada do arco com a mangueira, escovas girando atrás',
    funcao:'lavagem do carro (E de carro)',espera:'segurando a mangueira, mirando o jato, acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro arco — lava-jato não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'frentista':{nome:'Frentista do posto',essencial:true,onde:'bombas do Posto Neon (item 83)',
    movimento:'anda da bomba ao quiosque e volta, rumo no sentido do passo',
    funcao:'abastecimento pago por litro, preço vivo na placa',espera:'andando entre bomba e quiosque; acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pras bombas — posto não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'atendente-drive':{nome:'Atendente do drive-thru',essencial:true,onde:'janela do Drive-Thru Neon (item 84)',
    movimento:'fica na janela atendendo quem passa de carro ou a pé',
    funcao:'combo que cura, sem sair do carro',espera:'na janela, acenando pra quem chega na pista',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra janela — drive-thru não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'bilheteiro':{nome:'Bilheteira do cinema',essencial:true,onde:'bilheteria do Cinema Neon (item 85)',
    movimento:'fica na bilheteria com o filme passando na tela atrás',
    funcao:'ingresso da sessão em cartaz',espera:'na bilheteria, acenando pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra bilheteria — cinema não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'dj':{nome:'DJ da boate',essencial:true,onde:'cabine da Boate Neon (item 86)',
    movimento:'fica na cabine mexendo nos pratos no ritmo da música',
    funcao:'música da boate, abafada fora e clara dentro',espera:'balançando na cabine, mãos nos pratos',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra cabine — a música não para'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'seguranca-boate':{nome:'Segurança da boate',essencial:true,onde:'porta da Boate Neon (item 86)',
    movimento:'vigia a porta e a rua, olha quem chega',
    funcao:'porta da boate',espera:'postura firme na porta, acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra porta'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'dancarino':{nome:'Dançarino da boate',essencial:true,onde:'pista da Boate Neon (item 86)',
    movimento:'dança na pista colorida no ritmo, girando e pulando',
    funcao:'pista viva',espera:'dançando: pula, gira e levanta os braços',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra pista dançando'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'torcedor':{nome:'Torcedor do estádio',essencial:true,onde:'arquibancada do Estádio Neon (item 87)',
    movimento:'pula na arquibancada com a torcida, bandeira no alto',
    funcao:'torcida viva; explode no gol',espera:'pulando e acenando, bandeira balançando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro lugar na arquibancada'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'piloto':{nome:'Piloto do aeroporto',essencial:true,onde:'terminal do Aeroporto Neon (item 88)',
    movimento:'fica no terminal de olho na pista e no avião',
    funcao:'informação do voo; avião decola e pousa',espera:'esperando no terminal, acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro terminal'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'estivador':{nome:'Estivador do porto',essencial:true,onde:'pátio de containers do Porto Neon (item 89)',
    movimento:'confere a carga apontando pro guindaste que levanta container',
    funcao:'porto trabalhando',espera:'apontando pra carga, olhando o guindaste',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro pátio de containers'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'morador-vila':{nome:'Morador do beco da vila',essencial:true,onde:'beco da Vila Seca (item 90)',
    movimento:'conversa no beco entre os muros, perto da escadaria do mirante',
    funcao:'vida da vila; indica o mirante',espera:'conversando e gesticulando com o vizinho',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro beco — conversa continua'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'caseira-mansao':{nome:'Caseira da mansão',essencial:true,onde:'sala da Mansão Lúcia (item 91)',
    movimento:'espana e arruma a sala, olhando quem entra',
    funcao:'mansão completa viva; conversa pelo prompt',espera:'espanando os móveis e acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra sala — mansão não fecha'},
    tiro:'cai e volta ao posto',carro:'não é alcançada de carro dentro da mansão',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'porteiro-elevador':{nome:'Porteiro da Torre Neon',essencial:true,onde:'portaria do elevador (item 92)',
    movimento:'vigia a portaria e o elevador de vidro',
    funcao:'elevador pro topo da torre',espera:'postura firme, acena pra quem chega',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra portaria'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'instrutor-paraquedas':{nome:'Instrutor de paraquedas',essencial:true,onde:'topo da Torre Neon (item 93)',
    movimento:'fica no topo perto da plataforma de salto',
    funcao:'entrega paraquedas e wingsuit',espera:'acenando, de olho no vento',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra plataforma'},
    tiro:'cai e volta ao posto',carro:'não é alcançado de carro no topo',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'mergulhadora':{nome:'Mergulhadora do píer',essencial:true,onde:'píer em T da praia sul (item 94)',
    movimento:'fica no píer de roupa de mergulho, olhando a baía',
    funcao:'dica do tesouro no fundo',espera:'alongando e acenando pra quem passa',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro píer'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubada e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'pescador-pier':{nome:'Pescador do píer',essencial:true,onde:'píer em T da praia sul (item 95)',
    movimento:'segura a vara virado pra baía, esperando fisgar',
    funcao:'pesca no píer',espera:'vara na mão, balançando devagar',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pra vara — pesca continua'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'animal-selvagem':{nome:'Veado da mata',essencial:true,onde:'mata perto da Vila Seca (item 96)',
    movimento:'pasta andando devagar, levanta a cabeça com gente perto e foge galopando',
    funcao:'vida selvagem da mata',espera:'pastando com a cabeça baixa, rabo balançando',
    soco:{reage:true,como:'cai, levanta e foge pra mata — depois volta a pastar'},
    tiro:'cai e volta pra mata',carro:'foge do carro e volta',
    policia:'não',conversa:'não — é bicho, só observar'},
  'cavalo-rural':{nome:'Cavalo da Fazenda Neon',essencial:true,onde:'curral perto da Vila Seca (item 97)',
    movimento:'pasta no curral; montado, galopa com o jogador',
    funcao:'montaria rural',espera:'pastando no curral, rabo espantando mosca',
    soco:{reage:true,como:'cai, levanta e volta pro curral — montaria não some'},
    tiro:'cai e volta ao curral',carro:'foge e volta ao curral',
    policia:'não',conversa:'não — montar pelo prompt'},
  'fazendeiro':{nome:'Fazendeiro da Fazenda Neon',essencial:true,onde:'curral e lavoura da Vila Seca (itens 97-98)',
    movimento:'cuida do cavalo e da lavoura de trigo',
    funcao:'cavalo e colheitadeira; paga a colheita',espera:'de olho no curral, acenando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro curral — fazenda não fecha'},
    tiro:'cai e volta ao posto',carro:'desvia/é derrubado e volta',
    policia:'testemunha chama',conversa:'sim, pelo prompt de interação'},
  'missao-secundaria':{nome:'NPC de missão secundária',essencial:true,
    onde:'marcadores numerados das 5 secundárias',
    movimento:'fica no ponto da missão olhando quem chega e acenando',
    funcao:'entrega a missão (E/FALAR)',espera:'respirando, olhando o jogador, acenando de vez em quando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro ponto — a missão não quebra'},
    tiro:'cai e volta pro ponto',carro:'derrubado e volta pro ponto',
    policia:'testemunha',conversa:'sim, entrega a missão'},
  'missao-regional':{nome:'NPC de missão regional',essencial:true,
    onde:'um em cada região: Neon Bay, Parque, Vila Seca, Vista Alta, Porto Alto (item 46)',
    movimento:'fica no marcador da região acenando pra quem passa',
    funcao:'entrega a missão curta da região (E)',espera:'acenando, olhando o jogador, peso trocando',
    soco:{reage:true,como:'cai, levanta, foge um pouco e volta pro marcador — a missão não quebra'},
    tiro:'cai e volta pro marcador',carro:'derrubado e volta pro marcador',
    policia:'testemunha',conversa:'sim, entrega a missão'},
  'ator-missao':{nome:'Ator de missão (bandido/soldado/Hulk)',legado:true,
    sistema:'SIDE.actors (módulos 13/14)',
    onde:'cenas das missões secundárias',
    movimento:'roteiro da missão: persegue, atira, foge, se rende',
    funcao:'oposição da missão',espera:'animação do roteiro',
    soco:{reage:true,como:'cambaleia, perde vida e pode cair de vez'},
    tiro:'perde vida e cai',carro:'roteiro da missão',
    policia:'não',conversa:'falas da missão'},
  'policial-pe':{nome:'Policial a pé',legado:true,sistema:'peds[] isCop (módulo 18)',
    onde:'patrulha e desce da viatura',
    movimento:'patrulha, persegue, atira nas estrelas altas, prende de perto',
    funcao:'polícia',espera:'patrulhando',
    soco:{reage:true,como:'esquiva, contra-ataca e persegue'},
    tiro:'persegue e atira',carro:'desvia e persegue',
    policia:'é a polícia',conversa:'não'},
  'motorista':{nome:'Motorista/passageiro de veículo',legado:true,
    sistema:'ocupantes (módulo 18) + fugindo a pé em peds[] (módulo 09)',
    onde:'dentro dos carros, motos, ônibus e caminhões do trânsito',
    movimento:'dirige a rota, desvia, buzina e xinga; roubado, desce e foge a pé',
    funcao:'trânsito vivo',espera:'mãos no volante/guidão',
    soco:{reage:true,como:'no carro, o soco amassa e dispara o alarme; a pé fugindo, cai e foge igual pedestre'},
    tiro:'acelera pra fugir ou desce e foge',carro:'reage à batida, desvia e buzina',
    policia:'testemunha',conversa:'xinga em balão'},
  'cachorro':{nome:'Cachorro de rua',legado:true,sistema:'URBAN.dogs (módulo 22)',
    onde:'praça, calçadas e praia',
    movimento:'fareja, anda, abana o rabo, late e sai do caminho do carro',
    funcao:'vida urbana',espera:'farejando e abanando o rabo',
    soco:{reage:true,como:'susto: late e foge de perto do soco'},
    tiro:'foge do barulho',carro:'sai do caminho',policia:'não',conversa:'não'},
  'gato':{nome:'Gato de rua',legado:true,sistema:'URBAN.cats (módulo 22)',
    onde:'calçadas e muros baixos',
    movimento:'anda de rabo alto, senta e lambe a pata, mia baixinho, foge de susto',
    funcao:'vida urbana',espera:'sentado lambendo a pata',
    soco:{reage:true,como:'susto: foge correndo de perto do soco'},
    tiro:'foge do barulho',carro:'foge',policia:'não',conversa:'não'},
  'pombo':{nome:'Pombo da praça',legado:true,sistema:'URBAN.pigeons (módulo 22)',
    onde:'praça e calçadão',
    movimento:'cisca no chão, levanta em revoada e pousa de novo quando acalma',
    funcao:'vida urbana',espera:'ciscando',
    soco:{reage:true,como:'susto: levanta voo de perto do soco'},
    tiro:'revoada',carro:'levanta voo',policia:'não',conversa:'não'},
  'rolinha':{nome:'Rolinha da praia',legado:true,sistema:'URBAN.doves (módulo 22)',
    onde:'voando em círculo sobre a praia',
    movimento:'voa em círculo com arrulho suave',
    funcao:'vida urbana',espera:'voando',
    soco:{reage:true,como:'longe do alcance; susto de tiro a afasta'},
    tiro:'afasta',carro:'não',policia:'não',conversa:'não'},
  'socio':{nome:'Sócio (Lúcia/Jason)',legado:true,sistema:'módulos 10/12, falas do diretor',
    onde:'segue o jogador ou cumpre ordens (B)',
    movimento:'segue, despista, espera ou vai pra casa conforme a ordem',
    funcao:'parceiro da história',espera:'respirando ao lado',
    soco:{reage:true,como:'cena falada exata do diretor, com resposta e devolução'},
    tiro:'não é alvo',carro:'anda junto',policia:'não',conversa:'falas com voz'}
};

/* validação do catálogo: tipo sem movimento, espera ou reação
   a soco reprova aqui — NPC novo não entra despercebido */
function npcValidateRegistry(types){
  var errors=[];
  Object.keys(types||NPC_TYPES).forEach(function(id){
    var t=(types||NPC_TYPES)[id];
    ['nome','onde','movimento','funcao','espera','tiro','carro','policia']
      .forEach(function(field){
        if(!t[field])errors.push(id+': falta "'+field+'"');
      });
    if(!t.soco||t.soco.reage!==true||!t.soco.como)
      errors.push(id+': sem reação a soco declarada');
  });
  return errors;
}

var NPC_REG={entities:[],errors:npcValidateRegistry(),byType:{}};
if(NPC_REG.errors.length&&typeof console!=="undefined")
  console.error('[NPC] catálogo incompleto:',NPC_REG.errors);

/* ---------- registro de uma pessoa/bicho fora de peds[] ---------- */
function npcRegister(opts){
  opts=opts||{};
  var def=NPC_TYPES[opts.type];
  if(!def){
    var msg='[NPC] tipo "'+opts.type+'" fora do catálogo central — '+
      'declare em NPC_TYPES (módulo 28) antes de spawnar';
    if(typeof console!=="undefined")console.error(msg);
    NPC_REG.errors.push(msg);
    def={nome:opts.type||'NPC',essencial:false,fleeSpeed:5.4};
  }
  if(!opts.mesh){
    if(typeof console!=='undefined')console.error('[NPC] registro sem mesh:',opts.type);
    return null;
  }
  for(var i=0;i<NPC_REG.entities.length;i++)
    if(NPC_REG.entities[i].mesh===opts.mesh)return NPC_REG.entities[i];
  var e={
    type:opts.type,def:def,mesh:opts.mesh,owner:opts.owner||null,
    home:opts.home||null,resume:opts.resume||null,
    essential:opts.essential!==undefined?opts.essential:!!def.essencial,
    idleOwned:!!opts.idleOwned,idleWhen:opts.idleWhen||null,
    streamHide:!!opts.streamHide,
    hideWhen:opts.hideWhen||null,
    hp:opts.hp||60,maxHp:opts.hp||60,radius:opts.radius||0.55,
    state:'home',timer:0,vx:0,vz:0,vy:0,heading:opts.mesh.rotation.y||0,
    threatX:0,threatZ:0,phase:rand(0,6.28),waveCd:rand(2,7),waveT:0,
    fallSide:1
  };
  if(e.owner)e.owner._npc=e;
  NPC_REG.entities.push(e);
  NPC_REG.byType[e.type]=(NPC_REG.byType[e.type]||0)+1;
  return e;
}
function npcHomeOf(e){
  if(!e.home)return null;
  return typeof e.home==='function'?e.home():e.home;
}
function npcIsPerson(e){return !!(e.mesh.userData&&e.mesh.userData.armL);}

/* ---------- combate consulta o registro ---------- */
function npcAimTarget(maxD){
  var best=null,bd=maxD||3.4;
  NPC_REG.entities.forEach(function(e){
    if(e.state==='down'||!e.mesh.visible||!e.mesh.parent)return;
    var d=dist2d(P.x,P.z,e.mesh.position.x,e.mesh.position.z);
    if(d<bd){bd=d;best={x:e.mesh.position.x,z:e.mesh.position.z,e:e,d:d};}
  });
  return best;
}
function npcPunchTarget(fx,fz,maxD){
  var best=null,bd=maxD||2.9;
  NPC_REG.entities.forEach(function(e){
    if(e.state==='down'||!e.mesh.visible||!e.mesh.parent)return;
    var dx=e.mesh.position.x-P.x,dz=e.mesh.position.z-P.z;
    var d=Math.sqrt(dx*dx+dz*dz);
    if(d<bd&&(d<0.9||(dx*fx+dz*fz)/Math.max(0.01,d)>0.18)){
      bd=d;best={e:e,d:d};
    }
  });
  return best;
}
/* apanhou: cai com peso, depois foge e volta pro posto.
   Essencial nunca morre de vez nem some: volta e retoma. */
function npcHit(e,damage,fromX,fromZ,kind){
  if(!e||e.state==='down')return false;
  e.hp-=damage||34;
  var dx=e.mesh.position.x-fromX,dz=e.mesh.position.z-fromZ;
  var d=Math.max(0.4,Math.sqrt(dx*dx+dz*dz));
  var power=kind==='tiro'?3.4:(kind==='carro'?6.5:5.2);
  e.state='down';
  if(typeof startHitReaction==='function'&&npcIsPerson(e))
    startHitReaction(e.mesh,power,dx/d>0?1:-1);
  e.timer=e.essential?rand(2.4,3.4):rand(3.2,5);
  e.vx=dx/d*power;e.vz=dz/d*power;e.vy=power*0.34;
  e.fallSide=Math.random()<0.5?-1:1;
  e.threatX=fromX;e.threatZ=fromZ;e.waveT=0;
  if(e.type==='k9'&&typeof playSample==='function')
    playSample('dog',0.4,false,0,0,1.25,0.3); /* ganido: latido real agudo */
  npcScareAnimals(e.mesh.position.x,e.mesh.position.z,9);
  return true;
}
/* bicho perto de soco/tiro se assusta e foge (comportamento
   deles continua o mesmo, só ganha o susto) */
function npcScareAnimals(x,z,radius){
  if(typeof URBAN==='undefined')return;
  (URBAN.dogs||[]).concat(URBAN.cats||[]).forEach(function(a){
    if(!a.mesh||!a.mesh.visible)return;
    var d=dist2d(x,z,a.mesh.position.x,a.mesh.position.z);
    if(d<(radius||9)){
      a.state='flee';a.timer=Math.max(a.timer||0,1.6);
      a.heading=Math.atan2(a.mesh.position.x-x,a.mesh.position.z-z);
    }
  });
  (URBAN.pigeons||[]).forEach(function(b){
    if(!b.mesh||!b.mesh.visible||b.state!=='ground')return;
    if(dist2d(x,z,b.mesh.position.x,b.mesh.position.z)<(radius||9)){
      b.state='fly';b.timer=rand(7,13);b.scareDelay=0;
    }
  });
}

/* ---------- atualização: espera viva, queda, fuga, volta ---------- */
function npcMove(e,tx,tz,speed,dt,time){
  var m=e.mesh;
  var dx=tx-m.position.x,dz=tz-m.position.z;
  var d=Math.sqrt(dx*dx+dz*dz);
  if(d<0.65)return true;
  var want=Math.atan2(dx,dz);
  e.heading=angleLerp(e.heading,want,1-Math.pow(0.0001,dt));
  var sp=Math.min(speed,d/Math.max(dt,0.001));
  m.position.x+=Math.sin(e.heading)*sp*dt;
  m.position.z+=Math.cos(e.heading)*sp*dt;
  var tmp={x:m.position.x,z:m.position.z};
  if(typeof collideCircle==='function'&&collideCircle(tmp,e.radius)){
    m.position.x=tmp.x;m.position.z=tmp.z;
  }
  m.position.y=groundHeight(m.position.x,m.position.z);
  m.rotation.y=e.heading;
  npcAnimateMove(e,sp,dt,time);
  return d<1.0;
}
function npcAnimateMove(e,speed,dt,time){
  var m=e.mesh;
  if(e.type==='ciclista'&&e.owner){
    e.owner.pedalPhase=(e.owner.pedalPhase||0)+speed*dt*2.1;
    if(e.owner.crank)e.owner.crank.rotation.x=e.owner.pedalPhase;
    if(e.owner.wheels)e.owner.wheels.forEach(function(w){
      w.rotation.x+=speed*dt/0.34;});
    if(e.owner.legs){
      e.owner.legs[0].rotation.x=Math.sin(e.owner.pedalPhase)*0.62-0.15;
      e.owner.legs[1].rotation.x=Math.sin(e.owner.pedalPhase+Math.PI)*0.62-0.15;
    }
    return;
  }
  if(e.type==='k9'){
    var u=m.userData;
    if(u.legs)u.legs.forEach(function(leg,i){
      leg.rotation.x=Math.sin(time*12.5+e.phase+(i%2?Math.PI:0))*0.6;
    });
    if(u.tail)u.tail.rotation.y=Math.sin(time*13+e.phase)*0.4;
    return;
  }
  if(npcIsPerson(e))animatePerson(m,speed,dt,time+e.phase);
}
function npcIdle(e,dt,time){
  var m=e.mesh;
  if(e.hideWhen&&e.hideWhen()){m.visible=false;return;}
  if(e.streamHide)
    m.visible=dist2d(P.x,P.z,m.position.x,m.position.z)<280;
  if(!m.visible||!e.idleOwned)return;
  if(e.idleWhen&&!e.idleWhen())return; /* dono assumiu (ex.: subindo no ônibus) */
  var home=npcHomeOf(e);
  var d=dist2d(P.x,P.z,m.position.x,m.position.z);
  if(home){m.position.x=home.x;m.position.z=home.z;}
  m.position.y=groundHeight(m.position.x,m.position.z);
  m.rotation.x=0;m.rotation.z=0;
  /* olha pra quem chega; de longe, volta pro rumo do posto */
  var want=d<9?Math.atan2(P.x-m.position.x,P.z-m.position.z)
    :(home&&home.heading!==undefined?home.heading:e.heading);
  e.heading=angleLerp(e.heading,want,1-Math.pow(0.001,dt));
  m.rotation.y=e.heading;
  if(!npcIsPerson(e))return;
  animatePerson(m,0,dt,time+e.phase);
  /* acena pra quem passa perto: espera viva, nunca estátua */
  e.waveCd-=dt;
  if(e.waveT>0){
    e.waveT-=dt;
    var u=m.userData;
    u.armR.rotation.x=-2.75;
    u.armR.rotation.z=-0.25+Math.sin(time*9+e.phase)*0.4;
    if(u.foreR)u.foreR.rotation.x=-0.25;
    u.head.rotation.y=Math.sin(time*2.2+e.phase)*0.14;
  }else if(d>3.5&&d<15&&e.waveCd<=0){
    e.waveT=1.7;e.waveCd=rand(7,14);
  }
}
function updateNPCRegistry(dt,time){
  for(var i=NPC_REG.entities.length-1;i>=0;i--){
    var e=NPC_REG.entities[i],m=e.mesh;
    if(!m.parent){NPC_REG.entities.splice(i,1);continue;}
    if(e.state==='home'){npcIdle(e,dt,time);continue;}
    if(!m.visible&&e.state!=='down')continue;
    if(e.state==='down'){
      e.timer-=dt;
      e.vx*=Math.pow(0.12,dt);e.vz*=Math.pow(0.12,dt);
      e.vy-=16*dt;
      m.position.x+=e.vx*dt;m.position.z+=e.vz*dt;
      var gy=groundHeight(m.position.x,m.position.z);
      m.position.y=Math.max(gy+0.1,m.position.y+e.vy*dt);
      if(m.position.y<=gy+0.11&&e.vy<0)e.vy*=-0.25;
      var getUp=e.timer<0.6?clamp(1-e.timer/0.6,0,1):0;
      if(e.type==='ciclista'||e.type==='k9'){
        m.rotation.z=lerp(m.rotation.z,e.fallSide*1.22*(1-getUp),
          1-Math.pow(0.001,dt));
        m.position.y=Math.max(gy+0.04,m.position.y-0.4*dt*(1-getUp));
      }else{
        m.rotation.x=lerp(m.rotation.x,(-Math.PI/2+0.12)*(1-getUp),
          1-Math.pow(0.001,dt));
        var u=m.userData;
        if(u.armL){ /* membros debatendo e relaxando */
          var flail=Math.max(0,1-(3.5-e.timer)*0.5);
          u.armL.rotation.x=Math.sin(time*9+e.phase)*1.2*flail-0.4;
          u.armR.rotation.x=Math.cos(time*8.4+e.phase)*1.2*flail-0.25;
          u.legL.rotation.x=Math.sin(time*8+e.phase)*0.7*flail+0.1;
          u.legR.rotation.x=Math.cos(time*8.8+e.phase)*0.7*flail-0.08;
          if(typeof applyHitReaction==='function')applyHitReaction(m,dt);
        }
      }
      if(e.timer<=0){
        m.rotation.x=0;m.rotation.z=0;
        m.position.y=groundHeight(m.position.x,m.position.z);
        if(npcIsPerson(e)&&typeof poseReset==='function')poseReset(m);
        if(e.essential)e.hp=Math.max(e.hp,35);
        else if(e.hp<=0)e.hp=40; /* levanta machucado e foge, não some */
        e.state='flee';
        e.timer=e.essential?2.2:3.8;
        e.threatX=P.x;e.threatZ=P.z;
      }
      continue;
    }
    if(e.state==='flee'){
      e.timer-=dt;
      var fx=m.position.x-e.threatX,fz=m.position.z-e.threatZ;
      var fd=Math.max(1,Math.sqrt(fx*fx+fz*fz));
      var fleeSpeed=e.type==='ciclista'?6.2:(e.type==='k9'?7:5.4);
      npcMove(e,m.position.x+fx/fd*14,m.position.z+fz/fd*14,
        fleeSpeed,dt,time);
      if(e.timer<=0)e.state=npcHomeOf(e)?'return':'home';
      if(e.state==='home'&&e.resume)e.resume(e);
      continue;
    }
    if(e.state==='return'){
      var home=npcHomeOf(e);
      if(!home){e.state='home';if(e.resume)e.resume(e);continue;}
      var backSpeed=e.type==='ciclista'?4.4:(e.type==='k9'?6.4:2.7);
      if(npcMove(e,home.x,home.z,backSpeed,dt,time)){
        m.position.x=home.x;m.position.z=home.z;
        m.position.y=groundHeight(home.x,home.z);
        m.rotation.set(0,home.heading!==undefined?home.heading:e.heading,0);
        e.heading=m.rotation.y;
        e.state='home';
        if(e.resume)e.resume(e);
      }
      continue;
    }
  }
  /* atropelamento também vale pra quem está no registro */
  if(P.inCar&&Math.abs(P.inCar.speed)>4.5&&P.started&&!P.dead){
    NPC_REG.entities.forEach(function(e){
      if(e.state!=='home'||!e.mesh.visible)return;
      if(dist2d(P.x,P.z,e.mesh.position.x,e.mesh.position.z)<2.2){
        if(npcHit(e,42,P.x-Math.sin(P.heading)*2,
            P.z-Math.cos(P.heading)*2,'carro')){
          P.crimeCd=0;addWanted(1,'Você atropelou um pedestre!');
          sfx('crash');P.shake=Math.max(P.shake,0.45);
          P.inCar.speed*=0.82;
          if(typeof crimeWitness==='function')
            crimeWitness(P.x,P.z,26,'hit');
        }
      }
    });
  }
}

/* ---------- migração dos NPCs que já existem ao carregar ---------- */
(function npcMigrateExisting(){
  /* NPCs das missões secundárias (loja, Júlio, beco, contato, obra) */
  if(typeof SIDE!=='undefined'&&SIDE.npcs){
    Object.keys(SIDE.npcs).forEach(function(id){
      var npc=SIDE.npcs[id];
      npcRegister({
        type:(id==='atendente'||id==='julio')?'atendente':'missao-secundaria',
        mesh:npc.mesh,owner:npc,idleOwned:true,essential:true,
        home:{x:npc.x,z:npc.z,heading:npc.heading},
        resume:function(){npc.mesh.rotation.set(0,npc.heading,0);}
      });
    });
  }
  /* ciclista, se já tiver nascido antes deste módulo */
  if(typeof AV!=='undefined'&&AV.cyclist&&!AV.cyclist._npc&&
     typeof avCyclistPos==='function'){
    AV.cyclist._npc=npcRegister({type:'ciclista',mesh:AV.cyclist.mesh,
      owner:AV.cyclist,
      home:function(){var p=avCyclistPos(AV.cyclist.ang);
        return{x:p.x,z:p.z,heading:avCyclistHeading(AV.cyclist.ang)};}});
  }
  /* ônibus/atendentes podem ter nascido entre os módulos 23/26
     e este (o loop já roda desde o 19): recolhe quem ficou fora */
  if(typeof TV!=='undefined'&&TV.busStops){
    TV.busStops.forEach(function(stop){
      (stop.waiters||[]).forEach(function(w){
        if(w._npc)return;
        npcRegister({type:'passageiro-onibus',mesh:w.mesh,owner:w,
          idleOwned:true,
          idleWhen:function(){return w.state==='wait';},
          home:{x:w.homeX!==undefined?w.homeX:w.mesh.position.x,
            z:w.homeZ!==undefined?w.homeZ:w.mesh.position.z,
            heading:w.homeHeading||0},
          resume:function(){w.state='wait';}});
      });
    });
    (TV.busPeople||[]).forEach(function(p){
      if(p._npc||p.state!=='alight')return;
      npcRegister({type:'passageiro-onibus',mesh:p.mesh,owner:p,
        home:{x:p.tx,z:p.tz,heading:0},
        resume:function(){
          var bi=TV.busPeople.indexOf(p);
          if(bi>=0)TV.busPeople.splice(bi,1);
          scene.remove(p.mesh);
        }});
    });
  }
  if(typeof CV!=='undefined'&&CV.attendants){
    CV.attendants.forEach(function(a){
      if(a._npc)return;
      npcRegister({type:'atendente',mesh:a.mesh,owner:a,
        idleOwned:true,essential:true,
        home:{x:a.x,z:a.z,heading:a.heading}});
    });
  }
  /* gente de cada região nas missões regionais: antes era só o
     anel no chão, sem pessoa — agora tem quem entrega a missão,
     acena, apanha, foge e volta pro marcador */
  if(typeof CV_REGION_MISSIONS!=='undefined'&&
     typeof makePerson==='function'){
    var pals=[
      {skin:0xb97a56,top:0xff2e88,bottom:0x27355e,hair:0x2a160e,bun:true,female:true,hairStyle:'bun',shoes:0xffffff},
      {skin:0x8a5a3c,top:0x12b5a5,bottom:0xe8e2d4,hair:0x14100c,cap:0xffd23e,shoes:0x14141c},
      {skin:0x6e4630,top:0xff7a1e,bottom:0x333a4a,hair:0x0e0e0e,cap:0xf4f6f8,shoes:0x6e4a26},
      {skin:0xf0c8a0,top:0x2a6ad8,bottom:0x1c2440,hair:0x4a3a28,glasses:true,hairStyle:'short',shoes:0x14141c},
      {skin:0xd89a6a,top:0xffd23e,bottom:0x27355e,hair:0x14100c,cap:0xff2e88,hairStyle:'fade',shoes:0xffffff}
    ];
    CV_REGION_MISSIONS.forEach(function(mission,mi){
      var gx=mission.giver.x+1.7,gz=mission.giver.z+0.6;
      var mesh=makePerson(pals[mi%pals.length]);
      mesh.position.set(gx,groundHeight(gx,gz),gz);
      mesh.rotation.y=-Math.PI/2;
      scene.add(mesh);
      if(typeof sideLabelSprite==='function'){
        var lab=sideLabelSprite('MISSÃO','#2effc4');
        lab.position.y=2.75;mesh.add(lab);
      }
      mission.giverNpc=mesh;
      npcRegister({type:'missao-regional',mesh:mesh,owner:mission,
        idleOwned:true,essential:true,streamHide:true,
        home:{x:gx,z:gz,heading:-Math.PI/2},
        hideWhen:function(){
          return typeof CV!=='undefined'&&!!CV.regionDone[mission.id];
        }});
    });
  }
})();

/* auditoria legível pra conferência (console/teste) */
function npcAudit(){
  var counts={};
  NPC_REG.entities.forEach(function(e){
    counts[e.type]=(counts[e.type]||0)+1;
  });
  return{types:Object.keys(NPC_TYPES).length,
    registered:NPC_REG.entities.length,byType:counts,
    errors:NPC_REG.errors.slice()};
}
if(typeof window!=='undefined')window.__npcRegistry=NPC_REG;
