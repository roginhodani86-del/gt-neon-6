/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 08 de 19
   Estado e missões
   ------------------------------------------------------------
   Estado do jogo, capítulo 1, progresso salvo e garagem.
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
function nearestCar(maxD){
  var best=null,bd=maxD||4.6;
  cars.forEach(function(c){
    if(c.mode==='police'||c.mode==='roadblock')return;
    if(c.wrecked)return; /* destroço explodido não se usa mais (diretor) */
    var d=dist2d(P.x,P.z,c.x,c.z);
    if(d<bd){bd=d;best=c;}
  });
  return best;
}
function sideMoveLocked(){return !!(SIDE.data&&SIDE.data.lockMove);}

/* ================= game state ================= */
var P={
  started:false,char:'luna',mesh:luna,partner:rafa,partnerName:'JASON',
  x:-57,z:105,y:0.5,vy:0,jumpY:0,heading:1.9,speed:0,
  health:100,armor:50,money:250,wanted:0,wantedCd:0,crimeCd:0,
  inCar:null,cashCollected:0,bustedTimer:0,shake:0,dead:false,deadTimer:0,spinVel:0,odo:0,surface:'asphalt'
};
var police=[];
var policeHiddenT=0,lastKnown={x:-52,z:112},garageCd=0,searchToastShown=false;
var spikeStrip=null,spikeTimer=14,roadblock=[],roadblockTimer=20,roadblockCenter=null,heli=null,pitCooldown=0,flatTire=0;
/* ponto à frente do jogador encaixado na rua mais próxima (pregos/bloqueio nunca nascem dentro de prédio) */
function snapRoadAhead(distAhead){
  var ax=P.x+Math.sin(P.heading)*distAhead,az=P.z+Math.cos(P.heading)*distAhead;
  var best=null,bd=1e9;
  ROAD_SEGMENTS.forEach(function(sg){
    var pts=sg.curve||[[sg.x1,sg.z1],[sg.x2,sg.z2]];
    for(var i=0;i<pts.length-1;i++){
      var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;
      var t=L?clamp(((ax-a[0])*dx+(az-a[1])*dz)/L,0,1):0;
      var px=a[0]+dx*t,pz=a[1]+dz*t,d=dist2d(ax,az,px,pz);
      if(d<bd){bd=d;best={x:px,z:pz,rot:Math.atan2(dx,dz)};}
    }
  });
  return bd<34?best:null;
}
function spikeHit(){
  if(!spikeStrip||!P.inCar)return false;
  var relX=P.x-spikeStrip.x,relZ=P.z-spikeStrip.z;
  var axisX=Math.cos(spikeStrip.heading),axisZ=-Math.sin(spikeStrip.heading);
  var along=relX*axisX+relZ*axisZ,across=relX*(-axisZ)+relZ*axisX;
  return Math.abs(along)<5.6&&Math.abs(across)<1.15;
}
function makeSpikeStrip(x,z,heading){
  removeSpikeStrip();
  var g=new THREE.Group();g.position.set(x,groundHeight(x,z)+0.16,z);g.rotation.y=heading;
  var base=box(11,0.1,0.55,new THREE.MeshStandardMaterial({color:0x22222c,roughness:.7}),0,0,0,g);
  base.castShadow=false;
  var spikeGeo=new THREE.ConeGeometry(0.09,0.42,5);
  var spikes=new THREE.InstancedMesh(spikeGeo,new THREE.MeshStandardMaterial({color:0xd8dde8,metalness:.9,roughness:.3}),36);
  var dummy=new THREE.Object3D();
  for(var i=0;i<36;i++){
    dummy.position.set(-5.2+i*0.3,0.24,(i%2?0.14:-0.14));
    dummy.rotation.set(0,0,0);dummy.updateMatrix();spikes.setMatrixAt(i,dummy.matrix);
  }
  spikes.instanceMatrix.needsUpdate=true;g.add(spikes);
  [-5.8,5.8].forEach(function(off){
    var cone=new THREE.Mesh(new THREE.ConeGeometry(0.34,0.8,10),new THREE.MeshStandardMaterial({color:0xff6a1e,roughness:.8}));
    cone.position.set(off,0.4,0);cone.castShadow=true;g.add(cone);
  });
  scene.add(g);
  spikeStrip={mesh:g,x:x,z:z,heading:heading,life:26};
  toast('⚠ FAIXA DE PREGOS','A polícia jogou spike strip na pista!',2200);
}
function removeSpikeStrip(){if(spikeStrip){scene.remove(spikeStrip.mesh);spikeStrip=null;}}
function spawnRoadblock(){
  clearRoadblock();
  var snap=snapRoadAhead(56);
  if(!snap){roadblockTimer=5;return;}
  roadblockCenter={x:snap.x,z:snap.z};
  var axisX=Math.cos(snap.rot),axisZ=-Math.sin(snap.rot);
  [-4.4,4.4].forEach(function(off,i){
    var car=addCar('police',0xffffff,snap.x+axisX*off,snap.z+axisZ*off,snap.rot+Math.PI/2+(i?0.45:-0.45),'roadblock');
    roadblock.push(car);
  });
  for(var i=-2;i<=2;i++){
    var cone=new THREE.Mesh(new THREE.ConeGeometry(0.34,0.8,10),new THREE.MeshStandardMaterial({color:0xff6a1e,roughness:.8}));
    cone.position.set(snap.x+axisX*i*2.6,groundHeight(snap.x+axisX*i*2.6,snap.z+axisZ*i*2.6)+0.4,snap.z+axisZ*i*2.6);
    cone.castShadow=true;scene.add(cone);
    var coneProp=registerProp(cone,'cone',cone.position.x,cone.position.z,0,{temp:true});
    roadblock.push({mesh:cone,x:cone.position.x,z:cone.position.z,cone:true,prop:coneProp});
  }
  toast('🚧 BLOQUEIO POLICIAL','Viaturas fechando a pista à frente!',2400);
}
function clearRoadblock(){
  roadblock.forEach(function(c){
    var i=cars.indexOf(c);if(i>=0)cars.splice(i,1);
    if(c.prop&&typeof PROPS!=='undefined'&&PROPS){
      var pi=PROPS.indexOf(c.prop);if(pi>=0)PROPS.splice(pi,1);
    }
    scene.remove(c.mesh);
  });
  roadblock=[];roadblockCenter=null;
}
function makeHeli(){
  var g=new THREE.Group();
  var bodyMat=new THREE.MeshStandardMaterial({color:0x1c2a6e,roughness:.35,metalness:.5});
  var body=new THREE.Mesh(new THREE.SphereGeometry(1.5,16,12),bodyMat);
  body.scale.set(1,0.92,1.7);body.castShadow=true;g.add(body);
  var glass=new THREE.Mesh(new THREE.SphereGeometry(1.18,16,12),matGlass);
  glass.scale.set(0.92,0.8,1);glass.position.set(0,0.18,1.05);g.add(glass);
  var tail=box(0.42,0.42,4.6,bodyMat,0,0.25,-4.2,g);
  var fin=box(0.14,1.3,0.8,bodyMat,0,0.8,-6.3,g);
  var rotor=new THREE.Group();rotor.position.y=1.55;g.add(rotor);
  [0,Math.PI/2].forEach(function(a){
    var blade=box(11,0.06,0.5,new THREE.MeshStandardMaterial({color:0x22222c,roughness:.6}),0,0,0,rotor);
    blade.rotation.y=a;blade.castShadow=false;
  });
  var tailRotor=box(0.08,1.7,0.3,new THREE.MeshStandardMaterial({color:0x22222c}),0.3,0.8,-6.3,g);
  var rotorDisc=new THREE.Mesh(new THREE.CircleGeometry(5.6,36),
    new THREE.MeshBasicMaterial({color:0x14141e,transparent:true,opacity:0.15,depthWrite:false,side:THREE.DoubleSide}));
  rotorDisc.rotation.x=-Math.PI/2;rotor.add(rotorDisc);
  var heliStripe=box(3.06,0.34,2.4,new THREE.MeshBasicMaterial({color:0xffd23e}),0,0.28,0.2,g);
  heliStripe.castShadow=false;
  /* assinatura policial Miami: faixa azul-marinho/branca, holofote e antenas */
  [-1,1].forEach(function(sd){
    var ant=box(0.05,0.7,0.05,matPole,sd*0.7,1.15,-1.3,g);ant.rotation.x=0.4;ant.castShadow=false;
    var step=box(0.5,0.07,0.9,matPole,sd*1.55,-1.35,0.5,g);step.castShadow=false;
  });
  var searchPod=new THREE.Mesh(new THREE.SphereGeometry(0.34,12,10),
    new THREE.MeshStandardMaterial({color:0x14141c,roughness:.4,metalness:.5}));
  searchPod.position.set(0.85,-1.25,1.15);g.add(searchPod);
  var spotLight=new THREE.SpotLight(0xfff0c0,1100,95,0.34,0.55,1.7);
  spotLight.position.set(0,-1.2,0.9);g.add(spotLight);
  spotLight.target.position.set(0,-32,3);g.add(spotLight.target);
  [-0.95,0.95].forEach(function(x){
    box(0.14,0.9,0.14,matPole,x,-1.5,0.7,g);box(0.14,0.9,0.14,matPole,x,-1.5,-0.9,g);
    box(0.16,0.14,3.1,matPole,x,-1.95,-0.1,g);
  });
  var stripe=box(3.04,0.5,2.2,new THREE.MeshBasicMaterial({color:0xffffff}),0,-0.35,0.2,g);
  stripe.castShadow=false;
  var spot=new THREE.Mesh(new THREE.ConeGeometry(7,30,20,1,true),
    new THREE.MeshBasicMaterial({color:0xfff2c4,transparent:true,opacity:0.13,depthWrite:false,side:THREE.DoubleSide}));
  spot.position.y=-16;g.add(spot);
  var beacon=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8),new THREE.MeshBasicMaterial({color:0xff2244}));
  beacon.position.y=1.85;g.add(beacon);
  scene.add(g);
  var spotGround=new THREE.Mesh(new THREE.CircleGeometry(6.5,26),
    new THREE.MeshBasicMaterial({color:0xfff2c4,transparent:true,opacity:0.20,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  spotGround.rotation.x=-Math.PI/2;spotGround.position.set(P.x,0.16,P.z);spotGround.renderOrder=2;scene.add(spotGround);
  return{mesh:g,rotor:rotor,tailRotor:tailRotor,beacon:beacon,spot:spot,spotGround:spotGround,angle:rand(0,6.28),chatter:6};
}
function removeHeli(){
  if(!heli)return;
  scene.remove(heli.mesh);
  if(heli.spotGround)scene.remove(heli.spotGround);
  heli=null;
}
var camYaw=1.9+Math.PI,camPitch=0.34,camMode=1,camPos=new THREE.Vector3(-70,9,132);
var gameMinutes=15*60; /* tarde: o ciclo de 10 min leva ao entardecer e à noite */
var keys={},joyVec={x:0,y:0},btnFlags={};
var toastTimer=null;
function toast(big,small,ms){
  $('toastBig').textContent=big;$('toastSmall').textContent=small||'';
  $('toast').classList.add('show');
  if(toastTimer)clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){$('toast').classList.remove('show');},ms||2600);
}
function addMoney(n){P.money+=n;updatePlayerHud();if(typeof saveGame==='function')saveGame(false);}
function addWanted(n,why){
  if(P.crimeCd>0&&n>0)return;
  var before=P.wanted;
  P.wanted=clamp(P.wanted+n,0,6);
  if(P.wanted>before){sfx('star');P.crimeCd=4;policeHiddenT=0;searchToastShown=false;lastKnown={x:P.x,z:P.z};}
  if(why&&P.wanted>before)toast('★'.repeat(P.wanted),why,1700);
}
function damage(n,opts){
  if(P.dead)return;
  var lethal=opts&&opts.lethal; /* explosão dentro do carro: colete/cobertura não salvam */
  if(!lethal&&typeof COVER!=='undefined'&&COVER.on&&!(typeof AIM!=='undefined'&&AIM.active))n*=0.35; /* agachado atrás da cobertura */
  if(!lethal&&P.armor>0){var absorbed=Math.min(P.armor,n*0.65);P.armor-=absorbed;n-=absorbed;}
  P.health-=n;sfx('hurt');
  showHealthBar(); /* barrinha de vida sobe no canto inferior esquerdo */
  if(P.health<=0){P.health=0;showHealthBar();wasted();}
}
function wasted(){
  P.dead=true;P.deadTimer=3.2;P.wanted=0;clearPolice();
  if(SIDE.active)setTimeout(function(){sideFail('Você se ferrou no meio do trabalho');},3600);
  toast('SE FERROU!','Você acordou no hospital de Neon Bay…',3000);
  addMoney(-Math.min(150,P.money));
}
function busted(){
  P.dead=true;P.deadTimer=3.2;P.wanted=0;clearPolice();
  if(SIDE.active)setTimeout(function(){sideFail('A polícia te pegou no meio do trabalho');},3600);
  toast('PRESO!','A polícia te pegou. Multa paga, de volta às ruas.',3000);
  addMoney(-Math.min(200,P.money));
}
function respawn(){
  flatTire=0;removeSpikeStrip();clearRoadblock();removeHeli();
  /* seguro da Lúcia: se o esportivo explodiu, um igual espera na mansão —
     senão a missão 2 travava pra sempre. O destroço continua inutilizável. */
  if(heroCar.wrecked&&typeof repairCarVisual==='function'){
    heroCar.wrecked=false;heroCar.health=100;heroCar.burning=0;heroCar.speed=0;
    heroCar.x=MANSION.carX;heroCar.z=MANSION.carZ;heroCar.heading=0;heroCar.mode='parked';
    repairCarVisual(heroCar);
    heroCar.mesh.position.set(heroCar.x,groundHeight(heroCar.x,heroCar.z),heroCar.z);
    heroCar.mesh.rotation.set(0,0,0);
    setTimeout(function(){toast('💗 SEGURO DA LÚCIA','O esportivo explodido foi trocado — o novo tá na mansão',3600);},600);
  }
  var bringCar=P.inCar||(P.lastCar&&!P.lastCar.wrecked&&P.lastCar!==heroCar?P.lastCar:null);
  if(bringCar){
    bringCar.mode='parked';bringCar.speed=0;bringCar.steer=0;bringCar.flipped=false;bringCar.rollAngle=0;bringCar.airY=0;
    bringCar.x=MANSION.carX;bringCar.z=MANSION.carZ+8;bringCar.heading=0.7;
    bringCar.mesh.position.set(bringCar.x,groundHeight(bringCar.x,bringCar.z),bringCar.z);
    bringCar.mesh.rotation.set(0,bringCar.heading,0);
    P.lastCar=bringCar;
    setTimeout(function(){toast('🚗 TEU CARRO TÁ NA MANSÃO','Estacionado na frente, sócio',3200);},800);
  }
  P.inCar=null;
  P.x=MANSION.spawnX;P.z=MANSION.spawnZ;P.y=groundHeight(P.x,P.z);P.jumpY=0;P.heading=0.7;P.health=100;P.armor=Math.max(P.armor,25);
  P.speed=0;P.spinVel=0;P.shake=0; /* bug: velocidade/giro da morte vazavam pro respawn */
  P.dead=false;P.bustedTimer=0;
  if(typeof SLOWMO!=='undefined'){SLOWMO.t=0;SLOWMO.scale=1;document.body.classList.remove('slowmo');}
  if(typeof toggleWheel==='function')toggleWheel(false);
  if(typeof togglePartnerBar==='function')togglePartnerBar(false);
  if(typeof PARTNER_ORDER!=='undefined'){PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;}
  if(typeof COVER!=='undefined')COVER.on=false;
  if(typeof AIM!=='undefined')AIM.on=false;
  P.mesh.scale.y=1;
  P.mesh.visible=true;P.partner.visible=true;
  P.partner.position.set(MANSION.x+3.5,groundHeight(MANSION.x+3.5,MANSION.z+3),MANSION.z+3);
  camYaw=P.heading+Math.PI;camPos.set(P.x+Math.sin(camYaw)*9,P.y+4.6,P.z+Math.cos(camYaw)*9);
  syncMeshes(0);saveGame(true);
}
function clearPolice(){
  if(typeof clearFootCops==='function')clearFootCops();
  police.forEach(function(c){
    var i=cars.indexOf(c);if(i>=0)cars.splice(i,1);
    scene.remove(c.mesh);
  });
  police=[];
  removeSpikeStrip();clearRoadblock();removeHeli();
}

/* ================= missions ================= */
var missionIdx=0,missionData={},deliveryCount=0,lastMissionDom=-1;
var racePoints=[[-225,-2],[-15,-118],[195,-74],[272,6],[-82,158],[15,17]];
var missions=[
  /* ACABAMENTO 30/12 (veredito do diretor): nada de cair solto na mansão
     e andar 220 m sem saber o que aprontar. Cadeia curta: carro ao lado
     -> entra -> dirige até o contato -> oficina. Cada passo com recompensa
     ou encrenca nova, e o objetivo sempre diz a tecla/botão. */
  {tag:'CAPÍTULO 1 • MISSÃO 1 — SÓCIOS',txt:'Vocês fugiram do xerife e se esconderam na mansão da Lúcia. Vá até o esportivo dela, na garagem ao lado',hint:'ande até o marcador rosa',target:function(){return{x:heroCar.x,z:heroCar.z};},
   check:function(){return dist2d(P.x,P.z,heroCar.x,heroCar.z)<5;},
   done:function(){toast('O ESPORTIVO DA LÚCIA','“Entra. A gente tem um contato esperando na praça.”',3400);sfx('missionStart');}},
  {tag:'CAPÍTULO 1 • MISSÃO 2 — ENTRA NO CARRO',txt:'Entre no esportivo da Lúcia',hint:'perto do carro: E ou botão ENTRAR',target:function(){return{x:heroCar.x,z:heroCar.z};},
   check:function(){return P.inCar===heroCar;},
   done:function(){toast('QUE MÁQUINA!','Agora dirige até a praça da fonte — segue a seta do objetivo',3400);sfx('missionStart');}},
  {tag:'CAPÍTULO 1 • MISSÃO 3 — O CONTATO',txt:'Dirija até a praça da fonte: o contato espera lá',hint:'segue o marcador rosa no mapa',target:function(){return{x:PLAZA.x,z:PLAZA.z};},
   check:function(){return dist2d(P.x,P.z,PLAZA.x,PLAZA.z)<11;},
   done:function(){addMoney(100);toast('CONTATO FEITO','+$100 — “Vocês dois? O xerife tá furioso. Troca essa placa já!”',3600);sfx('mission');}},
  {tag:'CAPÍTULO 1 • MISSÃO 4 — PLACA NOVA',txt:'Leve o esportivo à OFICINA pra trocar a placa (marcador)',target:function(){return{x:165,z:-63};},
   check:function(){return P.inCar===heroCar&&dist2d(P.x,P.z,165,-63)<10;},
   done:function(){addMoney(600);heroCar.owner='player';P.crimeCd=0;addWanted(2,'O xerife reconheceu o carro!');toast('PLACA TROCADA','+$600 — mas o xerife viu tudo. Corre!',3200);sfx('mission');}},
  {tag:'CAPÍTULO 1 • MISSÃO 5 — O PREJUÍZO',txt:'Colete 5 pacotes de dinheiro: é o prejuízo da porta quebrada',target:function(){
      var best=null,bd=1e9;
      pickups.forEach(function(p){if(p.kind==='cash'&&!p.taken){var d=dist2d(P.x,P.z,p.x,p.z);if(d<bd){bd=d;best=p;}}});
      return best?{x:best.x,z:best.z}:{x:PLAZA.x,z:PLAZA.z};
    },
   check:function(){return missionData.cash>=5;},
   done:function(){addMoney(400);toast('PREJUÍZO PAGO','+$400 — Lúcia aprova. Agora some do mapa',3200);sfx('mission');}},
  {tag:'CAPÍTULO 1 • MISSÃO 6 — FUGA',txt:'Despiste o xerife e chegue ao esconderijo na ilha-barreira',target:function(){return{x:272,z:6};},
   check:function(){return dist2d(P.x,P.z,272,6)<11;},
   done:function(){addMoney(800);P.wanted=0;clearPolice();toast('SUMIU DO RADAR','+$800 — ficha limpa (por enquanto)',3000);sfx('mission');}},
  {tag:'CAPÍTULO 1 • MISSÃO 7 — CORRIDA NEON',txt:'Último trabalho do capítulo: passe pelos checkpoints de carro, o mais rápido que puder',target:function(){var p=racePoints[Math.min(missionData.cp||0,racePoints.length-1)];return{x:p[0],z:p[1]};},
   check:function(){
     var p=racePoints[Math.min(missionData.cp||0,racePoints.length-1)];
     /* corrida é de carro: checkpoint a pé/nadando não conta (bug testado) */
     if(P.inCar&&dist2d(P.x,P.z,p[0],p[1])<11){missionData.cp=(missionData.cp||0)+1;sfx('cash');if(missionData.cp<racePoints.length)toast('CHECKPOINT '+(missionData.cp)+'/'+racePoints.length,'Vai, vai, vai!',1300);}
     return (missionData.cp||0)>=racePoints.length;
   },
   done:function(){var t=Math.round(missionData.time||0);var prize=Math.max(500,1600-t*8);addMoney(prize+1000);chapterDone=true;toast('🏆 CAPÍTULO 1 COMPLETO','Corrida '+t+'s • +$'+prize+' • bônus de sócios +$1000',5200);sfx('mission');saveGame(true);}}
];
function currentMission(){
  if(missionIdx<missions.length)return missions[missionIdx];
  return{tag:'CAPÍTULO 2 EM BREVE • ENTREGA '+(deliveryCount+1),txt:'Trabalho extra: leve o carro até o marcador antes que a polícia perceba',
    target:function(){if(!missionData.dest)newDelivery();return missionData.dest;},
    check:function(){return !!(P.inCar&&missionData.dest&&dist2d(P.x,P.z,missionData.dest.x,missionData.dest.z)<10);},
    done:function(){deliveryCount++;addMoney(450);if(Math.random()<.6){P.crimeCd=0;addWanted(1,'Entrega suspeita registrada');}toast('ENTREGA FEITA','+$450',2400);sfx('mission');newDelivery();}};
}
function newDelivery(){
  var rp=nearestRoadPoint(rand(-210,210),rand(-125,125),0,1e9);
  missionData.dest=rp?{x:rp.x,z:rp.z}:{x:PLAZA.x,z:PLAZA.z+16}; /* sem rua achada, destino seguro em vez de crash */
}
function startMission(i){
  missionIdx=i;missionData={cash:0,cp:0,time:0};
  if(i>=missions.length)newDelivery();
  if(i===5){P.crimeCd=0;P.wanted=Math.max(P.wanted,3);}
  if(typeof saveGame==='function')saveGame(true);
}
function updateMission(dt){
  if(SIDE.active&&SIDE.obj){
    /* missão secundária manda no objetivo/marcador; o Capítulo 1 espera */
    marker.position.set(SIDE.obj.x,groundHeight(SIDE.obj.x,SIDE.obj.z),SIDE.obj.z);
    marker.visible=true;
    if(elapsed-lastMissionDom>0.15){lastMissionDom=elapsed;
      $('objTxt').textContent=SIDE.obj.txt;
      document.querySelector('#objective .tag').textContent=SIDE.obj.tag;
      $('objDist').textContent='◆ '+Math.round(dist2d(P.x,P.z,SIDE.obj.x,SIDE.obj.z))+' m'+(SIDE.obj.extra?' • '+SIDE.obj.extra:'');
    }
    return;
  }
  var m=currentMission();
  missionData.time=(missionData.time||0)+dt;
  var t=m.target();
  marker.position.set(t.x,groundHeight(t.x,t.z),t.z);
  marker.visible=true;
  if(elapsed-lastMissionDom>0.15){lastMissionDom=elapsed;$('objTxt').textContent=m.txt;
  document.querySelector('#objective .tag').textContent=m.tag;
  var d=Math.round(dist2d(P.x,P.z,t.x,t.z));
  var rel=Math.atan2(t.x-P.x,t.z-P.z)-(camYaw+Math.PI);
  while(rel>Math.PI)rel-=Math.PI*2;while(rel<-Math.PI)rel+=Math.PI*2;
  var arrow=['↑','↗','→','↘','↓','↙','←','↖'][((Math.round(rel/(Math.PI/4))%8)+8)%8];
  $('objDist').textContent=arrow+' '+d+' m'+(m.hint?'  •  '+m.hint:'')+(missionIdx===4?'  •  pacotes: '+(missionData.cash||0)+'/5':'')+(missionIdx===6?'  •  '+(missionData.cp||0)+'/'+racePoints.length+'  •  '+Math.round(missionData.time||0)+'s':'');
  }
  if(m.check()){
    m.done();
    startMission(missionIdx+1);
  }
}

/* ================= progresso salvo + garagem (loop do jogo) ================= */
var SAVE_KEY='gtneon6-cidade-neon-save-v1';
var chapterDone=false,cutsceneSeen=false,saveData=null,lastSaveAt=0,garageOpen=false;
var ownedCars=[{id:'hero',type:'sport',color:0xff2e5a,name:'Esportivo da Lúcia'}];
heroCar.ownedId='hero';heroCar.owner='player';
function loadSave(){
  try{
    var raw=window.localStorage&&window.localStorage.getItem(SAVE_KEY);
    if(!raw)return null;
    var d=JSON.parse(raw);
    if(!d||typeof d!=='object'||Array.isArray(d)||d.v!==1)return null;
    /* save corrompido/de versão antiga não pode quebrar o jogo: cada campo
       é conferido e o que não presta volta pro padrão, sem perder o resto.
       (missionIdx fracionário fazia missions[2.5] ser undefined e o frame
       quebrava pra sempre; ownedCars com item nulo derrubava o CONTINUAR.) */
    function num(v,def){return (typeof v==='number'&&isFinite(v))?v:def;}
    function intIn(v,def,lo,hi){return clamp(Math.floor(num(v,def)),lo,hi);}
    d.money=intIn(d.money,250,0,999999999);
    d.missionIdx=intIn(d.missionIdx,0,0,missions.length);
    d.deliveryCount=intIn(d.deliveryCount,0,0,99999);
    d.health=clamp(num(d.health,100)||100,20,100);
    d.armor=clamp(num(d.armor,50),0,100);
    d.char=(d.char==='rafa')?'rafa':'luna';
    d.chapterDone=!!d.chapterDone;d.cutsceneSeen=!!d.cutsceneSeen;
    d.x=num(d.x,MANSION.spawnX);d.z=num(d.z,MANSION.spawnZ);
    if(!pointInPoly(d.x,d.z,MAP_LIMIT)){d.x=MANSION.spawnX;d.z=MANSION.spawnZ;}
    d.heading=num(d.heading,0.85);
    d.heroColor=intIn(d.heroColor,0xff2e5a,0,0xffffff);
    if(typeof d.heroX==='number'&&isFinite(d.heroX)&&typeof d.heroZ==='number'&&isFinite(d.heroZ)
       &&pointInPoly(d.heroX,d.heroZ,MAP_LIMIT)){
      d.heroHeading=num(d.heroHeading,0);
    }else{d.heroX=null;d.heroZ=null;d.heroHeading=0;}
    var cleanDone={};
    if(d.sideDone&&typeof d.sideDone==='object'&&!Array.isArray(d.sideDone)){
      for(var si=1;si<=5;si++)if(d.sideDone[si])cleanDone[si]=true;
    }
    d.sideDone=cleanDone;
    d.hulkSaved=!!d.hulkSaved;d.hulkGone=!!d.hulkGone;d.heroWrecked=!!d.heroWrecked;
    d.minutes=(typeof d.minutes==='number'&&isFinite(d.minutes))?d.minutes:null;
    if(typeof d.sideWeapon!=='string')d.sideWeapon=null;
    var seenIds={},cleanCars=[];
    if(Array.isArray(d.ownedCars)){
      d.ownedCars.forEach(function(o){
        if(cleanCars.length>=12||!o||typeof o!=='object')return;
        if(typeof o.id!=='string'||!o.id||seenIds[o.id])return;
        if(['sport','sedan','pickup','taxi','moto','food','tow'].indexOf(o.type)<0)return;
        seenIds[o.id]=true;
        cleanCars.push({id:o.id,type:o.type,
          color:intIn(o.color,0xff2e5a,0,0xffffff),
          name:(typeof o.name==='string'&&o.name)?o.name.slice(0,60):'Carro'});
      });
    }
    if(!seenIds.hero)cleanCars.unshift({id:'hero',type:'sport',color:d.heroColor,name:'Esportivo da Lúcia'});
    d.ownedCars=cleanCars;
    return d;
  }catch(e){return null;}
}
function saveGame(force){
  if(PHOTO_MODE)return; /* modo foto não toca no progresso: nem grava, nem apaga */
  if(!P.started&&!cutsceneSeen)return;
  var now=performance.now();
  if(!force&&now-lastSaveAt<2500)return;
  lastSaveAt=now;
  try{
    var d={v:1,money:Math.round(P.money),missionIdx:missionIdx,deliveryCount:deliveryCount,
      chapterDone:chapterDone,cutsceneSeen:cutsceneSeen,char:P.char,
      x:Math.round(P.x*10)/10,z:Math.round(P.z*10)/10,heading:P.heading,
      health:Math.round(P.health),armor:Math.round(P.armor),
      ownedCars:ownedCars,heroColor:heroCar.color,
      sideDone:SIDE.done,hulkSaved:SIDE.hulkSaved,hulkGone:SIDE.hulkGone,sideWeapon:SIDE.weapon,
      heroX:Math.round(heroCar.x*10)/10,heroZ:Math.round(heroCar.z*10)/10,heroHeading:heroCar.heading,heroWrecked:!!heroCar.wrecked,
      minutes:Math.round(gameMinutes),
      ammo:(typeof WEAPONS!=='undefined')?{pistola:WEAPONS.pistola.ammo,fuzil:WEAPONS.fuzil.ammo,doze:WEAPONS.doze.ammo,granada:WEAPONS.granada.ammo}:null,
      savedAt:Date.now()};
    window.localStorage.setItem(SAVE_KEY,JSON.stringify(d));
    saveData=d;
  }catch(e){}
}
function clearSave(){
  try{window.localStorage.removeItem(SAVE_KEY);}catch(e){}
  saveData=null;
}
function applySaveToMenu(){
  saveData=loadSave();
  if(saveData){
    var m=Math.min(saveData.missionIdx||0,missions.length);
    $('playBtn').textContent='CONTINUAR';
    $('playBtn').setAttribute('data-desc','Volta pra Neon Bay de onde você parou, com sua grana, seus carros e a missão atual.');
    $('newBtn').style.display='block';
    $('newBtn').setAttribute('data-desc','Apaga o progresso salvo e recomeça a história do zero, com a cutscene de abertura.');
    var sideCount=saveData.sideDone?Object.keys(saveData.sideDone).filter(function(k){return saveData.sideDone[k];}).length:0;
    $('saveNote').textContent='Progresso salvo neste aparelho • $'+(saveData.money||0)+' • '+(saveData.chapterDone?'Capítulo 1 completo 🏆':'Capítulo 1, missão '+Math.min(m+1,6)+' de 6')+' • secundárias '+sideCount+'/5';
  }else{
    $('playBtn').textContent='JOGAR HISTÓRIA';
    $('newBtn').style.display='block';
    $('newBtn').setAttribute('data-desc','Começa a história do zero, com a cutscene de abertura.');
    $('saveNote').textContent='';
  }
}
function resetProgress(){
  clearSave();
  P.money=250;P.health=100;P.armor=50;P.wanted=0;P.char='luna';P.mesh=luna;P.partner=rafa;P.partnerName='JASON';
  $('charTag').textContent='LÚCIA';
  missionIdx=0;deliveryCount=0;chapterDone=false;cutsceneSeen=false;
  SIDE.done={};SIDE.hulkSaved=false;SIDE.hulkGone=false;SIDE.weapon=null;SIDE.active=0;SIDE.obj=null;
  if(typeof WEAPONS!=='undefined'){WEAPONS.pistola.ammo=72;WEAPONS.fuzil.ammo=120;WEAPONS.doze.ammo=24;WEAPONS.granada.ammo=8;}
  if(typeof PARTNER_ORDER!=='undefined'){PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;PARTNER_ORDER.t=0;}
  SIDE.npcs.beco.mesh.visible=true;SIDE.npcs.trabalhador.mesh.visible=true;
  ownedCars=[{id:'hero',type:'sport',color:0xff2e5a,name:'Esportivo da Lúcia'}];
  cars.slice().forEach(function(c){
    if(c.ownedId&&c.ownedId!=='hero'){var i=cars.indexOf(c);if(i>=0)cars.splice(i,1);scene.remove(c.mesh);}
  });
  heroCar.color=0xff2e5a;if(heroCar.paintMat)heroCar.paintMat.color.setHex(0xff2e5a);
  heroCar.health=100;heroCar.wrecked=false;heroCar.burning=0;heroCar.owner='player';heroCar.ownedId='hero';
  if(typeof repairCarVisual==='function')repairCarVisual(heroCar);
  clearPolice();
}
function restoreFromSave(d){
  P.money=typeof d.money==='number'?d.money:250;
  P.health=clamp(d.health||100,20,100);P.armor=clamp(d.armor||50,0,100);
  missionIdx=clamp(Math.floor(d.missionIdx||0),0,missions.length);
  deliveryCount=d.deliveryCount||0;chapterDone=!!d.chapterDone;cutsceneSeen=!!d.cutsceneSeen;
  if(Array.isArray(d.ownedCars)&&d.ownedCars.length){ownedCars=d.ownedCars;ownedCars.forEach(function(o){if(o.name)o.name=o.name.replace('Luna','Lúcia').replace('Rafa','Jason');});}
  if(d.sideDone&&typeof d.sideDone==='object')SIDE.done=d.sideDone;
  SIDE.hulkSaved=!!d.hulkSaved;SIDE.hulkGone=!!d.hulkGone;
  if(d.sideWeapon&&SIDE_WEAPONS[d.sideWeapon])SIDE.weapon=d.sideWeapon;
  if(typeof d.minutes==='number'&&isFinite(d.minutes))gameMinutes=d.minutes;
  if(d.ammo&&typeof d.ammo==='object'&&typeof WEAPONS!=='undefined'){
    ['pistola','fuzil','doze','granada'].forEach(function(k){
      if(typeof d.ammo[k]==='number'&&isFinite(d.ammo[k]))
        WEAPONS[k].ammo=clamp(Math.round(d.ammo[k]),0,999);
    });
  }
  if(SIDE.done[1])SIDE.npcs.beco.mesh.visible=false;
  if(SIDE.done[4])SIDE.npcs.trabalhador.mesh.visible=false;
  if(d.char==='rafa'){P.char='rafa';P.mesh=rafa;P.partner=luna;P.partnerName='LÚCIA';$('charTag').textContent='JASON';}
  else{P.char='luna';P.mesh=luna;P.partner=rafa;P.partnerName='JASON';$('charTag').textContent='LÚCIA';}
  if(typeof d.heroColor==='number'){heroCar.color=d.heroColor;if(heroCar.paintMat)heroCar.paintMat.color.setHex(d.heroColor);}
  /* carro da Lúcia salvo dentro de prédio/água ficava inalcançável (missão 2) */
  if(typeof d.heroX==='number'&&typeof d.heroZ==='number'&&!isWater(d.heroX,d.heroZ)&&!pointInCollider(d.heroX,d.heroZ,1.2)){
    heroCar.x=d.heroX;heroCar.z=d.heroZ;heroCar.heading=d.heroHeading||0;heroCar.speed=0;heroCar.mode='parked';
    heroCar.mesh.position.set(heroCar.x,groundHeight(heroCar.x,heroCar.z),heroCar.z);
    heroCar.mesh.rotation.set(0,heroCar.heading,0);
  }
  if(d.heroWrecked){ /* destroço salvo continua destroço */
    heroCar.wrecked=true;heroCar.health=0;heroCar.mode='parked';heroCar.speed=0;
    heroCar.dmg={front:1,left:1,right:1,rear:1,roof:1};
    if(typeof applyDentVisual==='function')applyDentVisual(heroCar);
    if(heroCar.paintMat)heroCar.paintMat.color.setHex(0x1c1a1e);
  }
  /* carros comprados voltam pra garagem da oficina */
  ownedCars.forEach(function(o,i){
    if(o.id==='hero')return;
    if(cars.some(function(c){return c.ownedId===o.id;}))return;
    var spotX=158+(i%3)*7,spotZ=-58-Math.floor(i/3)*7;
    var car=addCar(o.type,o.color,spotX,spotZ,Math.PI,'parked');
    car.owner='player';car.ownedId=o.id;
    if(car.paintMat)car.paintMat.color.setHex(o.color);
  });
}
var SHOP_CARS=[
  {type:'sedan',name:'Sedã Neon',price:800,desc:'Discreto, rápido o bastante e barato de manter.'},
  {type:'taxi',name:'Táxi da Praia',price:1100,desc:'Ninguém desconfia de um táxi. Quase ninguém.'},
  {type:'pickup',name:'Caminhonete Miami',price:1500,desc:'Aguenta pancada e leva o prejuízo na caçamba.'},
  {type:'sport',name:'Esportivo GT',price:2600,desc:'O sonho do Jason. A Lúcia aprova — se pagar à vista.'},
  {type:'moto',name:'Moto Neon',price:950,desc:'Leve, rápida e cabe em qualquer beco. Capacete é opcional em Neon Bay.'},
  {type:'food',name:'Food Truck Lanches Neon',price:3200,desc:'Cozinha sobre rodas. Pesado, lento e impossível de ignorar.'},
  {type:'tow',name:'Guincho da Oficina',price:2800,desc:'Plataforma, cabo e giroflex âmbar. Resgata — ou rouba — com estilo.'}
];
var SHOP_COLORS=[0xff2e5a,0xff7a3e,0xffd23e,0x37e08b,0x12b5a5,0x22d3ee,0x2a6ad8,0x7a3df0,0xff8ac2,0xf2f2f2,0x1c1c24,0xc0c8d8];
function carDisplayName(car){
  if(!car)return'—';
  var o=ownedCars.filter(function(x){return x.id===car.ownedId;})[0];
  if(o)return o.name;
  return{ sport:'Esportivo',sedan:'Sedã',pickup:'Caminhonete',taxi:'Táxi',police:'Viatura'}[car.type]||'Carro';
}
function paintTargetCar(){
  if(P.inCar)return P.inCar;
  var near=nearestCar(18);
  return near||heroCar;
}
function nearGarage(){
  return P.started&&!CUT.active&&!(typeof SAD!=='undefined'&&SAD.active)
    &&!(typeof SIDE!=='undefined'&&SIDE&&sideMoveLocked()) /* não abre a loja no meio de cena travada de secundária */
    &&(dist2d(P.x,P.z,175,-73)<19||dist2d(P.x,P.z,165,-63)<15);
}
function renderShop(){
  $('garageCash').textContent='$ '+Math.max(0,Math.round(P.money));
  var grid=$('shopCars');grid.innerHTML='';
  SHOP_CARS.forEach(function(item){
    var owned=ownedCars.some(function(o){return o.type===item.type&&o.id!=='hero';})||(item.type==='sport'&&ownedCars.some(function(o){return o.id==='hero';}));
    var btn=document.createElement('button');
    btn.className='shopItem'+(owned?' owned':'');
    btn.innerHTML='<b>'+item.name+'</b><span>'+(owned?'SEU ✓ — trazer pra oficina':'$'+item.price)+'</span><small>'+item.desc+'</small>';
    btn.disabled=!owned&&P.money<item.price;
    btn.addEventListener('click',function(){buyCar(item);});
    grid.appendChild(btn);
  });
  var target=paintTargetCar();
  $('paintTarget').textContent='Pinta: '+carDisplayName(target)+(P.wanted>0?' • pintar despista a polícia (sem viatura colada)':'');
  var sw=$('shopColors');sw.innerHTML='';
  SHOP_COLORS.forEach(function(hex){
    var b=document.createElement('button');
    b.className='swatch';b.title='Pintar por $150';
    b.style.background='#'+hex.toString(16).padStart(6,'0');
    b.addEventListener('click',function(){paintCar(hex);});
    sw.appendChild(b);
  });
  var svc=$('shopServices');svc.innerHTML='';
  [
    {name:'Trocar a placa',price:300,desc:'Some com as estrelas na hora.',fn:function(){
      if(P.wanted<=0){toast('FICHA LIMPA','Você não tá procurado agora',2000);return false;}
      P.wanted=0;clearPolice();toast('PLACA NOVA','O xerife perdeu seu rastro',2600);return true;}},
    {name:'Revisão completa',price:200,desc:'Carro consertado (até destroço explodido volta), vida e colete cheios.',fn:function(){
      var c=paintTargetCar();
      if(c){c.health=100;c.wrecked=false;c.burning=0;
        if(typeof repairCarVisual==='function')repairCarVisual(c);}
      flatTire=0;P.health=100;P.armor=100;
      toast('REVISÃO FEITA','Prontos pro próximo trabalho',2400);return true;}}
  ].forEach(function(s){
    var btn=document.createElement('button');
    btn.className='shopItem';
    btn.innerHTML='<b>'+s.name+'</b><span>$'+s.price+'</span><small>'+s.desc+'</small>';
    btn.disabled=P.money<s.price;
    btn.addEventListener('click',function(){
      if(P.money<s.price)return;
      if(s.fn()){addMoney(-s.price);sfx('cash');renderShop();saveGame(true);}
    });
    svc.appendChild(btn);
  });
}
function buyCar(item){
  var existing=ownedCars.filter(function(o){return o.type===item.type;})[0];
  if(existing){
    var car=cars.filter(function(c){return c.ownedId===existing.id;})[0]||(existing.id==='hero'?heroCar:null);
    if(car&&car!==P.inCar){
      car.x=165;car.z=-58;car.heading=Math.PI;car.speed=0;car.mode='parked';
      if(!car.wrecked)car.health=Math.max(car.health,70); /* destroço continua destroço */
      car.susp=null;car._parkKey=null;alignCarToTerrain(car,0,0);
    }
    toast('CARRO NA OFICINA',existing.name+' te esperando lá fora',2600);sfx('door');renderShop();saveGame(true);return;
  }
  if(P.money<item.price){toast('SEM GRANA','Faz mais missões, sócio',2200);return;}
  addMoney(-item.price);
  var entry={id:'car-'+item.type+'-'+Date.now(),type:item.type,color:pickCarPaint(item.type),name:item.name};
  ownedCars.push(entry);
  var car2=addCar(item.type,entry.color,165,-58,Math.PI,'parked');
  car2.owner='player';car2.ownedId=entry.id;
  if(car2.paintMat)car2.paintMat.color.setHex(entry.color);
  toast('🚗 CARRO NOVO!',item.name+' é seu. Tá lá fora, na oficina',3400);
  sfx('mission');renderShop();saveGame(true);
}
function paintCar(hex){
  var car=paintTargetCar();
  if(!car)return;
  if(P.money<150){toast('SEM GRANA','Pintura custa $150',2200);return;}
  var nearest=1e9;police.forEach(function(c){nearest=Math.min(nearest,dist2d(c.x,c.z,P.x,P.z));});
  if(P.wanted>0&&nearest<26){toast('VIATURA COLADA!','Despista primeiro, pinta depois',2400);return;}
  addMoney(-150);
  car.color=hex;if(car.paintMat)car.paintMat.color.setHex(hex);
  var o=ownedCars.filter(function(x){return x.id===car.ownedId;})[0];
  if(o)o.color=hex;
  if(car===heroCar)heroCar.color=hex;
  if(P.wanted>0){P.wanted=0;clearPolice();toast('COR NOVA, FICHA LIMPA','O xerife nem reconheceu o carro',3000);}
  else toast('PINTURA NOVA',carDisplayName(car)+' de cara nova',2400);
  sfx('cash');renderShop();saveGame(true);
}
function openGarage(){
  if(!nearGarage())return;
  if(document.pointerLockElement){suppressLockEsc=true;document.exitPointerLock();}
  garageOpen=true;renderShop();$('garage').classList.add('on');$('btnGarage').classList.remove('on');
  sfx('door');
}
function closeGarage(){
  garageOpen=false;$('garage').classList.remove('on');saveGame(true);
}
$('btnGarage').addEventListener('click',openGarage);
$('garageClose').addEventListener('click',closeGarage);
window.addEventListener('beforeunload',function(){saveGame(true);});
