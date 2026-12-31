/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 32
   Fila visual completa do diretor (29/12/2026): ele conferiu
   termo a termo e mandou "faz todos esses, completo, hoje é
   só pra isso". Itens:
   1 ruido procedural melhorado (fbm em camadas + erosao fina
     na nuvem, modulo 01/02; aqui a variacao natural das
     texturas via mapas) sem tocar terreno/mapa deterministico
   2 normal map de verdade alem da agua (gerado das texturas
     procedurais: asfalto, calcada, pedra, tronco, parede...)
   3 roughness map (oleo, desgaste, sujeira dentro da rua)
   4 ambiente HDRI dinamico: PMREM reassado por fase do dia
   5 bloom calibrado por qualidade/hora + controle no menu
   6 reflexo planar nas vitrines principais perto do player
   7 particulas na GPU (chuva em shader, fallback CPU)
   8 luz volumetrica: god rays do sol + cone de farol na
     neblina (nuvem/neblina/holofote ja existiam)
   9 motion blur de camera/velocidade (Experimentais)
  10 color grading assinado com looks escolhiveis
   Pesado nasce no automatico seguro; aparelho fraco/GPU de
   software fica no caminho leve. Nenhum som novo.
   ============================================================ */
"use strict";

/* ---------- logica pura (testavel isolada) ---------- */
function fvClamp01(v){return v<0?0:(v>1?1:v);}
function fvPhaseKey(phase){
  if(phase==='AMANHECER')return 'manha';
  if(phase==='DIA'||phase==='TARDE')return 'dia';
  if(phase==='ENTARDECER')return 'porsol';
  return 'noite';
}
function fvLookParams(look){
  var L={
    neon:{name:'CIDADE NEON',sat:1.14,contrast:1.05,warm:0.05,cool:0.07,vig:0.20},
    miami:{name:'MIAMI DOURADO',sat:1.10,contrast:1.02,warm:0.13,cool:0.02,vig:0.14},
    noturno:{name:'NEON NOTURNO',sat:1.24,contrast:1.10,warm:0.02,cool:0.12,vig:0.30},
    cinema:{name:'CINEMA FRIO',sat:0.88,contrast:1.12,warm:-0.03,cool:0.10,vig:0.34}
  };
  return L[look]||L.neon;
}
function fvBloomParams(day,sunset,night,maxOn){
  /* threshold alto: so neon/sol/farol florescem, parede nao */
  var k=fvClamp01(night+sunset*0.55);
  return{threshold:1.04-0.10*k,radius:0.38+0.22*k,
    strengthMul:(0.72+0.55*k)*(maxOn?1.35:1)};
}
function fvMotionAmount(angVel,speed,maxOn){
  var a=fvClamp01(Math.abs(angVel)/2.6)*0.55+fvClamp01((speed-14)/30)*0.45;
  return Math.min(0.85,a*(maxOn?1.3:1));
}
function fvGodRayAmount(elev,facing,moisture,cloud){
  var lowSun=fvClamp01(1-Math.abs(elev-0.10)/0.34);
  return fvClamp01(lowSun*fvClamp01(facing)*(0.35+0.65*fvClamp01(moisture))*(1-0.75*fvClamp01(cloud)));
}
function fvNormalStrength(kind){
  var m={asphalt:0.85,sidewalk:0.75,stone:1.0,trunk:0.95,wall:0.55,
    roof:0.8,terrain:0.6,dirt:0.8,floor:0.5,expSurface:0.6};
  return m[kind]!==undefined?m[kind]:0.65;
}
function fvRoughBase(kind){
  var m={asphalt:0.72,sidewalk:0.78,stone:0.92,trunk:0.96,wall:0.85,
    roof:0.94,terrain:0.95,dirt:0.97,floor:0.55,expSurface:0.9};
  return m[kind]!==undefined?m[kind]:0.85;
}
function fvSettingOn(key){ /* auto = seguro por aparelho; max = diretor ativou */
  var v=(typeof SETTINGS!=='undefined'&&SETTINGS[key])||'auto';
  if(v==='off')return false;
  if(typeof HW!=='undefined'&&HW.gpuClass==='software')return false;
  if(v==='max')return !(typeof PERF!=='undefined'&&PERF.weak&&key==='planarShop');
  if(typeof PERF==='undefined')return true;
  if(key==='envDynamic')return !PERF.mobile&&!PERF.weak;
  if(key==='planarShop')return !PERF.mobile&&!PERF.weak&&!PERF.mid;
  if(key==='gpuParticles')return !PERF.weak;
  if(key==='motionBlur')return !PERF.weak&&(!PERF.mobile||mobileStepIdx>=3);
  if(key==='volumLight')return !PERF.weak;
  return !PERF.weak;
}

var FV={stats:{normal:0,rough:0,materials:0},envPhase:'',envTimer:0,
  shopRT:null,shopCam:null,shopOverlays:[],shopFrame:0,
  gpuRain:null,postPass:null,prevQuat:null,motion:0,headCones:[],
  refreshTimer:0};
var FV_POST_ON=false;

/* ---------- 1+2+3: mapas gerados das texturas procedurais ---------- */
function fvHeightField(img,size,kind){
  var c=document.createElement('canvas');c.width=c.height=size;
  var g=c.getContext('2d');g.drawImage(img,0,0,size,size);
  var d=g.getImageData(0,0,size,size).data,h=new Float32Array(size*size);
  for(var y=0;y<size;y++)for(var x=0;x<size;x++){
    var i=(y*size+x)*4;
    var lum=(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114)/255;
    /* variacao natural em camadas (item 1), deterministica */
    var n=(typeof fbm2==='function')?fbm2(x/size*6+kind.length*3.7,y/size*6+1.3):0.5;
    var n2=(typeof fbm2==='function')?fbm2(x/size*22+9.1,y/size*22+4.4):0.5;
    h[y*size+x]=lum*0.72+n*0.20+n2*0.08;
  }
  return h;
}
function fvMapsFromTexture(tex,kind,size){
  var img=tex.image;if(!img||!img.width)return null;
  var h=fvHeightField(img,size,kind);
  var nc=document.createElement('canvas');nc.width=nc.height=size;
  var rc=document.createElement('canvas');rc.width=rc.height=size;
  var ng=nc.getContext('2d'),rg=rc.getContext('2d');
  var nImg=ng.createImageData(size,size),rImg=rg.createImageData(size,size);
  var str=fvNormalStrength(kind)*2.2,base=fvRoughBase(kind);
  function H(x,y){return h[((y+size)%size)*size+((x+size)%size)];}
  for(var y=0;y<size;y++)for(var x=0;x<size;x++){
    var dx=(H(x-1,y)-H(x+1,y))*str,dy=(H(x,y-1)-H(x,y+1))*str;
    var inv=1/Math.sqrt(dx*dx+dy*dy+1),i=(y*size+x)*4;
    nImg.data[i]=(dx*inv*0.5+0.5)*255;
    nImg.data[i+1]=(dy*inv*0.5+0.5)*255;
    nImg.data[i+2]=(inv*0.5+0.5)*255;nImg.data[i+3]=255;
    /* roughness: mancha de oleo (escura e lisa), desgaste e sujeira */
    var oil=(typeof fbm2==='function')?fbm2(x/size*3.2+21.7,y/size*3.2+8.9):0.5;
    var wear=(typeof fbm2==='function')?fbm2(x/size*9+2.2,y/size*9+14.6):0.5;
    var rough=base+(wear-0.5)*0.22+(H(x,y)-0.5)*0.12;
    if(kind==='asphalt'&&oil>0.62)rough-=Math.min(0.42,(oil-0.62)*1.5);
    rough=fvClamp01(rough)*255;
    rImg.data[i]=rImg.data[i+1]=rImg.data[i+2]=rough;rImg.data[i+3]=255;
  }
  ng.putImageData(nImg,0,0);rg.putImageData(rImg,0,0);
  function mk(canvas){
    var t=new THREE.CanvasTexture(canvas);
    t.wrapS=tex.wrapS;t.wrapT=tex.wrapT;
    t.repeat.copy(tex.repeat);t.offset.copy(tex.offset);
    t.anisotropy=Math.min(4,tex.anisotropy||1);
    return t;
  }
  return{normal:mk(nc),rough:mk(rc)};
}
function fvApplyMaps(){
  if(!fvSettingOn('visualLife'))return FV.stats;
  var size=(PERF.weak||PERF.mobile)?128:256;
  var cache={},seen={},stats={normal:0,rough:0,materials:0};
  scene.traverse(function(o){
    var mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
    mats.forEach(function(m){
      if(!m||seen[m.uuid])return;seen[m.uuid]=1;
      if(!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial))return;
      if(!m.map||!m.map.image)return;
      var kind=(m.userData&&m.userData.parallaxKind)||null;
      if(!kind&&!m.bumpMap)return;
      if(m.userData&&m.userData.realTex)return; /* textura real ja traz mapas (modulo 35) */
      if(m.normalMap&&m.roughnessMap)return; /* agua ja tinha */
      kind=kind||'surface';
      var key=m.map.uuid+'|'+kind;
      if(!cache[key])cache[key]=fvMapsFromTexture(m.map,kind,size);
      var maps=cache[key];if(!maps)return;
      if(!m.normalMap){m.normalMap=maps.normal;
        m.normalScale=new THREE.Vector2(fvNormalStrength(kind),fvNormalStrength(kind));
        stats.normal++;}
      if(!m.roughnessMap){m.roughnessMap=maps.rough;stats.rough++;}
      if(m.bumpMap)m.bumpScale*=0.45; /* normal assume o relevo fino */
      m.needsUpdate=true;stats.materials++;
    });
  });
  FV.stats=stats;return stats;
}

/* ---------- 4: ambiente dinamico por fase ---------- */
function fvRebakeEnv(phaseKey){
  if(typeof CH!=='undefined'&&CH.stats&&CH.stats.hdri)return false; /* HDRI real manda (modulo 35) */
  if(!THREE.PMREMGenerator||typeof skyMat==='undefined')return false;
  try{
    var envScene=new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(60,24,16),skyMat));
    var sunCol={manha:[4.2,2.6,1.5],dia:[4.6,4.2,3.4],porsol:[4.5,2.4,1.0],noite:[0.5,0.65,1.2]}[phaseKey];
    var dir=(phaseKey==='noite'&&typeof DAY!=='undefined')?DAY.moonDir:DAY.sunDir;
    var envSun=new THREE.Mesh(new THREE.SphereGeometry(5,16,12),new THREE.MeshBasicMaterial());
    envSun.material.color.setRGB(sunCol[0],sunCol[1],sunCol[2]);
    envSun.position.copy(dir).multiplyScalar(52);envScene.add(envSun);
    var ground=new THREE.Mesh(new THREE.CircleGeometry(58,24),new THREE.MeshBasicMaterial());
    var gc={manha:[0.16,0.14,0.12],dia:[0.22,0.24,0.20],porsol:[0.10,0.06,0.16],noite:[0.03,0.03,0.08]}[phaseKey];
    ground.material.color.setRGB(gc[0],gc[1],gc[2]);
    ground.rotation.x=-Math.PI/2;ground.position.y=-6;envScene.add(ground);
    var neonK=phaseKey==='noite'?1.6:(phaseKey==='porsol'?1:0.35);
    [[-34,3,-26,1.9,0.25,0.85],[30,2,34,0.15,1.1,1.5],[-38,4,18,1.5,0.7,0.2]].forEach(function(n){
      var strip=new THREE.Mesh(new THREE.BoxGeometry(16,2.2,1),new THREE.MeshBasicMaterial());
      strip.material.color.setRGB(n[3]*neonK,n[4]*neonK,n[5]*neonK);
      strip.position.set(n[0],n[1],n[2]);strip.lookAt(0,2,0);envScene.add(strip);
    });
    var pmrem=new THREE.PMREMGenerator(renderer);
    var tex=pmrem.fromScene(envScene,0.05).texture;
    var old=scene.environment;scene.environment=tex;
    if(old&&old.dispose)old.dispose();
    pmrem.dispose();FV.envPhase=phaseKey;return true;
  }catch(e){if(window.console)console.warn('fv env',e);return false;}
}

/* ---------- 6: vitrine planar ---------- */
function fvInitShops(){
  if(typeof URBAN==='undefined'||!URBAN.shops)return;
  URBAN.shops.forEach(function(shop){
    if(shop._fvOverlay)return;
    var mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{tRefl:{value:null},uTexMatrix:{value:new THREE.Matrix4()},
        uOpacity:{value:0}},
      vertexShader:'uniform mat4 uTexMatrix;varying vec4 vP;'+
        'void main(){vP=uTexMatrix*modelMatrix*vec4(position,1.0);'+
        'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform sampler2D tRefl;uniform float uOpacity;varying vec4 vP;'+
        'void main(){vec2 uv=vP.xy/max(0.0001,vP.w);'+
        'if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0)discard;'+
        'vec3 c=texture2D(tRefl,uv).rgb;'+
        'gl_FragColor=vec4(c,uOpacity);}'
    });
    var plane=new THREE.Mesh(new THREE.PlaneGeometry(7.2,3.1),mat);
    plane.position.set(0,3.1/2+0.12,0.135);plane.renderOrder=4;
    plane.visible=false;shop.group.add(plane);
    shop._fvOverlay=plane;FV.shopOverlays.push(plane);
  });
}
function fvUpdateShops(){
  if(!fvSettingOn('planarShop')||typeof URBAN==='undefined'||!URBAN.shops){
    FV.shopOverlays.forEach(function(p){p.visible=false;});return;
  }
  fvInitShops();
  var best=null,bd=1e9;
  URBAN.shops.forEach(function(s){
    var d=Math.hypot(s.x-P.x,s.z-P.z);if(d<bd){bd=d;best=s;}
  });
  FV.shopOverlays.forEach(function(p){p.visible=false;});
  if(!best||bd>48||!best._fvOverlay)return;
  if((FV.shopFrame++%2)!==0&&best._fvOverlay.material.uniforms.tRefl.value){
    best._fvOverlay.visible=true;return;
  }
  if(!FV.shopRT){
    var s=typeof appSize==='function'?appSize():{w:960,h:540};
    FV.shopRT=new THREE.WebGLRenderTarget(Math.max(320,s.w>>1),Math.max(180,s.h>>1));
    FV.shopCam=new THREE.PerspectiveCamera();
  }
  var group=best.group;
  var point=new THREE.Vector3();group.getWorldPosition(point);
  var normal=new THREE.Vector3(0,0,1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
  var plane=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,point);
  var vc=FV.shopCam;
  vc.fov=camera.fov;vc.aspect=camera.aspect;vc.near=camera.near;vc.far=camera.far;
  var camPos=camera.position.clone();
  var dist=plane.distanceToPoint(camPos);
  if(dist<0.4)return;
  var reflPos=camPos.clone().addScaledVector(normal,-2*dist);
  var look=new THREE.Vector3();camera.getWorldDirection(look);
  var reflLook=look.clone().addScaledVector(normal,-2*look.dot(normal));
  vc.position.copy(reflPos);
  vc.lookAt(reflPos.clone().add(reflLook));
  vc.updateProjectionMatrix();vc.updateMatrixWorld();
  var texMatrix=new THREE.Matrix4().set(0.5,0,0,0.5,0,0.5,0,0.5,0,0,0.5,0.5,0,0,0,1);
  texMatrix.multiply(vc.projectionMatrix);
  texMatrix.multiply(vc.matrixWorldInverse);
  var mat=best._fvOverlay.material;
  mat.uniforms.tRefl.value=FV.shopRT.texture;
  mat.uniforms.uTexMatrix.value.copy(texMatrix);
  mat.uniforms.uOpacity.value=0.16+0.20*(typeof DAY!=='undefined'?DAY.night:0);
  var prevRT=renderer.getRenderTarget();
  renderer.setRenderTarget(FV.shopRT);
  renderer.render(scene,vc);
  renderer.setRenderTarget(prevRT);
  best._fvOverlay.visible=true;
}

/* ---------- 7: chuva na GPU ---------- */
function fvInitGpuRain(){
  if(FV.gpuRain||!fvSettingOn('gpuParticles'))return;
  var count=PERF.mobile?2200:5200;
  var geo=new THREE.BufferGeometry();
  var pos=new Float32Array(count*3),seed=new Float32Array(count);
  for(var i=0;i<count;i++){
    var fx=Math.sin(i*127.1)*43758.5453;pos[i*3]=(fx-Math.floor(fx))*52-26;
    pos[i*3+1]=((i*0.618)%1)*28;
    var fz=Math.cos(i*311.7)*28001.8384;pos[i*3+2]=(fz-Math.floor(fz))*52-26;
    seed[i]=(i%97)/97;
  }
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));
  var mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uTime:{value:0},uCenter:{value:new THREE.Vector3()},
      uWind:{value:new THREE.Vector2(2.2,0.8)},uOpacity:{value:0}},
    vertexShader:'attribute float aSeed;uniform float uTime;uniform vec3 uCenter;'+
      'uniform vec2 uWind;varying float vA;'+
      'void main(){vec3 p=position;'+
      'float fall=mod(p.y-uTime*(19.0+aSeed*8.0),28.0);'+
      'p.y=fall;p.x+=uWind.x*(28.0-fall)*0.03;p.z+=uWind.y*(28.0-fall)*0.03;'+
      'vec3 world=uCenter+p;vA=0.35+0.65*aSeed;'+
      'vec4 mv=modelViewMatrix*vec4(world,1.0);'+
      'gl_PointSize=clamp(90.0/max(1.0,-mv.z),2.0,9.0);'+
      'gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uOpacity;varying float vA;'+
      'void main(){vec2 uv=gl_PointCoord-0.5;'+
      'float streak=smoothstep(0.16,0.02,abs(uv.x))*smoothstep(0.5,0.12,abs(uv.y));'+
      'if(streak<0.03)discard;'+
      'gl_FragColor=vec4(vec3(0.74,0.82,0.90),streak*uOpacity*vA);}'
  });
  FV.gpuRain=new THREE.Points(geo,mat);
  FV.gpuRain.frustumCulled=false;FV.gpuRain.renderOrder=6;
  FV.gpuRain.visible=false;scene.add(FV.gpuRain);
}
function fvUpdateGpuRain(elapsed){
  if(!fvSettingOn('gpuParticles')||typeof RAIN==='undefined'){
    if(FV.gpuRain)FV.gpuRain.visible=false;return;
  }
  fvInitGpuRain();if(!FV.gpuRain)return;
  var indoors=Math.abs(P.x-MANSION.x)<MANSION.hw&&Math.abs(P.z-MANSION.z)<MANSION.hd&&!P.inCar;
  var on=RAIN.intensity>0.015&&!indoors&&P.started;
  FV.gpuRain.visible=on;
  if(!on)return;
  if(RAIN.points)RAIN.points.visible=false; /* GPU assume o pingo; respingo CPU fica */
  var u=FV.gpuRain.material.uniforms;
  u.uTime.value=elapsed;
  u.uCenter.value.set(camera.position.x,groundHeight(camera.position.x,camera.position.z),camera.position.z);
  u.uWind.value.set(RAIN.windX||2.2,RAIN.windZ||0.8);
  u.uOpacity.value=0.16+0.5*RAIN.intensity;
}

/* ---------- 8b: cone de farol na neblina ---------- */
function fvInitHeadCones(){
  if(FV.headCones.length)return;
  [-0.62,0.62].forEach(function(off){
    var geo=new THREE.ConeGeometry(2.6,17,20,1,true);
    geo.translate(0,-8.5,0);geo.rotateX(-Math.PI/2);
    var mat=new THREE.MeshBasicMaterial({color:0xffe2b0,transparent:true,
      opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    var cone=new THREE.Mesh(geo,mat);cone.renderOrder=5;cone.visible=false;
    cone.userData.off=off;scene.add(cone);FV.headCones.push(cone);
  });
}
function fvUpdateHeadCones(){
  if(!fvSettingOn('volumLight')||!P.inCar||P.dead){
    FV.headCones.forEach(function(c){c.visible=false;});return;
  }
  fvInitHeadCones();
  var car=P.inCar,h=car.heading;
  var fx=Math.sin(h),fz=Math.cos(h),rx=Math.cos(h),rz=-Math.sin(h);
  var gy=groundHeight(car.x,car.z);
  var fogK=0.25+0.75*fvClamp01((typeof WEATHER!=='undefined'?WEATHER.moisture:0)+
    (typeof RAIN!=='undefined'?RAIN.intensity*0.6:0));
  var op=0.10*fvClamp01(DAY.night+DAY.sunset*0.5)*fogK;
  FV.headCones.forEach(function(cone){
    cone.visible=op>0.004;
    cone.material.opacity=op;
    cone.position.set(car.x+fx*2.2+rx*cone.userData.off,gy+0.85,
      car.z+fz*2.2+rz*cone.userData.off);
    cone.rotation.set(0,h,0);
  });
}

/* ---------- 8a+9+10: passe de pos (god rays, motion, grading) ---------- */
function fvInitPost(){
  if(FV.postPass||typeof composer==='undefined'||!composer||!THREE.ShaderPass)return;
  var pass=new THREE.ShaderPass({
    uniforms:{tDiffuse:{value:null},
      uMotion:{value:new THREE.Vector2()},uSpeed:{value:0},
      uSunUv:{value:new THREE.Vector2(0.5,0.6)},uGodRay:{value:0},
      uSat:{value:1.14},uContrast:{value:1.05},uWarm:{value:0.05},
      uCool:{value:0.07},uVig:{value:0.20}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;'+
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:[
      'varying vec2 vUv;uniform sampler2D tDiffuse;',
      'uniform vec2 uMotion;uniform float uSpeed;',
      'uniform vec2 uSunUv;uniform float uGodRay;',
      'uniform float uSat;uniform float uContrast;uniform float uWarm;',
      'uniform float uCool;uniform float uVig;',
      'void main(){',
      ' vec2 vel=uMotion+(vUv-0.5)*uSpeed;',
      ' vec3 col=vec3(0.0);float wsum=0.0;',
      ' for(int i=0;i<7;i++){float t=float(i)/6.0-0.5;',
      '   float w=1.0-abs(t)*0.7;',
      '   col+=texture2D(tDiffuse,vUv+vel*t).rgb*w;wsum+=w;}',
      ' col/=wsum;',
      ' if(uGodRay>0.003){vec2 delta=(uSunUv-vUv)/12.0;vec2 p=vUv;',
      '   vec3 rays=vec3(0.0);float decay=1.0;',
      '   for(int i=0;i<12;i++){p+=delta;',
      '     vec3 s=texture2D(tDiffuse,p).rgb;',
      '     rays+=max(s-vec3(0.72),vec3(0.0))*decay;decay*=0.82;}',
      '   col+=rays*uGodRay*0.55;}',
      ' float lum=dot(col,vec3(0.299,0.587,0.114));',
      ' col=mix(vec3(lum),col,uSat);',
      ' col=(col-0.5)*uContrast+0.5;',
      ' float shadow=1.0-smoothstep(0.0,0.45,lum);',
      ' float high=smoothstep(0.55,1.1,lum);',
      ' col+=vec3(-0.02,0.0,0.06)*uCool*shadow*4.0;',
      ' col+=vec3(0.06,0.025,-0.03)*uWarm*high*4.0;',
      ' float vig=1.0-uVig*smoothstep(0.45,0.95,length(vUv-0.5)*1.4);',
      ' col*=vig;',
      ' gl_FragColor=vec4(max(col,vec3(0.0)),1.0);',
      '}'
    ].join('\n')
  });
  /* entra antes do OutputPass (ACES+sRGB continuam por ultimo) */
  var idx=Math.max(0,composer.passes.length-1);
  composer.passes.splice(idx,0,pass);
  FV.postPass=pass;
}
var _fvSunV=null;
function fvUpdatePost(dt){
  fvInitPost();
  if(!FV.postPass){FV_POST_ON=false;return;}
  var look=fvLookParams(SETTINGS.colorLook);
  var u=FV.postPass.uniforms;
  u.uSat.value=look.sat;u.uContrast.value=look.contrast;
  u.uWarm.value=look.warm;u.uCool.value=look.cool;u.uVig.value=look.vig;
  /* motion blur: velocidade angular da camera + velocidade do carro */
  var angVel=0;
  if(FV.prevQuat&&dt>0){
    var dot=Math.min(1,Math.abs(FV.prevQuat.dot(camera.quaternion)));
    angVel=(2*Math.acos(dot))/Math.max(dt,0.001);
  }
  if(!FV.prevQuat)FV.prevQuat=new THREE.Quaternion();
  FV.prevQuat.copy(camera.quaternion);
  var speed=P.inCar?Math.abs(P.inCar.speed||0):(P.speed||0);
  var target=(fvSettingOn('motionBlur')&&P.started&&!CUT.active&&!SAD.active)
    ?fvMotionAmount(angVel,speed,SETTINGS.motionBlur==='max'):0;
  FV.motion+=(target-FV.motion)*Math.min(1,dt*7);
  u.uMotion.value.set(FV.motion*0.016,FV.motion*0.006);
  u.uSpeed.value=FV.motion*0.028*fvClamp01((speed-16)/26);
  /* god rays: sol baixo, encarando, ar umido */
  if(!_fvSunV)_fvSunV=new THREE.Vector3();
  _fvSunV.copy(camera.position).addScaledVector(DAY.sunDir,400).project(camera);
  u.uSunUv.value.set(_fvSunV.x*0.5+0.5,_fvSunV.y*0.5+0.5);
  var lookDir=new THREE.Vector3();camera.getWorldDirection(lookDir);
  var facing=lookDir.dot(DAY.sunDir);
  var moisture=(typeof WEATHER!=='undefined'?WEATHER.moisture:0.2)+
    (typeof RAIN!=='undefined'?RAIN.intensity*0.5:0);
  var cloud=(typeof WEATHER!=='undefined'?WEATHER.cloud:0);
  u.uGodRay.value=fvSettingOn('volumLight')
    ?fvGodRayAmount(DAY.elev,facing,moisture,cloud):0;
  FV.postPass.enabled=fvSettingOn('visualLife');
  FV_POST_ON=FV.postPass.enabled;
}

/* ---------- 5: bloom calibrado ---------- */
function fvUpdateBloom(){
  if(typeof bloomPass==='undefined'||!bloomPass)return;
  var on=SETTINGS.blur&&SETTINGS.bloomFx!=='off'&&PERF.bloom>0&&
    (PERF.mobile?mobileStepIdx>=4:quality().bloom>0);
  bloomPass.enabled=!!on;
  if(!on)return;
  var p=fvBloomParams(DAY.day,DAY.sunset,DAY.night,SETTINGS.bloomFx==='max');
  bloomPass.threshold=p.threshold;bloomPass.radius=p.radius;
  bloomPass.strength=Math.min(PERF.mobile?0.5:quality().bloom,PERF.bloom)*0.8*p.strengthMul;
}

/* ---------- menu Experimentais ---------- */
function fvRefreshExp(){
  var map={expVisual:'visualLife',expMotionBlur:'motionBlur',expVolum:'volumLight',
    expPlanarShop:'planarShop',expGpuParticles:'gpuParticles',
    expEnvDynamic:'envDynamic',expBloomFx:'bloomFx'};
  Object.keys(map).forEach(function(id){
    var el=document.getElementById(id);if(!el)return;
    var on=SETTINGS[map[id]]==='max';
    var v=el.querySelector('.val');if(v)v.textContent=on?'DESATIVAR':'ATIVAR';
    el.classList.toggle('on',on);
  });
  var look=document.getElementById('expColorLook');
  if(look){var lv=look.querySelector('.val');
    if(lv)lv.textContent=fvLookParams(SETTINGS.colorLook).name;}
}
function fvWireExp(){
  var map={expVisual:'visualLife',expMotionBlur:'motionBlur',expVolum:'volumLight',
    expPlanarShop:'planarShop',expGpuParticles:'gpuParticles',
    expEnvDynamic:'envDynamic',expBloomFx:'bloomFx'};
  Object.keys(map).forEach(function(id){
    var el=document.getElementById(id);if(!el||el._fvWired)return;el._fvWired=1;
    el.addEventListener('click',function(){
      var key=map[id],turnOn=SETTINGS[key]!=='max';
      function apply(){
        SETTINGS[key]=turnOn?'max':'auto';saveSettings();fvRefreshExp();
        if(key==='visualLife'&&turnOn)fvApplyMaps();
        if(key==='envDynamic'&&turnOn)FV.envPhase='';
        if(typeof toast==='function')toast('🎨 FILA VISUAL',
          (turnOn?'Ativado no máximo.':'Voltou pro automático seguro.'),2200);
      }
      var box=document.getElementById('expConfirm');
      var txt=document.getElementById('expConfirmText');
      var yes=document.getElementById('expConfirmYes');
      var no=document.getElementById('expConfirmNo');
      if(turnOn&&box&&txt&&yes&&no){
        txt.textContent='Ativar no máximo? Pode pesar, derrubar o FPS ou travar o navegador. Ligue um de cada vez.';
        box.hidden=false;
        yes.onclick=function(){box.hidden=true;apply();};
        no.onclick=function(){box.hidden=true;};
      }else apply();
    });
  });
  var look=document.getElementById('expColorLook');
  if(look&&!look._fvWired){look._fvWired=1;
    look.addEventListener('click',function(){
      var order=['neon','miami','noturno','cinema'];
      SETTINGS.colorLook=order[(order.indexOf(SETTINGS.colorLook)+1)%order.length];
      saveSettings();fvRefreshExp();
      if(typeof toast==='function')toast('🎨 COLOR GRADING',
        fvLookParams(SETTINGS.colorLook).name,2200);
    });
  }
  fvRefreshExp();
}

/* ---------- tick ---------- */
function updateFilaVisual(dt,elapsed){
  if(typeof DAY==='undefined'||typeof P==='undefined')return;
  fvUpdateBloom();
  fvUpdatePost(dt);
  fvUpdateGpuRain(elapsed);
  fvUpdateHeadCones();
  fvUpdateShops();
  FV.envTimer-=dt;
  if(FV.envTimer<=0){
    FV.envTimer=2;
    if(fvSettingOn('envDynamic')){
      var key=fvPhaseKey(DAY.phase);
      if(key!==FV.envPhase)fvRebakeEnv(key);
    }
    fvRefreshExp();
  }
}

/* ---------- nascimento ---------- */
(function fvInit(){
  fvWireExp();
  setTimeout(function(){fvApplyMaps();fvInitShops();},60);
  if(typeof redrawProceduralTextures==='function'&&!redrawProceduralTextures._fvWrapped){
    var orig=redrawProceduralTextures;
    redrawProceduralTextures=function(){
      var r=orig.apply(this,arguments);
      /* textura redesenhada: mapas acompanham a resolucao nova */
      scene.traverse(function(o){
        var mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
        mats.forEach(function(m){
          if(m&&m.userData&&m.userData.parallaxKind&&!m.userData.realTex){
            if(m.normalMap){m.normalMap.dispose();m.normalMap=null;}
            if(m.roughnessMap){m.roughnessMap.dispose();m.roughnessMap=null;}
            m.needsUpdate=true;
          }
        });
      });
      fvApplyMaps();return r;
    };
    redrawProceduralTextures._fvWrapped=1;
  }
})();
