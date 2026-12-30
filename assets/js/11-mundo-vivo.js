/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 11 de 19
   Mundo vivo
   ------------------------------------------------------------
   Pedestres, ciclo dia/noite, partículas, explosões, pegadas e natação.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= pedestrians ================= */
function updatePeds(dt,time){
  peds.forEach(function(ped){
    if(ped.densityOff)return; /* cortado pelo degrau do celular */
    if(ped.state!=='down'&&dist2d(ped.mesh.position.x,ped.mesh.position.z,P.x,P.z)>150)return; /* longe: congela, sem custo */
    var m=ped.mesh;
    if(ped.personality===undefined)ped.personality=pick(['flee','flee','caller','brave','flee','caller']);
    if(ped.hp===undefined)ped.hp=60;
    /* ragdoll: voa, cai rolando e fica no chão um tempo */
    if(ped.state==='down'){
      ped.timer-=dt;
      ped.vx=(ped.vx||0)*Math.pow(0.12,dt);ped.vz=(ped.vz||0)*Math.pow(0.12,dt);
      ped.vy=(ped.vy||0)-16*dt;
      m.position.x+=ped.vx*dt;m.position.z+=ped.vz*dt;
      var gy=groundHeight(m.position.x,m.position.z);
      m.position.y=Math.max(gy+0.12,(m.position.y||gy)+(ped.vy||0)*dt);
      if(m.position.y<=gy+0.13&&ped.vy<0)ped.vy*=-0.25;
      m.rotation.x=lerp(m.rotation.x,-Math.PI/2+0.12,1-Math.pow(0.001,dt));
      m.rotation.z=lerp(m.rotation.z,(ped.fallAxis||0)*0.5,1-Math.pow(0.01,dt));
      var tmpD={x:m.position.x,z:m.position.z};collideCircle(tmpD,0.5);
      m.position.x=tmpD.x;m.position.z=tmpD.z;
      if(ped.timer<=0){
        if(ped.hp<=0){ /* renasce longe, como pedestre novo */
          ped.hp=ped.isCop?100:60;
          if(ped.isCop&&ped.home){m.position.set(ped.home.x,groundHeight(ped.home.x,ped.home.z),ped.home.z);}
          else if(ped.home){m.position.set(ped.home.x+rand(-8,8),0,ped.home.z+rand(-8,8));m.position.y=groundHeight(m.position.x,m.position.z);}
          else{
            var rx2=pick(AVENUES)+9.8,rz2=rand(-110,110);
            m.position.set(rx2,groundHeight(rx2,rz2),rz2);
          }
        }
        ped.state=ped.isCop?'cop':(ped._afterDown||'flee');ped._afterDown=null;
        ped.timer=ped.state==='fight'?9:4;ped.threatX=P.x;ped.threatZ=P.z;ped.punchCd=0;
        m.rotation.x=0;m.rotation.z=0;ped.vx=0;ped.vz=0;ped.vy=0;
      }
      return;
    }
    var dx=m.position.x-P.x,dz=m.position.z-P.z;
    var d=Math.sqrt(dx*dx+dz*dz);
    if(ped.isCop&&ped.state==='cop'&&typeof updateCopPed==='function'){
      updateCopPed(ped,dt,time,d);return;
    }
    if(ped.state==='urban'&&typeof urbanPedTick==='function'){
      urbanPedTick(ped,dt,time);return; /* item 14: dupla conversando (módulo 22) */
    }
    /* mira apontada: mãos pra cima */
    if(typeof AIM!=='undefined'&&AIM.active&&SIDE.weapon&&d<17&&ped.state!=='fight'){
      var aimDot=(dx*Math.sin(P.heading)+dz*Math.cos(P.heading))/Math.max(0.01,d);
      if(aimDot>0.86&&ped.state!=='cower')pedReact(ped,P.x,P.z,'aim');
    }
    var speed=ped.speed;
    var moveHeading=ped.heading;
    if(ped.state==='cower'){
      ped.timer-=dt;speed=0;
      moveHeading=Math.atan2(P.x-m.position.x,P.z-m.position.z);
      if(m.userData.armL){m.userData.armL.rotation.x=-2.9;m.userData.armR.rotation.x=-2.9;}
      if(ped.timer<=0){ped.state='flee';ped.timer=4;ped.threatX=P.x;ped.threatZ=P.z;poseReset(m);}
    }else if(ped.state==='call'){
      ped.timer-=dt;speed=0;
      moveHeading=Math.atan2(P.x-m.position.x,P.z-m.position.z);
      if(m.userData.armR)m.userData.armR.rotation.x=-2.5; /* celular na orelha */
      if(ped.timer<=0&&!ped.called){
        ped.called=true;
        if(P.wanted<6){P.crimeCd=0;addWanted(1,'Um pedestre chamou a polícia!');}
        toast('📱 TESTEMUNHA','Alguém ligou pra polícia, sócio!',2200);
        ped.state='flee';ped.timer=5;ped.threatX=P.x;ped.threatZ=P.z;poseReset(m);
      }
    }else if(ped.state==='fight'){
      ped.timer-=dt;
      moveHeading=Math.atan2(P.x-m.position.x,P.z-m.position.z);
      speed=d>1.7?4.6:0;
      ped.punchCd=(ped.punchCd||0)-dt;
      if(d<1.9&&ped.punchCd<=0&&!P.inCar&&!P.dead){
        ped.punchCd=1.15;
        startPunch(m,1);
        setTimeout(function(){
          if(P.inCar||P.dead||ped.state!=='fight')return;
          if(dist2d(m.position.x,m.position.z,P.x,P.z)>2.6)return;
          playSample('crash',0.35,false,0,0,1.5,0.15);
          damage(6);P.shake=Math.max(P.shake,0.4);
          toast('👊 BRIGA!','O pedestre resolveu revidar!',1600);
        },228);
      }
      if(ped.timer<=0||P.inCar||d>34){ped.state='flee';ped.timer=4;ped.threatX=P.x;ped.threatZ=P.z;}
    }else if(ped.state==='flee'){
      ped.timer-=dt;
      var tx2=ped.threatX!==undefined?ped.threatX:P.x;
      var tz2=ped.threatZ!==undefined?ped.threatZ:P.z;
      moveHeading=Math.atan2(m.position.x-tx2,m.position.z-tz2);
      speed=5.7;
      if(ped.timer<=0)ped.state='walk';
    }else{
      /* remap de calçada: anda pela calçada da avenida até um destino,
         atravessa na esquina — nada de vagar no meio da pista */
      var threat=(P.inCar&&Math.abs(P.inCar.speed)>6&&d<15)||(P.wanted>=3&&d<9);
      if(threat){pedReact(ped,P.x,P.z,'flee');}
      else{
        if(!ped.dest||dist2d(m.position.x,m.position.z,ped.dest.x,ped.dest.z)<2.4){
          var beach=surfaceAt(m.position.x,m.position.z)==='sand';
          if(beach){
            var bt=clamp((m.position.x+76)/156+rand(-0.3,0.3),0,1);
            ped.dest={x:lerp(-76,80,bt),z:lerp(158,52,bt)+rand(-3,3)};
          }else if(ped.home){
            /* morador das terras do norte passeia em volta de casa */
            var ha=rand(0,6.28),hr=rand(6,ped.home.r||42);
            ped.dest={x:ped.home.x+Math.sin(ha)*hr,z:ped.home.z+Math.cos(ha)*hr};
          }else{
            var av=pick(AVENUES),side=Math.random()<0.5?-9.8:9.8;
            ped.dest={x:av+side,z:clamp(m.position.z+rand(-70,70),-118,126)};
            if(!inCity(ped.dest.x,ped.dest.z))ped.dest={x:m.position.x+rand(-24,24),z:m.position.z+rand(-24,24)};
          }
        }
        moveHeading=Math.atan2(ped.dest.x-m.position.x,ped.dest.z-m.position.z);
        speed=ped.speed;
      }
    }
    ped.heading=angleLerp(ped.heading,moveHeading,1-Math.pow(0.0001,dt));
    m.position.x+=Math.sin(ped.heading)*speed*dt;
    m.position.z+=Math.cos(ped.heading)*speed*dt;
    var pedG=groundHeight(m.position.x,m.position.z);
    var pedWet=isWater(m.position.x,m.position.z)&&pedG<0;
    if(pedWet){
      if(ped.dryX!==undefined)ped.heading=Math.atan2(ped.dryX-m.position.x,ped.dryZ-m.position.z);
      else ped.heading+=Math.PI;
      ped.dest=null;
    }else{ped.dryX=m.position.x;ped.dryZ=m.position.z;}
    if(pedG>16){ped.heading+=Math.PI;ped.dest=null;}
    var tmp={x:m.position.x,z:m.position.z};
    if(collideCircle(tmp,0.5)){m.position.x=tmp.x;m.position.z=tmp.z;ped.heading+=rand(1.6,2.6);ped.dest=null;
      pedG=groundHeight(m.position.x,m.position.z);pedWet=isWater(m.position.x,m.position.z)&&pedG<0;}
    m.position.y=pedWet?-0.62:pedG;
    m.rotation.y=ped.heading;
    animatePerson(m,(ped.state==='cower'||ped.state==='call')?0:speed,dt,time);
    /* passos do pedestre: gravação real, volume pela distância */
    if(!pedWet&&speed>0.9&&ped.state!=='cower'&&ped.state!=='call'){
      ped._stepAcc=(ped._stepAcc||0)+speed*dt;
      if(ped._stepAcc>=(speed>4?2.4:1.55)){
        ped._stepAcc=0;
        npcStepSound(m.position.x,m.position.z,speed,0.30);
      }
    }
    if(ped.state==='cower'&&m.userData.armL){m.userData.armL.rotation.x=-2.9;m.userData.armR.rotation.x=-2.9;}
    if(ped.state==='call'&&m.userData.armR)m.userData.armR.rotation.x=-2.5;
    /* pegadas do pedestre na areia também */
    if(speed>1&&surfaceAt(m.position.x,m.position.z)==='sand'){
      ped._footAcc=(ped._footAcc||0)+speed*dt;
      if(ped._footAcc>0.8){ped._footAcc=0;ped._footSide=(ped._footSide||1)*-1;
        leaveFootprint(m.position.x,m.position.z,ped.heading,ped._footSide);}
    }
    /* atropelamento com ragdoll */
    if(P.inCar&&Math.abs(P.inCar.speed)>4.5&&d<2.2){
      pedKnock(ped,P.x-Math.sin(P.heading)*2,P.z-Math.cos(P.heading)*2,Math.abs(P.inCar.speed)*0.55);
      P.crimeCd=0;addWanted(1,'Você atropelou um pedestre!');
      sfx('crash');P.shake=Math.max(P.shake,0.45);P.inCar.speed*=0.82;
      crimeWitness(P.x,P.z,26,'hit');
    }
  });
}

/* ================= pickups ================= */
function updatePickups(dt,time){
  pickups.forEach(function(p){
    if(p.taken){
      p.respawn-=dt;
      if(p.respawn<=0){p.taken=false;p.mesh.visible=true;}
      return;
    }
    p.mesh.rotation.y+=dt*2.2;
    p.mesh.position.y=groundHeight(p.x,p.z)+1+Math.sin(time*3+p.x)*0.22;
    if(dist2d(P.x,P.z,p.x,p.z)<2.3&&!P.dead){
      p.taken=true;p.mesh.visible=false;p.respawn=26;
      if(p.kind==='cash'){
        var v=Math.round(rand(40,110));addMoney(v);P.cashCollected++;
        if(missionIdx===4)missionData.cash=(missionData.cash||0)+1;
        toast('+$'+v,'Pacote de dinheiro coletado',1300);sfx('cash');
      }else if(p.kind==='health'){
        P.health=100;toast('VIDA CHEIA','Você se recuperou',1400);sfx('cash');
      }else{
        P.armor=100;toast('COLETE NOVO','Proteção máxima',1400);sfx('cash');
      }
    }
  });
}



/* ================= ATUALIZAÇÃO GRANDE (direção do Roger) =================
   Bombas que explodem em câmera lenta, dano do carro por lado com
   capotagem, fumaça de escapamento, pegadas na areia, Jason jogável com
   ordens pro sócio, natação com som real de água, veículos novos, ilusão
   de mapa gigante estilo San Andreas, sol no céu, ciclo de 10 minutos,
   procurado na interface, IA de pedestres, roda de armas com cobertura e
   mira, trânsito obedecendo semáforo e soco em todo mundo. */

/* ---------- ciclo dia/tarde/entardecer/noite: 10 minutos = 24h ---------- */
var DAY={phase:'TARDE',day:1,sunset:0,night:0,elev:0.6,
  sunDir:new THREE.Vector3(0.6,0.6,-0.38).normalize(),
  moonDir:new THREE.Vector3(-0.55,0.62,0.45).normalize(),
  lightDir:new THREE.Vector3(0.88,0.4,-0.38).normalize()};
var _cA=new THREE.Color(),_cB=new THREE.Color(),_cC=new THREE.Color();
function mix3(out,hexDay,hexSet,hexNight){
  _cA.setHex(hexDay);_cB.setHex(hexSet);_cC.setHex(hexNight);
  out.setRGB(_cA.r*DAY.day+_cB.r*DAY.sunset+_cC.r*DAY.night,
             _cA.g*DAY.day+_cB.g*DAY.sunset+_cC.g*DAY.night,
             _cA.b*DAY.day+_cB.b*DAY.sunset+_cC.b*DAY.night);
  return out;
}
function phaseLabel(h){
  if(h>=5&&h<7)return'AMANHECER';if(h>=7&&h<12)return'DIA';
  if(h>=12&&h<17.5)return'TARDE';if(h>=17.5&&h<19.5)return'ENTARDECER';
  if(h>=19.5||h<4.5)return'NOITE';return'MADRUGADA';
}
function updateDayCycle(dt){
  if(PHOTO_MODE){gameMinutes=18*60+35;} /* print: entardecer da identidade, parado */
  else if(P.started&&!CUT.active&&!SAD.active&&!escOpen&&!garageOpen){
    gameMinutes+=dt*2.4; /* 1440 min de jogo em 600s reais = ciclo de 10 minutos */
  }
  if(!isFinite(gameMinutes))gameMinutes=14*60+30;
  var h=((gameMinutes/60)%24+24)%24;
  DAY.phase=phaseLabel(h);
  /* sol nasce ~6h, se põe ~19h sobre o mar (leste da planta, como na arte) */
  var t=(h-6)/13;
  var elev=Math.sin(clamp(t,-0.25,1.25)*Math.PI);
  DAY.elev=elev;
  var az=-Math.cos(clamp(t,0,1)*Math.PI); /* -1 manhã, 0 meio-dia, +1 entardecer */
  DAY.sunDir.set(az*0.92,Math.max(elev,-0.35),-0.38).normalize();
  var mt=((h+5.5)%24)/12.5; /* lua faz o turno da noite */
  DAY.moonDir.set(-Math.cos(clamp(mt,0,1)*Math.PI)*0.8,Math.max(Math.sin(clamp(mt,0,1)*Math.PI),0.18),0.45).normalize();
  var dayRaw=sstep(0.16,0.48,elev);
  var setRaw=clamp(1-Math.abs(elev-0.06)/0.30,0,1);setRaw=setRaw*setRaw*(3-2*setRaw);
  var nightRaw=clamp(1-dayRaw-setRaw*0.85,0,1);
  if(elev<-0.12){dayRaw=0;setRaw*=clamp(1-(-elev-0.12)/0.18,0,1);nightRaw=1-setRaw;}
  var sum=Math.max(0.0001,dayRaw+setRaw+nightRaw);
  DAY.day=dayRaw/sum;DAY.sunset=setRaw/sum;DAY.night=nightRaw/sum;
  var sunVis=clamp((elev+0.10)/0.16,0,1);
  var moonVis=DAY.night;
  /* céu */
  if(skyMat.uniforms){
    skyMat.uniforms.uDay.value=DAY.day;
    skyMat.uniforms.uSunset.value=DAY.sunset;
    skyMat.uniforms.uNight.value=DAY.night;
    skyMat.uniforms.uSunDir.value.copy(DAY.sunDir);
    skyMat.uniforms.uMoonDir.value.copy(DAY.moonDir);
    skyMat.uniforms.uSunVis.value=sunVis;
    skyMat.uniforms.uMoonVis.value=moonVis;
  }
  HDR_SUN_DIR.copy(elev>-0.05?DAY.sunDir:DAY.moonDir);
  /* sol e lua desenhados no céu, acompanhando a câmera (nunca somem no horizonte) */
  var cp=camera.position;
  sun.position.set(cp.x+DAY.sunDir.x*1050,cp.y+DAY.sunDir.y*1050,cp.z+DAY.sunDir.z*1050);
  sunCore.position.set(cp.x+DAY.sunDir.x*1080,cp.y+DAY.sunDir.y*1080,cp.z+DAY.sunDir.z*1080);
  sunCore.lookAt(cp.x,cp.y,cp.z);
  var sunScale=300+DAY.sunset*260;
  sun.scale.set(sunScale,sunScale,1);
  sun.material.opacity=sunVis;
  sunCore.material.transparent=true;sunCore.material.opacity=sunVis;
  sun.visible=sunCore.visible=sunVis>0.01;
  moon.position.set(cp.x+DAY.moonDir.x*1050,cp.y+DAY.moonDir.y*1050,cp.z+DAY.moonDir.z*1050);
  moonCore.position.copy(moon.position);moonCore.lookAt(cp.x,cp.y,cp.z);
  moon.material.opacity=moonVis*0.95;moonCore.material.opacity=moonVis;
  moon.visible=moonCore.visible=moonVis>0.02;
  /* luz principal: sol de dia/entardecer, luar azul à noite */
  DAY.lightDir.copy(elev>-0.04?DAY.sunDir:DAY.moonDir);
  if(elev>-0.04){
    sunLight.intensity=0.35+3.0*clamp(elev*1.5+0.14,0,1);
    mix3(sunLight.color,0xfff2d8,0xff9a4d,0x7d9bff);
  }else{
    sunLight.intensity=0.62*DAY.night+0.12;
    sunLight.color.setHex(0x8fb0ff);
  }
  hemiLight.intensity=0.68*(DAY.day+DAY.sunset)+0.34*DAY.night;
  mix3(hemiLight.color,0xcfe6ff,0xffc4de,0x4455aa);
  mix3(hemiLight.groundColor,0x5a7a5a,0x2a2660,0x14142e);
  ambLight.intensity=0.13+0.10*DAY.night;
  mix3(ambLight.color,0xbfd4e6,0x6a5296,0x35407a);
  fill.intensity=0.34*DAY.day+0.5*DAY.sunset+0.42*DAY.night;
  rim.intensity=0.18*DAY.day+0.38*DAY.sunset+0.55*DAY.night; /* neon rebatendo à noite */
  if('environmentIntensity' in scene)
    scene.environmentIntensity=(PERF.mobile?mobileStep().env:Math.min(quality().env,PERF.env))*(0.30+0.70*DAY.day+0.45*DAY.sunset+0.16*DAY.night);
  /* neblina estilo San Andreas: esconde o fim do mapa e faz a cidade parecer
     gigante (pesquisa: fog + ruas sinuosas + distritos variados + marcos) */
  if(scene.fog){
    mix3(scene.fog.color,0xbcd9ea,0xdd84a8,0x161638);
    var fogK=PHOTO_MODE?1:(0.60*DAY.day+0.54*DAY.sunset+0.50*DAY.night);
    scene.fog.far=effectiveFogFar()*fogK;
    scene.fog.near=scene.fog.far*0.10;
  }
  DAY._frame=(DAY._frame||0)+1;
  if(DAY._frame%5!==0&&!PHOTO_MODE)return;
  /* postes acendem, janelas brilham, mar escurece: noite linda e legível */
  if(LAMP_MATS){
    var lampOn=0.12+0.88*clamp(DAY.night+DAY.sunset*0.55,0,1);
    LAMP_MATS.lens.color.setRGB(2.3*lampOn+0.25,1.85*lampOn+0.2,1.2*lampOn+0.14);
    LAMP_MATS.pool.opacity=0.04+0.52*lampOn;
    LAMP_MATS.glow.opacity=0.06+0.9*lampOn;
    LAMP_MATS.glow.size=5.4+2.2*lampOn;
  }
  if(typeof facadeMats!=='undefined')facadeMats.forEach(function(m){
    m.emissiveIntensity=0.16*DAY.day+0.42*DAY.sunset+1.0*DAY.night;
  });
  if(typeof seaMat!=='undefined'){
    mix3(seaMat.color,0x1478c2,0x0f6aa8,0x0a2a52);
    seaMat.emissiveIntensity=0.10*DAY.day+0.30*DAY.sunset+0.20*DAY.night;
  }
  cloudClusters.forEach(function(cl){
    cl.group.children.forEach(function(sp){
      if(sp.userData.baseTint===undefined)sp.userData.baseTint=sp.material.color.getHex();
      mix3(sp.material.color,0xffffff,sp.userData.baseTint,0x2a3060);
      sp.material.opacity=(sp.userData.baseOp!==undefined?sp.userData.baseOp:(sp.userData.baseOp=sp.material.opacity))*(0.35+0.65*(DAY.day+DAY.sunset));
    });
  });
  /* faróis e lanternas ganham força no escuro */
  var beamOp=0.018+0.10*clamp(DAY.night+DAY.sunset*0.6,0,1);
  cars.forEach(function(c){
    if(c.mesh.userData.beamMat)c.mesh.userData.beamMat.opacity=beamOp;
    if(c.mesh.userData.tailGlow)c.mesh.userData.tailGlow.material.opacity=0.3+0.55*DAY.night;
    if(c.mesh.userData.beaconMat&&c.type==='tow'){
      var bl=Math.sin(elapsed*7+c.x)>0;
      c.mesh.userData.beaconMat.color.setRGB(bl?2.4:0.7,bl?1.35:0.4,0.25);
    }
  });
  if(typeof headSpot!=='undefined')headSpot.intensity=120+420*clamp(DAY.night+DAY.sunset*0.5,0,1);
}

/* ---------- ilusão de mapa gigante (método San Andreas) ---------- */
var ILLUSION_GROUPS=[];
(function giantMapIllusion(){
  /* skyline distante em volta + outra cidade do outro lado do mar:
     o olho lê "metrópole sem fim", o mapa continua o da planta */
  var skylineMat=facadeMats[1]?facadeMats[1].clone():new THREE.MeshLambertMaterial({color:0x2a2a55});
  var N=PERF.weak?56:(PERF.mid?84:120);
  var inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),skylineMat,N);
  var dummy=new THREE.Object3D(),col=new THREE.Color();
  for(var i=0;i<N;i++){
    var ang=i/N*Math.PI*2+rand(-0.03,0.03);
    var rad=rand(600,880);
    var x=Math.cos(ang)*rad,z=Math.sin(ang)*rad*0.82;
    var wdt=rand(34,74),hgt=rand(46,168),dep=rand(34,74);
    dummy.position.set(x,hgt/2-6,z);
    dummy.scale.set(wdt,hgt,dep);
    dummy.rotation.set(0,rand(0,Math.PI),0);
    dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
    inst.setColorAt(i,col.setHSL(rand(0.62,0.92),0.32,rand(0.32,0.55)));
  }
  inst.instanceMatrix.needsUpdate=true;
  if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  scene.add(inst);ILLUSION_GROUPS.push(inst);
  /* cordilheira distante no norte/oeste fechando o horizonte */
  var mMat=new THREE.MeshLambertMaterial({color:0x3a3468});
  var mN=PERF.weak?24:(PERF.mid?32:42);
  var mInst=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7),mMat,mN);
  for(var j=0;j<mN;j++){
    var ma=rand(Math.PI*0.72,Math.PI*1.62); /* arco norte-oeste */
    var mr=rand(680,980);
    var mh=rand(90,230);
    dummy.position.set(Math.cos(ma)*mr,mh/2-14,Math.sin(ma)*mr*0.85);
    dummy.scale.set(rand(150,300),mh,rand(150,300));
    dummy.rotation.set(0,rand(0,Math.PI),0);
    dummy.updateMatrix();mInst.setMatrixAt(j,dummy.matrix);
  }
  mInst.instanceMatrix.needsUpdate=true;
  scene.add(mInst);ILLUSION_GROUPS.push(mInst);
  /* placas de estrada com distâncias generosas: a viagem PARECE longa */
  function roadSign(x,z,rot,lines){
    var cv=document.createElement('canvas');
    cv.width=Math.round(512*PERF.textureScale);cv.height=Math.round(256*PERF.textureScale);
    var g=cv.getContext('2d');g.scale(PERF.textureScale,PERF.textureScale);
    g.fillStyle='#0d5c3a';g.fillRect(0,0,512,256);
    g.strokeStyle='#ffffff';g.lineWidth=10;g.strokeRect(10,10,492,236);
    g.fillStyle='#ffffff';g.textAlign='left';
    lines.forEach(function(ln,i){
      g.font='700 52px "Arial Narrow", Arial';
      g.fillText(ln[0],36,84+i*76);
      g.textAlign='right';g.fillText(ln[1],476,84+i*76);g.textAlign='left';
    });
    var tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
    if('colorSpace' in tex)tex.colorSpace=THREE.SRGBColorSpace;
    var grp=new THREE.Group();grp.position.set(x,groundHeight(x,z),z);grp.rotation.y=rot;
    [-1.7,1.7].forEach(function(off){
      var post=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,4.6,8),matPole);
      post.position.set(off,2.3,0);post.castShadow=true;grp.add(post);
    });
    var board=new THREE.Mesh(new THREE.BoxGeometry(4.6,2.3,0.12),
      new THREE.MeshStandardMaterial({color:0x0d5c3a,roughness:.55}));
    board.position.y=4.4;board.castShadow=true;grp.add(board);
    [0.08,-0.08].forEach(function(off,i){
      var face=new THREE.Mesh(new THREE.PlaneGeometry(4.5,2.2),
        new THREE.MeshBasicMaterial({map:tex}));
      face.position.set(0,4.4,off);if(i)face.rotation.y=Math.PI;grp.add(face);
    });
    worldGroup.add(grp);
    registerProp(grp,'roadsign',x,z,rot);
  }
  roadSign(-14,24,0.5,[['CENTRO','12 km'],['PRAIA NEON','8 km']]);
  roadSign(84,-32,2.6,[['MANSÃO LÚCIA','18 km'],['PORTO','14 km']]);
  roadSign(-134,-32,-0.7,[['POSTO NEON','6 km'],['MONTANHA','21 km']]);
  roadSign(164,-62,3.4,[['OFICINA','4 km'],['AEROPORTO','32 km']]);
  roadSign(-54,54,1.2,[['PRAIA NEON','5 km'],['CENTRO','11 km']]);
  roadSign(44,2,-2.2,[['ILHA NEON','16 km'],['PONTE MIAMI','9 km']]);
})();

/* ---------- partículas: escapamento, fumaça, fogo, splash, explosão ---------- */
var FX={pool:[],active:[]};
(function initFx(){
  var tex=puffTexture();
  for(var i=0;i<PERF.fx;i++){
    var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}));
    sp.visible=false;scene.add(sp);
    FX.pool.push(sp);
  }
})();
function spawnPuff(x,y,z,o){
  o=o||{};
  var sp=FX.pool.pop();if(!sp)return;
  sp.visible=true;
  sp.position.set(x,y,z);
  var size=o.size||1;
  sp.scale.set(size,size*0.82,1);
  sp.material.color.setHex(o.color!==undefined?o.color:0xcccccc);
  sp.material.opacity=o.opacity!==undefined?o.opacity:0.5;
  sp.material.rotation=rand(0,6.28);
  sp.material.blending=o.additive?THREE.AdditiveBlending:THREE.NormalBlending;
  FX.active.push({sp:sp,vx:o.vx||0,vy:o.vy!==undefined?o.vy:1,vz:o.vz||0,
    life:0,maxLife:o.life||1.2,grow:o.grow!==undefined?o.grow:1.6,
    drag:o.drag!==undefined?o.drag:0.6,grav:o.grav||0,
    op0:sp.material.opacity,size0:size,spin:rand(-0.7,0.7)});
}
function updateFx(dt){
  for(var i=FX.active.length-1;i>=0;i--){
    var p=FX.active[i];p.life+=dt;
    if(p.life>=p.maxLife){
      p.sp.visible=false;p.sp.material.opacity=0;
      FX.pool.push(p.sp);FX.active.splice(i,1);continue;
    }
    var k=p.life/p.maxLife;
    p.vx*=Math.pow(p.drag,dt);p.vz*=Math.pow(p.drag,dt);
    p.vy+=p.grav*dt;
    p.sp.position.x+=p.vx*dt;p.sp.position.y+=p.vy*dt;p.sp.position.z+=p.vz*dt;
    var sc=p.size0*(1+p.grow*k);
    p.sp.scale.set(sc,sc*0.82,1);
    p.sp.material.opacity=p.op0*(k<0.18?k/0.18:1-(k-0.18)/0.82);
    p.sp.material.rotation+=p.spin*dt;
  }
}
/* câmera lenta dramática (explosão da bomba, morte) */
var SLOWMO={t:0,scale:1};
function startSlowmo(dur,scale){
  SLOWMO.t=Math.max(SLOWMO.t,dur);SLOWMO.scale=scale||0.22;
  document.body.classList.add('slowmo');
}
function slowmoScale(realDt){
  if(SLOWMO.t>0){
    SLOWMO.t-=realDt;
    if(SLOWMO.t<=0){SLOWMO.scale=1;document.body.classList.remove('slowmo');}
  }
  var wheelSlow=(typeof WHEEL!=='undefined'&&WHEEL.open)?0.35:1;
  return Math.min(SLOWMO.scale,wheelSlow);
}
/* explosão de verdade: bola de fogo, fumaça, faísca, onda, luz e dano em área */
var boomLight=new THREE.PointLight(0xff8a3e,0,60,1.6);
boomLight.visible=false;scene.add(boomLight); /* invisível = fora do shader até explodir */
var boomLightT=0;
var shockwaves=[];
function explodeAt(x,y,z,radius,power,opts){
  opts=opts||{};
  radius=radius||11;power=power||100;
  playSample('boom',0.95,false,0,0,0.82,1.6);
  setTimeout(function(){playSample('boom',0.5,false,0,0,0.6,1.2);},140);
  boomLight.visible=true;
  boomLight.position.set(x,y+2.2,z);boomLight.intensity=2600;boomLightT=0.55;
  for(var i=0;i<26;i++){
    var a=rand(0,6.28),r=rand(0,radius*0.32);
    spawnPuff(x+Math.sin(a)*r,y+rand(0.3,2.6),z+Math.cos(a)*r,{
      color:pick([0xffd23e,0xff8a3e,0xff5a2e,0xfff3c4]),size:rand(2.2,4.6),
      vx:Math.sin(a)*rand(2,7),vy:rand(3.5,8.5),vz:Math.cos(a)*rand(2,7),
      life:rand(0.5,1.05),opacity:0.92,grow:2.4,additive:true,drag:0.35});
  }
  for(var j=0;j<20;j++){
    var a2=rand(0,6.28),r2=rand(0,radius*0.4);
    spawnPuff(x+Math.sin(a2)*r2,y+rand(1,4.5),z+Math.cos(a2)*r2,{
      color:pick([0x2c2c34,0x44444e,0x5a4a42]),size:rand(2.6,5.2),
      vx:Math.sin(a2)*rand(1,4),vy:rand(2.5,6),vz:Math.cos(a2)*rand(1,4),
      life:rand(1.8,3.6),opacity:0.62,grow:2.8,drag:0.5});
  }
  for(var s2=0;s2<16;s2++){
    var sa=rand(0,6.28);
    spawnPuff(x,y+1.2,z,{color:0xffd98a,size:rand(0.22,0.45),
      vx:Math.sin(sa)*rand(9,20),vy:rand(5,15),vz:Math.cos(sa)*rand(9,20),
      life:rand(0.4,0.9),opacity:1,grow:0.2,additive:true,grav:-22,drag:0.85});
  }
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.16,8,40),
    new THREE.MeshBasicMaterial({color:0xffc98a,transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
  ring.rotation.x=Math.PI/2;ring.position.set(x,y+0.7,z);scene.add(ring);
  shockwaves.push({mesh:ring,t:0,radius:radius*1.7});
  var pd=dist2d(P.x,P.z,x,z);
  P.shake=Math.max(P.shake,clamp(1.25-pd/(radius*2.6),0,1.15));
  /* dano no jogador (dentro do carro protege um pouco, mas não salva da bomba) */
  if(!opts.noPlayerDamage&&pd<radius&&!P.dead){
    var insideBoom=!!(opts.sourceCar&&P.inCar===opts.sourceCar);
    var dmg=power*clamp(1-pd/radius,0.12,1)*(P.inCar?0.72:1);
    /* dentro do carro que explodiu = morte certa (bug do diretor: o colete
       absorvia tudo e ele saía andando). Colete não salva de explosão interna. */
    if(insideBoom||(opts.lethal&&pd<radius*0.85))dmg=Math.max(dmg,400);
    damage(dmg,{lethal:insideBoom||!!opts.lethal});
    if(P.health<=0||insideBoom||opts.lethal&&pd<radius*0.85)startSlowmo(2.6,0.18);
  }
  /* pedestres voam (ragdoll) e quem tá longe foge */
  peds.forEach(function(ped){
    if(ped.densityOff)return;
    var d=dist2d(ped.mesh.position.x,ped.mesh.position.z,x,z);
    if(d<radius*0.95)pedKnock(ped,x,z,power*0.09);
    else if(d<radius*3.4)pedReact(ped,x,z,'flee');
  });
  /* carros amassam, pegam fogo e podem explodir em cadeia */
  cars.forEach(function(c){
    if(c===opts.sourceCar||c.wrecked)return; /* destroço não explode de novo */
    var d=dist2d(c.x,c.z,x,z);
    if(d<radius*1.25){
      var side=carSideFrom(c,x,z);
      applyCarDamage(c,side,power*clamp(1-d/(radius*1.25),0.15,1)*0.85,x,z);
      c.speed+=rand(-3,3);
      if(c.health<=0&&!c.burning)c.burning=rand(1.2,3.2);
    }
  });
  /* bombas vizinhas explodem em cadeia, com atraso dramático */
  FUEL_PUMPS.forEach(function(pump){
    if(pump.alive&&dist2d(pump.x,pump.z,x,z)<radius*0.95&&pump!==opts.sourcePump){
      pump.chainT=rand(0.35,0.9);
    }
  });
  propsBlast(x,z,radius,power);
  if(opts.wanted)P.crimeCd=0,addWanted(opts.wanted,opts.wantedWhy||'Explosão em Neon Bay!');
}
function explodePump(pump,byPlayer){
  if(!pump.alive)return;
  pump.alive=false;pump.respawn=50;pump.chainT=0;
  if(pump.mesh)pump.mesh.visible=false;
  var y=groundHeight(pump.x,pump.z);
  /* destroço queimado no lugar da bomba */
  if(!pump.wreck){
    pump.wreck=box(0.95,0.85,0.75,new THREE.MeshStandardMaterial({color:0x1c1a1e,roughness:.95}),
      pump.x-pump.group.position.x,0.45,pump.z-pump.group.position.z,pump.group);
    pump.wreck.rotation.z=0.24;pump.wreck.rotation.y=0.5;
  }
  pump.wreck.visible=true;
  explodeAt(pump.x,y+0.8,pump.z,12.5,130,{lethal:true,sourcePump:pump,
    wanted:byPlayer?3:0,wantedWhy:'Você explodiu o posto de combustível!'});
  toast('💥 BOMBA EXPLODIU!','Combustível não perdoa, sócio',3000);
}
function updatePumps(dt){
  FUEL_PUMPS.forEach(function(pump){
    if(pump.chainT>0){
      pump.chainT-=dt;
      if(pump.chainT<=0)explodePump(pump,false);
    }
    if(!pump.alive){
      pump.respawn-=dt;
      if(Math.random()<dt*7){ /* fogo residual no destroço */
        spawnPuff(pump.x+rand(-0.4,0.4),groundHeight(pump.x,pump.z)+0.8,pump.z+rand(-0.4,0.4),{
          color:pick([0xff8a3e,0x3a3a42]),size:rand(0.7,1.4),vy:rand(1.6,3),
          life:rand(0.7,1.6),opacity:0.7,grow:2,additive:Math.random()<0.5});
      }
      if(pump.respawn<=0){
        pump.alive=true;pump.hp=60;
        if(pump.mesh)pump.mesh.visible=true;
        if(pump.wreck)pump.wreck.visible=false;
      }
    }
  });
  for(var i=shockwaves.length-1;i>=0;i--){
    var sw=shockwaves[i];sw.t+=dt*2.6;
    var r=1+sw.t*sw.radius;
    sw.mesh.scale.set(r,r,1);
    sw.mesh.material.opacity=Math.max(0,(sw.dust?0.4:0.85)*(1-sw.t)); /* item 28: anel de poeira mais leve que o de fogo */
    if(sw.t>=1){scene.remove(sw.mesh);sw.mesh.geometry.dispose();shockwaves.splice(i,1);}
  }
  if(boomLightT>0){boomLightT-=dt;boomLight.intensity=Math.max(0,2600*(boomLightT/0.55));
    if(boomLightT<=0)boomLight.visible=false;}
}

/* ---------- dano do carro: deformação de mesh (lataria amassando) ----------
   Pedido do diretor: FORA o sistema de modelo trocado (caixa escura que
   aparecia por cima e destroçava o carro na hora). Agora quem amassa é
   a própria lataria: os vértices do mesh são empurrados pra dentro no
   lado do impacto, com queda suave e vinco de metal, acumulando aos
   poucos a cada batida. Consertar devolve os vértices ao lugar exato. */
function carSideFrom(car,fromX,fromZ){
  var dx=fromX-car.x,dz=fromZ-car.z;
  var sin=Math.sin(car.heading),cos=Math.cos(car.heading);
  var fwd=dx*sin+dz*cos;      /* + = origem na frente do carro */
  var right=dx*cos-dz*sin;    /* + = origem do lado direito */
  if(Math.abs(fwd)>=Math.abs(right))return fwd>=0?'front':'rear';
  return right>=0?'right':'left';
}
var dentGlassMat=new THREE.MeshStandardMaterial({color:0x9fc4d8,roughness:.25,metalness:.4,transparent:true,opacity:.55,flatShading:true});
/* prepara os meshes deformáveis do carro: guarda posição original de
   cada vértice no espaço do carro. Fora: vidro? não, vidro deforma
   junto; fora ficam blob, feixe de farol, placas/decais (planos),
   rodas, proxy de LOD e interior da cutscene. */
function prepareDeform(car){
  var root=car.mesh;
  if(root.userData.deformParts)return root.userData.deformParts;
  var parts=[];
  var wheelSet={};
  (root.userData.wheels||[]).forEach(function(w){wheelSet[w.uuid]=true;});
  root.updateWorldMatrix(true,true);
  var rootInv=new THREE.Matrix4().copy(root.matrixWorld).invert();
  function walk(obj,blocked){
    var block=blocked||!!obj.userData.noDeform||!!wheelSet[obj.uuid];
    if(obj.isMesh&&!block&&obj.geometry&&obj.geometry.attributes.position){
      var gt=obj.geometry.type||'';
      if(gt!=='ConeGeometry'){ /* grade/placa/adesivo amassam junto com a lataria */
        var rel=new THREE.Matrix4().multiplyMatrices(rootInv,obj.matrixWorld);
        var inv=new THREE.Matrix4().copy(rel).invert();
        var pos=obj.geometry.attributes.position;
        var orig=new Float32Array(pos.count*3);   /* local original */
        var carSpace=new Float32Array(pos.count*3); /* no espaço do carro */
        var v=new THREE.Vector3();
        for(var i=0;i<pos.count;i++){
          orig[i*3]=pos.getX(i);orig[i*3+1]=pos.getY(i);orig[i*3+2]=pos.getZ(i);
          v.set(orig[i*3],orig[i*3+1],orig[i*3+2]).applyMatrix4(rel);
          carSpace[i*3]=v.x;carSpace[i*3+1]=v.y;carSpace[i*3+2]=v.z;
        }
        parts.push({mesh:obj,orig:orig,carSpace:carSpace,inv:inv});
      }
    }
    (obj.children||[]).forEach(function(c){walk(c,block);});
  }
  walk(root,false);
  root.userData.deformParts=parts;
  return parts;
}
function deformGauss(v,center,width){
  var t=(v-center)/width;return Math.exp(-t*t);
}
function applyDentVisual(car){
  if(!car.dmg||!car.mesh)return;
  var d=car.dims||{len:4.9,wid:2.1,height:1.55};
  var halfL=d.len/2,halfW=d.wid/2,H=d.height;
  var pts=car.dmgPoint||{};
  /* profundidade por lado: raiz quadrada = primeira batida já marca,
     mas destroçar de verdade leva várias (nada de amassar tudo de uma vez) */
  var depth={
    front:0.44*Math.sqrt(car.dmg.front||0),
    rear:0.42*Math.sqrt(car.dmg.rear||0),
    left:0.30*Math.sqrt(car.dmg.left||0),
    right:0.30*Math.sqrt(car.dmg.right||0),
    roof:0.32*Math.sqrt(car.dmg.roof||0)
  };
  var parts=prepareDeform(car);
  var v=new THREE.Vector3();
  parts.forEach(function(part){
    var pos=part.mesh.geometry.attributes.position;
    var cs=part.carSpace;
    for(var i=0;i<pos.count;i++){
      var x=cs[i*3],y=cs[i*3+1],z=cs[i*3+2];
      var dx=0,dy=0,dz=0;
      /* vinco de metal: variação determinística por posição */
      var crumple=0.72+0.55*hash2(Math.round(x*6.1)+Math.round(y*4.3)*17,Math.round(z*6.1)-Math.round(y*3.7)*13);
      if(depth.front>0.004&&z>halfL*0.15){
        var f=sstep(halfL*0.15,halfL,z)*deformGauss(x,pts.front||0,0.85)
             *sstep(0.05,0.42,y)*(1-sstep(H*0.92,H*1.25,y));
        dz-=depth.front*f*crumple;
        dy+=depth.front*0.34*f*sstep(H*0.45,H*0.8,y); /* capô levanta no vinco */
      }
      if(depth.rear>0.004&&z<-halfL*0.15){
        var r=sstep(-halfL*0.15,-halfL,z)*deformGauss(x,pts.rear||0,0.85)
             *sstep(0.05,0.42,y)*(1-sstep(H*0.92,H*1.25,y));
        dz+=depth.rear*r*crumple;
        dy+=depth.rear*0.26*r*sstep(H*0.45,H*0.8,y);
      }
      if(depth.left>0.004&&x<-halfW*0.25){
        var l=sstep(-halfW*0.25,-halfW,x)*deformGauss(z,pts.left||0,1.05)
             *sstep(0.08,0.4,y)*(1-sstep(H*0.95,H*1.3,y));
        dx+=depth.left*l*crumple;
      }
      if(depth.right>0.004&&x>halfW*0.25){
        var rr=sstep(halfW*0.25,halfW,x)*deformGauss(z,pts.right||0,1.05)
              *sstep(0.08,0.4,y)*(1-sstep(H*0.95,H*1.3,y));
        dx-=depth.right*rr*crumple;
      }
      if(depth.roof>0.004&&y>H*0.62){
        var rf=sstep(H*0.62,H,y)*deformGauss(x,0,0.8)*deformGauss(z,-halfL*0.05,1.25);
        dy-=depth.roof*rf*crumple;
      }
      if(dx||dy||dz){
        v.set(x+dx,y+dy,z+dz).applyMatrix4(part.inv);
        pos.setXYZ(i,v.x,v.y,v.z);
      }else{
        pos.setXYZ(i,part.orig[i*3],part.orig[i*3+1],part.orig[i*3+2]);
      }
    }
    pos.needsUpdate=true;
    part.mesh.geometry.computeVertexNormals();
    part.mesh.geometry.computeBoundingSphere();
  });
  /* vidro: trinca progressiva por painel mora no módulo 20 (ITEM 01);
     a troca antiga de material (dentGlassMat) saiu — trinca nasce no
     ponto do impacto e cresce, não troca de textura do nada */
}
/* ===== DETECTOR DE BATIDAS (diretor 23/12) =====
   Mede a força da pancada (amount ≈ velocidade de impacto, ajustado
   pela dureza do objeto) e decide quantos níveis o dano pula:
   encostão/raspão NÃO é batida — só arranhão no ponto exato, sem
   subir nível; batida leve/média sobe poucos; pancada forte vindo
   de longe no prédio pula direto (ex.: nível 1 → 9) com amassadão
   e vidros quebrando; nível 10 é extremo ou dano acumulado — uma
   pancada só não zera o carro salvo impacto absurdo (explosão). */
function classifyImpact(amount,hint,hardness){
  var a=Math.max(0,amount||0)*(hardness===undefined?1:hardness);
  if(hint==='punch')return{tier:'punch',healthLoss:0.4,dent:0.01,glass:'crack'};
  if(hint==='bullet')return{tier:'bullet',healthLoss:1.2,dent:0.02,glass:'crack'};
  if(a<4.2)return{tier:'scratch',healthLoss:0,dent:0,glass:'none'};
  if(a<10)return{tier:'light',healthLoss:2+(a-4.2)*0.9,dent:0.06+(a-4.2)*0.012,glass:'crack'};
  if(a<18)return{tier:'medium',healthLoss:8+(a-10)*1.6,dent:0.13+(a-10)*0.02,glass:'crack'};
  if(a<30)return{tier:'strong',healthLoss:21+(a-18)*2.6,dent:0.29+(a-18)*0.028,glass:'crack'};
  if(a<46)return{tier:'huge',healthLoss:Math.min(88,52+(a-30)*3.6),dent:0.63+(a-30)*0.02,glass:'shatter'};
  return{tier:'absurd',healthLoss:100,dent:1,glass:'shatter'};
}
/* arranhão visível no ponto exato do contato: decalque com riscos
   claros sobre a pintura, preso na lateral/frente/traseira do carro.
   Oficina remove todos (repairCarVisual). */
var _scratchTex=null;
function addCarScratch(car,side,localX,localZ){
  if(!car||!car.mesh)return;
  if(!_scratchTex){
    var cv=document.createElement('canvas');cv.width=256;cv.height=96;
    var g=cv.getContext('2d');g.clearRect(0,0,256,96);
    for(var i=0;i<9;i++){
      var y=14+Math.random()*68;
      g.strokeStyle='rgba(235,240,248,'+(0.55+Math.random()*0.4).toFixed(2)+')';
      g.lineWidth=1+Math.random()*2.2;
      g.beginPath();g.moveTo(8+Math.random()*40,y);
      g.lineTo(180+Math.random()*68,y+(Math.random()-0.5)*16);g.stroke();
      g.strokeStyle='rgba(20,20,28,0.5)';g.lineWidth=1;
      g.beginPath();g.moveTo(10,y+2.5);g.lineTo(220,y+2.5+(Math.random()-0.5)*12);g.stroke();
    }
    _scratchTex=new THREE.CanvasTexture(cv);
  }
  var dims=car.dims||{len:4.9,wid:2.1};
  var m=new THREE.Mesh(new THREE.PlaneGeometry(1.05,0.42),
    new THREE.MeshBasicMaterial({map:_scratchTex,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  m.renderOrder=2;
  if(side==='left'){m.position.set(-dims.wid/2-0.015,0.72,clamp(localZ,-(dims.len/2-0.75),dims.len/2-0.75));m.rotation.y=-Math.PI/2;}
  else if(side==='right'){m.position.set(dims.wid/2+0.015,0.72,clamp(localZ,-(dims.len/2-0.75),dims.len/2-0.75));m.rotation.y=Math.PI/2;}
  else if(side==='rear'){m.position.set(clamp(localX,-0.8,0.8),0.72,-dims.len/2-0.015);m.rotation.y=Math.PI;}
  else{m.position.set(clamp(localX,-0.8,0.8),0.72,dims.len/2+0.015);}
  car.mesh.add(m);
  (car.scratches=car.scratches||[]).push(m);
  if(car.scratches.length>14){var old=car.scratches.shift();car.mesh.remove(old);}
}
function applyCarDamage(car,side,amount,fromX,fromZ,hint,hardness){
  if(!car||amount<=0||car.wrecked)return;
  var hit=classifyImpact(amount,hint,hardness);
  /* ponto do impacto no espaço do carro (arranhão/amassado nascem onde bateu) */
  var localX=0,localZ=0;
  if(fromX!==undefined&&fromZ!==undefined){
    var dx=fromX-car.x,dz=fromZ-car.z;
    var sin=Math.sin(car.heading),cos=Math.cos(car.heading);
    localX=dx*cos-dz*sin;localZ=dx*sin+dz*cos;
  }
  if(hit.tier==='scratch'){
    /* encostão/raspão: arranhão no lugar exato + raspão real (skid),
       sem subir nível, sem trinca, sem amassado */
    addCarScratch(car,side,localX,localZ);
    if(dist2d(car.x,car.z,P.x,P.z)<40)
      playRealSlice('skid',0.16,rand(1.25,1.5),rand(0,1.2),0.32,panFor(car.x,car.z),5200);
    return;
  }
  /* ITEM 01: o vidro do lado atingido trinca/quebra junto (módulo 20);
     pancada enorme estilhaça os temperados todos de uma vez */
  if(hit.glass==='shatter'&&typeof glassShatterAll==='function')glassShatterAll(car);
  else if(typeof glassDamage==='function')glassDamage(car,side,amount,fromX,fromZ,hint);
  if(!car.dmg)car.dmg={front:0,left:0,right:0,rear:0,roof:0};
  car.dmg[side]=clamp((car.dmg[side]||0)+hit.dent,0,1);
  car.health=clamp(car.health-hit.healthLoss,0,100);
  /* ponto do impacto no espaço do carro: o amassado nasce onde bateu */
  if(fromX!==undefined&&fromZ!==undefined){
    var dx=fromX-car.x,dz=fromZ-car.z;
    var sin=Math.sin(car.heading),cos=Math.cos(car.heading);
    var localX=dx*cos-dz*sin,localZ=dx*sin+dz*cos;
    if(!car.dmgPoint)car.dmgPoint={};
    car.dmgPoint[side]=(side==='left'||side==='right')
      ?clamp(localZ,-2,2):clamp(localX,-0.8,0.8);
  }
  applyDentVisual(car);
  if(car.health<=0&&!car.burning&&!car.wrecked){
    car.burning=3.6;
    if(P.inCar===car)toast('🔥 CARRO PEGANDO FOGO!','Sai daí antes que exploda, sócio!',3200);
    else if(typeof fleeCarOccupants==='function')fleeCarOccupants(car); /* motorista/passageiro fogem do fogo */
  }
}
function repairCarVisual(car){
  car.dmg={front:0,left:0,right:0,rear:0,roof:0};car.dmgPoint={};
  /* oficina restaura arranhão, amassado, vidro e nível de dano */
  if(car.scratches){car.scratches.forEach(function(m){
    if(m.parent)m.parent.remove(m);
    if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose();});
    car.scratches=[];}
  car.burning=0;car.flipped=false;car.rollAngle=0;car.rollVel=0;
  if(car.health>0)car.wrecked=false; /* só volta a andar consertado de verdade */
  if(car.paintMat&&typeof car.color==='number')car.paintMat.color.setHex(car.color);
  if(typeof glassRepair==='function')glassRepair(car); /* ITEM 01: vidro restaurado exato */
  applyDentVisual(car);
}
/* fumaça do escapamento + motor detonado + fogo */
/* ===== FUMAÇA DO ESCAPAMENTO DINÂMICO (diretor 23/12) =====
   10 níveis de dano acumulado, derivados da saúde que já existe
   (sem sistema paralelo): nível 1 = só amassado, fumaça cinza
   normal; nível 2 = motor começa a falhar e a fumaça escurece um
   pouquinho, quase imperceptível; daí escurece nível a nível —
   cor, densidade e quantidade ao acelerar — até meio preta no
   nível 10. Quem olha o escapamento lê o estado do carro sem texto.
   Conserto na oficina restaura a saúde → nível/cor/falha zeram. */
function carDamageLevel(car){
  if(!car)return 1;
  var health=(typeof car.health==='number'&&isFinite(car.health))?car.health:100;
  var dmg=clamp(1-health/100,0,1);
  return clamp(1+Math.floor(dmg*10+1e-6),1,10); /* +epsilon: 80 de saúde é nível 3, não 2 */
}
function exhaustSmokeColor(level){
  var t=Math.pow(clamp((level-1)/9,0,1),1.12); /* gradual, sem degrau */
  var r=Math.round(lerp(184,23,t)),g=Math.round(lerp(188,23,t)),b=Math.round(lerp(196,28,t));
  return (r<<16)|(g<<8)|b;
}
/* falha do motor: tosse irregular que derruba giro/força por instantes.
   Nível 1 = 1 (sem falha); nível 2 = tosse leve; nível 10 = engasgo
   fundo. Modula o motor por RPM já autorizado — nenhum som novo. */
function carMisfireFactor(car,time){
  var level=carDamageLevel(car);
  if(level<2||!car)return 1;
  if(car._misfireSeed===undefined)car._misfireSeed=Math.random()*40;
  var depth=0.035+(level-2)/8*0.17;             /* 3,5% → 20,5% de perda */
  var t=(typeof time==='number'?time:0)+car._misfireSeed;
  var cough=Math.sin(t*6.7)*Math.sin(t*2.83+1.3)*Math.sin(t*11.9+0.6);
  var dip=clamp((cough-0.30)/0.70,0,1);
  return 1-depth*dip*dip;
}
function carExhaustWorld(car,local){
  var sin=Math.sin(car.heading),cos=Math.cos(car.heading);
  return{x:car.x+local[0]*cos+local[2]*sin,
         y:groundHeight(car.x,car.z)+(car.airY||0)+local[1],
         z:car.z-local[0]*sin+local[2]*cos};
}
function updateCarFx(car,dt,throttle){
  var d=dist2d(car.x,car.z,P.x,P.z);
  if(d>85)return;
  var moving=Math.abs(car.speed)>0.6;
  var isPlayer=P.inCar===car;
  if((isPlayer||car.mode==='traffic'||car.mode==='police')&&(moving||isPlayer)){
    /* escapamento dinâmico: cor/densidade/quantidade pelo nível 1–10;
       na tosse da falha sai um bafo mais escuro junto */
    var lvl=carDamageLevel(car),lvlK=(lvl-1)/9;
    var misfire=carMisfireFactor(car,elapsed);
    var rateMul=1+lvlK*0.85+(misfire<0.94?0.7:0);
    car.exhaustAcc=(car.exhaustAcc||0)+dt*rateMul*
      (isPlayer?(2.2+Math.abs(throttle||0)*9+Math.abs(car.speed)*0.22):3.2);
    var pipes=car.mesh.userData.exhaust||[[0.62,0.25,-2.6]];
    while(car.exhaustAcc>=1){
      car.exhaustAcc-=1;
      pipes.forEach(function(local){
        var w=carExhaustWorld(car,local);
        var back=0.8+Math.abs(car.speed)*0.05;
        spawnPuff(w.x,w.y,w.z,{
          color:exhaustSmokeColor(lvl),
          size:rand(0.34,0.58)+(isPlayer?Math.abs(throttle||0)*0.35:0)+lvlK*0.26,
          vx:-Math.sin(car.heading)*back+rand(-0.3,0.3),
          vy:rand(0.7,1.5),vz:-Math.cos(car.heading)*back+rand(-0.3,0.3),
          life:rand(0.7,1.5)+lvlK*0.5,
          opacity:(isPlayer?0.36+Math.abs(throttle||0)*0.3:0.32)+lvlK*0.32,
          grow:2.6,drag:0.55});
      });
    }
  }
  if(car.health<48&&car.health>0&&Math.random()<dt*(car.health<25?16:7)){
    var d2=car.dims||{len:4.9,height:1.5};
    var fx=car.x+Math.sin(car.heading)*d2.len*0.36,fz=car.z+Math.cos(car.heading)*d2.len*0.36;
    spawnPuff(fx,groundHeight(car.x,car.z)+d2.height*0.72,fz,{
      color:exhaustSmokeColor(carDamageLevel(car)),size:rand(0.6,1.1),
      vy:rand(1.8,3.2),vx:rand(-0.4,0.4),vz:rand(-0.4,0.4),
      life:rand(1,2),opacity:0.55,grow:2.4,drag:0.6});
  }
  if(car.burning>0){
    car.burning-=dt;
    if(Math.random()<dt*30){
      spawnPuff(car.x+rand(-0.9,0.9),groundHeight(car.x,car.z)+rand(0.6,1.6),car.z+rand(-1.4,1.4),{
        color:pick([0xff8a3e,0xff5a2e,0xffd23e,0x2c2c32]),size:rand(0.9,1.8),
        vy:rand(2.6,5),life:rand(0.5,1.2),opacity:0.85,grow:2.2,additive:Math.random()<0.7});
    }
    if(car.burning<=0&&car.health<=0&&!car.wrecked){
      var wasPlayerCar=P.inCar===car;
      explodeAt(car.x,groundHeight(car.x,car.z)+0.8,car.z,10.5,105,
        {sourceCar:car,wanted:0});
      /* vira DESTROÇO: preto, amassado, motor morto — não entra, não dirige,
         não volta pro trânsito nem pra polícia. Só oficina/seguro restauram. */
      car.wrecked=true;car.health=0;car.speed=0;car.steer=0;car.mode='parked';car.burning=0;
      car.dmg={front:1,left:1,right:1,rear:1,roof:1};applyDentVisual(car);
      if(typeof glassShatterAll==='function')glassShatterAll(car); /* ITEM 01/02: explosão estilhaça */
      if(car.paintMat)car.paintMat.color.setHex(0x1c1a1e);
      if(typeof hideCarOccupants==='function')hideCarOccupants(car);
      if(wasPlayerCar){
        P.inCar=null;P.speed=0;P.mesh.visible=true;P.partner.visible=true;
        P.x=car.x+3.2;P.z=car.z;P.y=groundHeight(P.x,P.z);
        P.partner.position.set(car.x-3.2,groundHeight(car.x-3.2,car.z),car.z);
        syncMeshes(0);updateTouchLabels();
        /* o dano letal já foi aplicado no explodeAt (dentro do carro) */
        if(!P.dead)damage(400,{lethal:true});
      }
    }
  }
}

/* ---------- pegadas na areia (Lúcia, Jason e quem passar) ---------- */
var FOOT={mesh:null,idx:0,items:[],dummy:new THREE.Object3D()};
(function initFootprints(){
  var cv=document.createElement('canvas');cv.width=64;cv.height=128;
  var g=cv.getContext('2d');
  g.clearRect(0,0,64,128);
  g.fillStyle='rgba(70,48,28,0.85)';
  g.beginPath();g.ellipse(32,38,17,30,0,0,6.29);g.fill();   /* sola */
  g.beginPath();g.ellipse(32,98,14,17,0,0,6.29);g.fill();   /* calcanhar */
  for(var i=0;i<5;i++){g.beginPath();g.ellipse(14+i*9,8-Math.abs(i-2)*2,4.6,6,0,0,6.29);g.fill();} /* dedos */
  var tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  var geo=new THREE.PlaneGeometry(0.34,0.62);geo.rotateX(-Math.PI/2);
  var mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:0.75,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  FOOT.mesh=new THREE.InstancedMesh(geo,mat,PERF.weak?120:(PERF.mid?200:300));
  FOOT.mesh.renderOrder=2;FOOT.mesh.frustumCulled=false;
  var d=FOOT.dummy;d.position.set(0,-50,0);d.scale.setScalar(0.001);d.updateMatrix();
  for(var j=0;j<FOOT.mesh.count;j++){FOOT.mesh.setMatrixAt(j,d.matrix);FOOT.items.push({t:-99});}
  FOOT.mesh.instanceMatrix.needsUpdate=true;
  scene.add(FOOT.mesh);
})();
function leaveFootprint(x,z,heading,side){
  var d=FOOT.dummy;
  var lx=Math.cos(heading)*0.17*side,lz=-Math.sin(heading)*0.17*side;
  d.position.set(x+lx,groundHeight(x+lx,z+lz)+0.045,z+lz);
  d.rotation.set(0,heading+(side>0?0.06:-0.06),0);
  d.scale.setScalar(rand(0.92,1.08));
  d.updateMatrix();
  FOOT.mesh.setMatrixAt(FOOT.idx,d.matrix);
  FOOT.items[FOOT.idx]={t:elapsed,x:x+lx,z:z+lz,heading:heading};
  FOOT.idx=(FOOT.idx+1)%FOOT.mesh.count;
  FOOT.mesh.instanceMatrix.needsUpdate=true;
}
function updateFootprints(){
  /* pegada some devagar com o vento (encolhe depois de ~28s) */
  var dirty=false;
  for(var i=0;i<FOOT.items.length;i++){
    var it=FOOT.items[i];
    if(it.t<0)continue;
    var age=elapsed-it.t;
    if(age>28){
      var k=Math.max(0.001,1-(age-28)/8);
      var d=FOOT.dummy;
      d.position.set(it.x,groundHeight(it.x,it.z)+0.045,it.z);
      d.rotation.set(0,it.heading,0);d.scale.setScalar(k);d.updateMatrix();
      FOOT.mesh.setMatrixAt(i,d.matrix);dirty=true;
      if(k<=0.01)it.t=-99;
    }
  }
  if(dirty)FOOT.mesh.instanceMatrix.needsUpdate=true;
}
var footAcc={player:0,partner:0,side:1,pside:1};
function trackFootprints(dt){
  if(P.inCar||P.dead)return;
  if(P.surface==='sand'&&P.speed>1.0&&P.jumpY<=0.01){
    footAcc.player+=P.speed*dt;
    if(footAcc.player>0.78){footAcc.player=0;footAcc.side*=-1;leaveFootprint(P.x,P.z,P.heading,footAcc.side);}
  }
  var px=P.partner.position.x,pz=P.partner.position.z;
  if(surfaceAt(px,pz)==='sand'&&(partnerState.speed||0)>1.0){
    footAcc.partner+=(partnerState.speed||0)*dt;
    if(footAcc.partner>0.78){footAcc.partner=0;footAcc.pside*=-1;
      leaveFootprint(px,pz,partnerState.heading,footAcc.pside);}
  }
}

/* ---------- natação: som REAL de água + espuma branca batendo ---------- */
var swimAcc=0,swimPartnerAcc=0;
function realSplash(vol,rate){
  /* amostra real do oceano cortada curtinha — sintetizador proibido */
  playSample('ocean',vol,false,0.03,0,rate||rand(0.92,1.12),rand(0.55,0.85));
}
function splashFx(x,z,speed,big){
  var n=big?14:7;
  for(var i=0;i<n;i++){
    var a=rand(0,6.28);
    spawnPuff(x+Math.sin(a)*rand(0.1,0.7),0.12,z+Math.cos(a)*rand(0.1,0.7),{
      color:0xffffff,size:rand(0.35,0.8)*(big?1.5:1),
      vx:Math.sin(a)*rand(0.6,2.2),vy:rand(1.2,3.2)*(0.6+speed*0.22),vz:Math.cos(a)*rand(0.6,2.2),
      life:rand(0.4,0.85),opacity:0.85,grow:1.8,grav:-7.5,drag:0.7});
  }
  /* anel de espuma branca abrindo na superfície */
  var ring=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.09,6,22),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.75,depthWrite:false}));
  ring.rotation.x=Math.PI/2;ring.position.set(x,0.06,z);scene.add(ring);
  shockwaves.push({mesh:ring,t:0,radius:2.6,foam:true});
}
function updateSwimFx(dt){
  var inSea=!P.inCar&&isWater(P.x,P.z)&&groundHeight(P.x,P.z)<0;
  if(inSea&&!P.dead){
    swimAcc+=dt*(1.1+P.speed*1.5);
    if(swimAcc>1){
      swimAcc=0;
      splashFx(P.x,P.z,P.speed,P.speed>2.2);
      realSplash(0.16+clamp(P.speed/3.4,0,1)*0.34);
    }
    loopNode('ocean',0.34+clamp(P.speed/3.4,0,1)*0.3,0.94+clamp(P.speed/3.4,0,1)*0.22);
  }else if(typeof loopNodes!=='undefined'&&loopNodes.ocean){
    loopNode('ocean',0);
  }
  var px=P.partner.position.x,pz=P.partner.position.z;
  if(!P.inCar&&isWater(px,pz)&&groundHeight(px,pz)<0&&(partnerState.speed||0)>0.7){
    swimPartnerAcc+=dt*2.2;
    if(swimPartnerAcc>1){swimPartnerAcc=0;splashFx(px,pz,partnerState.speed||1,false);}
  }
}
