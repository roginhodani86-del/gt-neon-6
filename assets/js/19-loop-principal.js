/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 19 de 19
   Loop principal
   ------------------------------------------------------------
   Loop principal, resize/orientação e enquadramento inicial.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= main loop ================= */
var lastT=performance.now(),elapsed=0,lastFrameMs=0;
function frame(now){
  if(typeof now!=='number'||!isFinite(now))now=performance.now(); /* dt NaN envenenava elapsed/física pra sempre */
  /* modo foto em aparelho fraco: quadro ULTRA pode demorar; em vez de
     emendar um no outro e travar a página (nem o botão de baixar responde),
     respira entre quadros. Aparelho forte: quadro rápido, sem pausa. */
  if(PHOTO_MODE&&lastFrameMs>140){
    var photoWait=Math.min(2500,lastFrameMs);lastFrameMs=0;
    setTimeout(function(){requestAnimationFrame(frame);},photoWait);
  }else requestAnimationFrame(frame);
  /* mundo ainda montando em etapas: nada de renderizar a cidade atrás do
     menu disputando CPU com a construção — menu é DOM e já está na tela */
  if(window.__gtBoot&&!window.__gtBoot.ready){lastT=now;return;}
  /* menu/ESC em aparelho com teto (celular/TV/fraco): a cidade atrás do
     menu não precisa de 60fps — limita o render pra DOM responder na hora.
     Quadro muito lento espaça mais (tour vira foto viva), gameplay intacto. */
  if(PERF.mobile&&!PHOTO_MODE&&!P.started&&!CUT.active&&!SAD.active){
    var menuWait=lastFrameMs>120?Math.min(2000,lastFrameMs):33;
    if(now-(frame._menuAt||0)<menuWait){lastT=now;return;}
    frame._menuAt=now;
  }
  var frameT0=performance.now();
  if(portraitBlocked){lastT=now;lastFrameMs=0;return;} /* legado: vertical não bloqueia mais */
  if(escOpen){ /* menu ESC: mundo congelado atrás do painel */
    lastT=now;
    try{
      if(useComposer())composer.render();
      else renderer.render(scene,camera);
    }catch(e){}
    lastFrameMs=0;return;
  }
  monitorPerformance(now);
  var rawDt=clamp((now-lastT)/1000,0,0.05);lastT=now; /* dt negativo (relógio/aba) invertia a física */
  if(!isFinite(rawDt)||rawDt<0)rawDt=0;
  var dt=rawDt*(typeof slowmoScale==='function'?slowmoScale(rawDt):1); /* câmera lenta da explosão/roda */
  elapsed+=dt;
  try{
    if(!PHOTO_MODE)updateLOD(dt); /* foto: detalhe completo sempre; o corte de distância é o do setupPhotoMode */
    updateAmbient(dt,elapsed);
    /* rodada 23/12: vidro/estilhaço, chuva, asfalto molhado, neblina
       (depois do ciclo do dia, pra chuva fechar a luz por cima) */
    if(typeof updateWeather==='function')updateWeather(dt);
    updateInteriorMuffle(dt); /* desliza o abafamento do interior; fora dele, fundo aberto */
    if(SAD.active){
      updateSadEnding(dt,elapsed);
    }else if(CUT.active){
      updateCutscene(dt,elapsed);
    }else if(P.started&&!P.dead){
      P.crimeCd-=dt;
      if(garageOpen||mapResetting||carEnterFx.active){silencePlayerEngine();loopNode('skid',0);silenceSurfaceLoop();}
      else if(sideMoveLocked()){silencePlayerEngine();loopNode('skid',0);silenceSurfaceLoop();loopNode('steps',0);}
      else if(P.inCar)updateDriving(dt,elapsed);
      else{
        updateOnFoot(dt,elapsed);
        silencePlayerEngine();loopNode('skid',0);silenceSurfaceLoop();
        /* amostra real de passos só no piso duro; grama/areia/píer/água
           têm o som próprio de cada passada (stepSound) */
        var hardFloor=(P.surface==='asphalt'||P.surface==='sidewalk');
        loopNode('steps',(hardFloor&&P.speed>1.2&&P.jumpY<=0.01)?0.11:0,clamp(P.speed/4.2,0.7,1.9));
      }
      updateTraffic(dt);
      updatePolice(dt,elapsed);
      if(typeof updateExpansion==='function')updateExpansion(dt,elapsed);
      updateSadTrigger(dt); /* Lúcia parada 4s com polícia atrás = final triste */
      updatePeds(dt,elapsed);
      updatePickups(dt,elapsed);
      updateNewSystems(dt,elapsed); /* atualização grande: partículas, sócio, mira, pegadas */
      updateSide(dt);
      updateMission(dt);
      sanityGuard(); /* posição/valor inválido se recupera, não congela o jogo */
      checkMapLimit(); /* encostou no limite: reset teleportando pra mansão */
      updateRadio(elapsed);
      if(!ambientNodes||!ambientNodes.ocean||!ambientNodes.city||!ambientNodes.engineBg)startAmbience();
      if(ambientNodes){
        var beachiness=clamp(Math.max((P.z-10)/130,(P.x-130)/170),0,1);
        if(ambientNodes.ocean)ambientNodes.ocean.gain.gain.value=lerp(ambientNodes.ocean.gain.gain.value,0.05+beachiness*0.3,0.02);
        if(ambientNodes.city)ambientNodes.city.gain.gain.value=lerp(ambientNodes.city.gain.gain.value,0.22-beachiness*0.14,0.02);
        /* vento subindo na grama alta e na montanha (gaivota removida: era o grito) */
        var altF=clamp((groundHeight(P.x,P.z)-2)/26,0,1);
        var grassF=(P.surface==='grass')?0.35:0;
        updateWindLoop(Math.max(altF,grassF)*(P.inCar?0.55:1));
      }
      updateHUD(elapsed);
      $('btnGarage').classList.toggle('on',nearGarage()&&!garageOpen);
      if(elapsed-(CUT.lastAutoSave||0)>6){CUT.lastAutoSave=elapsed;saveGame(false);}
    }else if(P.dead){
      if(P.mesh.userData.blob)P.mesh.userData.blob.visible=false;
      P.deadTimer-=dt;
      P.mesh.rotation.x=lerp(P.mesh.rotation.x,-Math.PI/2+0.15,0.08);
      if(P.deadTimer<=0){P.mesh.rotation.x=0;respawn();}
      updateTraffic(dt);updatePeds(dt,elapsed);updateNewSystems(dt,elapsed);updateHUD(elapsed);
    }else if(PHOTO_MODE){
      /* modo foto: cena parada e viva (vento na grama, respiração dos dois),
         sem trânsito/pedestre atravessando o enquadramento e sem HUD */
      animatePerson(luna,0,dt,elapsed);
      animatePerson(rafa,0,dt,elapsed);
      sunLight.position.set(MANSION.x+205,92,122-88);
      sunLight.target.position.set(MANSION.x,0,122);
      if(photoFrames<4){
        photoFrames++;
        /* sol e câmera parados: depois dos primeiros quadros a sombra de
           verdade não precisa ser redesenhada todo quadro (economia grande
           em aparelho fraco, zero diferença no PNG) */
        if(photoFrames===3)renderer.shadowMap.autoUpdate=false;
      }
    }else{
      /* attract mode: cinematic tour over beach + city behind the menu */
      updateTraffic(dt);
      updatePeds(dt,elapsed);
      animatePerson(luna,0,dt,elapsed);
      animatePerson(rafa,0,dt,elapsed);
      marker.position.set(PLAZA.x,0,PLAZA.z);
      var tourT=(elapsed*0.011)%1;
      var pos=tourCurve.getPoint(Math.min(tourT,0.9985));
      var ahead=tourCurve.getPoint(Math.min((tourT+0.035)%1,0.9985));
      camera.position.lerp(pos,1-Math.pow(0.001,dt));
      camera.lookAt(ahead.x,Math.max(1.2,ahead.y-6.5),ahead.z);
      sunLight.position.set(ahead.x+205,92,ahead.z-88);
      sunLight.target.position.set(ahead.x,0,ahead.z);
    }
    if(!CUT.active&&!SAD.active&&typeof updateUrbanLife==='function')
      updateUrbanLife(dt,elapsed); /* itens 11-15: pássaro, gato/cachorro, guarda-chuva, conversa/celular, vitrine */
    if(!CUT.active&&!SAD.active&&typeof updateTransitoVivo==='function')
      updateTransitoVivo(dt,elapsed); /* itens 16-25: semáforo pedestre, buzina/xinga, desvio, moto, caminhão, ônibus, metrô, barco, holofote, K9/pregos */
    if(!CUT.active&&!SAD.active&&typeof updateEmergenciaCombate==='function')
      updateEmergenciaCombate(dt,elapsed); /* itens 26-30: ambulância/bombeiro, fogo, onda de choque, cápsula/furo, recuo/mira */
    if(!CUT.active&&!SAD.active&&typeof updateCorpoECarro==='function')
      updateCorpoECarro(dt,elapsed); /* itens 31-40: recarga, esquiva, ragdoll, ferimento, roupa molhada, pegada, rastro, suspensão, peça, farol */
    if(!CUT.active&&!SAD.active&&typeof updateCidadeViva==='function')
      updateCidadeViva(dt,elapsed); /* itens 41-50: locutor, celular, foto, interiores, casa, missões regionais, corrida, colecionáveis, eco 3D, streaming */
    if(!CUT.active&&!SAD.active&&typeof updateAmbienteVivo==='function')
      updateAmbienteVivo(dt,elapsed); /* itens 51-60: sons reais, sombra suave, GI, calor, poeira, lama, granizo, vento/lixo, placa/toldo, varal */
    if(!CUT.active&&!SAD.active&&typeof updateNPCRegistry==='function')
      updateNPCRegistry(dt,elapsed); /* registro central de NPCs: espera viva, queda, fuga e volta ao posto */
    if(!CUT.active&&!SAD.active&&typeof updateAguaECeu==='function')
      updateAguaECeu(dt,elapsed); /* itens 61-70: churrasqueira, piscina, cachoeira/correnteza, onda/espuma, areia molhada, lens flare, lua/maré, estrela cadente/Via Láctea, eclipse, relâmpago */
    if(!CUT.active&&!SAD.active&&typeof updateSomECidade==='function')
      updateSomECidade(dt,elapsed); /* itens 71-80: trovão distante, eco do tiro, Doppler, estática no túnel, buzina por carro, alarme na batida, vidro de loja, caixa/cofre, câmera do banco, hospital/delegacia */
    if(!CUT.active&&!SAD.active&&typeof updateLugaresVivos==='function')
      updateLugaresVivos(dt,elapsed); /* itens 81-90: oficina, lava-jato, posto, drive-thru, cinema, boate, estádio, aeroporto, porto, vila */
    if(!CUT.active&&!SAD.active&&typeof updateFinalDaLista==='function')
      updateFinalDaLista(dt,elapsed); /* itens 91-100: mansão, elevador, paraquedas, mergulho, pesca, veado, cavalo, colheitadeira, evento, reputação */
    if((P.started||P.dead)&&!CUT.active&&!SAD.active)updateCamera(dt,elapsed);
    if(SIDE.cam&&P.started&&!CUT.active&&!SAD.active){
      camera.position.copy(SIDE.cam.pos);
      camera.lookAt(SIDE.cam.look);
      sunLight.position.set(P.x+205,P.y+92,P.z-88);
      sunLight.target.position.set(P.x,P.y,P.z);
    }
    if(typeof updateVegetation==='function')updateVegetation(dt,elapsed); /* ITENS 9–10: grama/árvores/folhas perto do player */
    updateHeadSpot();
    updateMotes(dt,elapsed);
    updateFlare();
    updateHDR(dt); /* exposição automática do HDR, já com a câmera no lugar */
    if(typeof updateFilaVisual==='function')updateFilaVisual(dt,elapsed); /* fila visual 29/12 */
    if(typeof updateOitoTermos==='function')updateOitoTermos(dt); /* 8 termos 30/12 */
    if(typeof weatherBeforeRender==='function')weatherBeforeRender(); /* ITEM 03: reflexo molhado */
    if(useComposer())composer.render();
    else renderer.render(scene,camera);
  }catch(err){
    if(window.console)console.error(err);
  }
  lastFrameMs=performance.now()-frameT0;
  if(PHOTO_MODE)photoRampPR(lastFrameMs);
}
/* ===== tela de carregamento padrão GTA: arte ilustrada em crossfade com
   zoom lento, logo + dica no canto inferior esquerdo, CARREGANDO girando
   no inferior direito. Dicas são do próprio jogo (Neon Bay). ===== */
var LOAD_TIPS=[
  'Bater o carro com o sócio do lado rende bronca — e a resposta vem na hora.',
  'Na grama o carro perde aderência e faz farfalhar; na areia, afunda e arrasta.',
  'O píer de madeira range tábua por tábua. A calçada bate junta por junta.',
  'Seis estrelas é o máximo: helicóptero, bloqueio e faixa de pregos juntos.',
  'A Oficina Neon pinta, vende e troca a placa. O que você compra fica seu.',
  'Tab troca entre Lúcia e Jason. Cada um dirige — e reclama — do seu jeito.',
  'Perto da praia o oceano domina; na montanha, o vento sobe com você.',
  'A mansão da Lúcia dá pra explorar por dentro. O Capítulo 1 começa nela.',
  'Empurre o joystick até o fim pra correr — ou pro turbo, se estiver de carro.',
  'Pneu furado esvazia aos poucos: o carro puxa pro lado antes de parar.',
  'Missões secundárias 01–05 ficam nos marcadores numerados do mapa. A 05 paga 5 milhões.',
  'O supercarro raro só aparece às 17h05 na praça — e some às 17h45.',
  'ESC abre a pausa: todos os carros detalhados, blur, gráfico e trava de mouse.',
  'Poupar o Hulk na missão 02 rende bem mais que abater ele.',
  'Bater na bomba do Posto Neon explode — e mata em câmera lenta. Testa com cuidado, diretor.',
  'Q abre a roda de armas: punho, pistola, fuzil, escopeta 12 e granada.',
  'Aperta B e manda o sócio despistar a polícia por 2 minutos enquanto você some.',
  'O ciclo completo de Neon Bay dura 10 minutos: dia, tarde, entardecer e noite de neon.',
  'Carro deforma a lataria do lado que bate — frente, esquerdo, direito, trás e teto se capotar. Sem destroçar de uma vez.',
  'Pedestre assustado foge, alguns ligam pra polícia e os valentões revidam no soco.',
  'Na areia ficam pegadas da Lúcia e do Jason. Na água, espuma branca e som de verdade.',
  'O N no topo do minimapa é o norte: pega a rodovia pela brecha das montanhas e chega no Parque do Passeio, na Vila Seca, no Condomínio Vista Alta e em Porto Alto.',
  'Carro pegando fogo explode e mata quem tá dentro. O destroço não anda mais — só revisão na oficina ou o seguro da Lúcia.',
  'A polícia também anda a pé: policial desce da viatura, persegue e prende de perto. Q destrava o mouse pra escolher a arma.',
  'Entrar no carro escurece a tela e cai pra 320p por um instante. Otimização, sócio — sai do preto já na qualidade do monitor.',
  'Soco no sócio tem resposta falada, com a mesma voz da cutscene. Testa pra ver, diretor.',
  'Ferido na rua chama ambulância; incêndio chama bombeiro. A equipe desce e resolve — ou você pega a unidade.',
  'A mira balança com a respiração e com o passo: parado e mirando, o tiro vai onde a mira está.'
];
var loadTipTimer=null;
function showLoadTip(el,tip){
  if(!el)return;
  el.style.opacity='0';
  setTimeout(function(){
    el.innerHTML='<span class="tipTag">DICA DE NEON BAY</span>'+tip;
    el.style.opacity='1';
  },240);
}
function startLoadTips(elId,firstTip){
  stopLoadTips();
  var el=$(elId);if(!el)return;
  var i=Math.floor(Math.random()*LOAD_TIPS.length);
  showLoadTip(el,firstTip||LOAD_TIPS[i]);
  loadTipTimer=setInterval(function(){
    i=(i+1)%LOAD_TIPS.length;
    showLoadTip(el,LOAD_TIPS[i]);
  },3600);
}
function stopLoadTips(){if(loadTipTimer){clearInterval(loadTipTimer);loadTipTimer=null;}}
var loadingShown=false;
/* carregamento de ~10s por design (diretor): arte em crossfade, dicas
   girando e a barra enchendo sem pressa, padrão GTA */
function runGameLoading(firstTip,done){
  loadingShown=true;
  /* arte do carregamento do jogo só baixa agora (não compete com a abertura) */
  Array.prototype.forEach.call(document.querySelectorAll('#gameLoading [data-src],#gameLoading [data-srcset]'),function(el){
    if(el.getAttribute('data-srcset')){el.setAttribute('srcset',el.getAttribute('data-srcset'));el.removeAttribute('data-srcset');}
    if(el.getAttribute('data-src')){el.setAttribute('src',el.getAttribute('data-src'));el.removeAttribute('data-src');}
  });
  var gl=$('gameLoading');gl.classList.add('on');
  $('start').classList.add('gone');
  startLoadTips('glTip',firstTip);
  var fill=$('glFill');
  [[18,0],[34,1800],[52,3600],[68,5400],[84,7200],[94,8800],[100,9600]].forEach(function(st){
    setTimeout(function(){fill.style.width=st[0]+'%';},st[1]);
  });
  setTimeout(function(){stopLoadTips();gl.classList.remove('on');done();},10000);
}
function startGame(mode,opts){
  if(PHOTO_MODE)return; /* cena de foto não vira gameplay (Enter/toque não iniciam nada aqui) */
  var boot=window.__gtBoot;
  if(boot&&!boot.ready){boot.queueStart(mode);return;} /* mundo montando: guarda o pedido */
  if(P.started||loadingShown||CUT.active)return;
  /* em pé entra direto (sem aviso, sem esperar virar): câmera no dedo e
     FOV maior seguram a vertical. Deitado, JOGAR tenta tela cheia uma vez;
     barrada, segue encaixado na área visível, sem expulsar ninguém. */
  if(!(opts&&opts.skipFullscreen)&&!isPortrait())goFullscreenLandscape();
  initAudio();endIntro();
  var save=loadSave();
  if(mode==='continue'&&save){
    runGameLoading('Voltando pra Neon Bay, sócio…',function(){beginPlay('continue',save);});
    return;
  }
  /* história nova: tela de carregamento com arte+dica (~10s, padrão GTA)
     e aí a cutscene de abertura */
  resetProgress();
  runGameLoading(null,function(){
    $('fadeBlack').classList.add('on');
    setTimeout(function(){
      $('fadeBlack').classList.remove('on');
      startCutscene(function(){beginPlay('story');});
    },420);
  });
}
function beginPlay(mode,save){
  if(P.started)return;
  stopMenuMusic();
  P.started=true;P.dead=false;P.wanted=0;
  initAudio();startAmbience();
  if(mode==='continue'&&save){
    restoreFromSave(save);
    var sx=typeof save.x==='number'?save.x:MANSION.spawnX;
    var sz=typeof save.z==='number'?save.z:MANSION.spawnZ;
    if(isWater(sx,sz)||pointInCollider(sx,sz,0.7)){sx=MANSION.spawnX;sz=MANSION.spawnZ;}
    P.x=sx;P.z=sz;P.heading=save.heading||0.85;P.inCar=null;
    P.mesh.visible=true;P.partner.visible=true;
    poseReset(luna);poseReset(rafa);
    syncMeshes(0);
    var cSpot=safeGroundSpot(P.x-Math.sin(P.heading)*2.4,P.z-Math.cos(P.heading)*2.4,P.x,P.z);
    P.partner.position.set(cSpot.x,groundHeight(cSpot.x,cSpot.z),cSpot.z);
  }else{
    setupMansionArrival();
    missionIdx=0;deliveryCount=0;chapterDone=false;
    gameMinutes=15*60; /* história começa à tarde; o ciclo de 10 min faz o resto */
  }
  P.y=groundHeight(P.x,P.z);P.jumpY=0;P.speed=0;
  camYaw=P.heading+Math.PI;camPitch=0.34;
  camPos.set(P.x+Math.sin(camYaw)*8.5,P.y+4.4,P.z+Math.cos(camYaw)*8.5);
  camera.position.copy(camPos);
  camera.fov=58;camera.updateProjectionMatrix();
  $('hud').classList.add('on');
  $('touch').classList.add('on');
  document.body.classList.add('playing');
  updatePlayerHud();
  startMission(missionIdx);
  updateTouchLabels();
  if(typeof updateCarButton==='function')updateCarButton(); /* botão certo desde o spawn */
  updateHUD(elapsed);
  if(mode==='continue'){
    toast('BEM-VINDO DE VOLTA',chapterDone?'Capítulo 1 completo — 5 missões secundárias no mapa pra ganhar grana':'Capítulo 1 continua, sócio — secundárias 01–05 nos marcadores do mapa',4200);
  }else{
    toast('CAPÍTULO 1 — SÓCIOS','Vocês se esconderam na mansão da Lúcia. O esportivo dela tá na garagem ao lado — segue o objetivo',5200);
    sfx('mission');
  }
  saveGame(true);
  if(!IS_TOUCH&&SETTINGS.mouseLock&&!lockHintShown){
    lockHintShown=true;
    setTimeout(function(){
      if(P.started&&!escOpen)toast('🖱️ TRAVA DE MOUSE','Clique na tela pra girar a câmera sem segurar • ESC abre o menu de pausa',4200);
    },4600);
  }
}
$('btnFull').addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();
  if(fsActive())exitFullscreen();
  else goFullscreenLandscape(true); /* botão explícito: pode tentar de novo */
});
$('gateFullBtn').addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();
  initAudio();
  goFullscreenLandscape(true);
});
$('gatePlayBtn').addEventListener('click',function(e){
  /* entrar e ficar: sem tela cheia, sem esperar virar — o palco já está
     encaixado na área visível, então o jogo começa/volta assim mesmo */
  e.preventDefault();e.stopPropagation();
  initAudio();
  portraitOverride=true;
  fsHint('');
  if(pendingStartMode){
    var mode=pendingStartMode;pendingStartMode=null;
    updateOrientationGate();
    startGame(mode,{skipFullscreen:true});
  }else{
    updateOrientationGate(); /* já estava jogando em pé: só destrava a pausa */
  }
});
$('gateBackBtn').addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();
  if(pendingStartMode){pendingStartMode=null;updateOrientationGate();}
});
$('fsBarClose').addEventListener('click',function(e){
  e.preventDefault();e.stopPropagation();fsHint('');
});
function onFullscreenChange(){
  $('btnFull').textContent=fsActive()?'✕':'⛶';
  if(fsActive()){fsPending=false;fsDenied=false;fsHint('');lockLandscape();}
  /* saiu da tela cheia (botão voltar, gesto, navegador derrubou): NÃO
     tenta entrar de novo sozinho — o jogo continua na área visível */
  setTimeout(function(){syncAppSize();window.dispatchEvent(new Event('resize'));updateOrientationGate();},80);
  setTimeout(onViewportChange,420);
}
document.addEventListener('fullscreenchange',onFullscreenChange);
document.addEventListener('webkitfullscreenchange',onFullscreenChange);
if(!PHOTO_MODE)applySaveToMenu(); /* foto nem lê o save */
/* ===== menu principal antigo: item selecionado com faixa colorida,
   descrição do item embaixo, navegação por setas/W-S e Enter, mouse e toque ===== */
var menuSelIdx=0;
function menuItems(){
  return Array.prototype.filter.call(
    document.querySelectorAll('#mainMenu > button'),
    function(b){return b.style.display!=='none'&&b.offsetParent!==null;});
}
function selectMenuById(id){
  var items=menuItems();
  for(var i=0;i<items.length;i++)if(items[i].id===id){selectMenuItem(i,true);return;}
}
function selectMenuItem(idx,quiet){
  var items=menuItems();if(!items.length)return;
  menuSelIdx=((idx%items.length)+items.length)%items.length;
  items.forEach(function(b,i){b.classList.toggle('sel',i===menuSelIdx);});
  var desc=$('menuDesc');
  if(desc)desc.textContent=items[menuSelIdx].getAttribute('data-desc')||'';
  if(!quiet&&typeof playWhoosh==='function')playWhoosh(0.16,0.05,850,1350,-0.15,0.15);
}
function menuKeyNav(e){
  if(P.started||CUT.active||loadingShown)return false;
  if($('start').classList.contains('gone'))return false;
  if(e.code==='ArrowRight'||e.code==='ArrowDown'||e.code==='KeyD'||e.code==='KeyS'){selectMenuItem(menuSelIdx+1);return true;}
  if(e.code==='ArrowLeft'||e.code==='ArrowUp'||e.code==='KeyA'||e.code==='KeyW'){selectMenuItem(menuSelIdx-1);return true;}
  if(e.code==='Enter'||e.code==='NumpadEnter'||e.code==='Space'){
    var items=menuItems(),it=items[menuSelIdx];
    if(it&&it.id!=='playBtn'){it.click();return true;}
    return false; /* JOGAR HISTÓRIA/CONTINUAR: cai no startGame de sempre */
  }
  return false;
}
Array.prototype.forEach.call(document.querySelectorAll('#mainMenu button'),function(b){
  b.addEventListener('pointerenter',function(){
    var items=menuItems(),i=items.indexOf(b);
    if(i>=0&&i!==menuSelIdx)selectMenuItem(i);
  });
  b.addEventListener('focus',function(){
    var items=menuItems(),i=items.indexOf(b);
    if(i>=0)selectMenuItem(i,true);
  });
});
if(IS_TOUCH){var mf=$('menuFootHint');if(mf)mf.textContent='TOQUE PRA SELECIONAR';}
selectMenuById('playBtn');
/* dica pequena embaixo do menu, girando igual tela de carregamento */
(function(){
  var tips=[
    'O supercarro raro só aparece às 17h05. Fica de olho no relógio, sócio.',
    'Poupar o gigante da mata rende bem mais na missão seguinte.',
    'Seis estrelas: a polícia de Neon Bay não desiste fácil.',
    'A grana das missões secundárias compra carro e cor nova na garagem.',
    'Cinco secundárias pelo mapa pagam grana de verdade. Segue os marcadores.'
  ],ti=0,tipEl=$('menuTip'),txtEl=$('menuTipTxt');
  if(!tipEl||!txtEl)return;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  setInterval(function(){
    if(document.hidden||$('start').classList.contains('gone'))return;
    ti=(ti+1)%tips.length;txtEl.textContent=tips[ti];
  },4600);
})();
$('playBtn').addEventListener('click',function(){startGame(loadSave()?'continue':'story');});
var newConfirm=false;
$('newBtn').addEventListener('click',function(){
  if(!loadSave()){startGame('story');return;} /* sem save: NOVO JOGO entra direto */
  if(!newConfirm){newConfirm=true;$('newBtn').textContent='APAGAR O SAVE E RECOMEÇAR?';
    setTimeout(function(){newConfirm=false;$('newBtn').textContent='NOVO JOGO';},3500);return;}
  startGame('story');
});
document.addEventListener('pointerdown',function(){initAudio();});
document.addEventListener('keydown',function(){initAudio();});
/* Safari antigo só destrava áudio no touchend/click, não no pointerdown */
document.addEventListener('touchend',function(){initAudio();},{passive:true});
document.addEventListener('click',function(){initAudio();});
/* sem initAudio na abertura: sons locais só depois do menu/mundo pronto
   (o boot chama no tempo ocioso; gesto do usuário também chama) */
if(!window.__gtBoot)initAudio();
function endIntro(){
  if(introDoneFlag)return;
  introDoneFlag=true;
  if(introEndTimer){clearTimeout(introEndTimer);introEndTimer=null;}
  cancelIntroSfx();
  document.body.classList.add('introDone');
  var intro=$('intro');if(intro)intro.classList.add('done');
  var boot=window.__gtBoot;
  if(boot)boot.menuShown=true;
  if(!boot||boot.ready){
    preloadVoices(); /* falas em fila, prontas antes da cutscene */
    startMenuMusic(); /* música do menu entra só agora: menu/carregamento */
  } /* montando ainda: boot dispara vozes/tema quando ficar pronto */
}
var introEndTimer=null;
function restartIntro(){
  /* abertura do zero, visual e som no mesmo relógio: o mundo demora pra
     montar e o navegador só libera áudio no toque — sem reiniciar, as
     estrelas subiam mudas (whoosh agendado com o áudio ainda travado) */
  if(introDoneFlag)return;
  cancelIntroSfx();
  introSfxScheduled=false;
  introStartT=performance.now();
  var intro=$('intro');
  intro.classList.add('restarting');
  void intro.offsetWidth; /* reflow: zera as animações CSS */
  intro.classList.remove('restarting');
  if(introEndTimer)clearTimeout(introEndTimer);
  introEndTimer=setTimeout(endIntro,12650);
  if(AC)scheduleIntroSfx();
}
(function(){
  var boot=window.__gtBoot;
  if(boot&&boot.menuShown){endIntro();return;} /* menu já liberado durante a montagem */
  if(boot&&performance.now()-boot.t0>2500){
    /* abertura já vem tocando desde a página abrir (CSS): não reinicia —
       agenda o fim no tempo que falta dela */
    introStartT=boot.t0;
    if(boot.gestured&&AC)scheduleIntroSfx();
    var remain=Math.max(700,12850-(performance.now()-boot.t0));
    introEndTimer=setTimeout(endIntro,remain);
    return;
  }
  restartIntro(); /* abertura rápida: comportamento aprovado de sempre */
})();
var introTouched=false;
$('intro').addEventListener('click',function(){
  if(!introTouched){
    /* primeiro toque liga o som E reinicia a abertura sincronizada,
       pra cada estrela subir com seu whoosh; o segundo toque pula */
    introTouched=true;initAudio();restartIntro();
    var hint=$('intro').querySelector('.skipHint');
    if(hint)hint.textContent='toque para pular';
    return;
  }
  endIntro();
});
$('howBtn').addEventListener('click',function(){
  $('howPanel').classList.toggle('open');$('featPanel').classList.remove('open');
  if($('howPanel').classList.contains('open'))$('howPanel').scrollIntoView({block:'nearest'});
});
$('featBtn').addEventListener('click',function(){
  $('featPanel').classList.toggle('open');$('howPanel').classList.remove('open');
  if($('featPanel').classList.contains('open'))$('featPanel').scrollIntoView({block:'nearest'});
});
refreshLodBtn();
refreshHdrBtn();
$('hdrBtn').addEventListener('click',function(){
  hdrEnabled=!hdrEnabled;
  try{window.localStorage.setItem('gtneon6-hdr',hdrEnabled?'1':'0');}catch(e){}
  /* sem corte seco: o loop desliza a exposição de volta pra fixa */
  refreshHdrBtn();refreshHwNote();
});
/* MODO FOTO: entra recarregando com ?foto=ultra — o ULTRA precisa estar
   forçado desde antes do renderer/mundo, então não dá pra ligar no meio */
$('photoBtn').addEventListener('click',function(){
  try{window.location.search='?foto=ultra';}catch(e){}
});
$('photoDl').addEventListener('click',function(){capturePhotoPNG();});
$('photoExit').addEventListener('click',function(){
  try{window.location.search='';}catch(e){}
});
$('lodBtn').addEventListener('click',function(){
  lodEnabled=!lodEnabled;
  try{window.localStorage.setItem('gtneon6-lod',lodEnabled?'1':'0');}catch(e){}
  lodTimer=0;updateLOD(0); /* aplica/restaura na hora */
  refreshLodBtn();
});
function onViewportChange(){
  /* girou/redimensionou: remede a área visível real (o observer nem
     sempre avisa) pra o palco ocupar a tela toda na nova orientação */
  if(typeof refreshVisibleRect==='function')refreshVisibleRect();
  var s=syncAppSize();
  camera.aspect=s.w/s.h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(effPR());
  renderer.setSize(s.w,s.h);
  if(composer){
    composer.setPixelRatio(effPR());
    composer.setSize(s.w,s.h);
  }
  if(PHOTO_MODE)photoLayout(); /* reenquadra e atualiza a resolução da plaquinha */
  updateOrientationGate();
}
window.addEventListener('resize',onViewportChange);
window.addEventListener('orientationchange',function(){setTimeout(onViewportChange,60);setTimeout(onViewportChange,320);setTimeout(onViewportChange,700);});
if(window.visualViewport){
  window.visualViewport.addEventListener('resize',onViewportChange);
  window.visualViewport.addEventListener('scroll',onViewportChange);
}
updateOrientationGate(); /* vertical liberada: nada bloqueia a abertura */
/* initial camera framing */
camPos.set(P.x+Math.sin(camYaw)*11,6.4,P.z+Math.cos(camYaw)*11);
camera.position.copy(tourCurve.getPoint(0.001));
syncMeshes(0);
if(PHOTO_MODE)setupPhotoMode(); /* depois do syncMeshes: senão a Lúcia volta pro spawn do menu */
MEMO_ON=true; /* mundo pronto: altura do chão pode ser cacheada */
if(PERF.mobile){applyMobileDensity();refreshMobileQualityUI();} /* degrau inicial recorta a densidade construída */
requestAnimationFrame(frame);
if(!window.__gtBoot){
  setTimeout(function(){var lf=$('loadFill');if(lf)lf.style.width='100%';},120);
  setTimeout(function(){$('loading').classList.add('gone');},720);
} /* com boot em etapas, quem fecha o dock é o onReady (progresso real) */
