/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 33
   Rodada do diretor de 2026-12-30 (itens 91–100, FECHA a lista):
     91 mansão completa (cômodos, caseira, dormir/banho/cofre)
     92 elevador de prédio alto (cabine sobe de verdade ao topo)
     93 paraquedas/wingsuit (abrir, planar, pousar; wingsuit rápido)
     94 mergulho com peixe e tesouro (fôlego, baú no fundo)
     95 pesca no píer (jogar linha, esperar fisgar, recolher)
     96 animal selvagem na mata (veado pasta, foge, volta)
     97 cavalo rural (montar e galopar)
     98 trator/colheitadeira (dirigir colhendo a lavoura)
     99 evento aleatório (carro quebrado, carteira, corrida)
    100 reputação: a cidade reage (saudação, preço, polícia)
   Base: itens 1–90 + fila visual (32). Gente/bicho novo entra
   REGISTRADO no catálogo central (28), com espera animada e
   soco com reação. Nenhum som sintetizado novo: só amostras
   reais existentes. Pesquisa: no GTA paraquedas abre na queda
   e plana até pousar; lugares vivos têm função, não enfeite.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function fmHeadingFor(dx,dz){return Math.atan2(dx,dz);}
function fmMansionRooms(){return['sala','cozinha','quarto','closet','banheiro','academia','escritório','cofre'];}
function fmSleepHeal(h){return Math.min(100,h+100);}
function fmElevatorY(k,floors){return clamp(k,0,1)*(floors||18)*3.2;} /* 92: altura da cabine */
function fmElevatorFloor(y){return Math.round(y/3.2);}
function fmChuteFall(open,wingsuit){return open?3.1:(wingsuit?6.5:22);} /* 93: m/s de descida */
function fmChuteForward(open,wingsuit){return open?6.5:(wingsuit?15:2);}
function fmShouldAutoOpen(heightAboveGround,hasChute,open){
  return !!(hasChute&&!open&&heightAboveGround<14&&heightAboveGround>2);
}
function fmBreathMax(){return 30;} /* 94: segundos de fôlego */
function fmBreathAfter(breath,dt,diving){
  return diving?Math.max(0,breath-dt):Math.min(fmBreathMax(),breath+dt*3);
}
function fmTreasureReward(openedBefore){return openedBefore?400:5000;}
function fmFishTable(){return[ /* 95 */
  {name:'Sardinha Neon',price:45},{name:'Tainha da Baía',price:90},
  {name:'Robalo Dourado',price:220},{name:'Peixe-Espada Lendário',price:900}];}
function fmFishCatch(roll){ /* roll 0..1: raro é raro */
  var t=fmFishTable();
  if(roll>0.97)return t[3];if(roll>0.82)return t[2];
  if(roll>0.45)return t[1];return t[0];
}
function fmDeerState(distToPlayer,scared){ /* 96 */
  if(scared||distToPlayer<9)return'fugindo';
  if(distToPlayer<22)return'alerta';return'pastando';
}
function fmHorseSpeed(gallop){return gallop?11.5:6.5;} /* 97 */
function fmHarvestPay(rows){return rows*120;} /* 98: por fileira colhida */
function fmRandomEventKind(n){ /* 99: ciclo de eventos */
  return['carro-quebrado','carteira-perdida','corrida-relampago'][Math.abs(n)%3];
}
function fmRepTier(rep){ /* 100 */
  if(rep>=60)return'herói da cidade';if(rep>=25)return'querido do bairro';
  if(rep<=-60)return'terror de Neon Bay';if(rep<=-25)return'mal falado';
  return'conhecido';
}
function fmRepPriceFactor(rep){ /* querido paga menos / vende melhor */
  return clamp(1-rep/400,0.75,1.25);
}
function fmRepClamp(rep){return clamp(Math.round(rep),-100,100);}

var FM={t:0,built:false,workers:[],animals:[],fish:[],wheat:[],
  rep:0,lastWanted:0,greetCd:0,eventN:0,event:null,eventTimer:55,
  hasChute:false,chuteOpen:false,wingsuit:false,canopy:null,
  roofMode:false,elevator:{state:'terreo',k:0,riding:false,dir:0,cab:null,doorL:null,doorR:null},
  diving:false,breath:30,treasureOpened:false,chestLid:null,
  fishing:{state:'idle',timer:0,bobber:null,line:null},
  riding:null,horse:null,tractor:null,harvestRows:0,cd:{}};
try{FM.rep=fmRepClamp(parseInt(window.localStorage.getItem('gtneon6-rep')||'0',10)||0);}catch(e){}
var FM_MANSAO={x:-185,z:107},FM_TORRE={x:170,z:40,roofY:57.6},
  FM_TESOURO={x:18,z:205},FM_PIER={x:-2,z:148},
  FM_MATA={x:-745,z:-665},FM_CAVALO={x:-725,z:-752},
  FM_LAVOURA={x:-672,z:-792};
function fmMax(){return typeof SETTINGS!=='undefined'&&SETTINGS.finalLife==='max';}
function fmOff(){return typeof SETTINGS!=='undefined'&&SETTINGS.finalLife==='off';}
function fmCd(key,secs){
  if(FM.cd[key]&&FM.t<FM.cd[key])return false;
  FM.cd[key]=FM.t+secs;return true;
}
function fmPlay(name,x,z,base,maxD,rate,offset,dur){
  if(typeof avPlay==='function')avPlay(name,x,z,base,maxD,rate,offset,dur);
  else if(typeof playSample==='function')playSample(name,base*0.6,false,0,0,rate||1,dur);
}
function fmSign(x,y,z,rot,w,h,text,bg,fg){
  if(typeof canvasTex!=='function')return null;
  var tex=canvasTex(512,128,function(g){
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(7,7,498,114);
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    var size=52;g.font='900 '+size+'px "Arial Narrow", Arial';
    var tw=g.measureText(text).width;
    if(tw>470){size=Math.floor(size*470/tw);g.font='900 '+size+'px "Arial Narrow", Arial';}
    g.fillText(text,256,68);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:tex}));
  m.position.set(x,y,z);m.rotation.y=rot;worldGroup.add(m);return m;
}
function fmPerson(opt,x,z,heading,label,color,type,anim){
  var mesh=makePerson(opt);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;
  scene.add(mesh);
  if(typeof sideLabelSprite==='function'){
    var lab=sideLabelSprite(label,color||'#ffd23e');
    lab.position.y=2.75;mesh.add(lab);
  }
  var ent=null;
  if(typeof npcRegister==='function')ent=npcRegister({
    type:type,mesh:mesh,owner:{x:x,z:z},idleOwned:false,
    essential:true,home:{x:x,z:z,heading:heading}});
  var w={mesh:mesh,ent:ent,x:x,z:z,heading:heading,anim:anim||'espera',
    phase:rand(0,6.28)};
  FM.workers.push(w);return w;
}
function fmMat(c,r){return new THREE.MeshStandardMaterial({color:c,roughness:r===undefined?0.85:r});}
function fmAddRep(n,why){
  var before=fmRepTier(FM.rep);
  FM.rep=fmRepClamp(FM.rep+n);
  try{window.localStorage.setItem('gtneon6-rep',String(FM.rep));}catch(e){}
  var after=fmRepTier(FM.rep);
  if(after!==before)toast('⭐ REPUTAÇÃO: '+after.toUpperCase(),
    (why||'A cidade reparou em você.')+' ('+FM.rep+')',3600);
  return FM.rep;
}

/* ============================================================
   ITEM 91 — mansão completa: a mansão da Lúcia ganha closet,
   banheiro com banheira, academia, escritório e cofre, com
   caseira trabalhando (registrada). Dormir cura, banho dá
   fôlego/armadura leve, cofre guarda a grana da casa.
   ============================================================ */
function fmBuildMansao(){
  var mx=FM_MANSAO.x,mz=FM_MANSAO.z;
  /* academia (canto nordeste interno): esteira + pesos */
  box(1.1,0.25,2.4,fmMat(0x22222c),mx+9.6,0.35,mz-5.6);
  box(1.1,1.1,0.18,fmMat(0x22d3ee,0.4),mx+9.6,1.0,mz-6.7);
  [[8.2,-4.2],[8.2,-3.4]].forEach(function(p){
    box(0.9,0.35,0.35,fmMat(0x33333e,0.5),mx+p[0],0.4,mz+p[1]);});
  /* escritório: mesa, cadeira, monitor aceso */
  box(2.6,0.18,1.2,fmMat(0x5a3d24,0.7),mx+4.5,1.0,mz-6.4);
  box(1.5,0.95,0.1,new THREE.MeshBasicMaterial({color:0x7dd8ff}),mx+4.5,1.65,mz-6.75);
  box(0.8,0.9,0.8,fmMat(0x2a2a34),mx+4.5,0.65,mz-5.4);
  /* closet: araras com roupas coloridas */
  box(0.16,2.2,4.6,fmMat(0xd8d8e2,0.4),mx-11.2,1.3,mz-3.2);
  [0xff2e88,0xffd23e,0x22d3ee,0x2effc4,0xff7a3c].forEach(function(c,i){
    box(0.5,1.5,0.62,fmMat(c,1),mx-10.9,1.25,mz-5+i*0.92);});
  /* banheiro: banheira branca com água azul */
  box(2.6,0.85,1.5,fmMat(0xffffff,0.35),mx-9.8,0.62,mz+5.9);
  box(2.3,0.14,1.2,new THREE.MeshStandardMaterial(
    {color:0x2ab8e8,roughness:0.15,transparent:true,opacity:0.8}),mx-9.8,1.02,mz+5.9);
  /* cofre da casa (parede leste) */
  box(1.3,1.7,0.7,fmMat(0x2e3440,0.45),mx+11.2,1.05,mz+5.8);
  var dial=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.14,16),fmMat(0xffd23e,0.35));
  dial.rotation.z=Math.PI/2;dial.position.set(mx+10.5,1.25,mz+5.8);worldGroup.add(dial);
  fmSign(mx+10.45,2.35,mz+5.8,-Math.PI/2,2.2,0.6,'COFRE','#141824','#ffd23e');
  fmPerson({skin:0xc98a5e,top:0xf2f2f2,bottom:0x7a3a6e,hair:0x2a160e,
    hairStyle:'bun',shoes:0x333333},mx+2,mz+4.6,Math.PI,
    'CASEIRA','#ffb3d9','caseira-mansao','limpa');
}

/* ============================================================
   ITEM 92 — elevador de prédio alto: Torre Neon (18 andares)
   com cabine de vidro que sobe de verdade levando o jogador
   ao topo; porteiro registrado na portaria.
   ITEM 93 — no topo, instrutor entrega paraquedas/wingsuit.
   ============================================================ */
function fmBuildTorre(){
  var tx=FM_TORRE.x,tz=FM_TORRE.z,gy=groundHeight(tx,tz);
  FM_TORRE.gy=gy;FM_TORRE.roofY=gy+57.6;
  var glass=new THREE.MeshStandardMaterial({color:0x1a3a5e,roughness:0.18,
    metalness:0.55,emissive:0x0a2a4a,emissiveIntensity:0.5});
  var body=box(17,57.6,17,glass,tx,gy+28.8,tz);body.castShadow=true;
  /* faixas de janela acesa por andar (frente oeste) */
  for(var f=0;f<18;f++){
    var lit=(f%3!==1);
    box(0.18,1.7,14.5,new THREE.MeshBasicMaterial(
      {color:lit?0xffd98a:0x2a4a6e}),tx-8.6,gy+2.2+f*3.2,tz);
  }
  box(18.4,0.8,18.4,fmMat(0x2c2438,0.7),tx,gy+58,tz); /* laje do topo */
  /* parapeito com vão sul = plataforma de salto */
  box(18.4,1.1,0.4,fmMat(0xff2e88,0.6),tx,gy+58.9,tz-9);
  box(0.4,1.1,18.4,fmMat(0xff2e88,0.6),tx-9,gy+58.9,tz);
  box(0.4,1.1,18.4,fmMat(0xff2e88,0.6),tx+9,gy+58.9,tz);
  box(6.5,1.1,0.4,fmMat(0xff2e88,0.6),tx-5.9,gy+58.9,tz+9);
  box(6.5,1.1,0.4,fmMat(0xff2e88,0.6),tx+5.9,gy+58.9,tz+9);
  /* heliponto + placa */
  var heli=new THREE.Mesh(new THREE.CylinderGeometry(4.6,4.6,0.14,24),fmMat(0x22222c,0.9));
  heli.position.set(tx+3.5,gy+58.45,tz-3.5);worldGroup.add(heli);
  fmSign(tx,gy+54,tz+8.75,0,13,2.6,'TORRE NEON','#0a1020','#22d3ee');
  fmSign(tx-8.75,gy+5.2,tz,-Math.PI/2,7,1.5,'ELEVADOR ↑ TOPO','#0a1020','#ffd23e');
  /* cabine de vidro na face oeste */
  var cab=new THREE.Group();cab.position.set(tx-10.2,gy+0.2,tz);worldGroup.add(cab);
  box(2.6,0.25,2.6,fmMat(0x33333e,0.5),0,0.12,0,cab);
  box(2.6,0.25,2.6,fmMat(0x33333e,0.5),0,2.9,0,cab);
  var cabGlass=new THREE.MeshStandardMaterial({color:0x9ad8ff,roughness:0.12,
    transparent:true,opacity:0.35});
  box(0.14,2.6,2.6,cabGlass,-1.25,1.5,0,cab);
  box(2.6,2.6,0.14,cabGlass,0,1.5,-1.25,cab);
  box(2.6,2.6,0.14,cabGlass,0,1.5,1.25,cab);
  FM.elevator.cab=cab;
  /* trilhos da cabine */
  box(0.3,58,0.3,fmMat(0x55555e,0.4),tx-11.6,gy+29,tz-1.3);
  box(0.3,58,0.3,fmMat(0x55555e,0.4),tx-11.6,gy+29,tz+1.3);
  fmPerson({skin:0x8a5a3c,top:0x1a2440,bottom:0x1a1a22,hair:0x14100c,
    cap:0xffd23e,hairStyle:'fade',shoes:0x111111},tx-12.6,tz+3.4,Math.PI/2,
    'PORTEIRO','#7dd8ff','porteiro-elevador','espera');
  /* instrutor no topo (posição alta: mesh direto, sem chão) */
  var inst=fmPerson({skin:0xb97a56,top:0xff7a1e,bottom:0x22222c,hair:0x2a160e,
    cap:0x22d3ee,hairStyle:'fade',shoes:0xffffff},tx-4,tz-5,0,
    'INSTRUTOR','#ffd23e','instrutor-paraquedas','espera');
  inst.mesh.position.y=FM_TORRE.roofY+0.4;inst.roofY=true;
  /* paraquedas de reserva encostado no parapeito */
  box(0.9,1.1,0.55,fmMat(0xff2e88,0.9),tx-6.5,FM_TORRE.roofY+0.95,tz+7.8);
  /* velame do jogador (escondido até abrir) */
  var canopy=new THREE.Group();
  var dome=new THREE.Mesh(new THREE.SphereGeometry(2.6,14,8,0,Math.PI*2,0,Math.PI/2),
    new THREE.MeshStandardMaterial({color:0xff2e88,roughness:0.9,side:THREE.DoubleSide}));
  dome.scale.y=0.45;canopy.add(dome);
  box(3.4,0.12,1.1,fmMat(0xffd23e,0.9),0,-0.15,0,canopy);
  canopy.visible=false;scene.add(canopy);FM.canopy=canopy;
}
function fmElevatorRide(toRoof){
  var e=FM.elevator;
  if(e.riding)return;
  e.riding=true;e.dir=toRoof?1:-1;e.state=toRoof?'subindo':'descendo';
  P.inCar=null;
  toast('🛗 ELEVADOR',toRoof?'Subindo pro topo da Torre Neon — 18 andares!':'Descendo pra portaria…',3000);
  fmPlay('bells',FM_TORRE.x,FM_TORRE.z,0.35,60,1,0,1);
}
function fmUpdateElevator(dt){
  var e=FM.elevator,tx=FM_TORRE.x,tz=FM_TORRE.z;
  if(e.riding){
    e.k=clamp(e.k+e.dir*dt/7,0,1); /* viagem de ~7 s */
    var y=FM_TORRE.gy+0.2+fmElevatorY(e.k,18);
    if(e.cab)e.cab.position.y=y;
    P.x=tx-10.2;P.z=tz;P.y=y+0.25;P.jumpY=0;P.vy=0;P.speed=0;
    if(P.mesh)P.mesh.position.set(P.x,P.y,P.z);
    if((e.dir>0&&e.k>=1)||(e.dir<0&&e.k<=0)){
      e.riding=false;e.state=e.dir>0?'topo':'terreo';
      if(e.dir>0){ /* sai no topo, do lado da plataforma */
        P.x=tx-5;P.z=tz;P.y=FM_TORRE.roofY+0.4;FM.roofMode=true;
        toast('🏙️ TOPO DA TORRE NEON','Pega o paraquedas com o instrutor e salta pelo vão sul!',3800);
      }else{
        P.x=tx-13.5;P.z=tz;P.y=groundHeight(P.x,P.z);FM.roofMode=false;
      }
      fmPlay('bells',P.x,P.z,0.35,60,1.2,0,1);
    }
    return;
  }
  if(e.cab)e.cab.position.y=FM_TORRE.gy+0.2+fmElevatorY(e.k,18);
  /* corpo da torre sólido no térreo (colisor 2D não serve no topo) */
  if(!FM.roofMode&&!P.inCar&&P.started){
    var dx=P.x-tx,dz=P.z-tz;
    if(Math.abs(dx)<9&&Math.abs(dz)<9&&P.y<FM_TORRE.gy+4){
      if(Math.abs(dx)>Math.abs(dz))P.x=tx+(dx>=0?9:-9);
      else P.z=tz+(dz>=0?9:-9);
    }
  }
  /* no topo: chão é a laje; sair pelo vão sul = queda (item 93) */
  if(FM.roofMode){
    var inRoof=Math.abs(P.x-tx)<9.2&&Math.abs(P.z-tz)<9.2;
    if(inRoof){
      P.y=FM_TORRE.roofY+0.4;P.jumpY=0;P.vy=0;
      if(P.mesh)P.mesh.position.y=P.y;
    }else{
      FM.roofMode=false;
      P.jumpY=Math.max(0,P.y-groundHeight(P.x,P.z));P.vy=0;
      toast('🪂 SALTOU!','E abre o paraquedas — ou plana de wingsuit!',3200);
    }
  }
}

/* ============================================================
   ITEM 93 — paraquedas/wingsuit: na queda, E abre o velame
   (ou alterna wingsuit); plana pra frente, desce devagar e
   pousa sem dano. Sem abrir, abre sozinho perto do chão.
   ============================================================ */
function fmUpdateChute(dt){
  var falling=P.jumpY>3&&P.vy<1&&!P.inCar&&!FM.roofMode;
  if(falling&&fmShouldAutoOpen(P.jumpY,FM.hasChute,FM.chuteOpen)&&!FM.wingsuit)
    fmOpenChute();
  if((FM.chuteOpen||FM.wingsuit)&&P.jumpY>0.05){
    var fall=fmChuteFall(FM.chuteOpen,FM.wingsuit);
    P.vy=-fall; /* segura a descida (o passo a pé já integrou) */
    var fwd=fmChuteForward(FM.chuteOpen,FM.wingsuit);
    P.x+=Math.sin(P.heading)*fwd*dt;
    P.z+=Math.cos(P.heading)*fwd*dt;
    if(FM.canopy){
      FM.canopy.visible=FM.chuteOpen;
      FM.canopy.position.set(P.x,P.y+3.1,P.z);
      FM.canopy.rotation.y=P.heading;
      FM.canopy.rotation.z=Math.sin(FM.t*1.7)*0.08;
    }
    if(P.mesh&&FM.wingsuit){P.mesh.rotation.x=1.15;} /* deitado planando */
  }
  if(P.jumpY<=0.05&&(FM.chuteOpen||FM.wingsuit)){
    FM.chuteOpen=false;FM.wingsuit=false;
    if(FM.canopy)FM.canopy.visible=false;
    if(P.mesh)P.mesh.rotation.x=0;
    toast('🪂 POUSO LIMPO','Pé no chão, sem um arranhão, diretor.',2600);
    fmPlay('splashjump',P.x,P.z,0.3,40,1,0,0.7);
  }
}
function fmOpenChute(){
  if(!FM.hasChute){toast('🪂 SEM PARAQUEDAS','Pega um com o instrutor no topo da Torre Neon!',3000);return;}
  FM.chuteOpen=true;FM.wingsuit=false;
  if(FM.canopy){FM.canopy.visible=true;FM.canopy.position.set(P.x,P.y+3.1,P.z);}
  toast('🪂 PARAQUEDAS ABERTO','Plana com a direção — pousa onde quiser.',2800);
}

/* ============================================================
   ITEM 94 — mergulho com peixe e tesouro: cardume animado e
   baú no fundo da baía; mergulhar gasta fôlego, abrir o baú
   paga. Mergulhador registrado no píer dá a dica.
   ITEM 95 — pesca no píer: pescador registrado, linha, boia,
   fisgada com janela pra recolher e peixe vendido na hora.
   ============================================================ */
function fmBuildMar(){
  var px=FM_PIER.x,pz=FM_PIER.z;
  fmPerson({skin:0x6e4a2e,top:0x12b5a5,bottom:0x27355e,hair:0x14100c,
    cap:0xf2f2f2,hairStyle:'fade',shoes:0xffffff},px+3,pz-2,-0.7,
    'PESCADOR','#7dd8ff','pescador-pier','pesca');
  fmPerson({skin:0xc98a5e,top:0x14202c,bottom:0x14202c,hair:0x2a160e,
    hairStyle:'long',female:true,shoes:0xffd23e},px-4,pz+1,0.7,
    'MERGULHADORA','#ffb3d9','mergulhadora','espera');
  /* vara do jogador: linha + boia (escondidas até pescar) */
  var bob=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),fmMat(0xff2e2e,0.6));
  bob.visible=false;scene.add(bob);FM.fishing.bobber=bob;
  /* cardume: peixes coloridos nadando em círculo no fundo */
  var fishCols=[0xffd23e,0x22d3ee,0xff7ab8,0x2effc4,0xff7a3c];
  for(var i=0;i<14;i++){
    var g=new THREE.Group();
    var body=new THREE.Mesh(new THREE.SphereGeometry(0.42,10,8),
      fmMat(fishCols[i%fishCols.length],0.5));
    body.scale.set(0.55,0.7,1.5);g.add(body);
    var tail=box(0.08,0.55,0.5,fmMat(fishCols[(i+2)%fishCols.length],0.6),0,0,-0.75,g);
    g.userData.tail=tail;
    scene.add(g);
    FM.fish.push({mesh:g,phase:i*0.45,r:4+(i%5)*1.6,depth:-1.6-(i%3)*0.7});
  }
  /* baú do tesouro no fundo, tampa que abre */
  var tx=FM_TESOURO.x,tz=FM_TESOURO.z,gy=groundHeight(tx,tz);
  var chestY=Math.min(gy,-3.2);
  box(1.7,0.9,1.1,fmMat(0x5a3d24,0.8),tx,chestY+0.45,tz);
  var lid=new THREE.Group();lid.position.set(tx,chestY+0.9,tz-0.55);worldGroup.add(lid);
  box(1.7,0.4,1.1,fmMat(0x6e4a2e,0.8),0,0.2,0.55,lid);
  FM.chestLid=lid;
  box(0.35,0.45,0.16,fmMat(0xffd23e,0.35),tx,chestY+0.95,tz+0.58);
  var glow=new THREE.PointLight(0xffd23e,1.4,16);
  glow.position.set(tx,chestY+1.6,tz);scene.add(glow);
  FM.treasureY=chestY;
}
function fmUpdateMar(dt){
  /* cardume gira com rumo no sentido do nado */
  FM.fish.forEach(function(f){
    var a=FM.t*0.35+f.phase;
    var x=FM_TESOURO.x+Math.cos(a)*f.r,z=FM_TESOURO.z+Math.sin(a)*f.r;
    var vx=-Math.sin(a),vz=Math.cos(a);
    f.mesh.position.set(x,f.depth+Math.sin(FM.t*2+f.phase)*0.25,z);
    f.mesh.rotation.y=fmHeadingFor(vx,vz);
    if(f.mesh.userData.tail)f.mesh.userData.tail.rotation.y=Math.sin(FM.t*9+f.phase)*0.55;
  });
  /* mergulho: fôlego cai embaixo, volta na superfície */
  var inWater=typeof isWater==='function'&&isWater(P.x,P.z);
  if(FM.diving&&!inWater)FM.diving=false;
  FM.breath=fmBreathAfter(FM.breath,dt,FM.diving);
  if(FM.diving){
    P.y=-2.6;P.mesh.position.y=-2.6;
    if(P.mesh)P.mesh.rotation.x=1.1;
    if(FM.breath<=0&&fmCd('breathWarn',4)){
      P.health=Math.max(5,P.health-6);
      toast('🫧 SEM AR!','Sobe pra superfície, diretor!',2400);
    }
  }
  /* pesca: boia balança, peixe fisga com janela pra recolher */
  var fs=FM.fishing;
  if(fs.state==='waiting'||fs.state==='bite'){
    fs.timer-=dt;
    if(fs.bobber){
      fs.bobber.position.y=0.12+Math.sin(FM.t*(fs.state==='bite'?14:3))*0.09;
    }
    if(fs.state==='waiting'&&fs.timer<=0){
      fs.state='bite';fs.timer=2.6;
      toast('🎣 FISGOU!','E recolhe agora, antes que escape!',2400);
      fmPlay('splashjump',P.x,P.z,0.4,40,1.2,0,0.6);
    }else if(fs.state==='bite'&&fs.timer<=0){
      fs.state='idle';if(fs.bobber)fs.bobber.visible=false;
      toast('🎣 ESCAPOU','O peixe levou a isca… joga de novo.',2600);
    }
  }
}
function fmFishCast(){
  var fs=FM.fishing;
  fs.state='waiting';fs.timer=rand(3,8);
  if(fs.bobber){
    fs.bobber.visible=true;
    fs.bobber.position.set(P.x+Math.sin(P.heading)*7,0.12,P.z+Math.cos(P.heading)*7);
  }
  toast('🎣 LINHA NA ÁGUA','Espera fisgar… fica de olho na boia.',2800);
  fmPlay('splashjump',P.x,P.z,0.35,40,1,0,0.6);
}
function fmFishReel(){
  var fs=FM.fishing;
  fs.state='idle';if(fs.bobber)fs.bobber.visible=false;
  var fish=fmFishCatch(Math.random());
  var pay=Math.round(fish.price*fmRepPriceFactor(FM.rep));
  if(typeof addMoney==='function')addMoney(pay);else P.money+=pay;
  toast('🐟 '+fish.name.toUpperCase(),'Vendido na hora por $'+pay+'!',3400);
  fmPlay('coins',P.x,P.z,0.45,40,1,0,0.8);
  fmAddRep(1,'Pescador conhecido no píer.');
}

/* ============================================================
   ITEM 96 — animal selvagem na mata: veado pasta, levanta a
   cabeça com gente perto e foge galopando; registrado.
   ITEM 97 — cavalo rural: montar (E) e galopar pela vila.
   ITEM 98 — colheitadeira na lavoura: dirigir colhendo as
   fileiras de trigo, que somem e voltam a crescer.
   ============================================================ */
function fmQuadruped(bodyC,legC,scale,withAntlers){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.85,12,10),fmMat(bodyC,0.95));
  body.scale.set(0.72,0.78,1.45);body.position.y=1.25;body.castShadow=true;g.add(body);
  var neck=box(0.42,0.95,0.5,fmMat(bodyC,0.95),0,1.75,1.05,g);neck.rotation.x=-0.5;
  var head=new THREE.Group();head.position.set(0,2.15,1.45);g.add(head);
  box(0.44,0.5,0.95,fmMat(bodyC,0.95),0,0,0.25,head);
  box(0.16,0.34,0.16,fmMat(legC,0.95),-0.3,0.32,-0.1,head);
  box(0.16,0.34,0.16,fmMat(legC,0.95),0.3,0.32,-0.1,head);
  if(withAntlers){
    [-1,1].forEach(function(s){
      var ant=box(0.09,0.95,0.09,fmMat(0xd8c8a8,0.9),s*0.28,0.75,-0.15,head);
      ant.rotation.z=s*-0.45;
      var ant2=box(0.07,0.6,0.07,fmMat(0xd8c8a8,0.9),s*0.52,0.95,-0.15,head);
      ant2.rotation.z=s*0.5;
    });
  }
  var legs=[];
  [[-0.42,0.75],[0.42,0.75],[-0.42,-0.8],[0.42,-0.8]].forEach(function(p){
    var leg=new THREE.Group();leg.position.set(p[0],1.05,p[1]);g.add(leg);
    box(0.24,1.05,0.28,fmMat(legC,0.95),0,-0.5,0,leg);
    legs.push(leg);
  });
  var tail=box(0.18,0.7,0.18,fmMat(legC,0.95),0,1.55,-1.25,g);tail.rotation.x=0.5;
  g.scale.setScalar(scale||1);
  g.userData={legs:legs,head:head,tail:tail};
  scene.add(g);return g;
}
function fmBuildCampo(){
  /* 96 veado na mata */
  var deer=fmQuadruped(0x9a6a42,0x7a5230,1,true);
  deer.position.set(FM_MATA.x,groundHeight(FM_MATA.x,FM_MATA.z),FM_MATA.z);
  var deerEnt=null;
  if(typeof npcRegister==='function')deerEnt=npcRegister({
    type:'animal-selvagem',mesh:deer,owner:{x:FM_MATA.x,z:FM_MATA.z},
    idleOwned:false,essential:true,home:{x:FM_MATA.x,z:FM_MATA.z,heading:0}});
  FM.animals.push({mesh:deer,ent:deerEnt,kind:'veado',x:FM_MATA.x,z:FM_MATA.z,
    heading:0.6,state:'pastando',timer:4,phase:0});
  /* 97 cavalo no curral + fazendeiro */
  var fx=FM_CAVALO.x,fz=FM_CAVALO.z;
  for(var i=0;i<8;i++){ /* cerca do curral */
    box(0.18,1.3,0.18,fmMat(0x7a5230,1),fx-8+i*2.3,groundHeight(fx-8+i*2.3,fz-6)+0.65,fz-6);
    box(0.18,1.3,0.18,fmMat(0x7a5230,1),fx-8+i*2.3,groundHeight(fx-8+i*2.3,fz+6)+0.65,fz+6);
  }
  box(17,0.16,0.16,fmMat(0x9a6a42,1),fx,groundHeight(fx,fz-6)+1.05,fz-6);
  box(17,0.16,0.16,fmMat(0x9a6a42,1),fx,groundHeight(fx,fz+6)+1.05,fz+6);
  var horse=fmQuadruped(0x5a3a22,0x3a2616,1.18,false);
  box(0.95,0.22,1.1,fmMat(0xb03030,0.85),0,1.98,-0.1,horse); /* sela */
  box(0.3,1.15,0.9,fmMat(0x1c120a,1),0,2.0,0.95,horse);     /* crina */
  horse.position.set(fx,groundHeight(fx,fz),fz);
  var horseEnt=null;
  if(typeof npcRegister==='function')horseEnt=npcRegister({
    type:'cavalo-rural',mesh:horse,owner:{x:fx,z:fz},
    idleOwned:false,essential:true,home:{x:fx,z:fz,heading:0}});
  FM.horse={mesh:horse,ent:horseEnt,x:fx,z:fz,heading:0.4,phase:0};
  fmPerson({skin:0x8a5a3c,top:0x3a6e2e,bottom:0x4a3a26,hair:0x14100c,
    cap:0xd8b878,hairStyle:'fade',shoes:0x3a2616},fx+5,fz+7.5,Math.PI,
    'FAZENDEIRO','#ffe9bb','fazendeiro','espera');
  /* 98 colheitadeira + lavoura de trigo em fileiras */
  var lx=FM_LAVOURA.x,lz=FM_LAVOURA.z;
  for(var r=0;r<6;r++)for(var c=0;c<14;c++){
    var wx=lx-26+c*4,wz=lz-15+r*6;
    var wheat=new THREE.Group();
    wheat.position.set(wx,groundHeight(wx,wz),wz);
    box(0.5,1.5,0.5,fmMat(0xd8a83c,1),0,0.75,0,wheat);
    box(0.7,0.5,0.7,fmMat(0xe8c85c,1),0,1.65,0,wheat);
    worldGroup.add(wheat);
    FM.wheat.push({mesh:wheat,x:wx,z:wz,row:r,grown:true,regrow:0});
  }
  var tr=new THREE.Group();tr.position.set(lx-32,groundHeight(lx-32,lz),lz);
  box(2.6,1.6,5.2,fmMat(0x2e8a3c,0.55),0,1.7,0,tr);
  box(2.2,1.7,2.0,fmMat(0x1a3a5e,0.3),0,3.1,0.7,tr);
  box(5.6,0.9,1.1,fmMat(0xd8a83c,0.6),0,0.75,3.4,tr); /* plataforma de corte */
  var wheels=[];
  [[-1.35,1.7,0.95],[1.35,1.7,0.95],[-1.25,-1.8,0.65],[1.25,-1.8,0.65]]
  .forEach(function(p){
    var wh=new THREE.Mesh(new THREE.CylinderGeometry(p[2],p[2],0.5,14),fmMat(0x18181e,0.95));
    wh.rotation.z=Math.PI/2;wh.position.set(p[0],p[2],p[1]);tr.add(wh);wheels.push(wh);
  });
  tr.userData.wheels=wheels;scene.add(tr);
  FM.tractor={mesh:tr,x:lx-32,z:lz,heading:Math.PI/2,phase:0};
  fmSign(lx,groundHeight(lx,lz)+4.6,lz-21,0,13,2.2,'FAZENDA NEON','#2e4a1e','#ffe9bb');
}
function fmAnimateQuad(a,speed,dt){
  a.phase+=dt*(2+speed*1.6);
  var legs=a.mesh.userData.legs;
  if(legs)legs.forEach(function(leg,i){
    leg.rotation.x=speed>0.2?Math.sin(a.phase+(i%2?Math.PI:0)+(i>1?0.5:0))*0.55:0;
  });
  if(a.mesh.userData.tail)a.mesh.userData.tail.rotation.z=Math.sin(FM.t*3+a.phase)*0.4;
}
function fmUpdateCampo(dt){
  /* veado: pasta, alerta, foge — rumo sempre no sentido do passo */
  FM.animals.forEach(function(a){
    if(a.ent&&a.ent.state==='down')return;
    var d=dist2d(P.x,P.z,a.x,a.z);
    var want=fmDeerState(d,false);
    a.timer-=dt;
    var speed=0;
    if(want==='fugindo'||a.state==='fugindo'&&a.timer>0){
      if(a.state!=='fugindo'){a.state='fugindo';a.timer=3.5;
        a.heading=fmHeadingFor(a.x-P.x,a.z-P.z);}
      speed=8.5;
    }else if(a.timer<=0){
      a.state=want==='alerta'?'alerta':'pastando';
      a.timer=rand(3,7);a.heading+=rand(-1.2,1.2);
    }else if(a.state==='pastando')speed=0.7;
    if(speed>0){
      a.x+=Math.sin(a.heading)*speed*dt;
      a.z+=Math.cos(a.heading)*speed*dt;
      /* fica na mata: volta pro centro se fugir longe demais */
      if(dist2d(a.x,a.z,FM_MATA.x,FM_MATA.z)>85)
        a.heading=fmHeadingFor(FM_MATA.x-a.x,FM_MATA.z-a.z);
    }
    a.mesh.position.set(a.x,groundHeight(a.x,a.z),a.z);
    a.mesh.rotation.y=a.heading;
    if(a.mesh.userData.head)
      a.mesh.userData.head.rotation.x=a.state==='pastando'&&speed<1?0.75:0;
    fmAnimateQuad(a,speed,dt);
  });
  /* montaria: cavalo (97) ou colheitadeira (98) */
  if(FM.riding){
    var m=FM.riding==='cavalo'?FM.horse:FM.tractor;
    var gallop=typeof keys!=='undefined'&&(keys.ShiftLeft||keys.ShiftRight);
    var sp=P.speed>0.4?(FM.riding==='cavalo'?fmHorseSpeed(gallop):5.2):0;
    if(sp>0){
      m.heading=P.heading;
      m.x+=Math.sin(m.heading)*sp*dt;
      m.z+=Math.cos(m.heading)*sp*dt;
    }
    m.mesh.position.set(m.x,groundHeight(m.x,m.z),m.z);
    m.mesh.rotation.y=m.heading;
    if(FM.riding==='cavalo')fmAnimateQuad(m,sp,dt);
    else if(m.mesh.userData.wheels)m.mesh.userData.wheels.forEach(function(w){
      w.rotation.x+=sp*dt/0.8;});
    P.x=m.x;P.z=m.z;P.y=groundHeight(m.x,m.z)+(FM.riding==='cavalo'?2.35:3.4);
    if(P.mesh)P.mesh.position.set(P.x,P.y,P.z);
    /* colheita: trigo na frente da plataforma some e conta fileira */
    if(FM.riding==='trator'&&sp>0){
      var cutRows={};
      FM.wheat.forEach(function(w){
        if(w.grown&&dist2d(m.x,m.z,w.x,w.z)<4.2){
          w.grown=false;w.regrow=FM.t+45;w.mesh.visible=false;
          cutRows[w.row]=true;
        }
      });
      var n=Object.keys(cutRows).length;
      if(n>0&&fmCd('harvestPay',6)){
        FM.harvestRows+=n;
        var pay=fmHarvestPay(n);
        if(typeof addMoney==='function')addMoney(pay);else P.money+=pay;
        toast('🌾 COLHEITA','Fileira colhida: +$'+pay+' do fazendeiro!',2800);
        fmAddRep(1,'Ajudando na Fazenda Neon.');
      }
    }
  }else{
    if(FM.horse){ /* cavalo parado pastando no curral */
      FM.horse.mesh.position.y=groundHeight(FM.horse.x,FM.horse.z);
      if(FM.horse.mesh.userData.head)
        FM.horse.mesh.userData.head.rotation.x=0.55+Math.sin(FM.t*0.8)*0.2;
      fmAnimateQuad(FM.horse,0,dt);
    }
  }
  FM.wheat.forEach(function(w){
    if(!w.grown&&FM.t>w.regrow){w.grown=true;w.mesh.visible=true;}
  });
}

/* ============================================================
   ITEM 99 — evento aleatório: de tempos em tempos algo
   acontece perto do jogador e pede reação (ajudar, devolver,
   correr). Resolver paga e mexe na reputação (100).
   ITEM 100 — reputação: crime baixa, ajuda sobe; a cidade
   saúda ou evita, preço muda e o título aparece no aviso.
   ============================================================ */
function fmSpawnEvent(){
  var kind=fmRandomEventKind(FM.eventN++);
  var ang=rand(0,6.28),d=rand(26,40);
  var x=P.x+Math.sin(ang)*d,z=P.z+Math.cos(ang)*d;
  if(typeof isWater==='function'&&isWater(x,z)){x=P.x+18;z=P.z+10;}
  var g=new THREE.Group();g.position.set(x,groundHeight(x,z),z);scene.add(g);
  if(kind==='carro-quebrado'){
    box(1.9,0.65,4.4,fmMat(0xd8342c,0.4),0,0.65,0,g);
    box(1.7,0.55,2.1,fmMat(0x18222e,0.3),0,1.2,-0.2,g);
    box(1.8,0.12,1.2,fmMat(0xb02820,0.4),0,1.25,2.2,g).rotation.x=-0.7; /* capô aberto */
  }else if(kind==='carteira-perdida'){
    box(0.55,0.14,0.4,fmMat(0x5a3d24,0.9),0,0.25,0,g);
    var glow=new THREE.PointLight(0xffd23e,1.1,10);glow.position.y=1;g.add(glow);
  }else{ /* corrida relâmpago: arco de largada neon */
    box(0.4,5,0.4,fmMat(0x22d3ee,0.5),-4,2.5,0,g);
    box(0.4,5,0.4,fmMat(0xff2e88,0.5),4,2.5,0,g);
    box(8.4,0.7,0.4,fmMat(0xffd23e,0.5),0,5.1,0,g);
  }
  FM.event={kind:kind,x:x,z:z,mesh:g,expires:FM.t+90};
  var msgs={
    'carro-quebrado':'🚗 CARRO QUEBRADO por perto — ajuda o motorista (E)!',
    'carteira-perdida':'👛 CARTEIRA PERDIDA brilhando no chão por perto!',
    'corrida-relampago':'🏁 CORRIDA RELÂMPAGO: arco neon por perto — E pra largar!'};
  toast('⚡ EVENTO',msgs[kind],4200);
  fmPlay('bells',x,z,0.4,80,1,0,1);
}
function fmResolveEvent(){
  var ev=FM.event;if(!ev)return;
  if(ev.mesh&&ev.mesh.parent)ev.mesh.parent.remove(ev.mesh);
  FM.event=null;FM.eventTimer=rand(100,170)/(fmMax()?1.6:1);
  if(ev.kind==='carro-quebrado'){
    if(typeof addMoney==='function')addMoney(300);else P.money+=300;
    toast('🔧 MOTORISTA AGRADECIDO','“Valeu, sócio!” +$300 e respeito no bairro.',3600);
    fmAddRep(6,'Ajudou motorista quebrado.');
  }else if(ev.kind==='carteira-perdida'){
    if(typeof addMoney==='function')addMoney(150);else P.money+=150;
    toast('👛 CARTEIRA DEVOLVIDA','Dono achado pelo documento: recompensa $150.',3600);
    fmAddRep(8,'Devolveu carteira perdida.');
  }else{
    if(typeof addMoney==='function')addMoney(800);else P.money+=800;
    toast('🏁 CORRIDA VENCIDA','Largada limpa e prêmio de $800 no bolso!',3600);
    fmAddRep(3,'Venceu a corrida relâmpago.');
    if(P.wanted<3&&Math.random()<0.4){P.wanted++;toast('★ POLÍCIA VIU','Corrida ilegal chama atenção…',2600);}
  }
  fmPlay('coins',P.x,P.z,0.45,40,1,0,0.8);
}
function fmUpdateEventosERep(dt){
  /* reputação reage ao crime: estrela nova derruba o respeito */
  if(P.wanted>FM.lastWanted)fmAddRep(-4*(P.wanted-FM.lastWanted),'A cidade viu o crime.');
  FM.lastWanted=P.wanted;
  /* saudação da cidade conforme a reputação */
  FM.greetCd-=dt;
  if(FM.greetCd<=0&&P.started&&!P.inCar){
    FM.greetCd=rand(35,60);
    if(FM.rep>=25)toast('👋 NEON BAY','“Fala, '+(FM.rep>=60?'herói':'sócio')+'!” — o bairro te conhece.',3000);
    else if(FM.rep<=-25)toast('👀 NEON BAY','O povo atravessa a rua quando você passa…',3000);
  }
  if(!FM.event&&P.started&&!P.dead){
    FM.eventTimer-=dt;
    if(FM.eventTimer<=0)fmSpawnEvent();
  }
  if(FM.event&&FM.t>FM.event.expires){
    if(FM.event.mesh&&FM.event.mesh.parent)FM.event.mesh.parent.remove(FM.event.mesh);
    FM.event=null;FM.eventTimer=rand(90,150);
  }
}

/* ---------- animações de espera do pessoal novo ---------- */
function fmAnimateWorker(w,dt){
  if(w.ent&&w.ent.state==='down')return;
  var m=w.mesh,u=m.userData,t=FM.t+w.phase;
  if(w.roofY)m.position.y=FM_TORRE.roofY+0.4;
  if(!u||!u.armL)return;
  if(w.anim==='limpa'){ /* caseira espanando */
    u.armR.rotation.x=-1.1+Math.sin(t*5)*0.45;
    u.armL.rotation.x=-0.4+Math.sin(t*5+1)*0.2;
    m.rotation.y=w.heading+Math.sin(t*0.7)*0.5;
  }else if(w.anim==='pesca'){ /* pescador segurando a vara */
    u.armR.rotation.x=-0.9+Math.sin(t*1.3)*0.12;
    u.armL.rotation.x=-0.7;
    m.rotation.y=w.heading+Math.sin(t*0.5)*0.15;
  }else{ /* espera viva: acena e troca o peso */
    u.armR.rotation.x=Math.sin(t*1.6)>0.55?-2.4+Math.sin(t*7)*0.35:Math.sin(t*1.8)*0.18;
    u.armL.rotation.x=Math.sin(t*1.8+Math.PI)*0.18;
    m.position.y=(w.roofY?FM_TORRE.roofY+0.4:groundHeight(w.x,w.z))+Math.abs(Math.sin(t*2.2))*0.03;
  }
}

/* ---------- prompts (E / toque) ---------- */
function fmPrompts(){
  if(fmOff()||typeof CV==='undefined'||!P.started||P.dead)return;
  function offer(txt,fn,dist){
    if(!CV.prompt||dist<CV.prompt.dist)CV.prompt={txt:txt,fn:fn,dist:dist};
  }
  var mx=FM_MANSAO.x,mz=FM_MANSAO.z;
  if(!P.inCar){
    var dBed=dist2d(P.x,P.z,mx-9.7,mz-5.6);
    if(dBed<4.5)offer('🛏️ <b>E</b> — Dormir na mansão (cura tudo)',function(){
      P.health=fmSleepHeal(P.health);if(typeof updatePlayerHud==='function')updatePlayerHud();
      toast('🛏️ DESCANSADO','Acordou novo na Mansão Lúcia, diretor.',3200);
    },dBed);
    var dBath=dist2d(P.x,P.z,mx-9.8,mz+5.9);
    if(dBath<4)offer('🛁 <b>E</b> — Banho de banheira (+armadura)',function(){
      P.armor=Math.min(100,P.armor+35);P.health=Math.min(100,P.health+20);
      if(typeof updatePlayerHud==='function')updatePlayerHud();
      toast('🛁 RELAXOU','Banho tomado: +20 vida, +35 armadura.',3200);
      fmPlay('splashjump',P.x,P.z,0.4,30,1,0,0.8);
    },dBath);
    var dSafe=dist2d(P.x,P.z,mx+10.6,mz+5.8);
    if(dSafe<4)offer('🔐 <b>E</b> — Cofre da mansão',function(){
      if(fmCd('safe',120)){
        var gain=Math.round(600*fmRepPriceFactor(FM.rep));
        if(typeof addMoney==='function')addMoney(gain);else P.money+=gain;
        toast('🔐 COFRE','Renda da casa retirada: $'+gain+'.',3400);
        fmPlay('cashregister',P.x,P.z,0.45,30,1,0,0.8);
      }else toast('🔐 COFRE','Ainda juntando a renda da casa… volta depois.',2800);
    },dSafe);
  }
  /* elevador (92) */
  var tx=FM_TORRE.x,tz=FM_TORRE.z;
  if(!P.inCar&&!FM.elevator.riding){
    if(!FM.roofMode){
      var dEl=dist2d(P.x,P.z,tx-11,tz);
      if(dEl<5.5&&P.y<FM_TORRE.gy+4)offer('🛗 <b>E</b> — Elevador pro topo (18 andares)',function(){
        fmElevatorRide(true);},dEl);
    }else{
      var dDown=dist2d(P.x,P.z,tx-6,tz);
      if(dDown<5)offer('🛗 <b>E</b> — Elevador pra portaria',function(){
        fmElevatorRide(false);},dDown);
      var dInst=dist2d(P.x,P.z,tx-4,tz-5);
      if(dInst<5)offer('🪂 <b>E</b> — Pegar paraquedas + wingsuit',function(){
        FM.hasChute=true;
        toast('🪂 EQUIPADO','Salta pelo vão sul: E abre o paraquedas. Wingsuit plana rápido!',4200);
      },dInst);
    }
  }
  /* paraquedas/wingsuit na queda (93) */
  if(P.jumpY>4&&!P.inCar&&FM.hasChute){
    if(!FM.chuteOpen)offer('🪂 <b>E</b> — ABRIR PARAQUEDAS',function(){fmOpenChute();},0.1);
    else offer('🦅 <b>E</b> — Wingsuit (planador rápido)',function(){
      FM.chuteOpen=false;FM.wingsuit=true;
      if(FM.canopy)FM.canopy.visible=false;
      toast('🦅 WINGSUIT','Planando rápido — E volta pro paraquedas.',2800);
    },0.1);
    if(FM.wingsuit)offer('🪂 <b>E</b> — Abrir paraquedas',function(){fmOpenChute();},0.1);
  }
  /* mergulho e tesouro (94) */
  var inWater=typeof isWater==='function'&&isWater(P.x,P.z);
  if(inWater&&!P.inCar){
    var dTr=dist2d(P.x,P.z,FM_TESOURO.x,FM_TESOURO.z);
    if(FM.diving&&dTr<5)offer('💎 <b>E</b> — Abrir o baú do tesouro',function(){
      var reward=fmTreasureReward(FM.treasureOpened);
      FM.treasureOpened=true;
      if(FM.chestLid)FM.chestLid.rotation.x=-1.9;
      if(typeof addMoney==='function')addMoney(reward);else P.money+=reward;
      toast('💎 TESOURO!','Baú do fundo da baía: +$'+reward+'!',4200);
      fmPlay('coins',P.x,P.z,0.5,40,1,0,1);
      fmAddRep(4,'Achou o tesouro da baía.');
    },dTr);
    else offer(FM.diving?'🤿 <b>E</b> — Subir pra superfície':'🤿 <b>E</b> — Mergulhar (fôlego '+Math.ceil(FM.breath)+'s)',
      function(){FM.diving=!FM.diving;
        toast(FM.diving?'🤿 MERGULHOU':'🤿 SUPERFÍCIE',
          FM.diving?'Cardume e baú lá embaixo — vigia o fôlego!':'Ar de volta.',3000);
      },2);
  }
  /* pesca no píer (95) */
  if(!P.inCar){
    var dPier=dist2d(P.x,P.z,FM_PIER.x,FM_PIER.z);
    if(dPier<9){
      if(FM.fishing.state==='idle')
        offer('🎣 <b>E</b> — Pescar no píer',function(){fmFishCast();},dPier);
      else if(FM.fishing.state==='bite')
        offer('🎣 <b>E</b> — RECOLHER AGORA!',function(){fmFishReel();},0.2);
      else offer('🎣 Esperando fisgar…',function(){},dPier);
    }
  }
  /* cavalo e colheitadeira (97/98) */
  if(FM.riding){
    offer(FM.riding==='cavalo'?'🐎 <b>E</b> — Descer do cavalo':'🚜 <b>E</b> — Descer da colheitadeira',
      function(){
        var m=FM.riding==='cavalo'?FM.horse:FM.tractor;
        P.x=m.x+2.2;P.z=m.z;P.y=groundHeight(P.x,P.z);
        FM.riding=null;
        toast('👋 DESCEU','Pé no chão de novo, diretor.',2200);
      },0.1);
  }else if(!P.inCar){
    if(FM.horse){
      var dHorse=dist2d(P.x,P.z,FM.horse.x,FM.horse.z);
      if(dHorse<4.5)offer('🐎 <b>E</b> — Montar no cavalo (Shift galopa)',function(){
        FM.riding='cavalo';
        toast('🐎 MONTADO','Galopa pela Vila Seca, diretor!',3000);
      },dHorse);
    }
    if(FM.tractor){
      var dTr2=dist2d(P.x,P.z,FM.tractor.x,FM.tractor.z);
      if(dTr2<5)offer('🚜 <b>E</b> — Dirigir a colheitadeira',function(){
        FM.riding='trator';
        toast('🌾 COLHEITADEIRA','Passa por cima do trigo pra colher e ganhar.',3400);
        fmPlay('engine',P.x,P.z,0.4,50,0.7,0,1.2);
      },dTr2);
    }
  }
  /* evento aleatório (99) */
  if(FM.event&&!P.inCar){
    var dEv=dist2d(P.x,P.z,FM.event.x,FM.event.z);
    if(dEv<6)offer('⚡ <b>E</b> — Resolver o evento',function(){fmResolveEvent();},dEv);
  }
  if(CV.prompt&&typeof cvPromptEl==='function'){
    var el=cvPromptEl();
    el.innerHTML=(typeof IS_TOUCH!=='undefined'&&IS_TOUCH)
      ?CV.prompt.txt.replace('<b>E</b>','<b>Toque aqui</b>'):CV.prompt.txt;
    el.style.display='block';
  }
}

/* ---------- update principal do módulo 33 ---------- */
function fmBuildAll(){
  fmBuildMansao();fmBuildTorre();fmBuildMar();fmBuildCampo();
}
function updateFinalDaLista(dt,time){
  if(typeof P==='undefined')return;
  FM.t+=dt;
  if(!FM.built){FM.built=true;fmBuildAll();}
  if(fmOff())return;
  FM.workers.forEach(function(w){fmAnimateWorker(w,dt);});
  fmUpdateElevator(dt);
  fmUpdateChute(dt);
  fmUpdateMar(dt);
  fmUpdateCampo(dt);
  fmUpdateEventosERep(dt);
  fmPrompts();
}
