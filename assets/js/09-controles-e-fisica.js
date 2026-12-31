/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 09 de 19
   Controles e física
   ------------------------------------------------------------
   Teclado, mouse, toque, joystick e helpers de física/colisão.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ---- funções adiantadas (hoisting do arquivo único) ----
   No arquivo único, function declarations subiam pro topo e
   módulos anteriores já chamavam estas ao construir o mundo.
   Ficam aqui pra ordem de carregamento não quebrar nada. */
function currentWeapon(){return (typeof SIDE!=='undefined'&&SIDE.weapon)||'punho';}
function buildWheel(){
  var ring=$('wheelRing');if(!ring||ring.querySelector('.wslot'))return;
  WEAPON_ORDER.forEach(function(kind,i){
    var b=document.createElement('button');
    b.className='wslot';b.setAttribute('data-weapon',kind);
    var ang=i/WEAPON_ORDER.length*Math.PI*2-Math.PI/2;
    var R=37; /* % do anel */
    b.style.left=(50+Math.cos(ang)*R)+'%';
    b.style.top=(50+Math.sin(ang)*R)+'%';
    b.innerHTML='<span class="wic">'+WEAPONS[kind].icon+'</span>'+
      '<span class="wnm">'+WEAPONS[kind].name+'</span>'+
      '<span class="wam"></span>';
    b.addEventListener('pointerdown',function(e){
      e.preventDefault();e.stopPropagation();
      setWeapon(kind,true);toggleWheel(false);
    });
    b.addEventListener('pointerenter',function(){WHEEL.sel=i;updateWheel();});
    ring.appendChild(b);
  });
}
function updateWheel(){
  buildWheel();
  var ring=$('wheelRing');if(!ring)return;
  Array.prototype.forEach.call(ring.querySelectorAll('.wslot'),function(b,i){
    var kind=b.getAttribute('data-weapon');
    b.classList.toggle('sel',i===WHEEL.sel);
    b.classList.toggle('empty',WEAPONS[kind].ammo<=0);
    b.querySelector('.wam').textContent=kind==='punho'?'SOCO':
      (WEAPONS[kind].ammo===Infinity?'∞':WEAPONS[kind].ammo+' BALAS');
  });
  $('wheelName').textContent=WEAPONS[WEAPON_ORDER[WHEEL.sel]].name;
}
function toggleWheel(force){
  var want=force!==undefined?force:!WHEEL.open;
  if(want&&(!P.started||P.dead||P.inCar||escOpen||garageOpen))want=false;
  var wasOpen=WHEEL.open;
  WHEEL.open=want;WHEEL.timer=0;
  if(want){
    WHEEL.sel=WEAPON_ORDER.indexOf(currentWeapon());COVER.on=false;updateWheel();
    /* pedido do diretor: Q destrava o mouse pra escolher a arma clicando */
    if(document.pointerLockElement){suppressLockEsc=true;document.exitPointerLock();}
  }else if(wasOpen&&P.started&&!P.dead&&!escOpen&&!garageOpen&&typeof lockMouse==='function'){
    /* escolheu: tenta travar de novo (se o navegador barrar pelo cooldown,
       o próximo clique na tela trava, como sempre) */
    setTimeout(function(){if(!WHEEL.open)lockMouse();},60);
  }
  $('wheel').classList.toggle('on',want);
}

/* ================= input ================= */
window.addEventListener('keydown',function(e){
  keys[e.code]=true;
  if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code)>=0)e.preventDefault();
  if(typeof SAD!=='undefined'&&SAD.active)return; /* final triste: sem input, é filme */
  if(CUT.active){
    if(e.code==='Escape'||e.code==='Enter')skipCutscene();
    return;
  }
  if(garageOpen){
    if(e.code==='Escape'||e.code==='KeyG')closeGarage();
    return;
  }
  if(escOpen){
    escKeyNav(e);
    return;
  }
  if(P.started&&e.code==='Escape'&&(WHEEL.open||partnerBarOpen)){
    toggleWheel(false);togglePartnerBar(false);return;
  }
  if(P.started&&(e.code==='Escape'||e.code==='KeyP')){openEsc();return;}
  if(!P.started&&menuKeyNav(e))return; /* setas/W-S + Enter no menu principal */
  if(!P.started&&(e.code==='Enter'||e.code==='Space'))startGame(loadSave()?'continue':'story');
  else if(P.started){
    if(partnerBarOpen&&['Digit1','Digit2','Digit3','Digit4'].indexOf(e.code)>=0){
      setPartnerOrder(['follow','decoy','stay','home'][Number(e.code.slice(-1))-1]);
      togglePartnerBar(false);return;
    }
    if(WHEEL.open&&['Digit1','Digit2','Digit3','Digit4','Digit5'].indexOf(e.code)>=0){
      setWeapon(WEAPON_ORDER[Number(e.code.slice(-1))-1],true);
      toggleWheel(false);return;
    }
    if(e.code==='KeyE'){if(!sideInteract()&&!actionLock(240))toggleCar();}
    if(e.code==='KeyF'&&!P.inCar)sideShoot();
    if(e.code==='KeyQ')toggleWheel();
    if(e.code==='KeyB')togglePartnerBar();
    if(e.code==='KeyX')toggleCover();
    if(e.code==='KeyV'){
      AIM.lock=!AIM.lock;
      toast(AIM.lock?'🎯 MIRA TRAVADA':'🎯 MIRA LIVRE',
        AIM.lock?'Segure o botão direito: a mira gruda no alvo':'Segure o botão direito e mire na mão',2200);
    }
    if(['Digit1','Digit2','Digit3','Digit4','Digit5'].indexOf(e.code)>=0&&!P.inCar)
      setWeapon(WEAPON_ORDER[Number(e.code.slice(-1))-1],true);
    if(e.code==='Tab')swapCharacter();
    if(e.code==='KeyC')cycleCam();
    if(e.code==='KeyG'&&nearGarage())openGarage();
    if(e.code==='KeyR'){
      /* ITEM 31: a pé e armado, R recarrega; no carro, R segue o rádio */
      if(!P.inCar&&SIDE.weapon&&typeof bcStartReload==='function'&&bcStartReload()){}
      else{radioOn=!radioOn;toast(radioOn?'♪ NEON FM 98.1':'RÁDIO DESLIGADO','',1200);}
    }
    if(e.code==='KeyH'&&!e.repeat&&typeof hornStart==='function')hornStart(0.42,(typeof scHornPitch==='function'&&P.inCar)?scHornPitch(P.inCar.type):1); /* item 75 */ /* segurar buzina */
  }
});
window.addEventListener('keyup',function(e){keys[e.code]=false;if(e.code==='KeyH'&&typeof hornStop==='function')hornStop();});
function clearInputs(){
  /* tecla/dedo que ficou "preso" ao trocar de aba/app não pode voltar
     acelerando sozinho: zera tudo e tira o visual de botão segurado */
  keys={};btnFlags={};joyVec.x=0;joyVec.y=0;camDragUntil=0;
  if(typeof toggleWheel==='function')toggleWheel(false);
  if(typeof AIM!=='undefined')AIM.on=false;
  Array.prototype.forEach.call(document.querySelectorAll('.tbtn.held'),function(b){b.classList.remove('held');});
  var knob=$('joyKnob');if(knob)knob.style.transform='translate(-50%,-50%)';
}
window.addEventListener('blur',clearInputs);
var cutHiddenPaused=false;
document.addEventListener('visibilitychange',function(){
  try{
    if(document.hidden){
      clearInputs();
      if(AC&&AC.state==='running'){var sp=AC.suspend();if(sp&&sp.catch)sp.catch(function(){});}
      if(typeof CUT!=='undefined'&&CUT.active&&CUT.audio&&!CUT.audio.paused){
        cutHiddenPaused=true;CUT.audio.pause();
      }
    }else{
      lastT=performance.now(); /* volta da aba sem salto de tempo no frame */
      resumeAudio();
      if(cutHiddenPaused&&typeof CUT!=='undefined'&&CUT.audio){
        cutHiddenPaused=false;var pr=CUT.audio.play();if(pr&&pr.catch)pr.catch(function(){});
      }
    }
  }catch(e){}
});
function bindButton(id,flag,onTap){
  var el=$(id);
  function down(e){e.preventDefault();btnFlags[flag]=true;el.classList.add('held');if(onTap)onTap();}
  function up(e){btnFlags[flag]=false;el.classList.remove('held');}
  el.addEventListener('pointerdown',down);
  el.addEventListener('pointerup',up);
  el.addEventListener('pointercancel',up);
  el.addEventListener('pointerleave',up);
}
bindButton('btnAction','action',function(){if(P.started)toggleCar();});
bindButton('btnJump','jump');
bindButton('btnRun','run');
bindButton('btnSwap','swap',function(){if(P.started)swapCharacter();});
bindButton('btnCam','cam',function(){if(P.started)cycleCam();});
/* joystick */
(function(){
  var joy=$('joy'),knob=$('joyKnob'),activeId=null,lastTap=0;
  function setKnob(dx,dy){knob.style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))';}
  joy.addEventListener('pointerdown',function(e){
    activeId=e.pointerId;joy.setPointerCapture(e.pointerId);move(e);
    var now=performance.now();
    if(now-lastTap<340&&typeof P!=='undefined'&&P.started){lastTap=0;toggleCar();}
    else lastTap=now;
  });
  joy.addEventListener('pointermove',function(e){if(e.pointerId===activeId)move(e);});
  function end(e){if(e.pointerId===activeId){activeId=null;joyVec.x=0;joyVec.y=0;setKnob(0,0);}}
  joy.addEventListener('pointerup',end);joy.addEventListener('pointercancel',end);
  function move(e){
    var r=joy.getBoundingClientRect();
    var dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    var len=Math.sqrt(dx*dx+dy*dy),max=r.width/2-8;
    if(len>max){dx*=max/len;dy*=max/len;}
    setKnob(dx,dy);
    joyVec.x=dx/max;joyVec.y=dy/max;
  }
})();
/* câmera arrastando o dedo/mouse — em pé, deitado, a pé e dirigindo.
   Escuta na janela (não só no canvas): HUD, vinheta e overlays por cima
   do canvas não roubam mais o arrasto no celular. Botão, joystick e
   menus continuam donos do próprio toque. Segundo dedo gira a câmera
   enquanto o primeiro fica no joystick. */
var camDragUntil=0; /* segura o alinhamento automático do carro após arrastar */
(function(){
  var dragging=false,lx=0,ly=0,pid=null,lastT=0;
  var downT=0,downX=0,downY=0,moved=0;
  function isControl(t){
    return !!(t&&t.closest&&t.closest('button,#joy,#mapWrap,#fsBar,#start,#escMenu,#garage,#wheel,#partnerBar,#intro,#rotateGate,input,select,textarea,a'));
  }
  function resetDrag(){dragging=false;pid=null;if(typeof keys!=='undefined')keys.MouseDown=false;}
  window.addEventListener('pointerdown',function(e){
    if(mouseLocked)return; /* trava de mouse ativa: quem gira é o mousemove */
    /* dedo que sumiu sem pointerup (gesto do sistema, dedo saiu do
       webview) não pode matar a câmera pra sempre: arrasto parado há
       mais de 1,5s é considerado perdido e o toque novo assume */
    if(dragging&&performance.now()-lastT>1500)resetDrag();
    if(dragging)return;
    if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;
    if(typeof P==='undefined'||!P.started||P.dead)return;
    if(typeof CUT!=='undefined'&&CUT.active)return;
    if(typeof SAD!=='undefined'&&SAD.active)return;
    if(escOpen||garageOpen||isControl(e.target))return;
    if(typeof WHEEL!=='undefined'&&WHEEL.open)return;
    if(typeof partnerBarOpen!=='undefined'&&partnerBarOpen)return;
    dragging=true;pid=e.pointerId;lx=e.clientX;ly=e.clientY;
    downT=lastT=performance.now();downX=e.clientX;downY=e.clientY;moved=0;
    keys.MouseDown=true;camDragUntil=performance.now()+1400;
    if(e.pointerType==='touch')e.preventDefault();
  },{passive:false});
  window.addEventListener('pointermove',function(e){
    if(mouseLocked)return; /* trava de mouse manda na câmera */
    if(!dragging||e.pointerId!==pid)return;
    var dx=e.clientX-lx,dy=e.clientY-ly;
    moved+=Math.abs(dx)+Math.abs(dy);
    /* em pé a tela é estreita: mesmo arrasto gira mais, pra dar a volta */
    var sens=IS_TOUCH?(isPortrait()?0.0078:0.0062):0.0052;
    camYaw-=dx*sens;
    camPitch=clamp(camPitch+dy*(IS_TOUCH?0.005:0.004),0.06,1.15);
    lx=e.clientX;ly=e.clientY;lastT=performance.now();
    camDragUntil=performance.now()+1400;
    if(e.pointerType==='touch')e.preventDefault();
  },{passive:false});
  function endDrag(e){
    if(!dragging||e.pointerId!==pid)return;
    dragging=false;pid=null;keys.MouseDown=false;
    camDragUntil=performance.now()+1200;
    if(IS_TOUCH&&typeof P!=='undefined'&&P.started&&performance.now()-downT<260&&moved<12){
      btnFlags.jump=true;setTimeout(function(){btnFlags.jump=false;},180);
    }
  }
  /* captura: soltar o dedo em cima de um botão não pode prender o arrasto */
  window.addEventListener('pointerup',endDrag,true);
  window.addEventListener('pointercancel',endDrag,true);
  window.addEventListener('blur',resetDrag);
  document.addEventListener('visibilitychange',function(){if(document.hidden)resetDrag();});
})();
function inputVector(){
  var x=joyVec.x,y=joyVec.y;
  if(keys.KeyA||keys.ArrowLeft)x-=1;
  if(keys.KeyD||keys.ArrowRight)x+=1;
  if(keys.KeyW||keys.ArrowUp)y-=1;
  if(keys.KeyS||keys.ArrowDown)y+=1;
  var len=Math.sqrt(x*x+y*y);
  if(len>1){x/=len;y/=len;}
  return{x:x,y:y,mag:Math.min(1,len)};
}
function cycleCam(){if(typeof SAD!=='undefined'&&SAD.active)return;camMode=(camMode+1)%3;toast(['CÂMERA PERTO','CÂMERA NORMAL','CÂMERA LONGE'][camMode],'',1100);}
function swapCharacter(){
  if(typeof SAD!=='undefined'&&SAD.active)return;
  if(P.inCar){toast('SAIA DO CARRO','Troque de personagem a pé',1400);return;}
  if(typeof actionLock==='function'&&actionLock(300))return; /* dois botões ao mesmo tempo não quebram */
  if(typeof PARTNER_ORDER!=='undefined'){
    if(PARTNER_ORDER.car&&PARTNER_ORDER.car.mode==='partner')PARTNER_ORDER.car.mode='parked';
    PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;PARTNER_ORDER.t=0;
  }
  if(typeof toggleWheel==='function')toggleWheel(false);
  if(typeof togglePartnerBar==='function')togglePartnerBar(false);
  var oldMesh=P.mesh,oldName=P.char==='luna'?'LÚCIA':'JASON';
  P.char=P.char==='luna'?'rafa':'luna';
  P.mesh=P.char==='luna'?luna:rafa;
  P.partner=P.char==='luna'?rafa:luna;
  P.partnerName=P.char==='luna'?'JASON':'LÚCIA';
  P.x=P.mesh.position.x;P.z=P.mesh.position.z;P.heading=P.mesh.rotation.y;
  $('charTag').textContent=P.char==='luna'?'LÚCIA':'JASON';
  updatePlayerHud();
  toast('AGORA É '+(P.char==='luna'?'A LÚCIA':'O JASON'),oldName+' vai te seguir',1600);
  playSample('policeradio',0.3);
}
/* nearestCar: adiantada pro módulo 08 (no arquivo único era hoisted; módulos anteriores já chamam) */
function spawnFleeingDriver(car){
  var pal=Object.assign({},pick(pedPalettes));
  pal.shoes=pick([0xffffff,0x14141c,0xff2e88]);
  var mesh=makePerson(pal);
  var side=car.heading+Math.PI/2;
  var x=car.x+Math.sin(side)*2.3,z=car.z+Math.cos(side)*2.3;
  var spot=safeGroundSpot(x,z,car.x,car.z);
  mesh.position.set(spot.x,groundHeight(spot.x,spot.z),spot.z);
  scene.add(mesh);
  lodRegister(mesh,{near:150,hideOnly:true,dynamic:true});
  var ped={mesh:mesh,heading:side,speed:rand(1.2,1.8),state:'flee',timer:6,
    threatX:P.x,threatZ:P.z,vx:0,vz:0,hp:60};
  peds.push(ped);
  if(peds.length>26){var old=peds.shift();scene.remove(old.mesh);}
  return ped;
}
/* ---- BOTÃO ENTRAR/SAIR (correção 24/12 noite, teste do diretor) ----
   O teste no aparelho reprovou: perto do carro não tinha botão.
   Auditoria do caminho antigo: a visibilidade dependia de TRÊS coisas
   frágeis ao mesmo tempo — classe .show num CSS externo (cache/versão
   desencontrada esconde), raio curto de 5,6 m até o CENTRO do carro
   (food truck/guincho/viatura ficavam de fora ou longe) e o loop
   principal chegar até updateNewSystems sem tropeçar antes. Agora:
   raio generoso até a CARROCERIA, qualquer carro parado/dirigível
   (viatura parada inclusive), motivo curto na tela quando não dá
   (destroço/rápido/bloqueio), visibilidade forçada pelo próprio JS
   com estilo inline e um vigia por intervalo independente do loop. */
var CAR_ENTER_EDGE=5.5; /* metros da carroceria, não do centro */
function carEdgeDist(c){
  var dx=P.x-c.x,dz=P.z-c.z;
  var fx=Math.sin(c.heading),fz=Math.cos(c.heading);
  var along=dx*fx+dz*fz,lat=dx*fz-dz*fx;
  var hl=((c.dims&&c.dims.len)||4.9)/2,hw=((c.dims&&c.dims.wid)||2.1)/2;
  var ex=Math.max(Math.abs(along)-hl,0),ez=Math.max(Math.abs(lat)-hw,0);
  return Math.sqrt(ex*ex+ez*ez);
}
function carEnterState(){
  if(P.inCar)return{show:true,label:'SAIR',car:P.inCar,exit:true,reason:null};
  var best=null,bd=CAR_ENTER_EDGE,near=null,nd=CAR_ENTER_EDGE;
  cars.forEach(function(c){
    var d=carEdgeDist(c);
    if(d<nd){nd=d;near=c;}
    var ok=!c.wrecked&&c.mode!=='roadblock'&&
      !(c.mode==='police'&&Math.abs(c.speed)>3)&&
      !(c.mode==='traffic'&&Math.abs(c.speed)>10);
    if(ok&&d<bd){bd=d;best=c;}
  });
  if(best)return{show:true,label:'ENTRAR',car:best,exit:false,reason:null,edge:bd};
  if(near){
    var reason=near.wrecked?'DESTROÇO':(near.mode==='roadblock'?'BLOQUEIO':
      (near.mode==='police'?'VIATURA':'RÁPIDO!'));
    return{show:true,label:reason,car:near,exit:false,reason:reason,edge:nd};
  }
  return{show:false,label:'ENTRAR',car:null,exit:false,reason:null};
}
function updateCarButton(){
  var ba=$('btnAction');
  if(!ba||typeof P==='undefined')return;
  var touchUI=IS_TOUCH||((navigator.maxTouchPoints||0)>0&&
    Math.min(window.innerWidth,window.innerHeight)<860);
  var blocked=!P.started||P.dead||escOpen||garageOpen||
    (typeof CUT!=='undefined'&&CUT&&CUT.active)||
    (typeof SAD!=='undefined'&&SAD&&SAD.active)||
    document.body.classList.contains('photoMode');
  if(!touchUI||blocked){
    ba.classList.remove('show');
    if(ba.style.display!=='none')ba.style.display='none';
    return;
  }
  /* aparelho de toque detectado como PC: a interface de toque assume,
     senão body.pc esconde #touch inteiro e o botão some com ele */
  if(document.body.classList.contains('pc')){
    document.body.classList.remove('pc');
    document.body.classList.add('mobile');
  }
  var touchEl=$('touch');
  if(touchEl&&P.started){
    touchEl.classList.add('on');
    document.body.classList.add('playing');
  }
  var st=carEnterState();
  if(!st.show){
    ba.classList.remove('show','exit');
    if(ba.style.display!=='none')ba.style.display='none';
    return;
  }
  var short=document.body.classList.contains('shortApp');
  var size=short?72:92;
  ba.classList.add('show');
  ba.classList.toggle('exit',!!st.exit);
  if(ba.textContent!==st.label)ba.textContent=st.label;
  ba.setAttribute('aria-label',st.exit?'Sair do carro':
    (st.reason?'Não dá pra entrar: '+st.label.toLowerCase():'Entrar no carro'));
  /* estilo inline de propósito: botão não some por CSS em cache,
     regra antiga ou pai escondido — quem manda é este estado */
  var s=ba.style;
  s.display='flex';s.position='fixed';s.zIndex='42';
  s.visibility='visible';s.opacity='1';s.pointerEvents='auto';
  s.alignItems='center';s.justifyContent='center';s.textAlign='center';
  s.width=size+'px';s.height=size+'px';s.borderRadius='50%';
  s.right=(short?10:100)+'px';
  s.bottom='calc('+(short?84:14)+'px + max(env(safe-area-inset-bottom,0px),var(--bottom-padding,0px)))';
  s.fontSize=(st.reason?13:(short?15:17))+'px';s.fontWeight='800';
  s.color='#fff';s.border='3px solid #ffd23e';
  s.background=st.exit?'rgba(200,30,60,.92)':
    (st.reason?'rgba(70,60,80,.88)':'rgba(255,46,136,.92)');
  s.boxShadow='0 8px 26px rgba(0,0,0,.6)';
}
/* vigia independente: mesmo se um quadro do loop tropeçar antes de
   atualizar a interface, o botão continua certo 5x por segundo */
setInterval(function(){try{updateCarButton();}catch(e){}},200);
window.addEventListener('pointerdown',function(e){
  if(e.pointerType==='touch'&&!IS_TOUCH){
    IS_TOUCH=true;
    document.body.classList.remove('pc');
    document.body.classList.add('mobile');
    if(typeof P!=='undefined'&&P.started){
      $('touch').classList.add('on');
      document.body.classList.add('playing');
    }
    updateCarButton();
  }
},true);
/* entrar no carro (otimização do diretor): a tela escurece, o jogo cai
   pra 320p durante a ação de entrar e, já sentado, sai do preto de
   volta pra qualidade do monitor */
var carEnterFx={active:false};
function toggleCar(){
  if(P.dead||(typeof SAD!=='undefined'&&SAD.active))return;
  if(carEnterFx.active||mapResetting)return;
  if(P.inCar){
    var car=P.inCar;
    if(Math.abs(car.speed)>9&&!car.flipped){toast('MUITO RÁPIDO!','Freie antes de sair do carro',1400);return;}
    P.mesh.scale.y=1;poseReset(P.mesh);poseReset(P.partner);
    P.inCar=null;car.mode='parked';car.speed=0;P.lastCar=car;
    if(!SETTINGS.allDetailed&&car!==heroCar&&!car.super)setCarDetail(car,false); /* modo detalhado desligado: saiu, volta a ser simples */
    var side=car.heading+Math.PI/2;
    /* bug: sair do carro podia jogar o jogador dentro de parede/prédio ou na água */
    var ex=car.x+Math.sin(side)*2.1,ez=car.z+Math.cos(side)*2.1;
    if(pointInCollider(ex,ez,0.55)||(isWater(ex,ez)&&groundHeight(ex,ez)<-0.15)){
      var ax=car.x-Math.sin(side)*2.1,az=car.z-Math.cos(side)*2.1;
      if(!pointInCollider(ax,az,0.55)&&!(isWater(ax,az)&&groundHeight(ax,az)<-0.15)){ex=ax;ez=az;side+=Math.PI;}
    }
    P.x=ex;P.z=ez;
    P.heading=car.heading;P.mesh.visible=true;P.partner.visible=true;P.mesh.rotation.x=0;P.partner.rotation.x=0;
    /* sócio desce do outro lado — mas nunca dentro de parede/água */
    var pSpot=safeGroundSpot(car.x-Math.sin(side)*2.1,car.z-Math.cos(side)*2.1,P.x,P.z);
    P.partner.position.set(pSpot.x,groundHeight(pSpot.x,pSpot.z),pSpot.z);
    sfx('door');updateTouchLabels();updateCarButton();
  }else{
    var st=carEnterState(); /* mesmo estado que o botão ENTRAR mostra */
    var car2=st.reason?null:st.car;
    if(!car2){
      if(st.reason==='DESTROÇO')toast('💥 DESTROÇO','Esse veículo explodiu — não anda mais, sócio',2400);
      else if(st.reason==='RÁPIDO!')toast('MUITO RÁPIDO!','Espera ele frear no semáforo pra roubar em movimento',2200);
      else if(st.reason==='VIATURA')toast('🚔 VIATURA EM MOVIMENTO','Espera ela parar pra tomar o carro',2200);
      else if(st.reason==='BLOQUEIO')toast('🚧 BLOQUEIO','Esse carro tá fechando a rua — pega outro',2200);
      return;
    }
    carEnterFx.active=true;
    var f=$('fadeBlack');f.style.transition='opacity .30s ease';f.classList.add('on');
    applyQuality(); /* cai pra 320p já no escurecimento (effPR) */
    setTimeout(function(){
      if(!P.dead&&!P.inCar&&carEdgeDist(car2)<CAR_ENTER_EDGE+2)doEnterCar(car2);
      setTimeout(function(){
        carEnterFx.active=false;
        applyQuality(); /* saiu do preto: qualidade do monitor de volta */
        f.classList.remove('on');
        setTimeout(function(){f.style.transition='';},340);
      },280);
    },350);
  }
}
function doEnterCar(car2){
    var wasTraffic=car2.mode==='traffic';
    var wasPolice=car2.mode==='police';
    if(typeof stopCarAlarm==='function')stopCarAlarm(car2); /* entrou: alarme cala */
    if(wasPolice){ /* tomou a viatura parada: sai da perseguição, policial desce */
      var pi=police.indexOf(car2);if(pi>=0)police.splice(pi,1);
      spawnFleeingDriver(car2);
      if(typeof spawnFootCop==='function')spawnFootCop(car2.x+2.4,car2.z+1.5,{chase:true});
    }
    if(car2.mode==='partner'){ /* pegou o carro do sócio: ele volta a seguir */
      PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;PARTNER_ORDER.t=0;
    }
    setCarDetail(car2,true); /* carro do jogador: o mais detalhado, com interior */
    if(wasTraffic)spawnFleeingDriver(car2); /* dono sai correndo (ou ligando pra polícia) */
    P.inCar=car2;car2.mode='player';P.lastCar=car2;flatTire=0;car2.speed*=0.35;
    P.mesh.visible=car2.type==='moto';
    P.partner.visible=car2.type==='moto'&&PARTNER_ORDER.mode!=='decoy';
    if(typeof toggleWheel==='function')toggleWheel(false);
    if(typeof togglePartnerBar==='function')togglePartnerBar(false);
    COVER.on=false;
    camYaw=car2.heading+Math.PI;
    sfx('door');
    if(car2.owner!=='player'){
      P.crimeCd=0;
      addWanted(wasPolice?2:(wasTraffic?2:1),wasPolice?'Você tomou uma viatura!':(wasTraffic?'Você roubou um veículo em movimento, com o dono dentro!':'Veículo roubado! A polícia foi acionada'));
      if(wasTraffic)toast('SAI DO CARRO!','Você tomou o veículo na marra',1800);
      crimeWitness(P.x,P.z,22,'hit');
    }else if(car2===heroCar)toast('💗 CARRO DA LÚCIA','É seu também, sócio — ♪ NEON FM 98.1 no rádio',1800);
    else if(car2.super)toast('🏎️ SUPERCARRO','O raro das 17h05! Leva pra garagem do Júlio',2200);
    else toast('SEU CARRO','♪ NEON FM 98.1 no rádio',1400);
    updateTouchLabels();updateCarButton(); /* SAIR na tela já, sem esperar o loop */
}
function updateTouchLabels(){
  /* rótulo/visibilidade do ENTRAR/SAIR é do updateCarButton (estado
     único) — aqui só os outros botões, pra um não apagar o outro */
  if(P.inCar){
    $('btnJump').textContent='FREIO';
    $('btnRun').textContent='TURBO';
    $('speedo').style.display='block';
  }else{
    $('btnJump').textContent='PULAR';
    $('btnRun').textContent='CORRER';
    $('speedo').style.display='none';
  }
  updateCarButton();
}
/* ================= physics helpers ================= */
function collideBoundary(obj,r){
  /* parede invisível tracejada: mar (leste/sul) */
  if(obj.x>388&&obj.z>-78)obj.x=388;
  if(obj.z>203&&obj.x>-98)obj.z=203;
  /* parede invisível nas montanhas do norte (com brecha na rodovia) */
  var northWall=NORTH_WALL;
  if(obj.x>-444&&obj.x<248&&!(obj.x>-134&&obj.x<-86)){
    for(var i=0;i<northWall.length-1;i++){
      var a=northWall[i],b=northWall[i+1];
      if(obj.x>=a[0]&&obj.x<=b[0]){
        var wz=lerp(a[1],b[1],(obj.x-a[0])/(b[0]-a[0]));
        /* só barra quem vem do sul: quem já passou pela brecha da rodovia
           e tá nas terras do norte não é teleportado de volta */
        if(obj.z<wz&&obj.z>wz-28)obj.z=wz;
        break;
      }
    }
  }
  /* parede invisível a sudoeste (com brecha na rodovia sul) */
  var swWall=SW_WALL;
  if(obj.z>30&&obj.z<218&&!(obj.x>-168&&obj.x<-134)){
    for(var j=0;j<swWall.length-1;j++){
      var c=swWall[j],d=swWall[j+1];
      if(obj.z>=c[0]&&obj.z<=d[0]){
        var wx=lerp(c[1],d[1],(obj.z-c[0])/(d[0]-c[0]));
        if(obj.x<wx&&obj.x>wx-28)obj.x=wx;
        break;
      }
    }
  }
  /* limite vermelho do mapa */
  if(!pointInPoly(obj.x,obj.z,MAP_LIMIT)){
    var best=null,bd=1e12;
    for(var k=0;k<MAP_LIMIT.length;k++){
      var p1=MAP_LIMIT[k],p2=MAP_LIMIT[(k+1)%MAP_LIMIT.length];
      var dx=p2[0]-p1[0],dz=p2[1]-p1[1],L=dx*dx+dz*dz;
      var t=L?clamp(((obj.x-p1[0])*dx+(obj.z-p1[1])*dz)/L,0,1):0;
      var px=p1[0]+dx*t,pz=p1[1]+dz*t,dd=(obj.x-px)*(obj.x-px)+(obj.z-pz)*(obj.z-pz);
      if(dd<bd){bd=dd;best={x:px,z:pz};}
    }
    if(!best)return; /* posição NaN não derruba o frame inteiro */
    var cx=-best.x,cz=-best.z,cl=Math.sqrt(cx*cx+cz*cz)||1;
    obj.x=best.x+cx/cl*(r+1.2);obj.z=best.z+cz/cl*(r+1.2);
  }
}
var colliderGrid=null;
function collidersNear(x,z){
  if(!colliderGrid){
    colliderGrid={};
    colliders.forEach(function(c){
      var ext=c.rot?Math.sqrt(c.hw*c.hw+c.hd*c.hd):0; /* colisor girado: grade cobre a diagonal */
      var x0=Math.floor((c.x-(ext||c.hw)-3)/28),x1=Math.floor((c.x+(ext||c.hw)+3)/28);
      var z0=Math.floor((c.z-(ext||c.hd)-3)/28),z1=Math.floor((c.z+(ext||c.hd)+3)/28);
      for(var gx=x0;gx<=x1;gx++)for(var gz=z0;gz<=z1;gz++){
        var k=gx+','+gz;
        (colliderGrid[k]||(colliderGrid[k]=[])).push(c);
      }
    });
  }
  return colliderGrid[Math.floor(x/28)+','+Math.floor(z/28)]||[];
}
function collideCircle(obj,r){
  var hit=false;
  /* duas passadas: sair de um prédio empurrado pra dentro do vizinho
     (canto entre dois colisores) resolvia só no frame seguinte, vibrando */
  for(var pass=0;pass<2;pass++){
  var passHit=false;
  var near=collidersNear(obj.x,obj.z);
  for(var i=0;i<near.length;i++){
    var c=near[i];
    if(c.pump&&!c.pump.alive)continue; /* bomba explodida não é parede invisível */
    if(c.densityFrac&&c.densityFrac>mobileDensityFrac()+0.001)continue; /* arvore/pedra cortada pelo degrau: sem parede invisivel */
    var dx=obj.x-c.x,dz=obj.z-c.z;
    var reach=(c.rot?Math.sqrt(c.hw*c.hw+c.hd*c.hd):Math.max(c.hw,c.hd))+r+2;
    if(Math.abs(dx)>reach||Math.abs(dz)>reach)continue;
    /* colisor girado (casa/banco/muro torto): resolve no espaço local dele,
       senão atravessava a ponta e batia em parede invisível do lado */
    var lx=dx,lz=dz,cs=1,sn=0;
    if(c.rot){cs=Math.cos(c.rot);sn=Math.sin(c.rot);lx=dx*cs-dz*sn;lz=dx*sn+dz*cs;}
    var nx=clamp(lx,-c.hw,c.hw),nz=clamp(lz,-c.hd,c.hd);
    var ddx=lx-nx,ddz=lz-nz,d2=ddx*ddx+ddz*ddz;
    if(d2<r*r){
      hit=true;passHit=true;
      if(d2<0.0001){
        var pushX=c.hw+r-Math.abs(lx),pushZ=c.hd+r-Math.abs(lz);
        if(pushX<pushZ)lx=(lx>=0?1:-1)*(c.hw+r);
        else lz=(lz>=0?1:-1)*(c.hd+r);
      }else{
        var d=Math.sqrt(d2);
        lx=nx+ddx/d*r;lz=nz+ddz/d*r;
      }
      obj.x=c.x+lx*cs+lz*sn;obj.z=c.z-lx*sn+lz*cs;
    }
  }
  if(!passHit)break;
  }
  collideBoundary(obj,r);
  return hit;
}
/* ponto seguro perto de (x,z) pro sócio nascer: fora de parede e fora da
   água funda; se o lugar pedido não presta, cai pro ponto de reserva */
function safeGroundSpot(x,z,fallbackX,fallbackZ){
  var p={x:x,z:z};collideCircle(p,0.55);
  if(isWater(p.x,p.z)&&groundHeight(p.x,p.z)<-0.15){p.x=fallbackX;p.z=fallbackZ;collideCircle(p,0.55);}
  return p;
}
function angleLerp(a,b,t){
  var d=(b-a)%(Math.PI*2);
  if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;
  return a+d*t;
}
/* rede de segurança anti-bug: se alguma conta gerar NaN/infinito ou valor
   fora do limite, o jogo se recupera no mesmo frame em vez de congelar
   com o personagem sumido e erro repetindo pra sempre */
function sanityGuard(){
  if(!isFinite(P.x+P.z+P.y+P.heading+P.speed)){
    if(P.inCar){P.inCar.mode='parked';P.inCar.speed=0;P.inCar=null;}
    P.x=MANSION.spawnX;P.z=MANSION.spawnZ;P.y=groundHeight(P.x,P.z);
    P.heading=0.85;P.speed=0;P.spinVel=0;P.jumpY=0;P.vy=0;
    P.mesh.visible=true;P.partner.visible=true;syncMeshes(0);
    camYaw=P.heading+Math.PI;
    toast('⚠️ QUASE QUEBROU','Neon Bay te devolveu pra mansão, sócio',2400);
  }
  if(!isFinite(P.health))P.health=100;
  if(!isFinite(P.armor))P.armor=0;
  if(!isFinite(P.money))P.money=0;
  P.health=clamp(P.health,0,100);P.armor=clamp(P.armor,0,100);
  P.money=Math.max(0,Math.round(P.money));P.wanted=clamp(Math.round(P.wanted)||0,0,6);
  cars.forEach(function(c){
    if(!isFinite(c.x+c.z+c.heading+c.speed)){c.speed=0;c.heading=0;resetCarToRoad(c,false);}
    c.health=clamp(isFinite(c.health)?c.health:100,0,100);
    c.speed=clamp(c.speed,-14,80);
    if(!isFinite(c.rollAngle))c.rollAngle=0;
    if(!isFinite(c.rollVel))c.rollVel=0;
    if(!isFinite(c.airY))c.airY=0;
    c.rollAngle=clamp(c.rollAngle,-Math.PI,Math.PI);
    if(c.susp&&!isFinite(c.susp.pitch+c.susp.roll+c.susp.pVel+c.susp.rVel+c.susp.yVel))c.susp=null;
  });
  if(!isFinite(gameMinutes))gameMinutes=15*60;
  if(typeof WEAPONS!=='undefined')Object.keys(WEAPONS).forEach(function(k){
    if(WEAPONS[k].ammo!==Infinity&&!isFinite(WEAPONS[k].ammo))WEAPONS[k].ammo=24;
    if(WEAPONS[k].ammo!==Infinity)WEAPONS[k].ammo=Math.max(0,Math.round(WEAPONS[k].ammo));
  });
  if(typeof PARTNER_ORDER!=='undefined'&&!isFinite(PARTNER_ORDER.t))PARTNER_ORDER.t=0;
}
/* ===== limite do mapa = reset pra mansão (diretor) =====
   Encostou no limite — linha vermelha da planta OU parede invisível
   (mar a leste/sul, montanhas do norte, sudoeste) — a tela escurece e
   o player nasce de volta na mansão. O N do minimapa marca o norte,
   mas ninguém chega lá: o reset devolve antes. */
var mapResetting=false,mapResetCdUntil=0;
function distToMapLimit(x,z){
  var bd=1e12;
  for(var k=0;k<MAP_LIMIT.length;k++){
    var p1=MAP_LIMIT[k],p2=MAP_LIMIT[(k+1)%MAP_LIMIT.length];
    var dx=p2[0]-p1[0],dz=p2[1]-p1[1],L=dx*dx+dz*dz;
    var t=L?clamp(((x-p1[0])*dx+(z-p1[1])*dz)/L,0,1):0;
    var px=p1[0]+dx*t,pz=p1[1]+dz*t;
    var dd=(x-px)*(x-px)+(z-pz)*(z-pz);
    if(dd<bd)bd=dd;
  }
  return Math.sqrt(bd);
}
function atMapLimit(){
  if(!pointInPoly(P.x,P.z,MAP_LIMIT))return true;
  if(distToMapLimit(P.x,P.z)<2.4)return true;      /* linha vermelha */
  if(P.x>=387.4&&P.z>-78)return true;              /* parede do mar (leste) */
  if(P.z>=202.4&&P.x>-98)return true;              /* parede do mar (sul) */
  if(P.x>-444&&P.x<248&&!(P.x>-134&&P.x<-86)){     /* montanhas do norte */
    for(var i=0;i<NORTH_WALL.length-1;i++){
      var a=NORTH_WALL[i],b=NORTH_WALL[i+1];
      if(P.x>=a[0]&&P.x<=b[0]){
        var wz2=lerp(a[1],b[1],(P.x-a[0])/(b[0]-a[0]));
        if(P.z<=wz2+0.7&&P.z>wz2-6)return true; /* so encostando na parede; banda larga resetava em area jogavel */
        break;
      }
    }
  }
  if(P.z>30&&P.z<218&&!(P.x>-168&&P.x<-134)){      /* sudoeste */
    for(var j=0;j<SW_WALL.length-1;j++){
      var c=SW_WALL[j],d=SW_WALL[j+1];
      if(P.z>=c[0]&&P.z<=d[0]){
        var wx2=lerp(c[1],d[1],(P.z-c[0])/(d[0]-c[0]));
        if(P.x<=wx2+0.7&&P.x>wx2-6)return true;
        break;
      }
    }
  }
  return false;
}
function checkMapLimit(){
  if(!P.started||P.dead||mapResetting||garageOpen)return;
  if(typeof carEnterFx!=='undefined'&&carEnterFx.active)return;
  if(typeof CUT!=='undefined'&&CUT.active)return;
  if(typeof SAD!=='undefined'&&SAD.active)return;
  if(typeof sideMoveLocked==='function'&&sideMoveLocked())return;
  if(performance.now()<mapResetCdUntil)return;
  if(!atMapLimit())return;
  mapResetting=true;
  var f=$('fadeBlack');f.style.transition='opacity .38s ease';f.classList.add('on');
  toast('🧭 LIMITE DO MAPA','Daqui não passa, sócio — reset pra mansão',3200);
  setTimeout(function(){
    /* o carro atual vai junto e estaciona na frente da mansão;
       o player nasce dentro dela, com o sócio do lado */
    var bringCar=P.inCar||(P.lastCar&&!P.lastCar.wrecked?P.lastCar:null);
    if(bringCar){
      var car=bringCar;
      car.mode='parked';car.speed=0;car.steer=0;car.rollAngle=0;car.rollVel=0;car.airY=0;car.flipped=false;
      car.x=MANSION.carX;car.z=MANSION.carZ+8;car.heading=0.7;
      car.mesh.position.set(car.x,groundHeight(car.x,car.z),car.z);
      car.mesh.rotation.set(0,car.heading,0);
      if(!SETTINGS.allDetailed&&car!==heroCar&&!car.super)setCarDetail(car,false);
      P.inCar=null;P.lastCar=car;
      setTimeout(function(){toast('🚗 TEU CARRO VEIO JUNTO','Tá estacionado na frente da mansão',3200);},700);
    }
    P.x=MANSION.spawnX;P.z=MANSION.spawnZ;P.y=groundHeight(P.x,P.z);
    P.jumpY=0;P.vy=0;P.speed=0;P.spinVel=0;P.shake=0;P.heading=0.85;
    P.mesh.visible=true;P.partner.visible=true;
    P.mesh.rotation.x=0;P.partner.rotation.x=0;P.mesh.scale.y=1;
    if(typeof PARTNER_ORDER!=='undefined'){PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;PARTNER_ORDER.wp=null;PARTNER_ORDER.t=0;}
    var pSpot=safeGroundSpot(P.x+2.6,P.z+2.2,P.x,P.z);
    P.partner.position.set(pSpot.x,groundHeight(pSpot.x,pSpot.z),pSpot.z);
    camYaw=P.heading+Math.PI;
    camPos.set(P.x+Math.sin(camYaw)*9,P.y+4.6,P.z+Math.cos(camYaw)*9);
    syncMeshes(0);updateTouchLabels();saveGame(true);
    mapResetCdUntil=performance.now()+3000;
    setTimeout(function(){
      f.classList.remove('on');
      setTimeout(function(){f.style.transition='';mapResetting=false;},430);
    },260);
  },430);
}
function syncMeshes(dt){
  P.mesh.position.set(P.x,P.y,P.z);
  P.mesh.rotation.y=P.heading;
  /* sombra de contato do jogador fica no chão no pulo (não sobe junto) */
  var blob=P.mesh.userData&&P.mesh.userData.blob;
  if(blob){
    if(blob.userData.groundY===undefined)blob.userData.groundY=blob.position.y;
    var air=Math.max(0,P.jumpY||0);
    blob.position.y=blob.userData.groundY-air;
    var entry=blob.userData.blobEntry;
    if(entry){
      var k=clamp(1-air*0.35,0.4,1);
      if(Math.abs((entry.airK===undefined?1:entry.airK)-k)>0.02){
        entry.airK=k;
        entry.mat.opacity=clamp(entry.base*contactShadowFactor()*k,0,0.92);
      }
    }
  }
}
