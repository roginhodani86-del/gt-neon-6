/* ============================================================
   GT NEON 6 — módulo 35 · os 8 termos da chaleira (30/12/2026)
   Ordem do diretor: "Termina todossssssss".
   1 bordas arredondadas  2 PBR + textura fotográfica real (CC0)
   3 HDRI fotográfico real (CC0)  4 roughnessMap real
   5 clearcoat além do carro  6 sombras suaves
   7 profundidade de campo (Experimentais)  8 ACES por fase
   Fluidez > efeito: pesado nasce desligado/automático seguro.
   Assets em assets/tex-real/ (licenças no README). Se um asset
   falhar ao baixar, a textura procedural antiga continua — o
   jogo nunca quebra por causa desta passada.
   ============================================================ */
"use strict";
var CH={stats:{rounded:0,roundedSkip:0,texMats:0,clearcoat:0,hdri:false,dof:false},
  dofPass:null,hdriTex:null,texCache:{},started:false};

function chWeak(){return (typeof PERF!=='undefined'&&(PERF.weak||HW.gpuClass==='software'));}
function chDofOn(){
  var v=(typeof SETTINGS!=='undefined'&&SETTINGS.depthField)||'auto';
  if(v==='off'||chWeak())return false;
  if(typeof composer==='undefined'||!composer||!THREE.ShaderPass)return false;
  if(v==='max')return true;
  return !PERF.mobile&&(typeof qMax==='undefined'||qMax>=4); /* auto: só PC forte */
}

/* ---------- 1: bordas arredondadas ----------
   Troca a geometria caixa das malhas já construídas por caixa
   arredondada de segmentos baixos, com cache por dimensão.
   Colisão é lógica separada (AABB) e NÃO muda. Fora: instanciado
   (grama, skyline, fileiras), chão/rua gigante fino, fachada com
   emissivo (janela desencontraria), transparente e geometria
   fundida/deformável. */
function chRoundEdges(){
  if(!THREE.RoundedBoxGeometry)return CH.stats;
  var cache={},seg=chWeak()?1:2,seenGeo={};
  scene.traverse(function(o){
    if(!o.isMesh||o.isInstancedMesh||!o.geometry)return;
    var g=o.geometry;
    if(g.type!=='BoxGeometry'||!g.parameters)return;
    var w=g.parameters.width,h=g.parameters.height,d=g.parameters.depth;
    if(!(w>0&&h>0&&d>0))return;
    var mn=Math.min(w,h,d),mx=Math.max(w,h,d);
    var mats=Array.isArray(o.material)?o.material:[o.material];
    var skip=mn<0.035||mx>90||(w*d>420&&h<0.35)||(w*h>900)||
      mats.some(function(m){return !m||(m.transparent&&m.opacity<0.6);})||
      (o.userData&&(o.userData.noDeform||o.userData.deformable));
    if(skip){CH.stats.roundedSkip++;return;}
    var r=Math.min(0.14,mn*0.22);
    if(mx>14)r=Math.min(0.22,mn*0.16);       /* prédio/mansão: raio contido */
    if(r<0.012){CH.stats.roundedSkip++;return;}
    var key=[w,h,d,seg,r].map(function(n){return Math.round(n*200);}).join('|');
    if(!cache[key])cache[key]=new THREE.RoundedBoxGeometry(w,h,d,seg,r);
    if(!seenGeo[g.uuid]){seenGeo[g.uuid]=1;/* geometria antiga fica p/ quem compartilha */}
    o.geometry=cache[key];
    CH.stats.rounded++;
  });
  CH.stats.roundedGeos=Object.keys(cache).length;
  return CH.stats;
}

/* ---------- 2+4: textura fotográfica real + roughness real ---------- */
var CH_SETS={
  asphalt:{src:['asphaltTex']}, sidewalk:{src:['sidewalkTex','concreteTex']},
  grass:{src:['grassTex','lawnTex']}, sand:{src:['sandTex']},
  wall:{src:['wallTex','stoneTex']}, roof:{src:['roofTex']}
};
function chLoadTex(url,srgb){
  return new Promise(function(res){
    new THREE.TextureLoader().load(url,function(t){
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      if(srgb&&'colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;
      t.anisotropy=Math.min(8,(renderer.capabilities.getMaxAnisotropy?
        renderer.capabilities.getMaxAnisotropy():4));
      res(t);
    },undefined,function(){res(null);});
  });
}
function chCloneFor(tex,ref){
  var t=tex.clone();t.needsUpdate=true;
  t.repeat.copy(ref.repeat);t.offset.copy(ref.offset);
  t.wrapS=ref.wrapS;t.wrapT=ref.wrapT;t.anisotropy=ref.anisotropy;
  return t;
}
function chApplyRealTextures(){
  var jobs=Object.keys(CH_SETS).concat(['wood','metal']).map(function(name){
    return Promise.all([
      chLoadTex('assets/tex-real/'+name+'-color.jpg',true),
      chLoadTex('assets/tex-real/'+name+'-rough.jpg',false),
      chLoadTex('assets/tex-real/'+name+'-normal.jpg',false)
    ]).then(function(maps){
      if(maps[0])CH.texCache[name]={color:maps[0],rough:maps[1],normal:maps[2]};
    });
  });
  return Promise.all(jobs).then(function(){
    /* imagens-fonte procedurais -> conjunto real */
    var byImage={};
    Object.keys(CH_SETS).forEach(function(name){
      CH_SETS[name].src.forEach(function(varName){
        var t=window[varName];
        if(t&&t.image)byImage[t.image.uuid||varName]=name;
        if(t)byImage['tex:'+t.uuid]=name;
      });
    });
    var seen={};
    scene.traverse(function(o){
      var mats=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
      mats.forEach(function(m){
        if(!m||seen[m.uuid])return;seen[m.uuid]=1;
        if(!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial))return;
        var name=null;
        if(m.map){
          name=byImage['tex:'+m.map.uuid]||
            (m.map.image&&byImage[m.map.image.uuid])||null;
          /* clone procedural compartilha a imagem-fonte */
          if(!name&&m.map.image){
            for(var k in CH_SETS){
              var hit=CH_SETS[k].src.some(function(v){
                return window[v]&&window[v].image===m.map.image;});
              if(hit){name=k;break;}
            }
          }
        }
        if(!name&&m.userData&&m.userData.parallaxKind==='floor')name='wood';
        if(!name&&!m.map&&m.color){
          var hex=m.color.getHex();
          if(hex===0x9a7350||hex===0x77563a)name='wood';
          else if(m.metalness>=0.85&&m.roughness<=0.45)name='metal';
        }
        var set=name&&CH.texCache[name];
        if(!set)return;
        var ref=m.map||set.color;
        /* foto real tem escala própria: repetir igual à procedural
           deixava pedra/grama miúda demais */
        var repK={asphalt:0.5,sidewalk:0.25,grass:0.34,sand:0.5,wall:1,roof:1,wood:1,metal:1}[name]||1;
        function scaled(tex){var t=chCloneFor(tex,ref);
          if(m.map){t.repeat.set(Math.max(1,ref.repeat.x*repK),Math.max(1,ref.repeat.y*repK));}
          else t.repeat.set(3,2);
          return t;}
        m.map=scaled(set.color);
        if(set.rough){m.roughnessMap=scaled(set.rough);m.roughness=1;}
        if(set.normal){m.normalMap=scaled(set.normal);
          m.normalScale=new THREE.Vector2(0.75,0.75);}
        if(m.bumpMap){m.bumpMap=null;}
        if(name==='wall'||name==='sidewalk')m.color.setHex(0xffffff);
        m.userData.realTex=name;m.needsUpdate=true;
        CH.stats.texMats++;
      });
    });
    return CH.stats;
  });
}

/* ---------- 3: HDRI fotográfico real (parser Radiance .hdr) ---------- */
function chParseHDR(buf){
  var bytes=new Uint8Array(buf),pos=0;
  function line(){var s='';while(pos<bytes.length&&bytes[pos]!==10)s+=String.fromCharCode(bytes[pos++]);pos++;return s;}
  if(line().indexOf('#?')!==0)throw new Error('hdr magic');
  var format='';
  for(var l=line();l.length;l=line())if(l.indexOf('FORMAT=')===0)format=l.slice(7);
  if(format!=='32-bit_rle_rgbe')throw new Error('hdr format '+format);
  var res=line().split(/\s+/);
  var h=parseInt(res[1],10),w=parseInt(res[3],10);
  if(!(w>0&&h>0)||res[0]!=='-Y'||res[2]!=='+X')throw new Error('hdr res');
  var data=new Float32Array(w*h*4),scan=new Uint8Array(w*4);
  for(var y=0;y<h;y++){
    if(bytes[pos]!==2||bytes[pos+1]!==2)throw new Error('hdr scanline');
    var len=(bytes[pos+2]<<8)|bytes[pos+3];pos+=4;
    if(len!==w)throw new Error('hdr width');
    for(var c=0;c<4;c++){
      var x=0;
      while(x<w){
        var count=bytes[pos++];
        if(count>128){var v=bytes[pos++];for(var i=0;i<count-128;i++)scan[x++*4+c]=v;}
        else for(var j=0;j<count;j++)scan[x++*4+c]=bytes[pos++];
      }
    }
    for(var px=0;px<w;px++){
      var r=scan[px*4],g=scan[px*4+1],b=scan[px*4+2],e=scan[px*4+3];
      var f=e?Math.pow(2,e-136):0,o=(y*w+px)*4;
      data[o]=r*f;data[o+1]=g*f;data[o+2]=b*f;data[o+3]=1;
    }
  }
  var tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  tex.colorSpace=THREE.LinearSRGBColorSpace;
  tex.needsUpdate=true;
  return tex;
}
function chApplyHDRI(){
  if(chWeak()||!THREE.PMREMGenerator)return Promise.resolve(false);
  return fetch('assets/tex-real/sunset-1k.hdr').then(function(r){
    if(!r.ok)throw new Error('hdri http '+r.status);
    return r.arrayBuffer();
  }).then(function(buf){
    var tex=chParseHDR(buf);
    var pmrem=new THREE.PMREMGenerator(renderer);
    var env=pmrem.fromEquirectangular(tex).texture;
    var old=scene.environment;
    scene.environment=env;
    if(old&&old.dispose)old.dispose();
    tex.dispose();pmrem.dispose();
    CH.hdriTex=env;CH.stats.hdri=true;
    /* intensidade por fase entra no tick; base calibrada aqui */
    scene.environmentIntensity=PERF.mobile?0.55:0.8;
    return true;
  }).catch(function(e){
    if(window.console)console.warn('hdri real falhou, fica o ambiente gerado',e);
    return false;
  });
}

/* ---------- 5: clearcoat onde é físico ---------- */
function chApplyClearcoat(){
  if(chWeak()||!THREE.MeshPhysicalMaterial)return CH.stats;
  var swap=new Map();
  scene.traverse(function(o){
    if(!o.isMesh||!o.material)return;
    var list=Array.isArray(o.material)?o.material:[o.material],changed=false;
    var out=list.map(function(m){
      if(!m||m.isMeshPhysicalMaterial||!m.isMeshStandardMaterial)return m;
      if(swap.has(m))return swap.get(m);
      var kind=m.userData&&m.userData.parallaxKind;
      var glass=m.transparent&&m.opacity<0.75&&m.roughness<0.3;
      var polished=kind==='floor';
      var sign=m.emissiveIntensity>0.6&&m.roughness<0.5;
      if(!glass&&!polished&&!sign)return m;
      var p=new THREE.MeshPhysicalMaterial();
      p.copy(m);
      p.clearcoat=glass?0.85:(polished?0.55:0.4);
      p.clearcoatRoughness=glass?0.08:0.22;
      p.userData=Object.assign({},m.userData);
      swap.set(m,p);CH.stats.clearcoat++;
      return p;
    });
    if(out.some(function(m,i){return m!==list[i];}))
      o.material=Array.isArray(o.material)?out:out[0];
  });
  return CH.stats;
}

/* ---------- 6: sombras suaves ---------- */
function chSoftShadows(){
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if(typeof sunLight!=='undefined'&&sunLight.shadow){
    var want=PERF.mobile?(mobileStep().shadow||384)
      :(chWeak()?512:Math.min(2048,Math.max(1024,quality().shadow||1024)));
    if(sunLight.shadow.mapSize.x<want){
      sunLight.shadow.mapSize.set(want,want);
      if(sunLight.shadow.map){sunLight.shadow.map.dispose();sunLight.shadow.map=null;}
    }
    sunLight.shadow.radius=PERF.mobile?2:4;
    if('normalBias' in sunLight.shadow)sunLight.shadow.normalBias=0.045;
    sunLight.shadow.bias=-0.00018;
  }
}

/* ---------- 7: profundidade de campo (Experimentais) ---------- */
function chInitDof(){
  if(CH.dofPass||typeof composer==='undefined'||!composer||!THREE.ShaderPass)return;
  var pass=new THREE.ShaderPass({
    uniforms:{tDiffuse:{value:null},tDepth:{value:null},
      uNear:{value:camera.near},uFar:{value:camera.far},
      uFocus:{value:18},uMaxBlur:{value:0.006},uRes:{value:new THREE.Vector2(960,540)}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;'+
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:[
      'varying vec2 vUv;uniform sampler2D tDiffuse;uniform sampler2D tDepth;',
      'uniform float uNear;uniform float uFar;uniform float uFocus;',
      'uniform float uMaxBlur;uniform vec2 uRes;',
      'float viewDist(vec2 uv){float d=texture2D(tDepth,uv).x;',
      ' return (uNear*uFar)/max(0.0001,(uFar-(uFar-uNear)*d));}',
      'void main(){',
      ' float dist=viewDist(vUv);',
      ' float coc=clamp(abs(dist-uFocus)/max(6.0,uFocus*0.85),0.0,1.0);',
      ' coc*=smoothstep(0.04,0.35,coc);',
      ' vec2 px=uMaxBlur*coc*vec2(uRes.y/uRes.x,1.0);',
      ' vec3 col=texture2D(tDiffuse,vUv).rgb;float wsum=1.0;',
      ' for(int i=0;i<12;i++){float a=float(i)*2.39996;',
      '  float rr=0.35+0.65*fract(float(i)*0.618);',
      '  vec2 off=vec2(cos(a),sin(a))*px*rr;',
      '  col+=texture2D(tDiffuse,vUv+off).rgb;wsum+=1.0;}',
      ' gl_FragColor=vec4(col/wsum,1.0);}'
    ].join('\n')
  });
  var idx=Math.max(0,composer.passes.length-1); /* antes do OutputPass */
  composer.passes.splice(idx,0,pass);
  CH.dofPass=pass;CH.stats.dof=true;
}
function chUpdateDof(){
  if(!chDofOn()){if(CH.dofPass)CH.dofPass.enabled=false;return;}
  chInitDof();if(!CH.dofPass)return;
  CH.dofPass.enabled=true;
  var u=CH.dofPass.uniforms;
  /* profundidade vem do buffer HDR do composer (mesmo caminho do SSAO) */
  var rt=composer.readBuffer||composer.renderTarget1;
  if(rt&&rt.depthTexture)u.tDepth.value=rt.depthTexture;
  u.uNear.value=camera.near;u.uFar.value=camera.far;
  var s=appSize(),pr=effPR();
  u.uRes.value.set(Math.max(2,s.w*pr),Math.max(2,s.h*pr));
  /* foco no player (ou no carro), suavizado pra não pulsar */
  var fx=(typeof P!=='undefined'&&P)?P.x:camera.position.x;
  var fz=(typeof P!=='undefined'&&P)?P.z:camera.position.z;
  var focus=Math.hypot(camera.position.x-fx,camera.position.z-fz);
  focus=Math.max(4,Math.min(80,focus+6));
  u.uFocus.value+=(focus-u.uFocus.value)*0.08;
  u.uMaxBlur.value=(SETTINGS.depthField==='max')?0.009:0.0055;
}

/* ---------- 8: ACES calibrado por fase ---------- */
function chAcesPhase(){
  if(typeof DAY==='undefined')return 1;
  /* dia fecha um tico (não estoura), pôr do sol neutro, noite abre
     um pouco sem lavar o neon; tudo contínuo pelas fases do DAY */
  return 1-0.05*(DAY.day||0)+0.0*(DAY.sunset||0)+0.06*(DAY.night||0);
}
function chEnvPhase(){
  if(!CH.stats.hdri||typeof DAY==='undefined')return;
  /* HDRI fotográfico é pôr-do-sol: manda no entardecer, recua de
     dia e quase some à noite (neon/ambiente gerado seguram) */
  var base=PERF.mobile?0.55:0.8;
  scene.environmentIntensity=base*(0.45+0.75*(DAY.sunset||0)+
    0.35*(DAY.day||0)+0.08*(DAY.night||0));
}

/* ---------- Experimentais: profundidade de campo ---------- */
function chWireExp(){
  var el=document.getElementById('expDepthField');
  if(!el||el._chWired)return;el._chWired=1;
  function refresh(){
    var on=SETTINGS.depthField==='max';
    var v=el.querySelector('.val');if(v)v.textContent=on?'DESATIVAR':'ATIVAR';
    el.classList.toggle('on',on);
  }
  el.addEventListener('click',function(){
    var turnOn=SETTINGS.depthField!=='max';
    function apply(){
      SETTINGS.depthField=turnOn?'max':'auto';saveSettings();refresh();
      if(typeof toast==='function')toast('📷 PROFUNDIDADE DE CAMPO',
        turnOn?'Ativada: fundo desfoca que nem foto.':'Voltou pro automático seguro.',2200);
    }
    var box=document.getElementById('expConfirm');
    var txt=document.getElementById('expConfirmText');
    var yes=document.getElementById('expConfirmYes');
    var no=document.getElementById('expConfirmNo');
    if(turnOn&&box&&txt&&yes&&no){
      txt.textContent='Ativar profundidade de campo no máximo? Pode pesar e derrubar o FPS. Aparelho fraco continua sem.';
      box.hidden=false;
      yes.onclick=function(){box.hidden=true;apply();};
      no.onclick=function(){box.hidden=true;};
    }else apply();
  });
  refresh();
}

/* ---------- tick + nascimento ---------- */
function updateOitoTermos(dt){
  chUpdateDof();
  chEnvPhase();
  /* ACES: updateHDR já rodou neste frame; fator de fase por cima,
     limitado pra nunca estourar nem lavar */
  var e=renderer.toneMappingExposure*chAcesPhase();
  renderer.toneMappingExposure=Math.max(0.5,Math.min(1.12,e));
}
(function chInit(){
  if(CH.started)return;CH.started=true;
  chWireExp();
  chSoftShadows();
  /* bordas/verniz depois do mundo montado; textura/HDRI async sem
     travar o menu — trocam quando chegam, procedural segura antes */
  setTimeout(function(){
    try{chRoundEdges();}catch(e){if(window.console)console.warn('bordas',e);}
    try{chApplyClearcoat();}catch(e){if(window.console)console.warn('clearcoat',e);}
    chApplyRealTextures().then(function(){
      try{chApplyClearcoat();}catch(e){}
    });
    chApplyHDRI();
  },120);
})();
