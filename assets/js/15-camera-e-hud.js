/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 15 de 19
   Câmera e HUD
   ------------------------------------------------------------
   Câmera, HUD, minimapa e animação ambiente.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= camera & HUD ================= */
function updateCamera(dt,time){
  var aiming=typeof AIM!=='undefined'&&AIM.active&&!P.inCar;
  var portrait=IS_TOUCH&&camera.aspect<1;
  var dist=[5.6,9.2,15.5][camMode]*(P.inCar?1.28:1)*(aiming?0.52:1)*(portrait?1.22:1);
  var target=new THREE.Vector3(P.x,P.y+1.7,P.z);
  if(aiming){ /* câmera no ombro, mira livre ou travada (V) */
    target.x+=Math.cos(camYaw)*0.85;target.z-=Math.sin(camYaw)*0.85;
    target.y+=0.25;
  }
  if(P.inCar&&P.speed>6&&!keys.MouseDown&&performance.now()>camDragUntil){
    camYaw=angleLerp(camYaw,P.heading+Math.PI,1-Math.pow(0.08,dt));
  }
  var cx=P.x+Math.sin(camYaw)*Math.cos(camPitch)*dist;
  var cz=P.z+Math.cos(camYaw)*Math.cos(camPitch)*dist;
  /* câmera encurta ANTES da parede: varre o raio do jogador até ela em
     passos curtos — passo largo pulava a parede fina da mansão e a câmera
     nascia do lado de fora, com o jogador escondido atrás da parede */
  for(var cs=0.14;cs<=1.001;cs+=0.07){
    var tx2=P.x+Math.sin(camYaw)*Math.cos(camPitch)*dist*cs;
    var tz2=P.z+Math.cos(camYaw)*Math.cos(camPitch)*dist*cs;
    if(pointInCollider(tx2,tz2,0.35)){
      var back=Math.max(0.14,cs-0.1);
      cx=P.x+Math.sin(camYaw)*Math.cos(camPitch)*dist*back;
      cz=P.z+Math.cos(camYaw)*Math.cos(camPitch)*dist*back;
      break;
    }
  }
  var cy=P.y+1.7+Math.sin(camPitch)*dist;
  cy=Math.max(cy,groundHeight(cx,cz)+1.7);
  /* morro no meio do caminho: câmera sobe em vez de ver por baixo do terreno */
  var midG=groundHeight((cx+P.x)/2,(cz+P.z)/2)+1.35;
  if(cy<midG)cy=midG;
  var k=1-Math.pow(0.0000001,dt);
  camPos.x=lerp(camPos.x,cx,k);camPos.y=lerp(camPos.y,cy,k);camPos.z=lerp(camPos.z,cz,k);
  camera.position.copy(camPos);
  /* tremida do terreno: cada superfície vibra do seu jeito, amarrada à distância percorrida */
  if(P.started&&P.speed>1.5){
    var surf=P.surface||surfaceAt(P.x,P.z);
    var vib={asphalt:[0.01,5.2],sidewalk:[0.02,6.4],sand:[0.016,1.4],grass:[0.022,3.6],pier:[0.02,11]}[surf];
    var amp=vib[0]*clamp(P.speed/22,0,1)*(P.inCar?1:0.5);
    camera.position.y+=Math.sin(P.odo*vib[1])*amp;
    camera.position.x+=Math.sin(P.odo*vib[1]*0.83+1.3)*amp*0.6;
    camera.position.z+=Math.cos(P.odo*vib[1]*0.71+0.6)*amp*0.45;
  }
  /* tremida de batida: suave e com rolamento, nada de jitter aleatório */
  if(P.shake>0.01){
    camera.position.x+=Math.sin(time*47)*P.shake*0.20;
    camera.position.y+=Math.sin(time*39+1.7)*P.shake*0.16;
    camera.position.z+=Math.cos(time*43+0.5)*P.shake*0.13;
    P.shake*=Math.pow(0.0018,dt);
  }
  camera.lookAt(target);
  if(P.shake>0.01)camera.rotation.z+=Math.sin(time*43)*P.shake*0.035;
  /* em pé: FOV maior compensa a tela estreita (enxerga os lados sem deitar) */
  var targetFov=aiming?(portrait?58:49):((P.inCar&&P.speed>26?66:58)+(portrait?14:0));
  if(Math.abs(camera.fov-targetFov)>0.1){camera.fov=lerp(camera.fov,targetFov,0.06);camera.updateProjectionMatrix();}
  /* shadow follows player, na direção do sol/lua do ciclo */
  var ld=(typeof DAY!=='undefined')?DAY.lightDir:{x:0.88,y:0.4,z:-0.38};
  sunLight.position.set(P.x+ld.x*230,P.y+Math.max(ld.y,0.16)*230,P.z+ld.z*230);
  sunLight.target.position.set(P.x,P.y,P.z);
}
var mapCtx=$('minimap').getContext('2d');
function drawMinimap(time){
  var S=264,scale=S/415; /* zoom fechado: atravessar a cidade parece viagem */
  mapCtx.clearRect(0,0,S,S);
  mapCtx.fillStyle='#3d7a44';mapCtx.fillRect(0,0,S,S);
  function mx(x){return S/2+(x-P.x)*scale;}
  function mz(z){return S/2+(z-P.z)*scale;}
  function polyPath(poly){mapCtx.beginPath();poly.forEach(function(p,i){if(i===0)mapCtx.moveTo(mx(p[0]),mz(p[1]));else mapCtx.lineTo(mx(p[0]),mz(p[1]));});mapCtx.closePath();}
  function linePath(pts){mapCtx.beginPath();pts.forEach(function(p,i){if(i===0)mapCtx.moveTo(mx(p[0]),mz(p[1]));else mapCtx.lineTo(mx(p[0]),mz(p[1]));});}
  /* mar + baía (azul da legenda) */
  mapCtx.fillStyle='#1466a8';polyPath(SEA_POLY);mapCtx.fill();polyPath(BAY_POLY);mapCtx.fill();
  /* rio sinuoso */
  mapCtx.strokeStyle='#2a8fc4';mapCtx.lineWidth=7*scale+1.5;mapCtx.lineCap='round';mapCtx.lineJoin='round';
  RIVERS.forEach(function(r){linePath(r);mapCtx.stroke();});
  /* cidade (azul claro) + praias/ilha (areia) */
  mapCtx.fillStyle='#a9c6de';polyPath(CITY_POLY);mapCtx.fill();
  mapCtx.fillStyle='#f2cf9a';polyPath(PENINSULA_POLY);mapCtx.fill();polyPath(ISLAND_POLY);mapCtx.fill();
  mapCtx.strokeStyle='#2e7fd8';mapCtx.lineWidth=1.8;polyPath(CITY_POLY);mapCtx.stroke();
  /* regiões do norte: parque, vila, condomínio, Porto Alto + lago */
  if(typeof EXP_REGIONS!=='undefined'){
    var fills={parque:'#2e9a4e',vila:'#c8a468',condo:'#7ac88a',porto:'#8a94a8'};
    EXP_REGIONS.forEach(function(r){
      mapCtx.fillStyle=fills[r.id];
      mapCtx.fillRect(mx(r.x0),mz(r.z0),(r.x1-r.x0)*scale,(r.z1-r.z0)*scale);
    });
    mapCtx.fillStyle='#1e8ad8';
    mapCtx.beginPath();
    mapCtx.ellipse(mx(EXP_LAKE.x),mz(EXP_LAKE.z),EXP_LAKE.rx*scale,EXP_LAKE.rz*scale,0,0,6.29);
    mapCtx.fill();
    EXP_ROADS.forEach(function(rd){
      mapCtx.strokeStyle=rd.dirt?'#a8845c':'#45455c';
      mapCtx.lineWidth=Math.max(2,rd.w*scale);
      mapCtx.lineCap='round';mapCtx.lineJoin='round';
      linePath(rd.pts);mapCtx.stroke();
    });
    mapCtx.font='900 11px "Arial Narrow", sans-serif';mapCtx.textAlign='center';
    EXP_REGIONS.forEach(function(r){
      var lx=mx((r.x0+r.x1)/2),lz=mz((r.z0+r.z1)/2);
      if(lx<24||lx>S-24||lz<16||lz>S-16)return;
      mapCtx.fillStyle='rgba(6,10,24,.72)';
      var w=mapCtx.measureText(r.name).width+10;
      mapCtx.fillRect(lx-w/2,lz-9,w,17);
      mapCtx.fillStyle='#ffffff';mapCtx.fillText(r.name,lx,lz+4);
    });
  }
  /* ruas e rodovias curvas */
  mapCtx.strokeStyle='#45455c';mapCtx.lineWidth=Math.max(2,ROAD_W*scale);
  ROAD_SEGMENTS.forEach(function(sg){
    if(sg.curve){linePath(sg.curve);mapCtx.stroke();}
    else{mapCtx.beginPath();mapCtx.moveTo(mx(sg.x1),mz(sg.z1));mapCtx.lineTo(mx(sg.x2),mz(sg.z2));mapCtx.stroke();}
  });
  /* limite do mapa (vermelho) + parede invisível (tracejado) */
  mapCtx.strokeStyle='#d8342c';mapCtx.lineWidth=2.2;polyPath(MAP_LIMIT);mapCtx.stroke();
  mapCtx.strokeStyle='rgba(20,20,30,.85)';mapCtx.lineWidth=1.8;mapCtx.setLineDash([5,4]);
  linePath([[-98,186],[-98,203],[388,203],[388,-78]]);mapCtx.stroke();
  linePath([[-444,-118],[-360,-172],[-260,-188],[-170,-184],[-40,-174],[80,-164],[180,-148],[248,-106]]);mapCtx.stroke();
  linePath([[-444,30],[-392,125],[-302,190],[-216,218]]);mapCtx.stroke();
  mapCtx.setLineDash([]);
  /* marcadores das missões secundárias (número no mapa) */
  SIDE_DEFS.forEach(function(def){
    if(SIDE.done[def.id]||SIDE.active===def.id)return;
    var mk=SIDE.markers[def.id];if(!mk)return;
    var sx2=clamp(mx(mk.x),14,S-14),sz2=clamp(mz(mk.z),14,S-14);
    mapCtx.fillStyle='#ff2e88';mapCtx.beginPath();mapCtx.arc(sx2,sz2,9,0,6.29);mapCtx.fill();
    mapCtx.strokeStyle='#ffd23e';mapCtx.lineWidth=2;mapCtx.stroke();
    mapCtx.fillStyle='#fff';mapCtx.font='900 12px "Arial Narrow", sans-serif';mapCtx.textAlign='center';
    mapCtx.fillText(String(def.id),sx2,sz2+4);
  });
  /* carro da Lúcia (rosa) e supercarro (dourado) */
  if(P.inCar!==heroCar){
    mapCtx.fillStyle='#ff7ab8';mapCtx.beginPath();
    mapCtx.arc(clamp(mx(heroCar.x),12,S-12),clamp(mz(heroCar.z),12,S-12),5.5,0,6.29);mapCtx.fill();
    mapCtx.strokeStyle='#fff';mapCtx.lineWidth=1.6;mapCtx.stroke();
  }
  /* teu ultimo carro (ciano com C): nunca mais perder o carro sem saber onde */
  if(P.lastCar&&P.inCar!==P.lastCar&&P.lastCar!==heroCar&&!P.lastCar.wrecked){
    var cx3=clamp(mx(P.lastCar.x),13,S-13),cz3=clamp(mz(P.lastCar.z),13,S-13);
    mapCtx.fillStyle='#19d3ff';mapCtx.beginPath();mapCtx.arc(cx3,cz3,8,0,6.29);mapCtx.fill();
    mapCtx.strokeStyle='#fff';mapCtx.lineWidth=2;mapCtx.stroke();
    mapCtx.fillStyle='#06283d';mapCtx.font='900 11px Arial';mapCtx.textAlign='center';
    mapCtx.fillText('C',cx3,cz3+4);
  }
  if(SIDE.supercar&&P.inCar!==SIDE.supercar){
    mapCtx.fillStyle='#ffd23e';mapCtx.beginPath();
    mapCtx.arc(clamp(mx(SIDE.supercar.x),12,S-12),clamp(mz(SIDE.supercar.z),12,S-12),6.5,0,6.29);mapCtx.fill();
    mapCtx.strokeStyle='#fff';mapCtx.lineWidth=1.8;mapCtx.stroke();
  }
  /* objective */
  var t=(SIDE.active&&SIDE.obj)?SIDE.obj:currentMission().target();
  var ox=clamp(mx(t.x),16,S-16),oz=clamp(mz(t.z),16,S-16);
  var pulse=7+Math.sin(time*6)*2.4;
  mapCtx.fillStyle='#ffd23e';
  mapCtx.beginPath();mapCtx.arc(ox,oz,pulse,0,6.29);mapCtx.fill();
  mapCtx.strokeStyle='#fff';mapCtx.lineWidth=2.4;mapCtx.stroke();
  /* bombas de combustível (⛽) */
  if(typeof FUEL_PUMPS!=='undefined'){
    mapCtx.font='900 13px Arial';mapCtx.textAlign='center';
    FUEL_PUMPS.forEach(function(pump){
      if(!pump.alive)return;
      var px2=mx(pump.x),pz2=mz(pump.z);
      if(px2<8||px2>S-8||pz2<8||pz2>S-8)return;
      mapCtx.fillStyle='#ff8a3e';mapCtx.beginPath();mapCtx.arc(px2,pz2,7,0,6.29);mapCtx.fill();
      mapCtx.fillStyle='#fff';mapCtx.fillText('⛽',px2,pz2+4.5);
    });
  }
  /* polícia a pé piscando */
  if(typeof footCops!=='undefined'&&P.wanted>0){
    footCops.forEach(function(cop){
      if(cop.state!=='cop')return;
      var cx2=mx(cop.mesh.position.x),cz2=mz(cop.mesh.position.z);
      if(cx2<8||cx2>S-8||cz2<8||cz2>S-8)return;
      mapCtx.fillStyle=Math.floor(time*3.4)%2?'#ff3b30':'#2a6ad8';
      mapCtx.beginPath();mapCtx.arc(cx2,cz2,5,0,6.29);mapCtx.fill();
      mapCtx.strokeStyle='#fff';mapCtx.lineWidth=1.5;mapCtx.stroke();
    });
  }
  /* police */
  police.forEach(function(c){
    mapCtx.fillStyle=Math.floor(time*4)%2?'#ff2244':'#3388ff';
    mapCtx.beginPath();mapCtx.arc(mx(c.x),mz(c.z),5.5,0,6.29);mapCtx.fill();
    mapCtx.strokeStyle='#fff';mapCtx.lineWidth=1.6;mapCtx.stroke();
  });
  /* partner */
  if(!P.inCar){
    mapCtx.fillStyle='#2effc4';
    mapCtx.beginPath();mapCtx.arc(mx(P.partner.position.x),mz(P.partner.position.z),4.6,0,6.29);mapCtx.fill();
  }
  /* player arrow */
  mapCtx.save();
  mapCtx.translate(S/2,S/2);
  mapCtx.rotate(Math.atan2(Math.sin(P.heading),-Math.cos(P.heading)));
  mapCtx.fillStyle='#ffffff';
  mapCtx.strokeStyle='#ff2e88';mapCtx.lineWidth=2.4;
  mapCtx.beginPath();mapCtx.moveTo(0,-11);mapCtx.lineTo(7.5,8);mapCtx.lineTo(0,4);mapCtx.lineTo(-7.5,8);mapCtx.closePath();
  mapCtx.fill();mapCtx.stroke();
  mapCtx.restore();
  /* norte: letra N fixa no topo do minimapa (diretor) — marca o norte
     do game, mas ninguém chega lá: encostou no limite, reset pra mansão */
  mapCtx.save();
  mapCtx.beginPath();mapCtx.arc(S/2,23,17,0,6.29);
  mapCtx.fillStyle='rgba(10,2,28,.85)';mapCtx.fill();
  mapCtx.strokeStyle='#ffd23e';mapCtx.lineWidth=2.6;mapCtx.stroke();
  mapCtx.beginPath();mapCtx.moveTo(S/2,1.5);mapCtx.lineTo(S/2-5.5,10);mapCtx.lineTo(S/2+5.5,10);mapCtx.closePath();
  mapCtx.fillStyle='#ffd23e';mapCtx.fill();
  mapCtx.fillStyle='#fff';mapCtx.font='900 22px "Arial Narrow", sans-serif';
  mapCtx.textAlign='center';mapCtx.textBaseline='middle';
  mapCtx.fillText('N',S/2,24);
  mapCtx.restore();
}
/* ---- HUD da Lúcia: dinheiro (sup. direito), arma atual (sup. esquerdo)
   e vida (inf. esquerdo, só aparece ao tomar dano) — PC e celular ---- */
var phHealthTimer=null;
function updatePlayerHud(){
  var moneyEl=$('phMoneyVal');if(!moneyEl)return;
  moneyEl.textContent=sideMoney(Math.max(0,Math.round(P.money)));
  var kind=(typeof currentWeapon==='function')?currentWeapon():'punho';
  var w=(typeof WEAPONS!=='undefined')?WEAPONS[kind]:null;
  $('phWeaponName').textContent=w?(w.icon+' '+w.name+(kind==='punho'?'':' • '+w.ammo))
    :(P.char==='luna'?'✊ DESARMADA':'✊ DESARMADO');
  var hp=clamp(P.health,0,100);
  $('phHealthName').textContent='❤ '+(P.char==='luna'?'LÚCIA':'JASON');
  $('phHealthVal').textContent=Math.round(hp)+'%';
  var fill=$('phHealthFill');
  fill.style.width=hp+'%';
  fill.className=hp<=25?'crit':(hp<=50?'low':'');
  /* nível de procurado na interface (some quando a ficha tá limpa) */
  var wantedEl=$('phWanted');
  if(wantedEl){
    wantedEl.classList.toggle('show',P.wanted>0);
    var flashing=policeHiddenT>3&&P.wanted>0&&Math.floor(elapsed*2)%2===0;
    var stars='';
    for(var i=0;i<6;i++)stars+='<span class="'+(i<P.wanted&&!flashing?'lit':'')+'">★</span>';
    if($('phStars').innerHTML!==stars)$('phStars').innerHTML=stars;
  }
  var clockEl=$('phClockVal');
  if(clockEl){
    var hh=Math.floor(gameMinutes/60)%24,mm=Math.floor(gameMinutes%60);
    var icon=(typeof DAY!=='undefined'&&DAY.night>0.55)?'☾':((typeof DAY!=='undefined'&&DAY.sunset>0.45)?'◐':'☀');
    clockEl.textContent=(hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm+' • '+
      ((typeof DAY!=='undefined')?DAY.phase:'TARDE')+' '+icon;
  }
}
function showHealthBar(){
  var bar=$('phHealth');if(!bar)return;
  updatePlayerHud(); /* largura/cor novas já na subida, sem esperar o HUD */
  bar.classList.add('show');
  bar.classList.remove('hit');void bar.offsetWidth;bar.classList.add('hit');
  if(phHealthTimer)clearTimeout(phHealthTimer);
  phHealthTimer=setTimeout(function(){bar.classList.remove('show');bar.classList.remove('hit');},4000);
}
var lastHudT=-1;
function updateHUD(time){
  if(time-lastHudT<Math.max(quality().hud,PERF.hud))return;lastHudT=time;
  updatePlayerHud(); /* dinheiro/arma/vida valem no PC e no celular */
  drawMinimap(time); /* minimapa com o N do norte no PC E no celular */
  if(IS_TOUCH)return; /* celular: sem o #hud antigo, só joystick + HUD da Lúcia */
  var hh=Math.floor(gameMinutes/60)%24,mm=Math.floor(gameMinutes%60);
  $('clock').textContent=(hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm;
  var stars='';
  var flashing=policeHiddenT>3&&P.wanted>0&&Math.floor(time*2)%2===0;
  for(var i=0;i<6;i++)stars+='<span class="'+(i<P.wanted&&!flashing?'lit':'')+'">★</span>';
  $('stars').innerHTML=stars;
  $('money').textContent='$ '+String(Math.max(0,P.money)).padStart(8,'0');
  $('hpFill').style.width=clamp(P.health,0,100)+'%';
  $('arFill').style.width=clamp(P.armor,0,100)+'%';
  $('weapon').textContent=P.inCar?('🚗 '+(P.inCar.super?'SUPERCARRO':P.inCar===heroCar?'CARRO DA LÚCIA':P.inCar.type==='sport'?'ESPORTIVO':P.inCar.type==='taxi'?'TÁXI':P.inCar.type==='pickup'?'CAMINHONETE':'SEDÃ')):(SIDE.weapon?('🔫 '+SIDE_WEAPONS[SIDE.weapon].name):'✊ DESARMADO');
  /* context hint */
  var hint=$('hint');
  if(P.bustedTimer>0.4){/* set in police update */}
  else if(!P.inCar&&typeof carEnterState==='function'&&carEnterState().show&&!carEnterState().reason){
    hint.style.display='block';
    hint.innerHTML=carEnterState().car===heroCar
      ?'Aperte <b>E</b> pra pegar o <b>carro da Lúcia</b> 💗'
      :'Aperte <b>ENTRAR</b> (E) para pegar o carro';
  }else hint.style.display='none';
}

/* ================= ambient animation ================= */
var ambientFrame=0;
function updateAmbient(dt,time){
  ambientFrame++;
  grassTimeUniform.value=time; /* vento na grama 3D */
  /* sea waves (ritmo conforme a qualidade) */
  if(ambientFrame%(PERF.weak?8:(PERF.mid?5:quality().sea))===0){
    var pos=sea.geometry.attributes.position;
    for(var i=0;i<pos.count;i++){
      var x=seaBase[i*3],y=seaBase[i*3+1];
      pos.setZ(i,Math.sin(x*0.045+time*1.15)*0.11+Math.cos(y*0.03+time*0.8)*0.08);
    }
    pos.needsUpdate=true;
  }
  foamMat.opacity=0.62+Math.sin(time*1.4)*0.18;
  foamTex.offset.y=(time*0.014)%1;
  waterTex.offset.x=(time*0.008)%1;waterTex.offset.y=(time*0.013)%1;
  waterNormTex.offset.x=(time*-0.011)%1;waterNormTex.offset.y=(time*0.017)%1;
  if(skyMat.uniforms&&skyMat.uniforms.uTime)skyMat.uniforms.uTime.value=time;
    boats.forEach(function(b,i){
    b.position.y=-0.42+Math.sin(time*0.9+i*1.7)*0.16;
    b.rotation.z=Math.sin(time*0.7+i)*0.045;
  });
  fountainJet.scale.y=1+Math.sin(time*5)*0.13;
  fountainJet.rotation.y+=dt*1.6;
  if(typeof fountainSpray!=='undefined'){
    var fpos=fountainSpray.pts.geometry.attributes.position;
    for(var fi2=0;fi2<fountainSpray.n;fi2++){
      var ft=(time*0.5+fountainSpray.seeds[fi2*2])%1;
      var fang=fountainSpray.seeds[fi2*2+1];
      var fr=ft*4.7;
      fpos.setXYZ(fi2,PLAZA.x+Math.cos(fang)*fr,1.35+Math.sin(ft*Math.PI)*4.3,PLAZA.z+Math.sin(fang)*fr);
    }
    fpos.needsUpdate=true;
  }
  beacons.forEach(function(b,i){
    var bon=Math.sin(time*2.4+i*1.3)>0;
    b.material.color.setHex(bon?0xff2244:0x550011).multiplyScalar(bon?2.2:1);
  });
  trafficLights.forEach(function(tl){
    var ph=(time+tl.off)%9,active=ph<4?'green':(ph<5?'yellow':'red');
    ['red','yellow','green'].forEach(function(k){
      if(k===active)tl.lamps[k].mesh.material.color.setHex(tl.lamps[k].on).multiplyScalar(1.9);
      else tl.lamps[k].mesh.material.color.setHex(0x1a1a22);
    });
  });
  markerRing.scale.setScalar(1+Math.sin(time*4.5)*0.09);
  markerIcon.rotation.y+=dt*2.6;
  markerIcon.position.y=4.2+Math.sin(time*2.6)*0.45;
  markerBeam.material.opacity=0.46+Math.sin(time*3.4)*0.12;markerBeam.rotation.y+=dt*0.7;
  /* ITEM 06: céu e nuvens acompanham a câmera (Porto Alto fica a
     ~1,7 km do centro antigo; sem isso a frente do tempo sumia lá).
     A deriva usa o mesmo vento do ciclo: tempestade empurra a nuvem. */
  skyDome.position.copy(camera.position);
  cloudGroup.position.set(camera.position.x,0,camera.position.z);
  var cloudWind=(typeof WEATHER!=='undefined')?WEATHER.gust:0.22;
  cloudClusters.forEach(function(cl){
    cl.group.position.x+=cl.speed*(0.55+cloudWind*1.8)*dt;
    cl.group.position.z+=cl.speed*cloudWind*0.38*dt;
    if(cl.group.position.x>760)cl.group.position.x=-760;
    if(cl.group.position.z>760)cl.group.position.z=-760;
    cl.group.position.y=cl.baseY+Math.sin(time*0.11+cl.phase)*2.2;
  });
  updateDayCycle(dt); /* ciclo completo dia→noite em 10 minutos reais */
}
