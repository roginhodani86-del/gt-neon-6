/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 02 de 19
   Texturas e materiais
   ------------------------------------------------------------
   Texturas procedurais, materiais cacheados e helpers de relevo/estradas.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= textures =================
   ITEM 07 — TEXTURA ALTA/4K OPCIONAL (ESC > Gráficos).
   Padrão NORMAL = exatamente o comportamento aprovado (celular
   fraco/médio nasce na metade; PC no tamanho de sempre), pensando
   na GTX 970 de 4 GB do diretor. Ao ligar ALTA/4K, cada textura
   procedural é REDESENHADA de verdade no mesmo canvas (clones
   compartilham a fonte no three r186, então asfalto/calçada/
   fachada sobem sem trocar material): superfícies principais até
   4096, fachada até 1024×2048, detalhe até 2048. Não é upscale:
   o desenho recebe um fator de detalhe e põe mais grão/lâmina/
   fissura fina na mesma área. Semente fixa por textura: trocar
   de qualidade não muda o desenho da cidade nem desencontra a
   janela acesa da fachada com o emissivo dela. */
var TEX_REGISTRY=[];
function textureQualityTier(){
  return (typeof SETTINGS!=='undefined'&&SETTINGS.textureQuality)||'normal';
}
function textureDeviceCapFactor(){
  if(PERF.mobile)return 1;            /* celular: quem manda e o degrau (tex) */
  if(HW.gpuClass==='software')return 4;
  return 8;                           /* PC do diretor */
}
function textureKindScale(kind,tier){
  if(tier==='high'){
    if(kind==='hero4')return 4;
    if(kind==='hero2'||kind==='detail'||kind==='standard')return 2;
    return 1; /* facade/facadeEmis: alta segura a VRAM */
  }
  if(tier==='4k'){
    if(kind==='hero4')return 8;
    if(kind==='hero2'||kind==='detail'||kind==='standard')return 4;
    if(kind==='facade')return 2;
    return 1; /* emissivo de janela é brilho: não precisa de 4K */
  }
  return 1;
}
function textureEffectiveScale(kind,w,h,tier){
  tier=tier||textureQualityTier();
  var want=textureKindScale(kind,tier);
  /* celular: base = textura do degrau (mediano 85%); ALTA/4K experimentais
     sobem a partir dela com teto — ultra manual aguenta mais, por conta e risco */
  var cap=PERF.mobile
    ?mobileStep().tex*(tier==='4k'?2.2:(tier==='high'?1.6:1))
    :PERF.textureScale*textureDeviceCapFactor();
  var s=Math.min(want,cap);
  var maxLong=(kind==='hero4')?4096:2048;
  s=Math.min(s,maxLong/Math.max(w,h));
  return Math.max(0.25,s);
}
function textureDetailFactor(kind,w,h,scale){
  var normalScale=PERF.mobile?0.5:Math.min(1,PERF.textureScale); /* detalhe cresce acima do leve */
  return clamp(Math.sqrt(scale/Math.max(0.25,normalScale)),1,3);
}
function textureAnisotropy(tier){
  var maxA=(renderer.capabilities&&renderer.capabilities.getMaxAnisotropy)
    ?renderer.capabilities.getMaxAnisotropy():4;
  var want=(tier==='4k')?16:((tier==='high')?8:MAX_ANISO);
  if(PERF.mobile)want=Math.min(want,Math.max(mobileStep().aniso,tier==='normal'?0:4));
  return Math.max(1,Math.min(want,maxA));
}
function textureMemoryEstimateMB(tier){
  tier=tier||textureQualityTier();
  var bytes=0;
  TEX_REGISTRY.forEach(function(e){
    var s=textureEffectiveScale(e.kind,e.w,e.h,tier);
    bytes+=Math.round(e.w*s)*Math.round(e.h*s)*4*(4/3); /* RGBA + mipmaps */
  });
  return bytes/1048576;
}
function textureSeededDraw(entry,g,detail){
  var oldRandom=Math.random;
  var seed=entry.seed>>>0;
  Math.random=function(){
    seed=(1664525*seed+1013904223)>>>0;
    return seed/4294967296;
  };
  try{entry.draw(g,entry.w,entry.h,detail);}
  finally{Math.random=oldRandom;}
}
function canvasTex(w,h,draw,kind){
  kind=kind||'standard';
  var scale=textureEffectiveScale(kind,w,h);
  var detail=textureDetailFactor(kind,w,h,scale);
  var cv=document.createElement('canvas');
  cv.width=Math.max(32,Math.round(w*scale));
  cv.height=Math.max(32,Math.round(h*scale));
  var entry={tex:null,w:w,h:h,draw:draw,kind:kind,scale:scale,detail:detail,
    seed:((TEX_REGISTRY.length+1)*2654435761^(w<<7)^h)>>>0};
  var g=cv.getContext('2d');
  g.setTransform(cv.width/w,0,0,cv.height/h,0,0);
  textureSeededDraw(entry,g,detail);
  var t=new THREE.CanvasTexture(cv);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if('colorSpace' in t)t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=textureAnisotropy(textureQualityTier());
  t.userData.textureKind=kind;
  entry.tex=t;
  TEX_REGISTRY.push(entry);
  return t;
}
/* redesenha só o que muda de tamanho (e o emissivo da fachada junto,
   pra janela acesa não desencontrar). Retorna contagem + VRAM estimada. */
function redrawProceduralTextures(){
  var tier=textureQualityTier(),changed=0,facadeChanged=false;
  TEX_REGISTRY.forEach(function(entry){
    var scale=textureEffectiveScale(entry.kind,entry.w,entry.h,tier);
    var detail=textureDetailFactor(entry.kind,entry.w,entry.h,scale);
    var cv=entry.tex.image;
    var nw=Math.max(32,Math.round(entry.w*scale));
    var nh=Math.max(32,Math.round(entry.h*scale));
    var must=(cv.width!==nw||cv.height!==nh||Math.abs(detail-entry.detail)>0.001||
      (entry.kind==='facadeEmis'&&facadeChanged));
    if(entry.kind==='facade')facadeChanged=must;
    if(entry.kind==='facadeEmis')facadeChanged=false;
    entry.tex.anisotropy=textureAnisotropy(tier);
    if(!must)return;
    cv.width=nw;cv.height=nh; /* redimensionar limpa o canvas */
    var g=cv.getContext('2d');
    g.setTransform(cv.width/entry.w,0,0,cv.height/entry.h,0,0);
    textureSeededDraw(entry,g,detail);
    entry.scale=scale;entry.detail=detail;
    entry.tex.needsUpdate=true;
    changed++;
  });
  return{changed:changed,total:TEX_REGISTRY.length,
    mb:textureMemoryEstimateMB(tier),tier:tier};
}
function speckle(g,n,colors,size,alpha,w,h){
  w=w||512;h=h||512;
  for(var i=0;i<n;i++){g.fillStyle=pick(colors);g.globalAlpha=rand(alpha*0.4,alpha);
    g.fillRect(rand(0,w),rand(0,h),rand(1,size),rand(1,size));}
  g.globalAlpha=1;
}
var asphaltTex=canvasTex(512,512,function(g,w,h,d){
  g.fillStyle='#33333c';g.fillRect(0,0,512,512);
  for(var p=0;p<26*d;p++){ /* patches & stains (mais detalhe em alta/4K) */
    g.fillStyle=pick(['rgba(18,18,26,.5)','rgba(70,70,84,.4)','rgba(24,20,30,.55)']);
    g.beginPath();g.ellipse(rand(0,512),rand(0,512),rand(24,110),rand(14,60),rand(0,3),0,6.29);g.fill();
  }
  speckle(g,9000*d,['#55555f','#1c1c24','#6a6a76','#2a2a34'],3,0.5);
  g.strokeStyle='rgba(12,12,18,.65)'; /* cracks */
  for(var c=0;c<14*d;c++){
    g.lineWidth=rand(1,2.4);g.beginPath();
    var x=rand(0,512),y=rand(0,512);g.moveTo(x,y);
    for(var k=0;k<6;k++){x+=rand(-46,46);y+=rand(-46,46);g.lineTo(x,y);}
    g.stroke();
  }
  g.strokeStyle='rgba(0,0,0,.5)';g.lineWidth=5;g.strokeRect(0,0,512,512);
},'hero4');
var sandTex=canvasTex(512,512,function(g,w,h,d){
  g.fillStyle='#f0cd96';g.fillRect(0,0,512,512);
  for(var w=0;w<40;w++){ /* wind ripples */
    g.strokeStyle='rgba(196,152,96,.4)';g.lineWidth=rand(2,5);g.beginPath();
    var y=w*13+rand(-3,3);g.moveTo(0,y);
    for(var x=0;x<=512;x+=64)g.lineTo(x,y+Math.sin(x*0.03+w)*5);
    g.stroke();
  }
  speckle(g,8000*d,['#fff0d2','#c8985e','#e8bc82','#b98a52'],2.6,0.55);
  for(var sh=0;sh<26*d;sh++){g.fillStyle=pick(['#fff6e8','#ffb7d0','#ffe2ae']);
    g.beginPath();g.ellipse(rand(0,512),rand(0,512),rand(3,7),rand(2,4),rand(0,3),0,6.29);g.fill();}
},'hero2');
sandTex.repeat.set(12,150);
var grassTex=canvasTex(512,512,function(g,w,h,d){
  g.fillStyle='#2a8a46';g.fillRect(0,0,512,512);
  for(var p=0;p<26*d;p++){g.fillStyle=pick(['rgba(18,96,46,.5)','rgba(64,176,84,.42)','rgba(96,190,84,.34)','rgba(24,120,66,.4)']);
    g.beginPath();g.ellipse(rand(0,512),rand(0,512),rand(30,110),rand(20,70),rand(0,3),0,6.29);g.fill();}
  for(var i=0;i<13000*d;i++){ /* laminas */
    g.strokeStyle=pick(['#4cc06e','#1e7a3e','#7ad88e','#2e9e52','#9be36e']);g.globalAlpha=rand(.35,.85);g.lineWidth=1.4;
    var x=rand(0,512),y=rand(0,512);g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-3,3),y-rand(4,11));g.stroke();
  }
  g.globalAlpha=1;
  for(var c=0;c<260*d;c++){ /* trevo: tres folhinhas */
    var cx=rand(0,512),cy=rand(0,512);g.fillStyle=pick(['#57c96e','#3da35a','#7ad88e']);
    for(var l=0;l<3;l++){g.beginPath();g.arc(cx+Math.cos(l*2.1)*3,cy+Math.sin(l*2.1)*3,2.6,0,6.29);g.fill();}
  }
},'hero4');
grassTex.repeat.set(80,115);
var sidewalkTex=canvasTex(512,512,function(g,w,h,d){
  g.fillStyle='#a39db2';g.fillRect(0,0,512,512);
  speckle(g,7000*d,['#c2bccd','#7e7890','#8f89a2','#5e5872'],3,0.5);
  for(var p=0;p<12*d;p++){g.fillStyle='rgba(60,54,80,.28)';
    g.beginPath();g.ellipse(rand(0,512),rand(0,512),rand(20,80),rand(12,44),rand(0,3),0,6.29);g.fill();}
  g.strokeStyle='rgba(38,32,58,.8)';g.lineWidth=7;
  g.strokeRect(0,0,512,512);
  g.beginPath();g.moveTo(256,0);g.lineTo(256,512);g.moveTo(0,256);g.lineTo(512,256);g.stroke();
  g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=2;
  g.beginPath();g.moveTo(4,256);g.lineTo(508,256);g.stroke();
},'hero4');
sidewalkTex.repeat.set(85,85);
var trunkTex=canvasTex(256,512,function(g,w,h,d){
  g.fillStyle='#8a6a4e';g.fillRect(0,0,256,512);
  for(var r=0;r<16;r++){ /* palm trunk rings */
    var y=r*32;
    g.fillStyle='rgba(52,36,22,.75)';g.fillRect(0,y,256,7);
    g.fillStyle='rgba(214,178,138,.55)';g.fillRect(0,y+7,256,5);
    for(var d=0;d<9;d++){g.fillStyle='rgba(70,50,32,.8)';
      g.beginPath();g.ellipse((d*29+r*13)%256,y+20,9,6,0.4,0,6.29);g.fill();}
  }
  for(var i=0;i<2600*d;i++){g.fillStyle=pick(['#6e5238','#a3805c','#54402c']);g.globalAlpha=rand(.25,.7);
    g.fillRect(rand(0,256),rand(0,512),rand(1,3),rand(3,12));}
  g.globalAlpha=1;
},'detail');
trunkTex.repeat.set(2,3);
var frondTex=canvasTex(256,512,function(g,w,h,d){
  g.clearRect(0,0,256,512);
  /* foliolos afilados e cheios (nao risco fino): folha larga na base,
     ponta caida, brilho no meio — le como palmeira de longe e de perto */
  var leaflets=Math.round(92*d);
  for(var i=0;i<leaflets;i++){
    var t=i/leaflets,y=506-t*492,len=122*Math.sin(Math.PI*Math.min(1,0.12+t*0.95))*(1-t*0.34);
    [-1,1].forEach(function(side){
      var droop=10+t*46,wdt=5.2*(1-t*0.45);
      var tipX=128+side*len,tipY=y-len*0.30+droop;
      var grad=g.createLinearGradient(128,y,tipX,tipY);
      var dry=i<5&&Math.random()<0.5;
      grad.addColorStop(0,dry?'#8a7a3a':'#176b3c');
      grad.addColorStop(0.55,dry?'#b8a04a':pick(['#35c96e','#27b463','#43d97e']));
      grad.addColorStop(1,dry?'#c9b25e':pick(['#7ae89e','#57d98a','#9bf0ae']));
      g.fillStyle=grad;g.beginPath();
      g.moveTo(128,y-wdt*0.4);
      g.quadraticCurveTo(128+side*len*0.55,y-len*0.34,tipX,tipY);
      g.quadraticCurveTo(128+side*len*0.55,y-len*0.34+wdt,128,y+wdt*0.9);
      g.closePath();g.fill();
    });
  }
  /* nervura central afilada por cima dos foliolos */
  var rib=g.createLinearGradient(0,512,0,0);
  rib.addColorStop(0,'#6e5a34');rib.addColorStop(0.3,'#2a7d44');rib.addColorStop(1,'#57b96a');
  g.fillStyle=rib;g.beginPath();
  g.moveTo(122,512);g.lineTo(126.6,8);g.lineTo(129.4,8);g.lineTo(134,512);g.closePath();g.fill();
},'detail');
frondTex.wrapS=frondTex.wrapT=THREE.ClampToEdgeWrapping;
/* ---- vegetacao: folha, casca e gramado cuidado ---- */
function leafTexture(blossom){
  return canvasTex(256,256,function(g,w,h,d){
    g.fillStyle='#1c5a32';g.fillRect(0,0,256,256);
    var cols=['#2e8a4c','#3da35a','#57b96a','#1f6a3a','#6fc74f','#2a7d48','#43a85c'];
    function leaf(x,y,r,ang,col){
      [-256,0,256].forEach(function(ox){[-256,0,256].forEach(function(oy){
        g.save();g.translate(x+ox,y+oy);g.rotate(ang);g.fillStyle=col;
        g.beginPath();g.ellipse(0,0,r,r*0.52,0,0,6.29);g.fill();
        g.fillStyle='rgba(190,255,170,.35)';
        g.beginPath();g.ellipse(-r*0.25,-r*0.16,r*0.45,r*0.2,0,0,6.29);g.fill();
        g.restore();
      });});
    }
    for(var i=0;i<240*d;i++){ /* cachos de folhas com sombra e brilho */
      var cx=rand(0,256),cy=rand(0,256),n=5+Math.floor(rand(0,5));
      for(var l=0;l<n;l++)
        leaf(cx+rand(-13,13),cy+rand(-11,11),rand(5,10.5),rand(0,6.28),pick(cols));
    }
    for(var w=0;w<70*d;w++) /* folha quente pegando o por do sol */
      leaf(rand(0,256),rand(0,256),rand(4,7.5),rand(0,6.28),pick(['#8fc94f','#a8d45e','#7ab84a']));
    if(blossom)for(var f=0;f<130*d;f++){
      g.fillStyle=pick(['#ff7ab8','#ffffff','#ffd23e','#ffb7d0']);
      g.beginPath();g.arc(rand(0,256),rand(0,256),rand(1.8,3.4),0,6.29);g.fill();
    }
  },'detail');
}
var leafTex=leafTexture(false);leafTex.repeat.set(2,1);
var leafFlowerTex=leafTexture(true);leafFlowerTex.repeat.set(2,1);
var barkTex=canvasTex(256,256,function(g,w,h,d){
  g.fillStyle='#6e4a2e';g.fillRect(0,0,256,256);
  for(var i=0;i<110*d;i++){ /* fissuras verticais da casca */
    var x=rand(0,256),wdt=rand(2,7);
    [-256,0,256].forEach(function(ox){
      g.strokeStyle=pick(['rgba(46,30,18,.8)','rgba(90,62,38,.85)','rgba(140,104,66,.7)','rgba(60,40,24,.8)']);
      g.lineWidth=wdt;g.beginPath();g.moveTo(x+ox,-8);
      g.bezierCurveTo(x+ox+rand(-9,9),80,x+ox+rand(-9,9),170,x+ox+rand(-6,6),264);g.stroke();
    });
  }
  for(var k=0;k<9;k++){ /* nos */
    var kx=rand(0,256),ky=rand(0,256);
    g.fillStyle='rgba(46,30,18,.85)';g.beginPath();g.ellipse(kx,ky,rand(4,7),rand(6,10),0,0,6.29);g.fill();
    g.strokeStyle='rgba(160,120,78,.8)';g.lineWidth=2;
    g.beginPath();g.ellipse(kx,ky,rand(7,11),rand(10,15),0,0,6.29);g.stroke();
  }
  for(var m=0;m<50*d;m++){g.fillStyle='rgba(70,140,70,.35)'; /* musgo na sombra */
    g.beginPath();g.ellipse(rand(0,256),rand(0,256),rand(4,14),rand(3,8),rand(0,3),0,6.29);g.fill();}
},'detail');
barkTex.repeat.set(2,2);
/* gramado cuidado: faixas de corte alternadas + lamina e trevo */
var lawnTex=canvasTex(512,512,function(g,w,h,d){
  for(var b=0;b<8;b++){g.fillStyle=b%2?'#3fbc5a':'#289a44';g.fillRect(b*64,0,64,512);}
  for(var p=0;p<30*d;p++){g.fillStyle=pick(['rgba(20,110,52,.30)','rgba(110,210,110,.22)']);
    g.beginPath();g.ellipse(rand(0,512),rand(0,512),rand(24,80),rand(16,50),rand(0,3),0,6.29);g.fill();}
  for(var i=0;i<15000*d;i++){
    g.strokeStyle=pick(['#57c96e','#1e7a3e','#8ae89e','#2e9e52']);g.globalAlpha=rand(.3,.8);g.lineWidth=1.3;
    var x=rand(0,512),y=rand(0,512);g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-2.5,2.5),y-rand(3.5,9));g.stroke();
  }
  g.globalAlpha=1;
  for(var c=0;c<200*d;c++){
    var cx=rand(0,512),cy=rand(0,512);g.fillStyle=pick(['#6fd67e','#57c96e']);
    for(var l=0;l<3;l++){g.beginPath();g.arc(cx+Math.cos(l*2.1)*2.6,cy+Math.sin(l*2.1)*2.6,2.2,0,6.29);g.fill();}
  }
},'hero4');

/* ITEM 08: superfícies que eram cor lisa ganham grão procedural pro
   parallax ter relevo de verdade (pedra, parede da mansão, concreto). */
var stoneTex=canvasTex(256,256,function(g,w,h,d){
  g.fillStyle='#8a8578';g.fillRect(0,0,256,256);
  for(var p=0;p<34*d;p++){
    g.fillStyle=pick(['rgba(104,100,88,.5)','rgba(158,150,132,.42)','rgba(76,78,72,.45)','rgba(178,168,146,.35)']);
    g.beginPath();g.ellipse(rand(0,256),rand(0,256),rand(14,58),rand(10,38),rand(0,3),0,6.29);g.fill();
  }
  speckle(g,6500*d,['#c8c0aa','#5e6058','#a89e88','#74766c'],2.6,0.55,256,256);
  g.strokeStyle='rgba(48,50,46,.62)';
  for(var c=0;c<18*d;c++){
    g.lineWidth=rand(0.8,2);g.beginPath();
    var x=rand(0,256),y=rand(0,256);g.moveTo(x,y);
    for(var k=0;k<5;k++){x+=rand(-34,34);y+=rand(-34,34);g.lineTo(x,y);}
    g.stroke();
  }
},'detail');
var wallTex=canvasTex(256,256,function(g,w,h,d){
  g.fillStyle='#f6f0f2';g.fillRect(0,0,256,256);
  for(var p=0;p<22*d;p++){
    g.fillStyle=pick(['rgba(226,214,222,.4)','rgba(255,252,248,.45)','rgba(214,202,214,.32)']);
    g.beginPath();g.ellipse(rand(0,256),rand(0,256),rand(20,70),rand(14,44),rand(0,3),0,6.29);g.fill();
  }
  speckle(g,5200*d,['#e2d6de','#ffffff','#d4c6d2','#efe6ea'],2,0.42,256,256);
  g.strokeStyle='rgba(150,132,150,.34)';g.lineWidth=2;
  g.beginPath();g.moveTo(128,0);g.lineTo(128,256);g.moveTo(0,128);g.lineTo(256,128);g.stroke();
},'detail');
wallTex.repeat.set(2,2);
var concreteTex=canvasTex(256,256,function(g,w,h,d){
  g.fillStyle='#b9b3c6';g.fillRect(0,0,256,256);
  for(var p=0;p<18*d;p++){
    g.fillStyle=pick(['rgba(142,136,160,.4)','rgba(204,198,216,.42)','rgba(116,110,136,.34)']);
    g.beginPath();g.ellipse(rand(0,256),rand(0,256),rand(18,64),rand(12,40),rand(0,3),0,6.29);g.fill();
  }
  speckle(g,7600*d,['#d8d2e4','#8e88a2','#c4bed2','#6e6884'],2.4,0.5,256,256);
  for(var pore=0;pore<260*d;pore++){
    g.fillStyle='rgba(70,64,92,.5)';
    g.beginPath();g.arc(rand(0,256),rand(0,256),rand(0.7,2.2),0,6.29);g.fill();
  }
},'detail');
concreteTex.repeat.set(2,2);

function facadeTextures(base,trim,style){
  /* 3 padrões de fachada por cor: grade de janelas, proporção e % acesa variam.
     Aparelho forte desenha em 512x1024 (janela com caixilho, persiana e
     reflexo do ceu); fraco fica em 256x512. */
  var FS=(!PERF.mobile&&qMax>=3)?2:1; /* fachada 512x1024 x48 texturas não cabe no celular */
  var cols=[6,4,8][style||0],rows=[12,9,14][style||0],litP=[0.5,0.32,0.62][style||0];
  var cellW=256/cols,cellH=512/rows,winW=cellW*0.55,winH=cellH*0.62;
  var lit=[];
  var map=canvasTex(256*FS,512*FS,function(g,w,h,d){g.scale(FS,FS);
    lit.length=0; /* redesenho em alta/4K: emissivo lê esta lista nova */
    g.fillStyle=base;g.fillRect(0,0,256,512);
    var grad=g.createLinearGradient(0,0,0,512);grad.addColorStop(0,'rgba(255,255,255,.14)');grad.addColorStop(1,'rgba(0,0,30,.28)');
    g.fillStyle=grad;g.fillRect(0,0,256,512);
    g.fillStyle=trim;g.fillRect(0,0,256,14);g.fillRect(0,498,256,14);
    for(var n=0;n<2600*d;n++){g.fillStyle=Math.random()<.5?'rgba(255,255,255,.07)':'rgba(0,0,20,.09)';
      g.fillRect(rand(0,256),rand(0,512),rand(1,3),rand(1,3));}
    for(var gr=0;gr<16*d;gr++){ /* grime streaks */
      var gx=rand(0,256);var gg=g.createLinearGradient(0,0,0,512);
      gg.addColorStop(0,'rgba(30,24,40,.20)');gg.addColorStop(1,'rgba(30,24,40,0)');
      g.fillStyle=gg;g.fillRect(gx,rand(0,160),rand(4,13),rand(120,420));
    }
    /* pilastras verticais + linha de laje por andar: relevo na fachada */
    for(var pl=0;pl<=cols;pl++){
      g.fillStyle='rgba(255,255,255,.13)';g.fillRect(pl*cellW-1.5,0,3,512);
      g.fillStyle='rgba(10,4,26,.20)';g.fillRect(pl*cellW+1.5,0,2.5,512);
    }
    for(var fl=0;fl<=rows;fl++){
      g.fillStyle='rgba(10,4,26,.16)';g.fillRect(0,fl*cellH-1,256,2);
      g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,fl*cellH+1,256,1.6);
    }
    g.fillStyle='rgba(16,10,28,.34)';g.fillRect(0,462,256,50); /* ground floor shade */
    for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){
      var x=c*cellW+(cellW-winW)/2,y=r*cellH+(cellH-winH)/2+4;
      var on=Math.random()<litP,curtain=!on&&Math.random()<0.3;
      lit.push(on);
      g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x-2,y-2,winW+4,winH+4);
      if(on){
        g.fillStyle=pick(['#ffd98a','#fff3c4','#cfeaff','#ffc2dd','#ffe9b8']);
        g.fillRect(x,y,winW,winH);
      }else if(curtain){
        g.fillStyle=pick(['#8a7a8e','#6e7a92','#97a0ae']);g.fillRect(x,y,winW,winH);
        g.fillStyle='rgba(20,14,34,.35)';
        for(var cv2=0;cv2<4;cv2++)g.fillRect(x+2+cv2*(winW/4),y,1.6,winH);
      }else{
        /* vidro apagado reflete o por do sol: gradiente rosa-azul na diagonal */
        var wg=g.createLinearGradient(x,y,x+winW,y+winH);
        wg.addColorStop(0,pick(['#5a6ea8','#6a5a96','#4a6a9e']));
        wg.addColorStop(0.55,'#2c3a5e');wg.addColorStop(1,'#1a2440');
        g.fillStyle=wg;g.fillRect(x,y,winW,winH);
        g.fillStyle='rgba(255,170,200,.28)';
        g.beginPath();g.moveTo(x,y+winH*0.62);g.lineTo(x+winW*0.55,y);g.lineTo(x+winW,y);
        g.lineTo(x+winW*0.4,y+winH*0.62);g.closePath();g.fill();
      }
      if(on&&Math.random()<0.35){g.fillStyle='rgba(60,40,20,.45)';g.fillRect(x,y+winH*0.55,winW,winH*0.45);} /* meia-luz / persiana */
      g.fillStyle='rgba(255,255,255,.32)';g.fillRect(x,y,winW,Math.max(3,winH*0.16));
      g.fillStyle='rgba(20,16,34,.55)';
      g.fillRect(x+winW/2-1,y,2,winH);g.fillRect(x,y+winH/2-1,winW,2);
      if(Math.random()<0.1){g.fillStyle='#cfd4de';g.fillRect(x+3,y+winH+2,winW-6,8);
        g.fillStyle='rgba(40,44,60,.7)';for(var v=0;v<3;v++)g.fillRect(x+5,y+winH+4+v*3,winW-10,1.3);}
      if(r%3===2){g.fillStyle='rgba(24,18,40,.45)';g.fillRect(x-4,y+winH+3,winW+8,3);} /* sombra de varanda */
    }
  },'facade');
  var idx=0;
  var emis=canvasTex(256*FS,512*FS,function(g,w,h,d){g.scale(FS,FS);
    g.fillStyle='#000';g.fillRect(0,0,256,512);
    for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){
      var x=c*cellW+(cellW-winW)/2,y=r*cellH+(cellH-winH)/2+4;
      if(lit[idx++]){g.fillStyle=pick(['#ffca7a','#ffe2ae','#bfe4ff']);g.fillRect(x,y,winW,winH);}
    }
  },'facadeEmis');
  /* repeat 1: quem escala é o UV de cada prédio (janela com tamanho real) */
  return{map:map,emis:emis};
}
function neonSignTexture(text,color,vertical){
  var w=vertical?128:512,h=vertical?512:128;
  var t=canvasTex(w,h,function(g){
  g.fillStyle='rgba(8,2,24,0.92)';g.fillRect(0,0,w,h);
  g.strokeStyle=color;g.lineWidth=5;g.shadowColor=color;g.shadowBlur=18;
  g.strokeRect(8,8,w-16,h-16);
  g.fillStyle='#ffffff';g.shadowBlur=24;g.textAlign='center';g.textBaseline='middle';
  if(vertical){
    /* letra dimensionada pra caber sem esticar: altura útil dividida pelas letras */
    var letters=text.split('');
    var fs=Math.min(92,(h-44)/letters.length*0.94,w*0.7);
    g.font='700 '+fs+'px "Arial Narrow", Arial, sans-serif';
    letters.forEach(function(L,i){g.fillText(L,w/2,22+(h-44)/letters.length*(i+0.5));});
  }else{
    /* fonte encolhe até o texto inteiro caber na placa (MANSÃO LÚCIA legível) */
    var size=84;
    g.font='700 '+size+'px "Arial Narrow", Arial, sans-serif';
    var tw=g.measureText(text).width;
    if(tw>w-40){size=Math.floor(size*(w-40)/tw);g.font='700 '+size+'px "Arial Narrow", Arial, sans-serif';}
    g.fillText(text,w/2,h/2+4);
  }
  },'standard');
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  return t;
}

/* ================= world layout: PLANTA DE NÍVEL =================
   Cidade costeira (azul) no centro-sul, montanhas verdes ao norte/oeste/leste,
   mar a sudeste/leste, limite vermelho com cortes diagonais e parede invisível
   tracejada. Norte = -z, leste = +x. Proporções traçadas da planta do diretor. */
var AVENUES=[-205,-165,-125,-85,-45,-5,35,75,115,155,195];
var STREETS=[-118,-88,-58,-28,2,32,62,92,122];
var ROADS=AVENUES; /* compat: avenidas da grade */
var ROAD_W=13;
var MAP_LIMIT=[[-444,-217],[261,-217],[261,-150],[315,-100],[423,-100],[423,217],[-354,217],[-444,130]];
/* paredes invisíveis do limite (tracejado da planta): montanhas do norte
   (brecha na rodovia x -134..-86) e sudoeste (brecha na rodovia sul) */
var NORTH_WALL=[[-444,-118],[-360,-172],[-260,-188],[-170,-184],[-132,-220],[-88,-220],[-40,-174],[80,-164],[180,-148],[248,-106]];
var SW_WALL=[[30,-444],[125,-392],[190,-302],[218,-216]];
var CITY_POLY=[[-239,-6],[-214,-6],[-203,-35],[-221,-53],[-203,-78],[-174,-107],[-145,-118],[-127,-129],[-113,-122],[-91,-136],[-70,-125],[-52,-136],[20,-136],[20,-107],[85,-107],[164,-103],[211,-100],[215,-68],[186,-53],[186,-35],[146,-32],[146,-50],[92,-42],[35,-32],[-5,-21],[-45,0],[-77,26],[-109,55],[-91,76],[-124,109],[-156,141],[-203,141],[-221,91],[-228,44],[-214,26],[-239,22]];
var PENINSULA_POLY=[[-96,104],[-60,82],[8,58],[68,34],[104,20],[114,34],[72,58],[10,92],[-48,132],[-84,176],[-104,156]];
var ISLAND_POLY=[[104,38],[150,24],[215,12],[292,-4],[300,6],[250,24],[180,38],[128,46]];
var BAY_POLY=[[-112,58],[-78,28],[-46,2],[-6,-20],[34,-31],[92,-41],[146,-49],[146,-31],[188,-34],[214,-66],[196,-10],[150,16],[104,20],[68,34],[8,58],[-60,82],[-96,104],[-104,132],[-112,92]];
var SEA_POLY=[[-175,240],[-128,198],[-88,178],[-48,132],[10,92],[72,58],[114,34],[150,16],[196,-10],[214,-66],[252,-50],[318,-64],[420,-98],[460,-108],[460,240]];
var RIVERS=[
 [[-75,-235],[-85,-185],[-58,-152],[-95,-126],[-150,-116],[-205,-96],[-235,-56],[-245,-2],[-260,54],[-242,104],[-206,144],[-162,174],[-128,202],[-112,235]],
 [[-150,-116],[-70,-126],[20,-120],[110,-114],[188,-96],[236,-74]],
 [[-335,18],[-292,58],[-266,104],[-242,140]],
 [[-365,118],[-312,150],[-262,166],[-206,176]],
 [[-300,-60],[-272,-18],[-258,34]]
];
var HIGHWAYS=[
 {w:15,pts:[[-460,-6],[-355,-18],[-262,0],[-226,-2],[-160,-26],[-80,-46],[0,-62],[90,-78],[170,-82],[232,-72],[302,-80],[382,-100],[445,-104]]},
 {w:15,pts:[[-108,-235],[-116,-165],[-140,-108],[-164,-46],[-184,24],[-194,94],[-180,146],[-152,235]]},
 {w:14,pts:[[-196,-98],[-132,-56],[-72,-12],[-20,34],[26,68],[66,46],[104,24],[140,34],[205,20],[286,2]]},
 {w:12,pts:[[150,-40],[157,-6],[166,16],[205,20]]},
 {w:11,pts:[[-445,-148],[-325,-166],[-225,-146],[-140,-152],[-40,-166],[70,-152],[162,-132],[238,-106],[302,-82]]},
 {w:10,pts:[[-445,82],[-362,54],[-302,96],[-258,54],[-238,2]]},
 {w:10,pts:[[232,-72],[262,-58],[318,-72],[392,-96],[445,-104]]},
 {w:12,pts:[[-88,162],[-62,126],[-30,94],[8,68],[48,46],[82,30],[104,24]]}
];
var BRIDGES=[
 {a:[-10,40],b:[30,72],w:14,h:4.6},{a:[92,22],b:[132,36],w:13,h:4.2},
 {a:[148,-40],b:[168,18],w:13,h:5.2},{a:[-190,126],b:[-170,160],w:15,h:3.2},
 {a:[-260,-2],b:[-228,-2],w:15,h:3.0},{a:[210,-74],b:[250,-64],w:14,h:4.0},
 {a:[-146,-112],b:[-128,-96],w:14,h:2.6}
];
var colliders=[];
var worldGroup=new THREE.Group();scene.add(worldGroup);
/* ============ LOD OPCIONAL (config do diretor, não obrigatório) ============
   Perto: modelo 3D completo. Longe: prédio vira caixa lisa sem textura/
   sombra, enfeite some, carro vira caixinha simples, pedestre some.
   Padrão: ligado só se o detector achou aparelho fraco; o botão no menu
   liga/desliga e a escolha fica guardada. Desligado = tudo completo sempre. */
var lodEnabled=(function(){
  if(PHOTO_MODE)return false; /* print: detalhe completo em tudo, sem simplificar longe (e sem ler/gravar a preferência) */
  if(PERF.mobile&&!PERF.strong)return true; /* celular fraco/médio: LOD sempre ligado ao abrir */
  try{
    var saved=window.localStorage&&window.localStorage.getItem('gtneon6-lod');
    if(saved==='1')return true;
    if(saved==='0')return false;
  }catch(e){}
  return qMax<=2||PERF.mobile;
})();
var lodItems=[],lodTimer=0;
function lodRegister(obj,opts){
  opts=opts||{};
  lodItems.push({
    obj:obj,
    x:(opts.x!==undefined?opts.x:obj.position.x),
    z:(opts.z!==undefined?opts.z:obj.position.z),
    near:opts.near||160,          /* até aqui: completo */
    hide:opts.hide||0,            /* além daqui: some (0 = nunca) */
    hideOnly:!!opts.hideOnly,     /* enfeite: longe = some, sem versão simples */
    fullMat:obj.material||null,
    farMat:opts.farMat||null,
    fullShadow:!!obj.castShadow,
    dynamic:!!opts.dynamic,       /* usa a posição atual (carro/pedestre) */
    proxy:opts.proxy||null,       /* grupo simples que substitui os filhos */
    state:-1
  });
}
function lodApply(it,state){
  it.state=state;
  var o=it.obj;
  if(state===2){o.visible=false;return;}
  o.visible=true;
  if(it.proxy){
    if(state===1&&o.userData.lodProxyPaint&&o.userData.paint)
      o.userData.lodProxyPaint.color.copy(o.userData.paint.color); /* acompanha pintura da garagem */
    it.proxy.visible=(state===1);
    for(var i=0;i<o.children.length;i++){
      if(o.children[i]!==it.proxy)o.children[i].visible=(state===0);
    }
    return;
  }
  if(it.hideOnly){o.visible=(state===0);return;}
  if(it.farMat)o.material=(state===1?it.farMat:it.fullMat);
  o.castShadow=(state===0&&it.fullShadow);
}
function updateLOD(dt){
  lodTimer-=dt;
  if(lodTimer>0)return;
  lodTimer=0.35;
  var cx=camera.position.x,cz=camera.position.z;
  for(var i=0;i<lodItems.length;i++){
    var it=lodItems[i];
    if(!lodEnabled){if(it.state!==0)lodApply(it,0);continue;}
    var dx=(it.dynamic?it.obj.position.x:it.x)-cx;
    var dz=(it.dynamic?it.obj.position.z:it.z)-cz;
    var d=Math.sqrt(dx*dx+dz*dz);
    /* perfil mobile + nível atual encurtam o detalhe: se o FPS derrubou o
       nível, prop/grama/prédio simplificam mais perto ainda, na hora */
    var lodK=PERF.mobile?mobileStep().lod:PERF.lod; /* degrau encurta/alonga o detalhe de props */
    var near=it.near*lodK*(it.state===0?1.18:1);   /* histerese: não pisca na fronteira */
    var hide=it.hide?(it.hide*lodK*(it.state===2?0.92:1)):0;
    var state=(hide&&d>hide)?2:(d>near?1:0);
    if(state!==it.state)lodApply(it,state);
  }
}
function refreshLodBtn(){
  var el=$('lodBtn');if(!el)return;
  el.textContent='LOD — DETALHE POR DISTÂNCIA: '+(lodEnabled?'LIGADO':'DESLIGADO')+((qMax<=2||PERF.mobile)?' (recomendado pro seu aparelho)':'');
}
function box(w,h,d,mat,x,y,z,parent,shadow){
  var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z);
  if(shadow!==false){m.castShadow=true;m.receiveShadow=true;}
  (parent||worldGroup).add(m);return m;
}
/* ---- sombra de contato: gradiente radial que ancora modelo no chao ----
   Núcleo com platô escuro (embaixo do objeto é quase preto, como a
   oclusão real sob um carro) e borda macia que some sem recorte.
   renderOrder 2: desenha POR CIMA da poça/asfalto molhado (renderOrder 1)
   — antes a poça transparente lavava a sombra e o carro flutuava. */
var blobTex=(function(){
  var cv=document.createElement('canvas');cv.width=cv.height=PERF.mobile&&!PERF.strong?64:128;
  var g=cv.getContext('2d');g.scale(cv.width/128,cv.height/128);
  var gr=g.createRadialGradient(64,64,2,64,64,64);
  gr.addColorStop(0,'rgba(6,2,16,0.94)');gr.addColorStop(0.42,'rgba(6,2,16,0.82)');
  gr.addColorStop(0.66,'rgba(6,2,16,0.52)');gr.addColorStop(0.85,'rgba(6,2,16,0.22)');
  gr.addColorStop(1,'rgba(6,2,16,0)');
  g.fillStyle=gr;g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(cv);
})();
function makeBlob(w,d,base){
  var mat=new THREE.MeshBasicMaterial({map:blobTex,transparent:true,opacity:base,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  var entry={mat:mat,base:base,airK:1};
  blobMats.push(entry);
  mat.opacity=clamp(base*contactShadowFactor(),0,0.92);
  var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);
  m.rotation.x=-Math.PI/2;m.renderOrder=2;m.castShadow=false;m.receiveShadow=false;
  m.userData.blobEntry=entry;m.userData.blobBaseY=0.04;
  return m;
}
/* materiais padrao cacheados (menos troca de programa na GPU fraca) */
var stdMatCache={};
function stdMat(color,rough,metal,extra){
  var key=color+'|'+(rough||0.8)+'|'+(metal||0)+'|'+(extra||'');
  if(!stdMatCache[key]){
    var m=new THREE.MeshStandardMaterial({color:color,roughness:(rough===undefined?0.8:rough),metalness:metal||0});
    if(extra==='flat')m.flatShading=true;
    if(extra==='skin'&&THREE.MeshPhysicalMaterial&&!PERF.weak&&!PERF.mid){
      m=new THREE.MeshPhysicalMaterial({color:color,roughness:0.46,metalness:0,sheen:0.35,
        sheenRoughness:0.5,sheenColor:new THREE.Color(0xffb890),envMapIntensity:0.55});
    }
    if(extra==='cloth'&&THREE.MeshPhysicalMaterial&&!PERF.weak&&!PERF.mid){
      m=new THREE.MeshPhysicalMaterial({color:color,roughness:0.86,metalness:0,sheen:0.6,
        sheenRoughness:0.55,sheenColor:new THREE.Color(color).lerp(new THREE.Color(0xffffff),0.45)});
    }
    stdMatCache[key]=m;
  }
  return stdMatCache[key];
}
/* funde pecas estaticas do mesmo material num mesh so (detalhe sem draw call) */
function xformGeo(geo,x,y,z,rx,ry,rz,sx,sy,sz){
  var g=geo.index?geo.toNonIndexed():geo;
  var m=new THREE.Matrix4().compose(
    new THREE.Vector3(x||0,y||0,z||0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),
    new THREE.Vector3(sx===undefined?1:sx,sy===undefined?1:sy,sz===undefined?1:sz));
  g.applyMatrix4(m);return g;
}
function mergedMesh(parts,mat,shadow){
  if(!parts.length)return null;
  var geo=parts.length===1?parts[0]:THREE.BufferGeometryUtils.mergeGeometries(parts,false);
  var mesh=new THREE.Mesh(geo,mat);
  mesh.castShadow=shadow!==false;mesh.receiveShadow=true;
  return mesh;
}
function sstep(a,b,v){var t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}
function pointInPoly(x,z,poly){
  var inside=false;
  for(var i=0,j=poly.length-1;i<poly.length;j=i++){
    var xi=poly[i][0],zi=poly[i][1],xj=poly[j][0],zj=poly[j][1];
    if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside;
  }
  return inside;
}
function distSegSq(x,z,a,b){
  var dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;
  var t=L?clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0,1):0;
  var px=a[0]+dx*t,pz=a[1]+dz*t;
  return (x-px)*(x-px)+(z-pz)*(z-pz);
}
function distPolyline(x,z,pts){
  var m=1e12;
  for(var i=0;i<pts.length-1;i++){var d=distSegSq(x,z,pts[i],pts[i+1]);if(d<m)m=d;}
  return Math.sqrt(m);
}
function distPolyEdge(x,z,poly){
  var m=1e12;
  for(var i=0;i<poly.length;i++){var d=distSegSq(x,z,poly[i],poly[(i+1)%poly.length]);if(d<m)m=d;}
  return Math.sqrt(m);
}
function hash2(x,z){var s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);}
function noise2(x,z){
  var xi=Math.floor(x),zi=Math.floor(z),xf=x-xi,zf=z-zi;
  var u=xf*xf*(3-2*xf),v=zf*zf*(3-2*zf);
  return lerp(lerp(hash2(xi,zi),hash2(xi+1,zi),u),lerp(hash2(xi,zi+1),hash2(xi+1,zi+1),u),v);
}
function fbm2(x,z){var v=0,a=0.55;for(var i=0;i<4;i++){v+=a*noise2(x,z);x=x*2.03+17.3;z=z*2.03+9.1;a*=0.5;}return v;} /* fila visual: ruido em camadas deterministico */
/* amostras das rodovias curvas (para distância, superfície e spawn) */
var HIGHWAY_SAMPLES=HIGHWAYS.map(function(h){
  var curve=new THREE.CatmullRomCurve3(h.pts.map(function(p){return new THREE.Vector3(p[0],0,p[1]);}),false,'catmullrom',0.5);
  var n=Math.max(24,Math.floor(curve.getLength()/7));
  return {w:h.w,pts:curve.getSpacedPoints(n).map(function(v){return[v.x,v.z];})};
});
/* grade espacial dos trechos de rodovia: consultar distância não pode
   custar 450 segmentos toda vez (era o maior peso por frame no aparelho fraco) */
var HW_GRID={};
HIGHWAY_SAMPLES.forEach(function(h){
  for(var i=0;i<h.pts.length-1;i++){
    var a=h.pts[i],b=h.pts[i+1];
    var x0=Math.floor((Math.min(a[0],b[0])-52)/32),x1=Math.floor((Math.max(a[0],b[0])+52)/32);
    var z0=Math.floor((Math.min(a[1],b[1])-52)/32),z1=Math.floor((Math.max(a[1],b[1])+52)/32);
    for(var gx=x0;gx<=x1;gx++)for(var gz=z0;gz<=z1;gz++){
      var k=gx+','+gz;
      (HW_GRID[k]||(HW_GRID[k]=[])).push({a:a,b:b,w:h.w});
    }
  }
});
function distHighways(x,z){
  var cell=HW_GRID[Math.floor(x/32)+','+Math.floor(z/32)];
  if(!cell)return 99; /* longe de qualquer pista: valor exato não importa */
  var m=1e9;
  for(var i=0;i<cell.length;i++){
    var sg=cell[i];
    var d=Math.sqrt(distSegSq(x,z,sg.a,sg.b))-sg.w/2;
    if(d<m)m=d;
  }
  return m;
}
function distRivers(x,z){
  var m=1e9;
  RIVERS.forEach(function(r){var d=distPolyline(x,z,r);if(d<m)m=d;});
  return m;
}
function inCity(x,z){return pointInPoly(x,z,CITY_POLY);}
function inSandLand(x,z){return pointInPoly(x,z,PENINSULA_POLY)||pointInPoly(x,z,ISLAND_POLY);}
function isWater(x,z){
  if(inCity(x,z)||inSandLand(x,z))return false;
  if(pointInPoly(x,z,BAY_POLY)||pointInPoly(x,z,SEA_POLY))return true;
  if(distRivers(x,z)<8.5)return true;
  var l1=((x+58)/27)*((x+58)/27)+((z+168)/13)*((z+168)/13);
  var l2=((x+28)/16)*((x+28)/16)+((z+142)/9)*((z+142)/9);
  return l1<1||l2<1;
}
/* platôs planos da vila da costa leste: casa em encosta não flutua nem é
   atravessada pelo morro — o terreno nivela em volta dela */
var BUILDING_PADS=[{x:294,z:-102,r:11,h:6.3},{x:332,z:-106,r:11,h:9.2},{x:368,z:-116,r:11,h:9.4}];
function lakeDist(x,z){
  var l1=Math.sqrt(((x+58)/27)*((x+58)/27)+((z+168)/13)*((z+168)/13));
  var l2=Math.sqrt(((x+28)/16)*((x+28)/16)+((z+142)/9)*((z+142)/9));
  return Math.min(l1,l2);
}
function terrainHeight(x,z){
  if(inCity(x,z))return -0.15;
  if(inSandLand(x,z))return 0.35;
  if(isWater(x,z)){
    var dRw=distRivers(x,z);
    if(dRw<12)return lerp(-0.55,-2.6,sstep(8.5,3.5,dRw)); /* rio: margem rasa, meio fundo */
    var ldw=lakeDist(x,z);
    if(ldw<1.3)return lerp(-0.55,-2.4,sstep(1,0.55,ldw)); /* lago idem: nada de poço de 9m */
    /* fundo raso junto à margem: a praia desce suave pro mar, sem cunha flutuante */
    var dLand=Math.min(distPolyEdge(x,z,PENINSULA_POLY),distPolyEdge(x,z,ISLAND_POLY),distPolyEdge(x,z,CITY_POLY));
    return lerp(-0.18,-4.2,sstep(1,26,dLand)); /* margem rasa: sem penhasco na beirada */
  }
  var n=noise2(x*0.011+7,z*0.011+3)*0.65+noise2(x*0.034,z*0.034)*0.35;
  var north=sstep(-102,-212,z);
  var west=sstep(-282,-432,x);
  var east=sstep(222,358,x)*sstep(-32,-122,z);
  var h=1.4+noise2(x*0.02,z*0.02)*3.2;
  h+=north*(16+44*n);
  h+=west*(9+36*n)*(z>16?1.3:0.72);
  h+=east*(15+40*n);
  h+=sstep(-70,-150,z)*sstep(150,300,x)*10*n; /* contrafortes do leste */
  /* costa: faixa de areia baixa */
  var dSea=distPolyEdge(x,z,SEA_POLY);
  if(dSea<20)h=lerp(0.35,h,sstep(5,20,dSea));
  /* vale do rio e margem do lago ANTES do corte da rodovia: a pista vira
     aterro sobre o vale em vez de afundar nele; margem nunca abaixo do mar */
  var dR=distRivers(x,z);
  if(dR<22)h=Math.min(h,lerp(-0.55,h,sstep(8.5,22,dR)));
  var ld=lakeDist(x,z);
  if(ld<1.65)h=Math.min(h,lerp(-0.55,h,sstep(1,1.65,ld)));
  /* margem da cidade abaixo da laje/calçada */
  var dCity=distPolyEdge(x,z,CITY_POLY);
  if(dCity<34)h=lerp(-0.02,h,sstep(3,34,dCity));
  /* corte da rodovia na montanha + bancada: ao lado da pista o morro não
     pode ficar 7m acima da borda nem despencar — parede de corte suave */
  var dH=distHighways(x,z);
  if(dH<40){
    var prof=PROFILE_READY?highwayProfile(x,z):clamp(h*0.32,0.1,9);
    h=lerp(prof,h,sstep(9,40,dH));
    if(dH<34)h=Math.min(h,prof+0.5+Math.max(dH,0)*0.62); /* parede de corte suave */
  }
  for(var pi=0;pi<BUILDING_PADS.length;pi++){
    var pad=BUILDING_PADS[pi],pd=dist2d(x,z,pad.x,pad.z);
    if(pd<pad.r+9)h=lerp(pad.h,h,sstep(pad.r,pad.r+9,pd));
  }
  /* relevo suave da relva: ondulação longe de pista/cidade/rio (chão e visual
     usam a mesma função, então pé e roda acompanham) */
  if(h>0.8&&h<22&&dH>13&&dCity>10&&dR>14)
    h+=(noise2(x*0.05+3,z*0.05+9)-0.5)*0.55*sstep(13,30,dH);
  return h;
}
function baseHeight(x,z,thOpt){
  var th=(thOpt!==undefined?thOpt:terrainHeight(x,z)),best=null;
  for(var i=0;i<BRIDGES.length;i++){
    var b=BRIDGES[i],dx=b.b[0]-b.a[0],dz=b.b[1]-b.a[1],L=dx*dx+dz*dz;
    var t=L?((x-b.a[0])*dx+(z-b.a[1])*dz)/L:0;
    if(t<-0.04||t>1.04)continue;
    var px=b.a[0]+dx*clamp(t,0,1),pz=b.a[1]+dz*clamp(t,0,1);
    var bd=dist2d(x,z,px,pz);
    if(bd<b.w/2+2.15){
      var deck=0.4+Math.sin(clamp(t,0,1)*Math.PI)*b.h;
      /* beirada da ponte: apoio total até 0,55m fora do tabuleiro, depois
         desce em rampa — nada de afundar de uma vez ao passar na borda */
      var cand=lerp(deck,th,sstep(b.w/2+0.55,b.w/2+2.15,bd));
      if(best===null||cand>best)best=cand;
    }
  }
  var bh=best===null?th:Math.max(th,best);
  { /* aterro da pista sobre baía/rio/vale até o perfil dela, margem em rampa */
    var dh=distHighways(x,z);
    if(dh<2.2){
      var prof2=PROFILE_READY?highwayProfile(x,z):0.35;
      if(bh<prof2)bh=Math.max(bh,lerp(prof2,bh,sstep(0.55,2.2,dh)));
    }
  }
  return bh;
}
/* decks de píer/marina (preenchido pelo construtor da marina) */
var PIER_DECKS=[];
function pierHeight(x,z){
  var best=null;
  for(var i=0;i<PIER_DECKS.length;i++){
    var d=PIER_DECKS[i],dx=x-d.x,dz=z-d.z;
    if(Math.abs(dx)>d.hw+d.hd+2||Math.abs(dz)>d.hw+d.hd+2)continue;
    var lx=dx*Math.cos(d.rot)-dz*Math.sin(d.rot);
    var lz=dx*Math.sin(d.rot)+dz*Math.cos(d.rot);
    var ox=Math.max(Math.abs(lx)-d.hw,0),oz=Math.max(Math.abs(lz)-d.hd,0);
    var dOut=Math.sqrt(ox*ox+oz*oz);
    if(dOut<1.1){
      var y=d.rampFrom!==undefined?lerp(d.rampFrom,d.y,clamp((lz+d.hd)/(d.hd*2),0,1)):d.y;
      /* borda do deck desce em rampa curta em vez de penhasco */
      if(dOut>0)y=lerp(y,Math.min(y,0.05),sstep(0,1.1,dOut));
      if(best===null||y>best)best=y;
    }
  }
  return best;
}
function onGridRoad(x,z){
  if(typeof ROAD_SEGMENTS==='undefined'||!ROAD_SEGMENTS)return false;
  for(var i=0;i<ROAD_SEGMENTS.length;i++){
    var sg=ROAD_SEGMENTS[i];
    if(sg.curve)continue;
    if(Math.sqrt(distSegSq(x,z,[sg.x1,sg.z1],[sg.x2,sg.z2]))<ROAD_W/2)return true;
  }
  return false;
}
/* centro da pista mais próximo: a fita visual da rodovia é plana na altura
   do centro, então pé/roda apoiam nela — não no terreno da borda, que na
   encosta ficava metros acima/abaixo do asfalto desenhado */
function highwayCenter(x,z){
  var cell=HW_GRID[Math.floor(x/32)+','+Math.floor(z/32)]||[];
  var best=null,bd=1e12;
  for(var i=0;i<cell.length;i++){
    var sg=cell[i],a=sg.a,b=sg.b,dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;
    var t=L?clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0,1):0;
    var px=a[0]+dx*t,pz=a[1]+dz*t;
    var d=Math.sqrt((x-px)*(x-px)+(z-pz)*(z-pz))-sg.w/2;
    if(d<bd){bd=d;best={x:px,z:pz,d:d};}
  }
  return best||{x:x,z:z,d:99};
}
/* perfil de altura das pistas: suavizado ao longo de cada rodovia e entre
   rodovias vizinhas — no leste duas pistas paralelas ficavam 8m uma acima
   da outra, com as bordas se atravessando. Agora a bancada é uma só. */
var PROFILE_READY=false,PROFILE_GRID={};
function highwayProfile(x,z){
  var gx=Math.floor(x/24),gz=Math.floor(z/24),sum=0,wsum=0;
  for(var ox=-1;ox<=1;ox++)for(var oz=-1;oz<=1;oz++){
    var cell=PROFILE_GRID[(gx+ox)+','+(gz+oz)];
    if(!cell)continue;
    for(var i=0;i<cell.length;i++){
      var p=cell[i],d=dist2d(x,z,p[0],p[1]);
      if(d<17){var w=1/(1+d*d*0.08);sum+=p[2]*w;wsum+=w;}
    }
  }
  return wsum?sum/wsum:0.35;
}
(function buildHighwayProfiles(){
  HIGHWAY_SAMPLES.forEach(function(h){
    h.pts.forEach(function(p){
      p[2]=isWater(p[0],p[1])?0.35:terrainHeight(p[0],p[1]);
    });
  });
  for(var pass=0;pass<3;pass++){
    HIGHWAY_SAMPLES.forEach(function(h){
      var src=h.pts.map(function(p){return p[2];});
      h.pts.forEach(function(p,i){
        var acc=0,w=0;
        [[-2,1],[-1,2],[0,3],[1,2],[2,1]].forEach(function(o){
          var j=clamp(i+o[0],0,src.length-1);acc+=src[j]*o[1];w+=o[1];
        });
        p[2]=acc/w;
      });
    });
  }
  /* relaxa entre pistas vizinhas (paralelas do leste, cruzamentos) */
  var all=[];
  HIGHWAY_SAMPLES.forEach(function(h,hi){h.pts.forEach(function(p){all.push({p:p,hi:hi});});});
  for(var rp=0;rp<2;rp++){
    var next=all.map(function(e){return e.p[2];});
    all.forEach(function(e,i){
      var acc=e.p[2]*2,w=2;
      all.forEach(function(o){
        if(o.hi===e.hi)return;
        var d=dist2d(e.p[0],e.p[1],o.p[0],o.p[1]);
        if(d<19){acc+=o.p[2];w+=1;}
      });
      next[i]=acc/w;
    });
    all.forEach(function(e,i){e.p[2]=next[i];});
  }
  HIGHWAY_SAMPLES.forEach(function(h){
    h.pts.forEach(function(p){
      var k=Math.floor(p[0]/24)+','+Math.floor(p[1]/24);
      (PROFILE_GRID[k]||(PROFILE_GRID[k]=[])).push(p);
    });
  });
  PROFILE_READY=true;
})();
/* altura desenhada do centro da pista: perfil, ou o tabuleiro se for ponte */
function roadCenterHeight(x,z){
  return Math.max(baseHeight(x,z),highwayProfile(x,z));
}
/* altura da malha visual do terreno (vértices de 5m): o pé apoia no que se
   vê, não na função analítica que a malha só aproxima */
var TERRAIN_GRID=null;
function terrainMeshHeight(x,z){
  if(!TERRAIN_GRID)return terrainHeight(x,z);
  var g=TERRAIN_GRID;
  var gx=clamp((x-g.x0)/g.cell,0,g.nx-1.001),gz=clamp((z-g.z0)/g.cell,0,g.nz-1.001);
  var ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz;
  var i00=iz*g.nx+ix;
  return lerp(lerp(g.h[i00],g.h[i00+1],fx),lerp(g.h[i00+g.nx],g.h[i00+g.nx+1],fx),fz);
}
/* altura onde pés e rodas realmente apoiam = altura do visual de cada superfície */
function groundHeightRaw(x,z){
  var th=terrainMeshHeight(x,z),bh=baseHeight(x,z,th);
  if(bh>th+0.8)return bh+0.18;                 /* tabuleiro da ponte (fita do asfalto) */
  var ph=pierHeight(x,z);
  var dh=distHighways(x,z);
  if(dh<6.5){
    var hc=highwayCenter(x,z);
    var roadY=roadCenterHeight(hc.x,hc.z)+0.18; /* altura da fita desenhada */
    if(ph!==null&&ph>roadY&&ph>bh)return ph;   /* deck acima da pista manda */
    var cityY=inCity(x,z)?(onGridRoad(x,z)?0.14:0.05):null;
    if(cityY!==null){
      if(dh<0.55)return Math.max(roadY,cityY);
      return lerp(Math.max(roadY,cityY),cityY,sstep(0.55,2.4,dh));
    }
    if(dh<0.55)return roadY;
    if(bh>=roadY)return lerp(roadY,bh,sstep(0.55,2.4,dh)); /* sobe pro barranco */
    /* acostamento de aterro: apoia no aterro desenhado (largura da saia)
       e só depois desce pro terreno — nada de cair por baixo da borda */
    var shoulder=lerp(roadY,roadY-0.68,sstep(0.55,3.75,dh));
    var fall=lerp(shoulder,bh,sstep(3.75,6.5,dh));
    if(ph!==null&&ph>fall)return ph;
    return fall;
  }
  if(ph!==null&&ph>bh)return ph;               /* píer / marina / deck da mansão */
  if(inCity(x,z))return onGridRoad(x,z)?0.14:0.05; /* asfalto da grade / calçada */
  return bh;                                   /* areia, grama, montanha, fundo do mar */
}
/* cache de altura (só depois do mundo pronto): a mesma pergunta se repete
   dezenas de vezes por frame; no aparelho fraco isso era engasgo puro */
var MEMO_ON=false,ghCache=new Map();
function groundHeight(x,z){
  if(!MEMO_ON)return groundHeightRaw(x,z);
  var k=(Math.round(x*4)+2400)*8192+(Math.round(z*4)+2400);
  var v=ghCache.get(k);
  if(v!==undefined)return v;
  v=groundHeightRaw(x,z);
  if(ghCache.size>14000)ghCache.clear();
  ghCache.set(k,v);
  return v;
}
function asphaltVariant(rx,ry){
  var t=asphaltTex.clone();t.needsUpdate=true;t.repeat.set(rx,ry);
  var m=new THREE.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:0.3,roughness:.66,metalness:.05,envMapIntensity:.65,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  m.userData.parallaxKind='asphalt';return m;
}
var matAsphalt=asphaltVariant(3,3);
var matRoadRibbon=asphaltVariant(1,1);
var matGrass=new THREE.MeshStandardMaterial({map:grassTex,bumpMap:grassTex,bumpScale:0.14,roughness:.92,envMapIntensity:.4});
matGrass.userData.parallaxKind='grass';
var matSand=new THREE.MeshStandardMaterial({map:sandTex,bumpMap:sandTex,bumpScale:0.4,roughness:.88,envMapIntensity:.45});
matSand.userData.parallaxKind='sand';
var matCurb=new THREE.MeshStandardMaterial({map:concreteTex,bumpMap:concreteTex,bumpScale:0.18,color:0xe6e0f0,roughness:.72,envMapIntensity:.5});
matCurb.userData.parallaxKind='sidewalk';
var matLineW=new THREE.MeshBasicMaterial({color:0xf5f2e8,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,depthWrite:false});
var matLineY=new THREE.MeshBasicMaterial({color:0xffc93e,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,depthWrite:false});
var matEdge=new THREE.MeshBasicMaterial({color:0xf5f2e8,transparent:true,opacity:0.55,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,depthWrite:false});
