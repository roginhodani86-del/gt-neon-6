/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 12 de 19
   Combate e sócio
   ------------------------------------------------------------
   Ordens pro sócio, roda de armas, mira, cobertura, soco e props dinâmicos.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ---------- ordens pro sócio: seguir / despistar 2min / parado / casa ---------- */
var PARTNER_ORDER={mode:'follow',t:0,car:null,wp:null,said:false};
var partnerBarOpen=false;
function partnerDecoyActive(){return PARTNER_ORDER.mode==='decoy'&&PARTNER_ORDER.t>0;}
function partnerSay(text,ms,keyBase){
  /* ordem pro sócio responde com VOZ, igual cutscene (diretor) */
  var key=keyBase?((P.partnerName==='JASON'?'jason':'lucia')+keyBase):null;
  if(key&&typeof BANTER!=='undefined'&&BANTER[key]){playBanterLine(key,null,{foot:true});return;}
  sideSayNow(P.partnerName,P.partnerName==='JASON'?'#2effc4':'#ff7ab8',text,ms||3200);
}
function setPartnerOrder(mode){
  if(!P.started||P.dead)return;
  if(SIDE.active){toast('SÓCIO OCUPADO','No meio do trabalho ele segue o plano, diretor',2400);return;}
  if(P.inCar){toast('A PÉ, SÓCIO','Sai do carro pra dar ordem pro '+P.partnerName,2200);return;}
  PARTNER_ORDER.mode=mode;PARTNER_ORDER.said=false;
  if(PARTNER_ORDER.car&&PARTNER_ORDER.car.mode==='partner')PARTNER_ORDER.car.mode='parked';
  PARTNER_ORDER.car=null;PARTNER_ORDER.wp=null;
  P.partner.visible=true;
  if(mode==='follow'){partnerSay('Tô contigo, sócio. Não desgruda.',3200,'Follow');}
  else if(mode==='stay'){partnerSay(P.partnerName==='JASON'?'Beleza, fico parado aqui. Não demora, hein.':'Beleza, fico parada aqui. Não demora, hein.',3200,'Stay');}
  else if(mode==='home'){partnerSay('Vou pra mansão. Te espero lá, sócio.',3200,'Home');}
  else if(mode==='decoy'){
    PARTNER_ORDER.t=120; /* 2 minutos separados despistando */
    partnerSay('Deixa comigo — vou chamar a atenção deles por 2 minutos. Some daqui!',4200,'Decoy');
    if(P.wanted<=0)toast('DESPISTE','Sem polícia atrás agora — ele vai dar uma volta e voltar',2800);
    else toast('🏃 '+P.partnerName+' DESPISTANDO','A polícia vai atrás dele por 2 minutos',3200);
  }
  updatePartnerBar();
}
function togglePartnerBar(force){
  partnerBarOpen=force!==undefined?force:!partnerBarOpen;
  if(partnerBarOpen&&(!P.started||P.dead))partnerBarOpen=false;
  updatePartnerBar();
}
function updatePartnerBar(){
  var bar=$('partnerBar');if(!bar)return;
  bar.classList.toggle('on',partnerBarOpen);
  $('partnerTitle').textContent='PEDIR PRO '+P.partnerName+
    (PARTNER_ORDER.mode==='decoy'?' • DESPISTANDO '+Math.ceil(PARTNER_ORDER.t)+'s':'');
  Array.prototype.forEach.call(bar.querySelectorAll('.pbtn'),function(b){
    b.classList.toggle('sel',b.getAttribute('data-order')===PARTNER_ORDER.mode);
  });
}
function partnerTarget(){
  /* devolve {x,z,speed} pro updateOnFoot usar no lugar do "segue o jogador" */
  var mode=PARTNER_ORDER.mode;
  if(mode==='follow'||SIDE.active)return null;
  var px=P.partner.position.x,pz=P.partner.position.z;
  if(mode==='stay')return{x:px,z:pz,speed:0,facePlayer:true};
  if(mode==='home'){
    var hx=MANSION.doorX,hz=MANSION.doorZ+2.5;
    if(dist2d(px,pz,hx,hz)<2.2)return{x:px,z:pz,speed:0,facePlayer:true,arrived:true};
    if(dist2d(px,pz,hx,hz)>150){ /* longe demais: ele pega um atalho fora de cena */
      P.partner.position.set(hx+6,groundHeight(hx+6,hz+6),hz+6);
    }
    return{x:hx,z:hz,speed:6.4};
  }
  if(mode==='decoy'){
    if(PARTNER_ORDER.seekCar&&!PARTNER_ORDER.car)
      return{x:PARTNER_ORDER.seekCar.x,z:PARTNER_ORDER.seekCar.z,speed:8.2};
    /* corre pra longe do jogador, de preferência de carro */
    if(!PARTNER_ORDER.wp||dist2d(px,pz,PARTNER_ORDER.wp.x,PARTNER_ORDER.wp.z)<10){
      var away=Math.atan2(px-P.x,pz-P.z)+rand(-0.7,0.7);
      var rp=nearestRoadPoint(px+Math.sin(away)*85,pz+Math.cos(away)*85,35,160);
      PARTNER_ORDER.wp=rp?{x:rp.x,z:rp.z}:{x:px+Math.sin(away)*70,z:pz+Math.cos(away)*70};
    }
    return{x:PARTNER_ORDER.wp.x,z:PARTNER_ORDER.wp.z,speed:8.0};
  }
  return null;
}
function updatePartnerOrder(dt){
  if(PARTNER_ORDER.mode==='decoy'){
    PARTNER_ORDER.t-=dt;
    if(partnerBarOpen&&Math.floor(PARTNER_ORDER.t)!==PARTNER_ORDER._lastSec){
      PARTNER_ORDER._lastSec=Math.floor(PARTNER_ORDER.t);updatePartnerBar();
    }
    /* sócio pega o carro mais perto pra despistar dirigindo */
    if(!PARTNER_ORDER.car&&!P.inCar&&!SIDE.active){
      var best=null,bd=16;
      cars.forEach(function(c){
        if(c.mode==='police'||c.mode==='roadblock'||c===heroCar||c.owner==='player'||c.wrecked)return;
        var d=dist2d(P.partner.position.x,P.partner.position.z,c.x,c.z);
        if(d<bd){bd=d;best=c;}
      });
      if(best&&bd<3.2){
        PARTNER_ORDER.car=best;PARTNER_ORDER.seekCar=null;best.mode='partner';best.speed=0;
        P.partner.visible=best.type==='moto';
        sfx('door');
      }else if(best){
        PARTNER_ORDER.seekCar=best;
      }
    }
    if(PARTNER_ORDER.car){
      var car=PARTNER_ORDER.car;
      var wp=PARTNER_ORDER.wp;
      if(!wp||dist2d(car.x,car.z,wp.x,wp.z)<12){
        var away2=Math.atan2(car.x-P.x,car.z-P.z)+rand(-0.9,0.9);
        var rp2=nearestRoadPoint(car.x+Math.sin(away2)*95,car.z+Math.cos(away2)*95,40,180);
        PARTNER_ORDER.wp=rp2?{x:rp2.x,z:rp2.z}:{x:car.x+Math.sin(away2)*80,z:car.z+Math.cos(away2)*80};
        wp=PARTNER_ORDER.wp;
      }
      driveAI(car,wp.x,wp.z,dt,19,true);
      updateCarFx(car,dt,0.8);
      P.partner.position.set(car.x,groundHeight(car.x,car.z),car.z);
      partnerState.heading=car.heading;partnerState.speed=Math.abs(car.speed);
      if(car.type==='moto'){
        P.partner.rotation.y=car.heading;
        P.partner.position.y=groundHeight(car.x,car.z)+0.55;
      }
    }
    if(PARTNER_ORDER.t<=0){
      if(PARTNER_ORDER.car){PARTNER_ORDER.car.mode='parked';PARTNER_ORDER.car.speed=0;PARTNER_ORDER.car=null;}
      PARTNER_ORDER.mode='follow';PARTNER_ORDER.wp=null;
      P.partner.visible=!P.inCar;
      if(dist2d(P.partner.position.x,P.partner.position.z,P.x,P.z)>42){
        var spot=safeGroundSpot(P.x-Math.sin(P.heading)*3,P.z-Math.cos(P.heading)*3,P.x,P.z);
        P.partner.position.set(spot.x,groundHeight(spot.x,spot.z),spot.z);
      }
      partnerSay('Despistei eles, sócio. Voltei pra você.',3200,'Back');
      toast('SÓCIO DE VOLTA',P.partnerName+' despistou a polícia e voltou',3000);
      updatePartnerBar();
    }
  }
  if((PARTNER_ORDER.mode==='home'||PARTNER_ORDER.mode==='decoy')&&!PARTNER_ORDER.car&&!P.inCar){
    var pp=P.partner.position;
    if(PARTNER_ORDER._lx===undefined){PARTNER_ORDER._lx=pp.x;PARTNER_ORDER._lz=pp.z;PARTNER_ORDER._stuck=0;}
    if(dist2d(pp.x,pp.z,PARTNER_ORDER._lx,PARTNER_ORDER._lz)>1.2){
      PARTNER_ORDER._lx=pp.x;PARTNER_ORDER._lz=pp.z;PARTNER_ORDER._stuck=0;
    }else{
      PARTNER_ORDER._stuck+=dt;
      if(PARTNER_ORDER._stuck>3.2){
        PARTNER_ORDER._stuck=0;
        var rp3=nearestRoadPoint(pp.x,pp.z,6,60);
        if(rp3){pp.set(rp3.x,groundHeight(rp3.x,rp3.z),rp3.z);PARTNER_ORDER._lx=rp3.x;PARTNER_ORDER._lz=rp3.z;}
      }
    }
  }
  if(PARTNER_ORDER.mode==='home'&&!PARTNER_ORDER.said){
    var t=partnerTarget();
    if(t&&t.arrived){PARTNER_ORDER.said=true;partnerSay('Cheguei na mansão. Tô te esperando, sócio.',3200,'Arrived');}
  }
}

/* ---------- roda de armas, mira, cobertura e explosivos ---------- */
var WEAPONS={
  punho:{name:'PUNHO',icon:'✊',ammo:Infinity},
  pistola:{name:'PISTOLA',icon:'🔫',ammo:72},
  fuzil:{name:'FUZIL',icon:'🎯',ammo:120},
  doze:{name:'ESCOPETA 12',icon:'💥',ammo:24},
  granada:{name:'GRANADA',icon:'🧨',ammo:8}
};
var WEAPON_ORDER=['punho','pistola','fuzil','doze','granada'];
var WHEEL={open:false,sel:0,timer:0};
var AIM={on:false,lock:false,target:null};
var COVER={on:false,x:0,z:0,heading:0};
var grenades=[];
/* currentWeapon: adiantada pro módulo 09 (no arquivo único era hoisted; módulos anteriores já chamam) */
function setWeapon(kind,announce){
  if(!WEAPONS[kind])kind='punho';
  SIDE.weapon=kind==='punho'?null:kind;
  WHEEL.sel=WEAPON_ORDER.indexOf(kind);
  updatePlayerHud();updateSideButtons();updateWheel();
  if(announce)toast(WEAPONS[kind].icon+' '+WEAPONS[kind].name,
    kind==='punho'?'Soco liberado — F ou clique pra bater':
    kind==='granada'?'F ou clique pra arremessar — sai de perto!':
    (IS_TOUCH?'Botão ATIRAR':'Clique ou F')+' pra atirar • segure o botão direito pra mirar',2000);
}
function cycleWeapon(dir){
  var i=WEAPON_ORDER.indexOf(currentWeapon());
  for(var k=0;k<WEAPON_ORDER.length;k++){
    i=(i+dir+WEAPON_ORDER.length)%WEAPON_ORDER.length;
    if(WEAPONS[WEAPON_ORDER[i]].ammo>0)break;
  }
  setWeapon(WEAPON_ORDER[i],true);
}
/* buildWheel: adiantada pro módulo 09 (no arquivo único era hoisted; módulos anteriores já chamam) */
/* updateWheel: adiantada pro módulo 09 (no arquivo único era hoisted; módulos anteriores já chamam) */
/* toggleWheel: adiantada pro módulo 09 (no arquivo único era hoisted; módulos anteriores já chamam) */
function throwGrenade(){
  if(WEAPONS.granada.ammo<=0){toast('SEM GRANADA','Pega munição no posto ou na oficina',2200);setWeapon('punho',false);return;}
  WEAPONS.granada.ammo--;updatePlayerHud();updateWheel();
  var dir=new THREE.Vector3();camera.getWorldDirection(dir);
  var mesh=new THREE.Mesh(new THREE.SphereGeometry(0.14,10,8),
    new THREE.MeshStandardMaterial({color:0x2e4a2e,roughness:.5,metalness:.4}));
  mesh.castShadow=true;
  mesh.position.set(P.x+Math.sin(P.heading)*0.6,P.y+1.55,P.z+Math.cos(P.heading)*0.6);
  scene.add(mesh);
  grenades.push({mesh:mesh,x:mesh.position.x,y:mesh.position.y,z:mesh.position.z,
    vx:dir.x*17,vy:dir.y*17+6.5,vz:dir.z*17,fuse:1.7});
  playSample('steps',0.3,false,0,0,1.8,0.2);
  crimeWitness(P.x,P.z,26,'granada');
}
function updateGrenades(dt){
  for(var i=grenades.length-1;i>=0;i--){
    var g=grenades[i];
    g.fuse-=dt;g.vy-=21*dt;
    g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;
    var gy=groundHeight(g.x,g.z)+0.14;
    if(g.y<gy){g.y=gy;g.vy*=-0.42;g.vx*=0.72;g.vz*=0.72;
      if(Math.abs(g.vy)>1.4)playSample('crash',0.16,false,0,0,1.9,0.12);}
    var tmp={x:g.x,z:g.z};
    if(collideCircle(tmp,0.18)){g.x=tmp.x;g.z=tmp.z;g.vx*=-0.5;g.vz*=-0.5;}
    g.mesh.position.set(g.x,g.y,g.z);
    g.mesh.rotation.x+=dt*9;g.mesh.rotation.z+=dt*6;
    if(g.fuse<0.45&&Math.random()<dt*22){
      spawnPuff(g.x,g.y+0.15,g.z,{color:0xffd23e,size:0.3,vy:1.4,life:0.3,opacity:0.9,additive:true,grow:1});
    }
    if(g.fuse<=0){
      scene.remove(g.mesh);grenades.splice(i,1);
      explodeAt(g.x,g.y,g.z,10.5,115,{wanted:2,wantedWhy:'Explosão de granada em Neon Bay!'});
    }
  }
}
/* cobertura: encosta em muro/carro, agacha e só levanta pra mirar */
function toggleCover(){
  if(!P.started||P.dead||P.inCar)return;
  if(COVER.on){COVER.on=false;toast('FORA DA COBERTURA','',900);return;}
  var fx=P.x+Math.sin(P.heading)*1.7,fz=P.z+Math.cos(P.heading)*1.7;
  var nearCar=null,bd=3.4;
  cars.forEach(function(c){
    var d=dist2d(P.x,P.z,c.x,c.z);
    if(d<bd){bd=d;nearCar=c;}
  });
  if(pointInCollider(fx,fz,0.25)||nearCar){
    COVER.on=true;COVER.x=P.x;COVER.z=P.z;COVER.heading=P.heading;
    toast('🛡️ COBERTURA','Segure o botão direito pra mirar por cima • X pra sair',2400);
  }else{
    toast('SEM COBERTURA AQUI','Encosta num muro, carro ou caixa e aperta X',2200);
  }
}
function updateAimCover(dt){
  var wantAim=(keys.MouseRight||btnFlags.aim||AIM.on)&&P.started&&!P.dead&&!P.inCar&&!WHEEL.open&&!escOpen&&!garageOpen;
  AIM.active=!!wantAim;
  $('crosshair').style.display=(AIM.active||(SIDE.weapon&&P.started&&!P.inCar&&!escOpen&&!garageOpen))?'block':'none';
  $('crosshair').classList.toggle('aim',AIM.active);
  if(AIM.active){
    P.heading=angleLerp(P.heading,camYaw+Math.PI,1-Math.pow(0.0000001,dt));
    if(AIM.lock){
      var best=null,bd=42;
      var dir=new THREE.Vector3();camera.getWorldDirection(dir);
      function consider(x,z,obj){
        var d=dist2d(P.x,P.z,x,z);
        if(d>bd||d<2)return;
        var dot=((x-camera.position.x)*dir.x+(z-camera.position.z)*dir.z)/Math.max(1,d);
        if(dot>0.72){bd=d;best={x:x,z:z,obj:obj};}
      }
      peds.forEach(function(ped){if(!ped.densityOff&&ped.state!=='down')consider(ped.mesh.position.x,ped.mesh.position.z,ped);});
      if(typeof SIDE!=='undefined')SIDE.actors.forEach(function(a){if(!a.dead)consider(a.x,a.z,a);});
      police.forEach(function(c){consider(c.x,c.z,c);});
      AIM.target=best;
      if(best){
        var wantYaw=Math.atan2(P.x-best.x,P.z-best.z);
        camYaw=angleLerp(camYaw,wantYaw,1-Math.pow(0.001,dt));
      }
    }
  }else AIM.target=null;
  if(COVER.on){
    if(P.inCar||P.dead||WHEEL.open)COVER.on=false;
    else{
      var d=dist2d(P.x,P.z,COVER.x,COVER.z);
      if(d>2.6)COVER.on=false;
    }
  }
  /* pose agachado na cobertura (levanta ao mirar) */
  var crouch=(COVER.on&&!AIM.active)?0.74:1;
  P.mesh.scale.y=lerp(P.mesh.scale.y,crouch,1-Math.pow(0.0001,dt));
}

/* ---------- soco: NPC, carro, bomba e o sócio (com as falas do diretor) ---------- */
var punchCd=0,punchArm=1,partnerPunchCd=0,partnerStagger=0;
function punchPose(mesh,arm){startPunch(mesh,arm);} /* animação de verdade */
function doPunch(){
  if(!P.started||P.dead||P.inCar||escOpen||garageOpen||CUT.active||SAD.active)return;
  if(punchCd>0||SIDE.fireCd>0)return;
  /* mira do soco: perto de pedestre/ator, o personagem vira pro alvo e
     dá o passinho do golpe — antes o soco só acertava se o NPC andando
     estivesse bem na frente do rumo parado do jogador */
  var partnerFront=dist2d(P.x,P.z,P.partner.position.x,P.partner.position.z)<2.8&&
    ((P.partner.position.x-P.x)*Math.sin(P.heading)+(P.partner.position.z-P.z)*Math.cos(P.heading))>0.3;
  if(!partnerFront){
    var tgt=null,td=3.4;
    peds.forEach(function(ped){
      if(ped.densityOff||ped.state==='down')return;
      var d=dist2d(P.x,P.z,ped.mesh.position.x,ped.mesh.position.z);
      if(d<td){td=d;tgt={x:ped.mesh.position.x,z:ped.mesh.position.z};}
    });
    SIDE.actors.forEach(function(a){
      if(a.dead)return;
      var d=dist2d(P.x,P.z,a.x,a.z);
      if(d<td){td=d;tgt={x:a.x,z:a.z};}
    });
    /* registro central de NPCs (módulo 28): ciclista, atendente,
       passageiro, equipe de emergência etc. também são alvo */
    if(typeof npcAimTarget==='function'){
      var reg=npcAimTarget(td);
      if(reg){td=reg.d;tgt={x:reg.x,z:reg.z};}
    }
    if(tgt&&!punchBlocked(tgt.x,tgt.z)){
      P.heading=Math.atan2(tgt.x-P.x,tgt.z-P.z);
      if(td>2.1){ /* passinho pra fechar a distância do golpe */
        P.x+=Math.sin(P.heading)*Math.min(0.55,td-1.9);
        P.z+=Math.cos(P.heading)*Math.min(0.55,td-1.9);
        collideCircle(P,0.55);
      }
    }
  }
  punchCd=0.65;SIDE.fireCd=0.65;punchArm*=-1; /* alterna lados na recuperacao, sem metralhadora */
  startPunch(P.mesh,punchArm);
  /* whoosh do braço cortando o ar + impacto no auge da extensão */
  setTimeout(function(){if(typeof playWhoosh==='function')playWhoosh(0.2,0.15,850,2400,punchArm*0.25,-punchArm*0.1);},300);
  setTimeout(resolvePunch,440); /* impacto na leitura nova: freeze ~0,44s, reacao sincronizada */
}
/* soco não atravessa parede nem carro: testa o meio do caminho até o alvo */
function punchBlocked(tx,tz){
  var mx=(P.x+tx)/2,mz=(P.z+tz)/2;
  if(pointInCollider(mx,mz,0.05))return true;
  for(var i=0;i<cars.length;i++){
    var c=cars[i];
    if(dist2d(mx,mz,c.x,c.z)<1.05&&dist2d(tx,tz,c.x,c.z)>1.6)return true;
  }
  return false;
}
function resolvePunch(){
  if(!P.started||P.dead||P.inCar||escOpen||garageOpen||CUT.active||SAD.active)return;
  var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
  /* bicho perto do soco se assusta e foge (módulo 28) */
  if(typeof npcScareAnimals==='function')npcScareAnimals(P.x,P.z,8);
  function inFront(x,z,maxD){
    var dx=x-P.x,dz=z-P.z,d=Math.sqrt(dx*dx+dz*dz);
    return d<maxD&&(d<0.9||(dx*fx+dz*fz)/Math.max(0.01,d)>0.18)?d:-1;
  }
  /* sócio primeiro: é a cena que o diretor escreveu */
  var pd=inFront(P.partner.position.x,P.partner.position.z,2.8);
  if(pd>=0&&PARTNER_ORDER.mode!=='decoy'){
    playSample('crash',0.42,false,0,0,1.5,0.16);
    partnerStagger=0.55;
    P.partner.position.x+=fx*0.55;P.partner.position.z+=fz*0.55;
    if(partnerPunchCd<=0){
      partnerPunchCd=14; /* a cena falada dura: não atropela a própria voz */
      if(P.char==='luna'){
        /* Lúcia socou o Jason: ele responde com a voz da cutscene */
        playBanterLine('jasonPunch',null,{foot:true});
      }else{
        /* Jason socou a Lúcia: ela fala com voz, devolve um soco no fim
           da frase e encerra — tudo falado, igual cutscene */
        playBanterLine('luciaPunch',function(){
          if(!P.started||P.dead||P.inCar||P.char!=='rafa')return;
          if(dist2d(P.x,P.z,P.partner.position.x,P.partner.position.z)>4.6)return;
          punchPose(P.partner,1);
          playSample('crash',0.5,false,0,0,1.35,0.18);
          P.shake=Math.max(P.shake,0.55);
          P.x+=Math.sin(P.partner.rotation.y)*0.7;
          P.z+=Math.cos(P.partner.rotation.y)*0.7;
          damage(4);
          playBanterLine('luciaQuiet',null,{foot:true});
        },{foot:true});
      }
    }
    return;
  }
  /* ator de missão */
  var bestActor=null,bad=2.9;
  SIDE.actors.forEach(function(a){
    if(a.dead)return;
    var d=inFront(a.x,a.z,2.9);
    if(d>=0&&d<bad){bad=d;bestActor=a;}
  });
  if(bestActor&&!punchBlocked(bestActor.x,bestActor.z)){
    playSample('crash',0.45,false,0,0,1.4,0.18);
    bestActor.x+=fx*1.1;bestActor.z+=fz*1.1;
    sideDamageActor(bestActor,36);
    crimeWitness(P.x,P.z,20,'soco');
    return;
  }
  /* pedestre */
  var bestPed=null,bpd=2.9;
  peds.forEach(function(ped){
    if(ped.densityOff||ped.state==='down')return;
    var d=inFront(ped.mesh.position.x,ped.mesh.position.z,2.9);
    if(d>=0&&d<bpd){bpd=d;bestPed=ped;}
  });
  /* NPC do registro central mais perto que o pedestre: ele apanha
     (ciclista, guarda... atendente, passageiro, paramédico...) */
  if(typeof npcPunchTarget==='function'){
    var regT=npcPunchTarget(fx,fz,Math.min(2.9,bpd));
    if(regT&&!punchBlocked(regT.e.mesh.position.x,regT.e.mesh.position.z)){
      playSample('crash',0.48,false,0,0,1.45,0.18);
      P.shake=Math.max(P.shake,0.28);
      npcHit(regT.e,34,P.x,P.z,'soco');
      crimeWitness(P.x,P.z,24,'soco');
      return;
    }
  }
  if(bestPed&&!punchBlocked(bestPed.mesh.position.x,bestPed.mesh.position.z)){
    playSample('crash',0.48,false,0,0,1.45,0.18);
    P.shake=Math.max(P.shake,0.28); /* impacto sentido na câmera */
    pedKnock(bestPed,P.x,P.z,5.2);
    bestPed.hp=(bestPed.hp===undefined?60:bestPed.hp)-34;
    /* reação ao levantar: valentão revida, resto foge/liga (antes o
       pedReact caía no estado 'down' e a reação se perdia) */
    if(bestPed.personality===undefined)
      bestPed.personality=pick(['flee','flee','caller','brave','flee','caller']);
    bestPed._afterDown=(bestPed.hp>18&&bestPed.personality==='brave'&&!bestPed.isCop)?'fight':'flee';
    crimeWitness(P.x,P.z,24,'soco');
    return;
  }
  /* bomba de combustível: soco nela é pedir pra explodir */
  for(var i=0;i<FUEL_PUMPS.length;i++){
    var pump=FUEL_PUMPS[i];
    if(pump.alive&&inFront(pump.x,pump.z,2.9)>=0){
      playSample('crash',0.5,false,0,0,1.7,0.2);
      pump.hp-=34;
      spawnPuff(pump.x,groundHeight(pump.x,pump.z)+1.1,pump.z,
        {color:0xffd98a,size:0.5,vy:1.6,life:0.4,opacity:0.95,additive:true,grow:1.6});
      if(pump.hp<=0)explodePump(pump,true);
      else toast('⛽ CUIDADO!','A bomba tá vazando combustível…',2000);
      return;
    }
  }
  /* prop derrubável: cone, caixa, lixeira… voa com o soco */
  if(typeof scGlassHit==='function'&&scGlassHit(P.x,P.z,3.2,'soco'))return; /* item 77: vitrine quebra com alarme */
  if(propsPunch(fx,fz))return;
  /* carro: amassa o lado socado, balança e dispara alarme */
  var bestCar=null,bcd=3.6;
  cars.forEach(function(c){
    var d=inFront(c.x,c.z,3.6);
    if(d>=0&&d<bcd){bcd=d;bestCar=c;}
  });
  if(bestCar){
    playSample('crash',0.55,false,0,0,1.6,0.2);
    var side=carSideFrom(bestCar,P.x,P.z);
    applyCarDamage(bestCar,side,7,P.x,P.z,'punch'); /* cotovelada trinca o vidro (ITEM 01) */
    bestCar.rollVel=(bestCar.rollVel||0)+(side==='left'?0.55:side==='right'?-0.55:0.25);
    if(typeof carAlarm==='function')carAlarm(bestCar); /* alarme de verdade, nunca a buzina */
    P.shake=Math.max(P.shake,0.22);
    crimeWitness(P.x,P.z,18,'carro');
    return;
  }
  /* parede/prop: baque seco */
  if(pointInCollider(P.x+fx*1.1,P.z+fz*1.1,0.2)){
    playSample('crash',0.3,false,0,0,1.8,0.14);
    P.shake=Math.max(P.shake,0.15);
  }
}

/* ---------- IA de pedestres: foge, chama a polícia, briga, se rende ---------- */
function pedKnock(ped,fromX,fromZ,power){
  var dx=ped.mesh.position.x-fromX,dz=ped.mesh.position.z-fromZ;
  var d=Math.max(0.4,Math.sqrt(dx*dx+dz*dz));
  ped.state='down';ped.timer=rand(5,8);
  ped.vx=dx/d*power;ped.vz=dz/d*power;ped.vy=power*0.32;
  ped.fallAxis=rand(-1,1);
  ped.hp=(ped.hp===undefined?60:ped.hp)-power*3;
}
function pedReact(ped,fromX,fromZ,kind){
  if(ped.state==='down')return;
  if(ped.isCop){ /* policial não foge nem se rende: persegue */
    ped.state='cop';
    if(P.wanted<6){P.crimeCd=0;addWanted(1,'Você mexeu com a polícia!');}
    return;
  }
  if(ped.personality===undefined)
    ped.personality=pick(['flee','flee','caller','brave','flee','caller']);
  ped.threatX=fromX;ped.threatZ=fromZ;
  if(kind==='aim'){ped.state='cower';ped.timer=rand(1.6,2.6);return;}
  if(kind==='hit'&&ped.personality==='brave'&&ped.hp>18){
    ped.state='fight';ped.timer=9;ped.punchCd=0;
    return;
  }
  if((kind==='gun'||kind==='hit'||kind==='explosion')&&ped.personality==='caller'&&Math.random()<0.75){
    ped.state='call';ped.timer=rand(2.2,3.4);ped.called=false;
    return;
  }
  ped.state='flee';ped.timer=rand(3.5,6.5);
}
function crimeWitness(x,z,radius,kind){
  var witnesses=0;
  peds.forEach(function(ped){
    if(ped.densityOff)return;
    var d=dist2d(ped.mesh.position.x,ped.mesh.position.z,x,z);
    if(d<radius&&ped.state!=='down'){
      witnesses++;
      pedReact(ped,x,z,kind==='gun'||kind==='granada'?'gun':kind==='explosion'?'explosion':'hit');
    }
  });
  return witnesses;
}
function gunshotReact(x,z){
  crimeWitness(x,z,36,'gun');
}

/* ---------- remap: trânsito em curva suave na faixa certa + semáforo ---------- */
function smoothLoop(loop){
  /* Catmull-Rom fechado sobre os cantos do quarteirão, deslocado pra faixa
     da direita: carro e NPC conduzem em curva, sem quina de 90° */
  var pts=[];
  var n=loop.length;
  for(var i=0;i<n;i++){
    var p0=loop[(i-1+n)%n],p1=loop[i],p2=loop[(i+1)%n],p3=loop[(i+2)%n];
    for(var k=0;k<14;k++){
      var t=k/14,t2=t*t,t3=t2*t;
      var x=0.5*((2*p1[0])+(-p0[0]+p2[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3);
      var z=0.5*((2*p1[1])+(-p0[1]+p2[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3);
      pts.push([x,z]);
    }
  }
  for(var j=0;j<pts.length;j++){
    var a=pts[j],b=pts[(j+1)%pts.length];
    var dx=b[0]-a[0],dz=b[1]-a[1],len=Math.max(0.01,Math.sqrt(dx*dx+dz*dz));
    a[0]+=dz/len*3.1;  /* faixa da direita */
    a[1]+=-dx/len*3.1;
  }
  return pts;
}
function trafficPhase(tl,time){
  var ph=((time+tl.off)%9+9)%9;
  return ph<4?'green':(ph<5?'yellow':'red');
}
function trafficLightStop(car,time){
  /* devolve a velocidade desejada perto de semáforo (null = segue o fluxo) */
  for(var i=0;i<trafficLights.length;i++){
    var tl=trafficLights[i];
    var d=dist2d(car.x,car.z,tl.cx,tl.cz);
    if(d>19||d<3.4)continue;
    var toX=(tl.cx-car.x)/d,toZ=(tl.cz-car.z)/d;
    var facing=Math.sin(car.heading)*toX+Math.cos(car.heading)*toZ;
    if(facing<0.55)continue; /* só quem vai cruzar aquele cruzamento */
    var phase=trafficPhase(tl,time);
    if(phase==='red')return d<7.5?0:clamp((d-6)*0.85,0,7);
    if(phase==='yellow')return clamp((d-6)*1.1,1.5,8);
  }
  return null;
}

/* ---------- munição espalhada (posto, oficina, praça) ---------- */
var ammoPickups=[];
(function buildAmmoPickups(){
  [[-180,-64],[180,-64],[15,26],[-58,112]].forEach(function(pos){
    var g=new THREE.Group();
    g.position.set(pos[0],groundHeight(pos[0],pos[1])+0.9,pos[1]);
    box(0.95,0.42,0.62,new THREE.MeshStandardMaterial({color:0x2e4a2e,roughness:.6,emissive:0x2eff8a,emissiveIntensity:.18}),0,0,0,g);
    box(0.97,0.12,0.64,new THREE.MeshBasicMaterial({color:0xffd23e}),0,0.24,0,g).castShadow=false;
    var glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(160,255,190,0.85)','rgba(255,255,255,0.12)'),transparent:true,depthWrite:false}));
    glow.scale.set(3,3,1);g.add(glow);
    scene.add(g);
    ammoPickups.push({mesh:g,x:pos[0],z:pos[1],taken:false,respawn:0});
  });
})();
function updateAmmoPickups(dt,time){
  ammoPickups.forEach(function(p){
    if(p.taken){
      p.respawn-=dt;
      if(p.respawn<=0){p.taken=false;p.mesh.visible=true;}
      return;
    }
    p.mesh.rotation.y+=dt*2;
    p.mesh.position.y=groundHeight(p.x,p.z)+0.9+Math.sin(time*3+p.x)*0.18;
    if(P.started&&!P.dead&&dist2d(P.x,P.z,p.x,p.z)<2.4){
      p.taken=true;p.mesh.visible=false;p.respawn=45;
      WEAPONS.pistola.ammo+=48;WEAPONS.fuzil.ammo+=60;
      WEAPONS.doze.ammo+=12;WEAPONS.granada.ammo+=4;
      toast('🧰 MUNIÇÃO','Pistola, fuzil, 12 e granadas recarregados',2600);
      sfx('cash');updatePlayerHud();updateWheel();
    }
  });
}

/* ---------- mestre da atualização grande (chamado todo frame) ---------- */
var actionLockUntil=0;
function actionLock(ms){
  var now=performance.now();
  if(now<actionLockUntil)return true;
  actionLockUntil=now+(ms||260);
  return false;
}

/* ---------- PROPS DERRUBÁVEIS (física própria) ----------
   Tudo que é leve no mapa vira prop: cones, caixas, barris, lixeiras,
   placas, guarda-sóis, cadeiras de praia e até a lixeira grande.
   Carro, player correndo, soco, tiro e explosão derrubam: o prop voa,
   quica, rola (barril rola de verdade), assenta deitado e depois de um
   tempo volta pro lugar quando o jogador está longe. Bancos, postes,
   palmeiras e árvores são fixos (parafusados/enraizados, como no GTA). */
var PROPS=PROPS||[];
/* propType: adiantada pro módulo 04 (no arquivo único era hoisted; módulos anteriores já chamam) */
/* registerProp: adiantada pro módulo 04 (no arquivo único era hoisted; módulos anteriores já chamam) */
function knockProp(prop,dirX,dirZ,power,up){
  var d=Math.max(0.001,Math.sqrt(dirX*dirX+dirZ*dirZ));
  dirX/=d;dirZ/=d;
  var m=Math.pow(prop.mass,0.72);
  prop.vx+=dirX*power/m;
  prop.vz+=dirZ*power/m;
  prop.vy=Math.max(prop.vy,(up===undefined?power*0.32:up)/Math.sqrt(m));
  /* tombo: gira em torno do eixo horizontal perpendicular ao empurrão */
  var spin=power*0.85/Math.max(0.55,prop.h)/m;
  prop.wx+=dirZ*spin+rand(-0.5,0.5);
  prop.wz+=-dirX*spin+rand(-0.5,0.5);
  prop.wy+=rand(-1.1,1.1)*Math.min(1.6,power*0.12)/m;
  prop.state='fly';prop.grounded=false;prop.downT=0;
}
var _propQ=new THREE.Quaternion(),_propUp=new THREE.Vector3(),_propV=new THREE.Vector3();
function propFloorY(prop){
  _propUp.set(0,1,0).applyQuaternion(prop.mesh.quaternion);
  var tilt=1-clamp(Math.abs(_propUp.y),0,1);
  return groundHeight(prop.x,prop.z)+prop.lie*tilt;
}
function updateProps(dt){
  if(!PROPS||!PROPS.length)return;
  var px=P.x,pz=P.z;
  /* carros que podem atropelar prop: o do jogador + NPCs perto dele */
  var hitters=[];
  cars.forEach(function(c){
    if(Math.abs(c.speed)>1.1&&dist2d(c.x,c.z,px,pz)<72)hitters.push(c);
  });
  for(var i=0;i<PROPS.length;i++){
    var prop=PROPS[i];
    var dPlayer=dist2d(prop.x,prop.z,px,pz);
    prop.hitCd=Math.max(0,prop.hitCd-dt);
    if(prop.state==='idle'){
      if(dPlayer>78)continue;
      /* atropelamento */
      for(var hi=0;hi<hitters.length;hi++){
        var car=hitters[hi];
        var off=Math.max(0.6,car.dims.len/2-0.85);
        var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
        var hit=false;
        for(var s=-1;s<=1&&!hit;s+=2){
          var cx=car.x+fx*off*s,cz=car.z+fz*off*s;
          if(dist2d(cx,cz,prop.x,prop.z)<car.dims.wid/2+prop.r+0.12)hit=true;
        }
        if(hit&&prop.hitCd<=0){
          var spd=Math.abs(car.speed),sgn=car.speed>=0?1:-1;
          var awayX=prop.x-car.x,awayZ=prop.z-car.z;
          var ad=Math.max(0.4,Math.sqrt(awayX*awayX+awayZ*awayZ));
          knockProp(prop,fx*sgn*0.82+awayX/ad*0.45,fz*sgn*0.82+awayZ/ad*0.45,
            spd*0.88+2.2,clamp(spd*0.34,1.2,7.5));
          prop.hitCd=0.7;
          car.speed*=1-clamp(0.014*prop.mass,0,0.07);
          if(car===P.inCar)P.shake=Math.max(P.shake,clamp(0.08+prop.mass*0.05,0,0.3));
          jointThump(surfaceAt(prop.x,prop.z),clamp(0.35+prop.mass*0.22,0,1));
          break;
        }
      }
      /* player a pé: correndo derruba o leve, andando empurra; pesado barra */
      if(prop.state==='idle'&&!P.inCar&&!P.dead&&P.started&&dPlayer<prop.r+0.55){
        var pfx=Math.sin(P.heading),pfz=Math.cos(P.heading);
        if(prop.mass<1.7&&P.speed>1.6){
          knockProp(prop,pfx,pfz,P.speed*0.85+1.2,P.speed*0.22);
          jointThump(surfaceAt(prop.x,prop.z),0.4);
        }else if(prop.mass>=1.7&&dPlayer>0.01){
          var push=(prop.r+0.55-dPlayer);
          P.x+=(px-prop.x)/dPlayer*push;P.z+=(pz-prop.z)/dPlayer*push;
        }
      }
      continue;
    }
    /* ---- física do prop em movimento ---- */
    if(dPlayer>240){prop.state='down';continue;}
    prop.vy-=19*dt;
    prop.x+=prop.vx*dt;prop.z+=prop.vz*dt;prop.y+=prop.vy*dt;
    /* parede/prédio barra e devolve um pouco */
    var probe={x:prop.x,z:prop.z};
    if(collideCircle(probe,prop.r*0.72)){
      if(Math.abs(probe.x-prop.x)>0.001||Math.abs(probe.z-prop.z)>0.001){
        prop.x=probe.x;prop.z=probe.z;
        prop.vx*=-0.32;prop.vz*=-0.32;prop.wx*=0.5;prop.wz*=0.5;
      }
    }
    var floor=propFloorY(prop);
    var inWaterNow=isWater(prop.x,prop.z);
    if(inWaterNow&&prop.y<floor+0.1){
      if(prop.vy<-1.5)spawnPuff(prop.x,-0.3,prop.z,{color:0xffffff,size:1.1,vy:1.8,
        life:0.55,opacity:0.85,grow:1.6});
      prop.y=lerp(prop.y,-0.32+Math.sin(elapsed*2.1+prop.x)*0.07,1-Math.pow(0.01,dt));
      prop.vy=0;prop.vx*=Math.pow(0.25,dt);prop.vz*=Math.pow(0.25,dt);
      prop.wx*=Math.pow(0.1,dt);prop.wz*=Math.pow(0.1,dt);
      prop.grounded=true;
    }else if(prop.y<=floor){
      prop.y=floor;
      if(prop.vy<-1.35){
        prop.vy=-prop.vy*prop.rest;
        prop.vx*=0.74;prop.vz*=0.74;
        prop.wx*=0.55;prop.wz*=0.55;prop.wy*=0.6;
        if(dPlayer<55)jointThump(surfaceAt(prop.x,prop.z),
          clamp(0.3+prop.mass*0.18,0,0.95));
        prop.grounded=false;
      }else{
        prop.vy=0;prop.grounded=true;
      }
    }else prop.grounded=false;
    var speed=Math.sqrt(prop.vx*prop.vx+prop.vz*prop.vz);
    if(prop.grounded){
      /* atrito com o chão; barril deitado rola longe */
      _propUp.set(0,1,0).applyQuaternion(prop.mesh.quaternion);
      var lying=Math.abs(_propUp.y)<0.55;
      var fric=(prop.roller&&lying)?prop.fric:prop.fric*(lying?1:1.7);
      var dec=Math.max(0,speed-fric*dt*(1+speed*0.14));
      if(speed>0.001){prop.vx*=dec/speed;prop.vz*=dec/speed;speed=dec;}
      if(prop.roller&&lying&&speed>0.25){
        /* rolamento de verdade: gira no eixo perpendicular à direção */
        var ax=prop.vz/speed,az=-prop.vx/speed,av=speed/prop.r;
        prop.wx=lerp(prop.wx,ax*av,1-Math.pow(0.001,dt));
        prop.wz=lerp(prop.wz,az*av,1-Math.pow(0.001,dt));
        prop.wy*=Math.pow(0.02,dt);
      }else{
        var damp=Math.pow(lying?0.015:0.001,dt);
        prop.wx*=damp;prop.wz*=damp;prop.wy*=Math.pow(0.01,dt);
      }
      /* assenta: deitado fica deitado, em pé fica em pé (sem levitar torto) */
      if(speed<0.65&&Math.abs(prop.wx)+Math.abs(prop.wz)<1.6){
        _propUp.set(0,1,0).applyQuaternion(prop.mesh.quaternion);
        if(Math.abs(_propUp.y)>0.72){
          _propV.set(0,0,1).applyQuaternion(prop.mesh.quaternion);
          _propQ.setFromEuler(new THREE.Euler(0,Math.atan2(_propV.x,_propV.z),0));
        }else{
          _propV.copy(_propUp);_propV.y=0;
          if(_propV.lengthSq()<0.001)_propV.set(1,0,0);else _propV.normalize();
          _propQ.setFromUnitVectors(_propUp.clone().normalize(),_propV)
            .multiply(prop.mesh.quaternion);
        }
        prop.mesh.quaternion.slerp(_propQ,1-Math.pow(0.0005,dt));
        prop.y=lerp(prop.y,propFloorY(prop),1-Math.pow(0.0005,dt));
      }
      if(speed<0.12&&Math.abs(prop.wx)+Math.abs(prop.wz)+Math.abs(prop.wy)<0.35){
        prop.state='down';prop.vx=prop.vz=0;prop.wx=prop.wy=prop.wz=0;
      }
    }
    /* integra rotação (velocidade angular no mundo) */
    var wLen=Math.sqrt(prop.wx*prop.wx+prop.wy*prop.wy+prop.wz*prop.wz);
    if(wLen>0.001){
      _propQ.setFromAxisAngle(_propV.set(prop.wx/wLen,prop.wy/wLen,prop.wz/wLen),wLen*dt);
      prop.mesh.quaternion.premultiply(_propQ).normalize();
    }
    prop.mesh.position.set(prop.x,prop.y+prop.baseOff,prop.z);
    /* prop derrubado voando acerta o vizinho parado */
    if(speed>3.2){
      for(var j=0;j<PROPS.length;j++){
        var other=PROPS[j];
        if(other===prop||other.state!=='idle')continue;
        if(dist2d(prop.x,prop.z,other.x,other.z)<prop.r+other.r+0.15){
          knockProp(other,prop.vx,prop.vz,speed*0.62,speed*0.2);
          prop.vx*=0.55;prop.vz*=0.55;
          break;
        }
      }
    }
  }
  /* respawn: depois de um tempo, longe do jogador, volta pro lugar em pé */
  for(var k=0;k<PROPS.length;k++){
    var rp=PROPS[k];
    if(rp.state!=='down'||rp.temp)continue;
    rp.downT+=dt;
    if(rp.downT>42&&dist2d(rp.x,rp.z,px,pz)>40){
      rp.x=rp.home.x;rp.z=rp.home.z;rp.y=groundHeight(rp.x,rp.z);
      rp.vx=rp.vz=rp.vy=rp.wx=rp.wy=rp.wz=0;rp.state='idle';rp.downT=0;
      rp.mesh.quaternion.setFromEuler(new THREE.Euler(0,rp.home.rot,0));
      rp.mesh.position.set(rp.x,rp.y+rp.baseOff,rp.z);
    }
  }
}
/* explosão joga prop pra longe */
function propsBlast(x,z,radius,power){
  if(!PROPS)return;
  PROPS.forEach(function(prop){
    var d=dist2d(prop.x,prop.z,x,z);
    if(d<radius*1.15){
      var f=clamp(1-d/(radius*1.15),0.15,1);
      knockProp(prop,prop.x-x,prop.z-z,power*0.16*f+3,power*0.07*f+2.5);
    }
  });
}
/* soco derruba prop na frente */
function propsPunch(fx,fz){
  if(!PROPS)return false;
  var best=null,bd=3.0;
  PROPS.forEach(function(prop){
    var dx=prop.x-P.x,dz=prop.z-P.z,d=Math.sqrt(dx*dx+dz*dz);
    if(d<bd&&(d<1||(dx*fx+dz*fz)/Math.max(0.01,d)>0.15)){bd=d;best=prop;}
  });
  if(!best)return false;
  playSample('crash',0.45,false,0,0,1.55,0.18);
  knockProp(best,fx,fz,best.mass<1.7?6.2:3.4,2.4);
  P.shake=Math.max(P.shake,0.18);
  return true;
}

/* ---------- espalha props novos pelo mapa ---------- */
(function scatterProps(){
  var matCone=new THREE.MeshStandardMaterial({color:0xff6a1e,roughness:.75});
  var matWhite=new THREE.MeshStandardMaterial({color:0xf4f4f8,roughness:.6});
  var matWood=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.92});
  var matWoodD=new THREE.MeshStandardMaterial({color:0x77563a,roughness:.95});
  function finish(g,type,x,z,rot){
    g.position.set(x,groundHeight(x,z),z);g.rotation.y=rot||0;
    g.traverse(function(o){if(o.isMesh)o.castShadow=true;});
    worldGroup.add(g);
    registerProp(g,type,x,z,rot||0);
    lodRegister(g,{near:95,hide:200,hideOnly:true,dynamic:true});
  }
  function cone(x,z){var g=new THREE.Group();
    var base=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.07,0.52),matCone);base.position.y=0.035;g.add(base);
    var body=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.78,12),matCone);body.position.y=0.45;g.add(body);
    var band=new THREE.Mesh(new THREE.CylinderGeometry(0.185,0.225,0.17,12,1,true),matWhite);band.position.y=0.47;g.add(band);
    finish(g,'cone',x,z,rand(0,6.28));}
  function crate(x,z,s,rot){var g=new THREE.Group();s=s||1;
    var body=new THREE.Mesh(new THREE.BoxGeometry(1.05*s,1.05*s,1.05*s),matWood);body.position.y=0.525*s;g.add(body);
    [-0.5,0,0.5].forEach(function(off){
      var slat=new THREE.Mesh(new THREE.BoxGeometry(1.1*s,0.13*s,1.1*s),matWoodD);
      slat.position.y=(0.525+off)*s;g.add(slat);});
    finish(g,'crate',x,z,rot===undefined?rand(0,6.28):rot);}
  function barrel(x,z,color){var g=new THREE.Group();
    var mat=new THREE.MeshStandardMaterial({color:color,roughness:.55,metalness:.45});
    var body=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,1.02,14),mat);body.position.y=0.51;g.add(body);
    [0.22,0.51,0.8].forEach(function(y){
      var ring=new THREE.Mesh(new THREE.TorusGeometry(0.405,0.028,6,18),mat);
      ring.rotation.x=Math.PI/2;ring.position.y=y;g.add(ring);});
    finish(g,'barrel',x,z,rand(0,6.28));}
  function bin(x,z){var g=new THREE.Group();
    var mat=new THREE.MeshStandardMaterial({color:pick([0x1e7a4a,0x2a4d8f,0x3a3f4c]),roughness:.6,metalness:.35});
    var body=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.31,0.95,12),mat);body.position.y=0.475;g.add(body);
    var rim=new THREE.Mesh(new THREE.TorusGeometry(0.37,0.045,6,16),mat);
    rim.rotation.x=Math.PI/2;rim.position.y=0.96;g.add(rim);
    var dark=new THREE.Mesh(new THREE.CircleGeometry(0.34,12),
      new THREE.MeshStandardMaterial({color:0x14161c,roughness:1}));
    dark.rotation.x=-Math.PI/2;dark.position.y=0.93;g.add(dark);
    finish(g,'bin',x,z,rand(0,6.28));}
  function smallSign(x,z,rot,color){var g=new THREE.Group();
    var post=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.7,7),matPole);
    post.position.y=0.85;g.add(post);
    var board=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.7,0.06),
      new THREE.MeshStandardMaterial({color:color,roughness:.55}));
    board.position.y=1.55;g.add(board);
    var stripe=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.16,0.07),matWhite);
    stripe.position.y=1.55;g.add(stripe);
    finish(g,'sign',x,z,rot);}
  function chair(x,z,rot,color){var g=new THREE.Group();
    var mat=new THREE.MeshStandardMaterial({color:color,roughness:.85});
    var seat=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.06,0.85),mat);
    seat.position.set(0,0.34,0.1);seat.rotation.x=0.16;g.add(seat);
    var back=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.8,0.06),mat);
    back.position.set(0,0.62,-0.38);back.rotation.x=-0.5;g.add(back);
    [[-0.27,0.42],[0.27,0.42],[-0.27,-0.3],[0.27,-0.3]].forEach(function(p){
      var leg=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.36,0.06),matWhite);
      leg.position.set(p[0],0.18,p[1]);g.add(leg);});
    finish(g,'chair',x,z,rot);}
  function ok(x,z){return !isWater(x,z)&&!pointInCollider(x,z,0.8)&&distHighways(x,z)>6.5;}
  /* obra na avenida: fileira de cones + barris */
  for(var i=0;i<6;i++)cone(38.5,-44+i*3.1);
  barrel(41,-46,0xff6a1e);barrel(41.9,-44.6,0x2a4d8f);
  for(var i2=0;i2<5;i2++)cone(-88.5,44+i2*3.1);
  /* posto e oficina: barris, caixas, cones */
  barrel(-176,-64,0x2a4d8f);barrel(-175,-62.6,0xc22e3a);barrel(-176.2,-61.2,0x2a4d8f);
  crate(-194,-64,1);crate(-192.8,-64.2,0.8);cone(-181,-60);cone(-189,-60);
  barrel(184,-64,0x3a3f4c);barrel(185,-62.7,0xffb03a);
  crate(166,-63,1);crate(167.3,-63.1,0.85);cone(171,-60);cone(179,-60);
  /* calçadas da cidade: lixeiras e plaquinhas */
  [[-13.8,10],[-13.8,40],[43.8,-20],[43.8,50],[-53.8,-40],[83.8,10],
   [-93.8,70],[123.8,-50],[-133.8,20],[163.8,40],[3.8,-70],[-173.8,-10]
  ].forEach(function(p,i){if(ok(p[0],p[1])&&(!PERF.weak||i%2===0))bin(p[0],p[1]);});
  smallSign(24,8,0.4,0xff2e88);smallSign(6,26,-0.7,0x22d3ee);
  smallSign(-14,-34,1.2,0xffd23e);smallSign(94,-24,2.4,0x2effc4);
  /* calçadão e praia: lixeiras, cadeiras junto aos guarda-sóis */
  [[-72,94],[-38,78],[0,64],[38,50],[72,38]].forEach(function(p){bin(p[0]+2,p[1]+3);});
  for(var u=0;u<10;u+=(PERF.weak?2:1)){
    var t=u/9,ux=lerp(-70,78,t)+rand(-3,3),uz=lerp(146,54,t)+rand(-2,4);
    if(!isWater(ux,uz))chair(ux,uz,rand(0,6.28),pick([0xff2e88,0x22d3ee,0xffd23e,0x2effc4]));
  }
  /* mansão e praça */
  crate(-196,118,0.9);barrel(-174,120,0x7a3a8f);bin(24,12);bin(6,22);
  /* galpão e beco ganham barris pra derrubar */
  barrel(-278,-128,0xc22e3a);barrel(-277,-126.6,0x3a3f4c);crate(-292,-128,1);
  barrel(-30,12,0x2a4d8f);crate(-40,12,0.9);
})();

function updateNewSystems(dt,time){
  updatePassByAudio(dt); /* motor em câmbio baixo dos carros passando */
  updateFx(dt);
  updateProps(dt);
  updatePumps(dt);
  updateGrenades(dt);
  updateFootprints();
  if(P.started){
    trackFootprints(dt);
    updateSwimFx(dt);
    updatePartnerOrder(dt);
    updateAimCover(dt);
    updateAmmoPickups(dt,time);
    punchCd=Math.max(0,punchCd-dt);
    partnerPunchCd=Math.max(0,partnerPunchCd-dt);
    if(partnerStagger>0){
      partnerStagger-=dt;
      P.partner.rotation.x=Math.sin(partnerStagger*9)*0.22*partnerStagger;
      if(partnerStagger<=0)P.partner.rotation.x=0;
    }
    if(WHEEL.open){
      WHEEL.timer+=dt*2.86; /* tempo real, não o da câmera lenta da roda */
      if(WHEEL.timer>5||P.inCar||P.dead)toggleWheel(false);
    }
    /* fumaça/fogo dos carros próximos mesmo fora do volante */
    cars.forEach(function(c){
      if(c!==P.inCar&&c.mode!=='traffic'&&c.mode!=='partner'&&
         (c.burning>0||(c.mode==='police'&&dist2d(c.x,c.z,P.x,P.z)<60)))
        updateCarFx(c,dt,0.4);
    });
    /* botão de ação do celular muda com a arma */
    var bp=$('btnPunch');
    if(bp){
      var armed=!!SIDE.weapon;
      var label=P.inCar?'BUZINA':(armed?'ATIRAR':'SOCO');
      if(bp.textContent!==label)bp.textContent=label;
    }
    /* botão do carro no celular: estado único no módulo 09
       (carEnterState/updateCarButton) — raio até a carroceria,
       motivo na tela e vigia por intervalo além deste loop */
    if(typeof updateCarButton==='function')updateCarButton();
  }
}
/* ligações dos botões novos (roda, sócio, ações do celular) */
(function bindNewUi(){
  buildWheel();updateWheel();
  Array.prototype.forEach.call(document.querySelectorAll('#partnerBar .pbtn'),function(b){
    b.addEventListener('pointerdown',function(e){
      e.preventDefault();e.stopPropagation();
      setPartnerOrder(b.getAttribute('data-order'));
      togglePartnerBar(false);
    });
  });
  function hold(id,flag,onTap){
    var el=$(id);if(!el)return;
    el.addEventListener('pointerdown',function(e){
      e.preventDefault();e.stopPropagation();
      btnFlags[flag]=true;el.classList.add('held');
      if(onTap)onTap();
    });
    ['pointerup','pointercancel','pointerleave'].forEach(function(ev){
      el.addEventListener(ev,function(){btnFlags[flag]=false;el.classList.remove('held');});
    });
  }
  hold('btnPunch','punch',function(){
    if(!P.started)return;
    if(P.inCar&&typeof hornStart==='function')hornStart(0.42,(typeof scHornPitch==='function')?scHornPitch(P.inCar.type):1); /* item 75 */ /* segurar = buzina contínua */
    else if(SIDE.weapon)sideShoot();
    else doPunch();
  });
  ['pointerup','pointercancel','pointerleave'].forEach(function(ev){
    $('btnPunch').addEventListener(ev,function(){if(typeof hornStop==='function')hornStop();});
  });
  hold('btnWheel','wheel',function(){toggleWheel();});
  hold('btnPartner','partner',function(){togglePartnerBar();});
  hold('btnCover','cover',function(){toggleCover();});
  window.addEventListener('wheel',function(e){
    if(!P.started||P.dead||P.inCar||escOpen||garageOpen||CUT.active)return;
    if(WHEEL.open){
      WHEEL.sel=(WHEEL.sel+(e.deltaY>0?1:-1)+WEAPON_ORDER.length)%WEAPON_ORDER.length;
      WHEEL.timer=0;updateWheel();
    }else cycleWeapon(e.deltaY>0?1:-1);
  },{passive:true});
  window.addEventListener('contextmenu',function(e){
    if(P.started)e.preventDefault();
  });
})();


/* ================= MISSÕES SECUNDÁRIAS (roteiro do diretor) =================
   5 trabalhos no mapa pra ganhar grana, em paralelo ao Capítulo 1:
   01 Emboscada no Posto • 02 Confronto Aéreo e o Gigante (Hulk) •
   03 Assalto e Resgate • 04 Calote na Ponte de Miami •
   05 Supercarro das 17h05. Marcador numerado no mapa e no minimapa;
   perto do NPC, E (ou botão FALAR) começa. F atira/bate, clique também. */
var SIDE={
  active:0,stage:0,t:0,data:{},done:{},hulkSaved:false,hulkGone:false,
  actors:[],npcs:{},markers:{},prompt:null,obj:null,sayQ:[],sayT:0,
  cam:null,weapon:null,fireCd:0,supercar:null,supercarDay:-1,heliObj:null,guards:[],
  towerY:0,galpaoY:0,interactCd:0
};
var SIDE_LOC={
  beco:{x:-35,z:8},posto:{x:-185,z:-66},loja:{x:-188,z:-68.2},
  galpao:{x:-285,z:-135},torre:{x:-60,z:-148},arena:{x:-98,z:-160},
  ponte:{x:112,z:29},ferramentas:{x:168,z:-66},robert:{x:15,z:25},
  julio:{x:206,z:-52},julioGarage:{x:212,z:-52},supercar:{x:42,z:17}
};
var SIDE_DEFS=[
  {id:1,name:'EMBOSCADA NO POSTO',reward:'$1.000.000',at:'beco'},
  {id:2,name:'CONFRONTO AÉREO E O GIGANTE',reward:'$50.000 ou o favor do Hulk',at:'torre'},
  {id:3,name:'ASSALTO E RESGATE',reward:'$1.000.000',at:'posto'},
  {id:4,name:'CALOTE NA PONTE DE MIAMI',reward:'$2.000.000',at:'ponte'},
  {id:5,name:'SUPERCARRO DAS 17H05',reward:'$5.000.000',at:'julio'}
];
function sideMoney(n){return '$'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
function sideSay(who,color,text,ms){
  SIDE.sayQ.push({who:who,color:color,text:text,ms:ms||3400});
}
function sideSayNow(who,color,text,ms){SIDE.sayQ.length=0;SIDE.sayT=0;sideSay(who,color,text,ms);}
function updateSideSay(dt){
  if(SIDE.sayT>0){SIDE.sayT-=dt;if(SIDE.sayT<=0)$('sideSay').classList.remove('show');return;}
  if(!SIDE.sayQ.length)return;
  var s=SIDE.sayQ.shift();
  $('sideSayWho').textContent=s.who;$('sideSayWho').style.color=s.color;
  $('sideSayLine').textContent=s.text;
  $('sideSay').classList.add('show');
  SIDE.sayT=s.ms/1000;
}
function sideSetObj(tag,txt,x,z,extra){
  SIDE.obj={tag:tag,txt:txt,x:x,z:z,extra:extra||''};
}
function sideFade(midFn,holdMs){
  var f=$('fadeBlack');f.classList.add('on');
  setTimeout(function(){
    if(midFn)midFn();
    setTimeout(function(){f.classList.remove('on');},holdMs||500);
  },650);
}
function sideLabelSprite(text,color){
  var cv=document.createElement('canvas');cv.width=256;cv.height=96;
  var g=cv.getContext('2d');
  g.fillStyle='rgba(10,2,28,0.72)';
  g.beginPath();if(g.roundRect)g.roundRect(18,14,220,62,16);else g.rect(18,14,220,62);g.fill();
  g.strokeStyle=color;g.lineWidth=5;g.stroke();
  g.fillStyle='#fff';g.font='900 40px "Arial Narrow", Arial';g.textAlign='center';
  g.fillText(text,128,60);
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
  sp.scale.set(3.4,1.28,1);return sp;
}
function sideMarker(id,x,z,color){
  var g=new THREE.Group();g.position.set(x,groundHeight(x,z),z);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1.7,0.11,8,32),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.95,depthWrite:false}));
  ring.material.color.multiplyScalar(1.6);
  ring.rotation.x=Math.PI/2;ring.position.y=0.22;g.add(ring);
  var beam=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,15,18,1,true),
    new THREE.MeshBasicMaterial({map:beamTex,color:color,transparent:true,opacity:0.4,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  beam.position.y=7.5;g.add(beam);
  var label=sideLabelSprite('0'+id,'#ffd23e');label.position.y=3.6;g.add(label);
  scene.add(g);
  SIDE.markers[id]={mesh:g,ring:ring,x:x,z:z};
  return g;
}
function sideWall(w,h,d,x,y,z,mat,parent){
  var m=box(w,h,d,mat,x,y,z,parent||worldGroup);
  colliders.push({x:x,z:z,hw:w/2,hd:d/2});
  return m;
}
