/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 31
   Rodada do diretor de 2026-12-29 (itens 81–90 da lista):
     ITEM 81 — oficina com mecânico animado (soldando, carro
               no elevador subindo e descendo)
     ITEM 82 — lava-jato (escovas girando, jato de água, lava
               a lama do carro de verdade)
     ITEM 83 — posto com frentista andando e preço vivo na
               placa (abastece o tanque pagando por litro)
     ITEM 84 — drive-thru (cardápio, janela, lanche sem sair
               do carro)
     ITEM 85 — cinema com filme passando na tela (sessão,
               ingresso, plateia)
     ITEM 86 — boate com música abafada do lado de fora e
               clara lá dentro (amostra real de rádio, filtro)
     ITEM 87 — estádio com torcida pulando e bandeira
     ITEM 88 — aeroporto com avião decolando e pousando
     ITEM 89 — porto com guindaste levantando container
     ITEM 90 — vila com beco e escadaria (morador no beco)
   Carregado pelo index.html depois do 30 (escopo global).
   Parte da base CORRIGIDA de 26/12 + itens 61–80: ciclista e
   registro de NPCs intactos; gente nova entra REGISTRADA no
   catálogo central (módulo 28), com animação própria de
   trabalho/espera e soco com reação — nada de estátua.
   Nenhum som sintetizado novo: só amostras reais que já
   existem (metalclang, watertap, splashjump, cashregister,
   coins, radio, city, bells, engine). Música da boate é a
   gravação real do rádio com filtro passa-baixa: fora da
   boate o filtro fecha (abafado), dentro abre (claro).
   Pesquisa antes: no GTA a oficina conserta/customiza, o
   lava-jato só limpa (não conserta), cinema/boate/estádio/
   aeroporto/porto são lugares vivos com gente e função.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function lvHeadingFor(dx,dz){return Math.atan2(dx,dz);}
function lvMechanicPhase(t){ /* item 81: solda, confere, solda */
  var c=t%9;
  return c<5?'soldando':(c<7?'conferindo':'apertando');
}
function lvLiftHeight(t){ /* elevador sobe, segura, desce */
  var c=(t%16)/16;
  if(c<0.3)return c/0.3;
  if(c<0.65)return 1;
  if(c<0.9)return 1-(c-0.65)/0.25;
  return 0;
}
function lvWashPrice(mud){return mud>0.05?50:25;} /* item 82 */
function lvWashResult(mud){return Math.max(0,mud-1);} /* sai limpo */
function lvFuelPrice(t){ /* item 83: preço vivo, muda devagar */
  return Math.round((5.89+Math.sin(t/240)*0.42)*100)/100;
}
function lvFuelCost(liters,price){return Math.round(liters*price);}
function lvFuelLiters(fuel){return Math.max(0,Math.round((100-fuel)*0.6));}
function lvDriveMenu(){ /* item 84 */
  return[{name:'Combo Neon',price:35,heal:45},
         {name:'Milkshake da Baía',price:18,heal:20}];
}
function lvCinemaSession(t){ /* item 85: filme em cartaz */
  var films=['NEON BAY: A FUGA','O ÚLTIMO FAROL','CIDADE SEM LEI'];
  var idx=Math.floor(t/300)%films.length;
  return{film:films[idx],price:40,startsIn:300-(t%300)};
}
function lvClubFilter(inside,dist){ /* item 86: fora abafa */
  if(inside)return 9000;
  return Math.round(clamp(5200-dist*95,420,5200));
}
function lvClubVolume(inside,dist){
  if(inside)return 0.30;
  return clamp(0.26-dist*0.004,0,0.26);
}
function lvCrowdExcitement(t,goalAgo){ /* item 87 */
  var base=0.45+0.25*Math.sin(t*0.7);
  if(goalAgo!==null&&goalAgo!==undefined&&goalAgo<8)
    base+=1-goalAgo/8;
  return clamp(base,0,1.6);
}
function lvPlanePhase(t){ /* item 88: ciclo de voo de 70 s */
  var c=t%70;
  if(c<10)return{phase:'taxiando',k:c/10};
  if(c<22)return{phase:'decolando',k:(c-10)/12};
  if(c<42)return{phase:'voando',k:(c-22)/20};
  if(c<56)return{phase:'pousando',k:(c-42)/14};
  return{phase:'no-patio',k:(c-56)/14};
}
function lvCraneCycle(t){ /* item 89: gira, desce, levanta, gira */
  var c=(t%24)/24;
  return{yaw:Math.sin(c*Math.PI*2)*0.85,
    lift:0.5+0.5*Math.sin(c*Math.PI*4-Math.PI/2),
    carrying:Math.sin(c*Math.PI*4)>0};
}
function lvAlleySteps(){return 9;} /* item 90: degraus da escadaria */

var LV={t:0,built:false,workers:[],fans:[],dancers:[],spray:[],
  sparks:[],flags:[],plane:null,crane:null,filmScreen:null,
  priceSign:null,lastPrice:0,clubBeat:0,goalAt:-99,cd:{},
  washBrushes:[],liftCar:null,filmT:0};
var LV_OFICINA={x:212,z:-52},LV_LAVA={x:232,z:-66},
  LV_POSTO={x:-185,z:-73},LV_DRIVE={x:42,z:-12},
  LV_CINEMA={x:48,z:17},LV_BOATE={x:-17,z:17},
  LV_ESTADIO={x:760,z:-905},LV_AERO={x:150,z:-430},
  LV_PORTO={x:495,z:-1675},LV_VILA={x:-798,z:-722};
function lvMax(){return typeof SETTINGS!=='undefined'&&SETTINGS.placesLife==='max';}
function lvOff(){return typeof SETTINGS!=='undefined'&&SETTINGS.placesLife==='off';}
function lvCd(key,secs){
  if(LV.cd[key]&&LV.t<LV.cd[key])return false;
  LV.cd[key]=LV.t+secs;return true;
}
function lvPlay(name,x,z,base,maxD,rate,offset,dur){
  if(typeof avPlay==='function')avPlay(name,x,z,base,maxD,rate,offset,dur);
  else if(typeof playSample==='function')playSample(name,base*0.6,false,0,0,rate||1,dur);
}
function lvSign(x,y,z,rot,w,h,text,bg,fg){
  if(typeof canvasTex!=='function')return null;
  var tex=canvasTex(512,128,function(g){
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(7,7,498,114);
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    var size=56;g.font='900 '+size+'px "Arial Narrow", Arial';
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
function lvWall(w,h,d,x,y,z,mat){
  var m=box(w,h,d,mat,x,y,z);
  colliders.push({x:x,z:z,hw:w/2,hd:d/2});
  return m;
}
function lvPerson(opt,x,z,heading,label,color,type,anim){
  var mesh=makePerson(opt);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;
  scene.add(mesh);
  if(typeof sideLabelSprite==='function'){
    var lab=sideLabelSprite(label,color||'#ffd23e');
    lab.position.y=2.75;mesh.add(lab);
  }
  /* registro central (módulo 28): apanha, foge, volta ao posto.
     idleOwned=false porque quem anima o trabalho somos nós;
     o registro cuida de queda/fuga/volta sem quebrar a função. */
  var ent=null;
  if(typeof npcRegister==='function')ent=npcRegister({
    type:type,mesh:mesh,owner:{x:x,z:z},idleOwned:false,
    essential:true,home:{x:x,z:z,heading:heading}});
  var w={mesh:mesh,ent:ent,x:x,z:z,heading:heading,anim:anim||'espera',
    phase:rand(0,6.28)};
  LV.workers.push(w);
  return w;
}
function lvNear(x,z,r){return dist2d(P.x,P.z,x,z)<(r||240);}

/* prédio baixo com interior aberto (cinema/boate/drive-thru) */
function lvBuilding(cx,cz,w,d,wallColor,sign,signBg,signFg,doorSide){
  var gy=groundHeight(cx,cz);
  var wall=new THREE.MeshStandardMaterial({color:wallColor,roughness:0.85});
  var roof=new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:0.85});
  /* doorSide: 'oeste' porta em x=cx-w/2, 'leste' em x=cx+w/2,
     'sul' em z=cz+d/2 */
  if(doorSide!=='sul')lvWall(w,4.8,0.45,cx,gy+2.4,cz-d/2,wall);
  lvWall(w,4.8,0.45,cx,gy+2.4,cz+d/2,wall);
  if(doorSide==='oeste'){
    lvWall(0.45,4.8,d,cx+w/2,gy+2.4,cz,wall);
    var seg=(d-2.4)/2;
    lvWall(0.45,4.8,seg,cx-w/2,gy+2.4,cz-(1.2+seg/2),wall);
    lvWall(0.45,4.8,seg,cx-w/2,gy+2.4,cz+(1.2+seg/2),wall);
    box(0.45,1.6,2.4,wall,cx-w/2,gy+4.0,cz);
  }else if(doorSide==='leste'){
    lvWall(0.45,4.8,d,cx-w/2,gy+2.4,cz,wall);
    var seg2=(d-2.4)/2;
    lvWall(0.45,4.8,seg2,cx+w/2,gy+2.4,cz-(1.2+seg2/2),wall);
    lvWall(0.45,4.8,seg2,cx+w/2,gy+2.4,cz+(1.2+seg2/2),wall);
    box(0.45,1.6,2.4,wall,cx+w/2,gy+4.0,cz);
  }else{
    lvWall(0.45,4.8,d,cx-w/2,gy+2.4,cz,wall);
    lvWall(0.45,4.8,d,cx+w/2,gy+2.4,cz,wall);
    var seg3=(w-2.4)/2;
    lvWall(seg3,4.8,0.45,cx-(1.2+seg3/2),gy+2.4,cz-d/2,wall);
    lvWall(seg3,4.8,0.45,cx+(1.2+seg3/2),gy+2.4,cz-d/2,wall);
    box(2.4,1.6,0.45,wall,cx,gy+4.0,cz-d/2);
  }
  box(w+1,0.4,d+1,roof,cx,gy+5.0,cz).castShadow=true;
  var sx=doorSide==='oeste'?cx-w/2-0.35:(doorSide==='leste'?cx+w/2+0.35:cx);
  var sz=doorSide==='sul'?cz-d/2-0.35:cz;
  var rot=doorSide==='oeste'?-Math.PI/2:(doorSide==='leste'?Math.PI/2:Math.PI);
  lvSign(sx,gy+6.1,sz,rot,Math.min(w*0.95,12),1.8,sign,signBg,signFg);
  return{gy:gy};
}

/* ============================================================
   ITEM 81 — oficina com mecânico animado: na Garagem do Júlio
   (elevador que já existia) um carro sobe/desce no elevador e
   o mecânico solda com faísca, confere e aperta — registrado.
   ITEM 82 — lava-jato ao lado: arco, escovas girando e jato;
   lavar tira a lama do carro (item 56), não conserta dano.
   ============================================================ */
function lvBuildOficinaELava(){
  var gx=LV_OFICINA.x,gz=LV_OFICINA.z,gy=groundHeight(gx,gz);
  /* carro no elevador (sobe e desce com o ciclo) */
  var carG=new THREE.Group();carG.position.set(gx,gy+0.55,gz+2.6);
  worldGroup.add(carG);
  box(1.8,0.55,4.2,new THREE.MeshStandardMaterial(
    {color:0x2a6ad8,roughness:0.35,metalness:0.5}),0,0.45,0,carG);
  box(1.6,0.5,2.0,new THREE.MeshStandardMaterial(
    {color:0x18222e,roughness:0.2,metalness:0.4}),0,0.95,-0.2,carG);
  [[-0.85,1.35],[0.85,1.35],[-0.85,-1.35],[0.85,-1.35]].forEach(function(p){
    var wh=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,0.24,14),
      new THREE.MeshStandardMaterial({color:0x141418,roughness:0.95}));
    wh.rotation.z=Math.PI/2;wh.position.set(p[0],0.34,p[1]);carG.add(wh);
  });
  LV.liftCar={g:carG,baseY:gy+0.55};
  lvPerson({skin:0x6e4a2e,top:0x24507a,bottom:0x2a2a34,hair:0x14100c,
    cap:0xd8342c,hairStyle:'fade',shoes:0x222222},
    gx+2.9,gz+2.6,-Math.PI/2,'MECÂNICO','#7dd8ff','mecanico','solda');
  /* LAVA-JATO NEON */
  var lx=LV_LAVA.x,lz=LV_LAVA.z,ly=groundHeight(lx,lz);
  box(9,0.14,12,new THREE.MeshStandardMaterial({color:0xb8ccd8,roughness:0.85}),
    lx,ly+0.07,lz).castShadow=false;
  var frame=new THREE.MeshStandardMaterial({color:0x1c7ab8,roughness:0.5,metalness:0.4});
  [-4,4].forEach(function(off){
    box(0.5,4.4,0.5,frame,lx+off,ly+2.2,lz-4);
    box(0.5,4.4,0.5,frame,lx+off,ly+2.2,lz+4);
    colliders.push({x:lx+off,z:lz-4,hw:0.4,hd:0.4});
    colliders.push({x:lx+off,z:lz+4,hw:0.4,hd:0.4});
  });
  box(9,0.6,9,new THREE.MeshStandardMaterial({color:0x2a9ad8,roughness:0.6}),
    lx,ly+4.6,lz);
  lvSign(lx,ly+5.9,lz-4.6,Math.PI,9,1.7,'LAVA-JATO NEON','#0d3a5a','#7dd8ff');
  /* escovas cilíndricas que giram (tiras azuis) */
  [-2.6,2.6].forEach(function(off){
    var brush=new THREE.Group();brush.position.set(lx+off,ly+1.7,lz);
    worldGroup.add(brush);
    for(var i=0;i<8;i++){
      var strip=box(0.16,3.2,0.5,new THREE.MeshStandardMaterial(
        {color:i%2?0x2a9ad8:0x7dd8ff,roughness:0.9}),
        Math.sin(i/8*6.28)*0.55,0,Math.cos(i/8*6.28)*0.55,brush);
      strip.rotation.y=i/8*6.28;
    }
    LV.washBrushes.push(brush);
  });
  lvPerson({skin:0xc98a5e,top:0x2a9ad8,bottom:0x1c2a3a,hair:0x241408,
    hairStyle:'fade',shoes:0xffffff},
    lx+5.6,lz+3,Math.PI,'LAVADOR','#7dd8ff','lavador','mangueira');
}

/* ============================================================
   ITEM 83 — posto com frentista e preço vivo: placa de preço
   que muda devagar, frentista andando da bomba ao quiosque e
   abastecimento de verdade (tanque do carro, paga por litro).
   O frentista do item 44 continua no quiosque.
   ============================================================ */
function lvBuildPosto(){
  var px=LV_POSTO.x,pz=LV_POSTO.z,py=groundHeight(px,pz);
  /* totem de preço na entrada do posto */
  box(0.35,5.4,0.35,new THREE.MeshStandardMaterial(
    {color:0x8a93a8,roughness:0.5,metalness:0.6}),-166,py+2.7,-62);
  colliders.push({x:-166,z:-62,hw:0.4,hd:0.4});
  LV.priceSign={x:-166,y:py+5.6,z:-62,mesh:null};
  lvRefreshPriceSign(true);
  lvPerson({skin:0x8a5a3c,top:0xff2e88,bottom:0x1c2440,hair:0x14100c,
    cap:0xffffff,hairStyle:'fade',shoes:0xffffff},
    -180,-68,Math.PI/2,'FRENTISTA','#ff8ac2','frentista','bomba');
}
function lvRefreshPriceSign(force){
  var price=lvFuelPrice(LV.t);
  if(!force&&Math.abs(price-LV.lastPrice)<0.01)return;
  LV.lastPrice=price;
  if(LV.priceSign&&LV.priceSign.mesh)worldGroup.remove(LV.priceSign.mesh);
  if(!LV.priceSign)return;
  LV.priceSign.mesh=lvSign(LV.priceSign.x,LV.priceSign.y,LV.priceSign.z,
    Math.PI/2,5.2,1.9,'GASOLINA $'+price.toFixed(2).replace('.',','),
    '#3a0d24','#ff8ac2');
}

/* ============================================================
   ITEM 84 — drive-thru: prédio com janela, cardápio e pista
   ao lado; pede de dentro do carro (E) e cura sem descer.
   ITEM 85 — cinema: tela com filme animado, cadeiras, bilheteiro.
   ITEM 86 — boate: pista, DJ, dançarinos, luzes; música real
   abafada fora, clara dentro.
   ============================================================ */
function lvBuildDriveCinemaBoate(){
  /* DRIVE-THRU (nordeste da praça, janela pro oeste) */
  var d=lvBuilding(LV_DRIVE.x,LV_DRIVE.z,11,9,0xf2e2c8,
    'DRIVE-THRU NEON','#7a2a0d','#ffd23e','oeste');
  box(3.2,1.1,0.7,new THREE.MeshStandardMaterial({color:0x8a4a26,roughness:0.7}),
    LV_DRIVE.x-4.2,d.gy+0.55,LV_DRIVE.z);
  colliders.push({x:LV_DRIVE.x-4.2,z:LV_DRIVE.z,hw:1.7,hd:0.5});
  lvSign(LV_DRIVE.x-5.9,d.gy+3.1,LV_DRIVE.z-2.8,-Math.PI/2,4.4,1.5,
    'COMBO $35 · SHAKE $18','#2a1c0d','#ffd23e');
  /* pista do drive-thru marcada no chão */
  box(4.6,0.1,16,new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:0.95}),
    LV_DRIVE.x-9.5,d.gy+0.06,LV_DRIVE.z).castShadow=false;
  lvPerson({skin:0xe8b48a,top:0xd86a1c,bottom:0x2a2a34,hair:0x3a2412,
    female:true,hairStyle:'long',shoes:0xffffff},
    LV_DRIVE.x-3.4,LV_DRIVE.z,Math.PI,'DRIVE-THRU','#ffd23e',
    'atendente-drive','janela');
  /* CINEMA NEON (leste da praça, porta pro oeste) */
  var c=lvBuilding(LV_CINEMA.x,LV_CINEMA.z,13,11,0x2a2a4a,
    'CINEMA NEON','#1c0d3a','#ff8ac2','oeste');
  /* tela do filme na parede leste (animada no tick) */
  var screen=new THREE.Mesh(new THREE.PlaneGeometry(8.6,3.6),
    new THREE.MeshBasicMaterial({color:0x9fd8ff}));
  screen.position.set(LV_CINEMA.x+6.1,c.gy+2.7,LV_CINEMA.z);
  screen.rotation.y=-Math.PI/2;worldGroup.add(screen);
  LV.filmScreen={mesh:screen,gy:c.gy};
  /* fileiras de cadeiras viradas pra tela (+x) */
  for(var r=0;r<3;r++)for(var s=0;s<5;s++){
    var ch=box(0.62,0.85,0.62,new THREE.MeshStandardMaterial(
      {color:0x8a1c3a,roughness:0.9}),
      LV_CINEMA.x-2.5+r*2.2,c.gy+0.45,LV_CINEMA.z-3.2+s*1.6);
    ch.castShadow=false;
  }
  lvPerson({skin:0xc98a5e,top:0x5a2a8a,bottom:0x22222e,hair:0x14100c,
    female:true,hairStyle:'long',shoes:0x222222},
    LV_CINEMA.x-5.2,LV_CINEMA.z+3.4,-Math.PI/2,'BILHETERIA','#ff8ac2',
    'bilheteiro','bilheteria');
  /* BOATE NEON (oeste da praça, porta pro leste) */
  var b=lvBuilding(LV_BOATE.x,LV_BOATE.z,12,11,0x241430,
    'BOATE NEON','#2a0d3a','#2effc4','leste');
  /* pista de dança com quadrados coloridos */
  for(var qx=0;qx<4;qx++)for(var qz=0;qz<4;qz++){
    var tile=box(1.5,0.08,1.5,new THREE.MeshBasicMaterial(
      {color:[0xff2e88,0x22d3ee,0xffd23e,0x2effc4][(qx+qz)%4]}),
      LV_BOATE.x-2.4+qx*1.6,b.gy+0.08,LV_BOATE.z-2.4+qz*1.6);
    tile.castShadow=false;
  }
  box(3.4,1.15,0.9,new THREE.MeshStandardMaterial({color:0x1c1c26,roughness:0.6}),
    LV_BOATE.x-4.6,b.gy+0.58,LV_BOATE.z);
  colliders.push({x:LV_BOATE.x-4.6,z:LV_BOATE.z,hw:1.8,hd:0.55});
  lvPerson({skin:0x6e4a2e,top:0x111118,bottom:0x1c1c26,hair:0x0e0c0a,
    shades:true,hairStyle:'fade',shoes:0xffffff},
    LV_BOATE.x-4.6,LV_BOATE.z-1.6,Math.PI/2,'DJ NEON','#2effc4','dj','dj');
  lvPerson({skin:0x8a5a3c,top:0x22222e,bottom:0x14141c,hair:0x14100c,
    cap:0x111118,hairStyle:'fade',shoes:0x111111},
    LV_BOATE.x+7.2,LV_BOATE.z+2.2,Math.PI/2,'SEGURANÇA','#9fd8ff',
    'seguranca-boate','porta');
  var nDancers=lvMax()?6:4;
  for(var di=0;di<nDancers;di++){
    var dw=lvPerson({skin:[0xc98a5e,0x8a5a3c,0xe8b48a][di%3],
      top:[0xff2e88,0x22d3ee,0xffd23e,0x2effc4][di%4],
      bottom:0x22222e,hair:0x241408,female:di%2===0,
      hairStyle:di%2?'fade':'long',shoes:0xffffff},
      LV_BOATE.x-1.8+(di%3)*1.9,LV_BOATE.z-1.8+Math.floor(di/3)*2.6,
      rand(0,6.28),'','#ffffff','dancarino','danca');
    LV.dancers.push(dw);
  }
}

/* ============================================================
   ITEM 87 — estádio com torcida (sul de Vista Alta): arqui-
   bancada, campo, torcedores pulando com bandeira, gol de
   vez em quando e a torcida explode.
   ITEM 88 — aeroporto (leste do Parque): pista, torre, avião
   que taxia, decola, voa em volta e pousa — nariz sempre no
   sentido do movimento.
   ============================================================ */
function lvBuildEstadioEAeroporto(){
  var ex=LV_ESTADIO.x,ez=LV_ESTADIO.z,ey=groundHeight(ex,ez);
  box(46,0.16,30,new THREE.MeshStandardMaterial({color:0x2a8a3a,roughness:0.95}),
    ex,ey+0.08,ez).castShadow=false; /* gramado */
  box(0.4,0.2,28,new THREE.MeshBasicMaterial({color:0xffffff}),
    ex,ey+0.18,ez).castShadow=false;
  [-16,16].forEach(function(off){ /* arquibancadas */
    for(var step=0;step<4;step++)
      box(48,0.9,2.2,new THREE.MeshStandardMaterial(
        {color:step%2?0x3a5a8a:0x2a4a7a,roughness:0.85}),
        ex,ey+0.5+step*0.9,ez+off+(off>0?step*1.6:-step*1.6));
    colliders.push({x:ex,z:ez+off,hw:24,hd:1.4});
  });
  lvSign(ex,ey+8.5,ez-24,0,20,2.6,'ESTÁDIO NEON','#0d3a2a','#2effc4');
  [[-20,0],[20,0]].forEach(function(p){ /* traves */
    box(0.18,2.6,0.18,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.4}),
      ex+p[0],ey+1.3,ez-3.4);
    box(0.18,2.6,0.18,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.4}),
      ex+p[0],ey+1.3,ez+3.4);
    box(0.18,0.18,7,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.4}),
      ex+p[0],ey+2.6,ez);
  });
  var nFans=lvMax()?14:9;
  for(var fi=0;fi<nFans;fi++){
    var side=fi%2?1:-1,step=fi%4;
    var fw=lvPerson({skin:[0xc98a5e,0x8a5a3c,0xe8b48a][fi%3],
      top:[0xffd23e,0x2a6ad8,0xffffff,0x2effc4][fi%4],
      bottom:0x2a3a5a,hair:0x241408,hairStyle:'fade',shoes:0xffffff},
      ex-20+(fi*4.6)%42,ez+side*(16+step*1.6),side>0?Math.PI:0,
      '','#ffd23e','torcedor','torcida');
    fw.baseY=groundHeight(fw.x,fw.z)+0.95+step*0.9;
    fw.mesh.position.y=fw.baseY;
    LV.fans.push(fw);
    if(fi%3===0){ /* bandeira na mão da torcida */
      var pole=box(0.06,2.4,0.06,new THREE.MeshStandardMaterial(
        {color:0xd8d8e2,roughness:0.5}),0.45,1.9,0,fw.mesh);
      pole.castShadow=false;
      var flag=box(1.15,0.72,0.04,new THREE.MeshBasicMaterial(
        {color:[0xffd23e,0x2effc4,0x2a6ad8][fi%3]}),1.05,2.75,0,fw.mesh);
      flag.castShadow=false;
      LV.flags.push({mesh:flag,phase:rand(0,6.28)});
    }
  }
  /* AEROPORTO NEON */
  var ax=LV_AERO.x,az=LV_AERO.z,ay=groundHeight(ax,az);
  for(var segI=0;segI<10;segI++){ /* pista seguindo o terreno */
    var sz=az-72+segI*16,sy=groundHeight(ax,sz);
    box(14,0.14,16.4,new THREE.MeshStandardMaterial({color:0x2e323c,roughness:0.95}),
      ax,sy+0.07,sz).castShadow=false;
    box(0.5,0.18,7,new THREE.MeshBasicMaterial({color:0xffffff}),
      ax,sy+0.16,sz).castShadow=false;
  }
  /* torre de controle + terminal */
  box(3.4,13,3.4,new THREE.MeshStandardMaterial({color:0xd8e2ee,roughness:0.8}),
    ax+22,groundHeight(ax+22,az)+6.5,az);
  colliders.push({x:ax+22,z:az,hw:1.9,hd:1.9});
  box(5,2.6,5,new THREE.MeshStandardMaterial({color:0x9fd8e8,roughness:0.25,metalness:0.4}),
    ax+22,groundHeight(ax+22,az)+14.2,az);
  lvSign(ax+22,groundHeight(ax+22,az)+17.2,az-2.8,Math.PI,11,1.8,
    'AEROPORTO NEON','#0d2a4a','#7dd8ff');
  box(18,4.6,10,new THREE.MeshStandardMaterial({color:0xe8e2d8,roughness:0.85}),
    ax+26,groundHeight(ax+26,az+26)+2.3,az+26);
  colliders.push({x:ax+26,z:az+26,hw:9.2,hd:5.2});
  lvPerson({skin:0xc98a5e,top:0x1c3a6e,bottom:0x22222e,hair:0x14100c,
    cap:0x1c3a6e,hairStyle:'fade',shoes:0x222222},
    ax+16,az+20,-Math.PI/2,'PILOTO','#7dd8ff','piloto','espera');
  /* avião: nariz em +z local, rumo sempre = sentido do voo */
  var plane=new THREE.Group();worldGroup.add(plane);
  var fus=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.35,15,14),
    new THREE.MeshStandardMaterial({color:0xf2f4f8,roughness:0.35,metalness:0.35}));
  fus.rotation.x=Math.PI/2;plane.add(fus);
  var nose=new THREE.Mesh(new THREE.SphereGeometry(1.35,14,10),
    new THREE.MeshStandardMaterial({color:0xf2f4f8,roughness:0.35,metalness:0.35}));
  nose.position.z=7.5;nose.scale.z=1.6;plane.add(nose);
  box(15,0.28,2.6,new THREE.MeshStandardMaterial(
    {color:0x2a6ad8,roughness:0.45,metalness:0.4}),0,0.1,0.6,plane);
  box(5.6,0.24,1.5,new THREE.MeshStandardMaterial(
    {color:0x2a6ad8,roughness:0.45,metalness:0.4}),0,1.1,-7.2,plane);
  box(0.24,2.8,1.7,new THREE.MeshStandardMaterial(
    {color:0xff2e88,roughness:0.45}),0,1.8,-7.2,plane);
  [-4.6,4.6].forEach(function(off){
    var eng=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,1.9,12),
      new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:0.4,metalness:0.6}));
    eng.rotation.x=Math.PI/2;eng.position.set(off,-0.75,1.4);plane.add(eng);
  });
  plane.position.set(ax,ay+2.2,az+58);
  LV.plane={g:plane,x:ax,z:az+58,y:ay+2.2,heading:Math.PI,prevX:ax,prevZ:az+58};
}

/* ============================================================
   ITEM 89 — porto com guindaste e container (canto de Porto
   Alto): guindaste gira, desce o cabo, levanta o container e
   põe na pilha; estivador conferindo a carga.
   ITEM 90 — vila com beco e escadaria (Vila Seca): beco entre
   muros, escada subindo pro mirante e morador conversando.
   ============================================================ */
function lvBuildPortoEVila(){
  var px=LV_PORTO.x,pz=LV_PORTO.z,py=groundHeight(px,pz);
  box(34,0.16,26,new THREE.MeshStandardMaterial({color:0x8a8f9a,roughness:0.95}),
    px,py+0.08,pz).castShadow=false;
  var steel=new THREE.MeshStandardMaterial({color:0xd86a1c,roughness:0.55,metalness:0.5});
  [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(function(p){
    box(0.7,17,0.7,steel,px+p[0],py+8.5,pz+p[1]);
    colliders.push({x:px+p[0],z:pz+p[1],hw:0.55,hd:0.55});
  });
  var craneTop=new THREE.Group();craneTop.position.set(px,py+17,pz);
  worldGroup.add(craneTop);
  box(1.1,1.1,26,steel,0,0.6,7,craneTop);       /* lança */
  box(4.2,2.6,4.2,new THREE.MeshStandardMaterial(
    {color:0x2a2a34,roughness:0.6}),0,0.4,-5,craneTop); /* cabine/contrapeso */
  var cable=box(0.09,9,0.09,new THREE.MeshStandardMaterial(
    {color:0x22222e,roughness:0.6}),0,-4,17,craneTop);
  cable.castShadow=false;
  var hookBox=box(5.6,2.4,2.4,new THREE.MeshStandardMaterial(
    {color:0x1c7ab8,roughness:0.6,metalness:0.4}),0,-9.8,17,craneTop);
  LV.crane={top:craneTop,cable:cable,load:hookBox,x:px,z:pz,py:py};
  /* pilhas de container coloridas */
  var cols=[0xc83a2e,0x1c7ab8,0x2a9a4a,0xd8a83e,0x7a3a9a];
  for(var ci=0;ci<7;ci++){
    var cx2=px-13+(ci%3)*7.4,cz2=pz-9+Math.floor(ci/3)*5.4;
    box(6.4,2.5,2.5,new THREE.MeshStandardMaterial(
      {color:cols[ci%5],roughness:0.65,metalness:0.35}),
      cx2,py+1.32+(ci===4?2.55:0),cz2);
    colliders.push({x:cx2,z:cz2,hw:3.3,hd:1.4});
  }
  lvSign(px,py+7.5,pz-13.6,Math.PI,13,2,'PORTO NEON','#3a240d','#ffd23e');
  lvPerson({skin:0x6e4a2e,top:0xd8a83e,bottom:0x2a3a4a,hair:0x14100c,
    cap:0xffd23e,hairStyle:'fade',shoes:0x222222},
    px+8,pz+6,Math.PI,'ESTIVADOR','#ffd23e','estivador','conferindo');
  /* BECO E ESCADARIA DA VILA SECA */
  var vx=LV_VILA.x,vz=LV_VILA.z,vy=groundHeight(vx,vz);
  var brick=new THREE.MeshStandardMaterial({color:0xa86a4a,roughness:0.95});
  lvWall(0.5,3.4,18,vx-3,vy+1.7,vz,brick);
  lvWall(0.5,3.4,18,vx+3,vy+1.7,vz,brick);
  box(6.5,0.12,19,new THREE.MeshStandardMaterial({color:0x9a7a5a,roughness:1}),
    vx,vy+0.06,vz).castShadow=false;
  /* varal atravessando o beco */
  for(var vi=0;vi<4;vi++)
    box(0.9,1.1,0.05,new THREE.MeshStandardMaterial(
      {color:[0xff8ac2,0x7dd8ff,0xffffff,0xffd23e][vi],roughness:0.95}),
      vx-1.8+vi*1.2,vy+2.9,vz-4+vi*0.4).castShadow=false;
  /* escadaria subindo pro mirante (9 degraus) */
  var steps=lvAlleySteps();
  for(var si2=0;si2<steps;si2++){
    var st=box(4.6,0.42,1.15,new THREE.MeshStandardMaterial(
      {color:0xb8a88e,roughness:0.95}),
      vx,vy+0.21+si2*0.42,vz+10+si2*1.15);
    st.castShadow=false;
  }
  var topY=vy+steps*0.42;
  box(7,0.3,6,new THREE.MeshStandardMaterial({color:0xa8987e,roughness:0.95}),
    vx,topY+0.15,vz+10+steps*1.15+2.6);
  lvSign(vx,vy+4.4,vz-9.4,Math.PI,7,1.5,'BECO DA VILA','#4a2e14','#ffe9bb');
  lvPerson({skin:0x8a5a3c,top:0x7a9a3a,bottom:0x5a4632,hair:0x3a3a3a,
    hairStyle:'fade',shoes:0x6e4a26},
    vx+1.4,vz-2,Math.PI,'MORADOR','#ffe9bb','morador-vila','conversa');
  lvPerson({skin:0xc98a5e,top:0xd86a8a,bottom:0x7a4a6e,hair:0x241408,
    female:true,hairStyle:'long',shoes:0xffffff},
    vx-1.2,vz-3.4,0,'MORADORA','#ff8ac2','morador-vila','conversa');
}

function lvBuildAll(){
  if(typeof THREE==='undefined'||typeof worldGroup==='undefined')return;
  lvBuildOficinaELava();
  lvBuildPosto();
  lvBuildDriveCinemaBoate();
  lvBuildEstadioEAeroporto();
  lvBuildPortoEVila();
}

/* ---------- animação de trabalho/espera (nunca estátua) ---------- */
function lvAnimateWorker(w,dt){
  var m=w.mesh;
  if(w.ent&&w.ent.state!=='home')return; /* registro cuida da queda/fuga */
  if(!lvNear(w.x,w.z,260))return;
  var t=LV.t+w.phase,u=m.userData||{};
  var gy=w.baseY!==undefined?w.baseY:groundHeight(m.position.x,m.position.z);
  if(w.anim==='bomba'){ /* frentista anda bomba <-> quiosque */
    var k=(Math.sin(LV.t*0.22)+1)/2;
    var nx=-182+k*9.5,nz=-68+Math.sin(LV.t*0.22)*1.6;
    var dx=nx-m.position.x,dz=nz-m.position.z;
    if(Math.abs(dx)+Math.abs(dz)>0.02){
      m.rotation.y=lvHeadingFor(dx,dz); /* rumo = sentido do passo */
      m.position.x=nx;m.position.z=nz;
    }
    m.position.y=gy+Math.abs(Math.sin(t*7))*0.05;
    if(u.armL)u.armL.rotation.x=Math.sin(t*7)*0.55;
    if(u.armR)u.armR.rotation.x=-Math.sin(t*7)*0.55;
    return;
  }
  m.position.y=gy;
  if(w.anim==='solda'){
    var phase=lvMechanicPhase(LV.t);
    m.rotation.y=w.heading+(phase==='conferindo'?0.5:0);
    if(u.armR)u.armR.rotation.x=phase==='soldando'?-1.15+Math.sin(t*22)*0.08:-0.7;
    if(u.armL)u.armL.rotation.x=phase==='apertando'?-0.9+Math.sin(t*9)*0.3:-0.35;
    if(u.head)u.head.rotation.x=phase==='soldando'?0.42:0.1;
    if(phase==='soldando'&&lvNear(w.x,w.z,60)&&Math.random()<dt*14)
      lvSpawnSpark(w.x-0.7,gy+1.15,w.z);
    if(phase==='apertando'&&lvCd('clang',2.6))
      lvPlay('metalclang',w.x,w.z,0.35,45,rand(0.9,1.1),0,0.7);
  }else if(w.anim==='mangueira'){
    if(u.armR)u.armR.rotation.x=-1.25+Math.sin(t*1.7)*0.22;
    if(u.armL)u.armL.rotation.x=-0.5;
    m.rotation.y=w.heading+Math.sin(t*0.8)*0.35;
  }else if(w.anim==='danca'){
    m.position.y=gy+Math.abs(Math.sin(t*4.6))*0.16;
    m.rotation.y=w.heading+Math.sin(t*2.3)*0.7;
    if(u.armL)u.armL.rotation.x=-2.4+Math.sin(t*4.6)*0.6;
    if(u.armR)u.armR.rotation.x=-2.4-Math.sin(t*4.6)*0.6;
  }else if(w.anim==='dj'){
    m.position.y=gy+Math.abs(Math.sin(t*4.6))*0.07;
    if(u.armR)u.armR.rotation.x=-0.85+Math.sin(t*9.2)*0.35;
    if(u.armL)u.armL.rotation.x=-0.85-Math.sin(t*9.2)*0.35;
    if(u.head)u.head.rotation.x=0.18+Math.sin(t*4.6)*0.1;
  }else if(w.anim==='torcida'){
    var exc=lvCrowdExcitement(LV.t,LV.t-LV.goalAt);
    m.position.y=gy+Math.abs(Math.sin(t*(5+exc*4)))*(0.1+exc*0.34);
    if(u.armL)u.armL.rotation.x=-2.7+Math.sin(t*6)*0.4*exc;
    if(u.armR)u.armR.rotation.x=-2.7-Math.sin(t*6)*0.4*exc;
  }else if(w.anim==='conversa'){
    if(u.armR)u.armR.rotation.x=-0.55+Math.sin(t*2.6)*0.4;
    if(u.armL)u.armL.rotation.x=-0.3+Math.cos(t*2.2)*0.3;
    if(u.head)u.head.rotation.y=Math.sin(t*1.4)*0.25;
    m.position.y=gy+Math.sin(t*2.2)*0.02;
  }else if(w.anim==='conferindo'){
    m.rotation.y=w.heading+Math.sin(t*0.5)*0.6;
    if(u.armR)u.armR.rotation.x=-1.9; /* apontando pra carga */
    if(u.head)u.head.rotation.x=-0.28; /* olhando o guindaste */
  }else{ /* janela/bilheteria/porta/espera: respira e acena */
    m.position.y=gy+Math.sin(t*2.1)*0.025;
    var d=dist2d(P.x,P.z,w.x,w.z);
    if(d<13){
      m.rotation.y=lvHeadingFor(P.x-w.x,P.z-w.z);
      if(u.armR)u.armR.rotation.x=-2.6+Math.sin(t*8)*0.35;
    }else{
      m.rotation.y=w.heading;
      if(u.armR)u.armR.rotation.x=Math.sin(t*2.1)*0.14;
    }
    if(u.armL)u.armL.rotation.x=-Math.sin(t*2.1)*0.14;
  }
}
function lvSpawnSpark(x,y,z){
  var s=new THREE.Mesh(new THREE.SphereGeometry(0.045,6,6),
    new THREE.MeshBasicMaterial({color:0xffd23e}));
  s.position.set(x,y,z);scene.add(s);
  LV.sparks.push({mesh:s,vx:rand(-1.6,0.4),vy:rand(0.6,2.2),
    vz:rand(-1.2,1.2),life:0.55});
}
function lvSpawnSpray(){
  var lx=LV_LAVA.x,lz=LV_LAVA.z,ly=groundHeight(lx,lz);
  for(var i=0;i<3;i++){
    var s=new THREE.Mesh(new THREE.SphereGeometry(0.07,6,6),
      new THREE.MeshBasicMaterial({color:0xbfe8ff,transparent:true,opacity:0.75}));
    s.position.set(lx+rand(-3.4,3.4),ly+rand(2.6,3.8),lz+rand(-3.6,3.6));
    scene.add(s);
    LV.spray.push({mesh:s,vy:rand(-3.4,-2.2),life:0.8,floor:ly+0.15});
  }
}

/* ---------- avião, guindaste, filme, boate, torcida ---------- */
function lvPlaneUpdate(dt){
  if(!LV.plane)return;
  var st=lvPlanePhase(LV.t),ax=LV_AERO.x,az=LV_AERO.z;
  var ay=groundHeight(ax,az)+2.2,x,z,y;
  if(st.phase==='taxiando'){x=ax;z=az+58-st.k*38;y=ay;}
  else if(st.phase==='decolando'){
    x=ax;z=az+20-st.k*120;y=ay+st.k*st.k*46;
  }else if(st.phase==='voando'){
    var ang=st.k*Math.PI*2-Math.PI/2;
    x=ax+Math.cos(ang)*190;z=az+Math.sin(ang)*190;
    y=ay+46+Math.sin(st.k*Math.PI*4)*7;
  }else if(st.phase==='pousando'){
    x=ax;z=az-100+st.k*158;y=ay+(1-st.k)*(1-st.k)*46;
  }else{x=ax;z=az+58;y=ay;}
  var p=LV.plane;
  var dx=x-p.prevX,dz=z-p.prevZ;
  if(Math.abs(dx)+Math.abs(dz)>0.001)
    p.heading=lvHeadingFor(dx,dz); /* nariz no sentido do voo */
  p.prevX=x;p.prevZ=z;p.x=x;p.z=z;p.y=y;
  p.g.position.set(x,y,z);
  p.g.rotation.y=p.heading;
  p.g.rotation.z=st.phase==='voando'?0.32:0;
  p.g.rotation.x=st.phase==='decolando'?-0.16:(st.phase==='pousando'?0.08:0);
  if((st.phase==='decolando'||st.phase==='pousando')&&lvNear(x,z,190)
     &&lvCd('planeEngine',3.2))
    lvPlay('engine',x,z,0.5,210,0.72,0,2.6);
}
function lvCraneUpdate(){
  if(!LV.crane)return;
  var c=lvCraneCycle(LV.t);
  LV.crane.top.rotation.y=c.yaw;
  var cableLen=4.5+c.lift*7;
  LV.crane.cable.scale.y=cableLen/9;
  LV.crane.cable.position.y=-cableLen/2;
  LV.crane.load.position.y=-cableLen-1.3;
  LV.crane.load.visible=true;
  if(lvNear(LV.crane.x,LV.crane.z,90)&&lvCd('craneClang',7))
    lvPlay('metalclang',LV.crane.x,LV.crane.z,0.4,110,0.7,0,1.1);
}
function lvClubUpdate(dt){
  var d=dist2d(P.x,P.z,LV_BOATE.x,LV_BOATE.z);
  if(d>85)return;
  var inside=d<7.5&&!P.inCar;
  LV.clubBeat-=dt;
  if(LV.clubBeat<=0){
    LV.clubBeat=0.46; /* batida: fatia da gravação real do rádio */
    if(typeof playRealSlice==='function')
      playRealSlice('radio',lvClubVolume(inside,d),1.12,
        (LV.t*0.7)%18,0.44,
        typeof panFor==='function'?panFor(LV_BOATE.x,LV_BOATE.z):0,
        lvClubFilter(inside,d));
  }
  if(inside&&lvCd('clubToast',45)&&typeof toast==='function')
    toast('🪩 BOATE NEON','Dentro a música abre — fora ela fica abafada na parede',3200);
}
function lvCinemaUpdate(){
  if(!LV.filmScreen||!lvNear(LV_CINEMA.x,LV_CINEMA.z,90))return;
  var palette=[0x9fd8ff,0xff8ac2,0xffd23e,0x2effc4,0xff7a3e,0xb89aff];
  var idx=Math.floor(LV.t*1.6)%palette.length;
  LV.filmScreen.mesh.material.color.setHex(palette[idx]);
  if(dist2d(P.x,P.z,LV_CINEMA.x,LV_CINEMA.z)<8&&lvCd('filmToast',50)
     &&typeof toast==='function'){
    var s=lvCinemaSession(LV.t);
    toast('🎬 '+s.film,'Filme passando na tela do Cinema Neon',3400);
  }
}
function lvCrowdUpdate(){
  if(!lvNear(LV_ESTADIO.x,LV_ESTADIO.z,260))return;
  if(LV.t-LV.goalAt>52&&Math.random()<0.004){
    LV.goalAt=LV.t;
    if(lvNear(LV_ESTADIO.x,LV_ESTADIO.z,120)){
      lvPlay('city',LV_ESTADIO.x,LV_ESTADIO.z,0.65,180,1.25,0,2.8);
      lvPlay('bells',LV_ESTADIO.x,LV_ESTADIO.z,0.4,150,1.3,0,1.6);
      if(typeof toast==='function')
        toast('⚽ GOOOL!','A torcida do Estádio Neon explode!',3600);
    }
  }
  LV.flags.forEach(function(f){
    f.mesh.rotation.y=Math.sin(LV.t*7+f.phase)*0.55;
  });
}

/* ---------- interações (prompt único do módulo 26) ---------- */
function lvPay(amount,what){
  if(P.money<amount){
    toast('SEM GRANA',what+' custa $'+amount+', sócio',2200);return false;
  }
  addMoney(-amount);return true;
}
function lvPrompts(){
  if(lvOff()||typeof CV==='undefined'||!P.started||P.dead)return;
  function offer(txt,fn,dist){
    if(!CV.prompt||dist<CV.prompt.dist)
      CV.prompt={txt:txt,fn:fn,dist:dist};
  }
  /* 81 oficina: mecânico trabalhando */
  var dOf=dist2d(P.x,P.z,LV_OFICINA.x+2.9,LV_OFICINA.z+2.6);
  if(!P.inCar&&dOf<4.6)offer('🔧 <b>E</b> — Falar com o mecânico',function(){
    toast('🔧 MECÂNICO','“Tô soldando esse aqui, sócio. Conserto é com o Júlio — ou traz o carro pro elevador.”',3800);
    lvPlay('metalclang',LV_OFICINA.x,LV_OFICINA.z,0.4,50,1,0,0.8);
  },dOf);
  /* 82 lava-jato: de carro lava a lama; a pé, informação */
  var dLava=dist2d(P.x,P.z,LV_LAVA.x,LV_LAVA.z);
  if(P.inCar&&dLava<8.5){
    var mud=P.inCar._mud||0,price=lvWashPrice(mud);
    offer('🚿 <b>E</b> — Lavar o carro no lava-jato ($'+price+')',function(){
      if(!lvPay(price,'A lavagem'))return;
      P.inCar._mud=lvWashResult(P.inCar._mud||0);
      if(P.inCar._mudPlanes)P.inCar._mudPlanes.forEach(function(mp){
        if(mp.material)mp.material.opacity=0;});
      lvPlay('watertap',LV_LAVA.x,LV_LAVA.z,0.65,60,1,0,2.2);
      lvPlay('splashjump',LV_LAVA.x,LV_LAVA.z,0.5,60,1,0,1.4);
      toast('🚿 CARRO LAVADO','Lama fora, brilho de volta. Dano continua sendo com a oficina!',3400);
    },dLava);
  }else if(!P.inCar&&dLava<6)offer('🚿 <b>E</b> — Lava-Jato Neon',function(){
    toast('🚿 LAVA-JATO','“Traz o carro pra dentro do arco que a gente lava, chefia.”',3200);
  },dLava);
  /* 83 posto: abastecer de carro, preço vivo */
  var dPosto=dist2d(P.x,P.z,-180,-70);
  if(P.inCar&&dPosto<10){
    var fuel=P.inCar.fuel===undefined?60:P.inCar.fuel;
    var liters=lvFuelLiters(fuel),priceL=lvFuelPrice(LV.t);
    var cost=lvFuelCost(liters,priceL);
    offer(liters>0?'⛽ <b>E</b> — Abastecer '+liters+'L ($'+cost+
      ' · $'+priceL.toFixed(2).replace('.',',')+'/L)'
      :'⛽ Tanque cheio, sócio',function(){
      if(liters<=0){toast('⛽ POSTO NEON','Tanque já tá cheio!',2400);return;}
      if(!lvPay(cost,'O abastecimento'))return;
      P.inCar.fuel=100;
      lvPlay('cashregister',LV_POSTO.x,LV_POSTO.z,0.5,50,1,0,1.2);
      toast('⛽ TANQUE CHEIO','O frentista completou '+liters+' litros. Boa viagem!',3400);
    },dPosto);
  }
  /* 84 drive-thru: pede sem sair do carro */
  var dDrive=dist2d(P.x,P.z,LV_DRIVE.x-7,LV_DRIVE.z);
  if(dDrive<8){
    var item=lvDriveMenu()[0];
    offer('🍔 <b>E</b> — Drive-thru: '+item.name+' ($'+item.price+
      ', cura +'+item.heal+')',function(){
      if(!lvPay(item.price,'O combo'))return;
      P.health=clamp(P.health+item.heal,0,100);
      if(typeof updatePlayerHud==='function')updatePlayerHud();
      lvPlay('cashregister',LV_DRIVE.x,LV_DRIVE.z,0.45,45,1,0,1.1);
      toast('🍔 '+item.name.toUpperCase(),
        (P.inCar?'Pedido entregue na janela, sem sair do carro!':'Bom apetite, sócio!')+
        ' +'+item.heal+' de vida',3400);
    },dDrive);
  }
  /* 85 cinema: ingresso e sessão */
  var dCine=dist2d(P.x,P.z,LV_CINEMA.x-5.2,LV_CINEMA.z+3.4);
  if(!P.inCar&&dCine<5){
    var sess=lvCinemaSession(LV.t);
    offer('🎬 <b>E</b> — Ingresso: '+sess.film+' ($'+sess.price+')',function(){
      if(!lvPay(sess.price,'O ingresso'))return;
      P.health=clamp(P.health+15,0,100);
      lvPlay('coins',LV_CINEMA.x,LV_CINEMA.z,0.45,45,1,0,1);
      toast('🎬 '+sess.film,'Pipoca na mão, filme na tela. Descansou +15 de vida',3800);
    },dCine);
  }
  /* 86 boate: segurança na porta */
  var dBoate=dist2d(P.x,P.z,LV_BOATE.x+7.2,LV_BOATE.z+2.2);
  if(!P.inCar&&dBoate<5)offer('🪩 <b>E</b> — Falar com o segurança da boate',function(){
    toast('🪩 BOATE NEON','“Entra aí, sócio. Lá dentro a música abre de verdade.”',3400);
  },dBoate);
  /* 87 estádio */
  var dEst=dist2d(P.x,P.z,LV_ESTADIO.x,LV_ESTADIO.z+19);
  if(!P.inCar&&dEst<14)offer('⚽ <b>E</b> — Assistir com a torcida',function(){
    LV.goalAt=LV.t; /* a torcida empolga junto */
    lvPlay('city',LV_ESTADIO.x,LV_ESTADIO.z,0.6,160,1.25,0,2.6);
    toast('⚽ ESTÁDIO NEON','Torcida pulando, bandeira no alto — é gol a qualquer hora!',3600);
  },dEst);
  /* 88 aeroporto */
  var dAero=dist2d(P.x,P.z,LV_AERO.x+16,LV_AERO.z+20);
  if(!P.inCar&&dAero<7)offer('✈️ <b>E</b> — Falar com o piloto',function(){
    var ph=LV.plane?lvPlanePhase(LV.t).phase:'no-patio';
    toast('✈️ AEROPORTO NEON','“Avião tá '+ph.replace('-',' ')+
      ', sócio. Fica de olho na pista.”',3600);
  },dAero);
  /* 89 porto */
  var dPorto=dist2d(P.x,P.z,LV_PORTO.x+8,LV_PORTO.z+6);
  if(!P.inCar&&dPorto<7)offer('🏗️ <b>E</b> — Falar com o estivador',function(){
    toast('🏗️ PORTO NEON','“Guindaste não para, chefia: container sobe, container desce.”',3600);
    lvPlay('metalclang',LV_PORTO.x,LV_PORTO.z,0.45,80,0.75,0,1);
  },dPorto);
  /* 90 beco da vila */
  var dVila=dist2d(P.x,P.z,LV_VILA.x,LV_VILA.z-2.7);
  if(!P.inCar&&dVila<5)offer('🏘️ <b>E</b> — Conversar no beco da vila',function(){
    toast('🏘️ BECO DA VILA','“Sobe a escadaria, sócio: do mirante dá pra ver a vila inteira.”',3800);
  },dVila);
  if(CV.prompt&&typeof cvPromptEl==='function'){
    var el=cvPromptEl();
    el.innerHTML=(typeof IS_TOUCH!=='undefined'&&IS_TOUCH)
      ?CV.prompt.txt.replace('<b>E</b>','<b>Toque aqui</b>'):CV.prompt.txt;
    el.style.display='block';
  }
}

/* ---------- update principal do módulo 31 ---------- */
function updateLugaresVivos(dt,time){
  if(typeof P==='undefined')return;
  LV.t+=dt;
  if(!LV.built){LV.built=true;lvBuildAll();}
  if(lvOff())return;
  lvRefreshPriceSign(false);
  LV.workers.forEach(function(w){lvAnimateWorker(w,dt);});
  /* elevador da oficina (item 81) */
  if(LV.liftCar&&lvNear(LV_OFICINA.x,LV_OFICINA.z,220))
    LV.liftCar.g.position.y=LV.liftCar.baseY+lvLiftHeight(LV.t)*1.55;
  /* escovas e jato do lava-jato (item 82) */
  if(lvNear(LV_LAVA.x,LV_LAVA.z,160)){
    LV.washBrushes.forEach(function(b,i){
      b.rotation.y+=dt*(i?5.2:-5.2);
    });
    var carInWash=P.inCar&&dist2d(P.x,P.z,LV_LAVA.x,LV_LAVA.z)<8.5;
    if(carInWash||lvMax()){
      lvSpawnSpray();
      if(lvCd('washSound',2.8))
        lvPlay('watertap',LV_LAVA.x,LV_LAVA.z,0.4,55,1,0,2);
    }
  }
  /* partículas: faísca da solda e jato do lava-jato */
  for(var i=LV.sparks.length-1;i>=0;i--){
    var s=LV.sparks[i];
    s.vy-=9.8*dt;s.life-=dt;
    s.mesh.position.x+=s.vx*dt;
    s.mesh.position.y+=s.vy*dt;
    s.mesh.position.z+=s.vz*dt;
    if(s.life<=0){scene.remove(s.mesh);LV.sparks.splice(i,1);}
  }
  for(var j=LV.spray.length-1;j>=0;j--){
    var sp=LV.spray[j];
    sp.life-=dt;sp.mesh.position.y+=sp.vy*dt;
    if(sp.life<=0||sp.mesh.position.y<sp.floor){
      scene.remove(sp.mesh);LV.spray.splice(j,1);
    }
  }
  lvPlaneUpdate(dt);
  lvCraneUpdate();
  lvClubUpdate(dt);
  lvCinemaUpdate();
  lvCrowdUpdate();
  lvPrompts();
}
