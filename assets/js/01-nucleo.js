/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 01 de 18
   Núcleo
   ------------------------------------------------------------
   Helpers, detecção de hardware, renderer, céu, sol, nuvens e luzes.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* Pré-declarações: no arquivo único, var subia pro topo (hoisting)
   e código dos primeiros módulos já lia estas variáveis antes da
   declaração original, que fica no módulo de cada uma. Declarar
   aqui (sem valor) reproduz o mesmo comportamento. */
var carEnterFx, t, r, bi, ux, uz, matGlass, PROPS, SIDE, WEAPONS, suppressLockEsc, CUT, SAD, AIM, WHEEL, escOpen, WEAPON_ORDER, COVER;
var errBox=document.getElementById('err');
window.addEventListener('error',function(e){if(window.console)console.error(e.message||e.type);});
function $(id){return document.getElementById(id);}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function lerp(a,b,t){return a+(b-a)*t;}
function rand(a,b){return a+Math.random()*(b-a);}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)];}
function dist2d(ax,az,bx,bz){var dx=ax-bx,dz=az-bz;return Math.sqrt(dx*dx+dz*dz);}

/* ================= renderer / scene ================= */
var canvas=$('c');
/* aparelho: celular (toque) x PC (mouse/teclado) — define a interface */
var IS_TOUCH=false;
try{IS_TOUCH=window.matchMedia('(pointer:coarse)').matches||((navigator.maxTouchPoints||0)>0&&Math.min(window.screen.width,window.screen.height)<900);}catch(e){}
document.body.classList.add(IS_TOUCH?'mobile':'pc');
/* ============ MODO FOTO (opt-in, pedido do diretor: print em qualidade máxima) ============
   Só entra se o diretor pedir: botão MODO FOTO no menu ou ?foto=ultra na URL.
   Fora isso, nada muda: o detector de hardware continua mandando no jogo normal.
   Dentro dele, o ULTRA é forçado ANTES do renderer e da construção do mundo
   (grama, texturas, reflexo e bloom decidem pelo teto na hora de nascer), o
   FPS/bateria não derrubam o nível, o LOD fica desligado e o save nem é lido
   nem escrito. É uma cena parada pra fotografar, não é gameplay. */
var PHOTO_MODE=false;
try{PHOTO_MODE=/(?:^|[?&])foto(?:=ultra)?(?:&|$)/.test(window.location.search||'');}catch(e){}
if(PHOTO_MODE)document.body.classList.add('photoMode');
/* Horizontal continua sendo o ideal, mas vertical NÃO bloqueia mais nada
   (diretor, rodada mobile): JOGAR em pé entra direto, o jogo roda encaixado
   na área visível e a câmera gira arrastando o dedo também em pé. Virar o
   aparelho no meio não pausa, não expulsa e não pede tela cheia de novo. */
var portraitBlocked=false,cutAudioWasPlaying=false,pendingStartMode=null,portraitOverride=false;
function isPortrait(){var s=appSize();return s.h>s.w;}
function gameRunning(){
  return !!pendingStartMode||(typeof P!=='undefined'&&P&&P.started)||(typeof CUT!=='undefined'&&CUT&&CUT.active);
}
function updateOrientationGate(){
  portraitOverride=true; /* vertical liberada de vez: sem gate, sem pausa */
  var blocked=false;
  var back=$('gateBackBtn');if(back)back.style.display=pendingStartMode?'':'none';
  if(blocked===portraitBlocked){document.body.classList.toggle('portraitBlocked',blocked);return;}
  portraitBlocked=blocked;
  document.body.classList.toggle('portraitBlocked',blocked);
  if(!blocked&&pendingStartMode){
    var mode=pendingStartMode;pendingStartMode=null;
    setTimeout(function(){startGame(mode);},60);
  }
  try{
    if(blocked&&typeof CUT!=='undefined'&&CUT.active&&CUT.audio&&!CUT.audio.paused){
      cutAudioWasPlaying=true;CUT.audio.pause();
    }else if(!blocked&&cutAudioWasPlaying&&typeof CUT!=='undefined'&&CUT.audio){
      cutAudioWasPlaying=false;var pr=CUT.audio.play();if(pr&&pr.catch)pr.catch(function(){});
    }
  }catch(e){}
}
/* ÁREA VISÍVEL DE VERDADE. O problema no celular: a barra do Chrome + o
   cabeçalho da página do Muse comem metade da tela na horizontal e o
   iframe do jogo continua com a altura cheia — a parte de baixo (menu,
   joystick, botões) fica CORTADA fora da tela, e innerHeight/visualViewport
   de dentro do iframe não enxergam esse corte. Quem enxerga é o
   IntersectionObserver: o intersectionRect do #visProbe (que cobre o
   iframe inteiro) vem recortado pela página de fora, mesmo cross-origin.
   O palco #appRoot inteiro (canvas, menu, HUD, controles) se encaixa
   nesse retângulo visível via --appLeft/--appTop/--appW/--appH. */
var visibleRect=null;
function appSize(){
  var x=0,y=0,w=window.innerWidth,h=window.innerHeight,vv=window.visualViewport;
  if(vv){
    x=Math.max(0,Math.round(vv.offsetLeft||0));
    y=Math.max(0,Math.round(vv.offsetTop||0));
    w=Math.min(w-x,Math.round(vv.width));
    h=Math.min(h-y,Math.round(vv.height));
  }
  if(visibleRect&&!fsActive()){
    var x2=Math.max(x,visibleRect.x),y2=Math.max(y,visibleRect.y);
    var r=Math.min(x+w,visibleRect.x+visibleRect.w);
    var b=Math.min(y+h,visibleRect.y+visibleRect.h);
    if(r-x2>=120&&b-y2>=80){x=x2;y=y2;w=r-x2;h=b-y2;}
  }
  return{x:x,y:y,w:Math.max(1,w),h:Math.max(1,h)};
}
var lastAppX=-1,lastAppY=-1,lastAppW=0,lastAppH=0;
function syncAppSize(){
  var s=appSize();
  if(s.x!==lastAppX||s.y!==lastAppY||s.w!==lastAppW||s.h!==lastAppH){
    lastAppX=s.x;lastAppY=s.y;lastAppW=s.w;lastAppH=s.h;
    var st=document.documentElement.style;
    st.setProperty('--appLeft',s.x+'px');
    st.setProperty('--appTop',s.y+'px');
    st.setProperty('--appW',s.w+'px');
    st.setProperty('--appH',s.h+'px');
    document.body.classList.toggle('shortApp',s.h<=380);
    document.body.classList.toggle('tinyApp',s.h<=280);
    document.body.classList.toggle('portraitApp',s.h>s.w);
  }
  return s;
}
syncAppSize();
(function watchVisibleRect(){
  var probe=$('visProbe');
  if(!probe||typeof IntersectionObserver==='undefined')return;
  var th=[];for(var i=0;i<=100;i++)th.push(i/100);
  try{
    new IntersectionObserver(function(entries){
      var e=entries[entries.length-1];
      if(!e)return;
      var r=e.intersectionRect;
      if(r&&r.width>0&&r.height>0){
        visibleRect={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};
      }
      /* palco mudou de tamanho/lugar: renderer e câmera acompanham */
      if(typeof onViewportChange==='function')onViewportChange();
      else syncAppSize();
    },{threshold:th}).observe(probe);
  }catch(err){}
})();
/* Tela cheia + trava horizontal, UM pedido só, na página inteira.
   A versão antiga tentava em cadeia (página → body → canvas) com timeout
   de 900ms: em celular lento o pedido seguinte chegava com a tela cheia
   ainda entrando, trocava o elemento (no limite, só o canvas, sem menu
   nem HUD) ou o Chrome derrubava tudo — era o "entra e sai na hora".
   Agora: um requestFullscreen por gesto, sem repetir enquanto pendente,
   sem insistir se a página barrou (só o botão ⛶ tenta de novo), trava de
   orientação só DEPOIS da tela cheia entrar, e se sair/barrar o jogo
   continua encaixado na área visível, sem expulsar ninguém. */
var fsBarTimer=null,fsPending=false,fsDenied=false,fsHintShown=false;
function fsHint(msg){
  var el=$('fsHint');if(el)el.textContent=msg||'';
  var bar=$('fsBar'),txt=$('fsBarTxt');
  if(!bar||!txt)return;
  if(fsBarTimer){clearTimeout(fsBarTimer);fsBarTimer=null;}
  if(msg){txt.innerHTML=msg;bar.classList.add('on');
    fsBarTimer=setTimeout(function(){bar.classList.remove('on');},9000);
  }else bar.classList.remove('on');
}
function lockLandscape(){
  if(!fsActive()||isPortrait())return; /* em pé não gira o jogador à força */
  try{
    if(window.screen&&screen.orientation&&screen.orientation.lock){
      var lk=screen.orientation.lock('landscape');
      if(lk&&lk.catch)lk.catch(function(){});
    }
  }catch(e){}
}
function fsActive(){return !!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement);}
function goFullscreenLandscape(force){
  if(fsActive()){lockLandscape();return Promise.resolve(true);}
  if(fsPending)return Promise.resolve(false); /* já tem pedido a caminho: não empilha */
  if(fsDenied&&!force)return Promise.resolve(false); /* barrado uma vez: não fica tentando e piscando */
  var el=document.documentElement;
  var fn=el.requestFullscreen||el.webkitRequestFullscreen||el.mozRequestFullScreen||el.msRequestFullscreen;
  if(!fn){fsDenied=true;return Promise.resolve(false);}
  fsPending=true;
  return new Promise(function(resolve){
    var settled=false;
    function done(ok){
      if(settled)return;settled=true;fsPending=false;
      if(ok||fsActive()){
        fsDenied=false;fsHint('');lockLandscape();
        setTimeout(function(){syncAppSize();updateOrientationGate();},120);
        resolve(true);
      }else{
        fsDenied=true;
        if(!fsHintShown){
          fsHintShown=true;
          fsHint('A página <b>não liberou a tela cheia</b> aqui. Sem problema: o jogo <b>cabe na área visível</b> e dá pra jogar assim — é só entrar. Pra sumir com as barras: menu <b>⋮</b> do Chrome → <b>Adicionar à tela inicial</b> e abra pelo ícone.');
        }
        syncAppSize();updateOrientationGate();
        resolve(false);
      }
    }
    try{
      var req=fn.call(el); /* sem opções: o pedido mais simples é o que menos falha em iframe */
      if(req&&req.then)req.then(function(){done(true);},function(){done(false);});
      else setTimeout(function(){done(fsActive());},600); /* webkit antigo: sem promise */
    }catch(e){done(false);}
    setTimeout(function(){done(fsActive());},3000); /* nunca trava pendente pra sempre */
  });
}
function exitFullscreen(){
  try{
    if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock();
    var ex=document.exitFullscreen?document.exitFullscreen():(document.webkitExitFullscreen&&document.webkitExitFullscreen());
    if(ex&&ex.catch)ex.catch(function(){});
  }catch(e){}
}
/* ============ DETECTOR DE HARDWARE (pedido do diretor) ============
   Mede o aparelho de verdade — GPU (nome real via WebGL), núcleos, RAM,
   resolução/DPR e conexão — estima o teto que ele aguenta e começa UM
   nível ABAIXO desse teto, pra rodar com folga. Depois o FPS real manda:
   cai rápido se engasgar, só sobe com folga sustentada, nunca passa do teto.
   Ex.: LG K12+ (PowerVR GE8320, 3GB) tem 8 núcleos e enganava o detector
   antigo ("forte"); agora a GPU fraca derruba o teto pra EQUILIBRADO sem
   sombra e ele já abre no LEVE. */
var QUALITY=[
  {name:'ULTRA LEVE', pr:0.50,shadow:0,   sea:5,hud:0.35,fogFar:760, clouds:0,  bloom:0,   env:0},
  {name:'LEVE',       pr:0.65,shadow:0,   sea:4,hud:0.30,fogFar:900, clouds:0.4,bloom:0,   env:0.24},
  {name:'EQUILIBRADO',pr:0.80,shadow:0,   sea:3,hud:0.25,fogFar:1080,clouds:0.7,bloom:0,   env:0.40},
  {name:'ALTO',       pr:1.00,shadow:768, sea:2,hud:0.18,fogFar:1320,clouds:1,  bloom:0.50,env:0.56},
  {name:'MUITO ALTO', pr:1.25,shadow:1536,sea:2,hud:0.14,fogFar:1480,clouds:1,  bloom:0.64,env:0.72},
  {name:'ULTRA',      pr:1.60,shadow:2048,sea:1,hud:0.12,fogFar:1650,clouds:1,  bloom:0.78,env:0.88}
];
/* registro grafico global: sombras de contato (blob) e pos-processamento.
   No aparelho fraco nao ha mapa de sombra — o blob ancora personagem, carro
   e predio no chao; no forte ele recua e a sombra de verdade assume. */
var blobMats=[],composer=null,bloomPass=null;
/* configurações do menu ESC (pedido do diretor): otimização de veículos
   (os outros simples, só o do jogador detalhado), blur/bloom, gráfico
   manual ou automático e trava de mouse. Ficam guardadas no aparelho. */
var SETTINGS=(function(){
  /* modo do diretor: TODOS os carros detalhados com interior, igual ao
     do jogador (ligado por padrão; desligar volta pra otimização antiga) */
  var s={allDetailed:true,blur:true,gfx:'auto',mouseLock:true};
  if(PHOTO_MODE){s.allDetailed=true;return s;} /* print: tudo detalhado */
  try{
    var raw=window.localStorage&&window.localStorage.getItem('gtneon6-settings');
    if(raw){var d=JSON.parse(raw);
      if(!d||typeof d!=='object')return s;
      if(typeof d.allDetailed==='boolean')s.allDetailed=d.allDetailed;
      if(typeof d.blur==='boolean')s.blur=d.blur;
      /* gfx fracionário (save editado/corrompido) fazia QUALITY[2.5] virar
         undefined e derrubava o init inteiro: só inteiro válido entra */
      if(d.gfx==='auto'||(typeof d.gfx==='number'&&isFinite(d.gfx)&&Math.floor(d.gfx)===d.gfx&&d.gfx>=0&&d.gfx<QUALITY.length))s.gfx=d.gfx;
      if(typeof d.mouseLock==='boolean')s.mouseLock=d.mouseLock;
    }
  }catch(e){}
  return s;
})();
function saveSettings(){
  if(PHOTO_MODE)return;
  try{window.localStorage.setItem('gtneon6-settings',JSON.stringify(SETTINGS));}catch(e){}
}
var neonSignPts=[]; /* posições dos letreiros: a fotometria do HDR usa pra fechar a exposição encarando neon */
var facadePts=[];   /* prédios com janela acesa: idem, fachada clara no quadro fecha um pouco */
function detectGPU(){
  try{
    var cv=document.createElement('canvas');
    var gl=cv.getContext('webgl2')||cv.getContext('webgl')||cv.getContext('experimental-webgl');
    if(!gl)return{gpu:'',maxTex:0};
    var ext=gl.getExtension('WEBGL_debug_renderer_info');
    var gpu=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||''):'';
    var maxTex=gl.getParameter(gl.MAX_TEXTURE_SIZE)||0;
    var lose=gl.getExtension('WEBGL_lose_context');if(lose)lose.loseContext();
    return{gpu:gpu,maxTex:maxTex};
  }catch(e){return{gpu:'',maxTex:0};}
}
var HW=(function(){
  var det=detectGPU();
  var gpu=det.gpu,g=gpu.toLowerCase();
  var cores=navigator.hardwareConcurrency||0;
  var mem=(typeof navigator.deviceMemory==='number')?navigator.deviceMemory:null; /* GB, em faixas; null = navegador não conta */
  var dpr=window.devicePixelRatio||1;
  var megapix=(window.screen.width*window.screen.height*dpr*dpr)/1e6;
  var conn=navigator.connection||{};
  var saveData=!!conn.saveData,slowNet=/^(slow-2g|2g|3g)$/.test(conn.effectiveType||'');
  /* classe da GPU pelo nome real — é o que mais pesa num jogo 3D */
  var gpuClass='desconhecida',gpuCap=null;
  if(/swiftshader|llvmpipe|software|microsoft basic/.test(g)){gpuClass='software';gpuCap=0;}
  else if(/powervr[^,]*ge[89]|mali-t|mali-g31|mali-g51|adreno \(tm\) [34]|adreno [34]\d\d|adreno \(tm\) 50[56]|adreno 50[56]/.test(g)){gpuClass='fraca';gpuCap=2;}
  else if(/mali-g52|mali-g57|adreno \(tm\) 50[89]|adreno 50[89]|adreno \(tm\) 61[0-9]|adreno 61[0-9]|powervr|intel.*(hd|uhd) graphics (5|6)|geforce gt [67]/.test(g)){gpuClass='modesta';gpuCap=3;}
  else if(/adreno \(tm\) [67]|adreno [67]\d\d|mali-g[67]|mali-g[89]|immortalis|apple gpu|apple a1[4-9]|apple m/.test(g)){gpuClass='forte';gpuCap=IS_TOUCH?4:5;}
  else if(/rtx|geforce gtx 1[06]|radeon rx|radeon \(tm\) rx|intel.*(iris xe|arc)/.test(g)){gpuClass='forte';gpuCap=5;}
  else if(/adreno|mali|apple|intel|nvidia|geforce|radeon|amd/.test(g)){gpuClass='media';gpuCap=IS_TOUCH?3:4;}
  /* teto pelo conjunto: começa otimista e cada sinal fraco derruba */
  var cap=(gpuCap!==null)?gpuCap:(IS_TOUCH?3:4);
  if(mem!==null){if(mem<=1)cap=Math.min(cap,1);else if(mem<=2)cap=Math.min(cap,2);else if(mem<=4&&IS_TOUCH)cap=Math.min(cap,3);}
  else if(IS_TOUCH)cap=Math.min(cap,3); /* RAM desconhecida no celular: não arrisca */
  if(cores&&cores<=4)cap=Math.min(cap,IS_TOUCH?2:3);
  if(det.maxTex&&det.maxTex<=4096)cap=Math.min(cap,2);
  if(megapix>6&&gpuClass!=='forte')cap=Math.min(cap,3); /* tela gigante pra GPU comum */
  if(saveData||slowNet)cap=Math.max(0,cap-1);
  cap=clamp(cap,0,QUALITY.length-1);
  /* FOLGA: abre um nível abaixo do teto estimado */
  var start=Math.max(0,cap-1);
  return{gpu:gpu,gpuClass:gpuClass,cores:cores,mem:mem,dpr:dpr,cap:cap,start:start,saveData:saveData,slowNet:slowNet};
})();
/* ============ PERFIL MOBILE (diretor: celular fraco tem que rodar) ============
   O detector classifica o celular em fraco / médio / forte e o perfil manda
   em TUDO que pesa, já na construção do mundo: teto de pixels internos
   (imagem pixelada de propósito, HUD continua nítido), textura menor, menos
   grama/props/árvores, sem mapa de sombra nem bloom nos fracos/médios, LOD
   mais perto e carro de NPC simples. PC não passa por aqui: PERF neutro. */
var PERF=(function(){
  var base={tier:'pc',mobile:false,weak:false,mid:false,strong:false,
    maxLong:1e9,maxShort:1e9,maxPixels:1e12,textureScale:1,aniso:8,
    grass:0,grassPlanes:3,detail:1,lod:1,shadow:1e9,bloom:1,env:1,
    clouds:17,cloudPuffs:11,fx:200,hud:0,fogFar:1e9};
  if(PHOTO_MODE||!IS_TOUCH)return base;
  var weak=HW.cap<=2||HW.gpuClass==='fraca'||HW.gpuClass==='software'||
    (HW.mem!==null&&HW.mem<=3)||(HW.cores>0&&HW.cores<=4);
  var strong=!weak&&HW.cap>=4&&HW.gpuClass==='forte'&&(HW.mem===null||HW.mem>=6);
  if(weak)return{tier:'fraco',mobile:true,weak:true,mid:false,strong:false,
    maxLong:520,maxShort:300,maxPixels:150000,textureScale:0.5,aniso:1,
    grass:2400,grassPlanes:2,detail:0.32,lod:0.55,shadow:0,bloom:0,env:0,
    clouds:6,cloudPuffs:4,fx:90,hud:0.5,fogFar:820};
  if(strong)return{tier:'forte',mobile:true,weak:false,mid:false,strong:true,
    maxLong:960,maxShort:540,maxPixels:500000,textureScale:1,aniso:4,
    grass:9000,grassPlanes:3,detail:0.8,lod:0.85,shadow:512,bloom:0.35,env:0.4,
    clouds:12,cloudPuffs:7,fx:150,hud:0.25,fogFar:1200};
  return{tier:'médio',mobile:true,weak:false,mid:true,strong:false,
    maxLong:680,maxShort:390,maxPixels:240000,textureScale:0.5,aniso:2,
    grass:5200,grassPlanes:3,detail:0.55,lod:0.7,shadow:0,bloom:0,env:0,
    clouds:10,cloudPuffs:6,fx:130,hud:0.38,fogFar:980};
})();
if(PERF.mobile){
  document.body.classList.add('mobile-'+PERF.tier);
  /* teto do celular: fraco/médio nunca sobem pra nível com sombra+bloom;
     forte para no ALTO com sombra 512. Começa um nível abaixo, com folga. */
  HW.cap=Math.min(HW.cap,PERF.strong?3:2);
  HW.start=Math.min(HW.start,PERF.weak?1:(PERF.mid?1:2));
  if(PERF.weak||PERF.mid)SETTINGS.allDetailed=false; /* NPC simples; o seu detalha ao entrar */
}
var qMax=HW.cap;
var qIndex=HW.start;
/* MODO FOTO: o detector rodou igualzinho (HW guarda a leitura real do
   aparelho), mas o teto e o nível são forçados pro ULTRA aqui — antes do
   renderer, das texturas e do mundo nascerem. Sem isso o print sairia com
   a grama/textura/bloom do aparelho fraco, que é justamente o que o
   diretor não quer ver. */
if(PHOTO_MODE){qMax=QUALITY.length-1;qIndex=qMax;}
function quality(){return QUALITY[qIndex];}
/* pixel ratio efetivo. Jogo normal: o do nível, nunca acima do DPR da tela.
   Modo foto: supersampling pra print — mira 2560px no lado maior (ou o DPR
   cheio do celular, se maior), com teto de ~4,5 MP pra não estourar a
   memória de GPU de aparelho fraco. Mas começa em 1x e SOBE até a mira só
   se o aparelho renderizar rápido: aparelho fraco não pode travar minutos
   num quadro só (nem o botão de baixar responderia) — ele fica na maior
   resolução que aguenta, e a plaquinha mostra a resolução real do PNG. */
var photoPRTarget=0,photoPRCurrent=0,photoPRCooldown=0;
var dynSteps=[1,0.84,0.70,0.58],dynStep=0; /* degraus extras de pixelação (só mobile) */
function effectiveFogFar(){return Math.min(quality().fogFar,PERF.fogFar);}
function effPR(){
  var dpr=window.devicePixelRatio||1;
  /* otimização do diretor ao entrar no carro: durante a ação (tela
     escurecendo) o jogo cai pra 320p — buffer com 320px de altura —
     e volta pra qualidade do monitor quando sai do preto */
  if(!PHOTO_MODE&&typeof carEnterFx!=='undefined'&&carEnterFx&&carEnterFx.active){
    var s0=appSize();
    return clamp(320/Math.max(1,s0.h),0.05,1);
  }
  if(!PHOTO_MODE){
    var basePR=Math.min(dpr,quality().pr);
    if(!PERF.mobile)return basePR;
    var ms=appSize(),longE=Math.max(ms.w,ms.h),shortE=Math.min(ms.w,ms.h);
    var capPR=Math.min(PERF.maxLong/longE,PERF.maxShort/shortE,
      Math.sqrt(PERF.maxPixels/Math.max(1,ms.w*ms.h)));
    return Math.max(0.16,Math.min(basePR,capPR)*dynSteps[dynStep]);
  }
  var s=appSize(),longEdge=Math.max(s.w,s.h);
  var pr=Math.max(dpr,2560/longEdge);
  pr=Math.min(pr,Math.sqrt(4500000/Math.max(1,s.w*s.h)));
  photoPRTarget=clamp(pr,1,3);
  if(!photoPRCurrent)photoPRCurrent=Math.min(photoPRTarget,1);
  if(photoPRCurrent>photoPRTarget)photoPRCurrent=photoPRTarget;
  return photoPRCurrent;
}
function hwNoteText(){
  var bits=[];
  if(HW.gpu)bits.push(HW.gpu.replace(/ANGLE \(|\)$/g,'').slice(0,64));
  if(HW.cores)bits.push(HW.cores+' núcleos');
  bits.push(HW.mem!==null?('RAM ~'+HW.mem+'GB'):'RAM não informada');
  var folga=qIndex<qMax?' — um nível abaixo do teto, pra rodar com folga':' — já no nível mais leve que o aparelho pede';
  if(PHOTO_MODE)return 'Detector de hardware: '+bits.join(' • ')+'<br>📸 <b>MODO FOTO: ULTRA forçado</b> só pro print (o detector daria teto '+QUALITY[HW.cap].name+' neste aparelho). No jogo normal ele volta a mandar.';
  var mob=PERF.mobile?(' Celular <b>'+PERF.tier+'</b>: resolução interna pixelada (máx. '+PERF.maxLong+'px no lado maior), textura menor, menos grama/props'+(PERF.shadow?'':', sem sombra de mapa nem bloom')+' e câmera no dedo também na vertical.'):'';
  return 'Detector de hardware: '+bits.join(' • ')+'<br>Modo <b>'+quality().name+'</b> (teto do aparelho: '+QUALITY[qMax].name+')'+folga+'. Se ajusta sozinho pelo FPS.'+mob+' HDR '+(hdrEnabled?'<b>ligado</b> (exposição automática)':'desligado')+'.';
}
function refreshHwNote(){var el=$('hwNote');if(el)el.innerHTML=hwNoteText();}
var renderer=new THREE.WebGLRenderer({canvas:canvas,
  antialias:PERF.mobile?PERF.strong:qIndex>=3,
  alpha:false,stencil:false,depth:true,
  powerPreference:(PERF.weak||PERF.mid||qIndex<=1)?'low-power':'high-performance',
  preserveDrawingBuffer:PHOTO_MODE});
renderer.setPixelRatio(effPR());
var bootSize=syncAppSize();
renderer.setSize(bootSize.w,bootSize.h);
/* aparelho fraco pode perder o contexto WebGL ao entrar (memória/tela
   cheia): sem preventDefault o canvas morre e parece que o jogo "saiu".
   Com ele, o navegador restaura o contexto e o jogo continua de onde estava. */
canvas.addEventListener('webglcontextlost',function(e){
  e.preventDefault();
  fsHint('O gráfico deu uma engasgada e está <b>voltando</b> — fica aí, sócio, não precisa sair.');
});
canvas.addEventListener('webglcontextrestored',function(){
  fsHint('');
  var s=syncAppSize();
  renderer.setPixelRatio(effPR());
  renderer.setSize(s.w,s.h);
  if(typeof applyQuality==='function')applyQuality();
  updateOrientationGate();
});
renderer.shadowMap.enabled=quality().shadow>0&&PERF.shadow>0;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
/* ============ HDR (pedido do diretor) ============
   Faixa dinâmica de verdade: luz calculada acima de 1.0 (disco do sol,
   neon, reflexo) entra num buffer half-float nos aparelhos com bloom e
   o ACES rola os destaques sem estourar pra branco chapado. Por cima,
   EXPOSIÇÃO AUTOMÁTICA igual ao olho: encarar o pôr do sol ou um
   letreiro fecha a exposição; sombra, lado escuro da cidade e interior
   da mansão abrem. Calibragem do diretor (v23): base mais baixa pra
   não ficar brilhante demais, faixa de adaptação estreita e transição
   MUITO lenta e suave — a medição passa por dois filtros em cascata e
   a exposição tem velocidade máxima limitada, então nunca salta de um
   quadro pro outro, nem virando a câmera de repente. Aparelho fraco
   sem bloom também ganha a adaptação (ela é só exposição, custo zero).
   Botão no menu liga/desliga; desligado desliza de volta pra fixa. */
var HDR_BASE=0.90,HDR_MIN=0.60,HDR_MAX=1.10; /* MIN mais baixo: cena clara de verdade (lanterna/fachada/sol) fecha mais, sem escurecer o normal */
var hdrEnabled=(function(){
  if(PHOTO_MODE)return true; /* print sai com HDR sempre, sem ler a preferência */
  try{
    var saved=window.localStorage&&window.localStorage.getItem('gtneon6-hdr');
    if(saved==='0')return false;
  }catch(e){}
  return true;
})();
var hdrExposure=HDR_BASE,hdrTarget=HDR_BASE;
var hdrMeter=HDR_BASE; /* alvo já filtrado: 1º estágio da suavização */
var hdrInside=0;       /* interior da mansão entrando/saindo aos poucos, sem degrau */
var hdrFlash=0,hdrFacade=0; /* lanterna na cara / fachada acesa no quadro, suavizados */
renderer.toneMappingExposure=HDR_BASE;
if('outputColorSpace' in renderer)renderer.outputColorSpace=THREE.SRGBColorSpace;

var scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xdd84a8,150,effectiveFogFar()); /* neblina rosada: profundidade entre cidade e montanhas */
var camera=new THREE.PerspectiveCamera(58,bootSize.w/bootSize.h,0.5,PERF.weak?1250:(PERF.mid?1500:2200));
var MAX_ANISO=Math.min(PERF.mobile?PERF.aniso:(qIndex<=1?2:(qIndex<=3?4:8)),renderer.capabilities.getMaxAnisotropy?renderer.capabilities.getMaxAnisotropy():4);

/* sky dome with sunset gradient */
var skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uTime:{value:0},uDay:{value:0},uSunset:{value:1},uNight:{value:0},
    uSunDir:{value:new THREE.Vector3(0.88,0.115,-0.38).normalize()},
    uMoonDir:{value:new THREE.Vector3(-0.55,0.62,0.45).normalize()},
    uSunVis:{value:1},uMoonVis:{value:0}},
  vertexShader:'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vP; uniform float uTime; uniform float uDay; uniform float uSunset; uniform float uNight;'+
    'uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform float uSunVis; uniform float uMoonVis;'+
    'float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}'+
    'vec3 grad(vec3 zen,vec3 upper,vec3 mid,vec3 low,vec3 hor,float h){'+
    'return h>0.55?mix(upper,zen,smoothstep(0.55,1.0,h)):'+
    '(h>0.24?mix(mid,upper,smoothstep(0.24,0.55,h)):'+
    '(h>0.07?mix(low,mid,smoothstep(0.07,0.24,h)):mix(hor,low,smoothstep(-0.08,0.07,h))));}'+
    'void main(){vec3 dir=normalize(vP); float h=dir.y;'+
    'vec3 cDay=grad(vec3(0.10,0.34,0.82),vec3(0.24,0.54,0.94),vec3(0.52,0.76,0.97),vec3(0.80,0.90,0.98),vec3(0.96,0.96,0.90),h);'+
    'vec3 cSet=grad(vec3(0.055,0.045,0.30),vec3(0.30,0.13,0.55),vec3(0.86,0.26,0.52),vec3(1.0,0.47,0.24),vec3(1.0,0.72,0.40),h);'+
    'vec3 cNight=grad(vec3(0.006,0.010,0.045),vec3(0.016,0.028,0.105),vec3(0.045,0.05,0.16),vec3(0.10,0.065,0.19),vec3(0.20,0.11,0.24),h);'+
    'vec3 c=cDay*uDay+cSet*uSunset+cNight*uNight;'+
    'float sd=max(dot(dir,normalize(uSunDir)),0.0);'+
    'c+=vec3(1.0,0.42,0.16)*pow(sd,10.0)*(0.50*uSunset+0.10*uDay)*uSunVis;'+   /* halo largo */
    'c+=vec3(1.0,0.55,0.22)*pow(sd,90.0)*(0.60*uSunset+0.22*uDay)*uSunVis;'+   /* halo interno */
    'c+=vec3(1.35,0.95,0.55)*smoothstep(0.9993,0.99975,sd)*2.4*uSunVis;'+      /* disco do sol: destaque HDR */
    'float belt=pow(1.0-abs(h-0.015),18.0);'+
    'c+=vec3(1.0,0.55,0.30)*belt*0.30*uSunset;'+                                /* faixa do horizonte */
    'c+=vec3(1.0,0.45,0.55)*belt*0.16*uNight;'+                                /* neon da cidade à noite */
    'float haze=pow(1.0-max(h,0.0),5.0);'+
    'c=mix(c,vec3(0.98,0.56,0.42),haze*0.30*uSunset);'+
    'c=mix(c,vec3(0.75,0.85,0.95),haze*0.22*uDay);'+
    'c=mix(c,vec3(0.10,0.07,0.18),haze*0.35*uNight);'+
    'float md=max(dot(dir,normalize(uMoonDir)),0.0);'+
    'c+=vec3(0.75,0.82,1.0)*pow(md,60.0)*0.20*uMoonVis;'+                       /* halo da lua */
    'c+=vec3(1.15,1.18,1.25)*smoothstep(0.99955,0.99985,md)*1.5*uMoonVis;'+    /* disco da lua */
    'vec3 cell=floor(dir*220.0); float star=step(0.9985,hash(cell))*smoothstep(0.10,0.55,h);'+
    'c+=vec3(0.85,0.9,1.0)*star*(0.10*uSunset+uNight)*(0.55+0.45*sin(uTime*2.0+hash(cell+7.0)*40.0));'+ /* estrelas */
    'c+=(hash(dir*913.7)-0.5)*0.012;'+                                          /* dither anti-banding */
    'gl_FragColor=vec4(c,1.0);}'});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500,PERF.weak?16:24,PERF.weak?10:16),skyMat));

/* sun + glow sprite */
function glowTexture(inner,outer){
  var cv=document.createElement('canvas');cv.width=cv.height=PERF.mobile&&!PERF.strong?64:128;
  var g=cv.getContext('2d');g.scale(cv.width/128,cv.height/128);
  var gr=g.createRadialGradient(64,64,2,64,64,64);
  gr.addColorStop(0,inner);gr.addColorStop(0.35,outer);gr.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gr;g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
}
var sunTex=glowTexture('rgba(255,246,200,1)','rgba(255,140,60,0.55)');
var sun=new THREE.Sprite(new THREE.SpriteMaterial({map:sunTex,transparent:true,depthWrite:false,fog:false}));
sun.scale.set(460,460,1);sun.position.set(980,128,-423);sun.material.color.setRGB(1.5,1.15,0.8);scene.add(sun);
var sunCore=new THREE.Mesh(new THREE.CircleGeometry(40,40),new THREE.MeshBasicMaterial({fog:false}));
sunCore.material.color.setRGB(2.8,2.0,1.15); /* núcleo do sol em faixa HDR */
sunCore.position.set(1010,132,-435);sunCore.lookAt(0,40,0);scene.add(sunCore);
var moonTex=glowTexture('rgba(240,246,255,1)','rgba(150,175,255,0.4)');
var moon=new THREE.Sprite(new THREE.SpriteMaterial({map:moonTex,transparent:true,depthWrite:false,fog:false,opacity:0}));
moon.scale.set(190,190,1);moon.position.set(-620,700,500);scene.add(moon);
var moonCore=new THREE.Mesh(new THREE.CircleGeometry(26,32),new THREE.MeshBasicMaterial({fog:false,transparent:true,opacity:0}));
moonCore.material.color.setRGB(1.25,1.3,1.42);
moonCore.position.copy(moon.position);moonCore.lookAt(0,40,0);scene.add(moonCore);

/* nuvens volumétricas: aglomerados de puffs em camadas (topo quente, base sombreada) que derivam devagar */
function puffTexture(){
  var cv=document.createElement('canvas');cv.width=cv.height=PERF.mobile&&!PERF.strong?128:256;
  var g=cv.getContext('2d');g.scale(cv.width/256,cv.height/256);
  for(var i=0;i<46;i++){
    var x=128+rand(-72,72),y=140+rand(-42,42)-Math.abs(x-128)*0.18,r=rand(22,58);
    var gr=g.createRadialGradient(x,y,1,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,0.20)');
    gr.addColorStop(0.55,'rgba(255,255,255,0.09)');
    gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,6.29);g.fill();
  }
  var t=new THREE.CanvasTexture(cv);return t;
}
var cloudGroup=new THREE.Group();scene.add(cloudGroup);
var cloudClusters=[];
(function buildClouds(){
  var texA=puffTexture(),texB=puffTexture();
  for(var c=0;c<PERF.clouds;c++){
    var cluster=new THREE.Group();
    var ang=rand(0,Math.PI*2),rad=rand(240,620);
    cluster.position.set(Math.cos(ang)*rad,rand(108,188),Math.sin(ang)*rad);
    var puffs=PERF.mobile?Math.max(3,PERF.cloudPuffs-Math.floor(rand(0,3))):7+Math.floor(rand(0,5));
    for(var i=0;i<puffs;i++){
      var fx=rand(-58,58),fy=rand(-10,16)-Math.abs(fx)*0.10,fz=rand(-30,30);
      var tint=fy>7?0xffe9f2:(fy>-3?0xffa8c8:0x9a6ab8);
      var sp=new THREE.Sprite(new THREE.SpriteMaterial({
        map:i%2?texA:texB,color:tint,transparent:true,depthWrite:false,fog:false,
        opacity:fy>7?rand(0.34,0.5):rand(0.22,0.38)}));
      sp.position.set(fx,fy,fz);
      var sc=rand(62,138);sp.scale.set(sc,sc*rand(0.42,0.58),1);
      cluster.add(sp);
    }
    cloudGroup.add(cluster);
    cloudClusters.push({group:cluster,speed:rand(1.1,2.6),baseY:cluster.position.y,phase:rand(0,6.28)});
  }
})();
/* lights */
var hemiLight=new THREE.HemisphereLight(0xffc4de,0x2a2660,0.68);scene.add(hemiLight);
var sunLight=new THREE.DirectionalLight(0xff9a4d,3.15);
sunLight.position.set(205,92,-88);
sunLight.castShadow=quality().shadow>0&&PERF.shadow>0;
sunLight.shadow.mapSize.set(Math.min(quality().shadow||512,PERF.shadow||512),Math.min(quality().shadow||512,PERF.shadow||512));
sunLight.shadow.camera.left=-84;sunLight.shadow.camera.right=84;
sunLight.shadow.camera.top=84;sunLight.shadow.camera.bottom=-84;
sunLight.shadow.camera.near=10;sunLight.shadow.camera.far=480;
sunLight.shadow.bias=-0.00025;sunLight.shadow.radius=3;if('normalBias' in sunLight.shadow)sunLight.shadow.normalBias=0.055;
scene.add(sunLight);scene.add(sunLight.target);
/* reflexo do por do sol em tudo que e fisico (pintura, vidro, agua, metal,
   asfalto): uma mini-cena do ceu de Neon Bay assada em PMREM uma vez so.
   Aparelho muito fraco (teto ULTRA LEVE) fica sem; o resto ganha reflexo. */
if(qMax>=2&&PERF.env>0&&THREE.PMREMGenerator){
  try{
    var envScene=new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(60,24,16),skyMat));
    var envSun=new THREE.Mesh(new THREE.SphereGeometry(5,16,12),new THREE.MeshBasicMaterial());
    envSun.material.color.setRGB(4.5,2.4,1.0);
    envSun.position.set(46,7,-20);envScene.add(envSun);
    var envGround=new THREE.Mesh(new THREE.CircleGeometry(58,24),new THREE.MeshBasicMaterial());
    envGround.material.color.setRGB(0.10,0.06,0.16);
    envGround.rotation.x=-Math.PI/2;envGround.position.y=-6;envScene.add(envGround);
    [[-34,3,-26,1.9,0.25,0.85],[30,2,34,0.15,1.1,1.5],[-38,4,18,1.5,0.7,0.2]].forEach(function(n){
      var strip=new THREE.Mesh(new THREE.BoxGeometry(16,2.2,1),new THREE.MeshBasicMaterial());
      strip.material.color.setRGB(n[3],n[4],n[5]);
      strip.position.set(n[0],n[1],n[2]);strip.lookAt(0,2,0);envScene.add(strip);
    });
    var pmrem=new THREE.PMREMGenerator(renderer);
    scene.environment=pmrem.fromScene(envScene,0.05).texture;
    scene.environmentIntensity=Math.min(quality().env,PERF.env);
    pmrem.dispose();
  }catch(e){if(window.console)console.warn('env',e);}
}
/* bloom de neon sobre buffer HDR (só aparelho com teto ALTO pra cima;
   liga/desliga pelo FPS). O alvo é half-float EXPLÍCITO: a cena inteira
   é desenhada em faixa alta (sol e neon acima de 1.0) e só o OutputPass
   aplica ACES + sRGB no fim — é isso que segura o detalhe no destaque.
   samples = MSAA dentro do buffer (o antialias do canvas não vale aqui,
   então sem isso o caminho do bloom serrilhava). */
if(qMax>=3&&PERF.bloom>0&&THREE.EffectComposer&&THREE.UnrealBloomPass&&THREE.OutputPass){
  try{
    var hdrRT=new THREE.WebGLRenderTarget(bootSize.w,bootSize.h,{
      type:THREE.HalfFloatType,
      samples:(renderer.capabilities.isWebGL2?(qMax>=4?4:2):0)
    });
    composer=new THREE.EffectComposer(renderer,hdrRT);
    composer.setPixelRatio(effPR());
    composer.setSize(bootSize.w,bootSize.h);
    composer.addPass(new THREE.RenderPass(scene,camera));
    bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(bootSize.w,bootSize.h),Math.min(quality().bloom,PERF.bloom)*0.8,0.42,1.02);
    composer.addPass(bloomPass);
    composer.addPass(new THREE.OutputPass());
  }catch(e){composer=null;bloomPass=null;if(window.console)console.warn('bloom',e);}
}
/* fotometria do HDR: mede a cena pelo enquadramento (sol, céu, chão,
   letreiro de neon na frente, interior da mansão) e adapta a exposição
   bem devagar, igual ao olho. Todas as medidas são contínuas (nada de
   liga/desliga seco) e a exposição final passa por dois filtros em
   cascata com velocidade máxima limitada: mesmo virando a câmera de
   repente pro sol, o brilho desliza ao longo de segundos, sem salto.
   Sem ler pixel da GPU (isso travaria o quadro no celular). */
var hdrDirV=new THREE.Vector3();
var HDR_SUN_DIR=new THREE.Vector3(0.88,0.115,-0.38).normalize();
function updateHDR(dt){
  var dtc=clamp(dt||0,0,0.05); /* quadro travado não vira salto de brilho */
  if(!hdrEnabled){
    /* desligado: desliza de volta pra exposição fixa, sem corte seco */
    hdrTarget=HDR_BASE;
    var back=1-Math.exp(-0.5*dtc);
    hdrMeter+=(HDR_BASE-hdrMeter)*back;
    hdrExposure+=(HDR_BASE-hdrExposure)*back;
    renderer.toneMappingExposure=hdrExposure;
    return;
  }
  camera.getWorldDirection(hdrDirV);
  var sunDot=hdrDirV.dot(HDR_SUN_DIR);
  var sunAmt=Math.pow(clamp(sunDot,0,1),3.0);          /* só fecha encarando o sol de verdade */
  var awayAmt=clamp(-sunDot,0,1);                      /* lado escuro da cidade */
  var skyAmt=clamp(hdrDirV.y,0,1);                     /* céu claro no quadro */
  var groundAmt=clamp(-hdrDirV.y,0,1);                 /* chão/sombra no quadro */
  /* letreiro de neon perto e na frente fecha um pouco (o mais forte manda);
     entrada/saída do quadro e distância são curvas suaves, sem degrau */
  var neonAmt=0,cp=camera.position;
  for(var i=0;i<neonSignPts.length;i++){
    var sp=neonSignPts[i],dx=sp.x-cp.x,dy=sp.y-cp.y,dz=sp.z-cp.z;
    var d2=dx*dx+dy*dy+dz*dz;
    if(d2>3600||d2<0.25)continue;                       /* só até 60m */
    var d=Math.sqrt(d2);
    var facing=(dx*hdrDirV.x+dy*hdrDirV.y+dz*hdrDirV.z)/d;
    var fs=clamp((facing-0.35)/0.5,0,1);fs=fs*fs*(3-2*fs); /* smoothstep do enquadramento */
    var df=clamp(1-d/60,0,1);
    var a=fs*df*df;
    if(a>neonAmt)neonAmt=a;
  }
  /* interior da mansão: abre pra enxergar dentro sem estourar a janela;
     cruzar a porta vira rampa de ~2s, não um degrau */
  var insideGoal=0;
  if(typeof MANSION!=='undefined'&&typeof P!=='undefined'&&P&&P.started&&!P.inCar){
    if(Math.abs(P.x-MANSION.x)<MANSION.hw&&Math.abs(P.z-MANSION.z)<MANSION.hd)insideGoal=1;
  }
  if(PHOTO_MODE)hdrInside=insideGoal;
  else hdrInside+=(insideGoal-hdrInside)*(1-Math.exp(-0.7*dtc));
  /* reconhecimento de cena (prints do diretor: janela/lanterna/carro
     estourando): além do sol e do neon, a fotometria enxerga fachada
     acesa preenchendo o quadro e a lanterna do xerife na cara dos dois,
     e fecha a exposição pra segurar esses destaques. Tudo suavizado —
     a adaptação continua lenta, sem salto de brilho. */
  var facadeAmt=0;
  for(var fi=0;fi<facadePts.length;fi++){
    var fp=facadePts[fi],fdx=fp.x-cp.x,fdy=fp.y-cp.y,fdz=fp.z-cp.z;
    var fd2=fdx*fdx+fdy*fdy+fdz*fdz;
    if(fd2>8100||fd2<1)continue;                        /* só até 90m */
    var fd=Math.sqrt(fd2);
    var ff=(fdx*hdrDirV.x+fdy*hdrDirV.y+fdz*hdrDirV.z)/fd;
    var ffs=clamp((ff-0.25)/0.55,0,1);ffs=ffs*ffs*(3-2*ffs);
    var fdf=clamp(1-fd/90,0,1);
    var fa=ffs*fdf*clamp(fp.h/40,0.3,1);                /* torre alta = mais janela acesa no quadro */
    if(fa>facadeAmt)facadeAmt=fa;
  }
  hdrFacade+=(facadeAmt-hdrFacade)*(1-Math.exp(-1.1*dtc));
  var flashGoal=(typeof CUT!=='undefined'&&CUT&&CUT.active&&CUT.flashSpot&&CUT.flashSpot.intensity>0)?1:0;
  hdrFlash+=(flashGoal-hdrFlash)*(1-Math.exp(-1.2*dtc));
  var sunGlowAmt=Math.pow(clamp(sunDot,0,1),1.5);       /* halo do pôr do sol no quadro, mesmo sem encarar o disco */
  var f=1
    -0.30*sunAmt        /* sol no quadro: fecha pra segurar o céu */
    -0.08*sunGlowAmt    /* halo claro na frente: fecha um pouco */
    -0.12*neonAmt       /* neon encarado: fecha pra não estourar o letreiro */
    -0.09*hdrFacade     /* fachada de janela acesa: fecha pra janela não virar branco */
    -0.14*hdrFlash      /* lanterna na cara: fecha pra cara não apagar */
    -0.06*skyAmt        /* muito céu: fecha um tico */
    +0.07*awayAmt       /* de costas pro sol: abre pro lado escuro */
    +0.07*groundAmt     /* olhando pra sombra/chão: abre */
    +0.16*hdrInside;    /* interior: abre mais */
  hdrTarget=clamp(HDR_BASE*f,HDR_MIN,HDR_MAX);
  if(PHOTO_MODE){hdrMeter=hdrTarget;hdrExposure=hdrTarget;} /* print: exposição já assentada */
  else{
    /* 1º filtro: a medição em si desliza (mata qualquer degrau do alvo) */
    hdrMeter+=(hdrTarget-hdrMeter)*(1-Math.exp(-1.4*dtc));
    /* 2º filtro: a exposição persegue a medição bem devagar — fecha um
       pouco menos devagar que abre, os dois na casa dos segundos */
    var rate=hdrMeter<hdrExposure?0.55:0.38;
    var step=(hdrMeter-hdrExposure)*(1-Math.exp(-rate*dtc));
    /* teto de velocidade: garante que nenhum quadro muda o brilho de
       forma perceptível, aconteça o que acontecer com a câmera */
    var maxStep=0.07*dtc;
    hdrExposure+=clamp(step,-maxStep,maxStep);
  }
  renderer.toneMappingExposure=hdrExposure;
}
function refreshHdrBtn(){
  var el=$('hdrBtn');if(!el)return;
  el.textContent='HDR — EXPOSIÇÃO AUTOMÁTICA: '+(hdrEnabled?'LIGADO':'DESLIGADO');
}
function applyQuality(){
  var q=quality();
  renderer.setPixelRatio(effPR());
  var qs=syncAppSize();renderer.setSize(qs.w,qs.h);
  var wantShadow=q.shadow>0&&PERF.shadow>0;
  if(renderer.shadowMap.enabled!==wantShadow){
    renderer.shadowMap.enabled=wantShadow;
    scene.traverse(function(o){if(o.material)o.material.needsUpdate=true;});
  }
  sunLight.castShadow=wantShadow;
  if(scene.fog){scene.fog.far=effectiveFogFar();scene.fog.near=Math.round(effectiveFogFar()*0.13);}
  if('environmentIntensity' in scene)scene.environmentIntensity=Math.min(q.env,PERF.env);
  if(composer&&bloomPass){
    bloomPass.enabled=SETTINGS.blur&&q.bloom>0&&PERF.bloom>0;bloomPass.strength=Math.min(q.bloom,PERF.bloom)*0.8;
    composer.setPixelRatio(effPR());
    composer.setSize(qs.w,qs.h);
  }
  blobMats.forEach(function(b){b.mat.opacity=b.base*(wantShadow?0.5:1);});
  if(typeof cloudClusters!=='undefined')cloudClusters.forEach(function(cl,i){cl.group.visible=(i/cloudClusters.length)<q.clouds;});
  var shadowSize=Math.min(q.shadow,PERF.shadow);
  if(wantShadow&&sunLight.shadow.mapSize.x!==shadowSize){
    sunLight.shadow.mapSize.set(shadowSize,shadowSize);
    if(sunLight.shadow.map){sunLight.shadow.map.dispose();sunLight.shadow.map=null;}
  }
  refreshHwNote();
}
applyQuality(); /* aplica o nível detectado (nuvens/fog/leitura no menu) já na abertura */
/* bateria fraca fora da tomada: derruba o teto pra não fritar o aparelho */
try{
  if(!PHOTO_MODE&&navigator.getBattery)navigator.getBattery().then(function(b){
    function checkBatt(){
      if(!b.charging&&b.level<=0.2&&qMax>0){
        qMax--;HW.cap=qMax;
        if(qIndex>qMax){qIndex=qMax;applyQuality();}else refreshHwNote();
      }
    }
    checkBatt();b.addEventListener('levelchange',checkBatt);b.addEventListener('chargingchange',checkBatt);
  }).catch(function(){});
}catch(e){}
/* FPS real manda depois da estimativa: cai rápido (2 níveis se engasgar feio),
   sobe devagar e só com folga sustentada — e nunca acima do teto detectado. */
var fpsFrames=0,fpsWindowStart=0,goodWindows=0,perfBornAt=performance.now(),qCooldownUntil=0;
function monitorPerformance(now){
  if(PHOTO_MODE)return; /* foto é cena parada: FPS baixo não derruba o ULTRA do print */
  if(SETTINGS.gfx!=='auto')return; /* gráfico manual no menu ESC: o FPS não mexe */
  if(document.hidden||portraitBlocked||now-perfBornAt<3000){fpsFrames=0;fpsWindowStart=now;return;}
  if(!fpsWindowStart)fpsWindowStart=now;
  fpsFrames++;
  if(now-fpsWindowStart<1600)return;
  var fps=fpsFrames*1000/(now-fpsWindowStart);
  fpsFrames=0;fpsWindowStart=now;
  if(now<qCooldownUntil)return;
  if(fps<45&&(qIndex>0||(PERF.mobile&&dynStep<dynSteps.length-1))){
    /* engasgou feio no celular: pixela mais um degrau JUNTO com a queda de
       nível — resolução interna é o que mais alivia GPU/RAM fraca */
    if(PERF.mobile&&fps<34&&dynStep<dynSteps.length-1)dynStep++;
    else if(qIndex===0&&PERF.mobile&&dynStep<dynSteps.length-1)dynStep++;
    qIndex=Math.max(0,qIndex-(fps<26?2:1));goodWindows=0;
    qCooldownUntil=now+1600;applyQuality();
  }else if(fps>57&&(qIndex<qMax||dynStep>0)){
    goodWindows++;
    if(goodWindows>=3){
      if(dynStep>0)dynStep--;else qIndex++;
      goodWindows=0;qCooldownUntil=now+3200;applyQuality();
    }
  }else goodWindows=0;
}
var fill=new THREE.DirectionalLight(0x7d9bff,0.5);fill.position.set(-140,110,160);
var rim=new THREE.DirectionalLight(0xff5aa5,0.38);rim.position.set(-180,55,-150);
if(!PERF.weak){scene.add(fill);scene.add(rim);} /* fraco: 2 luzes a menos em todo material */
var ambLight=new THREE.AmbientLight(0x6a5296,0.15);scene.add(ambLight);
