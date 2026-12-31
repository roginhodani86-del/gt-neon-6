/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 05 de 19
   Mansão da Lúcia
   ------------------------------------------------------------
   Interior jogável da mansão.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= mansão da Lúcia (interior jogável) ================= */
(function buildMansion(){
  var mx=MANSION.x,mz=MANSION.z;
  PIER_DECKS.push({x:mx,z:mz,hw:MANSION.hw,hd:MANSION.hd,rot:0,y:0.18});
  var matWall=new THREE.MeshStandardMaterial({map:wallTex,bumpMap:wallTex,bumpScale:0.08,color:0xf6e8ee,roughness:.85});
  matWall.userData.parallaxKind='wall';
  var matWallIn=new THREE.MeshStandardMaterial({map:wallTex,bumpMap:wallTex,bumpScale:0.06,color:0xffeef4,roughness:.9});
  matWallIn.userData.parallaxKind='wall';
  var matTrim=new THREE.MeshStandardMaterial({color:0xff2e88,roughness:.55,emissive:0xff2e88,emissiveIntensity:.35});
  var floorTex=canvasTex(256,256,function(g){
    g.fillStyle='#b98a5e';g.fillRect(0,0,256,256);
    for(var r=0;r<6;r++){
      g.fillStyle=['#c29468','#ad7f54','#bd8d60'][r%3];
      g.fillRect(0,r*43,256,41);
      g.strokeStyle='rgba(90,55,30,.55)';g.lineWidth=2;
      g.beginPath();g.moveTo(0,r*43);g.lineTo(256,r*43);g.stroke();
      g.beginPath();g.moveTo((r*97)%256,r*43);g.lineTo((r*97)%256,r*43+43);g.stroke();
      for(var v=0;v<7;v++){
        g.strokeStyle='rgba(120,75,40,.35)';g.lineWidth=1.4;
        var vy=r*43+rand(5,38);g.beginPath();g.moveTo(0,vy);
        g.bezierCurveTo(80,vy+rand(-3,3),170,vy+rand(-3,3),256,vy);g.stroke();
      }
    }
  });
  floorTex.repeat.set(6,4);
  var matFloor=new THREE.MeshStandardMaterial({map:floorTex,bumpMap:floorTex,bumpScale:0.15,roughness:.48,envMapIntensity:.7});
  matFloor.userData.parallaxKind='floor';
  var matDark=new THREE.MeshStandardMaterial({color:0x2c2438,roughness:.7});
  var matGlassM=(PERF.weak||PERF.mid)
    ?new THREE.MeshStandardMaterial({color:0xffd9b0,roughness:.18,metalness:.2,transparent:true,opacity:.42,emissive:0xff9a50,emissiveIntensity:.38})
    :new THREE.MeshPhysicalMaterial({color:0xffd9b0,roughness:.07,metalness:.25,envMapIntensity:1.5,transparent:true,opacity:.42,emissive:0xff9a50,emissiveIntensity:.38});
  function wall(w,h,d,x,y,z,mat,collide){
    var m=box(w,h,d,mat||matWall,x,y,z);m.castShadow=true;
    if(collide!==false)colliders.push({x:x,z:z,hw:w/2,hd:d/2});
    return m;
  }
  /* piso e tapete; casa recuada 1,5m das ruas do quarteirão, com canteiro
     na frente — nada de bloco/piscina invadindo a pista */
  box(24.6,0.36,15.6,matFloor,mx,0.0,mz).castShadow=false;
  var rugTex=canvasTex(256,160,function(g){
    g.fillStyle='#8a2a6e';g.fillRect(0,0,256,160);
    g.strokeStyle='#ffd23e';g.lineWidth=5;g.strokeRect(12,12,232,136);
    g.strokeStyle='rgba(255,122,184,.8)';g.lineWidth=3;g.strokeRect(26,26,204,108);
    g.fillStyle='rgba(255,210,62,.5)';
    for(var d=0;d<8;d++){g.save();g.translate(44+d*24,80);g.rotate(Math.PI/4);g.fillRect(-7,-7,14,14);g.restore();}
  });
  rugTex.wrapS=rugTex.wrapT=THREE.ClampToEdgeWrapping;
  box(11,0.06,7,new THREE.MeshStandardMaterial({map:rugTex,roughness:1}),mx-2,0.21,mz-0.5).castShadow=false;
  box(24,0.5,0.9,matHedge,mx,0.18,mz+7.95).castShadow=false;
  /* cerca viva da frente sólida, com vão livre na porta */
  colliders.push({x:mx-6.9,z:mz+7.95,hw:5.1,hd:0.5});
  colliders.push({x:mx+6.9,z:mz+7.95,hw:5.1,hd:0.5});
  PIER_DECKS.push({x:mx,z:mz+7.95,hw:12,hd:0.45,rot:0,y:0.43});
  /* paredes: norte/sul com janelas, laterais; porta sul no centro */
  var H=5.4,y=H/2+0.18;
  wall(24,H,0.45,mx,y,mz-7.5);                                   /* norte */
  wall(0.45,H,15,mx-12,y,mz);                                    /* oeste */
  wall(0.45,H,15,mx+12,y,mz);                                    /* leste */
  wall(10.2,H,0.45,mx-6.9,y,mz+7.5);                             /* sul esquerda */
  wall(10.2,H,0.45,mx+6.9,y,mz+7.5);                             /* sul direita (vão da porta: 3.6) */
  box(3.6,1.5,0.45,matWall,mx,4.83,mz+7.5);                      /* verga da porta */
  /* vidros das janelas na face EXTERNA (da rua se vê janela, não bloco cego) */
  [[-8,-7.5],[0,-7.5],[8,-7.5],[-8,7.5],[8,7.5]].forEach(function(p){
    var gl=box(4.6,2.6,0.1,matGlassM,mx+p[0],2.7,mz+p[1]+(p[1]<0?-0.26:0.26));gl.castShadow=false;
    box(4.8,0.18,0.16,matDark,mx+p[0],4.05,mz+p[1]+(p[1]<0?-0.26:0.26)).castShadow=false;
    box(4.8,0.18,0.16,matDark,mx+p[0],1.35,mz+p[1]+(p[1]<0?-0.26:0.26)).castShadow=false;
  });
  var doorGlass=box(1.7,3.9,0.08,matGlassM,mx-2.5,2.1,mz+8.6);doorGlass.rotation.y=0.85;doorGlass.castShadow=false;
  colliders.push({x:mx-2.5,z:mz+8.6,hw:0.85,hd:0.5}); /* não atravessa o vidro da porta */
  /* faixa neon, parapeto e pergolado (teto aberto pro pôr do sol entrar) */
  box(24.4,0.34,0.6,matTrim,mx,5.75,mz-7.5).castShadow=false;
  box(24.4,0.34,0.6,matTrim,mx,5.75,mz+7.5).castShadow=false;
  box(0.6,0.34,15.4,matTrim,mx-12,5.75,mz).castShadow=false;
  box(0.6,0.34,15.4,matTrim,mx+12,5.75,mz).castShadow=false;
  for(var bi=0;bi<7;bi++)box(24,0.22,0.5,matDark,mx,6.15,mz-6.6+bi*2.2).castShadow=false;
  /* letreiro acima do pergolado, com fundo e suportes: nada corta a leitura */
  var signBack=box(14.1,3.75,0.24,matSignBack,mx,7.85,mz+7.62);signBack.castShadow=false;
  box(0.28,2.1,0.28,matDark,mx-5.4,6.75,mz+7.62).castShadow=false;
  box(0.28,2.1,0.28,matDark,mx+5.4,6.75,mz+7.62).castShadow=false;
  var signTex=neonSignTexture('MANSÃO LÚCIA','#ff2e88',false);
  var signMatM=new THREE.MeshBasicMaterial({map:signTex});signMatM.color.setRGB(1.6,1.6,1.6);neonSignPts.push({x:mx,y:7.85,z:mz+7.78});
  var sign=new THREE.Mesh(new THREE.PlaneGeometry(13.6,3.4),signMatM);
  sign.position.set(mx,7.85,mz+7.78);worldGroup.add(sign);
  var signBackFace=new THREE.Mesh(new THREE.PlaneGeometry(13.6,3.4),signMatM);
  signBackFace.position.set(mx,7.85,mz+7.46);signBackFace.rotation.y=Math.PI;worldGroup.add(signBackFace);
  /* sala: sofá em L, TV neon, mesa de centro, luminária */
  var matSofa=stdMat(0x3a2a6e,0,0,'cloth');
  wall(6.4,0.85,1.7,mx-2,0.6,mz+1.6,matSofa);
  wall(6.4,1.15,0.5,mx-2,1.05,mz+2.45,matSofa);
  wall(1.7,0.85,4.6,mx-5.9,0.6,mz-0.4,matSofa);
  [-4.4,-2,0.4].forEach(function(off){box(1.9,0.32,1.35,new THREE.MeshStandardMaterial({color:pick([0xff2e88,0xffd23e,0x22d3ee]),roughness:1}),mx+off,1.12,mz+1.7).castShadow=false;});
  wall(3.2,0.5,1.5,mx-2,0.42,mz-1.6,matDark);
  /* sombra de contato dos móveis (diretor: tudo tem que ter sombra —
     sem mapa de sombra no modo reduzido o sofá flutuava no tapete) */
  [[7.6,3.4,-2,1.3],[2.8,5.6,-5.9,-0.4],[4.2,2.6,-2,-1.6],
   [5.2,4.4,-9.7,-5.6],[5.4,3.4,7.5,4.6],[2.6,9.4,11.1,-2.5]].forEach(function(b){
    var fb=makeBlob(b[0],b[1],0.34);fb.position.set(mx+b[2],0.26,mz+b[3]);worldGroup.add(fb);
  });
  var tv=box(6.8,3.1,0.18,new THREE.MeshBasicMaterial({color:0x1a3a6e}),mx-2,2.9,mz-7.15);tv.castShadow=false;
  var tvGlow=box(6.2,2.55,0.06,new THREE.MeshBasicMaterial({color:0xff7ab8}),mx-2,2.9,mz-7.02);tvGlow.castShadow=false;
  box(2.2,1.5,0.05,new THREE.MeshBasicMaterial({color:0xffd23e}),mx-3.6,3.3,mz-6.98).castShadow=false;
  box(1.6,1.1,0.05,new THREE.MeshBasicMaterial({color:0x22d3ee}),mx-0.2,2.6,mz-6.98).castShadow=false;
  /* cozinha leste: bancada, fogão, geladeira, mesa de jantar */
  wall(1.6,1.15,8.5,mx+11.1,0.75,mz-2.5,new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.5}));
  wall(4.6,1.1,1.6,mx+8.6,0.72,mz-2.5,matDark);
  box(1.4,0.1,1.2,new THREE.MeshStandardMaterial({color:0x14141c,roughness:.4}),mx+11.1,1.38,mz-4.5).castShadow=false;
  wall(1.7,3.4,1.5,mx+11.0,1.88,mz+3.4,new THREE.MeshStandardMaterial({color:0xc0c8d8,roughness:.35,metalness:.7}));
  wall(4.4,0.24,2.4,mx+7.5,1.05,mz+4.6,new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.8}));
  [[5.9,3.7],[9.1,3.7],[5.9,5.5],[9.1,5.5]].forEach(function(p){wall(0.85,0.95,0.85,mx+p[0],0.65,mz+p[1],matSofa);});
  /* quarto oeste: cama, criado, guarda-roupa, espelho neon */
  wall(4.0,0.9,3.4,mx-9.7,0.62,mz-5.6,new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}));
  box(4.1,0.35,2.2,new THREE.MeshStandardMaterial({color:0xff2e88,roughness:1}),mx-9.7,1.15,mz-4.9).castShadow=false;
  box(1.5,0.32,0.9,new THREE.MeshStandardMaterial({color:0xfff6e8,roughness:1}),mx-10.7,1.2,mz-6.9).castShadow=false;
  box(1.5,0.32,0.9,new THREE.MeshStandardMaterial({color:0xfff6e8,roughness:1}),mx-8.7,1.2,mz-6.9).castShadow=false;
  wall(1.1,1.1,1.1,mx-7.6,0.72,mz-7,matDark);
  wall(0.9,4.2,6.5,mx-11.4,2.28,mz+1.5,new THREE.MeshStandardMaterial({color:0x6e5238,roughness:.8}));
  var mirror=box(0.08,2.6,1.7,new THREE.MeshBasicMaterial({color:0xbfeaff}),mx-10.9,2.5,mz+5.6);mirror.castShadow=false;
  /* quadros, plantas, lustre */
  [[-9,0xffd23e],[10,0x2effc4]].forEach(function(p){
    var art=box(2.4,1.8,0.08,new THREE.MeshBasicMaterial({color:p[1]}),mx+p[0],3.4,mz-7.2);art.castShadow=false;
  });
  /* pôster do diretor na parede da sala, do lado da TV (pedido dele:
     saiu das telas de carregamento e virou quadro na mansão da Lúcia) */
  (function(){
    var cv=document.createElement('canvas');
    cv.width=Math.round(512*PERF.textureScale);cv.height=Math.round(768*PERF.textureScale);
    var g=cv.getContext('2d');g.scale(PERF.textureScale,PERF.textureScale);
    function drawPoster(img){
      var grad=g.createLinearGradient(0,0,0,768);
      grad.addColorStop(0,'#2a0a4e');grad.addColorStop(0.45,'#7a1e6e');
      grad.addColorStop(0.78,'#ff2e88');grad.addColorStop(1,'#ff8a3d');
      g.fillStyle=grad;g.fillRect(0,0,512,768);
      /* sol neon atrás do diretor */
      var sun=g.createRadialGradient(256,430,20,256,430,230);
      sun.addColorStop(0,'rgba(255,243,176,.95)');sun.addColorStop(0.55,'rgba(255,176,58,.75)');
      sun.addColorStop(1,'rgba(255,46,136,0)');
      g.fillStyle=sun;g.beginPath();g.arc(256,430,230,0,6.29);g.fill();
      g.fillStyle='rgba(42,10,78,.55)';
      [468,502,540,582].forEach(function(y,i){g.fillRect(0,y,512,5+i*3);});
      /* skyline na base */
      g.fillStyle='rgba(16,4,36,.9)';
      [[0,640,70],[62,596,54],[110,656,64],[392,620,58],[444,652,68],[338,668,60]].forEach(function(b){
        g.fillRect(b[0],b[1],b[2],768-b[1]);
      });
      g.fillStyle='#ffd23e';
      for(var i=0;i<26;i++)g.fillRect(14+((i*173)%484),612+((i*97)%120),5,7);
      if(img){
        var ih=560,iw=ih*img.width/img.height;
        g.drawImage(img,256-iw/2,768-ih-58,iw,ih);
      }
      /* moldura interna + textos */
      g.strokeStyle='#ffd23e';g.lineWidth=6;g.strokeRect(14,14,484,740);
      g.textAlign='center';
      g.font='italic 900 64px "Arial Black",Arial,sans-serif';
      g.lineWidth=10;g.strokeStyle='rgba(26,2,48,.9)';
      g.strokeText('O DIRETOR',256,92);
      var tg=g.createLinearGradient(0,34,0,96);
      tg.addColorStop(0,'#fff6c9');tg.addColorStop(0.55,'#ffb03a');tg.addColorStop(1,'#ff2e88');
      g.fillStyle=tg;g.fillText('O DIRETOR',256,92);
      g.font='700 30px "Arial Narrow",Arial,sans-serif';
      g.fillStyle='#9be7ff';
      g.fillText('R O G E R   G A M E S',256,730);
    }
    drawPoster(null);
    var tex=new THREE.CanvasTexture(cv);
    tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
    if('colorSpace' in tex)tex.colorSpace=THREE.SRGBColorSpace;
    tex.anisotropy=(typeof MAX_ANISO!=='undefined'?MAX_ANISO:4);
    var img=new Image();
    img.onload=function(){drawPoster(img);tex.needsUpdate=true;};
    img.src='assets/diretor-cutout.webp';
    /* moldura escura com filete neon + pôster na parede norte da sala */
    box(2.18,3.18,0.07,matDark,mx+4.8,2.78,mz-7.24).castShadow=false;
    box(2.3,0.09,0.09,matTrim,mx+4.8,4.4,mz-7.24).castShadow=false;
    box(2.3,0.09,0.09,matTrim,mx+4.8,1.16,mz-7.24).castShadow=false;
    var poster=new THREE.Mesh(new THREE.PlaneGeometry(2.0,3.0),
      new THREE.MeshBasicMaterial({map:tex}));
    poster.position.set(mx+4.8,2.78,mz-7.19);
    worldGroup.add(poster);
  })();
  [[-10.8,6.4],[10.8,6.4],[5.8,-6.4]].forEach(function(p){
    var pot=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.42,0.9,10),new THREE.MeshStandardMaterial({color:0xc2457a,roughness:.8}));
    pot.position.set(mx+p[0],0.62,mz+p[1]);pot.castShadow=true;worldGroup.add(pot);
    var leaf=new THREE.Mesh(paintLeafGeo(lobeGeo(0,0,0,0.85,1.25,p[0]),-1.1,1.1),matBush);
    leaf.position.set(mx+p[0],2.15,mz+p[1]);leaf.castShadow=true;worldGroup.add(leaf);
    colliders.push({x:mx+p[0],z:mz+p[1],hw:0.6,hd:0.6});
  });
  var chand=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.12,8,28),new THREE.MeshBasicMaterial());
  chand.material.color.setRGB(2.0,1.55,0.55);
  chand.rotation.x=Math.PI/2;chand.position.set(mx-2,5.1,mz-0.5);worldGroup.add(chand);
  /* luz quente de verdade dentro e na varanda (sem sombra: barato) */
  /* luz pontual entra no shader de TODO material da cidade: fraco fica
     com 1 (sala), médio com 2, o resto com as 4 de sempre */
  (PERF.weak?[[mx-2,4.3,mz,0xffb070,72,30]]
    :(PERF.mid?[[mx-2,4.3,mz,0xffb070,60,27],[mx,4.7,mz+10.5,0xff7ab8,46,22]]
    :[[mx-2,4.3,mz,0xffb070,60,27],[mx+8.5,4.1,mz-2,0xffc890,36,20],
      [mx-9.5,4.1,mz-3,0xff9ab8,30,18],[mx,4.7,mz+10.5,0xff7ab8,46,22]])).forEach(function(L){
    var pl=new THREE.PointLight(L[3],L[4],L[5],1.8);
    pl.position.set(L[0],L[1],L[2]);worldGroup.add(pl);
  });
  /* varal de luzinhas pendurado no pergolado da frente */
  (function(){
    var pts=[];
    for(var row=0;row<3;row++){
      var z0=mz+4.6+row*1.5;
      for(var i=0;i<=22;i++){
        var t=i/22,x0=mx-11+t*22;
        pts.push([x0,5.95-Math.sin(t*Math.PI*4)*0.34-0.12,z0]);
      }
    }
    var inst=new THREE.InstancedMesh(new THREE.SphereGeometry(0.085,8,6),
      new THREE.MeshBasicMaterial({color:0xffffff}),pts.length);
    var dummy=new THREE.Object3D(),col=new THREE.Color();
    var bulbCols=[0xffd9a0,0xff7ab8,0x9be7ff,0xffe98a];
    pts.forEach(function(pt,i){
      dummy.position.set(pt[0],pt[1],pt[2]);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);
      dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
      inst.setColorAt(i,col.setHex(bulbCols[i%4]).multiplyScalar(1.9));
    });
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
    worldGroup.add(inst);
  })();
  /* garagem/driveway leste + cerca baixa do jardim */
  box(4.5,0.1,13,matAsphalt,mx+14.8,0.1,mz).castShadow=false;
  PIER_DECKS.push({x:mx+14.8,z:mz,hw:2.25,hd:6.5,rot:0,y:0.15}); /* pé/roda no nível do driveway */
  box(4.5,0.14,0.5,matTrim,mx+14.8,0.16,mz-6.5).castShadow=false;
  box(4.5,0.14,0.5,matTrim,mx+14.8,0.16,mz+6.5).castShadow=false;
})();
/* ================= people =================
   Modelo refeito: rosto (olhos, sobrancelha, nariz, boca), cabelo por estilo,
   roupa com tecido (sheen), braco com cotovelo e perna com joelho articulados
   na animacao. Protagonistas ganham assinatura propria: Lucia de cabelo longo
   com coque, brinco de argola e oculos dourados; Jason de fade, bone e relogio;
   xerife de chapeu, bigode, distintivo em estrela e coldre. */
var denimTex=canvasTex(128,128,function(g){
  g.fillStyle='#e8ecf4';g.fillRect(0,0,128,128);
  for(var i=0;i<128;i+=3){
    g.fillStyle=i%6?'rgba(90,110,150,.28)':'rgba(255,255,255,.35)';
    g.fillRect(i,0,1.4,128);g.fillRect(0,i,128,1.2);
  }
  g.strokeStyle='rgba(230,140,60,.85)';g.lineWidth=2;g.setLineDash([5,4]);
  g.beginPath();g.moveTo(10,0);g.lineTo(10,128);g.moveTo(118,0);g.lineTo(118,128);g.stroke();
  g.setLineDash([]);
});
var denimMats={};
function denimMat(color){
  if(!denimMats[color])denimMats[color]=new THREE.MeshStandardMaterial({map:denimTex,bumpMap:denimTex,bumpScale:0.12,color:color,roughness:.92,envMapIntensity:.35});
  return denimMats[color];
}
function shadeOf(color,f){return new THREE.Color(color).multiplyScalar(f).getHex();}
function limb(r,len,color){
  var g=new THREE.Group();
  var geo=THREE.CapsuleGeometry?new THREE.CapsuleGeometry(r,len,3,10):new THREE.CylinderGeometry(r,r,len+r*2,10);
  var m=new THREE.Mesh(geo,stdMat(color,.72));
  m.position.y=-(len/2+r*0.4);m.castShadow=true;g.add(m);return g;
}
function makePerson(opt){
  var g=new THREE.Group();
  var skin=opt.skin,top=opt.top,bottom=opt.bottom,hair=opt.hair;
  var female=!!opt.female,hero=opt.hero||null;
  var skinMat=hero?stdMat(skin,0,0,'skin'):stdMat(skin,.5);
  var skinDark=stdMat(shadeOf(skin,0.86),.55);
  var topMat=stdMat(top,0,0,'cloth');
  var bottomMat=opt.denim?denimMat(bottom):stdMat(bottom,.88);
  var hairMat=stdMat(hair,.58);
  var darkMat=stdMat(0x241a2e,.6);
  function add(parent,geo,mat,x,y,z,rx,ry,rz,sx,sy,sz){
    var m=new THREE.Mesh(geo,mat);
    m.position.set(x||0,y||0,z||0);
    m.rotation.set(rx||0,ry||0,rz||0);
    m.scale.set(sx===undefined?1:sx,sy===undefined?1:sy,sz===undefined?1:sz);
    m.castShadow=true;parent.add(m);return m;
  }
  function capGeo(r,len){return new THREE.CapsuleGeometry(r,len,4,12);}
  /* segmento afunilado (ombro/coxa grossos -> junta fina): capsula de
     raio constante le como tubo de boneco; perfil com taper le como membro */
  function taperGeo(rTop,rBot,len){
    var pts=[],seg=7;
    for(var i=0;i<=seg;i++){
      var t=i/seg,y=len/2-t*len;
      var r=(rTop+(rBot-rTop)*t)*(0.72+0.28*Math.sin(Math.min(1,Math.min(t,1-t)*4)*Math.PI/2));
      pts.push(new THREE.Vector2(Math.max(0.012,r),y));
    }
    return new THREE.LatheGeometry(pts,12);
  }
  function rbox(w,h,d,r){return roundedBox(w,h,d,r||0.04);}
  var blob=makeBlob(1.25,1.25,0.56); /* contato com o chao: nada flutuando */blob.position.y=0.035;g.add(blob);

  /* ---- quadril / calca / saia ---- */
  var hips=new THREE.Group();hips.position.y=0.98;g.add(hips);
  add(hips,rbox(female?0.47:0.44,0.32,0.29,0.09),opt.dress?topMat:bottomMat,0,0,0);
  if(opt.dress){
    var skirtMat=new THREE.MeshStandardMaterial({color:top,roughness:.85,side:THREE.DoubleSide});
    add(hips,new THREE.CylinderGeometry(0.24,0.42,0.66,16,1,true),skirtMat,0,-0.36,0);
    add(hips,new THREE.TorusGeometry(0.24,0.035,8,20),stdMat(opt.stripe||0xffffff,.7),0,-0.05,0,Math.PI/2);
  }else{
    add(hips,rbox(0.47,0.11,0.32,0.04),darkMat,0,0.14,0); /* cinto */
    add(hips,rbox(0.13,0.09,0.03,0.015),stdMat(0xd8a83e,.32,.85),0,0.14,0.165); /* fivela */
    [-1,1].forEach(function(sd){
      add(hips,rbox(0.13,0.16,0.03,0.02),stdMat(shadeOf(bottom,0.82),.9),sd*0.14,0.0,0.145,0.12,0,sd*-0.15);
    });
  }
  if(opt.sheriff){ /* coldre do xerife */
    add(hips,rbox(0.13,0.34,0.18,0.04),stdMat(0x6e4a26,.8),0.29,-0.14,0.02,0,0,0.1);
    add(hips,rbox(0.07,0.16,0.09,0.03),darkMat,0.30,0.06,0.02,0,0,0.35);
  }

  /* ---- torso ---- */
  var spine=new THREE.Group();hips.add(spine); /* lombar: gira atrasada em relacao ao quadril */
  var torso=new THREE.Group();torso.position.y=0.12;spine.add(torso);
  add(torso,capGeo(0.205,0.18),topMat,0,0.10,0,0,0,0,female?1.0:1.08,1,0.76);
  add(torso,taperGeo(0.235,0.19,0.62),topMat,0,0.38,0,0,0,0,1.10,1,female?0.86:0.80);
  if(female)add(torso,new THREE.SphereGeometry(0.175,16,12),topMat,0,0.42,0.09,0,0,0,1.28,0.82,0.72);
  [-1,1].forEach(function(sd){ /* ombros */
    add(torso,new THREE.SphereGeometry(0.122,14,10),topMat,sd*0.30,0.60,0,0,0,0,1,0.92,0.95);
  });
  if(opt.stripe)add(torso,rbox(0.53,0.12,0.40,0.05),stdMat(opt.stripe,.75),0,0.30,0);
  add(torso,new THREE.TorusGeometry(0.125,0.034,8,20),stdMat(shadeOf(top,0.78),.8),0,0.72,0,Math.PI/2,0,0,1,0.82,1);
  add(torso,rbox(0.035,0.46,0.02,0.008),stdMat(shadeOf(top,0.6),.7),0,0.38,0.205);
  if(hero==='lucia'){ /* coracao dourado no peito */
    var gold=stdMat(0xffd23e,.3,.85);
    add(torso,new THREE.SphereGeometry(0.045,10,8),gold,-0.155,0.52,0.20);
    add(torso,new THREE.SphereGeometry(0.045,10,8),gold,-0.075,0.52,0.20);
    add(torso,new THREE.ConeGeometry(0.062,0.11,10),gold,-0.115,0.45,0.20,Math.PI,0,0,1,1,0.45);
  }
  if(hero==='jason'){ /* faixa branca + bolso + estampa nas costas */
    add(torso,rbox(0.5,0.09,0.40,0.04),stdMat(0xffffff,.8),0,0.50,0);
    add(torso,rbox(0.13,0.14,0.03,0.02),stdMat(shadeOf(top,0.8),.85),-0.16,0.36,0.20);
    var backDisc=add(torso,new THREE.CircleGeometry(0.17,24),stdMat(0xffffff,.8),0,0.42,-0.205,0,Math.PI,0);
    backDisc.castShadow=false;
    var backInner=add(torso,new THREE.CircleGeometry(0.115,24),stdMat(0xff2e88,.7),0,0.42,-0.21,0,Math.PI,0);
    backInner.castShadow=false;
  }
  if(opt.sheriff){ /* bolsos, dragonas e gravata do uniforme */
    [-1,1].forEach(function(sd){
      add(torso,rbox(0.15,0.17,0.03,0.02),stdMat(shadeOf(top,0.8),.85),sd*0.16,0.42,0.20);
      add(torso,rbox(0.2,0.045,0.16,0.02),stdMat(0xd8a83e,.45,.6),sd*0.30,0.70,0);
    });
    add(torso,rbox(0.075,0.36,0.03,0.01),stdMat(0x7a1e2e,.7),0,0.50,0.215,0.05);
    var star=new THREE.Shape();
    for(var si=0;si<10;si++){
      var ang=si/10*Math.PI*2-Math.PI/2,rad=si%2?0.045:0.105;
      var px=Math.cos(ang)*rad,py=Math.sin(ang)*rad;
      if(si===0)star.moveTo(px,py);else star.lineTo(px,py);
    }
    star.closePath();
    var badgeMesh=add(torso,new THREE.ExtrudeGeometry(star,{depth:0.03,bevelEnabled:false}),
      stdMat(0xffd23e,.25,.9),-0.17,0.58,0.20);
    badgeMesh.castShadow=false;
  }
  if(opt.backpack){
    add(torso,rbox(0.4,0.52,0.22,0.09),stdMat(opt.backpack,.85),0,0.38,-0.30);
    add(torso,rbox(0.3,0.3,0.08,0.04),stdMat(shadeOf(opt.backpack,0.75),.85),0,0.30,-0.43);
    [-1,1].forEach(function(sd){
      add(torso,new THREE.TorusGeometry(0.17,0.032,8,18),stdMat(shadeOf(opt.backpack,0.7),.85),sd*0.20,0.52,-0.06,0.25,sd*0.5,0);
    });
  }
  var neck=new THREE.Group();neck.position.y=0.78;torso.add(neck);
  add(neck,new THREE.CylinderGeometry(0.078,0.098,0.24,12),skinMat,0,0.03,0); /* pescoco articulado */
  if(hero==='lucia')add(torso,new THREE.TorusGeometry(0.115,0.016,8,22),stdMat(0xffd23e,.28,.9),0,0.72,0.03,1.25);
  if(hero==='jason')add(torso,new THREE.TorusGeometry(0.12,0.014,8,22),stdMat(0xd8dde8,.25,.95),0,0.71,0.03,1.25);

  /* ---- cabeca / rosto ---- */
  var headG=new THREE.Group();headG.position.y=0.08;neck.add(headG);
  add(headG,new THREE.SphereGeometry(0.198,22,16),skinMat,0,0.14,0,0,0,0,0.92,1.08,0.98);
  add(headG,rbox(0.25,0.18,0.23,0.07),skinMat,0,0.015,0.025); /* mandibula */
  [-1,1].forEach(function(sd){
    add(headG,new THREE.SphereGeometry(0.09,12,10),skinMat,sd*0.11,0.07,0.10,0,0,0,1,0.85,0.8); /* bochecha */
    add(headG,new THREE.SphereGeometry(0.052,10,8),skinMat,sd*0.195,0.13,0,0,0,0,0.45,1,0.7); /* orelha */
  });
  add(headG,new THREE.ConeGeometry(0.036,0.10,10),skinDark,0,0.095,0.21,1.35); /* nariz */
  var lipMat=stdMat(opt.lips||(female?0xc25a6e:shadeOf(skin,0.7)),.5);
  add(headG,capGeo(0.021,0.055),lipMat,0,0.008,0.20,0,0,Math.PI/2,1,1,0.62); /* boca */
  if(female&&!opt.shades){
    var blushMat=new THREE.MeshBasicMaterial({color:0xff7a9e,transparent:true,opacity:0.32,depthWrite:false});
    [-1,1].forEach(function(sd){
      var bl=add(headG,new THREE.CircleGeometry(0.046,14),blushMat,sd*0.125,0.075,0.172,0,sd*0.55,0);
      bl.castShadow=false;
    });
  }
  if(!opt.shades){
    [-1,1].forEach(function(sd){
      add(headG,new THREE.SphereGeometry(0.037,12,10),stdMat(0xffffff,.32),sd*0.076,0.182,0.183,0,0,0,1,1.18,0.55);
      add(headG,new THREE.SphereGeometry(0.019,10,8),stdMat(opt.eye||0x3a2415,.25),sd*0.076,0.182,0.208,0,0,0,1,1.15,0.5);
      var hl=add(headG,new THREE.SphereGeometry(0.006,6,6),new THREE.MeshBasicMaterial({color:0xffffff}),sd*0.076+0.008,0.192,0.222);
      hl.castShadow=false;
      add(headG,rbox(0.095,0.02,0.022,0.008),hairMat,sd*0.078,0.252,0.19,0,sd*0.14,sd*-0.14); /* sobrancelha */
      if(female)add(headG,rbox(0.085,0.013,0.016,0.005),stdMat(0x1a1210,.6),sd*0.076,0.222,0.20,0,0,sd*0.1); /* cilios */
    });
  }else{
    var lensMat=new THREE.MeshPhysicalMaterial({color:0x101018,roughness:.07,metalness:.35,envMapIntensity:1.8});
    var frameMat=stdMat(hero==='lucia'?0xd8a83e:0x14141c,.35,.8);
    [-1,1].forEach(function(sd){
      add(headG,rbox(0.14,0.11,0.04,0.03),lensMat,sd*0.084,0.178,0.20,0,sd*0.1,0);
      add(headG,rbox(0.03,0.028,0.24,0.01),frameMat,sd*0.20,0.20,0.06);
    });
    add(headG,rbox(0.06,0.028,0.03,0.01),frameMat,0,0.20,0.205);
    add(headG,rbox(0.34,0.026,0.03,0.01),frameMat,0,0.238,0.20);
  }
  if(opt.glasses){
    [-1,1].forEach(function(sd){
      add(headG,new THREE.TorusGeometry(0.064,0.013,8,22),darkMat,sd*0.079,0.182,0.20);
      add(headG,rbox(0.025,0.025,0.22,0.008),darkMat,sd*0.20,0.20,0.06);
    });
    add(headG,rbox(0.05,0.02,0.02,0.008),darkMat,0,0.20,0.205);
  }
  if(hero==='lucia'){ /* argolas douradas */
    [-1,1].forEach(function(sd){
      add(headG,new THREE.TorusGeometry(0.047,0.013,8,20),stdMat(0xffd23e,.28,.9),sd*0.205,0.045,0,0,Math.PI/2,0);
    });
  }
  if(opt.mustache){ /* bigodao do xerife */
    var musMat=stdMat(opt.mustache,.9);
    [-1,1].forEach(function(sd){
      add(headG,capGeo(0.034,0.11),musMat,sd*0.088,0.018,0.20,0.15,0,sd*1.18);
      add(headG,capGeo(0.03,0.07),musMat,sd*0.165,-0.045,0.175,0.1,0,sd*0.35);
    });
  }
  /* cabelo por estilo */
  var style=opt.hairStyle||(opt.bun?'bun':(opt.cap?'cap':(female?'long':'short')));
  if(!opt.hat){
    var capTop=add(headG,new THREE.SphereGeometry(0.228,22,14,0,Math.PI*2,0,Math.PI*(style==='fade'?0.52:0.60)),
      hairMat,0,0.20,-0.028,0,0,0,0.97,1.06,1.02);
    if(style==='long'){
      add(headG,capGeo(0.165,0.60),hairMat,0,-0.20,-0.175,0.07,0,0,1.18,1,0.55); /* costas */
      [-1,1].forEach(function(sd){
        add(headG,capGeo(0.056,0.42),hairMat,sd*0.20,-0.10,0.055,0.06,0,sd*-0.09); /* mechas da frente */
      });
      add(headG,new THREE.SphereGeometry(0.20,18,12),hairMat,0.04,0.305,0.05,0.12,0,-0.20,1.03,0.52,0.92); /* franja varrida */
      if(opt.bun)add(headG,new THREE.SphereGeometry(0.115,14,10),hairMat,0,0.42,-0.13);
    }else if(style==='bun'){
      add(headG,new THREE.SphereGeometry(0.13,14,10),hairMat,0,0.38,-0.16);
      add(headG,capGeo(0.07,0.32),hairMat,0,0.20,-0.23,0.45);
    }else if(style==='ponytail'){
      add(headG,capGeo(0.075,0.5),hairMat,0,0.02,-0.25,0.32);
      add(headG,new THREE.TorusGeometry(0.07,0.025,8,16),stdMat(opt.stripe||0xff2e88,.7),0,0.30,-0.19,0.5);
    }else if(style==='curly'){
      for(var ci=0;ci<11;ci++){
        var ca=ci/11*Math.PI*2;
        add(headG,new THREE.SphereGeometry(rand(0.07,0.105),10,8),hairMat,
          Math.cos(ca)*0.145,0.30+Math.sin(ci*2.7)*0.05,Math.sin(ca)*0.145-0.02);
      }
      add(headG,new THREE.SphereGeometry(0.13,12,10),hairMat,0,0.40,-0.02);
    }else if(style==='fade'){
      [-1,1].forEach(function(sd){
        add(headG,rbox(0.035,0.17,0.08,0.015),hairMat,sd*0.188,0.10,0.09);
      });
      add(headG,rbox(0.3,0.05,0.05,0.02),hairMat,0,0.30,0.155,0.25); /* linha da frente */
    }
  }
  if(opt.cap){
    var capMat=stdMat(opt.cap,.78);
    add(headG,new THREE.SphereGeometry(0.235,20,12,0,Math.PI*2,0,Math.PI*0.46),capMat,0,0.225,-0.01,0,0,0,0.98,1,1.02);
    add(headG,new THREE.CylinderGeometry(0.20,0.20,0.032,18,1,false,0,Math.PI),capMat,0,0.30,0.17,0.06,0,0,1,1,1.55);
    add(headG,new THREE.SphereGeometry(0.04,10,8),stdMat(shadeOf(opt.cap,0.75),.8),0,0.44,-0.01);
    add(headG,new THREE.CylinderGeometry(0.055,0.055,0.02,14),stdMat(0xff2e88,.6),0,0.335,0.205,Math.PI/2-0.25);
  }
  if(opt.hat){ /* chapeu de xerife */
    var hatMat=stdMat(opt.hat,.85);
    add(headG,new THREE.CylinderGeometry(0.44,0.47,0.045,24),hatMat,0,0.315,0,-0.04,0,0,1,1,1.09);
    add(headG,new THREE.CylinderGeometry(0.205,0.26,0.28,20),hatMat,0,0.46,-0.01,-0.04);
    add(headG,new THREE.SphereGeometry(0.20,16,10),hatMat,0,0.585,-0.01,0,0,0,1,0.42,1);
    add(headG,new THREE.CylinderGeometry(0.265,0.27,0.08,20),stdMat(0x8a6a2a,.5,.5),0,0.365,-0.005);
  }

  /* ---- bracos com cotovelo ---- */
  function buildArm(sd){
    var arm=new THREE.Group();arm.position.set(sd*0.33,0.60,0);torso.add(arm);
    add(arm,new THREE.SphereGeometry(0.118,14,10),topMat,0,-0.03,0);
    var sleeveM=add(arm,taperGeo(0.112,0.088,0.24),topMat,0,-0.13,0); /* manga afunilando */
    var upperM=add(arm,taperGeo(0.086,0.066,0.24),skinMat,0,-0.31,0); /* biceps: volume responde ao esforco */
    var fore=new THREE.Group();fore.position.y=-0.42;fore.rotation.x=-0.16;arm.add(fore);
    add(fore,new THREE.SphereGeometry(0.066,10,8),skinMat,0,0,0); /* cotovelo */
    var foreM=add(fore,taperGeo(0.076,0.052,0.34),skinMat,0,-0.17,0); /* antebraco: grosso no cotovelo, fino no punho */
    var wrist=new THREE.Group();wrist.position.y=-0.36;fore.add(wrist); /* punho articulado */
    add(wrist,new THREE.SphereGeometry(0.082,12,10),skinMat,0,-0.05,0.01,0,0,0,0.82,1.18,0.92); /* mao */
    add(wrist,rbox(0.105,0.10,0.052,0.025),skinMat,0,-0.13,0.03);
    add(wrist,new THREE.SphereGeometry(0.032,8,8),skinMat,-sd*0.06,-0.07,0.055);
    if(hero==='jason'&&sd<0){
      add(fore,new THREE.TorusGeometry(0.085,0.026,8,18),darkMat,0,-0.31,0,Math.PI/2);
      add(fore,new THREE.CylinderGeometry(0.052,0.052,0.03,14),stdMat(0x9be7ff,.2,.7),0,-0.31,0.075,Math.PI/2);
    }
    if(hero==='lucia'&&sd>0)add(fore,new THREE.TorusGeometry(0.082,0.018,8,18),stdMat(0xffd23e,.3,.9),0,-0.33,0,Math.PI/2);
    return{arm:arm,fore:fore,wrist:wrist,upperM:upperM,foreM:foreM,sleeveM:sleeveM};
  }
  var armL=buildArm(-1),armR=buildArm(1);

  /* ---- pernas com joelho ---- */
  function buildLeg(sd){
    var leg=new THREE.Group();leg.position.set(sd*0.145,-0.08,0);hips.add(leg);
    var legMat=(opt.dress||opt.shorts)?skinMat:bottomMat;
    add(leg,taperGeo(0.132,0.098,0.46),opt.shorts?bottomMat:legMat,0,-0.22,0); /* coxa afunilando pro joelho */
    if(opt.shorts)add(leg,new THREE.CylinderGeometry(0.145,0.15,0.16,14),bottomMat,0,-0.34,0);
    var shin=new THREE.Group();shin.position.y=-0.47;leg.add(shin);
    add(shin,new THREE.SphereGeometry(0.092,12,10),legMat,0,0,0.01); /* joelho */
    add(shin,taperGeo(0.102,0.058,0.40),legMat,0,-0.20,0); /* panturrilha -> tornozelo fino */
    var shoe=new THREE.Group();shoe.position.set(0,-0.40,0);shin.add(shoe);
    var shoeMat=stdMat(opt.shoes||0xffffff,.55);
    add(shoe,rbox(0.175,0.07,0.37,0.03),stdMat(0xf4f4f8,.6),0,0,0.055); /* sola */
    add(shoe,rbox(0.16,0.115,0.33,0.05),shoeMat,0,0.075,0.04);
    add(shoe,new THREE.SphereGeometry(0.085,12,10),shoeMat,0,0.055,0.20,0,0,0,0.95,0.75,1); /* biqueira */
    add(shoe,rbox(0.165,0.05,0.06,0.02),stdMat(opt.stripe||shadeOf(opt.shoes||0xffffff,0.7),.6),0,0.045,-0.115);
    return{leg:leg,shin:shin,ankle:shoe};
  }
  var legL=buildLeg(-1),legR=buildLeg(1);

  g.userData={hips:hips,spine:spine,torso:torso,neck:neck,head:headG,armL:armL.arm,armR:armR.arm,
    foreL:armL.fore,foreR:armR.fore,wristL:armL.wrist,wristR:armR.wrist,
    legL:legL.leg,legR:legR.leg,shinL:legL.shin,shinR:legR.shin,
    ankleL:legL.ankle,ankleR:legR.ankle,upperML:armL.upperM,upperMR:armR.upperM,foreML:armL.foreM,foreMR:armR.foreM,sleeveML:armL.sleeveM,sleeveMR:armR.sleeveM,blob:blob,phase:rand(0,6)};
  return g;
}
/* ---- animação do soco (pedido do diretor) ----
   Antes era pose instantânea apagada no frame seguinte pelo andar.
   Agora é movimento de verdade dentro do animatePerson: guarda, recuo
   com giro de tronco, extensão rápida do braço com o corpo atrás e
   volta pra guarda. Vale pro jogador, pro sócio e pro pedestre brigão. */
function startPunch(mesh,side){
  if(!mesh||!mesh.userData)return;
  if(typeof sfx==='function'&&typeof P!=='undefined'&&P.started)sfx('punch');
  mesh.userData.punchT=0;
  mesh.userData.punchSide=side<0?-1:1;
  /* Angulos medidos por pose (31/12) mantidos como referencia de
     pose, mas TEMPOS adaptados pra leitura: o diretor testou o
     tempo real cru (extensao 0,08-0,10s) e reprovou - MUITO RAPIDO
     e linear. Video real tem borrao e peso que o boneco nao tem;
     no jogo a extensao precisa ser lida: total 0,85s, preparacao
     ~0,22s, extensao ~0,22s com ease-in, freeze de impacto ~0,05s
     e recuperacao ~0,36s desacelerando. */
  mesh.userData.punchDur=0.85;
}
function punchSmooth(a,b,v){var t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);}
function punchPhase(t,a,b){return clamp((t-a)/(b-a),0,1);}
function punchEaseIn(t,a,b){var v=punchPhase(t,a,b);return v*v*v;} /* contido, explode no fim */
function punchEaseOut(t,a,b){var v=punchPhase(t,a,b);return 1-Math.pow(1-v,3);} /* sai rapido, pousa devagar */
function applyPunchPose(p,dt){
  var u=p.userData;
  if(u.punchT===undefined||u.punchT>=1)return;
  u.punchT=Math.min(1,u.punchT+(dt||0.016)/(u.punchDur||0.85));
  var t=u.punchT,side=u.punchSide||1;
  /* LEITURA, nao cronometro (veredito 31/12: rapido e linear).
     Cada articulacao tem fase propria: quadril lidera, tronco
     segue, ombro depois, cotovelo por ultimo; cabeca e outra mao
     atrasam (follow-through). Extensao com ease-in forte, freeze
     de impacto ~0,05s com overshoot, volta desacelerando longa. */
  var wind=punchSmooth(0,0.26,t);                    /* antecipacao ~0,22s */
  var recover=punchEaseOut(t,0.58,1);                /* volta ~0,36s */
  var hold=punchSmooth(0,0.09,t)*(1-recover);        /* entra sem snap */
  /* golpes por articulacao, desencontrados de proposito */
  var sHip=punchEaseIn(t,0.24,0.47);
  var sTorso=punchEaseIn(t,0.28,0.50);
  var sArm=punchEaseIn(t,0.31,0.52);
  var sFore=punchEaseIn(t,0.35,0.54);
  var sLate=punchEaseIn(t,0.38,0.58);                /* cabeca/contrapeso */
  var impact=punchSmooth(0.50,0.55,t)*(1-punchSmooth(0.58,0.72,t)); /* freeze */
  var over=Math.sin(punchPhase(t,0.52,0.66)*Math.PI)*0.10;           /* overshoot */
  var arc=Math.sin(punchPhase(t,0.31,0.58)*Math.PI);                /* arco do punho */
  u._muscle=Math.max(u._muscle||0,0.30+0.45*sArm+0.25*impact); /* tensao no impacto */
  var arm=side>0?u.armR:u.armL,fore=side>0?u.foreR:u.foreL;
  var wrist=side>0?u.wristR:u.wristL;
  var arm2=side>0?u.armL:u.armR,fore2=side>0?u.foreL:u.foreR;
  /* Braco do soco: guarda medida (~112 graus) -> recua -> arco de
     verdade (sobe e abre no meio, fecha no impacto), nao reta. */
  var ax=lerp(-0.38,0.45,wind);ax=lerp(ax,-1.35-over,sArm);
  arm.rotation.x=lerp(arm.rotation.x,ax-0.22*arc*(1-sFore),hold);
  arm.rotation.z=lerp(arm.rotation.z,side*(0.28*wind-0.30*sArm+0.38*arc),hold);
  var fx=lerp(-1.25,-1.65,wind);fx=lerp(fx,-0.45-over*0.6,sFore);
  if(fore)fore.rotation.x=lerp(fore.rotation.x,fx,hold);
  if(fore)fore.rotation.z=lerp(fore.rotation.z||0,side*0.30*arc,hold);
  /* punho firme no impacto, solto e atrasado na volta */
  if(wrist)wrist.rotation.x=lerp(wrist.rotation.x||0,-0.35*arc+0.30*recover*(1-impact),hold);
  /* Outra mao: contrapeso quase reto (medido 160-180 graus),
     chegando atrasada e voltando depois do braco do soco. */
  var ax2=lerp(-0.42,-0.18,wind);ax2=lerp(ax2,0.75,sLate);
  arm2.rotation.x=lerp(arm2.rotation.x,ax2,hold*(1-0.35*recover));
  arm2.rotation.z=lerp(arm2.rotation.z,-side*(0.10+0.28*sLate),hold);
  if(fore2)fore2.rotation.x=lerp(fore2.rotation.x,-1.20+0.90*sLate,hold);
  /* Quadril lidera, tronco gira mais (medido), cabeca compensa
     atrasada olhando o alvo. */
  var hipYaw=side*(0.22*wind-0.38*sHip);
  var yaw=side*(0.50*wind-0.92*sTorso-over*0.4);
  if(u.hips.rotation)u.hips.rotation.y=lerp(u.hips.rotation.y||0,hipYaw,hold);
  if(u.spine)u.spine.rotation.y=lerp(u.spine.rotation.y||0,side*(0.18*wind-0.34*punchEaseIn(t,0.26,0.49)),hold);
  u.torso.rotation.y=lerp(u.torso.rotation.y,yaw,hold);
  u.torso.rotation.x=lerp(u.torso.rotation.x,-0.10*wind+0.28*sTorso+0.06*impact,hold);
  u.torso.rotation.z=lerp(u.torso.rotation.z||0,side*(0.08*wind-0.14*sTorso),hold);
  u.head.rotation.y=lerp(u.head.rotation.y,-yaw*0.62+side*0.10*Math.sin(punchPhase(t,0.58,1)*Math.PI),hold);
  u.head.rotation.x=lerp(u.head.rotation.x,0.10+0.08*sLate,hold);
  /* Peso: desce na preparacao, transfere pra frente no golpe,
     assenta na recuperacao. */
  var baseY=(u.baseHipY===undefined?u.hips.position.y:u.baseHipY);
  u.hips.position.y=lerp(u.hips.position.y,baseY-0.070*wind+0.025*sHip-0.015*recover,hold);
  u.hips.position.z=lerp(u.hips.position.z||0,(-0.06*wind+0.18*sHip),hold);
  var legF=side>0?u.legL:u.legR,legB=side>0?u.legR:u.legL;
  var shinF=side>0?u.shinL:u.shinR,shinB=side>0?u.shinR:u.shinL;
  /* joelhos medidos quase retos (171-173 graus): base firme,
     joelho da frente dobra um pouco so no impacto. */
  legF.rotation.x=lerp(legF.rotation.x,-0.28-0.10*impact,hold);
  legB.rotation.x=lerp(legB.rotation.x,0.32,hold);
  if(shinF)shinF.rotation.x=lerp(shinF.rotation.x,0.18+0.12*impact,hold);
  if(shinB)shinB.rotation.x=lerp(shinB.rotation.x,0.10,hold);
  if(u.punchT>=1){u.hips.position.z=0;if(u.hips.rotation)u.hips.rotation.y=0;}
}
/* ============================================================
   ANIMACAO DE PESSOA (30/12/2026, ordem do diretor)
   "Nao e uma curva unica; estuda como o braco se move" +
   "parece uma parede que anda" + "muito neutras, sem contexto".
   Pesquisa (biomecanica + principios de animacao):
   - Braco balanca em oposicao a perna do MESMO lado e a amplitude
     cresce com a velocidade (Kim et al. 2025; Graham & Nantel 2023:
     ombro, cotovelo E punho mudam, nao so o ombro).
   - Cotovelo nao e pendulo rigido: ROM de flexao ~29,7 graus no
     andar (Clin Shoulder Elbow 2023); flexiona mais no avanco e
     estende no recuo. Correndo, cotovelo ~90 graus (85-110 na
     pratica, abre no recuo, fecha no avanco), braco mais fechado.
   - Torax contra-gira em relacao as pernas em todas as velocidades
     (fase relativa 157-178 graus; Bruijn et al.); quadril entra em
     fase com a perna ao acelerar: quadril e torax DESENCONTRADOS,
     sequencia quadril -> lombar -> torax. Cabeca compensada e
     estavel, com micro-movimento (poucos graus).
   - Animacao: follow-through/overlap (antebraco continua quando o
     braco ja voltou), antecipacao, easing por articulacao, arcos;
     contra-rotacao quadril/ombro ~5-15 graus no andar, mais correndo.
   Cada articulacao tem curva, fase e easing PROPRIOS abaixo.
   ============================================================ */
function gaitShape(x,power,harm){
  /* seno moldado: demora nos extremos (apoio) e passa rapido pelo
     meio, com harmonico que quebra a simetria ida/volta */
  var s=Math.sin(x);
  var shaped=(s<0?-1:1)*Math.pow(Math.abs(s),power);
  return shaped+harm*Math.sin(2*x);
}
function gaitPose(phase,speed,time,seed){
  var run=clamp((speed-3.1)/2.9,0,1);run=run*run*(3-2*run);
  var amp=clamp(speed/2.1,0,1);amp=Math.pow(amp,0.62); /* NPC anda 1,1-1,9: amplitude tem que LER no celular ja no andar dele */
  var p=phase;
  /* pernas: curva propria, joelho dobra na passagem (swing) */
  var legAmp=lerp(0.62,0.95,run)*amp;
  var legL=gaitShape(p,0.82,0.10)*legAmp;
  var legR=gaitShape(p+Math.PI,0.82,0.10)*legAmp;
  var kneeAmp=lerp(0.88,1.35,run)*amp;
  var kneeL=0.06+Math.pow(Math.max(0,-Math.cos(p-0.35)),1.35)*kneeAmp;
  var kneeR=0.06+Math.pow(Math.max(0,Math.cos(p-0.35)),1.35)*kneeAmp;
  /* ombros: oposicao a perna do mesmo lado, atraso proprio (follow-through) */
  var armAmp=lerp(0.50,0.80,run)*amp; /* balanco de braco legivel na tela pequena */
  var armL=-gaitShape(p-0.38,0.9,0.16)*armAmp;   /* negativo = braco a frente */
  var armR=gaitShape(p-0.38,0.9,0.16)*armAmp;
  /* cotovelos: flexiona no avanco, estende no recuo; correndo fecha ~90 graus.
     Fase atrasada em relacao ao ombro: antebraco chega depois (overlap). */
  var elbBase=lerp(0.46,1.42,run);              /* rad de flexao media */
  var elbAmp=lerp(0.34,0.34,run)*amp;
  var foreL=-(elbBase+Math.max(0,Math.sin(p-0.85))*elbAmp-Math.max(0,-Math.sin(p-0.85))*elbAmp*0.55);
  var foreR=-(elbBase+Math.max(0,-Math.sin(p-0.85))*elbAmp-Math.max(0,Math.sin(p-0.85))*elbAmp*0.55);
  /* quadril: gira com a perna, balanca lateral e vertical desencontrado */
  var pelvisYaw=-gaitShape(p-0.18,0.9,0.06)*lerp(0.13,0.18,run)*amp;
  var pelvisRoll=Math.sin(p+0.55)*lerp(0.085,0.12,run)*amp;
  var pelvisX=Math.sin(p-0.30)*lerp(0.035,0.05,run)*amp;
  var bounce=(0.5-0.5*Math.cos(2*p-0.7));
  var pelvisY=-0.02*amp+Math.pow(bounce,1.25)*lerp(0.065,0.11,run)*amp;
  /* tronco: contra-rotacao ao quadril, fase mais atrasada (sequencia
     quadril->torax), inclinacao que respira com a passada */
  var torsoYaw=gaitShape(p-0.62,0.92,0.08)*lerp(0.22,0.32,run)*amp;
  var torsoRoll=-Math.sin(p-0.15)*lerp(0.11,0.15,run)*amp;
  var torsoPitch=lerp(0.035,0.20,run)*amp+Math.sin(2*p-1.1)*lerp(0.018,0.04,run)*amp;
  var torsoX=-Math.sin(p+0.25)*lerp(0.02,0.032,run)*amp;
  /* cabeca: estavel, compensa tronco/quadril, micro-movimento proprio */
  var headYaw=-(pelvisYaw+torsoYaw)*0.72+Math.sin(time*0.7+seed)*0.03*(1-amp);
  var headPitch=Math.sin(2*p-1.7)*0.035*amp-torsoPitch*0.35;
  var headRoll=-(pelvisRoll+torsoRoll)*0.65;
  /* ombro sobe/projeta quando o braco avanca (cintura escapular) */
  var girdleL=Math.max(0,-armL)/Math.max(0.01,armAmp);
  var girdleR=Math.max(0,-armR)/Math.max(0.01,armAmp);
  /* tornozelo: pe plano no apoio, empurra com a ponta na saida (toe-off
     ~20 graus de flexao plantar), dorsiflexiona no balanco pra nao arrastar.
     Antes o pe era soldado na canela: metade da dureza vinha dai. */
  function ankleOf(pp,leg,knee){
    var push=Math.pow(Math.max(0,Math.sin(pp-0.55)),2.2)*lerp(0.42,0.62,run);
    var flat=-(leg+knee)*0.52;
    return clamp(flat+push*amp,-0.30,0.68);
  }
  var ankleL=ankleOf(p,legL,kneeL),ankleR=ankleOf(p+Math.PI,legR,kneeR);
  /* punho: mao atrasa atras do antebraco (follow-through), solta no andar,
     firme e fechada correndo */
  var wristAmp=lerp(0.30,0.16,run)*amp;
  var wristL=0.14+Math.sin(p-1.55)*wristAmp;
  var wristR=0.14-Math.sin(p-1.55)*wristAmp;
  return{run:run,amp:amp,legL:legL,legR:legR,kneeL:kneeL,kneeR:kneeR,
    ankleL:ankleL,ankleR:ankleR,wristL:wristL,wristR:wristR,
    armL:armL,armR:armR,foreL:foreL,foreR:foreR,
    pelvisYaw:pelvisYaw,pelvisRoll:pelvisRoll,pelvisX:pelvisX,pelvisY:pelvisY,
    torsoYaw:torsoYaw,torsoRoll:torsoRoll,torsoPitch:torsoPitch,torsoX:torsoX,
    headYaw:headYaw,headPitch:headPitch,headRoll:headRoll,
    girdleL:girdleL,girdleR:girdleR};
}
function animatePerson(p,speed,dt,time){
  var u=p.userData;
  if(u.blob)u.blob.visible=true;
  dt=Math.min(dt||0.016,0.05);
  /* intencao: aceleracao e giro derivados do proprio movimento.
     Arrancar = corpo inclina pra frente ANTES da velocidade subir;
     parar = overshoot e assentamento; virar = tronco/cabeca lideram
     e o corpo banca pro lado de dentro. Nada neutro. */
  var prevSpeed=u._prevSpeed===undefined?speed:u._prevSpeed;
  var accel=clamp((speed-prevSpeed)/Math.max(dt,0.001),-14,14);
  u._prevSpeed=speed;
  u._accelSm=lerp(u._accelSm||0,accel,1-Math.pow(0.001,dt));
  var heading=p.rotation.y;
  var dHead=u._prevHeading===undefined?0:heading-u._prevHeading;
  while(dHead>Math.PI)dHead-=Math.PI*2;
  while(dHead<-Math.PI)dHead+=Math.PI*2;
  u._prevHeading=heading;
  var turnRate=clamp(dHead/Math.max(dt,0.001),-6,6);
  u._turnSm=lerp(u._turnSm||0,turnRate,1-Math.pow(0.002,dt));
  /* mola do tronco: peso que passa do ponto e volta (overshoot) */
  var leanTarget=clamp(u._accelSm*0.028,-0.16,0.20);
  u._leanVel=((u._leanVel||0)+(leanTarget-(u._lean||0))*38*dt)*Math.pow(0.0015,dt);
  u._lean=(u._lean||0)+u._leanVel*dt;
  var bank=clamp(u._turnSm*clamp(speed/4,0,1)*0.10,-0.22,0.22);
  /* fase da passada: frequencia sobe com a velocidade, com alivio
     no apoio (nao e metronomo) */
  /* velocidade da ANIMACAO suavizada: andar->parar->socar nao troca de
     pose num frame; a amplitude desce em ~0,35s com a fase desacelerando */
  u._animSpeed=lerp(u._animSpeed===undefined?speed:u._animSpeed,speed,1-Math.pow(0.004,dt));
  var aSpeed=u._animSpeed;
  var ampNow=clamp(aSpeed/2.1,0,1);
  u.phase+=dt*(1.7+aSpeed*1.95)*(1+0.16*Math.cos(u.phase*2)*ampNow);
  var pose=gaitPose(u.phase,aSpeed,time,u.phase);
  /* junta nao teleporta: cada angulo persegue o alvo com atraso proprio
     (braco mais solto, perna mais firme) — fim do boneco de madeira */
  function soft(obj,axis,target,rate){
    if(!obj)return;
    obj.rotation[axis]=lerp(obj.rotation[axis],target,1-Math.pow(rate,dt));
  }
  var idle=1-pose.amp;
  /* espera viva: respiracao, troca de peso, olhar que vagueia.
     Parado nao e estatua nem parede. */
  var breath=Math.sin(time*1.55+u.phase);
  var weightShift=Math.sin(time*0.42+u.phase*1.7);
  var lookYaw=Math.sin(time*0.31+u.phase*2.3)*0.22+Math.sin(time*0.83+u.phase)*0.05;
  /* pernas e joelhos: parado NUNCA reto e paralelo — peso numa perna,
     joelho da outra mole, pes levemente pra fora (assimetria por seed) */
  var pref=(Math.sin(u.phase*3.1)>0)?1:-1;
  soft(u.legL,'x',pose.legL+idle*(weightShift*0.05+(pref>0?-0.06:0.10)),0.0001);
  soft(u.legR,'x',pose.legR+idle*(-weightShift*0.05+(pref>0?0.10:-0.06)),0.0001);
  soft(u.legL,'z',idle*0.055+pose.amp*0.02,0.001);
  soft(u.legR,'z',-idle*0.055-pose.amp*0.02,0.001);
  soft(u.shinL,'x',pose.kneeL+idle*(pref>0?0.05:0.17),0.0001);
  soft(u.shinR,'x',pose.kneeR+idle*(pref>0?0.17:0.05),0.0001);
  soft(u.ankleL,'x',pose.ankleL*pose.amp+idle*0.03,0.00005);
  soft(u.ankleR,'x',pose.ankleR*pose.amp+idle*0.03,0.00005);
  if(u.ankleL)u.ankleL.rotation.y=idle*0.14;
  if(u.ankleR)u.ankleR.rotation.y=-idle*0.14;
  /* quadril: gira, rola, desloca — a base nao e bloco */
  u.hips.rotation.y=pose.pelvisYaw+idle*weightShift*0.05;
  u.hips.rotation.z=pose.pelvisRoll+idle*weightShift*0.045+bank*0.45;
  u.hips.rotation.x=pose.torsoPitch*0.25+u._lean*0.4;
  u.hips.position.x=pose.pelvisX+idle*weightShift*0.035;
  u.hips.position.y=0.98+pose.pelvisY+idle*(breath*0.006-Math.abs(weightShift)*0.012);
  u.hips.position.z=0;
  /* tronco: contra-gira desencontrado do quadril, respira, lidera a curva */
  u.torso.position.x=pose.torsoX-idle*weightShift*0.015;
  u.torso.position.y=0.12+breath*0.008*idle+pose.pelvisY*0.35;
  u.torso.rotation.y=pose.torsoYaw+clamp(u._turnSm*0.10,-0.3,0.3)*clamp(speed/3,0,1)+idle*lookYaw*0.25;
  u.torso.rotation.z=pose.torsoRoll+bank+idle*-weightShift*0.035;
  u.torso.rotation.x=pose.torsoPitch+u._lean+breath*0.016*idle;
  /* coluna lombar gira atrasada entre quadril e torax; pescoco compensa
     com atraso proprio — tronco nao e mais uma peca so */
  if(u.spine){
    u.spine.rotation.y=pose.torsoYaw*-0.38*pose.amp+idle*lookYaw*0.10;
    u.spine.rotation.x=pose.torsoPitch*0.35+u._lean*0.3;
    u.spine.rotation.z=pose.torsoRoll*-0.4;
  }
  if(u.neck){
    u.neck.rotation.y=pose.headYaw*0.45+idle*lookYaw*0.35;
    u.neck.rotation.x=pose.headPitch*0.4;
    u.neck.rotation.z=pose.headRoll*0.45;
  }
  /* musculo/tensao: volume de braco/ombro/peito responde ao esforco
     (correr, acelerar, soco, impacto) — sutil, sem caricatura */
  u._muscle=Math.max(0,(u._muscle||0)-dt*2.6);
  var effort=clamp(pose.run*0.55+Math.abs(u._accelSm||0)*0.045+u._muscle,0,1);
  var bulge=1+effort*0.11;
  [u.upperML,u.upperMR,u.sleeveML,u.sleeveMR].forEach(function(m){if(m)m.scale.set(bulge,1,bulge);});
  var fbulge=1+effort*0.08;
  [u.foreML,u.foreMR].forEach(function(m){if(m)m.scale.set(fbulge,1,fbulge);});
  var chest=1+breath*0.022*idle+effort*0.035;
  var squash=1-pose.amp*Math.max(0,Math.cos(u.phase*2-0.7))*0.018-effort*0.008;
  u.torso.scale.set(chest,squash,chest);
  /* bracos: ombro com cintura escapular, cotovelo com atraso proprio */
  soft(u.armL,'x',pose.armL+idle*(breath*0.05+weightShift*0.06+(pref>0?0.07:-0.03)),0.002);
  soft(u.armR,'x',pose.armR+idle*(breath*0.05-weightShift*0.06+(pref>0?-0.03:0.07)),0.002);
  u.armL.rotation.z=0.14+pose.girdleL*0.07*pose.amp+Math.sin(time*1.7+u.phase)*0.02+effort*0.05;
  u.armR.rotation.z=-0.14-pose.girdleR*0.07*pose.amp-Math.sin(time*1.7+u.phase)*0.02-effort*0.05;
  u.armL.rotation.y=-pose.girdleL*0.14*pose.amp;
  u.armR.rotation.y=pose.girdleR*0.14*pose.amp;
  u.armL.position.set(-0.33,0.60+pose.girdleL*0.03*pose.amp+breath*0.008*idle,pose.girdleL*0.05*pose.amp);
  u.armR.position.set(0.33,0.60+pose.girdleR*0.03*pose.amp+breath*0.008*idle,pose.girdleR*0.05*pose.amp);
  soft(u.foreL,'x',pose.foreL+idle*(breath*0.07-0.06+(pref>0?-0.10:0.02)),0.004);
  soft(u.foreR,'x',pose.foreR+idle*(breath*0.07-0.06+(pref>0?0.02:-0.10)),0.004);
  soft(u.wristL,'x',pose.wristL+idle*(0.16+breath*0.05),0.01);
  soft(u.wristR,'x',pose.wristR+idle*(0.16-breath*0.05),0.01);
  /* cabeca: estavel andando, viva parado, lidera a virada */
  u.head.rotation.set(pose.headPitch+idle*(breath*0.02+Math.sin(time*0.53+u.phase)*0.04),
    pose.headYaw+idle*lookYaw+clamp(u._turnSm*0.16,-0.45,0.45)*clamp(speed/3,0,1),
    pose.headRoll+idle*Math.sin(time*0.47+u.phase)*0.03);
  applyPunchPose(p,dt); /* soco por cima do andar, sem ser apagado */
  applyHitReaction(p,dt); /* reacao corporal a impacto, se houver */
}
/* PULO com fases (reclamacao 30/12: era pose fixa instantanea).
   crouch 0..1 antecipacao (agacha, bracos atras), vy>0 subida (estica,
   bracos sobem com atraso), apice recolhe, queda prepara as pernas,
   land 0..1 absorcao do pouso (joelho/quadril cedem e voltam). */
function applyJumpPose(p,crouch,vy,airY,land){
  var u=p.userData;if(!u||!u.legL)return;
  crouch=clamp(crouch||0,0,1);land=clamp(land||0,0,1);
  var rise=clamp((vy||0)/6.4,0,1),fall=clamp(-(vy||0)/7,0,1);
  var apex=(airY>0.25&&Math.abs(vy||0)<1.6)?1:0;
  var absorb=Math.sin(land*Math.PI);
  u.hips.position.y-=crouch*0.20+absorb*0.17;
  u.torso.rotation.x+=crouch*0.34-rise*0.10+fall*0.14+absorb*0.30;
  if(u.spine)u.spine.rotation.x+=crouch*0.16+absorb*0.14;
  u.head.rotation.x+=-crouch*0.18+rise*0.08+absorb*0.10;
  var legSwing=airY>0.02?1:0;
  u.legL.rotation.x=lerp(u.legL.rotation.x,-0.55*crouch+(0.42*rise-0.30*fall-0.55*absorb),Math.max(crouch,legSwing,absorb));
  u.legR.rotation.x=lerp(u.legR.rotation.x,-0.55*crouch+(-0.28*rise+0.38*fall-0.55*absorb),Math.max(crouch,legSwing,absorb));
  if(u.shinL)u.shinL.rotation.x=lerp(u.shinL.rotation.x,0.85*crouch+0.55*rise+0.25*fall+0.95*absorb,Math.max(crouch,legSwing,absorb));
  if(u.shinR)u.shinR.rotation.x=lerp(u.shinR.rotation.x,0.85*crouch+0.95*rise+0.45*fall+0.95*absorb,Math.max(crouch,legSwing,absorb));
  if(u.ankleL)u.ankleL.rotation.x=0.55*rise-0.18*fall-0.25*absorb;
  if(u.ankleR)u.ankleR.rotation.x=0.55*rise-0.18*fall-0.25*absorb;
  var armK=Math.max(crouch,legSwing,absorb);
  u.armL.rotation.x=lerp(u.armL.rotation.x,0.75*crouch-2.55*rise-1.15*apex-0.55*fall-0.35*absorb,armK);
  u.armR.rotation.x=lerp(u.armR.rotation.x,0.75*crouch-2.35*rise-1.35*apex-0.75*fall-0.35*absorb,armK);
  u.armL.rotation.z+=crouch*0.25+rise*0.30+fall*0.45;
  u.armR.rotation.z-=crouch*0.25+rise*0.30+fall*0.45;
  if(u.foreL)u.foreL.rotation.x=lerp(u.foreL.rotation.x,-0.25*crouch-0.35*rise-0.85*fall-0.55*absorb,armK);
  if(u.foreR)u.foreR.rotation.x=lerp(u.foreR.rotation.x,-0.25*crouch-0.55*rise-0.65*fall-0.55*absorb,armK);
  if(u.wristL)u.wristL.rotation.x=0.30*rise-0.20*fall;
  if(u.wristR)u.wristR.rotation.x=0.30*rise-0.20*fall;
  u._muscle=Math.max(u._muscle||0,crouch*0.8+absorb*0.9);
  var stretch=1+rise*0.045-absorb*0.05-crouch*0.03;
  u.torso.scale.y*=stretch;
}
/* reacao a soco/colisao: recuo com antecipacao do tronco/cabeca,
   bracos sobem de guarda, depois recuperacao com overshoot.
   Quem chama: npcHit/pedKnock (queda continua dos sistemas deles). */
function startHitReaction(mesh,power,side){
  if(!mesh||!mesh.userData||!mesh.userData.torso)return;
  mesh.userData.hitT=0;
  mesh.userData.hitPower=clamp((power||5)/6,0.35,1.2);
  mesh.userData.hitSide=side<0?-1:1;
}
function applyHitReaction(p,dt){
  var u=p.userData;
  if(u.hitT===undefined||u.hitT>=1)return;
  u.hitT=Math.min(1,u.hitT+(dt||0.016)/0.62);u._muscle=Math.max(u._muscle||0,0.7);
  var t=u.hitT,pw=u.hitPower||0.7,sd=u.hitSide||1;
  var recoil=Math.sin(Math.min(1,t/0.30)*Math.PI*0.5)*(1-punchSmooth(0.30,0.85,t));
  var recover=Math.sin(punchSmooth(0.45,1,t)*Math.PI)*0.35;
  var k=(recoil-recover*0.4)*pw;
  u.torso.rotation.x-=0.34*k;            /* tronco joga pra tras */
  u.torso.rotation.y+=sd*0.30*k;         /* gira com o impacto */
  u.torso.rotation.z+=sd*0.16*k;
  u.head.rotation.x-=0.30*k;             /* cabeca chicoteia e volta */
  u.head.rotation.y+=sd*0.34*k;
  u.hips.position.y-=0.05*Math.abs(k);   /* joelhos cedem */
  u.hips.rotation.z+=sd*0.10*k;
  if(u.armL){u.armL.rotation.x-=0.85*k;u.armL.rotation.z+=0.35*k;}
  if(u.armR){u.armR.rotation.x-=0.85*k;u.armR.rotation.z-=0.35*k;}
  if(u.foreL)u.foreL.rotation.x-=0.9*k;  /* guarda sobe */
  if(u.foreR)u.foreR.rotation.x-=0.9*k;
}
/* nado normal (correção do "farmando aura"): corpo horizontal de bruços na
   superfície, braçada de crawl alternando, pernada batendo, cabeça fora
   d'água olhando pra frente. Parado na água: boia remando com os braços. */
function animateSwim(p,speed,dt,time){
  var u=p.userData;
  if(u.blob)u.blob.visible=false;
  u.torso.scale.set(1,1,1);u.torso.position.set(0,0.12,0);
  u.hips.position.x=0;u.hips.rotation.set(0,0,0);
  u.armL.position.set(-0.33,0.60,0);u.armR.position.set(0.33,0.60,0);
  if(u.ankleL)u.ankleL.rotation.set(0.55,0,0);if(u.ankleR)u.ankleR.rotation.set(0.55,0,0); /* pe de nadador */
  if(u.wristL)u.wristL.rotation.set(0.1,0,0);if(u.wristR)u.wristR.rotation.set(0.1,0,0);
  if(u.spine)u.spine.rotation.set(0,0,0);if(u.neck)u.neck.rotation.set(0,0,0);
  if(u.swimPhase===undefined)u.swimPhase=rand(0,6);
  var effort=clamp(speed/2.4,0,1);
  u.swimPhase+=dt*(2.4+speed*2.1);
  var ph=u.swimPhase;
  if(effort>0.18){
    u.armL.rotation.set(ph,0,0.28);
    u.armR.rotation.set(ph+Math.PI,0,-0.28);
  }else{
    u.armL.rotation.set(-0.85+Math.sin(time*2.6+u.phase)*0.55,0,0.75);
    u.armR.rotation.set(-0.85+Math.sin(time*2.6+u.phase+Math.PI)*0.55,0,-0.75);
  }
  if(u.foreL)u.foreL.rotation.x=-0.35-Math.max(0,Math.sin(ph))*0.5*effort;
  if(u.foreR)u.foreR.rotation.x=-0.35-Math.max(0,Math.sin(ph+Math.PI))*0.5*effort;
  var kick=Math.sin(ph*2)*0.42*Math.max(effort,0.25);
  u.legL.rotation.x=kick;u.legR.rotation.x=-kick;
  if(u.shinL)u.shinL.rotation.x=0.25+Math.max(0,Math.sin(ph*2))*0.45;
  if(u.shinR)u.shinR.rotation.x=0.25+Math.max(0,-Math.sin(ph*2))*0.45;
  u.torso.rotation.set(0.05,0,Math.sin(ph)*0.17*effort);
  u.head.rotation.set(-0.58,Math.sin(ph)*0.24*effort,0);
  u.hips.position.y=0.98+Math.sin(time*2.2+u.phase)*0.035;
}
/* inclinação do corpo na água: parado boia mais em pé, nadando deita */
function swimPitch(speed){return lerp(0.52,1.30,clamp(speed/2.4,0,1));}
