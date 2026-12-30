/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 14 de 19
   Missões secundárias: lógica
   ------------------------------------------------------------
   Lógica de cada missão secundária 01–05.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ---- lógica de cada missão secundária ---- */
function updateSideM1(dt){
  var d=SIDE.data,L=SIDE_LOC;
  if(SIDE.stage===1){
    sideSetObj('SECUNDÁRIA 01 • EMBOSCADA NO POSTO','Vá até a loja do Posto Neon comprar o cigarro',L.loja.x,L.loja.z+3);
    if(!P.inCar&&dist2d(P.x,P.z,L.loja.x,L.loja.z+3)<4.2){
      SIDE.stage=2;SIDE.t=0;d.lockMove=true;
      P.x=L.loja.x;P.z=L.loja.z+3.4;P.heading=Math.PI;
      d.bandits=[spawnBandit(L.loja.x-3.4,L.loja.z+6.4,Math.PI),spawnBandit(L.loja.x+3.4,L.loja.z+6.4,Math.PI)];
      d.bandits.forEach(function(b){actorAimPose(b);actorFace(b,P.x,P.z,0);});
      actorHandsUp(P.mesh);
      sideSayNow('BANDIDO','#ff5a7a','PARADO! Mãos pra cima! Você caiu direitinho na emboscada…',3800);
      sfx('star');
    }
  }else if(SIDE.stage===2){
    SIDE.t+=dt;
    actorHandsUp(P.mesh);
    (d.bandits||[]).forEach(function(b){actorAimPose(b);animatePerson(b.mesh,0,dt,elapsed);});
    SIDE.cam={pos:new THREE.Vector3(L.loja.x+6.5,groundHeight(L.loja.x,L.loja.z)+3.2,L.loja.z+11),
      look:new THREE.Vector3(L.loja.x,groundHeight(L.loja.x,L.loja.z)+1.3,L.loja.z+3)};
    if(SIDE.t>3.6&&!d.fading){
      d.fading=true;
      sideFade(function(){
        clearSideActors();
        P.x=L.galpao.x-2.2;P.z=L.galpao.z+1;P.y=SIDE.galpaoY+0.14;P.heading=Math.PI/2;P.speed=0;
        if(P.inCar){P.inCar.mode='parked';P.inCar=null;}
        P.partner.position.set(L.galpao.x+2.2,SIDE.galpaoY+0.14,L.galpao.z+1);
        P.partner.rotation.y=-Math.PI/2;
        camYaw=P.heading+Math.PI;
        SIDE.stage=3;SIDE.t=0;d.wiggle=0;
        sideSayNow(P.partnerName,'#ff7ab8','Jason… acorda! Eles amarraram a gente num galpão no meio da mata!',4200);
        sideSay(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Calma. Se solta comigo — força na corda!',3400);
      },700);
    }
  }else if(SIDE.stage===3){
    SIDE.t+=dt;
    actorTiedPose(P.mesh,elapsed);
    actorTiedPose(P.partner,elapsed+2);
    P.mesh.position.set(P.x,SIDE.galpaoY+0.14,P.z);P.mesh.rotation.y=P.heading;
    SIDE.cam={pos:new THREE.Vector3(L.galpao.x+7.5,SIDE.galpaoY+3.4,L.galpao.z+7.5),
      look:new THREE.Vector3(L.galpao.x,SIDE.galpaoY+1,L.galpao.z+1)};
    sideSetObj('SECUNDÁRIA 01 • CATIVEIRO','Se solte da corda! ('+(d.wiggle||0)+'/5)',L.galpao.x,L.galpao.z);
    SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em SOLTAR':'Aperte E')+'</b> pra forçar a corda ('+(d.wiggle||0)+'/5)',btn:'SOLTAR',fn:function(){
      d.wiggle=(d.wiggle||0)+1;P.shake=Math.max(P.shake,0.18);
      playSample('steps',0.3,false,0,0,0.8);
      if(d.wiggle>=5){
        d.lockMove=false;SIDE.cam=null;SIDE.stage=4;
        poseReset(P.mesh);poseReset(P.partner);
        sideWeaponGlow.visible=true;
        sideSayNow(P.partnerName,'#ff7ab8','Soltei! Olha — deixaram armas na mesa, sinalizadas. Pega!',3800);
      }
    }};
  }else if(SIDE.stage===4){
    sideSetObj('SECUNDÁRIA 01 • FUGA','Pegue as armas sinalizadas na mesa do galpão',L.galpao.x+4.6,L.galpao.z+2.6);
    if(dist2d(P.x,P.z,L.galpao.x+4.6,L.galpao.z+2.6)<3){
      sideWeaponGlow.visible=false;
      sideGiveWeapon('fuzil',true);
      if(!d.escapeCar){
        d.escapeCar=addCar('sedan',0x1c1c24,L.galpao.x+3,L.galpao.z+11,0,'parked');
        d.escapeCar.owner='player';
      }
      SIDE.stage=5;
      sideSayNow(P.partnerName,'#ff7ab8','Tem um carro lá fora. Dirige — de volta pra cidade, atrás do homem do beco!',4000);
    }
  }else if(SIDE.stage===5){
    sideSetObj('SECUNDÁRIA 01 • FUGA','Fuja do galpão e volte pra cidade — rastreie o homem do beco',L.beco.x,L.beco.z);
    if(dist2d(P.x,P.z,L.beco.x,L.beco.z)<58){
      SIDE.stage=6;
      d.target=spawnActor({skin:0x8a5a3c,top:0x333a4a,bottom:0x1c1c24,hair:0x14100c,shades:true,cap:0x333a4a,hairStyle:'fade',shoes:0x14141c},
        L.beco.x,L.beco.z,0,'target',90);
      actorGiveGun(d.target,false);
      SIDE.npcs.beco.mesh.visible=false;
      sideSayNow('HOMEM DO BECO','#ff7ab8','Vocês escaparam?! Não chega perto!',3200);
    }
  }else if(SIDE.stage===6){
    var t=d.target;
    sideSetObj('SECUNDÁRIA 01 • RETALIAÇÃO','Elimine o homem do beco que armou o sequestro',t.x,t.z,
      'vida dele: '+Math.max(0,Math.round(t.hp)));
    if(t.dead){
      SIDE.stage=7;
      sideLootGlow.position.set(t.x,groundHeight(t.x,t.z)+0.3,t.z);
      sideLootGlow.visible=true;
      sideSayNow(P.partnerName,'#ff7ab8','Ele tinha uma mala de dinheiro. Saqueia!',3200);
    }else{
      var dd=dist2d(t.x,t.z,P.x,P.z);
      if(dd<26){
        var fx=t.x+(t.x-P.x)/(dd||1)*14,fz=t.z+(t.z-P.z)/(dd||1)*14;
        actorMoveTo(t,fx,fz,dt,5.3);
        if(dd<15&&Math.random()<dt*0.5&&actorShootAt(t,P.x,P.y+1.2,P.z,dt,6,1.7)&&!P.dead)damage(6);
      }else animatePerson(t.mesh,0,dt,elapsed);
    }
  }else if(SIDE.stage===7){
    sideSetObj('SECUNDÁRIA 01 • SAQUE','Pegue a mala de dinheiro do homem do beco',d.target.x,d.target.z);
    if(dist2d(P.x,P.z,d.target.x,d.target.z)<2.6){
      sideLootGlow.visible=false;
      addMoney(1000000);
      toast('💰 SAQUE','+'+sideMoney(1000000)+' — capital inicial garantido',4200);
      sfx('cash');
      P.crimeCd=0;addWanted(3,'A polícia ouviu os tiros no beco!');
      SIDE.stage=8;
    }
  }else if(SIDE.stage===8){
    sideSetObj('SECUNDÁRIA 01 • FUGA','Despiste a polícia pra fechar o trabalho',PLAZA.x,PLAZA.z,
      P.wanted>0?'★'.repeat(P.wanted):'ficha limpa');
    if(P.wanted<=0){
      SIDE.npcs.beco.mesh.visible=false;
      sideComplete(1,'★ EMBOSCADA NO POSTO COMPLETA','+'+sideMoney(1000000)+' saqueados • o beco nunca mais arma pra vocês');
    }
  }
}
function updateSideM2(dt){
  var d=SIDE.data,L=SIDE_LOC;
  if(SIDE.heliObj&&SIDE.stage<=1){
    SIDE.heliObj.rotor.rotation.y+=dt*22;
    SIDE.heliObj.tailRotor.rotation.x+=dt*28;
  }
  if(SIDE.stage===1){
    var onRoof=P.y>SIDE.towerY+15&&dist2d(P.x,P.z,L.torre.x,L.torre.z)<11;
    sideSetObj('SECUNDÁRIA 02 • O GIGANTE',onRoof?'Embarque no helicóptero do contato':'Entre na Torre Neon e suba a rampa até o heliponto',
      L.torre.x,onRoof?L.torre.z:L.torre.z+11.4);
    if(onRoof&&dist2d(P.x,P.z,L.torre.x,L.torre.z)<7.5){
      SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em VOAR':'Aperte E')+'</b> pra embarcar no helicóptero',btn:'VOAR',fn:function(){
        SIDE.stage=2;SIDE.t=0;d.lockMove=true;
        P.mesh.visible=false;P.partner.visible=false;
        d.from={x:L.torre.x,y:SIDE.towerY+18.6,z:L.torre.z};
        d.hulk=spawnHulk(L.arena.x,L.arena.z,2.4);
        d.soldiers=[];
        for(var i=0;i<5;i++){
          var a=i/5*Math.PI*2+0.5;
          d.soldiers.push(spawnSoldier(L.arena.x+Math.sin(a)*13,L.arena.z+Math.cos(a)*13,Math.atan2(-Math.sin(a),-Math.cos(a))));
        }
        sideGiveWeapon('fuzil',false);
        sideSayNow('CONTATO','#22d3ee','Lá embaixo! O gigante verde tá segurando os militares sozinho!',4000);
        sideSay('CONTATO','#22d3ee','Rota A: ajuda a abater ele — 50 mil. Rota B: poupa ele e derruba os soldados. Você escolhe atirando.',5200);
      }};
    }
  }else if(SIDE.stage===2||SIDE.stage===4){
    /* voo de ida (2) e de volta (4) */
    SIDE.t+=dt;
    var dur=SIDE.stage===2?9:8;
    var k=clamp(SIDE.t/dur,0,1),e=k*k*(3-2*k);
    var from=SIDE.stage===2?d.from:{x:L.arena.x+22,y:groundHeight(L.arena.x,L.arena.z)+26,z:L.arena.z};
    var to=SIDE.stage===2?{x:L.arena.x+22,y:groundHeight(L.arena.x,L.arena.z)+26,z:L.arena.z}
      :{x:L.torre.x,y:SIDE.towerY+18.6,z:L.torre.z};
    var hx=lerp(from.x,to.x,e),hz=lerp(from.z,to.z,e);
    var hy=lerp(from.y,to.y,e)+Math.sin(k*Math.PI)*9;
    SIDE.heliObj.mesh.position.set(hx,hy,hz);
    SIDE.heliObj.mesh.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
    SIDE.heliObj.mesh.rotation.z=Math.sin(elapsed*1.3)*0.05;
    SIDE.heliObj.rotor.rotation.y+=dt*38;
    SIDE.heliObj.tailRotor.rotation.x+=dt*44;
    P.x=hx;P.z=hz;P.y=hy-2;P.heading=SIDE.heliObj.mesh.rotation.y;
    SIDE.cam={pos:new THREE.Vector3(hx-Math.sin(P.heading)*17,hy+5.5,hz-Math.cos(P.heading)*17),
      look:new THREE.Vector3(hx,hy-2,hz)};
    sideSetObj('SECUNDÁRIA 02 • O GIGANTE',SIDE.stage===2?'Voando pra operação contra o gigante…':'Voltando pra Torre Neon…',L.arena.x,L.arena.z);
    if(SIDE.stage===2)updateSideM2Battle(dt,true);
    if(k>=1){
      if(SIDE.stage===2){
        SIDE.stage=3;SIDE.t=0;
        camPitch=0.52;
        camYaw=Math.atan2(-(L.arena.x-hx),-(L.arena.z-hz));
        toast('💚 DECISÃO','Atire no HULK (Rota A: $50.000) ou nos SOLDADOS (Rota B: poupe o gigante)',5200);
      }else{
        d.lockMove=false;SIDE.cam=null;
        P.x=L.torre.x+4.5;P.z=L.torre.z+3;P.y=SIDE.towerY+16.55;P.heading=Math.PI;
        P.mesh.visible=true;P.partner.visible=true;
        P.partner.position.set(L.torre.x-4.5,SIDE.towerY+16.55,L.torre.z+3);
        camYaw=P.heading+Math.PI;
        if(d.route==='A'){
          addMoney(50000);
          sideComplete(2,'★ CONFRONTO AÉREO COMPLETO','Rota A: o gigante caiu • +'+sideMoney(50000));
        }else{
          SIDE.hulkSaved=true;
          sideComplete(2,'★ CONFRONTO AÉREO COMPLETO','Rota B: o Hulk fugiu pra mata • pagamento em aberto… ele deve uma pra vocês');
        }
      }
    }
  }else if(SIDE.stage===3){
    SIDE.t+=dt;
    var ang=elapsed*0.14;
    var hx2=L.arena.x+Math.sin(ang)*23,hz2=L.arena.z+Math.cos(ang)*23;
    var hy2=groundHeight(L.arena.x,L.arena.z)+25+Math.sin(elapsed*0.9)*1.4;
    SIDE.heliObj.mesh.position.set(hx2,hy2,hz2);
    SIDE.heliObj.mesh.rotation.y=Math.atan2(L.arena.x-hx2,L.arena.z-hz2);
    SIDE.heliObj.mesh.rotation.z=0.14;
    SIDE.heliObj.rotor.rotation.y+=dt*38;
    SIDE.heliObj.tailRotor.rotation.x+=dt*44;
    P.x=hx2;P.z=hz2;P.y=hy2-2;
    var dirx=-Math.sin(camYaw)*Math.cos(camPitch),diry=-Math.sin(camPitch),dirz=-Math.cos(camYaw)*Math.cos(camPitch);
    SIDE.cam={pos:new THREE.Vector3(hx2,hy2+1.2,hz2),
      look:new THREE.Vector3(hx2+dirx*40,hy2+1.2+diry*40,hz2+dirz*40)};
    var aliveSoldiers=(d.soldiers||[]).filter(function(s){return !s.dead;}).length;
    sideSetObj('SECUNDÁRIA 02 • DECISÃO','Rota A: abata o Hulk ($50.000) • Rota B: elimine os soldados e poupe ele',
      L.arena.x,L.arena.z,'Hulk: '+Math.max(0,Math.round(d.hulk.hp))+' • soldados: '+aliveSoldiers+'/5');
    updateSideM2Battle(dt,false);
    if(d.hulk.dead&&!d.decided){
      d.decided=true;d.route='A';SIDE.stage=4;SIDE.t=0;
      sideSayNow('CONTATO','#22d3ee','O gigante caiu. 50 mil na sua conta quando pousarmos.',4000);
    }else if(aliveSoldiers<=0&&!d.decided){
      d.decided=true;d.route='B';SIDE.stage=35;SIDE.t=0;
      sideSayNow('HULK','#2eff8a','VOCÊ AJUDOU HULK. HULK LEMBRA. HULK PAGA DEPOIS!',4200);
    }
  }else if(SIDE.stage===35){
    /* Hulk foge pra mata */
    SIDE.t+=dt;
    var ang2=elapsed*0.14;
    var hx3=L.arena.x+Math.sin(ang2)*23,hz3=L.arena.z+Math.cos(ang2)*23;
    var hy3=groundHeight(L.arena.x,L.arena.z)+25;
    SIDE.heliObj.mesh.position.set(hx3,hy3,hz3);
    SIDE.heliObj.mesh.rotation.y=Math.atan2(L.arena.x-hx3,L.arena.z-hz3);
    SIDE.heliObj.rotor.rotation.y+=dt*38;
    P.x=hx3;P.z=hz3;P.y=hy3-2;
    SIDE.cam={pos:new THREE.Vector3(hx3,hy3+2,hz3),look:new THREE.Vector3(d.hulk.x,d.hulk.y+3,d.hulk.z)};
    sideSetObj('SECUNDÁRIA 02 • O GIGANTE','O Hulk está fugindo pra mata…',d.hulk.x,d.hulk.z);
    actorMoveTo(d.hulk,L.arena.x-46,L.arena.z-30,dt,8.5);
    d.hulk.mesh.rotation.z=Math.sin(elapsed*9)*0.06;
    if(SIDE.t>6){
      removeActor(d.hulk);
      SIDE.stage=4;SIDE.t=0;
      sideSayNow('CONTATO','#22d3ee','Ele sumiu na vegetação. Pagamento em aberto — tomara que ele lembre.',4200);
    }
  }
}
function updateSideM2Battle(dt,preview){
  var d=SIDE.data;
  if(!d.hulk||d.hulk.dead)return;
  animatePerson(d.hulk.mesh,0,dt,elapsed);
  d.hulk.mesh.rotation.z=Math.sin(elapsed*2.2)*0.045;
  var u=d.hulk.mesh.userData;
  u.armL.rotation.x=-0.7+Math.sin(elapsed*3.1)*0.5;
  u.armR.rotation.x=-0.7+Math.cos(elapsed*2.7)*0.5;
  (d.soldiers||[]).forEach(function(s){
    if(s.dead)return;
    animatePerson(s.mesh,0,dt,elapsed);
    if(actorShootAt(s,d.hulk.x,d.hulk.y+3.2,d.hulk.z,dt,3,1.15)){
      d.hulk.hp=Math.max(120,d.hulk.hp-2.2); /* militar sozinho não abate ele */
    }
  });
  if(!preview&&Math.random()<dt*0.22){
    P.shake=Math.max(P.shake,0.22);
    toast('💥','O gigante bateu no chão — o helicóptero balançou!',1300);
  }
}
function updateSideM3(dt){
  var d=SIDE.data,L=SIDE_LOC;
  if(SIDE.stage===1){
    sideSetObj('SECUNDÁRIA 03 • ASSALTO','Entre na loja do Posto Neon e renda o atendente',L.loja.x,L.loja.z+3);
    if(!P.inCar&&dist2d(P.x,P.z,L.loja.x,L.loja.z+3)<4){
      SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em RENDER':'Aperte E')+'</b> pra render o atendente',btn:'RENDER',fn:function(){
        SIDE.stage=2;SIDE.t=0;d.lockMove=true;
        if(!SIDE.weapon)sideGiveWeapon('pistola',false);
        P.x=L.loja.x-0.6;P.z=L.loja.z+3.2;P.heading=Math.PI;
        actorHandsUp(SIDE.npcs.atendente.mesh);
        d.vendedor=spawnActor({skin:0xd89a6a,top:0xffb03a,bottom:0x333a4a,hair:0x4a3a28,mustache:0x3a2a1a,hairStyle:'short',shoes:0x14141c},
          L.loja.x+2.6,L.loja.z-1.2,0,'vendedor',120);
        actorGiveGun(d.vendedor,true); /* a 12 gigante */
        actorAimPose(d.vendedor);
        sideSayNow(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Todo o dinheiro do caixa. Agora!',3000);
        sideSay('VENDEDOR','#ffb03a','Na minha loja não, moleque! Essa 12 aqui já espantou coisa pior!',4000);
      }};
    }
  }else if(SIDE.stage===2){
    SIDE.t+=dt;
    actorHandsUp(P.mesh);
    actorHandsUp(SIDE.npcs.atendente.mesh);
    if(d.vendedor){actorAimPose(d.vendedor);animatePerson(d.vendedor.mesh,0,dt,elapsed);actorFace(d.vendedor,P.x,P.z,dt);}
    SIDE.cam={pos:new THREE.Vector3(L.loja.x+7,groundHeight(L.loja.x,L.loja.z)+3,L.loja.z+10),
      look:new THREE.Vector3(L.loja.x,groundHeight(L.loja.x,L.loja.z)+1.3,L.loja.z+1)};
    sideSetObj('SECUNDÁRIA 03 • REVIRAVOLTA','O vendedor puxou uma espingarda 12 gigante…',L.loja.x,L.loja.z);
    if(SIDE.t>4.2){
      if(SIDE.hulkSaved&&!SIDE.hulkGone){
        SIDE.stage=3;SIDE.t=0;
        d.hulk=spawnHulk(L.loja.x+13,L.loja.z+13,-2.2);
        sideSayNow('HULK','#2eff8a','NINGUÉM APONTA ARMA PRO AMIGO DO HULK!',3600);
        P.shake=Math.max(P.shake,0.5);sfx('crash');
      }else{
        SIDE.stage=6;SIDE.t=0;d.lockMove=false;SIDE.cam=null;
        heroCar.x=L.loja.x+7;heroCar.z=L.loja.z+9;heroCar.heading=2.6;heroCar.speed=0;heroCar.mode='parked';
        heroCar.mesh.position.set(heroCar.x,groundHeight(heroCar.x,heroCar.z),heroCar.z);
        heroCar.mesh.rotation.set(0,heroCar.heading,0);
        sfx('horn');
        sideSayNow(P.partnerName,'#ff7ab8','BUZINA! Agora, Jason — desarma ele enquanto ele olha pra cá!',3800);
      }
    }
  }else if(SIDE.stage===3){
    SIDE.t+=dt;
    actorHandsUp(P.mesh);
    var arrived=actorMoveTo(d.hulk,d.vendedor.x+1.6,d.vendedor.z+1.8,dt,7.5);
    d.hulk.mesh.rotation.z=Math.sin(elapsed*10)*0.05;
    SIDE.cam={pos:new THREE.Vector3(L.loja.x+8,groundHeight(L.loja.x,L.loja.z)+3.6,L.loja.z+11),
      look:new THREE.Vector3(d.hulk.x,d.hulk.y+2.6,d.hulk.z)};
    sideSetObj('SECUNDÁRIA 03 • RESGATE','O Hulk surgiu na loja!',d.hulk.x,d.hulk.z);
    if(arrived||SIDE.t>5){
      SIDE.stage=4;SIDE.t=0;
      sideSayNow('HULK','#2eff8a','VOA!',1800);
      sfx('crash');P.shake=Math.max(P.shake,0.6);
    }
  }else if(SIDE.stage===4){
    /* vendedor arremessado pro céu */
    SIDE.t+=dt;
    var v=d.vendedor;
    v.y+=dt*(26-SIDE.t*7);
    v.x+=dt*7;v.z+=dt*10;
    v.mesh.position.set(v.x,v.y,v.z);
    v.mesh.rotation.x+=dt*7;v.mesh.rotation.z+=dt*5;
    actorHandsUp(P.mesh);
    animatePerson(d.hulk.mesh,0,dt,elapsed);
    SIDE.cam={pos:new THREE.Vector3(L.loja.x+8,groundHeight(L.loja.x,L.loja.z)+4,L.loja.z+11),
      look:new THREE.Vector3(v.x,Math.min(v.y,groundHeight(L.loja.x,L.loja.z)+17),v.z)};
    sideSetObj('SECUNDÁRIA 03 • RESGATE','O vendedor voou pro céu…',v.x,v.z);
    if(SIDE.t>3.2){
      removeActor(v);d.vendedor=null;
      SIDE.stage=5;SIDE.t=0;d.lockMove=false;SIDE.cam=null;
      poseReset(P.mesh);poseReset(SIDE.npcs.atendente.mesh);
      addMoney(1000000);SIDE.hulkGone=true;
      sideSayNow('HULK','#2eff8a','Você salvou Hulk. Hulk paga: um milhão. Hulk some agora. Adeus, amigo.',5200);
      toast('💚 RECOMPENSA DO HULK','+'+sideMoney(1000000),4600);
      sfx('cash');
    }
  }else if(SIDE.stage===5){
    sideSetObj('SECUNDÁRIA 03 • RESGATE','O Hulk está indo embora…',d.hulk.x,d.hulk.z);
    actorMoveTo(d.hulk,L.loja.x-34,L.loja.z-26,dt,6.5);
    if(dist2d(d.hulk.x,d.hulk.z,P.x,P.z)>42||SIDE.t>9){
      SIDE.t+=dt;
      sideComplete(3,'★ ASSALTO E RESGATE COMPLETO','+'+sideMoney(1000000)+' do Hulk • ele não aparece mais no jogo');
    }else SIDE.t+=dt;
  }else if(SIDE.stage===6){
    /* rota A: sem Hulk, desarma o vendedor distraído */
    sideSetObj('SECUNDÁRIA 03 • ASSALTO','Desarme o vendedor distraído com a buzina',d.vendedor.x,d.vendedor.z);
    actorAimPose(d.vendedor);
    actorFace(d.vendedor,heroCar.x,heroCar.z,dt);
    animatePerson(d.vendedor.mesh,0,dt,elapsed);
    if(dist2d(P.x,P.z,d.vendedor.x,d.vendedor.z)<3.4){
      SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em DESARMAR':'Aperte E')+'</b> pra tomar a 12 gigante',btn:'DESARMAR',fn:function(){
        sideGiveWeapon('doze',true);
        d.vendedor.dead=true;d.vendedor.state='dead';d.vendedor.fall=0;
        poseReset(SIDE.npcs.atendente.mesh);
        addMoney(100000);
        sideComplete(3,'★ ASSALTO COMPLETO','Sem o Hulk, o caixa rendeu só +'+sideMoney(100000)+' — e você ficou com a 12 gigante');
      }};
    }
  }
}
function updateSideM4(dt){
  var d=SIDE.data,L=SIDE_LOC;
  if(SIDE.stage===1){
    sideSetObj('SECUNDÁRIA 04 • CALOTE NA PONTE','Busque as ferramentas do trabalhador na oficina',L.ferramentas.x,L.ferramentas.z);
    sideToolsGlow.visible=true;
    if(dist2d(P.x,P.z,L.ferramentas.x,L.ferramentas.z)<3){
      sideToolsGlow.visible=false;
      SIDE.stage=2;
      toast('🧰 FERRAMENTAS','Pegou a caixa de ferramentas',2400);sfx('cash');
      sideSayNow(P.partnerName,'#ff7ab8','Ferramentas na mão. Volta pra ponte de Miami.',3200);
    }
  }else if(SIDE.stage===2){
    sideSetObj('SECUNDÁRIA 04 • CALOTE NA PONTE','Entregue as ferramentas ao trabalhador na ponte',L.ponte.x,L.ponte.z);
    if(dist2d(P.x,P.z,L.ponte.x,L.ponte.z)<5){
      SIDE.stage=3;
      sideSayNow('TRABALHADOR','#ffb03a','Valeu! Agora só falta o Robert pagar. Ele tá na praça da fonte — cobra ele pra mim?',4600);
    }
  }else if(SIDE.stage===3){
    sideSetObj('SECUNDÁRIA 04 • INVESTIGAÇÃO','Fale com Robert, o contratante, na praça da fonte',L.robert.x,L.robert.z);
    if(!d.robert){
      d.robert=spawnActor({skin:0xf0c8a0,top:0x1c1c24,bottom:0x333a4a,hair:0x4a3a28,glasses:true,hairStyle:'short',shoes:0x14141c},
        L.robert.x,L.robert.z,Math.PI,'robert',100);
      var lab=sideLabelSprite('ROBERT','#9be7ff');lab.position.y=2.75;d.robert.mesh.add(lab);
    }
    animatePerson(d.robert.mesh,0,dt,elapsed);
    if(!P.inCar&&dist2d(P.x,P.z,L.robert.x,L.robert.z)<4){
      SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em FALAR':'Aperte E')+'</b> pra cobrar o Robert',btn:'FALAR',fn:function(){
        SIDE.stage=4;
        sideSayNow('ROBERT','#9be7ff','Pagar a ponte? Claro, claro… só vou ali buscar o dinheiro. Não me segue, hein.',4600);
        sideSay(P.partnerName,'#ff7ab8','Ele tá enrolando pra fugir sem pagar. O trabalhador vai pirar quando souber…',4200);
        sideSay(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Volta pra ponte. Eu conto pra ele.',3000);
      }};
    }
  }else if(SIDE.stage===4){
    sideSetObj('SECUNDÁRIA 04 • CONFLITO','Volte ao trabalhador na ponte e conte do calote',L.ponte.x,L.ponte.z);
    if(d.robert)actorMoveTo(d.robert,L.robert.x+16,L.robert.z+12,dt,3.8);
    if(dist2d(P.x,P.z,L.ponte.x,L.ponte.z)<6&&!d.confronted){
      d.confronted=true;SIDE.stage=5;
      SIDE.npcs.trabalhador.mesh.visible=false;
      d.worker=spawnActor({skin:0x6e4630,top:0xff7a1e,bottom:0x333a4a,hair:0x0e0e0e,cap:0xffd23e,hairStyle:'short',shoes:0x6e4a26},
        L.ponte.x,L.ponte.z,0,'worker',130);
      sideSayNow('TRABALHADOR','#ffb03a','CALOTE?! Eu trabalhei meses nessa ponte! Você tá junto com o Robert, né?!',4600);
      sideSay('ROBERT (telefone)','#9be7ff','Jason, ele vai te atacar. Elimina o construtor e eu pago 2 milhões. Tô te mandando uma pistola.',5200);
      if(!SIDE.weapon)sideGiveWeapon('pistola',true);
    }
  }else if(SIDE.stage===5){
    var w=d.worker;
    sideSetObj('SECUNDÁRIA 04 • CONFLITO','O trabalhador furioso partiu pra cima — elimine ele a mando do Robert',
      w.x,w.z,'vida dele: '+Math.max(0,Math.round(w.hp)));
    if(w.dead){
      SIDE.stage=6;SIDE.t=0;
      sideSayNow('ROBERT (telefone)','#9be7ff','Serviço feito. 2 milhões transferidos. Prazer fazer negócio.',4200);
      addMoney(2000000);
      toast('💰 ROBERT PAGOU','+'+sideMoney(2000000),4600);sfx('cash');
    }else{
      var dd=dist2d(w.x,w.z,P.x,P.z);
      if(dd>1.9)actorMoveTo(w,P.x,P.z,dt,5.6);
      else{
        animatePerson(w.mesh,0,dt,elapsed);
        actorFace(w,P.x,P.z,dt);
        w.shootCd-=dt;
        var u=w.mesh.userData;u.armR.rotation.x=-2.4;
        if(w.shootCd<=0){w.shootCd=1.1;if(!P.dead){damage(9);P.shake=Math.max(P.shake,0.4);}}
      }
    }
  }else if(SIDE.stage===6){
    SIDE.t+=dt;
    sideSetObj('SECUNDÁRIA 04 • CALOTE NA PONTE','Trabalho fechado…',L.ponte.x,L.ponte.z);
    if(SIDE.t>3.4)sideComplete(4,'★ CALOTE NA PONTE COMPLETO','+'+sideMoney(2000000)+' do Robert • a ponte ficou sem construtor');
  }
}
function updateSideM5(dt){
  var d=SIDE.data,L=SIDE_LOC;
  var mins=((gameMinutes%1440)+1440)%1440;
  if(SIDE.stage===1){
    if(SIDE.supercar){
      SIDE.stage=15;
    }else{
      var waitMins=mins<1025?(1025-mins):(1440-mins+1025);
      sideSetObj('SECUNDÁRIA 05 • SUPERCARRO','O supercarro só aparece às 17h05 na praça (agora: '+sideClockText()+')',
        L.supercar.x,L.supercar.z,'faltam '+Math.floor(waitMins/60)+'h'+String(Math.floor(waitMins%60)).padStart(2,'0')+' do relógio do jogo');
      if(!P.inCar&&dist2d(P.x,P.z,L.julio.x,L.julio.z)<6){
        SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em ESPERAR':'Aperte E')+'</b> pra esperar na garagem até 17h00',btn:'ESPERAR',fn:function(){
          sideFade(function(){
            var target=Math.floor(gameMinutes/1440)*1440+1020; /* próximo 17:00 */
            if(target<=gameMinutes)target+=1440;
            gameMinutes=target;
            toast('🕔 17H00','Faltam 5 minutos pro supercarro aparecer na praça',3400);
          },600);
        }};
      }
    }
  }else if(SIDE.stage===15){
    if(!SIDE.supercar){SIDE.stage=1;return;}
    sideSetObj('SECUNDÁRIA 05 • SUPERCARRO','Roube o supercarro raro na praça — cuidado com os guardas!',
      SIDE.supercar.x,SIDE.supercar.z,'some às 17h45 • agora '+sideClockText());
    if(P.inCar===SIDE.supercar)SIDE.stage=2;
  }else if(SIDE.stage===2){
    sideSetObj('SECUNDÁRIA 05 • SUPERCARRO','Estacione o supercarro dentro da garagem do Júlio',
      L.julioGarage.x,L.julioGarage.z,P.wanted>0?'★'.repeat(P.wanted)+' — despista ou entrega assim mesmo':'');
    if(P.inCar===SIDE.supercar&&Math.abs(SIDE.supercar.speed)<2.5&&
       dist2d(P.x,P.z,L.julioGarage.x,L.julioGarage.z)<6.5){
      SIDE.stage=3;SIDE.t=0;
      P.wanted=0;clearPolice();
      SIDE.guards.forEach(removeActor);SIDE.guards=[];
      sideSayNow('JÚLIO','#ffd23e','É ELE! O supercarro das 17h05, inteirinho! Toma seus 5 milhões, sócio!',5200);
      addMoney(5000000);
      toast('🏎️ SUPERCARRO ENTREGUE','+'+sideMoney(5000000)+' — a missão mais lucrativa de Neon Bay',5200);
      sfx('cash');
    }
  }else if(SIDE.stage===3){
    SIDE.t+=dt;
    sideSetObj('SECUNDÁRIA 05 • SUPERCARRO','Júlio conferindo o supercarro…',L.julioGarage.x,L.julioGarage.z);
    if(SIDE.t>3.6){
      if(SIDE.supercar){SIDE.supercar.owner='player';SIDE.supercar.mode='parked';}
      sideComplete(5,'★ SUPERCARRO DAS 17H05 COMPLETO','+'+sideMoney(5000000)+' • o supercarro ficou na garagem do Júlio — e é seu');
    }
  }
}
function updateSide(dt){
  SIDE.fireCd=Math.max(0,SIDE.fireCd-dt);
  SIDE.interactCd=Math.max(0,SIDE.interactCd-dt);
  SIDE.prompt=null;
  updateSideSay(dt);
  updateSupercar(dt);
  /* marcadores numerados + NPCs parados */
  SIDE_DEFS.forEach(function(def){
    var mk=SIDE.markers[def.id];
    if(mk){
      mk.mesh.visible=P.started&&!SIDE.done[def.id]&&SIDE.active!==def.id;
      if(mk.mesh.visible){
        mk.ring.scale.setScalar(1+Math.sin(elapsed*4+def.id)*0.12);
        mk.mesh.position.y=groundHeight(mk.x,mk.z)+Math.sin(elapsed*2.4+def.id)*0.08;
      }
    }
  });
  Object.keys(SIDE.npcs).forEach(function(k){
    var npc=SIDE.npcs[k];
    /* quem está no registro central (módulo 28) tem espera viva,
       queda, fuga e volta ao posto por lá */
    if(npc.mesh.visible&&!npc._npc)animatePerson(npc.mesh,0,dt,elapsed);
  });
  if(!P.started||P.dead){updateSideButtons();return;}
  /* piso da Torre Neon */
  var towerY=sideTowerFloorY();
  if(towerY!==null&&!sideMoveLocked()){
    P.y=Math.max(towerY,P.y-dt*14);
    if(Math.abs(P.y-towerY)<0.6)P.y=towerY;
    P.mesh.position.y=P.y;
  }
  if(SIDE.active===1)updateSideM1(dt);
  else if(SIDE.active===2)updateSideM2(dt);
  else if(SIDE.active===3)updateSideM3(dt);
  else if(SIDE.active===4)updateSideM4(dt);
  else if(SIDE.active===5)updateSideM5(dt);
  else{
    SIDE.obj=null;
    /* perto de um marcador: oferece a missão */
    if(!P.inCar){
      for(var i=0;i<SIDE_DEFS.length;i++){
        var def=SIDE_DEFS[i];
        if(SIDE.done[def.id])continue;
        var mk2=SIDE.markers[def.id];
        if(mk2&&dist2d(P.x,P.z,mk2.x,mk2.z)<4.4){
          (function(id,name,reward){
            SIDE.prompt={txt:'<b>'+(IS_TOUCH?'Toque em FALAR':'Aperte E')+'</b> — Secundária 0'+id+': '+name+' ('+reward+')',
              btn:'FALAR',fn:function(){sideStart(id);}};
          })(def.id,def.name,def.reward);
          break;
        }
      }
    }
  }
  updateSideActors(dt);
  /* objetivo no celular (no PC quem mostra é a caixa do HUD) */
  var hud=$('sideHud');
  if(SIDE.active&&SIDE.obj){
    hud.classList.add('on');
    $('sideTag').textContent=SIDE.obj.tag;
    $('sideTxt').textContent=SIDE.obj.txt;
    $('sideDist').textContent='◆ '+Math.round(dist2d(P.x,P.z,SIDE.obj.x,SIDE.obj.z))+' m'+(SIDE.obj.extra?' • '+SIDE.obj.extra:'');
  }else hud.classList.remove('on');
  var pr=$('sidePrompt');
  if(SIDE.prompt){pr.innerHTML=SIDE.prompt.txt;pr.style.display='block';}
  else pr.style.display='none';
  if((btnFlags.fire||btnFlags.punch)&&SIDE.weapon&&!P.inCar)sideShoot();
  updateSideButtons();
}

/* ================= MENU ESC / PAUSA + TRAVA DE MOUSE =================
   ESC (ou botão ⏸ no celular) pausa e abre: otimização de veículos,
   blur/bloom, gráfico manual/automático, HDR, LOD, trava de mouse e
   trazer o carro da Lúcia. Trava de mouse: clique na tela trava o
   ponteiro e a câmera gira sem segurar botão; ESC solta e abre o menu. */
var escOpen=false,mouseLocked=false,suppressLockEsc=false,lockHintShown=false;
function refreshEsc(){
  function setVal(id,txt){var el=$(id);if(el){var v=el.querySelector('.val');if(v)v.textContent=txt;}}
  setVal('escVehOpt',SETTINGS.allDetailed?'LIGADO':'DESLIGADO');
  setVal('escBlur',SETTINGS.blur?(composer?'LIGADO':'LIGADO (sem bloom neste aparelho)'):'DESLIGADO');
  setVal('escGfx',SETTINGS.gfx==='auto'?('AUTOMÁTICO ('+quality().name+')'):QUALITY[SETTINGS.gfx].name);
  setVal('escHdr',hdrEnabled?'LIGADO':'DESLIGADO');
  setVal('escAo',SETTINGS.ao===false?'DESLIGADA':(aoPass?'LIGADA (SSAO)':'LIGADA (contato)'));
  Array.prototype.forEach.call(document.querySelectorAll('.escResBtn .val'),function(v){
    v.textContent=SETTINGS.resolution==='auto'?('AUTOMÁTICA ('+canvas.height+'p)'):SETTINGS.resolution+'p';
  });
  setVal('escLod',lodEnabled?'LIGADO':'DESLIGADO');
  if(typeof refreshWeatherEsc==='function')refreshWeatherEsc(); /* rodada 23/12 */
  if(typeof refreshGraphicsEsc==='function')refreshGraphicsEsc(); /* itens 07/08 */
  if(typeof refreshMobileQualityUI==='function')refreshMobileQualityUI(); /* celular: qualidade + meta FPS + recomendado */
  setVal('escMouse',IS_TOUCH?'— (celular)':(SETTINGS.mouseLock?'LIGADA':'DESLIGADA'));
  $('escClock').textContent=sideClockText();
  $('escMoney').textContent=sideMoney(Math.max(0,Math.round(P.money)));
  var escName=P.char==='luna'?'LÚCIA':'JASON';
  $('escChar').textContent=escName;
  $('escDay').textContent='DIA '+(Math.floor(gameMinutes/1440)+1);
  $('escAvatar').style.objectPosition=P.char==='luna'?'32% 10%':'68% 10%';
  $('escAvatar').alt=escName+', personagem atual';
  setVal('escRadio',radioOn?'LIGADO':'DESLIGADO');
  setVal('escCam',['PERTO','NORMAL','LONGE'][camMode]);
  setVal('escSwap',escName+' (Tab)');
  setVal('escFull',fsActive()?'LIGADA':'DESLIGADA');
  $('escScreenType').textContent=fsActive()?'Tela cheia':'Janela';
  var escRes=canvas.width+' × '+canvas.height;
  Array.prototype.forEach.call(document.querySelectorAll('.escResVal'),function(el){el.textContent=escRes;});
  var escApp=appSize();
  $('escAspect').textContent=(escApp.w/Math.max(1,escApp.h)).toFixed(2).replace('.',',')+' : 1';
  $('escQVal').textContent=quality().name;
  $('escQFill').style.width=Math.round((qIndex+1)/QUALITY.length*100)+'%';
  $('escHwVal').textContent='teto '+QUALITY[qMax].name;
  var escSideDone=Object.keys(SIDE.done).filter(function(k){return SIDE.done[k];}).length;
  var escChapter=chapterDone?'Capítulo 1 completo':'Capítulo 1, missão '+Math.min(missionIdx+1,7)+' de 7';
  $('escSaveInfo').textContent=escChapter+' • secundárias '+escSideDone+'/5';
  $('escChapterVal').textContent=escChapter;
  $('escSideVal').textContent=escSideDone+' de 5 feitas';
  var escMission=currentMission();
  $('escResumo').innerHTML='<b>'+escMission.tag+'</b><br>'+escMission.txt;
  $('escMapInfo').innerHTML='<b>'+escMission.tag+'</b><br>'+escMission.txt+'<br>Agora são '+sideClockText()+' em Neon Bay — o supercarro aparece às 17h05 na praça.';
  var escStars='';
  for(var si=0;si<6;si++)escStars+=si<P.wanted?'★':'☆';
  $('escStats').innerHTML=
    '<div class="statRow"><span>Personagem</span><span class="val">'+escName+' (sócio: '+P.partnerName+')</span></div>'+
    '<div class="statRow"><span>Dinheiro</span><span class="val">'+sideMoney(Math.max(0,Math.round(P.money)))+'</span></div>'+
    '<div class="statRow"><span>Saúde</span><span class="val">'+Math.round(P.health)+'%</span></div>'+
    '<div class="statRow"><span>Colete</span><span class="val">'+Math.round(P.armor)+'%</span></div>'+
    '<div class="statRow"><span>Procurado</span><span class="val">'+escStars+'</span></div>'+
    '<div class="statRow"><span>'+escChapter+'</span><span class="val">'+(chapterDone?'🏆':'em andamento')+'</span></div>'+
    '<div class="statRow"><span>Missões secundárias</span><span class="val">'+escSideDone+' de 5</span></div>'+
    '<div class="statRow"><span>Carros seus</span><span class="val">'+ownedCars.map(function(o){return o.name;}).join(', ')+'</span></div>'+
    '<div class="statRow"><span>Hora em Neon Bay</span><span class="val">DIA '+(Math.floor(gameMinutes/1440)+1)+' • '+sideClockText()+'</span></div>';
  var escMap=$('escMap');
  if(escMap&&escMap.getContext){
    if(typeof drawEscFullMap==='function')drawEscFullMap(escMap);
    else{
      var emc=escMap.getContext('2d');
      emc.clearRect(0,0,escMap.width,escMap.height);
      emc.drawImage($('minimap'),0,0,escMap.width,escMap.height);
    }
  }
  var html='<b>MISSÕES SECUNDÁRIAS — GRANA EXTRA</b><br>';
  SIDE_DEFS.forEach(function(def){
    var st=SIDE.done[def.id]?'<span class="done">✓ feita</span>'
      :(SIDE.active===def.id?'▶ em andamento'
      :(def.id===3&&!SIDE.done[2]?'🔒 faça a 02 antes':'marcador 0'+def.id+' no mapa'));
    html+='0'+def.id+' '+def.name+' — '+def.reward+' • '+st+'<br>';
  });
  html+='Supercarro: aparece às <b>17h05</b> na praça (agora '+sideClockText()+')';
  $('escSide').innerHTML=html;
}
var escTab='config',escCat='graficos',escSelIdx=0;
var ESC_TABS=['mapa','resumo','stats','config','jogo'];
var ESC_CATS=['controles','audio','camera','tela','graficos','avancados','experimentais','salvar'];
function escVisibleOptions(){
  var panel=document.querySelector('.escTabPanel[data-tabpanel="'+escTab+'"]');
  if(!panel)return[];
  return Array.prototype.filter.call(panel.querySelectorAll('.escBtn'),
    function(b){return b.offsetParent!==null;});
}
function selectEscOption(idx){
  var items=escVisibleOptions();if(!items.length)return;
  escSelIdx=((idx%items.length)+items.length)%items.length;
  Array.prototype.forEach.call(document.querySelectorAll('#escMenu .escBtn'),function(b){
    b.classList.toggle('sel',b===items[escSelIdx]);
  });
}
function selectEscTab(tab){
  escTab=tab;
  Array.prototype.forEach.call(document.querySelectorAll('.escTab'),function(b){
    b.classList.toggle('active',b.getAttribute('data-tab')===tab);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.escTabPanel'),function(pn){
    pn.classList.toggle('active',pn.getAttribute('data-tabpanel')===tab);
  });
  if(escOpen)refreshEsc();
  selectEscOption(0);
}
function selectEscCat(cat){
  escCat=cat;
  Array.prototype.forEach.call(document.querySelectorAll('.escCat'),function(b){
    b.classList.toggle('active',b.getAttribute('data-cat')===cat);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.escCatPanel'),function(pn){
    pn.classList.toggle('active',pn.getAttribute('data-catpanel')===cat);
  });
  selectEscOption(0);
}
function escKeyNav(e){
  if(e.code==='Escape'||e.code==='KeyP'){closeEsc(true);return;}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
    var i=ESC_TABS.indexOf(escTab);
    i=(i+(e.code==='ArrowRight'?1:-1)+ESC_TABS.length)%ESC_TABS.length;
    selectEscTab(ESC_TABS[i]);return;
  }
  if(e.code==='Tab'&&escTab==='config'){
    var c=ESC_CATS.indexOf(escCat);
    c=(c+(e.shiftKey?-1:1)+ESC_CATS.length)%ESC_CATS.length;
    selectEscCat(ESC_CATS[c]);return;
  }
  if(e.code==='ArrowDown'||e.code==='KeyS'){selectEscOption(escSelIdx+1);return;}
  if(e.code==='ArrowUp'||e.code==='KeyW'){selectEscOption(escSelIdx-1);return;}
  if(e.code==='Enter'||e.code==='NumpadEnter'){
    var items=escVisibleOptions(),it=items[escSelIdx];
    if(it)it.click();
  }
}
function openEsc(){
  if(!P.started||escOpen||PHOTO_MODE)return;
  if(typeof CUT!=='undefined'&&CUT.active)return;
  if(typeof SAD!=='undefined'&&SAD.active)return;
  escOpen=true;
  if(typeof silencePassBy==='function')silencePassBy();
  keys={};btnFlags={};joyVec.x=0;joyVec.y=0;
  if(document.pointerLockElement){suppressLockEsc=true;document.exitPointerLock();}
  $('escMenu').classList.add('on');
  selectEscCat('graficos');
  selectEscTab('config');
  refreshEsc();
  selectEscOption(0);
  updateSideButtons();
}
function closeEsc(relock){
  if(!escOpen)return;
  escOpen=false;
  $('escMenu').classList.remove('on');
  saveGame(true);
  if(relock!==false)lockMouse();
  updateSideButtons();
}
function lockMouse(){
  if(IS_TOUCH||!SETTINGS.mouseLock||!P.started||escOpen||garageOpen)return;
  if(typeof CUT!=='undefined'&&CUT.active)return;
  if(document.pointerLockElement===canvas)return;
  try{
    var r=canvas.requestPointerLock&&canvas.requestPointerLock();
    if(r&&r.catch)r.catch(function(){});
  }catch(e){}
}
document.addEventListener('pointerlockchange',function(){
  var was=mouseLocked;
  mouseLocked=document.pointerLockElement===canvas;
  if(was&&!mouseLocked){
    if(suppressLockEsc){suppressLockEsc=false;return;}
    /* ESC soltou a trava: abre o menu de pausa */
    if(P.started&&!escOpen&&!garageOpen&&!(typeof CUT!=='undefined'&&CUT.active))openEsc();
  }
});
canvas.addEventListener('mousedown',function(e){
  keys.MouseDown=true;
  if(e.button===2)keys.MouseRight=true;
  if(!P.started||IS_TOUCH||escOpen||garageOpen)return;
  if(typeof CUT!=='undefined'&&CUT.active)return;
  if(SETTINGS.mouseLock&&!mouseLocked){lockMouse();return;}
  if(e.button===0&&!P.inCar)sideShoot();
});
window.addEventListener('mouseup',function(e){
  keys.MouseDown=false;
  if(e.button===2)keys.MouseRight=false;
});
window.addEventListener('mousemove',function(e){
  if(!mouseLocked||escOpen)return;
  camYaw-=e.movementX*0.0026;
  camPitch=clamp(camPitch+e.movementY*0.0022,0.02,1.25);
});
$('btnPause').addEventListener('click',function(e){e.preventDefault();e.stopPropagation();openEsc();});
$('escResume').addEventListener('click',function(){closeEsc(true);});
Array.prototype.forEach.call(document.querySelectorAll('.escTab'),function(b){
  b.addEventListener('click',function(){selectEscTab(b.getAttribute('data-tab'));});
});
Array.prototype.forEach.call(document.querySelectorAll('.escCat'),function(b){
  b.addEventListener('click',function(){selectEscCat(b.getAttribute('data-cat'));});
});
Array.prototype.forEach.call(document.querySelectorAll('#escMenu .escBtn'),function(b){
  b.addEventListener('pointerenter',function(){
    var items=escVisibleOptions(),i=items.indexOf(b);
    if(i>=0&&i!==escSelIdx)selectEscOption(i);
  });
});
$('escBack').addEventListener('click',function(){closeEsc(true);});
$('escRadio').addEventListener('click',function(){
  radioOn=!radioOn;refreshEsc();
  toast(radioOn?'♪ NEON FM 98.1':'RÁDIO DESLIGADO','',1200);
});
$('escCam').addEventListener('click',function(){cycleCam();refreshEsc();});
$('escSwap').addEventListener('click',function(){swapCharacter();refreshEsc();});
$('escFull').addEventListener('click',function(){
  if(fsActive())exitFullscreen();else goFullscreenLandscape(true);
  setTimeout(refreshEsc,350);
});
function escSaveNow(){
  saveGame(true);refreshEsc();
  toast('💾 PROGRESSO SALVO','Guardado neste aparelho, sócio',2200);
}
$('escSave').addEventListener('click',escSaveNow);
$('escSaveGame').addEventListener('click',escSaveNow);
$('escVehOpt').addEventListener('click',function(){
  SETTINGS.allDetailed=!SETTINGS.allDetailed;saveSettings();applyVehOpt();refreshEsc();
  toast(SETTINGS.allDetailed?'🚗 TODOS DETALHADOS':'🚗 OTIMIZAÇÃO LIGADA',
    SETTINGS.allDetailed
      ?(PERF.weak||PERF.mid?'Interior em todo carro — no seu celular isso pesa, sócio':'Todo carro com interior igual ao seu: bancos, painel e volante')
      :'Veículos dos outros simples; só o seu (e o da Lúcia) detalhado',3000);
});
$('escBlur').addEventListener('click',function(){
  SETTINGS.blur=!SETTINGS.blur;saveSettings();applyQuality();refreshEsc();
  toast(SETTINGS.blur?'✨ BLUR LIGADO':'✨ BLUR DESLIGADO',
    SETTINGS.blur?'Brilho neon (bloom) de volta':'Sem bloom: imagem mais seca e leve',2400);
});
$('escGfx').addEventListener('click',function(){
  /* no celular o manual também respeita o teto do detector: nada de
     forçar ULTRA com sombra+bloom num aparelho que não aguenta */
  var order=PERF.mobile?['auto'].concat([0,1,2,3].filter(function(i){return i<=qMax;})):['auto',0,1,2,3,4,5];
  var i=order.indexOf(SETTINGS.gfx);
  SETTINGS.gfx=order[(i+1)%order.length];
  saveSettings();
  if(SETTINGS.gfx==='auto'){qIndex=HW.start;dynStep=0;}
  else qIndex=Math.min(SETTINGS.gfx,qMax);
  applyQuality();refreshEsc();
  toast('🎮 GRÁFICOS: '+(SETTINGS.gfx==='auto'?'AUTOMÁTICO':QUALITY[SETTINGS.gfx].name),
    SETTINGS.gfx==='auto'?'O detector + FPS voltam a mandar':'Nível fixo — o FPS não mexe mais',2600);
});
$('escHdr').addEventListener('click',function(){
  hdrEnabled=!hdrEnabled;
  try{window.localStorage.setItem('gtneon6-hdr',hdrEnabled?'1':'0');}catch(e){}
  refreshHdrBtn();refreshHwNote();refreshEsc();
});
$('escLod').addEventListener('click',function(){
  lodEnabled=!lodEnabled;
  try{window.localStorage.setItem('gtneon6-lod',lodEnabled?'1':'0');}catch(e){}
  lodTimer=0;updateLOD(0);refreshLodBtn();refreshEsc();
});
$('escAo').addEventListener('click',function(){
  SETTINGS.ao=SETTINGS.ao===false?true:false;saveSettings();applyQuality();refreshEsc();
  toast(SETTINGS.ao?'🌑 OCLUSÃO AMBIENTAL LIGADA':'🌑 OCLUSÃO AMBIENTAL DESLIGADA',
    SETTINGS.ao?(aoPass?'SSAO: canto, beco e marquise ganham sombra de verdade':'AO de contato nas bases — leve pro seu aparelho')
               :'Sem sombra de canto: imagem mais chapada e leve',2800);
});
Array.prototype.forEach.call(document.querySelectorAll('.escResBtn'),function(btn){
  btn.addEventListener('click',function(){
    var order=['auto',480,720,1080,1440];
    var i=order.indexOf(SETTINGS.resolution);
    SETTINGS.resolution=order[(i+1)%order.length];
    saveSettings();applyQuality();refreshEsc();
    toast('🖥️ RESOLUÇÃO: '+(SETTINGS.resolution==='auto'?'AUTOMÁTICA':SETTINGS.resolution+'p'),
      SETTINGS.resolution==='auto'?'O detector de hardware volta a mandar (celular fraco: leve pixelado)'
        :'Altura interna fixa em '+SETTINGS.resolution+'p'+(PERF.weak&&SETTINGS.resolution>720?' (no seu celular o teto é 720p pra não fritar)':''),2800);
  });
});
$('escMouse').addEventListener('click',function(){
  if(IS_TOUCH){toast('🖱️ TRAVA DE MOUSE','No celular a câmera gira arrastando o dedo',2200);return;}
  SETTINGS.mouseLock=!SETTINGS.mouseLock;saveSettings();refreshEsc();
  if(!SETTINGS.mouseLock&&document.pointerLockElement){suppressLockEsc=true;document.exitPointerLock();}
  toast(SETTINGS.mouseLock?'🖱️ TRAVA DE MOUSE LIGADA':'🖱️ TRAVA DE MOUSE DESLIGADA',
    SETTINGS.mouseLock?'Clique na tela e gire a câmera sem segurar':'Câmera volta a girar segurando e arrastando',2600);
});
$('escLuciaCar').addEventListener('click',function(){
  if(P.inCar===heroCar){toast('💗 CARRO DA LÚCIA','Você já tá nele, sócio',2000);return;}
  if(heroCar.wrecked){toast('💥 CARRO DA LÚCIA DESTRUÍDO','Ele explodiu, sócio — revisão na Oficina ou o seguro na mansão',3400);return;}
  /* tenta os lados/frente/trás: o reserva antigo também podia cair dentro
     de prédio/água e o carro ficava preso lá (beco estreito, píer) */
  var tx=null,tz=null;
  [Math.PI/2,-Math.PI/2,0,Math.PI,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4].forEach(function(off){
    if(tx!==null)return;
    var ang=P.heading+off;
    var cx=P.x+Math.sin(ang)*6.5,cz=P.z+Math.cos(ang)*6.5;
    if(!pointInCollider(cx,cz,1.6)&&!(isWater(cx,cz)&&groundHeight(cx,cz)<-0.15)){tx=cx;tz=cz;}
  });
  if(tx===null){toast('💗 CARRO DA LÚCIA','Sem espaço aqui do lado — sai pra rua e tenta de novo',3000);return;}
  heroCar.x=tx;heroCar.z=tz;heroCar.heading=P.heading;heroCar.speed=0;heroCar.mode='parked';
  heroCar.owner='player';heroCar.health=Math.max(heroCar.health,70);
  if(typeof repairCarVisual==='function'&&heroCar.health>=70)repairCarVisual(heroCar);
  setCarDetail(heroCar,true);
  heroCar.mesh.position.set(tx,groundHeight(tx,tz),tz);
  heroCar.mesh.rotation.set(0,P.heading,0);
  toast('💗 CARRO DA LÚCIA','Ela deixou do seu lado — aperta E pra pegar',3000);
  sfx('door');saveGame(true);
  closeEsc(true);
});
$('btnInteract').addEventListener('pointerdown',function(e){e.preventDefault();sideInteract();});
$('btnFire').addEventListener('pointerdown',function(e){e.preventDefault();btnFlags.fire=true;sideShoot();});
window.addEventListener('pointerup',function(){btnFlags.fire=false;});
window.addEventListener('pointercancel',function(){btnFlags.fire=false;});
if(SETTINGS.gfx!=='auto'&&!PHOTO_MODE){qIndex=Math.min(SETTINGS.gfx,qMax);applyQuality();}
