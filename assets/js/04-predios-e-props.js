/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 04 de 19
   Prédios e props
   ------------------------------------------------------------
   Prédios, casas, praça, palmeiras, postes, semáforos e pontos de referência.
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
function propType(name){
  return {
    cone:{r:0.34,h:0.8,mass:0.35,rest:0.5,fric:2.6,lie:0.30},
    crate:{r:0.62,h:1.05,mass:1.0,rest:0.2,fric:5.2,lie:0.52},
    barrel:{r:0.42,h:1.05,mass:1.15,rest:0.34,fric:1.15,lie:0.42,roller:true},
    bin:{r:0.4,h:1.0,mass:0.7,rest:0.3,fric:3.4,lie:0.4},
    chair:{r:0.55,h:0.95,mass:0.45,rest:0.28,fric:3.8,lie:0.3},
    umbrella:{r:0.55,h:2.9,mass:0.45,rest:0.22,fric:3.2,lie:0.55},
    sign:{r:0.55,h:1.9,mass:0.9,rest:0.18,fric:4.6,lie:0.3},
    roadsign:{r:1.25,h:5.5,mass:2.4,rest:0.12,fric:5.5,lie:0.35},
    dumpster:{r:1.3,h:1.5,mass:4.2,rest:0.08,fric:6.5,lie:0.75}
  }[name]||{r:0.5,h:1,mass:1,rest:0.25,fric:4,lie:0.45};
}
function registerProp(mesh,type,x,z,rot,opts){
  opts=opts||{};
  if(!PROPS)PROPS=[];
  var t=propType(type);
  var gy=groundHeight(x,z);
  var prop={mesh:mesh,type:type,r:t.r,h:t.h,mass:t.mass,rest:t.rest,fric:t.fric,
    lie:t.lie,roller:!!t.roller,x:x,z:z,y:gy,vx:0,vz:0,vy:0,
    wx:0,wy:0,wz:0,state:'idle',hitCd:0,downT:0,grounded:true,
    baseOff:mesh.position.y-gy,home:{x:x,z:z,rot:rot||0},temp:!!opts.temp};
  mesh.rotation.order='YXZ';
  PROPS.push(prop);
  return prop;
}

/* ================= buildings ================= */
var pastel=[['#f7c8d8','#ff2e88'],['#bfe3ea','#0e7c9c'],['#fbe3b9','#e07b2a'],['#d9c8f2','#6a3df0'],['#c4ecd2','#1e9e6a'],['#f6f0e6','#c2457a'],['#a8c8ec','#2456a8'],['#f9d1b0','#d94f30']];
var facadeMats=[];
pastel.forEach(function(p){
  for(var st=0;st<3;st++){
    var t=facadeTextures(p[0],p[1],st);
    var m=new THREE.MeshStandardMaterial({map:t.map,bumpMap:t.map,bumpScale:0.22,emissive:0xffd9ae,emissiveMap:t.emis,emissiveIntensity:0.42,roughness:.62,metalness:.08,envMapIntensity:.75});
    m.userData.baseColor=p[0];m.userData.parallaxKind='wall';
    facadeMats.push(m);
  }
});
var roofTex=canvasTex(256,256,function(g){
  g.fillStyle='#554c66';g.fillRect(0,0,256,256);
  for(var i=0;i<5200;i++){g.fillStyle=pick(['#6a5f80','#403850','#7d7094','#332c44']);g.globalAlpha=rand(.3,.8);g.fillRect(rand(0,256),rand(0,256),rand(1,3),rand(1,3));}
  g.globalAlpha=1;g.strokeStyle='rgba(20,16,32,.55)';g.lineWidth=4;g.strokeRect(0,0,256,256);
});
roofTex.repeat.set(3,3);
var matRoof=new THREE.MeshStandardMaterial({map:roofTex,bumpMap:roofTex,bumpScale:0.12,color:0xb8b0c8,roughness:.97});
matRoof.userData.parallaxKind='roof';
var matHipRoof=new THREE.MeshStandardMaterial({map:roofTex,bumpMap:roofTex,bumpScale:0.22,roughness:.88,flatShading:true});
matHipRoof.userData.parallaxKind='roof';
var matRockShore=new THREE.MeshStandardMaterial({map:stoneTex,bumpMap:stoneTex,bumpScale:0.38,roughness:.92,flatShading:true,envMapIntensity:.4});
matRockShore.userData.parallaxKind='stone';
var signDefs=[['HOTEL','#ff2e88',1],['NEON','#22d3ee',1],['BAR','#ffd23e',0],['CLUBE','#b04dff',0],['PRAIA','#2effc4',1],['LOJA','#ff7a3e',0],['CINEMA','#ff2e88',0],['CAFÉ','#ffb03a',0],['GARAGEM','#22d3ee',0],['MIRAGE','#ff5aa5',1],['PALMS','#2effc4',0],['DANCE','#ffd23e',1]];
var signMats=signDefs.map(function(s){
  var m=new THREE.MeshBasicMaterial({map:neonSignTexture(s[0],s[1],s[2])});
  m.color.setRGB(1.6,1.6,1.6); /* neon em faixa HDR: brilha e floresce no bloom sem virar branco */
  return m;
});
var signIdx=0;
var matSignBack=new THREE.MeshStandardMaterial({color:0x1c1430,roughness:.6,metalness:.3});
var corniceData=[],plinthData=[],balconyData=[],acData=[],antennaData=[],hipRoofData=[],aoData=[],edgeData=[];
var shopTex=canvasTex(256,128,function(g){
  var gr=g.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'#ffe9bb');gr.addColorStop(0.6,'#ffc98a');gr.addColorStop(1,'#e89a5e');
  g.fillStyle=gr;g.fillRect(0,0,256,128);
  g.fillStyle='rgba(90,44,30,.85)';
  for(var sh=0;sh<3;sh++){g.fillRect(14,34+sh*30,150,5);
    for(var it=0;it<9;it++){g.fillStyle=pick(['#7a3a4a','#3a5a7a','#8a6a2a','#4a7a5a','#6a3a7a']);
      g.fillRect(18+it*16,34+sh*30-rand(13,22),rand(7,12),rand(13,22));}
    g.fillStyle='rgba(90,44,30,.85)';}
  g.fillStyle='rgba(60,30,44,.9)';g.fillRect(196,26,42,102); /* porta */
  g.fillStyle='rgba(255,240,200,.9)';g.fillRect(204,36,26,44);
  g.fillStyle='rgba(255,255,255,.35)';
  g.beginPath();g.moveTo(0,128);g.lineTo(90,0);g.lineTo(140,0);g.lineTo(50,128);g.closePath();g.fill();
  g.strokeStyle='rgba(40,20,40,.9)';g.lineWidth=6;g.strokeRect(0,0,256,128);
  g.beginPath();g.moveTo(85,0);g.lineTo(85,128);g.moveTo(170,0);g.lineTo(170,128);g.stroke();
});
shopTex.wrapS=shopTex.wrapT=THREE.ClampToEdgeWrapping;
var matShop=new THREE.MeshBasicMaterial({map:shopTex});matShop.color.setRGB(0.98,0.92,0.84);
var awnTex=canvasTex(128,64,function(g){
  for(var i=0;i<8;i++){g.fillStyle=i%2?'#ffffff':'#c8c8d4';g.fillRect(i*16,0,16,64);}
  var gr=g.createLinearGradient(0,0,0,64);gr.addColorStop(0,'rgba(255,255,255,.25)');gr.addColorStop(1,'rgba(20,0,40,.35)');
  g.fillStyle=gr;g.fillRect(0,0,128,64);
});
var awnMats={};
function awningMat(color){
  if(!awnMats[color])awnMats[color]=new THREE.MeshStandardMaterial({map:awnTex,color:color,roughness:.72,envMapIntensity:.4});
  return awnMats[color];
}
var lodFarMats={};
function lodFarMatFor(mat){
  var color=(mat&&mat.userData&&mat.userData.baseColor)||'#c8b8d8';
  if(!lodFarMats[color])lodFarMats[color]=new THREE.MeshLambertMaterial({color:new THREE.Color(color)});
  return lodFarMats[color];
}
function addBuilding(x,z,w,d,h,mat,signChance){
  var mats=[mat,matRoof]; /* grupos remapeados abaixo: fachada=0, telhado=1 */
  var baseY=groundHeight(x,z);
  var geo=new THREE.BoxGeometry(w,h,d);
  /* UV escalado pelo tamanho real: janela não estica nem repete igual em
     prédio baixo e torre alta */
  var uv=geo.attributes.uv,repX=Math.max(1,Math.round(w/11)),repY=Math.max(1,Math.round(h/20));
  for(var ui=0;ui<uv.count;ui++)uv.setXY(ui,uv.getX(ui)*repX,uv.getY(ui)*repY);
  geo.groups.forEach(function(gr,gi){gr.materialIndex=(gi===2||gi===3)?1:0;});
  var b=new THREE.Mesh(geo,mats);
  b.position.set(x,baseY+h/2,z);b.castShadow=true;b.receiveShadow=true;worldGroup.add(b);
  lodRegister(b,{x:x,z:z,near:185,hide:660,farMat:lodFarMatFor(mat)}); /* longe: caixa lisa; muito longe (na névoa): some */
  if(h>10)facadePts.push({x:x,y:baseY+Math.min(h*0.55,14),z:z,h:h}); /* fotometria do HDR */
  corniceData.push({x:x,z:z,w:w+0.65,d:d+0.65,y:baseY+h-0.22});
  plinthData.push({x:x,z:z,w:w+0.35,d:d+0.35,y:baseY-0.55}); /* fundação desce 1,8m: fecha o vão em ladeira */
  aoData.push({x:x,z:z,w:w+8,d:d+8,y:baseY+0.07});
  if(h>30){ /* filete neon descendo a quina da torre: identidade da Cidade Neon */
    var edgeCol=pick([0xff2e88,0x22d3ee,0xffb03a,0xb04dff,0x2effc4]);
    edgeData.push({x:x+w/2+0.06,z:z+d/2+0.06,y:baseY,h:h,col:edgeCol});
    edgeData.push({x:x-w/2-0.06,z:z+d/2+0.06,y:baseY,h:h,col:edgeCol});
  }
  /* recuo no topo (torre escalonada) ou telhado inclinado (casa/hotel baixo) */
  if(h>38&&Math.random()<0.5){
    var top=box(w*0.62,h*0.15,d*0.62,mat,x,baseY+h+h*0.075,z);
    lodRegister(top,{x:x,z:z,near:200,hide:660,farMat:lodFarMatFor(mat)});
    corniceData.push({x:x,z:z,w:w*0.62+0.5,d:d*0.62+0.5,y:baseY+h+h*0.15-0.2});
  }else if(h<16&&Math.random()<0.62){
    hipRoofData.push({x:x,z:z,w:w+0.9,d:d+0.9,y:baseY+h,hh:rand(2.1,3.5),
      col:pick([0xb8543e,0x9c4a3a,0x2e7a8a,0x5a4a72,0xc46a4a])});
  }
  /* rooftop details */
  if(Math.random()<0.7){
    var roofBox=box(rand(2,4),rand(1,2),rand(2,4),matRoof,x+rand(-w/4,w/4),baseY+h+0.7,z+rand(-d/4,d/4));
    lodRegister(roofBox,{x:x,z:z,near:140,hideOnly:true});
  }
  if(h>24&&Math.random()<0.78){
    var ax2=x+rand(-w/4,w/4),az2=z+rand(-d/4,d/4),ah=rand(4,9);
    antennaData.push({x:ax2,y:baseY+h,z:az2,hh:ah});
    if(h>40){
      var beacon=new THREE.Mesh(new THREE.SphereGeometry(0.42,10,8),new THREE.MeshBasicMaterial({color:0xff2244}));
      beacon.position.set(ax2,baseY+h+ah+0.3,az2);beacon.userData.beacon=true;worldGroup.add(beacon);beacons.push(beacon);
      lodRegister(beacon,{x:x,z:z,near:330,hideOnly:true});
    }
  }
  /* varandas na face sul (instanciadas depois): laje + guarda-corpo */
  if(h>11&&Math.random()<(PERF.weak?0.3:(PERF.mid?0.42:0.55))&&balconyData.length<(PERF.weak?450:(PERF.mid?800:1500))){
    for(var fy=baseY+6;fy<baseY+h-2.6;fy+=3.25){
      for(var fx=x-w/2+2.6;fx<x+w/2-2;fx+=4.3){
        if(Math.random()<0.24)continue;
        balconyData.push({x:fx,y:fy,z:z+d/2});
      }
    }
  }
  /* ar-condicionado externo nas fachadas sul/norte */
  if(acData.length<(PERF.weak?260:(PERF.mid?480:850))){
    var nAc=(PERF.weak?1:3)+Math.floor(Math.random()*(PERF.weak?3:6));
    for(var ai=0;ai<nAc;ai++){
      var aSide=Math.random()<0.65?1:-1;
      acData.push({x:x+rand(-w/2+1.2,w/2-1.2),y:baseY+rand(3.4,Math.max(4,h-2)),z:z+(d/2+0.24)*aSide});
    }
  }
  /* awning / storefront glow */
  if(Math.random()<(PERF.weak?0.28:(PERF.mid?0.4:0.55))){
    var awn=box(w*0.8,0.22,2.4,awningMat(pick([0xff2e88,0x0e7c9c,0xffb03a,0x6a3df0,0x2effc4])),x,baseY+3.1,z+d/2+1.1);
    awn.rotation.x=0.16;
    lodRegister(awn,{x:x,z:z,near:110,hideOnly:true});
    var shop=box(w*0.72,2.7,0.15,matShop,x,baseY+1.45,z+d/2+0.16);
    shop.castShadow=false;
    lodRegister(shop,{x:x,z:z,near:110,hideOnly:true});
  }
  if(Math.random()<(signChance||0.4)*(PERF.weak?0.55:(PERF.mid?0.75:1))){
    var si=signIdx++%signMats.length,vertical=signDefs[si][2];
    /* proporção da placa = proporção do canvas (vertical não estica mais),
       com fundo sólido atrás pra não flutuar nem sumir na fachada */
    var sw,sh;
    if(vertical){sh=Math.min(h*0.6,16,h-2.4);sw=sh*0.25;}
    else{sw=Math.min(w*0.94,14);sh=sw/4;}
    var side=Math.random()<0.5?1:-1;
    var sx=vertical?x+(w/2+0.34)*side:x;
    var sy=vertical?baseY+h*0.52:baseY+h-sh/2-0.95;
    var sz=vertical?z:z+(d/2+0.34)*side;
    var back=box(sw+0.35,sh+0.35,0.2,matSignBack,sx,sy,sz);
    back.castShadow=false;
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(sw,sh),signMats[si]);
    sign.position.set(sx+(vertical?0.14*side:0),sy,sz+(vertical?0:0.14*side));
    if(vertical){sign.rotation.y=side>0?Math.PI/2:-Math.PI/2;back.rotation.y=Math.PI/2;}
    else if(side<0)sign.rotation.y=Math.PI;
    worldGroup.add(sign);
    neonSignPts.push({x:sign.position.x,y:sign.position.y,z:sign.position.z});
    if(qMax>=3&&PERF.bloom>0){ /* halo de neon atrás do letreiro (só aparelho que aguenta) */
      var halo=new THREE.Mesh(new THREE.PlaneGeometry(sw*1.22,sh*1.22),
        new THREE.MeshBasicMaterial({map:signMats[si].map,transparent:true,opacity:0.32,depthWrite:false,blending:THREE.AdditiveBlending}));
      halo.position.copy(sign.position);halo.rotation.copy(sign.rotation);
      halo.translateZ(-0.05);worldGroup.add(halo);
      lodRegister(halo,{x:x,z:z,near:250,hideOnly:true});
    }
    lodRegister(sign,{x:x,z:z,near:250,hideOnly:true});
    lodRegister(back,{x:x,z:z,near:250,hideOnly:true});
  }
  colliders.push({x:x,z:z,hw:w/2+0.2,hd:d/2+0.2});
  return b;
}
var beacons=[];
/* fill blocks between roads (só dentro do polígono azul da planta) */
var PLAZA={x:15,z:17};
var MANSION={x:-185,z:107,hw:12,hd:7.5,doorX:-185,doorZ:114.6,spawnX:-188.5,spawnZ:104.5,carX:-169.5,carZ:107};
function districtHeight(x,z){
  var downtown=dist2d(x,z,-5,8)<95;
  if(downtown)return rand(34,76);
  if(x>95&&z<-25)return rand(16,42);          /* braço leste */
  if(z<-95)return rand(8,20);                  /* bairro norte */
  if(z>55)return rand(10,28);                  /* sudoeste */
  return rand(13,36);
}
for(var bi=0;bi<AVENUES.length-1;bi++){
  for(var bj=0;bj<STREETS.length-1;bj++){
    var bx=(AVENUES[bi]+AVENUES[bi+1])/2,bz=(STREETS[bj]+STREETS[bj+1])/2;
    if(!inCity(bx,bz))continue;
    if(dist2d(bx,bz,PLAZA.x,PLAZA.z)<34)continue;
    if(dist2d(bx,bz,-185,-73)<30||dist2d(bx,bz,175,-73)<30)continue; /* posto/oficina */
    if(dist2d(bx,bz,MANSION.x,MANSION.z)<36)continue; /* lote da mansão da Lúcia */
    if(distHighways(bx,bz)<21)continue;        /* rodovias livres: prédio nunca invade a pista */
    if(distRivers(bx,bz)<24)continue;
    var downtown=dist2d(bx,bz,-5,8)<95;
    if(downtown){
      addBuilding(bx-9,bz,17,17,districtHeight(bx,bz),pick(facadeMats),0.55);
      addBuilding(bx+10,bz+rand(-3,3),15,15,districtHeight(bx,bz)*rand(0.55,0.85),pick(facadeMats),0.5);
    }else if(Math.random()<0.72){
      addBuilding(bx-9.5,bz,16,17,districtHeight(bx,bz),pick(facadeMats),bx>80?0.5:0.3);
      addBuilding(bx+9.5,bz,16,17,districtHeight(bx,bz)*rand(0.6,1),pick(facadeMats),0.3);
    }else{
      addBuilding(bx,bz,26,19,districtHeight(bx,bz)*0.8,pick(facadeMats),0.35);
    }
  }
}
/* hotéis art déco da Avenida da Praia (península sul) — conferidos um a um:
   fora da pista, fora da água, longe do palco da cutscene (antes dois deles
   ficavam NO MEIO da avenida, bloqueando a rua) */
[[-91,137],[-79,119],[-49,87],[1,92],[18,81]].forEach(function(hp){
  addBuilding(hp[0],hp[1],13,11,rand(14,25),pick(facadeMats),0.95);
});
/* casas baixas da ilha-barreira (a ilha é estreita: casa menor, no seco) */
[[218,29],[254,21]].forEach(function(hp){
  addBuilding(hp[0],hp[1],9,7,rand(7,12),pick(facadeMats),0.4);
});
/* vila da costa leste sobre platôs nivelados (BUILDING_PADS) */
[[294,-102],[332,-106],[368,-116]].forEach(function(hp){
  addBuilding(hp[0],hp[1],13,11,rand(8,15),pick(facadeMats),0.35);
});
(function buildTrims(){
  function instanced(data,mat,hgt){
    var inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,data.length);
    var dummy=new THREE.Object3D();
    data.forEach(function(d,i){
      dummy.position.set(d.x,d.y,d.z);dummy.scale.set(d.w,hgt,d.d);dummy.rotation.set(0,0,0);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate=true;inst.castShadow=true;inst.receiveShadow=true;worldGroup.add(inst);
  }
  instanced(corniceData,new THREE.MeshStandardMaterial({color:0xf2e4ee,roughness:.6,envMapIntensity:.5}),0.55);
  instanced(plinthData,new THREE.MeshStandardMaterial({color:0x4c445e,roughness:.9}),1.7);
  /* AO de contato de todos os predios num draw call so */
  (function(){
    var geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
    var mat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:0.52,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    blobMats.push({mat:mat,base:0.52});
    mat.opacity=Math.min(0.92,0.52*contactShadowFactor());
    var inst=new THREE.InstancedMesh(geo,mat,aoData.length);
    var dummy=new THREE.Object3D();
    aoData.forEach(function(d,i){
      dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,0,0);dummy.scale.set(d.w,1,d.d);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate=true;inst.renderOrder=2;worldGroup.add(inst);
  })();
  /* filetes neon das torres, instanciados com cor >1 pro bloom */
  (function(){
    if(!edgeData.length)return;
    var geo=new THREE.BoxGeometry(0.15,1,0.15);geo.translate(0,0.5,0);
    var inst=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:0xffffff}),edgeData.length);
    var dummy=new THREE.Object3D(),col=new THREE.Color();
    edgeData.forEach(function(d,i){
      dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,d.h,1);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
      inst.setColorAt(i,col.setHex(d.col).multiplyScalar(2.1)); /* filete neon em faixa HDR */
    });
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    worldGroup.add(inst);
  })();
  /* varandas: laje clara + guarda-corpo escuro, 2 desenhos pra cidade toda */
  function instParts(data,parts){
    var dummy=new THREE.Object3D(),local=new THREE.Object3D(),m4=new THREE.Matrix4(),col=new THREE.Color();
    parts.forEach(function(part){
      var inst=new THREE.InstancedMesh(part.geo,part.mat,data.length);
      data.forEach(function(d,i){
        dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,0,0);
        dummy.scale.set(d.w||1,d.hh||1,d.d||1);dummy.updateMatrix();
        local.position.set(part.ox||0,part.oy||0,part.oz||0);
        local.rotation.set(part.rx||0,part.ry||0,part.rz||0);
        local.scale.set(part.sx||1,part.sy||1,part.sz||1);local.updateMatrix();
        m4.copy(dummy.matrix).multiply(local.matrix);
        inst.setMatrixAt(i,m4);
        if(d.col!==undefined)inst.setColorAt(i,col.setHex(d.col));
      });
      inst.instanceMatrix.needsUpdate=true;
      if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
      inst.castShadow=part.shadow!==false;inst.receiveShadow=true;
      if(part.ro)inst.renderOrder=part.ro;
      worldGroup.add(inst);
    });
  }
  instParts(balconyData,[
    {geo:new THREE.BoxGeometry(2.7,0.18,1.15),mat:new THREE.MeshStandardMaterial({color:0xe8dce8,roughness:.8}),oy:0,oz:0.58},
    {geo:new THREE.BoxGeometry(2.7,0.72,0.07),mat:new THREE.MeshStandardMaterial({color:0x565e78,roughness:.45,metalness:.6}),oy:0.45,oz:1.12,shadow:false},
    {geo:new THREE.BoxGeometry(0.07,0.72,1.1),mat:new THREE.MeshStandardMaterial({color:0x565e78,roughness:.45,metalness:.6}),ox:-1.32,oy:0.45,oz:0.58,shadow:false},
    {geo:new THREE.BoxGeometry(0.07,0.72,1.1),mat:new THREE.MeshStandardMaterial({color:0x565e78,roughness:.45,metalness:.6}),ox:1.32,oy:0.45,oz:0.58,shadow:false}
  ]);
  instParts(acData,[
    {geo:new THREE.BoxGeometry(0.95,0.68,0.45),mat:new THREE.MeshStandardMaterial({color:0xd4d9e2,roughness:.55,metalness:.35}),shadow:false}
  ]);
  /* antenas: mastro + travessas (escala Y = altura de cada uma) */
  instParts(antennaData,[
    {geo:(function(){var g=new THREE.CylinderGeometry(0.05,0.11,1,6);g.translate(0,0.5,0);return g;})(),
     mat:new THREE.MeshStandardMaterial({color:0x4a4f66,roughness:.5,metalness:.7}),shadow:false},
    {geo:new THREE.BoxGeometry(1.5,0.014,0.07),mat:new THREE.MeshStandardMaterial({color:0x4a4f66,roughness:.5,metalness:.7}),oy:0.78,shadow:false},
    {geo:new THREE.BoxGeometry(1.05,0.014,0.07),mat:new THREE.MeshStandardMaterial({color:0x4a4f66,roughness:.5,metalness:.7}),oy:0.55,ry:Math.PI/2,shadow:false}
  ]);
  /* telhados inclinados das casas baixas (pirâmide achatada, cor variada) */
  var hipGeo=new THREE.ConeGeometry(0.74,1,4);hipGeo.translate(0,0.5,0);hipGeo.rotateY(Math.PI/4);
  instParts(hipRoofData,[
    {geo:hipGeo,mat:matHipRoof}
  ]);
})();
/* praça da fonte no centro (alvo da missão 1) */
var plazaBase=box(37,1.7,27,new THREE.MeshStandardMaterial({color:0x8a8fa8,roughness:.95}),PLAZA.x,-0.8,PLAZA.z);plazaBase.castShadow=false;
var plaza=box(36,0.12,26,new THREE.MeshStandardMaterial({color:0xd8c9e8,roughness:.8}),PLAZA.x,0.05,PLAZA.z);plaza.castShadow=false;
PIER_DECKS.push({x:PLAZA.x,z:PLAZA.z,hw:18,hd:13,rot:0,y:0.11});
var walkway=box(6,0.5,32,new THREE.MeshStandardMaterial({color:0x9a7350,roughness:1}),15,-0.14,-12);walkway.castShadow=false;
PIER_DECKS.push({x:15,z:-12,hw:3,hd:16,rot:0,y:0.11});
for(var wi=0;wi<5;wi++){box(0.5,2.2,0.5,matCurb,12.4,-1.1,-24+wi*7);box(0.5,2.2,0.5,matCurb,17.6,-1.1,-24+wi*7);
  colliders.push({x:12.4,z:-24+wi*7,hw:0.35,hd:0.35});colliders.push({x:17.6,z:-24+wi*7,hw:0.35,hd:0.35});}
var fountainBase=new THREE.Mesh(new THREE.CylinderGeometry(6,6.6,1.1,24),matCurb);
fountainBase.position.set(PLAZA.x,0.6,PLAZA.z);fountainBase.castShadow=true;worldGroup.add(fountainBase);
var fountainWater=new THREE.Mesh(new THREE.CylinderGeometry(5.4,5.4,0.3,28),new THREE.MeshPhysicalMaterial({color:0x1e8fc8,roughness:.08,metalness:.05,envMapIntensity:1.6,emissive:0xff2e88,emissiveIntensity:.22}));
fountainWater.position.set(PLAZA.x,1.15,PLAZA.z);worldGroup.add(fountainWater);
var fountainJet=new THREE.Mesh(new THREE.ConeGeometry(1.4,5.2,12),new THREE.MeshBasicMaterial({color:0xbfeaff,transparent:true,opacity:.55}));
fountainJet.position.set(PLAZA.x,3.8,PLAZA.z);worldGroup.add(fountainJet);
colliders.push({x:PLAZA.x,z:PLAZA.z,hw:6.6,hd:6.6});
var fountainSpray=(function(){
  var N=PERF.weak?36:(PERF.mid?70:(qMax<=1?70:150)),seeds=new Float32Array(N*2);
  var pos=new Float32Array(N*3);
  for(var i=0;i<N;i++){seeds[i*2]=Math.random();seeds[i*2+1]=Math.random()*Math.PI*2;}
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var pts=new THREE.Points(geo,new THREE.PointsMaterial({color:0xcfeeff,size:0.24,sizeAttenuation:true,
    transparent:true,opacity:0.8,depthWrite:false,blending:THREE.AdditiveBlending}));
  pts.frustumCulled=false;worldGroup.add(pts);
  return{pts:pts,seeds:seeds,n:N};
})();

/* ================= palms & props ================= */
var matTrunk=new THREE.MeshStandardMaterial({map:trunkTex,bumpMap:trunkTex,bumpScale:0.65,roughness:1});
matTrunk.userData.parallaxKind='trunk';
var matFrond=windify(new THREE.MeshStandardMaterial({map:frondTex,alphaTest:0.34,roughness:.85,emissive:0x0a3d22,emissiveIntensity:.24,envMapIntensity:.4,side:THREE.DoubleSide}),0.22,-2.8,2.8,'frond');
var matFrond2=new THREE.MeshStandardMaterial({color:0x35d07a,roughness:.9,emissive:0x0a3d22,emissiveIntensity:.5,side:THREE.DoubleSide});
/* folha de palmeira: dobra em V, afila pra ponta e cai em arco */
var frondGeo=new THREE.PlaneGeometry(2.0,5.6,2,6);
(function(){var p=frondGeo.attributes.position;
  for(var i=0;i<p.count;i++){
    var x=p.getX(i),y=p.getY(i),t=(y+2.8)/5.6;
    p.setX(i,x*(1-t*0.52));
    p.setZ(i,-Math.abs(x)*0.5-Math.pow(t,2)*2.35);
  }
  frondGeo.computeVertexNormals();})();
var palmData=[];
function palm(x,z,s){if(Math.abs(x-MANSION.x)<MANSION.hw+2&&Math.abs(z-MANSION.z)<MANSION.hd+3)return;palmData.push({x:x,z:z,y:groundHeight(x,z),s:s||1,rot:rand(0,6.28),lean:rand(-0.09,0.09)});colliders.push({x:x,z:z,hw:0.34,hd:0.34});}
function buildPalms(){
  palmData.forEach(function(p){
    registerTreeCrown(p.x+Math.cos(p.rot)*0.58*p.s,(p.y||0)+6.42*p.s,
      p.z-Math.sin(p.rot)*0.58*p.s,2.4*p.s,'palm');
  });
  var n=palmData.length,dummy=new THREE.Object3D(),m4=new THREE.Matrix4(),local=new THREE.Matrix4();
  var trunkGeo=new THREE.CylinderGeometry(0.16,0.31,6.4,8,6);trunkGeo.translate(0,3.2,0);
  (function(){var tp=trunkGeo.attributes.position;
    for(var ti=0;ti<tp.count;ti++){var ty=tp.getY(ti);tp.setX(ti,tp.getX(ti)+Math.pow(ty/6.4,2)*0.58);}
    trunkGeo.computeVertexNormals();})();
  var trunks=new THREE.InstancedMesh(trunkGeo,matTrunk,n);
  trunks.castShadow=true;
  var frondsPer=PERF.weak?8:(PERF.mid?12:16);
  var fronds=new THREE.InstancedMesh(frondGeo,matFrond,n*frondsPer);fronds.castShadow=true;
  var palmBlobGeo=new THREE.PlaneGeometry(3.6,3.6);palmBlobGeo.rotateX(-Math.PI/2);palmBlobGeo.translate(0,0.07,0);
  var palmBlobMat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:0.44,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  blobMats.push({mat:palmBlobMat,base:0.44});
  palmBlobMat.opacity=Math.min(0.92,0.44*contactShadowFactor());
  var palmBlobs=new THREE.InstancedMesh(palmBlobGeo,palmBlobMat,n);palmBlobs.renderOrder=2;
  var nuts=new THREE.InstancedMesh(new THREE.SphereGeometry(0.24,8,6),new THREE.MeshStandardMaterial({color:0x6e4a26,roughness:.9}),n*2);
  var crownGeo=paintLeafGeo(lobeGeo(0,0,0,0.46,0.8,3),-0.4,0.45);
  var crowns=new THREE.InstancedMesh(crownGeo,matBush,n);
  var skirts=new THREE.InstancedMesh(displaceGeo(new THREE.ConeGeometry(0.62,1.0,9),0.22,7),
    new THREE.MeshStandardMaterial({map:leafTex,color:0xc0a85a,roughness:1,flatShading:true}),n);
  var fi=0,ni=0;
  palmData.forEach(function(p,i){
    dummy.position.set(p.x,p.y||0,p.z);dummy.rotation.set(0,p.rot,p.lean);dummy.scale.setScalar(p.s);
    dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);palmBlobs.setMatrixAt(i,dummy.matrix);
    var tt=0.88+((i*29)%10)*0.024;
    trunks.setColorAt(i,new THREE.Color(tt,tt*0.96,tt*0.9));
    crowns.setColorAt(i,new THREE.Color(0.9,1.05,0.85));
    var dCrown=new THREE.Object3D();dCrown.position.set(-Math.sin(p.lean)*6.4+0.58,6.42,0);dCrown.scale.set(1,0.78,1);dCrown.updateMatrix();
    crowns.setMatrixAt(i,new THREE.Matrix4().copy(dummy.matrix).multiply(dCrown.matrix));
    var dSkirt=new THREE.Object3D();dSkirt.position.set(-Math.sin(p.lean)*5.95+0.5,5.92,0);dSkirt.updateMatrix();
    skirts.setMatrixAt(i,new THREE.Matrix4().copy(dummy.matrix).multiply(dSkirt.matrix));
    var topX=Math.sin(p.lean)*6.4-0.58;
    for(var k=0;k<frondsPer;k++){ /* duas camadas: novas em pe, velhas caindo */
      var d2=new THREE.Object3D();
      d2.position.set(-topX,6.45,0);d2.rotation.order='YXZ';
      d2.rotation.y=k/frondsPer*Math.PI*2+((i*37+k*13)%10)*0.05;
      d2.rotation.x=-(k<frondsPer*0.38?0.3+((i*17+k*29)%10)*0.035:0.78+((i*17+k*29)%10)*0.045);
      d2.scale.set(1,0.88+((i*31+k*17)%10)*0.032,1);
      d2.updateMatrix();
      local.copy(d2.matrix).multiply(new THREE.Matrix4().makeTranslation(0,2.35,0));
      fronds.setColorAt(fi,new THREE.Color().setHSL(0.34+((i*13+k*7)%10)*0.008,0.42,0.66+((i*7+k*11)%10)*0.03));
      m4.copy(dummy.matrix).multiply(local);
      fronds.setMatrixAt(fi++,m4);
    }
    for(var c=0;c<2;c++){
      var d3=new THREE.Object3D();
      d3.position.set(-topX+(c?0.3:-0.3),6.15,c?0.18:-0.15);d3.updateMatrix();
      m4.copy(dummy.matrix).multiply(d3.matrix);
      nuts.setMatrixAt(ni++,m4);
    }
  });
  trunks.instanceMatrix.needsUpdate=true;fronds.instanceMatrix.needsUpdate=true;nuts.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;skirts.instanceMatrix.needsUpdate=true;palmBlobs.instanceMatrix.needsUpdate=true;
  if(fronds.instanceColor)fronds.instanceColor.needsUpdate=true;
  if(trunks.instanceColor)trunks.instanceColor.needsUpdate=true;
  if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
  worldGroup.add(trunks);worldGroup.add(fronds);worldGroup.add(crowns);worldGroup.add(palmBlobs);
  if(!PERF.weak){worldGroup.add(nuts);worldGroup.add(skirts);}
  /* canteiro gramado no pe das palmeiras da cidade/praca */
  var cityPalms=palmData.filter(function(pp){return inCity(pp.x,pp.z);});
  if(cityPalms.length){
    var soilGeo=new THREE.CircleGeometry(1.95,18);soilGeo.rotateX(-Math.PI/2);
    var soil=new THREE.InstancedMesh(soilGeo,new THREE.MeshStandardMaterial({color:0x4a3421,roughness:1}),cityPalms.length);
    var lawnGeo=new THREE.CircleGeometry(1.72,18);lawnGeo.rotateX(-Math.PI/2);
    var lawn=new THREE.InstancedMesh(lawnGeo,new THREE.MeshStandardMaterial({map:lawnTex,roughness:.94}),cityPalms.length);
    cityPalms.forEach(function(pp,i){
      dummy.position.set(pp.x,(pp.y||0)+0.045,pp.z);dummy.rotation.set(0,pp.rot,0);
      dummy.scale.setScalar(pp.s);dummy.updateMatrix();soil.setMatrixAt(i,dummy.matrix);
      dummy.position.y=(pp.y||0)+0.065;dummy.updateMatrix();lawn.setMatrixAt(i,dummy.matrix);
    });
    soil.instanceMatrix.needsUpdate=true;lawn.instanceMatrix.needsUpdate=true;
    soil.receiveShadow=true;lawn.receiveShadow=true;
    worldGroup.add(soil);worldGroup.add(lawn);
  }
}
/* palmeiras: praia sul, ilha-barreira, costa leste, avenidas e praça */
[[-84,158],[-58,126],[-28,96],[6,72],[40,52],[72,38],[96,30]].forEach(function(pp){
  palm(pp[0]+7,pp[1]+8,rand(.95,1.25));palm(pp[0]-6,pp[1]-7,rand(.85,1.1));
});
for(var ip=0;ip<9;ip++){var ix=122+ip*21,iz=34-ip*4.4;palm(ix,iz+7,rand(.9,1.2));palm(ix+8,iz-8,rand(.8,1.05));}
[[258,-52],[300,-64],[348,-80],[398,-92]].forEach(function(pp){palm(pp[0],pp[1],rand(.9,1.15));});
AVENUES.forEach(function(ax){
  for(var z=-128;z<=132;z+=34){
    var pz=z+rand(-4,4);
    if(inCity(ax+9.4,pz)&&distHighways(ax+9.4,pz)>8&&Math.random()<(PERF.weak?.36:(PERF.mid?.52:.7)))palm(ax+9.4,pz,rand(.8,1.05));
  }
});
for(var pp2=0;pp2<10;pp2++){var pa=pp2/10*Math.PI*2;palm(PLAZA.x+Math.cos(pa)*15,PLAZA.z+Math.sin(pa)*10.5,1.05);}
/* street lamps with glow */
var lampGlowTex=glowTexture('rgba(255,220,160,0.95)','rgba(255,170,80,0.35)');
var matPole=new THREE.MeshStandardMaterial({color:0x3a3f52,roughness:.42,metalness:.82});
var lampData=[];
function lamp(x,z,rotY){if(Math.abs(x-MANSION.x)<MANSION.hw+2&&Math.abs(z-MANSION.z)<MANSION.hd+3)return;lampData.push({x:x,z:z,y:groundHeight(x,z),rot:rotY||0});colliders.push({x:x,z:z,hw:0.3,hd:0.3});}
var LAMP_MATS=null;
function buildLamps(){
  var n=lampData.length,dummy=new THREE.Object3D();
  var baseGeo=new THREE.CylinderGeometry(0.34,0.46,0.7,10);baseGeo.translate(0,0.35,0);
  var bases=new THREE.InstancedMesh(baseGeo,matPole,n);
  var poleGeo=new THREE.CylinderGeometry(0.07,0.14,6.3,8);poleGeo.translate(0,3.15,0);
  var poles=new THREE.InstancedMesh(poleGeo,matPole,n);poles.castShadow=true;
  var armCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,6.05,0),new THREE.Vector3(0.7,6.48,0),
    new THREE.Vector3(1.7,6.58,0),new THREE.Vector3(2.45,6.42,0)]);
  var arms=new THREE.InstancedMesh(new THREE.TubeGeometry(armCurve,10,0.07,6),matPole,n);
  var headGeo=new THREE.BoxGeometry(0.95,0.17,0.42);headGeo.translate(2.55,6.38,0);
  var heads=new THREE.InstancedMesh(headGeo,new THREE.MeshStandardMaterial({color:0x2c3044,roughness:.45,metalness:.7}),n);
  var lensGeo=new THREE.SphereGeometry(0.3,12,8);lensGeo.scale(1.35,0.42,0.72);lensGeo.translate(2.55,6.28,0);
  var lensMat=new THREE.MeshBasicMaterial();lensMat.color.setRGB(2.0,1.68,1.12);
  var lenses=new THREE.InstancedMesh(lensGeo,lensMat,n);
  var poolGeo=new THREE.PlaneGeometry(10.5,10.5);poolGeo.rotateX(-Math.PI/2);poolGeo.translate(2.55,0.12,0);
  var pools=new THREE.InstancedMesh(poolGeo,new THREE.MeshBasicMaterial({map:lampGlowTex,color:0xffa050,transparent:true,opacity:0.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,blending:THREE.AdditiveBlending}),n);pools.renderOrder=1;
  var stripGeo=new THREE.BoxGeometry(0.07,2.4,0.07);stripGeo.translate(0,3.6,0.17);
  var strips=new THREE.InstancedMesh(stripGeo,new THREE.MeshBasicMaterial({color:0xffffff}),n);
  var glowPos=new Float32Array(n*3);
  lampData.forEach(function(L,i){
    dummy.position.set(L.x,L.y||0,L.z);dummy.rotation.set(0,L.rot,0);dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bases.setMatrixAt(i,dummy.matrix);poles.setMatrixAt(i,dummy.matrix);
    arms.setMatrixAt(i,dummy.matrix);heads.setMatrixAt(i,dummy.matrix);
    lenses.setMatrixAt(i,dummy.matrix);pools.setMatrixAt(i,dummy.matrix);
    strips.setMatrixAt(i,dummy.matrix);
    strips.setColorAt(i,new THREE.Color(i%2?0x22d3ee:0xff2e88).multiplyScalar(1.8));
    glowPos[i*3]=L.x+2.55*Math.cos(L.rot);
    glowPos[i*3+1]=(L.y||0)+6.3;
    glowPos[i*3+2]=L.z-2.55*Math.sin(L.rot);
  });
  [bases,poles,arms,heads,lenses,strips].forEach(function(m){m.instanceMatrix.needsUpdate=true;worldGroup.add(m);});
  pools.instanceMatrix.needsUpdate=true;
  if(!PERF.weak)worldGroup.add(pools); /* poça aditiva de 10m x dezenas = overdraw puro */
  var glowGeo=new THREE.BufferGeometry();
  glowGeo.setAttribute('position',new THREE.BufferAttribute(glowPos,3));
  var glows=new THREE.Points(glowGeo,new THREE.PointsMaterial({map:lampGlowTex,size:6.0,sizeAttenuation:true,transparent:true,opacity:0.9,depthWrite:false,blending:THREE.AdditiveBlending}));
  if(strips.instanceColor)strips.instanceColor.needsUpdate=true;
  if(!PERF.weak&&!PERF.mid)worldGroup.add(glows);
  LAMP_MATS={lens:lensMat,pool:pools.material,glow:glows.material,strip:strips.material};
}
AVENUES.forEach(function(ax){
  for(var z=-118;z<=122;z+=44){
    if(inCity(ax-8.6,z)&&distHighways(ax-8.6,z)>9)lamp(ax-8.6,z,0);
    if(inCity(ax+8.6,z+22)&&distHighways(ax+8.6,z+22)>9)lamp(ax+8.6,z+22,Math.PI);
  }
});
[[-70,112],[-36,86],[0,62],[36,44],[74,28],[130,38],[192,33],[250,10]].forEach(function(lp){lamp(lp[0],lp[1],0.7);});
/* beach umbrellas + lifeguard tower */
var umbColors=[0xff2e88,0x22d3ee,0xffd23e,0x2effc4,0xff7a3e];
var umbTex=canvasTex(256,64,function(g){
  for(var i=0;i<16;i++){g.fillStyle=i%2?'#ffffff':'#c9c9c9';g.fillRect(i*16,0,16,64);}
});
for(var u=0;u<16;u+=(PERF.weak?2:1)){
  var t=u/15,ux=lerp(-76,84,t)+rand(-4,4),uz=lerp(152,48,t)+rand(-3,5);
  var uy=groundHeight(ux,uz);
  var umbGrp=new THREE.Group();umbGrp.position.set(ux,uy,uz);worldGroup.add(umbGrp);
  var pole2=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2.6,5),matPole);
  pole2.position.set(0,1.3,0);pole2.rotation.z=rand(-.14,.14);umbGrp.add(pole2);
  var canopy=new THREE.Mesh(new THREE.ConeGeometry(2.1,0.8,9),new THREE.MeshStandardMaterial({map:umbTex,color:pick(umbColors),roughness:.8,flatShading:true}));
  canopy.position.set(0,2.75,0);canopy.castShadow=true;umbGrp.add(canopy);
  var towel=box(1.1,0.05,2.2,new THREE.MeshStandardMaterial({color:pick(umbColors),roughness:1}),ux+rand(-1.5,1.5),uy+0.08,uz+rand(-1,1));
  towel.castShadow=false;
  registerProp(umbGrp,'umbrella',ux,uz,0); /* guarda-sol derrubável */
}
(function lifeguard(){
  var g=new THREE.Group();g.position.set(-24,groundHeight(-24,104),104);g.rotation.y=0.72;
  var matLG=new THREE.MeshStandardMaterial({color:0xff5a7a,roughness:.8});
  var matWhite=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8});
  [[-1.3,-1.3],[1.3,-1.3],[-1.3,1.3],[1.3,1.3]].forEach(function(p){
    var leg=box(0.22,3.4,0.22,matWhite,p[0],1.7,p[1],g);leg.rotation.z=p[0]>0?-0.12:0.12;
  });
  box(3.6,0.25,3.6,matWhite,0,3.5,0,g);
  box(3.1,2.1,3.1,matLG,0,4.7,0,g);
  box(2.6,0.9,0.1,new THREE.MeshBasicMaterial({color:0x9be7ff}),0,5.1,1.58,g);
  var roof=new THREE.Mesh(new THREE.ConeGeometry(3,1.3,4),matWhite);
  roof.position.y=6.45;roof.rotation.y=Math.PI/4;roof.castShadow=true;g.add(roof);
  worldGroup.add(g);colliders.push({x:-24,z:104,hw:2,hd:2});
})();
/* ================= lista visual do diretor (5 pontos) =================
   Margens vivas, calçadão que preenche o vazio, montanhas com relevo/neblina/
   neon. Tudo instanciado e com contagem pelo detector (aparelho fraco = menos
   enfeite); LOD, planta e interface ficam como estavam. */
(function visualPolish(){
  var DETAIL=PERF.mobile?PERF.detail:(qMax<=1?0.45:(qMax<=2?0.7:(qMax>=4?1.35:1))); /* margem/montanha mais cheias no aparelho forte */
  function landOK(x,z){
    return !isWater(x,z)&&distHighways(x,z)>5&&!onGridRoad(x,z);
  }
  function instData(data,parts,density){
    if(!data.length)return;
    var dummy=new THREE.Object3D(),local=new THREE.Object3D(),m4=new THREE.Matrix4(),col=new THREE.Color();
    parts.forEach(function(part){
      var inst=new THREE.InstancedMesh(part.geo,part.mat,data.length);
      data.forEach(function(d,i){
        dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,d.rot||0,0);
        dummy.scale.set(d.s||1,(d.s||1)*(d.sy||1),d.s||1);dummy.updateMatrix();
        local.position.set(part.ox||0,part.oy||0,part.oz||0);
        local.rotation.set(part.rx||0,part.ry||0,part.rz||0);
        local.scale.set(part.sx||1,part.sy||1,part.sz||1);local.updateMatrix();
        m4.copy(dummy.matrix).multiply(local.matrix);
        inst.setMatrixAt(i,m4);
        if(d.col!==undefined&&!part.noColor)inst.setColorAt(i,col.setHex(d.col));
      });
      inst.instanceMatrix.needsUpdate=true;
      if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
      inst.castShadow=part.shadow!==false;inst.receiveShadow=true;worldGroup.add(inst);
      if(density)mobileDensityRegister(inst); /* degrau do celular recorta a densidade */
    });
  }
  var benchData=[],shadeData=[],bushData=[],rockData=[],reedData=[],flowerData=[];
  var densityColliders=[]; /* colisor de pedra/pinheiro cortado pelo degrau nao barra */
  function lawnPatch(cx,cz,w,d,rot){
    var tex=lawnTex.clone();tex.needsUpdate=true;
    tex.repeat.set(Math.max(1,Math.round(w/9)),Math.max(1,Math.round(d/9)));
    /* malha fina (~1,2 m) pra máscara recortar rua/caminho sem borrar */
    var geo=new THREE.PlaneGeometry(w,d,clamp(Math.round(w/1.2),20,56),clamp(Math.round(d/1.2),14,42));
    geo.rotateX(-Math.PI/2);
    var pos=geo.attributes.position,cols=new Float32Array(pos.count*4);
    var ca=Math.cos(rot||0),sa=Math.sin(rot||0);
    for(var i=0;i<pos.count;i++){
      var lx=pos.getX(i),lz=pos.getZ(i);
      var wx=cx+lx*ca+lz*sa,wz=cz-lx*sa+lz*ca;
      pos.setY(i,groundHeight(wx,wz)+0.055);
      var edge=Math.min(w/2-Math.abs(lx),d/2-Math.abs(lz));
      cols[i*4]=cols[i*4+1]=cols[i*4+2]=1;
      /* mesma máscara dos tufos: textura de grama some sobre rua,
         caminho de pedra, driveway e concreto (antes ela drapava por
         cima do asfalto na frente da mansão e nos canteiros da praça) */
      var ok=(typeof grassSurfaceOK!=='function')||grassSurfaceOK(wx,wz,0.05);
      cols[i*4+3]=ok?clamp(edge/3.2,0,1):0;
    }
    geo.setAttribute('color',new THREE.BufferAttribute(cols,4));
    geo.computeVertexNormals();
    var m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map:tex,vertexColors:true,
      transparent:true,depthWrite:false,roughness:.94,envMapIntensity:.35,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    m.position.set(cx,0,cz);m.rotation.y=rot||0;m.receiveShadow=true;m.renderOrder=1;
    worldGroup.add(m);return m;
  }
  function bench(x,z,rot){
    if(!landOK(x,z)&&dist2d(x,z,PLAZA.x,PLAZA.z)>20)return;
    benchData.push({x:x,y:groundHeight(x,z),z:z,rot:rot,s:1});
    colliders.push({x:x,z:z,hw:1.05,hd:0.5,rot:rot}); /* banco girado */
  }
  function shadeTree(x,z,s){
    if(!landOK(x,z))return;
    shadeData.push({x:x,y:groundHeight(x,z)-0.1,z:z,rot:rand(0,6.28),s:s||rand(0.9,1.3),
      col:pick([0xe8ffd8,0xd4f5c0,0xfff2c8,0xc8f0d8,0xf0ffd0])});
    colliders.push({x:x,z:z,hw:0.42,hd:0.42});
    bushData.push({x:x+rand(-2.4,2.4),y:groundHeight(x,z),z:z+rand(-2.4,2.4),rot:rand(0,6.28),s:rand(0.55,0.95),
      col:pick([0xd8f5c8,0xeaffd8,0xc8eec0])});
  }
  /* ---- calçadão da baía: caminho, bancos virados pra água, árvores, postes ---- */
  var pathTex=sandTex.clone();pathTex.needsUpdate=true;pathTex.repeat.set(1,1);
  var matPath=new THREE.MeshStandardMaterial({map:pathTex,bumpMap:pathTex,bumpScale:0.2,color:0xf0dfc0,roughness:1});
  var promenade=[[-104,116],[-72,94],[-38,78],[0,64],[38,50],[72,38],[100,30]];
  var lawnRibbonTex=lawnTex.clone();lawnRibbonTex.needsUpdate=true;lawnRibbonTex.repeat.set(2,1);
  var edgeFadeTex=canvasTex(128,8,function(g){
    var gr=g.createLinearGradient(0,0,128,0);
    gr.addColorStop(0,'#000');gr.addColorStop(0.22,'#fff');
    gr.addColorStop(0.78,'#fff');gr.addColorStop(1,'#000');
    g.fillStyle=gr;g.fillRect(0,0,128,8);
  });
  edgeFadeTex.wrapS=edgeFadeTex.wrapT=THREE.ClampToEdgeWrapping;
  var matLawnRibbon=new THREE.MeshStandardMaterial({map:lawnRibbonTex,alphaMap:edgeFadeTex,
    vertexColors:true,transparent:true,depthWrite:false,roughness:.94,envMapIntensity:.35,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  var lawnLine=promenade.map(function(pp){return[pp[0]+2.3,pp[1]+6.6];}); /* lado da terra */
  var lawnRibbonMesh=ribbonMesh(lawnLine,13,matLawnRibbon,0.045,function(x,z){return groundHeight(x,z);},false,true);
  lawnRibbonMesh.renderOrder=1;
  var matPathFade=matPath.clone();matPathFade.alphaMap=edgeFadeTex;matPathFade.vertexColors=true;
  matPathFade.transparent=true;matPathFade.depthWrite=false;
  var promMesh=ribbonMesh(promenade,4.4,matPathFade,0.07,function(x,z){return groundHeight(x,z);},false,true);
  promMesh.renderOrder=1;
  var perp=[-0.33,-0.94]; /* lado da baía */
  promenade.forEach(function(pp,i){
    if(i>0&&i<promenade.length-1){
      bench(pp[0]+perp[0]*3.7,pp[1]+perp[1]*3.7,Math.atan2(perp[0],perp[1]));
      bench(pp[0]+14+perp[0]*3.7,pp[1]-5+perp[1]*3.7,Math.atan2(perp[0],perp[1]));
    }
    shadeTree(pp[0]-perp[0]*7+rand(-2,2),pp[1]-perp[1]*7+rand(-2,2));
    if(i%2===0){
      var lx=pp[0]+perp[0]*2.9,lz=pp[1]+perp[1]*2.9;
      if(landOK(lx,lz))lamp(lx,lz,0.7);
      palm(pp[0]-perp[0]*11,pp[1]-perp[1]*11,rand(0.9,1.15));
    }
    for(var f=0;f<(PERF.weak?8:(PERF.mid?14:24));f++){
      var fx=pp[0]+rand(-13,13)-perp[0]*3.1,fz=pp[1]+rand(-5,5)-perp[1]*3.1;
      if(landOK(fx,fz)&&grassSurfaceOK(fx,fz,0.25))flowerData.push({x:fx,y:groundHeight(fx,fz),z:fz,s:rand(0.7,1.25),
        col:pick([0xff2e88,0xffd23e,0xff7ab8,0xffffff,0xb04dff])});
    }
  });
  /* ---- parque da mansão/ponte: preenche a relva vazia do primeiro plano ---- */
  ribbonMesh([[-195,149],[-207,129],[-215,106]],3.2,matPathFade,0.07,function(x,z){return groundHeight(x,z);},false,true).renderOrder=1;
  [[-198,140],[-191,154],[-210,120],[-218,98]].forEach(function(bp){bench(bp[0],bp[1],Math.atan2(1,0.35));});
  [[-202,146],[-196,132],[-212,112],[-220,88],[-176,124],[-168,136]].forEach(function(tp){shadeTree(tp[0],tp[1],rand(1,1.4));});
  [[-190,132],[-201,143],[-211,116]].forEach(function(lp){if(landOK(lp[0],lp[1]))lamp(lp[0],lp[1],-0.6);});
  palm(-180,142,1.1);palm(-206,136,1.0);
  lawnPatch(MANSION.x,123,46,21,0);          /* gramado da frente da mansao */
  /* caminho da porta: pedra clara com borda escura definida, POR CIMA do
     gramado — antes era faixa com fade desenhada antes da grama e os dois
     fundiam (grama invadindo o caminhozinho da frente) */
  var matPathStone=new THREE.MeshStandardMaterial({map:pathTex,color:0xe8dcc0,roughness:.85,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  var matPathEdge=new THREE.MeshStandardMaterial({color:0x5a4a3a,roughness:1,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  var mansionPathPts=[[-185,114.8],[-184.6,121],[-185.4,128],[-188,138],[-195,149]];
  ribbonMesh(mansionPathPts,4.5,matPathEdge,0.075,function(x,z){return groundHeight(x,z);},false,false).renderOrder=2;
  ribbonMesh(mansionPathPts,3.7,matPathStone,0.095,function(x,z){return groundHeight(x,z);},false,false).renderOrder=3;
  lawnPatch(-208,127,54,46,0.35);            /* parque oeste */
  [[-197.5,131.5,17,0],[-172.5,131.5,17,0],[-207.5,122,17,1],[-162.5,122,17,1]].forEach(function(hg){
    var hedge=box(hg[3]?0.95:hg[2],0.85,hg[3]?hg[2]:0.95,matHedge,hg[0],groundHeight(hg[0],hg[1])+0.42,hg[1]);
    hedge.castShadow=true;
    var hedgeTop=box(hg[3]?0.7:hg[2]-0.4,0.34,hg[3]?hg[2]-0.4:0.7,matHedge,hg[0],groundHeight(hg[0],hg[1])+0.98,hg[1]);
    hedgeTop.castShadow=true;
    colliders.push({x:hg[0],z:hg[1],hw:hg[3]?0.55:hg[2]/2,hd:hg[3]?hg[2]/2:0.55}); /* cerca viva sólida */
  });
  for(var mf=0;mf<(PERF.weak?24:(PERF.mid?42:70));mf++){
    var mfx=MANSION.x+rand(-21,21),mfz=rand(115,131);
    if(!grassSurfaceOK(mfx,mfz,0.25))continue; /* flor só no gramado: fora de caminho, rua e concreto */
    flowerData.push({x:mfx,y:groundHeight(mfx,mfz)+0.06,z:mfz,s:rand(0.7,1.2),
      col:pick([0xff2e88,0xffd23e,0xff7ab8,0xffffff,0xb04dff])});
  }
  /* praça: bancos em volta da fonte + sombra nos cantos */
  for(var bi2=0;bi2<6;bi2++){
    var ba=bi2/6*Math.PI*2+0.4;
    bench(PLAZA.x+Math.cos(ba)*10.5,PLAZA.z+Math.sin(ba)*8,Math.atan2(-Math.cos(ba),-Math.sin(ba)));
  }
  [[-13,-9],[13,-9],[-13,9],[13,9]].forEach(function(off){shadeTree(PLAZA.x+off[0],PLAZA.z+off[1],1.05);});
  [[-10.5,-7.5],[10.5,-7.5],[-10.5,7.5],[10.5,7.5]].forEach(function(off){
    lawnPatch(PLAZA.x+off[0],PLAZA.z+off[1],13.5,8.6,0);
    for(var pf=0;pf<(PERF.weak?6:(PERF.mid?10:16));pf++){
      var pfx=PLAZA.x+off[0]+rand(-5.6,5.6),pfz=PLAZA.z+off[1]+rand(-3.4,3.4);
      if(!grassSurfaceOK(pfx,pfz,0.25))continue;
      flowerData.push({x:pfx,y:groundHeight(pfx,pfz)+0.06,z:pfz,s:rand(0.65,1.1),
        col:pick([0xff2e88,0xffd23e,0xff7ab8,0xffffff])});
    }
  });
  /* ---- cais de madeira na baía (andável, com postes e luz na ponta) ---- */
  var matDock=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:1});
  [[-44,76,-0.28,-1],[70,36,0.22,-1]].forEach(function(dk){
    var len=Math.sqrt(dk[2]*dk[2]+dk[3]*dk[3]),ux=dk[2]/len,uz=dk[3]/len;
    var cx=dk[0]+ux*8,cz=dk[1]+uz*8,rot=Math.atan2(ux,uz);
    if(distHighways(cx,cz)<8)return;
    var deck=box(3.4,0.42,17,matDock,cx,0.62,cz);deck.rotation.y=rot;
    PIER_DECKS.push({x:cx,z:cz,hw:1.7,hd:8.5,rot:rot,y:0.84});
    for(var pi2=0;pi2<4;pi2++){
      [1,-1].forEach(function(side){
        var px=dk[0]+ux*(2+pi2*4.6)+(-uz)*1.5*side,pz=dk[1]+uz*(2+pi2*4.6)+ux*1.5*side;
        var post=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.2,2.6,7),matDock);
        post.position.set(px,-0.35,pz);post.castShadow=true;worldGroup.add(post);
      });
    }
    lamp(dk[0]+ux*15.4,dk[1]+uz*15.4,rot);
    bench(dk[0]+ux*3-uz*2.6,dk[1]+uz*3+ux*2.6,Math.atan2(ux,uz));
  });
  /* ---- arco NEON BAY: ponto de referência do calçadão ---- */
  (function arch(){
    var cx=-72,cz=94,yaw=Math.atan2(-1,0.35);
    var side=[0.33,0.94];
    [1,-1].forEach(function(sd){
      var px=cx+side[0]*4.3*sd,pz=cz+side[1]*4.3*sd,gy=groundHeight(px,pz);
      var post=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.3,5.8,9),
        new THREE.MeshStandardMaterial({color:0x2c3044,roughness:.45,metalness:.7}));
      post.position.set(px,gy+2.9,pz);post.castShadow=true;worldGroup.add(post);
      var strip=new THREE.Mesh(new THREE.BoxGeometry(0.1,4.6,0.1),
        new THREE.MeshBasicMaterial({color:sd>0?0xff2e88:0x22d3ee}));
      strip.position.set(px-0.3,gy+2.7,pz+0.1);worldGroup.add(strip);
      colliders.push({x:px,z:pz,hw:0.4,hd:0.4});
    });
    var gy2=groundHeight(cx,cz);
    var back=box(9.6,2.6,0.22,matSignBack,cx,gy2+6.1,cz);back.rotation.y=yaw;back.castShadow=false;
    [1,-1].forEach(function(sd){
      var sign=new THREE.Mesh(new THREE.PlaneGeometry(9.2,2.3),
        new THREE.MeshBasicMaterial({map:neonSignTexture('NEON BAY',sd>0?'#22d3ee':'#ff2e88',false)}));
      sign.position.set(cx-0.95*0.16*sd,gy2+6.1,cz+0.33*0.16*sd);
      sign.rotation.y=yaw+(sd>0?0:Math.PI);worldGroup.add(sign);
    });
  })();
  /* ---- margem da água: pedras, arbustos e juncos onde a terra encontra o mar/rio ---- */
  var shoreLines=[
    {pts:BAY_POLY,closed:true},{pts:PENINSULA_POLY,closed:true},{pts:ISLAND_POLY,closed:true}
  ];
  RIVERS.forEach(function(r){shoreLines.push({pts:r,closed:false});});
  function nearWater(x,z){
    return isWater(x+4.5,z)||isWater(x-4.5,z)||isWater(x,z+4.5)||isWater(x,z-4.5);
  }
  var wantRocks=Math.floor(270*DETAIL),wantBush=Math.floor(330*DETAIL),wantReeds=Math.floor(250*DETAIL);
  var tries=0;
  while((rockData.length<wantRocks||bushData.length<wantBush+shadeData.length||reedData.length<wantReeds)&&tries<9000){
    tries++;
    var line=pick(shoreLines),seg=Math.floor(rand(0,line.pts.length-(line.closed?0:1)));
    var a=line.pts[seg],b=line.pts[(seg+1)%line.pts.length],t=Math.random();
    var x=lerp(a[0],b[0],t)+rand(-5.5,5.5),z=lerp(a[1],b[1],t)+rand(-5.5,5.5);
    if(inCity(x,z)||isWater(x,z)||distHighways(x,z)<6.5||!nearWater(x,z))continue;
    var h=terrainHeight(x,z);
    if(h<-0.7||h>1.9)continue;
    var roll=Math.random();
    if(roll<0.36&&rockData.length<wantRocks){
      var rockS=rand(0.35,1.5);
      rockData.push({x:x,y:h+0.05,z:z,rot:rand(0,6.28),s:rockS,
        col:pick([0x8a8578,0x767a72,0x9a8a76,0x6e7268])});
      if(rockS>0.65){var rc0={x:x,z:z,hw:rockS*0.62,hd:rockS*0.62};colliders.push(rc0);
        densityColliders.push({c:rc0,idx:rockData.length-1,kind:'rock'});} /* pedra grande barra */
    }
    else if(roll<0.72&&bushData.length<wantBush+shadeData.length)
      bushData.push({x:x,y:h,z:z,rot:rand(0,6.28),s:rand(0.65,1.6),
        col:pick([0xd8f5c8,0xeaffd8,0xc8eec0,0xf2ffd8])});
    else if(h<0.4&&reedData.length<wantReeds)
      reedData.push({x:x,y:h-0.15,z:z,rot:rand(0,6.28),s:rand(0.8,1.5),
        col:pick([0x4a9e5a,0x6ab86a,0x3a8a4c])});
  }
  /* ---- montanhas: pinheiros em aglomerados (não uniforme) + luzes neon pontuais ---- */
  var pineData=[],neonData=[];
  tries=0;
  var wantPines=Math.floor(430*DETAIL);
  while(pineData.length<wantPines&&tries<9000){
    tries++;
    var px2=rand(-455,450),pz2=rand(-235,190);
    if(inCity(px2,pz2)||inSandLand(px2,pz2)||isWater(px2,pz2))continue;
    if(distHighways(px2,pz2)<12||distRivers(px2,pz2)<12)continue;
    var ph=terrainHeight(px2,pz2);
    if(ph<4.5||ph>42)continue;
    if(noise2(px2*0.02+5,pz2*0.02+8)<0.44)continue; /* mata em manchas, com clareiras */
    pineData.push({x:px2,y:ph-0.15,z:pz2,rot:rand(0,6.28),s:rand(0.8,1.6),
      col:pick([0xc4e8c0,0xd8f2c8,0xb8e0c4,0xe4f5d0])});
    var pc0={x:px2,z:pz2,hw:0.4,hd:0.4};colliders.push(pc0);
    densityColliders.push({c:pc0,idx:pineData.length-1,kind:'pine'}); /* tronco do pinheiro é sólido */
  }
  tries=0;
  var wantNeon=Math.floor(110*DETAIL);
  while(neonData.length<wantNeon&&tries<6000){
    tries++;
    var nx2=rand(-450,445),nz2=rand(-235,160);
    if(inCity(nx2,nz2)||isWater(nx2,nz2)||distHighways(nx2,nz2)<14)continue;
    var nh=terrainHeight(nx2,nz2);
    if(nh<9||nh>40)continue;
    neonData.push({x:nx2,y:nh+0.7,z:nz2,s:rand(0.7,1.3),
      col:pick([0xff2e88,0x22d3ee,0xffb03a,0x2effc4])});
  }
  /* neblina em camadas no pé das montanhas (profundidade sem apagar a cidade) */
  var hazeTex=puffTexture();
  (PERF.weak?[]:(PERF.mid?[[-60,40,-228,580,115],[365,38,-155,540,110],[-335,32,155,480,95]]
    :[[-60,40,-228,580,115],[-398,36,-30,540,105],[365,38,-155,540,110],[-335,32,155,480,95],[255,34,-218,500,100]])).forEach(function(hz){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:hazeTex,color:0xffb8d0,transparent:true,
      opacity:0.16,depthWrite:false,fog:false}));
    sp.position.set(hz[0],hz[1],hz[2]);sp.scale.set(hz[3],hz[4],1);sp.renderOrder=1;worldGroup.add(sp);
  });
  /* letreiro na encosta norte: referência de longe, estilo placa de colina */
  (function hillside(){
    var cv=document.createElement('canvas');
    cv.width=Math.round(1024*PERF.textureScale);cv.height=Math.round(176*PERF.textureScale);
    var g=cv.getContext('2d');g.scale(PERF.textureScale,PERF.textureScale);
    g.clearRect(0,0,1024,176);
    g.textAlign='center';g.textBaseline='middle';
    g.font='900 128px "Arial Black", Arial, sans-serif';
    g.shadowColor='#ff2e88';g.shadowBlur=34;g.fillStyle='#fff3f8';
    g.fillText('NEON BAY',512,92);
    var tex=new THREE.CanvasTexture(cv);
    if('colorSpace' in tex)tex.colorSpace=THREE.SRGBColorSpace;
    var hy=terrainHeight(-24,-198);
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(84,14.4),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
    sign.position.set(-24,hy+12,-198);sign.rotation.x=-0.3;worldGroup.add(sign);
    [-52,4].forEach(function(sx){
      var gy=terrainHeight(sx,-196);
      var post=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.5,18,7),
        new THREE.MeshStandardMaterial({color:0x4a4f66,roughness:.7}));
      post.position.set(sx,gy+7,-196);worldGroup.add(post);
      colliders.push({x:sx,z:-196,hw:0.55,hd:0.55});
    });
  })();
  densityColliders.forEach(function(dc){
    var full=dc.kind==='pine'?pineData.length:rockData.length;
    if(full)dc.c.densityFrac=(dc.idx+1)/full;
  });
  /* ---- instâncias de tudo ---- */
  var blobInstMat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:0.42,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  blobMats.push({mat:blobInstMat,base:0.42});
  blobInstMat.opacity=Math.min(0.92,0.42*contactShadowFactor());
  var blobPartGeo=new THREE.PlaneGeometry(1,1);blobPartGeo.rotateX(-Math.PI/2);
  function blobPart(size){return{geo:blobPartGeo,mat:blobInstMat,oy:0.06,sx:size,sz:size,shadow:false,noColor:true,ro:2};}
  instData(benchData,[
    {geo:new THREE.BoxGeometry(2.25,0.15,0.64),mat:new THREE.MeshStandardMaterial({color:0xa87a52,roughness:.9}),oy:0.56},
    {geo:new THREE.BoxGeometry(2.25,0.58,0.1),mat:new THREE.MeshStandardMaterial({color:0x9a6e48,roughness:.9}),oy:0.98,oz:-0.31,rx:-0.16},
    {geo:new THREE.BoxGeometry(0.13,0.56,0.58),mat:new THREE.MeshStandardMaterial({color:0x2c3044,roughness:.5,metalness:.6}),ox:-0.96,oy:0.28,shadow:false},
    {geo:new THREE.BoxGeometry(0.13,0.56,0.58),mat:new THREE.MeshStandardMaterial({color:0x2c3044,roughness:.5,metalness:.6}),ox:0.96,oy:0.28,shadow:false}
  ]);
  shadeData.forEach(function(d,i){
    d.sy=rand(0.9,1.28);
    registerTreeCrown(d.x,d.y+5.1*d.s*d.sy,d.z,2.5*d.s,i%3===1?'flower':'shade');
  });
  instData(shadeData,[blobPart(6.8),{geo:trunkBranchGeo(),mat:matBark,noColor:true}]);
  [0,1,2].forEach(function(v){
    var mine=shadeData.filter(function(d,i){return i%3===v;});
    instData(mine,[{geo:canopyGeo(v),mat:v===1?matCanopyFlower:matCanopy}]);
  });
  instData(bushData.filter(function(d,i){return i%3!==0;}),
    [blobPart(2.3),{geo:bushGeo(0),mat:matBush}],true);
  instData(bushData.filter(function(d,i){return i%3===0;}),
    [blobPart(2.3),{geo:bushGeo(1),mat:matBushFlower}],true);
  instData(rockData,[
    blobPart(2.3),
    {geo:new THREE.DodecahedronGeometry(0.8,0),mat:matRockShore,oy:0.22,sy:0.68},
    {geo:new THREE.DodecahedronGeometry(0.42,0),mat:matRockShore,ox:0.72,oy:0.1,oz:0.3,sy:0.6}
  ],true);
  var reedParts=[];
  for(var rd=0;rd<5;rd++){ /* junco em leque, nao cone unico */
    var rc=new THREE.ConeGeometry(0.13,2.3,5);rc.translate(0,1.15,0);
    rc.rotateZ((rd-2)*0.16);rc.rotateY(rd*1.26);
    reedParts.push(rc.index?rc.toNonIndexed():rc);
  }
  var reedGeo=THREE.BufferGeometryUtils.mergeGeometries(reedParts,false);
  instData(reedData,[
    {geo:reedGeo,mat:new THREE.MeshStandardMaterial({roughness:1,flatShading:true}),shadow:false}
  ],true);
  var stemGeo=new THREE.ConeGeometry(0.035,0.44,5);stemGeo.translate(0,0.22,0);
  instData(flowerData,[
    {geo:stemGeo,mat:new THREE.MeshStandardMaterial({color:0x2e8a4c,roughness:1}),shadow:false,noColor:true},
    {geo:new THREE.SphereGeometry(0.115,8,6),mat:new THREE.MeshStandardMaterial({roughness:.7,emissive:0x222222}),oy:0.47,sy:0.78,shadow:false}
  ],true);
  pineData.forEach(function(d){
    d.sy=rand(0.85,1.35);
    registerTreeCrown(d.x,d.y+4.9*d.s*d.sy,d.z,1.9*d.s,'pine');
  });
  instData(pineData,[blobPart(4.6),{geo:pineTrunkGeo(),mat:matBark,shadow:false,noColor:true}],true);
  [0,1].forEach(function(v){
    instData(pineData.filter(function(d,i){return i%2===v;}),
      [{geo:pineGeo(v),mat:matPine,shadow:false}],true);
  });
  instData(neonData,[
    {geo:new THREE.SphereGeometry(0.45,8,6),mat:new THREE.MeshBasicMaterial({color:0xffffff}),shadow:false}
  ],true);
})();
buildPalms();buildLamps();
/* semáforos nos cruzamentos principais, ciclando de verdade */
var trafficLights=[];
function trafficLight(x,z,off){
  var g=new THREE.Group();g.position.set(x,0,z);
  var cx=x+(x>0?-9.4:9.4),cz=z+(z>0?-9.4:9.4);
  g.rotation.y=Math.atan2(cx-x,cz-z);
  var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.15,5.4,8),matPole);
  pole.position.y=2.7;pole.castShadow=true;g.add(pole);
  box(0.14,0.14,2.7,matPole,0,5.3,1.35,g);
  box(0.52,1.35,0.4,new THREE.MeshStandardMaterial({color:0x22222c,roughness:.6}),0,4.55,2.62,g);
  var lamps={};
  [['red',0xff2244,5.02],['yellow',0xffc93e,4.55],['green',0x2eff8a,4.08]].forEach(function(d){
    var lampMesh=new THREE.Mesh(new THREE.SphereGeometry(0.16,14,10),new THREE.MeshBasicMaterial({color:0x1a1a22}));
    lampMesh.position.set(0,d[2],2.84);lampMesh.scale.z=0.55;g.add(lampMesh);
    var visor=box(0.44,0.07,0.42,matPole,0,d[2]+0.19,2.88,g);visor.rotation.x=0.35;visor.castShadow=false;
    lamps[d[0]]={mesh:lampMesh,on:d[1]};
  });
  var tlBlob=makeBlob(1.5,1.5,0.4);tlBlob.position.y=0.06;g.add(tlBlob);
  worldGroup.add(g);
  colliders.push({x:x,z:z,hw:0.35,hd:0.35});
  trafficLights.push({lamps:lamps,off:off,x:x,z:z,cx:cx,cz:cz});
}
[[-14.4,11.4,0],[44.4,11.4,4.5],[-54.4,41.4,0],[84.4,-18.4,4.5],[164.4,-48.4,4.5],[-134.4,-18.4,0]].forEach(function(t){trafficLight(t[0],t[1],t[2]);});
var boats=[];
function boat(x,z,color){
  var g=new THREE.Group();g.position.set(x,0,z);
  var hull=new THREE.Mesh(new THREE.CylinderGeometry(1.5,0.7,7,6),new THREE.MeshStandardMaterial({color:color,roughness:.5,flatShading:true}));
  hull.rotation.z=Math.PI/2;hull.scale.set(1,1,0.55);hull.position.y=0.2;hull.castShadow=true;g.add(hull);
  box(6.4,0.3,1.72,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35,envMapIntensity:.9}),0,0.62,0,g).castShadow=false;
  box(6.5,0.16,1.78,new THREE.MeshStandardMaterial({color:color,roughness:.3,metalness:.2,envMapIntensity:1}),0,0.42,0,g).castShadow=false; /* faixa viva no casco */
  box(2.2,1,1.7,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4,envMapIntensity:.8}),-0.4,1,0,g);
  box(2.24,0.42,1.74,matGlass,-0.4,1.22,0,g).castShadow=false;
  [-0.8,0.8].forEach(function(rz){ /* guarda-mancebo cromado da proa */
    var rail=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,2.6,6),stdMat(0xd8e2f0,.18,1));
    rail.rotation.z=Math.PI/2;rail.position.set(2.1,1.05,rz);g.add(rail);
  });
  var wake=new THREE.Mesh(new THREE.PlaneGeometry(9,3.4),
    new THREE.MeshBasicMaterial({map:blobTex,color:0xdff4ff,transparent:true,opacity:0.3,depthWrite:false}));
  wake.rotation.x=-Math.PI/2;wake.position.set(-5.4,-0.55,0);wake.renderOrder=2;g.add(wake);
  var mast=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,5.4,5),matPole);
  mast.position.set(1.1,3.2,0);g.add(mast);
  var sailGeo=new THREE.PlaneGeometry(2.6,4.2,6,6);
  (function(){var sp=sailGeo.attributes.position;
    for(var si=0;si<sp.count;si++){var sx=sp.getX(si),sy=sp.getY(si);
      sp.setZ(si,Math.sin((sx/2.6+0.5)*Math.PI)*0.34*(1-Math.abs(sy)/2.6));}
    sailGeo.computeVertexNormals();})();
  var sail=new THREE.Mesh(sailGeo,new THREE.MeshStandardMaterial({color:0xfff6e8,side:THREE.DoubleSide,roughness:.85,envMapIntensity:.4}));
  sail.position.set(2.2,3.1,0);sail.rotation.y=0.5;sail.castShadow=true;g.add(sail);
  var sailStripe=box(2.5,0.5,0.04,new THREE.MeshStandardMaterial({color:color,roughness:.8}),2.2,2.1,0.18,g);
  sailStripe.rotation.y=0.5;sailStripe.castShadow=false;
  g.rotation.y=rand(0,6.28);worldGroup.add(g);boats.push(g);colliders.push({x:x,z:z,hw:1.9,hd:1.9});return g;
}
boat(30,16,0xff2e88);boat(88,-10,0x22d3ee);boat(-38,44,0xffd23e);boat(215,72,0xffffff);boat(322,42,0xff2e88);boat(268,-36,0x22d3ee);boat(120,96,0xffd23e);
/* gas station + garage landmarks */
var FUEL_PUMPS=[]; /* bombas que explodem (atualização grande) */
function landmark(x,z,label,color){
  var g=new THREE.Group();g.position.set(x,groundHeight(x,z),z);
  box(20,0.1,16,matAsphalt,0,0.04,0,g).castShadow=false;
  PIER_DECKS.push({x:x,z:z,hw:10,hd:8,rot:0,y:g.position.y+0.09});
  box(11,5.5,8,pick(facadeMats),-3,2.75,-3,g);
  var canopy=box(13,0.5,10,new THREE.MeshStandardMaterial({color:color,roughness:.6}),3,5.6,2,g);
  [[-2.5,-2],[8.5,-2],[-2.5,6],[8.5,6]].forEach(function(p){
    box(0.35,5.6,0.35,matPole,p[0],2.8,p[1],g);
    colliders.push({x:x+p[0],z:z+p[1],hw:0.3,hd:0.3});
  });
  for(var i=0;i<3;i++){
    /* grupo próprio: ao explodir some a bomba inteira (corpo, faixa, visor
       e mangueira) — antes só o corpo sumia e o resto flutuava no ar */
    var pg=new THREE.Group();pg.position.set(0.5+i*3.4,0,2);g.add(pg);
    box(0.9,1.5,0.7,new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.5}),0,0.85,0,pg);
    /* detalhe da bomba: faixa vermelha, visor e mangueira — lê como bomba de verdade */
    box(0.94,0.34,0.74,new THREE.MeshStandardMaterial({color:color,roughness:.45,emissive:color,emissiveIntensity:.25}),0,1.42,0,pg).castShadow=false;
    box(0.58,0.42,0.06,new THREE.MeshBasicMaterial({color:0xbfeaff}),0,1.02,0.38,pg).castShadow=false;
    box(0.5,0.3,0.06,new THREE.MeshStandardMaterial({color:0x22222c,roughness:.6}),0,0.55,0.38,pg).castShadow=false;
    var hose=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.045,6,14,Math.PI*1.25),
      new THREE.MeshStandardMaterial({color:0x1c1c24,roughness:.85}));
    hose.position.set(0.5,0.95,0);hose.rotation.z=-0.6;pg.add(hose);
    var pumpObj={x:x+0.5+i*3.4,z:z+2,y:g.position.y,hp:60,alive:true,respawn:0,mesh:pg,group:g};
    /* colisor amarrado à bomba: explodiu, o colisor desliga junto
       (sem parede invisível no lugar do destroço) */
    colliders.push({x:pumpObj.x,z:pumpObj.z,hw:0.55,hd:0.45,pump:pumpObj});
    FUEL_PUMPS.push(pumpObj);
  }
  var sign=new THREE.Mesh(new THREE.PlaneGeometry(11,2.7),new THREE.MeshBasicMaterial({map:neonSignTexture(label,color===0xff2e88?'#ff2e88':'#22d3ee',false)}));
  sign.position.set(3,7.4,2);g.add(sign);
  worldGroup.add(g);colliders.push({x:x-3,z:z-3,hw:5.5,hd:4});
  return g;
}
landmark(-185,-73,'POSTO NEON',0xff2e88);
landmark(175,-73,'OFICINA',0x0e7c9c);
