/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 25
   Rodada do diretor de 2026-12-25, LOTE 1 (itens 31–40):
     ITEM 31 — recarregar/trocar arma animado (carregador sai/
               entra, não atira durante, troca com animação)
     ITEM 32 — soco: esquiva com passo lateral + contra-ataque
     ITEM 33 — ragdoll com peso: membros articulados, assenta
               no chão sem atravessar, levanta conforme o dano
     ITEM 34 — ferimento progressivo em estágios (manca, sangue
               contido), cura coerente com a ambulância (26)
     ITEM 35 — roupa molha na chuva/água e seca com tempo/sol
     ITEM 36 — pegada molhada ao sair da água/chuva, seca sumindo
     ITEM 37 — rastro de pneu em derrapagem/frenagem/burnout
     ITEM 38 — suspensão por roda também nos carros vizinhos,
               mola individual com peso, roda sempre apoiada
     ITEM 39 — peça solta e cai com física (para-choque, porta,
               capô, retrovisor); oficina restaura
     ITEM 40 — farol/lanterna quebram por lado, pisca falhando;
               oficina restaura
   Carregado pelo index.html depois do 24 (escopo global).
   Só muda o que o diretor pediu. Sons: só amostras REAIS já
   existentes (door/crash/skid/ocean em fatias) — nenhum som
   sintetizado novo. Arma em 1ª pessoa dentro do carro NÃO foi
   decidida aqui (ele ainda não escolheu): recarga/troca valem
   a pé, igual ao tiro atual.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function bcMagSize(weapon){
  return{pistola:12,fuzil:30,doze:6}[weapon]||0;
}
function bcReloadTime(weapon){
  return{pistola:1.15,fuzil:1.7,doze:2.3}[weapon]||1.2;
}
/* estágio do ferimento pela fração de vida: 0 são, 1 leve,
   2 moderado (manca), 3 grave (sangue contido, bem lento) */
function bcWoundStage(frac){
  if(frac>=0.75)return 0;
  if(frac>=0.45)return 1;
  if(frac>=0.20)return 2;
  return 3;
}
function bcWoundSpeedF(stage){return[1,0.92,0.72,0.5][stage]||1;}
/* roupa: molha na chuva/água, seca no sol; devolve o novo nível */
function bcWetStep(wet,rain,swimming,daylight,dt){
  var rate=0;
  if(swimming)rate+=1.6;
  else if(rain>0.05)rate+=rain*0.16;
  if(rate===0)rate=-(0.012+daylight*0.03); /* seca: sol ajuda */
  return clamp(wet+rate*dt,0,1);
}
/* intensidade do rastro: derrapagem/frenagem/burnout no asfalto */
function bcSkidIntensity(speed,handbrake,braking,burnout,surface){
  if(surface!=='asphalt'&&surface!=='sidewalk'&&surface!=='pier')return 0;
  var v=Math.abs(speed);
  if(burnout)return 1;
  if(handbrake&&v>6)return clamp(v/22,0.35,1);
  if(braking&&v>13)return clamp((v-13)/18,0.25,0.85);
  return 0;
}
/* mola de uma roda: persegue o alvo com peso (velocidade própria) */
function bcSuspSpring(pos,vel,target,dt){
  var k=95,c=11;
  vel+=((target-pos)*k-vel*c)*dt;
  pos+=vel*dt;
  return{pos:pos,vel:vel};
}
/* peça que solta conforme o lado e a força da pancada */
function bcPartFor(side,amount,hint){
  if(hint==='punch'||hint==='bullet')return null;
  if(amount<16)return null;
  if(side==='front')return amount>=30?'capo':'para-choque-dianteiro';
  if(side==='rear')return'para-choque-traseiro';
  if(side==='left'||side==='right')return amount>=26?'porta':'retrovisor';
  return null;
}
/* farol: pancada média pisca falhando, forte quebra de vez */
function bcLightHit(amount,hint){
  if(hint==='bullet')return'broken';
  if(hint==='punch')return null;
  if(amount>=18)return'broken';
  if(amount>=10)return'flicker';
  return null;
}
/* chance de esquiva do NPC pelo temperamento */
function bcDodgeChance(personality,isCop){
  if(isCop)return 0.55;
  return{brave:0.45,flee:0.25,caller:0.18}[personality]||0.25;
}

var BC={mag:{pistola:12,fuzil:30,doze:6},reloading:0,reloadWeapon:null,
  swap:0,gun:null,magMesh:null,gunKind:null,parts:[],marks:[],markIdx:0,
  wetPrints:[],wpIdx:0,counters:[],built:false,markAcc:0,wpAcc:0,
  playerWet:0,partnerWet:0,hudEl:null,vigEl:null,lastStage:0};

function bcNear(x,z,maxD){return dist2d(x,z,P.x,P.z)<(maxD||60);}
function bcScale(){
  if(typeof ecScale==='function')return ecScale();
  return PERF.weak?0.45:(PERF.mobile?0.65:1);
}

/* ============================================================
   ITEM 31 — RECARREGAR / TROCAR ARMA ANIMADO
   Carregador por arma (pistola 12, fuzil 30, 12 = 6 cartuchos).
   WEAPONS.ammo continua sendo a munição total/reserva do save;
   o carregador é a parte pronta pra atirar. Recarga: arma
   abaixa e inclina, carregador velho cai, novo sobe, ferrolho
   fecha — com fatias reais de door/crash. Durante recarga e
   troca NÃO atira. R a pé recarrega (no carro R segue rádio).
   ============================================================ */
function bcBuildGun(){
  if(BC.gun)return;
  var g=new THREE.Group();
  var dark=new THREE.MeshStandardMaterial({color:0x1a1c22,roughness:.45,metalness:.6});
  var grip=new THREE.MeshStandardMaterial({color:0x2e2118,roughness:.8});
  var body=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.14,0.52),dark);
  body.position.z=0.1;g.add(body);
  var barrel=new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.028,0.34,10),dark);
  barrel.rotation.x=Math.PI/2;barrel.position.set(0,0.045,0.48);g.add(barrel);
  var handle=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.24,0.11),grip);
  handle.position.set(0,-0.15,-0.08);handle.rotation.x=0.32;g.add(handle);
  var mag=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.26,0.1),dark);
  mag.position.set(0,-0.2,0.14);mag.rotation.x=0.18;g.add(mag);
  BC.magMesh=mag;
  var sight=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.07,0.05),dark);
  sight.position.set(0,0.12,0.3);g.add(sight);
  g.visible=false;g.traverse(function(o){o.castShadow=true;});
  scene.add(g);BC.gun=g;
}
function bcGunScale(kind){
  return kind==='fuzil'?1.35:(kind==='doze'?1.25:0.8);
}
function bcStartReload(){
  var kind=SIDE.weapon;
  if(!kind||!bcMagSize(kind)||BC.reloading>0||P.inCar||P.dead)return false;
  if(BC.mag[kind]>=bcMagSize(kind))return false;
  if(WEAPONS[kind].ammo<=BC.mag[kind]){
    toast('SEM RESERVA','Munição no posto ou na oficina, sócio',2000);
    return false;
  }
  BC.reloading=bcReloadTime(kind);BC.reloadWeapon=kind;BC.reloadPhase=0;
  playSample('crash',0.22,false,0,0,1.9,0.1); /* carregador soltando */
  return true;
}
function bcFinishReload(){
  var kind=BC.reloadWeapon;
  if(kind&&WEAPONS[kind])
    BC.mag[kind]=Math.min(bcMagSize(kind),WEAPONS[kind].ammo);
  BC.reloading=0;BC.reloadWeapon=null;
  playSample('door',0.3,false,0,0,1.6,0.16); /* ferrolho fechando */
  bcUpdateMagHud();
}
function bcUpdateMagHud(){
  if(!BC.hudEl){
    BC.hudEl=document.createElement('div');
    BC.hudEl.style.cssText='position:fixed;left:14px;bottom:118px;z-index:40;'+
      'font:900 15px "Arial Narrow",Arial;color:#fff;background:rgba(10,2,28,.55);'+
      'padding:4px 10px;border-radius:8px;pointer-events:none;display:none;'+
      'text-shadow:0 1px 3px #000;letter-spacing:.06em';
    document.body.appendChild(BC.hudEl);
  }
  var kind=SIDE.weapon;
  if(!kind||!bcMagSize(kind)||!P.started||P.inCar||P.dead){
    BC.hudEl.style.display='none';return;
  }
  BC.hudEl.style.display='block';
  BC.hudEl.textContent=BC.reloading>0?'RECARREGANDO…':
    (BC.mag[kind]+' / '+Math.max(0,WEAPONS[kind].ammo-BC.mag[kind]));
  BC.hudEl.style.color=BC.mag[kind]<=3?'#ff8a7a':'#fff';
}
function bcUpdateGun(dt,time){
  bcBuildGun();
  var kind=SIDE.weapon;
  var show=!!kind&&bcMagSize(kind)>0&&P.started&&!P.dead&&!P.inCar;
  BC.gun.visible=!!show;
  if(BC.swap>0)BC.swap=Math.max(0,BC.swap-dt);
  if(BC.reloading>0){
    BC.reloading-=dt;
    var total=bcReloadTime(BC.reloadWeapon||kind);
    var ph=1-BC.reloading/total; /* 0..1 da recarga */
    if(BC.reloadPhase===0&&ph>0.45){BC.reloadPhase=1;
      playSample('crash',0.2,false,0,0,1.7,0.09);} /* novo encaixando */
    if(BC.reloading<=0)bcFinishReload();
  }
  if(!show){bcUpdateMagHud();return;}
  var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
  var rx=Math.cos(P.heading),rz=-Math.sin(P.heading);
  var dip=0,tilt=0;
  if(BC.reloading>0){
    var p=1-BC.reloading/bcReloadTime(BC.reloadWeapon||kind);
    dip=Math.sin(Math.min(1,p)*Math.PI)*0.34;      /* arma abaixa */
    tilt=Math.sin(Math.min(1,p)*Math.PI)*0.85;     /* inclina pro lado */
    /* carregador: cai na 1ª metade, novo sobe na 2ª */
    var mp=p<0.45?(p/0.45):(1-(p-0.45)/0.55);
    BC.magMesh.position.y=-0.2-mp*0.34;
    BC.magMesh.visible=mp<0.92;
  }else{
    BC.magMesh.position.y=-0.2;BC.magMesh.visible=true;
  }
  if(BC.swap>0)dip+=Math.sin((1-BC.swap/0.38)*Math.PI)*0.42; /* troca: abaixa e sobe */
  var aim=(typeof AIM!=='undefined'&&AIM.active)?1:0;
  var bobY=Math.sin(time*2.1)*0.012+Math.sin(P.speed*2.4)*0.008*clamp(P.speed/4,0,1);
  BC.gun.position.set(
    P.x+fx*(0.52+aim*0.14)+rx*0.24,
    P.y+1.32+bobY-dip,
    P.z+fz*(0.52+aim*0.14)+rz*0.24);
  BC.gun.rotation.set(-dip*0.7,P.heading,tilt);
  var s=bcGunScale(kind);
  BC.gun.scale.set(s,s,s);
  /* braços acompanham: os dois na arma (depois do animatePerson) */
  var u=P.mesh.userData;
  if(u.armR){u.armR.rotation.x=-1.25+dip*0.8;u.armR.rotation.z=-0.12;}
  if(u.armL){u.armL.rotation.x=-1.12+dip*1.1;u.armL.rotation.z=0.34;}
  if(u.foreR)u.foreR.rotation.x=-0.25;
  if(u.foreL)u.foreL.rotation.x=-0.55-dip*0.7;
  bcUpdateMagHud();
}
/* ganchos do item 31 */
var _bcOrigSideShoot=sideShoot;
sideShoot=function(){
  var kind=SIDE.weapon;
  if(kind&&bcMagSize(kind)&&!P.inCar){
    if(BC.reloading>0||BC.swap>0){
      playSample('crash',0.14,false,0,0,2.1,0.06); /* clique: não atira */
      return;
    }
    if(BC.mag[kind]<=0){bcStartReload();return;}
    BC.mag[kind]--;
    _bcOrigSideShoot();
    if(BC.mag[kind]===0&&WEAPONS[kind].ammo>0)
      setTimeout(function(){if(SIDE.weapon===kind)bcStartReload();},260);
    bcUpdateMagHud();
    return;
  }
  _bcOrigSideShoot();
};
var _bcOrigSetWeapon=setWeapon;
setWeapon=function(kind,announce){
  var before=SIDE.weapon;
  _bcOrigSetWeapon(kind,announce);
  if(SIDE.weapon!==before){
    BC.swap=0.38; /* animação curta de troca */
    if(BC.reloading>0){BC.reloading=0;BC.reloadWeapon=null;} /* troca cancela recarga */
    if(SIDE.weapon&&bcMagSize(SIDE.weapon))
      playSample('door',0.2,false,0,0,1.8,0.12);
  }
  bcUpdateMagHud();
};

/* ============================================================
   ITEM 32 — ESQUIVA E CONTRA-ATAQUE NO SOCO
   NPC alerta desvia com passo lateral (o soco passa no ar) e
   quem é valentão/policial contra-ataca. Jogador em movimento
   lateral rápido também esquiva do contra. Sócio intocado:
   as falas exatas do diretor continuam valendo.
   ============================================================ */
function bcPedInFront(){
  var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
  var best=null,bd=2.9;
  peds.forEach(function(ped){
    if(ped.densityOff||ped.state==='down')return;
    var dx=ped.mesh.position.x-P.x,dz=ped.mesh.position.z-P.z;
    var d=Math.sqrt(dx*dx+dz*dz);
    if(d<bd&&(d<0.9||(dx*fx+dz*fz)/Math.max(0.01,d)>0.18)){bd=d;best=ped;}
  });
  return best;
}
var _bcOrigResolvePunch=resolvePunch;
resolvePunch=function(){
  /* sócio na frente: cena do diretor, sem esquiva */
  var partnerD=dist2d(P.x,P.z,P.partner.position.x,P.partner.position.z);
  var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
  var partnerFront=partnerD<2.8&&
    ((P.partner.position.x-P.x)*fx+(P.partner.position.z-P.z)*fz)>0.3;
  if(!partnerFront&&P.started&&!P.dead&&!P.inCar){
    var ped=bcPedInFront();
    /* correção 26/12: guarda-chuva, celular e dupla conversando
       NÃO esquivam — o diretor reprovou soco que não pegava neles */
    var semEsquiva=ped&&(ped.state==='urban'||ped.urbanChat||
      ped.urbanUmbrella||(ped.urbanPhone&&ped.urbanPhone.looking));
    if(ped&&!semEsquiva&&(ped._dodgeCd||0)<=elapsed&&ped.state!=='cower'&&ped.state!=='call'){
      var alert=ped.state==='fight'||ped.isCop||ped.personality==='brave';
      var chance=bcDodgeChance(ped.personality,ped.isCop)*(alert?1:0.45);
      if(Math.random()<chance){
        ped._dodgeCd=elapsed+2.6;
        var side=Math.random()<0.5?-1:1;
        ped._dodge={t:0.34,side:side,
          x:ped.mesh.position.x,z:ped.mesh.position.z};
        if(typeof playWhoosh==='function')
          playWhoosh(0.16,0.14,700,1800,side*0.3,0);
        toast('💨 ESQUIVOU!','O soco passou no ar, sócio',1300);
        /* contra-ataque de quem sabe brigar */
        if((ped.personality==='brave'||ped.isCop)&&ped.hp>18)
          BC.counters.push({ped:ped,t:0.42});
        else if(ped.state!=='fight')pedReact(ped,P.x,P.z,'hit');
        return; /* soco não acertou ninguém */
      }
    }
  }
  _bcOrigResolvePunch();
};
function bcUpdateDodge(dt){
  peds.forEach(function(ped){
    if(!ped._dodge)return;
    var d=ped._dodge;d.t-=dt;
    var k=clamp(1-d.t/0.34,0,1);
    var ease=Math.sin(k*Math.PI*0.5);
    var rx=Math.cos(P.heading)*d.side,rz=-Math.sin(P.heading)*d.side;
    var tmp={x:d.x+rx*1.15*ease,z:d.z+rz*1.15*ease};
    collideCircle(tmp,0.5);
    ped.mesh.position.x=tmp.x;ped.mesh.position.z=tmp.z;
    ped.mesh.rotation.z=d.side*0.34*Math.sin(k*Math.PI); /* inclina no desvio */
    if(d.t<=0){ped._dodge=null;ped.mesh.rotation.z=0;}
  });
  for(var i=BC.counters.length-1;i>=0;i--){
    var c=BC.counters[i];c.t-=dt;
    if(c.t>0)continue;
    BC.counters.splice(i,1);
    var ped=c.ped;
    if(ped.state==='down'||P.dead||P.inCar)continue;
    var d=dist2d(P.x,P.z,ped.mesh.position.x,ped.mesh.position.z);
    ped.heading=Math.atan2(P.x-ped.mesh.position.x,P.z-ped.mesh.position.z);
    ped.mesh.rotation.y=ped.heading;
    startPunch(ped.mesh,Math.random()<0.5?-1:1);
    if(d>2.3)continue; /* contra no ar */
    /* jogador se mexendo rápido de lado esquiva do contra */
    if(P.speed>3.4&&Math.random()<0.55){
      if(typeof playWhoosh==='function')playWhoosh(0.18,0.14,800,2000,0.3,0);
      toast('💨 VOCÊ ESQUIVOU!','O contra passou raspando',1400);
      continue;
    }
    playSample('crash',0.4,false,0,0,1.45,0.16);
    P.shake=Math.max(P.shake,0.5);
    var push=0.65;
    P.x+=Math.sin(ped.heading)*push;P.z+=Math.cos(ped.heading)*push;
    collideCircle(P,0.55);
    damage(ped.isCop?8:6);
    toast('👊 CONTRA-ATAQUE!','Ele desviou e devolveu, sócio',1600);
    if(ped.state!=='fight'&&!ped.isCop){ped.state='fight';ped.timer=9;ped.punchCd=0.8;}
  }
}

/* ============================================================
   ITEM 33 — RAGDOLL COM PESO
   Corpo cai com gravidade de verdade, membros articulados
   debatendo e relaxando, quica conforme a força, assenta no
   chão sem atravessar e levanta (ou fica) conforme o dano.
   Só perto do jogador; mobile simplificado.
   ============================================================ */
var _bcOrigPedKnock=pedKnock;
pedKnock=function(ped,fromX,fromZ,power){
  _bcOrigPedKnock(ped,fromX,fromZ,power);
  ped._rag={power:power,spin:rand(-2.4,2.4),phase:rand(0,6.28),
    settled:false,bounces:0};
  ped.vy=Math.max(ped.vy||0,power*0.42); /* sai do chão com peso */
  if(typeof startHitReaction==='function')
    startHitReaction(ped.mesh,power,Math.random()<0.5?-1:1);
  if(ped.hp<=0)ped.timer=Math.max(ped.timer,9); /* caído de vez fica */
};
function bcRagdollPose(mesh,rag,t,downK){
  var u=mesh.userData;if(!u.armL)return;
  /* impacto: tronco/cabeca recuam e guarda sobe antes de debater */
  var recoil=Math.sin(Math.min(1,t/0.22)*Math.PI)*clamp(rag.power/6,0.3,1.1);
  if(u.torso)u.torso.rotation.x=-0.38*recoil;
  if(u.head)u.head.rotation.y=0.4*recoil;
  var flail=clamp(rag.power/6,0.3,1.15)*Math.max(0,1-t*0.55);
  var ph=rag.phase+t*9;
  u.armL.rotation.x=Math.sin(ph)*1.5*flail-0.4*downK;
  u.armR.rotation.x=Math.cos(ph*1.13)*1.5*flail-0.25*downK;
  u.armL.rotation.z=0.55*downK+Math.sin(ph*0.7)*0.4*flail;
  u.armR.rotation.z=-0.55*downK-Math.cos(ph*0.8)*0.4*flail;
  if(u.foreL)u.foreL.rotation.x=-0.4-Math.abs(Math.sin(ph))*0.9*flail;
  if(u.foreR)u.foreR.rotation.x=-0.4-Math.abs(Math.cos(ph))*0.9*flail;
  u.legL.rotation.x=Math.sin(ph*0.9+1)*0.85*flail+0.12*downK;
  u.legR.rotation.x=Math.cos(ph*1.02)*0.85*flail-0.08*downK;
  if(u.shinL)u.shinL.rotation.x=0.25+Math.abs(Math.cos(ph))*0.8*flail;
  if(u.shinR)u.shinR.rotation.x=0.25+Math.abs(Math.sin(ph))*0.8*flail;
  if(u.torso)u.torso.rotation.z=Math.sin(ph*0.6)*0.22*flail;
  if(u.head)u.head.rotation.x=0.3*downK+Math.sin(ph*1.3)*0.18*flail;
}
function bcUpdateRagdoll(dt,time){
  var maxD=PERF.weak?32:(PERF.mobile?48:75);
  peds.forEach(function(ped){
    if(ped.state!=='down')return;
    var m=ped.mesh;
    if(!bcNear(m.position.x,m.position.z,maxD))return;
    if(!ped._rag)ped._rag={power:4,spin:rand(-1.5,1.5),phase:rand(0,6),settled:false,bounces:0};
    var rag=ped._rag;
    rag.t=(rag.t||0)+dt;
    var gy=groundHeight(m.position.x,m.position.z);
    /* peso: gravidade forte, quique curto que morre rápido */
    if(m.position.y>gy+0.14){
      ped.vy=(ped.vy||0)-21*dt;
      m.position.y=Math.max(gy+0.12,m.position.y+ped.vy*dt);
      m.rotation.y+=rag.spin*dt*clamp(rag.power/5,0.3,1);
      if(m.position.y<=gy+0.13&&ped.vy<-1.6){
        ped.vy*=-0.28;rag.bounces++;
        playSample('crash',clamp(0.1+rag.power*0.02,0.1,0.3),false,0,0,0.9,0.14);
        spawnPuff(m.position.x,gy+0.25,m.position.z,
          {color:0xcbbfa8,size:0.55,vy:0.7,life:0.5,opacity:0.55,grow:1.8,drag:0.6});
      }
    }else{
      m.position.y=gy+0.12; /* assentado, nunca atravessa o chão */
      if(!rag.settled&&rag.t>0.5)rag.settled=true;
    }
    /* levantar: nos últimos 0,7s o corpo se ergue com esforço */
    var getUp=(ped.hp>0&&ped.timer<0.7)?clamp(1-ped.timer/0.7,0,1):0;
    var downK=clamp(rag.t*2.2,0,1)*(1-getUp);
    m.rotation.x=lerp(m.rotation.x,(-Math.PI/2+0.12)*downK,1-Math.pow(0.001,dt));
    bcRagdollPose(m,rag,rag.t,downK);
    if(getUp>0&&m.userData.hips)
      m.userData.hips.position.y=lerp(0.55,0.98,getUp);
  });
  /* atores de missão mortos: membros espalhados, sem pose de boneco */
  if(typeof SIDE!=='undefined')SIDE.actors.forEach(function(a){
    if(!a.dead||!bcNear(a.x,a.z,maxD))return;
    if(!a._rag)a._rag={power:5,phase:rand(0,6),t:0};
    a._rag.t+=dt;
    bcRagdollPose(a.mesh,a._rag,a._rag.t,clamp(a.fall||1,0,1));
    var gy=groundHeight(a.x,a.z);
    if(a.mesh.position.y<gy+0.1)a.mesh.position.y=gy+0.1;
  });
}

/* ============================================================
   ITEM 34 — FERIMENTO PROGRESSIVO
   Estágios visíveis: leve (postura), moderado (manca, segura
   o lado), grave (sangue contido no chão, bem lento). Cura
   volta estágio a estágio — ambulância do item 26 e vida
   cheia limpam. Sem gore exagerado.
   ============================================================ */
var _bcWoundTex=null;
function bcWoundDisc(){
  if(!_bcWoundTex){
    _bcWoundTex=canvasTex(128,128,function(g){
      g.clearRect(0,0,128,128);
      var grad=g.createRadialGradient(64,64,3,64,64,60);
      grad.addColorStop(0,'rgba(96,10,14,0.85)');
      grad.addColorStop(0.55,'rgba(80,8,12,0.5)');
      grad.addColorStop(1,'rgba(70,6,10,0)');
      g.fillStyle=grad;g.fillRect(0,0,128,128);
    });
  }
  var m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),
    new THREE.MeshBasicMaterial({map:_bcWoundTex,transparent:true,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  m.rotation.x=-Math.PI/2;m.renderOrder=2;m.visible=false;
  scene.add(m);return m;
}
function bcApplyWoundPose(mesh,stage,time,speed){
  if(stage<2)return;
  var u=mesh.userData;if(!u.legL)return;
  /* mancar: perna machucada arrasta, tronco pende pro lado bom */
  var limp=stage===3?0.62:0.42;
  u.legL.rotation.x*=1-limp;
  if(u.shinL)u.shinL.rotation.x*=1-limp*0.7;
  if(u.torso)u.torso.rotation.z+=(stage===3?0.17:0.11);
  if(u.hips)u.hips.position.y-=0.045*(stage-1)+
    Math.abs(Math.sin(time*3.1))*0.03*clamp(speed/3,0,1);
  /* mão segurando o ferimento quando parado/devagar */
  if(speed<1.6&&u.armL){u.armL.rotation.x=-0.55;u.armL.rotation.z=0.5;
    if(u.foreL)u.foreL.rotation.x=-1.5;}
}
function bcUpdateWounds(dt,time){
  var maxD=PERF.weak?34:(PERF.mobile?50:80);
  peds.forEach(function(ped){
    if(ped.densityOff)return;
    var m=ped.mesh;
    if(!bcNear(m.position.x,m.position.z,maxD)){
      if(ped._woundDisc)ped._woundDisc.visible=false;
      return;
    }
    var frac=clamp((ped.hp===undefined?60:ped.hp)/(ped.isCop?100:60),0,1);
    var stage=bcWoundStage(frac);
    ped._woundStage=stage;
    if(stage>=2&&ped.state!=='down'){
      if(ped._baseSpeed===undefined)ped._baseSpeed=ped.speed;
      ped.speed=ped._baseSpeed*bcWoundSpeedF(stage);
      bcApplyWoundPose(m,stage,time,ped.speed);
    }else if(ped._baseSpeed!==undefined&&stage<2){
      ped.speed=ped._baseSpeed; /* curou: volta ao normal */
    }
    if(stage>=3||ped.state==='down'&&frac<0.2){
      if(!ped._woundDisc)ped._woundDisc=bcWoundDisc();
      var gy=groundHeight(m.position.x,m.position.z);
      ped._woundDisc.visible=true;
      ped._woundDisc.position.set(m.position.x,gy+0.05,m.position.z);
      var s=ped.state==='down'?1.5:0.85;
      ped._woundDisc.scale.set(s,s,1);
    }else if(ped._woundDisc)ped._woundDisc.visible=false;
  });
  /* jogador: estágio, vinheta contida e mancar visual */
  var pStage=P.dead?0:bcWoundStage(clamp(P.health/100,0,1));
  if(pStage>BC.lastStage&&pStage>=2)
    toast(pStage===3?'🩸 FERIMENTO GRAVE':'🩹 FERIMENTO',
      'Chama a ambulância ou acha um kit, sócio',2600);
  BC.lastStage=pStage;
  if(!BC.vigEl){
    BC.vigEl=document.createElement('div');
    BC.vigEl.style.cssText='position:fixed;inset:0;z-index:35;pointer-events:none;'+
      'background:radial-gradient(ellipse at center,transparent 55%,rgba(120,8,14,.55) 100%);'+
      'opacity:0;transition:opacity .6s';
    document.body.appendChild(BC.vigEl);
  }
  BC.vigEl.style.opacity=pStage===3?0.85:(pStage===2?0.45:0);
  if(pStage>=2&&!P.inCar&&!P.dead)
    bcApplyWoundPose(P.mesh,pStage,time,P.speed);
}

/* ============================================================
   ITEM 35 — ROUPA MOLHA / SECA
   Chuva e água escurecem e pesam a roupa (material clonado
   por pessoa, modelo intacto); sol e tempo secam de volta.
   Gotas escorrendo quando tá encharcado.
   ============================================================ */
function bcWetMats(mesh){
  if(mesh.userData._wetMats)return mesh.userData._wetMats;
  var list=[];
  mesh.traverse(function(o){
    if(o.isMesh&&o.material&&o.material.color&&!o.userData.noDeform){
      o.material=o.material.clone();
      list.push({mat:o.material,base:o.material.color.clone(),
        rough:o.material.roughness===undefined?0.8:o.material.roughness});
    }
  });
  mesh.userData._wetMats=list;
  return list;
}
function bcApplyWet(mesh,wet){
  if(wet<0.02&&!mesh.userData._wetApplied)return;
  var list=bcWetMats(mesh);
  var dark=1-wet*0.42;
  list.forEach(function(e){
    e.mat.color.copy(e.base).multiplyScalar(dark);
    if(e.mat.roughness!==undefined)
      e.mat.roughness=lerp(e.rough,0.32,wet*0.7); /* tecido molhado brilha */
  });
  mesh.userData._wetApplied=wet>=0.02;
}
function bcRainAmount(){
  if(typeof WEATHER==='undefined')return 0;
  return clamp(WEATHER.rainTarget||0,0,1);
}
function bcDaylight(){
  if(typeof DAY==='undefined')return 0.7;
  return clamp(1-(DAY.night||0),0,1);
}
function bcUpdateWetClothes(dt,time){
  var rain=bcRainAmount(),day=bcDaylight();
  var swimming=!P.inCar&&isWater(P.x,P.z)&&groundHeight(P.x,P.z)<0;
  BC.playerWet=bcWetStep(BC.playerWet,rain,swimming,day,dt);
  bcApplyWet(P.mesh,BC.playerWet);
  var px=P.partner.position.x,pz=P.partner.position.z;
  var pSwim=isWater(px,pz)&&groundHeight(px,pz)<0;
  BC.partnerWet=bcWetStep(BC.partnerWet,rain,pSwim,day,dt);
  bcApplyWet(P.partner,BC.partnerWet);
  /* peso visual: roupa encharcada puxa os ombros pra baixo */
  if(BC.playerWet>0.5&&P.mesh.userData.torso)
    P.mesh.userData.torso.rotation.x+=BC.playerWet*0.05;
  /* gotas escorrendo */
  if(BC.playerWet>0.65&&!swimming&&Math.random()<dt*7*bcScale())
    spawnPuff(P.x+rand(-0.3,0.3),P.y+rand(0.5,1.3),P.z+rand(-0.3,0.3),
      {color:0x9fd4ff,size:0.13,vy:-1.6,life:0.45,opacity:0.8,grow:0.7,drag:0.2});
  /* pedestres perto também molham/secam */
  if(rain>0.05||time%1<dt){
    peds.forEach(function(ped){
      if(ped.densityOff)return;
      var m=ped.mesh;
      if(!bcNear(m.position.x,m.position.z,42))return;
      ped._wet=bcWetStep(ped._wet||0,rain,false,day,dt*(rain>0.05?1:6));
      bcApplyWet(m,ped._wet);
    });
  }
}

/* ============================================================
   ITEM 36 — PEGADA MOLHADA
   Saiu da água ou tá encharcado de chuva: pegada escura e
   brilhante no piso seco, secando até sumir. Só em superfície
   dura (asfalto/calçada/píer) — nunca flutuando na grama.
   ============================================================ */
function bcBuildWetPrints(){
  if(BC.wetPrints.length)return;
  var n=PERF.weak?36:(PERF.mobile?56:90);
  var tex=canvasTex(64,128,function(g){
    g.clearRect(0,0,64,128);
    g.fillStyle='rgba(16,26,40,0.9)';
    g.beginPath();g.ellipse(32,40,16,30,0,0,6.29);g.fill();
    g.beginPath();g.ellipse(32,100,13,16,0,0,6.29);g.fill();
  });
  for(var i=0;i<n;i++){
    var m=new THREE.Mesh(new THREE.PlaneGeometry(0.3,0.56),
      new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:0,
        depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.rotation.x=-Math.PI/2;m.renderOrder=2;m.visible=false;
    scene.add(m);
    BC.wetPrints.push({mesh:m,life:0,max:1});
  }
}
function bcLeaveWetPrint(x,z,heading,side,wet){
  var surf=surfaceAt(x,z);
  if(surf!=='asphalt'&&surf!=='sidewalk'&&surf!=='pier')return;
  bcBuildWetPrints();
  var p=BC.wetPrints[BC.wpIdx];BC.wpIdx=(BC.wpIdx+1)%BC.wetPrints.length;
  var lx=Math.cos(heading)*0.17*side,lz=-Math.sin(heading)*0.17*side;
  p.mesh.position.set(x+lx,groundHeight(x+lx,z+lz)+0.04,z+lz);
  p.mesh.rotation.z=-heading+(side>0?0.05:-0.05);
  p.max=5+wet*7;p.life=p.max;p.wet=wet;
  p.mesh.visible=true;
}
function bcUpdateWetPrints(dt){
  /* jogador e sócio deixam pegada enquanto a roupa tá molhada */
  if(!P.inCar&&!P.dead&&P.speed>0.9&&P.jumpY<=0.01&&BC.playerWet>0.22){
    BC.wpAcc+=P.speed*dt;
    if(BC.wpAcc>0.74){BC.wpAcc=0;BC.wpSide=(BC.wpSide||1)*-1;
      bcLeaveWetPrint(P.x,P.z,P.heading,BC.wpSide,BC.playerWet);}
  }
  var px=P.partner.position.x,pz=P.partner.position.z;
  if(BC.partnerWet>0.22&&(partnerState.speed||0)>0.9){
    BC.wpAcc2=(BC.wpAcc2||0)+(partnerState.speed||0)*dt;
    if(BC.wpAcc2>0.74){BC.wpAcc2=0;BC.wpSide2=(BC.wpSide2||1)*-1;
      bcLeaveWetPrint(px,pz,partnerState.heading||0,BC.wpSide2,BC.partnerWet);}
  }
  BC.wetPrints.forEach(function(p){
    if(p.life<=0)return;
    p.life-=dt;
    var k=clamp(p.life/p.max,0,1);
    p.mesh.material.opacity=0.62*k*(p.wet||0.6); /* seca sumindo */
    if(p.life<=0)p.mesh.visible=false;
  });
}

/* ============================================================
   ITEM 37 — RASTRO DE PNEU / BURNOUT
   Marca escura no asfalto em derrapagem, frenagem forte e
   burnout (freio de mão + acelerador parado, com fumaça).
   Some com o tempo. Mobile: menos marcas, mesma leitura.
   ============================================================ */
function bcBuildMarks(){
  if(BC.marks.length)return;
  var n=PERF.weak?70:(PERF.mobile?110:180);
  for(var i=0;i<n;i++){
    var m=new THREE.Mesh(new THREE.PlaneGeometry(0.34,1.5),
      new THREE.MeshBasicMaterial({color:0x0c0c10,transparent:true,opacity:0,
        depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.rotation.x=-Math.PI/2;m.renderOrder=2;m.visible=false;
    scene.add(m);
    BC.marks.push({mesh:m,life:0,max:1});
  }
}
function bcLeaveMark(x,z,heading,intensity){
  bcBuildMarks();
  var mk=BC.marks[BC.markIdx];BC.markIdx=(BC.markIdx+1)%BC.marks.length;
  mk.mesh.position.set(x,groundHeight(x,z)+0.035,z);
  mk.mesh.rotation.z=-heading;
  mk.max=16+intensity*14;mk.life=mk.max;mk.intensity=intensity;
  mk.mesh.visible=true;
}
function bcUpdateTireMarks(dt,time){
  var car=P.inCar;
  if(car&&P.started&&!P.dead&&car.type!=='moto'){
    var surf=surfaceAt(car.x,car.z);
    var handbrake=keys.Space||btnFlags.jump;
    var inp=(typeof inputVector==='function')?inputVector():{x:0,y:0};
    var throttle=-inp.y;
    var burnout=handbrake&&throttle>0.55&&Math.abs(car.speed)<3.5;
    var braking=throttle<-0.4&&car.speed>13;
    var inten=bcSkidIntensity(car.speed,handbrake,braking,burnout,surf);
    if(burnout){
      car.speed*=Math.pow(0.12,dt); /* segura o carro queimando pneu */
      if(Math.random()<dt*26*bcScale()){
        var bx=car.x-Math.sin(car.heading)*car.dims.len*0.36;
        var bz=car.z-Math.cos(car.heading)*car.dims.len*0.36;
        spawnPuff(bx+rand(-0.7,0.7),groundHeight(bx,bz)+0.4,bz+rand(-0.7,0.7),
          {color:0xe8e8ee,size:rand(0.7,1.3),vy:rand(1.2,2.2),life:rand(0.9,1.6),
           opacity:0.55,grow:2.4,drag:0.5});
      }
      if(!car._burnoutToast||elapsed-car._burnoutToast>14){
        car._burnoutToast=elapsed;
        toast('🔥 BURNOUT!','Queimando pneu igual filme, sócio',1800);
      }
    }
    if(inten>0){
      BC.markAcc+=Math.max(Math.abs(car.speed),burnout?7:0)*dt;
      if(BC.markAcc>0.85){
        BC.markAcc=0;
        var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
        var rx=Math.cos(car.heading),rz=-Math.sin(car.heading);
        var halfW=car.dims.wid/2-0.24,halfL=car.dims.len*0.34;
        [-1,1].forEach(function(sd){
          bcLeaveMark(car.x+rx*halfW*sd-fx*halfL,
                      car.z+rz*halfW*sd-fz*halfL,car.heading,inten);
          if(inten>0.55&&!burnout) /* derrapagem marca as 4 rodas */
            bcLeaveMark(car.x+rx*halfW*sd+fx*halfL,
                        car.z+rz*halfW*sd+fz*halfL,car.heading,inten*0.8);
        });
      }
    }
  }
  BC.marks.forEach(function(mk){
    if(mk.life<=0)return;
    mk.life-=dt;
    var k=clamp(mk.life/mk.max,0,1);
    mk.mesh.material.opacity=0.66*(mk.intensity||0.6)*Math.min(1,k*3);
    if(mk.life<=0)mk.mesh.visible=false;
  });
}

/* ============================================================
   ITEM 38 — SUSPENSÃO POR RODA (carros vizinhos também)
   O carro do jogador já tinha molas (módulo 06/10); agora
   cada roda dos carros perto tem mola própria com peso:
   sobe na lombada, estica no buraco, carroceria inclina
   coerente e nenhuma roda flutua ou afunda.
   ============================================================ */
function bcUpdateSuspension(dt){
  var maxD=PERF.weak?38:(PERF.mobile?55:85);
  cars.forEach(function(car){
    if(car===P.inCar)return; /* jogador: sistema completo existente */
    if(Math.abs(car.speed)<0.4&&car.mode!=='traffic'&&car.mode!=='police')return;
    if(!bcNear(car.x,car.z,maxD))return;
    var wheels=car.mesh.userData.wheels||[];
    if(!wheels.length)return;
    var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
    var rx=Math.cos(car.heading),rz=-Math.sin(car.heading);
    var compL=0,compR=0,nL=0,nR=0;
    wheels.forEach(function(w){
      if(w.userData.baseY===undefined)w.userData.baseY=w.position.y;
      var wx=car.x+rx*w.position.x+fx*w.position.z;
      var wz=car.z+rz*w.position.x+fz*w.position.z;
      var g=groundHeight(wx,wz);
      var bodyY=car.mesh.position.y;
      /* alvo: fundo da roda no chão, dentro do curso da suspensão */
      var target=clamp(g-bodyY+w.userData.baseY-0.0,
        w.userData.baseY-0.24,w.userData.baseY+0.13);
      if(w.userData._suspVel===undefined)w.userData._suspVel=0;
      var r=bcSuspSpring(w.position.y,w.userData._suspVel,target,dt);
      w.position.y=r.pos;w.userData._suspVel=r.vel;
      var comp=w.userData.baseY-r.pos;
      if(w.position.x<0){compL+=comp;nL++;}else{compR+=comp;nR++;}
    });
    /* carroceria inclina conforme a compressão de cada lado */
    if(nL&&nR&&Math.abs(car.rollAngle||0)<0.4){
      var lean=clamp(((compL/nL)-(compR/nR))*0.55,-0.09,0.09);
      car.mesh.rotation.z=lerp(car.mesh.rotation.z,
        (car.susp?car.susp.roll:0)+(car.rollAngle||0)+lean,
        1-Math.pow(0.001,dt));
    }
  });
}

/* ============================================================
   ITENS 39+40 — PEÇA QUE CAI E FAROL QUE QUEBRA
   Pancada forte solta para-choque/porta/capô/retrovisor com
   física simples (voa, quica, assenta, some) e deixa o vão
   escuro no carro. Farol/lanterna do lado batido quebra ou
   pisca falhando. Oficina (repairCarVisual) restaura tudo.
   Detector de batidas e fumaça dinâmica intactos.
   ============================================================ */
function bcPartMesh(part,car){
  var dims=car.dims||{len:4.9,wid:2.1,height:1.55};
  var paint=new THREE.MeshStandardMaterial({
    color:typeof car.color==='number'?car.color:0xcccccc,
    roughness:.35,metalness:.3});
  var dark=new THREE.MeshStandardMaterial({color:0x1c1c22,roughness:.7});
  var m;
  if(part.indexOf('para-choque')===0){
    m=new THREE.Mesh(new THREE.BoxGeometry(dims.wid*0.96,0.34,0.3),paint);
  }else if(part==='porta'){
    m=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.95,1.15),paint);
    var win=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.42,1.0),
      new THREE.MeshStandardMaterial({color:0x1e3a52,roughness:.2,metalness:.4}));
    win.position.y=0.62;m.add(win);
  }else if(part==='capo'){
    m=new THREE.Mesh(new THREE.BoxGeometry(dims.wid*0.88,0.09,1.25),paint);
  }else{ /* retrovisor */
    m=new THREE.Group();
    var arm=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.06,0.06),dark);m.add(arm);
    var mir=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.22,0.3),paint);
    mir.position.x=0.18;m.add(mir);
  }
  m.traverse(function(o){o.castShadow=true;});
  return m;
}
function bcDetachPart(car,part,side,fromX,fromZ){
  car._partsLost=car._partsLost||{};
  var key=part+(side==='left'||side==='right'?'-'+side:'');
  if(car._partsLost[key])return;
  car._partsLost[key]=true;
  var dims=car.dims||{len:4.9,wid:2.1,height:1.55};
  var fx=Math.sin(car.heading),fz=Math.cos(car.heading);
  var rx=Math.cos(car.heading),rz=-Math.sin(car.heading);
  var lx=0,lz=0,ly=0.55;
  if(part==='para-choque-dianteiro'){lz=dims.len/2;ly=0.42;}
  else if(part==='para-choque-traseiro'){lz=-dims.len/2;ly=0.45;}
  else if(part==='capo'){lz=dims.len/2-0.85;ly=dims.height*0.68;}
  else if(part==='porta'){lx=(side==='left'?-1:1)*dims.wid/2;lz=0.25;ly=0.85;}
  else{lx=(side==='left'?-1:1)*(dims.wid/2+0.12);lz=dims.len*0.24;ly=dims.height*0.72;}
  var wx=car.x+rx*lx+fx*lz,wz=car.z+rz*lx+fz*lz;
  var wy=groundHeight(car.x,car.z)+ly;
  /* vão escuro onde a peça estava */
  var patch=new THREE.Mesh(new THREE.BoxGeometry(
      part==='porta'?0.06:(part==='retrovisor'?0.16:dims.wid*0.8),
      part==='porta'?1.15:(part==='capo'?0.07:0.36),
      part==='porta'?1.1:(part==='capo'?1.2:0.22)),
    new THREE.MeshStandardMaterial({color:0x141418,roughness:.95}));
  patch.position.set(lx*(part==='porta'?0.99:1),ly,lz);
  patch.userData.noDeform=true;
  car.mesh.add(patch);
  (car._partPatches=car._partPatches||[]).push(patch);
  /* peça voando com física simples */
  var mesh=bcPartMesh(part,car);
  mesh.position.set(wx,wy,wz);
  mesh.rotation.y=car.heading;
  scene.add(mesh);
  var awayX=fromX!==undefined?wx-fromX:rx*(side==='left'?-1:1);
  var awayZ=fromZ!==undefined?wz-fromZ:rz*(side==='left'?-1:1);
  var ad=Math.max(0.4,Math.sqrt(awayX*awayX+awayZ*awayZ));
  BC.parts.push({mesh:mesh,x:wx,y:wy,z:wz,
    vx:awayX/ad*rand(2.2,4.2)+fx*(car.speed||0)*0.25,
    vy:rand(2.4,4.4),
    vz:awayZ/ad*rand(2.2,4.2)+fz*(car.speed||0)*0.25,
    rx:rand(-6,6),rz:rand(-6,6),life:26,rest:false});
  if(bcNear(car.x,car.z,55)){
    playSample('crash',0.4,false,0,0,1.25,0.3);
    var names={'para-choque-dianteiro':'PARA-CHOQUE DIANTEIRO',
      'para-choque-traseiro':'PARA-CHOQUE TRASEIRO',capo:'CAPÔ',
      porta:'PORTA',retrovisor:'RETROVISOR'};
    toast('🔩 '+(names[part]||'PEÇA')+' CAIU!','Oficina Neon restaura, sócio',2400);
  }
}
function bcUpdateParts(dt){
  for(var i=BC.parts.length-1;i>=0;i--){
    var p=BC.parts[i];
    p.life-=dt;
    if(p.life<=0){
      scene.remove(p.mesh);BC.parts.splice(i,1);continue;
    }
    if(p.rest){
      if(p.life<2)p.mesh.visible=Math.floor(p.life*6)%2===0;
      continue;
    }
    p.vy-=19*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    var gy=groundHeight(p.x,p.z)+0.16;
    if(p.y<gy){
      p.y=gy;
      if(Math.abs(p.vy)>1.7){
        p.vy*=-0.34;p.vx*=0.62;p.vz*=0.62;p.rx*=0.5;p.rz*=0.5;
        if(bcNear(p.x,p.z,45))playSample('crash',0.22,false,0,0,1.5,0.16);
        spawnPuff(p.x,gy+0.15,p.z,{color:0xd8c9a8,size:0.5,vy:0.8,
          life:0.45,opacity:0.6,grow:1.8,drag:0.6});
      }else{
        p.rest=true;
        p.mesh.rotation.x=Math.round(p.mesh.rotation.x/(Math.PI/2))*(Math.PI/2);
        p.mesh.rotation.z=Math.round(p.mesh.rotation.z/(Math.PI/2))*(Math.PI/2);
      }
    }
    var tmp={x:p.x,z:p.z};
    if(collideCircle(tmp,0.4)){p.x=tmp.x;p.z=tmp.z;p.vx*=-0.4;p.vz*=-0.4;}
    p.mesh.position.set(p.x,p.y,p.z);
    if(!p.rest){p.mesh.rotation.x+=p.rx*dt;p.mesh.rotation.z+=p.rz*dt;}
  }
}
/* faróis/lanternas por lado: material próprio na 1ª pancada */
function bcCarLights(car){
  if(car._bcLights)return car._bcLights;
  var dims=car.dims||{len:4.9,wid:2.1};
  var list=[];
  car.mesh.traverse(function(o){
    if(!o.isMesh||!o.material)return;
    var p=o.position;
    var isFront=p.z>dims.len/2-0.1&&Math.abs(p.x)>0.25&&p.y>0.3&&p.y<1.3;
    var isRear=p.z<-dims.len/2+0.1&&Math.abs(p.x)>0.25&&p.y>0.3&&p.y<1.3;
    if(!isFront&&!isRear)return;
    if(o.geometry&&o.geometry.type==='ConeGeometry')return;
    o.material=o.material.clone();
    list.push({mesh:o,kind:isFront?'head':'tail',
      side:p.x<0?'left':'right',state:'ok',
      base:o.material.color?o.material.color.clone():null});
  });
  car._bcLights=list;
  return list;
}
function bcBreakLight(car,side,amount,hint){
  if(side!=='front'&&side!=='rear')return;
  var hit=bcLightHit(amount,hint);
  if(!hit)return;
  var kind=side==='front'?'head':'tail';
  var lights=bcCarLights(car).filter(function(l){return l.kind===kind;});
  if(!lights.length)return;
  /* quebra o lado mais perto do impacto; o outro pisca se foi forte */
  var target=lights[Math.floor(Math.random()*lights.length)];
  lights.forEach(function(l){
    if(l===target){
      if(l.state!=='broken'){
        l.state=hit;
        if(hit==='broken'&&l.mesh.material.color)
          l.mesh.material.color.setRGB(0.16,0.15,0.14); /* vidro quebrado, apagado */
        if(bcNear(car.x,car.z,50)&&hit==='broken')
          toast(kind==='head'?'💡 FAROL QUEBROU!':'🔴 LANTERNA QUEBROU!',
            'Oficina Neon troca, sócio',2200);
      }
    }else if(hit==='broken'&&l.state==='ok'){
      l.state='flicker'; /* o outro lado começa a falhar */
    }
  });
  if(typeof glassDamage==='function'&&hint==='bullet')
    glassDamage(car,side,amount,car.x,car.z,hint);
}
function bcUpdateLights(dt,time){
  cars.forEach(function(car){
    if(!car._bcLights)return;
    if(!bcNear(car.x,car.z,70))return;
    var headOn=0,headTotal=0;
    car._bcLights.forEach(function(l){
      if(l.kind==='head'){
        headTotal++;
        if(l.state==='ok')headOn++;
        else if(l.state==='flicker'&&Math.sin(time*23+car.x)>-0.2)headOn+=0.6;
      }
      if(l.state==='flicker'&&l.mesh.material.color&&l.base){
        var on=Math.sin(time*23+car.x*1.7+l.mesh.position.x*9)>-0.25;
        if(on)l.mesh.material.color.copy(l.base);
        else l.mesh.material.color.setRGB(0.22,0.2,0.18);
      }
    });
    /* feixe enfraquece conforme os faróis que sobraram */
    if(car.mesh.userData.beamMat&&headTotal)
      car.mesh.userData.beamMat.opacity=0.055*(headOn/headTotal);
    if(car===P.inCar&&typeof headSpot!=='undefined'&&headSpot&&headTotal)
      headSpot.intensity=320*(0.25+0.75*(headOn/headTotal));
  });
}
var _bcOrigApplyCarDamage=applyCarDamage;
applyCarDamage=function(car,side,amount,fromX,fromZ,hint,hardness){
  _bcOrigApplyCarDamage(car,side,amount,fromX,fromZ,hint,hardness);
  if(!car||car.wrecked||car.type==='moto')return;
  try{
    var part=bcPartFor(side,amount,hint);
    if(part&&bcNear(car.x,car.z,90))bcDetachPart(car,part,side,fromX,fromZ);
    bcBreakLight(car,side,amount,hint);
  }catch(e){}
};
var _bcOrigRepair=repairCarVisual;
repairCarVisual=function(car){
  _bcOrigRepair(car);
  if(!car)return;
  car._partsLost={};
  if(car._partPatches){
    car._partPatches.forEach(function(m){if(m.parent)m.parent.remove(m);});
    car._partPatches=[];
  }
  if(car._bcLights)car._bcLights.forEach(function(l){
    l.state='ok';
    if(l.base&&l.mesh.material.color)l.mesh.material.color.copy(l.base);
  });
  if(car.mesh&&car.mesh.userData.beamMat)
    car.mesh.userData.beamMat.opacity=0.055;
};

/* ---------- tick geral (itens 31–40) ---------- */
function updateCorpoECarro(dt,time){
  if(!P.started)return;
  bcUpdateGun(dt,time);        /* 31 */
  bcUpdateDodge(dt);           /* 32 */
  bcUpdateRagdoll(dt,time);    /* 33 */
  bcUpdateWounds(dt,time);     /* 34 */
  bcUpdateWetClothes(dt,time); /* 35 */
  bcUpdateWetPrints(dt);       /* 36 */
  bcUpdateTireMarks(dt,time);  /* 37 */
  bcUpdateSuspension(dt);      /* 38 */
  bcUpdateParts(dt);           /* 39 */
  bcUpdateLights(dt,time);     /* 40 */
}
