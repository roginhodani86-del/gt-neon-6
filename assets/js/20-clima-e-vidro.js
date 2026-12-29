/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 20
   Rodada do diretor de 2026-12-23 (5 primeiros itens da lista):
     ITEM 01 — vidro que trinca progressivamente
     ITEM 02 — estilhaço com física + som ao pisar
     ITEM 03 — reflexo do asfalto molhado
     ITEM 04 — chuva / poça / respingo / trovão
     ITEM 05 — neblina volumétrica
   Carregado pelo index.html depois do 19 (defer, escopo global).
   Só efeito visual/sonoro perto do player; opções no menu ESC
   pra reduzir/desligar o que pesar. Sons novos REAIS baixados
   (origens no README de assets/js e em SOUND_URLS, módulo 07).
   ============================================================ */
"use strict";

/* ============================================================
   ITEM 01 — VIDRO QUE TRINCA PROGRESSIVA
   Referência: blitzwreck.com/devlog/destruction-cars-glass —
   para-brisa LAMINADO teia a partir do impacto e fica no lugar;
   lateral TRASEIRO TEMPERADO craquela inteiro, segura um instante
   visível (~0,32s) e cai em cubinhos. A trinca é desenhada numa
   textura-canvas por painel, nascendo no ponto do impacto (u,v)
   e crescendo com novas pancadas — nunca troca de textura do nada.
   Painéis nascem no módulo 06 (glassPane); estado mora no carro.
   ============================================================ */
function glassRng(seed){ /* determinístico: mesma trinca ao trocar detalhe do carro */
  var s=(seed*2654435761)>>>0;
  return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};
}
function glassNewState(){
  return {
    shield:{stage:0,integrity:100,cracks:[],broken:false,hold:0},
    sideL:{stage:0,integrity:100,cracks:[],broken:false,hold:0},
    sideR:{stage:0,integrity:100,cracks:[],broken:false,hold:0},
    rear:{stage:0,integrity:100,cracks:[],broken:false,hold:0}
  };
}
/* lógica pura do dano no vidro (testável isolada):
   devolve 'crack' | 'crackStrong' | 'breakPending' | null */
function glassApplyHit(st,kind,amount,hint,u,v){
  if(!st||st.broken||st.hold>0||amount<5.5)return null;
  var before=st.stage;
  if(kind==='shield'){
    /* laminado: cada pancada abre uma teia nova no ponto; nunca cai.
       Tiro fura um miolo pequeno com teia curta; batida abre teia larga. */
    var str=hint==='bullet'?clamp(amount/34,0.30,0.80):clamp(amount/26,0.35,1.25);
    st.cracks.push({u:u,v:v,seed:st.cracks.length*7+3,strength:str});
    if(st.cracks.length>7)st.cracks.shift();
    st.integrity=Math.max(8,st.integrity-amount*(hint==='bullet'?1.1:1.5));
    st.stage=(st.cracks.length>=3||amount>=24||st.integrity<45)?2:1;
    return (st.stage>=2&&st.stage>before)?'crackStrong':'crack';
  }
  /* temperado (lateral/traseiro): craquela, segura e cai */
  var dmg=amount*2.6;
  if(hint==='punch')dmg=Math.max(dmg,58);       /* cotovelada: craquela forte; a 2ª derruba */
  if(hint==='bullet')dmg=Math.max(dmg,104);     /* tiro em temperado: craquela inteiro e cai */
  st.integrity-=dmg;
  st.cracks.push({u:u,v:v,seed:st.cracks.length*11+5,strength:clamp(amount/20,0.4,1.3)});
  if(st.cracks.length>5)st.cracks.shift();
  if(st.integrity<=0){st.stage=3;st.hold=0.32;return 'breakPending';}
  st.stage=st.integrity>52?1:2;
  return (st.stage>=2&&st.stage>before)?'crackStrong':'crack';
}
/* desenho da trinca no canvas do painel */
function glassDrawCracks(ctx,W,H,st,kind){
  ctx.clearRect(0,0,W,H);
  if(!st||st.stage===0)return;
  var tempered=kind!=='shield';
  if(st.stage>=2){ /* leitoso: vidro esbranquiçado onde craquelou */
    ctx.fillStyle=tempered?'rgba(196,224,238,0.42)':'rgba(190,218,234,0.30)';
    ctx.fillRect(0,0,W,H);
  }
  if(tempered&&st.stage>=2){
    /* craquelé temperado: malha fina de cubinhos em todo o painel,
       com leve variação de tom por célula (cada cubinho pega a luz
       de um jeito — é o que vende o vidro temperado prestes a cair) */
    var rng0=glassRng(99),cell=10;
    for(var gy=0;gy<H;gy+=cell)for(var gx=0;gx<W;gx+=cell){
      if(rng0()<0.30){
        ctx.fillStyle='rgba(225,244,252,'+(0.05+rng0()*0.13).toFixed(3)+')';
        ctx.fillRect(gx,gy,cell,cell);
      }
    }
    rng0=glassRng(99);
    ctx.strokeStyle='rgba(235,248,255,0.55)';ctx.lineWidth=1;
    for(var gy2=0;gy2<H;gy2+=cell)for(var gx2=0;gx2<W;gx2+=cell){
      var jx=gx2+(rng0()-0.5)*6,jy=gy2+(rng0()-0.5)*6;
      ctx.beginPath();
      ctx.moveTo(jx,jy);ctx.lineTo(jx+cell+(rng0()-0.5)*6,jy+(rng0()-0.5)*6);
      ctx.moveTo(jx,jy);ctx.lineTo(jx+(rng0()-0.5)*6,jy+cell+(rng0()-0.5)*6);
      ctx.stroke();
    }
  }
  st.cracks.forEach(function(cr){
    var cx=cr.u*W,cy=(1-cr.v)*H;
    var R=(st.stage>=2?0.62:0.40)*Math.max(W,H)*cr.strength;
    /* sombra fina deslocada + linha clara: trinca iluminada pela cena,
       não linha branca colada. O rng RE-SEMEIA a cada passada: sem isso
       a sombra desenhava uma teia e a linha clara outra, desencontradas. */
    [[1.4,1.4,'rgba(8,18,28,0.38)'],[0,0,'rgba(238,250,255,0.88)']].forEach(function(pass){
      var rng=glassRng(cr.seed);
      var spokes=9+Math.floor(rng()*5);
      ctx.strokeStyle=pass[2];ctx.lineWidth=pass[0]?1.6:1.15;ctx.lineCap='round';
      for(var i=0;i<spokes;i++){
        var a=(i/spokes)*Math.PI*2+rng()*0.5;
        var len=R*(0.55+rng()*0.6),x=cx+pass[0],y=cy+pass[1];
        ctx.beginPath();ctx.moveTo(x,y);
        var segs=4,px=x,py=y;
        for(var s2=1;s2<=segs;s2++){
          var t=s2/segs,aa=a+(rng()-0.5)*0.24;
          px=cx+pass[0]+Math.cos(aa)*len*t;py=cy+pass[1]+Math.sin(aa)*len*t*0.82;
          ctx.lineTo(px,py);
          /* ramificação: trinca filha saindo do meio do raio */
          if(s2===2&&rng()<0.55){
            var ba=aa+(rng()<0.5?-1:1)*(0.5+rng()*0.55),bl=len*0.34;
            ctx.moveTo(px,py);
            ctx.lineTo(px+Math.cos(ba)*bl,py+Math.sin(ba)*bl*0.82);
            ctx.moveTo(px,py);
          }
        }
        ctx.stroke();
      }
      /* anéis concêntricos quebrados da teia (mais anéis no estágio 2) */
      (st.stage>=2?[0.18,0.32,0.48,0.66,0.84]:[0.24,0.45,0.68]).forEach(function(rf){
        var rr=R*rf,parts=7+Math.floor(rng()*4);
        for(var p2=0;p2<parts;p2++){
          if(rng()<0.28)continue; /* falha no anel: teia orgânica */
          var a0=(p2/parts)*Math.PI*2+rng()*0.3,a1=a0+(Math.PI*2/parts)*(0.55+rng()*0.4);
          ctx.beginPath();
          ctx.ellipse(cx+pass[0],cy+pass[1],rr,rr*0.82,0,a0,a1);
          ctx.stroke();
        }
      });
    });
    /* miolo esbranquiçado do impacto */
    var grd=ctx.createRadialGradient(cx,cy,0,cx,cy,R*0.30);
    grd.addColorStop(0,'rgba(245,252,255,0.85)');
    grd.addColorStop(1,'rgba(245,252,255,0)');
    ctx.fillStyle=grd;ctx.beginPath();ctx.arc(cx,cy,R*0.30,0,6.29);ctx.fill();
  });
}
/* garante overlays de trinca no mesh ATUAL do carro (o mesh troca
   quando o detalhe muda: setCarDetail) e reaplica o estado salvo */
function glassEnsure(car){
  if(!car||!car.mesh)return null;
  if(!car.glass)car.glass=glassNewState();
  if(car.glassMeshRef===car.mesh)return car.glass;
  if(car.glassOverlays)car.glassOverlays.forEach(function(ov){
    if(ov.material){if(ov.material.map)ov.material.map.dispose();ov.material.dispose();}
  });
  car.glassOverlays=[];
  car.glassMeshRef=car.mesh;
  var panes=car.mesh.userData.panes||[];
  panes.forEach(function(def){
    var st=car.glass[def.kind];if(!st)return;
    var cv=document.createElement('canvas');cv.width=256;cv.height=192;
    var tex=new THREE.CanvasTexture(cv);
    tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
    var ov=new THREE.Mesh(glassQuadGeo(def.corners),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,
        side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    /* empurra 1,2cm pra fora do painel: trinca por cima do vidro */
    var c=def.corners;
    var e1=new THREE.Vector3(c[1][0]-c[0][0],c[1][1]-c[0][1],c[1][2]-c[0][2]);
    var e2=new THREE.Vector3(c[3][0]-c[0][0],c[3][1]-c[0][1],c[3][2]-c[0][2]);
    var n=new THREE.Vector3().crossVectors(e1,e2).normalize();
    var ctr=new THREE.Vector3((c[0][0]+c[2][0])/2,(c[0][1]+c[2][1])/2,(c[0][2]+c[2][2])/2);
    if(n.dot(new THREE.Vector3(ctr.x,ctr.y-1,ctr.z))<0)n.multiplyScalar(-1);
    def.normal=n;def.center=ctr;
    ov.position.copy(n).multiplyScalar(0.012);
    def.overlayBaseY=ov.position.y;
    ov.renderOrder=3;ov.castShadow=false;ov.receiveShadow=false;
    car.mesh.add(ov);
    def.overlay=ov;def.canvas=cv;def.tex=tex;
    car.glassOverlays.push(ov);
    /* se a deformação já foi preparada, o overlay amassa junto */
    if(car.mesh.userData.deformParts){
      var pos=ov.geometry.attributes.position,orig=new Float32Array(pos.count*3);
      for(var i=0;i<pos.count;i++){orig[i*3]=pos.getX(i);orig[i*3+1]=pos.getY(i);orig[i*3+2]=pos.getZ(i);}
      car.mesh.userData.deformParts.push({mesh:ov,orig:orig,carSpace:orig.slice(),
        inv:new THREE.Matrix4().makeTranslation(-ov.position.x,-ov.position.y,-ov.position.z)});
    }
    glassRefreshPane(car,def);
  });
  return car.glass;
}
function glassRefreshPane(car,def){
  var st=car.glass[def.kind];if(!st||!def.canvas)return;
  glassDrawCracks(def.canvas.getContext('2d'),256,192,st,def.kind);
  def.tex.needsUpdate=true;
  var gone=st.broken;
  def.mesh.visible=!gone;
  if(def.overlay)def.overlay.visible=!gone&&st.stage>0;
  /* oficina/reparo ou queda concluída: painel volta exato ao lugar
     (a cedida dos 0,32s do craquelé não pode sobrar no vidro novo) */
  if(st.hold<=0){def.mesh.position.y=0;
    if(def.overlay&&def.overlayBaseY!==undefined)def.overlay.position.y=def.overlayBaseY;}
}
function glassPaneDef(car,kind){
  var panes=(car.mesh&&car.mesh.userData.panes)||[];
  for(var i=0;i<panes.length;i++)if(panes[i].kind===kind)return panes[i];
  return null;
}
/* som real de vidro (assets/glass.mp3: 3 takes de quebra, CC BY) */
var glassTakeIdx=0;
function glassSound(x,z,vol,rate,dur){
  var d=dist2d(x,z,P.x,P.z);if(d>75)return;
  glassTakeIdx=(glassTakeIdx+1)%3;
  playRealSlice('glass',vol/(1+d*0.10),rate||1,glassTakeIdx*1.5,dur||0.95,panFor(x,z),12000);
}
/* entrada do sistema: chamada pelo applyCarDamage (módulo 11) */
function glassDamage(car,side,amount,fromX,fromZ,hint){
  if(!car||amount<5.5||car.wrecked)return;
  if(dist2d(car.x,car.z,P.x,P.z)>130)return; /* longe: nem simula (só perto do player) */
  glassEnsure(car);
  var kinds=side==='front'?['shield']:side==='rear'?['rear']
    :side==='left'?['sideL']:side==='right'?['sideR']
    :['shield',Math.random()<0.5?'sideL':'sideR']; /* teto: para-brisa + um lateral */
  kinds.forEach(function(kind,ki){
    var def=glassPaneDef(car,kind);if(!def)return;
    var st=car.glass[kind];
    /* ponto do impacto -> (u,v) no painel */
    var u=0.5,v=hint==='punch'?0.55:hint==='bullet'?0.5+rand(-0.14,0.14):0.38;
    if(fromX!==undefined&&fromZ!==undefined){
      var dx=fromX-car.x,dz=fromZ-car.z;
      var sin=Math.sin(car.heading),cos=Math.cos(car.heading);
      var lx=dx*cos-dz*sin,lz=dx*sin+dz*cos;
      var c=def.corners;
      var px=(kind==='sideL'||kind==='sideR')?c[0][0]:clamp(lx,Math.min(c[0][0],c[1][0]),Math.max(c[0][0],c[1][0]));
      var pz=(kind==='sideL'||kind==='sideR')?clamp(lz,Math.min(c[0][2],c[1][2]),Math.max(c[0][2],c[1][2])):c[0][2];
      var e1x=c[1][0]-c[0][0],e1z=c[1][2]-c[0][2];
      var den=e1x*e1x+e1z*e1z;
      if(den>0.001)u=clamp(((px-c[0][0])*e1x+(pz-c[0][2])*e1z)/den,0.06,0.94);
    }
    var amt=ki===0?amount:amount*0.55;
    var ev=glassApplyHit(st,kind,amt,hint,u,v);
    if(!ev)return;
    glassRefreshPane(car,def);
    if(ev==='breakPending')glassSound(car.x,car.z,0.85,rand(0.94,1.06),1.15);
    else if(ev==='crackStrong'){
      glassSound(car.x,car.z,0.5,rand(1.15,1.35),0.55);
      /* temperado craquelado forte já pinga uns cubinhos antes de cair */
      if(kind!=='shield')shardSpawn(car,def,0.16);
    }
    else glassSound(car.x,car.z,0.32,rand(1.4,1.7),0.38);
  });
}
/* explosão/destroço: laterais e traseiro caem, para-brisa teia todo */
function glassShatterAll(car){
  if(!car)return;glassEnsure(car);
  ['sideL','sideR','rear'].forEach(function(kind){
    var def=glassPaneDef(car,kind),st=car.glass[kind];
    if(!def||st.broken)return;
    st.stage=3;st.integrity=0;st.hold=Math.min(st.hold||0.32,0.32);
    if(st.cracks.length===0)st.cracks.push({u:0.5,v:0.5,seed:3,strength:1.2});
    glassRefreshPane(car,def);
  });
  var sh=car.glass.shield;
  if(sh.stage<2){sh.stage=2;sh.cracks.push({u:0.5,v:0.45,seed:9,strength:1.25});
    var d0=glassPaneDef(car,'shield');if(d0)glassRefreshPane(car,d0);}
}
/* oficina/conserto: vidro volta exato, sem trinca nem buraco */
function glassRepair(car){
  if(!car)return;
  car.glass=glassNewState();
  if(car.glassMeshRef!==car.mesh){glassEnsure(car);return;}
  ((car.mesh&&car.mesh.userData.panes)||[]).forEach(function(def){glassRefreshPane(car,def);});
}

/* ============================================================
   ITEM 02 — ESTILHAÇO COM FÍSICA + SOM AO PISAR
   Pedacinhos de polígono caem de onde o vidro estava, quicam no
   chão, ficam espalhados ~50s e crocam (amostra real de cascalho
   filtrada: assets/glassstep.mp3) quando player/sócio/pedestre
   pisa ou um carro passa por cima. Pool fixo, só perto do player.
   ============================================================ */
var SHARDS={pool:[],mat:null,geo:null,crunchCd:0};
function shardInit(){
  if(SHARDS.geo)return;
  /* cubinho um pouco maior e mais brilhante: no gramado o estilhaço
     antigo sumia sob os tufos (achado da captura do diretor) */
  SHARDS.geo=new THREE.BoxGeometry(0.092,0.017,0.066);
  SHARDS.mat=new THREE.MeshStandardMaterial({color:0xd9f2ff,roughness:.08,metalness:.12,
    emissive:0x24333f,transparent:true,opacity:.9,envMapIntensity:1.7});
  var cap=PERF.weak?90:(PERF.mid?150:260);
  for(var i=0;i<cap;i++){
    var m=new THREE.Mesh(SHARDS.geo,SHARDS.mat);
    m.visible=false;m.castShadow=false;m.receiveShadow=true;
    m.renderOrder=3; /* por cima de poça/sombra de contato, sob respingo/chuva */
    scene.add(m);
    SHARDS.pool.push({mesh:m,active:false,rest:false,age:0,
      x:0,y:-10,z:0,vx:0,vy:0,vz:0,rx:0,ry:0,rz:0,vrx:0,vrz:0,gy:0,scale:1});
  }
}
/* onde o estilhaço repousa DE VERDADE: no asfalto/calçada encosta no
   chão; no gramado repousa SOBRE os tufos (a lâmina visual tem até
   ~0,6m — repousar no terreno enterrava o cubinho e ele sumia, achado
   da captura); na areia afunda um tiquinho; na água boia e some logo.
   Devolve também a elasticidade do quique por superfície. */
function shardSurface(x,z){
  var gy=groundHeight(x,z);
  if(typeof isWater==='function'&&isWater(x,z))return{y:Math.max(gy,0.02)+0.02,bounce:0.05,grass:false};
  if(inCity(x,z)){
    /* gramado da mansão e canteiros da praça ficam dentro do polígono
       da cidade, mas têm tufo igual ao campo: repousa sobre a grama */
    var lawn=(Math.abs(x-MANSION.x)<27&&Math.abs(z-MANSION.z)<25)||
             (x>-2&&x<32&&z>3&&z<31);
    if(lawn&&!onGridRoad(x,z))return{y:gy+0.17,bounce:0.13,grass:true};
    return{y:gy+0.026,bounce:0.38,grass:false};
  }
  if(distHighways(x,z)<3.4)return{y:gy+0.026,bounce:0.36,grass:false};
  if(inSandLand(x,z))return{y:gy+0.03,bounce:0.10,grass:false};
  return{y:gy+0.17,bounce:0.13,grass:true}; /* gramado/relva: sobre os tufos */
}
function shardMobileMode(){
  return (typeof SETTINGS!=='undefined'&&SETTINGS.deviceMode==='mobile')||
    ((typeof SETTINGS==='undefined'||SETTINGS.deviceMode==='auto')&&PERF.mobile);
}
function shardSpawn(car,def,scale){
  shardInit();
  /* mobile simplificado: menos cacos, vida curta, sem quique — mas
     assenta no chão de verdade e croca ao pisar (diretor 24/12) */
  var n=Math.max(3,Math.round((shardMobileMode()?(PERF.weak?9:14):(PERF.weak?16:(PERF.mid?26:44)))*(scale||1)));
  var c=def.corners;
  var carVelX=Math.sin(car.heading)*(car.speed||0),carVelZ=Math.cos(car.heading)*(car.speed||0);
  car.mesh.updateWorldMatrix(true,false);
  var spawned=0;
  for(var i=0;i<SHARDS.pool.length&&spawned<n;i++){
    var s=SHARDS.pool[i];
    if(s.active&&!s.rest)continue;
    if(s.active&&s.age<6)continue; /* não rouba estilhaço fresco do chão */
    var u=Math.random(),v=Math.random();
    var lx=lerp(lerp(c[0][0],c[1][0],u),lerp(c[3][0],c[2][0],u),v);
    var ly=lerp(lerp(c[0][1],c[1][1],u),lerp(c[3][1],c[2][1],u),v);
    var lz=lerp(lerp(c[0][2],c[1][2],u),lerp(c[3][2],c[2][2],u),v);
    var wp=new THREE.Vector3(lx,ly,lz).applyMatrix4(car.mesh.matrixWorld);
    var wn=def.normal?def.normal.clone().transformDirection(car.mesh.matrixWorld)
                     :new THREE.Vector3(Math.sin(car.heading),0,Math.cos(car.heading));
    s.active=true;s.rest=false;s.age=0;
    s.x=wp.x;s.y=wp.y;s.z=wp.z;
    s.vx=wn.x*rand(0.4,1.9)+carVelX*0.55+rand(-0.5,0.5);
    s.vz=wn.z*rand(0.4,1.9)+carVelZ*0.55+rand(-0.5,0.5);
    s.vy=rand(-0.4,0.9);
    s.rx=rand(0,6.28);s.ry=rand(0,6.28);s.rz=rand(0,6.28);
    s.vrx=rand(-9,9);s.vrz=rand(-9,9);
    s.scale=rand(0.7,1.9);
    var surf=shardSurface(s.x,s.z);
    s.grassOff=rand(-0.035,0.05); /* variação: uns mais fundos no tufo, outros no topo */
    s.gy=surf.y+(surf.grass?s.grassOff:0);
    s.bounce=surf.bounce;
    s.mesh.visible=true;
    s.mesh.scale.setScalar(s.scale);
    spawned++;
  }
}
function shardCrunch(x,z,vol){
  var d=dist2d(x,z,P.x,P.z);if(d>60)return;
  playRealSlice('glassstep',vol/(1+d*0.14),rand(0.92,1.18),rand(0,7.4),0.30,panFor(x,z),11000);
}
function updateShards(dt){
  if(!SHARDS.geo)return;
  SHARDS.crunchCd-=dt;
  var px=P.x,pz=P.z;
  for(var i=0;i<SHARDS.pool.length;i++){
    var s=SHARDS.pool[i];
    if(!s.active)continue;
    s.age+=dt;
    var far=dist2d(s.x,s.z,px,pz)>95;
    var life=shardMobileMode()?14:52;
    if(s.age>life||far&&s.rest){
      s.active=false;s.mesh.visible=false;continue;
    }
    if(!s.rest){
      s.vy-=17.5*dt;
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
      s.rx+=s.vrx*dt;s.rz+=s.vrz*dt;
      /* superfície onde ele ESTÁ caindo agora (não onde nasceu): em
         ladeira/borda de calçada o repouso acompanha o chão real */
      if(s.vy<0&&(shardMobileMode()||s.y<s.gy+0.55)){
        /* mobile recalcula a superfície todo frame: nunca atravessa
           piso/calçada/grama/asfalto, mesmo com FPS baixo */
        var surf2=shardSurface(s.x,s.z);
        s.gy=surf2.y+(surf2.grass?(s.grassOff||0):0);s.bounce=surf2.bounce;
      }
      if(s.y<=s.gy){
        s.y=s.gy;
        var impact=Math.abs(s.vy);
        if(impact>1.25&&!shardMobileMode()){ /* quique (PC): asfalto devolve, grama amortece */
          s.vy=impact*(s.bounce===undefined?0.34:s.bounce);
          var fr=s.bounce>0.25?0.62:0.38;
          s.vx*=fr;s.vz*=fr;s.vrx*=0.5;s.vrz*=0.5;
          if(Math.random()<0.34)shardCrunch(s.x,s.z,clamp(0.08+impact*0.035,0.1,0.3));
          if(s.vy<0.55){s.rest=true;s.vx=s.vy=s.vz=0;
            s.rx=Math.round(s.rx/Math.PI)*Math.PI+rand(-0.16,0.16);s.rz=rand(-0.16,0.16);}
        }else{
          s.rest=true;s.vx=s.vy=s.vz=0;
          s.rx=Math.round(s.rx/Math.PI)*Math.PI+rand(-0.16,0.16); /* deita no chão */
          s.rz=rand(-0.16,0.16);
        }
      }
      s.mesh.position.set(s.x,s.y,s.z);
      s.mesh.rotation.set(s.rx,s.ry,s.rz);
    }else if(s.age>life-5){ /* some encolhendo, sem pop */
      var k=Math.max(0.001,(life-s.age)/5);
      s.mesh.scale.setScalar(s.scale*k);
    }
  }
  /* pisar/dirigir por cima: crocância + pedacinhos pulando */
  if(SHARDS.crunchCd>0)return;
  var feet=[];
  if(!P.inCar&&P.started&&P.speed>0.7)
    feet.push({x:P.x,z:P.z,r:0.85,vol:clamp(0.42+P.speed*0.07,0.45,0.85)}); /* correndo croca mais */
  if(P.partner&&P.partner.visible&&!P.inCar){
    var pp=P.partner.position;
    if(dist2d(pp.x,pp.z,px,pz)<42)feet.push({x:pp.x,z:pp.z,r:0.8,vol:0.4});
  }
  for(var pi=0;pi<peds.length&&feet.length<9;pi++){
    var ped=peds[pi];
    if(ped.densityOff||ped.state==='down')continue;
    var mp=ped.mesh.position;
    if(dist2d(mp.x,mp.z,px,pz)<38&&ped.speed>0.4)feet.push({x:mp.x,z:mp.z,r:0.75,vol:0.34});
  }
  var wheelCars=[];
  cars.forEach(function(c){
    if(Math.abs(c.speed||0)>2.2&&dist2d(c.x,c.z,px,pz)<55)wheelCars.push(c);
  });
  if(!feet.length&&!wheelCars.length)return;
  for(var j=0;j<SHARDS.pool.length;j++){
    var sh=SHARDS.pool[j];
    if(!sh.active||!sh.rest)continue;
    var hitVol=0;
    for(var f=0;f<feet.length;f++){
      if(dist2d(sh.x,sh.z,feet[f].x,feet[f].z)<feet[f].r){hitVol=Math.max(hitVol,feet[f].vol);break;}
    }
    if(!hitVol)for(var w2=0;w2<wheelCars.length;w2++){
      var wc=wheelCars[w2];
      var dx=sh.x-wc.x,dz=sh.z-wc.z;
      var sin=Math.sin(wc.heading),cos=Math.cos(wc.heading);
      var lx2=dx*cos-dz*sin,lz2=dx*sin+dz*cos;
      if(Math.abs(lx2)<(wc.dims?wc.dims.wid/2:1)&&Math.abs(lz2)<(wc.dims?wc.dims.len/2:2.4)){
        hitVol=clamp(0.34+Math.abs(wc.speed)*0.022,0.38,0.8);break;
      }
    }
    if(hitVol){
      shardCrunch(sh.x,sh.z,hitVol);
      /* os pedacinhos debaixo do pé pulam e se espalham um pouco */
      var kicked=0;
      for(var k2=0;k2<SHARDS.pool.length&&kicked<5;k2++){
        var s3=SHARDS.pool[k2];
        if(s3.active&&s3.rest&&dist2d(s3.x,s3.z,sh.x,sh.z)<0.8){
          s3.rest=false;s3.age=Math.min(s3.age,40);
          s3.vy=rand(0.7,1.6);s3.vx=rand(-0.8,0.8);s3.vz=rand(-0.8,0.8);
          s3.vrx=rand(-7,7);s3.vrz=rand(-7,7);
          kicked++;
        }
      }
      SHARDS.crunchCd=0.30;
      break;
    }
  }
}
/* vidro temperado que segurou craquelado e agora cai (ITEM 01+02) */
function updateGlass(dt){
  for(var i=0;i<cars.length;i++){
    var car=cars[i];
    if(!car.glass)continue;
    var kinds=['sideL','sideR','rear'];
    for(var k=0;k<kinds.length;k++){
      var st=car.glass[kinds[k]];
      if(st.hold>0){
        st.hold-=dt;
        /* o painel craquelado CEDE um tiquinho antes de cair: o olho
           lê "vai cair" nos 0,32s em vez de sumir do nada */
        var sagDef=glassPaneDef(car,kinds[k]);
        if(sagDef&&st.hold>0){
          var sag=0.02*(1-clamp(st.hold/0.32,0,1));
          sagDef.mesh.position.y=-sag;
          if(sagDef.overlay&&sagDef.overlayBaseY!==undefined)
            sagDef.overlay.position.y=sagDef.overlayBaseY-sag;
        }
        if(st.hold<=0&&!st.broken){
          st.broken=true;
          glassEnsure(car);
          var def=glassPaneDef(car,kinds[k]);
          if(def){glassRefreshPane(car,def);shardSpawn(car,def);}
          glassSound(car.x,car.z,0.7,rand(0.9,1.05),1.1);
        }
      }
    }
  }
  updateShards(dt);
}

/* ============================================================
   ITEM 03 — REFLEXO DO ASFALTO MOLHADO
   Referências: threejsresources.com/guides/reflections (molhado =
   albedo 30–50% mais escuro, rugosidade baixa nas poças, UM plano
   de reflexão em meia resolução) e andersonmancini.dev/blog/
   wet-ground-without-ssr (reflexão planar distorcida pelas
   ondinhas, força pequena = neon borrado em faixa, não chrome).
   Implementação: câmera espelhada + projeção oblíqua (recorta o
   que está abaixo do plano) renderizada em RT meia-resolução só
   quando está molhado; o shader do asfalto mistura a reflexão
   com distorção do mapa e fresnel. Poças = discos mais lisos e
   reflexivos que o asfalto úmido, espalhados pelas ruas.
   ============================================================ */
var WET={level:0,rt:null,virtCam:null,texMatrix:null,uniforms:null,
  roadMeshes:null,puddles:null,puddleMat:null,planeY:0.14,frame:0,
  force:false,blobWet:-1};
/* caminho de FORÇAR o reflexo (sessão de teste/print vitrine do diretor):
   wetForceReflection(true) liga a reflexão planar mesmo em GPU de
   software/modo foto, num RT menor pra caber no render por processador.
   NÃO muda o padrão do jogo normal: sem chamar isto, continua valendo
   o detector (fraco/software sem reflexo, pra não travar). */
function wetForceReflection(on){
  WET.force=!!on;
  if(WET.force)wetInit();
  wetApplyMaterials();
  return WET.force;
}
function wetReflectEnabled(){
  if(SETTINGS.wetReflect===false)return false;
  if(WET.force)return true;
  if(PERF.mobile){
    /* efeito caro pelo degrau: leve/mediano- sem reflexo planar;
       mediano só se o aparelho não for fraco; alta/ultra ligam */
    if(mobileStepIdx>=3)return HW.gpuClass!=='software';
    if(mobileStepIdx===2)return !PERF.weak&&HW.gpuClass!=='software';
    return false;
  }
  return !PERF.weak&&!PHOTO_MODE&&HW.gpuClass!=='software'&&qIndex>=1;
}
function wetInjectShader(mat,strength){
  /* compõe com shader já injetado (parallax do item 08 no asfalto):
     sobrescrever apagaria o outro sistema sem erro nenhum no console */
  var prevCompile=mat.onBeforeCompile,prevKey=mat.customProgramCacheKey;
  mat.onBeforeCompile=function(shader){
    if(prevCompile)prevCompile.call(mat,shader);
    shader.uniforms.tWetReflect=WET.uniforms.tWetReflect;
    shader.uniforms.uWetTexMatrix=WET.uniforms.uWetTexMatrix;
    shader.uniforms.uWetStrength={value:0};
    shader.uniforms.uWetBase={value:strength};
    mat.userData.wetShader=shader;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vWetWorldPos;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 wetWP=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwetWP=instanceMatrix*wetWP;\n#endif\nvWetWorldPos=(modelMatrix*wetWP).xyz;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',
        '#include <common>\nvarying vec3 vWetWorldPos;\nuniform sampler2D tWetReflect;\n'+
        'uniform mat4 uWetTexMatrix;\nuniform float uWetStrength;\nuniform float uWetBase;')
      .replace('#include <opaque_fragment>',
        '{\n'+
        ' vec4 wetProj=uWetTexMatrix*vec4(vWetWorldPos,1.0);\n'+
        ' if(uWetStrength>0.003&&wetProj.w>0.0){\n'+
        '  vec2 wetUv=wetProj.xy/wetProj.w;\n'+
        /* ondinhas: distorce com o próprio grão do asfalto, mais na
           vertical da tela = faixa alongada de neon/farol/sirene */
        '  float wetNoise=texture2D(map,vMapUv*2.7).g;\n'+
        '  float wetNoise2=texture2D(map,vMapUv*9.1+0.37).r;\n'+
        '  wetUv+=vec2((wetNoise-0.5)*0.016,(wetNoise2-0.5)*0.075)*uWetStrength;\n'+
        '  if(wetUv.x>0.001&&wetUv.x<0.999&&wetUv.y>0.001&&wetUv.y<0.999){\n'+
        /* faixa alongada de neon/farol/sirene: 3 amostras na vertical da
           tela borram o reflexo pra baixo, igual asfalto molhado de verdade
           (não é espelho de chrome) */
        '   vec3 wetRefl=texture2D(tWetReflect,wetUv).rgb*0.5\n'+
        '     +texture2D(tWetReflect,wetUv+vec2(0.0,0.018*uWetStrength)).rgb*0.3\n'+
        '     +texture2D(tWetReflect,wetUv+vec2(0.0,0.045*uWetStrength)).rgb*0.2;\n'+
        '   vec3 wetView=normalize(vViewPosition);\n'+
        '   float wetFres=0.30+0.70*pow(1.0-max(dot(normal,wetView),0.0),2.0);\n'+
        /* mancha úmida irregular: nem todo o asfalto espelha igual */
        '   float wetMask=smoothstep(0.30,0.85,wetNoise*0.65+wetNoise2*0.35);\n'+
        '   outgoingLight=mix(outgoingLight,wetRefl,clamp(uWetStrength*uWetBase*wetFres*(0.35+0.65*wetMask),0.0,0.85));\n'+
        '  }\n'+
        ' }\n'+
        '}\n'+
        '#include <opaque_fragment>');
  };
  /* força recompilar com o programa novo, sem perder a chave anterior */
  mat.customProgramCacheKey=function(){
    var base=(prevKey&&prevKey!==THREE.Material.prototype.customProgramCacheKey)
      ?prevKey.call(mat):mat.type;
    return base+'|wet'+strength;
  };
  mat.needsUpdate=true;
}
function wetInit(){
  if(WET.rt)return;
  /* forçado em GPU de software (print): RT menor, faixa continua legível */
  var small=PERF.mid||(WET.force&&HW.gpuClass==='software');
  var w=small?640:1024,h=small?360:576;
  WET.rt=new THREE.WebGLRenderTarget(w,h,{samples:0});
  WET.virtCam=new THREE.PerspectiveCamera();
  WET.texMatrix=new THREE.Matrix4();
  WET.uniforms={
    tWetReflect:{value:WET.rt.texture},
    uWetTexMatrix:{value:WET.texMatrix}
  };
  wetInjectShader(matAsphalt,0.62);
  wetInjectShader(matRoadRibbon,0.62);
  /* poças: discos elípticos nas ruas, mais lisos/reflexivos */
  WET.puddleMat=new THREE.MeshStandardMaterial({map:asphaltTex,color:0x4a5a74,roughness:.05,metalness:.05,
    envMapIntensity:2.4,transparent:true,opacity:0,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  wetInjectShader(WET.puddleMat,1.0);
  var n=PERF.weak?36:96;
  var geo=new THREE.CircleGeometry(1,22);geo.rotateX(-Math.PI/2);
  var inst=new THREE.InstancedMesh(geo,WET.puddleMat,n);
  var dummy=new THREE.Object3D();var placed=0;
  var segs=(typeof ROAD_SEGMENTS!=='undefined'&&ROAD_SEGMENTS)?ROAD_SEGMENTS:[];
  for(var i=0;i<n*3&&placed<n;i++){
    var sg=segs[Math.floor(hash2(i*3.1,7.7)*segs.length)];
    if(!sg)break;
    var t=hash2(i*1.7,3.3);
    var x=lerp(sg.x1,sg.x2,t),z=lerp(sg.z1,sg.z2,t);
    var dx=sg.x2-sg.x1,dz=sg.z2-sg.z1,dl=Math.max(1,Math.hypot(dx,dz));
    var off=(hash2(i*2.3,9.1)-0.5)*7;
    x+=(-dz/dl)*off;z+=(dx/dl)*off;
    if(Math.abs(x-MANSION.x)<MANSION.hw+4&&Math.abs(z-MANSION.z)<MANSION.hd+4)continue;
    if(typeof isWater==='function'&&isWater(x,z))continue;
    dummy.position.set(x,groundHeight(x,z)+0.035,z);
    dummy.rotation.set(0,hash2(i,5.5)*Math.PI,0);
    dummy.scale.set(rand(1.3,3.6),1,rand(0.9,2.2));
    dummy.updateMatrix();
    inst.setMatrixAt(placed++,dummy.matrix);
  }
  inst.count=placed;
  inst.instanceMatrix.needsUpdate=true;
  inst.renderOrder=1;inst.receiveShadow=true;
  inst.visible=false;
  scene.add(inst);
  WET.puddles=inst;
  /* malhas de rua somem durante o render espelhado (sem auto-oclusão) */
  WET.roadMeshes=[];
  scene.traverse(function(o){
    if(o.isMesh&&(o.material===matAsphalt||o.material===matRoadRibbon))WET.roadMeshes.push(o);
  });
}
var _wetPlane=new THREE.Plane(),_wetNormal=new THREE.Vector3(0,1,0),
    _wetPoint=new THREE.Vector3(),_wetView=new THREE.Vector3(),
    _wetLook=new THREE.Vector3(),_wetTarget=new THREE.Vector3(),
    _wetClip=new THREE.Vector4(),_wetQ=new THREE.Vector4();
/* nuvem volumetrica em meia resolucao: renderiza so a camada num RT
   metade do buffer de desenho e o ceu compoe a textura (GTX 970) */
var _cloudSize=null;
function renderCloudHalf(){
  if(typeof cloudScene==='undefined'||!skyMat.uniforms.uCloudVol)return;
  if(skyMat.uniforms.uCloudVol.value<=0.01){
    if(skyMat.uniforms.uCloudHalf)skyMat.uniforms.uCloudHalf.value=0;
    return;
  }
  if(!_cloudSize)_cloudSize=new THREE.Vector2();
  renderer.getDrawingBufferSize(_cloudSize);
  var hw=Math.max(2,Math.floor(_cloudSize.x/2)),hh=Math.max(2,Math.floor(_cloudSize.y/2));
  if(!cloudRT){
    cloudRT=new THREE.WebGLRenderTarget(hw,hh,{type:THREE.HalfFloatType,
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
  }else if(cloudRT.width!==hw||cloudRT.height!==hh)cloudRT.setSize(hw,hh);
  skyMat.uniforms.uResolution.value.set(_cloudSize.x,_cloudSize.y);
  skyMat.uniforms.uCloudTex.value=cloudRT.texture;
  if(skyMat.uniforms.uCamPos)skyMat.uniforms.uCamPos.value.copy(camera.position);
  cloudDome.position.copy(camera.position);
  var prevRT=renderer.getRenderTarget();
  var prevShadow=renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate=false;
  renderer.setRenderTarget(cloudRT);
  renderer.render(cloudScene,camera);
  renderer.setRenderTarget(prevRT);
  renderer.shadowMap.autoUpdate=prevShadow;
  skyMat.uniforms.uCloudHalf.value=1;
}
function weatherBeforeRender(){
  renderCloudHalf();
  if(WET.level<0.04||!wetReflectEnabled()||!P.started||CUT.active||SAD.active)return;
  wetInit();
  /* meia resolução já é o RT; em aparelho médio, um quadro sim outro não */
  WET.frame++;
  if(PERF.mid&&WET.frame%2)return;
  WET.planeY=groundHeight(P.x,P.z)+0.16;
  _wetPoint.set(P.x,WET.planeY,P.z);
  _wetPlane.setFromNormalAndCoplanarPoint(_wetNormal,_wetPoint);
  var vc=WET.virtCam;
  /* câmera espelhada no plano da rua (matemática clássica de Reflector) */
  _wetView.subVectors(_wetPoint,camera.position);
  if(_wetView.dot(_wetNormal)>0)return; /* câmera abaixo do plano: sem reflexo */
  _wetView.reflect(_wetNormal).negate();
  vc.position.copy(_wetPoint).add(_wetView);
  camera.getWorldDirection(_wetLook);
  _wetTarget.copy(camera.position).add(_wetLook);
  _wetTarget.sub(_wetPoint).reflect(_wetNormal).add(_wetPoint);
  vc.up.set(0,1,0).reflect(_wetNormal);
  vc.lookAt(_wetTarget);
  vc.far=camera.far;vc.near=camera.near;vc.fov=camera.fov;vc.aspect=camera.aspect;
  vc.updateMatrixWorld();vc.updateProjectionMatrix();
  /* matriz projetiva da textura */
  WET.texMatrix.set(0.5,0,0,0.5, 0,0.5,0,0.5, 0,0,0.5,0.5, 0,0,0,1);
  WET.texMatrix.multiply(vc.projectionMatrix);
  WET.texMatrix.multiply(vc.matrixWorldInverse);
  /* projeção oblíqua: recorta tudo abaixo do plano da rua */
  _wetPlane.applyMatrix4(vc.matrixWorldInverse);
  _wetClip.set(_wetPlane.normal.x,_wetPlane.normal.y,_wetPlane.normal.z,_wetPlane.constant);
  var pm=vc.projectionMatrix;
  _wetQ.x=(Math.sign(_wetClip.x)+pm.elements[8])/pm.elements[0];
  _wetQ.y=(Math.sign(_wetClip.y)+pm.elements[9])/pm.elements[5];
  _wetQ.z=-1;
  _wetQ.w=(1+pm.elements[10])/pm.elements[14];
  _wetClip.multiplyScalar(2/_wetClip.dot(_wetQ));
  pm.elements[2]=_wetClip.x;
  pm.elements[6]=_wetClip.y;
  pm.elements[10]=_wetClip.z+1;
  pm.elements[14]=_wetClip.w;
  /* render espelhado sem rua/poça/chuva/neblina */
  var hidden=[];
  WET.roadMeshes.forEach(function(m){if(m.visible){m.visible=false;hidden.push(m);}});
  if(WET.puddles&&WET.puddles.visible){WET.puddles.visible=false;hidden.push(WET.puddles);}
  if(RAIN.points&&RAIN.points.visible){RAIN.points.visible=false;hidden.push(RAIN.points);}
  if(FOGV.group&&FOGV.group.visible){FOGV.group.visible=false;hidden.push(FOGV.group);}
  var prevRT=renderer.getRenderTarget();
  var prevShadow=renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate=false;
  renderer.setRenderTarget(WET.rt);
  renderer.render(scene,vc);
  renderer.setRenderTarget(prevRT);
  renderer.shadowMap.autoUpdate=prevShadow;
  hidden.forEach(function(m){m.visible=true;});
}
function wetApplyMaterials(){
  var w=WET.level;
  [matAsphalt,matRoadRibbon].forEach(function(m){
    var s=1-0.42*w; /* albedo 42% mais escuro quando encharcado */
    m.color.setRGB(s,s*1.01,s*1.06);
    m.roughness=lerp(0.66,0.20,w);
    m.envMapIntensity=lerp(0.65,1.55,w);
    if(m.userData.wetShader)
      m.userData.wetShader.uniforms.uWetStrength.value=wetReflectEnabled()?w:0;
  });
  if(WET.puddles){
    /* poça seca por último e some encolhendo na opacidade (curva
       íngreme no fim): rua úmida sem poça é o estágio final da secagem */
    WET.puddles.visible=w>0.07;
    WET.puddleMat.opacity=Math.pow(w,1.35)*0.9;
    if(WET.puddleMat.userData.wetShader)
      WET.puddleMat.userData.wetShader.uniforms.uWetStrength.value=wetReflectEnabled()?Math.min(1,w*1.3):0;
  }
  /* sombra de contato reforça conforme molha (contraste no asfalto
     escuro) — só quando o nível muda de verdade, sem custo por frame */
  if(Math.abs(w-WET.blobWet)>0.04){
    WET.blobWet=w;
    if(typeof refreshContactShadows==='function')refreshContactShadows();
  }
}

/* ============================================================
   ITEM 06 — CICLO DE CLIMA (limpo → nublado → chuva →
   tempestade → abrindo) integrado ao ITEM 04/05.
   A frente do tempo evolui sozinha em minutos reais compatíveis
   com o dia de 10 minutos: nuvem fecha antes da chuva, o vento
   sobe com a tempestade e, quando abre, o chão continua molhado
   e a neblina fica um tempo. Céu, luz, nuvens, vento da chuva,
   relâmpago e neblina leem o MESMO estado suavizado (WEATHER),
   sem salto de brilho nem troca seca de episódio.
   ESC: Clima Automático ou fase fixa; o botão antigo de Chuva
   continua coerente — Ligada força precipitação, Desligada segura
   a chuva mas deixa nuvem/vento do ciclo passarem.
   ============================================================ */
var WEATHER_PHASES=['clear','cloudy','rain','storm','clearing'];
var WEATHER_LABELS={clear:'LIMPO',cloudy:'NUBLADO',rain:'CHUVA',storm:'TEMPESTADE',clearing:'ABRINDO'};
function weatherPhaseTargets(phase){
  if(phase==='cloudy')return{cloud:0.58,wind:0.42,storm:0.12,rain:0,moisture:0.10};
  if(phase==='rain')return{cloud:0.82,wind:0.62,storm:0.45,rain:0.68,moisture:0.42};
  if(phase==='storm')return{cloud:1,wind:1,storm:1,rain:1,moisture:0.62};
  if(phase==='clearing')return{cloud:0.34,wind:0.38,storm:0.08,rain:0,moisture:0.48};
  return{cloud:0.08,wind:0.22,storm:0,rain:0,moisture:0.03}; /* clear */
}
function weatherPhaseDuration(phase){
  if(phase==='cloudy')return rand(42,78);
  if(phase==='rain')return rand(75,145);
  if(phase==='storm')return rand(38,78);
  if(phase==='clearing')return rand(48,92);
  return rand(65,125); /* clear: praia respira antes de fechar de novo */
}
function weatherNextPhase(phase){
  var i=WEATHER_PHASES.indexOf(phase);
  return WEATHER_PHASES[(i<0?0:i+1)%WEATHER_PHASES.length];
}
var WEATHER={phase:'clear',timer:rand(65,110),cloud:0.08,wind:0.22,storm:0,
  rainTarget:0,moisture:0.03,gust:0.22,angle:0.35,windX:2.1,windZ:0.7};
function weatherSetPhase(phase){
  if(WEATHER_PHASES.indexOf(phase)<0)phase='clear';
  WEATHER.phase=phase;
  WEATHER.timer=weatherPhaseDuration(phase);
  /* espelho legado do ITEM 04: quem lê RAIN.phase continua coerente */
  RAIN.phase=(phase==='rain'||phase==='storm')?'rain':(phase==='clearing'?'taper':'dry');
  RAIN.timer=WEATHER.timer;
  return phase;
}
function weatherStep(dt,active,time){
  var mode=(typeof SETTINGS!=='undefined'&&SETTINGS.weather)||'auto';
  if(active&&mode!=='auto'&&WEATHER.phase!==mode)weatherSetPhase(mode);
  if(active&&mode==='auto'){
    WEATHER.timer-=dt;
    if(WEATHER.timer<=0)weatherSetPhase(weatherNextPhase(WEATHER.phase));
  }
  var tg=active?weatherPhaseTargets(WEATHER.phase):weatherPhaseTargets('clear');
  function approach(cur,target,tau){return lerp(cur,target,1-Math.exp(-dt/Math.max(0.001,tau)));}
  WEATHER.cloud=approach(WEATHER.cloud,tg.cloud,18);
  WEATHER.wind=approach(WEATHER.wind,tg.wind,10);
  WEATHER.storm=approach(WEATHER.storm,tg.storm,12);
  WEATHER.moisture=approach(WEATHER.moisture,tg.moisture,22);
  WEATHER.rainTarget=active?tg.rain:0;
  var tt=(typeof time==='number'&&isFinite(time))?time:0;
  /* rajada: vento médio da fase + respiração lenta, sem tremer a cena */
  WEATHER.gust=clamp(WEATHER.wind*(0.76+0.16*Math.sin(tt*0.37)+0.10*Math.sin(tt*1.13+1.7))
    +Math.pow(Math.max(0,Math.sin(tt*0.11)+Math.sin(tt*0.043+2.0)-1.25),2)*0.85,0,1.25);
  /* rajada ocasional: de vez em quando o vento bate, verga copa/grama e acalma */
  WEATHER.angle+=dt*(0.008+WEATHER.wind*0.018);
  WEATHER.windX=Math.cos(WEATHER.angle)*(1.1+7.2*WEATHER.gust);
  WEATHER.windZ=Math.sin(WEATHER.angle)*(0.55+4.6*WEATHER.gust);
  return WEATHER;
}
var _weatherGrey=null;
function weatherApplyClouds(){
  if(typeof cloudClusters==='undefined'||!cloudClusters.length)return;
  if(!_weatherGrey)_weatherGrey=new THREE.Color(0x596273);
  var cloud=WEATHER.cloud;
  var visibleFrac=quality().clouds*(0.38+0.62*cloud);
  var dayK=0.35+0.65*(DAY.day+DAY.sunset);
  cloudClusters.forEach(function(cl,i){
    cl.group.visible=(i/cloudClusters.length)<visibleFrac;
    if(!cl.group.visible)return;
    cl.group.position.y=cl.baseY+Math.sin(elapsed*0.11+cl.phase)*2.2-cloud*11; /* teto baixa quando a frente fecha */
    cl.group.children.forEach(function(sp){
      if(sp.userData.baseTint===undefined)sp.userData.baseTint=sp.material.color.getHex();
      if(sp.userData.baseOp===undefined)sp.userData.baseOp=sp.material.opacity/Math.max(0.2,dayK);
      if(sp.userData.baseScaleX===undefined){
        sp.userData.baseScaleX=sp.scale.x;sp.userData.baseScaleY=sp.scale.y;
      }
      mix3(sp.material.color,0xffffff,sp.userData.baseTint,0x2a3060);
      sp.material.color.lerp(_weatherGrey,cloud*0.58);
      sp.material.opacity=sp.userData.baseOp*dayK*(0.48+0.88*cloud);
      sp.scale.set(sp.userData.baseScaleX*(1+cloud*0.30),
        sp.userData.baseScaleY*(1+cloud*0.14),1);
    });
  });
}

/* ============================================================
   ITEM 04 — CHUVA / POÇA / RESPINGO / TROVÃO
   Referência: volume de chuva ancorado na câmera, densidade por
   draw range sem realocar buffer; relâmpago em luz própria com
   trovão atrasado pela distância. Quem manda no episódio agora é
   o ciclo do ITEM 06 acima; opção no ESC: Chuva Auto/Ligada/
   Desligada pro diretor testar/forçar na hora.
   Som: assets/rain.mp3 (gravação real, loop sem emenda) abafado
   dentro do carro; trovão assets/thunder.mp3 (real).
   ============================================================ */
var _stormFogColor=null;
var RAIN={intensity:0,target:0,phase:'dry',timer:rand(140,280),windX:2.2,windZ:0.8,
  points:null,pos:null,vel:null,count:0,splash:null,splashData:[],splashAcc:0,
  flashLight:null,flashT:0,flashPattern:[],nextBolt:rand(6,16),thunderQueue:[],
  audioNode:null,audioGain:null,audioFilter:null};
function rainInit(){
  if(!_stormFogColor)_stormFogColor=new THREE.Color(0x5d6672);
  if(RAIN.points)return;
  RAIN.count=(PERF.weak||qIndex<=1)?650:(PERF.mid?1300:2600);
  var n=RAIN.count;
  RAIN.pos=new Float32Array(n*2*3);
  RAIN.vel=new Float32Array(n);
  for(var i=0;i<n;i++){
    var x=rand(-26,26),y=rand(0,26),z=rand(-26,26);
    RAIN.pos[i*6]=x;RAIN.pos[i*6+1]=y;RAIN.pos[i*6+2]=z;
    RAIN.pos[i*6+3]=x;RAIN.pos[i*6+4]=y+0.55;RAIN.pos[i*6+5]=z;
    RAIN.vel[i]=rand(19,27);
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(RAIN.pos,3));
  RAIN.points=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({
    color:0xbdd2e6,transparent:true,opacity:0,depthWrite:false}));
  RAIN.points.frustumCulled=false;
  RAIN.points.renderOrder=6;
  RAIN.points.visible=false;
  scene.add(RAIN.points);
  /* respingos: anéis instanciados onde o pingo bate */
  var sn=PERF.weak?80:220;
  var sgeo=new THREE.RingGeometry(0.72,1,14);sgeo.rotateX(-Math.PI/2);
  RAIN.splash=new THREE.InstancedMesh(sgeo,new THREE.MeshBasicMaterial({
    color:0xd6e6f2,transparent:true,opacity:0.55,depthWrite:false,
    blending:THREE.AdditiveBlending}),sn);
  RAIN.splash.frustumCulled=false;RAIN.splash.renderOrder=5;
  RAIN.splash.visible=false;
  var dummy=new THREE.Object3D();dummy.scale.setScalar(0.0001);dummy.updateMatrix();
  for(var j=0;j<sn;j++){
    RAIN.splash.setMatrixAt(j,dummy.matrix);
    RAIN.splashData.push({age:9,x:0,y:-10,z:0});
  }
  RAIN.splash.instanceMatrix.needsUpdate=true;
  scene.add(RAIN.splash);
  RAIN.flashLight=new THREE.DirectionalLight(0xcfe0ff,0);
  RAIN.flashLight.position.set(120,180,-80);
  scene.add(RAIN.flashLight);scene.add(RAIN.flashLight.target);
}
function rainAudioUpdate(dt){
  if(!AC||!sampleBufs.rain)return;
  if(!RAIN.audioNode&&RAIN.intensity>0.02){
    try{
      var src=AC.createBufferSource();src.buffer=sampleBufs.rain;src.loop=true;
      src.loopStart=0.07;src.loopEnd=Math.max(1,sampleBufs.rain.duration-0.07);
      RAIN.audioFilter=AC.createBiquadFilter();RAIN.audioFilter.type='lowpass';
      RAIN.audioFilter.frequency.value=14000;RAIN.audioFilter.Q.value=0.4;
      RAIN.audioGain=AC.createGain();RAIN.audioGain.gain.value=0;
      src.connect(RAIN.audioFilter);RAIN.audioFilter.connect(RAIN.audioGain);
      RAIN.audioGain.connect(bgOut());
      src.start();
      RAIN.audioNode=src;
    }catch(e){RAIN.audioNode=null;}
  }
  if(RAIN.audioGain){
    var inside=P.inCar||(Math.abs(P.x-MANSION.x)<MANSION.hw&&Math.abs(P.z-MANSION.z)<MANSION.hd);
    var target=P.started?RAIN.intensity*(inside?0.30:0.52):0;
    var g=RAIN.audioGain.gain;
    g.value=lerp(g.value,target,1-Math.pow(0.12,dt));
    RAIN.audioFilter.frequency.value=lerp(RAIN.audioFilter.frequency.value,
      inside?900:14000,1-Math.pow(0.05,dt));
  }
}
function rainStrikeBolt(){
  if(!RAIN.flashLight)rainInit(); /* player dentro de casa: luz do raio ainda não nasceu */
  /* raio a 0,4–3,2 km: flashes múltiplos agora, trovão depois
     (atraso = distância/velocidade do som, comprimido pro jogo) */
  var dist=rand(400,3200);
  var ang=rand(0,Math.PI*2);
  RAIN.flashLight.position.set(P.x+Math.cos(ang)*220,190,P.z+Math.sin(ang)*220);
  RAIN.flashLight.target.position.set(P.x,0,P.z);
  var near=1-clamp(dist/3400,0,1);
  RAIN.flashPattern=[0.9,0.15,0.65,0.1,0.4].map(function(v){return v*(0.35+near*0.85);});
  RAIN.flashT=0;
  RAIN.thunderQueue.push({delay:(typeof scThunderDelay==='function')?scThunderDelay(dist):dist/343*0.55,vol:0.25+near*0.75,rate:rand(0.85,1.05),dist:dist,ang:ang}); /* item 71: atraso/direção pela distância */
}
/* regra da nuvem volumetrica: PC ALTO/ULTRA raymarch cheio, MEDIO
   passos reduzidos, BAIXO/mobile ceu simplificado (vol=0) */
function cloudVolForMode(det,pcMode,isMobile){
  if(!pcMode||det==='baixo')return{vol:0,steps:0};
  if(det==='ultra')return{vol:1,steps:isMobile?16:22};
  if(det==='alto')return{vol:1,steps:isMobile?13:17};
  if(det==='medio')return{vol:0.75,steps:10};
  return{vol:0.92,steps:15}; /* AUTO no PC = ALTO otimizado GTX 970 */
}
function updateRain(dt){
  /* ITEM 06 manda na frente do tempo; ITEM 04 executa a precipitação.
     Chuva Ligada/Desligada (ESC antigo) só força/segura a água — nuvem,
     vento e luz continuam vindo do ciclo, sem contradição visual. */
  var mode=SETTINGS.rain||'auto';
  var weatherActive=!PHOTO_MODE&&P.started&&!CUT.active&&!SAD.active;
  weatherStep(dt,weatherActive,elapsed);
  if(!weatherActive)RAIN.target=0;
  else if(mode==='off')RAIN.target=0;
  else if(mode==='on')RAIN.target=Math.max(0.85,WEATHER.rainTarget);
  else RAIN.target=WEATHER.rainTarget;
  var rate=RAIN.target>RAIN.intensity?dt/(WEATHER.phase==='storm'?8:14):dt/7;
  RAIN.intensity=clamp(RAIN.intensity+clamp(RAIN.target-RAIN.intensity,-rate,rate),0,1);
  /* molha rápido, seca devagar (ITEM 03 lê WET.level) */
  if(RAIN.intensity>0.04)WET.level=clamp(WET.level+RAIN.intensity*dt/16,0,1);
  else WET.level=clamp(WET.level-dt/175,0,1);
  if(WET.level>0.02||RAIN.intensity>0.02)wetInit();
  wetApplyMaterials();
  /* céu/luz fechando com a frente (depois do ciclo do dia, módulo 11):
     nublado já apaga o sol um pouco; tempestade fecha de verdade.
     Chuva forçada no ESC também fecha o céu, mesmo em fase limpa. */
  var storm=clamp(Math.max(WEATHER.cloud*0.62,WEATHER.storm*0.92,RAIN.intensity*0.92),0,1);
  if(skyMat.uniforms&&skyMat.uniforms.uStorm)skyMat.uniforms.uStorm.value=storm*0.92;
  /* nuvem volumétrica (diretor 24/12): MODO PC + ALTO/ULTRA liga o
     raymarch; MÉDIO reduz passos; BAIXO e MODO MOBILE ficam no céu
     simplificado bonito. Forçar PC no celular liga por conta e risco
     (passos contidos pra não matar o aparelho). Cobertura e vento
     seguem o ciclo de clima — o mesmo vento das árvores. */
  if(skyMat.uniforms&&skyMat.uniforms.uCloudAmt){
    var det=(typeof SETTINGS!=='undefined'&&SETTINGS.detail)||'auto';
    var forcedPc=typeof SETTINGS!=='undefined'&&SETTINGS.deviceMode==='pc';
    var pcMode=forcedPc||
      ((typeof SETTINGS==='undefined'||SETTINGS.deviceMode==='auto')&&!PERF.mobile);
    skyMat.uniforms.uCloudAmt.value=det==='baixo'?0:
      (det==='medio'?0.45:((det==='alto'||det==='ultra')?1:(pcMode?0.9:0.35)));
    skyMat.uniforms.uCover.value=clamp(0.22+WEATHER.cloud*0.85,0.15,1);
    var cv=cloudVolForMode(det,pcMode,PERF.mobile),vol=cv.vol,steps=cv.steps;
    if(skyMat.uniforms.uCloudVol)skyMat.uniforms.uCloudVol.value=vol;
    if(skyMat.uniforms.uCloudSteps)skyMat.uniforms.uCloudSteps.value=steps;
    if(skyMat.uniforms.uWind)skyMat.uniforms.uWind.value.set(WEATHER.windX,WEATHER.windZ);
    if(skyMat.uniforms.uCamPos&&typeof camera!=='undefined')
      skyMat.uniforms.uCamPos.value.copy(camera.position);
  }
  sunLight.intensity*=1-clamp(WEATHER.cloud*0.38+WEATHER.storm*0.38+RAIN.intensity*0.18,0,0.74);
  hemiLight.intensity*=1-clamp(WEATHER.cloud*0.18+WEATHER.storm*0.22+RAIN.intensity*0.08,0,0.42);
  if(scene.fog&&storm>0.01){
    if(!_stormFogColor)_stormFogColor=new THREE.Color(0x5d6672);
    scene.fog.color.lerp(_stormFogColor,storm*0.55);
    scene.fog.far*=1-clamp(WEATHER.cloud*0.16+WEATHER.storm*0.24+RAIN.intensity*0.08,0,0.42);
    scene.fog.near=Math.min(scene.fog.near,scene.fog.far*0.10);
  }
  weatherApplyClouds();
  rainAudioUpdate(dt);
  var indoors=Math.abs(P.x-MANSION.x)<MANSION.hw&&Math.abs(P.z-MANSION.z)<MANSION.hd&&!P.inCar;
  if(RAIN.intensity<0.015||indoors){ /* dentro da mansão: sem pingo atravessando o teto */
    if(RAIN.points)RAIN.points.visible=false;
    if(RAIN.splash)RAIN.splash.visible=false;
  }else{
    rainInit();
    var cp=camera.position;
    RAIN.windX=WEATHER.windX; /* mesmo vento que balança copa/grama (itens 09/10) */
    RAIN.windZ=WEATHER.windZ;
    var n=RAIN.count,pos=RAIN.pos;
    /* inclinação do pingo segue a rajada do ciclo: tempestade deita a chuva */
    var slantK=0.016+WEATHER.gust*0.014;
    var slantX=RAIN.windX*slantK,slantZ=RAIN.windZ*slantK;
    for(var i=0;i<n;i++){
      var y=pos[i*6+1]-RAIN.vel[i]*dt;
      var x=pos[i*6]+RAIN.windX*dt;
      var z=pos[i*6+2]+RAIN.windZ*dt;
      /* volume ancorado na câmera: recicla nas bordas */
      if(y<cp.y-14)y+=26;
      if(x>cp.x+26)x-=52;else if(x<cp.x-26)x+=52;
      if(z>cp.z+26)z-=52;else if(z<cp.z-26)z+=52;
      pos[i*6]=x;pos[i*6+1]=y;pos[i*6+2]=z;
      pos[i*6+3]=x-slantX*RAIN.vel[i]*0.55;
      pos[i*6+4]=y+0.55;
      pos[i*6+5]=z-slantZ*RAIN.vel[i]*0.55;
    }
    RAIN.points.geometry.attributes.position.needsUpdate=true;
    /* EXPERIMENTAL chuva/respingos: máximo enche a tela de pingo,
       reduzido/sem respingo alivia CPU/GPU (toggle no ESC) */
    var fxMode=SETTINGS.rainFx||'auto';
    var fxDraw=fxMode==='max'?Math.min(1,RAIN.intensity*1.7)
      :fxMode==='low'?RAIN.intensity*0.45:fxMode==='off'?RAIN.intensity*0.3:RAIN.intensity;
    if(fxMode==='auto'&&PERF.mobile&&mobileStepIdx<=1)fxDraw*=0.55; /* chuva leve no degrau baixo */
    RAIN.points.geometry.setDrawRange(0,Math.floor(n*fxDraw)*2);
    /* pingo aparece mais contra céu claro e no feixe da noite neon */
    RAIN.points.material.opacity=(0.13+RAIN.intensity*0.36)*(0.75+0.25*(DAY.day+DAY.night));
    RAIN.points.visible=true;
    /* respingos/aneizinhos no chão e nas poças */
    RAIN.splash.visible=fxMode!=='off';
    RAIN.splashAcc+=dt*RAIN.intensity*(PERF.weak?70:190)*
      (fxMode==='max'?2.3:fxMode==='low'?0.4:fxMode==='off'?0:1);
    var dummy=new THREE.Object3D();
    for(var j=0;j<RAIN.splashData.length;j++){
      var sd=RAIN.splashData[j];
      sd.age+=dt;
      if(sd.age>0.55&&RAIN.splashAcc>=1){
        RAIN.splashAcc-=1;
        var a=rand(0,Math.PI*2),r=Math.sqrt(Math.random())*24;
        sd.x=P.x+Math.cos(a)*r;sd.z=P.z+Math.sin(a)*r;
        sd.y=groundHeight(sd.x,sd.z)+0.05;
        sd.age=0;
      }
      var k=clamp(sd.age/0.55,0,1);
      var sc=sd.age>0.55?0.0001:(0.09+k*(0.34+RAIN.intensity*0.22));
      dummy.position.set(sd.x,sd.y,sd.z);
      dummy.scale.set(sc,1,sc);
      dummy.rotation.set(0,0,0);
      dummy.updateMatrix();
      RAIN.splash.setMatrixAt(j,dummy.matrix);
    }
    RAIN.splash.instanceMatrix.needsUpdate=true;
    RAIN.splash.material.opacity=0.5*RAIN.intensity;
  }
  /* relâmpago + trovão: chuva comum espaça; tempestade do ciclo
     fecha o intervalo e clareia mais forte (som real, atraso igual) */
  if(RAIN.intensity>0.42&&P.started&&!CUT.active){
    RAIN.nextBolt-=dt;
    if(RAIN.nextBolt<=0){
      rainStrikeBolt();
      RAIN.nextBolt=WEATHER.phase==='storm'?rand(4,11):rand(12,28)/Math.max(0.45,RAIN.intensity);
    }
  }
  if(RAIN.flashPattern.length){
    RAIN.flashT+=dt;
    var idx=Math.floor(RAIN.flashT/0.09);
    if(idx>=RAIN.flashPattern.length){
      RAIN.flashPattern=[];RAIN.flashLight.intensity=0;
      if(skyMat.uniforms&&skyMat.uniforms.uFlash)skyMat.uniforms.uFlash.value=0;
    }else{
      RAIN.flashLight.intensity=RAIN.flashPattern[idx]*(2.7+WEATHER.storm*1.5);
      /* a nuvem clareia junto (céu do módulo 01): relâmpago não é só
         uma luz no chão, é o céu inteiro piscando atrás da frente */
      if(skyMat.uniforms&&skyMat.uniforms.uFlash)
        skyMat.uniforms.uFlash.value=RAIN.flashPattern[idx]*(0.55+WEATHER.storm*0.5);
    }
  }
  for(var q=RAIN.thunderQueue.length-1;q>=0;q--){
    RAIN.thunderQueue[q].delay-=dt;
    if(RAIN.thunderQueue[q].delay<=0){
      var th=RAIN.thunderQueue[q];
      /* dentro do carro/mansão o trovão chega abafado (grave), igual à chuva */
      var insideTh=P.inCar||(Math.abs(P.x-MANSION.x)<MANSION.hw&&Math.abs(P.z-MANSION.z)<MANSION.hd);
      /* item 71: longe chega grave e rolando, do lado de onde caiu */
      var thFilter=(typeof scThunderFilter==='function')
        ?scThunderFilter(th.dist||1200,insideTh):(insideTh?700:2600);
      var thPan=(typeof scThunderPan==='function'&&th.ang!==undefined)
        ?scThunderPan(th.ang,P.heading):rand(-0.4,0.4);
      playRealSlice('thunder',th.vol*0.9*(insideTh?0.55:1),th.rate,0,8.5,thPan,thFilter);
      if((th.dist||0)>900){ /* rolamento: segunda onda grave depois */
        var rollVol=th.vol*0.45,rollPan=thPan;
        setTimeout(function(){playRealSlice('thunder',rollVol,0.72,2.5,7,rollPan,600);},1400);
      }
      RAIN.thunderQueue.splice(q,1);
    }
  }
}

/* ============================================================
   ITEM 05 — NEBLINA VOLUMÉTRICA
   Bancos de névoa baixa e macia deslizando devagar sobre o lago
   do Parque do Passeio, a praia/mar e as ruas baixas — além do
   fog linear da cena. Mais densa de madrugada e durante/depois
   da chuva. Faróis e postes abrem halo dentro dela (sprites
   aditivos perto do player). Opção no ESC: Auto/Reduzida/Desligada.
   ============================================================ */
var FOGV={group:null,banks:[],halos:null,level:0,tex:null};
function fogInit(){
  if(FOGV.group)return;
  FOGV.group=new THREE.Group();
  FOGV.tex=puffTexture();
  var spots=[];
  /* lago do Parque do Passeio */
  if(typeof EXP_LAKE!=='undefined')
    for(var i=0;i<16;i++)spots.push({x:EXP_LAKE.x+rand(-EXP_LAKE.rx,EXP_LAKE.rx)*0.85,
      z:EXP_LAKE.z+rand(-EXP_LAKE.rz,EXP_LAKE.rz)*0.85,y:1.2,s:rand(46,86)});
  /* praia e mar (leste/sul da planta) */
  for(var j=0;j<18;j++)spots.push({x:rand(150,330),z:rand(-160,200),y:1.6,s:rand(52,96)});
  for(var k=0;k<10;k++)spots.push({x:rand(-260,180),z:rand(150,215),y:1.4,s:rand(48,88)});
  /* ruas baixas da cidade + rio */
  for(var m=0;m<22;m++){
    var ax=pick(AVENUES),zz=rand(-115,125);
    spots.push({x:ax+rand(-7,7),z:zz,y:1.0,s:rand(34,62)});
  }
  if(PERF.weak)spots=spots.slice(0,30);
  else if(PERF.mid)spots=spots.slice(0,46);
  spots.forEach(function(sp,i){
    var mat=new THREE.SpriteMaterial({map:FOGV.tex,transparent:true,opacity:0,
      depthWrite:false,color:0xd7e2f0});
    var spr=new THREE.Sprite(mat);
    spr.position.set(sp.x,groundHeight(sp.x,sp.z)+sp.y+rand(0,1.6),sp.z);
    spr.scale.set(sp.s,sp.s*0.27,1);
    spr.renderOrder=4;
    FOGV.group.add(spr);
    /* banco denso de verdade (diretor achou sutil na print): opacidade
       máxima bem maior, compensada pelo insideFade que não cega quem
       está dentro e pelo nível que só satura de madrugada/pós-chuva */
    FOGV.banks.push({spr:spr,baseX:sp.x,baseZ:sp.z,phase:rand(0,6.28),
      speed:rand(0.14,0.42),maxOp:rand(0.34,0.58)});
  });
  scene.add(FOGV.group);
  /* halos de poste dentro da névoa (perto do player) */
  var hn=PERF.weak?0:34;
  if(hn){
    var hgeo=new THREE.BufferGeometry();
    hgeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(hn*3),3));
    FOGV.halos=new THREE.Points(hgeo,new THREE.PointsMaterial({
      map:lampGlowTex,size:11,sizeAttenuation:true,transparent:true,opacity:0,
      depthWrite:false,blending:THREE.AdditiveBlending,color:0xffd9a0}));
    FOGV.halos.frustumCulled=false;FOGV.halos.renderOrder=5;
    scene.add(FOGV.halos);
  }
}
function updateFog(dt){
  var mode=SETTINGS.fog||'auto';
  if(mode==='off'||PHOTO_MODE){FOGV.level=0;
    if(FOGV.group)FOGV.group.visible=false;
    if(FOGV.halos)FOGV.halos.material.opacity=0;
    return;
  }
  fogInit();
  var h=((gameMinutes/60)%24+24)%24;
  var dawn=clamp(1-Math.abs(h-5.6)/2.2,0,1);           /* madrugada/amanhecer */
  var dusk=clamp(1-Math.abs(h-19.6)/1.8,0,1)*0.5;
  /* ITEM 06: umidade da frente entra aqui — abrindo depois da chuva
     é justamente quando o banco de névoa fica mais bonito. Coeficientes
     reforçados: madrugada e pós-chuva SATURAM (neblina densa de verdade,
     pedido do diretor), meio-dia limpo continua só um véu no lago. */
  var target=clamp(0.20+dawn*0.88+dusk+RAIN.intensity*0.52+WET.level*0.44+
    WEATHER.moisture*0.48+WEATHER.cloud*0.14,0,1);
  if(mode==='dense')target=Math.max(target,0.92); /* ESC: densa pra ver/testar */
  if(mode==='low')target*=0.42;
  if(mode==='auto'&&PERF.mobile){
    /* neblina densa é efeito caro: degrau baixo reduz os bancos */
    target*=[0.35,0.55,0.80,1,1][clamp(mobileStepIdx,0,4)];
  }
  if(!P.started)target*=0.35; /* menu: só um véu, sem esconder a arte */
  FOGV.level=lerp(FOGV.level,target,1-Math.pow(0.25,dt));
  var lv=FOGV.level;
  FOGV.group.visible=lv>0.03;
  if(!FOGV.group.visible)return;
  var nightK=0.45+0.55*(DAY.day+DAY.sunset*0.7);
  for(var i=0;i<FOGV.banks.length;i++){
    var b=FOGV.banks[i];
    var d=dist2d(b.spr.position.x,b.spr.position.z,P.x,P.z);
    if(d>430){b.spr.material.opacity=0;continue;}
    b.phase+=dt*b.speed*0.05;
    /* deriva lenta empurrada pelo vento do ciclo (item 06), presa em
       volta da base pra não abandonar o lago/rua onde nasceu */
    var driftX=clamp(WEATHER.windX*2.2,-16,16),driftZ=clamp(WEATHER.windZ*2.2,-12,12);
    b.spr.position.x=b.baseX+Math.sin(b.phase)*13+driftX;
    b.spr.position.z=b.baseZ+Math.cos(b.phase*0.8)*9+driftZ;
    var nearFade=sstep(430,170,d);        /* longe some no fog linear */
    var insideFade=sstep(6,30,d);         /* dentro do banco não cega */
    b.spr.material.opacity=b.maxOp*lv*nearFade*insideFade*nightK;
    /* cor da névoa acompanha a hora: azulada à noite, rosada no
       entardecer de Neon Bay, cinza-azulada de dia */
    if(!FOGV._cDay){FOGV._cDay=new THREE.Color(0xd7e2f0);
      FOGV._cSet=new THREE.Color(0xecc9d8);FOGV._cNight=new THREE.Color(0x8298bc);
      FOGV._cTmp=new THREE.Color();}
    FOGV._cTmp.copy(FOGV._cDay).lerp(FOGV._cSet,clamp(DAY.sunset,0,1))
      .lerp(FOGV._cNight,clamp(DAY.night,0,1));
    b.spr.material.color.copy(FOGV._cTmp);
  }
  /* halos: postes próximos acendem dentro da névoa */
  if(FOGV.halos&&typeof lampData!=='undefined'){
    var pos=FOGV.halos.geometry.attributes.position;
    var n=pos.count,filled=0;
    var lampOn=clamp(DAY.night+DAY.sunset*0.55+RAIN.intensity*0.5,0,1);
    for(var li=0;li<lampData.length&&filled<n;li++){
      var L=lampData[li];
      if(dist2d(L.x,L.z,P.x,P.z)<95){
        pos.setXYZ(filled++,L.x+2.55*Math.cos(L.rot),(L.y||0)+6.3,L.z-2.55*Math.sin(L.rot));
      }
    }
    for(var f2=filled;f2<n;f2++)pos.setXYZ(f2,0,-60,0);
    pos.needsUpdate=true;
    FOGV.halos.material.opacity=lv*0.68*lampOn;
    FOGV.halos.material.size=10+lv*11;
  }
  /* fog linear acompanha a densidade, sem virar parede branca:
     no máximo corta ~1/3 do alcance, a cidade continua legível */
  if(scene.fog&&P.started){
    scene.fog.far*=1-lv*0.34;
    scene.fog.near=Math.min(scene.fog.near,scene.fog.far*0.07);
  }
}

/* ===== entrada única chamada pelo loop (módulo 19) ===== */
function updateWeather(dt){
  updateGlass(dt);   /* ITEM 01+02 */
  updateRain(dt);    /* ITEM 04 (+ molha o asfalto do ITEM 03) */
  updateFog(dt);     /* ITEM 05 */
}

/* ===== opções no menu ESC (rodada 23/12) ===== */
function refreshWeatherEsc(){
  function setVal(id,txt){var el=$(id);if(el){var v=el.querySelector('.val');if(v)v.textContent=txt;}}
  setVal('escWeather',SETTINGS.weather==='auto'
    ?'AUTOMÁTICO ('+WEATHER_LABELS[WEATHER.phase]+')'
    :WEATHER_LABELS[SETTINGS.weather]+' (fixo)');
  setVal('escRain',SETTINGS.rain==='on'?'LIGADA':SETTINGS.rain==='off'?'DESLIGADA':'AUTOMÁTICA');
  setVal('escFog',SETTINGS.fog==='dense'?'DENSA':SETTINGS.fog==='low'?'REDUZIDA'
    :SETTINGS.fog==='off'?'DESLIGADA':'AUTOMÁTICA');
  setVal('escWet',SETTINGS.wetReflect===false?'DESLIGADO'
    :((PERF.weak||HW.gpuClass==='software')?'LIGADO (leve neste aparelho)':'LIGADO'));
  /* espelho na seção EXPERIMENTAIS (mesma configuração, peso na cara) */
  setVal('expWet',SETTINGS.wetReflect===false?'ATIVAR':'DESATIVAR');
  setVal('expFog',SETTINGS.fog==='dense'?'DESATIVAR':'ATIVAR');
  setVal('expRainFx',SETTINGS.rainFx==='max'?'DESATIVAR':'ATIVAR');
  [['expWet',SETTINGS.wetReflect!==false],['expFog',SETTINGS.fog==='dense'],
   ['expRainFx',SETTINGS.rainFx==='max']].forEach(function(p){
    var el=$(p[0]);if(el)el.classList.toggle('on',!!p[1]);});
}
(function wireWeatherEsc(){
  var bclima=$('escWeather'),br=$('escRain'),bf=$('escFog'),bw=$('escWet');
  if(bclima)bclima.addEventListener('click',function(){
    var order=['auto','clear','cloudy','rain','storm','clearing'];
    SETTINGS.weather=order[(order.indexOf(SETTINGS.weather)+1)%order.length];
    saveSettings();
    if(SETTINGS.weather!=='auto')weatherSetPhase(SETTINGS.weather);
    refreshWeatherEsc();
    toast('🌦️ CLIMA: '+(SETTINGS.weather==='auto'?'AUTOMÁTICO':WEATHER_LABELS[SETTINGS.weather]),
      SETTINGS.weather==='auto'
        ?'Limpo → nublado → chuva → tempestade → abrindo, sozinho em Neon Bay'
        :'Fase fixa pra testar — volta no AUTOMÁTICO pra frente do tempo andar',3200);
  });
  if(br)br.addEventListener('click',function(){
    var order=['auto','on','off'];
    SETTINGS.rain=order[(order.indexOf(SETTINGS.rain)+1)%3];
    saveSettings();refreshWeatherEsc();
    toast('🌧️ CHUVA: '+(SETTINGS.rain==='on'?'LIGADA':SETTINGS.rain==='off'?'DESLIGADA':'AUTOMÁTICA'),
      SETTINGS.rain==='on'?'Precipitação forçada: asfalto molhado, poças e trovão'
      :SETTINGS.rain==='off'?'Sem chuva — nuvem e vento do ciclo continuam, o asfalto seca aos poucos'
      :'A chuva segue o ciclo de clima (nublado, chuva, tempestade, abrindo)',3000);
  });
  if(bf)bf.addEventListener('click',function(){
    var order=['auto','dense','low','off'];
    SETTINGS.fog=order[(order.indexOf(SETTINGS.fog)+1)%order.length];
    saveSettings();refreshWeatherEsc();
    toast('🌫️ NEBLINA: '+(SETTINGS.fog==='dense'?'DENSA':SETTINGS.fog==='low'?'REDUZIDA'
        :SETTINGS.fog==='off'?'DESLIGADA':'AUTOMÁTICA'),
      SETTINGS.fog==='off'?'Sem bancos de névoa no lago, na praia e nas ruas baixas'
      :SETTINGS.fog==='dense'?'Bancos densos forçados, halo nos postes — pra ver o máximo dela'
      :'Névoa baixa no lago, na praia e nas ruas — densa de madrugada e depois da chuva',3000);
  });
  if(bw)bw.addEventListener('click',function(){
    SETTINGS.wetReflect=SETTINGS.wetReflect===false?true:false;
    saveSettings();refreshWeatherEsc();wetApplyMaterials();
    toast(SETTINGS.wetReflect?'🪞 REFLEXO MOLHADO LIGADO':'🪞 REFLEXO MOLHADO DESLIGADO',
      SETTINGS.wetReflect?'Neon, farol e sirene espelhados em faixa no asfalto molhado'
      :'Asfalto só escurece na chuva — mais leve se travar',2800);
  });
  refreshWeatherEsc();
})();
