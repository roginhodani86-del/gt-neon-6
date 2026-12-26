/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 03 de 19
   Terreno e ruas
   ------------------------------------------------------------
   Terreno com relevo, mar, grade de ruas, rodovias, pontes, marina e floresta.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ---- terreno com relevo (heightfield + cores da legenda) ---- */
(function buildTerrain(){
  var W=940,D=480,SX=PERF.weak?124:(PERF.mid?156:188),SZ=PERF.weak?64:(PERF.mid?80:96);
  var geo=new THREE.PlaneGeometry(W,D,SX,SZ);
  geo.rotateX(-Math.PI/2);
  var pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
  var cSand=new THREE.Color(0xf6dcab),cWet=new THREE.Color(0xc79f68),cCity=new THREE.Color(0xa9aeb6),cMud=new THREE.Color(0x8a6b48),
      cGrassL=new THREE.Color(0x42c04c),cGrass=new THREE.Color(0x247a3a),cDry=new THREE.Color(0x93b356),
      cForest=new THREE.Color(0x1e6338),cRock=new THREE.Color(0x7a7d6e),
      cPeak=new THREE.Color(0xb0a890),cFloor=new THREE.Color(0x2a7d94),
      cOutside=new THREE.Color(0xcfd8c4),tmp=new THREE.Color();
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i),z=pos.getZ(i),h=terrainHeight(x,z);
    pos.setY(i,h);
    var slope=Math.abs(terrainHeight(x+3.2,z)-h)+Math.abs(terrainHeight(x,z+3.2)-h);
    var n=noise2(x*0.03+11,z*0.03+5);
    if(isWater(x,z))tmp.copy(cFloor).lerp(cSand,clamp((h+4.2)/3.4,0,0.55));
    else if(inCity(x,z))tmp.copy(cCity);
    else if(inSandLand(x,z)){
      /* peninsula: parque gramado do lado da baia/calçadão, areia só na
         praia do lado do mar; ilha: gramado no meio, areia na borda */
      var dSeaE=distPolyEdge(x,z,SEA_POLY),dBayE=distPolyEdge(x,z,BAY_POLY);
      var lawn=sstep(-13,24,(dSeaE-dBayE)+(noise2(x*0.045+7,z*0.045+3)-0.5)*17);
      if(pointInPoly(x,z,ISLAND_POLY))
        lawn=Math.max(lawn,sstep(2,10,distPolyEdge(x,z,ISLAND_POLY))*0.85);
      tmp.copy(cSand).lerp(cGrassL,lawn*0.94);
      if(lawn>0.35)tmp.lerp(cGrass,n*0.38*lawn);
      if(lawn>0.5){ /* faixas de corte do gramado do calçadão */
        var stripe=0.5+0.5*Math.sin((x*0.72+z*0.72)*0.55);
        tmp.multiplyScalar(0.90+stripe*0.16*lawn);
      }
    }
    else{
      /* verdes variados: claro no plano, fundo na encosta, mancha seca, mata */
      tmp.copy(cGrassL).lerp(cGrass,clamp(h/16+n*0.35,0,1));
      var dry=noise2(x*0.008+31,z*0.008+17);
      if(dry>0.66&&h<18)tmp.lerp(cDry,clamp((dry-0.66)*1.4,0,0.38));
      if(n>0.56)tmp.lerp(cForest,clamp((n-0.56)*1.6,0,0.62));
      if(h>17&&n<0.44)tmp.lerp(cRock,clamp((0.44-n)*1.6+(h-17)/60,0,0.72)); /* ravinas de pedra */
      if(h>24)tmp.lerp(cRock,clamp((h-24)/26,0,0.8));
      if(h>46)tmp.lerp(cPeak,clamp((h-46)/22,0,0.7));
      if(h<0.75&&distPolyEdge(x,z,SEA_POLY)<17)tmp.lerp(cWet,0.65); /* faixa molhada da margem */
      /* areia da praia entrando na grama aos poucos (sem linha reta dura) */
      var sandF=sstep(26,7,distPolyEdge(x,z,SEA_POLY)+(noise2(x*0.05+19,z*0.05+23)-0.5)*13)
        *sstep(2.6,0.9,h)*sstep(4,10,distHighways(x,z));
      if(sandF>0)tmp.lerp(cSand,clamp(sandF,0,0.96));
    }
    /* margem de rio: lama molhada e areia de margem acompanhando o curso,
       em vez do azul cortando o gramado seco */
    if(!isWater(x,z)&&!inCity(x,z)){
      var dRiver=distRivers(x,z);
      if(dRiver<15){
        tmp.lerp(cSand,sstep(15,7.5,dRiver)*0.55);
        tmp.lerp(cMud,sstep(8.5,4.5,dRiver)*0.6);
        tmp.lerp(cWet,sstep(5.5,3.2,dRiver)*0.55);
      }
    }
    /* borda da cidade: concreto desvanecendo pro verde/areia de fora */
    if(inCity(x,z)){
      var cityEdge=distPolyEdge(x,z,CITY_POLY);
      if(cityEdge<11)tmp.lerp(cGrassL,sstep(11,0,cityEdge)*0.45);
    }
    if(slope>1.5&&!isWater(x,z)&&!inCity(x,z))tmp.lerp(cRock,clamp((slope-1.5)*0.5,0,0.72)); /* encosta forte = pedra exposta */
    if(!pointInPoly(x,z,MAP_LIMIT))tmp.lerp(cOutside,0.62);
    var ao=clamp(1-Math.max(0,(2.2-h))*0.03-slope*0.035,0.8,1); /* vale e pe de encosta mais escuros */
    tmp.multiplyScalar(ao);
    colors[i*3]=tmp.r;colors[i*3+1]=tmp.g;colors[i*3+2]=tmp.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  /* textura de detalhe quase-branca multiplicando a cor do vértice: grão de
     relva/terra de perto sem apagar os verdes variados de longe */
  var detailTex=canvasTex(512,512,function(g){g.scale(2,2);
    /* base quase neutra: quem manda na cor e o vertice (verde vivo);
       aqui entra so grao, lamina e mancha suave — sem puxar pro amarelo */
    g.fillStyle='#f2f1ea';g.fillRect(0,0,256,256);
    for(var p=0;p<46;p++){g.fillStyle=pick(['rgba(120,125,105,.13)','rgba(160,155,130,.12)','rgba(95,105,90,.11)']);
      g.beginPath();g.ellipse(rand(0,256),rand(0,256),rand(14,58),rand(9,34),rand(0,3),0,6.29);g.fill();}
    for(var i=0;i<9000;i++){g.strokeStyle=pick(['rgba(90,95,80,.20)','rgba(140,145,125,.18)','rgba(200,200,185,.20)']);
      g.lineWidth=1.1;var bx=rand(0,256),by=rand(0,256);
      g.beginPath();g.moveTo(bx,by);g.lineTo(bx+rand(-3,3),by-rand(3,7));g.stroke();}
    for(var d2=0;d2<4200;d2++){g.fillStyle=Math.random()<.5?'rgba(70,68,58,.15)':'rgba(255,255,255,.20)';
      g.fillRect(rand(0,256),rand(0,256),rand(1,2.2),rand(1,2.2));} /* grao de terra/areia/pedra */
  });
  detailTex.repeat.set(170,88);
  var terrainMat=new THREE.MeshStandardMaterial({map:detailTex,bumpMap:detailTex,bumpScale:0.32,vertexColors:true,roughness:.94,envMapIntensity:.38});
  terrainMat.userData.parallaxKind='terrain';
  var terrain=new THREE.Mesh(geo,terrainMat);
  terrain.receiveShadow=true;worldGroup.add(terrain);
  /* alturas dos vértices pra física apoiar exatamente na malha desenhada */
  var ghArr=new Float32Array(pos.count);
  for(var gi=0;gi<pos.count;gi++)ghArr[gi]=pos.getY(gi);
  TERRAIN_GRID={x0:-W/2,z0:-D/2,cell:W/SX,nx:SX+1,nz:SZ+1,h:ghArr};
  /* saia na borda do mundo: a beirada do terreno desce até fechar o vão —
     de nenhum ângulo se vê por baixo do mapa */
  var per=[];
  for(var px=0;px<=SX;px++)per.push(px);
  for(var pz=1;pz<=SZ;pz++)per.push(pz*(SX+1)+SX);
  for(var px2=SX-1;px2>=0;px2--)per.push(SZ*(SX+1)+px2);
  for(var pz2=SZ-1;pz2>=1;pz2--)per.push(pz2*(SX+1));
  var sVerts=[],sCols=[],sIdx=[];
  per.forEach(function(vi,i){
    var vx=pos.getX(vi),vy=pos.getY(vi),vz=pos.getZ(vi);
    sVerts.push(vx,vy,vz,vx,-7,vz);
    sCols.push(colors[vi*3]*0.55,colors[vi*3+1]*0.55,colors[vi*3+2]*0.55,
               colors[vi*3]*0.3,colors[vi*3+1]*0.3,colors[vi*3+2]*0.3);
    var a=i*2,b=((i+1)%per.length)*2;
    sIdx.push(a,b,a+1,b,b+1,a+1);
  });
  var skirtGeo=new THREE.BufferGeometry();
  skirtGeo.setAttribute('position',new THREE.Float32BufferAttribute(sVerts,3));
  skirtGeo.setAttribute('color',new THREE.Float32BufferAttribute(sCols,3));
  skirtGeo.setIndex(sIdx);skirtGeo.computeVertexNormals();
  var skirt=new THREE.Mesh(skirtGeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:THREE.DoubleSide}));
  worldGroup.add(skirt);
})();

/* ---- GRAMA 3D (gramado vivo: tufo denso, lamina desenhada, vento em rajada)
   Tufos instanciados de 3 planos cruzados e curvados, base escura e ponta
   clara (cor de vertice), concentrados onde o jogador anda: parque da
   mansao, gramado do calcadao, praca e margens. Contagem pelo teto do
   detector; blocos de 128m somem longe pelo LOD. */
var grassTimeUniform={value:0};
/* ITEM 9 — grama que dobra: atores/rastros próximos ao player em uniforms.
   [x,z,raioComprimento,força] + [frenteX,frenteZ,raioLargura,achatamento].
   O módulo 21 preenche; longe do player o shader nem entra no laço. */
var GRASS_ACTOR_MAX=32;
var grassActorUniform={value:Array.from({length:GRASS_ACTOR_MAX},function(){return new THREE.Vector4(0,0,0,0);})};
var grassActorDirUniform={value:Array.from({length:GRASS_ACTOR_MAX},function(){return new THREE.Vector4(0,1,0,0);})};
var grassPlayerUniform={value:new THREE.Vector4(0,0,62,0)};
var grassWindUniform={value:new THREE.Vector4(0.7,0.7,0.25,0)};
function distMansionPath(x,z){
  var pts=[[-185,114.8],[-184.6,121],[-185.4,128],[-188,138],[-195,149]],best=1e9;
  for(var i=0;i<pts.length-1;i++){
    var ax=pts[i][0],az=pts[i][1],bx=pts[i+1][0],bz=pts[i+1][1];
    var dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz;
    var t=L?clamp(((x-ax)*dx+(z-az)*dz)/L,0,1):0;
    var px=ax+dx*t,pz=az+dz*t;
    best=Math.min(best,Math.hypot(x-px,z-pz));
  }
  return best;
}
/* ---- MÁSCARA DA GRAMA (correção 24/12 noite, teste do diretor) ----
   Causa achada: a grama nascia ANTES das ruas da grade existirem
   (ROAD_SEGMENTS só é montado mais abaixo neste módulo), então
   onGridRoad() respondia sempre "não" na hora de plantar — e o
   retângulo "gramado da mansão" incluía driveway, rua, calçada e
   laje de concreto da cidade. Resultado: tufo atravessando concreto.
   Agora a regra é por superfície e não depende de rua montada:
   dentro da cidade grama SÓ nasce nos gramados de verdade (frente da
   mansão, parque oeste, canteiros da praça, faixa do calçadão);
   fora, só em terra/relva — nunca em asfalto, calçada, concreto,
   caminho, driveway, deck, píer, pátio de posto/oficina ou fonte.
   A distância pra rua usa AVENUES/STREETS (constantes do módulo 02),
   que existem antes de qualquer construção. */
var GRASS_LAWNS=[ /* [cx,cz,largura,profundidade,rotação] = lawnPatch do módulo 04 */
  [-185,123,46,21,0],[-208,127,54,46,0.35],
  [4.5,9.5,13.5,8.6,0],[25.5,9.5,13.5,8.6,0],
  [4.5,24.5,13.5,8.6,0],[25.5,24.5,13.5,8.6,0]
];
var GRASS_PROM_LAWN=[[-101.7,122.6],[-69.7,100.6],[-35.7,84.6],[2.3,70.6],[40.3,56.6],[74.3,44.6],[102.3,36.6]];
var GRASS_PROM_PATH=[[-104,116],[-72,94],[-38,78],[0,64],[38,50],[72,38],[100,30]];
var GRASS_PARK_PATH=[[-195,149],[-207,129],[-215,106]];
var GRASS_NO_DECKS=[ /* [cx,cz,meiaLarg,meiaProf] piso duro fora da laje da cidade */
  [-170.2,107,2.6,6.9],        /* driveway/garagem da mansão */
  [-185,107,12.6,8.1],         /* casa da mansão */
  [-185,114.95,12.4,0.85],     /* cerca-viva da frente */
  [15,17,18.4,13.4],           /* deck de concreto da praça (canteiro é exceção acima) */
  [15,-12,3.4,16.4],           /* passarela da praça */
  [-185,-73,10.6,8.6],[175,-73,10.6,8.6], /* pátio do posto e da oficina */
  [-14,134,3.2,17.4],[-2,148,15.4,3.2]    /* píer grande da baía */
];
function grassInLawnRect(x,z,m){
  for(var i=0;i<GRASS_LAWNS.length;i++){
    var L=GRASS_LAWNS[i],dx=x-L[0],dz=z-L[1];
    var ca=Math.cos(L[4]),sa=Math.sin(L[4]);
    var lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
    if(Math.abs(lx)<L[2]/2-m&&Math.abs(lz)<L[3]/2-m)return true;
  }
  return false;
}
function grassInLawn(x,z,m){
  return grassInLawnRect(x,z,m)||
    distPolyline(x,z,GRASS_PROM_LAWN)<5.3-m; /* faixa gramada do calçadão */
}
function grassSurfaceOK(x,z,m){
  m=m||0;
  if(distMansionPath(x,z)<2.5+m)return false;              /* caminho de pedra da porta */
  if(distPolyline(x,z,GRASS_PROM_PATH)<2.6+m)return false; /* caminho do calçadão */
  if(distPolyline(x,z,GRASS_PARK_PATH)<2.1+m)return false; /* trilha do parque da mansão */
  if(dist2d(x,z,15,17)<8.3+m)return false;                 /* fonte e anel de concreto */
  for(var i=0;i<GRASS_NO_DECKS.length;i++){
    var d=GRASS_NO_DECKS[i];
    /* deck da praça não veta o canteiro que fica sobre ele */
    if(i===3&&grassInLawn(x,z,m))continue;
    if(Math.abs(x-d[0])<d[2]+m&&Math.abs(z-d[1])<d[3]+m)return false;
  }
  for(var p=0;p<BUILDING_PADS.length;p++)
    if(dist2d(x,z,BUILDING_PADS[p].x,BUILDING_PADS[p].z)<BUILDING_PADS[p].r+0.6+m)return false;
  /* gramado desenhado (lawnPatch) É a superfície visível: frente da
     mansão, parque oeste e canteiros da praça são terra/grama pro
     jogador, mesmo com faixa de rua da grade passando por baixo do
     desenho antigo do mapa. Tufo nasce aí — mas o anel de 1,18 m do
     grassTuftOK impede a lâmina de cruzar a borda pro asfalto que
     aparece fora do gramado. Caminho, driveway, casa, cerca-viva,
     fonte e deck já vetaram acima, dentro ou fora do gramado. */
  if(grassInLawnRect(x,z,m))return true;
  /* rua da grade: faixa de asfalto (ROAD_W) + meio-fio, sem depender
     de ROAD_SEGMENTS montado — era exatamente o furo antigo */
  var city=inCity(x,z);
  if(city||(x>-256&&x<232&&z>-154&&z<158&&distPolyEdge(x,z,CITY_POLY)<14)){
    var roadD=1e9;
    for(var a=0;a<AVENUES.length;a++)roadD=Math.min(roadD,Math.abs(x-AVENUES[a]));
    for(var s=0;s<STREETS.length;s++)roadD=Math.min(roadD,Math.abs(z-STREETS[s]));
    if(roadD<ROAD_W/2+0.4+m)return false;
  }
  if(distHighways(x,z)<4.0+m)return false; /* asfalto + acostamento de terra da fita */
  if(distRivers(x,z)<9.8+m)return false;
  if(city)return grassInLawn(x,z,m);       /* cidade: só gramado, nunca laje/calçada */
  if(inSandLand(x,z)){
    if(grassInLawn(x,z,m))return true;
    var lawnSide=distPolyEdge(x,z,SEA_POLY)-distPolyEdge(x,z,BAY_POLY);
    var isl=pointInPoly(x,z,ISLAND_POLY)&&distPolyEdge(x,z,ISLAND_POLY)>6.5+m;
    return lawnSide>9+m||isl;              /* península: só lado da baía, nunca areia */
  }
  return !isWater(x,z);
}
function grassTuftOK(x,z){
  /* centro + anel do alcance da lâmina (tufo até ~0,9 m + vento/dobra):
     nenhuma ponta cruza pra cima do concreto da borda */
  if(!grassSurfaceOK(x,z,0))return false;
  for(var i=0;i<8;i++){
    var a=i*Math.PI/4;
    if(!grassSurfaceOK(x+Math.cos(a)*1.18,z+Math.sin(a)*1.18,0))return false;
  }
  return true;
}
(function buildGrass(){
  var bladeTex=canvasTex(256,256,function(g){
    g.clearRect(0,0,256,256);
    for(var i=0;i<125;i++){
      var bx=8+Math.random()*240,lean=rand(-34,34),hgt=rand(95,242),wdt=rand(6,12);
      var grad=g.createLinearGradient(0,256,0,256-hgt);
      grad.addColorStop(0,pick(['#14502c','#1a5c33','#124a2a']));
      grad.addColorStop(0.55,pick(['#2a9e4e','#35b357','#27934a']));
      grad.addColorStop(1,pick(['#7ad88e','#9be36e','#57c96e','#b5ec8a']));
      g.fillStyle=grad;g.beginPath();
      g.moveTo(bx-wdt/2,256);
      g.quadraticCurveTo(bx-wdt*0.3+lean*0.45,256-hgt*0.62,bx+lean,256-hgt);
      g.quadraticCurveTo(bx+wdt*0.3+lean*0.45,256-hgt*0.62,bx+wdt/2,256);
      g.closePath();g.fill();
      g.strokeStyle='rgba(220,255,200,.4)';g.lineWidth=1.2; /* nervura */
      g.beginPath();g.moveTo(bx,256);
      g.quadraticCurveTo(bx+lean*0.45,256-hgt*0.62,bx+lean,256-hgt);g.stroke();
    }
    for(var sd=0;sd<10;sd++){ /* espiga de semente */
      var sx=rand(20,236),sh=rand(150,235),sl=rand(-16,16);
      g.strokeStyle='#8aa84e';g.lineWidth=2.4;g.beginPath();
      g.moveTo(sx,256);g.quadraticCurveTo(sx+sl*0.4,256-sh*0.6,sx+sl,256-sh);g.stroke();
      g.fillStyle='#d8c878';
      for(var k=0;k<6;k++){g.beginPath();
        g.ellipse(sx+sl+(k%2?4:-4),256-sh+k*7,3.4,5.2,k%2?0.6:-0.6,0,6.29);g.fill();}
    }
    for(var f=0;f<6;f++){ /* florzinha no tufo */
      var fx=rand(24,232),fy=rand(60,150);
      g.fillStyle=pick(['#ffffff','#ffd23e','#ff7ab8']);
      for(var pt=0;pt<5;pt++){g.beginPath();
        g.arc(fx+Math.cos(pt*1.26)*4.4,fy+Math.sin(pt*1.26)*4.4,3.6,0,6.29);g.fill();}
      g.fillStyle='#ffb03a';g.beginPath();g.arc(fx,fy,2.8,0,6.29);g.fill();
    }
  });
  bladeTex.wrapS=bladeTex.wrapT=THREE.ClampToEdgeWrapping;
  /* tufo: 3 planos cruzados curvados, estreitando pra ponta */
  var posArr=[],uvArr=[],norArr=[],colArr=[],idxArr=[];
  var rowsY=[0,0.3,0.58],rowsW=[0.58,0.52,0.38],rowsShade=[0.48,0.82,1.14];
  for(var p=0;p<PERF.grassPlanes;p++){
    var ang=p*Math.PI/PERF.grassPlanes+0.35,ca=Math.cos(ang),sa=Math.sin(ang),base=p*6;
    var leanDir=(p%2?1:-1);
    for(var r=0;r<3;r++){
      var lean=leanDir*r*r*0.045,sh=rowsShade[r];
      [-1,1].forEach(function(side){
        var lx=side*rowsW[r]+lean;
        posArr.push(lx*ca,rowsY[r],lx*sa);norArr.push(0,1,0);
        colArr.push(sh*0.8,sh,sh*0.76);
      });
      uvArr.push(0,r/2,1,r/2);
    }
    idxArr.push(base,base+1,base+3,base,base+3,base+2,base+2,base+3,base+5,base+2,base+5,base+4);
  }
  var tuftGeo=new THREE.BufferGeometry();
  tuftGeo.setAttribute('position',new THREE.Float32BufferAttribute(posArr,3));
  tuftGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uvArr,2));
  tuftGeo.setAttribute('normal',new THREE.Float32BufferAttribute(norArr,3));
  tuftGeo.setAttribute('color',new THREE.Float32BufferAttribute(colArr,3));
  tuftGeo.setIndex(idxArr);
  var tuftMat=new THREE.MeshLambertMaterial({map:bladeTex,alphaTest:0.34,vertexColors:true,
    emissive:0x143d20,side:THREE.DoubleSide});
  tuftMat.onBeforeCompile=function(shader){
    shader.uniforms.uGrassTime=grassTimeUniform;
    shader.uniforms.uGrassActors=grassActorUniform;
    shader.uniforms.uGrassActorDirs=grassActorDirUniform;
    shader.uniforms.uGrassPlayer=grassPlayerUniform;
    shader.uniforms.uGrassWind=grassWindUniform;
    shader.vertexShader=('uniform float uGrassTime;\n'+
      'uniform vec4 uGrassActors['+GRASS_ACTOR_MAX+'];\n'+
      'uniform vec4 uGrassActorDirs['+GRASS_ACTOR_MAX+'];\n'+
      'uniform vec4 uGrassPlayer;\nuniform vec4 uGrassWind;\n')+
      shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\n'+
      'vec2 gBase=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);\n'+
      'float gPhase=gBase.x*0.34+gBase.y*0.27;\n'+
      'float gBend=pow(clamp(position.y/0.58,0.0,1.0),2.0);\n'+
      'float gGust=0.55+0.45*sin(uGrassTime*0.85-(gBase.x+gBase.y)*0.045);\n'+
      'vec2 gWindBend=vec2(sin(uGrassTime*1.9+gPhase)*0.11,'+
        'cos(uGrassTime*1.45+gPhase*1.3)*0.07)*gGust;\n'+
      'gWindBend+=uGrassWind.xy*(0.035+0.20*uGrassWind.z)*gGust;\n'+
      'vec2 gActorBend=vec2(0.0);float gFlatten=0.0;\n'+
      'if(distance(gBase,uGrassPlayer.xy)<uGrassPlayer.z){\n'+
      ' for(int i=0;i<'+GRASS_ACTOR_MAX+';i++){\n'+
      '  vec4 gA=uGrassActors[i];\n'+
      '  if(gA.w<=0.001)continue;\n'+
      '  vec4 gD=uGrassActorDirs[i];\n'+
      '  vec2 gRel=gBase-gA.xy;\n'+
      '  vec2 gFwd=normalize(gD.xy+vec2(0.0001,0.0));\n'+
      '  vec2 gSide=vec2(-gFwd.y,gFwd.x);\n'+
      '  float gAlong=dot(gRel,gFwd);float gLat=dot(gRel,gSide);\n'+
      '  float gQ=sqrt((gAlong*gAlong)/(gA.z*gA.z)+(gLat*gLat)/(gD.z*gD.z));\n'+
      '  if(gQ>=1.0)continue;\n'+
      '  float gFall=1.0-gQ;gFall=gFall*gFall*(3.0-2.0*gFall);\n'+
      '  vec2 gAway=gFwd*(gAlong/(gA.z*gA.z))+gSide*(gLat/(gD.z*gD.z));\n'+
      '  gAway=normalize(gAway+vec2(0.0001,0.0));\n'+
      '  vec2 gDir=normalize(gAway*(1.05-0.45*gD.w)+gFwd*(0.30+0.55*gD.w));\n'+
      '  float gAmt=gFall*gA.w;\n'+
      '  gActorBend+=gDir*gAmt;\n'+
      '  gFlatten=max(gFlatten,gAmt*gD.w);\n'+
      ' }\n'+
      '}\n'+
      'float gActorLen=length(gActorBend);\n'+
      'if(gActorLen>0.92)gActorBend*=0.92/gActorLen;\n'+
      'vec2 gWorldBend=gWindBend+gActorBend*0.66;\n'+
      /* desfaz rotação/escala da instância: o empurrão é no mundo,
         não gira junto com o sorteio de cada tufo */
      'vec3 gIx=instanceMatrix[0].xyz;vec3 gIz=instanceMatrix[2].xyz;\n'+
      'float gSx=max(length(gIx),0.001);float gSz=max(length(gIz),0.001);\n'+
      'transformed.x+=dot(gWorldBend,normalize(gIx.xz))/gSx*gBend;\n'+
      'transformed.z+=dot(gWorldBend,normalize(gIz.xz))/gSz*gBend;\n'+
      'transformed.y*=1.0-clamp(gFlatten,0.0,1.0)*gBend*0.58;\n#endif');
  };
  tuftMat.customProgramCacheKey=function(){return 'grassTuft-bend';};
  var want=PERF.mobile?PERF.grass:(qMax<=1?5600:(qMax===2?8800:(qMax===3?13200:19000)));
  /* [x0,x1,z0,z1,peso]: onde o gramado precisa ser denso de verdade —
     mansão/parque oeste e praça apertados nos gramados reais, pra
     máscara nova não gastar sorteio em concreto */
  var hotspots=[[-216,-156,108,140,30],[-116,116,14,132,26],[-4,34,2,32,8],
                [-268,-214,-60,150,10],[-320,320,-190,-80,12],[104,300,-16,52,6]];
  var hotTotal=0;hotspots.forEach(function(hb){hotTotal+=hb[4];});
  var buckets={},placed=0,tries=0;
  while(placed<want&&tries<want*12){
    tries++;
    var x,z;
    if(Math.random()<0.8){
      var roll=Math.random()*hotTotal,hb=hotspots[0];
      for(var hi=0;hi<hotspots.length;hi++){roll-=hotspots[hi][4];if(roll<=0){hb=hotspots[hi];break;}}
      x=rand(hb[0],hb[1]);z=rand(hb[2],hb[3]);
    }else{x=rand(-448,448);z=rand(-228,228);}
    if(!pointInPoly(x,z,MAP_LIMIT))continue;
    var city=inCity(x,z);
    /* máscara por superfície + anel da lâmina: concreto, calçada,
       asfalto, caminho, driveway e deck nunca recebem tufo */
    if(!grassTuftOK(x,z))continue;
    var h=terrainHeight(x,z);
    if(!city&&(h<0.3||h>21))continue;
    if(!city&&Math.abs(terrainHeight(x+1.7,z)-h)+Math.abs(terrainHeight(x,z+1.7)-h)>1.15)continue;
    if(noise2(x*0.02+4,z*0.02+8)<0.32&&Math.random()<0.75)continue; /* clareiras naturais */
    var key=Math.floor((x+460)/128)+'_'+Math.floor((z+240)/128);
    if(!buckets[key])buckets[key]=[];
    buckets[key].push({x:x,z:z,y:city?0.13:h});
    placed++;
  }
  var dummy=new THREE.Object3D(),col=new THREE.Color();
  Object.keys(buckets).forEach(function(key){
    var spots=buckets[key];if(!spots.length)return;
    var inst=new THREE.InstancedMesh(tuftGeo,tuftMat,spots.length);
    /* sem frustumCulled=false: bloco de grama atrás da câmera não desenha */
    var cx=0,cz=0;
    spots.forEach(function(sp,i){
      cx+=sp.x;cz+=sp.z;
      dummy.position.set(sp.x,sp.y-0.04,sp.z);
      dummy.rotation.set(rand(-0.05,0.05),rand(0,6.28),rand(-0.05,0.05));
      var s=rand(0.85,1.5);
      dummy.scale.set(s,s*rand(0.8,1.4),s);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
      /* cor em manchas (nao sal-e-pimenta): verde vivo, fundo ou seco raro */
      var patch=noise2(sp.x*0.03+9,sp.z*0.03+2);
      if(patch>0.82)col.setRGB(rand(1.0,1.12),rand(0.95,1.05),rand(0.55,0.68));
      else if(patch<0.3)col.setRGB(rand(0.55,0.72),rand(0.8,0.95),rand(0.55,0.72));
      else col.setRGB(rand(0.72,0.95),rand(0.95,1.12),rand(0.66,0.88));
      inst.setColorAt(i,col);
    });
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    worldGroup.add(inst);
    mobileDensityRegister(inst); /* degrau do celular mostra a fracao dele */
    lodRegister(inst,{x:cx/spots.length,z:cz/spots.length,near:175,hideOnly:true});
  });
})();

/* ---- mar / baía / rio (um plano de água; o terreno escava os canais) ---- */
var waterTex=canvasTex(256,256,function(g){
  g.fillStyle='#808080';g.fillRect(0,0,256,256);
  for(var i=0;i<90;i++){
    g.strokeStyle=Math.random()<.5?'rgba(255,255,255,.55)':'rgba(0,0,0,.5)';
    g.lineWidth=rand(1.5,4);g.beginPath();
    var y=rand(0,256);g.moveTo(-10,y);
    for(var x=0;x<=266;x+=38)g.lineTo(x,y+Math.sin(x*0.05+i)*5);
    g.stroke();
  }
});
waterTex.repeat.set(34,20);
var waterNormTex=canvasTex(256,256,function(g){
  g.fillStyle='#8080ff';g.fillRect(0,0,256,256);
  for(var i=0;i<150;i++){
    var x=rand(0,256),y=rand(0,256),r=rand(9,34);
    var gr=g.createRadialGradient(x,y,1,x,y,r);
    var warm=Math.random()<0.5;
    gr.addColorStop(0,warm?'rgba(255,150,255,.75)':'rgba(110,110,255,.75)');
    gr.addColorStop(1,'rgba(128,128,255,0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,6.29);g.fill();
  }
});
waterNormTex.repeat.set(26,16);
var seaMat=(PERF.weak||PERF.mid)
  ?new THREE.MeshPhongMaterial({color:0x0f6aa8,bumpMap:waterTex,bumpScale:0.55,
    normalMap:waterNormTex,normalScale:new THREE.Vector2(0.62,0.62),
    shininess:90,specular:0xffb0d0,transparent:true,opacity:0.95,
    emissive:0x6e1e4e,emissiveIntensity:0.30})
  :new THREE.MeshPhysicalMaterial({color:0x0f6aa8,bumpMap:waterTex,bumpScale:0.55,
    normalMap:waterNormTex,normalScale:new THREE.Vector2(0.62,0.62),
    roughness:0.09,metalness:0.05,envMapIntensity:1.55,transparent:true,opacity:0.95,
    emissive:0x6e1e4e,emissiveIntensity:0.30});
var sea=new THREE.Mesh(new THREE.PlaneGeometry(1700,1050,PERF.weak?24:(PERF.mid?32:44),PERF.weak?14:(PERF.mid?18:26)),seaMat);
sea.rotation.x=-Math.PI/2;sea.position.set(0,-0.7,0);worldGroup.add(sea);
/* chão distante sob tudo: além da borda do mapa é terra/mar na neblina,
   nunca o vazio do céu por baixo do terreno */
var farGround=new THREE.Mesh(new THREE.CircleGeometry(1500,44),
  new THREE.MeshBasicMaterial({color:0x2a4d52}));
farGround.rotation.x=-Math.PI/2;farGround.position.y=-4.8;worldGroup.add(farGround);
var seaBase=sea.geometry.attributes.position.array.slice();
var foamTex=canvasTex(256,256,function(g){
  g.clearRect(0,0,256,256);
  for(var i=0;i<9;i++){g.strokeStyle='rgba(255,248,235,'+(0.85-i*0.08)+')';g.lineWidth=rand(4,9);
    g.beginPath();var x=20+i*27;g.moveTo(x,0);
    for(var y=0;y<=256;y+=32)g.lineTo(x+Math.sin(y*0.06+i*2)*9,y);
    g.stroke();}
});
foamTex.repeat.set(1,60);

/* fita (ribbon) ao longo de uma curva no plano XZ, seguindo o relevo */
function ribbonMesh(pts,width,mat,yOff,heightFn,closed,fade){
  var curve=new THREE.CatmullRomCurve3(pts.map(function(p){return new THREE.Vector3(p[0],0,p[1]);}),!!closed,'catmullrom',0.5);
  var n=Math.max(16,Math.floor(curve.getLength()/5));
  var sp=curve.getSpacedPoints(n);
  var verts=[],uvs=[],idx=[],dist=0,cols=fade?[]:null,totalLen=curve.getLength();
  for(var i=0;i<sp.length;i++){
    var p=sp[i],q=sp[Math.min(i+1,sp.length-1)],r=sp[Math.max(i-1,0)];
    var dx=q.x-r.x,dz=q.z-r.z,L=Math.sqrt(dx*dx+dz*dz)||1;
    var nx=-dz/L,nz=dx/L;
    if(i>0)dist+=sp[i].distanceTo(sp[i-1]);
    [1,-1].forEach(function(side){
      var vx=p.x+nx*width/2*side,vz=p.z+nz*width/2*side;
      var vy=(heightFn?heightFn(vx,vz,p.x,p.z):baseHeight(vx,vz))+(yOff||0.1);
      verts.push(vx,vy,vz);uvs.push(side>0?0:1,dist/13);
      if(cols){var endF=clamp(Math.min(dist,totalLen-dist)/9,0,1);
        cols.push(1,1,1,endF*endF*(3-2*endF));}
    });
    if(i<sp.length-1){
      var a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);
    }
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  if(cols)geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,4));
  geo.setIndex(idx);geo.computeVertexNormals();
  var mesh=new THREE.Mesh(geo,mat);
  mesh.receiveShadow=true;worldGroup.add(mesh);return mesh;
}
/* espuma nas praias do sul, da ilha e da costa leste */
var foamMat=new THREE.MeshBasicMaterial({map:foamTex,transparent:true,opacity:0.8,depthWrite:false,side:THREE.DoubleSide});
[ [[-84,178],[-46,136],[12,96],[74,62],[116,38]],
  [[112,44],[180,42],[252,28],[300,8]],
  [[252,-44],[320,-58],[422,-92]] ].forEach(function(line){
  var f=ribbonMesh(line,6,foamMat,0,function(){return -0.48;});
  f.renderOrder=2;
});

/* ---- laje da cidade (azul da legenda) + contorno azul ---- */
(function citySlab(){
  var slabTex=sidewalkTex.clone();slabTex.needsUpdate=true;slabTex.repeat.set(0.045,0.045);
  var matSlab=new THREE.MeshStandardMaterial({map:slabTex,bumpMap:slabTex,bumpScale:0.26,color:0xc7ccd4,roughness:.7,envMapIntensity:.6});
  matSlab.userData.parallaxKind='sidewalk';
  [CITY_POLY].forEach(function(poly){
    var shape=new THREE.Shape();
    poly.forEach(function(p,i){if(i===0)shape.moveTo(p[0],-p[1]);else shape.lineTo(p[0],-p[1]);});
    shape.closePath();
    var m=new THREE.Mesh(new THREE.ShapeGeometry(shape),matSlab);
    m.rotation.x=-Math.PI/2;m.position.y=0.02;m.receiveShadow=true;worldGroup.add(m);
  });
  /* limite do mapa (linha vermelha da planta) */
  var matRed=new THREE.MeshBasicMaterial({color:0xd8342c,transparent:true,opacity:0.85,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  ribbonMesh(MAP_LIMIT,1.7,matRed,0.4,function(x,z){return Math.max(baseHeight(x,z),-0.2);},true);
})();

/* ---- grade de ruas da cidade (recortada pelo polígono azul) ---- */
var ROAD_SEGMENTS=[]; /* {x1,z1,x2,z2} */
var apronFadeTex=canvasTex(128,8,function(g){
  var gr=g.createLinearGradient(0,0,128,0);
  gr.addColorStop(0,'#000');gr.addColorStop(0.3,'#fff');
  gr.addColorStop(0.7,'#fff');gr.addColorStop(1,'#000');
  g.fillStyle=gr;g.fillRect(0,0,128,8);
});
apronFadeTex.wrapS=apronFadeTex.wrapT=THREE.ClampToEdgeWrapping;
var matApron=new THREE.MeshStandardMaterial({color:0x8a7a5c,alphaMap:apronFadeTex,vertexColors:true,
  transparent:true,depthWrite:false,roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
var dashSpots=[];
function roadRuns(vertical,fixed,from,to){
  var runs=[],start=null;
  for(var v=from;v<=to;v+=4){
    var inside=vertical?inCity(fixed,v):inCity(v,fixed);
    if(inside&&start===null)start=v;
    if((!inside||v>=to)&&start!==null){runs.push([start,v-2]);start=null;}
  }
  return runs.filter(function(r){return r[1]-r[0]>14;});
}
AVENUES.forEach(function(ax){
  roadRuns(true,ax,-140,146).forEach(function(r){
    var len=r[1]-r[0],cz=(r[0]+r[1])/2;
    var m=box(ROAD_W,0.12,len,matAsphalt,ax,0.08,cz);m.castShadow=false;
    ROAD_SEGMENTS.push({x1:ax,z1:r[0],x2:ax,z2:r[1]});
    for(var z=r[0]+4;z<r[1]-2;z+=7.4)dashSpots.push({x:ax,z:z,rot:0,y:0.17});
  });
});
STREETS.forEach(function(sz){
  roadRuns(false,sz,-244,220).forEach(function(r){
    var len=r[1]-r[0],cx=(r[0]+r[1])/2;
    var m=box(len,0.12,ROAD_W,matAsphalt,cx,0.07,sz);m.castShadow=false;
    ROAD_SEGMENTS.push({x1:r[0],z1:sz,x2:r[1],z2:sz});
    for(var x=r[0]+4;x<r[1]-2;x+=7.4)dashSpots.push({x:x,z:sz,rot:Math.PI/2,y:0.16});
  });
});
/* ---- rodovias curvas + pontes ---- */
HIGHWAY_SAMPLES.forEach(function(h){
  /* altura pelo centro da pista: nas pontes a borda da fita caía pra água e
     o tabuleiro visual afundava em relação ao chão onde se anda/dirige */
  ribbonMesh(h.pts,h.w,matRoadRibbon,0.18,function(x,z,cx,cz){return roadCenterHeight(cx,cz);});
  for(var i=2;i<h.pts.length-2;i+=2){
    var p=h.pts[i],q=h.pts[i+1];
    dashSpots.push({x:p[0],z:p[1],rot:Math.atan2(q[0]-p[0],q[1]-p[1]),y:groundHeight(p[0],p[1])+0.05});
  }
  ROAD_SEGMENTS.push({x1:h.pts[0][0],z1:h.pts[0][1],x2:h.pts[h.pts.length-1][0],z2:h.pts[h.pts.length-1][1],curve:h.pts});
  /* acostamento de terra sob a fita: na encosta e no aterro sobre a baía a
     borda do asfalto não fica flutuando com vão por baixo. Nos trechos de
     ponte não entra (a estrutura da ponte já fecha o vão). */
  var run=[];
  function flushRun(){
    if(run.length>=3){
      var apron=ribbonMesh(run,h.w+7.5,matApron,-0.5,function(x,z,cx,cz){return roadCenterHeight(cx,cz);},false,true);
      apron.castShadow=false;
    }
    run=[];
  }
  h.pts.forEach(function(p){
    if(baseHeight(p[0],p[1])-Math.max(terrainHeight(p[0],p[1]),highwayProfile(p[0],p[1]))<1.3)run.push(p);
    else flushRun();
  });
  flushRun();
});
(function bridgeStructure(){
  /* Ponte de verdade: tabuleiro com espessura, vigas laterais, pilares
     sólidos com travessa, encontros (abutments) + rampas de acesso suaves
     nas extremidades, guarda dupla com montantes, postes de luz e faixa
     neon pontual na viga. Tudo instanciado: ~9 desenhos pras 7 pontes. */
  var matRail=new THREE.MeshStandardMaterial({color:0xd8dde8,roughness:.38,metalness:.72});
  var matConc=new THREE.MeshStandardMaterial({color:0x9aa0b4,roughness:.92});
  var matConcD=new THREE.MeshStandardMaterial({color:0x767e96,roughness:.95});
  var slabs=[],girders=[],strips=[],posts=[],pillars=[],beams=[],abuts=[],aprons=[],lampPoles=[],lampHeads=[],glowPts=[];
  var stripColors=[0x22d3ee,0xff2e88,0xffb03a,0x2effc4];
  BRIDGES.forEach(function(b,bi){
    if(b.w<8)return;
    var dx=b.b[0]-b.a[0],dz=b.b[1]-b.a[1],L=Math.sqrt(dx*dx+dz*dz);
    var ux=dx/L,uz=dz/L,nx=-uz,nz=ux,yaw=Math.atan2(-dz,dx);
    function deckAt(t){return 0.4+Math.sin(clamp(t,0,1)*Math.PI)*b.h;}
    function pt(t,off){return[b.a[0]+dx*t+nx*off,b.a[1]+dz*t+nz*off];}
    var N=14,seg=L/N;
    for(var i=0;i<N;i++){
      var t0=i/N,t1=(i+1)/N,tm=(t0+t1)/2;
      var pitch=Math.atan2(deckAt(t1)-deckAt(t0),seg);
      var c=pt(tm,0);
      slabs.push({x:c[0],y:deckAt(tm)-0.3,z:c[1],yaw:yaw,pitch:pitch,sx:seg+0.35,sy:0.55,sz:b.w+0.7});
      [1,-1].forEach(function(side){
        var g=pt(tm,(b.w/2-0.1)*side);
        girders.push({x:g[0],y:deckAt(tm)-0.62,z:g[1],yaw:yaw,pitch:pitch,sx:seg+0.3,sy:1.25,sz:0.55});
        strips.push({x:g[0]+nx*0.34*side,y:deckAt(tm)-0.35,z:g[1]+nz*0.34*side,yaw:yaw,pitch:pitch,sx:seg*0.92,sy:0.14,sz:0.1,col:stripColors[bi%4]});
      });
    }
    /* guardas: trilho superior + intermediário (tubos) e montantes */
    [1,-1].forEach(function(side){
      [1.08,0.58].forEach(function(hh){
        var pts=[];
        for(var t=0;t<=1.001;t+=0.1){
          var q=pt(t,(b.w/2-0.42)*side);
          pts.push(new THREE.Vector3(q[0],deckAt(t)+hh,q[1]));
        }
        var tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,hh>1?0.13:0.085,6),matRail);
        tube.castShadow=true;worldGroup.add(tube);
      });
      for(var k=0;k<=12;k++){
        var tt=k/12,pp=pt(tt,(b.w/2-0.42)*side);
        posts.push({x:pp[0],y:deckAt(tt)+0.54,z:pp[1],yaw:yaw,sx:0.14,sy:1.08,sz:0.14});
      }
    });
    /* guarda CONTÍNUA: colisão a cada ~2,3m nos dois lados — antes era um
       poste sim, outro não, e dava pra sair da ponte pelo vão entre eles */
    var railN=Math.max(6,Math.round(L/2.3));
    for(var rk=0;rk<=railN;rk++){
      [1,-1].forEach(function(side){
        var rp=pt(rk/railN,(b.w/2-0.42)*side);
        colliders.push({x:rp[0],z:rp[1],hw:0.42,hd:0.42});
      });
    }
    /* pilares sólidos em pares + travessa sob o tabuleiro */
    [0.25,0.5,0.75].forEach(function(t){
      var deckY=deckAt(t),c=pt(t,0);
      beams.push({x:c[0],y:deckY-1.05,z:c[1],yaw:yaw,sx:1.5,sy:1.1,sz:b.w-0.6});
      [1,-1].forEach(function(side){
        var q=pt(t,(b.w/2-1.7)*side),bottom=-3.6,top=deckY-0.9;
        pillars.push({x:q[0],y:(top+bottom)/2,z:q[1],sy:top-bottom,sx:1.9,sz:1.9});
        colliders.push({x:q[0],z:q[1],hw:1.45,hd:1.45}); /* raio visual do pilar, não menor */
      });
    });
    /* encontros + rampas de acesso: a ponte pousa na margem, sem corte seco */
    [[0,-1],[1,1]].forEach(function(e){
      var t=e[0],dir=e[1],c=pt(t,0),deckY=deckAt(t);
      abuts.push({x:c[0]+ux*dir*1.2,y:(deckY-3.2)/2,z:c[1]+uz*dir*1.2,yaw:yaw,sx:4.6,sy:deckY+3.2,sz:b.w+2.4});
      [1,-1].forEach(function(side){ /* parede lateral do encontro também barra */
        colliders.push({x:c[0]+ux*dir*1.2+nx*(b.w/2+0.7)*side,z:c[1]+uz*dir*1.2+nz*(b.w/2+0.7)*side,hw:1.15,hd:1.15});
      });
      for(var s2=1;s2<=3;s2++){
        var d0=s2*3.1,ax=c[0]+ux*dir*(2.2+d0),az=c[1]+uz*dir*(2.2+d0);
        var gy=Math.max(terrainHeight(ax,az),-0.4);
        var ay=lerp(deckY+0.02,gy+0.12,s2/3.4);
        aprons.push({x:ax,y:ay-0.18,z:az,yaw:yaw,pitch:-dir*Math.atan2(Math.max(deckY-gy,0),11),sx:3.4,sy:0.36,sz:b.w+1.6});
        [1,-1].forEach(function(side){
          posts.push({x:ax+nx*(b.w/2-0.42)*side,y:ay+0.5,z:az+nz*(b.w/2-0.42)*side,yaw:yaw,sx:0.14,sy:1.0,sz:0.14});
        });
      }
    });
    /* iluminação da ponte: postes alternados com brilho */
    [0.14,0.38,0.62,0.86].forEach(function(t,li){
      var side=li%2?1:-1,q=pt(t,(b.w/2-0.85)*side),deckY=deckAt(t);
      lampPoles.push({x:q[0],y:deckY+2.3,z:q[1],sy:4.6,sx:0.16,sz:0.16});
      colliders.push({x:q[0],z:q[1],hw:0.3,hd:0.3}); /* poste da ponte é sólido */
      lampHeads.push({x:q[0]-nx*0.8*side,y:deckY+4.65,z:q[1]-nz*0.8*side,sx:0.62,sy:0.3,sz:0.62});
      glowPts.push(q[0]-nx*0.8*side,deckY+4.65,q[1]-nz*0.8*side);
    });
  });
  function instBoxes(data,mat,shadow){
    if(!data.length)return;
    var inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,data.length);
    var dummy=new THREE.Object3D(),col=new THREE.Color();
    data.forEach(function(d,i){
      dummy.position.set(d.x,d.y,d.z);
      dummy.rotation.order='YXZ';dummy.rotation.set(0,d.yaw||0,d.pitch||0);
      dummy.scale.set(d.sx||1,d.sy||1,d.sz||1);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
      if(d.col!==undefined)inst.setColorAt(i,col.setHex(d.col));
    });
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    inst.castShadow=shadow!==false;inst.receiveShadow=true;worldGroup.add(inst);
  }
  instBoxes(slabs,matConc);instBoxes(girders,matConcD);instBoxes(beams,matConcD);
  instBoxes(abuts,matConc);instBoxes(aprons,matConc);
  instBoxes(posts,matRail,false);
  instBoxes(strips,new THREE.MeshBasicMaterial({color:0xffffff}),false);
  var pilGeo=new THREE.CylinderGeometry(0.72,0.95,1,10);
  var pil=new THREE.InstancedMesh(pilGeo,matConc,pillars.length);
  var dummy2=new THREE.Object3D();
  pillars.forEach(function(d,i){
    dummy2.position.set(d.x,d.y,d.z);dummy2.rotation.set(0,0,0);
    dummy2.scale.set(d.sx,d.sy,d.sz);dummy2.updateMatrix();pil.setMatrixAt(i,dummy2.matrix);
  });
  pil.instanceMatrix.needsUpdate=true;pil.castShadow=true;pil.receiveShadow=true;worldGroup.add(pil);
  instBoxes(lampPoles,matRail,false);
  instBoxes(lampHeads,new THREE.MeshBasicMaterial({color:0xffedb8}),false);
  var glowGeo=new THREE.BufferGeometry();
  glowGeo.setAttribute('position',new THREE.Float32BufferAttribute(glowPts,3));
  var glows=new THREE.Points(glowGeo,new THREE.PointsMaterial({map:glowTexture('rgba(255,220,160,0.95)','rgba(255,170,80,0.35)'),size:6,sizeAttenuation:true,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
  worldGroup.add(glows);
})();
/* faixas tracejadas (instanciadas) */
(function buildDashes(){
  var geo=new THREE.PlaneGeometry(0.34,3.2);geo.rotateX(-Math.PI/2);
  var inst=new THREE.InstancedMesh(geo,matLineY,dashSpots.length);
  var dummy=new THREE.Object3D();
  dashSpots.forEach(function(d,i){
    dummy.position.set(d.x,d.y,d.z);dummy.rotation.set(0,d.rot,0);dummy.scale.setScalar(1);
    dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate=true;inst.renderOrder=3;worldGroup.add(inst);
})();
/* pontos de rua para spawn/entregas */
var ROAD_POINTS=[];
ROAD_SEGMENTS.forEach(function(sg){
  if(sg.curve){sg.curve.forEach(function(p,i){if(i%2===0)ROAD_POINTS.push({x:p[0],z:p[1]});});return;}
  var len=dist2d(sg.x1,sg.z1,sg.x2,sg.z2),n=Math.max(1,Math.floor(len/14));
  for(var i=0;i<=n;i++)ROAD_POINTS.push({x:lerp(sg.x1,sg.x2,i/n),z:lerp(sg.z1,sg.z2,i/n)});
});
function nearestRoadPoint(x,z,minD,maxD){
  var best=null,bd=1e9;
  ROAD_POINTS.forEach(function(p){
    var d=dist2d(x,z,p.x,p.z);
    if(d>=(minD||0)&&d<=(maxD||1e9)&&d<bd){bd=d;best=p;}
  });
  return best;
}
/* ---- marina: píeres e decks na baía ---- */
(function marina(){
  var matWood=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:1});
  var docks=[[-58,34,0.7],[-24,14,0.7],[30,-12,0.7],[52,-18,0.7],[88,-26,0.7],[-6,66,-0.7],[38,44,-0.7],[150,-22,0.2]];
  docks.forEach(function(d){
    var deck=box(3.2,0.45,20,matWood,d[0],0.55,d[1]);deck.rotation.y=d[2];
    PIER_DECKS.push({x:d[0],z:d[1],hw:1.6,hd:10,rot:d[2],y:0.78});
    for(var pi3=-2;pi3<=2;pi3++){
      [1,-1].forEach(function(side){
        var ppx=d[0]+Math.sin(d[2])*pi3*4.4+Math.cos(d[2])*1.35*side;
        var ppz=d[1]+Math.cos(d[2])*pi3*4.4-Math.sin(d[2])*1.35*side;
        box(0.34,2.2,0.34,matWood,ppx,-0.45,ppz);
        colliders.push({x:ppx,z:ppz,hw:0.3,hd:0.3});
      });
    }
    for(var i=-1;i<=1;i++){
      var fx=d[0]+Math.sin(d[2])*i*6.5,fz=d[1]+Math.cos(d[2])*i*6.5;
      var finger=box(11,0.4,2.2,matWood,fx,0.5,fz);
      finger.rotation.y=d[2]+Math.PI/2;
      PIER_DECKS.push({x:fx,z:fz,hw:5.5,hd:1.1,rot:d[2]+Math.PI/2,y:0.7});
    }
  });
  /* píer em T na praia sul (como na planta), com rampa de acesso pela areia */
  var pierDeck=box(5.5,0.5,34,matWood,-14,1.15,134);pierDeck.rotation.y=0.72;
  var pierBar=box(30,0.5,5.5,matWood,-2,1.15,148);pierBar.rotation.y=0.72+Math.PI/2;
  PIER_DECKS.push({x:-14,z:134,hw:2.75,hd:17,rot:0.72,y:1.4});
  PIER_DECKS.push({x:-2,z:148,hw:15,hd:2.75,rot:0.72+Math.PI/2,y:1.4});
  var ramp=box(5.5,0.3,10,matWood,-28.2,0.72,117.9);
  ramp.rotation.order='YXZ';ramp.rotation.y=0.72;ramp.rotation.x=-0.12;
  PIER_DECKS.push({x:-28.2,z:117.9,hw:2.75,hd:5,rot:0.72,y:1.4,rampFrom:0.35});
  for(var i=0;i<7;i++){
    box(0.5,2.6,0.5,matWood,-26+i*4.2,-0.3,122+i*4.4);
    colliders.push({x:-26+i*4.2,z:122+i*4.4,hw:0.35,hd:0.35});
  }
  /* postes em pares sob o píer em T e a barra: estrutura visível e sólida */
  for(var pt2=-15;pt2<=15;pt2+=6){
    [1,-1].forEach(function(side){
      var qx=-14+Math.sin(0.72)*pt2+Math.cos(0.72)*2.3*side;
      var qz=134+Math.cos(0.72)*pt2-Math.sin(0.72)*2.3*side;
      box(0.42,3.0,0.42,matWood,qx,-0.15,qz);
      colliders.push({x:qx,z:qz,hw:0.34,hd:0.34});
      var bx2=-2+Math.cos(0.72)*pt2*0.92+Math.sin(0.72)*2.3*side;
      var bz2=148-Math.sin(0.72)*pt2*0.92+Math.cos(0.72)*2.3*side;
      box(0.42,3.0,0.42,matWood,bx2,-0.15,bz2);
      colliders.push({x:bx2,z:bz2,hw:0.34,hd:0.34});
    });
  }
})();
/* ================= vegetacao: copas, pinheiros e arbustos =================
   Nada de bola lisa: copa = varios lobos deslocados com textura de folha,
   cor de vertice (fundo escuro, topo pegando sol), galhos e casca de
   verdade, balanco de vento pela altura. Tudo instanciado. */
/* ITEM 10 — copas registradas pra folha cair de verdade perto do player.
   {x,y,z,r,kind}: centro e raio da copa; kind muda cor/tamanho da folha. */
var TREE_CROWNS=[];
function registerTreeCrown(x,y,z,r,kind){
  TREE_CROWNS.push({x:x,y:y,z:z,r:r,kind:kind||'shade'});
}
/* ITEM 10 — balanço lê o vento do ciclo de clima (item 6): limpo balança
   manso, chuva puxa, tempestade verga a copa na direção do vento. */
function windify(mat,amp,y0,y1,key){
  /* visibilidade do balanço (diretor): amplitude por aparelho — PC mais
     presente, celular visível mas menor; pinheiro quase nada */
  var ampK=((typeof SETTINGS!=='undefined'&&SETTINGS.deviceMode==='mobile')||((typeof SETTINGS==='undefined'||SETTINGS.deviceMode==='auto')&&typeof PERF!=='undefined'&&PERF.mobile))?1.55:2.15;
  if(key==='pine')ampK*=0.55;
  if(key==='bush')ampK*=0.8;
  amp=amp*ampK;
  mat.onBeforeCompile=function(shader){
    shader.uniforms.uGrassTime=grassTimeUniform;
    shader.uniforms.uGrassWind=grassWindUniform;
    shader.uniforms.uGrassPlayer=grassPlayerUniform;
    shader.vertexShader=('uniform float uGrassTime;\nuniform vec4 uGrassWind;\nuniform vec4 uGrassPlayer;\n')+
      shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\n'+
      'float vPhase=instanceMatrix[3][0]*0.21+instanceMatrix[3][2]*0.17;\n'+
      'float vBend=pow(clamp((position.y-('+y0.toFixed(2)+'))/('+((y1-y0).toFixed(2))+'),0.0,1.0),2.0);\n'+
      'float vWind=0.55+1.15*uGrassWind.z+0.55*uGrassWind.w;\n'+
      'float vFreq=1.0+0.55*uGrassWind.z+0.35*uGrassWind.w;\n'+
      'vec2 vSway=vec2(sin(uGrassTime*1.25*vFreq+vPhase),'+
        'cos(uGrassTime*1.02*vFreq+vPhase*1.31)*0.62)*'+amp.toFixed(3)+'*vWind;\n'+
      'vec2 vLean=uGrassWind.xy*'+(amp*1.35).toFixed(3)+'*uGrassWind.z;\n'+
      /* longe do player o balanço cai (LOD barato, só no shader) */
      'float vDist=distance(instanceMatrix[3].xz,uGrassPlayer.xy);\n'+
      'float vNear=mix(0.30,1.0,1.0-smoothstep(55.0,120.0,vDist));\n'+
      'vec2 vWorld=(vSway+vLean)*vBend*vNear;\n'+
      /* empurrão é no mundo: desfaz rotação/escala da instância */
      'vec3 vIx=instanceMatrix[0].xyz;vec3 vIz=instanceMatrix[2].xyz;\n'+
      'transformed.x+=dot(vWorld,normalize(vIx.xz))/max(length(vIx),0.001);\n'+
      'transformed.z+=dot(vWorld,normalize(vIz.xz))/max(length(vIz),0.001);\n#endif');
  };
  mat.customProgramCacheKey=function(){return 'veg-'+key+'-wind';};
  return mat;
}
function displaceGeo(geo,amt,seed){
  var pos=geo.attributes.position,v=new THREE.Vector3();
  for(var i=0;i<pos.count;i++){
    v.set(pos.getX(i),pos.getY(i),pos.getZ(i));
    var n=hash2(Math.round(v.x*7.3+seed),Math.round(v.z*7.3+v.y*5.1-seed));
    var n2=hash2(Math.round(v.y*9.1-seed),Math.round(v.x*6.7+v.z*4.3));
    v.multiplyScalar(1+(n-0.5)*amt+(n2-0.5)*amt*0.55);
    pos.setXYZ(i,v.x,v.y,v.z);
  }
  geo.computeVertexNormals();return geo;
}
function paintLeafGeo(geo,yMin,yMax){
  var pos=geo.attributes.position,cols=new Float32Array(pos.count*3);
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    var t=clamp((y-yMin)/(yMax-yMin),0,1);
    var n=hash2(Math.round(x*11.7),Math.round(z*11.7+y*7.9));
    var sh=0.34+t*0.78+(n-0.5)*0.22;         /* fundo na sombra, topo no sol */
    cols[i*3]=sh*0.86;cols[i*3+1]=sh;cols[i*3+2]=sh*0.8;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(cols,3));
  return geo;
}
function lobeGeo(x,y,z,r,sy,seed){
  var g=new THREE.IcosahedronGeometry(1,1);
  displaceGeo(g,0.36,seed);
  return xformGeo(g,x,y,z,0,seed*1.7,0,r,r*sy,r);
}
var CANOPY_LOBES=[
  [[0,4.9,0,2.35,.82],[1.55,4.15,.55,1.5,.78],[-1.45,4.35,-.5,1.42,.8],[.45,5.85,-.75,1.45,.8],[-.7,5.7,.85,1.3,.78],[1.15,5.25,-1.05,1.15,.75],[-1.2,3.75,.95,1.05,.72]],
  [[0,5.25,0,2.05,.95],[1.25,4.4,-.6,1.3,.85],[-1.3,4.7,.55,1.35,.85],[.2,6.35,.3,1.3,.9],[-.55,5.95,-.95,1.1,.8],[1.05,5.7,.95,1.05,.78]],
  [[0,4.65,0,2.6,.66],[1.9,4.3,.7,1.55,.62],[-1.85,4.45,-.65,1.5,.64],[.7,5.45,-1.1,1.35,.66],[-.9,5.35,1.05,1.25,.64],[2.15,4.9,-.9,1.05,.6],[-2.2,4.05,.85,1.0,.6]]
];
function canopyGeo(variant){
  var parts=CANOPY_LOBES[variant%3].map(function(L,i){
    return lobeGeo(L[0],L[1],L[2],L[3],L[4],variant*13+i*3.7+1);
  });
  var g=THREE.BufferGeometryUtils.mergeGeometries(parts,false);
  return paintLeafGeo(g,3.0,7.4);
}
function bushGeo(variant){
  var lobes=variant?[[0,.58,0,.88,.74],[.62,.46,.28,.58,.7],[-.58,.5,-.24,.62,.72],[.1,.92,-.3,.55,.7]]
                   :[[0,.52,0,.95,.7],[.68,.42,-.2,.6,.68],[-.62,.62,.3,.66,.74],[-.05,.88,.42,.5,.68]];
  var parts=lobes.map(function(L,i){return lobeGeo(L[0],L[1],L[2],L[3],L[4],variant*7+i*2.9+4);});
  var g=THREE.BufferGeometryUtils.mergeGeometries(parts,false);
  return paintLeafGeo(g,0,1.55);
}
function pineGeo(variant){
  var tiers=variant?[[1.85,2.45,2.7],[1.48,3.95,2.5],[1.08,5.35,2.3],[.66,6.65,2.1]]
                   :[[2.1,2.5,2.6],[1.68,3.9,2.4],[1.24,5.2,2.2],[.78,6.4,2.0]];
  var parts=tiers.map(function(T,i){
    var g=new THREE.ConeGeometry(T[0],T[2],9,1);
    displaceGeo(g,0.24,i*4.3+variant*9+2);
    return xformGeo(g,0,T[1],0,0,i*0.37+variant,0,1,1,1);
  });
  var g=THREE.BufferGeometryUtils.mergeGeometries(parts,false);
  return paintLeafGeo(g,1.2,7.6);
}
function trunkBranchGeo(){
  var parts=[];
  var trunk=new THREE.CylinderGeometry(0.17,0.37,3.6,8,4);trunk.translate(0,1.8,0);
  var tp=trunk.attributes.position;
  for(var i=0;i<tp.count;i++){var ty=tp.getY(i);tp.setX(i,tp.getX(i)+Math.pow(ty/3.6,2)*0.34);}
  trunk.computeVertexNormals();parts.push(trunk.index?trunk.toNonIndexed():trunk);
  for(var b=0;b<5;b++){ /* galhos subindo pra dentro da copa */
    var br=new THREE.CylinderGeometry(0.06,0.15,2.4,6);br.translate(0,1.2,0);
    br.rotateZ(0.62+ (b%3)*0.17);br.rotateY(b/5*Math.PI*2+0.5);br.translate(0.24,3.0,0);
    parts.push(br.index?br.toNonIndexed():br);
  }
  var flare=new THREE.ConeGeometry(0.64,0.75,8);flare.translate(0,0.32,0);
  parts.push(flare.index?flare.toNonIndexed():flare);
  return THREE.BufferGeometryUtils.mergeGeometries(parts,false);
}
function pineTrunkGeo(){
  var trunk=new THREE.CylinderGeometry(0.15,0.28,2.1,7);trunk.translate(0,1.05,0);
  var flare=new THREE.ConeGeometry(0.52,0.65,7);flare.translate(0,0.28,0);
  return THREE.BufferGeometryUtils.mergeGeometries(
    [trunk.index?trunk.toNonIndexed():trunk,flare.index?flare.toNonIndexed():flare],false);
}
var matBark=new THREE.MeshStandardMaterial({map:barkTex,bumpMap:barkTex,bumpScale:0.5,roughness:1});
matBark.userData.parallaxKind='trunk';
var matCanopy=windify(new THREE.MeshStandardMaterial({map:leafTex,roughness:.92,flatShading:true,
  vertexColors:true,envMapIntensity:.35}),0.15,2.8,7.2,'canopy');
var matCanopyFlower=windify(new THREE.MeshStandardMaterial({map:leafFlowerTex,roughness:.92,flatShading:true,
  vertexColors:true,envMapIntensity:.35}),0.15,2.8,7.2,'canopy');
var matBush=windify(new THREE.MeshStandardMaterial({map:leafTex,roughness:.94,flatShading:true,
  vertexColors:true,envMapIntensity:.3}),0.05,0.15,1.55,'bush');
var matBushFlower=windify(new THREE.MeshStandardMaterial({map:leafFlowerTex,roughness:.94,flatShading:true,
  vertexColors:true,envMapIntensity:.3}),0.05,0.15,1.55,'bush');
var pineLeafTex=leafTex.clone();pineLeafTex.needsUpdate=true;pineLeafTex.repeat.set(3,2);
var matPine=windify(new THREE.MeshStandardMaterial({map:pineLeafTex,roughness:.94,flatShading:true,
  vertexColors:true,envMapIntensity:.3}),0.11,1.6,7.6,'pine');
var matHedge=new THREE.MeshStandardMaterial({map:leafTex,roughness:.95,envMapIntensity:.3});

var matRockMountain=new THREE.MeshStandardMaterial({map:stoneTex,bumpMap:stoneTex,bumpScale:0.42,roughness:1,flatShading:true});
matRockMountain.userData.parallaxKind='stone';
/* ---- floresta e rochas das montanhas verdes ---- */
(function forest(){
  var spots=[],tries=0;
  var wantTrees=PERF.weak?620:(PERF.mid?760:(PERF.strong?900:900)); /* teto de construcao; degrau recorta */
  while(spots.length<wantTrees&&tries<9000){
    tries++;
    var x=rand(-450,445),z=rand(-232,232);
    if(inCity(x,z)||inSandLand(x,z)||isWater(x,z))continue;
    if(distHighways(x,z)<11||distRivers(x,z)<12)continue;
    var h=terrainHeight(x,z);
    if(h<0.8||h>44)continue;
    var density=(x<-240||z<-95||x>225)?0.92:0.4;
    if(Math.random()>density)continue;
    spots.push({x:x,z:z,y:h,s:rand(0.8,1.6),sy:rand(0.85,1.3),rot:rand(0,6.28)});
  }
  var dummy=new THREE.Object3D(),col=new THREE.Color();
  var trunks=new THREE.InstancedMesh(pineTrunkGeo(),matBark,spots.length);
  var blobGeo=new THREE.PlaneGeometry(4.6,4.6);blobGeo.rotateX(-Math.PI/2);blobGeo.translate(0,0.07,0);
  var blobMat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:0.36,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  blobMats.push({mat:blobMat,base:0.36});
  blobMat.opacity=Math.min(0.92,0.36*contactShadowFactor());
  var blobs=new THREE.InstancedMesh(blobGeo,blobMat,spots.length);blobs.renderOrder=2;
  spots.forEach(function(sp,i){
    dummy.position.set(sp.x,sp.y-0.15,sp.z);dummy.rotation.set(0,sp.rot,0);
    dummy.scale.set(sp.s,sp.s*sp.sy,sp.s);dummy.updateMatrix();
    trunks.setMatrixAt(i,dummy.matrix);blobs.setMatrixAt(i,dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate=true;blobs.instanceMatrix.needsUpdate=true;
  worldGroup.add(trunks);worldGroup.add(blobs);
  mobileDensityRegister(trunks);mobileDensityRegister(blobs);
  [0,1].forEach(function(variant){
    var mine=spots.filter(function(sp,i){return i%2===variant;});
    var canopies=new THREE.InstancedMesh(pineGeo(variant),matPine,mine.length);
    canopies.castShadow=true;
    mine.forEach(function(sp,i){
      dummy.position.set(sp.x,sp.y-0.15,sp.z);dummy.rotation.set(0,sp.rot,0);
      dummy.scale.set(sp.s,sp.s*sp.sy,sp.s);dummy.updateMatrix();
      canopies.setMatrixAt(i,dummy.matrix);
      var hn=hash2(sp.x,sp.z);
      col.setRGB(0.78+hn*0.3,0.92+hash2(sp.z,sp.x)*0.22,0.74+hn*0.24);
      canopies.setColorAt(i,col);
    });
    canopies.instanceMatrix.needsUpdate=true;
    if(canopies.instanceColor)canopies.instanceColor.needsUpdate=true;
    worldGroup.add(canopies);
    mobileDensityRegister(canopies);
  });
  spots.forEach(function(sp,spi){
    colliders.push({x:sp.x,z:sp.z,hw:0.42*sp.s,hd:0.42*sp.s,densityFrac:(spi+1)/spots.length});
    registerTreeCrown(sp.x,sp.y+4.8*sp.s*sp.sy,sp.z,2.0*sp.s,'pine');
  });
  var rocks=[];
  tries=0;
  var wantRocks=PERF.weak?130:(PERF.mid?170:200);
  while(rocks.length<wantRocks&&tries<4000){
    tries++;
    var rx=rand(-450,445),rz=rand(-232,120);
    if(inCity(rx,rz)||isWater(rx,rz)||distHighways(rx,rz)<10)continue;
    var rh=terrainHeight(rx,rz);
    if(rh<15)continue;
    rocks.push({x:rx,z:rz,y:rh,s:rand(0.8,3.2)});
  }
  var rockGeo=displaceGeo(new THREE.DodecahedronGeometry(1,0),0.3,5);
  var rockInst=new THREE.InstancedMesh(rockGeo,
    matRockMountain,rocks.length);
  rockInst.castShadow=true;
  rocks.forEach(function(r,i){
    dummy.position.set(r.x,r.y+r.s*0.25,r.z);
    dummy.rotation.set(rand(0,3),rand(0,3),rand(0,3));dummy.scale.set(r.s,r.s*0.72,r.s);
    dummy.updateMatrix();rockInst.setMatrixAt(i,dummy.matrix);
    var g2=rand(0.42,0.62);col.setRGB(g2,g2*rand(0.98,1.06),g2*rand(0.86,0.98));
    rockInst.setColorAt(i,col);
  });
  rocks.forEach(function(r,ri){colliders.push({x:r.x,z:r.z,hw:r.s*0.8,hd:r.s*0.8,densityFrac:(ri+1)/rocks.length});});
  rockInst.instanceMatrix.needsUpdate=true;
  if(rockInst.instanceColor)rockInst.instanceColor.needsUpdate=true;
  worldGroup.add(rockInst);
  mobileDensityRegister(rockInst);
})();
