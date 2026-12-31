/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 10 de 19
   Jogador e direção
   ------------------------------------------------------------
   Update a pé, direção de veículos, trânsito e IA da polícia.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= update: on foot ================= */
var partnerState={heading:0,speed:0};
function updateOnFoot(dt,time){
  var inp=inputVector();
  var running=keys.ShiftLeft||keys.ShiftRight||btnFlags.run||(IS_TOUCH&&inp.mag>0.92);
  var inSea=isWater(P.x,P.z)&&groundHeight(P.x,P.z)<0;
  var groundY=groundHeight(P.x,P.z);
  var maxSpeed=(running?7.6:4.3)*(inSea?0.45:1);
  if(typeof COVER!=='undefined'&&COVER.on)maxSpeed=Math.min(maxSpeed,1.7);
  else if(typeof AIM!=='undefined'&&AIM.active)maxSpeed=Math.min(maxSpeed,2.6);
  var _tgt=inp.mag*maxSpeed; /* arranca com antecipacao e freia assentando: curva, nao reta */
  P.speed=lerp(P.speed,_tgt,1-Math.pow(_tgt>P.speed?0.004:0.0006,dt));
  if(inp.mag>0.08){
    var moveHeading=Math.atan2(inp.x,inp.y)+camYaw;
    P.heading=angleLerp(P.heading,moveHeading,1-Math.pow(0.000001,dt));
    var nx=P.x+Math.sin(P.heading)*P.speed*dt;
    var nz=P.z+Math.cos(P.heading)*P.speed*dt;
    var rise=groundHeight(nx,nz)-groundY;
    var stepD=Math.max(0.02,dist2d(P.x,P.z,nx,nz));
    /* degrau baixo sobe (calçada, deck); parede/encosta íngreme barra; nadando, sobe pra margem */
    if((rise<0.8&&rise/stepD<2.1)||(inSea&&groundHeight(nx,nz)<1.6)){P.x=nx;P.z=nz;}
    else{
      /* desliza ao longo da encosta (eixo que anda, anda) em vez de
         travar seco no canto da ladeira */
      var slid=false;
      if(groundHeight(nx,P.z)-groundY<0.8){P.x=nx;slid=true;}
      if(groundHeight(P.x,nz)-groundY<0.8){P.z=nz;slid=true;}
      if(!slid)P.speed*=0.35;
    }
  }
  collideCircle(P,0.55);
  /* carros são sólidos a pé no formato real (caixa girada): antes era um
     círculo no centro e dava pra atravessar o bico e a traseira */
  P.hitCd=Math.max(0,(P.hitCd||0)-dt);
  cars.forEach(function(c){
    var dx=P.x-c.x,dz=P.z-c.z,d=Math.sqrt(dx*dx+dz*dz);
    if(d>4.6)return;
    var cs=Math.cos(c.heading),sn=Math.sin(c.heading);
    var lx=dx*cs-dz*sn,lz=dx*sn+dz*cs;
    var hw=(c.dims?c.dims.wid:1.9)/2,hd=(c.dims?c.dims.len:4.6)/2;
    var nx=clamp(lx,-hw,hw),nz=clamp(lz,-hd,hd);
    var ddx=lx-nx,ddz=lz-nz,d2=ddx*ddx+ddz*ddz;
    if(d2<0.55*0.55){
      if(d2<0.0001){
        var px=hw+0.55-Math.abs(lx),pz=hd+0.55-Math.abs(lz);
        if(px<pz)lx=(lx>=0?1:-1)*(hw+0.55);else lz=(lz>=0?1:-1)*(hd+0.55);
      }else{var dd=Math.sqrt(d2);lx=nx+ddx/dd*0.55;lz=nz+ddz/dd*0.55;}
      P.x=c.x+lx*cs+lz*sn;P.z=c.z-lx*sn+lz*cs;
      if(Math.abs(c.speed)>7&&P.hitCd<=0){P.hitCd=1.2;damage(7);P.shake=Math.max(P.shake,0.6);toast('ATROPELADO!','Olha o trânsito, diretor!',1600);}
    }
  });
  /* corpo do pedestre também é sólido: nada de atravessar NPC andando */
  peds.forEach(function(ped){
    if(ped.densityOff||ped.state==='down')return;
    var dx=P.x-ped.mesh.position.x,dz=P.z-ped.mesh.position.z;
    var d2=dx*dx+dz*dz;
    if(d2<0.72*0.72&&d2>0.0001){
      var d=Math.sqrt(d2);
      P.x=ped.mesh.position.x+dx/d*0.72;
      P.z=ped.mesh.position.z+dz/d*0.72;
    }
  });
  collideCircle(P,0.55);
  P.odo+=P.speed*dt;P.surface=surfaceAt(P.x,P.z);
  groundY=groundHeight(P.x,P.z);
  /* passo com o som do terreno: um a cada passada, amarrado à distância */
  if(P.jumpY<=0.01&&P.speed>1.1){
    P._stepAcc=(P._stepAcc||0)+P.speed*dt;
    var stride=running?2.7:2.05;
    if(P._stepAcc>=stride){P._stepAcc=0;stepSound(P.surface,running,inSea);}
  }else P._stepAcc=Math.min(P._stepAcc||0,1.2);
  /* pulo com antecipacao: agacha ~0,11s (bracos atras) e so entao sobe;
     pouso tem absorcao animada, nao corte seco pra pose de andar */
  if((keys.Space||btnFlags.jump)&&P.jumpY<=0.01&&!inSea&&!(P.jumpCrouch>0)){P.jumpCrouch=0.11;sfx('jump');}
  if(P.jumpCrouch>0){P.jumpCrouch-=dt;if(P.jumpCrouch<=0){P.vy=6.4;P.jumpCrouch=0;}}
  if(P.landT>0)P.landT=Math.max(0,P.landT-dt/0.34);
  if(P.jumpY>0||P.vy>0){
    var wasAir=P.jumpY>0.22;
    P.jumpY+=P.vy*dt;P.vy-=17*dt;
    if(P.jumpY<0){P.jumpY=0;P.vy=0;if(wasAir){landSound(inSea?'water':P.surface);P.landT=1;}}
  }
  var pitch=inSea?swimPitch(P.speed):0;
  /* na água o quadril fica na superfície: altura compensa a inclinação do corpo */
  var targetY=inSea?(-0.98*Math.cos(pitch)+0.04+Math.sin(time*2.2)*0.05):groundY+P.jumpY;
  /* beirada: desce caindo, nunca teleporta pra baixo da superfície */
  P.y=(P.jumpY>0||targetY>=P.y)?targetY:Math.max(targetY,P.y-dt*10);
  P.mesh.rotation.x=lerp(P.mesh.rotation.x,pitch,1-Math.pow(0.001,dt)); /* de bruços, cabeça pra frente */
  syncMeshes(dt);
  if(inSea){
    /* corpo deitado gira em torno dos pés: recua o modelo pra o tronco
       ficar sobre a posição do jogador, não 2m à frente */
    var back=Math.sin(P.mesh.rotation.x)*0.95;
    P.mesh.position.x-=Math.sin(P.heading)*back;
    P.mesh.position.z-=Math.cos(P.heading)*back;
    animateSwim(P.mesh,P.speed,dt,time);
  }else animatePerson(P.mesh,P.speed,dt,time);
  if(typeof applyJumpPose==='function')applyJumpPose(P.mesh,P.jumpCrouch>0?1-P.jumpCrouch/0.11:0,P.vy||0,P.jumpY||0,P.landT||0);
  /* partner follows */
  if(typeof PARTNER_ORDER!=='undefined'&&PARTNER_ORDER.car)return; /* dirigindo no despiste: módulo manda */
  if(partnerState.backX){ /* desfaz o recuo visual do nado: posição lógica volta */
    P.partner.position.x-=partnerState.backX;
    P.partner.position.z-=partnerState.backZ;
    partnerState.backX=0;partnerState.backZ=0;
  }
  var px=P.partner.position.x,pz=P.partner.position.z;
  var tx=P.x-Math.sin(P.heading)*2.2+Math.cos(P.heading)*1.1;
  var tz=P.z-Math.cos(P.heading)*2.2-Math.sin(P.heading)*1.1;
  var orderTarget=(typeof partnerTarget==='function')?partnerTarget():null;
  var orderSpeed=null;
  if(orderTarget){tx=orderTarget.x;tz=orderTarget.z;orderSpeed=orderTarget.speed;}
  var d=dist2d(px,pz,tx,tz);
  if(d>22&&!orderTarget){ /* sócio longe teleporta pra perto — mas nunca pra dentro de parede/água */
    var tp={x:tx,z:tz};collideCircle(tp,0.55);
    if(isWater(tp.x,tp.z)&&groundHeight(tp.x,tp.z)<-0.15){tp.x=P.x;tp.z=P.z;}
    P.partner.position.set(tp.x,groundHeight(tp.x,tp.z),tp.z);d=0;
  }
  var pSpeed=orderSpeed!==null?(d>0.7?Math.min(orderSpeed,clamp(d*1.7,0,8.6)):0)
    :(d>0.7?clamp(d*1.7,0,8.2):0);
  partnerState.speed=pSpeed;
  if(orderTarget&&orderTarget.facePlayer&&pSpeed===0){
    partnerState.heading=angleLerp(partnerState.heading,Math.atan2(P.x-px,P.z-pz),1-Math.pow(0.001,dt));
  }
  if(pSpeed>0){
    partnerState.heading=angleLerp(partnerState.heading,Math.atan2(tx-px,tz-pz),1-Math.pow(0.0001,dt));
    var pnx=P.partner.position.x+Math.sin(partnerState.heading)*pSpeed*dt;
    var pnz=P.partner.position.z+Math.cos(partnerState.heading)*pSpeed*dt;
    var pGroundY=groundHeight(P.partner.position.x,P.partner.position.z);
    var pRise=groundHeight(pnx,pnz)-pGroundY;
    var partnerWasSea=isWater(P.partner.position.x,P.partner.position.z)&&pGroundY<0;
    if(pRise<0.8||(partnerWasSea&&groundHeight(pnx,pnz)<1.6)){P.partner.position.x=pnx;P.partner.position.z=pnz;}
    else{
      /* igual ao jogador: desliza pela encosta em vez de travar seco
         (só teleportava quando ficava 22m pra trás) */
      if(groundHeight(pnx,P.partner.position.z)-pGroundY<0.8)P.partner.position.x=pnx;
      if(groundHeight(P.partner.position.x,pnz)-pGroundY<0.8)P.partner.position.z=pnz;
    }
    var tmp={x:P.partner.position.x,z:P.partner.position.z};
    collideCircle(tmp,0.55);
    P.partner.position.x=tmp.x;P.partner.position.z=tmp.z;
  }
  var partnerSea=isWater(P.partner.position.x,P.partner.position.z)&&groundHeight(P.partner.position.x,P.partner.position.z)<0;
  var partnerPitch=partnerSea?swimPitch(pSpeed):0;
  var partnerTargetY=partnerSea?(-0.98*Math.cos(partnerPitch)+0.04+Math.sin(time*2.2+1.7)*0.05)
    :groundHeight(P.partner.position.x,P.partner.position.z);
  P.partner.position.y=partnerTargetY>=P.partner.position.y?partnerTargetY
    :Math.max(partnerTargetY,P.partner.position.y-dt*10);
  P.partner.rotation.x=lerp(P.partner.rotation.x,partnerPitch,1-Math.pow(0.001,dt));
  P.partner.rotation.y=partnerState.heading;
  if(partnerSea){
    var pBack=Math.sin(P.partner.rotation.x)*0.95;
    partnerState.backX=-Math.sin(partnerState.heading)*pBack;
    partnerState.backZ=-Math.cos(partnerState.heading)*pBack;
    P.partner.position.x+=partnerState.backX;
    P.partner.position.z+=partnerState.backZ;
    animateSwim(P.partner,pSpeed,dt,time);
  }else animatePerson(P.partner,pSpeed,dt,time);
  /* passos do sócio (NPC): som real, amarrado à distância andada */
  if(!partnerSea&&pSpeed>0.9){
    partnerState.stepAcc=(partnerState.stepAcc||0)+pSpeed*dt;
    if(partnerState.stepAcc>=(pSpeed>4.5?2.45:1.55)){
      partnerState.stepAcc=0;
      npcStepSound(P.partner.position.x,P.partner.position.z,pSpeed,0.17);
    }
  }
}

/* ================= update: driving ================= */
function surfaceAt(x,z){
  if(typeof expansionSurface==='function'){var es=expansionSurface(x,z);if(es)return es;}
  var gh=groundHeight(x,z),th=terrainHeight(x,z);
  if(distHighways(x,z)<0.4)return gh>th+0.8?'pier':'asphalt'; /* Avenida da Praia é asfalto, não areia */
  if(gh>th+0.8)return 'pier';
  if(inCity(x,z)&&onGridRoad(x,z))return 'asphalt';
  if(isWater(x,z))return 'sand';
  if(inSandLand(x,z))return 'sand';
  if(inCity(x,z))return 'sidewalk';
  if(th<1.15&&distPolyEdge(x,z,SEA_POLY)<14)return 'sand';
  return 'grass';
}
function nearestRoadHeading(x,z){
  var best=null,bd=1e12;
  ROAD_SEGMENTS.forEach(function(sg){
    var pts=sg.curve||[[sg.x1,sg.z1],[sg.x2,sg.z2]];
    for(var i=0;i<pts.length-1;i++){
      var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz;
      var t=L?clamp(((x-a[0])*dx+(z-a[1])*dz)/L,0,1):0;
      var px=a[0]+dx*t,pz=a[1]+dz*t,d=(x-px)*(x-px)+(z-pz)*(z-pz);
      if(d<bd){bd=d;best={x:px,z:pz,rot:Math.atan2(dx,dz)};}
    }
  });
  return best;
}
function carInWater(car){
  return isWater(car.x,car.z)&&groundHeight(car.x,car.z)<-0.15&&distHighways(car.x,car.z)>1;
}
function resetCarToRoad(car,announce){
  var snap=nearestRoadHeading(car.x,car.z);
  if(snap){car.x=snap.x;car.z=snap.z;car.heading=snap.rot;}
  else{car.x=PLAZA.x;car.z=PLAZA.z+16;car.heading=0;}
  car.speed=0;car.steer=0;car._pitch=0;car._roll=0;car.susp=null;car._parkKey=null;
  alignCarToTerrain(car,0,0);
  if(announce)toast('💦 CARRO RESGATADO','O guincho tirou o carro da água e deixou na rua',2800);
}
function carMaxSpeed(car){return car.super?54:(car.type==='sport'?40:(car.type==='moto'?39:(car.type==='food'?22:(car.type==='tow'?24:(car.type==='truck'?24:(car.type==='bus'?25:(car.type==='pickup'?28:(car.type==='police'?35:31))))))));}
function updateDriving(dt,time){
  var car=P.inCar,inp=inputVector();
  var surf=surfaceAt(car.x,car.z);P.surface=surf;
  var surfGrip={asphalt:1,sidewalk:0.94,sand:0.58,grass:0.72,pier:0.9}[surf];
  var throttle=-inp.y;              /* joystick up / W = accelerate */
  if(car.flipped){
    /* capotado: acelera só balança; Espaço (freio de mão) desvira com esforço */
    throttle=0;
    car.rollVel+=(inp.x*1.4+Math.sin(elapsed*3)*0.12)*dt;
    if((keys.Space||btnFlags.jump)&&car._unflipCd<=0){
      car._unflipCd=1.2;
      car.rollVel+=(car.rollAngle>0?-1:1)*5.4;car._unflipping=1.4;
      applyCarDamage(car,'roof',9);
      toast('🔄 DESVIROU!','O teto pagou o preço, sócio',2200);
      sfx('crash');P.shake=Math.max(P.shake,0.6);
    }
  }
  car._unflipCd=Math.max(0,(car._unflipCd||0)-dt);
  var steerInput=inp.x;
  var handbrake=keys.Space||btnFlags.jump;
  var turbo=(keys.ShiftLeft||keys.ShiftRight||btnFlags.run||(IS_TOUCH&&throttle>0.92))&&throttle>0;
  /* carro detonado manca igual GTA: saúde baixa corta o fôlego do motor
     (antes health caía pra baixo de zero e o carro andava como novo) */
  car.health=clamp(car.health,0,100);
  var wreckF=car.health<25?0.52:(car.health<50?0.78:1);
  if(car.health<25&&!car._wreckWarned){car._wreckWarned=true;toast('💨 CARRO DETONADO','Motor morrendo — leva pra Oficina Neon antes que pare de vez',2800);}
  if(car.health>60)car._wreckWarned=false;
  var maxF=carMaxSpeed(car)*(turbo?1.35:1)*(1-0.55*flatTire)*surfGrip*wreckF;
  /* escapamento dinâmico: nível 2+ o motor tosse e perde força no engasgo */
  var misfireF=(typeof carMisfireFactor==='function')?carMisfireFactor(car,elapsed):1;
  if(throttle>0)car.speed+=throttle*misfireF*(turbo?26:17)*(surf==='sand'?0.6:surf==='grass'?0.78:1)*dt*(1-Math.max(0,car.speed)/ (maxF*1.25));
  else if(throttle<0){
    if(car.speed>1)car.speed+=throttle*30*dt;       /* brake */
    else car.speed+=throttle*11*dt;                  /* reverse */
  }
  car.speed-=car.speed*(handbrake?0.85:0.32)*dt;
  if(Math.abs(throttle)<0.05&&Math.abs(car.speed)<0.25)car.speed=0;
  /* ladeira de verdade: subida segura, descida embala; encosta íngreme
     demais vira parede — carro não escala montanha na vertical */
  var grade=(groundHeight(car.x+Math.sin(car.heading)*3,car.z+Math.cos(car.heading)*3)
            -groundHeight(car.x-Math.sin(car.heading)*3,car.z-Math.cos(car.heading)*3))/6;
  car.speed-=9.8*0.72*grade/Math.sqrt(1+grade*grade)*dt;
  if(grade>0.85&&car.speed>3.5)car.speed=Math.max(3.5,car.speed-26*dt);
  car.speed=clamp(car.speed,-11,maxF);
  if(flatTire>0&&flatTire<1)flatTire=Math.min(1,flatTire+dt*0.10); /* pneu esvaziando aos poucos */
  if(Math.abs(P.spinVel)>0.02){car.heading+=P.spinVel*dt;P.spinVel*=Math.pow(0.12,dt);} /* rodando do PIT */
  /* direção solta (pedido do diretor): o volante vira bem mais — era
     limitado demais e a curva demorava um ano. Ângulo maior em baixa,
     ainda firme em alta pra não ficar nervoso na estrada. */
  var steerMax=0.84/(1+Math.abs(car.speed)*0.030)*(surf==='sand'?0.82:1)*(car.type==='moto'?1.25:(car.type==='food'||car.type==='tow'?0.85:(car.type==='truck'||car.type==='bus'?0.72:1)));
  car.steer=lerp(car.steer,steerInput*steerMax+(flatTire>0?Math.sin(elapsed*2.6)*0.09*flatTire:0),1-Math.pow(0.000001,dt));
  if(Math.abs(car.speed)>0.15){
    car._yawRate=-car.steer*car.speed*0.21/(1+Math.abs(car.speed)*0.02)*(handbrake?1.65:1);
    car.heading+=car._yawRate*dt;
  }else car._yawRate=0;
  /* subpassos anti-túnel: a 200km/h com dt de 0.05 o carro andava 3,6m
     num frame só e atravessava poste, muro fino e parede sem colidir.
     Nenhum subpasso anda mais que 0,85m — colisão sempre enxerga o muro */
  var subSteps=Math.max(1,Math.min(8,Math.ceil(Math.abs(car.speed)*dt/0.85)));
  var sdt=dt/subSteps;
  for(var si=0;si<subSteps;si++){
    var preX=car.x,preZ=car.z,preG=groundHeight(car.x,car.z);
    car.x+=Math.sin(car.heading)*car.speed*sdt;
    car.z+=Math.cos(car.heading)*car.speed*sdt;
    var stepRise=groundHeight(car.x,car.z)-preG;
    var stepDist=Math.max(0.02,dist2d(preX,preZ,car.x,car.z));
    if(stepRise>1.15&&stepRise/stepDist>1.35){
      /* bateu numa parede de terreno: para em vez de teleportar pra cima */
      car.x=preX;car.z=preZ;
      if(Math.abs(car.speed)>6&&car.crashCd<=0){car.crashCd=0.7;sfx('crash');crashBanter();P.shake=Math.min(1,Math.abs(car.speed)/26);}
      car.speed*=-0.15;
      break;
    }
    /* BOMBA DE COMBUSTÍVEL primeiro (bug do diretor: a checagem ficava
       DEPOIS da colisão genérica — o colisor da bomba empurrava o carro
       pra fora, o break da batida pulava o resto do frame e a distância
       do centro do carro nunca chegava no limite: nunca explodia).
       Agora testa os círculos da frente/trás/centro do carro contra a
       bomba antes de qualquer empurrão. */
    if(typeof FUEL_PUMPS!=='undefined'&&Math.abs(car.speed)>0.8){
      var bpOff=Math.max(0.55,car.dims.len/2-1.05),bpR=car.dims.wid/2+0.26;
      for(var fp=0;fp<FUEL_PUMPS.length;fp++){
        var pump=FUEL_PUMPS[fp];
        if(!pump.alive)continue;
        var pumpHit=false;
        [-bpOff,0,bpOff].forEach(function(off){
          if(dist2d(car.x+Math.sin(car.heading)*off,car.z+Math.cos(car.heading)*off,pump.x,pump.z)<bpR+0.5)pumpHit=true;
        });
        if(!pumpHit)continue;
        if(Math.abs(car.speed)>2.2){
          applyCarDamage(car,carSideFrom(car,pump.x,pump.z),55,pump.x,pump.z);
          startSlowmo(2.8,0.16);
          explodePump(pump,true);
          car.speed*=0.25;
        }else if(!pump.nudgeCd||elapsed>pump.nudgeCd){
          /* encostou devagar: não explode na hora, mas amassa e vaza —
             insistir na pancada derruba a bomba igual GTA */
          pump.nudgeCd=elapsed+0.6;
          pump.hp-=Math.abs(car.speed)*16;
          sfx('crash');P.shake=Math.max(P.shake,0.35);
          spawnPuff(pump.x,groundHeight(pump.x,pump.z)+1.1,pump.z,
            {color:0xffd98a,size:0.5,vy:1.4,life:0.7,opacity:0.8,grow:1.6,additive:true});
          if(pump.hp<=0){startSlowmo(2.8,0.16);explodePump(pump,true);}
          else toast('⛽ CUIDADO!','A bomba tá vazando combustível…',2000);
        }
        break;
      }
    }
    /* collision: two circles (tamanho real do veículo: moto fina, food truck largo) */
    var before={x:car.x,z:car.z};
    var probeOff=Math.max(0.55,car.dims.len/2-1.05),probeR=car.dims.wid/2+0.26;
    [-probeOff,probeOff].forEach(function(off){
      var probe={x:car.x+Math.sin(car.heading)*off,z:car.z+Math.cos(car.heading)*off};
      if(collideCircle(probe,probeR)){
        car.x=probe.x-Math.sin(car.heading)*off;
        car.z=probe.z-Math.cos(car.heading)*off;
      }
    });
    var moved=dist2d(before.x,before.z,car.x,car.z);
    /* detector de batidas: encostar/raspar devagar é só arranhão no
       ponto exato (amount baixo cai no tier scratch), não é batida */
    if(moved>0.10&&Math.abs(car.speed)>0.9&&Math.abs(car.speed)<=4.4&&car.crashCd<=0){
      car.crashCd=0.55;
      var spx=car.x-before.x,spz=car.z-before.z;
      applyCarDamage(car,carSideFrom(car,car.x-spx*4,car.z-spz*4),
        Math.abs(car.speed)*0.95,car.x+spx*4,car.z+spz*4,undefined,1);
    }
    if(moved>0.3&&Math.abs(car.speed)>4&&car.crashCd<=0){
      car.crashCd=0.7;sfx('crash');crashBanter();P.shake=Math.min(1,Math.abs(car.speed)/26);
      /* amassa o lado que bateu: frente/esquerdo/direito/trás, igual GTA */
      var pushX=car.x-before.x,pushZ=car.z-before.z;
      var hitSide=carSideFrom(car,car.x-pushX*4,car.z-pushZ*4);
      applyCarDamage(car,hitSide,Math.abs(car.speed)*0.95,car.x+pushX*4,car.z+pushZ*4,undefined,1); /* parede/prédio: dureza máxima */
      if(Math.abs(car.speed)>17)damage(6);
      /* batida lateral forte em velocidade pode capotar */
      if((hitSide==='left'||hitSide==='right')&&Math.abs(car.speed)>15)
        car.rollVel+=(hitSide==='left'?1:-1)*Math.abs(car.speed)*0.09;
      car.speed*=-0.22;
      break; /* bateu: não continua empurrando o resto do frame */
    }
  }
  car.crashCd-=dt;
  /* hit other cars */
  cars.forEach(function(o){
    if(o===car)return;
    var d=dist2d(car.x,car.z,o.x,o.z);
    var touchD=Math.max(1.7,(car.dims.len+o.dims.len)*0.36);
    if(d<touchD){
      var push=(touchD-d)/2,ang=Math.atan2(car.x-o.x,car.z-o.z);
      car.x+=Math.sin(ang)*push;car.z+=Math.cos(ang)*push;
      o.x-=Math.sin(ang)*push;o.z-=Math.cos(ang)*push;
      /* o empurrão carro×carro não pode enfiar nenhum dos dois num prédio:
         retesta os dois círculos dos dois carros contra o cenário */
      [car,o].forEach(function(cc){
        [-1.35,1.35].forEach(function(off){
          var probe={x:cc.x+Math.sin(cc.heading)*off,z:cc.z+Math.cos(cc.heading)*off};
          if(collideCircle(probe,1.25)){
            cc.x=probe.x-Math.sin(cc.heading)*off;
            cc.z=probe.z-Math.cos(cc.heading)*off;
          }
        });
      });
      /* entalado entre o outro carro e um prédio: o cenário empurrou de
         volta e os dois continuam sobrepostos — amortece em vez de deixar
         a velocidade acumular vibrando no canto até "explodir" pra fora */
      if(dist2d(car.x,car.z,o.x,o.z)<touchD*0.92){car.speed*=0.55;if(o.speed)o.speed*=0.7;}
      if(o.mode==='parked'||o.mode==='roadblock')
        o.mesh.position.set(o.x,groundHeight(o.x,o.z),o.z);
      if(Math.abs(car.speed)>3.2&&car.crashCd<=0){
        car.crashCd=0.8;
        if(Math.abs(car.speed)>7){sfx('crash');crashBanter();P.shake=0.7;}
        /* força pela velocidade de impacto; carro amassa (dureza 0,72),
           não é parede — encostão vira arranhão nos dois */
        applyCarDamage(o,carSideFrom(o,car.x,car.z),Math.abs(car.speed)*0.95,car.x,car.z,undefined,0.72);
        applyCarDamage(car,carSideFrom(car,o.x,o.z),Math.abs(car.speed)*0.8,o.x,o.z,undefined,0.72);
        if(o.mode==='traffic')o.cruise=Math.min(o.cruise||10,5);
        P.crimeCd=0;addWanted(1,'Você bateu em outro carro!');
        car.speed*=0.45;
      }
    }
  });
  if(carInWater(car)){
    resetCarToRoad(car,true);
    P.shake=Math.max(P.shake,0.45);sfx('crash');
    camYaw=car.heading+Math.PI;
  }
  P.x=car.x;P.z=car.z;P.heading=car.heading;P.speed=Math.abs(car.speed);
  P.odo+=Math.abs(car.speed)*dt;
  /* relevo de cada terreno no corpo do carro, amarrado à distância (textura do chão) */
  var relief={asphalt:[0.008,2.4],sidewalk:[0.018,2.9],sand:[0.02,0.55],grass:[0.03,1.1],pier:[0.02,5.2]}[surf];
  var sf=clamp(Math.abs(car.speed)/18,0,1);
  var bob=Math.sin(P.odo*relief[1]*2.2)*relief[0]*sf;
  var carGroundY=groundHeight(car.x,car.z);P.y=carGroundY;
  /* voo em crista/queda: sai do chão, cai e amassa conforme o pouso */
  var aheadGround=groundHeight(car.x+Math.sin(car.heading)*4.5,car.z+Math.cos(car.heading)*4.5);
  if(car.airY<=0&&Math.abs(car.speed)>19&&carGroundY-aheadGround>1.5){
    car.vy=Math.abs(car.speed)*0.10;car.airY=0.05;
  }
  if(car.airY>0||car.vy>0){
    car.vy-=19*dt;car.airY+=car.vy*dt;
    car.pitchAir=lerp(car.pitchAir||0,clamp(-car.vy*0.045,-0.4,0.5),1-Math.pow(0.01,dt));
    if(car.airY<=0){
      car.airY=0;
      var landHit=Math.abs(car.vy);
      if(car.susp){car.susp.yVel-=landHit*0.55;car.susp.pVel+=landHit*0.05;} /* pouso comprime as molas */
      car.vy=0;car.pitchAir=0;
      if(landHit>6){
        applyCarDamage(car,Math.abs(car.rollAngle)>1.1?'roof':'front',landHit*1.7);
        sfx('crash');P.shake=Math.max(P.shake,0.75);
        if(landHit>10)damage(7);
      }else if(landHit>3){P.shake=Math.max(P.shake,0.35);jointThump(surf,0.8);}
    }
  }
  /* capotagem: curva forte + freio de mão / batida lateral rolam o carro;
     passou de ~70° não volta sozinho — teto amassa ao encostar */
  var latG=-car.steer*car.speed*Math.abs(car.speed)*0.011;
  if(!car.flipped&&Math.abs(car.speed)>15&&Math.abs(latG)>2.15&&(handbrake||surf!=='asphalt'))
    car.rollVel+=Math.sign(latG)*(Math.abs(latG)-2.0)*dt*2.3;
  var restoring=car.flipped?0:-Math.sin(car.rollAngle)*7.5;
  car._unflipping=Math.max(0,(car._unflipping||0)-dt);
  car.rollVel+=(restoring-car.rollVel*(car._unflipping>0?0.55:2.1))*dt;
  car.rollAngle+=car.rollVel*dt;
  if(Math.abs(car.rollAngle)>2.45){
    if(!car.flipped){
      car.flipped=true;
      applyCarDamage(car,'roof',26);
      sfx('crash');P.shake=1;damage(9);
      toast('🙃 CAPOTOU!','Espaço pra desvirar ou E pra sair do carro',3400);
    }
    car.rollAngle=clamp(car.rollAngle,-Math.PI,Math.PI);
    car.rollVel*=0.4;
    car.speed*=Math.pow(0.25,dt);
  }else if(car.flipped&&Math.abs(car.rollAngle)<0.6){
    car.flipped=false;car.rollAngle*=0.4;
  }
  var rollLift=Math.abs(Math.sin(car.rollAngle))*car.dims.wid*0.34+(car.flipped?car.dims.height*0.32:0);
  /* suspensão do jogador: molas por roda, mergulho/cabrada e inclinação
     na curva; rodas sempre apoiadas na superfície (sem afundar/flutuar) */
  var accelNow=dt>0?clamp((car.speed-(car._prevSpeed===undefined?car.speed:car._prevSpeed))/dt,-26,26):0;
  car._prevSpeed=car.speed;
  car._accelSm=lerp(car._accelSm||0,accelNow,1-Math.pow(0.001,dt));
  var bodyYNow=alignCarToTerrain(car,dt,2,{
    dive:clamp(car._accelSm*0.0098,-0.11,0.11),
    /* body roll: a carroceria inclina pra fora da curva com o peso,
       proporcional à força lateral — nada de carro durão */
    lean:clamp((car._yawRate||0)*Math.abs(car.speed)*0.0038,-0.14,0.14)*(car.type==='moto'?1.5:1)+flatTire*0.035,
    extraPitch:(car.pitchAir||0)+Math.sin(P.odo*relief[1]*2.2+1.2)*relief[0]*0.4*sf,
    extraRoll:Math.sin(P.odo*relief[1]*1.83)*relief[0]*0.45*sf,
    airY:car.airY,bobY:bob,lift:rollLift});
  P.y=bodyYNow;
  /* moto: os dois visíveis, sentados um atrás do outro */
  if(car.type==='moto'){
    P.mesh.visible=true;P.partner.visible=PARTNER_ORDER.mode!=='decoy';
    var seatY=bodyYNow+car.airY+0.52;
    P.mesh.position.set(car.x+Math.sin(car.heading)*0.12,seatY,car.z+Math.cos(car.heading)*0.12);
    P.mesh.rotation.set(0.24,car.heading,car.rollAngle*0.9);
    P.mesh.userData.legL.rotation.x=-1.15;P.mesh.userData.legR.rotation.x=-1.15;
    P.mesh.userData.armL.rotation.x=-0.85;P.mesh.userData.armR.rotation.x=-0.85;
    if(P.partner.visible){
      P.partner.position.set(car.x-Math.sin(car.heading)*0.62,seatY+0.06,car.z-Math.cos(car.heading)*0.62);
      P.partner.rotation.set(0.2,car.heading,car.rollAngle*0.9);
      P.partner.userData.legL.rotation.x=-1.15;P.partner.userData.legR.rotation.x=-1.15;
      P.partner.userData.armL.rotation.x=-0.7;P.partner.userData.armR.rotation.x=-0.7;
    }
  }
  updateCarFx(car,dt,throttle); /* fumaça do escapamento + motor/fogo */
  var jointSize=surf==='sidewalk'?2.19:(surf==='pier'?1.2:0);
  if(jointSize&&Math.abs(car.speed)>5){
    var joint=Math.floor(P.odo/jointSize);
    if(car._joint!==undefined&&joint!==car._joint){
      P.shake=Math.max(P.shake,0.06*sf);
      jointThump(surf,sf); /* claque da junta/tábua sob o pneu */
    }
    car._joint=joint;
  }
  car.mesh.userData.wheels.forEach(function(w,i){
    w.rotation.x+=car.speed*dt/0.38;
    if(car.type==='moto'?(i===0):(i<2))w.rotation.y=-car.steer;
  });
  if(car.mesh.userData.tailMat){
    var braking=throttle<-0.08&&car.speed>0.5;
    car.mesh.userData.tailMat.color.setRGB(braking?2.2:1.35,braking?0.28:0.16,braking?0.36:0.24);
    if(car.mesh.userData.tailGlow)car.mesh.userData.tailGlow.material.opacity=braking?0.85:0.5;
  }
  if(turbo&&Math.abs(car.speed)>8)P.shake=Math.max(P.shake,0.08);
  $('speedN').textContent=Math.round(Math.abs(car.speed)*3.6);
  playerEngineAudio(car,throttle,turbo,dt); /* sintetizador por RPM: segura o giro sem bombear */
  /* derrapagem só grita no asfalto/calçada; na grama e areia vira farfalhar */
  var skidVol=(handbrake&&Math.abs(car.speed)>7)?(surf==='asphalt'||surf==='sidewalk'?0.4:(surf==='pier'?0.22:0.07)):0;
  loopNode('skid',skidVol,1);
  updateSurfaceLoop(surf,Math.abs(car.speed),dt); /* pneu em cada terreno */
}

/* ================= traffic & police AI ================= */
function pointInCollider(x,z,pad){
  var near=collidersNear(x,z);
  for(var i=0;i<near.length;i++){
    var c=near[i];
    if(c.densityFrac&&c.densityFrac>mobileDensityFrac()+0.001)continue;
    var dx=x-c.x,dz=z-c.z;
    if(c.rot){var cs=Math.cos(c.rot),sn=Math.sin(c.rot),lx=dx*cs-dz*sn,lz=dx*sn+dz*cs;dx=lx;dz=lz;}
    if(Math.abs(dx)<c.hw+pad&&Math.abs(dz)<c.hd+pad)return true;
  }
  return false;
}
function driveAI(car,tx,tz,dt,cruise,avoid){
  if(carInWater(car)){resetCarToRoad(car,false);return;}
  /* desvia de prédio à frente mirando ao lado dele */
  var probeX=car.x+Math.sin(car.heading)*8,probeZ=car.z+Math.cos(car.heading)*8;
  if(pointInCollider(probeX,probeZ,1.7)){
    var cross=(tx-car.x)*Math.cos(car.heading)-(tz-car.z)*Math.sin(car.heading);
    var sideSign=cross>=0?1:-1;
    tx+=Math.cos(car.heading)*sideSign*11;
    tz+=-Math.sin(car.heading)*sideSign*11;
  }
  var dx=tx-car.x,dz=tz-car.z;
  var targetHeading=Math.atan2(dx,dz);
  var diff=(targetHeading-car.heading)%(Math.PI*2);
  if(diff>Math.PI)diff-=Math.PI*2;if(diff<-Math.PI)diff+=Math.PI*2;
  var desired=cruise*(1-clamp(Math.abs(diff)*0.55,0,0.72));
  if(avoid){
    var aheadX=car.x+Math.sin(car.heading)*6.5,aheadZ=car.z+Math.cos(car.heading)*6.5;
    if(dist2d(aheadX,aheadZ,P.x,P.z)<4.4)desired=0;
    cars.forEach(function(o){
      if(o!==car&&dist2d(aheadX,aheadZ,o.x,o.z)<4)desired=Math.min(desired,2);
    });
  }
  /* separação: viaturas não se empilham uma na outra */
  cars.forEach(function(o){
    if(o!==car&&(o.mode==='police'||o.mode==='roadblock')){
      var d=dist2d(car.x,car.z,o.x,o.z);
      if(d<5.2&&d>0.01){
        car.x+=(car.x-o.x)/d*dt*2.4;
        car.z+=(car.z-o.z)/d*dt*2.4;
      }
    }
  });
  /* travou contra parede/carro: engata ré e sai */
  if(car.reverseT>0){
    car.reverseT-=dt;
    car.heading+=clamp(diff,-1.2*dt,1.2*dt);
    car.speed=lerp(car.speed,-6.5,1-Math.pow(0.01,dt));
  }else{
    car.heading+=clamp(diff,-1.5*dt,1.5*dt)*(0.55+clamp(Math.abs(car.speed)/14,0,1));
    car.speed=lerp(car.speed,desired,1-Math.pow(0.02,dt));
    if(desired>6&&Math.abs(car.speed)<1.2){
      car.stuckT=(car.stuckT||0)+dt;
      if(car.stuckT>1.4){car.reverseT=0.85;car.stuckT=0;}
    }else car.stuckT=0;
  }
  /* subida íngreme demais (cunhas de terreno/montanha): engatinha em vez de voar */
  var aheadRise=groundHeight(car.x+Math.sin(car.heading)*6,car.z+Math.cos(car.heading)*6)-groundHeight(car.x,car.z);
  if(aheadRise>2.4)car.speed=Math.min(car.speed,3);
  /* mesmo anti-túnel do jogador: viatura rápida em FPS baixo atravessava
     poste/muro e aparecia do outro lado do prédio */
  var aiSteps=Math.max(1,Math.min(6,Math.ceil(Math.abs(car.speed)*dt/0.85)));
  for(var ai=0;ai<aiSteps;ai++){
    car.x+=Math.sin(car.heading)*car.speed*(dt/aiSteps);
    car.z+=Math.cos(car.heading)*car.speed*(dt/aiSteps);
    /* viatura/sócio batendo na bomba também explode (antes só o jogador,
       e nem ele — ver bug da checagem depois da colisão) */
    if(typeof FUEL_PUMPS!=='undefined'&&Math.abs(car.speed)>3){
      var aiPumpHit=false;
      for(var ap=0;ap<FUEL_PUMPS.length;ap++){
        var aPump=FUEL_PUMPS[ap];
        if(aPump.alive&&dist2d(car.x,car.z,aPump.x,aPump.z)<2.6){
          explodePump(aPump,false);car.speed*=0.3;aiPumpHit=true;break;
        }
      }
      if(aiPumpHit)break;
    }
    var aiHit=false;
    var aiOff=Math.max(0.55,(car.dims?car.dims.len:4.9)/2-1.05);
    var aiR=(car.dims?car.dims.wid:2.1)/2+0.26;
    [-aiOff,aiOff].forEach(function(off){
      var probe={x:car.x+Math.sin(car.heading)*off,z:car.z+Math.cos(car.heading)*off};
      if(collideCircle(probe,aiR)){
        car.x=probe.x-Math.sin(car.heading)*off;
        car.z=probe.z-Math.cos(car.heading)*off;
        aiHit=true;
      }
    });
    if(aiHit){car.speed*=0.55;break;}
  }
  var npcYaw=dt>0?(car.heading-(car._prevHeading===undefined?car.heading:car._prevHeading))/dt:0;
  car._prevHeading=car.heading;
  alignCarToTerrain(car,dt,1,{lean:clamp(npcYaw*Math.abs(car.speed)*0.0038,-0.13,0.13)}); /* NPC: terreno + body roll na curva, versão leve */
  car.mesh.userData.wheels.forEach(function(w){w.rotation.x+=car.speed*dt/0.38;});
}
function updateTraffic(dt){
  cars.forEach(function(car){
    if(car.mode==='parked'&&carInWater(car)&&groundHeight(car.x,car.z)<-0.65)resetCarToRoad(car,car===P.lastCar||car===heroCar);
    if(car.mode==='parked'&&car!==P.inCar){
      var pk=car.x.toFixed(1)+','+car.z.toFixed(1)+','+car.heading.toFixed(2);
      if(car._parkKey!==pk){car._parkKey=pk;alignCarToTerrain(car,0,0);}
    }
    if(car.mode==='partner')return; /* sócio despistando dirige no módulo dele */
    if(car.mode!=='traffic'||car.wrecked)return;
    if(dist2d(car.x,car.z,P.x,P.z)>175)return; /* longe: nao gasta frame; fluidez > simulacao invisivel */
    if(!car.path||!car.path.length){car.mode='parked';car.speed=0;return;} /* sem rota: estaciona, nunca quebra o frame */
    if(!car.pathSmooth)car.pathSmooth=smoothLoop(car.path);
    var pts=car.pathSmooth;
    /* ponto mais perto + lookahead pela velocidade: condução em curva */
    var bestI=car.pathIdx%bestLen(pts),bd=1e18;
    function bestLen(a){return a.length;}
    for(var k=-6;k<26;k++){
      var idx=((car.pathIdx+k)%pts.length+pts.length)%pts.length;
      var dd=dist2d(car.x,car.z,pts[idx][0],pts[idx][1]);
      if(dd<bd){bd=dd;bestI=idx;}
    }
    car.pathIdx=bestI;
    var look=Math.round(clamp(Math.abs(car.speed)*0.55,3,11));
    var wp=pts[(bestI+look)%pts.length];
    if(car.baseCruise===undefined)car.baseCruise=car.cruise||10;
    if(car.cruise<car.baseCruise)car.cruise=Math.min(car.baseCruise,car.cruise+dt*0.6);
    var cruise=car.cruise||10;
    var stop=trafficLightStop(car,elapsed);
    if(stop!==null)cruise=Math.min(cruise,stop);
    /* freia pra pedestre na frente */
    var aheadX=car.x+Math.sin(car.heading)*7,aheadZ=car.z+Math.cos(car.heading)*7;
    for(var pi=0;pi<peds.length;pi++){
      var ped=peds[pi];
      if(!ped.densityOff&&ped.state!=='down'&&dist2d(aheadX,aheadZ,ped.mesh.position.x,ped.mesh.position.z)<3.6){
        cruise=Math.min(cruise,1.6);break;
      }
    }
    if(car.health<30)cruise=Math.min(cruise,6); /* carro detonado manca no trânsito */
    driveAI(car,wp[0],wp[1],dt,cruise,true);
    /* escapamento do trânsito + giroflex do guincho */
    if(dist2d(car.x,car.z,P.x,P.z)<55)updateCarFx(car,dt,0.35);
  });
}
var policeSpawnCd=0;
function spawnPolice(){
  /* ACABAMENTO 30/12: antes varria TODOS os pontos de rua ate 40x por
     viatura, todas no mesmo frame = travamento quando a policia juntava.
     Agora: uma varredura so, e o nascimento e escalonado no update. */
  var rp=null;
  var ang=rand(0,Math.PI*2),d=rand(72,108);
  rp=nearestRoadPoint(P.x+Math.sin(ang)*d,P.z+Math.cos(ang)*d,42,110);
  if(!rp)rp=nearestRoadPoint(P.x,P.z,30,1e9)||{x:PLAZA.x,z:PLAZA.z};
  var car=addCar('police',0xffffff,rp.x,rp.z,Math.atan2(P.x-rp.x,P.z-rp.z),'police');
  police.push(car);
}
function updatePolice(dt,time){
  /* viatura explodida vira destroço e sai da perseguição (outra assume) */
  for(var wi=police.length-1;wi>=0;wi--)if(police[wi].wrecked)police.splice(wi,1);
  var want=[0,1,2,2,3,4,5][clamp(P.wanted,0,6)]; /* polícia mais fácil: menos viatura por estrela */
  if(typeof PERF!=='undefined'&&(PERF.mobile||PERF.weak))want=Math.min(want,3); /* fluidez no aparelho dele > quantidade */
  policeSpawnCd=Math.max(0,(policeSpawnCd||0)-dt);
  if(police.length<want&&policeSpawnCd<=0){spawnPolice();policeSpawnCd=0.9;} /* uma por vez, sem engasgo */
  while(police.length>want){
    var c=police.pop();var i=cars.indexOf(c);if(i>=0)cars.splice(i,1);scene.remove(c.mesh);
  }
  /* ---- despistar: fora da vista, a polícia procura no último lugar visto ---- */
  garageCd=Math.max(0,garageCd-dt);
  var nearest0=1e9;
  police.forEach(function(c2){nearest0=Math.min(nearest0,dist2d(c2.x,c2.z,P.x,P.z));});
  var inGarage=dist2d(P.x,P.z,175,-73)<13, inPosto=dist2d(P.x,P.z,-185,-73)<13;
  var underBridge=baseHeight(P.x,P.z)>terrainHeight(P.x,P.z)+1.6&&groundHeight(P.x,P.z)<baseHeight(P.x,P.z)-1.2;
  var underCover=inGarage||inPosto||underBridge;
  var sighted=P.wanted>0&&(nearest0<30+P.wanted*3||
    (heli&&!underCover&&dist2d(heli.mesh.position.x,heli.mesh.position.z,P.x,P.z)<46));
  if(P.wanted<=0){policeHiddenT=0;searchToastShown=false;}
  else if(sighted){policeHiddenT=0;P.wantedCd=0;searchToastShown=false;lastKnown={x:P.x,z:P.z};}
  else{
    policeHiddenT+=dt;
    if(policeHiddenT>2&&!searchToastShown){
      searchToastShown=true;
      toast('👀 DESPISTANDO…','Fique fora da vista das viaturas e do helicóptero',2600);
    }
    if(policeHiddenT>2.5){
      P.wantedCd+=dt;
      if(P.wantedCd>3.5){
        P.wantedCd=0;P.wanted--;
        if(P.wanted<=0){P.wanted=0;toast('FICHA LIMPA','Você despistou a polícia!',2800);sfx('mission');}
        else toast('★'.repeat(P.wanted),'A polícia está perdendo seu rastro…',1800);
      }
    }
  }
  var searchX=sighted||P.wanted<=0?P.x:lastKnown.x;
  var searchZ=sighted||P.wanted<=0?P.z:lastKnown.z;
  var decoyOn=typeof partnerDecoyActive==='function'&&partnerDecoyActive();
  if(decoyOn&&P.wanted>0){
    /* sócio chamando atenção: o relógio de fuga anda bem mais rápido */
    policeHiddenT+=dt*1.6;
    if(policeHiddenT>2.5){
      P.wantedCd+=dt*1.8;
      if(P.wantedCd>3.5){
        P.wantedCd=0;P.wanted--;
        if(P.wanted<=0){P.wanted=0;toast('FICHA LIMPA',P.partnerName+' despistou a polícia por você!',3000);sfx('mission');}
        else toast('★'.repeat(P.wanted),P.partnerName+' tá segurando a polícia…',1800);
      }
    }
  }
  /* oficina despista e conserta; posto só conserta (sem viatura colada) */
  if(P.inCar&&garageCd<=0&&nearest0>28&&(inGarage||inPosto)){
    if(inGarage&&P.wanted>0){
      P.wanted=0;policeHiddenT=0;P.inCar.health=100;flatTire=0;garageCd=25;
      if(typeof repairCarVisual==='function')repairCarVisual(P.inCar);
      clearPolice();
      toast('🔧 OFICINA','Despistou a polícia e consertou o carro!',3000);sfx('mission');
    }else if(P.inCar.health<85||flatTire>0){
      P.inCar.health=100;flatTire=0;garageCd=25;
      if(typeof repairCarVisual==='function')repairCarVisual(P.inCar);
      toast(inGarage?'🔧 OFICINA':'⛽ POSTO NEON','Carro consertado, pneu trocado!',2400);sfx('cash');
    }
  }
  var nearest=1e9;
  police.forEach(function(car,idx){
    var d=dist2d(car.x,car.z,P.x,P.z);
    nearest=Math.min(nearest,d);
    var fwdX=Math.sin(P.heading),fwdZ=Math.cos(P.heading);
    var rightX=Math.cos(P.heading),rightZ=-Math.sin(P.heading);
    var role='chase';
    if(P.wanted>=4&&P.speed<8.5)role='box';
    else if(idx===2&&P.wanted>=3)role='pit';
    else if(idx===3&&P.wanted>=5)role='block';
    else if(idx===1&&P.wanted>=3)role='flankL';
    else if(idx>3&&P.wanted>=4)role=idx%2?'flankR':'chase';
    var tx,tz;
    if(role==='box'){
      /* boxing-in: anel ao redor do jogador que vai apertando */
      var ringA=idx/Math.max(1,police.length)*Math.PI*2+time*0.05;
      var ringR=clamp(9.5-P.bustedTimer*1.1,6.2,9.5);
      tx=P.x+Math.sin(ringA)*ringR;tz=P.z+Math.cos(ringA)*ringR;
    }else if(role==='pit'){
      /* unidade do PIT caça o canto traseiro do carro do jogador */
      var relSide=(car.x-P.x)*rightX+(car.z-P.z)*rightZ;
      var pitSide=relSide>=0?1:-1;
      tx=P.x-fwdX*3.4+rightX*pitSide*2.1+fwdX*P.speed*0.22;
      tz=P.z-fwdZ*3.4+rightZ*pitSide*2.1+fwdZ*P.speed*0.22;
    }else if(role==='block'){
      /* uma viatura corre na frente pra cortar o caminho */
      tx=P.x+fwdX*(24+P.speed*0.75);tz=P.z+fwdZ*(24+P.speed*0.75);
    }else if(role==='flankL'||role==='flankR'){
      var fs=role==='flankL'?-1:1;
      tx=P.x+rightX*fs*6.2+fwdX*(3+P.speed*0.35);
      tz=P.z+rightZ*fs*6.2+fwdZ*(3+P.speed*0.35);
    }else{
      /* interceptação preditiva: mira onde o jogador vai estar */
      var lead=P.inCar?clamp(d/42,0.15,0.85):0.15;
      tx=P.x+fwdX*P.speed*lead;tz=P.z+fwdZ*P.speed*lead;
    }
    var cap=19+P.wanted*1.7; /* viatura mais lenta que o seu carro */
    var cruise=d>70?cap+4:(d>20?cap:cap-8);
    if(role==='box')cruise=clamp(d*1.3,0,13);
    if(role==='pit')cruise=cap+1;
    if(role==='block'&&dist2d(car.x,car.z,tx,tz)<7)cruise=2.5;
    if(d<5.5&&P.speed<2.5)cruise=0;
    if(!sighted&&P.wanted>0){
      tx=lastKnown.x+Math.sin(idx*2.4+time*0.13)*11;
      tz=lastKnown.z+Math.cos(idx*2.4+time*0.13)*11;
      cruise=Math.min(cruise,12);
    }
    if(decoyOn&&idx%2===1){
      /* metade das viaturas morde a isca e vai atrás do sócio */
      tx=P.partner.position.x;tz=P.partner.position.z;
      cruise=Math.max(cruise,15);
    }
    driveAI(car,tx,tz,dt,cruise,false);
    /* flashing lights */
    var phase=Math.floor(time*5+idx)%2===0;
    if(car.mesh.userData.redL){
      car.mesh.userData.redL.material.color.setHex(phase?0xff2244:0x660011).multiplyScalar(phase?2.1:1);
      car.mesh.userData.blueL.material.color.setHex(phase?0x0a1a66:0x3388ff).multiplyScalar(phase?1:2.1);
      car.mesh.userData.sirenGlow.material.opacity=0.55+0.4*Math.sin(time*16+idx);
    }
    /* ram damage */
    if(P.inCar&&!garageOpen&&d<3.6&&Math.abs(car.speed)>10&&car.crashCd<=0){
      car.crashCd=1.4;sfx('crash');P.shake=0.6;damage(2);P.inCar.speed*=0.75;
    }
    car.crashCd-=dt;
    if(d>150&&sighted){ /* recycle far police */
      var ang=rand(0,Math.PI*2);
      var rp2=nearestRoadPoint(P.x+Math.sin(ang)*78,P.z+Math.cos(ang)*78,45,120);if(rp2){car.x=rp2.x;car.z=rp2.z;}
    }
  });
  /* busted check */
  if(P.wanted>0&&nearest<6.5&&P.speed<1.6&&!P.dead&&!garageOpen&&!(P.char==='luna'&&P.inCar&&nearest<26)){ /* Lúcia parada no carro com polícia cercando = final triste aos 4s, nunca prisão/respawn na mansão antes; na garagem comprando, ninguém é preso */
    P.bustedTimer+=dt;
    if(P.bustedTimer>0.4)$('hint').style.display='block',$('hint').innerHTML='🚔 A polícia está te cercando — <b>corre!</b>';
    if(P.bustedTimer>4.2)busted(); /* polícia mais fácil: dá tempo de fugir */
  }else P.bustedTimer=Math.max(0,P.bustedTimer-dt*2);
  /* ---- US-style tactics, scaled by wanted level ---- */
  pitCooldown-=dt;
  if(P.wanted>=3&&P.inCar&&Math.abs(P.inCar.speed)>5&&Math.abs(P.inCar.speed)<24&&pitCooldown<=0){
    police.forEach(function(car){
      var relX=car.x-P.x,relZ=car.z-P.z;
      var behind=-(relX*Math.sin(P.heading)+relZ*Math.cos(P.heading));
      var side=relX*Math.cos(P.heading)-relZ*Math.sin(P.heading);
      var d=Math.sqrt(relX*relX+relZ*relZ);
      if(behind>2.2&&behind<5.4&&Math.abs(side)>0.7&&Math.abs(side)<2.4&&Math.abs(car.speed)>Math.abs(P.inCar.speed)){
        pitCooldown=14;
        P.spinVel=(side>0?-1:1)*rand(1.9,2.5);
        P.inCar.speed*=0.7;P.shake=0.8;sfx('crash');damage(2);
        toast('MANOBRA PIT!','A viatura tocou sua traseira e te rodou!',2400);
      }
    });
  }
  /* spike strips at 3+ stars */
  spikeTimer-=dt;
  if(P.wanted>=4&&P.inCar&&Math.abs(P.inCar.speed)>9&&spikeTimer<=0&&!spikeStrip){
    var snapSpike=snapRoadAhead(46);
    if(snapSpike){spikeTimer=rand(24,36);makeSpikeStrip(snapSpike.x,snapSpike.z,snapSpike.rot);}
    else spikeTimer=4;
  }
  if(spikeStrip){
    spikeStrip.life-=dt;
    if(spikeHit()&&flatTire<0.3){
      flatTire=0.3;sfx('crash');P.shake=0.8;
      toast('PNEU FURADO!','Você passou na faixa de pregos — o pneu vai esvaziar aos poucos',2800);
      removeSpikeStrip();
    }else if(spikeStrip.life<=0||P.wanted<4)removeSpikeStrip();
  }
  /* roadblock at 4+ stars */
  roadblockTimer-=dt;
  if(P.wanted>=5&&P.inCar&&Math.abs(P.inCar.speed)>11&&roadblockTimer<=0){
    roadblockTimer=rand(34,48);spawnRoadblock();
  }
  if(P.wanted<5&&roadblock.length)clearRoadblock();
  if(roadblock.length&&roadblockCenter&&dist2d(P.x,P.z,roadblockCenter.x,roadblockCenter.z)>92)clearRoadblock();
  roadblock.forEach(function(c){
    if(c.cone)return;
    if(c.mesh.userData.redL){
      var rbPhase=Math.floor(time*5)%2===0;
      c.mesh.userData.redL.material.color.setHex(rbPhase?0xff2244:0x660011).multiplyScalar(rbPhase?2.1:1);
      c.mesh.userData.blueL.material.color.setHex(rbPhase?0x0a1a66:0x3388ff).multiplyScalar(rbPhase?1:2.1);
      c.mesh.userData.sirenGlow.material.opacity=0.55+0.4*Math.sin(time*16);
    }
    if(!P.inCar)return;
    if(dist2d(P.x,P.z,c.x,c.z)<3.6&&Math.abs(P.inCar.speed)>6&&P.inCar.crashCd<=0){
      P.inCar.crashCd=0.8;sfx('crash');P.shake=1;P.inCar.speed*=0.35;damage(5);
    }
  });
  /* air support at 5+ stars */
  if(P.wanted>=6&&!heli){heli=makeHeli();toast('🚁 APOIO AÉREO','Helicóptero da polícia te rastreando!',2600);}
  if(heli){
    if(P.wanted<6){removeHeli();}
    else{
      heli.angle+=dt*(0.36+P.wanted*0.045);
      var orbitR=P.wanted>=6?21:26;
      var hx=searchX+Math.sin(heli.angle)*orbitR,hz=searchZ+Math.cos(heli.angle)*orbitR;
      heli.mesh.position.x=lerp(heli.mesh.position.x||hx,hx,1-Math.pow(0.08,dt));
      heli.mesh.position.z=lerp(heli.mesh.position.z||hz,hz,1-Math.pow(0.08,dt));
      heli.mesh.position.y=P.y+(P.wanted>=6?26:31)+Math.sin(time*1.4)*1.3;
      heli.mesh.rotation.y=Math.atan2(P.x-heli.mesh.position.x,P.z-heli.mesh.position.z);
      heli.mesh.rotation.z=Math.sin(time*0.9)*0.06;
      heli.rotor.rotation.y+=dt*38;
      heli.tailRotor.rotation.x+=dt*44;
      heli.beacon.material.color.setHex(Math.sin(time*9)>0?0xff2244:0x550011);
      var heliDistXZ=dist2d(heli.mesh.position.x,heli.mesh.position.z,P.x,P.z);
      heli.spot.rotation.x=Math.atan2(heliDistXZ,heli.mesh.position.y)*0.88;
      heli.spot.position.z=heliDistXZ*0.34;
      heli.spotGround.position.x=lerp(heli.spotGround.position.x,searchX,1-Math.pow(0.001,dt));
      heli.spotGround.position.z=lerp(heli.spotGround.position.z,searchZ,1-Math.pow(0.001,dt));
      heli.spotGround.position.y=groundHeight(heli.spotGround.position.x,heli.spotGround.position.z)+0.25;
      heli.spotGround.material.opacity=0.16+Math.sin(time*7)*0.05;
      heli.chatter-=dt;
      if(heli.chatter<=0){heli.chatter=rand(13,19);playSample('policeradio',0.22);}
      /* spotlight keeps the wanted decay from helping */
      if(!sighted&&nearest>40){/* holofote perdeu o rastro: o relógio de fuga anda */}
    }
  }
  /* siren audio */
  if(sampleBufs.siren&&!sirenRealGain){
    var snode=playSample('siren',0.0001,true,0.8);
    if(snode){sirenRealGain=snode.gain;sirenRealGain._src=snode.src;}
  }
  if(sirenRealGain){
    sirenRealGain.gain.value=lerp(sirenRealGain.gain.value,P.wanted>0?clamp(0.5-nearest*0.004,0,0.42):0,0.06);
    /* item 73: Doppler — chegando aguda, passando cai o tom */
    if(sirenRealGain._src&&typeof scSirenRate==='function'&&P.wanted>0){
      var targetRate=scSirenRate(nearest,dt);
      var cur=sirenRealGain._src.playbackRate.value;
      sirenRealGain._src.playbackRate.value=lerp(cur,targetRate,0.08);
    }
  }
}
