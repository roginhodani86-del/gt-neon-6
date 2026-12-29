/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 23
   Rodada do diretor de 2026-12-25 (itens 16–25 da lista):
     ITEM 16 — semáforo de pedestre certo (boneco/mão/contagem)
     ITEM 17 — trânsito buzina e xinga
     ITEM 18 — motorista desvia (de carro parado, pedestre, prego)
     ITEM 19 — moto empina e corta giro
     ITEM 20 — caminhão de carga com lona
     ITEM 21 — ônibus que para e gente desce/sobe
     ITEM 22 — metrô elevado (Metromover) cruzando a avenida
     ITEM 23 — barco navegando com esteira de espuma
     ITEM 24 — holofote do helicóptero varrendo a rua
     ITEM 25 — cão policial K9 + faixa de pregos sinalizada
   Carregado pelo index.html depois do 22 (escopo global).
   Só muda o que o diretor pediu: nada de sistema fora da lista.
   Sons: só amostras REAIS já existentes (horn.mp3 do trânsito,
   dog.mp3 do K9, engine.mp3 nos cortes de giro) — nenhum som
   sintetizado novo; a buzina dual-tone continua só do jogador.
   Referências pesquisadas antes da rodada: fases do semáforo
   de pedestre (MUTCD: boneco andando = pode começar; mão
   piscando + contagem = não começa, termina quem já está na
   faixa; mão fixa = espera) e IA de trânsito por percepção/
   previsão (freia/desvia antes do encontro, não depois).
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
/* ciclo do cruzamento já existente: 9 s (verde 4, amarelo 1,
   vermelho 4). Pedestre atravessa com o carro parado no
   vermelho: boneco firme no começo, mão piscando com contagem
   no fim, mão fixa no resto. */
function tvPedPhase(vehiclePhaseT){
  /* vehiclePhaseT = (tempo+offset) % 9, igual ao trafficPhase */
  var ph=((vehiclePhaseT%9)+9)%9;
  if(ph>=5&&ph<7.2)return{state:'walk',count:Math.ceil(9-ph)};
  if(ph>=7.2)return{state:'flash',count:Math.ceil(9-ph)};
  return{state:'stop',count:0};
}
/* buzina do trânsito por tipo: grave no pesado, aguda na moto
   (amostra real horn.mp3, só muda a rotação da gravação) */
function tvHornRate(type){
  return{moto:1.38,sport:1.12,sedan:1,taxi:1.05,pickup:0.86,
    food:0.74,tow:0.72,truck:0.68,bus:0.7,police:1.02}[type]||1;
}
/* motorista só desvia se há espaço do lado e velocidade pra
   manobra valer a pena; devolve o lado (-1/0/1) */
function tvSwerveSide(speed,clearLeft,clearRight,prefer){
  if(speed<4)return 0;
  if(prefer<0&&clearLeft)return-1;
  if(prefer>0&&clearRight)return 1;
  if(clearRight)return 1;
  if(clearLeft)return-1;
  return 0;
}
/* empinada: sobe suave, segura, desce suave (0..1) */
function tvWheelieCurve(t,dur){
  if(t<=0||t>=dur)return 0;
  var up=Math.min(1,t/0.55),down=Math.min(1,(dur-t)/0.7);
  var k=Math.min(up,down);
  return k*k*(3-2*k);
}
/* contagem do ônibus/trem: parado só com velocidade ~0 */
function tvDoorTarget(speed,stopped){
  return(stopped&&Math.abs(speed)<0.45)?1:0;
}
function tvMode(){
  return(typeof SETTINGS!=='undefined'&&SETTINGS.transitLife)||'auto';
}
function tvSound(name,x,z,baseVol,rate,maxDur){
  if(typeof playSample!=='function')return;
  var d=dist2d(x,z,P.x,P.z);
  if(d>70)return;
  var vol=baseVol*clamp(1-d/70,0,1);
  if(vol<0.012)return;
  if(P.inCar)vol*=0.55; /* dentro do carro chega abafado */
  playSample(name,vol,false,0.01,0,rate||1,maxDur||0);
}
var TV={built:false,pedSignals:[],bubbles:[],honkGlobalCd:0,
  trucks:[],bus:null,busStops:[],busPeople:[],train:null,
  boats:[],wakePool:[],wakeIdx:0,k9:null,k9Cd:8,spikeWarnedFor:null,
  dustPool:[],dustIdx:0,motoHintShown:false};

/* balão de fala do motorista (xingamento do item 17) */
var TV_BUBBLE_TEX={};
function tvBubbleTex(text){
  if(TV_BUBBLE_TEX[text])return TV_BUBBLE_TEX[text];
  var tex=canvasTex(512,128,function(g){
    g.clearRect(0,0,512,128);
    g.fillStyle='rgba(255,255,255,0.95)';
    g.beginPath();
    if(g.roundRect)g.roundRect(10,8,492,78,22);else g.rect(10,8,492,78);
    g.fill();
    g.beginPath();g.moveTo(232,84);g.lineTo(256,122);g.lineTo(284,84);
    g.closePath();g.fill();
    g.fillStyle='#23233a';g.font='bold 44px Arial';g.textAlign='center';
    g.textBaseline='middle';g.fillText(text,256,48);
  });
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  TV_BUBBLE_TEX[text]=tex;return tex;
}
function tvSay(car,text){
  if(!car||!car.mesh)return;
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({
    map:tvBubbleTex(text),transparent:true,opacity:0,depthWrite:false}));
  var h=(car.dims?car.dims.height:1.5)+1.15;
  sp.scale.set(3.4,0.85,1);sp.position.set(0,h,0);
  car.mesh.add(sp);
  TV.bubbles.push({sp:sp,car:car,t:0,dur:2.3});
}
function tvUpdateBubbles(dt){
  for(var i=TV.bubbles.length-1;i>=0;i--){
    var b=TV.bubbles[i];b.t+=dt;
    var k=b.t<0.18?b.t/0.18:(b.t>b.dur-0.4?Math.max(0,(b.dur-b.t)/0.4):1);
    b.sp.material.opacity=k*0.96;
    b.sp.position.y=((b.car.dims?b.car.dims.height:1.5)+1.15)+Math.sin(b.t*5)*0.05;
    if(b.t>=b.dur){
      if(b.sp.parent)b.sp.parent.remove(b.sp);
      b.sp.material.dispose();TV.bubbles.splice(i,1);
    }
  }
}

/* ============================================================
   ITEM 16 — SEMÁFORO DE PEDESTRE CERTO
   Em cada cruzamento com semáforo: caixa de pedestre no poste
   (boneco verde andando / mão vermelha / contagem regressiva
   no piscante), faixa de zebra nas 4 travessias e pedestre que
   ESPERA na calçada com a mão fixa, atravessa no boneco e
   apressa o passo se a contagem estiver acabando no meio.
   ============================================================ */
function tvPedIconTex(kind){
  return canvasTex(96,96,function(g){
    g.clearRect(0,0,96,96);
    g.fillStyle='#101018';g.fillRect(0,0,96,96);
    if(kind==='walk'){
      g.strokeStyle='#2eff8a';g.fillStyle='#2eff8a';g.lineWidth=9;
      g.lineCap='round';
      g.beginPath();g.arc(52,16,9,0,6.29);g.fill();          /* cabeça */
      g.beginPath();g.moveTo(50,28);g.lineTo(44,52);g.stroke(); /* tronco */
      g.beginPath();g.moveTo(48,36);g.lineTo(30,48);g.stroke(); /* braço trás */
      g.beginPath();g.moveTo(48,36);g.lineTo(66,44);g.stroke(); /* braço frente */
      g.beginPath();g.moveTo(44,52);g.lineTo(62,66);g.lineTo(64,86);g.stroke();
      g.beginPath();g.moveTo(44,52);g.lineTo(30,68);g.lineTo(24,86);g.stroke();
    }else{
      g.fillStyle='#ff5a3c';
      g.beginPath();
      if(g.roundRect)g.roundRect(30,38,38,42,10);else g.rect(30,38,38,42);
      g.fill();                                              /* palma */
      [32,43,54,65].forEach(function(x){                     /* dedos */
        g.beginPath();
        if(g.roundRect)g.roundRect(x-4,12,9,32,4);else g.rect(x-4,12,9,32);
        g.fill();
      });
      g.save();g.translate(28,58);g.rotate(-0.7);            /* polegar */
      g.beginPath();
      if(g.roundRect)g.roundRect(-5,-4,26,10,5);else g.rect(-5,-4,26,10);
      g.fill();g.restore();
    }
  });
}
var TV_WALK_TEX=null,TV_STOP_TEX=null;
function buildPedSignals(){
  TV_WALK_TEX=tvPedIconTex('walk');TV_STOP_TEX=tvPedIconTex('stop');
  var zebraMat=new THREE.MeshBasicMaterial({color:0xf4f6f8,transparent:true,
    opacity:0.72,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  trafficLights.forEach(function(tl){
    var cx=tl.cx,cz=tl.cz;
    /* caixa de pedestre no poste, virada pra travessia */
    var g=new THREE.Group();
    g.position.set(tl.x,0,tl.z);
    g.rotation.y=Math.atan2(cx-tl.x,cz-tl.z);
    box(0.62,0.78,0.22,stdMat(0x22222c,0.6),0,2.85,0.30,g);
    var icon=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.5),
      new THREE.MeshBasicMaterial({map:TV_STOP_TEX,transparent:true}));
    icon.position.set(0,3.02,0.42);g.add(icon);
    /* contagem: canvas pequeno, redesenha só quando o número muda */
    var cv=document.createElement('canvas');cv.width=96;cv.height=64;
    var ctex=new THREE.CanvasTexture(cv);
    var count=new THREE.Mesh(new THREE.PlaneGeometry(0.44,0.3),
      new THREE.MeshBasicMaterial({map:ctex,transparent:true}));
    count.position.set(0,2.58,0.42);g.add(count);
    /* botão de travessia com plaquinha (detalhe que se lê de perto) */
    box(0.16,0.24,0.1,stdMat(0x3a3a4a,0.5,0.4),0,1.25,0.22,g);
    var btn=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,0.04,12),
      new THREE.MeshBasicMaterial({color:0xffd23e}));
    btn.rotation.x=Math.PI/2;btn.position.set(0,1.25,0.29);g.add(btn);
    worldGroup.add(g);
    TV.pedSignals.push({tl:tl,icon:icon,count:count,cv:cv,ctex:ctex,
      lastCount:-1,lastState:'',x:tl.x,z:tl.z,cx:cx,cz:cz});
    /* zebra nas 4 travessias do cruzamento */
    [-8.8,8.8].forEach(function(off){
      for(var i=-3;i<=3;i++){
        var b1=new THREE.Mesh(new THREE.PlaneGeometry(0.72,3.1),zebraMat);
        b1.rotation.x=-Math.PI/2;
        b1.position.set(cx+i*1.65,groundHeight(cx+i*1.65,cz+off)+0.07,cz+off);
        b1.renderOrder=2;worldGroup.add(b1);
        var b2=new THREE.Mesh(new THREE.PlaneGeometry(3.1,0.72),zebraMat);
        b2.rotation.x=-Math.PI/2;
        b2.position.set(cx+off,groundHeight(cx+off,cz+i*1.65)+0.07,cz+i*1.65);
        b2.renderOrder=2;worldGroup.add(b2);
      }
    });
  });
}
function tvDrawCount(sig,n){
  if(sig.lastCount===n)return;
  sig.lastCount=n;
  var g=sig.cv.getContext('2d');
  g.clearRect(0,0,96,64);
  g.fillStyle='#101018';g.fillRect(0,0,96,64);
  if(n>0){
    g.fillStyle='#ffb03a';g.font='bold 52px Arial';
    g.textAlign='center';g.textBaseline='middle';
    g.fillText(String(n),48,34);
  }
  sig.ctex.needsUpdate=true;
}
/* pedestre na boca da faixa: espera / atravessa / apressa */
function tvPedCrossing(dt,time){
  TV.pedSignals.forEach(function(sig){
    var ph=tvPedPhase(time+sig.tl.off);
    var near=dist2d(sig.cx,sig.cz,P.x,P.z)<120;
    if(near){
      if(ph.state!==sig.lastState){
        sig.lastState=ph.state;
        sig.icon.material.map=(ph.state==='walk')?TV_WALK_TEX:TV_STOP_TEX;
        sig.icon.material.needsUpdate=true;
      }
      /* mão piscando no fim da travessia, contagem do lado */
      sig.icon.visible=!(ph.state==='flash'&&(time%0.9)<0.45);
      tvDrawCount(sig,ph.state==='stop'?0:ph.count);
      sig.count.visible=ph.state!=='stop';
    }
    sig._phase=ph;
  });
  if(typeof peds==='undefined')return;
  peds.forEach(function(ped){
    if(ped.isCop||ped.densityOff||ped.state!=='walk')return;
    var m=ped.mesh,px=m.position.x,pz=m.position.z;
    if(dist2d(px,pz,P.x,P.z)>95){ /* longe: devolve a velocidade */
      if(ped._tvWait){ped._tvWait=false;ped.speed=ped._tvBaseSpeed||ped.speed;}
      return;
    }
    if(ped._tvBaseSpeed===undefined)ped._tvBaseSpeed=ped.speed;
    var sig=null;
    for(var i=0;i<TV.pedSignals.length;i++){
      var s=TV.pedSignals[i];
      if(Math.abs(px-s.cx)<10.5&&Math.abs(pz-s.cz)<10.5){sig=s;break;}
    }
    if(!sig){
      if(ped._tvWait||ped._tvHurry){
        ped._tvWait=false;ped._tvHurry=false;ped.speed=ped._tvBaseSpeed;
      }
      ped._tvCrossing=false;return;
    }
    /* dentro da caixa do cruzamento = atravessando */
    var inBox=Math.abs(px-sig.cx)<7.6&&Math.abs(pz-sig.cz)<7.6;
    var ph=sig._phase||tvPedPhase(time+sig.tl.off);
    if(inBox){
      ped._tvCrossing=true;ped._tvWait=false;
      if(ph.state==='flash'){ /* contagem acabando: apressa */
        ped._tvHurry=true;ped.speed=ped._tvBaseSpeed*1.65;
      }else if(ped._tvHurry){ped._tvHurry=false;ped.speed=ped._tvBaseSpeed;}
      return;
    }
    ped._tvCrossing=false;
    /* na boca da faixa, indo entrar, com mão fixa: espera na calçada.
       Só segura quem está de fato a caminho da travessia (destino
       do outro lado), não quem só passa pela esquina. */
    var dest=ped.dest;
    var headingIn=dest&&Math.abs(dest.x-sig.cx)<12&&Math.abs(dest.z-sig.cz)<12;
    var approaching=dist2d(px,pz,sig.cx,sig.cz)<10.2;
    if(ph.state==='stop'&&approaching&&headingIn){
      if(!ped._tvWait){ped._tvWait=true;}
      ped.speed=0.02;
      /* olha pros carros enquanto espera */
      ped.heading=angleLerp(ped.heading,
        Math.atan2(sig.cx-px,sig.cz-pz),1-Math.pow(0.001,dt));
    }else if(ped._tvWait){
      ped._tvWait=false;ped.speed=ped._tvBaseSpeed;
    }
  });
}

/* ============================================================
   ITEM 17 — TRÂNSITO BUZINA E XINGA
   Motorista preso atrás de carro parado (sem ser semáforo
   vermelho), fechado pelo jogador ou com pedestre na frente
   buzina de verdade (horn.mp3 real, tom por tipo de veículo)
   e solta um xingamento em balãozinho. Trava global pra não
   virar orquestra: uma buzina por vez, com respiro.
   ============================================================ */
var TV_SHOUTS=['SAI DA FRENTE!','ANDA LOGO, PARCEIRO!','TÁ DORMINDO?!',
  'OLHA A PISTA, FERA!','Ô, MALUCO!','BORA, BORA!','QUE ISSO, CARA?!'];
var TV_SHOUTS_PED=['OLHA POR ONDE ANDA!','SAI DA RUA!','QUER MORRER?!'];
function tvHonk(car,shouts,long){
  if(TV.honkGlobalCd>0||(car._tvHonkCd||0)>0)return false;
  var d=dist2d(car.x,car.z,P.x,P.z);
  if(d>65)return false;
  TV.honkGlobalCd=0.85;
  car._tvHonkCd=rand(4.5,9);
  tvSound('horn',car.x,car.z,long?0.62:0.5,tvHornRate(car.type),
    long?1.15:0.55);
  if(d<38&&Math.random()<0.78)tvSay(car,pick(shouts||TV_SHOUTS));
  return true;
}
/* o que está bem na frente do carro (cone estreito à frente) */
function tvAhead(car,dist){
  var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
  var best=null,bestD=dist;
  cars.forEach(function(o){
    if(o===car||o.wrecked)return;
    var dx=o.x-car.x,dz=o.z-car.z;
    var along=dx*fx+dz*fz;
    if(along<2.2||along>dist)return;
    var side=Math.abs(dx*fz-dz*fx);
    if(side<2.0&&along<bestD){bestD=along;best={kind:'car',car:o,along:along,side:dx*fz-dz*fx};}
  });
  if(!P.inCar&&!P.dead){
    var pdx=P.x-car.x,pdz=P.z-car.z;
    var pAlong=pdx*fx+pdz*fz;
    if(pAlong>2&&pAlong<bestD&&Math.abs(pdx*fz-pdz*fx)<1.7)
      best={kind:'playerFoot',along:pAlong,side:pdx*fz-pdz*fx};
  }
  if(typeof peds!=='undefined'){
    for(var i=0;i<peds.length;i++){
      var ped=peds[i];
      if(ped.densityOff||ped.state==='down')continue;
      var dx2=ped.mesh.position.x-car.x,dz2=ped.mesh.position.z-car.z;
      var along2=dx2*fx+dz2*fz;
      if(along2>2&&along2<bestD&&Math.abs(dx2*fz-dz2*fx)<1.6){
        bestD=along2;best={kind:'ped',ped:ped,along:along2,side:dx2*fz-dz2*fx};
      }
    }
  }
  return best;
}
function tvTrafficHonk(dt,time){
  TV.honkGlobalCd=Math.max(0,TV.honkGlobalCd-dt);
  cars.forEach(function(car){
    car._tvHonkCd=Math.max(0,(car._tvHonkCd||0)-dt);
    if(car.mode!=='traffic'||car.wrecked||P.inCar===car)return;
    if(dist2d(car.x,car.z,P.x,P.z)>70)return;
    var ahead=tvAhead(car,11);
    /* preso atrás de alguém parado, sem semáforo vermelho na frente */
    var lightStop=(typeof trafficLightStop==='function')
      ?trafficLightStop(car,time):null;
    var blockedByLight=(lightStop!==null&&lightStop<1);
    if(ahead&&Math.abs(car.speed)<1.4&&!blockedByLight){
      var obstacleStopped=ahead.kind!=='car'
        ||Math.abs(ahead.car.speed)<1.2;
      if(obstacleStopped){
        car._tvBlockedT=(car._tvBlockedT||0)+dt;
        if(car._tvBlockedT>1.25){
          var isPlayer=ahead.kind==='playerFoot'
            ||(ahead.kind==='car'&&ahead.car===P.inCar);
          if(tvHonk(car,ahead.kind==='ped'||ahead.kind==='playerFoot'
              ?TV_SHOUTS_PED:TV_SHOUTS,isPlayer&&car._tvBlockedT>3.2))
            car._tvBlockedT=rand(0.4,1.4); /* continua preso: buzina de novo depois */
        }
      }else car._tvBlockedT=0;
    }else car._tvBlockedT=0;
    /* fechada do jogador: passou raspando ou cortou na frente */
    if(P.inCar&&Math.abs(P.inCar.speed)>9&&Math.abs(car.speed)>3){
      var d=dist2d(car.x,car.z,P.x,P.z);
      if(d<7.5){
        var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
        var along=(P.x-car.x)*fx+(P.z-car.z)*fz;
        if(along>0&&along<7.5&&tvHonk(car,TV_SHOUTS,true))
          car._tvBlockedT=0;
      }
    }
  });
}

/* ============================================================
   ITEM 18 — MOTORISTA DESVIA
   Viu carro parado, pedestre ou faixa de pregos na frente com
   velocidade: confere o lado livre (sem prédio, sem outro
   carro) e joga o carro pro lado em arco, voltando pra faixa
   pela rota normal. Sem lado livre, freia — nunca atravessa
   prédio nem atropela de propósito.
   ============================================================ */
function tvSideClear(car,side){
  var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
  var rx=fz*side,rz=-fx*side; /* direita do carro = (fz,-fx) */
  for(var k=1;k<=3;k++){
    var px=car.x+fx*(3+k*3.2)+rx*3.4;
    var pz=car.z+fz*(3+k*3.2)+rz*3.4;
    if(typeof pointInCollider==='function'&&pointInCollider(px,pz,1.5))
      return false;
    for(var i=0;i<cars.length;i++){
      var o=cars[i];
      if(o!==car&&dist2d(px,pz,o.x,o.z)<2.9)return false;
    }
    if(!P.inCar&&dist2d(px,pz,P.x,P.z)<2.6)return false;
  }
  return true;
}
function tvTrafficSwerve(dt,time){
  cars.forEach(function(car){
    if(car.mode!=='traffic'||car.wrecked||P.inCar===car)return;
    car._tvSwerveCd=Math.max(0,(car._tvSwerveCd||0)-dt);
    if(car._tvSwerveT>0){
      /* arco do desvio: vira e desloca pro lado, a rota puxa de volta */
      car._tvSwerveT-=dt;
      var side=car._tvSwerveSide||1;
      var k=clamp(Math.abs(car.speed)/11,0.35,1);
      car.heading+=side*dt*0.62*k;
      var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
      car.x+=fz*side*dt*Math.min(2.6,Math.abs(car.speed)*0.24);
      car.z+=-fx*side*dt*Math.min(2.6,Math.abs(car.speed)*0.24);
      car.mesh.rotation.z+=(car.mesh.rotation.z||0)*0+side*0.045; /* balanço da carroceria */
      return;
    }
    if(car._tvSwerveCd>0||Math.abs(car.speed)<4.5)return;
    if(dist2d(car.x,car.z,P.x,P.z)>135)return;
    var look=clamp(Math.abs(car.speed)*1.55,11,23); /* percebe antes, desvia sem susto */
    var ahead=tvAhead(car,look);
    var obstacle=null;
    if(ahead){
      if(ahead.kind==='car'&&Math.abs(ahead.car.speed)<Math.abs(car.speed)*0.45)
        obstacle=ahead;
      else if(ahead.kind!=='car')obstacle=ahead;
    }
    /* faixa de pregos na frente também é obstáculo (item 25) */
    if(!obstacle&&typeof spikeStrip!=='undefined'&&spikeStrip){
      var sfx2=Math.sin(car.heading),sfz=Math.cos(car.heading);
      var sdx=spikeStrip.x-car.x,sdz=spikeStrip.z-car.z;
      var sAlong=sdx*sfx2+sdz*sfz;
      if(sAlong>3&&sAlong<look&&Math.abs(sdx*sfz-sdz*sfx2)<3.4)
        obstacle={kind:'spikes',along:sAlong,side:sdx*sfz-sdz*sfx2};
    }
    if(!obstacle)return;
    var prefer=obstacle.side>0?-1:1; /* desvia pro lado contrário */
    var side2=tvSwerveSide(Math.abs(car.speed),
      tvSideClear(car,-1),tvSideClear(car,1),prefer);
    if(!side2){
      /* sem lado livre: freia forte em vez de bater */
      car.speed=lerp(car.speed,Math.min(car.speed,2.2),1-Math.pow(0.001,dt));
      return;
    }
    car._tvSwerveSide=side2;
    car._tvSwerveT=clamp(7.5/Math.max(5,Math.abs(car.speed)),0.55,1.15);
    car._tvSwerveCd=rand(3.5,6);
    if(obstacle.kind==='ped'||obstacle.kind==='playerFoot')
      tvHonk(car,TV_SHOUTS_PED,false);
    else if(Math.random()<0.3&&dist2d(car.x,car.z,P.x,P.z)<34)
      tvSay(car,pick(['OPA!','CUIDADO!','SEGURA!']));
  });
}

/* ============================================================
   ITEM 19 — MOTO EMPINA E CORTA GIRO
   Motociclista do trânsito empina em reta livre de vez em
   quando e corta giro parado no semáforo (amostra real do
   motor em fatias curtas, giro subindo). Jogador na moto:
   Shift + acelerador empina; parado acelerando corta giro.
   ============================================================ */
function tvRevSlice(car,rate,vol){
  tvSound('engine',car.x,car.z,vol||0.4,rate,0.22);
}
function tvMotos(dt,time){
  cars.forEach(function(car){
    if(car.type!=='moto'||car.wrecked)return;
    var isPlayer=(P.inCar===car);
    if(!isPlayer&&car.mode!=='traffic'){car._tvWheelie=0;return;}
    if(dist2d(car.x,car.z,P.x,P.z)>120&&!isPlayer)return;
    car._tvWheelieCd=Math.max(0,(car._tvWheelieCd||0)-dt);
    car._tvRevCd=Math.max(0,(car._tvRevCd||0)-dt);
    var speed=Math.abs(car.speed);
    /* --- corta giro parado --- */
    var lightStop=(typeof trafficLightStop==='function'&&!isPlayer)
      ?trafficLightStop(car,time):null;
    var stoppedAtLight=!isPlayer&&speed<0.8&&lightStop!==null&&lightStop<1;
    var playerRev=isPlayer&&speed<1.2&&(keys.KeyW||keys.ArrowUp
      ||(typeof btnFlags!=='undefined'&&btnFlags.gas));
    if((stoppedAtLight&&Math.random()<0.5)||playerRev){
      if(car._tvRevCd<=0){
        car._tvRevCd=playerRev?0.24:rand(0.28,0.6);
        car._tvRevN=((car._tvRevN||0)+1)%4;
        tvRevSlice(car,1.5+car._tvRevN*0.42,playerRev?0.5:0.36);
        car.mesh.position.y+=0.012; /* tremida do giro */
        if(car.occupantGroup)car.occupantGroup.rotation.x=-0.06-car._tvRevN*0.02;
      }
    }else if(car.occupantGroup&&!car._tvWheelieT)
      car.occupantGroup.rotation.x=lerp(car.occupantGroup.rotation.x||0,0,1-Math.pow(0.001,dt));
    /* --- empinada --- */
    if(isPlayer){
      var want=(keys.ShiftLeft||keys.ShiftRight
        ||(typeof btnFlags!=='undefined'&&btnFlags.run))
        &&(keys.KeyW||keys.ArrowUp||(typeof btnFlags!=='undefined'&&btnFlags.gas))
        &&speed>5&&speed<30;
      car._tvWheelie=lerp(car._tvWheelie||0,want?1:0,1-Math.pow(0.004,dt));
      if(want&&!TV.motoHintShown){
        TV.motoHintShown=true;
        toast('🏍️ EMPINOU!','Shift + acelerador segura a moto no grau',2400);
      }
    }else{
      if(!car._tvWheelieT&&car._tvWheelieCd<=0&&speed>8.5&&speed<17
          &&Math.random()<dt*0.05&&!tvAhead(car,16)){
        car._tvWheelieT=0.0001;
        car._tvWheelieDur=rand(1.8,3.2);
      }
      if(car._tvWheelieT){
        car._tvWheelieT+=dt;
        car._tvWheelie=tvWheelieCurve(car._tvWheelieT,car._tvWheelieDur);
        if(car._tvWheelieT>=car._tvWheelieDur){
          car._tvWheelieT=0;car._tvWheelie=0;
          car._tvWheelieCd=rand(9,22);
        }
      }else car._tvWheelie=0;
    }
    var w=car._tvWheelie||0;
    if(w>0.01){
      /* nariz pra cima girando na roda traseira (aprox. pelo centro) */
      car.mesh.rotation.x-=w*0.52;
      car.mesh.position.y+=Math.sin(w*0.52)*0.85;
      if(car.occupantGroup)car.occupantGroup.rotation.x=-w*0.22;
      if(w>0.6&&car._tvRevCd<=0&&!isPlayer){
        car._tvRevCd=0.5;tvRevSlice(car,2.1,0.3);
      }
    }
  });
}

/* ============================================================
   ITEM 20 — CAMINHÃO DE CARGA COM LONA
   Veículo novo de verdade (dá pra roubar e dirigir): cabine
   alta, chassi longo, carroceria com lona amarrada (corda,
   ilhós, aba traseira tremulando com vento/velocidade) ou
   carga aberta de caixas/barris. Anda no trânsito devagar,
   buzina grave, motorista desvia igual aos outros.
   ITEM 21 — ÔNIBUS QUE PARA E GENTE DESCE
   Ônibus urbano na rota: para no ponto (placa + abrigo),
   abre a porta dobrável, passageiro desce e anda pra calçada,
   quem espera sobe, fecha e segue. Letreiro de destino,
   janelas com gente dentro, freio de ar visual (abaixa um
   tiquinho ao parar).
   ============================================================ */
function tvTarpTexture(base,stripe){
  return canvasTex(256,256,function(g){
    g.fillStyle=base;g.fillRect(0,0,256,256);
    g.fillStyle=stripe;
    for(var i=0;i<8;i++)g.fillRect(i*32,0,3,256);      /* costuras */
    g.fillStyle='rgba(0,0,0,0.13)';
    for(var j=0;j<40;j++)g.fillRect(Math.random()*256,Math.random()*256,
      rand(8,42),rand(3,9));                           /* sujeira de estrada */
    g.fillStyle='rgba(255,255,255,0.20)';
    g.font='bold 34px Arial';g.textAlign='center';
    g.fillText('NEON CARGO',128,140);
  });
}
function makeTruck(color,detail,variant){
  var g=vehBase('truck',color,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x1c1c26,0.55,0.4);
  var chrome=stdMat(0xd8e2f0,0.18,1);
  var W=2.35,L=7.6;
  /* chassi + cabine alta na frente */
  box(W*0.82,0.34,L*0.96,trim,0,0.62,0,g);
  box(W,1.05,1.9,paint,0,1.32,2.72,g);                    /* cabine baixa */
  box(W*0.96,0.95,1.72,paint,0,2.28,2.62,g);              /* teto da cabine */
  var shield=box(W*0.86,0.78,0.08,matGlass,0,2.32,3.5,g);shield.castShadow=false;
  [-1,1].forEach(function(sd){
    var win=box(0.06,0.62,1.2,matGlass,sd*(W/2-0.01),2.34,2.66,g);
    win.castShadow=false;
    box(0.05,0.5,0.34,trim,sd*(W/2+0.16),2.3,3.42,g);     /* espelho grande */
    box(0.34,0.08,0.9,chrome,sd*(W/2-0.1),0.52,2.5,g);    /* estribo */
    var stack=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,1.9,10),chrome);
    stack.position.set(sd*(W/2-0.14),2.0,1.62);stack.castShadow=true;g.add(stack);
  });
  box(W*0.9,0.5,0.1,trim,0,1.05,3.7,g);                   /* grade */
  box(W,0.32,0.18,chrome,0,0.55,3.74,g);                  /* para-choque */
  /* carroceria */
  box(W,0.18,4.9,stdMat(0x6a5138,0.9),0,1.02,-1.15,g);    /* assoalho de madeira */
  [-1,1].forEach(function(sd){
    box(0.08,0.72,4.9,paint,sd*(W/2-0.04),1.45,-1.15,g); /* laterais baixas */
    for(var i=0;i<5;i++)
      box(0.1,1.5,0.1,trim,sd*(W/2-0.06),2.1,0.95-i*1.05,g); /* fueiros */
  });
  box(W,0.72,0.08,paint,0,1.45,1.28,g);
  var flap=null,tarpTop=null;
  if(variant==='open'){
    /* carga aberta: caixas, barris e engradados amarrados */
    var crateMats=[stdMat(0xb08954,0.9),stdMat(0x8a6a42,0.9),stdMat(0x4a7a8c,0.8)];
    [[-0.55,0.6,1.0],[0.55,0.55,0.9],[-0.5,-0.5,1.1],[0.5,-0.45,0.85],
     [0,-1.6,1.15],[-0.55,-2.6,0.9],[0.55,-2.6,0.95]].forEach(function(c,i){
      box(c[2],0.82,c[2],crateMats[i%3],c[0],1.52,c[1]-0.9,g);
      box(c[2]+0.04,0.1,c[2]+0.04,trim,c[0],1.96,c[1]-0.9,g).castShadow=false;
    });
    [[-0.72,-3.25],[0.05,-3.3],[0.78,-3.22]].forEach(function(c,i){
      var barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.31,0.31,0.92,14),
        stdMat([0x2e6ea8,0xc23b2e,0x3a8a4a][i],0.55,0.35));
      barrel.position.set(c[0],1.57,c[1]);barrel.castShadow=true;g.add(barrel);
    });
    /* loninha dobrada na frente da carga */
    var rolled=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.24,W*0.9,12),
      new THREE.MeshStandardMaterial({map:tvTarpTexture('#3f6b4f','#2c4f39'),
        roughness:0.95}));
    rolled.rotation.z=Math.PI/2;rolled.position.set(0,2.05,0.95);
    rolled.castShadow=true;g.add(rolled);
  }else{
    /* lona fechada: topo arredondado, cordas e aba traseira */
    var tarpMat=new THREE.MeshStandardMaterial({
      map:tvTarpTexture(variant==='blue'?'#2e5a8c':'#3f6b4f',
        variant==='blue'?'#1f4066':'#2c4f39'),roughness:0.95});
    var body=box(W*0.97,1.35,4.86,tarpMat,0,2.12,-1.15,g);
    tarpTop=new THREE.Mesh(new THREE.CylinderGeometry(W*0.485,W*0.485,4.86,18,1,false,0,Math.PI),
      tarpMat);
    tarpTop.rotation.z=Math.PI/2;tarpTop.rotation.y=Math.PI/2;
    tarpTop.position.set(0,2.79,-1.15);tarpTop.castShadow=true;g.add(tarpTop);
    /* cordas amarrando a lona nos fueiros */
    for(var i2=0;i2<5;i2++){
      var rope=new THREE.Mesh(new THREE.TorusGeometry(W*0.52,0.022,6,22),
        stdMat(0xd8c9a0,0.9));
      rope.position.set(0,2.05,0.95-i2*1.05);
      rope.scale.set(1,1.28,1);rope.castShadow=false;g.add(rope);
    }
    flap=new THREE.Group();flap.position.set(0,2.78,-3.58);g.add(flap);
    var flapMesh=box(W*0.94,1.62,0.05,tarpMat,0,-0.81,0,flap);
    flapMesh.castShadow=true;
    box(W*0.94,0.14,0.07,trim,0,-1.6,0,flap).castShadow=false;
  }
  /* para-lamas, para-barro e faixa refletiva */
  [-1,1].forEach(function(sd){
    box(0.5,0.62,0.06,trim,sd*(W/2-0.28),0.42,-3.62,g);
    var refl=box(0.4,0.1,0.04,new THREE.MeshBasicMaterial({color:0xff3344}),
      sd*(W/2-0.3),0.95,-3.66,g);refl.castShadow=false;
  });
  vehLights(g,W,L,0.78,simple);
  g.userData.wheels=[
    vehWheel(g,-1.02,0.5,2.62,0.5,0.42,simple),vehWheel(g,1.02,0.5,2.62,0.5,0.42,simple),
    vehWheel(g,-1.02,0.5,-1.7,0.5,0.46,simple),vehWheel(g,1.02,0.5,-1.7,0.5,0.46,simple),
    vehWheel(g,-1.02,0.5,-2.85,0.5,0.46,simple),vehWheel(g,1.02,0.5,-2.85,0.5,0.46,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:3.15};
  g.userData.exhaust=[[1.0,2.9,1.62]];
  g.userData.tvFlap=flap;g.userData.tvTarpTop=tarpTop;
  if(g.userData.blob)g.userData.blob.scale.set(1.25,1.5,1);
  return g;
}
function makeBus(color,detail){
  var g=vehBase('bus',color,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x1c1c26,0.55,0.4);
  var W=2.5,L=10.4;
  box(W,1.5,L,paint,0,1.28,0,g);                          /* saia */
  box(W*0.98,1.25,L*0.99,stdMat(0xf2f4f6,0.4,0.15),0,2.62,0,g); /* teto claro */
  /* faixa de janelas com gente dentro (silhuetas) */
  var winMat=new THREE.MeshStandardMaterial({color:0x1e3a52,roughness:0.16,
    metalness:0.4,transparent:true,opacity:0.82});
  [-1,1].forEach(function(sd){
    var band=box(0.06,0.92,L*0.86,winMat,sd*(W/2-0.01),2.62,-0.25,g);
    band.castShadow=false;
    for(var i=0;i<7;i++){
      box(0.07,0.98,0.09,trim,sd*(W/2-0.01),2.62,3.6-i*1.28,g).castShadow=false;
      if(i%2===0){ /* cabeça de passageiro na janela */
        var head=new THREE.Mesh(new THREE.SphereGeometry(0.17,10,8),
          stdMat(pick([0xf0c8a0,0x8a5a3c,0xd89a6a,0x6e4630]),0.85));
        head.position.set(sd*(W/2-0.22),2.52,3.0-i*1.28);g.add(head);
        box(0.3,0.42,0.4,stdMat(pick([0xff2e88,0x22d3ee,0xffd23e,0x37e08b]),0.9),
          sd*(W/2-0.24),2.12,3.0-i*1.28,g).castShadow=false;
      }
    }
    box(0.05,0.34,L*0.9,new THREE.MeshBasicMaterial({color:0xffd23e}),
      sd*(W/2+0.01),1.72,0,g).castShadow=false;           /* faixa da empresa */
  });
  var shield=box(W*0.88,1.15,0.08,winMat,0,2.5,L/2+0.01,g);shield.castShadow=false;
  box(W*0.88,0.9,0.08,winMat,0,2.55,-L/2-0.01,g).castShadow=false;
  /* letreiro de destino */
  var destTex=canvasTex(512,72,function(c){
    c.fillStyle='#14141c';c.fillRect(0,0,512,72);
    c.fillStyle='#ffb03a';c.font='bold 44px Arial';c.textAlign='center';
    c.textBaseline='middle';c.fillText('102 • PRAIA NEON',256,38);
  });
  var dest=new THREE.Mesh(new THREE.PlaneGeometry(1.9,0.27),
    new THREE.MeshBasicMaterial({map:destTex}));
  dest.position.set(0,3.32,L/2+0.03);g.add(dest);
  var sideTex=canvasTex(512,96,function(c){
    c.clearRect(0,0,512,96);
    c.fillStyle='#ffffff';c.font='bold 58px Arial';c.textAlign='center';
    c.textBaseline='middle';c.fillText('NEON TRANS',256,50);
  });
  [-1,1].forEach(function(sd){
    var logo=new THREE.Mesh(new THREE.PlaneGeometry(3.4,0.64),
      new THREE.MeshBasicMaterial({map:sideTex,transparent:true}));
    logo.position.set(sd*(W/2+0.03),1.15,-0.6);
    logo.rotation.y=sd*Math.PI/2;g.add(logo);
  });
  /* porta dobrável na frente, lado direito (x+) */
  var doorFrame=box(0.08,2.15,1.24,trim,W/2-0.02,1.62,3.85,g);
  doorFrame.castShadow=false;
  var doorL=box(0.06,2.05,0.58,winMat,W/2+0.02,1.62,4.14,g);
  var doorR=box(0.06,2.05,0.58,winMat,W/2+0.02,1.62,3.56,g);
  doorL.castShadow=false;doorR.castShadow=false;
  box(0.3,0.12,1.2,trim,W/2+0.08,0.42,3.85,g);            /* degrau */
  /* ar-condicionado no teto + espelhos */
  box(1.5,0.3,3.4,stdMat(0xd8dde8,0.5,0.3),0,3.42,-0.6,g);
  [-1,1].forEach(function(sd){
    box(0.06,0.55,0.3,trim,sd*(W/2+0.22),2.72,L/2-0.25,g);
  });
  vehLights(g,W,L,0.72,simple);
  g.userData.wheels=[
    vehWheel(g,-1.08,0.52,3.55,0.52,0.44,simple),vehWheel(g,1.08,0.52,3.55,0.52,0.44,simple),
    vehWheel(g,-1.08,0.52,-3.35,0.52,0.44,simple),vehWheel(g,1.08,0.52,-3.35,0.52,0.44,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:3.55};
  g.userData.exhaust=[[-1.05,0.35,-L/2-0.15]];
  g.userData.tvDoorL=doorL;g.userData.tvDoorR=doorR;
  if(g.userData.blob)g.userData.blob.scale.set(1.3,2.0,1);
  return g;
}
/* registra os tipos novos no makeCar existente (roubar, detalhe,
   LOD e ocupantes continuam funcionando pelo caminho normal) */
var _tvOrigMakeCar=makeCar;
makeCar=function(type,color,detail){
  if(type==='truck')return makeTruck(color,detail,
    ['green','blue','open'][Math.abs(color)%3]); /* variante estável por cor */
  if(type==='bus')return makeBus(color,detail);
  return _tvOrigMakeCar(type,color,detail);
};
function buildTrucksAndBus(){
  var weak=!!PERF.weak;
  /* caminhões no trânsito (rotas existentes) + um parado no posto */
  var t1=addCar('truck',0x2e6ea8,-45,-28,0,'traffic');
  t1.path=trafficLoops[0];t1.pathIdx=1;t1.cruise=7.6;t1.baseCruise=7.6;
  TV.trucks.push(t1);
  if(!weak){
    var t2=addCar('truck',0xc23b2e,135,-58,0,'traffic');
    t2.path=trafficLoops[3];t2.pathIdx=2;t2.cruise=7.2;t2.baseCruise=7.2;
    TV.trucks.push(t2);
  }
  var t3=addCar('truck',0x3a8a4a,-196,-62,0.5,'parked');
  TV.trucks.push(t3);
  /* ônibus na rota da praça, com dois pontos */
  var bus=addCar('bus',0x12b5a5,-5,-13,0,'traffic');
  bus.path=trafficLoops[0];bus.pathIdx=2;bus.cruise=8.4;bus.baseCruise=8.4;
  bus._tvDoor=0;bus._tvStopState='run';bus._tvStopCd=14;
  TV.bus=bus;
  /* pontos: abrigo + placa + banco, na calçada da avenida -5 e da 35 */
  [[2.6,-1.5,Math.PI],[-12.6,-36.2,0]].forEach(function(s,i){
    var g=new THREE.Group();
    var gy=groundHeight(s[0],s[1]);
    g.position.set(s[0],gy,s[1]);g.rotation.y=s[2];
    var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,3.1,8),matPole);
    pole.position.set(1.9,1.55,0);pole.castShadow=true;g.add(pole);
    var signTex=canvasTex(128,128,function(c){
      c.fillStyle='#12b5a5';c.fillRect(0,0,128,128);
      c.fillStyle='#fff';c.font='bold 30px Arial';c.textAlign='center';
      c.fillText('ÔNIBUS',64,52);c.font='bold 44px Arial';c.fillText('102',64,100);
    });
    var sign=new THREE.Mesh(new THREE.PlaneGeometry(0.85,0.85),
      new THREE.MeshBasicMaterial({map:signTex,side:THREE.DoubleSide}));
    sign.position.set(1.9,2.75,0);g.add(sign);
    box(3.6,0.12,1.5,stdMat(0x2e6ea8,0.5,0.3),0,2.55,0,g);   /* teto do abrigo */
    [-1.6,1.6].forEach(function(x){
      var leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2.55,8),matPole);
      leg.position.set(x,1.27,-0.55);leg.castShadow=true;g.add(leg);
    });
    box(3.2,0.1,0.5,stdMat(0x8a6a42,0.9),0,0.62,-0.35,g);     /* banco */
    box(3.4,1.5,0.06,new THREE.MeshStandardMaterial({color:0x9fd4e8,
      transparent:true,opacity:0.35,roughness:0.2}),0,1.45,-0.68,g)
      .castShadow=false;                                        /* vidro do abrigo */
    worldGroup.add(g);
    colliders.push({x:s[0]+1.9*Math.cos(s[2]),z:s[1]-1.9*Math.sin(s[2]),
      hw:0.3,hd:0.3});
    TV.busStops.push({x:s[0],z:s[1],rot:s[2],waiters:[],respawn:0});
  });
  /* quem espera no ponto (sobe quando o ônibus parar) */
  TV.busStops.forEach(function(stop){tvSpawnWaiters(stop,2);});
}
function tvSpawnWaiters(stop,n){
  for(var i=0;i<n;i++){
    var pal=Object.assign({},pick(pedPalettes));
    var mesh=makePerson(pal);
    var x=stop.x+rand(-1.3,1.3),z=stop.z+rand(-0.3,0.5);
    mesh.position.set(x,groundHeight(x,z),z);
    mesh.rotation.y=stop.rot+rand(-0.4,0.4);
    scene.add(mesh);
    var waiter={mesh:mesh,state:'wait',phase:rand(0,6.28),t:0,
      homeX:x,homeZ:z,homeHeading:mesh.rotation.y};
    stop.waiters.push(waiter);
    /* registro central (módulo 28): espera viva, soco, fuga e
       volta pro ponto — ainda pega o próximo ônibus */
    if(typeof npcRegister==='function')npcRegister({
      type:'passageiro-onibus',mesh:mesh,owner:waiter,idleOwned:true,
      idleWhen:function(){return waiter.state==='wait';},
      home:{x:x,z:z,heading:waiter.homeHeading},
      resume:function(){waiter.state='wait';}});
  }
}
function tvBusPersonStep(p,dt,time,tx,tz,speed){
  var m=p.mesh;
  var dx=tx-m.position.x,dz=tz-m.position.z;
  var d=Math.sqrt(dx*dx+dz*dz);
  if(d<0.35)return true;
  var heading=Math.atan2(dx,dz);
  m.rotation.y=angleLerp(m.rotation.y,heading,1-Math.pow(0.0001,dt));
  m.position.x+=Math.sin(m.rotation.y)*speed*dt;
  m.position.z+=Math.cos(m.rotation.y)*speed*dt;
  m.position.y=groundHeight(m.position.x,m.position.z);
  animatePerson(m,speed,dt,time);
  return false;
}
function tvUpdateBus(dt,time){
  var bus=TV.bus;
  if(!bus||bus.wrecked)return;
  /* lona/aba do caminhão tremula com velocidade e vento */
  TV.trucks.forEach(function(t){
    var flap=t.mesh.userData.tvFlap;
    if(flap){
      var gust=(typeof WEATHER!=='undefined'&&WEATHER)?WEATHER.gust:0.2;
      flap.rotation.x=Math.sin(time*7+t.x)*0.03
        +clamp(Math.abs(t.speed),0,16)*0.008+gust*0.05*Math.sin(time*3.1+t.z);
    }
    var top=t.mesh.userData.tvTarpTop;
    if(top)top.scale.y=1+Math.sin(time*5.3+t.x*0.7)*0.006
      *(1+clamp(Math.abs(t.speed),0,14)*0.12);
  });
  if(P.inCar===bus){ /* jogador dirigindo: porta fechada, sem parada */
    bus._tvDoor=lerp(bus._tvDoor||0,0,1-Math.pow(0.001,dt));
  }else if(bus.mode==='traffic'){
    bus._tvStopCd=Math.max(0,(bus._tvStopCd||0)-dt);
    /* ponto mais perto na frente da rota */
    var stop=null,stopD=1e9;
    TV.busStops.forEach(function(s){
      var d=dist2d(bus.x,bus.z,s.x,s.z);
      if(d<stopD){stopD=d;stop=s;}
    });
    if(bus._tvStopState==='run'&&bus._tvStopCd<=0&&stop&&stopD<15){
      var fx=Math.sin(bus.heading),fz=Math.cos(bus.heading);
      var along=(stop.x-bus.x)*fx+(stop.z-bus.z)*fz;
      if(along>1.5&&along<16){
        bus._tvStopState='braking';bus._tvStop=stop;
      }
    }
    if(bus._tvStopState==='braking'){
      var bfx=Math.sin(bus.heading),bfz=Math.cos(bus.heading);
      var bAlong=bus._tvStop
        ?(bus._tvStop.x-bus.x)*bfx+(bus._tvStop.z-bus.z)*bfz:0;
      bus.cruise=bAlong>4?clamp((bAlong-3.2)*0.85,1.2,6.5):0;
      if(Math.abs(bus.speed)<0.45){
        bus._tvStopState='dwell';bus._tvDwell=rand(5.5,7.5);
        bus._tvServed=false;
        tvSound('door',bus.x,bus.z,0.4,0.8,0.5);
      }
    }else if(bus._tvStopState==='dwell'){
      bus.cruise=0;bus.speed=lerp(bus.speed,0,1-Math.pow(0.0001,dt));
      bus._tvDwell-=dt;
      if(!bus._tvServed&&bus._tvDoor>0.75){
        bus._tvServed=true;
        tvBusExchange(bus,bus._tvStop);
      }
      if(bus._tvDwell<=0){
        bus._tvStopState='run';bus._tvStopCd=rand(26,40);
        bus.cruise=bus.baseCruise||8.4;
        tvSound('door',bus.x,bus.z,0.35,0.9,0.4);
        if(dist2d(bus.x,bus.z,P.x,P.z)<30&&Math.random()<0.6)
          tvHonk(bus,['BORA!'],false);
      }
    }
    var target=tvDoorTarget(bus.speed,bus._tvStopState==='dwell');
    bus._tvDoor=lerp(bus._tvDoor||0,target,1-Math.pow(0.002,dt));
  }
  /* aplica a porta dobrável + abaixada do freio de ar */
  var dl=bus.mesh.userData.tvDoorL,dr=bus.mesh.userData.tvDoorR;
  if(dl&&dr){
    var open=bus._tvDoor||0;
    dl.position.z=4.14+open*0.5;dl.rotation.y=open*0.9;
    dr.position.z=3.56-open*0.5;dr.rotation.y=-open*0.9;
  }
  /* gente do ponto: espera balançando, sobe/desce andando */
  TV.busStops.forEach(function(stop){
    stop.respawn-=dt;
    if(stop.waiters.length<2&&stop.respawn<=0
        &&dist2d(stop.x,stop.z,P.x,P.z)>55){
      tvSpawnWaiters(stop,2-stop.waiters.length);
      stop.respawn=30;
    }
    stop.waiters.forEach(function(w){
      if(w.state==='wait'&&!w._npc)
        animatePerson(w.mesh,0,dt,time+w.phase);
    });
  });
  for(var i=TV.busPeople.length-1;i>=0;i--){
    var p=TV.busPeople[i];
    if(p._npc&&p._npc.state!=='home')continue; /* apanhando/fugindo: registro manda */
    var done=false;
    if(p.state==='alight'){
      /* desce pela porta e anda pra calçada, depois some longe */
      var doorX=bus.x+Math.cos(bus.heading)*1.9+Math.sin(bus.heading)*3.85;
      var doorZ=bus.z-Math.sin(bus.heading)*1.9+Math.cos(bus.heading)*3.85;
      if(p.step===0)done=tvBusPersonStep(p,dt,time,doorX,doorZ,1.7);
      else done=tvBusPersonStep(p,dt,time,p.tx,p.tz,1.9);
      if(done&&p.step===0){p.step=1;done=false;}
      else if(done){scene.remove(p.mesh);TV.busPeople.splice(i,1);}
    }else if(p.state==='board'){
      var bx2=bus.x+Math.cos(bus.heading)*1.55+Math.sin(bus.heading)*3.85;
      var bz2=bus.z-Math.sin(bus.heading)*1.55+Math.cos(bus.heading)*3.85;
      if(tvBusPersonStep(p,dt,time,bx2,bz2,2.0)){
        scene.remove(p.mesh);TV.busPeople.splice(i,1);
      }
    }
  }
}
function tvBusExchange(bus,stop){
  if(!stop)return;
  /* descem 1–3 passageiros pela porta */
  var n=1+Math.floor(Math.random()*3);
  for(var i=0;i<n;i++){
    var pal=Object.assign({},pick(pedPalettes));
    var mesh=makePerson(pal);
    var doorX=bus.x+Math.cos(bus.heading)*1.35+Math.sin(bus.heading)*3.85;
    var doorZ=bus.z-Math.sin(bus.heading)*1.35+Math.cos(bus.heading)*3.85;
    mesh.position.set(doorX,groundHeight(doorX,doorZ),doorZ);
    scene.add(mesh);
    var alighting={mesh:mesh,state:'alight',step:0,phase:rand(0,6.28),
      tx:stop.x+rand(-6,6),tz:stop.z+rand(-6,6)};
    TV.busPeople.push(alighting);
    if(typeof npcRegister==='function')npcRegister({
      type:'passageiro-onibus',mesh:mesh,owner:alighting,
      home:{x:alighting.tx,z:alighting.tz,heading:0},
      resume:function(){ /* chegou na calçada: encerra igual ao fluxo normal */
        var bi=TV.busPeople.indexOf(alighting);
        if(bi>=0)TV.busPeople.splice(bi,1);
        scene.remove(mesh);
      }});
  }
  /* quem esperava sobe (até 2 por parada; quem apanhou e ainda
     não voltou pro ponto fica pro próximo ônibus) */
  var boarding=[];
  for(var wi=stop.waiters.length-1;wi>=0&&boarding.length<2;wi--){
    var cand=stop.waiters[wi];
    if(cand._npc&&cand._npc.state!=='home')continue;
    boarding.push(stop.waiters.splice(wi,1)[0]);
  }
  boarding.forEach(function(w){
    w.state='board';TV.busPeople.push(w);
  });
  stop.respawn=rand(35,60);
}

/* ============================================================
   ITEM 22 — METRÔ ELEVADO (estilo Metromover de Miami)
   Via elevada no canteiro da avenida da praça: pilares,
   vigas-guia, estação com plataforma e trem de 2 carros que
   passa, para na estação com porta aberta e segue. Farol,
   janelas acesas à noite, gente dentro. Longe, some (LOD).
   ============================================================ */
function buildTrain(){
  var x=-5; /* canteiro da avenida -5, do lado da praça */
  var guideMat=stdMat(0x9aa0b4,0.85);
  var beam=box(2.9,0.85,268,guideMat,x,7.0,6,worldGroup);
  beam.castShadow=true;
  [-1.05,1.05].forEach(function(off){
    box(0.34,0.3,268,stdMat(0x565e72,0.6,0.4),x+off,7.55,6,worldGroup)
      .castShadow=false; /* trilhos-guia */
  });
  [-104,-74,-44,-14,16,46,76,106].forEach(function(z){
    var pillar=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.7,7,12),guideMat);
    pillar.position.set(x,3.5,z);pillar.castShadow=true;worldGroup.add(pillar);
    box(3.4,0.7,1.1,guideMat,x,6.45,z,worldGroup);        /* travessa */
    colliders.push({x:x,z:z,hw:0.75,hd:0.75});             /* pilar é sólido */
  });
  /* estação PRAÇA NEON: plataforma, cobertura, placa, escada */
  var st=new THREE.Group();st.position.set(x+3.4,0,16);worldGroup.add(st);
  box(3.6,0.5,22,stdMat(0xb8bcc8,0.9),0,6.85,0,st);
  box(3.8,0.16,22.4,stdMat(0x12b5a5,0.5,0.3),0,10.1,0,st);
  [-9,-3,3,9].forEach(function(z){
    var leg=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,3.1,8),matPole);
    leg.position.set(1.55,8.55,z);st.add(leg);
  });
  var stTex=canvasTex(512,80,function(c){
    c.fillStyle='#10182c';c.fillRect(0,0,512,80);
    c.fillStyle='#2effc4';c.font='bold 46px Arial';c.textAlign='center';
    c.textBaseline='middle';c.fillText('ESTAÇÃO PRAÇA NEON',256,42);
  });
  var stSign=new THREE.Mesh(new THREE.PlaneGeometry(6.4,1.0),
    new THREE.MeshBasicMaterial({map:stTex,side:THREE.DoubleSide}));
  stSign.position.set(0,9.35,0);stSign.rotation.y=Math.PI/2;st.add(stSign);
  for(var i=0;i<9;i++) /* escada da plataforma pra calçada */
    box(2.2,0.32,0.85,stdMat(0x9aa0b4,0.9),2.6,6.3-i*0.72,12.4+i*0.82,st);
  /* trem: 2 carros articulados */
  var train=new THREE.Group();scene.add(train);
  var carsMesh=[];
  for(var ci=0;ci<2;ci++){
    var car=new THREE.Group();car.position.z=ci===0?5.6:-5.6;train.add(car);
    var bodyMat=stdMat(ci===0?0xf2f4f6:0xe8ecf2,0.35,0.35);
    box(2.55,2.15,10.6,bodyMat,0,1.55,0,car);
    box(2.6,0.5,10.65,new THREE.MeshBasicMaterial({color:0xff2e88}),0,0.85,0,car)
      .castShadow=false;                                  /* faixa neon */
    var winMat2=new THREE.MeshStandardMaterial({color:0x1e3a52,roughness:0.15,
      metalness:0.4,emissive:0xffd9a0,emissiveIntensity:0.06});
    [-1,1].forEach(function(sd){
      var band=box(0.06,0.85,9.6,winMat2,sd*1.29,1.95,0,car);
      band.castShadow=false;
      for(var wi=0;wi<5;wi++){
        box(0.07,0.9,0.1,stdMat(0x22222c,0.6),sd*1.29,1.95,3.8-wi*1.9,car)
          .castShadow=false;
        if(wi%2===0){
          var head=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),
            stdMat(pick([0xf0c8a0,0x8a5a3c,0xd89a6a]),0.85));
          head.position.set(sd*1.05,1.88,3.1-wi*1.9);car.add(head);
        }
      }
    });
    box(2.2,0.35,9.8,stdMat(0x3a3f52,0.7),0,2.8,0,car);   /* teto/AC */
    box(2.3,0.5,9.9,stdMat(0x22222c,0.8),0,0.28,0,car);   /* saia/bogies */
    if(ci===0){
      box(2.3,1.5,0.1,winMat2,0,1.85,5.32,car).castShadow=false;
      [-0.8,0.8].forEach(function(hx){
        var hl=new THREE.Mesh(new THREE.CircleGeometry(0.19,14),matHeadlight);
        hl.position.set(hx,1.05,5.36);car.add(hl);
      });
      var beamCone=new THREE.Mesh(new THREE.ConeGeometry(2.2,15,16,1,true),
        new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,
          opacity:0.07,depthWrite:false,side:THREE.DoubleSide,
          blending:THREE.AdditiveBlending}));
      beamCone.rotation.x=-Math.PI/2;beamCone.position.set(0,1.0,12.6);
      car.add(beamCone);
      car.userData.beam=beamCone;
    }
    car.userData.winMat=winMat2;
    carsMesh.push(car);
  }
  train.position.set(x,7.72,-150);
  TV.train={mesh:train,cars:carsMesh,x:x,z:-150,dir:1,speed:0,
    state:'wait',timer:rand(6,14),stationZ:16,served:false};
}
function tvUpdateTrain(dt,time){
  var tr=TV.train;
  if(!tr)return;
  var night=(typeof DAY!=='undefined'&&DAY)?clamp(DAY.night||0,0,1):0;
  tr.cars.forEach(function(car){
    car.userData.winMat.emissiveIntensity=0.06+night*0.85;
    if(car.userData.beam)car.userData.beam.material.opacity=0.03+night*0.1;
  });
  var distP=dist2d(tr.x,tr.z,P.x,P.z);
  tr.mesh.visible=distP<420;
  if(tr.state==='wait'){
    tr.timer-=dt;tr.speed=0;
    if(tr.timer<=0){
      tr.state='run';tr.served=false;
      tr.z=tr.dir>0?-150:162;
    }
  }else if(tr.state==='dwell'){
    tr.speed=lerp(tr.speed,0,1-Math.pow(0.001,dt));
    tr.timer-=dt;
    if(tr.timer<=0){tr.state='run';}
  }else{
    /* acelera, freia pra estação, segue e some no fim da via */
    var toStation=(tr.stationZ-tr.z)*tr.dir;
    var target=17;
    if(!tr.served&&toStation>0&&toStation<46)
      target=clamp(toStation*0.42,0,17);
    tr.speed=lerp(tr.speed,target,1-Math.pow(0.06,dt));
    tr.z+=tr.dir*tr.speed*dt;
    if(!tr.served&&Math.abs(tr.z-tr.stationZ)<1.6&&tr.speed<1.2){
      tr.served=true;tr.state='dwell';tr.timer=rand(4.5,6);
      tr.z=tr.stationZ;
      if(distP<60)tvSound('door',tr.x,tr.z,0.35,1.1,0.5);
    }
    if((tr.dir>0&&tr.z>168)||(tr.dir<0&&tr.z<-156)){
      tr.dir*=-1;tr.state='wait';tr.timer=rand(16,30);
      tr.z=tr.dir>0?-150:162;
    }
    /* ronco de passagem: amostra real do motor, grave e longe */
    tr._rumbleCd=(tr._rumbleCd||0)-dt;
    if(distP<85&&tr.speed>6&&tr._rumbleCd<=0){
      tr._rumbleCd=1.6;
      tvSound('engine',tr.x,tr.z,0.3,0.52,1.5);
    }
  }
  tr.mesh.position.set(tr.x,7.72+Math.sin(time*9)*0.012*clamp(tr.speed/17,0,1),tr.z);
  tr.mesh.rotation.y=tr.dir>0?0:Math.PI;
}

/* ============================================================
   ITEM 23 — BARCO NAVEGANDO COM ESTEIRA
   Os barcos decorativos agora navegam em elipse calma na
   baía: proa na direção do rumo, adernando na curva, esteira
   em V atrás e rastro de espuma que expande e some. Colisor
   acompanha o barco (nada de parede invisível no lugar velho).
   ============================================================ */
function buildBoats(){
  if(typeof boats==='undefined')return;
  boats.forEach(function(b,i){
    var cx=b.position.x,cz=b.position.z;
    var col=null;
    for(var ci=0;ci<colliders.length;ci++){
      var c=colliders[ci];
      if(Math.abs(c.x-cx)<0.01&&Math.abs(c.z-cz)<0.01&&c.hw===1.9){col=c;break;}
    }
    /* esteira em V: duas faixas de espuma saindo da popa */
    var foamMat2=new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,
      opacity:0.34,depthWrite:false,side:THREE.DoubleSide});
    [-1,1].forEach(function(sd){
      var strip=new THREE.Mesh(new THREE.PlaneGeometry(11,0.85),foamMat2);
      strip.rotation.x=-Math.PI/2;strip.rotation.z=sd*0.30;
      strip.position.set(-8.2,-0.18,sd*1.9);
      strip.renderOrder=2;b.add(strip);
    });
    var churn=new THREE.Mesh(new THREE.PlaneGeometry(4.6,2.5),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
        opacity:0.4,depthWrite:false}));
    churn.rotation.x=-Math.PI/2;churn.position.set(-4.6,-0.16,0);
    churn.renderOrder=2;b.add(churn);
    TV.boats.push({mesh:b,cx:cx,cz:cz,rot:b.rotation.y,
      a:15+(i%3)*4.5,b:6.5+(i%2)*2.5,phase:rand(0,6.28),
      speed:(i%2?1:-1)*rand(0.045,0.07),colider:col,
      foamMat:foamMat2,churn:churn,wakeCd:rand(0,0.3)});
  });
  /* rastro: pool de manchas de espuma que expandem e somem */
  var n=PERF.weak?26:52;
  for(var i=0;i<n;i++){
    var m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,
        opacity:0,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.position.y=-0.6;m.renderOrder=2;
    m.visible=false;scene.add(m);
    TV.wakePool.push({mesh:m,t:0,life:0});
  }
}
function tvUpdateBoats(dt,time){
  TV.boats.forEach(function(bt){
    var d=dist2d(bt.mesh.position.x,bt.mesh.position.z,P.x,P.z);
    bt.mesh.visible=d<430;
    if(!bt.mesh.visible)return;
    bt.phase+=bt.speed*dt*(tvMode()==='max'?1.35:1);
    var lx=Math.cos(bt.phase)*bt.a,lz=Math.sin(bt.phase)*bt.b;
    var cosR=Math.cos(bt.rot),sinR=Math.sin(bt.rot);
    var x=bt.cx+lx*cosR-lz*sinR,z=bt.cz+lx*sinR+lz*cosR;
    /* rumo = tangente da elipse; proa do modelo aponta +x local */
    var tx=-Math.sin(bt.phase)*bt.a*bt.speed,tz=Math.cos(bt.phase)*bt.b*bt.speed;
    var wx=tx*cosR-tz*sinR,wz=tx*sinR+tz*cosR;
    var heading=Math.atan2(wx,wz);
    bt.mesh.position.x=x;bt.mesh.position.z=z;
    bt.mesh.rotation.y=angleLerp(bt.mesh.rotation.y,
      heading-Math.PI/2,1-Math.pow(0.01,dt));
    bt.mesh.rotation.x=Math.sin(time*0.8+bt.phase*3)*0.03; /* caturro leve */
    if(bt.colider){bt.colider.x=x;bt.colider.z=z;}
    var spd=Math.sqrt(wx*wx+wz*wz)*22; /* escala visual da esteira */
    bt.foamMat.opacity=clamp(0.16+spd*0.05,0.16,0.5);
    bt.churn.material.opacity=0.25+Math.sin(time*6+bt.phase*8)*0.1;
    /* solta mancha de espuma na popa */
    bt.wakeCd-=dt;
    if(bt.wakeCd<=0&&d<190){
      bt.wakeCd=0.16;
      var w=TV.wakePool[TV.wakeIdx++%TV.wakePool.length];
      var back=4.2;
      w.mesh.position.set(x-Math.sin(heading)*back,-0.6,
        z-Math.cos(heading)*back);
      w.mesh.rotation.z=-heading;
      w.mesh.scale.set(2.2,3.4,1);
      w.t=0;w.life=rand(2.6,3.8);w.mesh.visible=true;
    }
  });
  TV.wakePool.forEach(function(w){
    if(!w.mesh.visible)return;
    w.t+=dt;
    var k=w.t/w.life;
    if(k>=1){w.mesh.visible=false;w.mesh.material.opacity=0;return;}
    w.mesh.scale.x=2.2+k*5.5;w.mesh.scale.y=3.4+k*7;
    w.mesh.material.opacity=0.34*(1-k)*(k<0.15?k/0.15:1);
  });
}

/* ============================================================
   ITEM 24 — HOLOFOTE DO HELICÓPTERO
   O helicóptero policial (6 estrelas, como já era) agora
   trabalha o holofote de verdade: trava no jogador com
   atraso, quando perde de vista VARRE a rua em volta da
   última posição conhecida, cone e círculo no chão acompanham
   o ponto varrido, poeira sobe onde a luz bate e à noite o
   facho fica forte de verdade.
   ============================================================ */
function buildHeliDust(){
  var n=PERF.weak?10:20;
  for(var i=0;i<n;i++){
    var m=new THREE.Mesh(new THREE.CircleGeometry(1,14),
      new THREE.MeshBasicMaterial({color:0xd8c9a8,transparent:true,
        opacity:0,depthWrite:false}));
    m.rotation.x=-Math.PI/2;m.renderOrder=3;m.visible=false;scene.add(m);
    TV.dustPool.push({mesh:m,t:0,life:0});
  }
}
function tvUpdateHeli(dt,time){
  if(typeof heli==='undefined'||!heli)return;
  var night=(typeof DAY!=='undefined'&&DAY)?clamp(DAY.night||0,0,1):0;
  var hidden=(typeof policeHiddenT!=='undefined'&&policeHiddenT>0.6);
  var baseX=hidden&&typeof lastKnown!=='undefined'?lastKnown.x:P.x;
  var baseZ=hidden&&typeof lastKnown!=='undefined'?lastKnown.z:P.z;
  var sweepX=baseX,sweepZ=baseZ;
  if(hidden){ /* varredura em Lissajous em volta do último ponto */
    sweepX+=Math.sin(time*0.55)*17+Math.sin(time*1.31)*5;
    sweepZ+=Math.cos(time*0.42)*15+Math.cos(time*1.07)*5;
  }
  if(TV._spotX===undefined){TV._spotX=sweepX;TV._spotZ=sweepZ;}
  var lag=hidden?0.35:2.6; /* travado segue rápido; varrendo, desliza */
  TV._spotX=lerp(TV._spotX,sweepX,1-Math.pow(Math.exp(-lag),dt));
  TV._spotZ=lerp(TV._spotZ,sweepZ,1-Math.pow(Math.exp(-lag),dt));
  var gy=groundHeight(TV._spotX,TV._spotZ);
  if(heli.spotGround){
    heli.spotGround.position.set(TV._spotX,gy+0.22,TV._spotZ);
    var pulse=1+Math.sin(time*7)*0.05;
    heli.spotGround.scale.set(pulse,pulse,1);
    heli.spotGround.material.opacity=0.10+night*0.26
      +(hidden?0:0.05);
  }
  if(heli.spot){
    /* cone aponta do helicóptero pro ponto varrido */
    var dx=TV._spotX-heli.mesh.position.x;
    var dz=TV._spotZ-heli.mesh.position.z;
    var h=heli.mesh.rotation.y;
    var localX=dx*Math.cos(h)-dz*Math.sin(h);
    var localZ=dx*Math.sin(h)+dz*Math.cos(h);
    heli.spot.position.x=lerp(heli.spot.position.x,localX*0.42,1-Math.pow(0.001,dt));
    heli.spot.position.z=lerp(heli.spot.position.z,localZ*0.42,1-Math.pow(0.001,dt));
    heli.spot.rotation.z=clamp(-localX*0.012,-0.5,0.5);
    heli.spot.rotation.x=clamp(localZ*0.012,-0.5,0.5);
    heli.spot.material.opacity=0.045+night*0.17;
  }
  /* SpotLight de verdade acompanha o ponto (alvo é filho do heli) */
  if(!heli._tvLight){
    heli.mesh.traverse(function(o){
      if(o.isSpotLight)heli._tvLight=o;
    });
  }
  if(heli._tvLight){
    var dx2=TV._spotX-heli.mesh.position.x;
    var dz2=TV._spotZ-heli.mesh.position.z;
    var h2=heli.mesh.rotation.y;
    heli._tvLight.target.position.set(
      dx2*Math.cos(h2)-dz2*Math.sin(h2),
      -(heli.mesh.position.y-gy),
      dx2*Math.sin(h2)+dz2*Math.cos(h2));
    heli._tvLight.intensity=350+night*1250;
  }
  /* poeira levantando onde o facho bate baixo */
  TV._dustCd=(TV._dustCd||0)-dt;
  if(TV._dustCd<=0&&heli.mesh.position.y-gy<34){
    TV._dustCd=0.22;
    var d=TV.dustPool[TV.dustIdx++%TV.dustPool.length];
    var ang=rand(0,6.28),r=rand(1.5,5.5);
    d.mesh.position.set(TV._spotX+Math.sin(ang)*r,gy+0.3,TV._spotZ+Math.cos(ang)*r);
    d.t=0;d.life=rand(0.9,1.6);d.mesh.visible=true;
  }
  TV.dustPool.forEach(function(d){
    if(!d.mesh.visible)return;
    d.t+=dt;var k=d.t/d.life;
    if(k>=1){d.mesh.visible=false;d.mesh.material.opacity=0;return;}
    var s=1.2+k*4.2;d.mesh.scale.set(s,s,1);
    d.mesh.position.y+=dt*0.55;
    d.mesh.material.opacity=0.16*(1-k);
  });
}

/* ============================================================
   ITEM 25 — CÃO POLICIAL K9 + PREGOS SINALIZADOS
   Com 3+ estrelas e jogador a pé, chega o condutor com o cão:
   o K9 persegue mais rápido que o policial, late de verdade
   (dog.mp3), se alcançar morde a barra da calça — segura o
   jogador (prisão avança) até ele se soltar correndo/pulando
   ou entrar num carro. Estrela caiu, cão volta pro condutor.
   Faixa de pregos ganha luzinhas âmbar piscando nas pontas e
   aviso no rádio quando está na frente do jogador.
   ============================================================ */
function tvK9Mesh(){
  var m=urbanDogMesh(0x2e2a26,0x8a6a4a);
  m.scale.setScalar(1.22);
  var vestTex=canvasTex(128,64,function(c){
    c.fillStyle='#1c2a6e';c.fillRect(0,0,128,64);
    c.fillStyle='#ffd23e';c.font='bold 34px Arial';c.textAlign='center';
    c.textBaseline='middle';c.fillText('K9',64,34);
  });
  [-1,1].forEach(function(sd){
    var vest=new THREE.Mesh(new THREE.PlaneGeometry(0.52,0.26),
      new THREE.MeshBasicMaterial({map:vestTex}));
    vest.position.set(sd*0.27,0.56,0.02);
    vest.rotation.y=sd*Math.PI/2;m.add(vest);
  });
  box(0.5,0.34,0.62,stdMat(0x1c2a6e,0.8),0,0.60,0.02,m); /* colete */
  return m;
}
function tvSpawnK9(){
  var ang=rand(0,6.28);
  var hx=P.x+Math.sin(ang)*34,hz=P.z+Math.cos(ang)*34;
  var handler=(typeof spawnFootCop==='function')
    ?spawnFootCop(hx,hz,{chase:true}):null;
  var mesh=tvK9Mesh();
  mesh.position.set(hx+1.6,groundHeight(hx+1.6,hz),hz);
  scene.add(mesh);
  TV.k9={mesh:mesh,handler:handler,heading:0,speed:0,
    barkCd:rand(1,3),grabCd:0,state:'chase',phase:rand(0,6.28)};
  /* registro central (módulo 28): K9 apanha, foge pro condutor e volta */
  if(typeof npcRegister==='function'){
    var k9ref=TV.k9;
    npcRegister({type:'k9',mesh:mesh,owner:k9ref,radius:0.45,
      home:function(){
        var h=k9ref.handler;
        return h?{x:h.mesh.position.x+1.2,z:h.mesh.position.z,
          heading:h.mesh.rotation.y}
          :{x:mesh.position.x,z:mesh.position.z,heading:0};
      }});
  }
  toast('🐕 CÃO POLICIAL','O K9 farejou você, sócio — corre!',2600);
  tvSound('dog',hx,hz,0.7,0.82,1.2);
}
function tvRemoveK9(){
  if(!TV.k9)return;
  scene.remove(TV.k9.mesh);
  TV.k9=null;TV.k9Cd=rand(14,24);
}
function tvUpdateK9(dt,time){
  TV.k9Cd=Math.max(0,TV.k9Cd-dt);
  var want=P.started&&!P.dead&&P.wanted>=3&&!P.inCar;
  if(!TV.k9){
    if(want&&TV.k9Cd<=0)tvSpawnK9();
    return;
  }
  var k9=TV.k9,m=k9.mesh;
  if(k9._npc&&k9._npc.state!=='home')return; /* apanhou: registro manda */
  var handlerAlive=k9.handler&&k9.handler.state!=='down'
    &&peds.indexOf(k9.handler)>=0;
  if(!want||!handlerAlive){
    /* volta pro condutor (ou some longe) e encerra */
    var tx=handlerAlive?k9.handler.mesh.position.x:m.position.x+40;
    var tz=handlerAlive?k9.handler.mesh.position.z:m.position.z+40;
    if(tvDogStep(k9,dt,time,tx,tz,6.4)||dist2d(m.position.x,m.position.z,P.x,P.z)>85)
      tvRemoveK9();
    return;
  }
  var d=dist2d(m.position.x,m.position.z,P.x,P.z);
  k9.barkCd-=dt;k9.grabCd=Math.max(0,k9.grabCd-dt);
  if(k9.barkCd<=0&&d<46){
    k9.barkCd=rand(2.6,5.5);
    tvSound('dog',m.position.x,m.position.z,0.62,rand(0.8,0.92),1.1);
  }
  if(d<1.7&&k9.grabCd<=0){
    /* mordeu a barra: segura, prisão avança, jogador se solta
       correndo — dano leve, sem crueldade gráfica */
    k9.grabCd=2.6;
    P.bustedTimer=Math.min(4.0,(P.bustedTimer||0)+1.15);
    P.shake=Math.max(P.shake||0,0.5);
    if(typeof damage==='function')damage(3);
    toast('🐕 K9 TE PEGOU!','Corre e pula pra se soltar!',1900);
    tvSound('dog',m.position.x,m.position.z,0.75,0.78,1.2);
  }
  /* persegue mirando um pouco à frente do jogador */
  var lead=clamp(d*0.14,0,2.4);
  var px=P.x+Math.sin(P.heading)*lead*(P.speed>1?1:0);
  var pz=P.z+Math.cos(P.heading)*lead*(P.speed>1?1:0);
  tvDogStep(k9,dt,time,px,pz,d>16?8.6:7.4);
}
function tvDogStep(k9,dt,time,tx,tz,speed){
  var m=k9.mesh;
  var dx=tx-m.position.x,dz=tz-m.position.z;
  var d=Math.sqrt(dx*dx+dz*dz);
  if(d<1.1){animateDogIdle(k9,dt,time);return true;}
  var heading=Math.atan2(dx,dz);
  k9.heading=angleLerp(k9.heading,heading,1-Math.pow(0.00001,dt));
  var sp=Math.min(speed,2.2+d*0.55);
  m.position.x+=Math.sin(k9.heading)*sp*dt;
  m.position.z+=Math.cos(k9.heading)*sp*dt;
  var tmp={x:m.position.x,z:m.position.z};
  if(typeof collideCircle==='function'&&collideCircle(tmp,0.45)){
    m.position.x=tmp.x;m.position.z=tmp.z;
  }
  m.position.y=groundHeight(m.position.x,m.position.z)
    +Math.abs(Math.sin(time*11+k9.phase))*0.05*clamp(sp/7,0,1);
  m.rotation.y=k9.heading;
  var u=m.userData;
  if(u.legs)u.legs.forEach(function(leg,i){
    leg.rotation.x=Math.sin(time*12.5+k9.phase+(i%2?Math.PI:0)
      +(i>1?0.5:0))*0.75*clamp(sp/7,0.25,1);
  });
  if(u.tail)u.tail.rotation.y=Math.sin(time*13+k9.phase)*0.4;
  if(u.head)u.head.rotation.x=0.18+Math.sin(time*6+k9.phase)*0.06;
  return false;
}
function animateDogIdle(k9,dt,time){
  var u=k9.mesh.userData;
  if(u.legs)u.legs.forEach(function(leg){leg.rotation.x*=0.8;});
  if(u.tail)u.tail.rotation.y=Math.sin(time*9+k9.phase)*0.55;
  if(u.head)u.head.rotation.x=Math.sin(time*2.2+k9.phase)*0.08;
}
function tvUpdateSpikes(dt,time){
  if(typeof spikeStrip==='undefined'||!spikeStrip){
    TV.spikeWarnedFor=null;return;
  }
  /* luzinhas âmbar nas pontas da faixa (uma vez por faixa) */
  if(!spikeStrip._tvLights){
    spikeStrip._tvLights=[];
    [-3.4,3.4].forEach(function(off){
      var lamp=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),
        new THREE.MeshBasicMaterial({color:0xffb03a}));
      lamp.position.set(off,0.34,0);
      spikeStrip.mesh.add(lamp);
      spikeStrip._tvLights.push(lamp);
      var cone=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.72,12),
        stdMat(0xff6a2e,0.7));
      cone.position.set(off*1.12,0.36,0.55);cone.castShadow=true;
      spikeStrip.mesh.add(cone);
    });
  }
  var blink=(time%0.8)<0.4;
  spikeStrip._tvLights.forEach(function(lamp,i){
    var on=blink===(i===0);
    lamp.material.color.setHex(on?0xffc93e:0x6a4a12);
    if(on)lamp.material.color.multiplyScalar(2.0);
  });
  /* aviso quando a faixa está na frente do jogador dirigindo */
  if(P.inCar&&TV.spikeWarnedFor!==spikeStrip){
    var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
    var dx=spikeStrip.x-P.x,dz=spikeStrip.z-P.z;
    var along=dx*fx+dz*fz;
    if(along>8&&along<62&&Math.abs(dx*fz-dz*fx)<7
        &&Math.abs(P.inCar.speed)>8){
      TV.spikeWarnedFor=spikeStrip;
      toast('⚠ PREGOS À FRENTE','Desvia da faixa laranja, sócio!',2300);
      if(typeof playSample==='function')playSample('policeradio',0.3);
    }
  }
}

/* ---------- montagem + tick geral (itens 16–25) ---------- */
function buildTransitoVivo(){
  if(TV.built)return;
  TV.built=true;
  buildPedSignals();      /* 16 */
  buildTrucksAndBus();    /* 20 + 21 */
  buildTrain();           /* 22 */
  buildBoats();           /* 23 */
  buildHeliDust();        /* 24 */
}
function updateTransitoVivo(dt,time){
  if(!TV.built)buildTransitoVivo();
  if(tvMode()==='off')return;
  tvPedCrossing(dt,time);     /* 16 */
  tvTrafficHonk(dt,time);     /* 17 */
  tvTrafficSwerve(dt,time);   /* 18 */
  tvMotos(dt,time);           /* 19 */
  tvUpdateBus(dt,time);       /* 20 lona + 21 ônibus */
  tvUpdateTrain(dt,time);     /* 22 */
  tvUpdateBoats(dt,time);     /* 23 */
  tvUpdateHeli(dt,time);      /* 24 */
  tvUpdateK9(dt,time);        /* 25 */
  tvUpdateSpikes(dt,time);    /* 25 */
  tvUpdateBubbles(dt);
}
buildTransitoVivo();
