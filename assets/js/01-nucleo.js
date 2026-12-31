/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 01 de 19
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
/* TV/aparelho fraco (diretor 23/12): TV não é celular (sem toque, tela
   grande) e caía no perfil PC ultra — era o "carregando pra sempre" na
   sala. Agora TV e aparelho fraco ganham o MESMO teto mediano legível
   do celular (960×540 interno, densidade/LOD/sombra do degrau, ultra só
   manual com aviso), sem virar interface de toque e sem pixelar. */
var IS_TV=false;
try{IS_TV=/smarttv|smart-tv|tizen|webos|web0s|netcast|hbbtv|android tv|googletv|google tv|bravia|viera|nettv|appletv|apple tv|fire tv|roku|crkey|chromecast|vidaa/i.test(navigator.userAgent||'');}catch(e){}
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
    /* retângulo de OUTRA orientação/tamanho (girar o celular): o
       IntersectionObserver só avisa quando a FRAÇÃO visível muda — se o
       iframe estava 100% visível em pé e continua 100% deitado, ele não
       avisa e o rect velho (estreito e alto) espremia o palco deitado
       numa janelinha. Rect que não cabe na janela atual é velho: ignora
       e usa a janela inteira até a medição nova chegar. */
    var vr=visibleRect,iw=window.innerWidth,ih=window.innerHeight;
    if(vr.x>=-2&&vr.y>=-2&&vr.x+vr.w<=iw+2&&vr.y+vr.h<=ih+2){
      var x2=Math.max(x,vr.x),y2=Math.max(y,vr.y);
      var r=Math.min(x+w,vr.x+vr.w);
      var b=Math.min(y+h,vr.y+vr.h);
      if(r-x2>=120&&b-y2>=80){x=x2;y=y2;w=r-x2;h=b-y2;}
    }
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
var visProbeEl=null,visObserver=null,visSeenW=0,visSeenH=0;
(function watchVisibleRect(){
  var probe=$('visProbe');
  if(!probe||typeof IntersectionObserver==='undefined')return;
  visProbeEl=probe;
  var th=[];for(var i=0;i<=100;i++)th.push(i/100);
  try{
    visObserver=new IntersectionObserver(function(entries){
      var e=entries[entries.length-1];
      if(!e)return;
      var r=e.intersectionRect;
      if(r&&r.width>0&&r.height>0){
        visibleRect={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};
      }
      /* palco mudou de tamanho/lugar: renderer e câmera acompanham */
      if(typeof onViewportChange==='function')onViewportChange();
      else syncAppSize();
    },{threshold:th});
    visObserver.observe(probe);
  }catch(err){}
})();
/* Girar/redimensionar nem sempre dispara o IntersectionObserver (fração
   visível igual = sem aviso, rect velho). Quando a JANELA muda de tamanho,
   força uma medição nova re-observando a sonda: a entrada fresca chega no
   frame seguinte e o palco encaixa na área visível de verdade, deitado ou
   em pé. A guarda de tamanho evita loop com o próprio aviso do observer. */
function refreshVisibleRect(){
  if(!visObserver||!visProbeEl)return;
  var w=window.innerWidth,h=window.innerHeight;
  if(w===visSeenW&&h===visSeenH)return;
  visSeenW=w;visSeenH=h;
  try{visObserver.unobserve(visProbeEl);visObserver.observe(visProbeEl);}catch(e){}
}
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
var blobMats=[],composer=null,bloomPass=null,aoPass=null;
/* oclusão ambiental: SSAO de verdade no PC/aparelho com composer;
   no celular fraco vale o AO de contato assado (blob + base dos prédios),
   sem custo de pós-processamento — modo leve pixelado intacto. */
function aoFactor(){return (typeof SETTINGS!=='undefined'&&SETTINGS.ao===false)?0.35:1;}
/* SOMBRA DE CONTATO SEMPRE VISÍVEL (feedback do diretor 23/12: na print
   o carro parecia flutuar). O blob NÃO é enfeite do SSAO: é o que assenta
   carro/personagem/prop no chão. Por isso ele NÃO desaba quando o AO é
   desligado (antes caía pra 35% justamente sem SSAO/sombra de mapa) e
   fica MAIS forte sem mapa de sombra e sobre asfalto molhado escuro,
   onde o preto perdia contraste. Com mapa de sombra ele recua, mas
   continua presente embaixo do objeto (a sombra projetada é deslocada
   pelo sol; o contato é o que cola a roda/pé no chão). */
function contactShadowFactor(){
  var shadowOn=(typeof PERF!=='undefined'&&PERF.mobile)
    ?mobileStep().shadow>0
    :(typeof quality==='function'&&quality().shadow>0&&
      typeof PERF!=='undefined'&&PERF.shadow>0);
  var ao=(typeof SETTINGS!=='undefined'&&SETTINGS.ao===false)?0.85:1;
  var wet=(typeof WET!=='undefined'&&WET)?clamp(WET.level||0,0,1):0;
  return (shadowOn?0.74:1.22)*ao*(1+wet*0.38);
}
function refreshContactShadows(){
  var f=contactShadowFactor();
  blobMats.forEach(function(b){
    b.mat.opacity=clamp(b.base*f*(b.airK===undefined?1:b.airK),0,0.92);
  });
}
/* configurações do menu ESC (pedido do diretor): otimização de veículos
   (os outros simples, só o do jogador detalhado), blur/bloom, gráfico
   manual ou automático e trava de mouse. Ficam guardadas no aparelho. */
var SETTINGS=(function(){
  /* modo do diretor: TODOS os carros detalhados com interior, igual ao
     do jogador (ligado por padrão; desligar volta pra otimização antiga) */
  var s={allDetailed:true,blur:true,gfx:'auto',mouseLock:true,ao:true,resolution:'auto',
    weather:'auto',rain:'auto',fog:'auto',wetReflect:true,textureQuality:'normal',parallax:'auto',
    grassBend:'auto',leaves:'auto',rainFx:'auto',urbanLife:'auto',transitLife:'auto',emergencyLife:'auto',atmosphereLife:'auto',waterSkyLife:'auto',citySoundLife:'auto',placesLife:'auto',finalLife:'auto',mobileQuality:'auto',fpsTarget:'auto',deviceMode:'auto',detail:'auto',visualLife:'auto',motionBlur:'auto',volumLight:'auto',planarShop:'auto',gpuParticles:'auto',envDynamic:'auto',bloomFx:'auto',colorLook:'neon',depthField:'auto'}; /* fila visual 29/12 */ /* qualidade no celular: automatico MEDIANO adaptativo e o padrao; meta de FPS no recomendado (diretor 23/12) */ /* EXPERIMENTAIS (diretor 23/12): pesado nasce no automático seguro */ /* rodada 23/12: clima (06) + textura 4K opcional DESLIGADA (07) + parallax auto (08) */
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
      if(typeof d.ao==='boolean')s.ao=d.ao;
      if(d.resolution==='auto'||[480,720,1080,1440].indexOf(d.resolution)>=0)s.resolution=d.resolution;
      if(['auto','clear','cloudy','rain','storm','clearing'].indexOf(d.weather)>=0)s.weather=d.weather;
      if(['auto','on','off'].indexOf(d.rain)>=0)s.rain=d.rain;
      if(['auto','dense','low','off'].indexOf(d.fog)>=0)s.fog=d.fog;
      if(typeof d.wetReflect==='boolean')s.wetReflect=d.wetReflect;
      if(['normal','high','4k'].indexOf(d.textureQuality)>=0)s.textureQuality=d.textureQuality;
      if(['auto','on','low','off'].indexOf(d.parallax)>=0)s.parallax=d.parallax;
      if(['auto','on','low','off'].indexOf(d.grassBend)>=0)s.grassBend=d.grassBend;
      if(['auto','on','low','off'].indexOf(d.leaves)>=0)s.leaves=d.leaves;
      if(['auto','max','low','off'].indexOf(d.rainFx)>=0)s.rainFx=d.rainFx;
      if(['auto','max','off'].indexOf(d.urbanLife)>=0)s.urbanLife=d.urbanLife;
      if(['auto','max','off'].indexOf(d.transitLife)>=0)s.transitLife=d.transitLife;
      if(['auto','max','off'].indexOf(d.emergencyLife)>=0)s.emergencyLife=d.emergencyLife;
      if(['auto','max','off'].indexOf(d.atmosphereLife)>=0)s.atmosphereLife=d.atmosphereLife; /* itens 51-60 */
      if(['auto','max','off'].indexOf(d.waterSkyLife)>=0)s.waterSkyLife=d.waterSkyLife; /* itens 61-70 */
      if(['auto','max','off'].indexOf(d.citySoundLife)>=0)s.citySoundLife=d.citySoundLife; /* itens 71-80 */
      if(['auto','max','off'].indexOf(d.placesLife)>=0)s.placesLife=d.placesLife; /* itens 81-90 */
      if(['auto','max','off'].indexOf(d.finalLife)>=0)s.finalLife=d.finalLife; /* itens 91-100 */
      if(['auto','leve','mediano','alta','ultra'].indexOf(d.mobileQuality)>=0)s.mobileQuality=d.mobileQuality;
      if(d.fpsTarget==='auto'||d.fpsTarget==='free'||d.fpsTarget===30||d.fpsTarget===60)s.fpsTarget=d.fpsTarget;
      if(['auto','pc','mobile'].indexOf(d.deviceMode)>=0)s.deviceMode=d.deviceMode;
      if(['auto','baixo','medio','alto','ultra'].indexOf(d.detail)>=0)s.detail=d.detail;
      ['visualLife','motionBlur','volumLight','planarShop','gpuParticles','envDynamic','bloomFx','depthField'].forEach(function(k){if(['auto','max','off'].indexOf(d[k])>=0)s[k]=d[k];});
      if(['neon','miami','noturno','cinema'].indexOf(d.colorLook)>=0)s.colorLook=d.colorLook;
    }
  }catch(e){}
  return s;
})();
function saveSettings(){
  if(PHOTO_MODE)return;
  try{window.localStorage.setItem('gtneon6-settings',JSON.stringify(SETTINGS));}catch(e){}
}
/* ============ QUALIDADE NO CELULAR — MEDIANO LEGÍVEL (diretor 23/12) ============
   O pixelado antigo (520px no lado maior) era INJOGÁVEL: não dava pra
   entender carro, pedestre e letreiro. Agora o padrão no celular é
   MEDIANO, moderado e legível, com piso de legibilidade — nem fundo
   pixelado, nem ultra igual ao PC. São 5 degraus vivos:
     0 LEVE     640×360  textura 50%  densidade 42%  sem sombra de mapa
     1 MEDIANO− 800×450  textura 70%  densidade 62%  sem sombra de mapa
     2 MEDIANO  960×540  textura 85%  densidade 80%  sombra 384  ← padrão
     3 ALTO     1152×648 textura 100% densidade 95%  sombra 512
     4 ULTRA    1280×720 textura 100% densidade 100% sombra 768 (opcional!)
   AUTOMÁTICO/RECOMENDADO (padrão, direção do diretor): FPS ESTÁVEL +
   visual intermediário bom — estabilidade de frame acima de pico de
   FPS, sem engasgo e sem oscilação de degrau, mantendo o piso legível.
   Nasce no degrau do perfil estudado do aparelho (ou MEDIANO) e o FPS
   real, em janela móvel de 1,5s, ajusta pra entregar a META escolhida
   (RECOMENDADO/30/60/LIVRE): sobe só com folga sustentada por vários
   segundos, desce se faltar, e depois de descer trava a subida por um
   tempo (histerese forte). Ultra NUNCA entra sozinho: só manual, com
   aviso de que pode travar — por conta e risco de quem ligou.
   LEVE/MEDIANO/ALTA/ULTRA manuais forçam o degrau mesmo se o detector
   achar o aparelho fraco, e a escolha persiste.
   ESTUDO DO APARELHO: nos primeiros segundos de gameplay mede FPS,
   tempo de frame (p95) e sinais de memória, guarda o perfil daquele
   aparelho (localStorage) e nas próximas vezes já começa no degrau
   certo; recalibra de leve se o FPS mudar muito.
   PC não passa por aqui: ultra por padrão, detector intacto. */
var MOBILE_STEPS=[
  {name:'LEVE',    maxLong:640, maxShort:360,maxPixels:230400,tex:0.50,density:0.42,lod:0.55,shadow:0,  fogFar:820, aniso:1,env:0,   peds:7, q:0},
  {name:'MEDIANO−',maxLong:800, maxShort:450,maxPixels:360000,tex:0.70,density:0.62,lod:0.72,shadow:0,  fogFar:980, aniso:2,env:0.18,peds:9, q:1},
  {name:'MEDIANO', maxLong:960, maxShort:540,maxPixels:518400,tex:0.85,density:0.80,lod:0.88,shadow:384,fogFar:1120,aniso:4,env:0.30,peds:11,q:2},
  {name:'ALTO',    maxLong:1152,maxShort:648,maxPixels:746496,tex:1.00,density:0.95,lod:1.00,shadow:512,fogFar:1260,aniso:4,env:0.42,peds:13,q:3},
  {name:'ULTRA',   maxLong:1280,maxShort:720,maxPixels:921600,tex:1.00,density:1.00,lod:1.08,shadow:768,fogFar:1400,aniso:8,env:0.55,peds:14,q:3}
];
var MOBILE_AUTO_MIN=1,MOBILE_AUTO_MAX=3; /* automático vive no mediano: nunca fundo, nunca ultra */
function mobileModeStep(mode){
  return mode==='leve'?0:(mode==='mediano'?2:(mode==='alta'?3:(mode==='ultra'?4:2))); /* auto nasce no mediano/perfil */
}
function mobileQualityLabel(mode){
  return mode==='leve'?'LEVE':(mode==='mediano'?'MEDIANO':(mode==='alta'?'ALTA':(mode==='ultra'?'ULTRA ⚠️':'AUTOMÁTICO')));
}
function fpsTargetLabel(t){
  return t===30?'30 FPS':(t===60?'60 FPS':(t==='free'?'LIVRE':'RECOMENDADO'));
}
var mobileStepIdx=mobileModeStep(SETTINGS.mobileQuality);
var mobileAutoCap=MOBILE_AUTO_MAX; /* bateria fraca abaixa o teto do automático */
var mobileAdapt={good:0,bad:0,lastChange:0,lockUpUntil:0,lastFps:0,evals:0};
function mobileStep(){return MOBILE_STEPS[clamp(mobileStepIdx,0,MOBILE_STEPS.length-1)];}
/* custo relativo de cada degrau (pixels + densidade + sombra): serve pra
   traduzir o FPS medido num degrau pro FPS estimado em outro — é assim
   que o estudo recomenda e que o aviso de "meta impossível" é calculado,
   sem fingir que entrega o que o aparelho não aguenta. */
var MOBILE_STEP_COST=[0.42,0.62,1.00,1.42,1.85];
function mobileEstFpsAtStep(estMediano,step){
  step=clamp(Math.round(step),0,4);
  return estMediano/MOBILE_STEP_COST[step];
}
function mobileEstFromMeasured(fps,step){
  step=clamp(Math.round(step),0,4);
  return Math.min(95,fps*MOBILE_STEP_COST[step]); /* FPS estimado no MEDIANO */
}
/* RECOMENDADO (puro): do FPS estimado no MEDIANO sai o ponto de FPS
   ESTÁVEL + visual intermediário bom, com margem de folga (não é o pico):
   prefere 60 no MEDIANO a 60 raspando no ALTO, e 30 no ALTO a 45
   oscilando — estabilidade acima de pico, piso legível sempre. */
function mobileRecommend(estMediano){
  var est=Math.max(5,estMediano||0);
  if(est>=78)return{fps:60,step:3,quality:'ALTA',est:est};       /* folga de sobra: 60 estável no alto */
  if(est>=58)return{fps:60,step:2,quality:'MEDIANO',est:est};    /* 60 estável no mediano */
  if(est>=44)return{fps:30,step:3,quality:'ALTA',est:est};       /* 30 cravado com visual alto */
  if(est>=33)return{fps:30,step:2,quality:'MEDIANO',est:est};    /* 30 estável no mediano */
  if(est>=24)return{fps:30,step:1,quality:'MEDIANO−',est:est};
  return{fps:30,step:0,quality:'LEVE',est:est};                  /* aparelho sofrendo: leve legível */
}
/* meta viável? (puro) Compara o FPS estimado no degrau escolhido com a
   meta: abaixo de 80% da meta é impossível naquele degrau — avisa e
   devolve o recomendado viável. LIVRE nunca é "impossível". */
function mobileAssessTarget(estMediano,target,step){
  var rec=mobileRecommend(estMediano);
  if(target==='free'||target==='auto')return{feasible:true,rec:rec,estAtStep:mobileEstFpsAtStep(estMediano,step)};
  var estAt=mobileEstFpsAtStep(estMediano,step);
  return{feasible:estAt>=target*0.80,rec:rec,estAtStep:estAt,target:target,step:step};
}
/* decisão adaptativa PURA (sem DOM/three): estado + FPS da janela móvel
   + meta (30/60/'free') → novo estado. Estabilidade acima de pico:
   sobe só com folga sustentada (várias avaliações + cooldown longo),
   desce se faltar pra meta, e depois de descer a subida fica travada
   por 20s (histerese) — nada de sobe-desce oscilando o visual. */
function mobileAdaptiveDecision(st,fps,now,autoCap,target){
  var step=st.step,good=st.good||0,bad=st.bad||0,lastChange=st.lastChange||0;
  var lockUpUntil=st.lockUpUntil||0;
  var cap=(typeof autoCap==='number')?autoCap:MOBILE_AUTO_MAX;
  var changed=false,reason='';
  var sinceChange=now-lastChange;
  var upAt,downAt,upNeed,downNeed;
  if(target===60){upAt=58.5;downAt=50;upNeed=8;downNeed=3;}        /* 60: só sobe colado no teto, desce abaixo de 50 */
  else if(target==='free'){upAt=52;downAt=20;upNeed=6;downNeed=2;} /* livre: qualidade manda, só emergência desce */
  else{upAt=44;downAt=26;upNeed=8;downNeed=3;}                     /* 30 (e recomendado): folga grande pra subir */
  if(fps>=upAt){
    good+=1;bad=0;
    if(step<cap&&good>=upNeed&&sinceChange>=9000&&now>=lockUpUntil){
      step++;good=0;changed=true;reason='fps-alto';lastChange=now;
    }
  }else if(fps<downAt){
    bad+=(fps<18?2:1);good=0;
    var floor=(fps<20)?0:MOBILE_AUTO_MIN; /* emergência só com FPS no chão */
    if(step>floor&&bad>=downNeed&&sinceChange>=4500){
      step--;bad=0;changed=true;reason='fps-baixo';lastChange=now;
      lockUpUntil=now+20000; /* desceu: não volta a subir por 20s */
    }
  }else{good=0;bad=0;} /* faixa do meio: fica onde está, sem oscilar */
  return{step:step,good:good,bad:bad,lastChange:lastChange,lockUpUntil:lockUpUntil,changed:changed,reason:reason};
}
/* densidade viva: meshes instanciados (grama, árvores, arbustos, flores,
   juncos, pedras, pinheiros, mata da expansão) registram a contagem
   cheia; o degrau mostra só a fração dele via mesh.count — subir de
   degrau faz a vegetação aparecer, descer alivia sem reconstruir nada.
   Colisor de árvore/pedra cortada pela densidade é ignorado na física
   (densityFrac), pra nada invisível barrar o jogador. */
var MOBILE_DENSITY=[];
function mobileDensityRegister(mesh){
  if(!mesh||!mesh.isInstancedMesh)return mesh;
  MOBILE_DENSITY.push({mesh:mesh,full:mesh.count});
  return mesh;
}
function mobileDensityFrac(){return (typeof PERF!=='undefined'&&PERF.mobile)?mobileStep().density:1;}
function applyMobileDensity(){
  if(typeof PERF==='undefined'||!PERF.mobile)return;
  var frac=mobileStep().density;
  for(var i=0;i<MOBILE_DENSITY.length;i++){
    var d=MOBILE_DENSITY[i];
    d.mesh.count=Math.max(0,Math.round(d.full*frac));
  }
  if(typeof peds!=='undefined'&&peds&&peds.length){
    var want=mobileStep().peds;
    peds.forEach(function(ped,pi){
      var off=pi>=want;
      ped.densityOff=off;
      if(off)ped.mesh.visible=false;
      else if(typeof lodTimer!=='undefined')lodTimer=0; /* LOD decide a volta */
    });
  }
  if(typeof lodTimer!=='undefined')lodTimer=0;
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
/* ============ ESTUDO DO APARELHO (diretor 23/12) ============
   O perfil estudado fica guardado NESTE aparelho: FPS estimado no
   MEDIANO, recomendado (FPS estável + visual bom) e degrau certo.
   Na próxima vez o AUTOMÁTICO já começa nesse degrau, sem recalibrar
   do zero; o estudo dos primeiros segundos só confirma/recalibra de
   leve se o FPS mudar muito. Assinatura = GPU+núcleos+RAM+tela: se
   trocar de aparelho/navegador, o perfil velho é ignorado. */
var DEVICE_PROFILE_KEY='gtneon6-device-profile';
function deviceSignature(){
  return [HW.gpu||'?',HW.cores||0,HW.mem===null?'?':HW.mem,
    Math.max(window.screen.width,window.screen.height),
    Math.min(window.screen.width,window.screen.height)].join('|');
}
/* teto mediano: celular, TV ou aparelho fraco (GPU software/fraca, pouca
   RAM/núcleos ou teto detectado baixo). PC forte (GTX 970 do diretor)
   não entra: cap>=3 e GPU de verdade seguem no perfil PC de sempre. */
var CAPPED_DEVICE=IS_TOUCH||IS_TV||HW.gpuClass==='software'||HW.gpuClass==='fraca'||
  (HW.mem!==null&&HW.mem<=2)||(HW.cores>0&&HW.cores<=2)||HW.cap<=2;
var DEVICE_KIND=IS_TOUCH?'celular':(IS_TV?'TV':'aparelho fraco');
function loadDeviceProfile(){
  if(PHOTO_MODE||!CAPPED_DEVICE)return null;
  try{
    var raw=window.localStorage&&window.localStorage.getItem(DEVICE_PROFILE_KEY);
    if(!raw)return null;
    var p=JSON.parse(raw);
    if(!p||p.v!==1||p.sig!==deviceSignature())return null;
    if(!(p.est>5&&p.est<120))return null;
    return p;
  }catch(e){return null;}
}
function saveDeviceProfile(p){
  if(PHOTO_MODE)return;
  try{window.localStorage.setItem(DEVICE_PROFILE_KEY,JSON.stringify(p));}catch(e){}
}
var deviceProfile=loadDeviceProfile();
/* estimativa inicial do FPS no MEDIANO: perfil estudado manda; sem ele,
   chute conservador pelo detector (o estudo corrige nos 1ºs segundos) */
var deviceEst=(function(){
  if(deviceProfile)return deviceProfile.est;
  if(HW.gpuClass==='software')return 16;
  if(HW.gpuClass==='fraca'||(HW.mem!==null&&HW.mem<=3))return 34;
  if(HW.gpuClass==='forte')return 66;
  return 46;
})();
var deviceStudied=!!deviceProfile; /* já estudado em sessão anterior */
function deviceRecommended(){return mobileRecommend(deviceEst);}
function effectiveFpsTarget(){
  if(SETTINGS.fpsTarget===30||SETTINGS.fpsTarget===60)return SETTINGS.fpsTarget;
  if(SETTINGS.fpsTarget==='free')return 'free';
  return deviceRecommended().fps; /* RECOMENDADO: FPS estável + visual bom */
}
if(CAPPED_DEVICE&&!PHOTO_MODE&&SETTINGS.mobileQuality==='auto'&&deviceProfile){
  /* começa no degrau certo do aparelho, sem recalibrar do zero */
  mobileStepIdx=clamp(Math.round(deviceProfile.step),0,MOBILE_AUTO_MAX);
}
/* ============ PERFIL MOBILE (diretor: celular fraco tem que rodar) ============
   O detector classifica o celular em fraco / médio / forte e o perfil manda
   nos tetos de construção do mundo; o DEGRAU vivo (mediano legível por
   padrão, HUD/minimapa sempre nítidos em resolução cheia, separados do
   3D) recorta resolução/densidade/LOD/sombra depois. PC: PERF neutro. */
var PERF=(function(){
  var base={tier:'pc',mobile:false,weak:false,mid:false,strong:false,
    maxLong:1e9,maxShort:1e9,maxPixels:1e12,textureScale:1,aniso:8,
    grass:0,grassPlanes:3,detail:1,lod:1,shadow:1e9,bloom:1,env:1,
    clouds:17,cloudPuffs:11,fx:200,hud:0,fogFar:1e9};
  if(PHOTO_MODE||!CAPPED_DEVICE)return base;
  var weak=IS_TV||HW.cap<=2||HW.gpuClass==='fraca'||HW.gpuClass==='software'||
    (HW.mem!==null&&HW.mem<=3)||(HW.cores>0&&HW.cores<=4);
  var strong=!weak&&HW.cap>=4&&HW.gpuClass==='forte'&&(HW.mem===null||HW.mem>=6);
  /* tetos de construcao: o degrau vivo recorta resolucao/densidade depois.
     shadow 768 = teto do ULTRA manual; bloom so nasce se o ULTRA ja estiver
     escolhido ao abrir (composer custa memoria; automatico nao usa). */
  var ultraBoot=SETTINGS.mobileQuality==='ultra';
  if(weak)return{tier:'fraco',mobile:true,weak:true,mid:false,strong:false,
    maxLong:960,maxShort:540,maxPixels:518400,textureScale:0.85,aniso:4,
    grass:6800,grassPlanes:2,detail:0.60,lod:0.88,shadow:768,bloom:ultraBoot?0.40:0,env:0.55,
    clouds:8,cloudPuffs:5,fx:110,hud:0.38,fogFar:1120};
  if(strong)return{tier:'forte',mobile:true,weak:false,mid:false,strong:true,
    maxLong:960,maxShort:540,maxPixels:518400,textureScale:0.85,aniso:4,
    grass:11000,grassPlanes:3,detail:1,lod:0.88,shadow:768,bloom:0.35,env:0.55,
    clouds:12,cloudPuffs:7,fx:150,hud:0.25,fogFar:1120};
  return{tier:'médio',mobile:true,weak:false,mid:true,strong:false,
    maxLong:960,maxShort:540,maxPixels:518400,textureScale:0.85,aniso:4,
    grass:9000,grassPlanes:3,detail:0.80,lod:0.88,shadow:768,bloom:ultraBoot?0.40:0,env:0.55,
    clouds:10,cloudPuffs:6,fx:130,hud:0.32,fogFar:1120};
})();
if(PERF.mobile){
  document.body.classList.add('mobile-'+PERF.tier);
  document.body.classList.add('capped-device');
  if(IS_TV)document.body.classList.add('tv-device');
  /* o degrau manda: resolucao/textura/LOD/nevoa do degrau inicial
     (mediano no automatico) entram no PERF antes do mundo nascer */
  var bootStep=mobileStep();
  PERF.maxLong=bootStep.maxLong;PERF.maxShort=bootStep.maxShort;
  PERF.maxPixels=bootStep.maxPixels;PERF.textureScale=bootStep.tex;
  PERF.aniso=bootStep.aniso;PERF.lod=bootStep.lod;PERF.fogFar=bootStep.fogFar;
  HW.cap=3; /* nivel grafico acompanha o degrau (ALTO no maximo; ultra e degrau, nao nivel) */
  HW.start=bootStep.q;
  if(PERF.weak||PERF.mid)SETTINGS.allDetailed=false; /* NPC simples; o seu detalha ao entrar */
}
var qMax=HW.cap;
var qIndex=HW.start;
/* aplica um degrau do celular de verdade: resolução interna, textura
   (redesenha no tamanho do degrau), densidade, LOD, sombra, névoa e
   reflexo do ambiente. Manual força; automático só chama daqui pelo
   FPS. PC: não faz nada. */
function applyMobileStep(idx,why){
  if(!PERF.mobile||PHOTO_MODE)return false;
  idx=clamp(Math.round(idx),0,MOBILE_STEPS.length-1);
  var prevTex=mobileStep().tex;
  mobileStepIdx=idx;
  var st=mobileStep();
  PERF.maxLong=st.maxLong;PERF.maxShort=st.maxShort;PERF.maxPixels=st.maxPixels;
  PERF.textureScale=st.tex;PERF.aniso=st.aniso;PERF.lod=st.lod;PERF.fogFar=st.fogFar;
  qIndex=st.q;
  document.body.classList.toggle('mq-leve',idx===0);
  document.body.classList.toggle('mq-mediano',idx>=1&&idx<=3);
  document.body.classList.toggle('mq-ultra',idx===4);
  applyMobileDensity();
  if(typeof applyQuality==='function')applyQuality();
  if(typeof parallaxApplySettings==='function')parallaxApplySettings(); /* efeito caro acompanha o degrau */
  if(Math.abs(st.tex-prevTex)>0.001&&typeof redrawProceduralTextures==='function'){
    /* textura no tamanho do degrau: redesenha depois de um respiro pra
       não travar o quadro da troca; a janela de FPS é zerada na troca */
    setTimeout(function(){try{redrawProceduralTextures();}catch(e){}},60);
  }
  if(typeof refreshMobileQualityUI==='function')refreshMobileQualityUI();
  return true;
}
/* texto do recomendado + aviso honesto de meta impossível neste aparelho */
function mobileRecText(){
  var rec=deviceRecommended();
  var base='⭐ Recomendado neste aparelho: '+rec.fps+' FPS estável · '+rec.quality+
    (deviceStudied?' (aparelho estudado)':' (estuda nos 1ºs segundos de jogo)');
  var target=effectiveFpsTarget();
  var step=(SETTINGS.mobileQuality==='auto')?mobileStepIdx:mobileModeStep(SETTINGS.mobileQuality);
  var a=mobileAssessTarget(deviceEst,target,step);
  if(!a.feasible){
    return base+'. ⚠️ '+target+' FPS em '+MOBILE_STEPS[step].name+
      ' não cabe aqui (estimado ~'+Math.round(a.estAtStep)+' FPS) — o viável é '+
      rec.fps+' FPS · '+rec.quality+'.';
  }
  return base+'.';
}
/* troca o modo (menu principal e ESC chamam esta mesma função: fica
   sincronizado e persiste). Manual força o degrau na hora, mesmo se o
   detector achar o aparelho fraco — por conta e risco do diretor. */
function setMobileQualityMode(mode,announce){
  if(['auto','leve','mediano','alta','ultra'].indexOf(mode)<0)mode='auto';
  SETTINGS.mobileQuality=mode;
  SETTINGS.gfx='auto'; /* o degrau do celular manda; gráfico manual antigo não briga */
  saveSettings();
  mobileAdapt={good:0,bad:0,lastChange:performance.now(),lockUpUntil:0,lastFps:mobileAdapt.lastFps||0,evals:0};
  if(PERF.mobile){
    var targetStep=(mode==='auto')?clamp(deviceRecommended().step,0,MOBILE_AUTO_MAX):mobileModeStep(mode);
    applyMobileStep(targetStep,'manual');
  }
  refreshMobileQualityUI();
  if(announce&&typeof toast==='function'){
    var rec=deviceRecommended();
    if(mode==='ultra')toast('⚠️ ULTRA NO '+DEVICE_KIND.toUpperCase()+' ATIVADO','Qualidade máxima forçada: pode pesar, derrubar o FPS ou TRAVAR o aparelho. Por sua conta e risco, diretor — o recomendado aqui é '+rec.fps+' FPS · '+rec.quality+'.',5600);
    else if(mode==='alta')toast('📱 QUALIDADE ('+DEVICE_KIND+'): ALTA','1152×648 interno, textura cheia — forçado mesmo se o detector achar fraco.',3600);
    else if(mode==='mediano')toast('📱 QUALIDADE ('+DEVICE_KIND+'): MEDIANO','960×540 interno, legível e moderado — forçado mesmo se o detector achar fraco.',3600);
    else if(mode==='leve')toast('📱 QUALIDADE ('+DEVICE_KIND+'): LEVE','640×360 interno, o mais leve — pra aparelho sofrendo.',3200);
    else toast('📱 QUALIDADE ('+DEVICE_KIND+'): AUTOMÁTICO','FPS estável + visual bom: recomendado '+rec.fps+' FPS · '+rec.quality+' neste aparelho, sem oscilar o degrau.',4400);
  }
  return mode;
}
/* meta de FPS (menu principal e ESC sincronizados, persiste): o
   automático ajusta o degrau pra entregar a meta — sobe com folga,
   desce se faltar, com histerese. Manual de qualidade continua forçando. */
function setFpsTarget(t,announce){
  if(!(t==='auto'||t==='free'||t===30||t===60))t='auto';
  SETTINGS.fpsTarget=t;
  saveSettings();
  mobileAdapt.good=0;mobileAdapt.bad=0;mobileAdapt.lastChange=performance.now();
  refreshMobileQualityUI();
  if(announce&&typeof toast==='function'){
    var rec=deviceRecommended();
    var eff=effectiveFpsTarget();
    var step=(SETTINGS.mobileQuality==='auto')?mobileStepIdx:mobileModeStep(SETTINGS.mobileQuality);
    var a=mobileAssessTarget(deviceEst,eff,step);
    if(!a.feasible){
      toast('⚠️ META DE '+eff+' FPS NÃO CABE AQUI','Em '+MOBILE_STEPS[step].name+' o estimado é ~'+Math.round(a.estAtStep)+
        ' FPS neste aparelho. Recomendado viável: '+rec.fps+' FPS estável · '+rec.quality+
        '. O automático desce o degrau pra tentar, sem fingir que entrega.',5600);
    }else if(t==='free'){
      toast('🎯 META DE FPS: LIVRE','Qualidade manda: o degrau sobe com folga e só desce em emergência (FPS no chão).',4000);
    }else if(t==='auto'){
      toast('🎯 META DE FPS: RECOMENDADO','FPS estável + visual bom neste aparelho: '+rec.fps+' FPS · '+rec.quality+'.',4200);
    }else{
      toast('🎯 META DE FPS: '+t,'O automático ajusta a qualidade pra segurar '+t+' FPS estável, sem oscilar o degrau.',4000);
    }
  }
  return t;
}
function refreshMobileQualityUI(){
  var mode=SETTINGS.mobileQuality;
  Array.prototype.forEach.call(document.querySelectorAll('.mqChip'),function(b){
    var on=b.getAttribute('data-mq')===mode;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',on?'true':'false');
  });
  Array.prototype.forEach.call(document.querySelectorAll('.fpsChip'),function(b){
    var v=b.getAttribute('data-fps');
    var cur=(SETTINGS.fpsTarget===30||SETTINGS.fpsTarget===60)?String(SETTINGS.fpsTarget):SETTINGS.fpsTarget;
    var on=v===cur;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',on?'true':'false');
  });
  var recTxt=mobileRecText();
  ['mqRec','mqRecEsc','mqRecExp'].forEach(function(id){
    var el=$(id);if(el)el.textContent=recTxt;
  });
  var mqLabel=document.querySelector('#mqBox .mqLabel');
  if(mqLabel)mqLabel.textContent=IS_TOUCH?'📱 CELULAR':(IS_TV?'📺 TV':'APARELHO');
  var warn=$('mqWarn');
  if(warn)warn.textContent=(mode==='ultra')
    ?'⚠️ ULTRA forçado: pode travar o celular. Por sua conta e risco.'
    :'Automático = FPS estável + visual bom. Ultra só se você quiser — pode travar.';
  var label=mobileQualityLabel(mode)+(PERF.mobile&&mode==='auto'?' · '+mobileStep().name:'');
  ['escMobileQuality','expMobileQuality'].forEach(function(id){
    var el=$(id);if(el){var v=el.querySelector('.val');if(v)v.textContent=label;}
  });
  var flabel=fpsTargetLabel(SETTINGS.fpsTarget)+
    (SETTINGS.fpsTarget==='auto'?' ('+deviceRecommended().fps+' FPS)':'');
  ['escFpsTarget','expFpsTarget'].forEach(function(id){
    var el=$(id);if(el){var v=el.querySelector('.val');if(v)v.textContent=flabel;}
  });
  var info=$('expMobileQualityInfo');
  if(info&&PERF.mobile){
    var st=mobileStep();
    info.textContent='Agora: degrau '+st.name+' · '+st.maxLong+'×'+st.maxShort+' interno · textura '+
      Math.round(st.tex*100)+'% · densidade '+Math.round(st.density*100)+'% · '+
      (st.shadow?('sombra '+st.shadow):'sem sombra de mapa')+
      (mobileAdapt.lastFps?(' · FPS medido ~'+Math.round(mobileAdapt.lastFps)):'')+
      ' · HUD/minimapa sempre nítidos';
  }
}
/* seletores do menu principal + ESC/Experimentais: mesma função, tudo
   sincronizado. No PC o bloco do menu fica escondido (CSS body.pc). */
(function wireMobileQualityUI(){
  Array.prototype.forEach.call(document.querySelectorAll('.mqChip'),function(b){
    b.addEventListener('click',function(e){e.stopPropagation();setMobileQualityMode(b.getAttribute('data-mq'),true);});
  });
  Array.prototype.forEach.call(document.querySelectorAll('.fpsChip'),function(b){
    b.addEventListener('click',function(e){
      e.stopPropagation();
      var v=b.getAttribute('data-fps');
      setFpsTarget(v==='30'?30:(v==='60'?60:v),true);
    });
  });
  var order=['auto','leve','mediano','alta','ultra'];
  ['escMobileQuality','expMobileQuality'].forEach(function(id){
    var el=$(id);if(!el)return;
    el.addEventListener('click',function(){
      setMobileQualityMode(order[(order.indexOf(SETTINGS.mobileQuality)+1)%order.length],true);
      if(typeof refreshEsc==='function')refreshEsc();
    });
  });
  var forder=['auto',30,60,'free'];
  ['escFpsTarget','expFpsTarget'].forEach(function(id){
    var el=$(id);if(!el)return;
    el.addEventListener('click',function(){
      setFpsTarget(forder[(forder.indexOf(SETTINGS.fpsTarget)+1)%forder.length],true);
      if(typeof refreshEsc==='function')refreshEsc();
    });
  });
  refreshMobileQualityUI();
})();
/* ===== MODO PC / MODO MOBILE (diretor 24/12) =====
   Automático = detector do aparelho (padrão). Escolha manual vence e
   fica guardada. PC: alta otimizada pra GTX 970 (textura ALTA, nunca
   4K sozinho — 4 GB de VRAM), vento/grama/folhas completos. Mobile:
   mediano legível + meta de FPS, vento simples/perto. Densidade do
   mundo já montado só muda ao reentrar — o resto aplica na hora. */
function deviceModeLabel(m){
  return m==='pc'?'MODO PC':(m==='mobile'?'MODO MOBILE':'AUTOMÁTICO ('+(PERF.mobile?'mobile':'PC')+')');
}
function refreshDeviceModeUI(){
  Array.prototype.forEach.call(document.querySelectorAll('.modeChip'),function(b){
    var on=b.getAttribute('data-mode')===SETTINGS.deviceMode;
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');
  });
  var rec=$('modeRec');
  if(rec)rec.textContent=SETTINGS.deviceMode==='pc'
    ?'PC: qualidade alta otimizada, textura ALTA (4K só manual no ESC), vento e grama completos.'
    :(SETTINGS.deviceMode==='mobile'
      ?'Mobile: mediano legível, meta de FPS, vento simples perto do player. Sem pixelado.'
      :'Automático: o jogo detecta o aparelho e escolhe sozinho.');
  var el=$('escDeviceMode');
  if(el){var v=el.querySelector('.val');if(v)v.textContent=deviceModeLabel(SETTINGS.deviceMode);}
}
function setDeviceMode(mode,announce){
  if(['auto','pc','mobile'].indexOf(mode)<0)mode='auto';
  SETTINGS.deviceMode=mode;
  if(mode==='pc'){
    if(SETTINGS.textureQuality==='normal')SETTINGS.textureQuality='high'; /* ALTA, nunca 4K sozinho */
    SETTINGS.grassBend='on';SETTINGS.leaves='on';SETTINGS.wetReflect=true;
    if(SETTINGS.parallax==='off')SETTINGS.parallax='auto';
    if(PERF.mobile&&typeof applyMobileStep==='function')applyMobileStep(4,'manual');
  }else if(mode==='mobile'){
    SETTINGS.mobileQuality='auto';SETTINGS.grassBend='auto';SETTINGS.leaves='auto';
    if(PERF.mobile&&typeof applyMobileStep==='function')
      applyMobileStep(clamp(deviceRecommended().step,0,MOBILE_AUTO_MAX),'manual');
  }
  saveSettings();
  if(typeof applyQuality==='function')applyQuality();
  refreshDeviceModeUI();refreshMobileQualityUI();
  if(announce&&typeof toast==='function')
    toast('🖥️ '+deviceModeLabel(mode)+(mode==='pc'&&PERF.mobile?' ⚠️':''),
      mode==='pc'?(PERF.mobile?'Forçado no celular: pode travar/esquentar — por sua conta e risco. Volta no MODO MOBILE se pesar.':'Alta otimizada + textura ALTA (4K só manual). Densidade vale ao reentrar.')
      :(mode==='mobile'?'Mediano legível + meta de FPS, sem pixelado.':'Detector do aparelho mandando.'),3600);
  return mode;
}
(function wireDeviceModeUI(){
  Array.prototype.forEach.call(document.querySelectorAll('.modeChip'),function(b){
    b.addEventListener('click',function(e){e.stopPropagation();setDeviceMode(b.getAttribute('data-mode'),true);});
  });
  var el=$('escDeviceMode');
  if(el)el.addEventListener('click',function(){
    var order=['auto','pc','mobile'];
    setDeviceMode(order[(order.indexOf(SETTINGS.deviceMode)+1)%order.length],true);
    if(typeof refreshEsc==='function')refreshEsc();
  });
  refreshDeviceModeUI();
})();
/* ===== DETALHAMENTO BAIXO/MÉDIO/ALTO/ULTRA (diretor 24/12) =====
   Mesma régua nos dois aparelhos, reaproveitando qualidade/meta FPS
   do mobile. AUTO: PC nasce ALTO otimizado, celular MÉDIO legível.
   ULTRA sempre avisa. BAIXO continua legível, HUD sempre nítido. */
function detailLabel(d){
  return d==='auto'?('AUTO ('+(PERF.mobile?'MÉDIO':'ALTO')+')'):d.toUpperCase();
}
function refreshDetailUI(){
  Array.prototype.forEach.call(document.querySelectorAll('.detailChip'),function(b){
    var on=b.getAttribute('data-detail')===SETTINGS.detail;
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');
  });
  var el=$('escDetail');
  if(el){var v=el.querySelector('.val');if(v)v.textContent=detailLabel(SETTINGS.detail);}
}
function setDetail(level,announce){
  if(['auto','baixo','medio','alto','ultra'].indexOf(level)<0)level='auto';
  SETTINGS.detail=level;
  if(level==='baixo'){
    SETTINGS.textureQuality='normal';SETTINGS.grassBend='low';SETTINGS.leaves='off';
    SETTINGS.wetReflect=false;SETTINGS.parallax='off';SETTINGS.fog='low';
    if(PERF.mobile)setMobileQualityMode('leve',false);
  }else if(level==='medio'){
    SETTINGS.textureQuality='normal';SETTINGS.grassBend='auto';SETTINGS.leaves='auto';
    SETTINGS.wetReflect=true;SETTINGS.parallax='auto';SETTINGS.fog='auto';
    if(PERF.mobile)setMobileQualityMode('auto',false);
  }else if(level==='alto'){
    SETTINGS.textureQuality='high';SETTINGS.grassBend='on';SETTINGS.leaves='on';
    SETTINGS.wetReflect=true;SETTINGS.parallax='on';SETTINGS.fog='auto';
    if(PERF.mobile)setMobileQualityMode('alta',false);
  }else if(level==='ultra'){
    SETTINGS.textureQuality=PERF.mobile?'high':'4k'; /* 4K só onde cabe */
    SETTINGS.grassBend='on';SETTINGS.leaves='on';SETTINGS.wetReflect=true;
    SETTINGS.parallax='on';SETTINGS.fog='dense';
    if(PERF.mobile)setMobileQualityMode('ultra',false);
  }
  saveSettings();
  if(typeof applyQuality==='function')applyQuality();
  refreshDetailUI();refreshDeviceModeUI();
  if(announce&&typeof toast==='function')
    toast('✨ DETALHE: '+detailLabel(level)+(level==='ultra'?' ⚠️':''),
      level==='ultra'?'Pode travar/esquentar em qualquer aparelho — por sua conta e risco.'
      :'Aplicado. Densidade do mundo vale ao reentrar; HUD sempre nítido.',3600);
  return level;
}
(function wireDetailUI(){
  Array.prototype.forEach.call(document.querySelectorAll('.detailChip'),function(b){
    b.addEventListener('click',function(e){e.stopPropagation();setDetail(b.getAttribute('data-detail'),true);});
  });
  var el=$('escDetail');
  if(el)el.addEventListener('click',function(){
    var order=['auto','baixo','medio','alto','ultra'];
    setDetail(order[(order.indexOf(SETTINGS.detail)+1)%order.length],true);
    if(typeof refreshEsc==='function')refreshEsc();
  });
  refreshDetailUI();
})();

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
var dynStep=0; /* legado: degrau do celular substituiu a pixelacao extra */
function effectiveFogFar(){return PERF.mobile?mobileStep().fogFar:Math.min(quality().fogFar,PERF.fogFar);}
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
    /* resolucao escolhida pelo diretor (ESC > Tela/Graficos): mira a altura
       interna em px; no celular o degrau de qualidade e o teto dela */
    if(SETTINGS.resolution!=='auto'){
      var rs=appSize();
      var manualPR=clamp(SETTINGS.resolution/Math.max(1,rs.h),0.2,2.5);
      if(PERF.mobile){
        var rLong=Math.max(rs.w,rs.h),rShort=Math.min(rs.w,rs.h);
        manualPR=Math.min(manualPR,PERF.maxLong/rLong,PERF.maxShort/rShort,
          Math.sqrt(PERF.maxPixels/Math.max(1,rs.w*rs.h)));
      }
      return manualPR;
    }
    if(!PERF.mobile)return Math.min(dpr,quality().pr);
    /* celular: o DEGRAU manda na resolucao interna (mediano 960x540 no
       padrao, legivel) — o pr baixo do nivel grafico nao pixela mais */
    var ms=appSize(),longE=Math.max(ms.w,ms.h),shortE=Math.min(ms.w,ms.h);
    var capPR=Math.min(PERF.maxLong/longE,PERF.maxShort/shortE,
      Math.sqrt(PERF.maxPixels/Math.max(1,ms.w*ms.h)));
    return Math.max(0.16,Math.min(dpr,capPR));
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
  if(PERF.mobile){
    var st=mobileStep();
    return 'Detector de hardware: '+bits.join(' • ')+'<br>📱 Qualidade no celular: <b>'+
      mobileQualityLabel(SETTINGS.mobileQuality)+'</b> · degrau <b>'+st.name+'</b> ('+
      st.maxLong+'×'+st.maxShort+' interno, textura '+Math.round(st.tex*100)+'%, densidade '+
      Math.round(st.density*100)+'%'+(st.shadow?(', sombra '+st.shadow):', sem sombra de mapa')+').'+
      ' Meta: <b>'+fpsTargetLabel(SETTINGS.fpsTarget)+'</b>. '+mobileRecText()+
      (SETTINGS.mobileQuality==='ultra'?' ⚠️ Ultra forçado: pode travar — por sua conta e risco.':'')+
      ' HDR '+(hdrEnabled?'<b>ligado</b>':'desligado')+'.';
  }
  return 'Detector de hardware: '+bits.join(' • ')+'<br>Modo <b>'+quality().name+'</b> (teto do aparelho: '+QUALITY[qMax].name+')'+folga+'. Se ajusta sozinho pelo FPS. HDR '+(hdrEnabled?'<b>ligado</b> (exposição automática)':'desligado')+'.';
}
function refreshHwNote(){var el=$('hwNote');if(el)el.innerHTML=hwNoteText();}
var renderer=new THREE.WebGLRenderer({canvas:canvas,
  antialias:PERF.mobile?(SETTINGS.mobileQuality!=='leve'):qIndex>=3, /* mediano/ultra sem serrilhado; leve nasce sem AA */
  alpha:false,stencil:false,depth:true,
  powerPreference:((PERF.mobile&&SETTINGS.mobileQuality==='leve')||(!PERF.mobile&&qIndex<=1))?'low-power':'high-performance',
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
renderer.shadowMap.enabled=PERF.mobile?mobileStep().shadow>0:(quality().shadow>0&&PERF.shadow>0);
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
var HDR_BASE=0.86,HDR_MIN=0.58,HDR_MAX=1.04; /* acabamento 30/12: menos estourado/lavado */ /* MIN mais baixo: cena clara de verdade (lanterna/fachada/sol) fecha mais, sem escurecer o normal */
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
var camera=new THREE.PerspectiveCamera(58,bootSize.w/bootSize.h,0.5,PERF.mobile?1900:2200);
var MAX_ANISO=Math.min(PERF.mobile?PERF.aniso:(qIndex<=1?2:(qIndex<=3?4:8)),renderer.capabilities.getMaxAnisotropy?renderer.capabilities.getMaxAnisotropy():4);

/* sky dome with sunset gradient */
var skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uTime:{value:0},uDay:{value:0},uSunset:{value:1},uNight:{value:0},
    uSunDir:{value:new THREE.Vector3(0.88,0.115,-0.38).normalize()},
    uCamPos:{value:new THREE.Vector3(0,2,0)},uWind:{value:new THREE.Vector2(0.7,0.25)},
    uCloudVol:{value:0},uCloudSteps:{value:16},
    uCloudTex:{value:null},uResolution:{value:new THREE.Vector2(1,1)},uCloudHalf:{value:0},
    uMoonDir:{value:new THREE.Vector3(-0.55,0.62,0.45).normalize()},
    uSunVis:{value:1},uMoonVis:{value:0},uStorm:{value:0},uFlash:{value:0},uCloudAmt:{value:0},uCover:{value:0.35}}, /* uStorm: ITEM 04, céu fechando na chuva */
  vertexShader:'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vP; uniform float uTime; uniform float uDay; uniform float uSunset; uniform float uNight;'+
    'uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uCamPos; uniform vec2 uWind; uniform float uSunVis; uniform float uMoonVis; uniform float uStorm; uniform float uFlash; uniform float uCloudAmt; uniform float uCover; uniform float uCloudVol; uniform float uCloudSteps; uniform sampler2D uCloudTex; uniform vec2 uResolution; uniform float uCloudHalf;'+
    'float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}'+
    'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);'+
    'return mix(mix(hash(vec3(i,1.0)),hash(vec3(i+vec2(1.0,0.0),1.0)),f.x),'+
    'mix(hash(vec3(i+vec2(0.0,1.0),1.0)),hash(vec3(i+vec2(1.0,1.0),1.0)),f.x),f.y);}' +
    'float fbm(vec2 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.3,9.1);a*=0.5;}return v;}' +
    /* nuvem volumetrica PC (diretor 24/12, 240 referencias): raymarch
       curto numa camada de nuvens com ruido 3D, base achatada, topo
       arredondado, auto-sombra e borda prateada/dourada pro sol */
    'float vnoise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);'+
    'return mix(mix(mix(hash(i),hash(i+vec3(1.0,0.0,0.0)),f.x),mix(hash(i+vec3(0.0,1.0,0.0)),hash(i+vec3(1.0,1.0,0.0)),f.x),f.y),'+
    'mix(mix(hash(i+vec3(0.0,0.0,1.0)),hash(i+vec3(1.0,0.0,1.0)),f.x),mix(hash(i+vec3(0.0,1.0,1.0)),hash(i+vec3(1.0,1.0,1.0)),f.x),f.y),f.z);}' +
    'float fbm3(vec3 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*vnoise3(p);p=p*2.07+vec3(13.7,7.9,5.3);a*=0.5;}return v;}' +
    'float cloudShape(vec3 p,float hf){'+
    'vec3 q=vec3(p.x*0.00155+uWind.x*uTime*0.0016,hf*1.35,p.z*0.00155+uWind.y*uTime*0.0016);'+
    'float shape=fbm3(q)-0.16*fbm3(q*3.1+7.7);' /* erosao de detalhe fino na borda (fila visual) */+
    'float th=1.08-uCover*0.78;'+
    'float dens=smoothstep(th,th+0.34,shape);'+
    'dens*=smoothstep(0.0,0.14,hf)*(1.0-smoothstep(0.52,1.0,hf));'+ /* base chata, topo redondo */
    'return dens;}' +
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
    /* nuvens: volumetrica raymarch no PC ALTO/ULTRA (uCloudVol>0);
       FBM barato como ceu simplificado no mobile/BAIXO. Cirrus fino
       alto separado nos dois. Cobertura segue o ciclo de clima. */
    'if(uCloudAmt>0.01&&h>0.015){'+
    'vec2 cuv=dir.xz/(h+0.22)*1.35+vec2(uTime*0.006,uTime*0.0025);'+
    'vec3 cTop=mix(vec3(0.98,0.99,1.0),vec3(1.06,0.74,0.54),uSunset);'+
    'vec3 cBase=mix(vec3(0.50,0.57,0.70),vec3(0.44,0.31,0.50),uSunset);'+
    'cBase=mix(cBase,vec3(0.20,0.22,0.28),uStorm*0.75);'+ /* base escura de tempestade */
    'float horiz=smoothstep(0.015,0.16,h);'+
    'vec3 cloudAcc=vec3(0.0);float cloudA=0.0;'+
    'if(uCloudVol>0.01){'+
    '\n#ifdef CLOUD_ONLY\n'+
    /* camada entre y=185 e y=345; raio da camera atravessa o volume */
    'float t0=(185.0-uCamPos.y)/max(dir.y,0.02);'+
    'float t1=(345.0-uCamPos.y)/max(dir.y,0.02);'+
    'if(t1>t0&&t0<2600.0){'+
    'float steps=max(uCloudSteps,4.0);'+
    'float dt2=(t1-t0)/steps;'+
    'float jit=hash(dir*371.9);'+
    'vec3 acc=vec3(0.0);float accA=0.0;'+
    'vec3 sunD=normalize(uSunDir);'+
    'for(int i=0;i<24;i++){'+
    'if(float(i)>=steps||accA>0.985)break;'+
    'float tt=t0+(float(i)+jit)*dt2;'+
    'vec3 pp=uCamPos+dir*tt;'+
    'float hf=clamp((pp.y-185.0)/160.0,0.0,1.0);'+
    'float dens=cloudShape(pp,hf);'+
    'if(dens>0.003){'+
    /* auto-sombra: densidade entre o ponto e o sol */
    'vec3 lp=pp+sunD*46.0;'+
    'float lhf=clamp((lp.y-185.0)/160.0,0.0,1.0);'+
    'float shadow=exp(-cloudShape(lp,lhf)*2.6);'+
    'vec3 col=mix(cBase,cTop,clamp(hf*1.15,0.0,1.0));'+
    'col*=0.38+0.72*shadow;'+
    /* por do sol tingindo por baixo: barriga laranja/rosa */
    'col=mix(col,vec3(1.02,0.52,0.34),(1.0-hf)*uSunset*0.55*shadow);'+
    /* silver lining: borda fina virada pro sol acende */
    'float silver=pow(sd,5.0)*(1.0-dens)*shadow;'+
    'col+=vec3(1.0,0.66,0.38)*silver*(0.30+0.95*uSunset)*uSunVis;'+
    'col*=0.16+0.84*(uDay+uSunset);'+
    'col*=1.0-uStorm*0.38;'+
    'float a=1.0-exp(-dens*dt2*0.030);'+
    'acc+=(1.0-accA)*a*col;accA+=(1.0-accA)*a;'+
    '}}'+
    'cloudAcc=acc/max(accA,0.001);cloudA=clamp(accA,0.0,1.0)*horiz*uCloudVol;'+
    '}'+
    '\n#else\n'+
    'if(uCloudHalf>0.5){vec4 ct=texture2D(uCloudTex,gl_FragCoord.xy/uResolution);'+
    'c=mix(c,ct.rgb,ct.a);}'+
    'else{'+
    'float dens2=fbm(cuv);'+
    'float cov=smoothstep(1.02-uCover*0.85,1.28-uCover*0.85,dens2);'+
    'float shade=fbm(cuv*1.7+3.7);'+
    'vec3 cCol=mix(cBase,cTop,clamp(shade*1.25-0.12,0.0,1.0));'+
    'cCol*=0.25+0.75*(uDay+uSunset);'+
    'float silver2=pow(sd,6.0)*smoothstep(0.25,0.75,cov)*(1.0-cov);'+
    'cCol+=vec3(1.0,0.62,0.34)*silver2*(0.35+0.85*uSunset)*uSunVis;'+
    'c=mix(c,cCol,cov*horiz*uCloudAmt*(0.35+0.65*(uDay+uSunset)));}'+
    '\n#endif\n'+
    '}else{'+
    'float dens2=fbm(cuv);'+
    'float cov=smoothstep(1.02-uCover*0.85,1.28-uCover*0.85,dens2);'+
    'float shade=fbm(cuv*1.7+3.7);'+
    'vec3 cCol=mix(cBase,cTop,clamp(shade*1.25-0.12,0.0,1.0));'+
    'cCol*=0.25+0.75*(uDay+uSunset);'+
    'float silver2=pow(sd,6.0)*smoothstep(0.25,0.75,cov)*(1.0-cov);'+
    'cCol+=vec3(1.0,0.62,0.34)*silver2*(0.35+0.85*uSunset)*uSunVis;'+
    'c=mix(c,cCol,cov*horiz*uCloudAmt*(0.35+0.65*(uDay+uSunset)));'+
    '}'+
    '\n#ifdef CLOUD_ONLY\n'+
    'gl_FragColor=vec4(cloudAcc,cloudA);return;'+
    '\n#endif\n'+
    'float cir=fbm(vec2(cuv.x*0.7,cuv.y*3.4)+7.0);'+
    'float cirA=smoothstep(0.62,0.92,cir)*smoothstep(0.25,0.6,h)*0.20*uCloudAmt*(uDay+uSunset*0.7);'+
    'c=mix(c,mix(vec3(1.0),vec3(1.0,0.72,0.62),uSunset),cirA);'+
    '}'+
    'vec3 stormC=mix(vec3(0.16,0.18,0.23),vec3(0.34,0.37,0.43),smoothstep(-0.05,0.65,h));'+ /* nuvem pesada */
    'stormC*=0.35+0.65*(uDay+uSunset*0.7);'+
    'c=mix(c,stormC,uStorm*0.88);'+
    'c+=vec3(0.72,0.80,1.0)*uFlash*(0.30+0.70*smoothstep(-0.05,0.65,h));'+ /* relâmpago clareia a nuvem (ITEM 04) */
    'c+=(hash(dir*913.7)-0.5)*0.012;'+                                          /* dither anti-banding */
    'gl_FragColor=vec4(c,1.0);}'});
var skyDome=new THREE.Mesh(new THREE.SphereGeometry(1500,PERF.weak?16:24,PERF.weak?10:16),skyMat);
scene.add(skyDome);
/* passe da nuvem volumetrica em MEIA resolucao: mesmo domo/shader com
   CLOUD_ONLY renderiza so a camada de nuvens num RT metade do buffer;
   o ceu principal compoe a textura. Uniforms compartilhados. */
var cloudMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
  uniforms:skyMat.uniforms,defines:{CLOUD_ONLY:1},
  vertexShader:skyMat.vertexShader,fragmentShader:skyMat.fragmentShader});
var cloudScene=new THREE.Scene();
var cloudDome=new THREE.Mesh(new THREE.SphereGeometry(1500,24,16),cloudMat);
cloudDome.frustumCulled=false;cloudScene.add(cloudDome);
var cloudRT=null;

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
sunLight.castShadow=PERF.mobile?mobileStep().shadow>0:(quality().shadow>0&&PERF.shadow>0);
var bootShadow=PERF.mobile?(mobileStep().shadow||384):Math.min(quality().shadow||512,PERF.shadow||512);
sunLight.shadow.mapSize.set(bootShadow,bootShadow);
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
    scene.environmentIntensity=PERF.mobile?mobileStep().env:Math.min(quality().env,PERF.env);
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
    /* profundidade pra oclusão ambiental (SSAO) ler a cena */
    hdrRT.depthTexture=new THREE.DepthTexture(bootSize.w,bootSize.h);
    composer=new THREE.EffectComposer(renderer,hdrRT);
    composer.setPixelRatio(effPR());
    composer.setSize(bootSize.w,bootSize.h);
    [composer.renderTarget1,composer.renderTarget2].forEach(function(rt){
      if(rt&&!rt.depthTexture)rt.depthTexture=new THREE.DepthTexture(bootSize.w,bootSize.h);
    });
    composer.addPass(new THREE.RenderPass(scene,camera));
    /* ===== OCLUSÃO AMBIENTAL (SSAO, pedido do diretor) =====
       Amostra a profundidade ao redor de cada pixel: canto, beco, embaixo
       de marquise e encostado em parede escurecem como na vida real.
       Só existe onde já há composer (PC/aparelho forte); celular fraco
       usa o AO de contato assado e continua leve/pixelado. */
    if(THREE.ShaderPass){
      aoPass=new THREE.ShaderPass({
        uniforms:{tDiffuse:{value:null},tDepth:{value:null},
          uNear:{value:camera.near},uFar:{value:camera.far},
          uRes:{value:new THREE.Vector2(bootSize.w,bootSize.h)},
          uStrength:{value:0.85}},
        vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader:[
          'varying vec2 vUv; uniform sampler2D tDiffuse; uniform sampler2D tDepth;',
          'uniform float uNear; uniform float uFar; uniform vec2 uRes; uniform float uStrength;',
          'float viewZ(vec2 uv){ float d=texture2D(tDepth,uv).x;',
          '  return (uNear*uFar)/((uFar-uNear)*d-uFar); }', /* negativo, perto = maior */
          'float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
          'void main(){',
          '  vec4 col=texture2D(tDiffuse,vUv);',
          '  float z=viewZ(vUv);',
          '  if(z<-420.0){ gl_FragColor=col; return; }', /* céu/longe: sem AO */
          '  float radius=clamp(26.0/max(1.0,-z),0.004,0.05);',
          '  float occ=0.0; float rot=hash(vUv*uRes)*6.2831;',
          '  for(int i=0;i<12;i++){',
          '    float a=rot+float(i)*2.39996;', /* espiral dourada */
          '    float r=radius*(0.25+0.75*float(i)/11.0);',
          '    vec2 off=vec2(cos(a),sin(a))*r; off.x*=uRes.y/uRes.x;',
          '    float sz=viewZ(vUv+off);',
          '    float dz=z-sz;', /* vizinho mais perto da câmera = oclui */
          '    float rangeCheck=smoothstep(0.0,1.0,2.6/max(0.001,abs(dz)));',
          '    occ+=step(0.06,dz)*rangeCheck*smoothstep(2.6,0.25,dz);',
          '  }',
          '  occ/=12.0;',
          '  float ao=1.0-occ*uStrength;',
          '  gl_FragColor=vec4(col.rgb*ao,col.a);',
          '}'
        ].join('\n')
      });
      aoPass.enabled=SETTINGS.ao!==false;
      var aoRender=aoPass.render.bind(aoPass);
      aoPass.render=function(rend,writeBuf,readBuf,dt,mask){
        if(readBuf&&readBuf.depthTexture)aoPass.uniforms.tDepth.value=readBuf.depthTexture;
        aoPass.uniforms.uNear.value=camera.near;
        aoPass.uniforms.uFar.value=camera.far;
        var s=appSize(),pr=effPR();
        aoPass.uniforms.uRes.value.set(Math.max(2,s.w*pr),Math.max(2,s.h*pr));
        aoRender(rend,writeBuf,readBuf,dt,mask);
      };
      composer.addPass(aoPass);
    }
    bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(bootSize.w,bootSize.h),Math.min(quality().bloom,PERF.bloom)*0.62,0.38,1.06);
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
  var wantShadow=PERF.mobile?mobileStep().shadow>0:(q.shadow>0&&PERF.shadow>0);
  if(renderer.shadowMap.enabled!==wantShadow){
    renderer.shadowMap.enabled=wantShadow;
    scene.traverse(function(o){if(o.material)o.material.needsUpdate=true;});
  }
  sunLight.castShadow=wantShadow;
  if(scene.fog){scene.fog.far=effectiveFogFar();scene.fog.near=Math.round(effectiveFogFar()*0.13);}
  if('environmentIntensity' in scene)scene.environmentIntensity=PERF.mobile?mobileStep().env:Math.min(q.env,PERF.env);
  if(aoPass)aoPass.enabled=SETTINGS.ao!==false&&(!PERF.mobile||mobileStepIdx>=4); /* SSAO no celular so no ULTRA opcional */
  if(composer&&bloomPass){
    bloomPass.enabled=SETTINGS.blur&&PERF.bloom>0&&(PERF.mobile?mobileStepIdx>=4:q.bloom>0);
    bloomPass.strength=Math.min(PERF.mobile?0.5:q.bloom,PERF.bloom)*0.8;
    composer.setPixelRatio(effPR());
    composer.setSize(qs.w,qs.h);
  }
  refreshContactShadows(); /* contato sempre visível, com ou sem mapa de sombra */
  if(typeof cloudClusters!=='undefined')cloudClusters.forEach(function(cl,i){cl.group.visible=(i/cloudClusters.length)<q.clouds;});
  var shadowSize=PERF.mobile?mobileStep().shadow:Math.min(q.shadow,PERF.shadow);
  if(wantShadow&&sunLight.shadow.mapSize.x!==shadowSize){
    sunLight.shadow.mapSize.set(shadowSize,shadowSize);
    if(sunLight.shadow.map){sunLight.shadow.map.dispose();sunLight.shadow.map=null;}
  }
  refreshHwNote();
}
/* composer roda se bloom OU oclusão ambiental estiverem ligados */
function useComposer(){return !!(composer&&((bloomPass&&bloomPass.enabled)||(aoPass&&aoPass.enabled)||(typeof FV_POST_ON!=='undefined'&&FV_POST_ON)));}
applyQuality(); /* aplica o nível detectado (nuvens/fog/leitura no menu) já na abertura */
if(PERF.mobile)applyMobileStep(mobileStepIdx,'boot'); /* degrau inicial (mediano no automatico) ja valendo no menu */
/* bateria fraca fora da tomada: PC derruba o teto; no celular o teto do
   AUTOMÁTICO cai pro MEDIANO (manual continua forçando, por conta e risco) */
try{
  if(!PHOTO_MODE&&navigator.getBattery)navigator.getBattery().then(function(b){
    function checkBatt(){
      if(!b.charging&&b.level<=0.2){
        if(PERF.mobile){
          mobileAutoCap=2;
          if(SETTINGS.mobileQuality==='auto'&&mobileStepIdx>2)applyMobileStep(2,'bateria');
        }else if(qMax>0){
          qMax--;HW.cap=qMax;
          if(qIndex>qMax){qIndex=qMax;applyQuality();}else refreshHwNote();
        }
      }else if(PERF.mobile)mobileAutoCap=MOBILE_AUTO_MAX;
    }
    checkBatt();b.addEventListener('levelchange',checkBatt);b.addEventListener('chargingchange',checkBatt);
  }).catch(function(){});
}catch(e){}
/* FPS real manda. PC: como sempre (cai rápido, sobe devagar, nunca acima
   do teto detectado). Celular: janela móvel de 1,5s avaliada a cada 0,5s
   só em gameplay/cutscene. AUTOMÁTICO ajusta o degrau pra entregar a
   META de FPS (recomendado/30/60/livre) com estabilidade acima de pico:
   sobe só com folga sustentada, desce se faltar, histerese forte.
   Manual (leve/mediano/alta/ultra) força o degrau: o FPS não mexe —
   mas o ESTUDO do aparelho roda igual, pra recomendação ser honesta. */
var fpsFrames=0,fpsWindowStart=0,goodWindows=0,perfBornAt=performance.now(),qCooldownUntil=0;
var mobileFrameTimes=[],mobileLastEval=0,mobileLastFrameAt=0;
/* estudo: tempos de quadro dos primeiros segundos de gameplay */
var study={frames:[],startedAt:0,done:false,announced:false,lastSave:0};
function deviceMemorySignals(){
  var heap=null;
  try{
    if(performance&&performance.memory&&performance.memory.usedJSHeapSize)
      heap=Math.round(performance.memory.usedJSHeapSize/1048576);
  }catch(e){}
  return{memGB:(typeof navigator.deviceMemory==='number')?navigator.deviceMemory:null,heapMB:heap};
}
function finishDeviceStudy(now){
  var f=study.frames;
  if(f.length<60)return;
  var span=f[f.length-1]-f[0];
  if(span<3500)return;
  var fps=(f.length-1)*1000/span;
  var dts=[];
  for(var i=1;i<f.length;i++){var d=f[i]-f[i-1];if(d>0&&d<250)dts.push(d);}
  dts.sort(function(a,b){return a-b;});
  var p95=dts.length?dts[Math.min(dts.length-1,Math.floor(dts.length*0.95))]:0;
  /* engasgo conta: p95 alto derruba a estimativa (estabilidade > pico) */
  var stableFps=p95>0?Math.min(fps,1000/Math.max(8,p95)*1.15):fps;
  var measured=mobileEstFromMeasured(stableFps,mobileStepIdx);
  var hadProfile=!!deviceProfile;
  if(hadProfile){
    /* recalibra DE LEVE: perfil conhecido pesa mais, salvo mudança grande */
    var ratio=measured/deviceEst;
    deviceEst=(ratio>0.72&&ratio<1.38)?(deviceEst*0.72+measured*0.28)
                                        :(deviceEst*0.45+measured*0.55);
  }else deviceEst=measured;
  deviceEst=clamp(deviceEst,8,95);
  deviceStudied=true;study.done=true;
  var rec=deviceRecommended();
  var sig=deviceMemorySignals();
  deviceProfile={v:1,sig:deviceSignature(),est:Math.round(deviceEst*10)/10,
    recFps:rec.fps,recStep:rec.step,
    step:(SETTINGS.mobileQuality==='auto')?clamp(rec.step,0,MOBILE_AUTO_MAX):mobileStepIdx,
    fps:Math.round(fps*10)/10,p95:Math.round(p95*10)/10,
    memGB:sig.memGB,heapMB:sig.heapMB,samples:f.length,at:Date.now()};
  saveDeviceProfile(deviceProfile);study.lastSave=now;
  refreshMobileQualityUI();refreshHwNote();
  if(!study.announced&&typeof toast==='function'&&
     typeof P!=='undefined'&&P&&P.started){
    study.announced=true;
    var eff=effectiveFpsTarget();
    var a=mobileAssessTarget(deviceEst,eff,mobileStepIdx);
    if(!a.feasible){
      toast('📱 APARELHO ESTUDADO','Recomendado: '+rec.fps+' FPS estável · '+rec.quality+
        '. ⚠️ '+eff+' FPS em '+mobileStep().name+' não cabe aqui (estimado ~'+
        Math.round(a.estAtStep)+' FPS) — sem fingir que entrega.',5600);
    }else if(!hadProfile){
      toast('📱 APARELHO ESTUDADO','Recomendado pra você: '+rec.fps+' FPS estável · '+rec.quality+
        ' — FPS estável + visual bom, guardado pra próxima vez já começar certo.',4800);
    }
  }
}
function monitorMobileAdaptive(now){
  var playing=(typeof P!=='undefined'&&P&&P.started)||
    (typeof CUT!=='undefined'&&CUT&&CUT.active)||
    (typeof SAD!=='undefined'&&SAD&&SAD.active);
  if(!playing||document.hidden||escOpen){mobileFrameTimes.length=0;mobileLastFrameAt=now;return;}
  if(mobileLastFrameAt&&now-mobileLastFrameAt>300){
    mobileFrameTimes.length=0; /* pausa/loading não conta */
    if(!study.done)study.frames.length=0;
  }
  mobileLastFrameAt=now;
  mobileFrameTimes.push(now);
  while(mobileFrameTimes.length&&now-mobileFrameTimes[0]>1500)mobileFrameTimes.shift();
  /* estudo dos primeiros segundos (também no manual) */
  if(!study.done){
    if(!study.startedAt)study.startedAt=now;
    study.frames.push(now);
    if(study.frames.length>900)study.frames.shift();
    if(now-study.startedAt>=6000)finishDeviceStudy(now);
  }
  if(now-mobileLastEval<500)return;
  var n=mobileFrameTimes.length;
  if(n<12)return;
  var span=mobileFrameTimes[n-1]-mobileFrameTimes[0];
  if(span<900)return; /* janela ainda enchendo: primeiros segundos de gameplay */
  mobileLastEval=now;
  var fps=(n-1)*1000/span;
  mobileAdapt.lastFps=fps;mobileAdapt.evals++;
  /* recalibração leve contínua: estimativa desliza devagar pro medido;
     mudança grande de FPS reabre o estudo curto */
  if(study.done){
    var measured=mobileEstFromMeasured(Math.min(fps,62),mobileStepIdx);
    var ratio=measured/Math.max(8,deviceEst);
    if(ratio<0.62||ratio>1.55){
      study.done=false;study.frames.length=0;study.startedAt=now;study.announced=true;
    }else{
      deviceEst=clamp(deviceEst*0.985+measured*0.015,8,95);
      if(now-study.lastSave>30000&&deviceProfile){
        var rec=deviceRecommended();
        deviceProfile.est=Math.round(deviceEst*10)/10;
        deviceProfile.recFps=rec.fps;deviceProfile.recStep=rec.step;
        if(SETTINGS.mobileQuality==='auto')deviceProfile.step=mobileStepIdx;
        deviceProfile.at=Date.now();
        saveDeviceProfile(deviceProfile);study.lastSave=now;
      }
    }
  }
  if(SETTINGS.mobileQuality!=='auto')return; /* manual força o degrau */
  var st=mobileAdaptiveDecision(
    {step:mobileStepIdx,good:mobileAdapt.good,bad:mobileAdapt.bad,
     lastChange:mobileAdapt.lastChange,lockUpUntil:mobileAdapt.lockUpUntil},
    fps,now,mobileAutoCap,effectiveFpsTarget());
  mobileAdapt.good=st.good;mobileAdapt.bad=st.bad;
  mobileAdapt.lastChange=st.lastChange;mobileAdapt.lockUpUntil=st.lockUpUntil;
  if(st.changed&&st.step!==mobileStepIdx){
    mobileFrameTimes.length=0; /* janela nova no degrau novo: mede o efeito, não o passado */
    applyMobileStep(st.step,st.reason);
  }
}
function monitorPerformance(now){
  if(PHOTO_MODE)return; /* foto é cena parada: FPS baixo não derruba o ULTRA do print */
  if(PERF.mobile){monitorMobileAdaptive(now);return;}
  if(SETTINGS.gfx!=='auto')return; /* gráfico manual no menu ESC: o FPS não mexe */
  if(document.hidden||portraitBlocked||now-perfBornAt<3000){fpsFrames=0;fpsWindowStart=now;return;}
  if(!fpsWindowStart)fpsWindowStart=now;
  fpsFrames++;
  if(now-fpsWindowStart<1600)return;
  var fps=fpsFrames*1000/(now-fpsWindowStart);
  fpsFrames=0;fpsWindowStart=now;
  if(now<qCooldownUntil)return;
  if(fps<45&&qIndex>0){
    qIndex=Math.max(0,qIndex-(fps<26?2:1));goodWindows=0;
    qCooldownUntil=now+1600;applyQuality();
  }else if(fps>57&&qIndex<qMax){
    goodWindows++;
    if(goodWindows>=3){
      qIndex++;goodWindows=0;qCooldownUntil=now+3200;applyQuality();
    }
  }else goodWindows=0;
}
var fill=new THREE.DirectionalLight(0x7d9bff,0.5);fill.position.set(-140,110,160);
var rim=new THREE.DirectionalLight(0xff5aa5,0.38);rim.position.set(-180,55,-150);
if(!PERF.weak||SETTINGS.mobileQuality==='ultra'){scene.add(fill);scene.add(rim);} /* fraco: 2 luzes a menos (ultra opcional liga) */
var ambLight=new THREE.AmbientLight(0x6a5296,0.15);scene.add(ambLight);
