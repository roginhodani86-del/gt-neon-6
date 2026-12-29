/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 27
   Rodada do diretor de 2026-12-26 (itens 51–60 da lista):
     ITEM 51 — pacote de sons REAIS novos e específicos (29
               arquivos baixados de fonte livre, Wikimedia
               Commons; nenhum sintetizado, nenhum ray tracing)
     ITEM 52 — sombra suave em tudo (PCFSoft + penumbra +
               recebe/projeta sombra onde faltava, por aparelho)
     ITEM 53 — iluminação global aproximada (luz rebatida do
               chão/céu/neon conforme onde o jogador está)
     ITEM 54 — névoa de calor subindo do asfalto quente
     ITEM 55 — poeira na terra seca (roda e pé levantam)
     ITEM 56 — lama no pneu e na roupa (gruda, espirra, lava)
     ITEM 57 — granizo em tempestade (bate no carro/teto/chão)
     ITEM 58 — vento carrega lixo e folha pela rua
     ITEM 59 — placa pendurada e toldo balançando no vento
     ITEM 60 — varal da Vila Seca com roupa viva no vento
   Carregado pelo index.html depois do 26 (escopo global).
   Só muda o que o diretor pediu: menu antigo, ESC, MODO/
   DETALHE/META FPS, missões e o final ficam intactos.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function avHeatAmount(day,sunset,rain,wet,cloud){
  /* calor só com sol alto, seco e céu aberto */
  return clamp(day*1.15-sunset*0.7-rain*1.4-wet*0.9-cloud*0.55,0,1);
}
function avDustAmount(surf,speed,wet,rain){
  if(surf!=='sand'&&surf!=='grass')return 0;
  var base=surf==='sand'?1:0.45;
  if(wet>0.8)return 0; /* chão encharcado não levanta poeira */
  return clamp(base*clamp((speed-2.2)/11,0,1)*(1-wet)*(1-rain),0,1);
}
function avMudRate(surf,speed,wet,rain){
  /* lama: terra/areia molhada andando ou dirigindo */
  if(surf!=='sand'&&surf!=='grass')return 0;
  var moisture=clamp(wet+rain*0.7,0,1);
  if(moisture<0.32)return 0;
  return clamp(moisture*clamp(speed/7,0.15,1.4),0,1);
}
function avHailActive(phase,storm,timer){
  return phase==='storm'&&storm>0.55&&timer>0;
}
function avWindSwing(wind,gust,phase,time){
  /* balanço pendular: amplitude e ritmo crescem com o vento */
  var amp=0.05+wind*0.34+gust*0.22;
  return Math.sin(time*(1.1+wind*1.9)+phase)*amp
       + Math.sin(time*(2.7+wind*3.1)+phase*1.7)*amp*0.32;
}
function avClothWave(wind,wet,phase,time){
  /* roupa molhada pesa: balança menos e mais devagar */
  var amp=(0.10+wind*0.55)*(1-wet*0.55);
  return Math.sin(time*(1.6+wind*2.6)*(1-wet*0.35)+phase)*amp;
}
function avGroundBounce(surf,night){
  /* cor da luz que o chão devolve (item 53) */
  var table={sand:[1.0,0.82,0.55],grass:[0.45,0.75,0.40],
    asphalt:[0.42,0.44,0.52],sidewalk:[0.62,0.60,0.58],
    pier:[0.55,0.42,0.30],water:[0.25,0.55,0.85]};
  var c=table[surf]||table.asphalt;
  var k=1-night*0.72;
  return[c[0]*k,c[1]*k,c[2]*k];
}
function avSoundVol(base,dist,maxD){
  if(dist>=maxD)return 0;
  return base*Math.pow(1-dist/maxD,1.35);
}
function avRegionId(x,z){
  if(typeof expRegionAt==='function'){
    var r=expRegionAt(x,z);if(r)return r.id;
  }
  return 'cidade';
}

/* ============================================================
   ITEM 51 — 29 sons REAIS novos (assets/sfx/), cada um com
   gatilho específico no mundo. Fonte: Wikimedia Commons.
   Gravity Sound CC BY 4.0: pebblesmetal, windleaves,
   windrustle, crunchyleaves, signhit, squeak, canhit,
   splashjump, birdchirp, bells, coins, gravelstep,
   graveland, woodbridge, sandal, watertap, polehit, rocks.
   CC BY-SA: hail (Amrithraj), cricket (Thatcher), frog
   (MichaeltheFox8621), trainbell (VincentLR), campfire
   (Glaneur de sons, CC BY 3.0), metalclang (Camshaft64).
   Domínio público/CC0: rooster (alys), cashregister,
   wetsteps (tball74), birdsong (ezwa), bikebell
   (Soundscape_Leuphana, CC0). Recortados/normalizados,
   nada sintetizado. Registrados no SOUND_URLS do módulo 07:
   o carregamento espaçado depois do menu continua valendo.
   ============================================================ */
var AV_SOUNDS=['hail','pebblesmetal','windleaves','windrustle',
  'crunchyleaves','signhit','squeak','canhit','splashjump',
  'birdchirp','bells','coins','gravelstep','graveland',
  'woodbridge','sandal','rooster','cricket','frog','bikebell',
  'cashregister','trainbell','campfire','wetsteps','metalclang',
  'birdsong','watertap','polehit','rocks'];
if(typeof SOUND_URLS!=='undefined'){
  AV_SOUNDS.forEach(function(n){SOUND_URLS[n]='assets/sfx/'+n+'.mp3';});
}
var AV={t:0,loops:{},cd:{},moneySeen:null,stepAcc:0,wasAir:false,
  wasSwim:false,phaseSeen:'',hailTimer:0,hailCd:rand(50,110),
  mud:0,mudToast:false,dustAcc:0,giT:0,shadowDone:false,
  litter:[],signs:[],clothes:[],cyclist:null,built:false};
function avMax(){return typeof SETTINGS!=='undefined'&&SETTINGS.atmosphereLife==='max';}
function avScale(){ /* quantidade pelo aparelho; máximo no Experimentais */
  if(avMax())return 1.6;
  if(typeof PERF!=='undefined'&&PERF.weak)return 0.45;
  if(typeof PERF!=='undefined'&&PERF.mobile)return 0.7;
  return 1;
}
function avPlay(name,x,z,base,maxD,rate,offset,dur){
  if(typeof AC==='undefined'||!AC||typeof sampleBufs==='undefined'||!sampleBufs[name])return;
  var d=(x===null)?0:dist2d(P.x,P.z,x,z);
  var vol=avSoundVol(base,d,maxD||60);
  if(vol<0.008)return;
  if(x!==null&&typeof playRealSlice==='function'&&dur)
    playRealSlice(name,vol,rate||1,offset||0,dur,panFor(x,z),d>30?2600:9000);
  else if(typeof playSample==='function')
    playSample(name,vol,false,0,0,rate||1,dur||0);
}
function avLoop(name,target){
  /* loop real com volume perseguindo o alvo (some sem corte) */
  if(typeof AC==='undefined'||!AC||typeof sampleBufs==='undefined'||!sampleBufs[name])return;
  var L=AV.loops[name];
  if(!L){
    if(target<0.004)return;
    var node=playSample(name,0.0001,true,0.6);
    if(!node)return;
    L=AV.loops[name]={node:node,vol:0};
  }
  L.vol=lerp(L.vol,target,0.06);
  try{L.node.gain.gain.setTargetAtTime(Math.max(L.vol,0.0001),AC.currentTime,0.25);}catch(e){}
  if(L.vol<0.003&&target<0.004){
    try{L.node.src.stop();}catch(e){}
    delete AV.loops[name];
  }
}
function avCd(key,seconds){
  if(AV.t<(AV.cd[key]||0))return false;
  AV.cd[key]=AV.t+seconds;return true;
}

/* ============================================================
   ITEM 52 — sombra suave em tudo. O PCFSoft já existia; o que
   faltava: muita malha não recebia nem projetava sombra (só
   o blob de contato segurava), a caixa da sombra era larga
   demais (texel grosso = borda serrilhada) e a penumbra era
   curta. Agora: varredura única ligando recebe/projeta por
   tamanho e material (transparente/brilhante fora), caixa
   mais justa no PC, raio de penumbra maior e normalBias pra
   não dar acne nem sombra descolada do pé. Celular fraco
   mantém o degrau dele — sombra de contato continua sempre.
   ============================================================ */
function avSoftShadows(){
  if(AV.shadowDone||typeof scene==='undefined')return AV.shadowStats||null;
  AV.shadowDone=true;
  var stats={cast:0,receive:0,seen:0};
  var weak=(typeof PERF!=='undefined'&&(PERF.weak||PERF.mobile));
  try{
    scene.traverse(function(o){
      if(!o.isMesh||!o.geometry||!o.material)return;
      stats.seen++;
      var mats=Array.isArray(o.material)?o.material:[o.material];
      var lit=mats.some(function(m){
        return m&&(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial);
      });
      var transparent=mats.some(function(m){return m&&m.transparent;});
      if(!lit||transparent)return;
      if(!o.receiveShadow){o.receiveShadow=true;stats.receive++;}
      if(o.castShadow)return;
      if(weak&&!avMax())return; /* celular: projetar continua seletivo */
      var g=o.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      var r=g.boundingSphere?g.boundingSphere.radius:0;
      var s=Math.max(o.scale.x,o.scale.y,o.scale.z)||1;
      /* nem grão de areia (custo) nem chão/montanha (sombra falsa) */
      if(r*s>0.22&&r*s<46){o.castShadow=true;stats.cast++;}
    });
  }catch(e){}
  if(typeof renderer!=='undefined'&&typeof THREE!=='undefined')
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if(typeof sunLight!=='undefined'&&sunLight.shadow){
    sunLight.shadow.radius=weak?2.5:4.5;      /* penumbra mais larga */
    sunLight.shadow.bias=-0.00018;
    if('normalBias' in sunLight.shadow)sunLight.shadow.normalBias=0.06;
    if(!weak){ /* caixa justa = texel fino = borda suave de verdade */
      var half=avMax()?58:68;
      sunLight.shadow.camera.left=-half;sunLight.shadow.camera.right=half;
      sunLight.shadow.camera.top=half;sunLight.shadow.camera.bottom=-half;
      sunLight.shadow.camera.updateProjectionMatrix();
    }
  }
  AV.shadowStats=stats;
  return stats;
}

/* ============================================================
   ITEM 53 — iluminação global aproximada: duas luzes de
   rebote sem sombra (baratas) cuja cor/intensidade seguem o
   chão sob o jogador (areia quente, grama verde, água azul,
   asfalto cinza) e o céu/neon da hora. Parede virada pra
   rua de areia ganha o tom da areia; à noite perto da praça
   o rebote fica rosa de neon. Sem ray tracing (o diretor
   trocou o item 51 justamente por isso).
   ============================================================ */
var AV_GI=null;
function avGiBuild(){
  if(AV_GI||typeof scene==='undefined'||typeof THREE==='undefined')return AV_GI;
  var bounce=new THREE.DirectionalLight(0xffffff,0);
  bounce.position.set(0,-1,0); /* vem de baixo: é o chão devolvendo */
  scene.add(bounce);scene.add(bounce.target);
  var sky=new THREE.HemisphereLight(0xbfe0ff,0x554433,0);
  scene.add(sky);
  AV_GI={bounce:bounce,sky:sky};
  return AV_GI;
}
function avGiUpdate(dt){
  var gi=avGiBuild();if(!gi||typeof P==='undefined')return;
  AV.giT-=dt;if(AV.giT>0)return;AV.giT=0.4; /* 2,5×/s basta */
  var surf=(typeof surfaceAt==='function')?surfaceAt(P.x,P.z):'asphalt';
  if(typeof isWater==='function'&&isWater(P.x,P.z))surf='water';
  var night=(typeof DAY!=='undefined')?DAY.night:0;
  var day=(typeof DAY!=='undefined')?DAY.day:1;
  var c=avGroundBounce(surf,night);
  /* rebote de neon à noite perto da praça/avenidas */
  var neon=0;
  if(night>0.35&&typeof PLAZA!=='undefined'){
    var dp=dist2d(P.x,P.z,PLAZA.x,PLAZA.z);
    neon=clamp(1-dp/190,0,1)*night;
    c=[lerp(c[0],1.0,neon*0.7),lerp(c[1],0.35,neon*0.7),lerp(c[2],0.75,neon*0.7)];
  }
  var strength=(0.16+day*0.30+neon*0.22)*(avMax()?1.35:1);
  gi.bounce.color.setRGB(c[0],c[1],c[2]);
  gi.bounce.intensity=strength;
  gi.bounce.position.set(P.x,P.y-8,P.z);
  gi.bounce.target.position.set(P.x,P.y+6,P.z);
  gi.sky.color.setRGB(0.62+day*0.3,0.72+day*0.24,0.95);
  gi.sky.groundColor.setRGB(c[0]*0.8,c[1]*0.8,c[2]*0.8);
  gi.sky.intensity=0.10+day*0.16;
}

/* ---------- pool de partículas perto do jogador (54/55/57) ---------- */
function avPool(n,color,size,opacity,additive){
  var geo=new THREE.BufferGeometry();
  var pos=new Float32Array(n*3);
  for(var i=0;i<n;i++)pos[i*3+1]=-999;
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  var mat=new THREE.PointsMaterial({color:color,size:size,transparent:true,
    opacity:opacity,depthWrite:false,sizeAttenuation:true,
    blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
  var pts=new THREE.Points(geo,mat);
  pts.frustumCulled=false;pts.renderOrder=6;
  scene.add(pts);
  return{pts:pts,pos:pos,vel:new Float32Array(n*3),life:new Float32Array(n),
    max:new Float32Array(n),n:n,cursor:0,mat:mat};
}
function avSpawn(pool,x,y,z,vx,vy,vz,life){
  var i=pool.cursor;pool.cursor=(pool.cursor+1)%pool.n;
  pool.pos[i*3]=x;pool.pos[i*3+1]=y;pool.pos[i*3+2]=z;
  pool.vel[i*3]=vx;pool.vel[i*3+1]=vy;pool.vel[i*3+2]=vz;
  pool.life[i]=life;pool.max[i]=life;
  return i;
}
function avPoolStep(pool,dt,grav,drag,windK){
  var any=false;
  for(var i=0;i<pool.n;i++){
    if(pool.life[i]<=0)continue;
    any=true;pool.life[i]-=dt;
    if(pool.life[i]<=0){pool.pos[i*3+1]=-999;continue;}
    pool.vel[i*3+1]+=grav*dt;
    var dr=Math.max(0,1-drag*dt);
    pool.vel[i*3]*=dr;pool.vel[i*3+2]*=dr;
    if(windK&&typeof WEATHER!=='undefined'){
      pool.vel[i*3]+=WEATHER.windX*windK*dt;
      pool.vel[i*3+2]+=WEATHER.windZ*windK*dt;
    }
    pool.pos[i*3]+=pool.vel[i*3]*dt;
    pool.pos[i*3+1]+=pool.vel[i*3+1]*dt;
    pool.pos[i*3+2]+=pool.vel[i*3+2]*dt;
  }
  pool.pts.geometry.attributes.position.needsUpdate=true;
  pool.pts.visible=any;
  return any;
}
var AV_P=null;
function avPools(){
  if(AV_P||typeof THREE==='undefined'||typeof scene==='undefined')return AV_P;
  var s=avScale();
  AV_P={
    heat:avPool(Math.round(90*s)+20,0xfff4e0,1.5,0.10,true),
    dust:avPool(Math.round(240*s)+40,0xc9a06a,0.85,0.34,false),
    hail:avPool(Math.round(420*s)+60,0xf4faff,0.16,0.95,false),
    mud:avPool(Math.round(160*s)+30,0x5a3d22,0.22,0.9,false)
  };
  return AV_P;
}

/* ============================================================
   ITEM 54 — névoa de calor: tremulação subindo do asfalto
   quente ao meio-dia seco (sol alto, sem chuva, chão seco).
   Partículas claras e lentas ondulando sobre a pista à
   frente do jogador; some no entardecer/chuva/molhado.
   ============================================================ */
function avHeatUpdate(dt,time){
  var pools=avPools();if(!pools)return;
  var day=(typeof DAY!=='undefined')?DAY.day:0;
  var sunset=(typeof DAY!=='undefined')?DAY.sunset:0;
  var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
  var wet=(typeof WET!=='undefined')?WET.level:0;
  var cloud=(typeof WEATHER!=='undefined')?WEATHER.cloud:0;
  var heat=avHeatAmount(day,sunset,rain,wet,cloud);
  var surf=(typeof surfaceAt==='function')?surfaceAt(P.x,P.z):'';
  if(heat>0.25&&(surf==='asphalt'||surf==='sidewalk')&&P.started){
    var n=Math.round(heat*3*avScale());
    for(var i=0;i<n;i++){
      var a=rand(0,6.283),r=rand(4,34);
      var x=P.x+Math.sin(a)*r,z=P.z+Math.cos(a)*r;
      if(typeof surfaceAt==='function'&&surfaceAt(x,z)!=='asphalt')continue;
      var gy=groundHeight(x,z);
      avSpawn(pools.heat,x,gy+0.25,z,rand(-0.25,0.25),rand(0.7,1.5),rand(-0.25,0.25),rand(1.1,2.1));
    }
  }
  pools.heat.mat.opacity=0.05+heat*0.10;
  /* ondulação lateral = o ar tremendo */
  for(var j=0;j<pools.heat.n;j++){
    if(pools.heat.life[j]>0)
      pools.heat.pos[j*3]+=Math.sin(time*7+j*1.7)*0.55*dt;
  }
  avPoolStep(pools.heat,dt,0.35,0.4,0.12);
}

/* ============================================================
   ITEM 55 — poeira na terra seca: roda e pé levantam nuvem
   bege na Vila Seca/terra/areia seca, mais forte acelerando
   e derrapando; chuva ou chão molhado matam a poeira.
   Carro do trânsito perto também levanta a dele.
   ============================================================ */
function avDustAt(x,z,speed,heading,amount){
  var pools=avPools();if(!pools||amount<=0.02)return;
  var gy=groundHeight(x,z);
  var n=Math.max(1,Math.round(amount*4*avScale()));
  for(var i=0;i<n;i++){
    var back=rand(0.6,1.8);
    avSpawn(pools.dust,
      x-Math.sin(heading)*back+rand(-0.7,0.7),gy+rand(0.15,0.7),
      z-Math.cos(heading)*back+rand(-0.7,0.7),
      -Math.sin(heading)*speed*rand(0.12,0.3)+rand(-0.6,0.6),
      rand(0.5,1.6),-Math.cos(heading)*speed*rand(0.12,0.3)+rand(-0.6,0.6),
      rand(0.9,2.2));
  }
}
function avDustUpdate(dt){
  var pools=avPools();if(!pools)return;
  var wet=(typeof WET!=='undefined')?WET.level:0;
  var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
  if(P.started){
    var surf=P.surface||((typeof surfaceAt==='function')?surfaceAt(P.x,P.z):'');
    var speed=P.inCar?Math.abs(P.inCar.speed):P.speed;
    var amt=avDustAmount(surf,speed,wet,rain);
    AV.dustAcc+=amt*dt*22;
    while(AV.dustAcc>=1){AV.dustAcc-=1;
      avDustAt(P.x,P.z,speed,P.heading,Math.max(amt,0.25));}
    /* trânsito perto em terra também levanta poeira */
    if(typeof cars!=='undefined'&&avCd('dustCars',0.35)){
      for(var i=0;i<cars.length;i++){
        var c=cars[i];
        if(!c||c===P.inCar||Math.abs(c.speed||0)<6)continue;
        if(dist2d(P.x,P.z,c.x,c.z)>55)continue;
        var cs=(typeof surfaceAt==='function')?surfaceAt(c.x,c.z):'';
        var ca=avDustAmount(cs,Math.abs(c.speed),wet,rain);
        if(ca>0.1)avDustAt(c.x,c.z,Math.abs(c.speed),c.heading,ca*0.8);
      }
    }
  }
  avPoolStep(pools.dust,dt,-0.55,0.85,0.55);
}

/* ============================================================
   ITEM 57 — granizo: em tempestade forte pode cair episódio
   de 25–45 s de pedra de gelo: cai inclinado no vento, bate
   no chão e quica, faz barulho real no teto do carro
   (pebblesmetal) e o fundo de granizo de verdade (hail),
   deixa mancha branca no chão que derrete, pedestre corre
   pra cobertura (guarda-chuva do item 13 ajuda) e a direção
   fica escorregadia de leve. Sem dano injusto: no máximo
   susto e toast — o diretor não pediu granizo matando.
   ============================================================ */
var AV_HAIL_PATCHES=[];
function avHailUpdate(dt,time){
  var pools=avPools();if(!pools)return;
  var phase=(typeof WEATHER!=='undefined')?WEATHER.phase:'clear';
  var storm=(typeof WEATHER!=='undefined')?WEATHER.storm:0;
  if(AV.hailTimer>0)AV.hailTimer-=dt;
  else{
    AV.hailCd-=dt;
    if(phase==='storm'&&storm>0.55&&AV.hailCd<=0&&P.started){
      AV.hailTimer=rand(25,45);AV.hailCd=rand(140,260);
      toast('🧊 GRANIZO!','Pedra de gelo caindo em Neon Bay — procura cobertura, sócio',4200);
    }
  }
  var active=avHailActive(phase,storm,AV.hailTimer)&&P.started;
  avLoop('hail',active?(P.inCar?0.34:0.5):0);
  if(active){
    var n=Math.round(26*avScale());
    for(var i=0;i<n;i++){
      var x=P.x+rand(-26,26),z=P.z+rand(-26,26);
      avSpawn(pools.hail,x,P.y+rand(14,22),z,
        (typeof WEATHER!=='undefined'?WEATHER.windX:0)*0.85,
        rand(-19,-14),(typeof WEATHER!=='undefined'?WEATHER.windZ:0)*0.85,
        rand(1.2,1.9));
    }
    /* pedra batendo no teto/lataria: fatias da gravação real */
    if(P.inCar&&avCd('hailCar',0.55))
      avPlay('pebblesmetal',P.x,P.z,0.5,30,rand(0.9,1.25),rand(0,1.6),0.5);
    else if(avCd('hailGround',0.8))
      avPlay('pebblesmetal',P.x+rand(-8,8),P.z+rand(-8,8),0.3,34,rand(0.8,1.1),rand(0,1.8),0.45);
    /* mancha branca acumulando e derretendo */
    if(avCd('hailPatch',1.6)&&AV_HAIL_PATCHES.length<26&&typeof THREE!=='undefined'){
      var px=P.x+rand(-20,20),pz=P.z+rand(-20,20);
      var patch=new THREE.Mesh(new THREE.CircleGeometry(rand(1.2,2.6),14),
        new THREE.MeshBasicMaterial({color:0xf2f8ff,transparent:true,opacity:0.5,depthWrite:false}));
      patch.rotation.x=-Math.PI/2;
      patch.position.set(px,groundHeight(px,pz)+0.05,pz);
      patch.renderOrder=2;scene.add(patch);
      AV_HAIL_PATCHES.push({mesh:patch,life:rand(35,70)});
    }
    /* pedestre perto corre pra cobertura */
    if(typeof peds!=='undefined'&&avCd('hailPeds',1.2)){
      peds.forEach(function(ped){
        if(ped&&dist2d(P.x,P.z,ped.x,ped.z)<42)ped.hailRun=4;
      });
    }
  }
  /* quique no chão: inverte e perde força uma vez */
  for(var j=0;j<pools.hail.n;j++){
    if(pools.hail.life[j]<=0)continue;
    var gy=groundHeight(pools.hail.pos[j*3],pools.hail.pos[j*3+2]);
    if(pools.hail.pos[j*3+1]<=gy+0.06&&pools.hail.vel[j*3+1]<0){
      pools.hail.pos[j*3+1]=gy+0.06;
      pools.hail.vel[j*3+1]=rand(1.2,3.2);
      pools.hail.vel[j*3]*=0.45;pools.hail.vel[j*3+2]*=0.45;
      pools.hail.life[j]=Math.min(pools.hail.life[j],0.45);
    }
  }
  avPoolStep(pools.hail,dt,-6,0.02,0);
  for(var k=AV_HAIL_PATCHES.length-1;k>=0;k--){
    var hp=AV_HAIL_PATCHES[k];hp.life-=dt;
    hp.mesh.material.opacity=clamp(hp.life/30,0,1)*0.5;
    if(hp.life<=0){scene.remove(hp.mesh);AV_HAIL_PATCHES.splice(k,1);}
  }
  AV.hailActive=active;
}

/* ============================================================
   ITEM 56 — lama no pneu e na roupa: terra/areia molhada
   gruda (nível sobe andando/dirigindo), espirra marrom da
   roda e do pé, deixa rastro de pegada/rodada escura, suja
   a lateral do carro do jogador e a barra da roupa; lava
   entrando na água, na chuva limpa em asfalto ou com o
   tempo seco. Passo na lama faz o som molhado real
   (wetsteps) e o carro patina um tiquinho a mais.
   ============================================================ */
var AV_MUD_TRAIL=[];
function avMudUpdate(dt){
  var pools=avPools();if(!pools)return;
  var wet=(typeof WET!=='undefined')?WET.level:0;
  var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
  if(!P.started){avPoolStep(pools.mud,dt,-9,0.4,0);return;}
  var surf=P.surface||((typeof surfaceAt==='function')?surfaceAt(P.x,P.z):'');
  var speed=P.inCar?Math.abs(P.inCar.speed):P.speed;
  var rate=avMudRate(surf,speed,wet,rain);
  var inWater=(typeof isWater==='function'&&isWater(P.x,P.z));
  if(rate>0&&speed>0.6){
    AV.mud=clamp(AV.mud+rate*dt*0.10,0,1);
    if(AV.mud>0.35&&!AV.mudToast){
      AV.mudToast=true;
      toast('🟤 LAMA!','Grudou no pneu e na roupa — água ou chuva limpa, sócio',3600);
    }
    /* espirro marrom da roda/pé */
    if(avCd('mudSpray',0.14)){
      var gy=groundHeight(P.x,P.z);
      var n=Math.round(2+rate*5*avScale());
      for(var i=0;i<n;i++){
        avSpawn(pools.mud,P.x+rand(-0.8,0.8),gy+0.25,P.z+rand(-0.8,0.8),
          -Math.sin(P.heading)*speed*rand(0.15,0.4)+rand(-1,1),
          rand(1,3.2),-Math.cos(P.heading)*speed*rand(0.15,0.4)+rand(-1,1),
          rand(0.4,0.9));
      }
    }
    /* rastro escuro no chão */
    if(avCd('mudTrail',0.5)&&AV_MUD_TRAIL.length<40&&typeof THREE!=='undefined'){
      var tr=new THREE.Mesh(new THREE.CircleGeometry(P.inCar?0.85:0.34,10),
        new THREE.MeshBasicMaterial({color:0x4a3018,transparent:true,opacity:0.55,depthWrite:false}));
      tr.rotation.x=-Math.PI/2;
      tr.position.set(P.x,groundHeight(P.x,P.z)+0.04,P.z);
      tr.renderOrder=2;scene.add(tr);
      AV_MUD_TRAIL.push({mesh:tr,life:26});
    }
  }else if(inWater){
    AV.mud=clamp(AV.mud-dt*0.25,0,1); /* lavou no mar/lago */
  }else if(rain>0.25&&surf==='asphalt'){
    AV.mud=clamp(AV.mud-dt*0.05,0,1); /* chuva no asfalto enxágua */
  }else{
    AV.mud=clamp(AV.mud-dt*0.008,0,1); /* seca e cai aos poucos */
  }
  if(AV.mud<0.1)AV.mudToast=false;
  /* lateral do carro do jogador suja de verdade */
  var car=P.inCar;
  if(car&&car.mesh){
    if(!car._mudPlanes&&typeof THREE!=='undefined'){
      car._mudPlanes=[];
      [-1,1].forEach(function(sd){
        var mp=new THREE.Mesh(new THREE.PlaneGeometry(3.4,0.62),
          new THREE.MeshBasicMaterial({color:0x5a3d22,transparent:true,opacity:0,depthWrite:false}));
        mp.position.set(sd*0.96,0.42,0);mp.rotation.y=sd>0?Math.PI/2:-Math.PI/2;
        mp.renderOrder=3;car.mesh.add(mp);car._mudPlanes.push(mp);
      });
    }
    if(car._mudPlanes)car._mudPlanes.forEach(function(mp){
      mp.material.opacity=AV.mud*0.62;
    });
  }
  avPoolStep(pools.mud,dt,-9.5,0.35,0.15);
  for(var k=AV_MUD_TRAIL.length-1;k>=0;k--){
    var mt=AV_MUD_TRAIL[k];mt.life-=dt;
    mt.mesh.material.opacity=clamp(mt.life/18,0,1)*0.55;
    if(mt.life<=0){scene.remove(mt.mesh);AV_MUD_TRAIL.splice(k,1);}
  }
}

/* ============================================================
   ITEM 58 — vento carrega lixo e folha: papel, sacola, copo
   e latinha rolam/tombam pela rua perto do jogador seguindo
   o mesmo vento das árvores/roupa (WEATHER), sobem na
   rajada, encostam em parede/meio-fio e a latinha faz o som
   real de lata (canhit) quando bate perto. Nasce a favor do
   vento e recicla longe — nada de lixo infinito no mapa.
   ============================================================ */
function avLitterBuild(){
  if(AV.litter.length||typeof THREE==='undefined'||typeof scene==='undefined')return;
  var kinds=[
    {geo:new THREE.PlaneGeometry(0.42,0.3),col:0xf4f1e6,kind:'papel'},
    {geo:new THREE.PlaneGeometry(0.5,0.42),col:0xdfe9f2,kind:'sacola'},
    {geo:new THREE.CylinderGeometry(0.07,0.055,0.16,8),col:0xe8e2d4,kind:'copo'},
    {geo:new THREE.CylinderGeometry(0.05,0.05,0.13,10),col:0xc23b3b,kind:'lata'},
    {geo:new THREE.PlaneGeometry(0.3,0.22),col:0xd8b25a,kind:'folha'}
  ];
  var n=Math.round(34*avScale());
  for(var i=0;i<n;i++){
    var def=kinds[i%kinds.length];
    var mesh=new THREE.Mesh(def.geo,new THREE.MeshStandardMaterial({
      color:def.col,roughness:0.9,side:THREE.DoubleSide}));
    mesh.castShadow=true;
    scene.add(mesh);
    AV.litter.push({mesh:mesh,kind:def.kind,x:0,z:0,y:0,vx:0,vz:0,
      spin:rand(0,6.28),phase:rand(0,6.28),seeded:false});
  }
}
function avLitterSeed(L,upwind){
  var ang=(typeof WEATHER!=='undefined')?WEATHER.angle:0;
  var r=upwind?rand(28,46):rand(6,30);
  var a=rand(0,6.283);
  L.x=P.x+Math.sin(a)*r-(upwind?Math.cos(ang)*22:0);
  L.z=P.z+Math.cos(a)*r-(upwind?Math.sin(ang)*22:0);
  L.y=groundHeight(L.x,L.z)+0.12;
  L.vx=0;L.vz=0;L.seeded=true;
}
function avLitterUpdate(dt,time){
  avLitterBuild();if(!AV.litter.length||!P.started)return;
  var wind=(typeof WEATHER!=='undefined')?WEATHER.gust:0.2;
  var wx=(typeof WEATHER!=='undefined')?WEATHER.windX:1;
  var wz=(typeof WEATHER!=='undefined')?WEATHER.windZ:0;
  AV.litter.forEach(function(L){
    if(!L.seeded||dist2d(P.x,P.z,L.x,L.z)>85)avLitterSeed(L,true);
    var lift=(L.kind==='lata'||L.kind==='copo')?0.25:1;
    var target=wind*(L.kind==='lata'?2.2:4.6)*lift;
    L.vx=lerp(L.vx,wx*0.62*target/2.2,dt*1.6);
    L.vz=lerp(L.vz,wz*0.62*target/2.2,dt*1.6);
    /* rajada levanta papel/sacola/folha; lata só rola */
    var hop=(L.kind==='papel'||L.kind==='sacola'||L.kind==='folha')
      ?Math.max(0,Math.sin(time*1.9+L.phase))*wind*1.15:0;
    L.x+=L.vx*dt;L.z+=L.vz*dt;
    var gy=groundHeight(L.x,L.z);
    L.y=lerp(L.y,gy+0.12+hop,dt*5);
    L.spin+=dt*(2+wind*9)*(L.kind==='lata'?1.7:1);
    L.mesh.position.set(L.x,L.y,L.z);
    L.mesh.rotation.set(L.spin,L.phase+time*wind*1.4,L.spin*0.7);
    if(L.kind==='lata'&&wind>0.55&&dist2d(P.x,P.z,L.x,L.z)<16&&avCd('canHit',2.6))
      avPlay('canhit',L.x,L.z,0.4,26,rand(0.9,1.15),rand(0,3.5),0.7);
  });
  /* farfalhar real na rajada perto de árvore/praça */
  if(wind>0.62&&avCd('windRustle',7))
    avPlay('windrustle',P.x+rand(-14,14),P.z+rand(-14,14),0.4,44,rand(0.92,1.08),0,2.6);
  avLoop('windleaves',(wind>0.5&&P.started)?clamp((wind-0.5)*0.55,0,0.3):0);
}

/* ============================================================
   ITEM 59 — placa e toldo balançando: toldo e plaquinha
   ABERTO das 8 vitrines (registro SWING_AWNINGS do módulo
   22) tremem/levantam na rajada, e placas penduradas novas
   nos postes da praça balançam como pêndulo, rangendo
   (squeak) e batendo (signhit) no vento forte.
   ============================================================ */
function avSignsBuild(){
  if(AV.signs.length||typeof THREE==='undefined'||typeof scene==='undefined')return;
  var defs=[
    {txt:'PRAIA NEON →',col:'#0d5c3a',x:PLAZA.x-16,z:PLAZA.z+14,rot:0.4},
    {txt:'← METRÔ',col:'#1c3a6e',x:PLAZA.x+18,z:PLAZA.z-10,rot:-0.5},
    {txt:'CAFÉ NEON',col:'#7a1440',x:PLAZA.x-24,z:PLAZA.z-18,rot:0.9},
    {txt:'PORTO ALTO ↑',col:'#5a3a12',x:-108,z:-196,rot:0},
    {txt:'VILA SECA ←',col:'#6e4a1e',x:-616,z:-752,rot:Math.PI/2}
  ];
  defs.forEach(function(def,i){
    var gy=groundHeight(def.x,def.z);
    var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,3.6,8),
      stdMat(0x3a3f52,0.5,0.6));
    pole.position.set(def.x,gy+1.8,def.z);pole.castShadow=true;scene.add(pole);
    var arm=new THREE.Mesh(new THREE.BoxGeometry(1.7,0.08,0.08),stdMat(0x3a3f52,0.5,0.6));
    arm.position.set(def.x,gy+3.45,def.z);arm.rotation.y=def.rot;scene.add(arm);
    var pivot=new THREE.Group();
    pivot.position.set(def.x,gy+3.42,def.z);pivot.rotation.y=def.rot;
    scene.add(pivot);
    var tex=canvasTex(512,160,function(g){
      g.fillStyle=def.col;g.fillRect(0,0,512,160);
      g.strokeStyle='#ffffff';g.lineWidth=8;g.strokeRect(10,10,492,140);
      g.fillStyle='#ffffff';g.font='900 58px Arial';g.textAlign='center';
      g.fillText(def.txt,256,102);
    });
    tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
    var board=new THREE.Mesh(new THREE.BoxGeometry(1.55,0.5,0.05),
      new THREE.MeshStandardMaterial({map:tex,roughness:0.7}));
    board.position.y=-0.62;board.castShadow=true;pivot.add(board);
    [-0.6,0.6].forEach(function(off){
      var chain=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,0.38,5),
        stdMat(0x22242e,0.4,0.8));
      chain.position.set(off,-0.19,0);pivot.add(chain);
    });
    AV.signs.push({pivot:pivot,x:def.x,z:def.z,phase:i*1.93});
  });
}
function avSignsUpdate(dt,time){
  avSignsBuild();
  var wind=(typeof WEATHER!=='undefined')?WEATHER.wind:0.2;
  var gust=(typeof WEATHER!=='undefined')?WEATHER.gust:0.2;
  AV.signs.forEach(function(s){
    var d=dist2d(P.x,P.z,s.x,s.z);
    if(d>130)return;
    s.pivot.rotation.x=avWindSwing(wind,gust,s.phase,time);
    s.pivot.rotation.z=avWindSwing(wind*0.6,gust,s.phase+2.1,time*0.83)*0.6;
    if(wind>0.55&&d<24&&avCd('signSqueak'+s.phase,rand(4,8)))
      avPlay('squeak',s.x,s.z,0.32,30,rand(0.85,1.05),rand(0,1.4),0.9);
    if(gust>0.85&&d<20&&avCd('signHit'+s.phase,rand(5,9)))
      avPlay('signhit',s.x,s.z,0.4,30,rand(0.9,1.1),rand(0,2.4),0.8);
  });
  if(typeof SWING_AWNINGS!=='undefined'){
    SWING_AWNINGS.forEach(function(a){
      if(dist2d(P.x,P.z,a.x,a.z)>120)return;
      var flap=Math.sin(time*(2.2+wind*4.5)+a.phase)*(0.015+wind*0.075)
              +Math.sin(time*7.3+a.phase*2)*gust*0.03;
      a.awn.rotation.x=0.42+flap;
      a.edge.rotation.x=flap*1.8;
      a.edge.position.y=3.1+0.13+Math.sin(time*(2.2+wind*4.5)+a.phase)*wind*0.05;
      a.sign.rotation.z=0.045+avWindSwing(wind*0.8,gust,a.phase,time)*0.55;
    });
  }
}

/* ============================================================
   ITEM 60 — varal da Vila Seca vivo: nas 21 casas (registro
   CLOTHESLINE_SPECS do módulo 18) o fio cede no meio, a
   roupa colorida (camisa, lençol, calça, vestido) balança
   e ondula no vento com prendedor, pesa e quase para na
   chuva, e farfalha com som real de tecido/folha perto.
   Só monta/atualiza perto do jogador (streaming do item 50).
   ============================================================ */
function avClothesBuild(){
  if(AV.clothes.length||typeof THREE==='undefined'||typeof scene==='undefined')return;
  if(typeof CLOTHESLINE_SPECS==='undefined')return;
  var cols=[0xff5a7a,0x22d3ee,0xffd23e,0xffffff,0x37e08b,0xff8ac2,0x2a6ad8,0xff7a3e];
  CLOTHESLINE_SPECS.forEach(function(spec,li){
    var gy=groundHeight(spec.x,spec.z);
    var group=new THREE.Group();
    group.position.set(spec.x,gy,spec.z);group.rotation.y=spec.rot;
    scene.add(group);
    /* fio com barriga no meio */
    var pts=[];
    for(var i=0;i<=12;i++){
      var t=i/12;
      pts.push(new THREE.Vector3(-spec.len/2+spec.len*t,
        2.18-Math.sin(t*Math.PI)*0.22,0));
    }
    var line=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({color:0xe8e8e8}));
    group.add(line);
    var pieces=[];
    var n=4+(li%4);
    for(var j=0;j<n;j++){
      var t2=(j+0.5)/n;
      var cw=0.55+((li*7+j*13)%10)/22,ch=0.6+((li*5+j*11)%10)/18;
      var pivot=new THREE.Group();
      pivot.position.set(-spec.len/2+spec.len*t2,
        2.18-Math.sin(t2*Math.PI)*0.22,0);
      group.add(pivot);
      var cloth=new THREE.Mesh(new THREE.PlaneGeometry(cw,ch,4,3),
        new THREE.MeshStandardMaterial({color:cols[(li+j)%cols.length],
          roughness:0.95,side:THREE.DoubleSide}));
      cloth.position.y=-ch/2;cloth.castShadow=true;pivot.add(cloth);
      [-cw/2+0.06,cw/2-0.06].forEach(function(off){
        var pin=new THREE.Mesh(new THREE.BoxGeometry(0.045,0.11,0.045),
          stdMat(0xd8b25a,0.8));
        pin.position.set(off,-0.03,0);pivot.add(pin);
      });
      pieces.push({pivot:pivot,cloth:cloth,phase:li*1.31+j*0.87,
        basePos:cloth.geometry.attributes.position.array.slice()});
    }
    group.visible=false;
    AV.clothes.push({group:group,x:spec.x,z:spec.z,pieces:pieces});
  });
}
function avClothesUpdate(dt,time){
  avClothesBuild();if(!AV.clothes.length)return;
  var wind=(typeof WEATHER!=='undefined')?WEATHER.wind:0.2;
  var rain=(typeof RAIN!=='undefined')?RAIN.intensity:0;
  AV.clothes.forEach(function(line){
    var d=dist2d(P.x,P.z,line.x,line.z);
    var show=d<150;
    if(line.group.visible!==show)line.group.visible=show;
    if(!show||d>95)return;
    line.pieces.forEach(function(pc){
      pc.pivot.rotation.x=avClothWave(wind,rain,pc.phase,time);
      pc.pivot.rotation.z=Math.sin(time*1.3+pc.phase)*0.05*(1+wind);
      /* ondulação do tecido (vértice de baixo voa mais) */
      if(d<55){
        var pos=pc.cloth.geometry.attributes.position;
        for(var i=0;i<pos.count;i++){
          var bx=pc.basePos[i*3],by=pc.basePos[i*3+1];
          var hang=clamp(0.5-by,0,1.2);
          pos.array[i*3+2]=Math.sin(time*(2.4+wind*4)+pc.phase+bx*4+by*3)
            *0.09*(0.3+wind)*hang*(1-rain*0.6);
        }
        pos.needsUpdate=true;
      }
    });
    if(wind>0.5&&d<18&&avCd('clothFlap'+line.x,rand(5,10)))
      avPlay('windrustle',line.x,line.z,0.34,26,rand(1.05,1.3),rand(0,1.2),1.1);
  });
}

/* ---------- ciclista da orla (causa visível do bikebell) ----------
   CORREÇÃO 26/12 (reteste do diretor): o ciclista andava DE TRÁS
   PRA FRENTE e as rodas estavam viradas a 90°. Causas: o rumo
   tinha um +PI sobrando e o TorusGeometry nasce no plano XY
   (eixo Z) — sem girar, a roda fica de lado em relação ao quadro,
   que corre no eixo Z. Agora: frente = +Z local (guidão na
   frente, selim atrás), roda girada 90° em Y pra ficar no plano
   YZ do quadro, girando no eixo X no sentido do deslocamento,
   rumo = tangente exata da rota (atan2 da velocidade), pedalada
   amarrada na velocidade e sombra de contato sob a bicicleta. */
function avCyclistPos(ang){
  return{x:PLAZA.x+Math.sin(ang)*52,z:PLAZA.z+Math.cos(ang)*40};
}
/* velocidade da rota elíptica: d/dang (sin*52, cos*40) */
function avCyclistHeading(ang){
  return Math.atan2(Math.cos(ang)*52,-Math.sin(ang)*40);
}
function avCyclistSpeed(ang,angRate){
  var vx=Math.cos(ang)*52*angRate,vz=-Math.sin(ang)*40*angRate;
  return Math.sqrt(vx*vx+vz*vz);
}
function avBikeTube(g,x1,y1,z1,x2,y2,z2,r,mat){
  var dx=x2-x1,dy=y2-y1,dz=z2-z1;
  var len=Math.sqrt(dx*dx+dy*dy+dz*dz);
  var tube=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,7),mat);
  tube.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
  tube.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
    new THREE.Vector3(dx/len,dy/len,dz/len));
  tube.castShadow=true;g.add(tube);return tube;
}
function avCyclistBuild(){
  if(AV.cyclist||typeof THREE==='undefined'||typeof scene==='undefined')return;
  var g=new THREE.Group();
  var frame=stdMat(0x22d3ee,0.4,0.5);
  var dark=stdMat(0x22242e,0.8);
  /* sombra de contato: elipse rente ao chão, acompanha a bike */
  var blob=new THREE.Mesh(new THREE.PlaneGeometry(0.85,1.95),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,
      opacity:0.34,depthWrite:false}));
  blob.rotation.x=-Math.PI/2;blob.position.y=0.02;blob.renderOrder=2;
  g.add(blob);
  /* rodas no plano do quadro (YZ), eixo X: frente +Z, trás -Z */
  var wheels=[];
  [0.55,-0.55].forEach(function(off){
    var pivot=new THREE.Group();
    pivot.position.set(0,0.34,off);g.add(pivot);
    var tire=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.035,8,22),dark);
    tire.rotation.y=Math.PI/2; /* plano XY -> YZ, alinhado ao quadro */
    tire.castShadow=true;pivot.add(tire);
    for(var i=0;i<3;i++){ /* raios, giram junto com a roda */
      var spoke=new THREE.Mesh(new THREE.BoxGeometry(0.018,0.64,0.018),
        stdMat(0xb8c2d4,0.35,0.8));
      spoke.rotation.x=i*Math.PI/3;pivot.add(spoke);
    }
    var hub=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,0.1,10),
      stdMat(0x8a94a8,0.35,0.8));
    hub.rotation.z=Math.PI/2;pivot.add(hub);
    wheels.push(pivot);
  });
  /* quadro: tubo superior, diagonal, garfo dianteiro e traseiro */
  avBikeTube(g,0,0.86,-0.30,0,0.94,0.42,0.032,frame);   /* superior */
  avBikeTube(g,0,0.42,-0.05,0,0.94,0.42,0.032,frame);   /* diagonal */
  avBikeTube(g,0,0.42,-0.05,0,0.86,-0.30,0.03,frame);   /* selim */
  avBikeTube(g,0,0.98,0.47,0,0.34,0.55,0.026,frame);    /* garfo */
  avBikeTube(g,0,0.42,-0.05,0,0.34,-0.55,0.024,frame);  /* traseiro baixo */
  avBikeTube(g,0,0.86,-0.30,0,0.34,-0.55,0.024,frame);  /* traseiro alto */
  avBikeTube(g,0,0.86,-0.30,0,0.98,-0.34,0.026,dark);   /* canote */
  var seat=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.07,0.3),stdMat(0x3a2a1e,0.8));
  seat.position.set(0,1.0,-0.34);seat.castShadow=true;g.add(seat);
  /* guidão NA FRENTE, sobre a roda dianteira */
  var bar=new THREE.Mesh(new THREE.CylinderGeometry(0.024,0.024,0.52,8),dark);
  bar.rotation.z=Math.PI/2;bar.position.set(0,1.04,0.47);g.add(bar);
  [-1,1].forEach(function(sd){
    var grip=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.032,0.13,8),
      stdMat(0x3a2a1e,0.85));
    grip.rotation.z=Math.PI/2;grip.position.set(sd*0.24,1.04,0.47);g.add(grip);
  });
  var bell=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),
    stdMat(0xffd23e,0.3,0.9));
  bell.position.set(0.13,1.09,0.47);g.add(bell); /* a campainha que toca */
  /* pedivela: pedais girando no eixo X, pernas acompanham */
  var crank=new THREE.Group();crank.position.set(0,0.42,-0.05);g.add(crank);
  [-1,1].forEach(function(sd){
    var arm=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.34,0.03),dark);
    arm.position.set(sd*0.09,sd*0.085,0);crank.add(arm);
    var pedal=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.03,0.1),dark);
    pedal.position.set(sd*0.13,sd*0.17,0);crank.add(pedal);
  });
  /* ciclista olhando pra frente (+Z), tronco inclinado pro guidão */
  var torso=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.62,0.24),stdMat(0xff7a3e,0.85));
  torso.position.set(0,1.38,-0.14);torso.rotation.x=0.42;torso.castShadow=true;g.add(torso);
  var head=new THREE.Mesh(new THREE.SphereGeometry(0.17,12,10),stdMat(0xd8a077,0.7));
  head.position.set(0,1.84,0.08);head.castShadow=true;g.add(head);
  var cap=new THREE.Mesh(new THREE.SphereGeometry(0.185,12,8,0,6.29,0,1.2),stdMat(0xff2e88,0.7));
  cap.position.copy(head.position);g.add(cap);
  var brim=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.03,0.16),stdMat(0xff2e88,0.7));
  brim.position.set(0,1.90,0.26);g.add(brim); /* aba do boné pra frente */
  var legs=[];
  [-1,1].forEach(function(sd){
    var hip=new THREE.Group();hip.position.set(sd*0.14,1.02,-0.30);g.add(hip);
    var leg=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.62,0.15),stdMat(0x2a3a6e,0.9));
    leg.position.y=-0.31;leg.castShadow=true;hip.add(leg);legs.push(hip);
    var armMesh=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.58,0.11),stdMat(0xd8a077,0.7));
    armMesh.position.set(sd*0.24,1.34,0.22);armMesh.rotation.x=-0.85;g.add(armMesh);
  });
  scene.add(g);
  AV.cyclist={mesh:g,legs:legs,wheels:wheels,crank:crank,blob:blob,
    ang:rand(0,6.28),bellCd:0,pedalPhase:0,angRate:0.055};
  /* registro central de NPCs (módulo 28): ciclista recebe soco,
     cai com a bike, levanta e volta pra rota */
  if(typeof npcRegister==='function'){
    AV.cyclist._npc=npcRegister({type:'ciclista',mesh:g,owner:AV.cyclist,
      home:function(){var p=avCyclistPos(AV.cyclist.ang);
        return{x:p.x,z:p.z,heading:avCyclistHeading(AV.cyclist.ang)};},
      resume:function(){AV.cyclist.mesh.rotation.set(0,
        avCyclistHeading(AV.cyclist.ang),0);}});
  }
}
function avCyclistUpdate(dt,time){
  avCyclistBuild();var cy=AV.cyclist;if(!cy||!P.started)return;
  /* soco/fuga/volta são do registro central (módulo 28) */
  if(cy._npc&&cy._npc.state!=='home')return;
  cy.ang+=dt*cy.angRate;
  var pos=avCyclistPos(cy.ang);
  var gy=groundHeight(pos.x,pos.z);
  cy.mesh.position.set(pos.x,gy,pos.z);
  /* rumo = direção do deslocamento, sem inversão */
  cy.mesh.rotation.set(0,avCyclistHeading(cy.ang),0);
  var speed=avCyclistSpeed(cy.ang,cy.angRate);
  /* rodas giram no sentido do movimento (topo vai pra frente) */
  cy.wheels.forEach(function(w){w.rotation.x+=speed*dt/0.34;});
  cy.pedalPhase+=speed*dt*2.1;
  cy.crank.rotation.x=cy.pedalPhase;
  cy.legs[0].rotation.x=Math.sin(cy.pedalPhase)*0.62-0.15;
  cy.legs[1].rotation.x=Math.sin(cy.pedalPhase+Math.PI)*0.62-0.15;
  if(cy.blob&&typeof contactShadowFactor==='function')
    cy.blob.material.opacity=Math.min(0.6,0.34*contactShadowFactor());
  cy.bellCd-=dt;
  var d=dist2d(P.x,P.z,pos.x,pos.z);
  if(d<17&&cy.bellCd<=0){
    cy.bellCd=rand(6,13);
    avPlay('bikebell',pos.x,pos.z,0.5,34,rand(0.95,1.08),0,1.3);
  }
}

/* ============================================================
   ITEM 51 (gatilhos) — cada som novo nasce de uma coisa que
   o jogador vê: passo na terra/píer/lama, pouso, dinheiro,
   caixa da loja, galo no amanhecer da Vila, grilo e sapo à
   noite, pássaro de manhã, sino, sino do metrô, fogo
   estalando, lata, placa, varal, granizo, vento nas folhas.
   ============================================================ */
function avSoundTriggers(dt){
  if(!P.started)return;
  var surf=P.surface||((typeof surfaceAt==='function')?surfaceAt(P.x,P.z):'');
  var region=avRegionId(P.x,P.z);
  var night=(typeof DAY!=='undefined')?DAY.night:0;
  var day=(typeof DAY!=='undefined')?DAY.day:1;
  /* dinheiro: moeda subindo, caixa registradora descendo (compra) */
  if(AV.moneySeen===null)AV.moneySeen=P.money;
  if(P.money>AV.moneySeen+0.5&&avCd('coins',0.8))
    avPlay('coins',null,null,0.5,10,rand(0.95,1.1),0,0.4);
  if(P.money<AV.moneySeen-0.5&&avCd('cashreg',1.2))
    avPlay('cashregister',null,null,0.45,10,1,0,2);
  AV.moneySeen=P.money;
  /* passos com som da superfície de verdade */
  if(!P.inCar&&P.speed>1.2&&P.jumpY<=0.02){
    AV.stepAcc+=P.speed*dt;
    if(AV.stepAcc>2.15){
      AV.stepAcc=0;
      if(AV.mud>0.3||(surf==='sand'&&(typeof WET!=='undefined'&&WET.level>0.45)))
        avPlay('wetsteps',P.x,P.z,0.5,20,rand(0.9,1.1),rand(0,3.6),0.75);
      else if(surf==='pier')
        avPlay('woodbridge',P.x,P.z,0.45,22,rand(0.92,1.08),rand(0,5.5),0.7);
      else if(surf==='sand'&&region==='vila'){
        avPlay('gravelstep',P.x,P.z,0.5,22,rand(0.9,1.12),0,0.45);
        if(Math.random()<0.22)avPlay('rocks',P.x,P.z,0.3,20,rand(0.9,1.1),rand(0,2.5),0.6);
      }
      else if(surf==='grass'&&Math.random()<0.5)
        avPlay('crunchyleaves',P.x,P.z,0.34,20,rand(0.9,1.1),rand(0,5.5),0.7);
    }
  }
  /* pouso de pulo na terra */
  var air=P.jumpY>0.25;
  if(AV.wasAir&&!air&&!P.inCar&&(surf==='sand'||surf==='grass'))
    avPlay('graveland',P.x,P.z,0.55,24,rand(0.92,1.08),0,0.9);
  AV.wasAir=air;
  /* entrar na água: mergulho de verdade */
  var swim=(typeof isWater==='function'&&isWater(P.x,P.z)&&!P.inCar);
  if(swim&&!AV.wasSwim&&avCd('splash',2))
    avPlay('splashjump',P.x,P.z,0.6,30,rand(0.95,1.05),0,2.6);
  AV.wasSwim=swim;
  /* batida forte de carro: metal de poste/container */
  if(P.inCar){
    var spd=Math.abs(P.inCar.speed);
    if(AV.carSpdSeen!==undefined&&AV.carSpdSeen-spd>9&&avCd('polehit',1.5)){
      avPlay(region==='porto'?'metalclang':'polehit',P.x,P.z,0.6,36,rand(0.9,1.05),0,1.6);
    }
    AV.carSpdSeen=spd;
  }else AV.carSpdSeen=undefined;
  /* amanhecer: galo na Vila, pássaro na cidade/parque, sino longe */
  var phase=(typeof DAY!=='undefined')?DAY.phase:'';
  if(phase!==AV.phaseSeen){
    var prev=AV.phaseSeen;AV.phaseSeen=phase;
    if(prev&&phase==='AMANHECER'){
      if(region==='vila')avPlay('rooster',P.x+rand(-24,24),P.z+rand(-24,24),0.55,90,1,0,7);
      avPlay('birdchirp',P.x+rand(-12,12),P.z+rand(-12,12),0.4,50,rand(0.95,1.1),0,1);
    }
    if(prev&&(phase==='DIA'||phase==='ENTARDECER')&&(region==='porto'||region==='vila'))
      avPlay('bells',P.x+rand(-40,40),P.z+rand(-40,40),0.4,140,rand(0.85,0.95),0,5);
  }
  /* ambientes em loop pela hora/lugar */
  var rural=(region==='vila'||region==='parque');
  avLoop('cricket',(night>0.45&&rural)?0.20:0);
  avLoop('birdsong',(day>0.5&&(region==='parque'||region==='vila')&&
    (typeof RAIN==='undefined'||RAIN.intensity<0.2))?0.16:0);
  if(night>0.4&&region==='parque'&&avCd('frog',rand(6,14)))
    avPlay('frog',EXP_LAKE.x+rand(-30,30),EXP_LAKE.z+rand(-20,20),0.45,95,rand(0.92,1.08),0,3.6);
  if(day>0.45&&(region==='cidade'||region==='parque')&&avCd('birdchirp',rand(9,20)))
    avPlay('birdchirp',P.x+rand(-18,18),P.z+rand(-18,18),0.36,55,rand(0.92,1.12),0,1);
  /* sino do metrô perto da Estação Praça Neon */
  if(dist2d(P.x,P.z,-5,16)<46&&avCd('trainbell',rand(16,30)))
    avPlay('trainbell',-5,16,0.42,80,1,0,4.5);
  /* fogo estalando perto (carro queimando do item 27) */
  var fireNear=false;
  if(typeof cars!=='undefined'){
    for(var i=0;i<cars.length;i++){
      var c=cars[i];
      if(c&&c.burning>0&&dist2d(P.x,P.z,c.x,c.z)<34){fireNear=true;break;}
    }
  }
  avLoop('campfire',fireNear?0.30:0);
  /* torneira do quintal da vendinha da Vila */
  if(dist2d(P.x,P.z,-782,-720)<22&&avCd('watertap',rand(18,34)))
    avPlay('watertap',-782,-720,0.4,34,1,rand(0,2.5),3.2);
  /* chinelo de pedestre perto na calçada */
  if(typeof peds!=='undefined'&&avCd('sandal',rand(7,15))){
    for(var j=0;j<peds.length;j++){
      var ped=peds[j];
      if(ped&&ped.mesh&&ped.mesh.visible&&dist2d(P.x,P.z,ped.x,ped.z)<11){
        avPlay('sandal',ped.x,ped.z,0.34,18,rand(0.92,1.08),rand(0,1.2),1.1);
        break;
      }
    }
  }
  /* container rangendo no vento em Porto Alto */
  var wind=(typeof WEATHER!=='undefined')?WEATHER.gust:0;
  if(region==='porto'&&wind>0.6&&avCd('metalclang',rand(10,22)))
    avPlay('metalclang',P.x+rand(-26,26),P.z+rand(-26,26),0.36,80,rand(0.8,0.95),rand(0,3),2.2);
}

/* ---------- update principal do módulo 27 ---------- */
function updateAmbienteVivo(dt,time){
  if(typeof P==='undefined')return;
  AV.t+=dt;
  if(!AV.built){
    AV.built=true;
    avSoftShadows();avGiBuild();avPools();
    avLitterBuild();avSignsBuild();avClothesBuild();avCyclistBuild();
  }
  avGiUpdate(dt);
  avHeatUpdate(dt,time);
  avDustUpdate(dt);
  avMudUpdate(dt);
  avHailUpdate(dt,time);
  avLitterUpdate(dt,time);
  avSignsUpdate(dt,time);
  avClothesUpdate(dt,time);
  avCyclistUpdate(dt,time);
  avSoundTriggers(dt);
}
