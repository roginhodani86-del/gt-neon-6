/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 13 de 19
   Missões secundárias: cenários
   ------------------------------------------------------------
   Cenários, NPCs que entregam missões e atores das secundárias 01–05.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ---- cenários das missões secundárias (sempre no mapa) ---- */
(function buildSideWorld(){
  var matGalpao=new THREE.MeshStandardMaterial({color:0x5a4a3a,roughness:.92});
  var matGalpaoRoof=new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:.8,metalness:.3});
  var matCrate=new THREE.MeshStandardMaterial({color:0x9a7350,roughness:.9});
  /* 01: galpão isolado no meio da mata (cativeiro) */
  var gx=SIDE_LOC.galpao.x,gz=SIDE_LOC.galpao.z;
  var gy=groundHeight(gx,gz);SIDE.galpaoY=gy;
  box(17,7,14,matGalpao,gx,gy-3.6,gz).castShadow=false; /* fundação na encosta */
  box(16.4,0.24,13.4,new THREE.MeshStandardMaterial({color:0x6e6258,roughness:1}),gx,gy+0.02,gz).castShadow=false;
  sideWall(16,5.4,0.4,gx,gy+2.7,gz-6.5,matGalpao);                 /* fundo */
  sideWall(0.4,5.4,13,gx-8,gy+2.7,gz,matGalpao);                   /* oeste */
  sideWall(0.4,5.4,13,gx+8,gy+2.7,gz,matGalpao);                   /* leste */
  sideWall(6.4,5.4,0.4,gx-4.8,gy+2.7,gz+6.5,matGalpao);            /* frente esq. */
  sideWall(6.4,5.4,0.4,gx+4.8,gy+2.7,gz+6.5,matGalpao);            /* frente dir. (portão no meio) */
  box(3.4,1.5,0.4,matGalpao,gx,gy+4.65,gz+6.5);                    /* verga do portão */
  var roof=box(17.4,0.32,14.4,matGalpaoRoof,gx,gy+5.75,gz);roof.rotation.z=0.045;
  [[-6,-4.6],[-6,-3.2],[6.2,-4.8],[5,-5.4],[-6.4,4.8]].forEach(function(p,i){
    var cg=new THREE.Group();cg.position.set(gx+p[0],gy+0.1,gz+p[1]);cg.rotation.y=i*0.4;worldGroup.add(cg);
    box(1.5,1.5,1.5,matCrate,0,0.75,0,cg);
    registerProp(cg,'crate',gx+p[0],gz+p[1],i*0.4);
  });
  box(3.2,0.9,1.2,matCrate,gx+4.6,gy+0.55,gz+2.6);                 /* mesa das armas */
  colliders.push({x:gx+4.6,z:gz+2.6,hw:1.7,hd:0.7});
  var galpaoSign=new THREE.Mesh(new THREE.PlaneGeometry(7.5,1.9),
    new THREE.MeshBasicMaterial({map:neonSignTexture('GALPÃO','#ffb03a',false),transparent:true}));
  galpaoSign.position.set(gx,gy+4.1,gz+6.78);worldGroup.add(galpaoSign);
  /* beco da missão 01: lixeira e caixas */
  var bx=SIDE_LOC.beco.x,bz=SIDE_LOC.beco.z,by=groundHeight(bx,bz);
  var dumpGrp=new THREE.Group();dumpGrp.position.set(bx-2.6,by,bz-2.4);dumpGrp.rotation.y=0.25;worldGroup.add(dumpGrp);
  box(2.6,1.5,1.4,new THREE.MeshStandardMaterial({color:0x1e7a4a,roughness:.7,metalness:.3}),0,0.78,0,dumpGrp);
  box(2.7,0.14,1.5,new THREE.MeshStandardMaterial({color:0x175c38,roughness:.7,metalness:.3}),0,1.58,0,dumpGrp);
  registerProp(dumpGrp,'dumpster',bx-2.6,bz-2.4,0.25);
  var becoCrate=new THREE.Group();becoCrate.position.set(bx+2.2,by,bz-2.8);worldGroup.add(becoCrate);
  box(1.2,1.2,1.2,matCrate,0,0.62,0,becoCrate);
  box(0.95,0.95,0.95,matCrate,0.1,1.7,0,becoCrate);
  registerProp(becoCrate,'crate',bx+2.2,bz-2.8,0);
  /* loja de conveniência do Posto Neon (missões 01 e 03): balcão,
     prateleiras e letreiro na frente do prédio do posto */
  var lx=SIDE_LOC.loja.x,lz=SIDE_LOC.loja.z,ly=groundHeight(lx,lz);
  box(9.5,0.14,4.6,new THREE.MeshStandardMaterial({color:0xd8c9e8,roughness:.8}),lx+1,ly+0.16,lz+1.2).castShadow=false;
  var counter=box(4.6,1.12,0.85,new THREE.MeshStandardMaterial({color:0x27355e,roughness:.6}),lx,ly+0.72,lz);
  colliders.push({x:lx,z:lz,hw:2.4,hd:0.55});
  box(4.7,0.1,0.95,new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.4}),lx,ly+1.32,lz).castShadow=false;
  box(0.8,0.55,0.5,stdMat(0x14141c,.5),lx-1.5,ly+1.62,lz);         /* caixa registradora */
  [-3.6,3.8].forEach(function(off){
    box(1.7,2.2,0.6,new THREE.MeshStandardMaterial({color:0xff2e88,roughness:.6}),lx+off,ly+1.25,lz-0.9);
    colliders.push({x:lx+off,z:lz-0.9,hw:0.95,hd:0.4});
    for(var sh=0;sh<3;sh++)
      box(1.5,0.34,0.1,new THREE.MeshBasicMaterial({color:pick([0xffd23e,0x22d3ee,0x2eff8a,0xff7ab8])}),lx+off,ly+0.7+sh*0.62,lz-0.55).castShadow=false;
  });
  var lojaSign=new THREE.Mesh(new THREE.PlaneGeometry(8.6,2.15),
    new THREE.MeshBasicMaterial({map:neonSignTexture('LOJA • CONVENIÊNCIA','#2effc4',false),transparent:true}));
  lojaSign.position.set(lx+1,ly+4.35,lz-1.55);worldGroup.add(lojaSign);
  neonSignPts.push({x:lx+1,y:ly+4.35,z:lz-1.4});
  /* 02: Torre Neon com interior explorável — saguão + rampa em volta do
     vão central até o heliponto no topo */
  var tx=SIDE_LOC.torre.x,tz=SIDE_LOC.torre.z;
  var ty=groundHeight(tx,tz);SIDE.towerY=ty;
  var matTower=new THREE.MeshStandardMaterial({color:0x8a93b8,roughness:.75});
  var matTowerIn=new THREE.MeshStandardMaterial({color:0xe8e2f2,roughness:.9});
  box(20,9,20,matTower,tx,ty-4.6,tz).castShadow=false;
  box(18.4,0.24,18.4,new THREE.MeshStandardMaterial({color:0xb8a8d8,roughness:.7}),tx,ty+0.02,tz).castShadow=false;
  sideWall(18,17,0.45,tx,ty+8.5,tz-9,matTower);                    /* norte */
  sideWall(0.45,17,18,tx-9,ty+8.5,tz,matTower);                    /* oeste */
  sideWall(0.45,17,18,tx+9,ty+8.5,tz,matTower);                    /* leste */
  sideWall(1.6,17,0.45,tx-8.2,ty+8.5,tz+9,matTower);               /* sul: canto da porta */
  sideWall(13.6,17,0.45,tx+2.2,ty+8.5,tz+9,matTower);              /* sul resto (porta no canto sudoeste, começo da rampa) */
  box(3.2,13.4,0.45,matTower,tx-6.5,ty+10.3,tz+9);                 /* verga da porta */
  /* janelas acesas por fora */
  for(var wy=0;wy<4;wy++)for(var wx=-2;wx<=2;wx++){
    if(!wx&&wy===0)continue;
    box(2.1,2.4,0.12,new THREE.MeshBasicMaterial({color:wy%2?0xffd9a0:0x9be7ff}),tx+wx*3.4,ty+3.4+wy*3.8,tz+9.3).castShadow=false;
  }
  var torreSign=new THREE.Mesh(new THREE.PlaneGeometry(11,2.75),
    new THREE.MeshBasicMaterial({map:neonSignTexture('TORRE NEON','#22d3ee',false),transparent:true}));
  torreSign.position.set(tx,ty+15.6,tz+9.45);worldGroup.add(torreSign);
  neonSignPts.push({x:tx,y:ty+15.6,z:tz+9.6});
  /* núcleo central + saguão com balcão e sofá */
  sideWall(5,16.4,5,tx,ty+8.2,tz,matTowerIn);
  box(4.2,1.1,1,new THREE.MeshStandardMaterial({color:0x27355e,roughness:.6}),tx-5.6,ty+0.7,tz+5.6);
  colliders.push({x:tx-5.6,z:tz+5.6,hw:2.2,hd:0.6});
  box(3.4,0.9,1.5,stdMat(0x3a2a6e,0,0,'cloth'),tx+5.8,ty+0.6,tz+5.8);
  colliders.push({x:tx+5.8,z:tz+5.8,hw:1.8,hd:0.85});
  /* rampas: 4 lances em volta do vão, cada um sobe 4m (total 16m) */
  var matRamp=new THREE.MeshStandardMaterial({color:0x9a8fc0,roughness:.85});
  function ramp(cx,cz,len,rotY,rise){
    var m=box(3.4,0.3,len,matRamp,cx,0,cz);
    m.rotation.order='YXZ';m.rotation.y=rotY;
    m.rotation.x=-Math.atan2(rise,len);
    return m;
  }
  /* sul: oeste->leste sobe 0->4 | leste: sul->norte 4->8 |
     norte: leste->oeste 8->12 | oeste: norte->sul 12->16 (heliponto) */
  var r1=ramp(tx,0,15.4,Math.PI/2,4);r1.position.set(tx,ty+2,tz+7.1);
  var r2=ramp(0,0,15.4,0,4);r2.position.set(tx+7.1,ty+6,tz);
  var r3=ramp(0,0,15.4,-Math.PI/2,4);r3.position.set(tx,ty+10,tz-7.1);
  var r4=ramp(0,0,15.4,Math.PI,4);r4.position.set(tx-7.1,ty+14,tz);
  /* heliponto: laje do topo com círculo H */
  box(18.6,0.4,18.6,new THREE.MeshStandardMaterial({color:0x4c445e,roughness:.9}),tx,ty+16.35,tz);
  var hRing=new THREE.Mesh(new THREE.TorusGeometry(4.6,0.22,8,40),new THREE.MeshBasicMaterial({color:0xffd23e}));
  hRing.material.color.multiplyScalar(1.5);
  hRing.rotation.x=Math.PI/2;hRing.position.set(tx,ty+16.62,tz);worldGroup.add(hRing);
  box(0.5,0.06,4.6,new THREE.MeshBasicMaterial({color:0xffffff}),tx-1.3,ty+16.6,tz).castShadow=false;
  box(0.5,0.06,4.6,new THREE.MeshBasicMaterial({color:0xffffff}),tx+1.3,ty+16.6,tz).castShadow=false;
  box(2.6,0.06,0.5,new THREE.MeshBasicMaterial({color:0xffffff}),tx,ty+16.6,tz).castShadow=false;
  /* 05: garagem do Júlio (baia aberta pra oeste, onde estaciona o supercarro) */
  var jx=SIDE_LOC.julioGarage.x,jz=SIDE_LOC.julioGarage.z,jy=groundHeight(jx,jz);
  box(15,0.16,13,matAsphalt,jx,jy+0.1,jz).castShadow=false;
  var matJulio=new THREE.MeshStandardMaterial({color:0x2a6ad8,roughness:.7});
  sideWall(13,5.6,0.45,jx,jy+2.8,jz-6,matJulio);
  sideWall(13,5.6,0.45,jx,jy+2.8,jz+6,matJulio);
  sideWall(0.45,5.6,12,jx+6.5,jy+2.8,jz,matJulio);
  sideWall(0.45,5.6,3.4,jx-6.5,jy+2.8,jz-4.3,matJulio);
  sideWall(0.45,5.6,3.4,jx-6.5,jy+2.8,jz+4.3,matJulio);
  box(0.45,1.8,5.4,matJulio,jx-6.5,jy+4.7,jz);                      /* verga da baia */
  box(14,0.35,13.4,new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:.85}),jx,jy+5.8,jz);
  var julioSign=new THREE.Mesh(new THREE.PlaneGeometry(9.5,2.4),
    new THREE.MeshBasicMaterial({map:neonSignTexture('GARAGEM DO JÚLIO','#ffd23e',false),transparent:true}));
  julioSign.position.set(jx-6.85,jy+4.1,jz);julioSign.rotation.y=-Math.PI/2;worldGroup.add(julioSign);
  neonSignPts.push({x:jx-7,y:jy+4.1,z:jz});
  box(3.6,1.1,1.1,matCrate,jx+4.6,jy+0.7,jz-4.4);
  colliders.push({x:jx+4.6,z:jz-4.4,hw:1.9,hd:0.65});
  /* caixa de ferramentas na oficina (missão 04) */
  var fx=SIDE_LOC.ferramentas.x,fz=SIDE_LOC.ferramentas.z,fy=groundHeight(fx,fz);
  box(1.15,0.62,0.62,new THREE.MeshStandardMaterial({color:0xd8342c,roughness:.5,metalness:.3}),fx,fy+0.45,fz);
  box(0.7,0.12,0.14,stdMat(0x14141c,.5),fx,fy+0.84,fz).castShadow=false;
})();

/* NPCs que entregam as missões + marcadores numerados */
function sideNpc(id,opt,x,z,heading,label,labelColor){
  var mesh=makePerson(opt);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;
  scene.add(mesh);
  var lab=sideLabelSprite(label,labelColor||'#ffd23e');
  lab.position.y=2.75;mesh.add(lab);
  SIDE.npcs[id]={mesh:mesh,x:x,z:z,heading:heading,label:lab};
  return SIDE.npcs[id];
}
sideNpc('beco',{skin:0x8a5a3c,top:0x333a4a,bottom:0x1c1c24,hair:0x14100c,shades:true,cap:0x333a4a,hairStyle:'fade',shoes:0x14141c},
  SIDE_LOC.beco.x,SIDE_LOC.beco.z,2.6,'?','#ff7ab8');
sideNpc('contato',{skin:0xd89a6a,top:0x1c2a6e,bottom:0x27355e,hair:0x4a3a28,glasses:true,hairStyle:'short',shoes:0x14141c},
  SIDE_LOC.torre.x-6.5,SIDE_LOC.torre.z+11.4,Math.PI,'CONTATO','#22d3ee');
sideNpc('atendente',{skin:0xf0c8a0,top:0x2effc4,bottom:0x27355e,hair:0x2a160e,bun:true,female:true,hairStyle:'bun',shoes:0xffffff},
  SIDE_LOC.loja.x,SIDE_LOC.loja.z-1.35,0,'LOJA','#2effc4');
sideNpc('trabalhador',{skin:0x6e4630,top:0xff7a1e,bottom:0x333a4a,hair:0x0e0e0e,cap:0xffd23e,hairStyle:'short',shoes:0x6e4a26},
  SIDE_LOC.ponte.x,SIDE_LOC.ponte.z,2.2,'OBRA','#ffb03a');
sideNpc('julio',{skin:0xb97a56,top:0x2a6ad8,bottom:0x1c2440,hair:0x2a160e,cap:0xff2e88,hairStyle:'fade',shoes:0x14141c},
  SIDE_LOC.julio.x,SIDE_LOC.julio.z,-Math.PI/2,'JÚLIO','#ffd23e');
SIDE_DEFS.forEach(function(d,i){
  var loc=SIDE_LOC[d.at];
  var off=d.id===2?{x:-6.5,z:11.4}:(d.id===3?{x:3,z:2.2}:(d.id===5?{x:0,z:0}:{x:0,z:0}));
  sideMarker(d.id,loc.x+off.x,loc.z+off.z,[0xff2e88,0x22d3ee,0x2effc4,0xffb03a,0xffd23e][i]);
});
/* ---- atores das missões (bandidos, soldados, Hulk...) ---- */
function makeGunMesh(big){
  var g=new THREE.Group();
  var s=big?2.1:1;
  var body=box(0.09*s,0.14*s,0.78*s,stdMat(0x1c1c26,.45,.6),0,0,0.18*s,g);
  body.castShadow=false;
  box(0.07*s,0.3*s,0.11*s,stdMat(0x6e4a26,.8),0,-0.14*s,-0.02*s,g).castShadow=false;
  box(0.06*s,0.07*s,0.34*s,stdMat(0xd8dde8,.3,.9),0,0.03*s,0.68*s,g).castShadow=false;
  return g;
}
function actorGiveGun(actor,big){
  if(actor.gun)actor.mesh.userData.foreR.remove(actor.gun);
  var gun=makeGunMesh(big);
  gun.position.set(0,-0.5,0.12);gun.rotation.x=Math.PI/2-0.12;
  actor.mesh.userData.foreR.add(gun);
  actor.gun=gun;
}
function spawnActor(opt,x,z,heading,role,hp,scale){
  var mesh=makePerson(opt);
  if(scale)mesh.scale.set(scale[0],scale[1],scale[2]);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading||0;
  scene.add(mesh);
  var actor={mesh:mesh,x:x,z:z,y:mesh.position.y,heading:heading||0,role:role||'npc',
    hp:hp||100,maxhp:hp||100,state:'idle',speed:0,shootCd:rand(0.6,1.6),dead:false,
    fall:0,gun:null,scaleY:scale?scale[1]:1,t:0,tx:x,tz:z};
  SIDE.actors.push(actor);
  return actor;
}
function removeActor(actor){
  var i=SIDE.actors.indexOf(actor);
  if(i>=0)SIDE.actors.splice(i,1);
  scene.remove(actor.mesh);
}
function clearSideActors(){
  SIDE.actors.slice().forEach(function(a){
    if(SIDE.guards.indexOf(a)<0)removeActor(a);
  });
}
function actorFace(actor,x,z,dt){
  var want=Math.atan2(x-actor.x,z-actor.z);
  actor.heading=dt?angleLerp(actor.heading,want,1-Math.pow(0.001,dt)):want;
  actor.mesh.rotation.y=actor.heading;
}
function actorMoveTo(actor,x,z,dt,speed){
  var d=dist2d(actor.x,actor.z,x,z);
  if(d<0.45){actor.speed=0;animatePerson(actor.mesh,0,dt,elapsed);return true;}
  actorFace(actor,x,z,dt);
  var sp=Math.min(speed||3.4,d/Math.max(dt,0.001));
  actor.x+=Math.sin(actor.heading)*sp*dt;
  actor.z+=Math.cos(actor.heading)*sp*dt;
  var tmp={x:actor.x,z:actor.z};
  if(actor.role!=='hulk')collideCircle(tmp,0.5);
  actor.x=tmp.x;actor.z=tmp.z;
  actor.y=groundHeight(actor.x,actor.z);
  actor.mesh.position.set(actor.x,actor.y,actor.z);
  actor.speed=sp;
  animatePerson(actor.mesh,sp,dt,elapsed);
  if(sp>0.9){
    actor._stepAcc=(actor._stepAcc||0)+sp*dt;
    if(actor._stepAcc>=(sp>4?2.4:1.55)){actor._stepAcc=0;npcStepSound(actor.x,actor.z,sp,0.26);}
  }
  return d<1.1;
}
function actorAimPose(actor){
  var u=actor.mesh.userData;
  u.armR.rotation.x=-1.45;u.armR.rotation.z=-0.08;
  if(u.foreR)u.foreR.rotation.x=-0.08;
  u.armL.rotation.x=-1.15;u.armL.rotation.z=0.35;
  if(u.foreL)u.foreL.rotation.x=-0.5;
}
function actorHandsUp(mesh){
  var u=mesh.userData;
  u.armL.rotation.set(-2.9,0,0.35);u.armR.rotation.set(-2.9,0,-0.35);
  if(u.foreL)u.foreL.rotation.x=-0.15;
  if(u.foreR)u.foreR.rotation.x=-0.15;
}
function actorTiedPose(mesh,time){
  var u=mesh.userData;
  u.armL.rotation.set(0.75,0,0.3);u.armR.rotation.set(0.75,0,-0.3);
  if(u.foreL)u.foreL.rotation.x=-0.9;
  if(u.foreR)u.foreR.rotation.x=-0.9;
  u.legL.rotation.x=0.9;u.legR.rotation.x=0.75;
  if(u.shinL)u.shinL.rotation.x=1.5;
  if(u.shinR)u.shinR.rotation.x=1.5;
  u.hips.position.y=0.52+Math.sin(time*7)*0.02;
  u.torso.rotation.x=0.28+Math.sin(time*7)*0.05;
}
function spawnHulk(x,z,heading){
  var hulk=spawnActor({skin:0x2e9e3e,top:0x2e9e3e,bottom:0x5a2a8a,hair:0x0e2a12,hairStyle:'short',shoes:0x2e9e3e},
    x,z,heading,'hulk',650,[1.85,2.45,1.85]);
  return hulk;
}
function spawnSoldier(x,z,heading){
  var a=spawnActor({skin:pick([0xd89a6a,0x8a5a3c,0xf0c8a0]),top:0x3a5a2e,bottom:0x2e4226,hair:0x14100c,cap:0x2e4226,hairStyle:'fade',shoes:0x14141c},
    x,z,heading,'soldier',65);
  actorGiveGun(a,false);
  return a;
}
function spawnBandit(x,z,heading){
  var a=spawnActor({skin:pick([0x8a5a3c,0xd89a6a]),top:0x1c1c24,bottom:0x27355e,hair:0x0e0e0e,shades:true,cap:0x1c1c24,hairStyle:'fade',shoes:0x14141c},
    x,z,heading,'bandit',85);
  actorGiveGun(a,false);
  return a;
}
/* ---- arma do jogador: pistola / fuzil / 12 gigante ---- */
var SIDE_WEAPONS={
  pistola:{name:'PISTOLA',dmg:34,rate:0.34,range:95},
  fuzil:{name:'FUZIL',dmg:26,rate:0.13,range:130},
  doze:{name:'ESPINGARDA 12',dmg:95,rate:0.85,range:55},
  granada:{name:'GRANADA',dmg:115,rate:0.9,range:60}
};
function sideGiveWeapon(kind,announce){
  SIDE.weapon=kind;
  if(typeof WEAPONS!=='undefined'&&WEAPONS[kind])
    WEAPONS[kind].ammo=Math.max(WEAPONS[kind].ammo,kind==='fuzil'?90:kind==='doze'?18:48);
  updatePlayerHud(); /* arma atual no canto superior esquerdo, na hora */
  if(announce)toast('🔫 '+SIDE_WEAPONS[kind].name,(IS_TOUCH?'Botão ATIRAR':'Clique ou F')+' pra atirar — mira com a câmera • Q abre a roda de armas',2800);
  updateSideButtons();
}
function sideTracer(x1,y1,z1,x2,y2,z2,color){
  var geo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1,y1,z1),new THREE.Vector3(x2,y2,z2)]);
  var line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:color||0xffd23e,transparent:true,opacity:0.95}));
  scene.add(line);
  setTimeout(function(){scene.remove(line);geo.dispose();},90);
}
function sideShoot(){
  if(!P.started||P.dead||escOpen||garageOpen||(typeof CUT!=='undefined'&&CUT.active)||(typeof SAD!=='undefined'&&SAD.active))return;
  if(P.inCar)return;
  if(SIDE.fireCd>0)return;
  if(!SIDE.weapon){doPunch();return;}
  if(SIDE.weapon==='granada'){SIDE.fireCd=0.9;throwGrenade();return;}
  var w=SIDE_WEAPONS[SIDE.weapon];
  if(typeof WEAPONS!=='undefined'&&WEAPONS[SIDE.weapon].ammo<=0){
    toast('SEM MUNIÇÃO','Q abre a roda de armas — munição no posto/oficina',2400);
    SIDE.fireCd=0.4;return;
  }
  if(typeof WEAPONS!=='undefined')WEAPONS[SIDE.weapon].ammo--;
  SIDE.fireCd=w.rate;
  playSample('boom',0.32,false,0,0,1.7,0.22); /* estampido da amostra real, curtinho */
  /* ITEM 30: recuo por arma com recuperação suave (módulo 24) */
  if(typeof ecApplyRecoil==='function')ecApplyRecoil(SIDE.weapon);
  else P.shake=Math.max(P.shake,SIDE.weapon==='doze'?0.34:0.12);
  gunshotReact(P.x,P.z);
  if(typeof scShotEcho==='function')scShotEcho(P.x,P.z,SIDE.weapon); /* item 72: eco nos prédios + vidro de loja (77) */
  var dir=new THREE.Vector3();camera.getWorldDirection(dir);
  /* ITEM 30: tiro sai pra onde a mira balançando aponta + cone */
  if(typeof ecShotDirection==='function')ecShotDirection(dir,SIDE.weapon);
  else if(!(typeof AIM!=='undefined'&&AIM.active)){
    dir.x+=rand(-0.012,0.012);dir.y+=rand(-0.01,0.01);dir.z+=rand(-0.012,0.012);dir.normalize();
  }
  var origin=camera.position.clone();
  var best=null,bestT=1e9,bestKind=null;
  function rayHit(x,y,z,r,kind,obj){
    var to=new THREE.Vector3(x-origin.x,y-origin.y,z-origin.z);
    var t=to.dot(dir);
    if(t<1||t>w.range)return;
    var px=origin.x+dir.x*t-x,py=origin.y+dir.y*t-y,pz=origin.z+dir.z*t-z;
    if(px*px+py*py+pz*pz<r*r&&t<bestT){bestT=t;best=obj;bestKind=kind;}
  }
  SIDE.actors.forEach(function(a){
    if(!a.dead)rayHit(a.x,a.y+1.15*a.scaleY,a.z,a.role==='hulk'?1.9:0.78,'actor',a);
  });
  peds.forEach(function(ped){
    if(!ped.densityOff&&ped.state!=='down')rayHit(ped.mesh.position.x,ped.mesh.position.y+1.1,ped.mesh.position.z,0.72,'ped',ped);
  });
  /* NPC do registro central também leva tiro e reage (módulo 28) */
  if(typeof NPC_REG!=='undefined')NPC_REG.entities.forEach(function(e){
    if(e.state!=='down'&&e.mesh.visible&&e.mesh.parent)
      rayHit(e.mesh.position.x,e.mesh.position.y+1.1,e.mesh.position.z,0.72,'npc',e);
  });
  cars.forEach(function(c){
    rayHit(c.x,groundHeight(c.x,c.z)+c.dims.height*0.5,c.z,Math.max(1.1,c.dims.len*0.34),'car',c);
  });
  FUEL_PUMPS.forEach(function(pump){
    if(pump.alive)rayHit(pump.x,groundHeight(pump.x,pump.z)+1,pump.z,0.85,'pump',pump);
  });
  if(typeof PROPS!=='undefined'&&PROPS)PROPS.forEach(function(prop){
    if(dist2d(prop.x,prop.z,P.x,P.z)<70)
      rayHit(prop.x,prop.y+prop.h*0.55,prop.z,Math.max(0.5,prop.r+0.25),'prop',prop);
  });
  var endT=best?bestT:Math.min(w.range,60);
  var endX=origin.x+dir.x*endT,endY=origin.y+dir.y*endT,endZ=origin.z+dir.z*endT;
  sideTracer(origin.x+dir.x*1.2,origin.y+dir.y*1.2-0.12,origin.z+dir.z*1.2,endX,endY,endZ);
  /* ITEM 29: clarão na boca da arma + cápsula ejetando (módulo 24) */
  if(typeof ecMuzzleFlash==='function')ecMuzzleFlash(SIDE.weapon);
  else spawnPuff(P.x+Math.sin(P.heading)*0.8,P.y+1.45,P.z+Math.cos(P.heading)*0.8,
    {color:0xffd98a,size:0.55,vy:0.4,life:0.14,opacity:0.95,additive:true,grow:1.6});
  if(SIDE.weapon==='doze'&&typeof ecShotgunPellets==='function')
    ecShotgunPellets(origin,dir,w.range);
  if(bestKind==='actor'){
    best.vx=(best.vx||0)+dir.x*2.2;best.vz=(best.vz||0)+dir.z*2.2;
    sideDamageActor(best,w.dmg*(best.role==='hulk'?0.55:1));
  }else if(bestKind==='npc'){
    if(typeof npcHit==='function')npcHit(best,w.dmg,P.x,P.z,'tiro');
    P.crimeCd=0;addWanted(2,'Você atirou num pedestre!');
  }else if(bestKind==='ped'){
    best.hp=(best.hp===undefined?60:best.hp)-w.dmg;
    pedKnock(best,P.x,P.z,4.6);
    P.crimeCd=0;addWanted(2,'Você atirou num pedestre!');
  }else if(bestKind==='car'){
    var side=carSideFrom(best,P.x,P.z);
    applyCarDamage(best,side,w.dmg*0.55,P.x,P.z,'bullet'); /* tiro trinca/quebra o vidro (ITEM 01) */
    if(best.mode==='parked'&&typeof carAlarm==='function')carAlarm(best); /* alarme, não buzina */
    spawnPuff(endX,endY,endZ,{color:0xffd98a,size:0.5,vy:1.2,life:0.35,opacity:0.9,additive:true,grow:1.8});
    if(best.mode==='police'){P.crimeCd=0;addWanted(2,'Você atirou numa viatura!');}
    else if(best.owner!=='player'&&Math.random()<0.5){P.crimeCd=0;addWanted(1,'Tiros em Neon Bay!');}
    if(best.mode==='traffic')best.cruise=13; /* motorista acelera pra fugir */
  }else if(bestKind==='prop'){
    knockProp(best,dir.x,dir.z,SIDE.weapon==='doze'?9.5:5.2,2.6);
    spawnPuff(endX,endY,endZ,{color:0xd8c9a8,size:0.45,vy:1.1,life:0.35,opacity:0.8,grow:1.6});
  }else if(bestKind==='pump'){
    best.hp-=w.dmg;
    spawnPuff(endX,endY,endZ,{color:0xff8a3e,size:0.8,vy:2,life:0.5,opacity:0.95,additive:true,grow:2});
    if(best.hp<=0)explodePump(best,true);
    else toast('⛽ VAZANDO!','A bomba tá furada — sai de perto!',2000);
  }
  /* ITEM 29: furo/marca por material; sem alvo, marca na parede/chão */
  if(typeof ecBulletImpact==='function'){
    if(bestKind==='car'||bestKind==='prop'||bestKind==='pump')
      ecBulletImpact(bestKind,best,endX,endY,endZ,dir);
    else if(!bestKind&&typeof ecBulletMiss==='function')
      ecBulletMiss(origin,dir,w.range);
  }
  updatePlayerHud();
}
function sideMelee(){doPunch();}
function sideDamageActor(actor,dmg){
  if(actor.dead)return;
  actor.hp-=dmg;
  actor.mesh.position.y=actor.y+0.06;
  if(actor.hp<=0){
    actor.dead=true;actor.state='dead';actor.fall=0;
    if(actor.role==='hulk')toast('💚 O GIGANTE CAIU','Ele não resistiu…',3000);
  }else if(actor.role==='hulk'&&Math.random()<0.4){
    toast('💚 HULK','“HULK NÃO GOSTA DE TIRO!”',1500);
  }
}
function updateSideActors(dt){
  SIDE.actors.slice().forEach(function(a){
    a.t+=dt;
    if(a.dead){
      a.fall=Math.min(1,a.fall+dt*2.6);
      a.mesh.rotation.x=-Math.PI/2*0.94*a.fall;
      a.mesh.rotation.z=lerp(a.mesh.rotation.z,(a.fallAxis||0.3),dt*3);
      a.x+=(a.vx||0)*dt;a.z+=(a.vz||0)*dt;
      a.vx=(a.vx||0)*Math.pow(0.08,dt);a.vz=(a.vz||0)*Math.pow(0.08,dt);
      a.mesh.position.set(a.x,a.y+0.12*a.fall,a.z);
      return;
    }
    if(a.state==='idle'){
      animatePerson(a.mesh,0,dt,elapsed);
      a.mesh.position.set(a.x,a.y,a.z);
    }
  });
}
function actorShootAt(actor,tx,ty,tz,dt,dmg,rate){
  actorAimPose(actor);
  actorFace(actor,tx,tz,dt);
  actor.shootCd-=dt;
  if(actor.shootCd>0)return false;
  actor.shootCd=(rate||1.3)*rand(0.75,1.3);
  playSample('boom',0.2,false,0,0,1.8,0.18);
  var gy=actor.y+1.45*actor.scaleY;
  if(typeof ecSpawnFlash==='function')ecSpawnFlash(actor.x,gy,actor.z,0.85,0.07); /* ITEM 29: clarão do tiro inimigo */
  var miss=rand(-1.6,1.6);
  sideTracer(actor.x,gy,actor.z,tx+miss,ty+rand(-0.4,0.6),tz+miss,0xff8a5a);
  return Math.random()<0.42;
}

/* props dinâmicos das missões (brilhos de objetivo) */
function sideGlowRing(color,r){
  var g=new THREE.Group();
  var ring=new THREE.Mesh(new THREE.TorusGeometry(r||1.1,0.09,8,28),
    new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.95,depthWrite:false}));
  ring.material.color.multiplyScalar(1.7);
  ring.rotation.x=Math.PI/2;ring.position.y=0.25;g.add(ring);
  var beam=new THREE.Mesh(new THREE.CylinderGeometry((r||1.1)*0.7,(r||1.1)*0.7,7,16,1,true),
    new THREE.MeshBasicMaterial({map:beamTex,color:color,transparent:true,opacity:0.45,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  beam.position.y=3.5;g.add(beam);
  g.visible=false;scene.add(g);return g;
}
var sideWeaponGlow=sideGlowRing(0xffd23e,1.3);
sideWeaponGlow.position.set(SIDE_LOC.galpao.x+4.6,SIDE.galpaoY+1.1,SIDE_LOC.galpao.z+2.6);
var sideLootGlow=sideGlowRing(0x2eff8a,1.2);
var sideToolsGlow=sideGlowRing(0xffd23e,1.1);
sideToolsGlow.position.set(SIDE_LOC.ferramentas.x,groundHeight(SIDE_LOC.ferramentas.x,SIDE_LOC.ferramentas.z)+0.4,SIDE_LOC.ferramentas.z);
(function arenaProps(){
  var ax=SIDE_LOC.arena.x,az=SIDE_LOC.arena.z;
  [[-9,-6],[9,-7],[-10,7],[10,6],[0,-11]].forEach(function(p,i){
    var y=groundHeight(ax+p[0],az+p[1]);
    var c=box(2.2,1.4,1.1,new THREE.MeshStandardMaterial({color:i%2?0x3a5a2e:0x5a4a3a,roughness:.9}),ax+p[0],y+0.7,az+p[1]);
    c.rotation.y=i*0.7;colliders.push({x:ax+p[0],z:az+p[1],hw:1.15,hd:0.7});
  });
})();
/* sideMoveLocked: adiantada pro módulo 08 (no arquivo único era hoisted; módulos anteriores já chamam) */
function sideClockText(){
  var hh=Math.floor(gameMinutes/60)%24,mm=Math.floor(gameMinutes%60);
  return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;
}
function sideStart(id){
  if(SIDE.active||SIDE.done[id])return;
  if(typeof PARTNER_ORDER!=='undefined'){
    if(PARTNER_ORDER.car&&PARTNER_ORDER.car.mode==='partner')PARTNER_ORDER.car.mode='parked';
    PARTNER_ORDER.mode='follow';PARTNER_ORDER.car=null;PARTNER_ORDER.seekCar=null;PARTNER_ORDER.t=0;
    P.partner.visible=!P.inCar;
  }
  if(id===3&&!SIDE.done[2]){
    toast('🔒 MISSÃO 03 BLOQUEADA','Primeiro resolve o Confronto Aéreo e o Gigante (missão 02)',3200);
    return;
  }
  clearSideActors();
  SIDE.active=id;SIDE.stage=0;SIDE.t=0;SIDE.data={};SIDE.cam=null;
  var def=SIDE_DEFS[id-1];
  toast('★ MISSÃO SECUNDÁRIA 0'+id,def.name+' • recompensa '+def.reward,3800);
  sfx('mission');
  if(id===1){
    sideSay('HOMEM DO BECO','#ff7ab8','Ei, Jason… faz um favor pra mim? Vai na loja do Posto Neon e compra um cigarro. Rapidinho.',4200);
    sideSay(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Cigarro? Tá… mas se isso for cilada, eu volto aqui.',3400);
    SIDE.stage=1;
  }else if(id===2){
    sideSay('CONTATO','#22d3ee','O helicóptero tá no topo da Torre Neon. Sobe pela rampa de dentro — a operação já começou.',4200);
    sideSay('CONTATO','#22d3ee','Um gigante verde tá resistindo aos militares. Você decide de que lado fica.',3800);
    if(!SIDE.heliObj){
      SIDE.heliObj=makeHeli();
      SIDE.heliObj.spot.visible=false;SIDE.heliObj.spotGround.visible=false;
    }
    SIDE.heliObj.mesh.position.set(SIDE_LOC.torre.x,SIDE.towerY+18.6,SIDE_LOC.torre.z);
    SIDE.heliObj.mesh.rotation.set(0,0.6,0);
    SIDE.stage=1;
  }else if(id===3){
    sideSay(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Hora de assaltar a loja do posto. Rápido e sem barulho.',3400);
    SIDE.stage=1;
  }else if(id===4){
    sideSay('TRABALHADOR','#ffb03a','Tô consertando a ponte de Miami e esqueci minhas ferramentas na oficina. Busca pra mim?',4200);
    sideSay(P.char==='luna'?'LÚCIA':'JASON','#2effc4','Busco. E o Robert, o contratante, tá pagando em dia?',3200);
    sideSay('TRABALHADOR','#ffb03a','…ele tá enrolando. Mas vai pagar. Tem que pagar.',3200);
    SIDE.stage=1;
  }else if(id===5){
    sideSay('JÚLIO','#ffd23e','Um supercarro raro aparece na praça todo dia às 17h05 em ponto. Só fica meia hora.',4400);
    sideSay('JÚLIO','#ffd23e','Rouba ele e estaciona aqui na minha garagem. Pago 5 milhões. Mas tem guarda armado, hein.',4400);
    SIDE.stage=1;
  }
  updateSideButtons();saveGame(true);
}
function sideComplete(id,toastBig,toastSmall){
  SIDE.done[id]=true;SIDE.active=0;SIDE.stage=0;SIDE.data={};SIDE.cam=null;SIDE.obj=null;SIDE.prompt=null;
  clearSideActors();
  sideWeaponGlow.visible=false;sideLootGlow.visible=false;sideToolsGlow.visible=false;
  if(SIDE.heliObj){scene.remove(SIDE.heliObj.mesh);if(SIDE.heliObj.spotGround)scene.remove(SIDE.heliObj.spotGround);SIDE.heliObj=null;}
  P.mesh.visible=true;P.partner.visible=true;
  poseReset(P.mesh);poseReset(P.partner);
  toast(toastBig||('★ MISSÃO 0'+id+' COMPLETA'),toastSmall||'',4600);
  sfx('mission');saveGame(true);updateSideButtons();
}
function sideFail(reason){
  if(!SIDE.active)return;
  var id=SIDE.active;
  SIDE.active=0;SIDE.stage=0;SIDE.data={};SIDE.cam=null;SIDE.obj=null;SIDE.prompt=null;
  clearSideActors();
  sideWeaponGlow.visible=false;sideLootGlow.visible=false;sideToolsGlow.visible=false;
  if(SIDE.heliObj){scene.remove(SIDE.heliObj.mesh);if(SIDE.heliObj.spotGround)scene.remove(SIDE.heliObj.spotGround);SIDE.heliObj=null;}
  P.mesh.visible=true;P.partner.visible=true;
  poseReset(P.mesh);poseReset(P.partner);poseReset(SIDE.npcs.atendente.mesh);
  if(!SIDE.done[1])SIDE.npcs.beco.mesh.visible=true;
  if(!SIDE.done[4])SIDE.npcs.trabalhador.mesh.visible=true;
  toast('MISSÃO 0'+id+' FALHOU',reason||'Volta no marcador pra tentar de novo',3600);
  updateSideButtons();
}
function sideInteract(){
  if(SIDE.prompt&&SIDE.prompt.fn&&SIDE.interactCd<=0){
    SIDE.interactCd=0.28;
    SIDE.prompt.fn();
    return true;
  }
  return false;
}
function updateSideButtons(){
  var started=typeof P!=='undefined'&&P.started&&!P.dead;
  $('btnFire').classList.toggle('on',!!(started&&IS_TOUCH&&!P.inCar&&(SIDE.weapon||SIDE.active)));
  $('btnFire').textContent=SIDE.weapon?'ATIRAR':'BATER';
  $('btnInteract').classList.toggle('on',!!(started&&IS_TOUCH&&SIDE.prompt));
  if(SIDE.prompt)$('btnInteract').textContent=SIDE.prompt.btn||'FALAR';
  if(!(typeof AIM!=='undefined'&&AIM.active))
    $('crosshair').style.display=(started&&SIDE.weapon&&!P.inCar&&!escOpen&&!garageOpen)?'block':'none';
}
/* altura do piso dentro da Torre Neon (rampa em volta do vão central) */
function sideTowerFloorY(){
  var dx=P.x-SIDE_LOC.torre.x,dz=P.z-SIDE_LOC.torre.z;
  if(Math.abs(dx)>9.2||Math.abs(dz)>9.2||P.inCar)return null;
  var base=SIDE.towerY;
  if(Math.abs(dx)<5.4&&Math.abs(dz)<5.4)
    return P.y>base+8?base+16.55:base+0.14; /* heliponto ou saguão */
  if(dz>5.4&&dz>=Math.abs(dx))return base+0.14+4*clamp((dx+7.7)/15.4,0,1);       /* sul: 0->4 */
  if(dx>5.4)return base+4.14+4*clamp((7.7-dz)/15.4,0,1);                          /* leste: 4->8 */
  if(dz<-5.4)return base+8.14+4*clamp((7.7-dx)/15.4,0,1);                         /* norte: 8->12 */
  return base+12.14+4*clamp((dz+7.7)/15.4,0,1);                                   /* oeste: 12->16 */
}
/* ---- missão 05: spawn do supercarro às 17h05 ---- */
function updateSupercar(dt){
  var mins=((gameMinutes%1440)+1440)%1440;
  var day=Math.floor(gameMinutes/1440);
  var inWindow=mins>=1025&&mins<1065; /* 17:05–17:45 */
  if(inWindow&&!SIDE.supercar&&SIDE.supercarDay!==day&&!SIDE.done[5]){
    SIDE.supercarDay=day;
    var car=addCar('sport',0xffd23e,SIDE_LOC.supercar.x,SIDE_LOC.supercar.z,Math.PI,'parked');
    car.super=true;car.owner=null;setCarDetail(car,true);
    SIDE.supercar=car;
    SIDE.guards=[
      spawnBandit(SIDE_LOC.supercar.x-3.2,SIDE_LOC.supercar.z+1.5,Math.PI/2),
      spawnBandit(SIDE_LOC.supercar.x+3.2,SIDE_LOC.supercar.z-1.5,-Math.PI/2)
    ];
    SIDE.guards.forEach(function(g){g.role='guard';g.state='guard';});
    toast('🏎️ 17H05 — O SUPERCARRO APARECEU','Na praça, com guarda armado. Só fica até 17h45!',4200);
    sfx('mission');
  }
  if(SIDE.supercar){
    var sc=SIDE.supercar;
    if(P.inCar===sc&&!SIDE.data.superStolen){
      SIDE.data.superStolen=true;
      P.crimeCd=0;addWanted(4,'Você roubou o supercarro raro!');
      if(!SIDE.done[5]&&SIDE.active!==5){
        if(SIDE.active)sideFail('Você largou a outra missão pelo supercarro');
        SIDE.active=5;SIDE.stage=2;SIDE.data.superStolen=true;
        toast('★ MISSÃO SECUNDÁRIA 05','SUPERCARRO DAS 17H05 • leva pra garagem do Júlio',3800);
      }else if(SIDE.active===5)SIDE.stage=2;
    }
    if(!inWindow&&P.inCar!==sc&&!SIDE.data.superStolen&&sc.mode==='parked'){
      var i=cars.indexOf(sc);if(i>=0)cars.splice(i,1);
      scene.remove(sc.mesh);SIDE.supercar=null;
      SIDE.guards.forEach(removeActor);SIDE.guards=[];
      if(SIDE.active===5)toast('🏎️ O SUPERCARRO SUMIU','Passou das 17h45. Amanhã, 17h05, ele volta',3600);
    }
  }
  /* guardas perseguem/atiram se o supercarro foi roubado */
  SIDE.guards.forEach(function(g){
    if(g.dead)return;
    if(SIDE.data.superStolen&&!SIDE.done[5]){
      var d=dist2d(g.x,g.z,P.x,P.z);
      if(d>9)actorMoveTo(g,P.x,P.z,dt,5.4);
      else{
        animatePerson(g.mesh,0,dt,elapsed);
        if(actorShootAt(g,P.x,P.y+1.2,P.z,dt,7,1.5)&&!P.dead)damage(7);
      }
    }else{
      animatePerson(g.mesh,0,dt,elapsed);
      actorAimPose(g);
    }
  });
}
