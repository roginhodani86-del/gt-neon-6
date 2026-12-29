/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 22
   Rodada do diretor de 2026-12-24 (itens 11–15 da lista):
     ITEM 11 — pássaro (pombo na praça + rolinha voando)
     ITEM 12 — gato e cachorro passeando pela cidade
     ITEM 13 — guarda-chuva (abre na chuva, fecha quando para)
     ITEM 14 — pedestre conversando e no celular
     ITEM 15 — vitrine e letreiro de loja de verdade
   Carregado pelo index.html depois do 21 (escopo global).
   Só vida perto do player: contagem pelo detector de hardware,
   opção no ESC > Experimentais (Vida urbana no máximo).
   Sons REAIS baixados (Wikimedia Commons, origens no README):
   dog.mp3 (latido), cat.mp3 (miado), dove.mp3 (arrulho suave —
   NADA de grito de gaivota, proibido pelo diretor).
   Referências: boids de Reynolds (separação/alinhamento/coesão
   leves) + critters ambiente com ponto de pouso, susto em onda
   e retorno depois de um tempo (h2s2studio.com/guides).
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
/* guarda-chuva: abre com chuva de verdade, fecha só quando seca
   de vez (histerese: não fica abrindo/fechando no chuvisco) */
function urbanUmbrellaTarget(rainIntensity,wasOpen){
  if(rainIntensity>0.14)return 1;
  if(rainIntensity<0.04)return 0;
  return wasOpen?1:0;
}
/* susto do pombo: perto e rápido espanta de longe; devagar e
   longe ele só olha. Devolve raio de susto em metros. */
function urbanScareRadius(approachSpeed,inCar){
  var base=inCar?11:6.5;
  return base+clamp(approachSpeed,0,26)*0.55;
}
/* quantos bichos vivos por aparelho (fraco não engasga) */
function urbanCounts(mode,weak,mid){
  var k=mode==='max'?1.5:1;
  if(mode==='off')return{pigeons:0,doves:0,dogs:0,cats:0};
  var base=weak?{pigeons:8,doves:5,dogs:2,cats:2}
    :mid?{pigeons:12,doves:7,dogs:3,cats:3}
    :{pigeons:18,doves:10,dogs:4,cats:4};
  return{pigeons:Math.round(base.pigeons*k),doves:Math.round(base.doves*k),
    dogs:Math.min(6,Math.round(base.dogs*k)),cats:Math.min(6,Math.round(base.cats*k))};
}
function urbanMode(){
  return (typeof SETTINGS!=='undefined'&&SETTINGS.urbanLife)||'auto';
}
function urbanRain(){
  return (typeof RAIN!=='undefined'&&RAIN)?clamp(RAIN.intensity||0,0,1):0;
}
function urbanNight(){
  return (typeof DAY!=='undefined'&&DAY)?clamp(DAY.night||0,0,1):0;
}
function urbanSound(name,x,z,baseVol,rate){
  if(typeof playSample!=='function')return;
  var d=dist2d(x,z,P.x,P.z);
  if(d>42)return;
  var vol=baseVol*clamp(1-d/42,0,1);
  if(vol<0.012)return;
  if(P.inCar)vol*=0.45; /* dentro do carro chega abafado */
  playSample(name,vol,false,0.02,0,rate||1,4);
}

/* ============================================================
   ITEM 11 — PÁSSARO
   Pombos ciscando na praça/fonte: andam em passinhos, bicam o
   chão, olham pros lados; quem chega perto/rápido espanta a
   revoada em onda (o mais perto sai primeiro, os outros atrás),
   voam em círculo com separação leve e pousam de novo quando a
   área acalma. Rolinhas voam em círculos largos sobre a praia e
   a praça, batendo asa e planando, inclinando na curva. Na
   chuva forte a revoada recolhe; à noite pombo dorme quieto.
   ============================================================ */
var URBAN={pigeons:[],doves:[],dogs:[],cats:[],shops:[],umbrellas:[],
  phones:[],chatPairs:[],countsKey:'',doveCooCd:rand(6,14),built:false};
function urbanBirdMesh(bodyCol,wingCol,scale){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,10),stdMat(bodyCol,0.9));
  body.scale.set(0.85,0.8,1.35);body.position.y=0.20;body.castShadow=true;g.add(body);
  var breast=new THREE.Mesh(new THREE.SphereGeometry(0.13,12,10),stdMat(wingCol,0.85));
  breast.scale.set(0.8,0.85,0.9);breast.position.set(0,0.22,0.12);g.add(breast);
  var head=new THREE.Group();head.position.set(0,0.34,0.20);g.add(head);
  var skull=new THREE.Mesh(new THREE.SphereGeometry(0.085,12,10),stdMat(bodyCol,0.9));
  skull.castShadow=true;head.add(skull);
  var beak=new THREE.Mesh(new THREE.ConeGeometry(0.028,0.09,8),stdMat(0xd88a3a,0.6));
  beak.rotation.x=Math.PI/2;beak.position.set(0,-0.01,0.11);head.add(beak);
  [-1,1].forEach(function(sd){
    var eye=new THREE.Mesh(new THREE.SphereGeometry(0.018,8,8),stdMat(0x14141c,0.35));
    eye.position.set(sd*0.062,0.025,0.045);head.add(eye);
  });
  var tail=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.02,0.24),stdMat(wingCol,0.9));
  tail.position.set(0,0.20,-0.26);tail.rotation.x=0.35;g.add(tail);
  var wings=[];
  [-1,1].forEach(function(sd){
    var w=new THREE.Group();w.position.set(sd*0.10,0.30,0.02);g.add(w);
    var wm=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.015,0.20),stdMat(wingCol,0.9));
    wm.position.x=sd*0.17;wm.castShadow=true;w.add(wm);
    var tip=new THREE.Mesh(new THREE.BoxGeometry(0.20,0.012,0.15),stdMat(bodyCol,0.9));
    tip.position.set(sd*0.42,0,-0.03);w.add(tip);
    w.rotation.z=sd*0.12;wings.push(w);
  });
  [-1,1].forEach(function(sd){
    var leg=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.13,6),stdMat(0xc25a4a,0.7));
    leg.position.set(sd*0.05,0.065,0.03);g.add(leg);
  });
  var blob=makeBlob(0.55,0.55,0.34);blob.position.y=0.03;g.add(blob);
  g.scale.setScalar(scale||1);
  g.userData={head:head,wings:wings,blob:blob};
  return g;
}
var PIGEON_SPOTS=[
  {x:PLAZA.x,z:PLAZA.z,r:11},{x:PLAZA.x+9,z:PLAZA.z+7,r:6},
  {x:-40,z:100,r:9},{x:24,z:74,r:8}
];
function buildPigeons(){
  var cols=[[0x8a93a8,0x5a6478],[0xb8bcc8,0x7a8296],[0x6a7286,0x454e62],
    [0xd8d4cc,0xa8a29a],[0x7a6a8a,0x54486a]];
  for(var i=0;i<27;i++){ /* teto do modo máximo; o resto esconde */
    var spot=PIGEON_SPOTS[i%PIGEON_SPOTS.length];
    var c=cols[i%cols.length];
    var m=urbanBirdMesh(c[0],c[1],rand(0.92,1.1));
    var a=rand(0,6.28),r=rand(1.5,spot.r*0.8);
    var x=spot.x+Math.sin(a)*r,z=spot.z+Math.cos(a)*r;
    m.position.set(x,groundHeight(x,z)+0.11,z);
    m.rotation.y=rand(0,6.28);
    worldGroup.add(m);
    URBAN.pigeons.push({mesh:m,spot:spot,state:'ground',heading:m.rotation.y,
      speed:0,timer:rand(0.4,3),peck:0,phase:rand(0,6.28),vx:0,vy:0,vz:0,
      homeX:x,homeZ:z,scareDelay:0,returnAt:0});
  }
}
function buildDoves(){
  var centers=[{x:10,z:96,r:34,h:17},{x:PLAZA.x,z:PLAZA.z,r:26,h:21},
    {x:-70,z:118,r:28,h:15}];
  for(var i=0;i<15;i++){
    var m=urbanBirdMesh(0xe8e2d8,0xcabfae,1.18);
    worldGroup.add(m);
    var c=centers[i%centers.length];
    URBAN.doves.push({mesh:m,center:c,angle:rand(0,6.28),
      radius:c.r*rand(0.75,1.15),height:c.h*rand(0.8,1.25),
      speed:rand(0.14,0.20)*(i%3===2?-1:1),phase:rand(0,6.28),
      glide:rand(2,6)});
  }
}
function updateBirds(dt,time,counts){
  var rain=urbanRain(),night=urbanNight();
  var threatX=P.x,threatZ=P.z;
  var approach=P.inCar?Math.abs(P.inCar.speed||0):Math.abs(P.speed||0);
  var scareR=urbanScareRadius(approach,!!P.inCar);
  URBAN.pigeons.forEach(function(b,i){
    var m=b.mesh;
    if(i>=counts.pigeons){m.visible=false;return;}
    var dPlayer=dist2d(m.position.x,m.position.z,P.x,P.z);
    m.visible=dPlayer<170;
    if(!m.visible)return;
    var u=m.userData;
    if(b.state==='ground'){
      /* susto: perto/rápido ou chuva forte recolhe a revoada.
         Onda: quem tá mais perto sai primeiro (atraso por distância) */
      var scared=(dPlayer<scareR&&approach>1.2)||
        (P.inCar&&dPlayer<scareR)||rain>0.72;
      if(!scared&&dPlayer<scareR+9){
        /* onda de pânico: vizinho levantando voo assusta quem ficou */
        for(var fi=0;fi<URBAN.pigeons.length;fi++){
          var fo=URBAN.pigeons[fi];
          if(fo!==b&&fo.state==='fly'&&
             dist2d(m.position.x,m.position.z,fo.mesh.position.x,fo.mesh.position.z)<7.5){
            scared=true;break;
          }
        }
      }
      if(scared&&night<0.75){
        if(b.scareDelay<=0)b.scareDelay=clamp(dPlayer*0.045,0.02,0.5);
        b.scareDelay-=dt;
        if(b.scareDelay<=0){
          b.state='fly';b.timer=rand(7,13);
          var away=Math.atan2(m.position.x-threatX,m.position.z-threatZ)+rand(-0.7,0.7);
          b.vx=Math.sin(away)*rand(4,6);b.vz=Math.cos(away)*rand(4,6);b.vy=rand(2.6,3.8);
          if(Math.random()<0.3)urbanSound('dove',m.position.x,m.position.z,0.16,rand(1.15,1.35));
        }
      }else b.scareDelay=0;
      if(b.state==='ground'){
        b.timer-=dt;
        if(b.timer<=0){
          b.timer=rand(0.8,3.4);
          if(Math.random()<0.62){b.peck=rand(2,5);} /* bica o chão */
          else{ /* passinho pra outro ponto da praça */
            var a=rand(0,6.28),r=rand(0,b.spot.r);
            b.homeX=b.spot.x+Math.sin(a)*r;b.homeZ=b.spot.z+Math.cos(a)*r;
          }
        }
        var dx=b.homeX-m.position.x,dz=b.homeZ-m.position.z;
        var dd=Math.sqrt(dx*dx+dz*dz);
        var walking=0;
        if(dd>0.35&&b.peck<=0&&night<0.75){
          var want=Math.atan2(dx,dz);
          var turn=((want-b.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
          b.heading+=clamp(turn,-dt*4.5,dt*4.5);
          walking=clamp(dd,0,1)*1.15; /* passinho de pombo, cabeça vai e vem */
          m.position.x+=Math.sin(b.heading)*walking*dt;
          m.position.z+=Math.cos(b.heading)*walking*dt;
        }
        var gy=groundHeight(m.position.x,m.position.z);
        m.position.y=gy+0.11+Math.abs(Math.sin(time*13+b.phase))*0.018*walking;
        m.rotation.y=b.heading;m.rotation.x=0;m.rotation.z=0;
        /* cabeça: bica, olha pros lados, à noite recolhe */
        if(b.peck>0){
          b.peck-=dt*2.6;
          var pk=Math.abs(Math.sin(b.peck*Math.PI));
          u.head.rotation.x=pk*0.95;u.head.position.z=0.20+pk*0.05;
          u.head.position.y=0.34-pk*0.13;
        }else{
          u.head.rotation.x=night*0.45;
          u.head.rotation.y=Math.sin(time*1.7+b.phase*3)*0.55*(1-night*0.8);
          u.head.position.z=0.20+Math.sin(time*13+b.phase)*0.035*walking;
          u.head.position.y=0.34-night*0.05;
        }
        u.wings[0].rotation.z=0.12;u.wings[1].rotation.z=-0.12;
        if(u.blob)u.blob.visible=true;
        return;
      }
    }
    if(b.state==='fly'||b.state==='return'){
      b.timer-=dt;
      /* alvo: círculo alto sobre o ponto de origem; depois pousa */
      var wantReturn=b.state==='return'||(b.timer<=0&&rain<0.6&&dPlayer>scareR+7);
      if(wantReturn)b.state='return';
      var tx=b.homeX,tz=b.homeZ;
      var ty=groundHeight(tx,tz)+0.11;
      if(b.state==='fly'){
        var ca=time*0.55+b.phase;
        tx=b.spot.x+Math.sin(ca)*b.spot.r*1.5;
        tz=b.spot.z+Math.cos(ca)*b.spot.r*1.5;
        ty=groundHeight(b.spot.x,b.spot.z)+rand(0,0)+8.5+Math.sin(time*0.9+b.phase)*1.4;
      }
      /* direção desejada + separação leve dos vizinhos (boids) */
      var gx=tx-m.position.x,gy2=ty-m.position.y,gz=tz-m.position.z;
      var gl=Math.sqrt(gx*gx+gy2*gy2+gz*gz)||1;
      var cruise=b.state==='return'?5.2:7.2;
      var dvx=gx/gl*cruise,dvy=gy2/gl*cruise,dvz=gz/gl*cruise;
      URBAN.pigeons.forEach(function(o){
        if(o===b||o.state==='ground')return;
        var ox=m.position.x-o.mesh.position.x,oz=m.position.z-o.mesh.position.z;
        var od2=ox*ox+oz*oz;
        if(od2>0.01&&od2<3.2){dvx+=ox/od2*1.6;dvz+=oz/od2*1.6;}
      });
      var k=1-Math.pow(0.02,dt);
      b.vx=lerp(b.vx,dvx,k);b.vy=lerp(b.vy,dvy,k);b.vz=lerp(b.vz,dvz,k);
      m.position.x+=b.vx*dt;m.position.y+=b.vy*dt;m.position.z+=b.vz*dt;
      var sp=Math.sqrt(b.vx*b.vx+b.vz*b.vz);
      if(sp>0.4){
        var wantH=Math.atan2(b.vx,b.vz);
        var turn2=((wantH-b.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
        b.heading+=clamp(turn2,-dt*3.4,dt*3.4);
        m.rotation.z=clamp(-turn2*1.1,-0.65,0.65); /* inclina na curva */
      }
      m.rotation.y=b.heading;
      m.rotation.x=clamp(-b.vy*0.09,-0.4,0.45);
      /* asa: bate forte subindo, plana descendo */
      var flapAmp=b.vy>-0.6?0.95:0.22;
      var flap=Math.sin(time*17+b.phase*4)*flapAmp;
      u.wings[0].rotation.z=0.15+flap;u.wings[1].rotation.z=-0.15-flap;
      u.head.rotation.x=0;u.head.rotation.y=0;
      if(u.blob)u.blob.visible=m.position.y-groundHeight(m.position.x,m.position.z)<2.2;
      if(b.state==='return'&&gl<0.55&&sp<6){
        b.state='ground';b.timer=rand(1,3);b.peck=0;
        m.position.y=groundHeight(m.position.x,m.position.z)+0.11;
        m.rotation.x=0;m.rotation.z=0;
      }
      if(b.state==='fly'&&b.timer<-16){ /* nunca fica preso no céu */
        b.state='return';
      }
    }
  });
  /* rolinhas em círculo largo; chuva/noite recolhem */
  var doveVisible=rain<0.55&&night<0.8;
  URBAN.doves.forEach(function(dv,i){
    var m=dv.mesh;
    if(i>=counts.doves||!doveVisible){m.visible=false;return;}
    dv.angle+=dv.speed*dt*(1+rain*0.4);
    var c=dv.center;
    var x=c.x+Math.sin(dv.angle)*dv.radius;
    var z=c.z+Math.cos(dv.angle)*dv.radius;
    var y=groundHeight(c.x,c.z)+dv.height+Math.sin(time*0.7+dv.phase)*1.6;
    var px=m.position.x,pz=m.position.z;
    m.position.set(x,y,z);
    m.visible=dist2d(x,z,P.x,P.z)<260;
    if(!m.visible)return;
    var vx=x-px,vz=z-pz;
    if(Math.abs(vx)+Math.abs(vz)>0.0001)m.rotation.y=Math.atan2(vx,vz);
    m.rotation.z=(dv.speed>0?-1:1)*0.38; /* banco na curva */
    m.rotation.x=Math.sin(time*0.7+dv.phase+1.2)*0.06;
    dv.glide-=dt;
    if(dv.glide<-rand(1.6,3.2))dv.glide=rand(2.2,5); /* bate, plana, bate */
    var amp=dv.glide>0?0.85:0.10;
    var flap=Math.sin(time*11+dv.phase*5)*amp;
    var u=m.userData;
    u.wings[0].rotation.z=0.12+flap;u.wings[1].rotation.z=-0.12-flap;
    u.head.rotation.set(0,0,0);
    if(u.blob)u.blob.visible=false;
  });
  /* arrulho suave de vez em quando, perto da praça/praia */
  URBAN.doveCooCd-=dt;
  if(URBAN.doveCooCd<=0){
    URBAN.doveCooCd=rand(9,22);
    if(doveVisible&&counts.doves>0){
      var near=URBAN.doves[0];
      urbanSound('dove',near.mesh.position.x,near.mesh.position.z,0.20,rand(0.94,1.06));
    }
  }
}

/* ============================================================
   ITEM 12 — GATO E CACHORRO
   Cachorro passeia farejando (para, cheira o chão, abana o rabo),
   late de verdade quando você chega correndo/de carro perto e
   sai do caminho; gato anda macio com rabo alto, senta e lambe
   a pata, mia baixinho se você parar perto sem assustar, e foge
   se vier rápido demais. Nada de atropelar bicho: eles desviam
   do carro antes — reação visível, sem crueldade.
   ============================================================ */
function urbanDogMesh(coat,belly){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.30,14,12),stdMat(coat,0.92));
  body.scale.set(0.72,0.78,1.45);body.position.y=0.52;body.castShadow=true;g.add(body);
  var chest=new THREE.Mesh(new THREE.SphereGeometry(0.24,12,10),stdMat(belly,0.92));
  chest.scale.set(0.75,0.85,0.9);chest.position.set(0,0.50,0.30);g.add(chest);
  var head=new THREE.Group();head.position.set(0,0.72,0.48);g.add(head);
  var skull=new THREE.Mesh(new THREE.SphereGeometry(0.185,14,12),stdMat(coat,0.92));
  skull.scale.set(0.9,0.92,1.05);skull.castShadow=true;head.add(skull);
  var muzzle=new THREE.Mesh(new THREE.SphereGeometry(0.115,12,10),stdMat(belly,0.92));
  muzzle.scale.set(0.78,0.72,1.25);muzzle.position.set(0,-0.055,0.17);head.add(muzzle);
  var nose=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),stdMat(0x1c1c22,0.4));
  nose.position.set(0,-0.03,0.30);head.add(nose);
  var tongue=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.015,0.13),stdMat(0xe87a92,0.55));
  tongue.position.set(0,-0.14,0.20);tongue.rotation.x=0.5;head.add(tongue);
  [-1,1].forEach(function(sd){
    var eye=new THREE.Mesh(new THREE.SphereGeometry(0.032,10,8),stdMat(0x1c1410,0.3));
    eye.position.set(sd*0.095,0.05,0.135);head.add(eye);
    var ear=new THREE.Mesh(new THREE.SphereGeometry(0.10,10,8),stdMat(coat,0.95));
    ear.scale.set(0.42,1.15,0.75);ear.position.set(sd*0.155,0.02,-0.02);
    ear.rotation.z=sd*0.25;head.add(ear);
  });
  var collar=new THREE.Mesh(new THREE.TorusGeometry(0.165,0.032,8,18),stdMat(0xff2e88,0.6));
  collar.position.set(0,0.66,0.40);collar.rotation.x=1.15;g.add(collar);
  var legs=[];
  [[-0.14,0.30],[0.14,0.30],[-0.14,-0.32],[0.14,-0.32]].forEach(function(lp){
    var leg=new THREE.Group();leg.position.set(lp[0],0.42,lp[1]);g.add(leg);
    var upper=new THREE.Mesh(new THREE.CylinderGeometry(0.065,0.05,0.34,10),stdMat(coat,0.92));
    upper.position.y=-0.17;upper.castShadow=true;leg.add(upper);
    var paw=new THREE.Mesh(new THREE.SphereGeometry(0.065,10,8),stdMat(belly,0.92));
    paw.scale.set(0.9,0.55,1.3);paw.position.set(0,-0.40,0.03);leg.add(paw);
    legs.push(leg);
  });
  var tail=new THREE.Group();tail.position.set(0,0.62,-0.42);g.add(tail);
  var tailM=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.055,0.42,8),stdMat(coat,0.92));
  tailM.position.y=0.20;tail.add(tailM);
  var tailTip=new THREE.Mesh(new THREE.SphereGeometry(0.06,10,8),stdMat(belly,0.92));
  tailTip.position.y=0.42;tail.add(tailTip);
  tail.rotation.x=-0.85;
  var blob=makeBlob(0.95,1.25,0.40);blob.position.y=0.035;g.add(blob);
  g.userData={head:head,legs:legs,tail:tail,blob:blob,tongue:tongue};
  return g;
}
function urbanCatMesh(coat,belly){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.20,14,12),stdMat(coat,0.94));
  body.scale.set(0.70,0.74,1.5);body.position.y=0.34;body.castShadow=true;g.add(body);
  var chest=new THREE.Mesh(new THREE.SphereGeometry(0.15,12,10),stdMat(belly,0.94));
  chest.scale.set(0.72,0.85,0.9);chest.position.set(0,0.32,0.20);g.add(chest);
  var head=new THREE.Group();head.position.set(0,0.50,0.33);g.add(head);
  var skull=new THREE.Mesh(new THREE.SphereGeometry(0.125,14,12),stdMat(coat,0.94));
  skull.scale.set(0.95,0.9,0.95);skull.castShadow=true;head.add(skull);
  var muzzle=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),stdMat(belly,0.94));
  muzzle.scale.set(0.9,0.7,0.9);muzzle.position.set(0,-0.04,0.09);head.add(muzzle);
  var nose=new THREE.Mesh(new THREE.ConeGeometry(0.022,0.03,8),stdMat(0xe87a92,0.5));
  nose.rotation.x=Math.PI/2;nose.position.set(0,-0.015,0.155);head.add(nose);
  [-1,1].forEach(function(sd){
    var eye=new THREE.Mesh(new THREE.SphereGeometry(0.026,10,8),stdMat(0x2a4a2a,0.25));
    eye.scale.set(0.8,1.15,0.6);eye.position.set(sd*0.062,0.03,0.095);head.add(eye);
    var ear=new THREE.Mesh(new THREE.ConeGeometry(0.055,0.13,8),stdMat(coat,0.94));
    ear.position.set(sd*0.078,0.125,-0.01);ear.rotation.z=sd*-0.18;head.add(ear);
    var inner=new THREE.Mesh(new THREE.ConeGeometry(0.032,0.08,8),stdMat(0xf2a8bc,0.7));
    inner.position.set(sd*0.078,0.12,0.018);inner.rotation.z=sd*-0.18;head.add(inner);
  });
  var legs=[];
  [[-0.09,0.19],[0.09,0.19],[-0.09,-0.20],[0.09,-0.20]].forEach(function(lp){
    var leg=new THREE.Group();leg.position.set(lp[0],0.27,lp[1]);g.add(leg);
    var upper=new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.034,0.25,8),stdMat(coat,0.94));
    upper.position.y=-0.125;upper.castShadow=true;leg.add(upper);
    var paw=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),stdMat(belly,0.94));
    paw.scale.set(0.9,0.5,1.25);paw.position.set(0,-0.265,0.02);leg.add(paw);
    legs.push(leg);
  });
  /* rabo em segmentos: curva viva, ponta balançando */
  var tailSegs=[],parent=g,py=0.42,pz=-0.30;
  for(var s=0;s<4;s++){
    var seg=new THREE.Group();seg.position.set(0,s===0?py:0.16,s===0?pz:-0.02);
    parent.add(seg);
    var sm=new THREE.Mesh(new THREE.CylinderGeometry(0.030-s*0.004,0.036-s*0.004,0.17,8),
      stdMat(s===3?belly:coat,0.94));
    sm.position.y=0.085;seg.add(sm);
    seg.rotation.x=s===0?-0.55:-0.28;
    tailSegs.push(seg);parent=seg;
  }
  var blob=makeBlob(0.62,0.95,0.36);blob.position.y=0.03;g.add(blob);
  g.userData={head:head,legs:legs,tailSegs:tailSegs,blob:blob};
  return g;
}
var DOG_HOMES=[
  {x:PLAZA.x-13,z:PLAZA.z+10,r:13},{x:-38,z:98,r:14},
  {x:28,z:70,r:12},{x:-160,z:96,r:13},{x:64,z:18,r:12},{x:-88,z:44,r:12}
];
var CAT_HOMES=[
  {x:PLAZA.x+13,z:PLAZA.z-9,r:10},{x:-128,z:78,r:11},
  {x:44,z:44,r:10},{x:-176,z:88,r:9},{x:96,z:-14,r:11},{x:-64,z:-38,r:10}
];
function buildAnimals(){
  var dogCols=[[0xb8824e,0xf2e2c8],[0x3a3a44,0xd8d8e2],[0xe8e2d4,0xb8824e],
    [0x7a4a2e,0xe8c9a0],[0xd8a860,0xfff2dc],[0x5a5a68,0xf0f0f4]];
  for(var i=0;i<6;i++){
    var home=DOG_HOMES[i],c=dogCols[i];
    var m=urbanDogMesh(c[0],c[1]);
    m.position.set(home.x,groundHeight(home.x,home.z),home.z);
    worldGroup.add(m);
    URBAN.dogs.push({mesh:m,home:home,heading:rand(0,6.28),state:'idle',
      timer:rand(1,4),tx:home.x,tz:home.z,phase:rand(0,6.28),
      barkCd:rand(4,10),wag:0.4,speed:0});
  }
  var catCols=[[0xe08a3a,0xfff0dc],[0x2e2e38,0x8a8a98],[0xb8bcc8,0xf4f4f8],
    [0xf2ead8,0xe08a3a],[0x6a5a4a,0xe8dcc8],[0xd86a8a,0xfff0f4]];
  for(var j=0;j<6;j++){
    var home2=CAT_HOMES[j],c2=catCols[j];
    var m2=urbanCatMesh(c2[0],c2[1]);
    m2.position.set(home2.x,groundHeight(home2.x,home2.z),home2.z);
    worldGroup.add(m2);
    URBAN.cats.push({mesh:m2,home:home2,heading:rand(0,6.28),state:'idle',
      timer:rand(1,5),tx:home2.x,tz:home2.z,phase:rand(0,6.28),
      meowCd:rand(8,20),speed:0,sit:0});
  }
}
function urbanAnimalStep(a,dt,time,kind){
  var m=a.mesh,u=m.userData;
  var dPlayer=dist2d(m.position.x,m.position.z,P.x,P.z);
  m.visible=dPlayer<150;
  if(!m.visible)return;
  var approach=P.inCar?Math.abs(P.inCar.speed||0):Math.abs(P.speed||0);
  var rain=urbanRain();
  a.timer-=dt;
  var fleeing=false;
  /* desvia de carro/perigo antes de qualquer coisa */
  var dangerR=P.inCar?9+approach*0.55:(kind==='cat'?3.2:2.2);
  if(dPlayer<dangerR&&(P.inCar?approach>2.5:approach>3.4)){
    fleeing=true;
    a.state='flee';a.timer=Math.max(a.timer,1.1);
    var away=Math.atan2(m.position.x-P.x,m.position.z-P.z);
    a.tx=m.position.x+Math.sin(away)*14;a.tz=m.position.z+Math.cos(away)*14;
    if(kind==='dog'&&a.barkCd<=0){
      a.barkCd=rand(7,14);
      urbanSound('dog',m.position.x,m.position.z,0.55,rand(0.96,1.08));
    }
  }
  if(!fleeing&&a.timer<=0){
    var roll=Math.random();
    if(kind==='dog'){
      a.state=roll<0.42?'walk':roll<0.72?'sniff':'idle';
      a.timer=a.state==='walk'?rand(4,9):rand(2.2,5);
    }else{
      a.state=roll<0.38?'walk':roll<0.66?'sit':'idle';
      a.timer=a.state==='walk'?rand(4,8):rand(3,7);
    }
    if(a.state==='walk'){
      var ang=rand(0,6.28),rr=rand(2,a.home.r);
      a.tx=a.home.x+Math.sin(ang)*rr;a.tz=a.home.z+Math.cos(ang)*rr;
      if(isWater(a.tx,a.tz)||groundHeight(a.tx,a.tz)<0.15){a.tx=a.home.x;a.tz=a.home.z;}
    }
  }
  var speed=0;
  if(a.state==='walk'||a.state==='flee'){
    var dx=a.tx-m.position.x,dz=a.tz-m.position.z;
    var dd=Math.sqrt(dx*dx+dz*dz);
    if(dd>0.5){
      var want=Math.atan2(dx,dz);
      var turn=((want-a.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
      a.heading+=clamp(turn,-dt*(a.state==='flee'?6:3.2),dt*(a.state==='flee'?6:3.2));
      speed=a.state==='flee'?(kind==='cat'?6.4:5.6)
        :(kind==='cat'?1.05:1.45)*(rain>0.5?1.35:1);
      speed*=clamp(dd/2.2,0.25,1);
      var nx=m.position.x+Math.sin(a.heading)*speed*dt;
      var nz=m.position.z+Math.cos(a.heading)*speed*dt;
      if(!isWater(nx,nz)&&groundHeight(nx,nz)>0.1){
        var tmp={x:nx,z:nz};
        collideCircle(tmp,0.45);
        m.position.x=tmp.x;m.position.z=tmp.z;
      }else{a.timer=0;a.state='idle';}
    }else if(a.state!=='flee'){a.timer=Math.min(a.timer,0.4);}
  }
  a.speed=lerp(a.speed||0,speed,1-Math.pow(0.001,dt));
  var gy=groundHeight(m.position.x,m.position.z);
  var trot=a.speed>2.6?13:8.5;
  m.position.y=gy+Math.abs(Math.sin(time*trot+a.phase))*0.035*clamp(a.speed,0,1.4);
  m.rotation.y=a.heading;
  /* pernas em trote diagonal; parado, firmes no chão */
  var swing=clamp(a.speed/2.2,0,1.15);
  u.legs.forEach(function(leg,i){
    var ph=(i===0||i===3)?0:Math.PI;
    leg.rotation.x=Math.sin(time*trot+a.phase+ph)*0.62*swing;
  });
  if(kind==='dog'){
    a.barkCd-=dt;
    /* abana mais quando você tá perto e calmo; fareja de focinho no chão */
    var happy=dPlayer<9&&approach<3?1:0.35;
    a.wag=lerp(a.wag,happy,dt*2);
    u.tail.rotation.y=Math.sin(time*(5+a.wag*9)+a.phase)*0.55*a.wag;
    u.tail.rotation.x=-0.85+a.wag*0.25;
    if(a.state==='sniff'){
      u.head.rotation.x=0.78+Math.sin(time*7+a.phase)*0.10;
      u.head.rotation.y=Math.sin(time*2.3+a.phase)*0.3;
    }else if(dPlayer<12){
      /* olha pra você */
      var look=((Math.atan2(P.x-m.position.x,P.z-m.position.z)-a.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
      u.head.rotation.y=clamp(look,-0.85,0.85);
      u.head.rotation.x=-0.08;
    }else{u.head.rotation.y=Math.sin(time*0.9+a.phase)*0.35;u.head.rotation.x=0;}
    if(u.tongue)u.tongue.visible=rain<0.4&&urbanNight()<0.7;
    /* latido raro de fundo, só se você estiver na área */
    if(a.barkCd<=0&&dPlayer<30&&Math.random()<dt*0.05){
      a.barkCd=rand(9,18);
      urbanSound('dog',m.position.x,m.position.z,0.34,rand(0.94,1.1));
    }
  }else{
    a.meowCd-=dt;
    /* senta: traseira baixa, rabo enrolando, lambe a pata */
    var sitTarget=a.state==='sit'?1:0;
    a.sit=lerp(a.sit||0,sitTarget,1-Math.pow(0.01,dt));
    m.rotation.x=-a.sit*0.42;
    m.position.y=gy-a.sit*0.10+Math.abs(Math.sin(time*trot+a.phase))*0.03*clamp(a.speed,0,1.2);
    u.legs[2].rotation.x+=a.sit*1.15;u.legs[3].rotation.x+=a.sit*1.15;
    if(a.state==='sit'&&Math.sin(time*0.55+a.phase)>0.25){
      u.legs[0].rotation.x=-1.5+Math.sin(time*6.5+a.phase)*0.35; /* lambendo */
      u.head.rotation.x=0.62+Math.sin(time*6.5+a.phase)*0.12;
    }else if(dPlayer<10){
      var look2=((Math.atan2(P.x-m.position.x,P.z-m.position.z)-a.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
      u.head.rotation.y=clamp(look2,-0.9,0.9);
      u.head.rotation.x=a.sit*0.15;
    }else{u.head.rotation.y=Math.sin(time*0.7+a.phase)*0.4;u.head.rotation.x=0;}
    u.tailSegs.forEach(function(seg,i){
      seg.rotation.z=Math.sin(time*2.1+a.phase-i*0.85)*(0.14+i*0.09);
      seg.rotation.x=(i===0?-0.55:-0.28)+a.sit*0.30+Math.sin(time*1.3+a.phase-i)*0.06;
    });
    /* mia baixinho se você parar perto sem assustar */
    if(a.meowCd<=0&&dPlayer<7.5&&dPlayer>2.4&&approach<1.6&&!P.inCar){
      a.meowCd=rand(14,30);
      urbanSound('cat',m.position.x,m.position.z,0.42,rand(0.96,1.08));
      a.state='sit';a.timer=Math.max(a.timer,3.5);
      a.heading=Math.atan2(P.x-m.position.x,P.z-m.position.z);
    }
  }
}
function updateAnimals(dt,time,counts){
  URBAN.dogs.forEach(function(a,i){
    if(i>=counts.dogs){a.mesh.visible=false;return;}
    urbanAnimalStep(a,dt,time,'dog');
  });
  URBAN.cats.forEach(function(a,i){
    if(i>=counts.cats){a.mesh.visible=false;return;}
    urbanAnimalStep(a,dt,time,'cat');
  });
}

/* ============================================================
   ITEM 13 — GUARDA-CHUVA + ITEM 14 — CONVERSA E CELULAR
   Parte dos pedestres carrega guarda-chuva fechado na mão;
   quando a chuva aperta ele abre com animação (haste sobe,
   copa desdobra), inclina contra o vento do ciclo e fecha
   quando seca. Quem não tem guarda-chuva acelera o passo na
   chuva. Outros andam olhando o celular (tela acesa, cabeça
   baixa, desvia menos) ou param em dupla pra conversar:
   gesticulam, um fala de cada vez com balãozinho, e se você
   chegar de carro/mirando eles encerram e fogem como sempre.
   ============================================================ */
function urbanUmbrellaMesh(color){
  var g=new THREE.Group();
  var shaft=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,0.92,8),stdMat(0x2a2a34,0.45,0.6));
  shaft.position.y=0.46;g.add(shaft);
  var handle=new THREE.Mesh(new THREE.TorusGeometry(0.055,0.016,8,14,Math.PI),stdMat(0x5a3a22,0.6));
  handle.position.y=-0.01;handle.rotation.z=Math.PI;g.add(handle);
  var canopy=new THREE.Group();canopy.position.y=0.90;g.add(canopy);
  var dome=new THREE.Mesh(new THREE.ConeGeometry(0.68,0.30,12,1,true),
    new THREE.MeshStandardMaterial({color:color,roughness:0.62,side:THREE.DoubleSide}));
  dome.castShadow=true;canopy.add(dome);
  var tip=new THREE.Mesh(new THREE.CylinderGeometry(0.010,0.016,0.16,6),stdMat(0x2a2a34,0.45,0.6));
  tip.position.y=0.20;canopy.add(tip);
  for(var i=0;i<8;i++){ /* varetas nas pontas da copa */
    var a=i/8*Math.PI*2;
    var rib=new THREE.Mesh(new THREE.SphereGeometry(0.018,6,6),stdMat(0xd8d8e2,0.4,0.7));
    rib.position.set(Math.sin(a)*0.68,-0.15,Math.cos(a)*0.68);canopy.add(rib);
  }
  g.userData={canopy:canopy,dome:dome};
  return g;
}
function urbanPhoneMesh(){
  var g=new THREE.Group();
  var body=new THREE.Mesh(new THREE.BoxGeometry(0.075,0.15,0.014),stdMat(0x14141e,0.35,0.4));
  g.add(body);
  var screen=new THREE.Mesh(new THREE.PlaneGeometry(0.064,0.134),
    new THREE.MeshBasicMaterial({color:0x9fd8ff}));
  screen.material.color.setRGB(0.75,1.05,1.35);
  screen.position.z=0.009;g.add(screen);
  g.userData={screen:screen};
  return g;
}
var URBAN_CHAT_TEX=null;
function urbanChatBubble(){
  if(!URBAN_CHAT_TEX){
    URBAN_CHAT_TEX=canvasTex(128,96,function(g){
      g.clearRect(0,0,128,96);
      g.fillStyle='rgba(255,255,255,0.94)';
      g.beginPath();
      if(g.roundRect)g.roundRect(8,6,112,62,18);else g.rect(8,6,112,62);
      g.fill();
      g.beginPath();g.moveTo(52,66);g.lineTo(64,90);g.lineTo(78,66);g.closePath();g.fill();
      g.fillStyle='#3a3a52';
      [36,64,92].forEach(function(x){
        g.beginPath();g.arc(x,37,9,0,6.29);g.fill();
      });
    });
    URBAN_CHAT_TEX.wrapS=URBAN_CHAT_TEX.wrapT=THREE.ClampToEdgeWrapping;
  }
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:URBAN_CHAT_TEX,
    transparent:true,opacity:0,depthWrite:false}));
  sp.scale.set(0.62,0.47,1);
  return sp;
}
function buildPedLife(){
  var umbCols=[0xff2e88,0x22d3ee,0xffd23e,0x2effc4,0xb04dff,0xff7a3e];
  var eligible=peds.filter(function(p){return !p.isCop;});
  eligible.forEach(function(ped,i){
    ped.urbanBaseSpeed=ped.speed;
    if(i%3===0){ /* 1 em cada 3 tem guarda-chuva */
      var umb=urbanUmbrellaMesh(umbCols[i%umbCols.length]);
      umb.position.set(0.34,0.86,0.10);
      umb.rotation.z=0.10;
      ped.mesh.add(umb);
      var rec={ped:ped,mesh:umb,open:0,wasOpen:false};
      ped.urbanUmbrella=rec;ped.npcType='guarda-chuva';
      URBAN.umbrellas.push(rec);
    }else if(i%3===1){ /* outro terço vive no celular */
      var ph=urbanPhoneMesh();
      ph.position.set(0.16,1.08,0.34);
      ph.rotation.x=-0.55;
      ped.mesh.add(ph);
      ped.urbanPhone={mesh:ph,checkCd:rand(2,7),looking:true};
      ped.npcType='celular';
      URBAN.phones.push(ped);
    }
  });
  /* duplas de conversa já posicionadas na praça/calçada: o player
     encontra vida acontecendo, não espera o acaso juntar dois */
  var spots=[
    {x:PLAZA.x-8.5,z:PLAZA.z+5.5},{x:PLAZA.x+9,z:PLAZA.z-4.5},
    {x:-35.2,z:44},{x:44.8,z:-16}
  ];
  var pool=eligible.filter(function(p){return !p.home;});
  spots.forEach(function(spot,si){
    var a=pool[si*2],b=pool[si*2+1];
    if(!a||!b)return;
    [a,b].forEach(function(ped,k){
      var off=k===0?-0.62:0.62;
      ped.mesh.position.set(spot.x+off,groundHeight(spot.x+off,spot.z),spot.z+(k?0.25:-0.25));
      ped.state='urban';ped.timer=rand(10,17);ped.npcType='conversa';
      ped.urbanChat={partner:k===0?b:a,spot:spot,phase:rand(0,6.28),bubble:urbanChatBubble()};
      ped.mesh.add(ped.urbanChat.bubble);
      ped.urbanChat.bubble.position.set(0,2.25,0);
    });
    URBAN.chatPairs.push([a,b]);
  });
}
/* tick da dupla conversando (chamado pelo updatePeds, módulo 11) */
function urbanPedTick(ped,dt,time){
  var m=ped.mesh,u=m.userData,chat=ped.urbanChat;
  if(!chat){ped.state='walk';ped.dest=null;return;}
  var partner=chat.partner,pm=partner.mesh;
  var dPlayer=dist2d(m.position.x,m.position.z,P.x,P.z);
  var approach=P.inCar?Math.abs(P.inCar.speed||0):Math.abs(P.speed||0);
  /* perigo encerra a conversa: reação igual à de qualquer pedestre */
  if((P.inCar&&approach>5&&dPlayer<13)||(P.wanted>=3&&dPlayer<9)||
     partner.state==='down'||partner.state==='flee'||partner.state==='cower'){
    if(chat.bubble)chat.bubble.material.opacity=0;
    ped.state='walk';ped.dest=null;ped.urbanChat=null;
    if(dPlayer<15&&typeof pedReact==='function')pedReact(ped,P.x,P.z,'flee');
    return;
  }
  ped.timer-=dt;
  if(ped.timer<=0){
    if(chat.bubble)chat.bubble.material.opacity=0;
    ped.state='walk';ped.dest=null;ped.urbanChat=null;
    poseReset(m);
    return;
  }
  /* encara o parceiro, peso trocando de pé */
  var want=Math.atan2(pm.position.x-m.position.x,pm.position.z-m.position.z);
  var turn=((want-ped.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
  ped.heading+=clamp(turn,-dt*3.5,dt*3.5);
  m.rotation.y=ped.heading;
  m.position.y=groundHeight(m.position.x,m.position.z);
  animatePerson(m,0.32,dt,time); /* peso trocando de pé: nunca estátua */
  /* quem fala gesticula; quem ouve balança a cabeça concordando.
     O turno troca a cada poucos segundos, com balãozinho em cima. */
  var turnLen=3.4;
  var cycle=(time+chat.phase)%(turnLen*2);
  var speaking=(cycle<turnLen)===(URBAN.chatPairs.some(function(pr){return pr[0]===ped;}));
  if(speaking){
    var gest=Math.sin(time*5.2+chat.phase);
    u.armR.rotation.x=-0.85+gest*0.38;
    if(u.foreR)u.foreR.rotation.x=-0.75+Math.cos(time*5.2+chat.phase)*0.42;
    u.armL.rotation.x=-0.30+Math.sin(time*3.1+chat.phase)*0.22;
    u.head.rotation.x=Math.sin(time*4.4+chat.phase)*0.07;
    u.head.rotation.y=Math.sin(time*1.9+chat.phase)*0.16;
  }else{
    u.armR.rotation.x=-0.12;u.armL.rotation.x=-0.12;
    if(u.foreR)u.foreR.rotation.x=-0.55;
    if(u.foreL)u.foreL.rotation.x=-0.55;
    u.head.rotation.x=Math.abs(Math.sin(time*2.6+chat.phase))*0.16; /* acena que sim */
    u.head.rotation.y=0;
  }
  u.torso.rotation.z=Math.sin(time*0.8+chat.phase)*0.035;
  if(chat.bubble){
    var target=speaking&&dPlayer<60?0.92:0;
    chat.bubble.material.opacity=lerp(chat.bubble.material.opacity,target,1-Math.pow(0.001,dt));
    chat.bubble.position.y=2.25+Math.sin(time*2.2+chat.phase)*0.045;
  }
}
function updatePedLife(dt,time){
  var rain=urbanRain();
  var windX=(typeof WEATHER!=='undefined'&&WEATHER)?WEATHER.windX||0:0;
  var windZ=(typeof WEATHER!=='undefined'&&WEATHER)?WEATHER.windZ||0:0;
  URBAN.umbrellas.forEach(function(rec){
    var ped=rec.ped,m=ped.mesh;
    var calm=ped.state==='walk'||ped.state==='urban';
    var target=calm?urbanUmbrellaTarget(rain,rec.wasOpen):0;
    rec.wasOpen=target>0;
    rec.open=lerp(rec.open,target,1-Math.pow(0.015,dt));
    var o=rec.open;
    var umb=rec.mesh,canopy=umb.userData.canopy;
    umb.visible=o>0.02||rain<0.5; /* fechado continua na mão, como bastão */
    if(!umb.visible)return;
    /* abre: haste sobe pra cima da cabeça e a copa desdobra */
    umb.position.set(lerp(0.34,0.20,o),lerp(0.86,1.28,o),lerp(0.10,0.06,o));
    canopy.scale.set(lerp(0.16,1,o),lerp(1.9,1,o),lerp(0.16,1,o));
    canopy.position.y=lerp(0.55,0.90,o);
    /* inclina contra o vento da tempestade, tremendo na rajada */
    var lean=clamp(Math.sqrt(windX*windX+windZ*windZ)*0.016,0,0.34)*o;
    var gust=Math.sin(time*7+ped.mesh.position.x)*0.03*rain*o;
    umb.rotation.x=lean*0.6+gust;
    umb.rotation.z=lerp(0.10,lean,gust*0+o)+gust*0.6;
    /* braço segurando a haste enquanto aberto */
    if(o>0.25&&calm){
      var u=m.userData;
      u.armR.rotation.x=lerp(u.armR.rotation.x,-0.55,o);
      if(u.foreR)u.foreR.rotation.x=lerp(u.foreR.rotation.x,-1.55,o);
    }
  });
  /* celular: cabeça baixa, tela acesa, polegar rolando; na chuva
     guarda o celular e acelera; quem não tem guarda-chuva corre */
  URBAN.phones.forEach(function(ped){
    var rec=ped.urbanPhone;if(!rec)return;
    rec.checkCd-=dt;
    if(rec.checkCd<=0){rec.checkCd=rand(3,8);rec.looking=Math.random()<0.78;}
    var active=rec.looking&&ped.state==='walk'&&rain<0.35;
    rec.mesh.visible=active;
    if(active){
      var u=ped.mesh.userData;
      u.armR.rotation.x=-0.92;u.armL.rotation.x=-0.78;
      if(u.foreR)u.foreR.rotation.x=-1.18+Math.sin(time*9+ped.mesh.position.z)*0.07;
      if(u.foreL)u.foreL.rotation.x=-1.28;
      u.head.rotation.x=0.42+Math.sin(time*1.4)*0.03;
      u.head.rotation.y=Math.sin(time*0.6+ped.mesh.position.x)*0.08;
    }
  });
  peds.forEach(function(ped){
    if(ped.isCop||ped.urbanBaseSpeed===undefined)return;
    if(ped.state!=='walk'){ped.speed=ped.urbanBaseSpeed;return;}
    var hasUmb=!!ped.urbanUmbrella;
    ped.speed=ped.urbanBaseSpeed*(rain>0.35&&!hasUmb?1.5:1);
  });
  /* duplas novas se formam quando dois pedestres se cruzam calmos */
  URBAN.chatPairs=URBAN.chatPairs.filter(function(pr){
    return pr[0].state==='urban'&&pr[1].state==='urban';
  });
  if(URBAN.chatPairs.length<3&&rain<0.4&&Math.random()<dt*0.25){
    var free=peds.filter(function(p){
      return !p.isCop&&p.state==='walk'&&!p.home&&!p.densityOff&&
        dist2d(p.mesh.position.x,p.mesh.position.z,P.x,P.z)<95;
    });
    outer:
    for(var i=0;i<free.length;i++)for(var j=i+1;j<free.length;j++){
      var a=free[i],b=free[j];
      if(dist2d(a.mesh.position.x,a.mesh.position.z,b.mesh.position.x,b.mesh.position.z)<5.5){
        [a,b].forEach(function(ped){
          ped.state='urban';ped.timer=rand(8,14);ped.npcType='conversa';
          ped.urbanChat={partner:ped===a?b:a,phase:rand(0,6.28),bubble:urbanChatBubble()};
          ped.mesh.add(ped.urbanChat.bubble);
          ped.urbanChat.bubble.position.set(0,2.25,0);
        });
        URBAN.chatPairs.push([a,b]);
        break outer;
      }
    }
  }
}

/* ============================================================
   ITEM 15 — VITRINE E LETREIRO
   Lojas de verdade nas fachadas que encaram as avenidas:
   vitrine de vidro com interior desenhado por tipo de loja
   (prateleiras, produtos, balcão, luminária), moldura e
   caixilhos, porta, toldo listrado, letreiro neon com nome
   próprio (um deles pisca de vez em quando, igual neon velho),
   plaquinha ABERTO e brilho quente vazando à noite. A vitrine
   encosta na fachada existente — nada flutuando na calçada —
   e tem colisor fino pra ninguém atravessar o vidro.
   ============================================================ */
var SWING_AWNINGS=[]; /* item 59 (módulo 27): toldo/plaquinha balançam no vento */
var SHOP_DEFS=[
  {name:'PADARIA SOL',color:'#ffb03a',kind:'padaria',awn:0xffb03a},
  {name:'CAFÉ NEON',color:'#ff2e88',kind:'cafe',awn:0xff2e88},
  {name:'LIVRARIA MARÉ',color:'#22d3ee',kind:'livros',awn:0x0e7c9c},
  {name:'FLORICULTURA ROSA',color:'#ff7ab8',kind:'flores',awn:0x1e9e6a},
  {name:'SORVETERIA GELATO',color:'#2effc4',kind:'sorvete',awn:0x2effc4},
  {name:'PET SHOP AU AU',color:'#ffd23e',kind:'pet',awn:0xff7a3e},
  {name:'LOJA DE SURF',color:'#22d3ee',kind:'surf',awn:0x2456a8},
  {name:'FARMÁCIA VIDA',color:'#2effc4',kind:'farmacia',awn:0x1e9e6a}
];
function shopInteriorTexture(def){
  return canvasTex(512,256,function(g){
    var palettes={
      padaria:['#f7e3bc','#c98a4a','#8a5a2e'],cafe:['#e8d8c8','#6a4632','#3a2a22'],
      livros:['#d8e2ee','#4a5a7a','#2e3a52'],flores:['#e2f2e2','#3a7a4a','#245232'],
      sorvete:['#fdeef4','#e87aa8','#a83a6a'],pet:['#fdf3da','#c98a3a','#7a5220'],
      surf:['#dff2fa','#2a7ab8','#17557e'],farmacia:['#eefaf2','#2a9e6a','#17603e']
    };
    var pal=palettes[def.kind]||palettes.cafe;
    var gr=g.createLinearGradient(0,0,0,256);
    gr.addColorStop(0,pal[0]);gr.addColorStop(1,'#cbb49a');
    g.fillStyle=gr;g.fillRect(0,0,512,256);
    /* piso quadriculado em perspectiva simples */
    g.fillStyle='rgba(90,70,60,.55)';
    for(var fx=0;fx<8;fx++)for(var fy=0;fy<3;fy++){
      if((fx+fy)%2===0)g.fillRect(fx*64,196+fy*20,64,20);
    }
    /* luminárias penduradas */
    for(var lx=70;lx<512;lx+=110){
      g.strokeStyle='rgba(60,44,36,.8)';g.lineWidth=3;
      g.beginPath();g.moveTo(lx,0);g.lineTo(lx,34);g.stroke();
      var lg=g.createRadialGradient(lx,48,2,lx,48,44);
      lg.addColorStop(0,'rgba(255,240,200,.95)');lg.addColorStop(1,'rgba(255,240,200,0)');
      g.fillStyle=lg;g.beginPath();g.arc(lx,48,44,0,6.29);g.fill();
      g.fillStyle=pal[2];g.beginPath();
      g.moveTo(lx-17,48);g.lineTo(lx+17,48);g.lineTo(lx+8,32);g.lineTo(lx-8,32);
      g.closePath();g.fill();
    }
    /* prateleiras com produtos do tipo da loja */
    var prodCols=['#ff5a7a','#ffd23e','#22d3ee','#2effc4','#ff8a3e','#b04dff','#f4f4f8'];
    for(var sh=0;sh<3;sh++){
      var sy=92+sh*42;
      g.fillStyle=pal[1];g.fillRect(26,sy,330,7);
      for(var it=0;it<11;it++){
        var ix=34+it*29,ih=18+((it*7+sh*13)%14);
        g.fillStyle=prodCols[(it+sh*3)%prodCols.length];
        if(def.kind==='flores'){
          g.fillStyle='#b85a3a';g.fillRect(ix+4,sy-13,15,13);
          g.fillStyle=prodCols[(it+sh)%prodCols.length];
          g.beginPath();g.arc(ix+11,sy-22,10,0,6.29);g.fill();
          g.fillStyle='#3a9e5a';g.beginPath();g.arc(ix+5,sy-16,6,0,6.29);g.fill();
        }else if(def.kind==='surf'&&sh===1){
          g.save();g.translate(ix+12,sy-4);g.rotate(-0.5);
          g.fillStyle=prodCols[it%prodCols.length];
          g.beginPath();g.ellipse(0,-16,6,22,0,0,6.29);g.fill();g.restore();
        }else if(def.kind==='padaria'){
          g.fillStyle='#e0aa62';g.beginPath();
          g.ellipse(ix+12,sy-9,13,8,0,0,6.29);g.fill();
          g.strokeStyle='#b87e3e';g.lineWidth=2;
          g.beginPath();g.moveTo(ix+4,sy-13);g.lineTo(ix+20,sy-13);g.stroke();
        }else{
          g.fillRect(ix,sy-ih,20,ih);
          g.fillStyle='rgba(255,255,255,.55)';g.fillRect(ix+3,sy-ih+4,14,5);
        }
      }
    }
    /* balcão com caixa e atendente silhueta */
    g.fillStyle=pal[2];g.fillRect(372,150,118,62);
    g.fillStyle=pal[1];g.fillRect(366,142,130,10);
    g.fillStyle='#2a2a34';g.fillRect(448,116,34,27);
    g.fillStyle='#9fd8ff';g.fillRect(452,120,26,17);
    g.fillStyle='rgba(58,42,38,.92)';
    g.beginPath();g.arc(408,112,14,0,6.29);g.fill();
    g.fillRect(392,124,32,24);
    g.fillStyle=prodCols[1];g.fillRect(392,124,32,8);
    /* cartaz de preço na vitrine */
    g.save();g.translate(64,52);g.rotate(-0.07);
    g.fillStyle='#fff8e2';g.fillRect(-34,-24,68,48);
    g.fillStyle='#d83a5a';g.font='900 19px Arial';g.textAlign='center';
    g.fillText('OFERTA',0,-2);
    g.fillStyle='#2a2a34';g.font='900 15px Arial';
    g.fillText('-30%',0,17);g.restore();
  });
}
function buildShops(){
  /* fachadas que encaram avenida: colisor de prédio com a lateral
     perto da pista. Vitrine encosta nessa parede, virada pra rua. */
  var candidates=[];
  colliders.forEach(function(c){
    if(c.hw<6.5||c.hw>11||c.hd<6.5||c.hd>11)return;
    if(Math.abs(c.x)>150||c.z<-105||c.z>105)return;
    if(dist2d(c.x,c.z,PLAZA.x,PLAZA.z)<26)return;
    if(dist2d(c.x,c.z,MANSION.x,MANSION.z)<30)return;
    var best=null;
    AVENUES.forEach(function(av){
      [-1,1].forEach(function(sd){
        var edge=c.x+sd*c.hw;
        var gap=Math.abs(edge-av);
        if(gap>8.5&&gap<14.5&&(!best||gap<best.gap))
          best={av:av,side:sd,gap:gap,edge:edge};
      });
    });
    if(best)candidates.push({c:c,side:best.side,edge:best.edge,
      score:dist2d(c.x,c.z,-5,17)});
  });
  candidates.sort(function(a,b){return a.score-b.score;});
  var chosen=[];
  candidates.forEach(function(cd){
    if(chosen.length>=SHOP_DEFS.length)return;
    var ok=chosen.every(function(o){
      return dist2d(cd.c.x,cd.c.z,o.c.x,o.c.z)>34;
    });
    if(ok)chosen.push(cd);
  });
  chosen.forEach(function(cd,idx){
    var def=SHOP_DEFS[idx%SHOP_DEFS.length];
    var c=cd.c,sd=cd.side;
    var fx=cd.edge+sd*0.28;               /* plano da vitrine */
    var gy=groundHeight(c.x,c.z);
    var g=new THREE.Group();
    g.position.set(fx,gy,c.z);
    g.rotation.y=sd>0?Math.PI/2:-Math.PI/2; /* frente pra avenida */
    worldGroup.add(g);
    var W=7.2,H=3.1;
    /* interior aceso atrás do vidro */
    var interior=new THREE.Mesh(new THREE.PlaneGeometry(W,H),
      new THREE.MeshBasicMaterial({map:shopInteriorTexture(def)}));
    interior.material.color.setRGB(0.92,0.88,0.82);
    interior.position.set(0,H/2+0.12,0);g.add(interior);
    /* vidro com reflexo diagonal */
    var glass=new THREE.Mesh(new THREE.PlaneGeometry(W,H),
      new THREE.MeshBasicMaterial({color:0xbfe4f4,transparent:true,opacity:0.16,
        depthWrite:false}));
    glass.position.set(0,H/2+0.12,0.10);glass.renderOrder=3;g.add(glass);
    var shineTex=canvasTex(256,128,function(gg){
      gg.clearRect(0,0,256,128);
      gg.fillStyle='rgba(255,255,255,.20)';
      gg.beginPath();gg.moveTo(30,128);gg.lineTo(120,0);gg.lineTo(168,0);
      gg.lineTo(78,128);gg.closePath();gg.fill();
      gg.fillStyle='rgba(255,255,255,.10)';
      gg.beginPath();gg.moveTo(150,128);gg.lineTo(225,0);gg.lineTo(248,0);
      gg.lineTo(176,128);gg.closePath();gg.fill();
    });
    shineTex.wrapS=shineTex.wrapT=THREE.ClampToEdgeWrapping;
    var shine=new THREE.Mesh(new THREE.PlaneGeometry(W,H),
      new THREE.MeshBasicMaterial({map:shineTex,transparent:true,depthWrite:false}));
    shine.position.set(0,H/2+0.12,0.115);shine.renderOrder=4;g.add(shine);
    /* moldura + caixilhos + porta */
    var frameMat=stdMat(0x2c2438,0.55,0.25);
    [[0,H+0.20,W+0.24,0.18],[0,0.06,W+0.24,0.14]].forEach(function(fr){
      var bar=new THREE.Mesh(new THREE.BoxGeometry(fr[2],fr[3],0.16),frameMat);
      bar.position.set(fr[0],fr[1],0.08);bar.castShadow=true;g.add(bar);
    });
    [-W/2,-W/6,W/6,W/2].forEach(function(mx){
      var mull=new THREE.Mesh(new THREE.BoxGeometry(0.10,H,0.14),frameMat);
      mull.position.set(mx,H/2+0.12,0.08);g.add(mull);
    });
    var door=new THREE.Mesh(new THREE.BoxGeometry(1.05,H-0.15,0.10),
      stdMat(0x3a4a5e,0.35,0.3));
    door.position.set(W/2-0.72,H/2+0.10,0.13);g.add(door);
    var knob=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),stdMat(0xd8b25a,0.3,0.9));
    knob.position.set(W/2-1.12,1.45,0.20);g.add(knob);
    /* plaquinha ABERTO pendurada no vidro */
    var openTex=canvasTex(160,72,function(gg){
      gg.fillStyle='#1c2432';gg.fillRect(0,0,160,72);
      gg.strokeStyle='#2effc4';gg.lineWidth=4;gg.strokeRect(4,4,152,64);
      gg.fillStyle='#2effc4';gg.font='900 34px Arial';gg.textAlign='center';
      gg.fillText('ABERTO',80,48);
    });
    openTex.wrapS=openTex.wrapT=THREE.ClampToEdgeWrapping;
    var openSign=new THREE.Mesh(new THREE.PlaneGeometry(0.72,0.33),
      new THREE.MeshBasicMaterial({map:openTex}));
    openSign.material.color.setRGB(1.25,1.25,1.25);
    openSign.position.set(-W/2+1.0,2.15,0.16);openSign.rotation.z=0.045;g.add(openSign);
    /* toldo listrado inclinado */
    var awn=new THREE.Mesh(new THREE.BoxGeometry(W+0.5,0.09,1.55),awningMat(def.awn));
    awn.position.set(0,H+0.42,0.72);awn.rotation.x=0.42;awn.castShadow=true;g.add(awn);
    var awnEdge=new THREE.Mesh(new THREE.BoxGeometry(W+0.5,0.34,0.05),awningMat(def.awn));
    awnEdge.position.set(0,H+0.13,1.38);g.add(awnEdge);
    SWING_AWNINGS.push({awn:awn,edge:awnEdge,sign:openSign,x:fx,z:c.z,phase:idx*1.37}); /* item 59 */
    /* letreiro neon com nome, fundo sólido e halo à noite */
    var signW=Math.min(W+0.6,def.name.length*0.52);
    var signBack=new THREE.Mesh(new THREE.BoxGeometry(signW+0.3,1.15,0.18),
      stdMat(0x1c1430,0.6,0.3));
    signBack.position.set(0,H+1.25,0.22);signBack.castShadow=true;g.add(signBack);
    var signMat=new THREE.MeshBasicMaterial({
      map:neonSignTexture(def.name,def.color,false),transparent:true});
    signMat.color.setRGB(1.55,1.55,1.55);
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(signW,signW/4),signMat);
    sign.position.set(0,H+1.25,0.33);g.add(sign);
    neonSignPts.push({x:fx+sd*0.5,y:gy+H+1.25,z:c.z});
    /* brilho quente vazando da vitrine (cresce à noite) */
    var glowMat=new THREE.MeshBasicMaterial({color:0xffc98a,transparent:true,
      opacity:0.05,depthWrite:false,blending:THREE.AdditiveBlending});
    var glow=new THREE.Mesh(new THREE.PlaneGeometry(W+1.6,H+1.2),glowMat);
    glow.position.set(0,H/2+0.2,0.55);glow.renderOrder=5;g.add(glow);
    /* vasinhos/plaquinha na calçada em frente */
    [-W/2+0.5,W/2-0.5].forEach(function(px){
      var pot=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.18,0.42,10),
        stdMat(0xb85a3a,0.85));
      pot.position.set(px,0.21,0.85);pot.castShadow=true;g.add(pot);
      var bush=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,8),stdMat(0x2e7a4a,0.95));
      bush.scale.y=0.8;bush.position.set(px,0.62,0.85);bush.castShadow=true;g.add(bush);
    });
    var blob=makeBlob(W+0.6,1.7,0.30);
    blob.position.set(0,0.045,0.55);g.add(blob);
    lodRegister(g,{x:fx,z:c.z,near:170,hideOnly:true});
    /* colisor fino: vidro não se atravessa */
    colliders.push({x:fx+sd*0.15,z:c.z,hw:0.42,hd:W/2});
    URBAN.shops.push({group:g,def:def,glowMat:glowMat,signMat:signMat,
      interiorMat:interior.material,x:fx,z:c.z,flicker:idx===1});
  });
}
function updateShops(dt,time){
  var night=urbanNight();
  URBAN.shops.forEach(function(shop){
    var d=dist2d(shop.x,shop.z,P.x,P.z);
    if(d>190)return;
    shop.glowMat.opacity=0.04+night*0.30;
    var warm=0.82+night*0.38;
    shop.interiorMat.color.setRGB(warm,warm*0.96,warm*0.90);
    /* neon do CAFÉ NEON pisca de vez em quando, igual letreiro velho */
    if(shop.flicker){
      var buzz=Math.sin(time*23.7)+Math.sin(time*7.3);
      var on=(Math.sin(time*0.37)>0.86&&buzz>0.4)?0.35:1;
      var v=1.55*on*(0.75+night*0.45);
      shop.signMat.color.setRGB(v,v,v);
    }else{
      var v2=1.55*(0.72+night*0.5);
      shop.signMat.color.setRGB(v2,v2,v2);
    }
  });
}

/* ---------- montagem + tick geral ---------- */
function buildUrbanLife(){
  if(URBAN.built)return;
  URBAN.built=true;
  buildPigeons();
  buildDoves();
  buildAnimals();
  buildPedLife();
  buildShops();
}
function updateUrbanLife(dt,time){
  if(!URBAN.built)buildUrbanLife();
  var mode=urbanMode();
  var counts=urbanCounts(mode,!!PERF.weak,!!PERF.mid);
  var key=mode+'|'+counts.pigeons+'|'+counts.dogs;
  if(key!==URBAN.countsKey){
    URBAN.countsKey=key;
    if(mode==='off'){
      URBAN.pigeons.forEach(function(b){b.mesh.visible=false;});
      URBAN.doves.forEach(function(b){b.mesh.visible=false;});
      URBAN.dogs.forEach(function(b){b.mesh.visible=false;});
      URBAN.cats.forEach(function(b){b.mesh.visible=false;});
    }
  }
  if(mode==='off')return;
  updateBirds(dt,time,counts);
  updateAnimals(dt,time,counts);
  updatePedLife(dt,time);
  updateShops(dt,time);
}
buildUrbanLife();
