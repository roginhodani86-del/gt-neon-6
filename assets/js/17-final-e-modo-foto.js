/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 17 de 18
   Final e modo foto
   ------------------------------------------------------------
   Final triste cinematográfico e modo foto.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= FINAL TRISTE CINEMATOGRÁFICO (pedido do diretor) =================
   Se a Lúcia ficar PARADA por 4 segundos dirigindo, com polícia atrás dela,
   o jogo vira filme: Jason abre a porta do carona, desce com a arma na mão,
   olha pros policiais, o coronel grita FOGO e a câmera lenta entra com a
   música triste limpa por cima — TODOS os outros sons abafados (lowpass no
   barramento de fundo: tiros reais, sirene, porta, ambiente), sangue saindo
   a cada impacto, Lúcia gritando em câmera lenta, tudo preto, a música
   abafa e some, o texto de despedida em fade e volta pro MENU principal. */
var SAD={active:false,t:0,timer:0,warned:false,car:null,baseY:0,heading:0,seatZ:0,
  policeCars:[],officers:[],colonel:null,door:null,doorHole:null,gun:null,gunDropped:false,
  shots:[],flags:{},cueIdx:-2,jerk:0,jerkDir:1,hits:0,wounds:[],pool:null,
  musicNodes:null,fx:null};
var sadMusicBuf=null,sadMusicLoading=false;
function ensureSadMusic(){
  if(!AC||sadMusicBuf||sadMusicLoading)return;
  sadMusicLoading=true;
  fetch('assets/sad-ending.mp3')
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();})
    .then(decodeBuf)
    .then(function(decoded){
      sadMusicBuf=decoded;sadMusicLoading=false;
      if(SAD.active&&SAD.flags.musicWanted&&!SAD.musicNodes)startSadMusic();
    })
    .catch(function(){sadMusicLoading=false;});
}
function startSadMusic(){
  /* a música é a ÚNICA coisa limpa: cadeia própria direto na saída,
     fora do barramento abafado do resto do mundo */
  if(!AC||!sadMusicBuf||SAD.musicNodes)return;
  try{
    var src=AC.createBufferSource();src.buffer=sadMusicBuf;
    var filter=AC.createBiquadFilter();filter.type='lowpass';
    filter.frequency.value=18000;filter.Q.value=0.4;
    var g=AC.createGain();var t=AC.currentTime;
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(0.88,t+1.7);
    src.connect(filter);filter.connect(g);g.connect(AC.destination);
    src.start();
    SAD.musicNodes={src:src,filter:filter,gain:g};
  }catch(e){SAD.musicNodes=null;}
}
function muffleSadMusic(){
  /* no preto a música abafa (lowpass fechando) e some */
  if(!AC||!SAD.musicNodes)return;
  var n=SAD.musicNodes;SAD.musicNodes=null;
  try{
    var t=AC.currentTime;
    n.filter.frequency.cancelScheduledValues(t);
    n.filter.frequency.setValueAtTime(Math.max(n.filter.frequency.value,60),t);
    n.filter.frequency.exponentialRampToValueAtTime(300,t+2.6);
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setValueAtTime(Math.max(n.gain.gain.value,0.0001),t);
    n.gain.gain.exponentialRampToValueAtTime(0.0001,t+3.3);
    n.src.stop(t+3.5);
  }catch(e){}
}
function sadPoliceBehind(maxSpeed){
  if(!P.started||P.dead||garageOpen||P.char!=='luna'||!P.inCar||P.wanted<=0)return null;
  if(typeof CUT!=='undefined'&&CUT.active)return null;
  if(SAD.active)return null;
  if(maxSpeed!==undefined&&Math.abs(P.inCar.speed)>=maxSpeed)return null;
  var car=P.inCar,fx=Math.sin(car.heading),fz=Math.cos(car.heading);
  var best=null,bd=1e9;
  police.forEach(function(c){
    var dx=c.x-car.x,dz=c.z-car.z;
    var behind=-(dx*fx+dz*fz);
    var d=Math.sqrt(dx*dx+dz*dz);
    if(behind>-2&&d<26&&d<bd){bd=d;best=c;} /* cercando atrás/lados: a encenação posiciona as viaturas atrás */
  });
  return best;
}
function updateSadTrigger(dt){
  var behind=sadPoliceBehind(1.1); /* parada de verdade, polícia cercando atrás */
  if(behind){
    SAD.timer+=dt;
    ensureSadMusic(); /* baixa/decodifica a música já no aviso */
    if(SAD.timer>0.6&&!SAD.warned){
      SAD.warned=true;
      sideSayNow('🚔 POLÍCIA','#ff5a7a','Atrás de você, Lúcia — DIRIGE!',3000);
    }
    if(SAD.timer>=4){SAD.timer=0;SAD.warned=false;startSadEnding();}
  }else{
    SAD.timer=Math.max(0,SAD.timer-dt*1.2); /* flicker do cerco não zera a contagem */
    if(SAD.timer<=0)SAD.warned=false;
  }
}
function sadLocal(lx,lz){return cutLocal(SAD.car,lx,lz);}
function sadWorld(lx,y,lz){
  var p=sadLocal(lx,lz);
  return new THREE.Vector3(p.x,SAD.baseY+y,p.z);
}
function sadSeg(t,a,b){return clamp((t-a)/(b-a),0,1);}
function sadEase(k){k=clamp(k,0,1);return k*k*(3-2*k);}
function sadLerp(t,a,b,from,to){return lerp(from,to,sadEase(sadSeg(t,a,b)));}
function sadSubtitle(who,color,text,big){
  if(!text){showSubtitle(null);$('subtitle').classList.remove('big');return;}
  showSubtitle({who:who,color:color,text:text});
  $('subtitle').classList.toggle('big',!!big);
}
function buildSadFx(){
  if(SAD.fx)return;
  var flashes=[],tracers=[],blood=[],casings=[];
  for(var i=0;i<6;i++){
    var fl=new THREE.Sprite(new THREE.SpriteMaterial({
      map:glowTexture('rgba(255,244,200,1)','rgba(255,140,40,0.55)'),
      transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    fl.visible=false;scene.add(fl);flashes.push({sp:fl,life:0});
  }
  for(var j=0;j<9;j++){
    var geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
    var line=new THREE.Line(geo,new THREE.LineBasicMaterial({
      color:0xffe9a8,transparent:true,opacity:0,depthWrite:false}));
    line.visible=false;scene.add(line);tracers.push({line:line,life:0});
  }
  for(var b=0;b<16;b++){
    var bl=new THREE.Sprite(new THREE.SpriteMaterial({
      map:puffTexture(),color:0x7d0d1c,transparent:true,opacity:0,depthWrite:false}));
    bl.visible=false;scene.add(bl);
    blood.push({sp:bl,life:0,max:1,vx:0,vy:0,vz:0,grow:1});
  }
  for(var c=0;c<12;c++){
    var cs=box(0.035,0.035,0.085,stdMat(0xc8a03a,.35,.9),0,-50,0,scene,false);
    cs.visible=false;casings.push({mesh:cs,life:0,vx:0,vy:0,vz:0,spin:0});
  }
  SAD.fx={flashes:flashes,tracers:tracers,blood:blood,casings:casings};
}
function sadBloodPuff(x,y,z,dirX,dirZ,big){
  for(var i=0;i<SAD.fx.blood.length;i++){
    var b=SAD.fx.blood[i];
    if(b.life>0)continue;
    b.max=b.life=rand(0.9,1.35);
    b.sp.position.set(x,y,z);
    b.sp.scale.setScalar(big?rand(0.65,0.9):rand(0.42,0.62));
    b.grow=rand(0.85,1.35);
    b.vx=dirX*rand(0.5,1.1)+rand(-0.35,0.35);
    b.vy=rand(0.15,0.65);
    b.vz=dirZ*rand(0.5,1.1)+rand(-0.35,0.35);
    b.sp.material.opacity=0.88;
    b.sp.visible=true;
    return;
  }
}
function sadFire(shot){
  var off=SAD.officers[shot.officer];
  if(!off)return;
  off.recoil=1;
  var fx=Math.sin(off.heading),fz=Math.cos(off.heading);
  var mx=off.mesh.position.x+fx*0.85,mz=off.mesh.position.z+fz*0.85;
  var my=off.mesh.position.y+1.74;
  var fallK=sadEase(sadSeg(SAD.t,9.8,14.5));
  var tx,tz,ty;
  if(shot.hit){
    var jp=sadLocal(shot.lx,shot.lz);
    tx=jp.x+rand(-0.14,0.14);tz=jp.z+rand(-0.14,0.14);
    ty=SAD.baseY+lerp(shot.hitY,0.42,fallK);
  }else{
    var mp=sadLocal(shot.lx,shot.lz);
    tx=mp.x;tz=mp.z;ty=SAD.baseY+shot.hitY;
  }
  /* clarão na boca do cano */
  for(var i=0;i<SAD.fx.flashes.length;i++){
    var fl=SAD.fx.flashes[i];
    if(fl.life>0)continue;
    fl.life=0.13;fl.sp.position.set(mx,my,mz);
    fl.sp.scale.setScalar(rand(1.25,1.8));
    fl.sp.material.opacity=1;fl.sp.visible=true;break;
  }
  /* traçante em câmera lenta: fica visível cruzando o quadro */
  for(var j=0;j<SAD.fx.tracers.length;j++){
    var tr=SAD.fx.tracers[j];
    if(tr.life>0)continue;
    tr.life=0.5;
    var pos=tr.line.geometry.attributes.position;
    pos.setXYZ(0,mx,my,mz);pos.setXYZ(1,tx,ty,tz);pos.needsUpdate=true;
    tr.line.material.opacity=0.92;tr.line.visible=true;break;
  }
  /* cápsula ejetando devagar */
  for(var c=0;c<SAD.fx.casings.length;c++){
    var cs=SAD.fx.casings[c];
    if(cs.life>0)continue;
    cs.life=1.7;
    cs.mesh.position.set(mx,my+0.08,mz);
    cs.mesh.visible=true;
    cs.vx=fz*rand(0.7,1.2);cs.vz=-fx*rand(0.7,1.2);cs.vy=rand(1.1,1.7);
    cs.spin=rand(6,13);break;
  }
  /* tiro REAL da amostra, abafado pelo barramento de fundo */
  playSample('boom',shot.first?0.68:rand(0.42,0.56),false,0,0,rand(1.55,1.95),0.30);
  if(shot.hit){
    SAD.hits++;
    SAD.jerk=1;SAD.jerkDir=Math.random()<0.5?-1:1;
    var dx=tx-mx,dz=tz-mz,dl=Math.sqrt(dx*dx+dz*dz)||1;
    sadBloodPuff(tx,ty,tz,dx/dl,dz/dl,SAD.hits%3===0);
    sadBloodPuff(tx,ty-0.12,tz,dx/dl*0.6,dz/dl*0.6,false);
    var wi=[0,2,1,4,3,5][Math.min(SAD.hits-1,5)];
    if(SAD.wounds[wi])SAD.wounds[wi].scale.setScalar(1);
    playSample('door',0.22,false,0,0,0.45,0.16); /* baque abafado do impacto */
  }else if(shot.spark){
    burstSparks(tx,ty,tz);
    puffSmoke(tx,ty,tz,false);
  }else{
    puffSmoke(tx,Math.max(ty,SAD.baseY+0.25),tz,false);
  }
}
function updateSadFx(dt){
  if(!SAD.fx)return;
  SAD.fx.flashes.forEach(function(fl){
    if(fl.life<=0)return;
    fl.life-=dt;fl.sp.material.opacity=clamp(fl.life/0.13,0,1);
    if(fl.life<=0)fl.sp.visible=false;
  });
  SAD.fx.tracers.forEach(function(tr){
    if(tr.life<=0)return;
    tr.life-=dt;tr.line.material.opacity=0.92*clamp(tr.life/0.5,0,1);
    if(tr.life<=0)tr.line.visible=false;
  });
  SAD.fx.blood.forEach(function(b){
    if(b.life<=0)return;
    b.life-=dt;
    b.vy-=1.15*dt; /* sangue caindo em câmera lenta */
    b.sp.position.x+=b.vx*dt;b.sp.position.y+=b.vy*dt;b.sp.position.z+=b.vz*dt;
    b.sp.scale.addScalar(b.grow*dt);
    b.sp.material.opacity=0.88*clamp(b.life/b.max,0,1);
    if(b.life<=0)b.sp.visible=false;
  });
  SAD.fx.casings.forEach(function(cs){
    if(cs.life<=0)return;
    cs.life-=dt;
    cs.vy-=3.4*dt;
    cs.mesh.position.x+=cs.vx*dt;
    cs.mesh.position.y+=cs.vy*dt;
    cs.mesh.position.z+=cs.vz*dt;
    cs.mesh.rotation.x+=cs.spin*dt;cs.mesh.rotation.z+=cs.spin*0.7*dt;
    var gy=groundHeight(cs.mesh.position.x,cs.mesh.position.z)+0.04;
    if(cs.mesh.position.y<gy){cs.mesh.position.y=gy;cs.vy*=-0.32;cs.vx*=0.6;cs.vz*=0.6;cs.spin*=0.4;}
    if(cs.life<=0)cs.mesh.visible=false;
  });
  if(SAD.gunDropped&&SAD.gun){
    var g=SAD.gun,gy2=groundHeight(g.position.x,g.position.z)+0.07;
    if(g.position.y>gy2){
      SAD.gunVy=(SAD.gunVy||0)-3.6*dt;
      g.position.y+=SAD.gunVy*dt;
      g.rotation.x+=dt*4.2;g.rotation.z+=dt*2.6;
      if(g.position.y<=gy2){g.position.y=gy2;g.rotation.set(-Math.PI/2+0.12,SAD.heading+0.7,0);}
    }
  }
  updateCutFx(dt); /* faíscas e fumaça da cutscene de abertura */
}
function startSadEnding(){
  if(SAD.active||CUT.active||!P.inCar)return;
  buildCutProps();buildSadFx();ensureSadMusic();
  SAD.active=true;SAD.t=0;SAD.flags={};SAD.cueIdx=-2;SAD.jerk=0;SAD.hits=0;
  SAD.car=P.inCar;SAD.heading=SAD.car.heading;
  SAD.baseY=groundHeight(SAD.car.x,SAD.car.z);
  SAD.seatZ=SAD.car.type==='pickup'?0.55:(SAD.car.type==='sport'?-0.36:-0.20);
  SAD.car.speed=0;SAD.car.mode='parked';
  SAD.car.mesh.position.set(SAD.car.x,SAD.baseY,SAD.car.z);
  SAD.car.mesh.rotation.set(0,SAD.heading,0);
  P.speed=0;P.bustedTimer=0;P.shake=0;
  keys={};btnFlags={};joyVec.x=0;joyVec.y=0;
  saveGame(true); /* progresso guardado antes do filme */
  if(document.pointerLockElement){suppressLockEsc=true;document.exitPointerLock();}
  closeGarage();
  /* palco limpo: trânsito, pedestres e pickups somem da cena */
  removeSpikeStrip();clearRoadblock();removeHeli();
  while(police.length<2){
    var sp=sadLocal(police.length?2.6:-2.6,-11.5);
    police.push(addCar('police',0xffffff,sp.x,sp.z,SAD.heading,'parked'));
  }
  SAD.policeCars=police.slice(0,3);
  cars.forEach(function(c){
    if(c!==SAD.car&&SAD.policeCars.indexOf(c)<0)c.mesh.visible=false;
  });
  peds.forEach(function(p){p.mesh.visible=false;});
  pickups.forEach(function(p){p.mesh.visible=false;});
  /* viaturas encenadas atrás, em V, giroflex ligado */
  var slots=[[-2.7,-11.6,0.16],[2.7,-11.6,-0.16],[0,-16.5,0]];
  SAD.policeCars.forEach(function(c,i){
    var s=slots[i],p=sadLocal(s[0],s[1]);
    c.x=p.x;c.z=p.z;c.heading=SAD.heading+s[2];c.speed=0;c.mode='parked';
    setCarDetail(c,true);
    c.mesh.visible=true;
    c.mesh.position.set(p.x,groundHeight(p.x,p.z),p.z);
    c.mesh.rotation.set(0,c.heading,0);
  });
  /* porta do carona que abre de verdade + vão escuro atrás dela */
  var doorG=new THREE.Group();
  doorG.position.set(0.99,0,SAD.seatZ+0.75);
  SAD.car.mesh.add(doorG);
  var paint=SAD.car.paintMat;
  box(0.07,0.68,1.18,paint,0,0.60,-0.59,doorG);
  box(0.06,0.08,1.10,paint,-0.07,1.33,-0.57,doorG);
  box(0.06,0.46,0.09,paint,-0.07,1.11,-0.08,doorG);
  box(0.06,0.46,0.09,paint,-0.07,1.11,-1.06,doorG);
  var doorGlass=box(0.03,0.40,0.94,matGlass,-0.07,1.11,-0.57,doorG,false);
  doorGlass.castShadow=false;
  box(0.05,0.05,0.26,stdMat(0xd8e2f0,.18,1),0.055,0.88,-0.94,doorG,false);
  SAD.door=doorG;
  var hole=new THREE.Group();SAD.car.mesh.add(hole);
  var darkHole=stdMat(0x0a0a14,.95);
  box(0.03,0.66,1.14,darkHole,0.985,0.60,SAD.seatZ+0.16,hole,false);
  box(0.03,0.46,1.04,darkHole,0.87,1.11,SAD.seatZ+0.16,hole,false);
  SAD.doorHole=hole;
  /* Jason e Lúcia sentados dentro do carro */
  poseReset(luna);poseReset(rafa);
  luna.visible=true;rafa.visible=true;
  var jasonHolder={mesh:rafa};actorGiveGun(jasonHolder,false);
  SAD.gun=jasonHolder.gun;SAD.gunDropped=false;SAD.gunVy=0;
  /* ferimentos que aparecem no peito a cada impacto */
  SAD.wounds=[];
  [[-0.14,0.52],[0.16,0.42],[-0.05,0.30],[0.10,0.60],[-0.18,0.38],[0.02,0.48]].forEach(function(w){
    var disc=new THREE.Mesh(new THREE.CircleGeometry(0.095,14),
      new THREE.MeshBasicMaterial({color:0x4d0811,transparent:true,opacity:0.92,depthWrite:false}));
    disc.position.set(w[0],w[1],0.218);
    disc.scale.setScalar(0.001);
    rafa.userData.torso.add(disc);
    SAD.wounds.push(disc);
  });
  /* poça de sangue que cresce embaixo dele */
  var poolPos=sadLocal(2.50,SAD.seatZ+0.05);
  SAD.pool=new THREE.Mesh(new THREE.CircleGeometry(1,26),
    new THREE.MeshBasicMaterial({color:0x42060d,transparent:true,opacity:0,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  SAD.pool.rotation.x=-Math.PI/2;
  SAD.pool.position.set(poolPos.x,SAD.baseY+0.035,poolPos.z);
  SAD.pool.scale.set(0.1,0.15,1);
  SAD.pool.renderOrder=2;
  scene.add(SAD.pool);
  /* coronel no centro, quatro policiais mirando */
  SAD.officers=[];
  var officerDefs=[
    {lx:-4.3,lz:-9.0,opt:{skin:0xd89a6a,top:0x22335e,bottom:0x141c38,hair:0x241a12,cap:0x141c38,sheriff:true,shoes:0x0e0e14,hairStyle:'short'}},
    {lx:-1.35,lz:-8.7,opt:{skin:0x8a5a3c,top:0x1c2a6e,bottom:0x141c38,hair:0x0e0e0e,cap:0x141c38,sheriff:true,shoes:0x0e0e14,hairStyle:'fade'}},
    {lx:1.35,lz:-8.7,opt:{skin:0xf0c8a0,top:0x22335e,bottom:0x141c38,hair:0x2a160e,bun:true,female:true,cap:0x141c38,sheriff:true,shoes:0x0e0e14,hairStyle:'bun'}},
    {lx:4.3,lz:-9.0,opt:{skin:0x6e4630,top:0x1c2a6e,bottom:0x141c38,hair:0x14100c,cap:0x141c38,sheriff:true,shoes:0x0e0e14,hairStyle:'short'}}
  ];
  var jasonStand=sadLocal(2.20,SAD.seatZ+0.5);
  officerDefs.forEach(function(def){
    var mesh=makePerson(def.opt);
    var p=sadLocal(def.lx,def.lz);
    mesh.position.set(p.x,groundHeight(p.x,p.z),p.z);
    var heading=Math.atan2(jasonStand.x-p.x,jasonStand.z-p.z);
    mesh.rotation.y=heading;
    scene.add(mesh);
    var holder={mesh:mesh};actorGiveGun(holder,false);
    SAD.officers.push({mesh:mesh,heading:heading,recoil:0,colonel:false});
  });
  var colonelMesh=makePerson({skin:0xd89a6a,top:0x1c2a6e,bottom:0x101830,hair:0x8a8a92,
    hat:0x1c2a6e,mustache:0x6e6e76,badge:true,sheriff:true,shoes:0x0e0e14,hairStyle:'short'});
  var cp=sadLocal(0,-8.35);
  colonelMesh.position.set(cp.x,groundHeight(cp.x,cp.z),cp.z);
  var colonelHeading=Math.atan2(jasonStand.x-cp.x,jasonStand.z-cp.z);
  colonelMesh.rotation.y=colonelHeading;
  scene.add(colonelMesh);
  SAD.colonel={mesh:colonelMesh,heading:colonelHeading,recoil:0,colonel:true};
  /* roteiro dos disparos em câmera lenta */
  SAD.shots=[];
  var volleys=[8.45,8.78,9.12,9.58,10.15,10.85,11.65,12.55];
  var hitPlan=[1.72,1.45,1.60,1.28,1.80,1.38,1.55,1.20,1.66,1.42];
  var hitIdx=0;
  volleys.forEach(function(vt,vi){
    var count=vi<2?3:(vi<5?4:3);
    for(var s=0;s<count;s++){
      var isHit=hitIdx<hitPlan.length&&(s<2||vi%2===0);
      SAD.shots.push({
        t:vt+s*rand(0.07,0.17),
        officer:(vi+s)%4,
        hit:isHit,
        first:vi===0&&s===0,
        spark:!isHit&&Math.random()<0.55,
        lx:isHit?2.20+rand(-0.16,0.16):rand(0.6,2.7),
        lz:isHit?SAD.seatZ+0.5-rand(0,0.55):SAD.seatZ+rand(-0.7,0.9),
        hitY:isHit?hitPlan[hitIdx]:rand(0.35,1.5)
      });
      if(isHit)hitIdx++;
    }
  });
  /* interface some, barras de cinema entram, mundo abafa */
  $('hud').classList.remove('on');
  $('touch').classList.remove('on');
  $('btnGarage').classList.remove('on');
  $('sideHud').classList.remove('on');
  $('sidePrompt').style.display='none';
  $('btnFire').classList.remove('on');
  $('btnInteract').classList.remove('on');
  $('crosshair').style.display='none';
  $('banter').classList.remove('show');
  $('sideSay').classList.remove('show');
  $('toast').classList.remove('show');
  document.body.classList.remove('playing');
  marker.visible=false;
  $('cutTitle').classList.remove('show');
  $('cutLogo').classList.remove('show');
  $('fadeBlack').classList.remove('on');
  $('skipCut').style.display='none'; /* filme sem pular: é o final */
  $('cutscene').classList.add('on');
  setInteriorMuffle(true); /* tudo abafado, menos a música */
  silencePlayerEngine();loopNode('skid',0);loopNode('radio',0);
  silenceSurfaceLoop();
  playSample('policeradio',0.34);
  if(window.console)console.info('[GT NEON 6] final triste: Lúcia parada 4s com polícia atrás');
}
function sadPoseJason(t,time){
  var sz=SAD.seatZ;
  var lx=sadLerp(t,2.8,3.8,0.45,0.95);
  lx=sadLerp(t,3.8,4.9,lx,1.78);
  lx=sadLerp(t,4.9,5.6,lx,2.20);
  lx=sadLerp(t,9.8,14.5,lx,2.52);
  var lz=sadLerp(t,3.8,5.6,sz,sz+0.5);
  lz=sadLerp(t,9.8,14.5,lz,sz+0.02);
  var yOff=sadLerp(t,3.8,4.9,-0.68,-0.20);
  yOff=sadLerp(t,4.9,5.6,yOff,0);
  var hipsY=sadLerp(t,4.9,5.6,0.58,0.98);
  hipsY=sadLerp(t,9.8,11.6,hipsY,0.56);
  hipsY=sadLerp(t,11.6,14.5,hipsY,0.17);
  var headingOff=sadLerp(t,2.8,4.9,0,1.35);
  headingOff=sadLerp(t,4.9,5.9,headingOff,Math.PI-0.22);
  var meshRotX=sadLerp(t,11.6,14.8,0,-1.42);
  var meshRotZ=sadLerp(t,11.6,14.8,0,0.14);
  var torsoX=sadLerp(t,3.8,4.6,0.24,0.56);
  torsoX=sadLerp(t,4.6,5.6,torsoX,0.06);
  torsoX=sadLerp(t,9.8,12.5,torsoX,0.38);
  torsoX=sadLerp(t,12.5,14.8,torsoX,0.05);
  if(t<8.4)torsoX+=Math.sin(time*1.7)*0.012; /* respiração tensa */
  var headX=sadLerp(t,2.8,5.6,0.30,0.02);
  headX=sadLerp(t,12.5,15,headX,0.22);
  var headY=sadLerp(t,5.6,6.4,0,-0.5); /* olha pros policiais */
  headY=sadLerp(t,6.4,7.4,headY,0.12);
  headY=sadLerp(t,13,15.5,headY,0.72); /* cabeça vira de lado no chão */
  var armRX=sadLerp(t,3.8,5.6,-0.55,0.16); /* arma na mão, abaixada */
  armRX=sadLerp(t,6.2,7.5,armRX,-1.44); /* levanta e mira */
  armRX=sadLerp(t,9.8,12,armRX,-0.85);
  armRX=sadLerp(t,12,14.8,armRX,-0.35);
  var armRZ=sadLerp(t,12,14.8,-0.12,-1.05);
  var foreRX=sadLerp(t,6.2,7.5,-0.35,-0.05);
  foreRX=sadLerp(t,10,13,foreRX,-0.55);
  var armLX=sadLerp(t,3.8,4.9,-0.35,-0.95); /* mão no batente da porta */
  armLX=sadLerp(t,4.9,5.8,armLX,0.10);
  armLX=sadLerp(t,6.2,7.5,armLX,-1.18); /* apoia a arma com as duas mãos */
  armLX=sadLerp(t,10,14.8,armLX,-0.30);
  var armLZ=sadLerp(t,6.2,7.5,0.14,0.38);
  armLZ=sadLerp(t,12,14.8,armLZ,0.95);
  var foreLX=sadLerp(t,6.2,7.5,-0.30,-0.55);
  foreLX=sadLerp(t,10,13,foreLX,-0.25);
  var legRX=sadLerp(t,2.8,3.9,-1.25,-0.50); /* perna direita pra fora */
  legRX=sadLerp(t,3.9,5.6,legRX,-0.16);
  legRX=sadLerp(t,9.8,12,legRX,-0.55);
  legRX=sadLerp(t,12,14.8,legRX,-0.06);
  var legLX=sadLerp(t,3.9,5.6,-1.25,0.14);
  legLX=sadLerp(t,9.8,12,legLX,-0.75);
  legLX=sadLerp(t,12,14.8,legLX,0.10);
  var shinRX=sadLerp(t,2.8,3.9,1.25,0.28);
  shinRX=sadLerp(t,3.9,5.6,shinRX,0.10);
  shinRX=sadLerp(t,9.8,12,shinRX,1.05);
  shinRX=sadLerp(t,12,14.8,shinRX,0.16);
  var shinLX=sadLerp(t,3.9,5.6,1.25,0.08);
  shinLX=sadLerp(t,9.8,12,shinLX,1.25);
  shinLX=sadLerp(t,12,14.8,shinLX,0.22);
  /* tranco de cada impacto, em câmera lenta */
  var jerk=SAD.jerk;
  torsoX+=jerk*0.20*SAD.jerkDir;
  headX+=jerk*0.24;
  armRX+=jerk*0.34;
  armLX+=jerk*0.22*SAD.jerkDir;
  meshRotZ+=jerk*0.07*SAD.jerkDir;
  var p=sadLocal(lx,lz);
  rafa.position.set(p.x,SAD.baseY+yOff,p.z);
  rafa.rotation.set(meshRotX,SAD.heading+headingOff,meshRotZ);
  var u=rafa.userData;
  u.hips.position.y=hipsY;
  u.torso.rotation.set(torsoX,jerk*0.16*SAD.jerkDir,0);
  u.head.rotation.set(headX,headY,jerk*0.10*SAD.jerkDir);
  u.armR.rotation.set(armRX,0,armRZ);
  u.armL.rotation.set(armLX,0,armLZ);
  if(u.foreR)u.foreR.rotation.x=foreRX;
  if(u.foreL)u.foreL.rotation.x=foreLX;
  u.legR.rotation.set(legRX,0,-0.07);
  u.legL.rotation.set(legLX,0,0.07);
  if(u.shinR)u.shinR.rotation.x=shinRX;
  if(u.shinL)u.shinL.rotation.x=shinLX;
  if(u.blob)u.blob.visible=t<12;
}
function sadPoseLucia(t,time){
  var p=sadLocal(-0.45,SAD.seatZ);
  luna.position.set(p.x,SAD.baseY-0.68,p.z);
  luna.rotation.set(0,SAD.heading,0);
  var u=luna.userData;
  u.hips.position.y=0.58;
  u.legL.rotation.x=-1.25;u.legR.rotation.x=-1.25;
  if(u.shinL)u.shinL.rotation.x=1.25;
  if(u.shinR)u.shinR.rotation.x=1.25;
  var torsoX=sadLerp(t,2.8,5.6,0.26,0.14);
  torsoX=sadLerp(t,16,17.4,torsoX,-0.10); /* arqueia no grito */
  torsoX=sadLerp(t,19.9,22.2,torsoX,0.54); /* desaba no volante */
  var headY=sadLerp(t,2.8,4.6,0,-0.62); /* olhando o Jason sair */
  headY=sadLerp(t,15.8,16.8,headY,-0.88);
  headY=sadLerp(t,19.9,22.2,headY,-0.25);
  var headX=sadLerp(t,2.8,5.6,0.22,0.04);
  headX=sadLerp(t,16,17.4,headX,-0.40); /* cabeça pra trás gritando */
  headX=sadLerp(t,19.9,22.2,headX,0.52);
  var screamK=sadSeg(t,15.9,16.7)*(1-sadSeg(t,19.6,20.6));
  var armX=sadLerp(t,15.9,16.7,-1.05,-2.18); /* mãos na cabeça */
  armX=sadLerp(t,19.9,22.2,armX,-1.32);
  var foreX=sadLerp(t,15.9,16.7,-0.35,-2.38);
  foreX=sadLerp(t,19.9,22.2,foreX,-0.85);
  var sobK=sadSeg(t,20.6,21.6);
  torsoX+=Math.sin(time*7.2)*0.022*sobK;
  headX+=Math.sin(time*7.2+0.6)*0.03*sobK;
  u.torso.rotation.set(torsoX,headY*0.35,Math.sin(time*23)*0.02*screamK);
  u.head.rotation.set(headX,headY,Math.sin(time*23)*0.035*screamK);
  u.armL.rotation.set(armX,0,0.42-0.17*screamK);
  u.armR.rotation.set(armX,0,-0.42+0.17*screamK);
  if(u.foreL)u.foreL.rotation.x=foreX;
  if(u.foreR)u.foreR.rotation.x=foreX;
  if(u.blob)u.blob.visible=false;
}
function sadPoseOfficers(t,time,dt){
  var lowerK=sadEase(sadSeg(t,20.6,22.6));
  SAD.officers.forEach(function(off,i){
    off.recoil*=Math.pow(0.02,dt);
    var u=off.mesh.userData;
    var aimX=lerp(-1.45,-0.42,lowerK)+off.recoil*0.24;
    u.armR.rotation.set(aimX,0,-0.08);
    if(u.foreR)u.foreR.rotation.x=lerp(-0.06,-0.30,lowerK);
    u.armL.rotation.set(lerp(-1.16,-0.35,lowerK),0,0.36);
    if(u.foreL)u.foreL.rotation.x=lerp(-0.55,-0.25,lowerK);
    u.torso.rotation.set(0.07+off.recoil*0.09+Math.sin(time*1.5+i*1.7)*0.008,0,0);
    u.head.rotation.set(lerp(0.02,0.30,lowerK),0,0);
    u.legL.rotation.x=0.16;u.legR.rotation.x=-0.20;
    if(u.shinL)u.shinL.rotation.x=0.10;
    if(u.shinR)u.shinR.rotation.x=0.14;
    u.hips.position.y=0.94;
  });
  if(SAD.colonel){
    var cu=SAD.colonel.mesh.userData;
    var chop=sadEase(sadSeg(t,8.12,8.34));
    var armX=lerp(-2.72,-1.18,chop);
    armX=sadLerp(t,9,10,armX,-0.55);
    armX=sadLerp(t,20.6,22.6,armX,-0.18);
    cu.armR.rotation.set(armX,0,-0.22);
    if(cu.foreR)cu.foreR.rotation.x=lerp(-0.12,-0.42,chop);
    cu.armL.rotation.set(0.12,0,0.30);
    if(cu.foreL)cu.foreL.rotation.x=-0.85;
    cu.torso.rotation.set(0.05+chop*0.10,0,0);
    cu.head.rotation.set(sadLerp(t,20.6,22.6,0.03,0.38),0,0);
    cu.legL.rotation.x=0.10;cu.legR.rotation.x=-0.12;
    cu.hips.position.y=0.96;
  }
}
function sadShotCam(t,a,b,p1,p2,l1,l2){
  var k=sadEase(sadSeg(t,a,b));
  return{
    pos:[lerp(p1[0],p2[0],k),lerp(p1[1],p2[1],k),lerp(p1[2],p2[2],k)],
    look:[lerp(l1[0],l2[0],k),lerp(l1[1],l2[1],k),lerp(l1[2],l2[2],k)]
  };
}
function sadCamera(t,time){
  var sz=SAD.seatZ,shot,shake=0.10,fov=52;
  if(t<2.6){
    shot=sadShotCam(t,0,2.6,[7.6,2.7,-13.8],[6.3,2.25,-11.2],[0,1.15,-2.2],[0.6,1.15,-0.6]);
  }else if(t<5.7){
    shot=sadShotCam(t,2.6,5.7,[6.9,1.75,sz+3.9],[5.5,1.5,sz+2.5],[1.1,1.1,sz+0.2],[1.9,1.35,sz+0.45]);
    shake=0.07;
  }else if(t<7.7){
    shot=sadShotCam(t,5.7,7.7,[5.4,2.0,-6.4],[4.7,1.85,-5.4],[2.20,1.8,sz+0.5],[2.20,1.72,sz+0.5]);
    fov=47;shake=0.05;
  }else if(t<8.6){
    shot=sadShotCam(t,7.7,8.6,[1.9,1.95,-5.9],[1.65,1.9,-6.25],[0,1.95,-8.35],[0,1.9,-8.35]);
    fov=45;shake=0.04;
  }else if(t<15.9){
    var fallK=sadEase(sadSeg(t,9.8,14.8));
    shot=sadShotCam(t,8.6,15.9,[6.6,2.1,-4.8],[5.1,1.45,sz+3.1],
      [2.20,1.75,sz+0.5],[2.50,lerp(1.75,0.42,fallK),sz+0.1]);
    fov=50;shake=0.16*(1-sadSeg(t,12.8,15.5))+0.03;
  }else if(t<20.7){
    shot=sadShotCam(t,15.9,20.7,[-3.6,1.8,sz+4.0],[-2.45,1.58,sz+2.85],
      [-0.45,1.28,sz],[-0.45,1.22,sz]);
    fov=46;shake=0.05;
  }else{
    shot=sadShotCam(t,20.7,24.2,[7.4,2.7,sz+6.4],[10.8,4.8,sz+10.0],
      [0.8,0.95,-1.8],[0.4,0.8,-3.2]);
    fov=54;shake=0.03;
  }
  var slowK=sadSeg(t,7.7,8.6)*(1-sadSeg(t,20.7,21.8));
  setCutCam({
    pos:sadWorld(shot.pos[0],shot.pos[1],shot.pos[2]),
    look:sadWorld(shot.look[0],shot.look[1],shot.look[2]),
    shake:shake*(1-slowK*0.55), /* câmera lenta: respiro quase congela */
    fov:fov
  },time*(1-slowK*0.72));
}
var SAD_CUES=[
  {a:0.25,b:2.55,who:'CORONEL',color:'#ffd23e',text:'Parados! Sai do carro, mãos onde eu possa ver!'},
  {a:2.75,b:4.25,who:'LÚCIA',color:'#ff7ab8',text:'Jason… fica no carro. Por favor.'},
  {a:5.85,b:6.9,who:'JASON',color:'#2effc4',text:'Lúcia… corre.'},
  {a:6.95,b:7.9,who:'LÚCIA',color:'#ff7ab8',text:'Jason, não!'},
  {a:8.15,b:9.05,who:'CORONEL',color:'#ffd23e',text:'FOGO!',big:true},
  {a:16.2,b:19.9,who:'LÚCIA',color:'#ff7ab8',text:'NÃÃÃOOOO!',big:true}
];
function updateSadEnding(dt,time){
  SAD.t+=dt;
  var t=SAD.t;
  SAD.jerk*=Math.pow(0.06,dt);
  /* porta abrindo devagar, com o som real abafado */
  var doorK=sadEase(sadSeg(t,2.55,4.05));
  if(SAD.door)SAD.door.rotation.y=-1.04*doorK+Math.sin(doorK*Math.PI)*0.03;
  if(t>=2.55&&!SAD.flags.door){SAD.flags.door=true;playSample('door',0.75,false,0,0,0.62);}
  if(t>=5.45&&!SAD.flags.step){SAD.flags.step=true;surfBurst('asphalt',1.1,1.2,0.7);}
  if(t>=7.6&&!SAD.flags.beat){
    SAD.flags.beat=true;
    playSample('policeradio',0.20,false,0,0,1.25);
  }
  if(t>=8.15&&!SAD.flags.fogo){
    SAD.flags.fogo=true;
    playSample('policeradio',0.32,false,0,0,1.45);
  }
  if(t>=8.28&&!SAD.flags.music){
    SAD.flags.music=true;SAD.flags.musicWanted=true;
    ensureSadMusic();startSadMusic(); /* música limpa entra na câmera lenta */
  }
  SAD.shots.forEach(function(shot){
    if(!shot.done&&t>=shot.t){shot.done=true;sadFire(shot);}
  });
  if(t>=10.55&&!SAD.gunDropped&&SAD.gun){
    SAD.gunDropped=true;SAD.gunVy=0;
    scene.attach(SAD.gun); /* a arma cai da mão dele */
  }
  if(t>=22.8&&!SAD.flags.musicMuffle){
    SAD.flags.musicMuffle=true;muffleSadMusic();
  }
  if(t>=23.8&&!SAD.flags.black){
    SAD.flags.black=true;
    $('fadeBlack').style.transition='opacity 1.8s ease';
    $('fadeBlack').classList.add('on');
  }
  if(t>=25.7&&!SAD.flags.textIn){
    SAD.flags.textIn=true;
    $('sadText').classList.add('show');
  }
  if(t>=28.0&&!SAD.flags.textOut){
    SAD.flags.textOut=true;
    $('sadText').classList.remove('show');
  }
  /* legendas do filme */
  var cueIdx=-1;
  for(var i=0;i<SAD_CUES.length;i++){
    if(t>=SAD_CUES[i].a&&t<SAD_CUES[i].b){cueIdx=i;break;}
  }
  if(cueIdx!==SAD.cueIdx){
    SAD.cueIdx=cueIdx;
    if(cueIdx<0)sadSubtitle(null);
    else{
      var cue=SAD_CUES[cueIdx];
      sadSubtitle(cue.who,cue.color,cue.text,cue.big);
    }
  }
  sadPoseJason(t,time);
  sadPoseLucia(t,time);
  sadPoseOfficers(t,time,dt);
  /* poça crescendo */
  if(SAD.pool){
    var poolK=sadEase(sadSeg(t,12.8,21.5));
    SAD.pool.scale.set(lerp(0.1,1.25,poolK),lerp(0.15,1.8,poolK),1);
    SAD.pool.material.opacity=0.84*poolK;
  }
  /* giroflex das viaturas, desacelerando no luto */
  var flashRate=t>20.7?2.1:5;
  SAD.policeCars.forEach(function(c,idx){
    if(!c.mesh.userData.redL)return;
    var phase=Math.floor(time*flashRate+idx)%2===0;
    c.mesh.userData.redL.material.color.setHex(phase?0xff2244:0x660011).multiplyScalar(phase?2.1:1);
    c.mesh.userData.blueL.material.color.setHex(phase?0x0a1a66:0x3388ff).multiplyScalar(phase?1:2.1);
    if(c.mesh.userData.sirenGlow)
      c.mesh.userData.sirenGlow.material.opacity=0.55+0.4*Math.sin(time*(t>20.7?6:16)+idx);
  });
  /* grade de cinema: vinheta fria na câmera lenta */
  var gradeK=sadSeg(t,7.6,9.0)*(1-sadSeg(t,23.8,25.2));
  $('sadGrade').style.opacity=(0.88*gradeK).toFixed(3);
  /* áudio do mundo: tudo abafado, sirene morrendo no preto */
  setInteriorMuffle(true);
  if(AC&&bgFilter&&t>1.2){
    var deepK=sadSeg(t,7.6,9.2);
    bgFilter.frequency.value=lerp(680,420,deepK);
    if(bgGain)bgGain.gain.value=lerp(0.58,0.44,deepK);
  }
  var sirenVol=t<7.6?0.15:(t<20.7?0.055:lerp(0.055,0,sadSeg(t,20.7,24.4)));
  loopNode('siren',sirenVol);
  silencePlayerEngine();loopNode('skid',0);loopNode('radio',0);
  silenceSurfaceLoop();
  if(ambientNodes){
    if(ambientNodes.ocean)ambientNodes.ocean.gain.gain.value=lerp(ambientNodes.ocean.gain.gain.value,0.035,0.03);
    if(ambientNodes.city)ambientNodes.city.gain.gain.value=lerp(ambientNodes.city.gain.gain.value,0.03,0.03);
  }
  updateSadFx(dt);
  sadCamera(t,time);
  sunLight.position.set(SAD.car.x+205,SAD.baseY+92,SAD.car.z-88);
  sunLight.target.position.set(SAD.car.x,SAD.baseY,SAD.car.z);
  if(t>=29.3)finishSadEnding();
}
function finishSadEnding(){
  if(!SAD.active)return;
  SAD.active=false;
  loadingShown=false; /* sem isto o menu voltava morto: CONTINUAR/NOVO JOGO
    e as setas caíam na trava anti-clique-duplo do carregamento pra sempre */
  muffleSadMusic();
  sadSubtitle(null);
  $('cutscene').classList.remove('on');
  $('skipCut').style.display='';
  $('sadGrade').style.opacity='0';
  $('sadText').classList.remove('show');
  /* limpa o palco */
  SAD.officers.forEach(function(off){scene.remove(off.mesh);});
  SAD.officers=[];
  if(SAD.colonel){scene.remove(SAD.colonel.mesh);SAD.colonel=null;}
  if(SAD.door){SAD.car.mesh.remove(SAD.door);SAD.door=null;}
  if(SAD.doorHole){SAD.car.mesh.remove(SAD.doorHole);SAD.doorHole=null;}
  if(SAD.gun){
    if(SAD.gun.parent)SAD.gun.parent.remove(SAD.gun);
    SAD.gun=null;SAD.gunDropped=false;
  }
  SAD.wounds.forEach(function(w){if(w.parent)w.parent.remove(w);});
  SAD.wounds=[];
  if(SAD.pool){scene.remove(SAD.pool);SAD.pool=null;}
  if(SAD.fx){
    SAD.fx.flashes.forEach(function(f){f.life=0;f.sp.visible=false;});
    SAD.fx.tracers.forEach(function(tr){tr.life=0;tr.line.visible=false;});
    SAD.fx.blood.forEach(function(b){b.life=0;b.sp.visible=false;});
    SAD.fx.casings.forEach(function(cs){cs.life=0;cs.mesh.visible=false;});
  }
  cars.forEach(function(c){c.mesh.visible=true;});
  peds.forEach(function(p){p.mesh.visible=true;});
  pickups.forEach(function(p){p.mesh.visible=!p.taken;});
  clearPolice();
  /* missão secundária em andamento é encerrada em silêncio */
  if(SIDE.active){
    SIDE.active=0;SIDE.stage=0;SIDE.data={};SIDE.cam=null;SIDE.obj=null;SIDE.prompt=null;
    clearSideActors();
    sideWeaponGlow.visible=false;sideLootGlow.visible=false;sideToolsGlow.visible=false;
    if(SIDE.heliObj){
      scene.remove(SIDE.heliObj.mesh);
      if(SIDE.heliObj.spotGround)scene.remove(SIDE.heliObj.spotGround);
      SIDE.heliObj=null;
    }
    updateSideButtons();
  }
  /* estado de volta pro menu principal (não pro jogo) */
  P.wanted=0;P.bustedTimer=0;P.dead=false;P.speed=0;P.spinVel=0;
  if(SAD.car){SAD.car.mode='parked';SAD.car.speed=0;}
  P.inCar=null;P.started=false;
  SAD.car=null;SAD.policeCars=[];SAD.shots=[];
  poseReset(luna);poseReset(rafa);
  luna.visible=true;rafa.visible=true;
  placePerson(luna,-57,105,1.9);
  placePerson(rafa,-60,109,1.9);
  marker.visible=true;
  /* barramento de fundo abre de novo pra música do menu */
  setInteriorMuffle(false);bgMuffle=0;
  if(bgFilter)bgFilter.frequency.value=18000;
  if(bgGain)bgGain.gain.value=1;
  loopNode('siren',0);silencePlayerEngine();loopNode('skid',0);loopNode('radio',0);
  applySaveToMenu();
  $('start').classList.remove('gone');
  selectMenuById('playBtn');
  menuMusicWanted=true;
  startMenuMusic();
  /* revela o menu saindo do preto */
  $('fadeBlack').style.transition='opacity 1.5s ease';
  setTimeout(function(){
    $('fadeBlack').classList.remove('on');
    setTimeout(function(){$('fadeBlack').style.transition='';},1600);
  },80);
}

var tourCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-96,16,168),new THREE.Vector3(-40,13,122),
  new THREE.Vector3(28,15,66),new THREE.Vector3(120,18,58),
  new THREE.Vector3(215,20,34),new THREE.Vector3(238,24,-52),
  new THREE.Vector3(120,30,-96),new THREE.Vector3(-30,34,-128),
  new THREE.Vector3(-168,28,-84),new THREE.Vector3(-228,22,28),
  new THREE.Vector3(-168,18,104),new THREE.Vector3(-70,15,86),
  new THREE.Vector3(6,16,40)
],true,'catmullrom',0.55);
/* ================= MODO FOTO: cena do print =================
   Externa, no gramado da frente da mansão: Lúcia e Jason parados na grama
   (respirando, sem andar), mansão + letreiro atrás, árvore de copa sobre
   eles, cerca-viva e flores no primeiro plano, palmeira e árvores do parque
   à esquerda. Câmera fixa de sudeste: o pôr do sol (leste) bate no rosto
   dos dois em vez de deixar todo mundo em contraluz. Nada aqui é enfeite
   só da foto — é o mesmo mundo do jogo, só enquadrado. */
var PHOTO_CAM={x:-164.8,y:2.45,z:133.8,tx:-178.5,ty:1.55,tz:125.2};
var photoFrames=0;
function photoInfoText(){
  return '📸 MODO FOTO • <b>'+quality().name+'</b> • '+canvas.width+'×'+canvas.height;
}
function refreshPhotoBar(){
  var el=$('photoInfo');if(el)el.innerHTML=photoInfoText();
  if(window.__GT_PHOTO__){
    window.__GT_PHOTO__.mode=quality().name;
    window.__GT_PHOTO__.width=canvas.width;
    window.__GT_PHOTO__.height=canvas.height;
    window.__GT_PHOTO__.pixelRatio=photoPRCurrent;
    window.__GT_PHOTO__.pixelRatioTarget=photoPRTarget;
  }
}
function photoLayout(){
  /* enquadramento se adapta à tela: em pé/estreita a câmera recua pra
     Lúcia, Jason e a mansão continuarem cabendo no print */
  var s=appSize(),aspect=s.w/Math.max(1,s.h);
  var back=clamp(1.45/Math.max(0.42,aspect),1,2.15);
  var dx=PHOTO_CAM.x-PHOTO_CAM.tx,dz=PHOTO_CAM.z-PHOTO_CAM.tz;
  camera.position.set(PHOTO_CAM.tx+dx*back,PHOTO_CAM.ty+(PHOTO_CAM.y-PHOTO_CAM.ty)*Math.min(back,1.5),PHOTO_CAM.tz+dz*back);
  camera.fov=aspect>=1.35?60:(aspect>=1?66:74);
  camera.aspect=aspect;
  camera.updateProjectionMatrix();
  camera.lookAt(PHOTO_CAM.tx,PHOTO_CAM.ty,PHOTO_CAM.tz);
  refreshPhotoBar();
}
function setupPhotoMode(){
  introDoneFlag=true; /* sem intro, sem música de menu, sem vozes */
  document.body.classList.add('introDone');
  var intro=$('intro');if(intro)intro.classList.add('done');
  $('start').classList.add('gone');
  $('loading').classList.add('gone');
  marker.visible=false;
  poseReset(luna);poseReset(rafa);
  placePerson(luna,-177.6,126.8,1.0);   /* Lúcia na grama, virada pra câmera */
  placePerson(rafa,-175.7,125.5,1.22);  /* Jason do lado, levemente virado pra ela */
  P.x=-177.6;P.z=126.8;P.y=groundHeight(P.x,P.z);P.heading=1.0; /* syncMeshes não desfaz a pose */
  luna.visible=true;rafa.visible=true;
  sunLight.position.set(MANSION.x+205,92,122-88);
  sunLight.target.position.set(MANSION.x,0,122);
  window.__GT_PHOTO__={mode:quality().name,width:canvas.width,height:canvas.height,ready:false};
  photoLayout();
  /* foto é um enquadramento só: o que está a mais de 400m da câmera não
     aparece no print (o fundo visível — parque, mansão, montanhas — está
     bem dentro disso) e sai do render. Sem isso, aparelho fraco gasta o
     quadro desenhando a cidade inteira atrás da câmera. Instanciados
     (grama/árvores/palmeiras) e sprites (céu/nuvens) ficam: são poucos
     desenhos e cobrem o mapa todo. */
  scene.updateMatrixWorld(true);
  var photoCullV=new THREE.Vector3();
  scene.traverse(function(o){
    if(!o.isMesh||o.isInstancedMesh)return;
    o.getWorldPosition(photoCullV);
    var dx=photoCullV.x-camera.position.x,dz=photoCullV.z-camera.position.z;
    if(dx*dx+dz*dz>400*400)o.visible=false;
  });
  /* tufos de grama longe da câmera também saem (blocos de 128m): tufo de
     meio metro a 300m não aparece no print, mas custa vértice igual */
  lodItems.forEach(function(it){
    if(it.hideOnly&&it.obj.isInstancedMesh){
      var dx=it.x-camera.position.x,dz=it.z-camera.position.z;
      if(dx*dx+dz*dz>300*300)it.obj.visible=false;
    }
  });
  refreshHwNote();
}
function applyPhotoPR(){
  var s=syncAppSize();
  renderer.setPixelRatio(photoPRCurrent);renderer.setSize(s.w,s.h);
  if(composer){composer.setPixelRatio(photoPRCurrent);composer.setSize(s.w,s.h);}
  refreshPhotoBar();
}
/* resolução do print se ajusta ao aparelho: sobe até a mira (2560px/DPR
   cheio) enquanto o quadro for rápido; se engasgar feio, desce um degrau
   em vez de travar a página. O primeiro quadro não conta pra descer —
   ele paga a compilação dos shaders do ULTRA. */
var photoPRStable=0;
function photoRampPR(frameMs){
  if(photoPRCooldown>0){photoPRCooldown--;photoPRStable++;return;}
  if(frameMs<110&&photoPRCurrent<photoPRTarget-0.01){
    photoPRCurrent=Math.min(photoPRTarget,photoPRCurrent*1.35);
    photoPRCooldown=2;photoPRStable=0;applyPhotoPR();
  }else if(frameMs>900&&photoFrames>=3&&photoPRCurrent>0.75){
    photoPRCurrent=Math.max(0.75,photoPRCurrent*0.7);
    photoPRCooldown=2;photoPRStable=0;applyPhotoPR();
  }else photoPRStable++;
  /* ready só depois de um quadro completo na resolução final: na mira,
     ou estabilizado abaixo dela em aparelho fraco */
  if(window.__GT_PHOTO__&&!window.__GT_PHOTO__.ready&&photoFrames>=4){
    var atTarget=photoPRCurrent>=photoPRTarget-0.01;
    if((atTarget&&photoPRStable>=1)||photoPRStable>=6){
      window.__GT_PHOTO__.ready=true;refreshPhotoBar();
    }
  }
}
function capturePhotoPNG(){
  /* renderiza um quadro na hora e baixa o PNG limpo (sem a plaquinha) */
  try{
    updateHDR(0); /* HDR assentado pro enquadramento da foto */
    if(composer&&bloomPass&&bloomPass.enabled)composer.render();
    else renderer.render(scene,camera);
    var a=document.createElement('a');
    a.download='gt-neon6-foto-'+quality().name.toLowerCase().replace(/\s+/g,'-')+'-'+canvas.width+'x'+canvas.height+'.png';
    a.href=canvas.toDataURL('image/png');
    document.body.appendChild(a);a.click();a.remove();
  }catch(e){if(window.console)console.warn('foto',e);}
}
