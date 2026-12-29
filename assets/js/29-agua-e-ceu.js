/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 29
   Rodada do diretor de 2026-12-27 (itens 61–70 da lista):
     ITEM 61 — churrasqueira com fumaça (Parque do Passeio)
     ITEM 62 — piscina ondula e reflete (casas ricas Vista Alta)
     ITEM 63 — cachoeira no lago + correnteza do rio empurrando
     ITEM 64 — onda com espuma avançando e recuando na praia
     ITEM 65 — areia molhada na beira + pé molhado deixando marca
     ITEM 66 — lens flare do sol de verdade (direção real do sol,
               some atrás de prédio/nuvem, ghosts pelo centro)
     ITEM 67 — lua com crateras/mares + maré subindo/descendo
     ITEM 68 — estrela cadente + faixa da Via Láctea à noite
     ITEM 69 — eclipse solar raro (o dia escurece, aviso na tela)
     ITEM 70 — relâmpago ilumina tudo (raio visível + clarão geral)
   Carregado pelo index.html depois do 28 (escopo global).
   Parte da base CORRIGIDA de 26/12 (ciclista pra frente +
   registro central de NPCs): nenhum NPC novo aqui, nada de
   estátua. Só muda o que o diretor pediu: menu antigo, ESC,
   MODO/DETALHE/META FPS, missões e o final ficam intactos.
   Pesquisa antes: lens flare com ghosts aditivos ao longo do
   eixo sol→centro e fade suave por oclusão (three.js Lensflare);
   espuma de praia em faixas que avançam/recuam deixando areia
   molhada escura atrás, maré seguindo a lua.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function acTideLevel(t){ /* maré: ciclo lento, -1..1 (item 67) */
  return Math.sin(t*0.021)*0.72+Math.sin(t*0.0073+1.7)*0.28;
}
function acWavePhase(t){ /* onda da praia: vai e volta (item 64) */
  return 0.5+0.5*Math.sin(t*0.55);
}
function acFoamOpacity(wave,storm){
  return clamp(0.35+wave*0.55+storm*0.25,0,1);
}
function acWetSand(wave,tide){ /* faixa molhada segue onda+maré (65) */
  return clamp(0.25+wave*0.45+(tide*0.5+0.5)*0.35,0,1);
}
function acFlareStrength(elev,cloud,occluded,eclipse){
  /* flare só com sol acima do horizonte, céu aberto e sem prédio
     na frente; eclipse apaga junto (item 66) */
  var s=clamp((elev+0.02)/0.22,0,1)*(1-clamp(cloud,0,1)*0.92);
  s*=1-clamp(occluded,0,1);
  s*=1-clamp(eclipse,0,1)*0.97;
  return clamp(s,0,1);
}
function acEclipseDay(dayCount){ /* raro: 1 dia em cada 5, a partir do 3º */
  return dayCount>=2&&(dayCount%5)===2;
}
function acEclipseAmount(h,active){
  /* eclipse no meio da manhã, ~1h de jogo de totalidade parcial */
  if(!active)return 0;
  var d=Math.abs(h-10.4);
  if(d>1.1)return 0;
  var k=1-d/1.1;
  return k*k*(3-2*k);
}
function acShootingStarOk(night,cloud,rain){
  return night>0.55&&cloud<0.45&&rain<0.15;
}
function acBoltIllum(flashVal,storm){
  /* clarão geral do relâmpago (item 70): nunca estoura o HDR */
  return clamp(flashVal*(0.55+storm*0.5),0,1.15);
}
function acCurrentSpeed(distRiver,storm){
  if(distRiver>9)return 0;
  return clamp((9-distRiver)/9,0,1)*(0.55+storm*0.5);
}
function acPoolGlint(sunElev,camDotSun,night){
  /* brilho do sol/lua na piscina conforme o ângulo (item 62) */
  var day=clamp(sunElev*1.6,0,1)*Math.pow(clamp(camDotSun,0,1),3);
  return clamp(day+night*0.22,0,1);
}

var AC={t:0,built:false,grills:[],pools:[],smoke:[],prints:[],
  printIdx:0,wetFeet:0,lastPrintX:1e9,lastPrintZ:1e9,printSide:1,
  dayCount:0,lastHour:-1,eclipseToast:false,shoot:null,shootCd:rand(14,40),
  milky:null,bolt:null,boltT:0,flareOcc:0,flareOccT:0,fall:null,
  fallMist:[],riverStreaks:[],wetBands:[],cd:{}};
function acMax(){return typeof SETTINGS!=='undefined'&&SETTINGS.waterSkyLife==='max';}
function acScale(){
  if(acMax())return 1.6;
  if(typeof PERF!=='undefined'&&PERF.weak)return 0.45;
  if(typeof PERF!=='undefined'&&PERF.mobile)return 0.7;
  return 1;
}
function acCd(key,secs){
  if(AC.cd[key]&&AC.t<AC.cd[key])return false;
  AC.cd[key]=AC.t+secs;return true;
}
function acPlay(name,x,z,base,maxD,rate,offset,dur){
  if(typeof avPlay==='function')avPlay(name,x,z,base,maxD,rate,offset,dur);
}

/* ============================================================
   ITEM 61 — churrasqueiras do Parque do Passeio: tijolo,
   grelha, brasa pulsando, carne, fumaça subindo e derivando
   no vento, estalo real de fogo perto. Sem NPC novo (regra
   do registro): é o churrasco montado, a fumaça conta a cena.
   ============================================================ */
var AC_GRILL_SPOTS=[[-63,-395],[-15,-401],[21,-389],[-55,-483],[27,-475]];
function acGrillBuild(){
  if(typeof THREE==='undefined'||typeof worldGroup==='undefined')return;
  var brick=new THREE.MeshStandardMaterial({color:0x9a4a38,roughness:0.95});
  var dark=new THREE.MeshStandardMaterial({color:0x2a2a30,roughness:0.6,metalness:0.5});
  var meat=new THREE.MeshStandardMaterial({color:0x8a4a2a,roughness:0.75});
  AC_GRILL_SPOTS.forEach(function(sp,gi){
    var gy=(typeof groundHeight==='function')?groundHeight(sp[0],sp[1]):0;
    var g=new THREE.Group();g.position.set(sp[0],gy,sp[1]);
    g.rotation.y=gi*1.13;
    var base=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.95,0.95),brick);
    base.position.y=0.48;base.castShadow=true;base.receiveShadow=true;g.add(base);
    var rim=new THREE.Mesh(new THREE.BoxGeometry(1.66,0.14,1.1),brick);
    rim.position.y=1.0;rim.castShadow=true;g.add(rim);
    var coalMat=new THREE.MeshStandardMaterial({color:0x1c1210,roughness:1,
      emissive:0xff5a18,emissiveIntensity:0.9});
    var coals=new THREE.Mesh(new THREE.BoxGeometry(1.3,0.1,0.78),coalMat);
    coals.position.y=1.06;g.add(coals);
    for(var b=0;b<5;b++){ /* barras da grelha */
      var bar=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,1.34,5),dark);
      bar.rotation.z=Math.PI/2;bar.position.set(0,1.16,-0.32+b*0.16);g.add(bar);
    }
    for(var m=0;m<4;m++){ /* espetos/carne na grelha */
      var piece=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.09,0.16),meat);
      piece.position.set(-0.45+m*0.3,1.22,(m%2?0.16:-0.16));
      piece.rotation.y=rand(-0.3,0.3);piece.castShadow=true;g.add(piece);
    }
    var chimney=new THREE.Mesh(new THREE.BoxGeometry(0.4,0.85,0.4),brick);
    chimney.position.set(-0.55,1.45,-0.28);chimney.castShadow=true;g.add(chimney);
    worldGroup.add(g);
    if(typeof colliders!=='undefined')
      colliders.push({x:sp[0],z:sp[1],hw:0.85,hd:0.6,rot:g.rotation.y});
    AC.grills.push({x:sp[0],z:sp[1],y:gy+1.25,coalMat:coalMat,group:g,phase:rand(0,6)});
  });
  /* fumaça: sprites reaproveitados subindo de cada churrasqueira */
  var tex=(typeof glowTexture==='function')
    ?glowTexture('rgba(235,232,228,0.55)','rgba(200,198,195,0)'):null;
  var n=Math.round(42*acScale());
  for(var i=0;i<n;i++){
    var sp2=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,
      opacity:0,depthWrite:false,color:0xd8d4ce}));
    sp2.visible=false;scene.add(sp2);
    AC.smoke.push({sp:sp2,life:rand(0,1),grill:i%AC.grills.length,
      ox:rand(-0.25,0.25),oz:rand(-0.2,0.2),drift:rand(0.7,1.3)});
  }
}
function acGrillUpdate(dt,time){
  if(!AC.grills.length)return;
  var wind=(typeof WEATHER!=='undefined')?WEATHER.wind:0.2;
  var gust=(typeof WEATHER!=='undefined')?WEATHER.gust:0;
  AC.grills.forEach(function(gr){
    var d=dist2d(P.x,P.z,gr.x,gr.z);
    gr.group.visible=d<260||acMax();
    /* brasa respira; chuva forte apaga um pouco */
    var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
    gr.coalMat.emissiveIntensity=(0.75+0.45*Math.sin(time*2.3+gr.phase)
      +0.2*Math.sin(time*7.1+gr.phase*2))*(1-rain*0.55);
    if(d<26&&acCd('grill'+gr.x,rand(4,9)))
      acPlay('campfire',gr.x,gr.z,0.30,30,rand(0.92,1.05),rand(0,3),2.6);
  });
  AC.smoke.forEach(function(p){
    var gr=AC.grills[p.grill];
    var d=dist2d(P.x,P.z,gr.x,gr.z);
    if(d>150&&!acMax()){p.sp.visible=false;return;}
    p.life+=dt*0.16*p.drift;
    if(p.life>1){p.life=0;p.ox=rand(-0.25,0.25);p.oz=rand(-0.2,0.2);}
    var k=p.life;
    p.sp.visible=true;
    p.sp.position.set(
      gr.x+p.ox+Math.sin(time*0.9+p.grill*2+k*5)*0.35*k+(wind+gust)*k*k*7,
      gr.y+k*6.5,
      gr.z+p.oz+Math.cos(time*0.7+k*4)*0.3*k+(wind*0.4)*k*k*4);
    var s=0.7+k*3.4;p.sp.scale.set(s,s,1);
    p.sp.material.opacity=0.34*Math.sin(Math.min(k*3,1)*Math.PI*0.5)*(1-k);
  });
}

/* ============================================================
   ITEM 62 — piscina ondula/reflete: lâmina viva sobre a
   piscina registrada das casas ricas (POOL_SPECS, módulo 18),
   duas camadas de cáustica andando, anéis de ondulação e
   brilho do sol conforme o ângulo da câmera. À noite acende
   o azul de piscina iluminada.
   ============================================================ */
function acPoolBuild(){
  if(typeof THREE==='undefined'||typeof POOL_SPECS==='undefined')return;
  var caustic=(typeof canvasTex==='function')?canvasTex(256,256,function(g){
    g.fillStyle='rgba(20,140,200,0.55)';g.fillRect(0,0,256,256);
    for(var i=0;i<130;i++){
      g.strokeStyle='rgba(200,245,255,'+rand(0.12,0.4)+')';
      g.lineWidth=rand(1,2.6);g.beginPath();
      var x=rand(0,256),y=rand(0,256),r=rand(8,30);
      g.arc(x,y,r,rand(0,3),rand(3,6));g.stroke();
    }
  }):null;
  if(caustic){caustic.wrapS=caustic.wrapT=THREE.RepeatWrapping;caustic.repeat.set(2,1.4);}
  POOL_SPECS.forEach(function(spec){
    var mat=new THREE.MeshBasicMaterial({map:caustic,transparent:true,opacity:0.85,
      depthWrite:false,color:0x9fe4ff});
    var plane=new THREE.Mesh(new THREE.PlaneGeometry(spec.w,spec.d,12,8),mat);
    plane.rotation.x=-Math.PI/2;plane.rotation.z=-spec.rot;
    plane.position.set(spec.x,spec.y,spec.z);plane.renderOrder=3;
    worldGroup.add(plane);
    var glint=new THREE.Mesh(new THREE.PlaneGeometry(spec.w*0.9,spec.d*0.9),
      new THREE.MeshBasicMaterial({color:0xfff2cc,transparent:true,opacity:0,
        depthWrite:false,blending:THREE.AdditiveBlending}));
    glint.rotation.x=-Math.PI/2;glint.rotation.z=-spec.rot;
    glint.position.set(spec.x,spec.y+0.02,spec.z);glint.renderOrder=4;
    worldGroup.add(glint);
    var rings=[];
    for(var r=0;r<3;r++){
      var ring=new THREE.Mesh(new THREE.RingGeometry(0.42,0.5,26),
        new THREE.MeshBasicMaterial({color:0xe8fbff,transparent:true,opacity:0,
          depthWrite:false,side:THREE.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.set(spec.x,spec.y+0.03,spec.z);
      ring.renderOrder=4;worldGroup.add(ring);
      rings.push({mesh:ring,phase:rand(0,1)});
    }
    AC.pools.push({spec:spec,plane:plane,mat:mat,glint:glint,rings:rings,
      base:plane.geometry.attributes.position.array.slice()});
  });
}
function acPoolUpdate(dt,time){
  if(!AC.pools.length)return;
  var night=(typeof DAY!=='undefined')?DAY.night:0;
  var sunElev=(typeof DAY!=='undefined')?DAY.elev:0.5;
  AC.pools.forEach(function(pool){
    var spec=pool.spec;
    var d=dist2d(P.x,P.z,spec.x,spec.z);
    var near=d<190||acMax();
    pool.plane.visible=pool.glint.visible=near;
    pool.rings.forEach(function(r){r.mesh.visible=near;});
    if(!near)return;
    /* ondulação dos vértices, só perto do jogador */
    if(d<90||acMax()){
      var pos=pool.plane.geometry.attributes.position;
      for(var i=0;i<pos.count;i++){
        var bx=pool.base[i*3],by=pool.base[i*3+1];
        pos.array[i*3+2]=Math.sin(bx*2.1+time*2.4)*0.022
          +Math.cos(by*2.8+time*1.9)*0.018;
      }
      pos.needsUpdate=true;
    }
    if(pool.mat.map){pool.mat.map.offset.set(time*0.013,time*0.009);}
    pool.mat.color.setRGB(0.55+0.25*(1-night),0.85,1.0);
    pool.mat.opacity=0.72+night*0.24; /* à noite a piscina acende */
    /* reflexo: brilho quando a câmera olha na direção do sol */
    var camDot=0;
    if(typeof camera!=='undefined'&&typeof DAY!=='undefined'){
      var vx=spec.x-camera.position.x,vz=spec.z-camera.position.z;
      var L=Math.sqrt(vx*vx+vz*vz)||1;
      camDot=(vx/L)*DAY.sunDir.x+(vz/L)*DAY.sunDir.z;
    }
    pool.glint.material.opacity=acPoolGlint(sunElev,camDot,night)*0.4;
    pool.rings.forEach(function(r){
      r.phase+=dt*0.22;if(r.phase>1)r.phase=0;
      var s=0.4+r.phase*3.2;r.mesh.scale.set(s,s*0.72,1);
      r.mesh.material.opacity=0.5*(1-r.phase)*(0.4+0.6*(1-night)+night*0.6);
    });
    if(d<16&&acCd('pool'+spec.x,rand(9,18)))
      acPlay('splashjump',spec.x,spec.z,0.16,24,rand(0.85,1),rand(0,1),1.1);
  });
}

/* ============================================================
   ITEM 63 — cachoeira caindo no lago do Parque (pedras,
   lâmina de água descendo, névoa e espuma no pé) +
   correnteza do rio: filetes brancos andando rio abaixo e
   empurrão suave em quem nada no rio.
   ============================================================ */
function acFallBuild(){
  if(typeof THREE==='undefined'||typeof EXP_LAKE==='undefined')return;
  var fx=EXP_LAKE.x-EXP_LAKE.rx+6,fz=EXP_LAKE.z-18;
  var g=new THREE.Group();g.position.set(fx,0,fz);g.rotation.y=Math.PI/2.4;
  var rock=new THREE.MeshStandardMaterial({color:0x6e6a63,roughness:1});
  for(var i=0;i<9;i++){
    var r=new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.9,1.9),0),rock);
    r.position.set(rand(-2.4,2.4),rand(0.2,3.6),rand(-1.2,0.4));
    r.rotation.set(rand(0,3),rand(0,3),rand(0,3));
    r.castShadow=true;r.receiveShadow=true;g.add(r);
  }
  var fallTex=(typeof canvasTex==='function')?canvasTex(128,256,function(gr){
    gr.clearRect(0,0,128,256);
    for(var i=0;i<46;i++){
      gr.strokeStyle='rgba(225,246,255,'+rand(0.25,0.75)+')';
      gr.lineWidth=rand(1.5,4);gr.beginPath();
      var x=rand(4,124);gr.moveTo(x,-6);
      gr.lineTo(x+rand(-5,5),262);gr.stroke();
    }
  }):null;
  if(fallTex){fallTex.wrapS=fallTex.wrapT=THREE.RepeatWrapping;}
  var sheetMat=new THREE.MeshBasicMaterial({map:fallTex,transparent:true,
    opacity:0.82,depthWrite:false,side:THREE.DoubleSide,color:0xcfeeff});
  var sheet=new THREE.Mesh(new THREE.PlaneGeometry(3.4,4.4,1,8),sheetMat);
  sheet.position.set(0,2.2,0.85);sheet.rotation.x=0.16;sheet.renderOrder=4;g.add(sheet);
  var foam=new THREE.Mesh(new THREE.CircleGeometry(2.5,22),
    new THREE.MeshBasicMaterial({color:0xf4fbff,transparent:true,opacity:0.55,
      depthWrite:false}));
  foam.rotation.x=-Math.PI/2;foam.position.set(0,0.22,1.7);foam.renderOrder=4;g.add(foam);
  worldGroup.add(g);
  AC.fall={x:fx,z:fz,group:g,sheetMat:sheetMat,foam:foam};
  var tex=(typeof glowTexture==='function')
    ?glowTexture('rgba(240,250,255,0.5)','rgba(220,240,255,0)'):null;
  for(var m=0;m<10;m++){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,
      opacity:0,depthWrite:false}));
    sp.visible=false;scene.add(sp);
    AC.fallMist.push({sp:sp,life:rand(0,1)});
  }
  /* filetes da correnteza ao longo dos rios */
  if(typeof RIVERS!=='undefined'){
    var streakMat=new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,
      opacity:0.5,depthWrite:false});
    RIVERS.forEach(function(river){
      for(var s=0;s<river.length-1;s++){
        var a=river[s],b=river[s+1];
        var len=dist2d(a[0],a[1],b[0],b[1]);
        var nSeg=Math.max(2,Math.floor(len/14));
        for(var k=0;k<nSeg;k++){
          var mesh=new THREE.Mesh(new THREE.PlaneGeometry(0.5,3.2),streakMat);
          mesh.rotation.x=-Math.PI/2;
          mesh.rotation.z=-Math.atan2(b[0]-a[0],b[1]-a[1]);
          mesh.renderOrder=3;mesh.visible=false;worldGroup.add(mesh);
          AC.riverStreaks.push({mesh:mesh,ax:a[0],az:a[1],bx:b[0],bz:b[1],
            t:rand(0,1),off:rand(-2.4,2.4)});
        }
      }
    });
  }
}
function acFallUpdate(dt,time){
  if(AC.fall){
    var d=dist2d(P.x,P.z,AC.fall.x,AC.fall.z);
    AC.fall.group.visible=d<320||acMax();
    if(AC.fall.sheetMat.map)AC.fall.sheetMat.map.offset.y-=dt*1.15;
    AC.fall.foam.scale.setScalar(1+Math.sin(time*2.6)*0.09);
    AC.fall.foam.material.opacity=0.42+Math.sin(time*3.1)*0.14;
    AC.fallMist.forEach(function(p){
      if(d>130&&!acMax()){p.sp.visible=false;return;}
      p.life+=dt*0.35;if(p.life>1)p.life=0;
      p.sp.visible=true;
      p.sp.position.set(AC.fall.x+Math.sin(p.life*9)*1.6,
        0.4+p.life*2.2,AC.fall.z+2.2+p.life*1.4);
      var s=1.4+p.life*3;p.sp.scale.set(s,s*0.7,1);
      p.sp.material.opacity=0.30*(1-p.life);
    });
    if(d<60&&acCd('fall',rand(5,9)))
      acPlay('splashjump',AC.fall.x,AC.fall.z,0.34,75,rand(0.8,0.92),rand(0,1.5),2.2);
  }
  /* correnteza: filetes andando rio abaixo, só perto */
  var storm=(typeof WEATHER!=='undefined')?WEATHER.storm:0;
  AC.riverStreaks.forEach(function(st){
    var mx=st.ax+(st.bx-st.ax)*st.t,mz=st.az+(st.bz-st.az)*st.t;
    var near=dist2d(P.x,P.z,mx,mz)<150||acMax();
    st.mesh.visible=near;
    if(!near)return;
    st.t+=dt*(0.028+storm*0.03);
    if(st.t>1)st.t=0;
    var dx=st.bx-st.ax,dz=st.bz-st.az,L=Math.sqrt(dx*dx+dz*dz)||1;
    st.mesh.position.set(mx+(-dz/L)*st.off,-0.42,mz+(dx/L)*st.off);
    st.mesh.material.opacity=0.34+storm*0.3;
  });
  /* nadando no rio, a correnteza empurra rio abaixo */
  if(!P.inCar&&typeof distRivers==='function'&&typeof RIVERS!=='undefined'){
    var dR=distRivers(P.x,P.z);
    var spd=acCurrentSpeed(dR,storm);
    if(spd>0&&typeof isWater==='function'&&isWater(P.x,P.z)){
      var best=null,bd=1e12;
      RIVERS.forEach(function(river){
        for(var s=0;s<river.length-1;s++){
          var a=river[s],b=river[s+1];
          var dd=dist2d(P.x,P.z,(a[0]+b[0])/2,(a[1]+b[1])/2);
          if(dd<bd){bd=dd;best=[b[0]-a[0],b[1]-a[1]];}
        }
      });
      if(best){
        var L2=Math.sqrt(best[0]*best[0]+best[1]*best[1])||1;
        P.x+=best[0]/L2*spd*dt*1.15;
        P.z+=best[1]/L2*spd*dt*1.15;
      }
    }
  }
}

/* ============================================================
   ITENS 64+65+67 — onda/espuma, areia molhada e maré:
   a espuma da praia avança e recua, a faixa de areia molhada
   escurece atrás dela, o nível do mar sobe/desce com a maré
   e o pé molhado de quem sai da água marca a areia.
   ============================================================ */
var AC_SHORE_LINES=[
  [[-84,178],[-46,136],[12,96],[74,62],[116,38]],
  [[112,44],[180,42],[252,28],[300,8]],
  [[252,-44],[320,-58],[422,-92]]];
function acShoreBuild(){
  if(typeof THREE==='undefined'||typeof ribbonMesh!=='function')return;
  AC_SHORE_LINES.forEach(function(line){
    var mat=new THREE.MeshBasicMaterial({color:0x8a6f4d,transparent:true,
      opacity:0.3,depthWrite:false,side:THREE.DoubleSide});
    var band=ribbonMesh(line,9,mat,0,function(x,z){
      return Math.max((typeof groundHeight==='function')?groundHeight(x,z):0,-0.35)+0.045;
    });
    band.renderOrder=2;
    AC.wetBands.push({mesh:band,mat:mat});
  });
  /* pegadas molhadas reaproveitáveis */
  for(var i=0;i<36;i++){
    var print=new THREE.Mesh(new THREE.PlaneGeometry(0.17,0.34),
      new THREE.MeshBasicMaterial({color:0x5f4a30,transparent:true,opacity:0,
        depthWrite:false}));
    print.rotation.x=-Math.PI/2;print.renderOrder=3;print.visible=false;
    worldGroup.add(print);
    AC.prints.push({mesh:print,life:0});
  }
}
function acShoreUpdate(dt,time){
  var wave=acWavePhase(time);
  var tide=acTideLevel(time);
  var storm=(typeof WEATHER!=='undefined')?WEATHER.storm:0;
  /* maré (67): o mar inteiro sobe e desce devagar */
  if(typeof sea!=='undefined'&&sea)sea.position.y=-0.7+tide*0.17+wave*0.03;
  /* onda/espuma (64): textura da espuma corre pra areia e volta */
  if(typeof foamTex!=='undefined'&&foamTex)
    foamTex.offset.y=Math.sin(time*0.55)*0.16;
  if(typeof foamMat!=='undefined'&&foamMat)
    foamMat.opacity=acFoamOpacity(wave,storm);
  /* areia molhada (65): faixa escura respira com onda+maré */
  var wet=acWetSand(wave,tide);
  AC.wetBands.forEach(function(band){
    band.mat.opacity=0.16+wet*0.34;
  });
  /* pé molhado: saiu da água, marca a areia por uns segundos */
  var inWater=(typeof isWater==='function')&&isWater(P.x,P.z)&&!P.inCar;
  if(inWater)AC.wetFeet=9;
  else if(AC.wetFeet>0)AC.wetFeet-=dt;
  if(AC.wetFeet>0&&!P.inCar&&typeof surfaceAt==='function'
     &&surfaceAt(P.x,P.z)==='sand'&&P.speed>0.6){
    var moved=dist2d(P.x,P.z,AC.lastPrintX,AC.lastPrintZ);
    if(moved>0.72){
      AC.lastPrintX=P.x;AC.lastPrintZ=P.z;AC.printSide*=-1;
      var slot=AC.prints[AC.printIdx%AC.prints.length];AC.printIdx++;
      var gy=(typeof groundHeight==='function')?groundHeight(P.x,P.z):0;
      slot.mesh.position.set(P.x+AC.printSide*0.14,Math.max(gy,-0.3)+0.05,P.z);
      slot.mesh.rotation.z=-(P.heading||0);
      slot.mesh.visible=true;slot.life=1;
      if(acCd('wetstep',0.34))
        acPlay('wetsteps',P.x,P.z,0.30,16,rand(0.94,1.06),rand(0,1.4),0.8);
    }
  }
  AC.prints.forEach(function(slot){
    if(slot.life<=0)return;
    slot.life-=dt*0.07; /* seca devagar no sol */
    slot.mesh.material.opacity=0.62*clamp(slot.life,0,1);
    if(slot.life<=0)slot.mesh.visible=false;
  });
}

/* ============================================================
   ITEM 66 — lens flare de verdade: usa a direção REAL do
   sol do ciclo (antes era posição fixa), ghosts ao longo do
   eixo sol→centro da tela, fade suave atrás de prédio (ray
   espaçado), nuvem e eclipse. Substitui o updateFlare do
   módulo 06 (mesma função global, chamada pelo loop 19).
   ============================================================ */
var _acFlareVec=(typeof THREE!=='undefined')?new THREE.Vector3():null;
var _acRay=(typeof THREE!=='undefined')?new THREE.Raycaster():null;
function updateFlare(){
  var flareEl=(typeof $==='function')?$('flare'):null;
  if(!flareEl||!_acFlareVec)return;
  var weak=(typeof PERF!=='undefined'&&(PERF.weak||PERF.mid))&&!acMax();
  if((typeof qIndex!=='undefined'&&qIndex<2)||weak
     ||typeof DAY==='undefined'||typeof camera==='undefined'){
    flareEl.style.opacity=0;return;
  }
  _acFlareVec.set(camera.position.x+DAY.sunDir.x*900,
    camera.position.y+DAY.sunDir.y*900,
    camera.position.z+DAY.sunDir.z*900).project(camera);
  if(_acFlareVec.z>1||_acFlareVec.x<-1.3||_acFlareVec.x>1.3
     ||_acFlareVec.y<-1.3||_acFlareVec.y>1.3){
    flareEl.style.opacity=0;return;
  }
  /* oclusão: prédio/morro na frente do sol apaga o flare */
  AC.flareOccT-=1;
  if(AC.flareOccT<=0&&_acRay&&typeof worldGroup!=='undefined'){
    AC.flareOccT=11; /* ~5x por segundo, não todo frame */
    _acRay.set(camera.position,DAY.sunDir);
    _acRay.far=420;
    var hits=_acRay.intersectObjects(worldGroup.children,false);
    var blocked=0;
    for(var i=0;i<hits.length;i++){
      var o=hits[i].object;
      if(o.visible&&o.material&&!o.material.transparent
         &&hits[i].distance>14){blocked=1;break;}
    }
    AC.flareOcc+=(blocked-AC.flareOcc)*0.55;
  }
  var cloud=(typeof WEATHER!=='undefined')?WEATHER.cloud:0;
  var strength=acFlareStrength(DAY.elev,cloud,AC.flareOcc,AC.eclipseNow||0);
  var centerDist=Math.sqrt(_acFlareVec.x*_acFlareVec.x+_acFlareVec.y*_acFlareVec.y);
  flareEl.style.opacity=clamp(strength*(1.0-centerDist*0.42),0,0.92);
  var sx=(_acFlareVec.x*0.5+0.5)*100,sy=(-_acFlareVec.y*0.5+0.5)*100;
  var spots=[[sx,sy],[50+(50-sx)*0.55,50+(50-sy)*0.55],
    [50+(50-sx)*1.05,50+(50-sy)*1.05],[50+(50-sx)*0.25,50+(50-sy)*0.25]];
  var parts=flareEl.children;
  for(var j=0;j<parts.length&&j<spots.length;j++){
    parts[j].style.left=spots[j][0]+'%';
    parts[j].style.top=spots[j][1]+'%';
  }
}

/* ============================================================
   ITENS 67+68 — lua com crateras/mares (textura desenhada no
   disco da lua que já existe) e céu de noite: faixa da Via
   Láctea + estrela cadente riscando com rastro.
   ============================================================ */
function acSkyBuild(){
  if(typeof THREE==='undefined')return;
  if(typeof moonCore!=='undefined'&&moonCore&&typeof canvasTex==='function'){
    var moonTex2=canvasTex(256,256,function(g){
      var grad=g.createRadialGradient(108,100,20,128,128,128);
      grad.addColorStop(0,'#f4f7ff');grad.addColorStop(0.75,'#ccd6ee');
      grad.addColorStop(1,'#9fb0d4');
      g.fillStyle=grad;g.fillRect(0,0,256,256);
      /* mares: manchas escuras grandes */
      g.fillStyle='rgba(105,120,160,0.5)';
      [[92,92,44],[150,80,34],[120,150,40],[168,140,28],[78,158,26]].forEach(function(m){
        g.beginPath();g.arc(m[0],m[1],m[2],0,6.29);g.fill();
      });
      /* crateras: anel claro + fundo escuro */
      for(var i=0;i<70;i++){
        var x=rand(24,232),y=rand(24,232),r=rand(2.5,11);
        if(Math.sqrt((x-128)*(x-128)+(y-128)*(y-128))>112)continue;
        g.fillStyle='rgba(90,105,145,0.55)';
        g.beginPath();g.arc(x,y,r,0,6.29);g.fill();
        g.strokeStyle='rgba(255,255,255,0.65)';g.lineWidth=1.4;
        g.beginPath();g.arc(x,y,r,Math.PI*0.9,Math.PI*1.9);g.stroke();
      }
    });
    moonCore.material.map=moonTex2;
    moonCore.material.color.setRGB(1.05,1.08,1.18);
    moonCore.material.needsUpdate=true;
  }
  /* Via Láctea: faixa de pontinhos inclinada, segue a câmera */
  var nStars=(typeof PERF!=='undefined'&&PERF.weak)?500:1400;
  var positions=new Float32Array(nStars*3);
  for(var i=0;i<nStars;i++){
    var along=rand(-1,1),spread=(rand(-1,1)+rand(-1,1))*0.5;
    var ang=along*1.25,tilt=0.62;
    var x=Math.sin(ang)*980;
    var y=420+Math.cos(ang)*330+spread*150;
    var z=-Math.cos(ang)*760+spread*300+tilt*120;
    positions[i*3]=x;positions[i*3+1]=Math.max(y,60);positions[i*3+2]=z;
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  var mat=new THREE.PointsMaterial({color:0xcfe0ff,size:2.1,transparent:true,
    opacity:0,depthWrite:false,fog:false,sizeAttenuation:false});
  AC.milky=new THREE.Points(geo,mat);
  AC.milky.frustumCulled=false;
  scene.add(AC.milky);
  /* estrela cadente: cabeça brilhante + rastro */
  var head=new THREE.Sprite(new THREE.SpriteMaterial({
    map:(typeof glowTexture==='function')
      ?glowTexture('rgba(255,255,255,1)','rgba(170,200,255,0)'):null,
    transparent:true,opacity:0,depthWrite:false,fog:false,
    blending:THREE.AdditiveBlending}));
  head.scale.set(46,46,1);head.visible=false;scene.add(head);
  var trailGeo=new THREE.BufferGeometry();
  trailGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
  var trail=new THREE.Line(trailGeo,new THREE.LineBasicMaterial({
    color:0xbcd4ff,transparent:true,opacity:0,fog:false,
    blending:THREE.AdditiveBlending}));
  trail.frustumCulled=false;trail.visible=false;scene.add(trail);
  AC.shoot={head:head,trail:trail,active:false,t:0,
    from:new THREE.Vector3(),vel:new THREE.Vector3()};
}
function acSkyUpdate(dt,time){
  var night=(typeof DAY!=='undefined')?DAY.night:0;
  var cloud=(typeof WEATHER!=='undefined')?WEATHER.cloud:0;
  var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
  if(AC.milky&&typeof camera!=='undefined'){
    AC.milky.position.copy(camera.position);
    AC.milky.material.opacity=night*(1-cloud*0.9)*(1-rain)*0.75;
    AC.milky.visible=AC.milky.material.opacity>0.02;
  }
  var sh=AC.shoot;
  if(!sh)return;
  if(!sh.active){
    AC.shootCd-=dt;
    if(AC.shootCd<=0){
      AC.shootCd=rand(16,48)/(acMax()?1.7:1);
      if(acShootingStarOk(night,cloud,rain)&&typeof camera!=='undefined'){
        sh.active=true;sh.t=0;
        sh.from.set(camera.position.x+rand(-620,620),
          camera.position.y+rand(430,640),camera.position.z+rand(-620,-180));
        sh.vel.set(rand(-260,260),rand(-150,-90),rand(-40,60));
        sh.head.visible=sh.trail.visible=true;
        if(acCd('shootToast',240)&&typeof toast==='function')
          toast('🌠 ESTRELA CADENTE','Faz um pedido, diretor',2600);
      }
    }
    return;
  }
  sh.t+=dt;
  var life=1.15;
  if(sh.t>=life){sh.active=false;sh.head.visible=sh.trail.visible=false;return;}
  var k=sh.t/life;
  var px=sh.from.x+sh.vel.x*sh.t,py=sh.from.y+sh.vel.y*sh.t,
      pz=sh.from.z+sh.vel.z*sh.t;
  sh.head.position.set(px,py,pz);
  var fade=Math.sin(k*Math.PI);
  sh.head.material.opacity=fade;
  var pos=sh.trail.geometry.attributes.position;
  pos.array[0]=px;pos.array[1]=py;pos.array[2]=pz;
  pos.array[3]=px-sh.vel.x*0.42;pos.array[4]=py-sh.vel.y*0.42;
  pos.array[5]=pz-sh.vel.z*0.42;
  pos.needsUpdate=true;
  sh.trail.material.opacity=fade*0.8;
}

/* ============================================================
   ITEM 69 — eclipse solar raro: em dia de eclipse, no meio
   da manhã a lua cobre o sol, o dia escurece como entardecer,
   as estrelas aparecem e vem o aviso. Luz é escalada DEPOIS
   do ciclo do dia (que reaplica os valores todo frame).
   ============================================================ */
function acEclipseUpdate(dt){
  AC.eclipseNow=0;
  if(typeof gameMinutes==='undefined'||typeof DAY==='undefined')return;
  var h=((gameMinutes/60)%24+24)%24;
  if(AC.lastHour>20&&h<4){AC.dayCount++;AC.eclipseToast=false;}
  AC.lastHour=h;
  var amt=acEclipseAmount(h,acEclipseDay(AC.dayCount));
  if(amt<=0.01)return;
  AC.eclipseNow=amt;
  var dim=1-amt*0.86;
  if(typeof sunLight!=='undefined')sunLight.intensity*=dim;
  if(typeof hemiLight!=='undefined')hemiLight.intensity*=(1-amt*0.55);
  if(typeof ambLight!=='undefined')ambLight.intensity*=(1-amt*0.3);
  if(typeof skyMat!=='undefined'&&skyMat.uniforms){
    skyMat.uniforms.uSunVis.value*=(1-amt*0.94);
    skyMat.uniforms.uNight.value=clamp(skyMat.uniforms.uNight.value+amt*0.75,0,1);
  }
  if(typeof sun!=='undefined'&&sun)sun.material.opacity*=(1-amt*0.9);
  if(amt>0.35&&!AC.eclipseToast){
    AC.eclipseToast=true;
    if(typeof toast==='function')
      toast('🌑 ECLIPSE SOLAR','A lua cobriu o sol de Neon Bay — olha pro céu, diretor',5200);
  }
}

/* ============================================================
   ITEM 70 — relâmpago ilumina tudo: o flash direcional já
   existia (item 4); agora o raio aparece desenhado do céu ao
   chão e o clarão levanta a luz ambiente da cena inteira,
   prédio, rua e mar juntos, no ritmo dos flashes múltiplos.
   ============================================================ */
function acBoltBuild(){
  if(typeof THREE==='undefined')return;
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(10*3),3));
  AC.bolt=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xe8f1ff,
    transparent:true,opacity:0,fog:false,blending:THREE.AdditiveBlending}));
  AC.bolt.frustumCulled=false;AC.bolt.visible=false;scene.add(AC.bolt);
}
function acBoltUpdate(dt){
  if(!AC.bolt)return;
  var flashVal=0,storm=(typeof WEATHER!=='undefined')?WEATHER.storm:0;
  if(typeof RAIN!=='undefined'&&RAIN.flashPattern&&RAIN.flashPattern.length){
    var idx=Math.floor(RAIN.flashT/0.09);
    if(idx<RAIN.flashPattern.length)flashVal=RAIN.flashPattern[idx];
  }
  var illum=acBoltIllum(flashVal,storm);
  if(illum<=0.02){AC.bolt.visible=false;AC.boltT=0;return;}
  if(AC.boltT<=0){
    AC.boltT=0.5;
    /* redesenha o zigue-zague a cada descarga, perto da luz do flash */
    var bx=P.x+rand(-260,260),bz=P.z+rand(-260,-60);
    if(typeof RAIN!=='undefined'&&RAIN.flashLight){
      bx=RAIN.flashLight.position.x+rand(-40,40);
      bz=RAIN.flashLight.position.z+rand(-40,40);
    }
    var pos=AC.bolt.geometry.attributes.position;
    var x=bx,z=bz;
    for(var i=0;i<10;i++){
      var y=210-(210/9)*i;
      pos.array[i*3]=x;pos.array[i*3+1]=y;pos.array[i*3+2]=z;
      x+=rand(-13,13);z+=rand(-9,9);
    }
    pos.needsUpdate=true;
  }
  AC.boltT-=dt;
  AC.bolt.visible=true;
  AC.bolt.material.opacity=clamp(illum,0,1);
  /* clarão geral: ambiente + céu sobem juntos */
  if(typeof ambLight!=='undefined')ambLight.intensity+=illum*0.85;
  if(typeof hemiLight!=='undefined')hemiLight.intensity+=illum*0.7;
  if(typeof skyMat!=='undefined'&&skyMat.uniforms)
    skyMat.uniforms.uFlash.value=Math.max(skyMat.uniforms.uFlash.value,illum*0.8);
}

/* ---------- update principal do módulo 29 ---------- */
function updateAguaECeu(dt,time){
  if(typeof P==='undefined')return;
  AC.t+=dt;
  if(!AC.built){
    AC.built=true;
    acGrillBuild();acPoolBuild();acFallBuild();
    acShoreBuild();acSkyBuild();acBoltBuild();
  }
  acGrillUpdate(dt,time);
  acPoolUpdate(dt,time);
  acFallUpdate(dt,time);
  acShoreUpdate(dt,time);
  acSkyUpdate(dt,time);
  acEclipseUpdate(dt);
  acBoltUpdate(dt);
}
