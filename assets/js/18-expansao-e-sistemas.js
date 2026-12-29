/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 18 de 19
   Expansão do mapa + sistemas do diretor
   ------------------------------------------------------------
   Terras do norte ligadas pela brecha da rodovia nas montanhas:
   Parque do Passeio (lago pra passear), Vila Seca (vila rural
   pobre, 21 casas com varal/sujeira/terra seca), Condomínio
   Vista Alta (zona rica, asfalto e casas lindas, dá pra entrar)
   e Porto Alto (cidade maior que Neon Bay: 33 casas + 33
   comércios = 66 lugares não acessíveis, 3 parques, tudo
   asfaltado). Mapa jogável ~2,5 × 2,1 km ligados por rodovia.
   Também: polícia a pé (patrulha, desce da viatura, persegue,
   atira e prende) e gente dentro dos veículos (motorista,
   passageiro, piloto de moto, policiais na viatura).
   Celular fraco: LOD perto, menos props/gente — leve pixelado.
   Carregado pelo index.html, em ordem (defer). Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= regiões e estradas do norte ================= */
var EXP_REGIONS=[
  {id:'parque',name:'PARQUE DO PASSEIO',sub:'Lago, gramado e quiosque — lugar de passear',
   x:-110,z:-430,x0:-300,x1:80,z0:-545,z1:-315},
  {id:'vila',name:'VILA SECA',sub:'Vila rural: 21 casas, varal, sujeira e terra seca',
   x:-820,z:-760,x0:-1020,x1:-620,z0:-905,z1:-615},
  {id:'condo',name:'CONDOMÍNIO VISTA ALTA',sub:'Zona rica: rua asfaltada e casas lindas — pode entrar',
   x:760,z:-760,x0:555,x1:965,z0:-925,z1:-595},
  {id:'porto',name:'PORTO ALTO',sub:'Cidade grande: 33 casas + 33 comércios, 3 parques, tudo asfaltado',
   x:0,z:-1420,x0:-545,x1:545,z0:-1745,z1:-1095}
];
function expRegionAt(x,z){
  for(var i=0;i<EXP_REGIONS.length;i++){
    var r=EXP_REGIONS[i];
    if(x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1)return r;
  }
  return null;
}
function rectDist(x,z,r){
  var dx=Math.max(r.x0-x,0,x-r.x1),dz=Math.max(r.z0-z,0,z-r.z1);
  return Math.sqrt(dx*dx+dz*dz);
}
/* estradas: pts, largura, terra? — viram asfalto/terra, segmento no
   ROAD_SEGMENTS (polícia, minimapa, superfície) e altura de chão */
var EXP_ROADS=[
  {pts:[[-108,-205],[-110,-320],[-110,-430],[-110,-620],[-110,-760]],w:15},          /* Rodovia do Norte */
  {pts:[[-620,-760],[-110,-760],[555,-760]],w:15},                                  /* ligação leste-oeste */
  {pts:[[-1020,-760],[-820,-760],[-620,-760]],w:12,dirt:true},                      /* estrada de terra da vila */
  {pts:[[-110,-760],[-72,-950],[-24,-1095],[0,-1240],[0,-1745]],w:16},              /* subida pra Porto Alto */
  {pts:[[-820,-905],[-820,-760],[-820,-615]],w:10,dirt:true},                        /* rua principal da vila */
  {pts:[[-980,-835],[-820,-835],[-660,-835]],w:9,dirt:true},
  {pts:[[-980,-685],[-820,-685],[-660,-685]],w:9,dirt:true},
  {pts:[[555,-760],[760,-760],[965,-760]],w:13},                                    /* avenida do condomínio */
  {pts:[[640,-880],[640,-760],[640,-640]],w:11},
  {pts:[[880,-880],[880,-760],[880,-640]],w:11},
  {pts:[[640,-880],[880,-880]],w:11},
  {pts:[[640,-640],[880,-640]],w:11},
  {pts:[[-260,-500],[-110,-500],[40,-500]],w:9},                                    /* volta do parque */
  {pts:[[-260,-360],[-110,-360],[40,-360]],w:9}
];
/* grade de Porto Alto: avenidas e ruas (tudo asfaltado) */
var PORTO_AV=[-440,-330,-220,-110,0,110,220,330,440];
var PORTO_ST=[-1660,-1550,-1440,-1330,-1220];
PORTO_AV.forEach(function(ax){EXP_ROADS.push({pts:[[ax,-1745],[ax,-1095]],w:ax===0?16:13});});
PORTO_ST.forEach(function(sz){EXP_ROADS.push({pts:[[-545,sz],[545,sz]],w:13});});

function expRoadDist(x,z){
  var best=1e9,bestDirt=false,bestW=13;
  for(var i=0;i<EXP_ROADS.length;i++){
    var rd=EXP_ROADS[i];
    var d=distPolyline(x,z,rd.pts)-rd.w/2;
    if(d<best){best=d;bestDirt=!!rd.dirt;bestW=rd.w;}
  }
  return{d:best,dirt:bestDirt,w:bestW};
}
var EXP_LAKE={x:-185,z:-445,rx:78,rz:52};
function inExpLake(x,z){
  var dx=(x-EXP_LAKE.x)/EXP_LAKE.rx,dz=(z-EXP_LAKE.z)/EXP_LAKE.rz;
  return dx*dx+dz*dz<1;
}
/* altura das terras do norte: colina longe, platô nas regiões,
   pista plana nas estradas, lago escavado no parque */
var _origGroundHeight=groundHeight;
function expHeight(x,z){
  var dReg=1e9,reg=null;
  EXP_REGIONS.forEach(function(r){
    var d=rectDist(x,z,r);
    if(d<dReg){dReg=d;reg=r;}
  });
  var rd=expRoadDist(x,z);
  var mask=sstep(26,170,Math.min(dReg,Math.max(rd.d,0)));
  var h=0.25+(noise2(x*0.004+3,z*0.004+8)*13+noise2(x*0.016,z*0.016)*2.6)*mask;
  /* platô da região */
  var padH=0.35;
  h=lerp(padH,h,sstep(0,20,dReg));
  /* lago do parque: fundo abaixo da água (dá pra nadar) */
  if(reg&&reg.id==='parque'){
    var ldx=(x-EXP_LAKE.x)/(EXP_LAKE.rx+16),ldz=(z-EXP_LAKE.z)/(EXP_LAKE.rz+16);
    var ld=Math.sqrt(ldx*ldx+ldz*ldz);
    if(ld<1.25)h=lerp(-1.15,h,sstep(0.82,1.25,ld));
  }
  /* pista */
  if(rd.d<7){
    var roadH=rd.dirt?0.42:0.46;
    h=lerp(roadH,h,sstep(0.4,7,rd.d));
  }
  /* transição com o mapa antigo: desce da montanha pela brecha */
  if(z>-345){
    var t=sstep(-232,-345,z);
    var orig=_origGroundHeight(x,Math.max(z,-238));
    h=lerp(orig,h,t);
  }
  return h;
}
groundHeight=function(x,z){
  if(z<-178&&(z<-248||Math.abs(x+110)<34))return expHeight(x,z);
  return _origGroundHeight(x,z);
};
var _origIsWater=isWater;
isWater=function(x,z){
  if(z<-300)return inExpLake(x,z);
  return _origIsWater(x,z);
};
function expansionSurface(x,z){
  if(z>=-178)return null;
  if(inExpLake(x,z))return 'sand';
  var rd=expRoadDist(x,z);
  if(rd.d<0.6)return rd.dirt?'sand':'asphalt';
  var reg=expRegionAt(x,z);
  if(reg){
    if(reg.id==='vila')return 'sand';       /* terra seca */
    if(reg.id==='porto')return 'sidewalk';  /* tudo asfaltado/calçada */
    if(reg.id==='condo')return 'sidewalk';
    return 'grass';                          /* parque */
  }
  return 'grass';
}
/* limite novo do mapa: Neon Bay + terras do norte num polígono só */
MAP_LIMIT.length=0;
[[-1260,-1860],[1260,-1860],[1260,-165],[423,-100],[423,217],[-354,217],
 [-444,130],[-444,-165],[-1260,-165]].forEach(function(p){MAP_LIMIT.push(p);});
/* a linha vermelha antiga some; a nova fecha o mapa expandido */
scene.traverse(function(o){
  if(o.isMesh&&o.material&&o.material.color&&o.material.color.getHex()===0xd8342c&&o.geometry&&o.geometry.attributes.position&&o.geometry.attributes.position.count>40)
    o.visible=false;
});

/* ================= helpers de construção (fundido = leve) ================= */
var expMatVertex=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.04,envMapIntensity:.45});
expMatVertex.userData.parallaxKind='expSurface';
var expMatGlow=new THREE.MeshBasicMaterial({vertexColors:true});
var expMatFlat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true,envMapIntensity:.35});
function expColored(parts,geo,color){
  var g=geo.index?geo.toNonIndexed():geo;
  var n=g.attributes.position.count,cols=new Float32Array(n*3);
  var c=new THREE.Color(color);
  for(var i=0;i<n;i++){cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));
  parts.push(g);return g;
}
function expBox(parts,w,h,d,x,y,z,color,rotY){
  return expColored(parts,xformGeo(new THREE.BoxGeometry(w,h,d),x,y,z,0,rotY||0,0),color);
}
function expCyl(parts,r0,r1,h,x,y,z,color,seg,rx,rz){
  return expColored(parts,xformGeo(new THREE.CylinderGeometry(r0,r1,h,seg||10),x,y,z,rx||0,0,rz||0),color);
}
function expCone(parts,r,h,x,y,z,color,seg,rotY){
  return expColored(parts,xformGeo(new THREE.ConeGeometry(r,h,seg||4),x,y,z,0,rotY||0,0),color);
}
function expFlush(parts,mat,x,z,near,shadow){
  if(!parts.length)return null;
  var mesh=mergedMesh(parts,mat,shadow);
  if(!mesh)return null;
  worldGroup.add(mesh);
  if(near)lodRegister(mesh,{x:x,z:z,near:near,hideOnly:true});
  return mesh;
}
function expSign(x,z,rotY,w,h,lines,bg,fg,y){
  var tex=canvasTex(512,Math.round(512*h/w),function(g,W,H){
    g.fillStyle=bg;g.fillRect(0,0,W,H);
    g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(8,8,W-16,H-16);
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    lines.forEach(function(ln,i){
      var size=ln[1]||54;
      g.font='900 '+size+'px "Arial Narrow", Arial, sans-serif';
      var tw=g.measureText(ln[0]).width;
      if(tw>W-36){size=Math.floor(size*(W-36)/tw);g.font='900 '+size+'px "Arial Narrow", Arial, sans-serif';}
      g.fillText(ln[0],W/2,H*(i+0.5)/lines.length);
    });
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  var gy=groundHeight(x,z);
  var grp=new THREE.Group();grp.position.set(x,gy,z);grp.rotation.y=rotY;
  var board=new THREE.Mesh(new THREE.BoxGeometry(w,h,0.18),
    new THREE.MeshStandardMaterial({color:0x22222e,roughness:.6}));
  board.position.y=(y||4.2);board.castShadow=true;grp.add(board);
  [0.11,-0.11].forEach(function(off,i){
    var face=new THREE.Mesh(new THREE.PlaneGeometry(w-0.15,h-0.15),
      new THREE.MeshBasicMaterial({map:tex}));
    face.position.set(0,(y||4.2),off);if(i)face.rotation.y=Math.PI;grp.add(face);
  });
  [-w/2+0.5,w/2-0.5].forEach(function(off){
    var post=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,(y||4.2),8),matPole);
    post.position.set(off,(y||4.2)/2,0);post.castShadow=true;grp.add(post);
  });
  worldGroup.add(grp);
  lodRegister(grp,{x:x,z:z,near:330,hideOnly:true});
  /* colisor nos POSTES da placa (antes era um bloco invisível no centro
     e dava pra atravessar os postes) */
  [-w/2+0.5,w/2-0.5].forEach(function(off){
    var pp=expLocal(x,z,off,0,rotY);
    colliders.push({x:pp[0],z:pp[1],hw:0.28,hd:0.28});
  });
  return grp;
}
/* árvores/palmeiras/postes instanciados (1 desenho pra centenas) */
var EXP_TREES=[],EXP_PALMS=[],EXP_LAMPS=[];
function expTree(x,z,s,pine){EXP_TREES.push({x:x,z:z,s:s||1,pine:!!pine});}
function expPalm(x,z,s){EXP_PALMS.push({x:x,z:z,s:s||1});}
function expLamp(x,z,rot){EXP_LAMPS.push({x:x,z:z,rot:rot||0});colliders.push({x:x,z:z,hw:0.3,hd:0.3});}
function expFlushVegetation(){
  var dummy=new THREE.Object3D(),col=new THREE.Color();
  if(EXP_TREES.length){
    var trunkGeo=new THREE.CylinderGeometry(0.16,0.3,2.6,7);trunkGeo.translate(0,1.3,0);
    var trunks=new THREE.InstancedMesh(trunkGeo,
      matBark,EXP_TREES.length);
    var canopyGeo=new THREE.IcosahedronGeometry(1.9,1);canopyGeo.translate(0,4.1,0);
    var canopies=new THREE.InstancedMesh(canopyGeo,
      windify(new THREE.MeshStandardMaterial({map:leafTex,roughness:.9,flatShading:true,envMapIntensity:.35}),
        0.16,2.2,6.0,'exp-canopy'),EXP_TREES.length);
    EXP_TREES.forEach(function(t,i){
      var y=groundHeight(t.x,t.z);
      dummy.position.set(t.x,y-0.1,t.z);
      dummy.rotation.set(0,hash2(t.x,t.z)*6.28,0);
      dummy.scale.set(t.s,t.s*(t.pine?1.7:1),t.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i,dummy.matrix);
      canopies.setMatrixAt(i,dummy.matrix);
      canopies.setColorAt(i,col.setHSL(0.32+hash2(t.z,t.x)*0.06,0.55,t.pine?0.24:0.34+hash2(t.x*2,t.z)*0.12));
      colliders.push({x:t.x,z:t.z,hw:0.34,hd:0.34,densityFrac:(i+1)/EXP_TREES.length});
      registerTreeCrown(t.x,y+4.1*t.s*(t.pine?1.7:1),t.z,1.9*t.s,t.pine?'pine':'shade');
    });
    trunks.instanceMatrix.needsUpdate=true;canopies.instanceMatrix.needsUpdate=true;
    if(canopies.instanceColor)canopies.instanceColor.needsUpdate=true;
    trunks.castShadow=canopies.castShadow=true;
    worldGroup.add(trunks);worldGroup.add(canopies);
    mobileDensityRegister(trunks);mobileDensityRegister(canopies);
  }
  if(EXP_PALMS.length){
    var pTrunk=new THREE.CylinderGeometry(0.14,0.26,5.6,8);pTrunk.translate(0,2.8,0);
    var pTrunks=new THREE.InstancedMesh(pTrunk,matTrunk,EXP_PALMS.length);
    var crownParts=[];
    for(var f=0;f<7;f++){
      var fg=frondGeo.clone();
      var m=new THREE.Matrix4().compose(
        new THREE.Vector3(0,5.7,0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5,f/7*Math.PI*2,0,'YXZ')),
        new THREE.Vector3(0.85,0.85,0.85));
      fg.applyMatrix4(m);crownParts.push(fg.index?fg.toNonIndexed():fg);
    }
    var crownGeo=THREE.BufferGeometryUtils.mergeGeometries(crownParts,false);
    var crowns=new THREE.InstancedMesh(crownGeo,matFrond,EXP_PALMS.length);
    EXP_PALMS.forEach(function(t,i){
      var y=groundHeight(t.x,t.z);
      dummy.position.set(t.x,y-0.1,t.z);
      dummy.rotation.set(rand(-0.06,0.06),hash2(t.x,t.z)*6.28,rand(-0.06,0.06));
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i,dummy.matrix);
      crowns.setMatrixAt(i,dummy.matrix);
      colliders.push({x:t.x,z:t.z,hw:0.34,hd:0.34,densityFrac:(i+1)/EXP_PALMS.length});
      registerTreeCrown(t.x,y+5.7*t.s,t.z,2.2*t.s,'palm');
    });
    pTrunks.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=true;
    pTrunks.castShadow=crowns.castShadow=true;
    worldGroup.add(pTrunks);worldGroup.add(crowns);
    mobileDensityRegister(pTrunks);mobileDensityRegister(crowns);
  }
  if(EXP_LAMPS.length){
    var lampParts=[];
    expColored(lampParts,xformGeo(new THREE.CylinderGeometry(0.09,0.13,5.4,8),0,2.7,0),0x3a3f52);
    expBox(lampParts,0.1,0.1,1.7,0,5.35,0.8,0x3a3f52);
    var lampGeo=THREE.BufferGeometryUtils.mergeGeometries(lampParts,false);
    var lampInst=new THREE.InstancedMesh(lampGeo,expMatVertex,EXP_LAMPS.length);
    var headGeo=new THREE.BoxGeometry(0.34,0.14,0.62);headGeo.translate(0,5.3,1.55);
    var headInst=new THREE.InstancedMesh(headGeo,
      (typeof LAMP_MATS!=='undefined'&&LAMP_MATS)?LAMP_MATS.lens:new THREE.MeshBasicMaterial({color:0xffe2a8}),
      EXP_LAMPS.length);
    EXP_LAMPS.forEach(function(L,i){
      dummy.position.set(L.x,groundHeight(L.x,L.z),L.z);
      dummy.rotation.set(0,L.rot,0);dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lampInst.setMatrixAt(i,dummy.matrix);
      headInst.setMatrixAt(i,dummy.matrix);
    });
    lampInst.instanceMatrix.needsUpdate=true;headInst.instanceMatrix.needsUpdate=true;
    lampInst.castShadow=true;
    worldGroup.add(lampInst);worldGroup.add(headInst);
  }
}

/* ================= terreno + estradas do norte ================= */
(function buildExpTerrain(){
  var W=2520,D=1700,cx=0,cz=-1015;
  var SX=PERF.weak?84:(PERF.mid?104:132),SZ=PERF.weak?58:(PERF.mid?72:92);
  var geo=new THREE.PlaneGeometry(W,D,SX,SZ);geo.rotateX(-Math.PI/2);
  var pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
  var cGrass=new THREE.Color(0x2e8a46),cGrassL=new THREE.Color(0x46b85a),
      cDry=new THREE.Color(0xb89a5a),cDirt=new THREE.Color(0x9a7a4e),
      cRock=new THREE.Color(0x7a7d72),cSand=new THREE.Color(0xe8d29a),
      cCity=new THREE.Color(0x9aa0aa),tmp=new THREE.Color();
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i)+cx,z=pos.getZ(i)+cz;
    var h=expHeight(x,z);
    pos.setY(i,h);
    var reg=expRegionAt(x,z),n=noise2(x*0.02+5,z*0.02+9);
    tmp.copy(cGrass).lerp(cGrassL,n*0.7);
    if(x<-480&&z>-1010)tmp.lerp(cDry,0.62);              /* sertão da vila: terra seca */
    else if(x<-350)tmp.lerp(cDry,0.3);
    if(reg&&reg.id==='vila')tmp.copy(cDirt).lerp(cDry,n*0.5);
    if(reg&&reg.id==='porto')tmp.copy(cCity);
    if(reg&&reg.id==='condo')tmp.copy(cGrassL).lerp(cGrass,n*0.4);
    if(reg&&reg.id==='parque')tmp.copy(cGrassL).lerp(cGrass,n*0.35);
    if(h>7)tmp.lerp(cRock,clamp((h-7)/9,0,0.75));
    if(inExpLake(x,z))tmp.copy(cSand);
    var rd=expRoadDist(x,z);
    if(rd.d<4&&rd.dirt)tmp.lerp(cDirt,0.8);
    colors[i*3]=tmp.r;colors[i*3+1]=tmp.g;colors[i*3+2]=tmp.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  var detail=grassTex.clone();detail.needsUpdate=true;detail.repeat.set(220,150);
  var expTerrainMat=new THREE.MeshStandardMaterial({
    map:detail,vertexColors:true,roughness:.96,envMapIntensity:.32});
  expTerrainMat.userData.parallaxKind='terrain';
  var mesh=new THREE.Mesh(geo,expTerrainMat);
  mesh.position.set(cx,0,cz);mesh.receiveShadow=true;
  worldGroup.add(mesh);
  /* platôs/pisos de cada região */
  var padParts=[],padGlow=[];
  EXP_REGIONS.forEach(function(r){
    var w=r.x1-r.x0,d=r.z1-r.z0,mx=(r.x0+r.x1)/2,mz=(r.z0+r.z1)/2;
    var col=r.id==='vila'?0xa8845c:(r.id==='porto'?0xb4bac2:(r.id==='condo'?0x8fd49a:0x5cc46e));
    expBox(padParts,w,0.5,d,mx,0.12,mz,col);
    if(r.id==='porto'||r.id==='condo'){
      /* calçadas claras em volta dos quarteirões */
      expBox(padParts,w-8,0.56,d-8,mx,0.14,mz,r.id==='porto'?0xc2c8d2:0xd8e8dc);
    }
  });
  expFlush(padParts,expMatVertex,0,-1000,0,false);
  /* lago do parque */
  var lake=new THREE.Mesh(new THREE.CircleGeometry(1,40),
    (PERF.weak||PERF.mid)
      ?new THREE.MeshPhongMaterial({color:0x1478c2,shininess:90,specular:0xffb0d0,transparent:true,opacity:.94,emissive:0x6e1e4e,emissiveIntensity:.22})
      :new THREE.MeshPhysicalMaterial({color:0x1478c2,roughness:.08,metalness:.05,envMapIntensity:1.5,transparent:true,opacity:.94,emissive:0x6e1e4e,emissiveIntensity:.22}));
  lake.rotation.x=-Math.PI/2;
  lake.scale.set(EXP_LAKE.rx,EXP_LAKE.rz,1);
  lake.position.set(EXP_LAKE.x,0.16,EXP_LAKE.z);
  worldGroup.add(lake);
  /* estradas: fita seguindo a altura + faixa central + postes */
  var dirtTexC=canvasTex(256,256,function(g){
    g.fillStyle='#a8845c';g.fillRect(0,0,256,256);
    speckle(g,5200,['#8a6a42','#c49a68','#77572f','#d8b47e'],3,0.55);
    g.fillStyle='rgba(90,64,36,.5)';
    g.fillRect(52,0,34,256);g.fillRect(170,0,34,256); /* trilhas de pneu */
  });
  dirtTexC.repeat.set(1,1);
  var matDirt=new THREE.MeshStandardMaterial({map:dirtTexC,bumpMap:dirtTexC,bumpScale:.3,roughness:1,
    side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  matDirt.userData.parallaxKind='dirt';
  var dashParts=[];
  EXP_ROADS.forEach(function(rd){
    var mesh2=ribbonMesh(rd.pts,rd.w,rd.dirt?matDirt:matRoadRibbon,0.05,
      function(x,z,cx2,cz2){return expHeight(cx2,cz2);});
    lodRegister(mesh2,{x:rd.pts[0][0],z:rd.pts[0][1],near:950,hideOnly:true});
    ROAD_SEGMENTS.push({x1:rd.pts[0][0],z1:rd.pts[0][1],
      x2:rd.pts[rd.pts.length-1][0],z2:rd.pts[rd.pts.length-1][1],curve:rd.pts});
    /* faixas centrais + postes ao longo da pista */
    for(var s=0;s<rd.pts.length-1;s++){
      var a=rd.pts[s],b=rd.pts[s+1];
      var len=dist2d(a[0],a[1],b[0],b[1]),steps=Math.floor(len/9);
      var ang=Math.atan2(b[0]-a[0],b[1]-a[1]);
      for(var k=1;k<steps;k++){
        var t=k/steps,x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t);
        if(!rd.dirt&&k%2===0)
          expBox(dashParts,0.32,0.04,3.2,x,expHeight(x,z)+0.09,z,0xf5f2e8,ang);
        if(k%7===0&&(!PERF.weak||k%14===0)){
          var side=(k/7)%2?1:-1;
          var lx=x+Math.cos(ang)*(rd.w/2+1.6)*side,lz=z-Math.sin(ang)*(rd.w/2+1.6)*side;
          if(!expRegionAt(lx,lz)||expRegionAt(lx,lz).id!=='vila')
            expLamp(lx,lz,ang+(side>0?-Math.PI/2:Math.PI/2));
        }
      }
    }
  });
  var dashMesh=expFlush(dashParts,new THREE.MeshBasicMaterial({vertexColors:true}),0,-1000,0,false);
  if(dashMesh)dashMesh.castShadow=false;
  /* linha vermelha do limite novo */
  var matRed2=new THREE.MeshBasicMaterial({color:0xd8342c,transparent:true,opacity:0.8,
    side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  ribbonMesh(MAP_LIMIT,1.7,matRed2,0.4,function(x,z){
    return Math.max(z<-178?expHeight(x,z):_origGroundHeight(x,z),-0.2);
  },true);
  /* placas de estrada nas entradas */
  expSign(-92,-300,Math.PI,11,3.4,[['PARQUE DO PASSEIO',52],['VILA SECA ←  ·  PORTO ALTO ↑',40]],'#0d5c3a','#ffffff',4.6);
  expSign(-110,-700,Math.PI,12,3.4,[['← VILA SECA   CONDOMÍNIO →',44],['PORTO ALTO ↑',52]],'#0d5c3a','#ffffff',4.6);
  expSign(-600,-738,Math.PI/2,10,3,[['VILA SECA',64],['21 casas · terra seca',40]],'#7a4a1e','#ffe9bb',4.2);
  expSign(575,-738,-Math.PI/2,12,3,[['CONDOMÍNIO VISTA ALTA',48],['visitas bem-vindas',40]],'#123a6e','#cfeaff',4.2);
  expSign(24,-1080,Math.PI,12,3.6,[['PORTO ALTO',72],['33 casas · 33 comércios · 3 parques',38]],'#5a1450','#ffd7f2',4.8);
  expSign(-110,-330,Math.PI,10,2.8,[['PARQUE DO PASSEIO',50],['lago · gramado · quiosque',38]],'#14532e','#d8ffd8',4);
  /* mata e pedras espalhadas longe das pistas/regiões */
  var scatter=PERF.weak?420:(PERF.mid?560:640); /* teto de construcao; degrau recorta */
  for(var si=0;si<scatter;si++){
    var sx=rand(-1220,1220),sz=rand(-1830,-280);
    if(expRegionAt(sx,sz))continue;
    if(expRoadDist(sx,sz).d<10)continue;
    var dry=sx<-420&&sz>-1020;
    if(Math.random()<0.72)expTree(sx,sz,rand(0.8,1.7),sz<-1150&&Math.random()<0.5);
    else if(!dry&&Math.random()<0.5)expPalm(sx,sz,rand(0.8,1.25));
  }
})();

/* ================= casas (vila, condomínio, Porto Alto) ================= */
function expLocal(x,z,lx,lz,rot){
  var c=Math.cos(rot),s=Math.sin(rot);
  return[x+lx*c+lz*s,z-lx*s+lz*c];
}
function expHouse(parts,glow,x,z,rot,w,d,h,wall,roof,opts){
  opts=opts||{};
  var gy=groundHeight(x,z);
  expBox(parts,w,h,d,x,gy+h/2,z,wall,rot);                              /* paredes */
  expBox(parts,w+0.5,0.5,d+0.5,x,gy+0.25,z,opts.poor?0x8a7a68:0xd8d2c8,rot); /* base */
  var roofH=opts.flat?0.35:(opts.poor?rand(1.1,1.6):rand(1.7,2.5));
  if(opts.flat){
    expBox(parts,w+0.7,0.35,d+0.7,x,gy+h+0.18,z,roof,rot);
  }else{
    var rc=expCone(parts,Math.max(w,d)*0.72,roofH,x,gy+h+roofH/2,z,roof,4,rot+Math.PI/4);
    rc.scale(1,1,1);
  }
  /* porta + janelas acesas na frente */
  var door=expLocal(x,z,opts.doorOff||0,d/2+0.06,rot);
  expBox(parts,1.05,2.15,0.12,door[0],gy+1.08,door[1],opts.door||0x5a3a22,rot);
  var wins=opts.poor?2:3;
  for(var i=0;i<wins;i++){
    var lx=(i-(wins-1)/2)*(w/(wins+0.4));
    if(Math.abs(lx-(opts.doorOff||0))<1.1)continue;
    var wp=expLocal(x,z,lx,d/2+0.07,rot);
    expBox(glow,0.95,1.05,0.1,wp[0],gy+h*0.58,wp[1],pick([0xffd98a,0xfff3c4,0xcfeaff]),rot);
    expBox(parts,1.1,0.12,0.14,wp[0],gy+h*0.58+0.6,wp[1],0xffffff,rot);
  }
  if(opts.rich){
    /* varanda com colunas + garagem + piscina nos fundos */
    var vp=expLocal(x,z,0,d/2+1.5,rot);
    expBox(parts,w*0.8,0.22,3,vp[0],gy+0.32,vp[1],0xf2ead8,rot);
    [-w*0.36,w*0.36].forEach(function(off){
      var cp=expLocal(x,z,off,d/2+2.7,rot);
      expCyl(parts,0.16,0.16,h*0.72,cp[0],gy+h*0.36+0.3,cp[1],0xffffff,10);
    });
    var rp=expLocal(x,z,0,d/2+1.5,rot);
    expBox(parts,w*0.86,0.28,3.4,rp[0],gy+h*0.74,rp[1],roof,rot);
    var gp=expLocal(x,z,w/2+3.4,0,rot);
    expBox(parts,6.4,h*0.62,d*0.82,gp[0],gy+h*0.31,gp[1],wall,rot);
    expBox(parts,6.9,0.3,d*0.88,gp[0],gy+h*0.62+0.15,gp[1],roof,rot);
    var gd=expLocal(x,z,w/2+3.4,d*0.41+0.07,rot);
    expBox(parts,4.6,h*0.5,0.12,gd[0],gy+h*0.28,gd[1],0x8a94a8,rot);
    var pp=expLocal(x,z,-w/2-4.6,-1,rot);
    expBox(parts,7,0.5,5,pp[0],gy+0.25,pp[1],0xe8f2f8,rot);
    expBox(glow,6.2,0.56,4.2,pp[0],gy+0.28,pp[1],0x22b8e8,rot);
    POOL_SPECS.push({x:pp[0],z:pp[1],y:gy+0.58,w:6.2,d:4.2,rot:rot}); /* item 62: módulo 29 anima a lâmina */
    colliders.push({x:gp[0],z:gp[1],hw:3.4,hd:d*0.44,rot:rot}); /* garagem girada junto */
  }
  if(opts.poor){
    /* puxadinho de tábua + caixa d'água + entulho do lado */
    var ax=expLocal(x,z,w/2+1.5,-0.5,rot);
    expBox(parts,2.8,h*0.62,3.4,ax[0],gy+h*0.31,ax[1],pick([0x9a7a58,0x8a6a4a,0xa88a68]),rot);
    expBox(parts,3.2,0.16,3.8,ax[0],gy+h*0.62+0.2,ax[1],0x7a7d84,rot);
    colliders.push({x:ax[0],z:ax[1],hw:1.5,hd:1.8,rot:rot}); /* puxadinho sólido */
    var tx=expLocal(x,z,-w/2-1.2,-d/2+1,rot);
    expCyl(parts,0.85,0.85,1.1,tx[0],gy+h+0.4,tx[1],0x2a6ad8,12);
    for(var t2=0;t2<3;t2++){
      var tp=expLocal(x,z,rand(-w/2,w/2),d/2+rand(1.4,2.6),rot);
      expBox(parts,rand(0.4,0.9),rand(0.25,0.6),rand(0.4,0.8),tp[0],gy+0.25,tp[1],
        pick([0x6a6a72,0x8a7a5c,0x4a4a52,0x9a8a72]),rand(0,3));
    }
  }
  colliders.push({x:x,z:z,hw:w/2+0.2,hd:d/2+0.2,rot:rot}); /* casa girada: colisor gira junto */
  var blob=makeBlob(w+5,d+5,0.42);
  blob.position.set(x,gy+0.06,z);blob.rotation.z=rot;
  worldGroup.add(blob);
  lodRegister(blob,{x:x,z:z,near:340,hideOnly:true});
}
/* varal: dois postes aqui; fio caído + roupa animada no vento são do
   módulo 27 (item 60) — ele lê CLOTHESLINE_SPECS e monta o tecido vivo */
var CLOTHESLINE_SPECS=[];
var POOL_SPECS=[]; /* piscinas das casas ricas: módulo 29 (item 62) lê daqui */
function expClothesline(parts,x,z,rot,len){
  CLOTHESLINE_SPECS.push({x:x,z:z,rot:rot,len:len});
  var gy=groundHeight(x,z);
  [-len/2,len/2].forEach(function(off){
    var p=expLocal(x,z,off,0,rot);
    expCyl(parts,0.05,0.07,2.3,p[0],gy+1.15,p[1],0x6a4a2e,7);
    expBox(parts,0.9,0.08,0.08,p[0],gy+2.22,p[1],0x6a4a2e,rot);
  });
  /* roupa/fio: módulo 27 (item 60), tecido balançando de verdade */
}
function expBench(parts,x,z,rot){
  var gy=groundHeight(x,z);
  expBox(parts,2.2,0.14,0.62,x,gy+0.55,z,0x8a5a34,rot);
  var bp=expLocal(x,z,0,-0.34,rot);
  expBox(parts,2.2,0.7,0.12,bp[0],gy+0.95,bp[1],0x8a5a34,rot);
  [-0.9,0.9].forEach(function(off){
    var lp=expLocal(x,z,off,0,rot);
    expBox(parts,0.14,0.55,0.55,lp[0],gy+0.28,lp[1],0x3a3f52,rot);
  });
  colliders.push({x:x,z:z,hw:1.1,hd:0.5,rot:rot});
}

/* ================= Parque do Passeio (conector) ================= */
(function buildParque(){
  var parts=[],glow=[];
  /* caminhos de passeio em volta do lago */
  for(var a=0;a<26;a++){
    var ang=a/26*Math.PI*2;
    var px=EXP_LAKE.x+Math.sin(ang)*(EXP_LAKE.rx+13),pz=EXP_LAKE.z+Math.cos(ang)*(EXP_LAKE.rz+13);
    expBox(parts,7.5,0.16,4.4,px,groundHeight(px,pz)+0.1,pz,0xd8c9a8,ang);
    if(a%3===0)expBench(parts,px+Math.sin(ang)*4,pz+Math.cos(ang)*4,ang+Math.PI);
    if(a%2===0)expLamp(px-Math.sin(ang)*3.4,pz-Math.cos(ang)*3.4,ang);
    if(a%2===1)expTree(px+Math.sin(ang)*8,pz+Math.cos(ang)*8,rand(0.95,1.45));
  }
  /* píer de madeira no lago */
  var pierX=EXP_LAKE.x+EXP_LAKE.rx-6;
  expBox(parts,26,0.35,3.4,pierX-8,0.42,EXP_LAKE.z,0x9a7350,0);
  for(var pp=0;pp<6;pp++)expCyl(parts,0.14,0.14,1.6,pierX-19+pp*4.4,-0.3,EXP_LAKE.z+1.4,0x6a4a2e,7);
  PIER_DECKS.push({x:pierX-8,z:EXP_LAKE.z,hw:13,hd:1.7,rot:0,y:0.6});
  /* quiosque + mesas de piquenique + playground */
  expHouse(parts,glow,-40,-392,Math.PI,11,8,4.2,0xffe3b9,0xc2457a,{flat:true,doorOff:0});
  expSign(-40,-385.5,Math.PI,9,1.9,[['QUIOSQUE DO LAGO',54]],'#c2457a','#ffffff',4.9);
  [[-66,-398],[-18,-404],[18,-392],[-58,-486],[24,-478]].forEach(function(p){
    expBox(parts,2.6,0.16,1.5,p[0],groundHeight(p[0],p[1])+0.85,p[1],0x9a6a42,rand(0,3));
    expBench(parts,p[0],p[1]+1.3,0);expBench(parts,p[0],p[1]-1.3,Math.PI);
  });
  var pgx=34,pgz=-448,pgy=groundHeight(pgx,pgz);
  [-2.6,2.6].forEach(function(off){expCyl(parts,0.09,0.09,3.2,pgx+off,pgy+1.6,pgz,0xff2e88,8);});
  expBox(parts,5.8,0.14,0.14,pgx,pgy+3.2,pgz,0xff2e88,0);
  [-1.4,1.4].forEach(function(off){
    expBox(parts,0.06,1.7,0.06,pgx+off,pgy+2.3,pgz,0x3a3f52,0);
    expBox(parts,0.85,0.1,0.5,pgx+off,pgy+1.45,pgz,0xffd23e,0);
  });
  expBox(parts,0.7,2.6,5.5,pgx+6,pgy+1.1,pgz,0x22d3ee,0.5); /* escorregador */
  /* gramado: palmeiras, árvores e flores */
  for(var i=0;i<(PERF.weak?26:48);i++){
    var tx=rand(-285,65),tz=rand(-535,-325);
    if(inExpLake(tx,tz)||expRoadDist(tx,tz).d<8)continue;
    if(Math.random()<0.45)expPalm(tx,tz,rand(0.85,1.3));
    else expTree(tx,tz,rand(0.9,1.6));
  }
  expFlush(parts,expMatVertex,-110,-430,520);
  var g=expFlush(glow,expMatGlow,-110,-430,520,false);
  if(g)g.castShadow=false;
})();

/* ================= Vila Seca: 21 casas pobres ================= */
var VILA_HOUSES=0;
(function buildVila(){
  var parts=[],glow=[];
  var wallCols=[0xe8d8b8,0xd8c8a8,0xc8b8d8,0xb8d8c8,0xe8c8c8,0xf0e0c0,0xd0b898,0xc8d8e8];
  var roofCols=[0x9c4a3a,0x8a5a3a,0x7a7d84,0xa85a42,0x6a6a72];
  var spots=[];
  /* 3 ruas de terra × 7 casas = 21 */
  [-872,-760,-648].forEach(function(rz,row){
    for(var i=0;i<7;i++){
      var hx=-965+i*48+rand(-5,5);
      var hz=rz+(row%2?26:-26)+rand(-3,3);
      spots.push({x:hx,z:hz,rot:row%2?Math.PI:0});
    }
  });
  spots.forEach(function(sp,i){
    var w=rand(7.5,10.5),d=rand(6.5,8.5),h=rand(3.1,4.1);
    expHouse(parts,glow,sp.x,sp.z,sp.rot+rand(-0.06,0.06),w,d,h,
      pick(wallCols),pick(roofCols),{poor:true,doorOff:rand(-1.6,1.6)});
    VILA_HOUSES++;
    /* varal em toda casa + sujeira/entulho na rua */
    var side=sp.rot>1?-1:1;
    expClothesline(parts,sp.x+rand(-3,3),sp.z+side*(d/2+4.6),rand(-0.3,0.3)+(side>0?0:Math.PI),rand(6,9));
    for(var t3=0;t3<(PERF.weak?2:4);t3++){
      var tx=sp.x+rand(-14,14),tz=sp.z+side*rand(6,15);
      expBox(parts,rand(0.35,1),rand(0.2,0.55),rand(0.35,0.9),tx,groundHeight(tx,tz)+0.22,tz,
        pick([0x6a6a72,0x8a7a5c,0x4a4a52,0x9a8a72,0x7a5a42]),rand(0,3));
    }
    if(i%3===0){ /* barril / pneu velho */
      var bx=sp.x+rand(-8,8),bz=sp.z+side*rand(5,9);
      expCyl(parts,0.42,0.42,1.05,bx,groundHeight(bx,bz)+0.53,bz,pick([0x7a3a2e,0x3a5a7a,0x6a6a72]),11);
    }
    if(i%4===1){ /* cerca de madeira torta */
      for(var f2=0;f2<6;f2++){
        var fx=sp.x-9+f2*3.4,fz=sp.z+side*(d/2+7.5);
        expBox(parts,0.14,1.15,0.14,fx,groundHeight(fx,fz)+0.55,fz,0x8a6a48,rand(-0.12,0.12));
      }
      expBox(parts,17,0.12,0.1,sp.x,groundHeight(sp.x,sp.z)+0.95,sp.z+side*(d/2+7.5),0x9a7a54,0);
      colliders.push({x:sp.x,z:sp.z+side*(d/2+7.5),hw:8.5,hd:0.35}); /* cerca da vila sólida */
    }
  });
  /* vendinha, caixa d'água da vila e campinho de terra */
  expHouse(parts,glow,-782,-724,0,12,8,4.4,0xffe9bb,0x2e7a8a,{flat:true});
  expSign(-782,-719.4,0,9,1.8,[['VENDINHA DA VILA',50]],'#2e7a8a','#ffffff',5.1);
  var wtX=-858,wtZ=-712,wgy=groundHeight(wtX,wtZ);
  [[-2,-2],[2,-2],[-2,2],[2,2]].forEach(function(o){
    expCyl(parts,0.16,0.2,9,wtX+o[0],wgy+4.5,wtZ+o[1],0x6a6a72,8);
  });
  expCyl(parts,3.1,3.1,3.4,wtX,wgy+10.6,wtZ,0x2a6ad8,16);
  expCone(parts,3.5,1.4,wtX,wgy+13,wtZ,0x8a4a3a,16,0);
  colliders.push({x:wtX,z:wtZ,hw:2.6,hd:2.6});
  expBox(parts,44,0.14,26,-700,groundHeight(-700,-655)+0.08,-655,0xb08a5c,0); /* campinho */
  [-719,-681].forEach(function(gx){
    expBox(parts,0.16,2.4,0.16,gx,groundHeight(gx,-655)+1.2,-660,0xffffff,0);
    expBox(parts,0.16,2.4,0.16,gx,groundHeight(gx,-655)+1.2,-650,0xffffff,0);
    expBox(parts,0.16,0.16,10.2,gx,groundHeight(gx,-655)+2.4,-655,0xffffff,0);
  });
  /* árvores secas e cactos do sertão */
  for(var i2=0;i2<(PERF.weak?22:40);i2++){
    var tx2=rand(-1010,-630),tz2=rand(-895,-625);
    if(expRoadDist(tx2,tz2).d<7)continue;
    if(Math.random()<0.55)expTree(tx2,tz2,rand(0.65,1.05));
    else{
      var gy2=groundHeight(tx2,tz2);
      expCyl(parts,0.24,0.3,rand(1.6,2.6),tx2,gy2+1,tz2,0x2e8a5a,9);
      expCyl(parts,0.16,0.16,0.9,tx2+0.45,gy2+1.35,tz2,0x2e8a5a,8,0,0.9);
    }
  }
  expFlush(parts,expMatVertex,-820,-760,560);
  var g=expFlush(glow,expMatGlow,-820,-760,560,false);
  if(g)g.castShadow=false;
})();

/* ================= Condomínio Vista Alta (zona rica) ================= */
(function buildCondo(){
  var parts=[],glow=[];
  var wallCols=[0xffffff,0xf6f0e6,0xffe9d8,0xe8f2f8,0xfdf6ec,0xf2e4ee];
  var roofCols=[0x8a4a3a,0x5a4a72,0x2e7a8a,0x9c5a42,0x4a5a72];
  var spots=[];
  [690,790,890].forEach(function(hx){
    spots.push({x:hx,z:-698,rot:Math.PI});
    spots.push({x:hx,z:-822,rot:0});
    spots.push({x:hx,z:-612,rot:Math.PI});
    spots.push({x:hx,z:-908,rot:0});
  });
  spots.forEach(function(sp,i){
    expHouse(parts,glow,sp.x,sp.z,sp.rot,rand(15,19),rand(12,15),rand(6.4,8.6),
      pick(wallCols),pick(roofCols),{rich:true,doorOff:rand(-2,2)});
    /* jardim: cerca-viva, flores e palmeiras */
    var side=sp.rot>1?-1:1;
    expBox(parts,20,1.05,1.1,sp.x,groundHeight(sp.x,sp.z)+0.55,sp.z+side*11.5,0x1e7a44,0);
    colliders.push({x:sp.x-5.5,z:sp.z+side*11.5,hw:4.5,hd:0.6});
    colliders.push({x:sp.x+5.5,z:sp.z+side*11.5,hw:4.5,hd:0.6}); /* cerca-viva do jardim, vão no meio */
    for(var f3=0;f3<7;f3++)
      expBox(glow,0.5,0.5,0.5,sp.x-9+f3*3,groundHeight(sp.x,sp.z)+0.75,sp.z+side*10.6,
        pick([0xff5a9e,0xffd23e,0xffffff,0xff8ac2]),rand(0,3));
    expPalm(sp.x-11,sp.z+side*8,rand(1,1.3));
    expPalm(sp.x+11,sp.z+side*8,rand(1,1.3));
    if(i%2===0)expTree(sp.x+rand(-13,13),sp.z-side*10,rand(1,1.4));
  });
  /* portaria: arco, guarita e cancela aberta (player entra) */
  var gx=562,gz=-760,ggy=groundHeight(gx,gz);
  [-9,9].forEach(function(off){
    expBox(parts,2.2,9,2.2,gx,ggy+4.5,gz+off,0xf6f0e6,0);
    expCone(parts,2,1.6,gx,ggy+9.8,gz+off,0x8a4a3a,4,Math.PI/4);
    colliders.push({x:gx,z:gz+off,hw:1.3,hd:1.3});
  });
  expBox(parts,2.4,2.2,20.5,gx,ggy+8.2,gz,0x123a6e,0);
  expSign(gx-1.6,gz,-Math.PI/2,17,2.6,[['VISTA ALTA',62]],'#123a6e','#ffd23e',8.2);
  expHouse(parts,glow,585,-738,Math.PI,7,6,3.6,0xffffff,0x8a4a3a,{flat:true});
  expBox(parts,0.18,0.18,8.5,575,ggy+2.6,gz-4.5,0xffd23e,0.5); /* cancela levantada */
  /* muro/cerca-viva do perímetro com abertura na avenida */
  function hedge(x0,z0,x1,z1){
    var len=dist2d(x0,z0,x1,z1),ang=Math.atan2(x1-x0,z1-z0);
    expBox(parts,1.2,2.1,len,(x0+x1)/2,groundHeight((x0+x1)/2,(z0+z1)/2)+1.05,(z0+z1)/2,0x1e6a3c,ang);
    var steps=Math.floor(len/14);
    for(var i=0;i<=steps;i++)
      colliders.push({x:lerp(x0,x1,i/Math.max(1,steps)),z:lerp(z0,z1,i/Math.max(1,steps)),hw:1,hd:1});
  }
  hedge(560,-925,960,-925);hedge(960,-925,960,-595);hedge(960,-595,560,-595);
  hedge(560,-925,560,-778);hedge(560,-742,560,-595);
  /* clube com piscina (no cruzamento das ruas do condomínio) */
  var clubParts=parts,clubGlow=glow;
  expBox(clubParts,26,6.5,16,602,groundHeight(602,-700)+3.25,-700,0xfdf6ec,0);
  expBox(clubParts,28,0.5,18,602,groundHeight(602,-700)+6.7,-700,0x2e7a8a,0);
  for(var wi=0;wi<5;wi++)
    expBox(clubGlow,3.2,3.4,0.14,592+wi*5,groundHeight(602,-700)+3.2,-691.8,0xcfeaff,0);
  expSign(602,-691.2,0,16,2.2,[['CLUBE VISTA ALTA',52]],'#2e7a8a','#ffffff',7.6);
  expBox(clubParts,22,0.55,10,602,groundHeight(602,-672)+0.28,-672,0xe8f2f8,0);
  expBox(clubGlow,20,0.6,8.4,602,groundHeight(602,-672)+0.3,-672,0x22b8e8,0);
  colliders.push({x:602,z:-700,hw:13.2,hd:8.2});
  for(var pi2=0;pi2<10;pi2++){
    expPalm(rand(585,945),pick([-612,-908,-698,-822])+rand(-6,6),rand(0.95,1.35));
    expLamp(600+pi2*38,-748,Math.PI);
    expLamp(600+pi2*38,-772,0);
  }
  expFlush(parts,expMatVertex,760,-760,560);
  var g=expFlush(glow,expMatGlow,760,-760,560,false);
  if(g)g.castShadow=false;
})();

/* ================= Porto Alto: 33 casas + 33 comércios + 3 parques ================= */
var PORTO_COUNTS={houses:0,shops:0,parks:0};
function expWallSign(x,y,z,rot,w,h,text,bg,fg){
  var tex=canvasTex(512,128,function(g){
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(7,7,498,114);
    g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    var size=62;g.font='900 '+size+'px "Arial Narrow", Arial';
    var tw=g.measureText(text).width;
    if(tw>470){size=Math.floor(size*470/tw);g.font='900 '+size+'px "Arial Narrow", Arial';}
    g.fillText(text,256,68);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));
  m.position.set(x,y,z);m.rotation.y=rot;worldGroup.add(m);
  lodRegister(m,{x:x,z:z,near:300,hideOnly:true});
  neonSignPts.push({x:x,y:y,z:z});
}
(function buildPorto(){
  var parts=[],glow=[];
  var parks=[{x:-385,z:-1495,name:'PARQUE DAS PALMEIRAS'},
             {x:385,z:-1495,name:'PARQUE DO LAGO AZUL'},
             {x:-55,z:-1702,name:'PARQUE CENTRAL'}];
  function inPark(x,z,pad){
    pad=pad||0;
    return parks.some(function(p){return Math.abs(x-p.x)<52+pad&&Math.abs(z-p.z)<52+pad;});
  }
  /* quarteirões: centro = comércio, borda = casa */
  var blocks=[];
  [-495,-385,-275,-165,-55,55,165,275,385,495].forEach(function(bx){
    [-1702,-1605,-1495,-1385,-1275,-1157].forEach(function(bz){
      if(inPark(bx,bz,4))return;
      blocks.push({x:bx,z:bz,d:dist2d(bx,bz,0,-1420)});
    });
  });
  blocks.sort(function(a,b){return a.d-b.d;});
  var shopBlocks=blocks.slice(0,33);
  var houseBlocks=blocks.slice(33);
  var shopNames=['MERCADO PORTO','FARMÁCIA NEON','PIZZARIA ALTA','BANCO DA BAÍA','HOTEL PORTO ALTO',
    'CINEMA ESTRELA','LOJA DO DIRETOR','CAFÉ DA PRAÇA','ACADEMIA FORTE','LIVRARIA AZUL',
    'RESTAURANTE MARÉ','BAR DO PORTO','OFICINA PORTO','SHOPPING ALTO','PADARIA DOURADA',
    'CLÍNICA VIDA','ESCOLA PORTO','TEATRO NEON','FLORICULTURA ROSA','PET SHOP AU AU'];
  var dataStart={cornice:corniceData.length,plinth:plinthData.length,ao:aoData.length,
    balcony:balconyData.length,ac:acData.length,antenna:antennaData.length,
    hip:hipRoofData.length,edge:edgeData.length};
  shopBlocks.forEach(function(b,i){
    var centerK=clamp(1-b.d/620,0,1);
    var w=rand(24,34),d=rand(20,30),h=rand(11,20)+centerK*rand(14,34);
    var bld=addBuilding(b.x,b.z,w,d,h,pick(facadeMats),0.85);
    PORTO_COUNTS.shops++;
    if(i<shopNames.length){
      var gy=groundHeight(b.x,b.z);
      expWallSign(b.x,gy+5.2,b.z+d/2+0.45,0,Math.min(w*0.9,17),2.1,shopNames[i],
        pick(['#5a1450','#123a6e','#0d5c3a','#7a2a1e','#2a1e6e']),'#ffffff');
      expBox(parts,w*0.86,0.24,3.2,b.x,gy+3.6,b.z+d/2+1.5,
        pick([0xff2e88,0x0e7c9c,0xffb03a,0x6a3df0,0x2effc4]),0);
    }
    if(i%3===0)expLamp(b.x+w/2+4,b.z+d/2+4,Math.PI);
  });
  /* flush dos dados instanciados dos prédios novos (cornija, base, AO…) */
  (function flushBuildingData(){
    var dummy=new THREE.Object3D(),col=new THREE.Color();
    function inst(data,from,geo,mat,shadow,useCol){
      var slice=data.slice(from);if(!slice.length)return;
      var m=new THREE.InstancedMesh(geo,mat,slice.length);
      slice.forEach(function(d,i){
        dummy.position.set(d.x,d.y,d.z);
        dummy.scale.set(d.w||1,d.hh||1,d.d||1);
        dummy.rotation.set(0,0,0);dummy.updateMatrix();
        m.setMatrixAt(i,dummy.matrix);
        if(useCol&&d.col!==undefined)m.setColorAt(i,col.setHex(d.col));
      });
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.castShadow=shadow!==false;m.receiveShadow=true;
      worldGroup.add(m);return m;
    }
    inst(corniceData,dataStart.cornice,new THREE.BoxGeometry(1,0.55,1),
      new THREE.MeshStandardMaterial({color:0xf2e4ee,roughness:.6}));
    inst(plinthData,dataStart.plinth,new THREE.BoxGeometry(1,1.7,1),
      new THREE.MeshStandardMaterial({color:0x4c445e,roughness:.9}));
    var aoGeo=new THREE.PlaneGeometry(1,1);aoGeo.rotateX(-Math.PI/2);
    var aoMat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,
      opacity:Math.min(0.92,0.52*contactShadowFactor()),
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    blobMats.push({mat:aoMat,base:0.52});
    var aoInst=inst(aoData,dataStart.ao,aoGeo,aoMat,false);
    if(aoInst)aoInst.renderOrder=2; /* contato por cima de poça/asfalto molhado */
    var hipGeo=new THREE.ConeGeometry(0.74,1,4);hipGeo.translate(0,0.5,0);hipGeo.rotateY(Math.PI/4); /* material: matHipRoof (item 08) */
    inst(hipRoofData,dataStart.hip,hipGeo,matHipRoof,true,true);
    var edgeGeo=new THREE.BoxGeometry(0.15,1,0.15);edgeGeo.translate(0,0.5,0);
    var edgeSlice=edgeData.slice(dataStart.edge);
    if(edgeSlice.length){
      var em=new THREE.InstancedMesh(edgeGeo,new THREE.MeshBasicMaterial({color:0xffffff}),edgeSlice.length);
      edgeSlice.forEach(function(d,i){
        dummy.position.set(d.x,d.y,d.z);dummy.scale.set(1,d.h,1);dummy.rotation.set(0,0,0);
        dummy.updateMatrix();em.setMatrixAt(i,dummy.matrix);
        em.setColorAt(i,col.setHex(d.col).multiplyScalar(2.1));
      });
      em.instanceMatrix.needsUpdate=true;
      if(em.instanceColor)em.instanceColor.needsUpdate=true;
      worldGroup.add(em);
    }
  })();
  /* 33 casas nos quarteirões de borda (2 por lote quando precisa) */
  var houseSpots=[];
  houseBlocks.forEach(function(b){
    houseSpots.push({x:b.x-24,z:b.z,rot:Math.PI/2});
    houseSpots.push({x:b.x+24,z:b.z,rot:-Math.PI/2});
  });
  houseSpots.slice(0,33).forEach(function(sp,i){
    expHouse(parts,glow,sp.x,sp.z,sp.rot,rand(13,16),rand(11,13),rand(5,7),
      pick([0xffffff,0xffe9d8,0xe8f2f8,0xf6f0e6,0xffe3ee,0xe3f6e8]),
      pick([0x8a4a3a,0x5a4a72,0x2e7a8a,0x9c5a42]),{rich:i%3===0,doorOff:rand(-2,2)});
    PORTO_COUNTS.houses++;
    expTree(sp.x+rand(-12,12),sp.z+rand(-14,14),rand(0.9,1.35));
    if(i%2===0)expPalm(sp.x+rand(-13,13),sp.z+rand(-15,15),rand(0.9,1.25));
  });
  /* 3 parques */
  parks.forEach(function(p,pi){
    PORTO_COUNTS.parks++;
    var gy=groundHeight(p.x,p.z);
    expBox(parts,96,0.34,96,p.x,gy+0.17,p.z,0x46b85a,0);
    expBox(parts,96,0.4,7,p.x,gy+0.2,p.z,0xd8c9a8,0);
    expBox(parts,7,0.4,96,p.x,gy+0.2,p.z,0xd8c9a8,0);
    expSign(p.x,p.z+50,0,15,2.6,[[p.name,46]],'#14532e','#ffffff',4.4);
    if(pi===0){ /* palmeiras + fonte */
      for(var i=0;i<16;i++)expPalm(p.x+rand(-42,42),p.z+rand(-42,42),rand(0.95,1.4));
      expCyl(parts,7,7.6,1.1,p.x,gy+0.75,p.z,0xcac2d8,22);
      expCyl(glow,6.2,6.2,0.35,p.x,gy+1.25,p.z,0x22b8e8,22);
      expCyl(parts,0.5,0.8,3.4,p.x,gy+2.4,p.z,0xcac2d8,12);
      colliders.push({x:p.x,z:p.z,hw:7.4,hd:7.4});
    }else if(pi===1){ /* lago azul + píerzinho */
      var pond=new THREE.Mesh(new THREE.CircleGeometry(19,30),
        new THREE.MeshPhongMaterial({color:0x1478c2,shininess:90,transparent:true,opacity:.94,emissive:0x6e1e4e,emissiveIntensity:.2}));
      pond.rotation.x=-Math.PI/2;pond.position.set(p.x,gy+0.42,p.z);worldGroup.add(pond);
      expBox(parts,20,0.3,3,p.x-8,gy+0.65,p.z,0x9a7350,0);
      for(var j=0;j<12;j++)expTree(p.x+rand(-44,44),p.z+rand(-44,44),rand(0.95,1.5));
    }else{ /* central: coreto + playground */
      expCyl(parts,6.5,6.5,0.7,p.x,gy+0.55,p.z,0xf2ead8,8);
      for(var k=0;k<8;k++){
        var ang=k/8*Math.PI*2;
        expCyl(parts,0.16,0.16,3.6,p.x+Math.sin(ang)*5.6,gy+2.6,p.z+Math.cos(ang)*5.6,0xffffff,8);
      }
      expCone(parts,8.2,3,p.x,gy+5.9,p.z,0xc2457a,8,0);
      colliders.push({x:p.x,z:p.z,hw:6.4,hd:6.4});
      var pgx=p.x+26,pgz=p.z+22;
      [-2.6,2.6].forEach(function(off){expCyl(parts,0.09,0.09,3.2,pgx+off,gy+1.6,pgz,0x22d3ee,8);});
      expBox(parts,5.8,0.14,0.14,pgx,gy+3.2,pgz,0x22d3ee,0);
      [-1.4,1.4].forEach(function(off){
        expBox(parts,0.06,1.7,0.06,pgx+off,gy+2.3,pgz,0x3a3f52,0);
        expBox(parts,0.85,0.1,0.5,pgx+off,gy+1.45,pgz,0xff2e88,0);
      });
      for(var m2=0;m2<14;m2++)expTree(p.x+rand(-44,44),p.z+rand(-44,44),rand(0.95,1.55));
    }
    [[-30,-30],[30,-30],[-30,30],[30,30],[0,-34],[0,34]].forEach(function(o){
      expBench(parts,p.x+o[0],p.z+o[1],rand(0,6.28));
      expLamp(p.x+o[0]*1.15,p.z+o[1]*1.15,rand(0,6.28));
    });
  });
  /* postes e árvores das avenidas */
  PORTO_AV.forEach(function(ax){
    for(var z=-1720;z<=-1120;z+=56){
      if(PERF.weak&&((z/56)%2===0))continue;
      expLamp(ax+8.6,z,Math.PI);
      if(Math.random()<0.6)expTree(ax-9.5,z+18,rand(0.85,1.25));
    }
  });
  expFlush(parts,expMatVertex,0,-1420,620);
  var g=expFlush(glow,expMatGlow,0,-1420,620,false);
  if(g)g.castShadow=false;
})();
expFlushVegetation();
colliderGrid=null; /* colisores novos entram na grade */

/* ================= gente nos veículos ================= */
function makeOccupant(pal,opts){
  opts=opts||{};
  var parts=[];
  var skin=pal.skin,top=pal.top,bottom=pal.bottom,hair=pal.hair;
  /* pernas sentadas */
  [-0.15,0.15].forEach(function(off){
    expBox(parts,0.17,0.17,0.52,off,0.94,0.24,bottom,0);
    expBox(parts,0.15,0.5,0.15,off,0.66,0.46,bottom,0);
    expBox(parts,0.16,0.1,0.3,off,0.42,0.55,pal.shoes||0x22222e,0);
  });
  expBox(parts,0.46,0.26,0.34,0,0.98,0,bottom,0);                    /* quadril */
  expColored(parts,xformGeo(new THREE.CapsuleGeometry(0.21,0.34,4,12),0,1.28,0,opts.lean||0,0,0,1.12,1,0.82),top);
  if(opts.police){
    expBox(parts,0.3,0.1,0.05,0,1.38,0.19,0xffd23e,0);              /* distintivo/faixa */
    expBox(parts,0.47,0.09,0.36,0,1.08,0,0x14141c,0);               /* cinto */
  }
  /* braços: motorista no volante/guidão, passageiro no colo */
  [-1,1].forEach(function(sd){
    if(opts.driver){
      expColored(parts,xformGeo(new THREE.CapsuleGeometry(0.085,0.3,4,10),
        sd*0.3,1.3,0.18,-0.9,0,sd*0.35),top);
      expColored(parts,xformGeo(new THREE.CapsuleGeometry(0.07,0.3,4,10),
        sd*0.24,1.22,0.48,-1.25,0,sd*0.12),skin);
    }else{
      expColored(parts,xformGeo(new THREE.CapsuleGeometry(0.085,0.34,4,10),
        sd*0.32,1.22,0.05,-0.35,0,sd*0.18),top);
      expColored(parts,xformGeo(new THREE.CapsuleGeometry(0.07,0.3,4,10),
        sd*0.22,1.0,0.3,-1.1,0,sd*-0.2),skin);
    }
  });
  /* cabeça */
  var hy=1.66+(opts.lean?-0.04:0),hz=opts.lean?0.1:0;
  expColored(parts,xformGeo(new THREE.SphereGeometry(0.185,16,12),0,hy,hz,0,0,0,0.92,1.08,0.98),skin);
  if(opts.helmet){
    expColored(parts,xformGeo(new THREE.SphereGeometry(0.225,18,14),0,hy+0.03,hz-0.01,0,0,0,0.98,1.02,1.05),opts.helmet);
    expBox(parts,0.34,0.13,0.06,0,hy+0.02,hz+0.2,0x14141c,0);       /* viseira */
  }else if(opts.police){
    expCyl(parts,0.2,0.21,0.14,0,hy+0.16,hz,0x1c2a6e,14);
    expBox(parts,0.3,0.04,0.22,0,hy+0.1,hz+0.22,0x1c2a6e,0);        /* aba do boné */
    expBox(parts,0.09,0.09,0.03,0,hy+0.17,hz+0.2,0xffd23e,0);
  }else{
    expColored(parts,xformGeo(new THREE.SphereGeometry(0.195,16,10,0,Math.PI*2,0,Math.PI*0.55),
      0,hy+0.035,hz-0.02,0,0,0,0.97,1.02,1.02),hair);
    if(pal.bun)expColored(parts,xformGeo(new THREE.SphereGeometry(0.11,12,10),0,hy+0.16,hz-0.16),hair);
    if(pal.cap){
      expCyl(parts,0.2,0.21,0.12,0,hy+0.15,hz,pal.cap,14);
      expBox(parts,0.3,0.04,0.24,0,hy+0.09,hz+0.23,pal.cap,0);
    }
  }
  var mesh=mergedMesh(parts,expMatVertex,false);
  mesh.castShadow=false;mesh.receiveShadow=false;
  mesh.userData.noDeform=true;
  return mesh;
}
function occupantSeats(car){
  if(car.type==='moto')return[{x:0,y:0.28,z:-0.18,driver:true,helmet:true,lean:0.24},
                              {x:0,y:0.36,z:-0.92,helmet:true,lean:0.18}];
  if(car.type==='food'||car.type==='tow')
    return[{x:-0.46,y:0.34,z:1.55,driver:true},{x:0.46,y:0.34,z:1.55}];
  if(car.type==='truck') /* motorista na cabine alta, nao na carga (item 20) */
    return[{x:-0.52,y:0.95,z:2.55,driver:true},{x:0.52,y:0.95,z:2.55}];
  if(car.type==='bus') /* motorista do onibus (item 21) */
    return[{x:-0.62,y:0.85,z:4.15,driver:true}];
  var z=car.type==='pickup'?0.62:(car.type==='sport'?-0.38:-0.22);
  return[{x:-0.42,y:0.18,z:z,driver:true},{x:0.42,y:0.18,z:z}];
}
function ensureCarOccupants(car){
  if(car.occupantGroup)return car.occupantGroup;
  var grp=new THREE.Group();grp.userData.noDeform=true;
  var seats=occupantSeats(car);
  var isPolice=car.type==='police';
  var n=isPolice?2:(car.type==='moto'?(Math.random()<0.45?2:1):(Math.random()<0.62?2:1));
  if(PERF.weak&&!isPolice&&car.type!=='moto')n=1;
  for(var i=0;i<n;i++){
    var seat=seats[i];
    var pal=isPolice
      ?{skin:pick([0xf0c8a0,0x8a5a3c,0xd89a6a,0x6e4630]),top:0x1c2a6e,bottom:0x141c3e,hair:0x1a1210,shoes:0x14141c}
      :Object.assign({},pick(pedPalettes));
    pal.shoes=pick([0xffffff,0x14141c,0xff2e88]);
    var occ=makeOccupant(pal,{driver:!!seat.driver,police:isPolice,
      helmet:seat.helmet?pick(carPaints):0,lean:seat.lean||0});
    occ.position.set(seat.x,seat.y,seat.z);
    occ.scale.setScalar(car.type==='moto'?0.96:0.9);
    grp.add(occ);
  }
  car.mesh.add(grp);
  car.occupantGroup=grp;
  return grp;
}
function hideCarOccupants(car){
  if(car&&car.occupantGroup)car.occupantGroup.visible=false;
}
function fleeCarOccupants(car){
  if(!car||car._occupantsFled)return;
  car._occupantsFled=true;
  hideCarOccupants(car);
  if(car.mode==='traffic'||car.mode==='police'){
    spawnFleeingDriver(car);
    if(car.type==='police'&&typeof spawnFootCop==='function')
      spawnFootCop(car.x+2.4,car.z+1.5,{chase:true});
  }
}
function syncCarOccupants(){
  cars.forEach(function(car){
    var occupied=(car.mode==='traffic'||car.mode==='police'||car.mode==='roadblock')
      &&!car.wrecked&&P.inCar!==car;
    if(occupied){
      ensureCarOccupants(car);
      car.occupantGroup.visible=true;
    }else if(car.occupantGroup){
      car.occupantGroup.visible=false;
    }
  });
}
/* entrar no carro: ocupante sai correndo (spawnFleeingDriver já existia) */
var _origDoEnterCar=doEnterCar;
doEnterCar=function(car){
  hideCarOccupants(car);
  car._occupantsFled=true;
  _origDoEnterCar(car);
};

/* ================= polícia a pé (igual GTA) ================= */
var footCops=[];
function spawnFootCop(x,z,opts){
  opts=opts||{};
  var pal={skin:pick([0xf0c8a0,0x8a5a3c,0xd89a6a,0x6e4630,0xf5d7b8]),
    top:0x1c2a6e,bottom:0x141c3e,hair:0x1a1210,cap:0x1c2a6e,
    sheriff:true,shoes:0x14141c,hairStyle:'fade'};
  var mesh=makePerson(pal);
  var spot=safeGroundSpot(x,z,x,z);
  mesh.position.set(spot.x,groundHeight(spot.x,spot.z),spot.z);
  scene.add(mesh);
  lodRegister(mesh,{near:190,hideOnly:true,dynamic:true});
  var cop={mesh:mesh,heading:rand(0,6.28),speed:1.6,state:'cop',timer:rand(2,6),
    vx:0,vz:0,hp:100,personality:'brave',isCop:true,
    home:opts.home||{x:spot.x,z:spot.z,r:opts.r||46},
    patrol:!!opts.patrol,shootCd:rand(0.8,1.8),punchCd:0,dest:null};
  peds.push(cop);footCops.push(cop);
  return cop;
}
function clearFootCops(){
  for(var i=footCops.length-1;i>=0;i--){
    var cop=footCops[i];
    if(cop.patrol)continue; /* patrulha da cidade fica; perseguidor some */
    scene.remove(cop.mesh);
    var pi=peds.indexOf(cop);if(pi>=0)peds.splice(pi,1);
    footCops.splice(i,1);
  }
}
function updateCopPed(cop,dt,time,d){
  var m=cop.mesh;
  var chasing=P.wanted>0&&P.started&&!P.dead&&(d<95||!cop.patrol);
  var speed=0,moveHeading=cop.heading;
  if(chasing){
    moveHeading=Math.atan2(P.x-m.position.x,P.z-m.position.z);
    var stopD=P.inCar?5.5:1.75;
    speed=d>stopD?clamp(d*1.15,3.2,7.4):0;
    /* atira nas estrelas altas (ou se o jogador tá armado mirando) */
    cop.shootCd-=dt;
    var armed=typeof SIDE!=='undefined'&&!!SIDE.weapon;
    if((P.wanted>=3||(armed&&P.wanted>=2))&&d>4&&d<30&&cop.shootCd<=0&&!garageOpen){
      cop.shootCd=rand(1.25,2.1);
      playSample('boom',0.3,false,0,0,1.7,0.2);
      spawnPuff(m.position.x+Math.sin(cop.heading)*0.7,m.position.y+1.45,
        m.position.z+Math.cos(cop.heading)*0.7,
        {color:0xffd98a,size:0.55,vy:0.4,life:0.14,opacity:0.95,additive:true,grow:1.6});
      if(typeof sideTracer==='function')
        sideTracer(m.position.x,m.position.y+1.45,m.position.z,P.x,P.y+1.15,P.z);
      if(Math.random()<clamp(0.62-d*0.012,0.18,0.55)){
        if(P.inCar)applyCarDamage(P.inCar,carSideFrom(P.inCar,m.position.x,m.position.z),5,m.position.x,m.position.z);
        else damage(P.wanted>=5?7:5);
      }
    }
    /* prende de perto a pé (a viatura já fazia; agora o policial também) */
    if(!P.inCar&&d<2.1&&P.speed<1.8&&!garageOpen){
      P.bustedTimer+=dt*1.15;
      if(P.bustedTimer>0.4)$('hint').style.display='block',
        $('hint').innerHTML='🚔 O policial tá te segurando — <b>corre!</b>';
      if(P.bustedTimer>4.2)busted();
    }
    /* soco de contenção se encostar e o jogador insistir */
    cop.punchCd-=dt;
    if(!P.inCar&&d<1.8&&cop.punchCd<=0&&P.speed>=1.8){
      cop.punchCd=1.3;startPunch(m,1);
      setTimeout(function(){
        if(P.inCar||P.dead)return;
        if(dist2d(m.position.x,m.position.z,P.x,P.z)>2.6)return;
        damage(4);P.shake=Math.max(P.shake,0.4);
      },228);
    }
  }else{
    /* patrulha: anda pelo bairro, para, olha em volta */
    cop.timer-=dt;
    if(!cop.dest||dist2d(m.position.x,m.position.z,cop.dest.x,cop.dest.z)<2.2){
      if(cop.timer<=0){
        var a=rand(0,6.28),r=rand(8,cop.home.r||46);
        cop.dest={x:cop.home.x+Math.sin(a)*r,z:cop.home.z+Math.cos(a)*r};
        cop.timer=rand(3,8);
      }
    }
    if(cop.dest){
      moveHeading=Math.atan2(cop.dest.x-m.position.x,cop.dest.z-m.position.z);
      speed=1.55;
    }
  }
  cop.heading=angleLerp(cop.heading,moveHeading,1-Math.pow(0.0001,dt));
  m.position.x+=Math.sin(cop.heading)*speed*dt;
  m.position.z+=Math.cos(cop.heading)*speed*dt;
  var tmp={x:m.position.x,z:m.position.z};
  if(collideCircle(tmp,0.5)){m.position.x=tmp.x;m.position.z=tmp.z;cop.dest=null;}
  m.position.y=groundHeight(m.position.x,m.position.z);
  m.rotation.y=cop.heading;
  animatePerson(m,speed,dt,time);
  if(chasing&&d<30&&m.userData.armR){
    m.userData.armR.rotation.x=-1.45; /* arma apontada */
    if(m.userData.foreR)m.userData.foreR.rotation.x=-0.08;
  }
  if(speed>0.9){
    cop._stepAcc=(cop._stepAcc||0)+speed*dt;
    if(cop._stepAcc>=(speed>4?2.4:1.55)){
      cop._stepAcc=0;
      npcStepSound(m.position.x,m.position.z,speed,0.3);
    }
  }
}
/* patrulhas fixas + reforço a pé conforme as estrelas */
(function seedPatrols(){
  var spots=PERF.weak
    ?[[15,32],[-110,-430],[0,-1420]]
    :[[15,32],[-85,66],[120,-40],[-110,-430],[-820,-760],[760,-730],
      [-110,-1385],[220,-1495],[-330,-1275],[0,-1605]];
  spots.forEach(function(p){
    spawnFootCop(p[0],p[1],{patrol:true,home:{x:p[0],z:p[1],r:p[1]<-1000?120:52}});
  });
})();
var footCopTimer=0;
function updateFootCops(dt){
  footCopTimer-=dt;
  if(footCopTimer>0)return;
  footCopTimer=0.8;
  /* policial desce da viatura parada perto do jogador a pé */
  police.forEach(function(car){
    if(car.wrecked||car._copOut)return;
    var d=dist2d(car.x,car.z,P.x,P.z);
    if(P.wanted>0&&!P.inCar&&d<19&&Math.abs(car.speed)<2.2){
      car._copOut=true;
      hideCarOccupants(car);
      spawnFootCop(car.x+2.4,car.z+1.2,{chase:true});
      toast('🚔 POLÍCIA A PÉ','O policial desceu da viatura, sócio!',2200);
    }
  });
  /* reforço a pé nas estrelas altas */
  var wantFoot=P.wanted>=5?3:(P.wanted>=3?2:(P.wanted>=2?1:0));
  if(PERF.weak)wantFoot=Math.min(wantFoot,2);
  var chasers=footCops.filter(function(c){return !c.patrol&&c.state==='cop';}).length;
  if(P.started&&P.wanted>0&&chasers<wantFoot){
    var ang=rand(0,6.28),d2=rand(34,52);
    var rp=nearestRoadPoint(P.x+Math.sin(ang)*d2,P.z+Math.cos(ang)*d2,20,90);
    spawnFootCop(rp?rp.x:P.x+Math.sin(ang)*d2,rp?rp.z:P.z+Math.cos(ang)*d2,{chase:true});
  }
  if(P.wanted<=0)clearFootCops();
  /* perseguidor muito longe recicla pra perto (não some do mapa) */
  footCops.forEach(function(cop){
    if(cop.patrol||P.wanted<=0)return;
    var d3=dist2d(cop.mesh.position.x,cop.mesh.position.z,P.x,P.z);
    if(d3>170){
      var a2=rand(0,6.28);
      cop.mesh.position.set(P.x+Math.sin(a2)*58,0,P.z+Math.cos(a2)*58);
      cop.mesh.position.y=groundHeight(cop.mesh.position.x,cop.mesh.position.z);
    }
  });
}

/* ================= trânsito e moradores do norte ================= */
(function seedExpLife(){
  function trafficLoop(cx,cz,rx,rz,n){
    var loop=[[cx-rx,cz-rz],[cx+rx,cz-rz],[cx+rx,cz+rz],[cx-rx,cz+rz]];
    for(var i=0;i<n;i++){
      var start=loop[i%4];
      var tt=pick(['sedan','sedan','sedan','pickup','pickup','taxi','sport','moto','food','tow']);
      var car=addCar(tt,pickCarPaint(tt),start[0]+rand(-3,3),start[1]+rand(-3,3),0,'traffic');
      car.path=loop;car.pathIdx=(i+1)%4;car.cruise=rand(8.5,12.5);
    }
  }
  /* Porto Alto: trânsito nos quarteirões da cidade grande */
  trafficLoop(-55,-1495,55,55,PERF.weak?1:2);
  trafficLoop(165,-1385,55,55,PERF.weak?1:2);
  trafficLoop(-275,-1275,55,55,1);
  trafficLoop(275,-1605,55,55,1);
  trafficLoop(0,-1440,110,110,PERF.weak?1:2);
  /* condomínio: volta calma pelas ruas asfaltadas */
  trafficLoop(760,-760,120,120,1);
  /* parque: carrinho passeando em volta do lago */
  trafficLoop(-110,-430,140,60,1);
  /* estacionados pra roubar/passear em cada região */
  [[-820,-738,0],[-700,-835,1.57],[700,-738,0],[880,-782,3.14],
   [-55,-1165,0],[165,-1228,1.57],[-330,-1338,0],[330,-1448,3.14],
   [-40,-368,0.6],[-180,-500,2.2]].forEach(function(sp){
    var pt=pick(['sedan','sedan','pickup','pickup','sport','moto','taxi']);
    addCar(pt,pickCarPaint(pt),sp[0],sp[1],sp[2],'parked');
  });
  /* moradores passeando */
  var homes=[
    {x:-110,z:-430,r:120,n:PERF.weak?3:6},   /* parque */
    {x:-820,z:-760,r:130,n:PERF.weak?3:6},   /* vila */
    {x:760,z:-760,r:130,n:PERF.weak?2:5},    /* condomínio */
    {x:0,z:-1420,r:300,n:PERF.weak?5:11}     /* Porto Alto */
  ];
  homes.forEach(function(home){
    for(var i=0;i<home.n;i++){
      var pal=Object.assign({},pick(pedPalettes));
      pal.shoes=pick([0xffffff,0x14141c,0xff2e88,0x22d3ee]);
      if(i%4===1)pal.backpack=pick([0xff2e88,0x22d3ee,0xffb03a]);
      var mesh=makePerson(pal);
      var px=home.x+rand(-home.r*0.5,home.r*0.5),pz=home.z+rand(-home.r*0.4,home.r*0.4);
      if(inExpLake(px,pz)){px=home.x;pz=home.z;}
      mesh.position.set(px,groundHeight(px,pz),pz);
      scene.add(mesh);
      lodRegister(mesh,{near:160,hideOnly:true,dynamic:true});
      peds.push({mesh:mesh,heading:rand(0,6.28),speed:rand(1.1,1.9),
        state:'walk',timer:rand(2,7),vx:0,vz:0,hp:60,
        home:{x:home.x,z:home.z,r:home.r}});
    }
  });
})();

/* ================= loop da expansão ================= */
var _expRegionId=null,_expSyncT=0,_expIllusionOn=true;
function updateExpansion(dt,time){
  if(!P.started)return;
  /* céu e nuvens acompanham o jogador no mapa grande */
  if(typeof skyDome!=='undefined')skyDome.position.set(camera.position.x,0,camera.position.z);
  if(typeof cloudGroup!=='undefined')cloudGroup.position.set(P.x,0,P.z);
  /* ilusão de skyline/montanha só em Neon Bay; no norte ela atravessaria as cidades */
  var wantIllusion=P.z>-330;
  if(wantIllusion!==_expIllusionOn){
    _expIllusionOn=wantIllusion;
    if(typeof ILLUSION_GROUPS!=='undefined')
      ILLUSION_GROUPS.forEach(function(g){g.visible=wantIllusion;});
  }
  /* placa de região ao entrar */
  var reg=expRegionAt(P.x,P.z);
  var rid=reg?reg.id:null;
  if(rid!==_expRegionId){
    var first=_expRegionId===null;
    _expRegionId=rid;
    if(reg&&!first&&!CUT.active)
      toast('📍 '+reg.name,reg.sub,3600);
  }
  _expSyncT-=dt;
  if(_expSyncT<=0){
    _expSyncT=0.3;
    syncCarOccupants();
  }
  updateFootCops(dt);
}

/* ================= mapa completo do ESC ================= */
function drawEscFullMap(cv){
  var g=cv.getContext('2d'),S=cv.width;
  var X0=-1280,X1=1280,Z0=-1880,Z1=280;
  function mx(x){return (x-X0)/(X1-X0)*S;}
  function mz(z){return (z-Z0)/(Z1-Z0)*S;}
  function sx(w){return w/(X1-X0)*S;}
  g.fillStyle='#123a2e';g.fillRect(0,0,S,S);
  /* mar/baía de Neon Bay */
  g.fillStyle='#0e5a8a';
  g.beginPath();
  g.moveTo(mx(300),mz(280));g.lineTo(S,mz(280));g.lineTo(S,S);
  g.lineTo(mx(-1280),S);g.lineTo(mx(-1280),mz(240));g.lineTo(mx(-420),mz(240));
  g.lineTo(mx(300),mz(200));g.closePath();g.fill();
  /* regiões */
  var fills={parque:'#2e9a4e',vila:'#c8a468',condo:'#7ac88a',porto:'#8a94a8'};
  EXP_REGIONS.forEach(function(r){
    g.fillStyle=fills[r.id];
    g.fillRect(mx(r.x0),mz(r.z0),sx(r.x1-r.x0),sx(r.z1-r.z0));
  });
  /* Neon Bay */
  g.fillStyle='#a8b0c0';
  g.fillRect(mx(-360),mz(-180),sx(800),sx(400));
  g.fillStyle='#2e9a4e';
  g.fillRect(mx(-300),mz(-545),sx(380),sx(230));
  /* lago */
  g.fillStyle='#1e8ad8';
  g.beginPath();
  g.ellipse(mx(EXP_LAKE.x),mz(EXP_LAKE.z),sx(EXP_LAKE.rx),sx(EXP_LAKE.rz),0,0,6.29);
  g.fill();
  /* estradas */
  g.strokeStyle='#f5f2e8';g.lineCap='round';
  EXP_ROADS.forEach(function(rd){
    g.strokeStyle=rd.dirt?'#a8845c':'#e8e8f0';
    g.lineWidth=Math.max(1.6,sx(rd.w));
    g.beginPath();
    rd.pts.forEach(function(p,i){
      if(i===0)g.moveTo(mx(p[0]),mz(p[1]));else g.lineTo(mx(p[0]),mz(p[1]));
    });
    g.stroke();
  });
  g.strokeStyle='#e8e8f0';g.lineWidth=2;
  ROAD_SEGMENTS.slice(0,60).forEach(function(sg){
    if(!sg.curve)return;
    g.beginPath();
    sg.curve.forEach(function(p,i){
      if(i===0)g.moveTo(mx(p[0]),mz(p[1]));else g.lineTo(mx(p[0]),mz(p[1]));
    });
    g.stroke();
  });
  /* nomes */
  g.textAlign='center';
  function label(txt,x,z,size,col){
    g.font='900 '+size+'px "Arial Narrow", Arial';
    g.fillStyle='rgba(6,10,24,.75)';
    var w=g.measureText(txt).width+12;
    g.fillRect(mx(x)-w/2,mz(z)-size*0.72,w,size*1.45);
    g.fillStyle=col||'#ffffff';
    g.fillText(txt,mx(x),mz(z)+size*0.36);
  }
  label('PORTO ALTO',0,-1420,21,'#ffd7f2');
  label('VILA SECA',-820,-760,17,'#ffe9bb');
  label('VISTA ALTA',760,-760,17,'#cfeaff');
  label('PARQUE DO PASSEIO',-110,-430,15,'#d8ffd8');
  label('NEON BAY',40,20,19,'#ffffff');
  label('N ↑',1150,-1800,20,'#ffd23e');
  /* objetivo, carro, sócio, polícia */
  if(typeof missionTargetPos==='function'){
    var t=missionTargetPos();
    if(t){
      g.fillStyle='#ffd23e';
      g.beginPath();g.arc(mx(t.x),mz(t.z),7,0,6.29);g.fill();
      g.strokeStyle='#7a4a00';g.lineWidth=2;g.stroke();
    }
  }
  if(typeof heroCar!=='undefined'&&heroCar){
    g.fillStyle='#ff2e88';
    g.beginPath();g.arc(mx(heroCar.x),mz(heroCar.z),5,0,6.29);g.fill();
  }
  if(typeof P!=='undefined'&&P.partner){
    g.fillStyle='#2effc4';
    g.beginPath();g.arc(mx(P.partner.position.x),mz(P.partner.position.z),5,0,6.29);g.fill();
  }
  police.forEach(function(car){
    g.fillStyle=Math.floor(performance.now()/280)%2?'#ff3b30':'#2a6ad8';
    g.beginPath();g.arc(mx(car.x),mz(car.z),4.5,0,6.29);g.fill();
  });
  /* jogador */
  g.save();
  g.translate(mx(P.x),mz(P.z));
  g.rotate(Math.atan2(Math.sin(P.heading),-Math.cos(P.heading))+Math.PI);
  g.fillStyle='#ffffff';
  g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();g.fill();
  g.strokeStyle='#ff2e88';g.lineWidth=2;g.stroke();
  g.restore();
}
