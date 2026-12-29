/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 30
   Rodada do diretor de 2026-12-28 (itens 71–80 da lista):
     ITEM 71 — trovão com atraso pela distância (direção, grave
               longe, rolamento depois do estalo)
     ITEM 72 — eco do tiro batendo nos prédios (rua aberta quase
               sem eco, cânion de prédio ecoa de verdade)
     ITEM 73 — sirene da polícia com Doppler (chegando aguda,
               passando cai o tom — igual ambulância do item 26)
     ITEM 74 — rádio com estática no túnel da serra (portal na
               rodovia norte) e sinal fraco sob ponte/cânion
     ITEM 75 — buzina por carro também no carro do jogador
               (caminhão grave, esportivo agudo, moto fina)
     ITEM 76 — alarme disparando na batida (bateu em carro
               parado: alarme + pisca-alerta, nunca a buzina)
     ITEM 77 — vidro de loja com alarme (quebrou a vitrine do
               banco/hospital/loja: estilhaço, sino, polícia)
     ITEM 78 — caixa eletrônico e cofre assaltáveis (canalizar
               perto, grana, alarme, estrela, cooldown)
     ITEM 79 — banco com câmera de segurança girando (cone de
               visão; flagrado assaltando/procurado = alarme)
     ITEM 80 — hospital e delegacia funcionais (curar pagando,
               fiança limpa ficha baixa, gente registrada)
   Carregado pelo index.html depois do 29 (escopo global).
   Parte da base CORRIGIDA de 26/12 + itens 61–70: ciclista e
   registro de NPCs intactos; gente nova (caixa, segurança,
   enfermeiro, delegado) entra REGISTRADA no catálogo central
   (módulo 28), com espera viva e soco com reação — nada de
   estátua. Nenhum som sintetizado novo: só amostras reais que
   já existem (thunder, boom, siren, policeradio, bells, glass,
   cashregister, coins). Buzina/alarme seguem as exceções que
   o diretor já autorizou, sem vazar um no outro.
   Pesquisa antes: som anda ~343 m/s (1 km ≈ 3 s de atraso,
   longe perde o agudo e vira rolamento grave); Doppler de
   sirene fica agudo chegando e cai ao passar, o volume é que
   sobe na aproximação.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function scThunderDelay(dist){ /* item 71: atraso = distância/343,
  comprimido a 55% pro jogo não esperar 9 s num raio longe */
  return Math.max(0.05,dist/343*0.55);
}
function scThunderFilter(dist,inside){ /* longe = só grave (rolamento) */
  if(inside)return 650;
  return Math.round(clamp(9500-dist*2.6,700,9500));
}
function scThunderPan(ang,heading){ /* de onde o trovão vem */
  var rel=Math.sin(ang-heading);
  return clamp(rel,-0.85,0.85);
}
function scEchoTaps(walls,nearest,weapon){ /* item 72 */
  /* walls = prédios/paredes num raio de 45 m; nearest = parede
     mais perto. Rua aberta/praia: eco quase zero. Cânion: 3
     rebatidas com atraso de ida-e-volta do som (2*d/343). */
  if(walls<2||nearest>44)return[];
  var density=clamp(walls/14,0,1);
  var base=clamp(2*Math.max(6,nearest)/343,0.035,0.26);
  var power=weapon==='doze'?1.25:(weapon==='fuzil'?1:0.8);
  var taps=[{delay:base,vol:0.16*density*power,filter:2600}];
  if(walls>=6)taps.push({delay:base*2.1,vol:0.09*density*power,filter:1500});
  if(walls>=11)taps.push({delay:base*3.4,vol:0.05*density*power,filter:900});
  return taps;
}
function scDopplerRate(relVel){ /* item 73: relVel>0 chegando.
  Fator 2x sobre o real pra queda ser audível no jogo. */
  return clamp(1+clamp(relVel,-30,30)*2/343,0.84,1.18);
}
function scStaticLevel(zone){ /* item 74: 0 limpo .. 1 só chiado */
  return{tunel:0.85,ponte:0.45,canion:0.3,aberto:0}[zone]||0;
}
function scHornPitch(type){ /* item 75: tom por tipo de veículo */
  return{moto:1.38,sport:1.14,sedan:1,taxi:1.05,pickup:0.86,
    food:0.74,tow:0.72,truck:0.66,bus:0.68,police:1.03,
    ambulance:0.95,fire:0.62}[type]||1;
}
function scAlarmOnCrash(speedDrop,distParked){ /* item 76 */
  return speedDrop>5.5&&distParked<5.5;
}
function scGlassAlarm(witnessed){ /* item 77 */
  return{wanted:witnessed?1:0,alarmSecs:9};
}
function scRobbery(kind){ /* item 78 */
  return kind==='cofre'
    ?{channel:6,lootMin:4000,lootMax:9000,wanted:3,cooldown:600}
    :{channel:3,lootMin:300,lootMax:900,wanted:2,cooldown:240};
}
function scCamDetect(dist,angleDiff,coneHalf,range,suspicious){
  /* item 79: só flagra quem está no cone E suspeito */
  if(!suspicious)return 0;
  if(dist>range||Math.abs(angleDiff)>coneHalf)return 0;
  return clamp(1-dist/range,0.15,1);
}
function scHospitalFee(health){ /* item 80 */
  return health>=99?0:150;
}
function scBail(wanted){ /* fiança só limpa ficha baixa */
  if(wanted<=0)return{ok:false,fee:0,why:'ficha já limpa'};
  if(wanted>2)return{ok:false,fee:0,why:'procurado demais pra fiança'};
  return{ok:true,fee:500*wanted,why:''};
}

var SC={t:0,built:false,panes:[],cams:[],shards:[],hazards:[],
  rob:null,robCd:{caixa:0,cofre:0},detect:0,detectCd:0,
  prevCarSpeed:0,prevSirenDist:null,staticT:0,staticZone:'aberto',
  alarmLight:null,alarmLightT:0,cd:{}};
var SC_BANK={x:15,z:-16},SC_HOSP={x:7,z:50},SC_DELEG={x:23,z:50};
var SC_TUNNEL={x:-116,z:-165,r:48};
function scMax(){return typeof SETTINGS!=='undefined'&&SETTINGS.citySoundLife==='max';}
function scOff(){return typeof SETTINGS!=='undefined'&&SETTINGS.citySoundLife==='off';}
function scCd(key,secs){
  if(SC.cd[key]&&SC.t<SC.cd[key])return false;
  SC.cd[key]=SC.t+secs;return true;
}
function scPlay(name,x,z,base,maxD,rate,offset,dur){
  if(typeof avPlay==='function')avPlay(name,x,z,base,maxD,rate,offset,dur);
  else if(typeof playSample==='function')playSample(name,base*0.6,false,0,0,rate||1,dur);
}
function scSign(x,y,z,rot,w,h,text,bg,fg){
  if(typeof canvasTex!=='function')return null;
  var tex=canvasTex(512,128,function(g){
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(7,7,498,114);
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    var size=58;g.font='900 '+size+'px "Arial Narrow", Arial';
    var tw=g.measureText(text).width;
    if(tw>470){size=Math.floor(size*470/tw);g.font='900 '+size+'px "Arial Narrow", Arial';}
    g.fillText(text,256,68);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:tex}));
  m.position.set(x,y,z);m.rotation.y=rot;worldGroup.add(m);
  return m;
}
function scWall(w,h,d,x,y,z,mat){
  var m=box(w,h,d,mat,x,y,z);
  colliders.push({x:x,z:z,hw:w/2,hd:d/2});
  return m;
}
function scPerson(opt,x,z,heading,label,color,type){
  var mesh=makePerson(opt);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;
  scene.add(mesh);
  if(typeof sideLabelSprite==='function'){
    var lab=sideLabelSprite(label,color||'#ffd23e');
    lab.position.y=2.75;mesh.add(lab);
  }
  /* registro central (módulo 28): espera viva, apanha, foge,
     volta pro posto — atendimento não quebra */
  if(typeof npcRegister==='function')npcRegister({
    type:type,mesh:mesh,owner:{x:x,z:z},idleOwned:true,essential:true,
    home:{x:x,z:z,heading:heading}});
  return mesh;
}

/* ============================================================
   ITEMS 78–80 + 77 — banco (norte da praça), hospital e
   delegacia (sul da praça): prédio baixo com interior aberto
   pra entrar, vitrine de vidro que quebra com alarme (77),
   caixa eletrônico + cofre (78), câmeras (79) e gente
   registrada atendendo (80). Lotes livres ao redor da praça
   (o gerador de prédios pula o raio da praça), sem invadir
   avenida nem a fonte/bancos.
   ============================================================ */
function scBuilding(cx,cz,w,d,wallColor,sign,signBg,signFg,faceSouth){
  var gy=groundHeight(cx,cz);
  var wall=new THREE.MeshStandardMaterial({color:wallColor,roughness:0.85});
  var roof=new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:0.85});
  var fz=faceSouth?cz+d/2:cz-d/2; /* frente */
  var bz=faceSouth?cz-d/2:cz+d/2; /* fundo */
  scWall(w,4.6,0.45,cx,gy+2.3,bz,wall);
  scWall(0.45,4.6,d,cx-w/2,gy+2.3,cz,wall);
  scWall(0.45,4.6,d,cx+w/2,gy+2.3,cz,wall);
  /* frente: dois trechos + verga, porta no meio */
  var seg=(w-2.2)/2;
  scWall(seg,4.6,0.45,cx-(1.1+seg/2),gy+2.3,fz,wall);
  scWall(seg,4.6,0.45,cx+(1.1+seg/2),gy+2.3,fz,wall);
  box(2.2,1.5,0.45,wall,cx,gy+3.85,fz);
  var roofMesh=box(w+1,0.4,d+1,roof,cx,gy+4.85,cz);
  roofMesh.castShadow=true;
  box(w-1,0.12,0.5,new THREE.MeshBasicMaterial({color:0xfff2d8}),
    cx,gy+4.3,cz).castShadow=false; /* luz do teto */
  scSign(cx,gy+5.9,fz+(faceSouth?0.35:-0.35),faceSouth?0:Math.PI,
    Math.min(w*0.92,11),1.7,sign,signBg,signFg);
  /* vitrines de vidro nos trechos da frente (item 77) */
  [-1,1].forEach(function(sd){
    var px=cx+sd*(1.1+seg/2);
    var pane=new THREE.Mesh(new THREE.PlaneGeometry(seg-0.7,2.5),
      new THREE.MeshStandardMaterial({color:0x9fd8e8,roughness:0.12,
        metalness:0.4,transparent:true,opacity:0.42,side:THREE.DoubleSide}));
    pane.position.set(px,gy+1.75,fz+(faceSouth?0.26:-0.26));
    if(!faceSouth)pane.rotation.y=Math.PI;
    worldGroup.add(pane);
    SC.panes.push({mesh:pane,x:px,z:fz,broken:false,respawn:0,sign:sign});
  });
  return{gy:gy,fz:fz,bz:bz};
}
function scCamera(x,y,z,baseYaw,sign){
  /* item 79: câmera CCTV girando devagar, cone translúcido */
  var g=new THREE.Group();g.position.set(x,y,z);worldGroup.add(g);
  var body=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,0.55),
    new THREE.MeshStandardMaterial({color:0xe8e8ee,roughness:0.4}));
  g.add(body);
  var lamp=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,8),
    new THREE.MeshBasicMaterial({color:0x33ff66}));
  lamp.position.set(0.14,0.16,0.1);g.add(lamp);
  var cone=new THREE.Mesh(new THREE.ConeGeometry(3.4,15,18,1,true),
    new THREE.MeshBasicMaterial({color:0xffd23e,transparent:true,
      opacity:0.07,depthWrite:false,side:THREE.DoubleSide}));
  cone.rotation.x=-Math.PI/2-0.42;cone.position.set(0,-2.6,6.4);
  g.add(cone);
  SC.cams.push({g:g,lamp:lamp,cone:cone,x:x,z:z,baseYaw:baseYaw,
    phase:rand(0,6.28),sign:sign});
}
function scBuildCity(){
  if(typeof THREE==='undefined'||typeof worldGroup==='undefined')return;
  /* BANCO NEON (frente pra praça, sul) */
  var b=scBuilding(SC_BANK.x,SC_BANK.z,15,9,0xd8e2ee,
    'BANCO NEON','#0d2a5a','#ffd23e',true);
  /* balcão + caixa eletrônico na parede + cofre no fundo */
  box(7,1.15,0.8,new THREE.MeshStandardMaterial({color:0x5a4632,roughness:0.7}),
    SC_BANK.x-2,b.gy+0.58,SC_BANK.z-1.5);
  colliders.push({x:SC_BANK.x-2,z:SC_BANK.z-1.5,hw:3.6,hd:0.55});
  var atm=box(0.9,1.7,0.55,new THREE.MeshStandardMaterial(
    {color:0x2a4d8f,roughness:0.45,metalness:0.4}),
    SC_BANK.x+5.6,b.gy+0.85,b.fz-0.75);
  box(0.62,0.5,0.06,new THREE.MeshBasicMaterial({color:0x7dffb0}),
    SC_BANK.x+5.6,b.gy+1.25,b.fz-0.45).castShadow=false;
  colliders.push({x:SC_BANK.x+5.6,z:b.fz-0.75,hw:0.55,hd:0.4});
  var vault=box(2.2,2.6,0.7,new THREE.MeshStandardMaterial(
    {color:0x3c4656,roughness:0.35,metalness:0.85}),
    SC_BANK.x+4.6,b.gy+1.3,b.bz+0.8);
  var wheel=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.07,8,20),
    new THREE.MeshStandardMaterial({color:0xd8a83e,roughness:0.3,metalness:0.9}));
  wheel.position.set(SC_BANK.x+4.6,b.gy+1.3,b.bz+1.25);worldGroup.add(wheel);
  colliders.push({x:SC_BANK.x+4.6,z:b.bz+0.8,hw:1.2,hd:0.5});
  scCamera(SC_BANK.x-6.8,b.gy+4.1,b.fz-0.5,0.5,'BANCO NEON');
  scCamera(SC_BANK.x+6.8,b.gy+4.1,b.bz+0.6,Math.PI-0.4,'BANCO NEON');
  scPerson({skin:0xc98a5e,top:0x1c3a6e,bottom:0x22222e,hair:0x14100c,
    female:true,hairStyle:'long',shoes:0x222222},
    SC_BANK.x-2,SC_BANK.z-2.6,0,'CAIXA DO BANCO','#ffd23e','caixa-banco');
  scPerson({skin:0x6e4a2e,top:0x2a2a34,bottom:0x1c1c26,hair:0x0e0c0a,
    cap:0x1c3a6e,hairStyle:'fade',shoes:0x111111},
    SC_BANK.x+6.2,SC_BANK.z+2.6,Math.PI,'SEGURANÇA','#9fd8ff','seguranca-banco');
  /* HOSPITAL (frente pra praça, norte) */
  var h=scBuilding(SC_HOSP.x,SC_HOSP.z,12,9,0xeef2f2,
    'HOSPITAL NEON','#0d5a4a','#ffffff',false);
  box(6,1.1,0.8,new THREE.MeshStandardMaterial({color:0xb8c8c8,roughness:0.7}),
    SC_HOSP.x,h.gy+0.55,SC_HOSP.z+1.2);
  colliders.push({x:SC_HOSP.x,z:SC_HOSP.z+1.2,hw:3.1,hd:0.55});
  [-3.6,3.6].forEach(function(off){ /* macas */
    box(2.1,0.55,0.95,new THREE.MeshStandardMaterial({color:0xd8e8f2,roughness:0.8}),
      SC_HOSP.x+off,h.gy+0.6,SC_HOSP.z+3.4);
    colliders.push({x:SC_HOSP.x+off,z:SC_HOSP.z+3.4,hw:1.1,hd:0.55});
  });
  scSign(SC_HOSP.x,h.gy+3.4,h.fz-0.3,Math.PI,2.2,2.2,'+','#c81e2e','#ffffff');
  scPerson({skin:0xe8b48a,top:0xffffff,bottom:0x9fd8c8,hair:0x3a2412,
    female:true,hairStyle:'long',shoes:0xffffff},
    SC_HOSP.x,SC_HOSP.z+2.4,Math.PI,'ENFERMEIRA','#7dffb0','enfermeiro');
  /* DELEGACIA (ao lado do hospital) */
  var d=scBuilding(SC_DELEG.x,SC_DELEG.z,10,9,0xd8d2c2,
    'DELEGACIA','#2a2a3a','#ffd23e',false);
  box(5,1.15,0.8,new THREE.MeshStandardMaterial({color:0x4a3a28,roughness:0.7}),
    SC_DELEG.x,d.gy+0.58,SC_DELEG.z+1.2);
  colliders.push({x:SC_DELEG.x,z:SC_DELEG.z+1.2,hw:2.6,hd:0.55});
  /* cela com grades no fundo */
  for(var gi=0;gi<7;gi++)
    box(0.07,2.6,0.07,new THREE.MeshStandardMaterial(
      {color:0x8a93a8,roughness:0.35,metalness:0.8}),
      SC_DELEG.x-3.6+gi*0.6,d.gy+1.3,SC_DELEG.z+3.6);
  scCamera(SC_DELEG.x-4.3,d.gy+4.1,d.fz+0.5,Math.PI+0.4,'DELEGACIA');
  scPerson({skin:0x8a5a3c,top:0x24304a,bottom:0x1c2440,hair:0x14100c,
    sheriff:true,cap:0x24304a,hairStyle:'fade',shoes:0x222222},
    SC_DELEG.x,SC_DELEG.z+2.4,Math.PI,'DELEGADO','#ffd23e','delegado');
  /* luz de alarme compartilhada (banco/loja) */
  SC.alarmLight=new THREE.PointLight(0xff2233,0,26,1.6);
  SC.alarmLight.position.set(SC_BANK.x,b.gy+4.4,SC_BANK.z);
  scene.add(SC.alarmLight);
  scBuildTunnel();
}

/* ============================================================
   ITEM 74 — portal do túnel da serra na rodovia norte
   (brecha da montanha): pilares fora da pista, viga com placa,
   fileira de luzes. Sem teto fechado pra câmera não prender;
   o que o item pede é o rádio chiando lá dentro.
   ============================================================ */
function scBuildTunnel(){
  var cx=SC_TUNNEL.x,cz=SC_TUNNEL.z;
  /* tangente da rodovia ali: de (-108,-235) pra (-140,-108) */
  var tx=-32,tz=127,tl=Math.sqrt(tx*tx+tz*tz);tx/=tl;tz/=tl;
  var px=-tz,pz=tx; /* perpendicular */
  var concrete=new THREE.MeshStandardMaterial({color:0x8a8f9a,roughness:0.95});
  [-1,1].forEach(function(sd){
    for(var k=-1;k<=1;k++){
      var x=cx+px*9.2*sd+tx*k*17,z=cz+pz*9.2*sd+tz*k*17;
      var gy=groundHeight(x,z);
      box(1.6,8.5,1.6,concrete,x,gy+4.25,z);
      colliders.push({x:x,z:z,hw:0.95,hd:0.95});
    }
  });
  [-17,0,17].forEach(function(off){
    var x=cx+tx*off,z=cz+tz*off,gy=groundHeight(x,z);
    var beam=box(20,1.1,1.4,concrete,x,gy+8.6,z);
    beam.rotation.y=Math.atan2(px,pz)-Math.PI/2;
    for(var li=-3;li<=3;li++){ /* luzes do túnel */
      var lx=x+px*li*2.6,lz=z+pz*li*2.6;
      box(0.7,0.14,0.3,new THREE.MeshBasicMaterial({color:0xffe9b0}),
        lx,gy+7.95,lz).castShadow=false;
    }
  });
  var gy0=groundHeight(cx,cz);
  scSign(cx-tx*18,gy0+6.6,cz-tz*18,Math.atan2(-tx,-tz),
    9,1.6,'TÚNEL DA SERRA','#1c2a3a','#7dffb0');
}

/* ============================================================
   ITEM 72 — eco do tiro: chamado pelo disparo (módulo 13).
   Conta paredes perto e rebate a amostra real do estampido
   com atraso/volume/filtro de distância. Sem som novo.
   ============================================================ */
function scShotEcho(x,z,weapon){
  if(scOff())return;
  var walls=0,nearest=1e9;
  if(typeof colliders!=='undefined'){
    for(var i=0;i<colliders.length;i++){
      var c=colliders[i];
      if(Math.abs(c.x-x)>48||Math.abs(c.z-z)>48)continue;
      var dd=dist2d(x,z,c.x,c.z);
      if(dd<45){walls++;if(dd<nearest)nearest=dd;}
    }
  }
  var taps=scEchoTaps(walls,nearest,weapon);
  taps.forEach(function(tap,ti){
    setTimeout(function(){
      if(typeof playRealSlice==='function')
        playRealSlice('boom',tap.vol,0.92-ti*0.07,0,0.34,
          (ti%2?0.45:-0.45),tap.filter);
    },Math.round(tap.delay*1000));
  });
  /* tiro perto de vitrine quebra o vidro (item 77) */
  scGlassHit(x,z,7,'tiro');
}

/* ============================================================
   ITEM 77 — vidro de loja com alarme: soco/tiro/batida perto
   da vitrine quebra o painel (estilhaços caindo), sino real
   de alarme + rádio da polícia, luz vermelha piscando e
   estrela se teve testemunha. Painel volta depois de 2 min.
   ============================================================ */
function scGlassHit(x,z,radius,cause){
  if(scOff()||!SC.built)return false;
  for(var i=0;i<SC.panes.length;i++){
    var p=SC.panes[i];
    if(p.broken)continue;
    if(dist2d(x,z,p.x,p.z)>radius)continue;
    /* só quebra se o jogador está de frente pro painel */
    var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
    var dx=p.x-P.x,dz=p.z-P.z,dl=Math.max(0.1,Math.sqrt(dx*dx+dz*dz));
    if(cause!=='batida'&&(fx*dx+fz*dz)/dl<0.25)continue;
    p.broken=true;p.respawn=SC.t+120;
    p.mesh.material.opacity=0.10;
    scPlay('glass',p.x,p.z,0.7,55,1,0,1.2);
    for(var s=0;s<14;s++){ /* estilhaços com física simples */
      var shard=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.22,0.02),
        new THREE.MeshStandardMaterial({color:0xbfe8f2,roughness:0.15,
          metalness:0.4,transparent:true,opacity:0.8}));
      shard.position.set(p.x+rand(-1.4,1.4),
        groundHeight(p.x,p.z)+rand(0.8,2.6),p.z+rand(-0.2,0.2));
      scene.add(shard);
      SC.shards.push({mesh:shard,vx:rand(-1.6,1.6),vy:rand(0.5,2),
        vz:rand(-1.6,1.6),rot:rand(-6,6),life:2.6,
        floor:groundHeight(p.x,p.z)+0.05});
    }
    var witnessed=(typeof crimeWitness==='function')
      ?crimeWitness(P.x,P.z,26,'vidro'):false;
    var al=scGlassAlarm(witnessed);
    if(al.wanted>0&&typeof addWanted==='function'){
      P.crimeCd=0;addWanted(al.wanted,'Você quebrou a vitrine!');
    }
    SC.alarmLightT=al.alarmSecs;
    if(SC.alarmLight)SC.alarmLight.position.set(p.x,
      groundHeight(p.x,p.z)+4.2,p.z);
    scPlay('bells',p.x,p.z,0.55,70,1.15,0,2.4);
    setTimeout(function(){scPlay('policeradio',p.x,p.z,0.4,60,1,0,1.4);},700);
    if(typeof toast==='function')
      toast('🚨 ALARME DA LOJA','A vitrine do '+p.sign.toLowerCase()+
        ' quebrou — o alarme chamou a polícia!',3600);
    return true;
  }
  return false;
}

/* ============================================================
   ITEM 76 — alarme na batida: queda brusca de velocidade do
   carro do jogador perto de carro parado dispara o alarme
   DAQUELE carro (sirene eletrônica já autorizada, nunca a
   buzina) + pisca-alerta visual nele por alguns segundos.
   ============================================================ */
function scCrashAlarmUpdate(dt){
  if(!P.inCar){SC.prevCarSpeed=0;return;}
  var speed=Math.abs(P.inCar.speed||0);
  var drop=SC.prevCarSpeed-speed;
  SC.prevCarSpeed=speed;
  if(scOff()||drop<=5.5||typeof cars==='undefined')return;
  var best=null,bd=1e9;
  cars.forEach(function(c){
    if(c===P.inCar||c.mode!=='parked')return;
    var dd=dist2d(P.x,P.z,c.x,c.z);
    if(dd<bd){bd=dd;best=c;}
  });
  if(best&&scAlarmOnCrash(drop,bd)&&scCd('crashAlarm',6)){
    if(typeof carAlarm==='function')carAlarm(best);
    /* pisca-alerta: dois pontinhos âmbar piscando no carro */
    if(!best._hazard){
      var gy=groundHeight(best.x,best.z);
      var mk=function(off){
        var m=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,8),
          new THREE.MeshBasicMaterial({color:0xffb020}));
        m.position.set(best.x+off,gy+0.85,best.z);
        scene.add(m);return m;
      };
      best._hazard=[mk(-0.8),mk(0.8)];
    }
    SC.hazards.push({car:best,until:SC.t+7});
    scGlassHit(P.x,P.z,4.5,'batida');
  }
}

/* ============================================================
   ITEM 74 — estática do rádio: no túnel o sinal some (volume
   despenca e chiado de rádio real entra em rajadas), sob
   ponte e no cânion de prédios chia menos. Fora, limpo.
   ============================================================ */
function scRadioZone(){
  if(dist2d(P.x,P.z,SC_TUNNEL.x,SC_TUNNEL.z)<SC_TUNNEL.r)return'tunel';
  if(typeof BRIDGES!=='undefined'){
    for(var i=0;i<BRIDGES.length;i++){
      var br=BRIDGES[i];
      var mx=(br.a[0]+br.b[0])/2,mz=(br.a[1]+br.b[1])/2;
      if(dist2d(P.x,P.z,mx,mz)<16)return'ponte';
    }
  }
  if(dist2d(P.x,P.z,-5,8)<72)return'canion';
  return'aberto';
}
function scRadioUpdate(dt){
  if(scOff())return;
  SC.staticZone=(P.inCar&&typeof radioOn!=='undefined'&&radioOn)
    ?scRadioZone():'aberto';
  var level=scStaticLevel(SC.staticZone);
  if(level<=0)return;
  /* volume do rádio despenca com a estática (flutter) */
  if(typeof loopNodes!=='undefined'&&loopNodes.radio&&loopNodes.radio.gain){
    var flutter=0.34*(1-level*0.82)*(0.75+0.25*Math.sin(SC.t*23));
    loopNodes.radio.gain.gain.value=Math.max(0.015,flutter);
  }
  SC.staticT-=dt;
  if(SC.staticT<=0){
    SC.staticT=rand(0.35,1.1)/(0.4+level);
    if(typeof playRealSlice==='function')
      playRealSlice('policeradio',0.10+level*0.16,rand(1.3,1.9),
        rand(0,1.5),0.22,rand(-0.4,0.4),3200);
  }
  if(SC.staticZone==='tunel'&&scCd('tunnelToast',90)&&typeof toast==='function')
    toast('📻 SINAL FRACO','O rádio chia no túnel da serra…',2600);
}

/* ============================================================
   ITEM 73 — Doppler da sirene da polícia: o módulo 10 chama
   com a distância da viatura mais perto; devolve o tom.
   ============================================================ */
function scSirenRate(nearest,dt){
  if(SC.prevSirenDist===null||dt<=0){SC.prevSirenDist=nearest;return 1;}
  var relVel=(SC.prevSirenDist-nearest)/dt; /* >0 chegando */
  SC.prevSirenDist=nearest;
  return scOff()?1:scDopplerRate(relVel);
}

/* ============================================================
   ITEMS 78–80 — interações (prompt único do módulo 26):
   assaltar caixa/cofre canalizando, curar no hospital,
   fiança na delegacia. Câmeras (79) vigiam o banco.
   ============================================================ */
function scStartRobbery(kind,x,z){
  var spec=scRobbery(kind);
  if(SC.t<SC.robCd[kind]){
    toast('🏦 '+(kind==='cofre'?'COFRE':'CAIXA'),
      'Já foi limpo — volta mais tarde, sócio',2600);return;
  }
  if(!(typeof SIDE!=='undefined'&&SIDE.weapon)){
    toast('🏦 SEM ARMA','Ninguém entrega grana pra mão vazia — pega uma arma (Q)',3000);
    return;
  }
  SC.rob={kind:kind,x:x,z:z,t:0,need:spec.channel};
  toast('💰 ASSALTO','Fica perto '+(kind==='cofre'?'do cofre':'do caixa')+
    ' por '+spec.channel+'s — a câmera tá olhando!',3200);
  scPlay('bells',x,z,0.4,60,1.2,0,1.6);
}
function scRobberyUpdate(dt){
  if(!SC.rob)return;
  var rob=SC.rob,spec=scRobbery(rob.kind);
  if(P.dead||P.inCar||dist2d(P.x,P.z,rob.x,rob.z)>4.2){
    SC.rob=null;
    if(typeof toast==='function')
      toast('💰 ASSALTO FALHOU','Você saiu de perto — a grana ficou',2600);
    return;
  }
  rob.t+=dt;
  if(rob.t>=rob.need){
    var loot=Math.round(rand(spec.lootMin,spec.lootMax));
    SC.rob=null;SC.robCd[rob.kind]=SC.t+spec.cooldown;
    addMoney(loot);
    P.crimeCd=0;addWanted(spec.wanted,'Assalto a banco em Neon Bay!');
    SC.alarmLightT=10;
    if(SC.alarmLight)SC.alarmLight.position.set(SC_BANK.x,
      groundHeight(SC_BANK.x,SC_BANK.z)+4.4,SC_BANK.z);
    scPlay('cashregister',rob.x,rob.z,0.6,50,1,0,1.4);
    scPlay('coins',rob.x,rob.z,0.5,50,1,0,1);
    scPlay('policeradio',rob.x,rob.z,0.45,70,1,0,1.6);
    toast('💰 +$'+loot.toLocaleString('pt-BR'),
      (rob.kind==='cofre'?'Cofre aberto!':'Caixa limpo!')+
      ' Alarme tocando — corre, sócio!',4200);
  }
}
function scCamerasUpdate(dt){
  var suspicious=!!SC.rob||P.wanted>0;
  var seen=0;
  SC.cams.forEach(function(cam){
    var yaw=cam.baseYaw+Math.sin(SC.t*0.45+cam.phase)*0.85;
    cam.g.rotation.y=yaw;
    var dx=P.x-cam.x,dz=P.z-cam.z;
    var dist=Math.sqrt(dx*dx+dz*dz);
    var ang=Math.atan2(dx,dz);
    var diff=Math.atan2(Math.sin(ang-yaw),Math.cos(ang-yaw));
    var k=scCamDetect(dist,diff,0.62,17,suspicious&&P.started&&!P.dead);
    if(k>seen)seen=k;
    var hot=k>0;
    cam.lamp.material.color.setHex(hot?0xff2233:0x33ff66);
    cam.cone.material.color.setHex(hot?0xff4455:0xffd23e);
    cam.cone.material.opacity=hot?0.16:0.07;
  });
  if(seen>0&&SC.t>SC.detectCd){
    SC.detect+=dt*seen*(scMax()?1.5:1);
    if(SC.detect>1.6){
      SC.detect=0;SC.detectCd=SC.t+25;
      P.crimeCd=0;addWanted(1,'A câmera do banco te flagrou!');
      scPlay('bells',SC_BANK.x,SC_BANK.z,0.5,70,1.15,0,2);
      toast('📹 FLAGRADO','A câmera de segurança te pegou — polícia a caminho!',3600);
    }
  }else SC.detect=Math.max(0,SC.detect-dt*0.7);
}
function scPrompts(){
  if(scOff()||typeof CV==='undefined'||!P.started||P.dead||P.inCar)return;
  function offer(txt,fn,dist){
    if(!CV.prompt||dist<CV.prompt.dist)
      CV.prompt={txt:txt,fn:fn,dist:dist};
  }
  var dAtm=dist2d(P.x,P.z,SC_BANK.x+5.6,SC_BANK.z+3.75);
  if(dAtm<3.6)offer('🏦 <b>E</b> — Assaltar o caixa eletrônico',
    function(){scStartRobbery('caixa',SC_BANK.x+5.6,SC_BANK.z+3.75);},dAtm);
  var dVault=dist2d(P.x,P.z,SC_BANK.x+4.6,SC_BANK.z-3.2);
  if(dVault<3.8)offer('🏦 <b>E</b> — Arrombar o cofre do banco',
    function(){scStartRobbery('cofre',SC_BANK.x+4.6,SC_BANK.z-3.2);},dVault);
  var dHosp=dist2d(P.x,P.z,SC_HOSP.x,SC_HOSP.z-1);
  if(dHosp<4.4){
    var fee=scHospitalFee(P.health);
    offer(fee>0?'🏥 <b>E</b> — Tratar no hospital ($'+fee+', vida cheia)'
      :'🏥 <b>E</b> — Hospital (você tá inteiro, sócio)',function(){
      if(fee<=0){toast('🏥 HOSPITAL','“Você tá inteiro, sócio. Volta machucado.”',2600);return;}
      if(P.money<fee){toast('SEM GRANA','Tratamento custa $'+fee,2200);return;}
      addMoney(-fee);P.health=100;P.armor=Math.max(P.armor,50);
      if(typeof updatePlayerHud==='function')updatePlayerHud();
      scPlay('cashregister',SC_HOSP.x,SC_HOSP.z,0.45,40,1,0,1.2);
      toast('🏥 TRATADO','Vida cheia e colete remendado. Se cuida!',3200);
    },dHosp);
  }
  var dDeleg=dist2d(P.x,P.z,SC_DELEG.x,SC_DELEG.z-1);
  if(dDeleg<4.4){
    var bail=scBail(P.wanted);
    offer(bail.ok?'🚔 <b>E</b> — Pagar fiança ($'+bail.fee+', ficha limpa)'
      :'🚔 <b>E</b> — Falar com o delegado',function(){
      if(!bail.ok){
        toast('🚔 DELEGADO','“'+(P.wanted>2
          ?'Com esse tanto de estrela não tem fiança, sócio.'
          :'Ficha limpa. Não arruma confusão.')+'”',3200);return;
      }
      if(P.money<bail.fee){toast('SEM GRANA','Fiança custa $'+bail.fee,2200);return;}
      addMoney(-bail.fee);P.wanted=0;
      if(typeof clearPolice==='function')clearPolice();
      if(typeof updatePlayerHud==='function')updatePlayerHud();
      scPlay('cashregister',SC_DELEG.x,SC_DELEG.z,0.45,40,1,0,1.2);
      toast('🚔 FIANÇA PAGA','Ficha limpa — o delegado te soltou',3200);
    },dDeleg);
  }
  /* redesenha o prompt se o nosso ganhou a vez */
  if(CV.prompt&&typeof cvPromptEl==='function'){
    var el=cvPromptEl();
    el.innerHTML=(typeof IS_TOUCH!=='undefined'&&IS_TOUCH)
      ?CV.prompt.txt.replace('<b>E</b>','<b>Toque aqui</b>'):CV.prompt.txt;
    el.style.display='block';
  }
}

/* ---------- update principal do módulo 30 ---------- */
function updateSomECidade(dt,time){
  if(typeof P==='undefined')return;
  SC.t+=dt;
  if(!SC.built){SC.built=true;scBuildCity();}
  if(scOff())return;
  scCrashAlarmUpdate(dt);
  scRadioUpdate(dt);
  scRobberyUpdate(dt);
  scCamerasUpdate(dt);
  scPrompts();
  /* estilhaços caindo e pousando (item 77) */
  for(var i=SC.shards.length-1;i>=0;i--){
    var s=SC.shards[i];
    s.vy-=9.8*dt;s.life-=dt;
    s.mesh.position.x+=s.vx*dt;
    s.mesh.position.y+=s.vy*dt;
    s.mesh.position.z+=s.vz*dt;
    s.mesh.rotation.x+=s.rot*dt;s.mesh.rotation.z+=s.rot*0.7*dt;
    if(s.mesh.position.y<s.floor){
      s.mesh.position.y=s.floor;s.vy=0;s.vx*=0.6;s.vz*=0.6;s.rot=0;
    }
    if(s.life<=0){scene.remove(s.mesh);SC.shards.splice(i,1);}
  }
  /* painéis voltam depois do conserto (item 77) */
  SC.panes.forEach(function(p){
    if(p.broken&&SC.t>p.respawn){
      p.broken=false;p.mesh.material.opacity=0.42;
    }
  });
  /* pisca-alerta do carro batido (item 76) */
  for(var hi=SC.hazards.length-1;hi>=0;hi--){
    var hz=SC.hazards[hi];
    var on=Math.floor(SC.t*2.4)%2===0;
    if(hz.car._hazard)hz.car._hazard.forEach(function(m){m.visible=on;});
    if(SC.t>hz.until){
      if(hz.car._hazard)hz.car._hazard.forEach(function(m){m.visible=false;});
      SC.hazards.splice(hi,1);
    }
  }
  /* luz vermelha do alarme (itens 77–79) */
  if(SC.alarmLight){
    if(SC.alarmLightT>0){
      SC.alarmLightT-=dt;
      SC.alarmLight.intensity=(Math.floor(SC.t*3)%2===0)?2.4:0.15;
    }else SC.alarmLight.intensity=0;
  }
}
