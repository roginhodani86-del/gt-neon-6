/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 06 de 19
   Personagens e carros
   ------------------------------------------------------------
   Protagonistas, pedestres, carros, trânsito inicial e pickups.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* protagonists: Luna & Rafa (original duo) */
var luna=makePerson({skin:0xb97a56,top:0xff2e88,bottom:0x27355e,hair:0x2a160e,bun:true,shades:true,shoes:0xffffff,stripe:0xffd23e,female:true,hero:'lucia',hairStyle:'long',denim:true,lips:0xd94f6e});
var rafa=makePerson({skin:0x8a5a3c,top:0x12b5a5,bottom:0xe8e2d4,hair:0x14100c,cap:0xffd23e,shoes:0xff2e88,hero:'jason',hairStyle:'fade',eye:0x241408});
luna.rotation.order='YXZ';rafa.rotation.order='YXZ'; /* guinada antes da inclinação: nadar não vira rolamento */
luna.position.set(-57,groundHeight(-57,105),105);luna.rotation.y=1.9;scene.add(luna);
rafa.position.set(-60,groundHeight(-60,109),109);rafa.rotation.y=1.9;scene.add(rafa);

/* pedestrians */
var peds=[];
var pedPalettes=[
  {skin:0xf0c8a0,top:0xffd23e,bottom:0x2a6ad8,hair:0x4a2c14,denim:true},
  {skin:0x8a5a3c,top:0xffffff,bottom:0xff5a7a,hair:0x14100c,bun:true,female:true,hairStyle:'bun'},
  {skin:0xd89a6a,top:0x22d3ee,bottom:0x333a4a,hair:0x222222,cap:0xff2e88,hairStyle:'fade'},
  {skin:0x6e4630,top:0x2effc4,bottom:0xf2ead8,hair:0x0e0e0e,hairStyle:'curly'},
  {skin:0xf5d7b8,top:0xb04dff,bottom:0x27355e,hair:0xc86a2a,bun:true,female:true,hairStyle:'ponytail',denim:true},
  {skin:0xb97a56,top:0xff7a3e,bottom:0x1e7a6a,hair:0x2a160e,shades:true,female:true,hairStyle:'long'}
];
for(var pi=0;pi<14;pi++){ /* teto de construcao; degrau do celular ativa 7-14 */
  var pal=Object.assign({},pick(pedPalettes));
  if(pi%5===2&&pal.female)pal.dress=true;
  if(pi%4===1)pal.backpack=pick([0xff2e88,0x22d3ee,0xffb03a,0x6a3df0]);
  if(pi%6===3&&!pal.shades)pal.glasses=true;
  if(pi%7===4&&!pal.female)pal.hairStyle='curly';
  if(pi%3===0&&!pal.female)pal.shorts=true;
  pal.shoes=pick([0xffffff,0x14141c,0xff2e88,0x22d3ee,0xffd23e]);
  var ped=makePerson(pal);
  if(pi<5){
    var bt=pi/4,bx=lerp(-76,80,bt)+rand(-5,5),bz=lerp(158,52,bt)+rand(-4,6);
    ped.position.set(bx,groundHeight(bx,bz),bz);
  }else{
    var placed=false;
    for(var attempt=0;attempt<24&&!placed;attempt++){
      var r=pick(AVENUES),zz=rand(-120,130);
      if(inCity(r+9.8,zz)&&!(Math.abs(r+9.8-MANSION.x)<MANSION.hw+3&&Math.abs(zz-MANSION.z)<MANSION.hd+3)){ped.position.set(r+9.8,0,zz);placed=true;}
    }
    if(!placed)ped.position.set(24,0,26);
  }
  scene.add(ped);
  lodRegister(ped,{near:150,hideOnly:true,dynamic:true}); /* pedestre longe nem aparece no LOD */
  peds.push({mesh:ped,heading:rand(0,6.28),speed:rand(1.1,1.9),state:'walk',timer:rand(2,7),vx:0,vz:0});
}
/* ================= cars =================
   VEÍCULOS REFEITOS — inspiração Miami (diretor, 24/12): 510 referências
   em 17 categorias (trânsito, supercarros Ocean Drive, conversíveis de
   praia, lowriders, polícia, táxi, SUV de luxo, picapes, clássicos,
   elétricos, motos, ônibus, entrega, esportivos neon, muscle, exóticos
   de valet/hotel, jipe de praia). Padrões trazidos pro jogo, sem copiar
   marca/logo/grade registrada nem modelo exato: cor clara e vibrante,
   cromado, roda grande, SUV/picape dominante, exótico chamativo na área
   rica/praia e carro comum colorido no trânsito.
   MESMA quantidade de tipos de antes — 8 dirigíveis, nenhum a mais:
     sedan  → sedã de trânsito/luxo de Miami (claro, cromado, baixo)
     sport  → supercarro Ocean Drive/valet (largo, baixo, asa, neon)
     pickup → picape dominante das ruas (alta, grade grande, caçamba)
     taxi   → táxi amarelo de Miami (xadrez, luminoso, calota)
     police → viatura SUV de patrulha (alta, faixa azul, giroflex)
     moto   → esportiva de praia (carenagem, aro colorido)
     food   → food truck pastel de orla (toldo, letreiro, balcão)
     tow    → guincho de trabalho (plataforma, âmbar, chevron)
   (+ barco decorativo no módulo 04 e helicóptero policial no 08,
   não dirigíveis, também polidos no mesmo passe.)
   Cada tipo tem silhueta/proporção própria (tabela VEH_SPEC), frente e
   traseira legíveis, farol/lanterna com assinatura, grade genérica sem
   logo, para-choque, espelho, maçaneta, roda por categoria, vidro com
   reflexo + interior, pintura brilhante em paleta de Miami por classe,
   placa e sombra de contato sempre. A silhueta vale no simples (mobile)
   e no detalhado (PC): simples simplifica enfeite, não vira caixa.
   Peças do mesmo material são fundidas: mais detalhe, mesmo draw call. */
var carPaints=[0xf4f6f8,0xe8ecf2,0xc9d2de,0xff2e5a,0x22d3ee,0xffd23e,0xff7a3e,0xff8ac2,
  0x12b5a5,0x37e08b,0x2a6ad8,0x7a3df0,0xff5a3e,0x8fe3ff,0xb8f0d8,0x1c1c24];
/* paleta por classe, como em Miami: comum claro/colorido no trânsito,
   exótico saturado na praia/valet, picape branca/preta/prata/vermelha */
var carPaintByType={
  sedan:[0xf4f6f8,0xe8ecf2,0xc9d2de,0x8fe3ff,0x2a6ad8,0x1c1c24,0xff8ac2,0x12b5a5,0xffd23e,0xb8f0d8],
  sport:[0xff2e5a,0xffd23e,0x22d3ee,0xff7a3e,0x7a3df0,0xf4f6f8,0x37e08b,0xff5a3e,0x1c1c24],
  pickup:[0xf4f6f8,0x1c1c24,0xc9d2de,0xff2e3e,0x2a6ad8,0x3a4a5e,0xff7a3e],
  moto:[0xff2e5a,0x22d3ee,0xffd23e,0x37e08b,0xf4f6f8,0xff7a3e],
  food:[0xff8ac2,0x12b5a5,0xffd23e,0xff7a3e,0x8fe3ff,0x37e08b],
  tow:[0xffb03a,0xf4f6f8,0xffd23e,0xff7a3e]
};
function pickCarPaint(type){return pick(carPaintByType[type]||carPaints);}
var matGlass=(PERF.weak||PERF.mid)
  ?new THREE.MeshStandardMaterial({color:0x1e3a52,roughness:.16,metalness:.3,transparent:true,opacity:.68,side:THREE.DoubleSide})
  :new THREE.MeshPhysicalMaterial({color:0x1e3a52,roughness:.06,metalness:.2,envMapIntensity:1.5,transparent:true,opacity:.64,side:THREE.DoubleSide});
var matGlassSimple=new THREE.MeshStandardMaterial({color:0x1e3a52,roughness:.16,metalness:.4,transparent:true,opacity:.8,side:THREE.DoubleSide});
/* ===== ITEM 01 — VIDRO QUE TRINCA (base) =====
   Cada vidro do carro é um PAINEL separado (para-brisa laminado,
   laterais/traseiro temperados), não mais a cabine fundida num mesh
   só: assim a trinca nasce no painel certo, o lateral craquelado cai
   de verdade (mesh some + estilhaços) e o para-brisa trincado fica.
   O sistema de trinca/quebra mora no módulo 20; aqui só nascem os
   painéis com os 4 cantos no espaço do carro (BL,BR,TR,TL vistos de
   fora) e o registro em userData.panes/userData.glass. */
function glassQuadGeo(c){
  var g=new THREE.BufferGeometry();
  var pos=new Float32Array([].concat(c[0],c[1],c[2],c[0],c[2],c[3]));
  var uv=new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]);
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}
function glassPane(g,kind,corners,simple){
  var mesh=new THREE.Mesh(glassQuadGeo(corners),simple?matGlassSimple:matGlass);
  mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=2;
  g.add(mesh);
  var def={kind:kind,mesh:mesh,corners:corners};
  (g.userData.panes=g.userData.panes||[]).push(def);
  (g.userData.glass=g.userData.glass||[]).push(mesh);
  return def;
}
var matTire=new THREE.MeshStandardMaterial({color:0x141418,roughness:.95});
var matHub=new THREE.MeshStandardMaterial({color:0xe4eaf4,roughness:.2,metalness:1});
var matHeadlight=new THREE.MeshBasicMaterial();matHeadlight.color.setRGB(1.7,1.5,1.12);
var matTaillight=new THREE.MeshBasicMaterial();matTaillight.color.setRGB(1.35,0.16,0.24);
var treadTex=canvasTex(128,64,function(g){
  g.fillStyle='#17171c';g.fillRect(0,0,128,64);
  g.strokeStyle='rgba(70,70,84,.9)';g.lineWidth=7;
  for(var i=0;i<4;i++){
    g.beginPath();g.moveTo(i*32-8,64);g.lineTo(i*32+16,32);g.lineTo(i*32-8,0);g.stroke();
    g.beginPath();g.moveTo(i*32+24,64);g.lineTo(i*32+48,32);g.lineTo(i*32+24,0);g.stroke();
  }
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,28,128,8);
});
treadTex.repeat.set(9,1);
/* roda desenhada por categoria (Miami: roda grande e cromada no exótico,
   calota no táxi, aço preto na viatura/trabalho, raio fino na moto).
   Textura compartilhada: vale no simples e no detalhado, sem draw call novo. */
function makeRimTex(style){
  return canvasTex(256,256,function(g){
    g.fillStyle='#101014';g.fillRect(0,0,256,256);
    g.strokeStyle=style==='moto'?'#ff2e88':'#2c2c34';g.lineWidth=style==='moto'?6:10;
    g.beginPath();g.arc(128,128,116,0,6.29);g.stroke();
    g.fillStyle='rgba(200,205,220,.5)';g.font='700 16px Arial';g.textAlign='center';
    g.fillText(style==='truck'?'NEON 265/70 R17':(style==='moto'?'NEON 180/55':'NEON 225/45 R18'),128,236);
    var dark=(style==='steel'||style==='moto');
    var gr=g.createRadialGradient(108,108,10,128,128,104);
    gr.addColorStop(0,dark?'#262a34':'#3a3f4c');gr.addColorStop(1,'#14161e');
    g.fillStyle=gr;g.beginPath();g.arc(128,128,102,0,6.29);g.fill();
    if(style==='hubcap'){ /* calota cheia cromada do taxi */
      var hg=g.createRadialGradient(96,92,12,128,128,100);
      hg.addColorStop(0,'#f4f8ff');hg.addColorStop(.6,'#aeb8cc');hg.addColorStop(1,'#6a7488');
      g.fillStyle=hg;g.beginPath();g.arc(128,128,98,0,6.29);g.fill();
      g.strokeStyle='rgba(30,34,46,.55)';g.lineWidth=5;
      [78,56,34].forEach(function(r){g.beginPath();g.arc(128,128,r,0,6.29);g.stroke();});
      for(var h=0;h<8;h++){var ha=h/8*Math.PI*2;
        g.fillStyle='#22262f';g.beginPath();
        g.arc(128+Math.cos(ha)*88,128+Math.sin(ha)*88,9,0,6.29);g.fill();}
    }else if(style==='steel'){ /* roda de aco: furos de ventilacao */
      g.fillStyle='#1e222c';g.beginPath();g.arc(128,128,96,0,6.29);g.fill();
      g.strokeStyle='#454e60';g.lineWidth=7;
      g.beginPath();g.arc(128,128,94,0,6.29);g.stroke();
      for(var v=0;v<10;v++){var va=v/10*Math.PI*2;
        g.fillStyle='#0c0e13';g.beginPath();
        g.arc(128+Math.cos(va)*72,128+Math.sin(va)*72,13,0,6.29);g.fill();}
      g.fillStyle='#313845';g.beginPath();g.arc(128,128,40,0,6.29);g.fill();
    }else{
      var spokes=style==='sedan'?10:(style==='truck'?6:(style==='moto'?7:5));
      var wHalf=style==='sedan'?7:(style==='truck'?24:(style==='moto'?6:17));
      for(var i=0;i<spokes;i++){
        var a=i/spokes*Math.PI*2-Math.PI/2;
        g.save();g.translate(128,128);g.rotate(a);
        var sg=g.createLinearGradient(0,0,0,-96);
        if(dark){sg.addColorStop(0,'#3c4352');sg.addColorStop(1,'#79839a');}
        else{sg.addColorStop(0,'#aeb8cc');sg.addColorStop(1,'#f2f6ff');}
        g.fillStyle=sg;
        g.beginPath();g.moveTo(-wHalf*.7,-16);g.lineTo(wHalf*.7,-16);
        g.lineTo(wHalf,-94);g.lineTo(-wHalf,-94);g.closePath();g.fill();
        if(style==='sport'){g.fillStyle='rgba(20,22,30,.55)';g.fillRect(-4,-92,8,66);}
        g.restore();
      }
      if(style==='moto'){ /* disco de freio */
        g.strokeStyle='rgba(190,198,214,.8)';g.lineWidth=12;
        g.beginPath();g.arc(128,128,52,0,6.29);g.stroke();
      }
    }
    g.fillStyle=dark?'#454e60':'#d8dde8';
    g.beginPath();g.arc(128,128,26,0,6.29);g.fill();
    g.fillStyle=style==='sport'?'#ff2e88':(style==='moto'?'#22d3ee':'#2c3044');
    g.beginPath();g.arc(128,128,12,0,6.29);g.fill();
    g.fillStyle='#14161e';
    for(var l=0;l<5;l++){var la=l/5*Math.PI*2;
      g.beginPath();g.arc(128+Math.cos(la)*19,128+Math.sin(la)*19,4.5,0,6.29);g.fill();}
  });
}
var rimMats={};
['sport','sedan','truck','steel','hubcap','moto'].forEach(function(st){
  var tx=makeRimTex(st);tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;
  rimMats[st]=new THREE.MeshStandardMaterial({map:tx,roughness:.3,metalness:.7,envMapIntensity:1.15});
});
var matRim=rimMats.sport;
function rimMatFor(type){
  return rimMats[{sport:'sport',sedan:'sedan',taxi:'hubcap',pickup:'truck',
    police:'steel',moto:'moto',food:'steel',tow:'steel'}[type]||'sedan'];
}
var matTread=new THREE.MeshStandardMaterial({map:treadTex,bumpMap:treadTex,bumpScale:0.25,roughness:.96});
var plateTex=canvasTex(256,80,function(g){
  g.fillStyle='#f4f6fa';g.fillRect(0,0,256,80);
  g.fillStyle='#1c4a9e';g.fillRect(0,0,256,20);
  g.fillStyle='#fff';g.font='700 15px Arial';g.textAlign='center';
  g.fillText('CIDADE NEON',128,15);
  g.fillStyle='#14141e';g.font='900 42px "Arial Narrow", Arial';
  g.fillText('NEON·6',128,64);
  g.strokeStyle='#14141e';g.lineWidth=4;g.strokeRect(2,2,252,76);
});
plateTex.wrapS=plateTex.wrapT=THREE.ClampToEdgeWrapping;
var matPlate=new THREE.MeshBasicMaterial({map:plateTex,color:0xdfe5ee}); /* levemente abaixo do branco: legível sem florescer */
/* grades genéricas SEM logo de fabricante: ripas cromadas (sedã/táxi),
   malha preta (viatura/esportivo) e grade alta de picape/guincho */
function makeGrilleTex(kind){
  return canvasTex(256,128,function(g){
    g.fillStyle='#0c0e14';g.fillRect(0,0,256,128);
    if(kind==='mesh'){
      g.strokeStyle='rgba(120,132,156,.85)';g.lineWidth=3;
      for(var x=-128;x<256;x+=14){
        g.beginPath();g.moveTo(x,128);g.lineTo(x+128,0);g.stroke();
        g.beginPath();g.moveTo(x,0);g.lineTo(x+128,128);g.stroke();
      }
      g.strokeStyle='#c8d2e2';g.lineWidth=8;g.strokeRect(4,4,248,120);
    }else{
      var bars=kind==='truck'?3:4;
      for(var i=0;i<bars;i++){
        var y=14+i*(104/bars),gr=g.createLinearGradient(0,y,0,y+16);
        gr.addColorStop(0,'#f2f6ff');gr.addColorStop(.5,'#aeb8cc');gr.addColorStop(1,'#5e687c');
        g.fillStyle=gr;g.fillRect(12,y,232,kind==='truck'?18:12);
      }
      if(kind==='truck')[-70,0,70].forEach(function(dx){
        g.fillStyle='#2a3040';g.fillRect(122+dx,8,12,112);});
      g.strokeStyle='#d8e2f0';g.lineWidth=7;g.strokeRect(4,4,248,120);
    }
  });
}
var grilleMats={};
['slat','mesh','truck'].forEach(function(k){
  var tx=makeGrilleTex(k);tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;
  grilleMats[k]=new THREE.MeshStandardMaterial({map:tx,roughness:.35,metalness:.6,envMapIntensity:1});
});
var grilleTex=null; /* grade antiga com emblema saiu: genérica, sem logo */
var taxiDoorTex=canvasTex(512,160,function(g){
  g.clearRect(0,0,512,160);
  g.fillStyle='#14141c';g.font='900 74px "Arial Narrow", Arial';g.textAlign='center';
  g.fillText('TÁXI NEON',256,78);
  g.fillStyle='#c22a3e';g.fillRect(96,96,320,10);
  g.fillStyle='#3a3f52';g.font='700 34px "Arial Narrow", Arial';
  g.fillText('PRAIA • CENTRO • 24H',256,142);
});
taxiDoorTex.wrapS=taxiDoorTex.wrapT=THREE.ClampToEdgeWrapping;
var chevronTex=canvasTex(256,128,function(g){
  g.fillStyle='#ffd23e';g.fillRect(0,0,256,128);
  g.fillStyle='#c22a3e';
  for(var i=-2;i<6;i++){
    g.beginPath();g.moveTo(i*64,128);g.lineTo(i*64+64,0);
    g.lineTo(i*64+96,0);g.lineTo(i*64+32,128);g.closePath();g.fill();
  }
});
chevronTex.wrapS=chevronTex.wrapT=THREE.ClampToEdgeWrapping;
var policeDoorTex=canvasTex(512,128,function(g){
  g.clearRect(0,0,512,128);
  g.fillStyle='#1c2a6e';g.beginPath();g.arc(62,64,48,0,6.29);g.fill();
  g.strokeStyle='#ffd23e';g.lineWidth=6;g.beginPath();g.arc(62,64,48,0,6.29);g.stroke();
  g.fillStyle='#ffd23e';g.font='900 54px Arial';g.textAlign='center';g.fillText('★',62,84);
  g.fillStyle='#1c2a6e';g.font='900 62px "Arial Narrow", Arial';g.textAlign='left';
  g.fillText('POLÍCIA',132,72);
  g.fillStyle='#c22a3e';g.fillRect(134,84,300,9);
  g.fillStyle='#3a4460';g.font='700 26px "Arial Narrow", Arial';
  g.fillText('NEON BAY',134,120);
});
policeDoorTex.wrapS=policeDoorTex.wrapT=THREE.ClampToEdgeWrapping;
var checkerTex=canvasTex(128,32,function(g){
  for(var y=0;y<2;y++)for(var x=0;x<8;x++){
    g.fillStyle=(x+y)%2?'#14141c':'#ffffff';g.fillRect(x*16,y*16,16,16);
  }
});
checkerTex.repeat.set(6,1);
var taxiSignTex=canvasTex(256,96,function(g){
  g.fillStyle='#fff3c4';g.fillRect(0,0,256,96);
  g.strokeStyle='#14141c';g.lineWidth=7;g.strokeRect(4,4,248,88);
  g.fillStyle='#14141c';g.font='900 58px "Arial Narrow", Arial';g.textAlign='center';
  g.fillText('TÁXI',128,68);
});
taxiSignTex.wrapS=taxiSignTex.wrapT=THREE.ClampToEdgeWrapping;
function roundedBox(w,h,d,r,seg){
  if(THREE.RoundedBoxGeometry)return new THREE.RoundedBoxGeometry(w,h,d,seg||3,r);
  return new THREE.BoxGeometry(w,h,d);
}
/* detail: 'full' = realista com interior (só o carro do jogador, o da
   Lúcia e o supercarro); 'simple' = otimização do diretor: carroceria,
   vidro escuro, farol/lanterna e rodas simples, SEM interior nem enfeite.
   Desligar a otimização no menu ESC volta todo mundo pro 'full'. */

/* ---- veículos novos da atualização grande: moto, food truck e guincho.
   Mesmo contrato dos carros: userData.wheels/paint/tailMat/dims/exhaust,
   pra dirigir, roubar, bater e amassar igualzinho. ---- */
function vehBase(type,color,detail){
  var g=new THREE.Group();
  var simple=detail==='simple';
  var paint=(simple||PERF.weak||PERF.mid)
    ?new THREE.MeshStandardMaterial({color:color,roughness:.30,metalness:.35,envMapIntensity:.95})
    :new THREE.MeshPhysicalMaterial({color:color,roughness:.24,metalness:.3,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.2});
  var tailMat=matTaillight.clone();
  g.userData.type=type;g.userData.paint=paint;g.userData.tailMat=tailMat;g.userData.simple=simple;
  var blob=makeBlob(2.7,5.6,0.5);blob.position.y=0.07;blob.userData.noDeform=true;g.add(blob);g.userData.blob=blob;
  return g;
}
function wheelMesh(r,w,simple,type){
  var geo=new THREE.CylinderGeometry(r,r,w,simple||PERF.weak?16:28);
  geo.groups.forEach(function(gr,gi){gr.materialIndex=gi===0?0:1;});
  /* aro desenhado por categoria também no simples: mesma roda, sem custo */
  return new THREE.Mesh(geo,[simple?matTire:matTread,rimMatFor(type||'sedan')]);
}
function vehWheel(g,x,y,z,r,w,simple){
  var wg=new THREE.Group();wg.position.set(x,y,z);
  var tire=wheelMesh(r,w,simple,g.userData.type);
  tire.rotation.z=Math.PI/2;tire.castShadow=true;wg.add(tire);g.add(wg);
  return wg;
}
function vehLights(g,W,L,bodyY,simple){
  var hl=new THREE.Mesh(roundedBox(0.44,0.15,0.06,0.05),matHeadlight);
  [-1,1].forEach(function(sd){
    var h=hl.clone();h.position.set(sd*(W/2-0.34),bodyY+0.05,L/2+0.30);g.add(h);
    var t=new THREE.Mesh(roundedBox(0.46,0.16,0.07,0.05),g.userData.tailMat);
    t.position.set(sd*(W/2-0.35),bodyY+0.10,-L/2-0.05);g.add(t);
    var drl=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.045,0.04),matHeadlight);
    drl.position.set(sd*(W/2-0.34),bodyY+0.17,L/2+0.31);g.add(drl);
  });
  var plateR=new THREE.Mesh(new THREE.PlaneGeometry(0.54,0.17),matPlate);
  plateR.position.set(0,bodyY-0.12,-L/2-0.09);plateR.rotation.y=Math.PI;g.add(plateR);
  var beam=new THREE.Mesh(new THREE.ConeGeometry(1.5,7.5,18,1,true),
    new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0.055,depthWrite:false,
      side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  beam.rotation.x=-Math.PI/2;beam.position.set(0,0.52,L/2+3.7);beam.scale.x=1.12;beam.renderOrder=3;
  if(!simple)g.add(beam);
  g.userData.beamMat=beam.material;
  g.userData.beamMat=beam.material;
  var tg=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,70,90,0.8)','rgba(255,40,70,0.3)'),
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.5}));
  tg.scale.set(1.6,0.6,1);tg.position.set(0,bodyY+0.10,-L/2-0.22);if(!simple)g.add(tg);
  g.userData.tailGlow=simple?null:tg;
}
function makeMoto(color,detail){
  var g=vehBase('moto',color,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x1c1c26,.55,.4),chrome=stdMat(0xd8e2f0,.18,1);
  g.userData.blob.scale.set(0.42,0.5,1);
  /* tanque, rabeta, banco, motor e escapamento */
  var tank=new THREE.Mesh(new THREE.SphereGeometry(0.34,simple?12:18,simple?10:14),paint);
  tank.scale.set(0.72,0.62,1.65);tank.position.set(0,0.86,0.18);tank.castShadow=true;g.add(tank);
  var tail=new THREE.Mesh(roundedBox(0.34,0.2,0.85,0.08,simple?1:3),paint);
  tail.position.set(0,0.92,-0.62);tail.rotation.x=0.16;tail.castShadow=true;g.add(tail);
  box(0.4,0.13,0.78,stdMat(0x22222e,.9),0,0.94,-0.28,g);
  box(0.44,0.42,0.72,trim,0,0.48,-0.05,g);                       /* motor */
  box(0.5,0.3,0.5,chrome,0,0.34,0.32,g).castShadow=false;
  var fairing=new THREE.Mesh(roundedBox(0.52,0.62,0.5,0.14,simple?1:3),paint);
  fairing.position.set(0,0.92,0.78);fairing.rotation.x=-0.42;fairing.castShadow=true;g.add(fairing);
  glassPane(g,'shield',[[-0.23,1.0,0.97],[0.23,1.0,0.97],[0.23,1.44,0.75],[-0.23,1.44,0.75]],simple);
  /* guidão + retrovisores */
  var bar=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.72,8),chrome);
  bar.rotation.z=Math.PI/2;bar.position.set(0,1.14,0.62);g.add(bar);
  if(!simple)[-1,1].forEach(function(sd){
    box(0.05,0.22,0.05,trim,sd*0.36,1.26,0.6,g).castShadow=false;
    box(0.16,0.11,0.04,paint,sd*0.4,1.4,0.58,g).castShadow=false;
  });
  /* garfos dianteiros inclinados + balança traseira */
  [-1,1].forEach(function(sd){
    var fork=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.045,1.05,8),chrome);
    fork.position.set(sd*0.11,0.62,0.86);fork.rotation.x=0.42;g.add(fork);
    var arm=box(0.07,0.1,0.85,trim,sd*0.14,0.42,-0.62,g);arm.rotation.x=0.1;
  });
  var exh=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,0.85,12),chrome);
  exh.rotation.x=Math.PI/2-0.14;exh.position.set(0.3,0.42,-0.72);g.add(exh);
  var head=new THREE.Mesh(roundedBox(0.34,0.18,0.08,0.05),matHeadlight);
  head.position.set(0,0.98,1.04);head.rotation.x=-0.3;g.add(head);
  var tailL=new THREE.Mesh(roundedBox(0.3,0.1,0.06,0.03),g.userData.tailMat);
  tailL.position.set(0,0.98,-1.06);g.add(tailL);
  var beam=new THREE.Mesh(new THREE.ConeGeometry(1.1,7,16,1,true),
    new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0.06,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  beam.rotation.x=-Math.PI/2;beam.position.set(0,0.7,4.4);beam.renderOrder=3;
  if(!simple)g.add(beam);
  g.userData.beamMat=beam.material;g.userData.tailGlow=null;
  /* assinatura Miami praia: faixa no tanque, para-lamas, piscas, placa */
  var stripe=box(0.16,0.03,0.85,stdMat(0xf4f6f8,.4,.2),0,1.06,0.16,g);stripe.rotation.x=0.06;stripe.castShadow=false;
  var fenderF=box(0.24,0.05,0.62,paint,0,0.76,0.98,g);fenderF.rotation.x=-0.18;
  var fenderR=box(0.26,0.05,0.55,trim,0,0.78,-0.98,g);fenderR.rotation.x=0.28;
  [-1,1].forEach(function(sd){
    var ind=new THREE.Mesh(roundedBox(0.14,0.07,0.05,0.02),
      new THREE.MeshBasicMaterial({color:0xffb03a}));
    ind.position.set(sd*0.34,0.94,0.96);g.add(ind);
    var indR=ind.clone();indR.position.set(sd*0.3,0.92,-1.04);g.add(indR);
    box(0.05,0.3,0.5,paint,sd*0.24,0.62,0.62,g).castShadow=false; /* carenagem lateral */
  });
  var drlM=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.04,0.04),matHeadlight);
  drlM.position.set(0,1.1,1.02);drlM.rotation.x=-0.3;g.add(drlM);
  var plateM=new THREE.Mesh(new THREE.PlaneGeometry(0.34,0.12),matPlate);
  plateM.position.set(0,0.72,-1.16);plateM.rotation.y=Math.PI;plateM.rotation.x=0.2;g.add(plateM);
  g.userData.wheels=[vehWheel(g,0,0.37,0.98,0.37,0.16,simple),vehWheel(g,0,0.37,-0.92,0.37,0.22,simple)];
  g.userData.dims={len:2.25,wid:0.85,height:1.45};
  g.userData.exhaust=[[0.3,0.46,-1.18]];
  return g;
}
/* cabine de verdade pros veículos de trabalho no modo detalhado:
   teto, colunas, vidro lateral, painel, bancos e volante — igual carro */
function vehCabInterior(g,paint,trim,W,frontZ,backZ,roofY){
  var seatMat=stdMat(0x3a3f52,.92),cabDark=stdMat(0x22222e,.9);
  var midZ=(frontZ+backZ)/2,depth=frontZ-backZ;
  box(W*0.96,0.11,depth+0.18,paint,0,roofY,midZ,g);                    /* teto */
  box(W*0.94,roofY-1.18,0.09,paint,0,(roofY+1.18)/2,backZ,g);          /* parede traseira da cabine */
  [-1,1].forEach(function(sd){
    box(0.09,roofY-1.15,0.11,paint,sd*(W/2-0.07),(roofY+1.15)/2,frontZ-0.06,g).castShadow=false; /* coluna A */
    box(0.09,roofY-1.15,0.11,paint,sd*(W/2-0.07),(roofY+1.15)/2,backZ+0.08,g).castShadow=false;  /* coluna C */
    var sgX=sd*(W/2-0.04),sgY0=1.28,sgY1=roofY-0.14,sgZ0=midZ-depth*0.4,sgZ1=midZ+depth*0.4;
    glassPane(g,sd<0?'sideL':'sideR',sd<0
      ?[[sgX,sgY0,sgZ1],[sgX,sgY0,sgZ0],[sgX,sgY1,sgZ0],[sgX,sgY1,sgZ1]]
      :[[sgX,sgY0,sgZ0],[sgX,sgY0,sgZ1],[sgX,sgY1,sgZ1],[sgX,sgY1,sgZ0]],false);
  });
  box(W*0.80,0.30,0.42,cabDark,0,1.34,frontZ-0.42,g).castShadow=false; /* painel */
  box(0.34,0.30,0.8,cabDark,0,1.02,midZ+0.1,g).castShadow=false;       /* console */
  [-W*0.23,W*0.23].forEach(function(sx){
    box(0.58,0.16,0.58,seatMat,sx,1.02,midZ-0.12,g).castShadow=false;  /* assento */
    var back=box(0.58,0.78,0.15,seatMat,sx,1.42,midZ-0.44,g);back.rotation.x=-0.14;back.castShadow=false;
    box(0.34,0.2,0.12,seatMat,sx,1.92,midZ-0.52,g).castShadow=false;    /* encosto de cabeça */
  });
  var wheel=new THREE.Mesh(new THREE.TorusGeometry(0.21,0.035,8,22),cabDark);
  wheel.position.set(-W*0.23,1.48,frontZ-0.66);wheel.rotation.x=1.15;g.add(wheel); /* volante */
}
function makeFoodTruck(color,detail){
  var g=vehBase('food',color,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x1c1c26,.55,.4),chrome=stdMat(0xd8e2f0,.18,1);
  var L=6.2,W=2.5;
  g.userData.blob.scale.set(1.05,1.25,1);
  /* cabine baixa na frente + baú alto da cozinha */
  if(simple){
    var cab=new THREE.Mesh(roundedBox(W*0.94,1.5,1.7,0.16,1),paint);
    cab.position.set(0,1.12,L/2-0.95);cab.castShadow=true;g.add(cab);
  }else{
    var cabLow=new THREE.Mesh(roundedBox(W*0.94,0.88,1.7,0.14),paint);
    cabLow.position.set(0,0.80,L/2-0.95);cabLow.castShadow=true;g.add(cabLow);
    vehCabInterior(g,paint,trim,W,L/2-0.12,L/2-1.78,2.04);
  }
  glassPane(g,'shield',[[-W*0.4,1.14,L/2-0.08],[W*0.4,1.14,L/2-0.08],[W*0.4,1.86,L/2-0.17],[-W*0.4,1.86,L/2-0.17]],simple);
  box(W*0.98,0.34,0.24,chrome,0,0.42,L/2+0.02,g);              /* para-choque cromado */
  var grilleF=new THREE.Mesh(new THREE.PlaneGeometry(1.25,0.5),grilleMats.slat);
  grilleF.position.set(0,0.82,L/2+0.16);g.add(grilleF);
  [-1,1].forEach(function(sd){                                   /* espelhos + macaneta */
    box(0.2,0.05,0.06,trim,sd*(W/2+0.08),1.62,L/2-0.35,g).castShadow=false;
    box(0.08,0.3,0.2,paint,sd*(W/2+0.2),1.58,L/2-0.35,g).castShadow=false;
    box(0.04,0.05,0.26,chrome,sd*(W/2+0.02),1.08,L/2-0.95,g).castShadow=false;
  });
  /* dois tons pastel de orla tambem no simples: bau creme, faixa da cor */
  var boxBody=new THREE.Mesh(roundedBox(W,2.35,4.3,0.1,simple?1:3),
    simple?stdMat(0xf6f2ea,.42,.12)
      :new THREE.MeshPhysicalMaterial({color:0xf6f2ea,roughness:.36,metalness:.12,clearcoat:.7,envMapIntensity:.9}));
  boxBody.position.set(0,1.72,-0.85);boxBody.castShadow=true;g.add(boxBody);
  box(W+0.06,0.5,4.34,paint,0,0.78,-0.85,g).castShadow=false;      /* faixa colorida */
  box(W+0.1,0.16,4.4,trim,0,2.95,-0.85,g).castShadow=false;        /* teto */
  /* janela de atendimento aberta + balcão + toldo listrado */
  box(0.06,0.95,2.5,stdMat(0x2a1c14,.9),W/2+0.01,1.95,-0.7,g).castShadow=false;
  box(0.5,0.08,2.6,chrome,W/2+0.24,1.42,-0.7,g).castShadow=false;
  var awn=new THREE.Mesh(new THREE.BoxGeometry(1.15,0.06,2.9),
    new THREE.MeshStandardMaterial({map:umbTex,color:color,roughness:.85}));
  awn.position.set(W/2+0.52,2.62,-0.7);awn.rotation.z=-0.38;awn.castShadow=true;g.add(awn);
  if(!simple){
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(3.4,0.85),
      new THREE.MeshBasicMaterial({map:neonSignTexture('LANCHES NEON','#ffd23e',false)}));
    sign.material.color.setRGB(1.45,1.45,1.45);
    sign.position.set(W/2+0.06,2.72,-0.85);sign.rotation.y=Math.PI/2;g.add(sign);
    var menu=new THREE.Mesh(new THREE.PlaneGeometry(0.95,1.25),
      new THREE.MeshBasicMaterial({map:neonSignTexture('MENU','#22d3ee',true)}));
    menu.position.set(W/2+0.06,1.8,1.05);menu.rotation.y=Math.PI/2;g.add(menu);
    /* garrafas e caixas no balcão */
    [0xff2e88,0xffd23e,0x2effc4].forEach(function(c,i){
      var bot=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.3,8),stdMat(c,.4));
      bot.position.set(W/2+0.24,1.62,-1.5+i*0.5);g.add(bot);
    });
    var tank=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,1.1,12),chrome);
    tank.rotation.z=Math.PI/2;tank.position.set(0,3.25,-2.2);g.add(tank); /* caixa d'água/gás */
    box(1.1,0.32,1.4,stdMat(0xd8dee8,.5,.4),-0.4,3.18,0.4,g);    /* ar-condicionado do teto */
    /* cordao de luzinhas da orla sobre o balcao */
    var bulbMat=new THREE.MeshBasicMaterial();bulbMat.color.setRGB(1.9,1.45,0.7);
    var bulbs=[];
    for(var bi=0;bi<9;bi++)bulbs.push(xformGeo(new THREE.SphereGeometry(0.055,8,6),
      W/2+0.62,2.5-Math.sin(bi/8*Math.PI)*0.12,-2.0+bi*0.33));
    var bulbMesh=mergedMesh(bulbs,bulbMat,false);if(bulbMesh)g.add(bulbMesh);
  }
  /* portas traseiras com friso e macaneta */
  box(0.04,1.9,0.06,trim,0,1.85,-3.02,g).castShadow=false;
  [-0.18,0.18].forEach(function(dx){box(0.22,0.05,0.05,chrome,dx,1.7,-3.03,g).castShadow=false;});
  box(W*0.9,0.1,0.06,paint,0,2.72,-3.02,g).castShadow=false;
  vehLights(g,W,L,0.62,simple);
  g.userData.wheels=[vehWheel(g,-1.05,0.42,2.15,0.42,0.34,simple),vehWheel(g,1.05,0.42,2.15,0.42,0.34,simple),
    vehWheel(g,-1.05,0.42,-1.9,0.42,0.34,simple),vehWheel(g,1.05,0.42,-1.9,0.42,0.34,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:3.05};
  g.userData.exhaust=[[-0.9,0.3,-L/2-0.18]];
  return g;
}
function makeTowTruck(color,detail){
  var g=vehBase('tow',color,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x1c1c26,.55,.4),chrome=stdMat(0xd8e2f0,.18,1);
  var L=5.8,W=2.3;
  g.userData.blob.scale.set(1.0,1.18,1);
  if(simple){
    var cab=new THREE.Mesh(roundedBox(W*0.95,1.55,1.9,0.16,1),paint);
    cab.position.set(0,1.18,L/2-1.05);cab.castShadow=true;g.add(cab);
  }else{
    var cabLow=new THREE.Mesh(roundedBox(W*0.95,0.92,1.9,0.14),paint);
    cabLow.position.set(0,0.84,L/2-1.05);cabLow.castShadow=true;g.add(cabLow);
    vehCabInterior(g,paint,trim,W,L/2-0.14,L/2-1.98,2.04);
  }
  glassPane(g,'shield',[[-W*0.4,1.21,L/2-0.10],[W*0.4,1.21,L/2-0.10],[W*0.4,1.95,L/2-0.18],[-W*0.4,1.95,L/2-0.18]],simple);
  box(W*0.98,0.36,0.26,chrome,0,0.44,L/2+0.02,g);               /* para-choque cromado */
  var grilleT=new THREE.Mesh(new THREE.PlaneGeometry(1.35,0.62),grilleMats.truck);
  grilleT.position.set(0,0.86,L/2+0.16);g.add(grilleT);          /* grade alta generica */
  [-1,1].forEach(function(sd){
    box(0.2,0.05,0.06,trim,sd*(W/2+0.08),1.66,L/2-0.4,g).castShadow=false;
    box(0.08,0.32,0.2,paint,sd*(W/2+0.2),1.62,L/2-0.4,g).castShadow=false;
    box(0.04,0.05,0.26,chrome,sd*(W/2+0.02),1.12,L/2-1.0,g).castShadow=false;
    box(0.34,0.55,1.15,chrome,sd*(W/2-0.2),0.62,-0.15,g).castShadow=false; /* caixa de ferramenta */
    box(0.42,0.5,0.05,trim,sd*0.98,0.42,-2.28,g).castShadow=false;          /* lameiro */
    var stack=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,1.7,10),chrome);
    stack.position.set(sd*(W/2-0.18),1.75,0.72);g.add(stack);              /* escapamento vertical */
  });
  var chev=new THREE.Mesh(new THREE.PlaneGeometry(W*0.92,0.52),
    new THREE.MeshBasicMaterial({map:chevronTex}));
  chev.position.set(0,0.72,-L/2-0.04);chev.rotation.y=Math.PI;g.add(chev);
  /* plataforma plana + trilhos */
  box(W,0.18,3.6,stdMat(0x3a3f52,.6,.5),0,0.98,-1.05,g);
  [-1,1].forEach(function(sd){box(0.1,0.34,3.6,paint,sd*(W/2-0.05),1.18,-1.05,g).castShadow=false;});
  box(W*0.9,0.5,0.16,trim,0,0.62,-L/2+0.05,g);
  /* braço do guincho com cabo e gancho */
  var post=box(0.22,1.5,0.22,trim,0,1.8,0.55,g);post.rotation.x=0.18;
  var boomArm=box(0.16,0.16,2.5,paint,0,2.62,-0.55,g);boomArm.rotation.x=-0.34;
  if(!simple){
    var cable=new THREE.Mesh(new THREE.CylinderGeometry(0.022,0.022,1.5,6),trim);
    cable.position.set(0,2.05,-1.72);g.add(cable);
    var hook=new THREE.Mesh(new THREE.TorusGeometry(0.14,0.04,6,12,Math.PI*1.4),chrome);
    hook.position.set(0,1.28,-1.72);hook.rotation.z=2.4;g.add(hook);
    var winch=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.2,0.5,12),chrome);
    winch.rotation.z=Math.PI/2;winch.position.set(0,1.35,0.5);g.add(winch);
  }
  /* giroflex âmbar */
  var beaconMat=new THREE.MeshBasicMaterial();beaconMat.color.setRGB(2.2,1.25,0.25);
  var beacon=box(0.85,0.2,0.34,beaconMat,0,2.08,L/2-1.05,g);beacon.castShadow=false;
  g.userData.beaconMat=beaconMat;
  vehLights(g,W,L,0.66,simple);
  g.userData.wheels=[vehWheel(g,-0.98,0.44,1.95,0.44,0.36,simple),vehWheel(g,0.98,0.44,1.95,0.44,0.36,simple),
    vehWheel(g,-0.98,0.44,-1.75,0.44,0.36,simple),vehWheel(g,0.98,0.44,-1.75,0.44,0.36,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:2.2};
  g.userData.exhaust=[[0.8,0.3,-L/2-0.16]];
  return g;
}

function makeCar(type,color,detail){
  if(type==='moto')return makeMoto(color,detail);
  if(type==='food')return makeFoodTruck(color,detail);
  if(type==='tow')return makeTowTruck(color,detail);
  var g=new THREE.Group();
  var simple=detail==='simple';
  var isSport=type==='sport',isPickup=type==='pickup',isPolice=type==='police',isTaxi=type==='taxi';
  var paint=(simple||PERF.weak||PERF.mid)
    ?new THREE.MeshStandardMaterial({color:isPolice?0xf4f6fa:(isTaxi?0xffc93e:color),roughness:.28,metalness:.35,envMapIntensity:1})
    :new THREE.MeshPhysicalMaterial({
    color:isPolice?0xf4f6fa:(isTaxi?0xffc93e:color),
    roughness:.22,metalness:.3,clearcoat:1,clearcoatRoughness:.1,envMapIntensity:1.25,
    iridescence:isSport?0.45:0.14,iridescenceIOR:1.3});
  var trim=stdMat(0x1c1c26,.55,.4);
  var chrome=stdMat(0xd8e2f0,.18,1);
  var navy=stdMat(0x1c2a6e,.4,.2);
  var cabinDark=stdMat(0x22222e,.9);
  /* interior visivel pelo vidro, cor por classe: couro claro Miami no
     seda, vermelho no esportivo, escuro de trabalho na picape/viatura */
  var seatMat=stdMat(isSport?0x8a1e3e:(isPickup||isPolice?0x2c3244:(isTaxi?0x4a4f5e:0xcbb59a)),.92);
  var tailMat=matTaillight.clone();
  /* silhueta propria por tipo (mesma no simples e no detalhado):
     esportivo largo/baixo, picape e viatura SUV altas, taxi cabine alta */
  var SPEC={
    sedan:{L:4.65,W:1.92,bodyH:.60,bodyY:.60,cabH:.62,cabL:2.35,cabZ:-.12,wheelR:.37,wheelW:.29,wheelZ:1.48,rearSlope:.22},
    sport:{L:4.78,W:2.05,bodyH:.50,bodyY:.50,cabH:.54,cabL:2.02,cabZ:-.34,wheelR:.39,wheelW:.34,wheelZ:1.54,rearSlope:.30},
    pickup:{L:5.05,W:2.02,bodyH:.72,bodyY:.73,cabH:.72,cabL:1.82,cabZ:.80,wheelR:.45,wheelW:.36,wheelZ:1.64,rearSlope:.08},
    taxi:{L:4.65,W:1.94,bodyH:.62,bodyY:.62,cabH:.68,cabL:2.45,cabZ:-.10,wheelR:.37,wheelW:.29,wheelZ:1.48,rearSlope:.20},
    police:{L:4.88,W:2.0,bodyH:.74,bodyY:.73,cabH:.74,cabL:2.58,cabZ:-.20,wheelR:.43,wheelW:.34,wheelZ:1.60,rearSlope:.07}
  }[type]||{L:4.65,W:1.92,bodyH:.60,bodyY:.60,cabH:.62,cabL:2.35,cabZ:-.12,wheelR:.37,wheelW:.29,wheelZ:1.48,rearSlope:.22};
  var L=SPEC.L,W=SPEC.W,bodyH=SPEC.bodyH,bodyY=SPEC.bodyY;
  var topY=bodyY+bodyH/2;
  var P=[],T=[],C=[],GL=[],IN=[],ST=[],HL=[],TL=[];
  function rb(w,h,d,r){return roundedBox(w,h,d,r,simple?1:3);} /* simples: mesma silhueta, menos vertice */
  function bx(w,h,d){return new THREE.BoxGeometry(w,h,d);}
  function sp(r){return new THREE.SphereGeometry(r,simple?10:16,simple?8:12);}
  function cy(rt,rbb,h,seg){return new THREE.CylinderGeometry(rt,rbb,h,seg||14);}
  /* carroceria esculpida */
  P.push(xformGeo(rb(W,bodyH,L,0.16),0,bodyY,0));
  P.push(xformGeo(rb(W*1.005,0.34,L*0.96,0.15),0,topY-0.10,0)); /* ombro */
  P.push(xformGeo(rb(W*0.94,bodyH*0.72,0.9,0.15),0,bodyY-0.09,L/2-0.13)); /* nariz */
  P.push(xformGeo(rb(W*0.92,0.16,1.35,0.07),0,topY+0.015,L/2-0.82,isSport?0.16:(isPickup||isPolice?0.04:0.10))); /* capo */
  if(isSport)P.push(xformGeo(rb(W*0.9,0.2,1.15,0.08),0,topY+0.02,-L/2+0.62,-0.10)); /* tampa do motor */
  else if(!isPickup)P.push(xformGeo(rb(W*0.94,0.15,1.0,0.06),0,topY+0.01,-L/2+0.58,-0.055)); /* tampa traseira */
  /* para-lamas, soleira, friso, macaneta e espelho TAMBEM no simples:
     a silhueta de Miami nao some no mobile, so o enfeite interno some */
  [-1,1].forEach(function(sd){
    [SPEC.wheelZ,-SPEC.wheelZ].forEach(function(wz){
      P.push(xformGeo(sp(0.5),sd*(W/2-0.13),SPEC.wheelR+0.26,wz,0,0,0,0.42,(SPEC.wheelR+0.24)/0.5,1.9));
      T.push(xformGeo(new THREE.CircleGeometry(SPEC.wheelR+0.1,simple?14:22,0,Math.PI),sd*(W/2-0.03),SPEC.wheelR,wz,0,sd*Math.PI/2,0)); /* caixa de roda (meio circulo) */
      if(isPickup||isPolice) /* alargador de para-lama da SUV/picape */
        T.push(xformGeo(new THREE.TorusGeometry(SPEC.wheelR+0.09,0.055,8,20,Math.PI),sd*(W/2+0.01),SPEC.wheelR,wz,0,sd*Math.PI/2,0));
    });
    T.push(xformGeo(rb(0.09,0.2,L*0.62,0.04),sd*(W/2-0.01),bodyY-bodyH/2+0.02,0)); /* soleira */
    C.push(xformGeo(bx(0.03,0.045,L*0.8),sd*(W/2+0.012),bodyY+0.1,0)); /* friso cromado */
    [SPEC.cabZ+0.55,SPEC.cabZ-0.5].forEach(function(dz){
      C.push(xformGeo(rb(0.04,0.05,0.24,0.02),sd*(W/2+0.02),topY-0.16,dz)); /* macanetas */
    });
    T.push(xformGeo(bx(0.02,bodyH*0.8,0.025),sd*(W/2+0.008),bodyY,SPEC.cabZ-0.02)); /* vinco da porta */
    var mirY=topY+SPEC.cabH*0.52,mirZ=SPEC.cabZ+SPEC.cabL/2-0.32;
    T.push(xformGeo(bx(0.17,0.05,0.06),sd*(W/2+0.02),mirY,mirZ));
    P.push(xformGeo(rb(0.1,0.19,0.29,0.04),sd*(W/2+0.13),mirY+0.03,mirZ));
    GL.push(xformGeo(bx(0.03,0.15,0.24),sd*(W/2+0.13),mirY+0.03,mirZ-0.155));
    if(isSport) /* entrada de ar lateral do supercarro */
      T.push(xformGeo(rb(0.06,0.3,0.72,0.05),sd*(W/2+0.01),bodyY+0.02,-0.95,0,0,sd*0.06));
    if(isPickup) /* estribo lateral cromado */
      C.push(xformGeo(rb(0.16,0.06,1.7,0.03),sd*(W/2+0.05),0.34,0.55));
  });
  /* cabine de vidro afunilada + interior */
  var cabH=SPEC.cabH,cabL=SPEC.cabL,cabZ=SPEC.cabZ;
  var cabY=topY+cabH/2-0.05;
  /* ITEM 01: cabine em 4 painéis de vidro separados (mesma silhueta
     afunilada da caixa antiga) — para-brisa laminado, laterais e
     traseiro temperados, cada um trinca/quebra por si (módulo 20) */
  var gY0=cabY-cabH/2,gY1=cabY+cabH/2,gXB=W*0.425,gXT=W*0.34;
  var gZF=cabZ+cabL/2,gZR=cabZ-cabL/2;
  var gZFT=gZF-(isSport?0.42:0.34)*(cabL/2.35),gZRT=gZR+SPEC.rearSlope*(cabL/2.35); /* SUV/picape: traseira quase vertical */
  glassPane(g,'shield',[[-gXB,gY0,gZF],[gXB,gY0,gZF],[gXT,gY1,gZFT],[-gXT,gY1,gZFT]],simple);
  glassPane(g,'rear',[[gXB,gY0,gZR],[-gXB,gY0,gZR],[-gXT,gY1,gZRT],[gXT,gY1,gZRT]],simple);
  glassPane(g,'sideL',[[-gXB,gY0,gZF],[-gXB,gY0,gZR],[-gXT,gY1,gZRT],[-gXT,gY1,gZFT]],simple);
  glassPane(g,'sideR',[[gXB,gY0,gZR],[gXB,gY0,gZF],[gXT,gY1,gZFT],[gXT,gY1,gZRT]],simple);
  P.push(xformGeo(rb(W*0.74,0.09,cabL*0.64,0.04),0,cabY+cabH/2+0.015,cabZ-0.06)); /* teto */
  if(isPolice||isPickup)[-1,1].forEach(function(sd) /* longarina de teto da SUV/picape */
    {C.push(xformGeo(cy(0.035,0.035,cabL*0.58,8),sd*W*0.3,cabY+cabH/2+0.1,cabZ-0.06,Math.PI/2));});
  if(!isSport&&!isTaxi) /* antena barbatana */
    P.push(xformGeo(rb(0.05,0.16,0.3,0.02),0,cabY+cabH/2+0.1,cabZ-cabL*0.3,-0.25));
  if(!simple)[-1,1].forEach(function(sd){
    P.push(xformGeo(bx(0.09,cabH*1.06,0.11),sd*W*0.375,cabY,cabZ+cabL/2-0.17,0.52,0,sd*0.10)); /* coluna A */
    P.push(xformGeo(bx(0.10,cabH*1.02,0.16),sd*W*0.375,cabY,cabZ-cabL/2+0.13,-0.38,0,sd*0.10)); /* coluna C */
    T.push(xformGeo(bx(0.06,cabH*0.94,0.07),sd*W*0.415,cabY,cabZ-0.05)); /* coluna B */
  });
  /* interior: painel, bancos, volante, console (só no detalhado) */
  if(!simple){
  IN.push(xformGeo(rb(W*0.78,0.30,0.42,0.08),0,topY+0.16,cabZ+cabL/2-0.42));
  IN.push(xformGeo(rb(0.34,0.30,0.85,0.06),0,topY+0.02,cabZ+0.05));
  [-0.42,0.42].forEach(function(sx){
    ST.push(xformGeo(rb(0.56,0.15,0.56,0.06),sx,topY+0.04,cabZ-0.08));
    ST.push(xformGeo(rb(0.56,cabH*0.80,0.15,0.06),sx,topY+cabH*0.38,cabZ-0.38,-0.16));
    ST.push(xformGeo(rb(0.34,cabH*0.24,0.12,0.05),sx,topY+cabH*0.84,cabZ-0.45,-0.16));
  });
  if(!isPickup){
    ST.push(xformGeo(rb(W*0.72,0.16,0.5,0.06),0,topY+0.05,cabZ-cabL/2+0.42));
    ST.push(xformGeo(rb(W*0.72,cabH*0.72,0.14,0.06),0,topY+cabH*0.38,cabZ-cabL/2+0.20,-0.14));
  }
  IN.push(xformGeo(new THREE.TorusGeometry(0.20,0.033,8,22),-0.42,topY+cabH*0.44,cabZ+cabL/2-0.62,1.15));
  }
  /* frente legivel por tipo, grade generica sem logo tambem no simples:
     seda/taxi ripas cromadas, viatura malha, picape grade alta,
     esportivo sem grade: tomada de ar baixa e larga de supercarro */
  var grilleKind=isPickup?'truck':(isPolice?'mesh':'slat');
  if(!isSport){
    var grille=new THREE.Mesh(new THREE.PlaneGeometry(isPickup?1.3:0.98,isPickup?0.52:0.36),grilleMats[grilleKind]);
    grille.position.set(0,bodyY-0.02,L/2+0.335);grille.rotation.x=-0.06;g.add(grille);
  }else{
    T.push(xformGeo(rb(1.5,0.3,0.1,0.05),0,0.36,L/2+0.28));      /* tomada de ar */
    C.push(xformGeo(bx(1.54,0.05,0.06),0,0.53,L/2+0.31));        /* labio cromado */
    [-1,1].forEach(function(sd) /* canards */
      {T.push(xformGeo(rb(0.34,0.04,0.3,0.02),sd*0.86,0.42,L/2+0.24,0,sd*0.3,sd*-0.12));});
  }
  var bumpY=bodyY-bodyH/2+0.06;
  T.push(xformGeo(rb(W*0.99,0.24,0.2,0.07),0,bumpY,L/2+0.16));   /* para-choques */
  T.push(xformGeo(rb(W*0.99,0.24,0.2,0.07),0,bumpY,-L/2-0.02));
  if(!isSport)T.push(xformGeo(rb(1.15,0.18,0.08,0.04),0,bumpY-0.02,L/2+0.27)); /* entrada de ar baixa */
  /* assinatura de farol/lanterna por categoria */
  var headW=isSport?0.52:(isPickup?0.4:0.46),headH=isPickup?0.34:(isSport?0.11:0.15);
  var tailW=isPickup||isPolice?0.2:0.46,tailH=isPickup||isPolice?0.42:0.15;
  [-1,1].forEach(function(sd){
    var hx=sd*(W/2-headW/2-0.08);
    T.push(xformGeo(rb(headW+0.08,headH+0.07,0.1,0.05),hx,bodyY+0.05,L/2+0.26,0,sd*-0.1,isSport?sd*-0.1:0));
    HL.push(xformGeo(rb(headW,headH,0.06,0.05),hx,bodyY+0.05,L/2+0.315,0,sd*-0.1,isSport?sd*-0.1:0));
    HL.push(xformGeo(bx(headW,0.045,0.04),hx,bodyY+0.05+headH/2+0.05,L/2+0.3,0,sd*-0.1,0)); /* DRL */
    if(!simple)HL.push(xformGeo(cy(0.075,0.075,0.05,14),sd*(W/2-0.24),bumpY,L/2+0.27,Math.PI/2)); /* neblina */
    var tx=sd*(W/2-tailW/2-0.08);
    TL.push(xformGeo(rb(tailW,tailH,0.07,0.05),tx,bodyY+0.1,-L/2-0.045));
  });
  if(isSport||type==='sedan'){ /* barra traseira partida: para antes da placa */
    TL.push(xformGeo(bx(0.3,0.07,0.06),-0.44,bodyY+0.1,-L/2-0.05));
    TL.push(xformGeo(bx(0.3,0.07,0.06),0.44,bodyY+0.1,-L/2-0.05));
  }
  if(isPickup)for(var ml=-1;ml<=1;ml++) /* luzinhas de teto da picape */
    HL.push(xformGeo(bx(0.12,0.05,0.05),ml*0.42,cabY+cabH/2+0.08,cabZ+cabL/2-0.28));
  /* placas + escapamento sempre (frente baixa, traseira sob a barra) */
  var plateFY=isSport?0.36:bumpY;
  T.push(xformGeo(rb(0.6,0.23,0.03,0.015),0,plateFY,L/2+0.335));
  var plateF=new THREE.Mesh(new THREE.PlaneGeometry(0.54,0.17),matPlate);
  plateF.position.set(0,plateFY,L/2+0.355);g.add(plateF);
  T.push(xformGeo(rb(0.6,0.23,0.03,0.015),0,bodyY-0.14,-L/2-0.04));
  var plateR=new THREE.Mesh(new THREE.PlaneGeometry(0.54,0.17),matPlate);
  plateR.position.set(0,bodyY-0.14,-L/2-0.07);plateR.rotation.y=Math.PI;g.add(plateR);
  var exhX=isSport?[-0.72,-0.5,0.5,0.72]:(isPickup?[0.68]:[-0.62,0.62]); /* quad no esportivo */
  exhX.forEach(function(ex){
    C.push(xformGeo(cy(0.06,0.065,0.32,12),ex,0.27,-L/2-0.1,Math.PI/2));
    T.push(xformGeo(cy(0.045,0.045,0.34,10),ex,0.27,-L/2-0.1,Math.PI/2));
  });
  if(isSport){
    T.push(xformGeo(rb(W*0.98,0.08,0.48,0.03),0,topY+0.42,-L/2+0.14,-0.12)); /* asa Ocean Drive */
    [-1,1].forEach(function(sd){
      T.push(xformGeo(rb(0.05,0.28,0.52,0.02),sd*W*0.47,topY+0.38,-L/2+0.14));
      P.push(xformGeo(bx(0.11,0.4,0.28),sd*0.68,topY+0.18,-L/2+0.2,0.15));
      T.push(xformGeo(rb(0.34,0.05,0.55,0.02),sd*0.48,topY+0.1,L/2-0.95,0.16)); /* respiro do capo */
    });
    var stripeMat=stdMat(0xe6ded2,.5); /* branco quente: faixa não vira slab estourado no sol */
    var ST2=[];
    ST2.push(xformGeo(bx(0.52,0.035,1.5),0,topY+0.10,L/2-0.85,0.10));
    ST2.push(xformGeo(bx(0.52,0.035,cabL*0.6),0,cabY+cabH/2+0.07,cabZ-0.06));
    ST2.push(xformGeo(bx(0.52,0.035,1.05),0,topY+0.10,-L/2+0.58,-0.055));
    var stripeMesh=mergedMesh(ST2,stripeMat,false);if(stripeMesh)g.add(stripeMesh); /* faixa tambem no simples */
    T.push(xformGeo(rb(W*0.9,0.16,0.5,0.04),0,0.2,-L/2+0.05,0.18)); /* difusor */
    T.push(xformGeo(rb(W*1.0,0.1,0.42,0.03),0,0.17,L/2+0.22)); /* splitter */
  }
  if(isPickup){
    /* cacamba funda com borda, piso, tampa e engate */
    var bedZ=-L/2+1.18,bedTop=topY+0.18;
    [-1,1].forEach(function(sd){
      P.push(xformGeo(rb(0.1,0.56,2.25,0.04),sd*(W/2-0.06),bedTop-0.28,bedZ));
      C.push(xformGeo(bx(0.14,0.06,2.3),sd*(W/2-0.06),bedTop+0.02,bedZ)); /* borda cromada */
    });
    P.push(xformGeo(rb(W*0.94,0.56,0.1,0.04),0,bedTop-0.28,-L/2+0.08));   /* tampa */
    T.push(xformGeo(bx(W*0.86,0.08,2.2),0,bedTop-0.52,bedZ));             /* piso */
    C.push(xformGeo(bx(0.5,0.06,0.05),0,bedTop-0.12,-L/2+0.01));          /* macaneta da tampa */
    T.push(xformGeo(bx(0.16,0.16,0.34),0,0.34,-L/2-0.16));               /* engate */
    [-1,1].forEach(function(sd){ /* santo-antonio cromado */
      C.push(xformGeo(cy(0.045,0.045,0.9,10),sd*0.8,bedTop+0.22,cabZ-cabL/2-0.16,0.35,0,sd*0.06));
    });
    C.push(xformGeo(cy(0.045,0.045,1.64,10),0,bedTop+0.62,cabZ-cabL/2-0.32,0,0,Math.PI/2));
  }
  if(isPolice){
    var bandMesh=mergedMesh([xformGeo(rb(W+0.03,0.4,L*0.97,0.1),0,bodyY-0.06,0)],navy);
    if(bandMesh)g.add(bandMesh);
    [-1,1].forEach(function(sd){
      var decal=new THREE.Mesh(new THREE.PlaneGeometry(2.05,0.51),
        new THREE.MeshBasicMaterial({map:policeDoorTex,transparent:true}));
      decal.position.set(sd*(W/2+0.035),bodyY+0.16,-0.05);
      decal.rotation.y=sd*Math.PI/2;g.add(decal);
    });
    T.push(xformGeo(rb(1.5,0.44,0.16,0.05),0,0.56,L/2+0.38)); /* para-choque de empurrar */
    [-0.55,0.55].forEach(function(bx2){
      T.push(xformGeo(bx(0.14,0.54,0.14),bx2,0.56,L/2+0.32));
    });
    /* holofote na coluna A + faixa no capo */
    C.push(xformGeo(cy(0.09,0.11,0.16,10),-(W/2+0.06),topY+cabH*0.62,cabZ+cabL/2-0.3,0,0,Math.PI/2));
    var hoodBand=mergedMesh([xformGeo(bx(0.7,0.03,1.2),0,topY+0.09,L/2-0.85,0.04)],navy,false);
    if(hoodBand)g.add(hoodBand);
    var barBase=box(1.3,0.13,0.44,trim,0,cabY+cabH/2+0.12,cabZ-0.05,g);
    var redMat=new THREE.MeshBasicMaterial();redMat.color.setRGB(2.2,0.2,0.3);
    var blueMat=new THREE.MeshBasicMaterial();blueMat.color.setRGB(0.25,0.55,2.4);
    var redL=box(0.58,0.21,0.38,redMat,-0.33,cabY+cabH/2+0.28,cabZ-0.05,g);
    var blueL=box(0.58,0.21,0.38,blueMat,0.33,cabY+cabH/2+0.28,cabZ-0.05,g);
    redL.castShadow=blueL.castShadow=false;
    g.userData.redL=redL;g.userData.blueL=blueL;
    var sirenGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,80,120,0.85)','rgba(80,120,255,0.45)'),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    sirenGlow.scale.set(5.2,2.6,1);sirenGlow.position.y=cabY+cabH/2+0.42;g.add(sirenGlow);
    g.userData.sirenGlow=sirenGlow;
  }
  if(isTaxi){
    [-1,1].forEach(function(sd){
      var chk=new THREE.Mesh(new THREE.PlaneGeometry(L*0.82,0.24),
        new THREE.MeshBasicMaterial({map:checkerTex}));
      chk.position.set(sd*(W/2+0.028),bodyY-0.16,0);chk.rotation.y=sd*Math.PI/2;g.add(chk);
      var door=new THREE.Mesh(new THREE.PlaneGeometry(1.9,0.59),
        new THREE.MeshBasicMaterial({map:taxiDoorTex,transparent:true}));
      door.position.set(sd*(W/2+0.032),bodyY+0.14,-0.05);
      door.rotation.y=sd*Math.PI/2;g.add(door);
    });
    var signBox=new THREE.Mesh(rb(0.92,0.34,0.44,0.06),
      new THREE.MeshBasicMaterial({map:taxiSignTex}));
    signBox.material.color.setRGB(1.5,1.42,1.2);
    signBox.position.set(0,cabY+cabH/2+0.28,cabZ-0.05);g.add(signBox);
    T.push(xformGeo(bx(0.7,0.08,0.3),0,cabY+cabH/2+0.09,cabZ-0.05));
  }
  /* funde e monta */
  [[P,paint,true],[T,trim,true],[C,chrome,false],[IN,cabinDark,false],[ST,seatMat,false]].forEach(function(pair){
    var m=mergedMesh(pair[0],pair[1],pair[2]);if(m)g.add(m);
  });
  var glassMesh=mergedMesh(GL,matGlass,false); /* só o espelho dos retrovisores; painéis já registrados */
  if(glassMesh){glassMesh.castShadow=false;g.add(glassMesh);(g.userData.glass=g.userData.glass||[]).push(glassMesh);}
  var hlMesh=mergedMesh(HL,matHeadlight,false);if(hlMesh)g.add(hlMesh);
  var tlMesh=mergedMesh(TL,tailMat,false);if(tlMesh)g.add(tlMesh);
  g.userData.tailMat=tailMat;
  /* sombra de contato + feixe do farol + brilhos */
  var blob=makeBlob(W+0.85,L+1.15,0.52);blob.position.y=0.07;blob.userData.noDeform=true;g.add(blob);g.userData.blob=blob;
  if(isSport){ /* neon embaixo, assinatura da noite de Miami */
    var glow=new THREE.Mesh(new THREE.PlaneGeometry(W+0.7,L+0.5),
      new THREE.MeshBasicMaterial({map:blobTex,color:0xff2e88,transparent:true,opacity:0.34,
        depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.rotation.x=-Math.PI/2;glow.position.y=0.09;glow.renderOrder=2;
    glow.userData.noDeform=true;g.add(glow);g.userData.underglow=glow;
  }
  var beam=new THREE.Mesh(new THREE.ConeGeometry(1.5,7.5,18,1,true),
    new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0.055,depthWrite:false,
      side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  beam.rotation.x=-Math.PI/2;beam.position.set(0,0.52,L/2+3.7);beam.scale.x=1.12;beam.renderOrder=3;
  if(!simple)g.add(beam);
  if(!simple)[-0.63,0.63].forEach(function(hx){
    var hg=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,238,190,0.9)','rgba(255,190,110,0.35)'),
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.55}));
    hg.scale.set(1.15,0.8,1);hg.position.set(hx,bodyY+0.05,L/2+0.42);g.add(hg);
  });
  var tg=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,70,90,0.8)','rgba(255,40,70,0.3)'),
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0.5}));
  tg.scale.set(1.6,0.6,1);tg.position.set(0,bodyY+0.10,-L/2-0.22);if(!simple)g.add(tg);
  g.userData.tailGlow=simple?null:tg;
  /* rodas grandes por categoria, aro desenhado (frente primeiro: direcao) */
  var wheels=[],wheelX=W/2-SPEC.wheelW/2+0.03;
  [[-wheelX,SPEC.wheelZ],[wheelX,SPEC.wheelZ],[-wheelX,-SPEC.wheelZ],[wheelX,-SPEC.wheelZ]].forEach(function(p){
    var wg=new THREE.Group();wg.position.set(p[0],SPEC.wheelR,p[1]);
    var tire=wheelMesh(SPEC.wheelR,SPEC.wheelW,simple,type);
    tire.rotation.z=Math.PI/2;tire.castShadow=true;wg.add(tire);
    g.add(wg);wheels.push(wg);
  });
  g.userData.wheels=wheels;g.userData.type=type;g.userData.paint=paint;
  g.userData.dims={len:L+0.5,wid:W+0.22,height:cabY+cabH/2+0.12};
  g.userData.exhaust=isSport?[[-0.61,0.27,-L/2-0.28],[0.61,0.27,-L/2-0.28]]
    :(isPickup?[[0.68,0.27,-L/2-0.28]]:[[-0.62,0.27,-L/2-0.28],[0.62,0.27,-L/2-0.28]]);
  return g;
}
var cars=[];
function makeCarLodProxy(type,mesh){
  /* longe mantem a silhueta do tipo (nao vira caixa generica):
     corpo + cabine na posicao certa + rodas + assinatura fundidos */
  var proxy=new THREE.Group();
  var proxyPaint=new THREE.MeshLambertMaterial({color:mesh.userData.paint.color.getHex()});
  var pd=mesh.userData.dims||{len:4.6,wid:1.95,height:1.5};
  var dark=new THREE.MeshLambertMaterial({color:0x16181f});
  var glassM=new THREE.MeshLambertMaterial({color:0x1a3350});
  function bx(w,h,d){return new THREE.BoxGeometry(w,h,d);}
  var paintParts=[],darkParts=[],glassParts=[];
  if(type==='moto'){
    paintParts.push(xformGeo(bx(0.42,0.5,1.5),0,0.78,0.05));
    darkParts.push(xformGeo(bx(0.3,0.72,0.3),0,0.37,0.98));
    darkParts.push(xformGeo(bx(0.3,0.72,0.3),0,0.37,-0.92));
  }else if(type==='food'||type==='tow'){
    paintParts.push(xformGeo(bx(pd.wid*0.94,pd.height*0.52,pd.len*0.3),0,pd.height*0.42,pd.len*0.32));
    if(type==='food')paintParts.push(xformGeo(bx(pd.wid,pd.height*0.78,pd.len*0.68),0,pd.height*0.55,-pd.len*0.14));
    else darkParts.push(xformGeo(bx(pd.wid,0.2,pd.len*0.6),0,pd.height*0.45,-pd.len*0.18));
    glassParts.push(xformGeo(bx(pd.wid*0.82,pd.height*0.3,0.1),0,pd.height*0.66,pd.len*0.46));
    [[-0.42,0.34],[0.42,0.34],[-0.42,-0.3],[0.42,-0.3]].forEach(function(q){
      darkParts.push(xformGeo(bx(0.34,0.84,0.84),q[0]*pd.wid,0.42,q[1]*pd.len));});
  }else{
    var cabLen=type==='pickup'?pd.len*0.34:(type==='police'?pd.len*0.5:pd.len*0.46);
    var cabZ=type==='pickup'?pd.len*0.16:(type==='sport'?-pd.len*0.07:-pd.len*0.03);
    paintParts.push(xformGeo(bx(pd.wid,pd.height*0.46,pd.len*0.96),0,pd.height*0.34,0));
    glassParts.push(xformGeo(bx(pd.wid*0.84,pd.height*0.4,cabLen),0,pd.height*0.74,cabZ));
    paintParts.push(xformGeo(bx(pd.wid*0.72,0.09,cabLen*0.66),0,pd.height*0.95,cabZ));
    if(type==='sport')darkParts.push(xformGeo(bx(pd.wid*0.98,0.09,0.44),0,pd.height*0.82,-pd.len*0.46));
    if(type==='pickup')paintParts.push(xformGeo(bx(pd.wid*0.96,pd.height*0.3,pd.len*0.42),0,pd.height*0.52,-pd.len*0.27));
    var wr=type==='pickup'||type==='police'?0.44:0.38;
    [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(function(q){
      darkParts.push(xformGeo(bx(0.3,wr*2,wr*2),q[0]*(pd.wid/2-0.16),wr,q[1]*pd.len*0.31));});
  }
  [[paintParts,proxyPaint],[darkParts,dark],[glassParts,glassM]].forEach(function(pair){
    var m=mergedMesh(pair[0],pair[1],false);if(m){m.castShadow=false;proxy.add(m);}
  });
  if(type==='police'||type==='taxi'||type==='tow'){
    var pBar=new THREE.Mesh(new THREE.BoxGeometry(1.25,0.24,0.42),
      new THREE.MeshBasicMaterial({color:type==='police'?0xff3355:(type==='taxi'?0xfff3c4:0xffb03a)}));
    pBar.position.set(0,pd.height+0.08,type==='tow'?pd.len*0.3:-0.1);proxy.add(pBar);
  }
  var pBlob=makeBlob(pd.wid+0.85,pd.len+1.1,0.5);pBlob.position.y=0.07;proxy.add(pBlob);
  proxy.visible=false;proxy.userData.noDeform=true;mesh.add(proxy);
  mesh.userData.lodProxyPaint=proxyPaint;
  return proxy;
}
function addCar(type,color,x,z,heading,mode){
  /* otimização: só o 1º carro (o da Lúcia, da cutscene) nasce detalhado;
     os outros nascem simples e ganham interior quando o jogador entra */
  var detail=(SETTINGS.allDetailed||cars.length===0)?'full':'simple';
  var mesh=makeCar(type,color,detail);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;scene.add(mesh);
  if(cars.length>0){
    /* LOD do carro: longe vira 2 caixinhas. O carro do herói (1º) fica
       fora: a cutscene mexe na visibilidade dele. */
    lodRegister(mesh,{near:120,hide:520,dynamic:true,proxy:makeCarLodProxy(type,mesh)});
  }
  var car={mesh:mesh,type:type,x:x,z:z,heading:heading,speed:0,steer:0,mode:mode||'parked',
    health:100,fuel:rand(45,100),color:color,path:null,pathIdx:0,crashCd:0,owner:null,
    paintMat:mesh.userData.paint,ownedId:null,detail:detail,super:false,
    dims:mesh.userData.dims||{len:4.9,wid:2.1,height:1.55},
    dmg:{front:0,left:0,right:0,rear:0,roof:0},rollAngle:0,rollVel:0,flipped:false,
    airY:0,vy:0,pitchAir:0,burning:0,exhaustAcc:rand(0,0.2)};
  cars.push(car);return car;
}
/* troca o nível de detalhe de um carro no lugar (entrar = detalhado com
   interior; sair com a otimização ligada = volta a ser simples) */

/* ============ SUSPENSÃO E ROTAÇÃO CONFORME O TERRENO ============
   Amostra a altura do chão em cada roda. Pitch (frente/trás) e roll
   (esquerda/direita) vêm das rodas, não do centro: em ladeira lateral o
   carro inclina junto, em crista ele acompanha a curva do chão.
   Altura da carroceria = a maior exigência entre as rodas, então nenhuma
   roda afunda na terra; a suspensão visual de cada roda estica/comprime
   pra encostar na superfície sem flutuar.
   quality 2 = jogador (molas com amortecimento, mergulho na freada,
   cabrada na aceleração, inclinação na curva, rodas acompanhando);
   quality 1 = NPC (pitch/roll suavizados, sem molas — otimização);
   quality 0 = estacionado (assenta na hora). */
function carWheelGrounds(car){
  var wheels=car.mesh.userData.wheels||[];
  var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
  var rx=Math.cos(car.heading),rz=-Math.sin(car.heading);
  var out=[];
  for(var i=0;i<wheels.length;i++){
    var w=wheels[i];
    if(w.userData.baseY===undefined)w.userData.baseY=w.position.y;
    var wx=car.x+rx*w.position.x+fx*w.position.z;
    var wz=car.z+rz*w.position.x+fz*w.position.z;
    out.push({lx:w.position.x,lz:w.position.z,g:groundHeight(wx,wz),wheel:w});
  }
  return out;
}
function alignCarToTerrain(car,dt,quality,opts){
  opts=opts||{};
  var wg=carWheelGrounds(car);
  if(!wg.length)return groundHeight(car.x,car.z);
  var fSum=0,fN=0,rSum=0,rN=0,lSum=0,lN=0,rtSum=0,rtN=0,fz=0,rz2=0,lx=0,rx2=0;
  wg.forEach(function(o){
    if(o.lz>0.2){fSum+=o.g;fN++;fz=Math.max(fz,o.lz);}
    else if(o.lz<-0.2){rSum+=o.g;rN++;rz2=Math.min(rz2,o.lz);}
    if(o.lx<-0.2){lSum+=o.g;lN++;lx=Math.min(lx,o.lx);}
    else if(o.lx>0.2){rtSum+=o.g;rtN++;rx2=Math.max(rx2,o.lx);}
  });
  var wheelBase=Math.max(1.2,fz-rz2),track=Math.max(0.8,rx2-lx);
  var slope=(fN&&rN)?Math.atan2(fSum/fN-rSum/rN,wheelBase):0;
  var side=(lN&&rtN)?Math.atan2(rtSum/rtN-lSum/lN,track):0;
  var pitchT=clamp(-(slope+(opts.dive||0)),-0.62,0.62);   /* rotation.x */
  var rollT=clamp(side+(opts.lean||0),-0.62,0.62);        /* rotation.z */
  if(!car.susp)car.susp={pitch:pitchT,roll:rollT,pVel:0,rVel:0,bodyY:null,yVel:0};
  var sp=car.susp;
  if(quality===2&&dt>0){
    /* molas da carroceria: pitch e roll perseguem o terreno com peso */
    var kp=54,cp=9.6,kr=46,cr=8.8;
    sp.pVel+=((pitchT-sp.pitch)*kp-sp.pVel*cp)*dt;
    sp.pitch+=sp.pVel*dt;
    sp.rVel+=((rollT-sp.roll)*kr-sp.rVel*cr)*dt;
    sp.roll+=sp.rVel*dt;
    sp.pitch=clamp(sp.pitch,-0.75,0.75);sp.roll=clamp(sp.roll,-0.75,0.75);
  }else if(quality===1&&dt>0){
    var k=1-Math.pow(0.0006,dt);
    sp.pitch=lerp(sp.pitch,pitchT,k);
    sp.roll=lerp(sp.roll,rollT,k);
    sp.pVel=sp.rVel=0;
  }else{
    sp.pitch=pitchT;sp.roll=rollT;sp.pVel=sp.rVel=0;
  }
  var pitch=sp.pitch+(opts.extraPitch||0);
  var roll=sp.roll+(car.rollAngle||0)+(opts.extraRoll||0);
  /* altura que apoia TODAS as rodas sem afundar nenhuma */
  var sinP=Math.sin(pitch),sinR=Math.sin(roll),cosP=Math.cos(pitch);
  var required=-1e9;
  wg.forEach(function(o){
    var off=o.lx*sinR*cosP-o.lz*sinP; /* altura do fundo da roda vs centro */
    required=Math.max(required,o.g-off);
  });
  required+=opts.lift||0;
  var bodyY;
  if(quality===2&&dt>0){
    if(sp.bodyY===null||!isFinite(sp.bodyY))sp.bodyY=required;
    /* mola vertical: sobe na hora quando o chão empurra (nunca afunda),
       desce com amortecimento quando o chão cai (crista/lombada) */
    sp.yVel+=((required-sp.bodyY)*150-sp.yVel*17)*dt;
    sp.bodyY+=sp.yVel*dt;
    if(sp.bodyY<required-0.012){sp.bodyY=required-0.012;if(sp.yVel<0)sp.yVel=0;}
    if(sp.bodyY>required+0.34){sp.bodyY=required+0.34;sp.yVel=Math.min(sp.yVel,0);}
    bodyY=sp.bodyY;
  }else{
    sp.bodyY=required;sp.yVel=0;bodyY=required;
  }
  car.mesh.rotation.order='YXZ';
  car.mesh.rotation.set(pitch,car.heading,roll);
  car.mesh.position.set(car.x,bodyY+(opts.airY||0)+(opts.bobY||0),car.z);
  /* rodas acompanham a superfície: esticam/comprimem dentro do curso */
  wg.forEach(function(o){
    var w=o.wheel;
    if(quality===2&&!(opts.airY>0.05)&&Math.abs(car.rollAngle||0)<0.5){
      var off=o.lx*sinR*cosP-o.lz*sinP;
      var delta=clamp(o.g-(bodyY+off),-0.26,0.10);
      var target=w.userData.baseY+delta;
      w.position.y=lerp(w.position.y,target,dt>0?1-Math.pow(1e-9,dt):1);
    }else{
      w.position.y=w.userData.baseY;
    }
  });
  /* sombra de contato fica NO CHÃO quando o carro voa (rampa/capotagem):
     desce o blob pelo airY, espalha e enfraquece com a altura — sombra
     colada no carro no ar é o que fazia parecer flutuando */
  var blob=car.mesh.userData.blob;
  if(blob){
    var air=Math.max(0,opts.airY||0);
    if(blob.userData.baseScaleX===undefined){
      blob.userData.baseScaleX=blob.scale.x;blob.userData.baseScaleY=blob.scale.y;
      blob.userData.groundY=blob.position.y;
    }
    blob.position.y=blob.userData.groundY-air;
    var spread=1+Math.min(0.55,air*0.09);
    blob.scale.set(blob.userData.baseScaleX*spread,blob.userData.baseScaleY*spread,1);
    var entry=blob.userData.blobEntry;
    if(entry){
      var k=clamp(1-air*0.16,0.32,1);
      if(Math.abs((entry.airK===undefined?1:entry.airK)-k)>0.02){
        entry.airK=k;
        entry.mat.opacity=clamp(entry.base*contactShadowFactor()*k,0,0.92);
      }
    }
  }
  car._bodyY=bodyY;
  return bodyY;
}

function setCarDetail(car,full){
  var want=full?'full':'simple';
  if(!car||car.detail===want)return;
  var old=car.mesh;
  var mesh=makeCar(car.type,car.color,want);
  mesh.position.copy(old.position);mesh.rotation.copy(old.rotation);
  mesh.visible=old.visible;
  scene.add(mesh);
  for(var i=0;i<lodItems.length;i++){
    if(lodItems[i].obj===old){
      lodItems[i].obj=mesh;
      lodItems[i].proxy=makeCarLodProxy(car.type,mesh);
      lodItems[i].state=-1;
    }
  }
  var occupants=car.occupantGroup;
  if(occupants&&occupants.parent)occupants.parent.remove(occupants);
  scene.remove(old);
  old.traverse(function(o){if(o.geometry)o.geometry.dispose();});
  if(occupants)mesh.add(occupants); /* gente dentro continua na troca de detalhe */
  if(old.userData.paint)old.userData.paint.dispose();
  if(old.userData.tailMat)old.userData.tailMat.dispose();
  car.mesh=mesh;car.paintMat=mesh.userData.paint;car.detail=want;
  car.dims=mesh.userData.dims||car.dims;
  if(typeof applyDentVisual==='function')applyDentVisual(car);
  lodTimer=0;
}
function applyVehOpt(){
  cars.forEach(function(c){
    var full=SETTINGS.allDetailed||c===heroCar||c.super||(typeof P!=='undefined'&&P.inCar===c);
    setCarDetail(c,full);
  });
}
/* hero sports car near spawn (Avenida da Praia) + parked cars */
var heroCar=addCar('sport',0xff2e5a,-42,100,2.43,'parked');
addCar('taxi',0xffc93e,-62,124,2.43,'parked');
var parkedSpots=[[-41,36],[39,-24],[-81,66],[-161,-36],[79,-84],[-201,36],[119,-54],[-121,-84],[159,-24],[-41,-114],[199,-74],[24,66]];
parkedSpots.slice(0,9).forEach(function(sp,i){
  var pt=pick(['sedan','sedan','pickup','pickup','sport']);
  addCar(pt,pickCarPaint(pt),sp[0],sp[1],pick([0,Math.PI/2,Math.PI,-Math.PI/2]),'parked');
});
/* variedades novas espalhadas: motos, food truck e guincho pra roubar/dirigir */
addCar('moto',0xff2e5a,-38,96,2.43,'parked');
addCar('moto',0x22d3ee,28,26,0.6,'parked');
addCar('moto',0xffd23e,-78,-14,Math.PI/2,'parked');
addCar('food',0xff7a3e,34,44,2.2,'parked');       /* food truck na praça/praia */
addCar('food',0x12b5a5,-118,86,1.1,'parked');
addCar('tow',0xffb03a,162,-56,Math.PI,'parked');  /* guincho na oficina */
addCar('tow',0xf2f2f2,-196,-58,0.4,'parked');     /* guincho perto do posto */
/* traffic loops around blocks dos bairros da planta */
function blockLoop(cx,cz,dir){
  var rx=20,rz=15,pts=[];
  var corners=[[cx-rx,cz-rz],[cx+rx,cz-rz],[cx+rx,cz+rz],[cx-rx,cz+rz]];
  if(dir<0)corners.reverse();
  return corners;
}
var trafficLoops=[blockLoop(-25,-13,1),blockLoop(55,-43,-1),blockLoop(-105,47,-1),blockLoop(135,-73,1),blockLoop(-65,-73,1),blockLoop(-185,77,-1)];
trafficLoops.forEach(function(loop,i){
  for(var k=0;k<(PERF.weak?1:(i%2?1:2));k++){
    var start=loop[(i+k*2)%4];
    var tt=pick(['sedan','sedan','sedan','pickup','pickup','taxi','sport','moto','food','tow']);
    var car=addCar(tt,pickCarPaint(tt),start[0]+rand(-3,3),start[1]+rand(-3,3),0,'traffic');
    car.path=loop;car.pathIdx=((i+k*2)%4+1)%4;car.cruise=rand(8.5,12.5);
  }
});

/* farol de verdade: um SpotLight so, colado no carro que o jogador dirige */
var headSpot=new THREE.SpotLight(0xffe2b0,320,58,0.46,0.6,1.55);
headSpot.visible=false;scene.add(headSpot);scene.add(headSpot.target);
function updateHeadSpot(){
  if(typeof P==='undefined'||!P.inCar||P.dead){headSpot.visible=false;return;}
  var car=P.inCar;
  headSpot.visible=true;
  headSpot.position.set(car.x+Math.sin(car.heading)*2.2,groundHeight(car.x,car.z)+0.85,car.z+Math.cos(car.heading)*2.2);
  headSpot.target.position.set(car.x+Math.sin(car.heading)*26,groundHeight(car.x+Math.sin(car.heading)*26,car.z+Math.cos(car.heading)*26)+0.2,car.z+Math.cos(car.heading)*26);
}
/* pickups: cash, health, armor */
var pickups=[];
function addPickup(kind,x,z){
  var g=new THREE.Group();g.position.set(x,groundHeight(x,z)+1,z);
  var core;
  if(kind==='cash'){
    core=box(0.85,0.4,0.55,new THREE.MeshStandardMaterial({color:0x1e9e5a,roughness:.6,emissive:0x1e9e5a,emissiveIntensity:.35}),0,0,0,g);
    box(0.87,0.14,0.2,new THREE.MeshBasicMaterial({color:0xfff3c4}),0,0.05,0,g).castShadow=false;
  }else if(kind==='health'){
    core=box(0.7,0.7,0.25,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5}),0,0,0,g);
    box(0.5,0.16,0.27,new THREE.MeshBasicMaterial({color:0xff2244}),0,0,0,g).castShadow=false;
    box(0.16,0.5,0.27,new THREE.MeshBasicMaterial({color:0xff2244}),0,0,0,g).castShadow=false;
  }else{
    core=new THREE.Mesh(new THREE.OctahedronGeometry(0.5),new THREE.MeshStandardMaterial({color:0x3ea6ff,roughness:.2,metalness:.6,emissive:0x2266ff,emissiveIntensity:.5,flatShading:true}));
    core.castShadow=true;g.add(core);
  }
  var glowCols={cash:'rgba(160,255,190,0.8)',health:'rgba(255,170,190,0.85)',armor:'rgba(160,210,255,0.85)'};
  var glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(glowCols[kind]||glowCols.cash,'rgba(255,255,255,0.12)'),transparent:true,depthWrite:false}));
  glow.scale.set(3.0,3.0,1);g.add(glow);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(0.95,0.07,8,28),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0.85,depthWrite:false}));
  ring.material.color.setHex(kind==='cash'?0x2eff8a:(kind==='health'?0xff5a7a:0x3ea6ff)).multiplyScalar(1.5);
  ring.rotation.x=Math.PI/2;ring.position.y=-0.88;g.add(ring);
  g.userData.ring=ring;
  scene.add(g);
  pickups.push({kind:kind,mesh:g,x:x,z:z,taken:false,respawn:0});
}
[[24,26],[6,8],[-52,112],[80,44],[160,-64],[272,6],[-185,-64],[15,-118],[-218,16],[195,-74],[-82,158],[124,45]].forEach(function(p){addPickup('cash',p[0],p[1]);});
addPickup('health',24,8);addPickup('health',-52,82);addPickup('armor',6,26);addPickup('armor',52,-62);

/* objective marker */
var marker=new THREE.Group();
var beamTex=(function(){
  var cv=document.createElement('canvas');cv.width=32;cv.height=256;
  var g=cv.getContext('2d');
  var gr=g.createLinearGradient(0,256,0,0);
  gr.addColorStop(0,'rgba(255,210,62,0.85)');gr.addColorStop(0.35,'rgba(255,190,60,0.38)');
  gr.addColorStop(1,'rgba(255,180,60,0)');
  g.fillStyle=gr;g.fillRect(0,0,32,256);
  return new THREE.CanvasTexture(cv);
})();
var markerBeam=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,26,24,1,true),
  new THREE.MeshBasicMaterial({map:beamTex,transparent:true,opacity:0.55,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
markerBeam.position.y=13;marker.add(markerBeam);
var markerRing=new THREE.Mesh(new THREE.TorusGeometry(2.6,0.16,10,40),new THREE.MeshBasicMaterial());
markerRing.material.color.setRGB(2.0,1.6,0.4);
markerRing.rotation.x=Math.PI/2;markerRing.position.y=0.35;marker.add(markerRing);
var markerIcon=new THREE.Mesh(new THREE.OctahedronGeometry(0.85),new THREE.MeshBasicMaterial());
markerIcon.material.color.setRGB(2.1,1.75,0.7);
markerIcon.position.y=4.2;marker.add(markerIcon);
scene.add(marker);
/* poeira/polen dourado no ar: profundidade no primeiro plano, custo minimo */
var motes=(function(){
  var N=240,pos=new Float32Array(N*3);
  for(var i=0;i<N;i++){
    pos[i*3]=rand(-48,48);pos[i*3+1]=rand(0.4,24);pos[i*3+2]=rand(-48,48);
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var pts=new THREE.Points(geo,new THREE.PointsMaterial({map:glowTexture('rgba(255,220,170,0.9)','rgba(255,180,120,0.3)'),
    size:0.32,sizeAttenuation:true,transparent:true,opacity:0.5,depthWrite:false,blending:THREE.AdditiveBlending}));
  pts.frustumCulled=false;scene.add(pts);
  return pts;
})();
function updateMotes(dt,time){
  motes.visible=qIndex>=2&&!PERF.weak&&!PERF.mid;
  if(!motes.visible)return;
  motes.position.set(camera.position.x,groundHeight(camera.position.x,camera.position.z),camera.position.z);
  motes.rotation.y=time*0.008;
  motes.position.y+=Math.sin(time*0.35)*0.5;
}
/* lens flare do sol: fantasmas alinhados pelo centro da tela */
var flareEl=$('flare'),flareParts=flareEl?flareEl.children:[];
var flareVec=new THREE.Vector3();
function updateFlare(){
  if(!flareEl)return;
  if(qIndex<2||PERF.weak||PERF.mid){flareEl.style.opacity=0;return;}
  flareVec.set(camera.position.x+880,camera.position.y+115,camera.position.z-380).project(camera);
  if(flareVec.z>1||flareVec.x<-1.25||flareVec.x>1.25||flareVec.y<-1.25||flareVec.y>1.25){
    flareEl.style.opacity=0;return;
  }
  var sx=(flareVec.x*0.5+0.5)*100,sy=(-flareVec.y*0.5+0.5)*100;
  var centerDist=Math.sqrt(flareVec.x*flareVec.x+flareVec.y*flareVec.y);
  flareEl.style.opacity=clamp(0.95-centerDist*0.55,0,0.9);
  var spots=[[sx,sy],[50+(50-sx)*0.55,50+(50-sy)*0.55],[50+(50-sx)*1.05,50+(50-sy)*1.05],[50+(50-sx)*0.25,50+(50-sy)*0.25]];
  for(var i=0;i<flareParts.length;i++){
    flareParts[i].style.left=spots[i][0]+'%';
    flareParts[i].style.top=spots[i][1]+'%';
  }
}
