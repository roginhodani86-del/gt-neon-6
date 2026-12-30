/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 21
   Rodada extra 23/12/2026, itens 07–10 da lista do diretor
   ------------------------------------------------------------
   07 textura alta/4K opcional · 08 parallax em tudo ·
   09 grama que dobra · 10 árvore balançando e folha caindo.
   (O item 06, ciclo de clima, mora no módulo 20.)
   Carregado por último pelo index.html (defer). Escopo global
   compartilhado, igual aos outros módulos. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ============================================================
   ITEM 07 — TEXTURA ALTA/4K NO MENU (opcional, desligada)
   O redesenho de verdade mora no módulo 02 (registro de texturas
   procedurais). Aqui fica só a opção do ESC, com o custo de VRAM
   estimado na cara: na GTX 970 de 4 GB do diretor, 4K é pra
   testar e voltar se engasgar — nunca padrão.
   ============================================================ */
var textureApplying=false;
function textureTierLabel(tier){
  return tier==='4k'?'4K':(tier==='high'?'ALTA':'NORMAL');
}
function textureLimitedHere(tier){
  return tier!=='normal'&&(PERF.weak||PERF.mid||PERF.strong||HW.gpuClass==='software');
}
function refreshGraphicsEsc(){
  function setVal(id,txt){var el=$(id);if(el){var v=el.querySelector('.val');if(v)v.textContent=txt;}}
  var tier=textureQualityTier();
  setVal('escTexture',textureApplying?'APLICANDO…'
    :textureTierLabel(tier)+(textureLimitedHere(tier)?' (limitado aqui)':''));
  var pmode=(typeof parallaxEffectiveMode==='function')?parallaxEffectiveMode():'off';
  setVal('escParallax',SETTINGS.parallax==='auto'
    ?'AUTOMÁTICO ('+(pmode==='on'?'ligado':pmode==='low'?'reduzido':'desligado aqui')+')'
    :SETTINGS.parallax==='on'?(pmode==='low'?'LIGADO (reduzido aqui)':'LIGADO')
    :SETTINGS.parallax==='low'?'REDUZIDO':'DESLIGADO');
  var info=$('escTextureInfo');
  if(info){
    var mb=Math.round(textureMemoryEstimateMB(tier));
    info.textContent='~'+mb+' MB estimados'+
      (tier==='4k'?' • principais até 4096 • GTX 970: volte se engasgar'
      :tier==='high'?' • principais até 2048'
      :' • padrão leve pra GTX 970');
  }
  /* espelho na seção EXPERIMENTAIS (mesma configuração, peso na cara) */
  setVal('expTexture',textureApplying?'APLICANDO…':(tier==='4k'?'DESATIVAR':'ATIVAR'));
  setVal('expParallax',SETTINGS.parallax==='on'?'DESATIVAR':'ATIVAR');
  setVal('expGrass',SETTINGS.grassBend==='on'?'DESATIVAR':'ATIVAR');
  setVal('expLeaves',SETTINGS.leaves==='on'?'DESATIVAR':'ATIVAR');
  setVal('expUrban',SETTINGS.urbanLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expTransit',SETTINGS.transitLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expEmergency',SETTINGS.emergencyLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expAtmosphere',SETTINGS.atmosphereLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expWaterSky',SETTINGS.waterSkyLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expCitySound',SETTINGS.citySoundLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expPlaces',SETTINGS.placesLife==='max'?'DESATIVAR':'ATIVAR');
  setVal('expFinal',SETTINGS.finalLife==='max'?'DESATIVAR':'ATIVAR');
  [['expTexture',tier==='4k'],['expParallax',SETTINGS.parallax==='on'],
   ['expGrass',SETTINGS.grassBend==='on'],['expLeaves',SETTINGS.leaves==='on'],
   ['expUrban',SETTINGS.urbanLife==='max'],
   ['expTransit',SETTINGS.transitLife==='max'],
   ['expEmergency',SETTINGS.emergencyLife==='max'],
   ['expAtmosphere',SETTINGS.atmosphereLife==='max'],
   ['expWaterSky',SETTINGS.waterSkyLife==='max'],
   ['expCitySound',SETTINGS.citySoundLife==='max'],
   ['expPlaces',SETTINGS.placesLife==='max'],
   ['expFinal',SETTINGS.finalLife==='max']].forEach(function(p){
    var el=$(p[0]);if(el)el.classList.toggle('on',!!p[1]);});
}
(function wireTextureEsc(){
  var btn=$('escTexture');
  if(!btn)return;
  btn.addEventListener('click',function(){
    if(textureApplying)return;
    var order=['normal','high','4k'];
    SETTINGS.textureQuality=order[(order.indexOf(SETTINGS.textureQuality)+1)%order.length];
    saveSettings();
    textureApplying=true;
    refreshGraphicsEsc();
    /* respiro pro ESC pintar "APLICANDO…" antes do redesenho pesado */
    setTimeout(function(){
      var stats=redrawProceduralTextures();
      textureApplying=false;
      refreshGraphicsEsc();
      toast('🖼️ TEXTURAS: '+textureTierLabel(stats.tier),
        stats.tier==='normal'
          ?'Voltou pro padrão leve — '+stats.changed+' texturas redesenhadas, ~'+Math.round(stats.mb)+' MB'
          :stats.changed+' de '+stats.total+' texturas redesenhadas em resolução maior, ~'+
            Math.round(stats.mb)+' MB de VRAM'+
            (textureLimitedHere(stats.tier)?' (limitado neste aparelho pra não fritar)'
            :stats.tier==='4k'?' — na GTX 970, se engasgar, volta pra ALTA':''),
        4200);
    },40);
  });
  refreshGraphicsEsc();
})();

/* ============================================================
   ITEM 08 — PARALLAX EM TUDO (POM de verdade)
   Parede, calçada, asfalto, telhado, pedra e tronco (e ainda
   terreno, terra, piso e as superfícies fundidas da expansão):
   o fragmento caminha em camadas pela altura da própria textura
   conforme o ângulo da câmera — junta da calçada, trinca do
   asfalto, janela recuada, fissura da casca e grão da pedra
   ganham profundidade que se move com o olhar, não só bump.
   Referência: parallax occlusion mapping com frame cotangente
   por derivadas (sem precisar de tangente no modelo), fade por
   distância pra não cintilar longe. Opção no ESC; AUTOMÁTICO
   desliga no celular fraco e em GPU de software, reduz no
   celular médio/forte e liga cheio no PC do diretor.
   ============================================================ */
var PARALLAX_MATS=[];
var parallaxUniforms={strength:{value:0},steps:{value:0}};
function parallaxEffectiveMode(){
  var mode=SETTINGS.parallax||'auto';
  var limited=PERF.weak||HW.gpuClass==='software';
  if(mode==='auto'){
    if(PERF.mobile){
      /* parallax é efeito caro: leve/mediano- desligado, mediano/alta
         reduzido, ultra opcional ligado (fraco continua no reduzido) */
      if(mobileStepIdx<=1)return 'off';
      if(mobileStepIdx>=4&&!limited)return 'on';
      return 'low';
    }
    if(limited)return 'off';
    return 'on';
  }
  /* manual respeitado, mas cheio em GPU de software/celular fraco
     congela o quadro: nesses aparelhos o teto é o reduzido */
  if(mode==='on'&&limited)return 'low';
  return mode;
}
function parallaxStrengthFor(kind){
  if(kind==='wall')return 0.010;
  if(kind==='sidewalk')return 0.007;
  if(kind==='asphalt')return 0.014;
  if(kind==='roof')return 0.016;
  if(kind==='stone')return 0.030;
  if(kind==='trunk')return 0.026;
  if(kind==='terrain')return 0.008;
  if(kind==='dirt'||kind==='floor')return 0.016;
  if(kind==='grass'||kind==='sand')return 0.012;
  if(kind==='expSurface')return 0.050; /* metros, no espaço do mundo */
  return 0.012;
}
function parallaxInject(mat){
  var kind=mat&&mat.userData&&mat.userData.parallaxKind;
  if(!kind||mat.userData.parallaxRegistered)return;
  var prevCompile=mat.onBeforeCompile,prevKey=mat.customProgramCacheKey;
  mat.onBeforeCompile=function(shader){
    if(prevCompile)prevCompile.call(mat,shader);
    shader.uniforms.uParallaxStrength=parallaxUniforms.strength;
    shader.uniforms.uParallaxSteps=parallaxUniforms.steps;
    shader.uniforms.uParallaxBase={value:parallaxStrengthFor(kind)};
    shader.uniforms.uParallaxKind={value:kind==='wall'?1:0};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',
        '#include <common>\nvarying vec3 vParallaxWorldPos;\nvarying vec3 vParallaxViewNormal;')
      .replace('#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n'+
        '{ vec3 gtN=objectNormal;\n'+
        '#ifdef USE_INSTANCING\n'+
        'gtN=mat3(instanceMatrix)*gtN;\n'+
        '#endif\n'+
        'vParallaxViewNormal=normalize(normalMatrix*gtN); }')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'+
        '{ vec4 gtWP=vec4(transformed,1.0);\n'+
        '#ifdef USE_INSTANCING\n'+
        'gtWP=instanceMatrix*gtWP;\n'+
        '#endif\n'+
        'vParallaxWorldPos=(modelMatrix*gtWP).xyz; }');
    var fragHead='#include <common>\n'+
      'varying vec3 vParallaxWorldPos;\nvarying vec3 vParallaxViewNormal;\n'+
      'uniform float uParallaxStrength;\nuniform float uParallaxSteps;\n'+
      'uniform float uParallaxBase;\nuniform float uParallaxKind;\n'+
      'vec2 gtParallaxUv;\nfloat gtParallaxHeight;\n';
    if(kind==='expSurface'){
      /* expansão fundida não tem UV útil (parede/telhado/calçada num
         material só): padrão procedural no espaço do mundo, com o
         mesmo passeio em camadas conforme o ângulo da câmera */
      fragHead+=
        'float gtHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+
        'float gtNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);'+
        'return mix(mix(gtHash(i),gtHash(i+vec2(1.0,0.0)),f.x),'+
        'mix(gtHash(i+vec2(0.0,1.0)),gtHash(i+vec2(1.0,1.0)),f.x),f.y);}\n'+
        'float gtExpHeight(vec2 p,float mode){\n'+
        ' float grain=gtNoise(p*2.7)*0.55+gtNoise(p*7.3)*0.30+gtNoise(p*17.0)*0.15;\n'+
        ' float groove=0.0;\n'+
        ' if(mode<0.5){groove=smoothstep(0.06,0.0,abs(fract(p.y/0.45)-0.5)*0.45);}\n'+
        ' else if(mode<1.5){groove=smoothstep(0.07,0.0,abs(fract(p.y/0.55)-0.5)*0.55);}\n'+
        ' else{vec2 grid=abs(fract(p/3.0)-0.5)*3.0;groove=smoothstep(0.09,0.0,min(grid.x,grid.y));}\n'+
        ' return clamp(grain*(1.0-groove*0.55),0.0,1.0);}\n';
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>',fragHead)
        .replace('#include <map_fragment>',
          'gtParallaxUv=vec2(0.0);gtParallaxHeight=1.0;\n'+
          '{\n'+
          ' float gtDist=length(vViewPosition);\n'+
          ' float gtStrength=uParallaxStrength*uParallaxBase*smoothstep(170.0,42.0,gtDist);\n'+
          ' if(gtStrength>0.0001&&uParallaxSteps>0.5){\n'+
          '  vec3 gtNw=normalize(cross(dFdx(vParallaxWorldPos),dFdy(vParallaxWorldPos)));\n'+
          '  vec3 gtVw=normalize(cameraPosition-vParallaxWorldPos);\n'+
          '  if(dot(gtNw,gtVw)<0.0)gtNw=-gtNw;\n'+
          '  vec2 gtP2;float gtMode;vec3 gtT;vec3 gtB;\n'+
          '  if(abs(gtNw.y)>0.62){gtP2=vParallaxWorldPos.xz;gtMode=vParallaxWorldPos.y>1.35?1.0:2.0;gtT=vec3(1.0,0.0,0.0);gtB=vec3(0.0,0.0,1.0);}\n'+
          '  else if(abs(gtNw.x)>abs(gtNw.z)){gtP2=vec2(vParallaxWorldPos.z,vParallaxWorldPos.y);gtMode=0.0;gtT=vec3(0.0,0.0,1.0);gtB=vec3(0.0,1.0,0.0);}\n'+
          '  else{gtP2=vec2(vParallaxWorldPos.x,vParallaxWorldPos.y);gtMode=0.0;gtT=vec3(1.0,0.0,0.0);gtB=vec3(0.0,1.0,0.0);}\n'+
          '  vec3 gtVt=vec3(dot(gtVw,gtT),dot(gtVw,gtB),dot(gtVw,gtNw));\n'+
          '  vec2 gtOff=(gtVt.xy/max(gtVt.z,0.14))*gtStrength;\n'+
          '  float gtLayer=1.0/uParallaxSteps;float gtDepth=0.0;\n'+
          '  vec2 gtDelta=gtOff*gtLayer;vec2 gtCur=gtP2;\n'+
          '  float gtH=gtExpHeight(gtCur,gtMode);\n'+
          '  for(int i=0;i<16;i++){\n'+
          '   if(float(i)>=uParallaxSteps||gtDepth>=gtH)break;\n'+
          '   gtCur-=gtDelta;gtH=gtExpHeight(gtCur,gtMode);gtDepth+=gtLayer;\n'+
          '  }\n'+
          '  gtParallaxHeight=clamp(gtH,0.0,1.0);\n'+
          '  diffuseColor.rgb*=0.84+0.22*gtParallaxHeight;\n'+
          ' }\n'+
          '}\n'+
          '#include <map_fragment>');
    }else{
      /* a função de altura lê `map`, então entra DEPOIS de
         map_pars_fragment declarar o sampler (senão o GLSL quebra) */
      var heightFn=
        '#include <map_pars_fragment>\n'+
        '#ifdef USE_MAP\n'+
        'float gtParallaxHeightAt(vec2 uv){\n'+
        ' vec3 c=texture2D(map,uv).rgb;\n'+
        ' float lum=dot(c,vec3(0.299,0.587,0.114));\n'+
        /* fachada: parede é o alto; janela e caixilho ficam recuados */
        ' if(uParallaxKind>0.5)return clamp(1.0-abs(lum-0.55)*1.45,0.0,1.0);\n'+
        ' return lum;}\n'+
        '#endif\n';
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>',fragHead)
        .replace('#include <map_pars_fragment>',heightFn)
        .replace('#include <map_fragment>',
          '#ifdef USE_MAP\n'+
          ' gtParallaxUv=vMapUv;gtParallaxHeight=1.0;\n'+
          ' float gtDist=length(vViewPosition);\n'+
          ' float gtStrength=uParallaxStrength*uParallaxBase*smoothstep(170.0,42.0,gtDist);\n'+
          ' if(gtStrength>0.0001&&uParallaxSteps>0.5){\n'+
          '  vec3 gtN=normalize(vParallaxViewNormal);\n'+
          '  vec3 gtSurf=-vViewPosition;\n'+
          '  vec3 gtDp1=dFdx(gtSurf);vec3 gtDp2=dFdy(gtSurf);\n'+
          '  vec2 gtDuv1=dFdx(vMapUv);vec2 gtDuv2=dFdy(vMapUv);\n'+
          '  vec3 gtDp2Perp=cross(gtDp2,gtN);vec3 gtDp1Perp=cross(gtN,gtDp1);\n'+
          '  vec3 gtT=gtDp2Perp*gtDuv1.x+gtDp1Perp*gtDuv2.x;\n'+
          '  vec3 gtB=gtDp2Perp*gtDuv1.y+gtDp1Perp*gtDuv2.y;\n'+
          '  float gtInv=inversesqrt(max(dot(gtT,gtT),dot(gtB,gtB))+0.00000001);\n'+
          '  mat3 gtTBN=mat3(gtT*gtInv,gtB*gtInv,gtN);\n'+
          '  vec3 gtView=normalize(vViewPosition)*gtTBN;\n'+
          '  vec2 gtP=(gtView.xy/max(gtView.z,0.14))*gtStrength;\n'+
          '  float gtLayer=1.0/uParallaxSteps;float gtDepth=0.0;\n'+
          '  vec2 gtDelta=gtP*gtLayer;vec2 gtUv=vMapUv;\n'+
          '  float gtHeight=gtParallaxHeightAt(gtUv);\n'+
          '  for(int i=0;i<16;i++){\n'+
          '   if(float(i)>=uParallaxSteps||gtDepth>=gtHeight)break;\n'+
          '   gtUv-=gtDelta;gtHeight=gtParallaxHeightAt(gtUv);gtDepth+=gtLayer;\n'+
          '  }\n'+
          '  vec2 gtPrevUv=gtUv+gtDelta;\n'+
          '  float gtAfter=gtHeight-gtDepth;\n'+
          '  float gtBefore=gtParallaxHeightAt(gtPrevUv)-(gtDepth-gtLayer);\n'+
          '  float gtWeight=clamp(gtAfter/max(gtAfter-gtBefore,0.0001),0.0,1.0);\n'+
          '  gtParallaxUv=mix(gtUv,gtPrevUv,gtWeight);\n'+
          '  gtParallaxHeight=clamp(gtHeight,0.0,1.0);\n'+
          ' }\n'+
          ' vec4 sampledDiffuseColor=texture2D(map,gtParallaxUv);\n'+
          ' diffuseColor*=sampledDiffuseColor;\n'+
          ' diffuseColor.rgb*=0.86+0.14*gtParallaxHeight;\n'+
          '#endif')
        /* janela acesa e bump leem o MESMO UV deslocado: nada desencontra.
           No onBeforeCompile os chunks ainda são #include, então troca-se
           a linha do include pelo chunk equivalente já deslocado. */
        .replace('#include <emissivemap_fragment>',
          '#ifdef USE_EMISSIVEMAP\n'+
          ' vec4 emissiveColor=texture2D(emissiveMap,gtParallaxUv);\n'+
          ' totalEmissiveRadiance*=emissiveColor.rgb;\n'+
          '#endif')
        .replace('#include <bumpmap_pars_fragment>',
          '#ifdef USE_BUMPMAP\n'+
          ' uniform sampler2D bumpMap;\n'+
          ' uniform float bumpScale;\n'+
          ' vec2 dHdxy_fwd(){\n'+
          '  vec2 dSTdx=dFdx(gtParallaxUv);\n'+
          '  vec2 dSTdy=dFdy(gtParallaxUv);\n'+
          '  float Hll=bumpScale*texture2D(bumpMap,gtParallaxUv).x;\n'+
          '  float dBx=bumpScale*texture2D(bumpMap,gtParallaxUv+dSTdx).x-Hll;\n'+
          '  float dBy=bumpScale*texture2D(bumpMap,gtParallaxUv+dSTdy).x-Hll;\n'+
          '  return vec2(dBx,dBy);}\n'+
          ' vec3 perturbNormalArb(vec3 surf_pos,vec3 surf_norm,vec2 dHdxy,float faceDirection){\n'+
          '  vec3 vSigmaX=normalize(dFdx(surf_pos.xyz));\n'+
          '  vec3 vSigmaY=normalize(dFdy(surf_pos.xyz));\n'+
          '  vec3 vN=surf_norm;\n'+
          '  vec3 R1=cross(vSigmaY,vN);\n'+
          '  vec3 R2=cross(vN,vSigmaX);\n'+
          '  float fDet=dot(vSigmaX,R1)*faceDirection;\n'+
          '  vec3 vGrad=sign(fDet)*(dHdxy.x*R1+dHdxy.y*R2);\n'+
          '  return normalize(abs(fDet)*surf_norm-vGrad);}\n'+
          '#endif');
    }
  };
  mat.customProgramCacheKey=function(){
    var base=(prevKey&&prevKey!==THREE.Material.prototype.customProgramCacheKey)
      ?prevKey.call(mat):mat.type;
    return base+'|parallax-'+kind;
  };
  mat.userData.parallaxRegistered=true;
  PARALLAX_MATS.push(mat);
}
function parallaxCollectMaterials(){
  var seen=[];
  scene.traverse(function(o){
    if(!o.material)return;
    var mats=Array.isArray(o.material)?o.material:[o.material];
    mats.forEach(function(m){
      if(m&&m.userData&&m.userData.parallaxKind&&seen.indexOf(m)<0){
        seen.push(m);parallaxInject(m);
      }
    });
  });
  return PARALLAX_MATS.length;
}
function parallaxApplySettings(){
  var mode=parallaxEffectiveMode();
  var limited=PERF.weak||HW.gpuClass==='software';
  parallaxUniforms.strength.value=(mode==='on')?1:((mode==='low')?(limited?0.35:0.45):0);
  parallaxUniforms.steps.value=(mode==='on')?12:((mode==='low')?(limited?4:6):0);
  return mode;
}
parallaxCollectMaterials();
parallaxApplySettings();
(function wireParallaxEsc(){
  var btn=$('escParallax');
  if(!btn)return;
  btn.addEventListener('click',function(){
    var order=['auto','on','low','off'];
    SETTINGS.parallax=order[(order.indexOf(SETTINGS.parallax)+1)%order.length];
    saveSettings();
    var mode=parallaxApplySettings();
    refreshGraphicsEsc();
    toast('🧱 PARALLAX: '+(SETTINGS.parallax==='auto'?'AUTOMÁTICO':
        SETTINGS.parallax==='on'?'LIGADO':SETTINGS.parallax==='low'?'REDUZIDO':'DESLIGADO'),
      mode==='off'
        ?(SETTINGS.parallax==='auto'
          ?'Desligado sozinho neste aparelho (celular fraco/GPU de software) pra não pesar'
          :'Superfície volta a ser lisa — mais leve se travar')
        :'Parede, calçada, asfalto, telhado, pedra e tronco com profundidade ao olhar de lado'+
          (mode==='low'?' (reduzido)':''),
      3600);
  });
})();

/* ================================================================
   ITEM 9 — GRAMA QUE DOBRA
   Player, sócio, pedestres e carros próximos viram "pisantes" em
   uniforms pro shader da grama (módulo 03). Cada pisante deixa um
   rastro curto que enfraquece em ~1,2–1,7 s: a grama abre, achata
   e volta suave atrás de quem passou. Só perto do player; no
   celular fraco são menos pisantes e alcance menor.
   ================================================================ */
var GRASS_TRAIL=[];
var GRASS_LAST_SPAWN={};

/* EXPERIMENTAL grama que dobra: automático = detector; ligado = alcance
   e pisantes no máximo do aparelho (fraco continua no teto seguro);
   reduzido = poucos pisantes; desligado = só vento, sem rastro */
function grassBendMode(){
  var m=(typeof SETTINGS!=='undefined'&&SETTINGS.grassBend)||'auto';
  if(m==='on'&&(PERF.weak||HW.gpuClass==='software'))return 'low';
  return m;
}
function grassRange(){
  var m=grassBendMode();
  if(m==='off')return 0;
  if(m==='low')return 34;
  if(m==='on')return PERF.mobile?56:74;
  return PERF.weak?38:(PERF.mobile?48:62);
}
function grassActorCap(){
  var m=grassBendMode();
  if(m==='off')return 0;
  if(m==='low')return 8;
  return PERF.weak?16:(PERF.mobile?24:GRASS_ACTOR_MAX);
}

function grassPersonActor(id,x,z,heading,speed,priority){
  return {id:id,x:x,z:z,fx:Math.sin(heading),fz:Math.cos(heading),
    len:1.18,wid:0.92,strength:0.84+Math.min(Math.abs(speed||0)/7,0.22),
    flatten:0.58,speed:Math.abs(speed||0),spacing:0.48,trailLife:1.2,
    trailLen:0.84,trailWid:0.60,priority:priority};
}
function grassCarActor(id,car,priority){
  var sp=car.speed||0,sgn=sp<0?-1:1;
  var dims=car.dims||{l:4.4,w:1.9};
  return {id:id,x:car.x,z:car.z,
    fx:Math.sin(car.heading)*sgn,fz:Math.cos(car.heading)*sgn,
    len:Math.max(2.2,dims.l*0.5+1.05),wid:Math.max(1.15,dims.w*0.5+0.55),
    strength:0.98,flatten:1,speed:Math.abs(sp),spacing:1.15,trailLife:1.7,
    trailLen:2.35,trailWid:Math.max(1.05,dims.w*0.5+0.35),priority:priority};
}
function grassCollectActors(range){
  var list=[];
  var inGame=(typeof P!=='undefined')&&(P.started||(typeof PHOTO_MODE!=='undefined'&&PHOTO_MODE));
  if(!inGame)return list;
  if(P.inCar)list.push(grassCarActor('player-car',P.inCar,0));
  else list.push(grassPersonActor('player',P.x,P.z,P.heading,P.speed,0));
  if(!P.inCar&&P.partner&&P.partner.visible!==false){
    var pp=P.partner.position;
    if(Math.hypot(pp.x-P.x,pp.z-P.z)<range+12){
      var ps=(typeof partnerState!=='undefined')?partnerState:{heading:P.heading,speed:0};
      list.push(grassPersonActor('partner',pp.x,pp.z,ps.heading,ps.speed,1));
    }
  }
  if(typeof cars!=='undefined'){
    var nearCars=[];
    for(var i=0;i<cars.length;i++){
      var c=cars[i];
      if(c===P.inCar||Math.abs(c.speed||0)<=0.15)continue;
      var dc=Math.hypot(c.x-P.x,c.z-P.z);
      if(dc<range+8)nearCars.push({car:c,d:dc});
    }
    nearCars.sort(function(a,b){return a.d-b.d;});
    nearCars.slice(0,10).forEach(function(nc,idx){
      list.push(grassCarActor('car-'+cars.indexOf(nc.car),nc.car,2+idx*0.01));
    });
  }
  if(typeof peds!=='undefined'){
    var nearPeds=[];
    for(var j=0;j<peds.length;j++){
      var ped=peds[j];
      if(!ped.mesh||ped.densityOff)continue;
      var dp=Math.hypot(ped.mesh.position.x-P.x,ped.mesh.position.z-P.z);
      if(dp<range)nearPeds.push({ped:ped,d:dp,index:j});
    }
    nearPeds.sort(function(a,b){return a.d-b.d;});
    nearPeds.slice(0,14).forEach(function(np,idx){
      var ped=np.ped;
      var spd=(typeof ped.speed==='number')?ped.speed:Math.hypot(ped.vx||0,ped.vz||0);
      list.push(grassPersonActor('ped-'+np.index,ped.mesh.position.x,ped.mesh.position.z,
        ped.heading||0,spd,3+idx*0.01));
    });
  }
  return list;
}
function updateGrassBend(dt){
  dt=Math.min(Math.max(dt||0,0),0.1);
  var range=grassRange();
  if(typeof grassPlayerUniform!=='undefined'&&typeof P!=='undefined'){
    grassPlayerUniform.value.set(P.x,P.z,range,0);
  }
  if(typeof grassWindUniform!=='undefined'&&typeof WEATHER!=='undefined'){
    grassWindUniform.value.set(WEATHER.windX,WEATHER.windZ,WEATHER.gust,WEATHER.storm);
  }
  if(grassBendMode()==='off'){ /* desligado: vento continua, pisante some */
    GRASS_TRAIL.length=0;
    if(typeof grassActorUniform!=='undefined')
      for(var zi=0;zi<GRASS_ACTOR_MAX;zi++){
        grassActorUniform.value[zi].set(0,0,0,0);
        grassActorDirUniform.value[zi].set(0,1,0,0);
      }
    return;
  }
  var actors=grassCollectActors(range);
  /* rastro: ponto nasce onde o pisante estava, não onde ele está,
     pra não dobrar a força embaixo do pé/pneu */
  actors.forEach(function(a){
    if(a.speed<=0.45){delete GRASS_LAST_SPAWN[a.id];return;}
    var last=GRASS_LAST_SPAWN[a.id];
    if(!last){GRASS_LAST_SPAWN[a.id]={x:a.x,z:a.z};return;}
    if(Math.hypot(a.x-last.x,a.z-last.z)>=a.spacing){
      GRASS_TRAIL.push({x:last.x,z:last.z,fx:a.fx,fz:a.fz,
        len:a.trailLen,wid:a.trailWid,strength:a.strength*0.86,
        flatten:a.flatten,age:0,life:a.trailLife});
      GRASS_LAST_SPAWN[a.id]={x:a.x,z:a.z};
    }
  });
  for(var i=GRASS_TRAIL.length-1;i>=0;i--){
    GRASS_TRAIL[i].age+=dt;
    if(GRASS_TRAIL[i].age>=GRASS_TRAIL[i].life)GRASS_TRAIL.splice(i,1);
  }
  if(GRASS_TRAIL.length>48)GRASS_TRAIL.splice(0,GRASS_TRAIL.length-48);
  if(typeof grassActorUniform==='undefined')return;
  var cap=grassActorCap(),slot=0;
  function put(x,z,fx,fz,len,wid,strength,flatten){
    if(slot>=cap||slot>=GRASS_ACTOR_MAX)return;
    grassActorUniform.value[slot].set(x,z,len,strength);
    grassActorDirUniform.value[slot].set(fx,fz,wid,flatten);
    slot++;
  }
  actors.sort(function(a,b){return a.priority-b.priority;});
  actors.forEach(function(a){put(a.x,a.z,a.fx,a.fz,a.len,a.wid,a.strength,a.flatten);});
  GRASS_TRAIL.slice().sort(function(a,b){return a.age-b.age;}).forEach(function(t){
    var k=Math.max(0,1-t.age/t.life);
    put(t.x,t.z,t.fx,t.fz,t.len*(1+t.age*0.10),t.wid,
      t.strength*Math.pow(k,1.35),t.flatten*k);
  });
  for(;slot<GRASS_ACTOR_MAX;slot++){
    grassActorUniform.value[slot].set(0,0,0,0);
    grassActorDirUniform.value[slot].set(0,1,0,0);
  }
}
function updateVegetation(dt,t){
  updateGrassBend(dt);
  updateFallingLeaves(dt,t);
}

/* ================================================================
   ITEM 10 — FOLHA CAINDO DE VERDADE
   Pool instanciado pequeno, só de copas perto do player: a folha
   solta da copa, cai girando e planando, deriva no vento do ciclo
   de clima, pousa no chão (ou boia na água), fica um pouco e é
   reciclada. Tempestade arranca muito mais folha que tempo limpo.
   ================================================================ */
var LEAF_MAX=PERF.weak?48:(PERF.mobile?90:((typeof HW!=='undefined'&&HW.gpuClass==='software')?60:150));
var LEAF_RANGE=PERF.weak?34:(PERF.mobile?44:58);
var LEAVES=[];
var leafMesh=null,leafDummy=null,leafSpawnAcc=0,leafCrownCache=[],leafCrownCacheAt={x:1e9,z:1e9,t:-9};

(function buildLeafPool(){
  if(typeof THREE==='undefined')return;
  /* folha em losango com nervura levantada: silhueta sem textura */
  var geo=new THREE.BufferGeometry();
  var pos=new Float32Array([
    0,0.19,0,     0.085,0.02,0.018,  0,0,0.045,
    0,0.19,0,     0,0,0.045,         -0.085,0.02,0.018,
    0.085,0.02,0.018, 0,-0.19,0,    0,0,0.045,
    0,0,0.045,    0,-0.19,0,        -0.085,0.02,0.018
  ]);
  var nor=new Float32Array(pos.length);
  for(var i=0;i<pos.length;i+=3){nor[i]=0;nor[i+1]=0;nor[i+2]=1;}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  var mat=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide,
    emissive:0x1a2b12,emissiveIntensity:0.35});
  leafMesh=new THREE.InstancedMesh(geo,mat,LEAF_MAX);
  leafMesh.frustumCulled=false;
  /* folha assentada: sombra de verdade no PC; no fraco/software ela
     pousa exata no chão e deita plana, sem flutuar */
  leafMesh.castShadow=!PERF.mobile&&!(typeof HW!=='undefined'&&HW.gpuClass==='software');
  leafMesh.receiveShadow=true;
  leafMesh.renderOrder=2;
  leafDummy=new THREE.Object3D();
  var col=new THREE.Color(0x57a83e);
  for(var j=0;j<LEAF_MAX;j++){
    LEAVES.push({active:false,x:0,y:-50,z:0,vx:0,vy:0,vz:0,
      rx:0,ry:0,rz:0,sx:0,sy:0,sz:0,scale:1,state:'fall',
      groundY:0,age:0,life:6,phase:Math.random()*6.28,kind:'shade'});
    leafDummy.position.set(0,-50,0);leafDummy.scale.setScalar(0.0001);
    leafDummy.rotation.set(0,0,0);leafDummy.updateMatrix();
    leafMesh.setMatrixAt(j,leafDummy.matrix);
    leafMesh.setColorAt(j,col);
  }
  leafMesh.instanceMatrix.needsUpdate=true;
  if(leafMesh.instanceColor)leafMesh.instanceColor.needsUpdate=true;
  if(typeof worldGroup!=='undefined')worldGroup.add(leafMesh);
  else if(typeof scene!=='undefined')scene.add(leafMesh);
})();

function leafGroundY(x,z){
  var gy=(typeof groundHeight==='function')?groundHeight(x,z):0;
  if(typeof MANSION!=='undefined'&&
     Math.abs(x-MANSION.x)<MANSION.hw&&Math.abs(z-MANSION.z)<MANSION.hd){
    return gy+7.4; /* pousa no telhado, não atravessa a mansão */
  }
  if(typeof isWater==='function'&&isWater(x,z)&&gy<0.02)return 0.035; /* boia */
  return gy+0.035;
}
function leafNearCrowns(t){
  if(typeof TREE_CROWNS==='undefined'||typeof P==='undefined')return [];
  var moved=Math.hypot(P.x-leafCrownCacheAt.x,P.z-leafCrownCacheAt.z);
  if(moved<8&&t-leafCrownCacheAt.t<1.2)return leafCrownCache;
  leafCrownCache=[];
  for(var i=0;i<TREE_CROWNS.length;i++){
    var c=TREE_CROWNS[i];
    var d=Math.hypot(c.x-P.x,c.z-P.z);
    if(d<LEAF_RANGE)leafCrownCache.push({crown:c,d:d});
  }
  leafCrownCacheAt={x:P.x,z:P.z,t:t};
  return leafCrownCache;
}
function spawnLeaf(t){
  var near=leafNearCrowns(t);
  if(!near.length)return false;
  var slot=null,slotIndex=-1,oldest=null,oldestIndex=-1;
  for(var i=0;i<LEAVES.length;i++){
    if(!LEAVES[i].active){slot=LEAVES[i];slotIndex=i;break;}
    if(!oldest||LEAVES[i].age>oldest.age){oldest=LEAVES[i];oldestIndex=i;}
  }
  if(!slot){slot=oldest;slotIndex=oldestIndex;}
  if(!slot)return false;
  /* copa perto pesa mais: folha longe demais nem aparece */
  var total=0,weights=[];
  near.forEach(function(n){
    var w=1/(1+n.d*0.08);weights.push(w);total+=w;
  });
  var pickAt=Math.random()*total,crown=near[0].crown;
  for(var k=0;k<near.length;k++){
    pickAt-=weights[k];
    if(pickAt<=0){crown=near[k].crown;break;}
  }
  var ang=Math.random()*Math.PI*2,rr=crown.r*(0.45+Math.random()*0.6);
  slot.x=crown.x+Math.cos(ang)*rr;
  slot.z=crown.z+Math.sin(ang)*rr;
  slot.y=crown.y+(Math.random()-0.42)*crown.r*0.72;
  slot.kind=crown.kind;
  var gust=(typeof WEATHER!=='undefined')?WEATHER.gust:0.25;
  slot.vx=(typeof WEATHER!=='undefined'?WEATHER.windX:0.7)*(0.4+gust*1.6);
  slot.vz=(typeof WEATHER!=='undefined'?WEATHER.windZ:0.7)*(0.4+gust*1.6);
  slot.vy=-0.12-Math.random()*0.25;
  slot.rx=Math.random()*6.28;slot.ry=Math.random()*6.28;slot.rz=Math.random()*6.28;
  slot.sx=(Math.random()-0.5)*5.2;slot.sy=(Math.random()-0.5)*4.2;slot.sz=(Math.random()-0.5)*5.2;
  slot.scale=(crown.kind==='palm'?1.55:(crown.kind==='pine'?0.72:1))*(0.82+Math.random()*0.5);
  slot.state='fall';slot.age=0;slot.life=5+Math.random()*4;
  slot.phase=Math.random()*6.28;slot.active=true;
  slot.groundY=leafGroundY(slot.x,slot.z);
  if(leafMesh){
    var palette={
      shade:[0x57a83e,0x7ac74f,0xa8c256,0xd8b84a],
      flower:[0x6ab86a,0xff9ac8,0xfff0f6,0xc8e88a],
      pine:[0x2e6b3e,0x3a7d46,0x8a6a3a],
      palm:[0x7ac74f,0xb8c256,0xd8b84a,0x9a7a3a]
    };
    var cols=palette[crown.kind]||palette.shade;
    leafMesh.setColorAt(slotIndex,new THREE.Color(cols[Math.floor(Math.random()*cols.length)]));
    if(leafMesh.instanceColor)leafMesh.instanceColor.needsUpdate=true;
  }
  return true;
}
function updateFallingLeaves(dt,t){
  if(!leafMesh)return;
  dt=Math.min(Math.max(dt||0,0),0.05);
  t=t||0;
  var inGame=(typeof P!=='undefined')&&(P.started||(typeof PHOTO_MODE!=='undefined'&&PHOTO_MODE));
  var gust=(typeof WEATHER!=='undefined')?WEATHER.gust:0.25;
  var storm=(typeof WEATHER!=='undefined')?WEATHER.storm:0;
  /* EXPERIMENTAL folhas: desligado some com o pool; reduzido/ligado
     mexem na taxa (fraco ligado vira reduzido — teto seguro) */
  var leafMode=(typeof SETTINGS!=='undefined'&&SETTINGS.leaves)||'auto';
  if(leafMode==='on'&&(PERF.weak||HW.gpuClass==='software'))leafMode='low';
  if(leafMesh)leafMesh.visible=leafMode!=='off';
  if(inGame&&dt>0&&leafMode!=='off'){
    var rate=(1.15+6.5*Math.pow(gust,1.5)+4.2*storm)*(PERF.weak?0.45:(PERF.mobile?0.7:1))*
      (leafMode==='on'?1.9:leafMode==='low'?0.35:1);
    leafSpawnAcc+=rate*dt;
    var guard=0;
    while(leafSpawnAcc>=1&&guard<8){
      leafSpawnAcc-=1;guard++;
      if(!spawnLeaf(t)){leafSpawnAcc=0;break;}
    }
  }
  var windX=(typeof WEATHER!=='undefined')?WEATHER.windX:0.7;
  var windZ=(typeof WEATHER!=='undefined')?WEATHER.windZ:0.7;
  var windSpeed=0.7+5.2*gust+2.4*storm;
  var dirty=false;
  for(var i=0;i<LEAVES.length;i++){
    var L=LEAVES[i];
    if(!L.active)continue;
    dirty=true;
    L.age+=dt;
    if(typeof P!=='undefined'&&Math.hypot(L.x-P.x,L.z-P.z)>110){
      L.active=false;
      leafDummy.position.set(0,-50,0);leafDummy.scale.setScalar(0.0001);
      leafDummy.rotation.set(0,0,0);leafDummy.updateMatrix();
      leafMesh.setMatrixAt(i,leafDummy.matrix);
      continue;
    }
    if(L.state==='fall'){
      var terminal=L.kind==='palm'?-1.18:(L.kind==='pine'?-0.68:-0.88);
      L.vy+=(terminal-L.vy)*Math.min(1,dt*1.7)-dt*0.22;
      var sway=Math.sin(t*2.6+L.phase)*(0.55+0.8*gust);
      var targetVx=windX*windSpeed+(-windZ)*sway;
      var targetVz=windZ*windSpeed+(windX)*sway;
      L.vx+=(targetVx-L.vx)*Math.min(1,dt*1.35);
      L.vz+=(targetVz-L.vz)*Math.min(1,dt*1.35);
      L.x+=L.vx*dt;L.y+=L.vy*dt;L.z+=L.vz*dt;
      L.rx+=L.sx*dt;L.ry+=L.sy*dt;L.rz+=L.sz*dt;
      L.groundY=leafGroundY(L.x,L.z);
      if(L.y<=L.groundY){
        L.y=L.groundY;L.state='ground';L.age=0;
        L.vx*=0.25;L.vz*=0.25;L.vy=0;
      }
    }else{
      /* pousada: deita de vez, deriva um tiquinho se ventar forte e some */
      L.rx+=(-Math.PI/2-L.rx)*Math.min(1,dt*7);
      L.rz+=(0-L.rz)*Math.min(1,dt*7);
      if(gust>0.72){
        L.x+=windX*dt*(gust-0.72)*1.5;
        L.z+=windZ*dt*(gust-0.72)*1.5;
        L.y=leafGroundY(L.x,L.z);
      }
      if(L.age>=L.life){
        L.active=false;
        leafDummy.position.set(0,-50,0);leafDummy.scale.setScalar(0.0001);
        leafDummy.rotation.set(0,0,0);leafDummy.updateMatrix();
        leafMesh.setMatrixAt(i,leafDummy.matrix);
        continue;
      }
    }
    var shrink=1;
    if(L.state==='ground'&&L.life-L.age<0.6)shrink=Math.max(0.001,(L.life-L.age)/0.6);
    leafDummy.position.set(L.x,L.y,L.z);
    leafDummy.rotation.set(L.rx,L.ry,L.rz);
    leafDummy.scale.setScalar(L.scale*shrink);
    leafDummy.updateMatrix();
    leafMesh.setMatrixAt(i,leafDummy.matrix);
  }
  if(dirty)leafMesh.instanceMatrix.needsUpdate=true;
}

/* ================================================================
   EXPERIMENTAIS estilo Minecraft (diretor 23/12): coisa pesada
   nasce DESATIVADA/automática segura; ativar pede confirmação
   avisando que pode pesar/cair FPS/travar o navegador; desativar
   volta ao seguro na hora. Peso de cada item está escrito no
   painel (index.html) e a classificação da lista vai pro log.
   ================================================================ */
(function wireExperimentais(){
  var confirmBox=$('expConfirm'),confirmText=$('expConfirmText');
  var yes=$('expConfirmYes'),no=$('expConfirmNo');
  if(!confirmBox||!yes||!no)return;
  var pending=null;
  function refreshAll(){
    refreshGraphicsEsc();
    if(typeof refreshWeatherEsc==='function')refreshWeatherEsc();
  }
  var ITEMS=[
    {id:'expTexture',name:'Texturas 4K',peso:'PESADO · VRAM alta',
     isOn:function(){return SETTINGS.textureQuality==='4k';},
     apply:function(on){
       SETTINGS.textureQuality=on?'4k':'normal';saveSettings();
       textureApplying=true;refreshAll();
       setTimeout(function(){redrawProceduralTextures();textureApplying=false;refreshAll();},40);
     }},
    {id:'expParallax',name:'Parallax em tudo',peso:'PESADO · FPS',
     isOn:function(){return SETTINGS.parallax==='on';},
     apply:function(on){SETTINGS.parallax=on?'on':'auto';saveSettings();parallaxApplySettings();refreshAll();}},
    {id:'expWet',name:'Reflexo do asfalto molhado',peso:'PESADO · FPS',
     isOn:function(){return SETTINGS.wetReflect!==false;},
     apply:function(on){SETTINGS.wetReflect=on;saveSettings();
       if(typeof wetApplyMaterials==='function')wetApplyMaterials();refreshAll();}},
    {id:'expFog',name:'Neblina volumétrica densa',peso:'MÉDIO · FPS',
     isOn:function(){return SETTINGS.fog==='dense';},
     apply:function(on){SETTINGS.fog=on?'dense':'auto';saveSettings();refreshAll();}},
    {id:'expRainFx',name:'Chuva e respingos no máximo',peso:'MÉDIO · CPU/FPS',
     isOn:function(){return SETTINGS.rainFx==='max';},
     apply:function(on){SETTINGS.rainFx=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expGrass',name:'Grama que dobra (máximo)',peso:'MÉDIO · CPU/GPU',
     isOn:function(){return SETTINGS.grassBend==='on';},
     apply:function(on){SETTINGS.grassBend=on?'on':'auto';saveSettings();refreshAll();}},
    {id:'expLeaves',name:'Folhas caindo (máximo)',peso:'LEVE · CPU',
     isOn:function(){return SETTINGS.leaves==='on';},
     apply:function(on){SETTINGS.leaves=on?'on':'auto';saveSettings();refreshAll();}},
    {id:'expUrban',name:'Vida urbana no máximo',peso:'MÉDIO · CPU',
     isOn:function(){return SETTINGS.urbanLife==='max';},
     apply:function(on){SETTINGS.urbanLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expTransit',name:'Trânsito vivo no máximo',peso:'MÉDIO · CPU',
     isOn:function(){return SETTINGS.transitLife==='max';},
     apply:function(on){SETTINGS.transitLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expEmergency',name:'Emergência e combate no máximo',peso:'MÉDIO · CPU/FPS',
     isOn:function(){return SETTINGS.emergencyLife==='max';},
     apply:function(on){SETTINGS.emergencyLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expAtmosphere',name:'Ambiente vivo no máximo',peso:'MÉDIO · CPU/FPS',
     isOn:function(){return SETTINGS.atmosphereLife==='max';},
     apply:function(on){SETTINGS.atmosphereLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expWaterSky',name:'Água e céu no máximo',peso:'MÉDIO · CPU/FPS',
     isOn:function(){return SETTINGS.waterSkyLife==='max';},
     apply:function(on){SETTINGS.waterSkyLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expCitySound',name:'Som e cidade no máximo',peso:'LEVE · CPU',
     isOn:function(){return SETTINGS.citySoundLife==='max';},
     apply:function(on){SETTINGS.citySoundLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expPlaces',name:'Lugares vivos no máximo',peso:'MÉDIO · CPU',
     isOn:function(){return SETTINGS.placesLife==='max';},
     apply:function(on){SETTINGS.placesLife=on?'max':'auto';saveSettings();refreshAll();}},
    {id:'expFinal',name:'Final da lista no máximo',peso:'MÉDIO · CPU',
     isOn:function(){return SETTINGS.finalLife==='max';},
     apply:function(on){SETTINGS.finalLife=on?'max':'auto';saveSettings();refreshAll();}}
  ];
  ITEMS.forEach(function(item){
    var btn=$(item.id);if(!btn)return;
    btn.addEventListener('click',function(){
      if(item.isOn()){ /* desativar volta ao seguro na hora, sem confirmação */
        item.apply(false);
        toast('🧪 '+item.name.toUpperCase()+' DESATIVADO','Voltou pro padrão seguro do detector',2600);
        return;
      }
      pending=item;
      confirmText.innerHTML='Você quer ativar <b>'+item.name+'</b>?<br>'+
        'Peso estimado: <b>'+item.peso+'</b>. Pode pesar, derrubar o FPS '+
        'ou travar/estourar a memória do navegador — principalmente fora da GTX 970.';
      confirmBox.hidden=false;
      if(typeof selectEscOption==='function'){
        var items=escVisibleOptions(),i=items.indexOf(yes);
        if(i>=0)selectEscOption(i);
      }
    });
  });
  yes.addEventListener('click',function(){
    if(!pending)return;
    var item=pending;pending=null;confirmBox.hidden=true;
    item.apply(true);
    toast('🧪 '+item.name.toUpperCase()+' ATIVADO (experimental)',
      'Se engasgar, volta aqui e desativa — o resto do jogo não muda',3400);
  });
  no.addEventListener('click',function(){
    pending=null;confirmBox.hidden=true;
    toast('🧪 FICOU DESATIVADO','Padrão seguro mantido, sócio',2000);
  });
  refreshAll();
})();
