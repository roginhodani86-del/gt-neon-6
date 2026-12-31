/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 16 de 19
   Cutscene de abertura
   ------------------------------------------------------------
   Abertura cinematográfica e a fuga.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= cutscene de abertura (história) =================
   Rafa arromba o carro da Luna, o xerife de bigode chega com a lanterna,
   os dois fingem ser namorados, a placa entrega o dono do outro lado de
   Miami e começa a fuga — tiros nos pneus, câmera no banco de trás,
   fade out e o jogo nasce dentro da mansão. Vozes gravadas + legendas pt-BR. */
var CUT={active:false,t:0,step:0,steps:[],audio:null,u:0,dist:0,sirenVol:0,engineVol:0,engineRate:1,skidVol:0,
  sheriff:null,policeCar:null,flash:null,flashCone:null,flashSpot:null,flare:null,interior:null,shell:null,
  sparks:null,smoke:[],muzzle:null,tracer:null,skipPending:false,onDone:null,shotT:0,tireHit:false};
var CUT_LINES={
 1:{who:'JASON',color:'#2effc4',file:'assets/voices/01-rafa.mp3',text:'Calma... só mais um fio e essa belezinha é minha.'},
 2:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/02-luna.mp3',text:'Ei! Tira a mão do meu carro!'},
 3:{who:'JASON',color:'#2effc4',file:'assets/voices/03-rafa.mp3',text:'Seu? Ele tava aqui sozinho, pedindo pra ser roubado.'},
 4:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/04-luna.mp3',text:'Você quebrou a porta! Tem noção do prejuízo?'},
 5:{who:'JASON',color:'#2effc4',file:'assets/voices/05-rafa.mp3',text:'A gente rouba outro melhor e pronto. Você também é criminosa, né?'},
 6:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/06-luna.mp3',text:'Eu sou profissional. Você é um desastre de boné.'},
 7:{who:'XERIFE',color:'#ffd23e',file:'assets/voices/07-xerife.mp3',text:'Parados! Os dois. Mãos onde eu possa ver.'},
 8:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/08-luna.mp3',text:'Amor, fala pra ele. A gente só tava brigando pra ver quem dirige.'},
 9:{who:'JASON',color:'#2effc4',file:'assets/voices/09-rafa.mp3',text:'É... isso aí. Namorados. A gente briga, mas se ama. Né, amor?'},
 10:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/10-luna.mp3',text:'Viu, xerife? Crise de casal. Nada pra ver aqui.'},
 11:{who:'XERIFE',color:'#ffd23e',file:'assets/voices/11-xerife.mp3',text:'Central... confere essa placa pra mim.'},
 12:{who:'XERIFE',color:'#ffd23e',file:'assets/voices/12-xerife.mp3',text:'Então por que a placa tá no nome de um homem do outro lado de Miami?'},
 13:{who:'JASON',color:'#2effc4',file:'assets/voices/13-rafa.mp3',text:'Amor... a gente corre?'},
 14:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/14-luna.mp3',text:'Entra no carro. Agora!'},
 15:{who:'XERIFE',color:'#ffd23e',file:'assets/voices/15-xerife.mp3',text:'Parados! Último aviso!'},
 16:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/16-luna.mp3',text:'Segura firme!'},
 17:{who:'JASON',color:'#2effc4',file:'assets/voices/17-rafa.mp3',text:'Concordo! Totalmente concordo!'},
 18:{who:'JASON',color:'#2effc4',file:'assets/voices/18-rafa.mp3',text:'Tá bom... prazer, eu sou o Jason. Você sempre dirige assim?'},
 19:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/19-luna.mp3',text:'Lúcia. E você sempre rouba o carro errado?'},
 20:{who:'JASON',color:'#2effc4',file:'assets/voices/20-rafa.mp3',text:'Só quando a dona é você. Isso foi destino, concordo.'},
 21:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/21-luna.mp3',text:'Destino não. Prejuízo. Você vai me ajudar a pagar cada centavo.'},
 22:{who:'JASON',color:'#2effc4',file:'assets/voices/22-rafa.mp3',text:'Fechado. Eu conheço um trabalho grande. Dinheiro de verdade.'},
 23:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/23-luna.mp3',text:'Então escuta, Jason: a partir de hoje, é do meu jeito.'},
 24:{who:'JASON',color:'#2effc4',file:'assets/voices/24-rafa.mp3',text:'Do seu jeito. Concordo. Totalmente.'},
 25:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/25-luna.mp3',text:'Bem-vindo à mansão, sócio. E não quebra nada.'},
 26:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/26-luna.mp3',text:'Então, você está pronto?'},
 27:{who:'JASON',color:'#2effc4',file:'assets/voices/27-rafa.mp3',text:'Sim.'}
};
var cutAudios={};
/* vozes preguiçosas: nascem na fila do preloadVoices, depois do menu —
   27 <audio> na abertura disputavam rede/CPU com a montagem do mundo */
function ensureCutAudio(n){
  if(!cutAudios[n]&&CUT_LINES[n]){
    try{var a=new Audio(CUT_LINES[n].file);a.preload='metadata';cutAudios[n]=a;}catch(e){}
  }
  return cutAudios[n];
}
/* pré-carrega as falas em fila (uma a cada 260ms) depois da abertura, pra
   nenhuma fala precisar baixar/decodificar no meio da cutscene — no aparelho
   fraco era aí que a fala pulava. Em fila pra não pesar de uma vez. */
var voicesPreloaded=false;
function preloadVoices(){
  var boot=window.__gtBoot;
  if(boot&&!boot.ready){boot.audioWanted=true;return;} /* vozes só depois do menu/mundo pronto */
  if(voicesPreloaded)return;voicesPreloaded=true;
  /* fila em ordem da história: as 10 primeiras falas (a briga e o xerife)
     vêm rápido, o resto espaçado; as broncas de batida vão no fim da fila.
     No LG K12+ baixar tudo de uma vez engasgava a renderização. */
  Object.keys(CUT_LINES).forEach(function(n,i){
    setTimeout(function(){
      var a=ensureCutAudio(n);
      try{if(a&&a.readyState<3){a.preload='auto';a.load();}}catch(e){}
    },i<10?i*150:1500+(i-10)*320);
  });
  Object.keys(BANTER).forEach(function(k,i){
    setTimeout(function(){
      var a=ensureBanterAudio(k);
      try{if(a&&a.readyState<3){a.preload='auto';a.load();}}catch(e){}
    },7200+i*500);
  });
}
var CUT_CAR={x:-42,z:100,h:2.43};
/* rota da fuga longa de propósito (~990m): praia -> ponte -> rodovia norte
   rumo ao oeste. A conversa no banco de trás dura ~32s; a rota antiga acabava
   no meio dela e o carro congelava. Nunca encurtar sem recalcular as falas. */
var chaseCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-42,0,100),new THREE.Vector3(-30,0,94),new THREE.Vector3(-2,0,72),
  new THREE.Vector3(30,0,55),new THREE.Vector3(62,0,38),new THREE.Vector3(92,0,27),
  new THREE.Vector3(118,0,30),new THREE.Vector3(150,0,34),new THREE.Vector3(190,0,24),
  new THREE.Vector3(208,0,24),new THREE.Vector3(184,0,22),new THREE.Vector3(166,0,14),
  new THREE.Vector3(158,0,-8),new THREE.Vector3(150,0,-38),new THREE.Vector3(146,0,-58),
  new THREE.Vector3(118,0,-72),new THREE.Vector3(60,0,-76),new THREE.Vector3(0,0,-62),
  new THREE.Vector3(-80,0,-46),new THREE.Vector3(-160,0,-26),new THREE.Vector3(-226,0,-2),
  new THREE.Vector3(-262,0,0),new THREE.Vector3(-355,0,-18),new THREE.Vector3(-445,0,-8)
],false,'catmullrom',0.5);
var chaseLen=chaseCurve.getLength();
function cutSmooth(k){k=clamp(k,0,1);return k*k*(3-2*k);}
function cutLocal(car,lx,lz){
  var s=Math.sin(car.h!==undefined?car.h:car.heading),c=Math.cos(car.h!==undefined?car.h:car.heading);
  return{x:car.x+c*lx+s*lz,z:car.z-s*lx+c*lz};
}
function cutCamLocal(lx,ly,lz,lookLx,lookLy,lookLz,shake,fov){
  return function(k){
    var a=cutLocal(CUT_CAR,lx,lz),b=cutLocal(CUT_CAR,lookLx,lookLz);
    return{pos:new THREE.Vector3(a.x,groundHeight(CUT_CAR.x,CUT_CAR.z)+ly,a.z),
           look:new THREE.Vector3(b.x,groundHeight(CUT_CAR.x,CUT_CAR.z)+lookLy,b.z),shake:shake||0,fov:fov||55};
  };
}
/* camera com intencao (30/12, diretor: cutscene neutra/linear):
   dolly acelera e freia de verdade (quintica, nao deslize), anda em
   ARCO (ponto medio deslocado, nunca reta de trilho), o OLHAR chega
   depois da posicao (lag de operador) e assenta com micro-overshoot.
   Alvos ja miram rosto/tronco (GY+1,7); nunca cintura/bunda. */
function cutEaseQuint(k){k=clamp(k,0,1);return k*k*k*(k*(k*6-15)+10);} /* smootherstep: acelera/freia sem tranco no meio */
function cutCamDolly(p1,p2,l1,l2,shake,fov1,fov2){
  var mx=(p1[0]+p2[0])/2,mz=(p1[2]+p2[2])/2;
  var dx=p2[0]-p1[0],dz=p2[2]-p1[2],dl=Math.max(0.01,Math.sqrt(dx*dx+dz*dz));
  var arc=Math.min(0.55,dl*0.10);
  var cx=mx+(-dz/dl)*arc,cz=mz+(dx/dl)*arc,cy=(p1[1]+p2[1])/2+Math.min(0.22,dl*0.035);
  return function(k){
    var e=cutEaseQuint(k);
    var settle=Math.sin(clamp((k-0.82)/0.18,0,1)*Math.PI)*0.012*(k>0.82?1:0);
    var ee=e+settle;
    var eLook=cutEaseQuint(clamp(k*1.18-0.09,0,1)); /* olhar atrasado */
    var a=1-ee;
    return{pos:new THREE.Vector3(a*a*p1[0]+2*a*ee*cx+ee*ee*p2[0],
             a*a*p1[1]+2*a*ee*cy+ee*ee*p2[1],
             a*a*p1[2]+2*a*ee*cz+ee*ee*p2[2]),
           look:new THREE.Vector3(lerp(l1[0],l2[0],eLook),
             lerp(l1[1],l2[1],eLook)+Math.sin(eLook*Math.PI)*0.05,
             lerp(l1[2],l2[2],eLook)),
           shake:shake||0,fov:lerp(fov1||55,fov2||fov1||55,cutSmooth(k))};
  };
}
function setCutCam(cam,time){
  camera.position.copy(cam.pos);
  var sh=cam.shake||0;
  if(sh>0){
    camera.position.x+=Math.sin(time*31.7)*sh*0.14+Math.sin(time*47.3)*sh*0.06;
    camera.position.y+=Math.sin(time*39.1+1.7)*sh*0.11;
    camera.position.z+=Math.cos(time*27.9+0.6)*sh*0.12;
  }
  /* micro-movimento vivo: camadas de frequencias desencontradas na
     posicao E no olhar (operador respirando), nunca camera morta */
  var micro=0.035+sh*0.10;
  camera.position.x+=Math.sin(time*0.83)*micro+Math.sin(time*2.17+1.3)*micro*0.4;
  camera.position.y+=Math.sin(time*1.07+2)*micro*0.8+Math.sin(time*2.71)*micro*0.3;
  camera.position.z+=Math.cos(time*0.61+0.7)*micro*0.7;
  var look=cam.look.clone();
  look.x+=Math.sin(time*0.47+1)*micro*0.9;
  look.y+=Math.sin(time*0.71)*micro*0.55;
  camera.lookAt(look);
  camera.rotation.z+=Math.sin(time*0.53+0.4)*0.006+(sh>0?Math.sin(time*35)*sh*0.02:0);
  var fov=(cam.fov||55)*(camera.aspect<0.8?1.22:(camera.aspect<1.2?1.1:1));
  if(Math.abs(camera.fov-fov)>0.05){camera.fov=fov;camera.updateProjectionMatrix();}
}
function showSubtitle(line){
  if(!line){$('subtitle').classList.remove('show');return;}
  $('subWho').textContent=line.who;$('subWho').style.color=line.color;
  $('subLine').textContent=line.text;
  $('subtitle').classList.add('show');
}
function playCutLine(n){
  var a=ensureCutAudio(n);
  if(CUT.audio){try{CUT.audio.pause();}catch(e){}}
  CUT.audio=a||null;
  if(a){try{a.currentTime=0;a.volume=1;
    if(portraitBlocked){cutAudioWasPlaying=true;return;} /* toca ao deitar, junto da cena */
    var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}}
}
function cutLineDur(n){
  var a=ensureCutAudio(n);
  if(a&&isFinite(a.duration)&&a.duration>0.4)return a.duration;
  return CUT_LINES[n].text.length/12.5;
}
function poseReset(p){
  var u=p.userData;
  u.armL.rotation.set(0,0,0.1);u.armR.rotation.set(0,0,-0.1);
  if(u.foreL)u.foreL.rotation.set(-0.16,0,0);
  if(u.foreR)u.foreR.rotation.set(-0.16,0,0);
  u.legL.rotation.set(0,0,0);u.legR.rotation.set(0,0,0);
  if(u.shinL)u.shinL.rotation.set(0.05,0,0);
  if(u.shinR)u.shinR.rotation.set(0.05,0,0);
  if(u.blob)u.blob.visible=true;
  u.torso.rotation.set(0,0,0);u.head.rotation.set(0,0,0);
  if(u.spine)u.spine.rotation.set(0,0,0);if(u.neck)u.neck.rotation.set(0,0,0);
  if(u.ankleL)u.ankleL.rotation.set(0,0,0);if(u.ankleR)u.ankleR.rotation.set(0,0,0);
  if(u.wristL)u.wristL.rotation.set(0,0,0);if(u.wristR)u.wristR.rotation.set(0,0,0);
  u.punchT=1;u.hitT=1;u.hips.position.set(0,0.98,0);u.hips.rotation.set(0,0,0);
  u.torso.position.set(0,0.12,0);u.torso.scale.set(1,1,1);
  u.armL.position.set(-0.33,0.60,0);u.armR.position.set(0.33,0.60,0);
  p.rotation.x=0;p.rotation.z=0;
}
function poseTalk(p,time,amp){
  var u=p.userData,a=amp||1;
  /* corpo vivo falando: em pe usa a animacao corporal nova (respira,
     troca peso); sentado mantem o assento e so respira/gesticula.
     Bracos da cena sao preservados e ganham balanco de fala. */
  var armL=u.armL.rotation.clone(),armR=u.armR.rotation.clone();
  var foreL=u.foreL?u.foreL.rotation.x:0,foreR=u.foreR?u.foreR.rotation.x:0;
  var headY=u.head.rotation.y;
  if(u.hips.position.y>0.9&&typeof animatePerson==='function')
    animatePerson(p,0,0.016,time);
  else{
    var br=Math.sin(time*1.55);
    u.torso.scale.set(1+br*0.02,1,1+br*0.02);
    u.torso.rotation.z=Math.sin(time*0.9)*0.02*a;
  }
  u.armL.rotation.copy(armL);u.armR.rotation.copy(armR);
  u.armL.rotation.x+=Math.sin(time*4.6)*0.07*a;
  u.armR.rotation.x+=Math.cos(time*5.3)*0.07*a;
  if(u.foreL)u.foreL.rotation.x=foreL+Math.sin(time*6.1)*0.10*a;
  if(u.foreR)u.foreR.rotation.x=foreR+Math.cos(time*5.7)*0.10*a;
  u.head.rotation.y=headY+Math.sin(time*1.9)*0.05*a;
  u.head.rotation.x+=Math.sin(time*7.3)*0.045*a;
  u.head.rotation.z+=Math.sin(time*5.1)*0.04*a;
  u.torso.rotation.y+=Math.sin(time*3.7)*0.05*a;
  u.torso.rotation.x+=Math.sin(time*2.9)*0.025*a;
}
function placePerson(p,x,z,heading){
  p.position.set(x,groundHeight(x,z),z);p.rotation.y=heading;
}
function faceEachOther(a,b){
  a.rotation.y=Math.atan2(b.position.x-a.position.x,b.position.z-a.position.z);
  b.rotation.y=Math.atan2(a.position.x-b.position.x,a.position.z-b.position.z);
}
function walkPerson(p,x1,z1,x2,z2,k,dt,time){
  var e=cutSmooth(k);
  var x=lerp(x1,x2,e),z=lerp(z1,z2,e);
  p.position.set(x,groundHeight(x,z),z);
  if(dist2d(x1,z1,x2,z2)>0.1)p.rotation.y=Math.atan2(x2-x1,z2-z1);
  /* velocidade do corpo acompanha a curva do deslocamento:
     arranca, embala e freia assentando (pes nao patinam no easing) */
  var deriv=6*k*(1-k)/1.5;
  animatePerson(p,k>0.02&&k<0.98?4.6*Math.max(0.25,deriv):0,dt,time);
}
function buildCutProps(){
  if(CUT.sheriff)return;
  CUT.sheriff=makePerson({skin:0xd89a6a,top:0x27355e,bottom:0x1c2440,hair:0x4a3a28,hat:0x6e5238,mustache:0x3a2a1a,badge:true,shoes:0x14141c,sheriff:true,hairStyle:'short',eye:0x2e3a4a});
  CUT.sheriff.visible=false;scene.add(CUT.sheriff);
  /* lanterna: corpo, feixe cônico, luz de verdade e clarão nas caras */
  CUT.flash=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.07,0.3,10),
    new THREE.MeshStandardMaterial({color:0x22222c,roughness:.4,metalness:.7}));
  CUT.flash.visible=false;scene.add(CUT.flash);
  CUT.flashCone=new THREE.Mesh(new THREE.ConeGeometry(1.7,10,20,1,true),
    new THREE.MeshBasicMaterial({color:0xfff2c4,transparent:true,opacity:0.07,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  CUT.flashCone.visible=false;scene.add(CUT.flashCone);
  CUT.flashSpot=new THREE.SpotLight(0xfff2c4,0,26,0.42,0.55,1.2);
  scene.add(CUT.flashSpot);scene.add(CUT.flashSpot.target);
  CUT.flare=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,250,220,0.95)','rgba(255,220,150,0.35)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  CUT.flare.scale.set(1.7,1.7,1);CUT.flare.visible=false;scene.add(CUT.flare);
  /* Interior do banco de trás em escala humana, FECHADO (teto, colunas,
     portas, assoalho, capô): enquanto ele aparece, a casca externa do carro
     fica escondida (setShellVisible), senão os bancos vazam pelo teto baixo
     do esportivo — era o bug do "interior dentro/fora do carro". */
  CUT.shell=heroCar.mesh.children.filter(function(o){
    return (heroCar.mesh.userData.wheels||[]).indexOf(o)<0;
  });
  var g=new THREE.Group();
  var matSeat=new THREE.MeshStandardMaterial({color:0x3a2a6e,roughness:.95});
  var matDash=new THREE.MeshStandardMaterial({color:0x1c1c26,roughness:.6});
  var matTrim=new THREE.MeshStandardMaterial({color:0x2a2a3a,roughness:.85});
  [-0.45,0.45].forEach(function(x){
    box(0.78,0.22,0.8,matSeat,x,0.62,-0.3,g);
    var back=box(0.78,1.0,0.22,matSeat,x,1.05,-0.72,g);back.rotation.x=-0.16;
    box(0.5,0.32,0.16,matSeat,x,1.66,-0.82,g);
  });
  box(1.85,0.08,3.1,matDash,0,0.32,-0.15,g);                 /* assoalho */
  box(1.85,0.09,2.7,matTrim,0,2.2,-0.35,g);                  /* teto interno */
  box(1.85,0.18,0.14,matTrim,0,2.08,0.82,g);                 /* topo do para-brisa */
  box(1.7,0.5,0.55,matDash,0,1.02,0.92,g);
  box(1.7,0.14,0.8,matDash,0,1.3,0.78,g);
  var radioGlow=box(0.55,0.24,0.05,new THREE.MeshBasicMaterial({color:0xff2e88}),0,1.08,0.63,g);radioGlow.castShadow=false;
  var wheel=new THREE.Mesh(new THREE.TorusGeometry(0.27,0.045,8,22),matDash);
  wheel.position.set(-0.45,1.12,0.62);wheel.rotation.x=-0.5;g.add(wheel);
  CUT.steering=wheel;
  box(0.42,0.42,1.15,matDash,0,0.72,0.05,g);
  var mirror=box(0.62,0.2,0.05,new THREE.MeshBasicMaterial({color:0xbfeaff}),0,1.82,0.74,g);mirror.castShadow=false;
  [-0.92,0.92].forEach(function(x){
    var pillar=box(0.11,1.35,0.11,matTrim,x,1.62,0.78,g);pillar.rotation.x=0.42;
    box(0.09,1.05,2.3,matTrim,x,0.85,-0.2,g);                /* painel da porta */
    box(0.1,0.09,2.3,heroCar.paintMat,x,1.4,-0.2,g);        /* friso na cor do carro */
    box(0.1,1.5,0.12,matTrim,x,1.45,-1.55,g);                /* coluna traseira */
  });
  var hood=box(1.82,0.07,1.8,heroCar.paintMat,0,1.0,1.85,g);hood.rotation.x=0.13;
  box(1.8,0.7,0.35,matSeat,0,0.72,-1.62,g);                  /* banco de trás */
  g.visible=false;g.userData.noDeform=true;heroCar.mesh.add(g);CUT.interior=g;
  /* faíscas do pneu, fumaça, clarão do tiro e traçante */
  var n=90,pos=new Float32Array(n*3);
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  CUT.sparks=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffc93e,size:0.14,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  CUT.sparks.visible=false;CUT.sparkVel=[];CUT.sparkLife=0;scene.add(CUT.sparks);
  for(var i=0;i<10;i++){
    var sm=new THREE.Sprite(new THREE.SpriteMaterial({map:puffTexture(),color:0x9a9ab0,transparent:true,opacity:0,depthWrite:false}));
    sm.visible=false;scene.add(sm);CUT.smoke.push({sp:sm,life:0,vx:0,vy:0,vz:0});
  }
  CUT.muzzle=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,240,190,1)','rgba(255,140,40,0.5)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  CUT.muzzle.scale.set(1.7,1.7,1);CUT.muzzle.visible=false;scene.add(CUT.muzzle);
  var tGeo=new THREE.BufferGeometry();tGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
  CUT.tracer=new THREE.Line(tGeo,new THREE.LineBasicMaterial({color:0xffe98a,transparent:true,opacity:0}));
  CUT.tracer.visible=false;scene.add(CUT.tracer);
}
function updateFlashlight(on,time){
  var sh=CUT.sheriff;
  CUT.flash.visible=on;CUT.flashCone.visible=on;CUT.flare.visible=on;
  CUT.flashSpot.intensity=on?16:0;
  if(!on||!sh)return;
  var fx=Math.sin(sh.rotation.y),fz=Math.cos(sh.rotation.y);
  var from=new THREE.Vector3(sh.position.x+fx*0.62,sh.position.y+1.42,sh.position.z+fz*0.62);
  var tx=(luna.position.x+rafa.position.x)/2,tz=(luna.position.z+rafa.position.z)/2;
  var to=new THREE.Vector3(tx,(luna.position.y+rafa.position.y)/2+1.62,tz);
  /* a lanterna treme um pouquinho e varre as duas caras */
  to.x+=Math.sin(time*0.8)*0.35;to.z+=Math.cos(time*0.63)*0.3;
  CUT.flash.position.copy(from);
  CUT.flash.lookAt(to);CUT.flash.rotateX(Math.PI/2);
  var dir=new THREE.Vector3().subVectors(to,from),len=dir.length();
  CUT.flashCone.position.copy(from).addScaledVector(dir,0.5);
  CUT.flashCone.scale.set(1,len/10,1);
  CUT.flashCone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().negate().normalize());
  CUT.flashCone.material.opacity=0.07+Math.sin(time*23)*0.012;
  CUT.flashSpot.position.copy(from);CUT.flashSpot.target.position.copy(to);
  CUT.flare.position.copy(to);
  CUT.flare.material.opacity=0.30+Math.sin(time*17)*0.06;
}
function burstSparks(x,y,z){
  var pos=CUT.sparks.geometry.attributes.position;
  CUT.sparkVel=[];
  for(var i=0;i<pos.count;i++){
    pos.setXYZ(i,x,y,z);
    CUT.sparkVel.push({x:rand(-4.5,4.5),y:rand(0.5,5.5),z:rand(-4.5,4.5)});
  }
  pos.needsUpdate=true;CUT.sparkLife=0.65;CUT.sparks.visible=true;
  CUT.sparks.material.opacity=1;
}
function puffSmoke(x,y,z,big){
  for(var i=0;i<CUT.smoke.length;i++){
    var s=CUT.smoke[i];
    if(s.life>0)continue;
    s.life=rand(0.9,1.6);s.max=s.life;
    s.sp.position.set(x+rand(-0.3,0.3),y+rand(0,0.3),z+rand(-0.3,0.3));
    s.sp.scale.setScalar(big?rand(1.6,2.4):rand(0.8,1.3));
    s.vx=rand(-0.8,0.8);s.vy=rand(0.9,1.7);s.vz=rand(-0.8,0.8);
    s.sp.visible=true;return;
  }
}
function updateCutFx(dt){
  if(CUT.sparkLife>0){
    CUT.sparkLife-=dt;
    var pos=CUT.sparks.geometry.attributes.position;
    for(var i=0;i<pos.count;i++){
      var v=CUT.sparkVel[i];v.y-=13*dt;
      pos.setXYZ(i,pos.getX(i)+v.x*dt,pos.getY(i)+v.y*dt,pos.getZ(i)+v.z*dt);
    }
    pos.needsUpdate=true;
    CUT.sparks.material.opacity=clamp(CUT.sparkLife/0.65,0,1);
    if(CUT.sparkLife<=0)CUT.sparks.visible=false;
  }
  CUT.smoke.forEach(function(s){
    if(s.life<=0)return;
    s.life-=dt;
    s.sp.position.x+=s.vx*dt;s.sp.position.y+=s.vy*dt;s.sp.position.z+=s.vz*dt;
    s.sp.scale.addScalar(dt*1.5);
    s.sp.material.opacity=0.34*clamp(s.life/(s.max||1),0,1);
    if(s.life<=0)s.sp.visible=false;
  });
  if(CUT.muzzle.visible){CUT.muzzle.material.opacity-=dt*9;if(CUT.muzzle.material.opacity<=0)CUT.muzzle.visible=false;}
  if(CUT.tracer.visible){CUT.tracer.material.opacity-=dt*7;if(CUT.tracer.material.opacity<=0)CUT.tracer.visible=false;}
}
function gunshot(fromCar,toX,toY,toZ){
  playSample('boom',0.5,false,0,0,2.5,0.2);
  var fx=Math.sin(fromCar.heading),fz=Math.cos(fromCar.heading);
  var mx=fromCar.x+fx*1.4-Math.cos(fromCar.heading)*0.8,mz=fromCar.z+fz*1.4+Math.sin(fromCar.heading)*0.8;
  var my=groundHeight(fromCar.x,fromCar.z)+1.35;
  CUT.muzzle.position.set(mx,my,mz);CUT.muzzle.material.opacity=1;CUT.muzzle.visible=true;
  var pos=CUT.tracer.geometry.attributes.position;
  pos.setXYZ(0,mx,my,mz);pos.setXYZ(1,toX,toY,toZ);pos.needsUpdate=true;
  CUT.tracer.material.opacity=0.95;CUT.tracer.visible=true;
}
function placeOnChase(car,dist,lateral,roll){
  /* distância em metros ao longo da rota; se passar do fim, segue reto na
     tangente — o carro NUNCA congela no meio de uma fala */
  var u=clamp(dist/chaseLen,0,0.999);
  var p=chaseCurve.getPointAt(u),tan=chaseCurve.getTangentAt(u);
  if(dist>chaseLen)p=p.clone().addScaledVector(tan,dist-chaseLen);
  var heading=Math.atan2(tan.x,tan.z);
  var rx=Math.cos(heading),rz=-Math.sin(heading);
  car.x=p.x+rx*lateral;car.z=p.z+rz*lateral;car.heading=heading;
  car.mesh.position.set(car.x,groundHeight(car.x,car.z),car.z);
  car.mesh.rotation.set(0,heading,roll||0);
  return heading;
}
function spinWheels(car,dist){
  car.mesh.userData.wheels.forEach(function(w){w.rotation.x+=dist/0.38;});
}
function placeSeated(time,gesture){
  /* Luna dirige, Rafa no carona — corpos dentro do esportivo */
  var seats=[{p:luna,lx:-0.45},{p:rafa,lx:0.45}];
  seats.forEach(function(s){
    var w=cutLocal(heroCar,s.lx,-0.28);
    s.p.position.set(w.x,heroCar.mesh.position.y+0.12,w.z);
    s.p.rotation.y=heroCar.heading;s.p.rotation.x=0;
    var u=s.p.userData;
    u.hips.position.y=0.72+Math.sin(time*9+s.lx*7)*0.008; /* vibracao da rua */
    u.legL.rotation.x=-1.32;u.legR.rotation.x=-1.32;
    if(u.shinL)u.shinL.rotation.x=1.25;
    if(u.shinR)u.shinR.rotation.x=1.25;
    /* tronco com peso: balanca com o carro, respira, nao e bloco */
    u.torso.rotation.x=0.1+Math.sin(time*1.55+s.lx*4)*0.02;
    u.torso.rotation.z=Math.sin(time*1.8+s.lx*3)*0.035;
    u.torso.rotation.y=Math.sin(time*0.7+s.lx*5)*0.04;
    var br=1+Math.sin(time*1.55+s.lx*4)*0.02;
    u.torso.scale.set(br,1,br);
    u.head.rotation.x=Math.sin(time*2.3+s.lx*6)*0.03;
    u.head.rotation.z=Math.sin(time*1.8+s.lx*3)*-0.03;
  });
  var lu=luna.userData,ru=rafa.userData;
  var steer=Math.sin(time*1.4)*0.35;
  lu.armL.rotation.set(-1.12+steer*0.18,0,0.42);
  lu.armR.rotation.set(-1.12-steer*0.18,0,-0.42);
  if(lu.foreL)lu.foreL.rotation.x=-0.35+steer*0.2;
  if(lu.foreR)lu.foreR.rotation.x=-0.35-steer*0.2;
  if(CUT.steering)CUT.steering.rotation.z=steer;
  if(gesture==='rafa'){
    ru.armL.rotation.set(-0.7+Math.sin(time*6.2)*0.35,0,0.7);
    ru.armR.rotation.set(-0.9+Math.cos(time*5.4)*0.4,0,-0.55);
    if(ru.foreL)ru.foreL.rotation.x=-0.6+Math.sin(time*7.1)*0.3;
    if(ru.foreR)ru.foreR.rotation.x=-0.6+Math.cos(time*6.6)*0.3;
    ru.torso.rotation.y+=Math.sin(time*3.1)*0.08;
  }else if(gesture==='brace'){
    ru.armL.rotation.set(-1.35,0,0.25);ru.armR.rotation.set(-1.35,0,-0.25);
    ru.torso.rotation.x+=0.10; /* antecipacao: encolhe no painel */
    ru.head.rotation.x+=0.12;
  }else{
    ru.armL.rotation.set(-0.55+Math.sin(time*1.9)*0.05,0,0.3);
    ru.armR.rotation.set(-0.55+Math.cos(time*1.7)*0.05,0,-0.3);
  }
}
function setGlassVisible(v){
  (heroCar.mesh.userData.glass||[]).forEach(function(m){m.visible=v;});
}
function setShellVisible(v){
  (CUT.shell||[]).forEach(function(m){m.visible=v;});
}
/* rota da fuga livre: trânsito, pedestres e pickups somem durante a cutscene
   (ficariam congelados no meio da pista) e voltam no gameplay */
function setCutWorldClear(on){
  cars.forEach(function(c){if(c!==heroCar&&c!==CUT.policeCar)c.mesh.visible=!on;});
  peds.forEach(function(p){p.mesh.visible=!on&&!p.densityOff;});
  pickups.forEach(function(p){p.mesh.visible=on?false:!p.taken;});
}
/* y é altura ACIMA do chão do palco: sem somar o chão (~0,53m na avenida),
   o alvo da câmera caía na cintura/bunda em vez do rosto/tronco */
function cutW(lx,lz,y){var p=cutLocal(CUT_CAR,lx,lz);return[p.x,groundHeight(CUT_CAR.x,CUT_CAR.z)+y,p.z];}
function heroLocal(lx,lz){return cutLocal(heroCar,lx,lz);}
function camChaseRear(shake,fov){
  return function(){
    var p=heroLocal(2.6,-9.5),l=heroLocal(0,9);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+2.3,p.z),
           look:new THREE.Vector3(l.x,heroCar.mesh.position.y+1.15,l.z),shake:shake,fov:fov};
  };
}
function camChaseSide(shake,fov){
  return function(){
    var p=heroLocal(11.5,1.5);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+2.7,p.z),
           look:new THREE.Vector3(heroCar.x,heroCar.mesh.position.y+1,heroCar.z),shake:shake,fov:fov};
  };
}
function camChaseFront(shake,fov){
  return function(){
    var p=heroLocal(-4.5,12.5);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+1.9,p.z),
           look:new THREE.Vector3(heroCar.x,heroCar.mesh.position.y+1.1,heroCar.z),shake:shake,fov:fov};
  };
}
function camWheel(){
  return function(){
    var p=heroLocal(-4.8,-4.4),t=heroLocal(-0.86,-1.45);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+0.95,p.z),
           look:new THREE.Vector3(t.x,heroCar.mesh.position.y+0.45,t.z),shake:0.8,fov:58};
  };
}
function camAerial(){
  return function(){
    var p=heroLocal(6,-17),l=heroLocal(0,12);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+14,p.z),
           look:new THREE.Vector3(l.x,heroCar.mesh.position.y+0.8,l.z),shake:0.12,fov:56};
  };
}
function camInterior(pan){
  /* banco de trás: cabeças/ombros em primeiro plano, painel e rua andando
     pelo para-brisa; pan desloca o olhar pra quem está falando */
  return function(k,time){
    /* pan com easing: olhar desliza pra quem fala e assenta */
    CUT._panSm=lerp(CUT._panSm||0,pan||0,0.045);
    var p=heroLocal(Math.sin(time*0.35)*0.12,-1.92),l=heroLocal(CUT._panSm*1.7,1.2);
    return{pos:new THREE.Vector3(p.x,heroCar.mesh.position.y+1.98,p.z),
           look:new THREE.Vector3(l.x,heroCar.mesh.position.y+1.5,l.z),shake:0.14,fov:56};
  };
}
function advanceChase(dt,rate,gapTarget,lateral,roll){
  CUT.dist+=dt*rate;
  CUT.u=CUT.dist/chaseLen;
  CUT.gap=lerp(CUT.gap===undefined?30:CUT.gap,gapTarget,1-Math.pow(0.25,dt));
  var heading=placeOnChase(heroCar,CUT.dist,lateral||0,roll||0);
  spinWheels(heroCar,dt*rate);
  heroCar.speed=rate;
  if(CUT.policeCar&&CUT.policeCar.mesh.visible){
    var pd=CUT.dist-CUT.gap;
    if(pd>1){
      placeOnChase(CUT.policeCar,pd,1.1,Math.sin(elapsed*2.2)*0.02);
      spinWheels(CUT.policeCar,dt*rate*0.96);
      CUT.policeCar.speed=rate*0.96;
    }
  }
  placeSeated(elapsed,CUT.gesture||'');
  CUT.engineVol=0.34;CUT.engineRate=0.85+rate/34;
  return heading;
}
function buildCutSteps(){
  var GY=groundHeight(CUT_CAR.x,CUT_CAR.z); /* chão do palco: alvo em GY+1,7 ≈ rosto */
  var RAFA_DOOR=cutLocal(CUT_CAR,-1.7,0.35);
  var LUNA_IN=cutLocal(CUT_CAR,-5.6,-2.6);
  var LUNA_ARG=cutLocal(CUT_CAR,-3.2,1.05);
  var LUNA_FAKE=cutLocal(CUT_CAR,-2.55,-0.75);
  var SH_IN=cutLocal(CUT_CAR,-3.1,-9.6);
  var SH_POS=cutLocal(CUT_CAR,-4.75,-2.5);
  var steps=[];
  function S(dur,cam,update,enter){steps.push({dur:dur,cam:cam,update:update,enter:enter});}
  function L(n,pause,minDur,cam,update,enter){
    steps.push({line:n,dur:Math.max(minDur||0,cutLineDur(n)+(pause||0.8)),cam:cam,update:update,enter:enter});
  }
  function argumentPose(speaker,time){
    poseReset(luna);poseReset(rafa);
    faceEachOther(luna,rafa);
    var lu=luna.userData,ru=rafa.userData;
    lu.armL.rotation.set(-0.25,0,0.95);lu.armR.rotation.set(-0.25,0,-0.95); /* mãos na cintura */
    ru.armL.rotation.set(-0.85,0,0.65);ru.armR.rotation.set(-0.85,0,-0.65); /* palmas pra cima */
    if(speaker==='luna'){lu.armR.rotation.set(-1.35+Math.sin(time*6.4)*0.28,0,-0.25);poseTalk(luna,time,1.15);}
    if(speaker==='rafa'){ru.armR.rotation.set(-1.1+Math.cos(time*5.2)*0.3,0,-0.3);poseTalk(rafa,time,0.9);}
  }
  /* 1 — abertura: Neon Bay ao pôr do sol, câmera desce até o carro */
  S(1.9,cutCamDolly([6,17,172],cutW(-7.4,-4.2,3.2),[CUT_CAR.x,GY+1.4,CUT_CAR.z],[CUT_CAR.x,GY+1.35,CUT_CAR.z],0.05,58,50),
    function(k,dt,time){
      placePerson(rafa,RAFA_DOOR.x,RAFA_DOOR.z,Math.atan2(CUT_CAR.x-RAFA_DOOR.x,CUT_CAR.z-RAFA_DOOR.z));
      luna.visible=false;
      poseReset(rafa);
      var u=rafa.userData;
      u.hips.position.y=0.74;u.torso.rotation.x=0.52;
      u.armR.rotation.set(-1.55+Math.sin(time*9)*0.16,0,-0.15);
      u.armL.rotation.set(-1.1,0,0.4);
      u.legL.rotation.x=-0.5;u.legR.rotation.x=0.35;
      if(k>0.62&&!CUT.flags.creak){CUT.flags.creak=true;playSample('door',0.5,false,0,0,0.7,0.5);}
    });
  /* 2 — Rafa arrombando a porta */
  L(1,0.65,4.6,cutCamDolly(cutW(-7.6,3.6,2.9),cutW(-6.4,2.7,2.6),[RAFA_DOOR.x,GY+1.5,RAFA_DOOR.z],[RAFA_DOOR.x,GY+1.55,RAFA_DOOR.z],0.08,50,46),
    function(k,dt,time){
      poseReset(rafa);
      var u=rafa.userData;
      u.hips.position.y=0.74+Math.sin(time*2.2)*0.02;u.torso.rotation.x=0.52;
      u.armR.rotation.set(-1.55+Math.sin(time*10.5)*0.2,0,-0.15);
      u.armL.rotation.set(-1.15,0,0.42);
      u.legL.rotation.x=-0.5;u.legR.rotation.x=0.35;
      u.head.rotation.y=Math.sin(time*1.7)*0.22;
      poseTalk(rafa,time,0.7);
      if(k>0.45&&!CUT.flags.snap){CUT.flags.snap=true;playSample('crash',0.4,false,0,0,1.5,0.35);
        if(typeof playHorn==='function')playHorn(0.3,0.22);}
      if(k>0.72&&!CUT.flags.snap2){CUT.flags.snap2=true;if(typeof playHorn==='function')playHorn(0.3,0.22);}
    });
  /* 3 — Luna chega furiosa */
  L(2,0.65,3.6,cutCamDolly(cutW(-9.8,-4.4,3.3),cutW(-8.8,-3.4,3.0),cutW(-2.45,0.7,1.68),cutW(-2.45,0.7,1.7),0.1,52,48),
    function(k,dt,time){
      luna.visible=true;
      walkPerson(luna,LUNA_IN.x,LUNA_IN.z,LUNA_ARG.x,LUNA_ARG.z,clamp(k*1.7,0,1),dt,time);
      if(k>0.55){poseReset(luna);faceEachOther(luna,rafa);
        luna.userData.armR.rotation.set(-1.45+Math.sin(time*7)*0.22,0,-0.2);
        luna.userData.armL.rotation.set(-0.25,0,0.95);poseTalk(luna,time,1.2);}
      poseReset(rafa);
      rafa.rotation.y=Math.atan2(luna.position.x-rafa.position.x,luna.position.z-rafa.position.z);
      rafa.userData.hips.position.y=lerp(0.74,0.98,clamp(k*2.2,0,1));
      rafa.userData.torso.rotation.x=lerp(0.52,0.06,clamp(k*2.2,0,1));
      rafa.userData.armL.rotation.set(-1.5,0,0.55);rafa.userData.armR.rotation.set(-1.5,0,-0.55);
    });
  /* 4-6 — a discussão: dois criminosos brigando pelo prejuízo */
  /* discussão em perfil/três-quartos do rosto de quem fala, alvo no rosto
     (GY+1,72) e distância de plano médio — nada de close nas costas/cintura */
  L(3,0.55,0,cutCamDolly(cutW(-5.9,4.0,2.5),cutW(-5.2,3.4,2.35),[RAFA_DOOR.x,GY+1.72,RAFA_DOOR.z],[RAFA_DOOR.x,GY+1.72,RAFA_DOOR.z],0.07,48,44),
    function(k,dt,time){placePerson(luna,LUNA_ARG.x,LUNA_ARG.z,0);placePerson(rafa,RAFA_DOOR.x,RAFA_DOOR.z,0);argumentPose('rafa',time);});
  L(4,0.7,0,cutCamDolly(cutW(-6.6,-3.9,2.6),cutW(-5.8,-3.3,2.45),[LUNA_ARG.x,GY+1.74,LUNA_ARG.z],[LUNA_ARG.x,GY+1.74,LUNA_ARG.z],0.07,48,44),
    function(k,dt,time){argumentPose('luna',time);
      luna.userData.armR.rotation.set(-1.25,0,-0.9); /* aponta pra porta quebrada */});
  L(5,0.55,0,cutCamDolly(cutW(-7.4,-1.8,2.8),cutW(-6.6,-1.1,2.6),cutW(-2.5,0.6,1.7),cutW(-2.5,0.6,1.7),0.08,52,48),
    function(k,dt,time){argumentPose('rafa',time);
      rafa.userData.torso.rotation.z=Math.sin(time*2.4)*0.05;});
  L(6,1.15,0,cutCamDolly(cutW(-5.2,-3.6,2.55),cutW(-4.5,-3.0,2.4),[LUNA_ARG.x,GY+1.76,LUNA_ARG.z],[LUNA_ARG.x,GY+1.76,LUNA_ARG.z],0.05,46,42),
    function(k,dt,time){argumentPose('luna',time);});
  /* 7 — chega o xerife: viatura, porta, passos e a lanterna nas caras */
  S(3.1,cutCamDolly(cutW(-11.5,-7.5,3.9),cutW(-9.4,-5.6,3.1),cutW(-3.4,-2.2,1.6),cutW(-2.9,-0.4,1.68),0.09,54,50),
    function(k,dt,time){
      argumentPose(k<0.4?'luna':'',time);
      CUT.sheriff.visible=true;
      if(CUT.policeCar)CUT.policeCar.mesh.visible=true;
      walkPerson(CUT.sheriff,SH_IN.x,SH_IN.z,SH_POS.x,SH_POS.z,clamp((k-0.16)/0.68,0,1),dt,time);
      CUT.sheriff.rotation.y=Math.atan2((luna.position.x+rafa.position.x)/2-CUT.sheriff.position.x,
                                         (luna.position.z+rafa.position.z)/2-CUT.sheriff.position.z);
      if(k>0.8){
        poseReset(CUT.sheriff);
        CUT.sheriff.rotation.y=Math.atan2((luna.position.x+rafa.position.x)/2-CUT.sheriff.position.x,
                                           (luna.position.z+rafa.position.z)/2-CUT.sheriff.position.z);
        CUT.sheriff.userData.armR.rotation.set(-1.48,0,-0.08);
        CUT.sheriff.userData.armL.rotation.set(-0.35,0,0.75);
        updateFlashlight(true,time);
        poseReset(luna);poseReset(rafa);faceEachOther(luna,rafa);
        luna.rotation.y=rafa.rotation.y=CUT.sheriff.rotation.y+Math.PI;
      }
      if(k>0.05&&!CUT.flags.siren){CUT.flags.siren=true;playSample('siren',0.26,true,0.25,1.5);}
      if(k>0.2&&!CUT.flags.door){CUT.flags.door=true;sfx('door');}
    },
    function(){
      var pp=cutLocal(CUT_CAR,-1.6,-11.6);
      if(!CUT.policeCar){
        CUT.policeCar=addCar('police',0xffffff,pp.x,pp.z,CUT_CAR.h,'parked');
      }else{
        CUT.policeCar.x=pp.x;CUT.policeCar.z=pp.z;CUT.policeCar.heading=CUT_CAR.h;CUT.policeCar.speed=0;CUT.policeCar.mode='parked';
        CUT.policeCar.mesh.position.set(pp.x,groundHeight(pp.x,pp.z),pp.z);
        CUT.policeCar.mesh.rotation.set(0,CUT_CAR.h,0);
      }
      CUT.policeCar.mesh.visible=true;
    });
  /* 8 — mãos pro alto, lanterna na cara */
  L(7,1.2,0,cutCamDolly(cutW(-8.2,-6.0,2.7),cutW(-7.4,-5.3,2.55),cutW(-2.45,0.1,1.72),cutW(-2.45,0.1,1.72),0.06,48,44),
    function(k,dt,time){
      poseReset(luna);poseReset(rafa);poseReset(CUT.sheriff);
      var sh=CUT.sheriff;
      sh.rotation.y=Math.atan2((luna.position.x+rafa.position.x)/2-sh.position.x,(luna.position.z+rafa.position.z)/2-sh.position.z);
      sh.userData.armR.rotation.set(-1.48,0,-0.08);
      sh.userData.armL.rotation.set(-0.35,0,0.75);
      poseTalk(sh,time,0.85);
      [luna,rafa].forEach(function(p){
        p.rotation.y=sh.rotation.y+Math.PI;
        p.userData.armL.rotation.set(-2.85,0,0.38);
        p.userData.armR.rotation.set(-2.85,0,-0.38);
        p.userData.head.rotation.x=-0.14;
      });
      updateFlashlight(true,time);
    });
  /* 9-11 — o namoro de mentira */
  function fakeCouple(speaker){
    return function(k,dt,time){
      poseReset(luna);poseReset(rafa);poseReset(CUT.sheriff);
      var e=cutSmooth(clamp(k*1.6,0,1));
      placePerson(luna,lerp(LUNA_ARG.x,LUNA_FAKE.x,e),lerp(LUNA_ARG.z,LUNA_FAKE.z,e),0);
      placePerson(rafa,RAFA_DOOR.x,RAFA_DOOR.z,0);
      var sh=CUT.sheriff;
      sh.rotation.y=Math.atan2((luna.position.x+rafa.position.x)/2-sh.position.x,(luna.position.z+rafa.position.z)/2-sh.position.z);
      sh.userData.armR.rotation.set(-1.48,0,-0.08);
      sh.userData.armL.rotation.set(-0.35,0,0.75);
      luna.rotation.y=sh.rotation.y+Math.PI-0.35;
      rafa.rotation.y=sh.rotation.y+Math.PI+0.2;
      luna.userData.armR.rotation.set(-0.55,0,-1.15); /* braço no “namorado” */
      luna.userData.armL.rotation.set(-0.4,0,0.55);
      rafa.userData.armL.rotation.set(-0.5,0,0.8);
      rafa.userData.armR.rotation.set(-0.35,0,-0.5);
      if(speaker==='luna')poseTalk(luna,time,1);
      if(speaker==='rafa'){poseTalk(rafa,time,0.9);rafa.userData.head.rotation.x=Math.sin(time*5.5)*0.14;}
      updateFlashlight(true,time);
    };
  }
  L(8,0.55,0,cutCamDolly(cutW(-8.0,-5.2,2.7),cutW(-7.3,-4.6,2.55),cutW(-2.5,-0.2,1.72),cutW(-2.5,-0.2,1.72),0.06,50,46),fakeCouple('luna'));
  L(9,0.7,0,cutCamDolly(cutW(-7.8,-5.8,2.7),cutW(-7.1,-5.1,2.55),cutW(-2.1,-0.2,1.72),cutW(-2.1,-0.2,1.72),0.06,48,44),fakeCouple('rafa'));
  L(10,0.95,0,cutCamDolly(cutW(-7.7,-4.9,2.65),cutW(-7.0,-4.3,2.5),cutW(-2.55,-0.35,1.72),cutW(-2.55,-0.35,1.72),0.05,48,44),fakeCouple('luna'));
  /* 12 — o xerife puxa a placa */
  L(11,0.5,0,cutCamDolly(cutW(-8.4,1.3,2.65),cutW(-7.7,0.8,2.5),[SH_POS.x,GY+1.78,SH_POS.z],[SH_POS.x,GY+1.78,SH_POS.z],0.05,46,42),
    function(k,dt,time){
      fakeCouple('')(k,dt,time);
      var sh=CUT.sheriff;
      sh.userData.armL.rotation.set(-2.25,0,0.62); /* rádio no ouvido */
      sh.userData.head.rotation.z=0.16;
      poseTalk(sh,time,0.8);
      if(k>0.55&&!CUT.flags.radio){CUT.flags.radio=true;playSample('policeradio',0.42);}
    });
  S(1.6,cutCamDolly(cutW(2.4,-6.2,1.5),cutW(1.7,-5.1,1.3),cutW(0,-2.45,0.68),cutW(0,-2.45,0.68),0.04,46,40),
    function(k,dt,time){
      fakeCouple('')(1,dt,time);
      CUT.sheriff.userData.armL.rotation.set(-2.25,0,0.62);
      CUT.sheriff.userData.head.rotation.x=0.22;
      luna.userData.head.rotation.y=0.65;rafa.userData.head.rotation.y=-0.65;
      if(k>0.35&&!CUT.flags.radio2){CUT.flags.radio2=true;playSample('policeradio',0.36);}
      updateFlashlight(k<0.25,time);
    });
  L(12,1.3,0,cutCamDolly(cutW(-8.5,1.4,2.65),cutW(-7.45,0.6,2.48),[SH_POS.x,GY+1.8,SH_POS.z],[SH_POS.x,GY+1.8,SH_POS.z],0.05,46,40),
    function(k,dt,time){
      fakeCouple('')(1,dt,time);
      poseTalk(CUT.sheriff,time,0.9);
      luna.userData.head.rotation.y=0.5;rafa.userData.head.rotation.y=-0.5;
    });
  L(13,0.5,0,cutCamDolly(cutW(-6.6,-0.9,2.55),cutW(-5.9,-0.6,2.42),cutW(-2.2,-0.1,1.74),cutW(-2.2,-0.1,1.74),0.06,46,42),
    function(k,dt,time){fakeCouple('rafa')(1,dt,time);rafa.userData.head.rotation.y=-0.7;});
  /* 14 — “Entra no carro. Agora!” e os dois correm pras portas */
  L(14,0.35,3.5,cutCamDolly(cutW(-9.2,-4.0,3.3),cutW(-7.8,-2.2,2.9),cutW(-1.2,0.6,1.55),cutW(-0.6,1.4,1.45),0.14,54,50),
    function(k,dt,time){
      updateFlashlight(k<0.3,time);
      poseReset(CUT.sheriff);
      CUT.sheriff.rotation.y=Math.atan2(CUT_CAR.x-CUT.sheriff.position.x,CUT_CAR.z-CUT.sheriff.position.z);
      CUT.sheriff.userData.armR.rotation.set(-1.48,0,-0.08);
      if(k<0.28){
        fakeCouple('luna')(1,dt,time);
        luna.userData.armR.rotation.set(-1.5,0,-0.3);
      }else{
        var rk=clamp((k-0.28)/0.62,0,1),e=cutSmooth(rk);
        /* Luna contorna a frente até a porta do motorista; Rafa vai pra do carona */
        function runPath(p,fromLx,fromLz,toLx,toLz){
          var mx=0,mz=3.6;
          var qx=lerp(lerp(fromLx,mx,e),lerp(mx,toLx,e),e);
          var qz=lerp(lerp(fromLz,mz,e),lerp(mz,toLz,e),e);
          var w=cutLocal(CUT_CAR,qx,qz);
          p.position.set(w.x,groundHeight(w.x,w.z),w.z);
          p.rotation.y=CUT_CAR.h+(toLx<0?-0.7:0.7)*(1-e);
          animatePerson(p,rk<0.98?6.4:0,dt,time);
        }
        runPath(luna,-2.55,-0.75,-1.7,0.35);
        runPath(rafa,-1.7,0.35,1.7,0.35);
        if(rk>=0.98){
          placeSeated(time,'brace');
          luna.visible=false;rafa.visible=false; /* cabine fechada: ninguém vazando pelo teto */
          if(!CUT.flags.doors){CUT.flags.doors=true;sfx('door');setTimeout(function(){sfx('door');},140);
            playSynthRev(0.34);}
        }
      }
    });
  /* 15 — arrancada: o xerife corre pra viatura e a perseguição começa */
  S(3.0,camChaseRear(0.55,67),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='brace';CUT.sirenVol=0.3;
      luna.visible=false;rafa.visible=false;
      var rate=lerp(3,23,cutSmooth(k));
      advanceChase(dt,rate,27,lerp(-1.1,0,k),Math.sin(time*3.1)*0.03);
      if(k<0.5){
        var e=cutSmooth(k/0.5);
        var pp=cutLocal(CUT_CAR,-3.0,-10.2);
        walkPerson(CUT.sheriff,SH_POS.x,SH_POS.z,pp.x,pp.z,e,dt,time);
        updateFlashlight(k<0.22,time);
      }else{
        CUT.sheriff.visible=false;updateFlashlight(false,time);
        if(!CUT.flags.slam){CUT.flags.slam=true;sfx('door');}
      }
      if(k>0.35&&!CUT.flags.skid0){CUT.flags.skid0=true;playSample('skid',0.4,false,0,0,1,0.9);}
    });
  L(15,0.3,3.5,camChaseSide(0.4,61),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='brace';CUT.sirenVol=0.34;
      advanceChase(dt,23,23,Math.sin(time*1.9)*0.55,Math.sin(time*2.6)*0.035);
      poseTalk(CUT.sheriff,time,0.6);
    });
  /* 16 — tiros nos pneus, câmera no pneu */
  S(3.7,camWheel(),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='brace';CUT.sirenVol=0.36;
      var swerve=k>0.64?Math.sin((k-0.64)*16)*0.85*(1-(k-0.64)*1.6):Math.sin(time*1.9)*0.4;
      advanceChase(dt,22,21,swerve,Math.sin(time*3.4)*0.045);
      var tire=heroLocal(-0.86,-1.45),ty=heroCar.mesh.position.y+0.42;
      function shot(hit){
        if(!CUT.policeCar)return;
        gunshot(CUT.policeCar,tire.x+rand(-0.5,0.5),ty,tire.z+rand(-0.5,0.5));
        burstSparks(tire.x,ty-0.15,tire.z);
        if(hit){
          CUT.tireHit=true;
          playSample('boom',0.65,false,0,0,3.1,0.18);
          playSample('skid',0.5,false,0,0,1,1.3);
          puffSmoke(tire.x,ty,tire.z,true);puffSmoke(tire.x,ty,tire.z,true);
        }
      }
      if(k>0.14&&!CUT.flags.shot1){CUT.flags.shot1=true;shot(false);}
      if(k>0.4&&!CUT.flags.shot2){CUT.flags.shot2=true;shot(false);}
      if(k>0.66&&!CUT.flags.shot3){CUT.flags.shot3=true;shot(true);}
      if(CUT.tireHit&&Math.random()<0.55)puffSmoke(tire.x,ty,tire.z,false);
      CUT.skidVol=k>0.66?0.3:0;
    });
  L(16,0.25,2.3,camChaseFront(0.36,62),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='brace';CUT.sirenVol=0.33;
      advanceChase(dt,21,24,Math.sin(time*2.3)*0.7,Math.sin(time*3)*0.04);
      poseTalk(luna,time,1.1);
      var tire=heroLocal(-0.86,-1.45);
      if(Math.random()<0.4)puffSmoke(tire.x,heroCar.mesh.position.y+0.45,tire.z,false);
    });
  L(17,0.5,3.0,camChaseRear(0.5,66),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='rafa';CUT.sirenVol=0.3;
      advanceChase(dt,21,29,Math.sin(time*1.7)*0.5,Math.sin(time*2.8)*0.035);
      poseTalk(rafa,time,1);
      rafa.userData.head.rotation.x=Math.sin(time*6)*0.16;
    });
  /* 17 — drift na curva da ponte, a viatura fica pra trás */
  S(2.8,camAerial(),
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='brace';
      CUT.sirenVol=lerp(0.3,0.12,k);
      advanceChase(dt,20,52,Math.sin(k*Math.PI)*1.5,Math.sin(k*Math.PI)*0.06);
      CUT.skidVol=(k>0.25&&k<0.75)?0.34:0;
      if(k>0.3&&!CUT.flags.drift){CUT.flags.drift=true;playSample('skid',0.45,false,0,0,1,1.6);}
    });
  /* 18 — a câmera mergulha pra traseira e, num respiro de fade, senta no
     banco de trás: a troca casca externa -> interior fechado acontece com a
     tela escura, então o interior nunca aparece vazando pra fora do carro */
  S(2.5,function(k,time){
      var rear=camChaseRear(0.34,64)(k,time),inside=camInterior(0)(k,time);
      var e=cutSmooth(k);
      return{pos:rear.pos.lerp(inside.pos,e),look:rear.look.lerp(inside.look,e),
             shake:lerp(0.34,0.14,e),fov:lerp(64,56,e)};
    },
    function(k,dt,time){
      CUT.phase='chase';CUT.gesture='';
      CUT.sirenVol=lerp(0.12,0.03,k);
      advanceChase(dt,15,68,Math.sin(time*0.9)*0.3,Math.sin(time*2)*0.02);
      if(k>0.52&&!CUT.flags.dip){
        CUT.flags.dip=true;
        $('fadeBlack').style.transition='opacity .3s ease';
        $('fadeBlack').classList.add('on');
      }
      if(k>0.72&&!CUT.flags.inside){
        CUT.flags.inside=true;
        setShellVisible(false);setGlassVisible(false);
        CUT.interior.visible=true;luna.visible=true;rafa.visible=true;
        placeSeated(time,'');
      }
      if(k>0.86&&!CUT.flags.dipOut){
        CUT.flags.dipOut=true;
        $('fadeBlack').classList.remove('on');
        setTimeout(function(){$('fadeBlack').style.transition='';},420);
      }
    });
  /* 19 — banco de trás: eles se conhecem e planejam */
  function interiorLine(n,pan,gesture,pause){
    L(n,pause,0,camInterior(pan),function(k,dt,time){
      CUT.phase='chase';CUT.gesture=gesture;CUT.sirenVol=0.015;
      advanceChase(dt,14.5,80,Math.sin(time*0.55)*0.28,Math.sin(time*1.8)*0.016);
      var speaker=CUT_LINES[n].who;
      luna.userData.head.rotation.y=speaker==='LÚCIA'?0.55:0.3;
      rafa.userData.head.rotation.y=speaker==='JASON'?-0.6:-0.35;
      if(speaker==='LÚCIA')poseTalk(luna,time,0.95);
      if(speaker==='JASON')poseTalk(rafa,time,0.95);
    });
  }
  interiorLine(18,-0.25,'rafa',0.7);
  interiorLine(19,0.25,'',0.7);
  interiorLine(20,-0.25,'rafa',0.8);
  interiorLine(21,0.25,'',0.8);
  interiorLine(22,-0.25,'rafa',0.7);
  interiorLine(23,0.2,'',0.9);
  interiorLine(24,-0.2,'rafa',1.2);
  /* 20 — eles param de falar, a tela escurece com o carro seguindo pela
     rodovia e a LOGO do jogo acende junto do escurecimento (acima do
     preto), segura um respiro e apaga antes da mansão revelar */
  S(4.8,camInterior(0),
    function(k,dt,time){
      CUT.phase='fade';CUT.gesture='';CUT.sirenVol=0;
      advanceChase(dt,lerp(13,8,k),95,Math.sin(time*0.5)*0.2,0.01);
      CUT.engineVol=lerp(0.3,0.02,k);
      luna.userData.head.rotation.y=0.45;rafa.userData.head.rotation.y=-0.5;
      if(k>0.12)$('fadeBlack').classList.add('on');
      if(k>0.30&&!CUT.flags.logoIn){
        CUT.flags.logoIn=true;
        $('cutLogo').classList.add('show');
        playWhoosh(1.25,0.3,380,1850,-0.35,0.35);
      }
      if(k>0.90&&!CUT.flags.logoOut){
        CUT.flags.logoOut=true;
        $('cutLogo').classList.remove('show');
      }
    });
  /* 21 — fade in dentro da mansão, os dois em casa */
  L(25,0.9,5.0,
    cutCamDolly([MANSION.x+7.6,3.6,MANSION.z+7.1],[MANSION.x+4.0,2.7,MANSION.z+4.4],
                [MANSION.spawnX,1.75,MANSION.spawnZ],[MANSION.spawnX+0.6,1.72,MANSION.spawnZ+0.8],0.04,52,46),
    function(k,dt,time){
      CUT.phase='mansion';CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;
      poseReset(luna);poseReset(rafa);
      placePerson(luna,MANSION.spawnX,MANSION.spawnZ,0.85);
      placePerson(rafa,MANSION.x+3.6,MANSION.z+3.1,-2.25);
      luna.userData.armL.rotation.set(-0.3,0,0.95);
      luna.userData.armR.rotation.set(-0.9+Math.sin(time*3.2)*0.18,0,-0.75);
      poseTalk(luna,time,1);
      rafa.userData.armL.rotation.set(-0.7,0,0.7);
      rafa.userData.armR.rotation.set(-0.7,0,-0.7);
      rafa.userData.head.rotation.x=k>0.55?Math.sin(time*5.5)*0.13:0;
      if(k>0.72)$('cutTitle').classList.remove('show');
    },
    function(){
      setupMansionArrival();
      setTimeout(function(){$('fadeBlack').classList.remove('on');},650);
    });
  /* 22 — “Então, você está pronto?” / “Sim.” (close no rosto de cada um) */
  L(26,0.85,3.4,
    cutCamDolly([MANSION.x+2.4,2.65,MANSION.z+5.4],[MANSION.x+1.3,2.5,MANSION.z+4.3],
                [MANSION.spawnX,1.8,MANSION.spawnZ],[MANSION.spawnX,1.8,MANSION.spawnZ],0.03,46,42),
    function(k,dt,time){
      CUT.phase='mansion';CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;
      poseReset(luna);poseReset(rafa);
      placePerson(luna,MANSION.spawnX,MANSION.spawnZ,0.85);
      placePerson(rafa,MANSION.x+3.6,MANSION.z+3.1,-2.25);
      luna.userData.armL.rotation.set(-0.3,0,0.95);
      luna.userData.armR.rotation.set(-0.85+Math.sin(time*3.2)*0.15,0,-0.7);
      poseTalk(luna,time,1);
      rafa.userData.armL.rotation.set(-0.7,0,0.7);
      rafa.userData.armR.rotation.set(-0.7,0,-0.7);
    });
  L(27,1.1,2.6,
    cutCamDolly([MANSION.x-1.6,2.6,MANSION.z-1.2],[MANSION.x-0.7,2.48,MANSION.z-0.4],
                [MANSION.x+3.6,1.8,MANSION.z+3.1],[MANSION.x+3.6,1.8,MANSION.z+3.1],0.03,46,42),
    function(k,dt,time){
      CUT.phase='mansion';CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;
      poseReset(luna);poseReset(rafa);
      placePerson(luna,MANSION.spawnX,MANSION.spawnZ,0.85);
      placePerson(rafa,MANSION.x+3.6,MANSION.z+3.1,-2.25);
      rafa.userData.armL.rotation.set(-0.7,0,0.7);
      rafa.userData.armR.rotation.set(-0.7,0,-0.7);
      rafa.userData.head.rotation.x=Math.sin(clamp(k*1.6,0,1)*Math.PI)*0.24; /* acena: sim */
      poseTalk(rafa,time,0.8);
      luna.userData.armL.rotation.set(-0.3,0,0.95);
      luna.userData.armR.rotation.set(-0.3,0,-0.95);
    });
  /* 23 — escurece, música sobe, GT NEON 6 em destaque com whoosh, título
     some em fade e o gameplay nasce na mansão, sem corte seco */
  S(5.6,
    cutCamDolly([MANSION.x-0.7,2.48,MANSION.z-0.4],[MANSION.spawnX-3.4,4.3,MANSION.spawnZ-3.2],
                [MANSION.x+3.6,1.8,MANSION.z+3.1],[MANSION.spawnX,1.72,MANSION.spawnZ],0.02,48,54),
    function(k,dt,time){
      CUT.phase='mansion';CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;
      poseReset(luna);poseReset(rafa);
      placePerson(luna,MANSION.spawnX,MANSION.spawnZ,0.85);
      placePerson(rafa,MANSION.x+3.6,MANSION.z+3.1,-2.25);
      luna.userData.armL.rotation.set(-0.3,0,0.95);
      luna.userData.armR.rotation.set(-0.3,0,-0.95);
      rafa.userData.armL.rotation.set(-0.7,0,0.7);
      rafa.userData.armR.rotation.set(-0.7,0,-0.7);
      if(k>0.03&&!CUT.flags.finalDark){
        CUT.flags.finalDark=true;
        $('fadeBlack').style.transition='';
        $('fadeBlack').classList.add('on');
        startFinalTitleMusic();
      }
      if(k>0.3&&!CUT.flags.finalTitle){
        CUT.flags.finalTitle=true;
        $('cutCh').textContent='CAPÍTULO 1 — SÓCIOS';
        $('cutNm').textContent='GT NEON 6';
        $('cutSub').textContent='Cidade Neon';
        $('cutTitle').classList.add('big');
        $('cutTitle').classList.add('show');
        playWhoosh(1.15,0.5,420,2150,-0.4,0.4);
      }
      if(k>0.74&&!CUT.flags.finalTitleOut){
        CUT.flags.finalTitleOut=true;
        $('cutTitle').classList.remove('show');
      }
      if(k>0.84&&!CUT.flags.finalReveal){
        CUT.flags.finalReveal=true;
        $('fadeBlack').classList.remove('on');
        stopMenuMusic();
      }
    });
  return steps;
}
function setupMansionArrival(){
  CUT.phase='mansion';CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;
  setInteriorMuffle(false); /* saiu do carro: fundo abre de novo */
  $('cutLogo').classList.remove('show');
  updateFlashlight(false,0);
  if(CUT.sheriff)CUT.sheriff.visible=false;
  if(CUT.policeCar){
    var i=cars.indexOf(CUT.policeCar);if(i>=0)cars.splice(i,1);
    scene.remove(CUT.policeCar.mesh);CUT.policeCar=null;
  }
  setGlassVisible(true);setShellVisible(true);setCutWorldClear(false);
  $('fadeBlack').style.transition='';
  if(CUT.interior)CUT.interior.visible=false;
  heroCar.x=MANSION.carX;heroCar.z=MANSION.carZ;heroCar.heading=0;heroCar.speed=0;
  heroCar.mode='parked';heroCar.owner='player';heroCar.health=100;flatTire=0;
  heroCar.mesh.position.set(heroCar.x,groundHeight(heroCar.x,heroCar.z),heroCar.z);
  heroCar.mesh.rotation.set(0,0,0);
  poseReset(luna);poseReset(rafa);
  luna.visible=true;rafa.visible=true;
  placePerson(luna,MANSION.spawnX,MANSION.spawnZ,0.85);
  placePerson(rafa,MANSION.x+3.6,MANSION.z+3.1,-2.25);
  P.x=MANSION.spawnX;P.z=MANSION.spawnZ;P.y=groundHeight(P.x,P.z);P.heading=0.85;
  P.char='luna';P.mesh=luna;P.partner=rafa;P.partnerName='JASON';P.inCar=null;P.wanted=0;
  $('charTag').textContent='LÚCIA';
  clearPolice();
}
function enterCutStep(i){
  CUT.step=i;CUT.t=0;CUT.flags={};
  var step=CUT.steps[i];
  if(!step)return;
  if(step.line){showSubtitle(CUT_LINES[step.line]);playCutLine(step.line);}
  else showSubtitle(null);
  if(step.enter)step.enter();
}
function startCutscene(onDone){
  gameMinutes=18*60+35; /* abertura no entardecer neon, como sempre foi */
  buildCutProps();
  CUT.active=true;CUT.skipPending=false;CUT.onDone=onDone||null;
  CUT.u=0;CUT.dist=0;CUT.gap=30;CUT.tireHit=false;CUT.phase='story';
  setCutWorldClear(true);
  CUT.sirenVol=0;CUT.engineVol=0;CUT.skidVol=0;CUT.gesture='';
  setInteriorMuffle(false);bgMuffle=0; /* cutscene sempre começa com o fundo aberto */
  initAudio();stopMenuMusic();startAmbience();
  $('start').classList.add('gone');
  $('hud').classList.remove('on');$('touch').classList.remove('on');
  $('btnGarage').classList.remove('on');closeGarage();
  marker.visible=false;
  $('cutTitle').classList.remove('show');$('cutTitle').classList.remove('big');
  $('cutLogo').classList.remove('show');
  $('fadeBlack').classList.remove('on');
  $('cutscene').classList.add('on');
  /* palco: esportivo na Avenida da Praia, Rafa na porta, Luna chegando */
  heroCar.x=CUT_CAR.x;heroCar.z=CUT_CAR.z;heroCar.heading=CUT_CAR.h;heroCar.speed=0;heroCar.mode='parked';
  heroCar.mesh.position.set(CUT_CAR.x,groundHeight(CUT_CAR.x,CUT_CAR.z),CUT_CAR.z);
  heroCar.mesh.rotation.set(0,CUT_CAR.h,0);
  setGlassVisible(true);setShellVisible(true);CUT.interior.visible=false;
  $('fadeBlack').style.transition='';
  poseReset(luna);poseReset(rafa);
  luna.visible=false;rafa.visible=true;
  var rd=cutLocal(CUT_CAR,-1.7,0.35);
  placePerson(rafa,rd.x,rd.z,Math.atan2(CUT_CAR.x-rd.x,CUT_CAR.z-rd.z));
  if(CUT.sheriff)CUT.sheriff.visible=false;
  updateFlashlight(false,0);
  CUT.steps=buildCutSteps();
  CUT.totalDur=CUT.steps.reduce(function(a,s){return a+s.dur;},0);
  if(window.console)console.info('[GT NEON 6] cutscene: '+CUT.steps.length+' cenas, ~'+Math.round(CUT.totalDur)+'s');
  enterCutStep(0);
}
function finishCutscene(){
  if(!CUT.active)return;
  CUT.active=false;
  if(CUT.audio){try{CUT.audio.pause();}catch(e){}CUT.audio=null;}
  loopNode('siren',0);silencePlayerEngine();loopNode('skid',0);
  showSubtitle(null);
  $('cutTitle').classList.remove('show');
  $('cutscene').classList.remove('on');
  setupMansionArrival();
  cutsceneSeen=true;
  camYaw=P.heading+Math.PI;
  camPos.set(P.x+Math.sin(camYaw)*8.5,P.y+4.4,P.z+Math.cos(camYaw)*8.5);
  camera.position.copy(camPos);
  setTimeout(function(){$('fadeBlack').classList.remove('on');},120);
  var done=CUT.onDone;CUT.onDone=null;
  if(done)done();
}
function skipCutscene(){
  if(!CUT.active||CUT.skipPending)return;
  CUT.skipPending=true;
  setInteriorMuffle(false); /* pulou do interior: fundo abre junto do fade */
  if(CUT.audio){try{CUT.audio.pause();}catch(e){}}
  showSubtitle(null);$('cutTitle').classList.remove('show');$('cutTitle').classList.remove('big');$('cutLogo').classList.remove('show');
  $('fadeBlack').classList.add('on');
  setTimeout(finishCutscene,620);
}
$('skipCut').addEventListener('click',function(e){e.stopPropagation();skipCutscene();});
function updateCutscene(dt,time){
  if(CUT.skipPending){updateCutFx(dt);return;}
  var step=CUT.steps[CUT.step];
  if(!step){finishCutscene();return;}
  CUT.t+=dt;
  var k=clamp(CUT.t/step.dur,0,1);
  if(step.update)step.update(k,dt,time);
  if(step.cam)setCutCam(step.cam(k,time),time);
  updateCutFx(dt);
  /* luzes da viatura piscando */
  if(CUT.policeCar&&CUT.policeCar.mesh.visible&&CUT.policeCar.mesh.userData.redL){
    var phase=Math.floor(time*5)%2===0;
    CUT.policeCar.mesh.userData.redL.material.color.setHex(phase?0xff2244:0x660011).multiplyScalar(phase?2.1:1);
    CUT.policeCar.mesh.userData.blueL.material.color.setHex(phase?0x113366:0x2266ff);
    if(CUT.policeCar.mesh.userData.sirenGlow)
      CUT.policeCar.mesh.userData.sirenGlow.material.opacity=0.55+0.4*Math.sin(time*16);
  }
  silenceSurfaceLoop();
  /* câmera no banco de trás = interior do carro: fundo abafado, voz normal.
     O interior só aparece no respiro de fade da entrada e some na mansão,
     então o abafamento entra e sai junto da cena, sem degrau. */
  setInteriorMuffle(!!(CUT.interior&&CUT.interior.visible));
  loopNode('siren',CUT.sirenVol);
  cutsceneEngineAudio(CUT.engineVol,CUT.engineRate);
  loopNode('skid',CUT.skidVol);
  if(ambientNodes){
    if(ambientNodes.ocean)ambientNodes.ocean.gain.gain.value=lerp(ambientNodes.ocean.gain.gain.value,CUT.phase==='mansion'?0.05:0.2,0.03);
    if(ambientNodes.city)ambientNodes.city.gain.gain.value=lerp(ambientNodes.city.gain.gain.value,0.1,0.03);
  }
  sunLight.position.set(heroCar.x+205,92,heroCar.z-88);
  sunLight.target.position.set(heroCar.x,0,heroCar.z);
  if(CUT.t>=step.dur){
    if(CUT.step+1<CUT.steps.length)enterCutStep(CUT.step+1);
    else finishCutscene();
  }
}
