/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 24
   Rodada extra do diretor de 2026-12-25 (itens 26–30 da lista,
   adiantando o dia 26/12):
     ITEM 26 — ambulância e bombeiro respondendo a ocorrências
     ITEM 27 — fogo com chama, fumaça, faísca e luz tremulando
     ITEM 28 — explosão com onda de choque, poeira e destroço
     ITEM 29 — tiro com clarão, cápsula ejetando e furo no alvo
     ITEM 30 — recuo por arma e mira balançando (respiração)
   Carregado pelo index.html depois do 23 (escopo global).
   Só muda o que o diretor pediu: nada de sistema fora da lista.
   Sons: só amostras REAIS já existentes (siren.mp3 com Doppler
   próprio por unidade, boom.mp3, crash.mp3 em fatia curtinha
   pra cápsula caindo) — nenhum som sintetizado novo; as exceções
   autorizadas continuam só motor por RPM e buzina.
   A direção pendente de arma em primeira pessoa dentro do carro
   NÃO foi decidida aqui: o efeito entra no tiro atual (a pé),
   sem mudar essa regra e sem botão de mira novo no celular.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
/* escala de partículas por detalhe/aparelho: PC ALTO/ULTRA cheio,
   mobile reduzido sem travar, experimental no máximo empurra */
function ecFxScale(detail,mobile,weak,mode){
  var base={baixo:0.45,medio:0.72,alto:1,ultra:1.28}[detail];
  if(base===undefined)base=mobile?0.55:1; /* auto */
  if(weak)base=Math.min(base,0.42);
  if(mode==='max')base*=1.35;
  if(mode==='off')base*=0.5;
  return base;
}
function ecMode(){
  return(typeof SETTINGS!=='undefined'&&SETTINGS.emergencyLife)||'auto';
}
function ecDetail(){
  return(typeof SETTINGS!=='undefined'&&SETTINGS.detail)||'auto';
}
function ecScale(){
  return ecFxScale(ecDetail(),!!(typeof PERF!=='undefined'&&PERF.mobile),
    !!(typeof PERF!=='undefined'&&PERF.weak),ecMode());
}
/* queda da onda de choque: 1 no centro, 0 na borda do raio */
function ecBlastFalloff(d,radius){
  if(radius<=0)return 0;
  var k=1-d/radius;
  return k<=0?0:Math.pow(k,1.35);
}
/* Doppler da sirene real: aproxima sobe o tom, afasta desce.
   relVel>0 = unidade chegando perto do jogador (m/s). */
function ecSirenDoppler(relVel,baseRate){
  return clamp((baseRate||1)*(1+clamp(relVel,-24,24)/343),0.86,1.16);
}
/* perfil de recuo por arma: chute de câmera, subida acumulada
   no tiro contínuo, balanço da mira e abertura do cone */
function ecRecoilProfile(weapon){
  return{
    pistola:{kick:0.0075,climb:0.55,sway:1,bloom:0.55,shell:1},
    fuzil:{kick:0.0052,climb:1.5,sway:1.18,bloom:1,shell:1.25},
    doze:{kick:0.021,climb:0.4,sway:1.35,bloom:1.7,shell:0.8}
  }[weapon]||{kick:0.006,climb:0.8,sway:1,bloom:0.8,shell:1};
}
/* balanço da mira: respiração (senos somados, sem enjoar) +
   tremida de andar. Parado mirando = quase nada; andando sem
   mirar = balanço legível. Devolve pixels na tela. */
function ecSwayOffset(t,weapon,moving,aiming,cover){
  var prof=ecRecoilProfile(weapon);
  var amp=prof.sway*(aiming?2.6:5.2)*(moving?1.9:1)*(cover?0.55:1);
  return{
    x:(Math.sin(t*1.35)+Math.sin(t*2.71+1.3)*0.45)*amp*0.62,
    y:(Math.sin(t*1.02+0.6)+Math.sin(t*3.17)*0.35)*amp*0.5
  };
}
/* material do impacto pelo tipo de alvo/superfície do jogo */
function ecImpactMaterial(kind,surface){
  if(kind==='car'||kind==='pump')return'metal';
  if(kind==='prop')return'wood';
  if(surface==='pier')return'wood';
  if(surface==='sidewalk')return'concrete';
  if(surface==='grass'||surface==='sand')return'ground';
  return'asphalt';
}
/* ocorrência coerente: ferido chama ambulância, fogo/explosão
   chama bombeiro — nunca o contrário, nunca polícia */
function ecDispatchKind(event){
  if(event==='hurt'||event==='runover'||event==='shot')return'medical';
  if(event==='fire'||event==='explosion')return'fire';
  return null;
}
/* fogo contido: intensidade alvo pelo combustível restante */
function ecFireTarget(fuel,wet){
  if(fuel<=0)return 0;
  return clamp(0.35+fuel/16,0.35,1)*(wet?0.45:1);
}

var EC={fires:[],units:[],shells:[],decals:[],debris:[],flashes:[],
  fireLights:[],flashLight:null,scanT:0,cdMedical:0,cdFire:0,
  recoil:{pitchDebt:0,yawDebt:0,bloom:0,lastShot:-9},
  sway:{x:0,y:0},hurtToastT:0,built:false};

function ecNearPlayer(x,z,maxD){
  return dist2d(x,z,P.x,P.z)<(maxD||150);
}
function ecSound(name,x,z,baseVol,rate,maxDur){
  if(typeof playSample!=='function')return;
  var d=dist2d(x,z,P.x,P.z);
  if(d>80)return;
  var vol=baseVol*clamp(1-d/80,0,1);
  if(vol<0.012)return;
  if(P.inCar)vol*=0.55;
  playSample(name,vol,false,0.01,0,rate||1,maxDur||0);
}

/* ============================================================
   ITEM 27 — FOGO: CHAMA, FUMAÇA, FAÍSCA E LUZ TREMULANDO
   Foco de fogo com combustível: chama animada (partícula
   aditiva subindo e encolhendo), fumaça que sobe e escurece,
   faísca com gravidade, luz tremulando no entorno, marca de
   queimado no chão, propagação contida pra carro/prop vizinho
   e extinção coerente (combustível acaba, chuva abafa, água
   do bombeiro apaga). Dano visível: jogador perto se queima,
   pedestre foge, carro vizinho esquenta até pegar fogo.
   ============================================================ */
var _ecScorchTex=null;
function ecScorchTexture(){
  if(_ecScorchTex)return _ecScorchTex;
  _ecScorchTex=canvasTex(128,128,function(g){
    g.clearRect(0,0,128,128);
    var grad=g.createRadialGradient(64,64,4,64,64,62);
    grad.addColorStop(0,'rgba(8,6,6,0.92)');
    grad.addColorStop(0.55,'rgba(16,12,10,0.72)');
    grad.addColorStop(0.85,'rgba(30,24,20,0.34)');
    grad.addColorStop(1,'rgba(30,24,20,0)');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
    for(var i=0;i<26;i++){ /* respingo de fuligem */
      var a=Math.random()*6.28,r=18+Math.random()*42;
      g.fillStyle='rgba(10,8,8,'+(0.25+Math.random()*0.4).toFixed(2)+')';
      g.beginPath();g.arc(64+Math.sin(a)*r,64+Math.cos(a)*r,2+Math.random()*6,0,6.29);g.fill();
    }
  });
  _ecScorchTex.wrapS=_ecScorchTex.wrapT=THREE.ClampToEdgeWrapping;
  return _ecScorchTex;
}
function ecMaxFires(){return PERF.weak?3:(PERF.mobile?4:6);}
function startFire(x,z,opts){
  opts=opts||{};
  /* foco perto de outro funde: não vira tapete de fogo */
  for(var i=0;i<EC.fires.length;i++){
    var f=EC.fires[i];
    if(dist2d(f.x,f.z,x,z)<Math.max(2.4,f.r*1.3)){
      f.fuel=Math.max(f.fuel,opts.fuel||10);
      f.r=Math.max(f.r,opts.r||1.6);
      if(opts.car)f.car=opts.car;
      if(opts.pump)f.pump=opts.pump;
      return f;
    }
  }
  if(EC.fires.length>=ecMaxFires()){
    /* cheio: alimenta o mais perto em vez de criar outro */
    var best=null,bd=1e9;
    EC.fires.forEach(function(f2){
      var d=dist2d(f2.x,f2.z,x,z);if(d<bd){bd=d;best=f2;}
    });
    if(best)best.fuel=Math.max(best.fuel,opts.fuel||10);
    return best;
  }
  var y=groundHeight(x,z);
  var scorch=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:ecScorchTexture(),transparent:true,
      opacity:0,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  scorch.rotation.x=-Math.PI/2;scorch.rotation.z=rand(0,6.28);
  scorch.position.set(x,y+0.05,z);scorch.renderOrder=2;
  scene.add(scorch);
  var fire={x:x,z:z,y:y,r:opts.r||1.6,fuel:opts.fuel||12,
    intensity:0.12,car:opts.car||null,pump:opts.pump||null,
    acc:0,smokeAcc:0,sparkAcc:0,spreadCd:rand(1,2.4),heatCd:0,
    scorch:scorch,seed:rand(0,40),hosed:0,announced:false};
  EC.fires.push(fire);
  return fire;
}
function ecFireAt(x,z,maxD){
  var best=null,bd=maxD||6;
  EC.fires.forEach(function(f){
    var d=dist2d(f.x,f.z,x,z);
    if(d<bd&&f.intensity>0.08){bd=d;best=f;}
  });
  return best;
}
function ecEnsureFireLights(){
  if(EC.fireLights.length)return;
  var n=PERF.weak?1:(PERF.mobile?1:3);
  for(var i=0;i<n;i++){
    var li=new THREE.PointLight(0xff7a2e,0,26,1.7);
    li.visible=false;scene.add(li);EC.fireLights.push(li);
  }
}
function ecUpdateFires(dt,time){
  ecEnsureFireLights();
  var scale=ecScale();
  var rain=(typeof RAIN!=='undefined'&&RAIN)?RAIN.intensity||0:0;
  /* carro pegando fogo / destroço / bomba destruída ganham foco */
  EC.scanT-=dt;
  if(EC.scanT<=0){
    EC.scanT=0.45;
    cars.forEach(function(c){
      if(c.burning>0&&ecNearPlayer(c.x,c.z,130))
        startFire(c.x,c.z,{r:1.9,fuel:14,car:c});
    });
    if(typeof FUEL_PUMPS!=='undefined')FUEL_PUMPS.forEach(function(pump){
      if(!pump.alive&&ecNearPlayer(pump.x,pump.z,130))
        startFire(pump.x,pump.z,{r:1.5,fuel:16,pump:pump});
    });
    /* ocorrência de incêndio forte perto chama o bombeiro (26) */
    EC.fires.forEach(function(f){
      if(f.intensity>0.62&&ecNearPlayer(f.x,f.z,120))
        ecDispatch('fire',f.x,f.z,{fire:f});
    });
  }
  for(var i=EC.fires.length-1;i>=0;i--){
    var f=EC.fires[i];
    if(f.car){f.x=f.car.x;f.z=f.car.z;f.y=groundHeight(f.x,f.z);
      if(f.car.burning>0)f.fuel=Math.max(f.fuel,6);}
    if(f.pump&&!f.pump.alive)f.fuel=Math.max(f.fuel,5);
    var wet=rain>0.45||f.hosed>0;
    var target=ecFireTarget(f.fuel,wet);
    f.intensity=lerp(f.intensity,target,1-Math.pow(0.06,dt));
    f.fuel-=dt*(0.55+f.intensity*0.8)*(wet?2.1:1);
    f.hosed=Math.max(0,f.hosed-dt);
    var dPlayer=dist2d(f.x,f.z,P.x,P.z);
    var near=dPlayer<95;
    if(f.scorch){
      var ss=f.r*(2.6+f.intensity*1.6);
      f.scorch.scale.set(ss,ss,1);
      f.scorch.position.set(f.x,groundHeight(f.x,f.z)+0.05,f.z);
      f.scorch.material.opacity=Math.min(0.92,f.scorch.material.opacity+dt*0.25);
    }
    if(near&&f.intensity>0.03){
      var windX=(typeof WEATHER!=='undefined'&&WEATHER)?WEATHER.windX*0.35:0;
      var windZ=(typeof WEATHER!=='undefined'&&WEATHER)?WEATHER.windZ*0.35:0;
      /* chama: língua aditiva que nasce larga e sobe estreitando */
      f.acc+=dt*26*f.intensity*scale;
      while(f.acc>=1){
        f.acc-=1;
        var a=rand(0,6.28),rr=Math.sqrt(Math.random())*f.r*0.72;
        spawnPuff(f.x+Math.sin(a)*rr,f.y+rand(0.15,0.7),f.z+Math.cos(a)*rr,{
          color:pick([0xffd23e,0xffa02e,0xff6a1e,0xff4a1e,0xfff3c4]),
          size:rand(0.7,1.5)*(0.6+f.intensity*0.8),
          vx:windX+rand(-0.35,0.35),vy:rand(2.4,4.6)*(0.6+f.intensity*0.7),
          vz:windZ+rand(-0.35,0.35),life:rand(0.38,0.8),
          opacity:0.88,grow:0.55,additive:true,drag:0.72});
      }
      /* fumaça: sobe, cresce e escurece com a intensidade */
      f.smokeAcc+=dt*7.5*f.intensity*scale;
      while(f.smokeAcc>=1){
        f.smokeAcc-=1;
        var dark=f.intensity>0.55;
        spawnPuff(f.x+rand(-0.5,0.5)*f.r,f.y+1.1+f.intensity,f.z+rand(-0.5,0.5)*f.r,{
          color:f.hosed>0?0xe8ecef:(dark?pick([0x23232a,0x33333c,0x1c1c22])
            :pick([0x55555e,0x6a625a,0x44444e])),
          size:rand(1.1,2.1),vx:windX*1.7+rand(-0.3,0.3),
          vy:rand(2.2,3.8),vz:windZ*1.7+rand(-0.3,0.3),
          life:rand(1.8,3.4),opacity:0.5,grow:2.9,drag:0.62});
      }
      /* faísca estalando pra fora */
      f.sparkAcc+=dt*9*f.intensity*scale;
      while(f.sparkAcc>=1){
        f.sparkAcc-=1;
        var sa=rand(0,6.28);
        spawnPuff(f.x,f.y+rand(0.4,1.2),f.z,{
          color:0xffd98a,size:rand(0.1,0.24),
          vx:Math.sin(sa)*rand(1,3.4)+windX,vy:rand(2.5,5.5),
          vz:Math.cos(sa)*rand(1,3.4)+windZ,life:rand(0.4,0.95),
          opacity:1,grow:0.1,additive:true,grav:-11,drag:0.86});
      }
    }
    /* dano e reação: perto queima, longe assusta */
    if(f.intensity>0.25){
      if(P.started&&!P.dead&&dPlayer<f.r+1.7&&!P.inCar){
        damage(dt*16*f.intensity);
        P.shake=Math.max(P.shake,0.3);
        if(time>EC.hurtToastT){EC.hurtToastT=time+6;
          toast('🔥 FOGO!','Sai de perto das chamas, sócio!',2200);}
      }
      f.heatCd-=dt;
      if(f.heatCd<=0){
        f.heatCd=0.7;
        peds.forEach(function(ped){
          if(ped.densityOff||ped.state==='down')return;
          var d=dist2d(ped.mesh.position.x,ped.mesh.position.z,f.x,f.z);
          if(d<f.r+2.2)pedKnock(ped,f.x,f.z,3.4);
          else if(d<f.r+9&&ped.state==='walk')pedReact(ped,f.x,f.z,'flee');
        });
        /* calor danifica carro vizinho até ele pegar fogo */
        cars.forEach(function(c){
          if(c===f.car||c.wrecked||c.burning>0)return;
          var d=dist2d(c.x,c.z,f.x,f.z);
          if(d<f.r+3.4){
            c.health=Math.max(0,c.health-3.2*f.intensity);
            if(c.health<=0){c.burning=3.4;
              if(P.inCar===c)toast('🔥 CARRO PEGANDO FOGO!','O fogo do lado pegou no seu carro!',3000);
              else if(typeof fleeCarOccupants==='function')fleeCarOccupants(c);}
          }
        });
      }
      /* propagação contida: prop inflamável / carro encostado */
      f.spreadCd-=dt;
      if(f.spreadCd<=0){
        f.spreadCd=rand(1.1,2.2);
        if(f.intensity>0.55&&Math.random()<0.5){
          var lit=false;
          if(typeof PROPS!=='undefined'&&PROPS)PROPS.forEach(function(prop){
            if(lit||prop.state==='down')return;
            if((prop.type==='barrel'||prop.type==='crate')
                &&dist2d(prop.x,prop.z,f.x,f.z)<f.r+2.6){
              lit=true;
              if(prop.type==='barrel'&&Math.random()<0.55){
                explodeAt(prop.x,groundHeight(prop.x,prop.z)+0.7,prop.z,
                  6.5,62,{wanted:0});
                knockProp(prop,prop.x-f.x,prop.z-f.z,7,4.5);
              }else startFire(prop.x,prop.z,{r:1.1,fuel:9});
            }
          });
        }
      }
    }
    if(f.fuel<=0&&f.intensity<0.04){
      if(f.scorch){scene.remove(f.scorch);
        f.scorch.geometry.dispose();f.scorch.material.dispose();}
      EC.fires.splice(i,1);
    }
  }
  /* luz tremulando: pool pequeno pros focos mais perto */
  var sorted=EC.fires.slice().sort(function(a,b){
    return dist2d(a.x,a.z,P.x,P.z)-dist2d(b.x,b.z,P.x,P.z);});
  EC.fireLights.forEach(function(li,idx){
    var f=sorted[idx];
    if(!f||f.intensity<0.05||dist2d(f.x,f.z,P.x,P.z)>80){
      li.visible=false;li.intensity=0;return;
    }
    li.visible=true;
    li.position.set(f.x,f.y+1.5+f.intensity,f.z);
    var flick=0.78+0.22*Math.sin(time*23+f.seed*7)
      +0.14*Math.sin(time*41+f.seed*13);
    li.intensity=620*f.intensity*flick*(0.7+f.r*0.3);
    li.distance=20+f.r*7;
  });
}

/* ============================================================
   ITEM 28 — EXPLOSÃO: ONDA DE CHOQUE, POEIRA E DESTROÇO
   Entra POR CIMA do explodeAt que já existe (bola de fogo,
   dano, cadeia de bombas, câmera lenta e a regra aprovada de
   carro explodindo com o jogador dentro matar e virar
   destroço continuam intactos): clarão grande, anel de poeira
   rente ao chão, coluna de poeira, destroço voando com
   quique, empurrão da onda em quem está no anel externo,
   marca queimada e foco de fogo residual que chama o
   bombeiro. Tremida já escala com a distância no núcleo.
   ============================================================ */
var _ecFlashTex=null;
function ecFlashTexture(){
  if(_ecFlashTex)return _ecFlashTex;
  _ecFlashTex=canvasTex(128,128,function(g){
    g.clearRect(0,0,128,128);
    var grad=g.createRadialGradient(64,64,2,64,64,62);
    grad.addColorStop(0,'rgba(255,250,230,1)');
    grad.addColorStop(0.28,'rgba(255,214,120,0.92)');
    grad.addColorStop(0.58,'rgba(255,138,62,0.45)');
    grad.addColorStop(1,'rgba(255,90,46,0)');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
    g.strokeStyle='rgba(255,240,200,0.85)';g.lineWidth=5;g.lineCap='round';
    for(var i=0;i<8;i++){ /* pontas de estrela do clarão */
      var a=i/8*6.283+0.4;
      g.beginPath();g.moveTo(64+Math.sin(a)*16,64+Math.cos(a)*16);
      g.lineTo(64+Math.sin(a)*60,64+Math.cos(a)*60);g.stroke();
    }
  });
  _ecFlashTex.wrapS=_ecFlashTex.wrapT=THREE.ClampToEdgeWrapping;
  return _ecFlashTex;
}
function ecSpawnFlash(x,y,z,size,life){
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:ecFlashTexture(),
    transparent:true,opacity:1,depthWrite:false,
    blending:THREE.AdditiveBlending,rotation:rand(0,6.28)}));
  sp.position.set(x,y,z);sp.scale.set(size,size,1);sp.renderOrder=6;
  scene.add(sp);
  EC.flashes.push({sp:sp,t:0,life:life||0.13,size:size});
}
function ecUpdateFlashes(dt){
  for(var i=EC.flashes.length-1;i>=0;i--){
    var fl=EC.flashes[i];fl.t+=dt;
    var k=fl.t/fl.life;
    if(k>=1){scene.remove(fl.sp);fl.sp.material.dispose();
      EC.flashes.splice(i,1);continue;}
    var s=fl.size*(0.55+k*0.9);
    fl.sp.scale.set(s,s,1);
    fl.sp.material.opacity=1-k*k;
  }
}
function ecSpawnDebris(x,y,z,radius,power){
  var n=Math.round(clamp(power/9,6,16)*ecScale());
  var cap=PERF.mobile?22:40;
  for(var i=0;i<n&&EC.debris.length<cap;i++){
    var s=rand(0.09,0.34);
    var m=new THREE.Mesh(new THREE.BoxGeometry(s,s*rand(0.5,1),s),
      new THREE.MeshStandardMaterial({color:pick([0x2c2c34,0x4a423c,0x6a5a48,0x1c1c22]),
        roughness:.92}));
    m.castShadow=!PERF.weak;
    m.position.set(x+rand(-0.7,0.7),y+rand(0.2,1.4),z+rand(-0.7,0.7));
    scene.add(m);
    var a=rand(0,6.28),sp=rand(4,11)*clamp(power/100,0.6,1.4);
    EC.debris.push({mesh:m,vx:Math.sin(a)*sp,vy:rand(5,13),
      vz:Math.cos(a)*sp,wx:rand(-9,9),wz:rand(-9,9),t:0,rest:false});
  }
}
function ecUpdateDebris(dt){
  for(var i=EC.debris.length-1;i>=0;i--){
    var d=EC.debris[i];d.t+=dt;
    if(!d.rest){
      d.vy-=21*dt;
      d.mesh.position.x+=d.vx*dt;
      d.mesh.position.y+=d.vy*dt;
      d.mesh.position.z+=d.vz*dt;
      d.mesh.rotation.x+=d.wx*dt;d.mesh.rotation.z+=d.wz*dt;
      var gy=groundHeight(d.mesh.position.x,d.mesh.position.z)+0.12;
      if(d.mesh.position.y<gy){
        d.mesh.position.y=gy;
        if(Math.abs(d.vy)>2.4){d.vy*=-0.38;d.vx*=0.62;d.vz*=0.62;
          d.wx*=0.6;d.wz*=0.6;}
        else{d.rest=true;d.mesh.rotation.x=Math.round(d.mesh.rotation.x/1.57)*1.57;}
      }
    }
    if(d.t>7||dist2d(d.mesh.position.x,d.mesh.position.z,P.x,P.z)>160){
      scene.remove(d.mesh);d.mesh.geometry.dispose();
      d.mesh.material.dispose();EC.debris.splice(i,1);
    }
  }
}
function ecOnExplosion(x,y,z,radius,power,opts){
  opts=opts||{};
  var scale=ecScale();
  /* clarão + poeira rente ao chão + coluna escura */
  ecSpawnFlash(x,y+1.1,z,radius*1.55,0.16);
  var dustN=Math.round(16*scale);
  for(var i=0;i<dustN;i++){
    var a=rand(0,6.28);
    spawnPuff(x+Math.sin(a)*rand(0.5,2),groundHeight(x,z)+rand(0.25,0.9),
      z+Math.cos(a)*rand(0.5,2),{
        color:pick([0x9a8a76,0x7a6c5c,0xb09a80]),size:rand(1.6,3.2),
        vx:Math.sin(a)*rand(6,13),vy:rand(0.7,2.2),vz:Math.cos(a)*rand(6,13),
        life:rand(1.1,2.2),opacity:0.5,grow:2.6,drag:0.42});
  }
  for(var j=0;j<Math.round(8*scale);j++){
    spawnPuff(x+rand(-1.4,1.4),y+rand(1.5,4),z+rand(-1.4,1.4),{
      color:pick([0x2c2c34,0x3e3a36,0x55483e]),size:rand(2.4,4.4),
      vx:rand(-1.2,1.2),vy:rand(3.4,6.2),vz:rand(-1.2,1.2),
      life:rand(2.4,4.2),opacity:0.58,grow:2.7,drag:0.55});
  }
  /* anel de poeira da onda, mais lento e rente ao chão */
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.34,8,44),
    new THREE.MeshBasicMaterial({color:0xcbb59a,transparent:true,
      opacity:0.4,depthWrite:false}));
  ring.rotation.x=Math.PI/2;
  ring.position.set(x,groundHeight(x,z)+0.55,z);ring.renderOrder=3;
  scene.add(ring);
  shockwaves.push({mesh:ring,t:0,radius:radius*2.1,dust:true});
  ecSpawnDebris(x,y,z,radius,power);
  /* onda empurra quem está no anel externo (o núcleo já derrubou) */
  var pd=dist2d(P.x,P.z,x,z);
  if(P.started&&!P.dead&&!P.inCar&&pd>radius*0.55&&pd<radius*1.65&&pd>0.1){
    var push=ecBlastFalloff(pd,radius*1.65)*5.2;
    P.x+=(P.x-x)/pd*push*0.55;P.z+=(P.z-z)/pd*push*0.55;
    collideCircle(P,0.55);
    P.shake=Math.max(P.shake,clamp(push/6,0.15,0.8));
  }
  peds.forEach(function(ped){
    if(ped.densityOff||ped.state==='down')return;
    var d=dist2d(ped.mesh.position.x,ped.mesh.position.z,x,z);
    if(d>=radius*0.95&&d<radius*1.5)
      pedKnock(ped,x,z,2.2+ecBlastFalloff(d,radius*1.5)*3.4);
  });
  cars.forEach(function(c){
    if(c===opts.sourceCar||c.wrecked)return;
    var d=dist2d(c.x,c.z,x,z);
    if(d>=radius*1.1&&d<radius*1.8&&d>0.1){
      c.rollVel=(c.rollVel||0)+(Math.random()<0.5?-1:1)
        *ecBlastFalloff(d,radius*1.8)*0.85;
      c.speed+=(Math.random()<0.5?-1:1)*ecBlastFalloff(d,radius*1.8)*2.4;
    }
  });
  /* fogo residual + bombeiro a caminho (item 26) */
  startFire(x,z,{r:clamp(radius*0.24,1.4,2.8),
    fuel:clamp(power/9,7,16),car:opts.sourceCar||null,
    pump:opts.sourcePump||null});
  if(power>=88&&ecNearPlayer(x,z,125))
    ecDispatch('fire',x,z,{});
}

/* ============================================================
   ITENS 29+30 — TIRO: CLARÃO, CÁPSULA, FURO, RECUO E MIRA
   Clarão na boca da arma com luz curta, cápsula ejetando com
   física simples (quica no chão e fica), furo/marca por
   material com faísca ou poeira conforme a superfície — nunca
   marca flutuando no ar: sem alvo, o raio anda até parede ou
   chão de verdade. Recuo proporcional à arma com recuperação
   suave; mira balança com a respiração e com o passo, e o
   tiro sai pra onde a mira está apontando na tela.
   ============================================================ */
var _ecHoleTex=null;
function ecHoleTexture(){
  if(_ecHoleTex)return _ecHoleTex;
  _ecHoleTex=canvasTex(96,96,function(g){
    g.clearRect(0,0,96,96);
    var grad=g.createRadialGradient(48,48,1,48,48,30);
    grad.addColorStop(0,'rgba(5,5,8,0.98)');
    grad.addColorStop(0.32,'rgba(10,10,14,0.92)');
    grad.addColorStop(0.55,'rgba(40,38,42,0.5)');
    grad.addColorStop(1,'rgba(40,38,42,0)');
    g.fillStyle=grad;g.fillRect(0,0,96,96);
    g.strokeStyle='rgba(20,20,26,0.75)';g.lineWidth=2;g.lineCap='round';
    for(var i=0;i<7;i++){ /* trinca curta ao redor do furo */
      var a=Math.random()*6.28,r1=9+Math.random()*6,r2=r1+12+Math.random()*18;
      g.beginPath();g.moveTo(48+Math.sin(a)*r1,48+Math.cos(a)*r1);
      g.lineTo(48+Math.sin(a)*r2,48+Math.cos(a)*r2);g.stroke();
    }
    g.strokeStyle='rgba(235,238,244,0.5)';g.lineWidth=2.4;
    g.beginPath();g.arc(48,48,11,2.4,4.4);g.stroke(); /* borda raspada */
  });
  _ecHoleTex.wrapS=_ecHoleTex.wrapT=THREE.ClampToEdgeWrapping;
  return _ecHoleTex;
}
function ecGunTip(){
  var fx=Math.sin(P.heading),fz=Math.cos(P.heading);
  var rx=Math.cos(P.heading),rz=-Math.sin(P.heading);
  return{x:P.x+fx*0.88+rx*0.3,y:P.y+1.44,z:P.z+fz*0.88+rz*0.3,
    fx:fx,fz:fz,rx:rx,rz:rz};
}
function ecMuzzleFlash(weapon){
  var tip=ecGunTip();
  var big=weapon==='doze';
  ecSpawnFlash(tip.x,tip.y,tip.z,big?1.5:0.95,0.075);
  if(!EC.flashLight){
    EC.flashLight=new THREE.PointLight(0xffc98a,0,17,1.8);
    EC.flashLight.visible=false;scene.add(EC.flashLight);
  }
  EC.flashLight.visible=true;
  EC.flashLight.position.set(tip.x,tip.y+0.15,tip.z);
  EC.flashLight.intensity=big?520:300;
  EC.flashLightT=0.07;
  spawnPuff(tip.x,tip.y+0.05,tip.z,{color:0xcfd4da,size:0.34,
    vx:tip.fx*1.6,vy:0.85,vz:tip.fz*1.6,life:rand(0.5,0.9),
    opacity:0.34,grow:2.4,drag:0.6});
  ecEjectShell(weapon,tip);
}
function ecEjectShell(weapon,tip){
  var cap=PERF.mobile?12:24;
  if(EC.shells.length>=cap){
    var old=EC.shells.shift();
    scene.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.dispose();
  }
  var prof=ecRecoilProfile(weapon);
  var m=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.019,0.055,7),
    new THREE.MeshStandardMaterial({color:0xc8a03a,roughness:.32,metalness:.9}));
  m.position.set(tip.x-tip.fx*0.32,tip.y+0.04,tip.z-tip.fz*0.32);
  m.rotation.set(rand(0,3),rand(0,3),rand(0,3));
  scene.add(m);
  EC.shells.push({mesh:m,
    vx:tip.rx*rand(1.5,2.3)*prof.shell-tip.fx*0.4,
    vy:rand(1.9,2.8),vz:tip.rz*rand(1.5,2.3)*prof.shell-tip.fz*0.4,
    wx:rand(-16,16),wz:rand(-16,16),t:0,rest:false,ticked:false});
}
function ecUpdateShells(dt){
  for(var i=EC.shells.length-1;i>=0;i--){
    var s=EC.shells[i];s.t+=dt;
    if(!s.rest){
      s.vy-=15.5*dt;
      s.mesh.position.x+=s.vx*dt;
      s.mesh.position.y+=s.vy*dt;
      s.mesh.position.z+=s.vz*dt;
      s.mesh.rotation.x+=s.wx*dt;s.mesh.rotation.z+=s.wz*dt;
      var gy=groundHeight(s.mesh.position.x,s.mesh.position.z)+0.025;
      if(s.mesh.position.y<gy){
        s.mesh.position.y=gy;
        if(Math.abs(s.vy)>1.15){
          s.vy*=-0.42;s.vx*=0.55;s.vz*=0.55;s.wx*=0.5;s.wz*=0.5;
          if(!s.ticked){s.ticked=true;
            /* tinido da cápsula: fatia curtinha da amostra real de
               impacto, agudinha e baixinha — nada sintetizado */
            if(dist2d(s.mesh.position.x,s.mesh.position.z,P.x,P.z)<10
                &&typeof playRealSlice==='function')
              playRealSlice('crash',0.055,2.7,rand(0,0.8),0.07,
                panFor(s.mesh.position.x,s.mesh.position.z),9000);}
        }else{s.rest=true;s.mesh.rotation.x=Math.PI/2;}
      }
    }
    if(s.t>5.5){scene.remove(s.mesh);s.mesh.geometry.dispose();
      s.mesh.material.dispose();EC.shells.splice(i,1);}
  }
}
function ecAddDecal(x,y,z,nx,ny,nz,material,size){
  var cap=PERF.mobile?18:42;
  if(EC.decals.length>=cap){
    var old=EC.decals.shift();
    if(old.mesh.parent)old.mesh.parent.remove(old.mesh);
    old.mesh.geometry.dispose();old.mesh.material.dispose();
  }
  var tint={metal:0xffffff,concrete:0xd8d4cc,asphalt:0x8a8a94,
    wood:0xc8a878,ground:0x6a5a48}[material]||0xffffff;
  var m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),
    new THREE.MeshBasicMaterial({map:ecHoleTexture(),color:tint,
      transparent:true,opacity:0.96,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  m.position.set(x+nx*0.035,y+ny*0.035,z+nz*0.035);
  m.lookAt(x+nx*2,y+ny*2,z+nz*2);
  m.rotateZ(rand(0,6.28));
  m.renderOrder=4;
  scene.add(m);
  EC.decals.push({mesh:m,t:0});
}
function ecUpdateDecals(dt){
  for(var i=EC.decals.length-1;i>=0;i--){
    var d=EC.decals[i];d.t+=dt;
    if(d.t>26)d.mesh.material.opacity=Math.max(0,0.96-(d.t-26)*0.3);
    if(d.t>29.5){scene.remove(d.mesh);d.mesh.geometry.dispose();
      d.mesh.material.dispose();EC.decals.splice(i,1);}
  }
}
/* impacto do tiro: faísca no metal, poeira no concreto/terra,
   lasca na madeira, furo preso na superfície de verdade */
function ecBulletImpact(kind,obj,x,y,z,dir){
  var surface=surfaceAt(x,z);
  var material=ecImpactMaterial(kind,surface);
  var scale=ecScale();
  if(kind==='car'&&obj){
    /* normal da lateral atingida, furo colado na lataria */
    var side=carSideFrom(obj,P.x,P.z);
    var sin=Math.sin(obj.heading),cos=Math.cos(obj.heading);
    var n={front:[sin,cos],rear:[-sin,-cos],right:[cos,-sin],left:[-cos,sin]}[side];
    var dims=obj.dims||{len:4.9,wid:2.1,height:1.55};
    var lx=(x-obj.x)*cos-(z-obj.z)*sin,lz=(x-obj.x)*sin+(z-obj.z)*cos;
    var cy=clamp(y,groundHeight(obj.x,obj.z)+0.32,
      groundHeight(obj.x,obj.z)+dims.height*0.82);
    var px,pz;
    if(side==='front'||side==='rear'){
      px=obj.x+cos*clamp(lx,-dims.wid/2+0.18,dims.wid/2-0.18)+sin*(side==='front'?dims.len/2:-dims.len/2);
      pz=obj.z-sin*clamp(lx,-dims.wid/2+0.18,dims.wid/2-0.18)+cos*(side==='front'?dims.len/2:-dims.len/2);
    }else{
      px=obj.x+cos*(side==='right'?dims.wid/2:-dims.wid/2)+sin*clamp(lz,-dims.len/2+0.3,dims.len/2-0.3);
      pz=obj.z-sin*(side==='right'?dims.wid/2:-dims.wid/2)+cos*clamp(lz,-dims.len/2+0.3,dims.len/2-0.3);
    }
    ecAddDecal(px,cy,pz,n[0],0,n[1],'metal',0.34);
  }else if(kind==='pump'||kind==='prop'){
    var ddx=x-P.x,ddz=z-P.z,dl=Math.max(0.1,Math.sqrt(ddx*ddx+ddz*ddz));
    ecAddDecal(x,Math.max(y,groundHeight(x,z)+0.35),z,
      -ddx/dl,0,-ddz/dl,material,0.36);
  }
  var nP=Math.round((material==='metal'?7:6)*scale);
  for(var i=0;i<nP;i++){
    if(material==='metal'){
      spawnPuff(x,y,z,{color:pick([0xffd98a,0xfff3c4,0xffa02e]),
        size:rand(0.08,0.2),vx:-dir.x*rand(1,3.4)+rand(-1.4,1.4),
        vy:rand(0.6,2.8),vz:-dir.z*rand(1,3.4)+rand(-1.4,1.4),
        life:rand(0.25,0.6),opacity:1,grow:0.15,additive:true,
        grav:-13,drag:0.84});
    }else{
      var col=material==='wood'?pick([0xb08a5a,0x8a6a42])
        :material==='concrete'?pick([0xd8d4cc,0xb8b4ac])
        :material==='ground'?pick([0x8a7358,0x6a5a44])
        :pick([0x55555e,0x777780]);
      spawnPuff(x,y,z,{color:col,size:rand(0.22,0.5),
        vx:-dir.x*rand(0.4,1.4)+rand(-0.7,0.7),vy:rand(0.7,2),
        vz:-dir.z*rand(0.4,1.4)+rand(-0.7,0.7),life:rand(0.45,0.95),
        opacity:0.72,grow:2.2,drag:0.6,grav:material==='wood'?-6:0});
    }
  }
  if(material==='metal')ecSound('crash',x,z,0.16,2.35,0.12);
}
/* tiro sem alvo: anda o raio até parede/chão e marca lá */
function ecBulletMiss(origin,dir,range){
  var step=1.6,prev=null;
  for(var t=2;t<range;t+=step){
    var x=origin.x+dir.x*t,y=origin.y+dir.y*t,z=origin.z+dir.z*t;
    var gy=groundHeight(x,z);
    if(y<=gy+0.04){
      var surf=surfaceAt(x,z);
      var mat=ecImpactMaterial(null,surf);
      if(typeof isWater==='function'&&isWater(x,z)&&gy<0.1){
        if(typeof splashFx==='function')splashFx(x,z,2.4,false);
        return;
      }
      ecAddDecal(x,gy+0.02,z,0,1,0,mat,0.4);
      ecBulletImpact(null,null,x,gy+0.15,z,dir);
      return;
    }
    if(pointInCollider(x,z,0.05)&&y<gy+26){
      var hl=Math.max(0.1,Math.sqrt(dir.x*dir.x+dir.z*dir.z));
      ecAddDecal(x,y,z,-dir.x/hl,0,-dir.z/hl,'concrete',0.42);
      ecBulletImpact('wall',null,x,y,z,dir);
      return;
    }
    prev={x:x,y:y,z:z};
  }
}
/* direção do tiro com balanço da mira + abertura do cone:
   o tiro sai pra onde a mira está na tela (item 30) */
function ecShotDirection(dir,weapon){
  var prof=ecRecoilProfile(weapon);
  var aiming=(typeof AIM!=='undefined'&&AIM.active);
  var spread=(aiming?0.0016:0.0075)*prof.bloom
    +EC.recoil.bloom*0.011*prof.bloom
    +(P.speed>1.2?0.0045:0);
  var swayRad=0.00112; /* ~1px na tela */
  dir.x+=EC.sway.x*swayRad+rand(-spread,spread);
  dir.y+=-EC.sway.y*swayRad+rand(-spread,spread)*0.8;
  dir.z+=rand(-spread,spread)*0.6;
  dir.normalize();
  return dir;
}
/* recuo: chute pra cima + ladinho, com dívida que a câmera
   devolve suave (recuperação sem enjoar) */
function ecApplyRecoil(weapon){
  var prof=ecRecoilProfile(weapon);
  var now=(typeof elapsed!=='undefined')?elapsed:0;
  var rapid=(now-EC.recoil.lastShot)<0.34;
  EC.recoil.lastShot=now;
  var kick=prof.kick*(rapid?1+prof.climb*0.35:1);
  kick=Math.min(kick,Math.max(0,0.085-EC.recoil.pitchDebt));
  if(kick>0){
    camPitch=clamp(camPitch-kick,0.02,1.25);
    EC.recoil.pitchDebt+=kick;
  }
  var yawKick=rand(-1,1)*prof.kick*0.34;
  camYaw+=yawKick;EC.recoil.yawDebt+=yawKick;
  EC.recoil.bloom=Math.min(1,EC.recoil.bloom+0.34*prof.bloom);
  P.shake=Math.max(P.shake,weapon==='doze'?0.4:0.16);
}
function ecUpdateRecoilSway(dt,time){
  /* recuperação suave da dívida de recuo */
  var rec=1-Math.pow(0.004,dt);
  if(EC.recoil.pitchDebt>0.0004){
    var back=EC.recoil.pitchDebt*rec;
    camPitch=clamp(camPitch+back,0.02,1.25);
    EC.recoil.pitchDebt-=back;
  }else EC.recoil.pitchDebt=0;
  if(Math.abs(EC.recoil.yawDebt)>0.0004){
    var yb=EC.recoil.yawDebt*rec;
    camYaw-=yb;EC.recoil.yawDebt-=yb;
  }else EC.recoil.yawDebt=0;
  EC.recoil.bloom=Math.max(0,EC.recoil.bloom-dt*2.6);
  /* balanço da mira na tela, casado com a direção do tiro */
  var armed=!!(typeof SIDE!=='undefined'&&SIDE.weapon);
  if(armed&&P.started&&!P.inCar&&!P.dead){
    var aiming=(typeof AIM!=='undefined'&&AIM.active);
    var cover=(typeof COVER!=='undefined'&&COVER.on);
    var off=ecSwayOffset(time,SIDE.weapon,P.speed>1.2,aiming,cover);
    var bloomPx=EC.recoil.bloom*7;
    EC.sway.x=off.x+Math.sin(time*31)*bloomPx*0.4;
    EC.sway.y=off.y+Math.cos(time*27)*bloomPx*0.3;
    var ch=$('crosshair');
    if(ch&&ch.style.display!=='none'){
      var s=1+EC.recoil.bloom*0.55+(aiming?0:0.12);
      ch.style.transform='translate(calc(-50% + '+EC.sway.x.toFixed(1)
        +'px), calc(-50% + '+EC.sway.y.toFixed(1)+'px)) scale('+s.toFixed(2)+')';
    }
  }else{
    EC.sway.x=0;EC.sway.y=0;
    var ch2=$('crosshair');
    if(ch2)ch2.style.transform='translate(-50%,-50%)';
  }
  if(EC.flashLight&&EC.flashLightT>0){
    EC.flashLightT-=dt;
    EC.flashLight.intensity*=Math.pow(0.0001,dt*3);
    if(EC.flashLightT<=0){EC.flashLight.visible=false;
      EC.flashLight.intensity=0;}
  }
}

/* ============================================================
   ITEM 26 — AMBULÂNCIA E BOMBEIRO RESPONDENDO
   Ocorrência coerente: ferido/atropelado chama ambulância,
   incêndio/explosão chama bombeiro. A unidade nasce numa rua
   perto (fora da vista imediata), vem de sirene real com
   Doppler e luzes, para perto do local sem bloquear missão,
   a equipe desce e AGE: paramédico trata o ferido (ele
   levanta), bombeiro joga água até apagar. Não é polícia:
   sem estrela, sem perseguição. Só perto do jogador, mobile
   simplificado (equipe menor no aparelho fraco).
   ============================================================ */
function ecSideTex(text,bg,fg,cross){
  return canvasTex(512,160,function(g){
    g.fillStyle=bg;g.fillRect(0,0,512,160);
    if(cross){
      g.fillStyle='#e8232e';
      g.fillRect(36,52,56,18);g.fillRect(55,33,18,56);
      g.fillRect(420,52,56,18);g.fillRect(439,33,18,56);
    }
    g.fillStyle=fg;g.font='900 52px "Arial Narrow", Arial';
    g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,256,84);
  });
}
function ecLightBar(g,y,z,colors){
  var mats=[];
  colors.forEach(function(col,i){
    var m=new THREE.MeshBasicMaterial({color:col});
    var lamp=box(0.52,0.2,0.34,m,(i-(colors.length-1)/2)*0.58,y,z,g);
    lamp.castShadow=false;mats.push(m);
  });
  var glow=new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowTexture('rgba(255,70,80,0.85)','rgba(255,160,60,0.4)'),
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    opacity:0}));
  glow.scale.set(5.6,2.7,1);glow.position.set(0,y+0.1,z);g.add(glow);
  g.userData.ecLightMats=mats;g.userData.ecGlow=glow;
  return mats;
}
function makeAmbulance(color,detail){
  var g=vehBase('ambulance',0xf4f6f8,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x2a2e3a,.6,.3);
  var red=stdMat(0xd8232e,.42,.25),glass=simple?matGlassSimple:matGlass;
  var L=6.3,W=2.32;
  /* cabine + baú alto de ambulância */
  box(W,0.72,1.7,paint,0,0.78,L/2-0.95,g);
  box(W*0.94,0.78,1.25,glass,0,1.52,L/2-1.05,g).castShadow=false;
  box(W,0.14,1.35,paint,0,1.97,L/2-1.05,g);
  box(W,2.05,3.9,paint,0,1.42,-0.95,g);
  box(W+0.04,0.34,3.94,red,0,1.06,-0.95,g);       /* faixa vermelha */
  box(W+0.04,0.2,1.74,red,0,0.62,L/2-0.95,g);
  /* letreiro + cruz nas laterais e atrás */
  var sideTex=ecSideTex('AMBULÂNCIA','#f4f6f8','#d8232e',true);
  [-1,1].forEach(function(sd){
    var p=new THREE.Mesh(new THREE.PlaneGeometry(3.5,1.1),
      new THREE.MeshBasicMaterial({map:sideTex}));
    p.position.set(sd*(W/2+0.03),1.72,-0.95);p.rotation.y=sd*Math.PI/2;
    g.add(p);
    box(0.06,0.5,0.9,glass,sd*(W/2+0.01),2.05,0.55,g).castShadow=false;
  });
  var rearTex=ecSideTex('AMBULÂNCIA','#f4f6f8','#d8232e',true);
  var rear=new THREE.Mesh(new THREE.PlaneGeometry(2.0,0.62),
    new THREE.MeshBasicMaterial({map:rearTex}));
  rear.position.set(0,1.95,-2.93);rear.rotation.y=Math.PI;g.add(rear);
  box(0.05,1.5,0.06,trim,0,1.25,-2.92,g).castShadow=false; /* porta dupla */
  if(!simple){
    box(W*0.8,0.3,0.5,trim,0,0.42,L/2+0.02,g);   /* para-choque */
    [-1,1].forEach(function(sd)
      {box(0.1,0.3,0.42,trim,sd*(W/2+0.1),1.55,L/2-0.55,g);}); /* espelho */
  }
  ecLightBar(g,2.16,L/2-1.05,[0xff2244,0xffffff,0xff2244]);
  vehLights(g,W,L,0.72,simple);
  g.userData.wheels=[
    vehWheel(g,-1.02,0.46,2.15,0.46,0.36,simple),
    vehWheel(g,1.02,0.46,2.15,0.46,0.36,simple),
    vehWheel(g,-1.02,0.46,-1.95,0.46,0.36,simple),
    vehWheel(g,1.02,0.46,-1.95,0.46,0.36,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:2.5};
  g.userData.exhaust=[[0.85,0.3,-L/2-0.14]];
  if(g.userData.blob)g.userData.blob.scale.set(1.15,1.45,1);
  return g;
}
function makeFireTruck(color,detail){
  var g=vehBase('firetruck',0xc2222e,detail),simple=g.userData.simple;
  var paint=g.userData.paint,trim=stdMat(0x2a2e3a,.6,.3);
  var chrome=stdMat(0xd8e2f0,.2,1),yellow=stdMat(0xffd23e,.45,.2);
  var glass=simple?matGlassSimple:matGlass;
  var L=7.7,W=2.52;
  /* cabine dupla + corpo com compartimentos */
  box(W,0.85,2.3,paint,0,0.85,L/2-1.3,g);
  box(W*0.94,0.85,2.0,glass,0,1.72,L/2-1.35,g).castShadow=false;
  box(W,0.16,2.15,paint,0,2.22,L/2-1.35,g);
  box(W,1.95,4.7,paint,0,1.45,-1.25,g);
  box(W+0.04,0.3,4.74,yellow,0,1.02,-1.25,g);     /* faixa amarela */
  box(W+0.04,0.24,2.34,yellow,0,0.66,L/2-1.3,g);
  var sideTex=ecSideTex('BOMBEIROS','#c2222e','#ffffff',false);
  [-1,1].forEach(function(sd){
    var p=new THREE.Mesh(new THREE.PlaneGeometry(3.9,1.22),
      new THREE.MeshBasicMaterial({map:sideTex}));
    p.position.set(sd*(W/2+0.03),1.78,-1.25);p.rotation.y=sd*Math.PI/2;
    g.add(p);
    /* portas de compartimento + carretel de mangueira */
    [-2.9,-1.7,-0.5].forEach(function(z)
      {box(0.05,0.95,1.02,chrome,sd*(W/2+0.015),1.28,z,g).castShadow=false;});
    var reel=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.16,18),trim);
    reel.rotation.z=Math.PI/2;reel.position.set(sd*(W/2+0.05),1.35,0.95);
    g.add(reel);
  });
  /* escada no teto */
  [-0.42,0.42].forEach(function(x)
    {box(0.09,0.14,5.6,chrome,x,2.62,-0.7,g);});
  for(var i=0;i<9;i++)box(0.92,0.07,0.09,chrome,0,2.62,-3.2+i*0.62,g)
    .castShadow=false;
  box(1.1,0.34,0.9,trim,0,2.45,1.9,g);            /* base giratória */
  if(!simple){
    box(W*0.85,0.36,0.55,chrome,0,0.46,L/2+0.05,g);
    [-1,1].forEach(function(sd)
      {box(0.1,0.34,0.46,trim,sd*(W/2+0.1),1.72,L/2-0.5,g);});
  }
  ecLightBar(g,2.42,L/2-1.35,[0xff2244,0xffb03a,0xff2244]);
  vehLights(g,W,L,0.78,simple);
  g.userData.wheels=[
    vehWheel(g,-1.1,0.52,2.65,0.52,0.42,simple),
    vehWheel(g,1.1,0.52,2.65,0.52,0.42,simple),
    vehWheel(g,-1.1,0.52,-2.5,0.52,0.42,simple),
    vehWheel(g,1.1,0.52,-2.5,0.52,0.42,simple)];
  g.userData.dims={len:L+0.3,wid:W,height:2.85};
  g.userData.exhaust=[[-0.95,0.34,-L/2-0.14]];
  if(g.userData.blob)g.userData.blob.scale.set(1.25,1.7,1);
  return g;
}
var _ecOrigMakeCar=makeCar;
makeCar=function(type,color,detail){
  if(type==='ambulance')return makeAmbulance(color,detail);
  if(type==='firetruck')return makeFireTruck(color,detail);
  return _ecOrigMakeCar(type,color,detail);
};

function ecCrewPerson(kind){
  var pal=kind==='medical'
    ?{skin:pick([0xf0c8a0,0x8a5a3c,0xd89a6a]),top:0x12b5a5,
      bottom:0x27355e,hair:0x2a160e,cap:0xf4f6f8,stripe:0xffffff,
      shoes:0xffffff}
    :{skin:pick([0xf0c8a0,0x6e4630,0xd89a6a]),top:0x2e2a26,
      bottom:0x2e2a26,hair:0x14100c,cap:0xffd23e,stripe:0xffd23e,
      shoes:0x14141c};
  var mesh=makePerson(pal);
  if(kind==='fire'){ /* capacete de bombeiro */
    var helm=new THREE.Mesh(new THREE.SphereGeometry(0.21,14,10,0,6.29,0,1.65),
      stdMat(0xffd23e,.4,.15));
    helm.position.y=1.74;helm.scale.set(1,0.82,1.12);helm.castShadow=true;
    mesh.add(helm);
    var brim=new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.29,0.035,16),
      stdMat(0xf2b81e,.45,.1));
    brim.position.y=1.70;mesh.add(brim);
  }
  mesh.visible=false;scene.add(mesh);
  return{mesh:mesh,state:'inside',phase:rand(0,6.28),step:0};
}
function ecDispatch(kind,x,z,opts){
  opts=opts||{};
  if(!P.started||P.dead)return null;
  if(ecMode()==='off')return null;
  if(!ecNearPlayer(x,z,135))return null;
  /* unidade ativa do mesmo tipo: redireciona pra ocorrência */
  for(var i=0;i<EC.units.length;i++){
    var u=EC.units[i];
    if(u.kind===kind&&u.state!=='leave'){
      u.tx=x;u.tz=z;
      if(opts.ped)u.ped=opts.ped;
      if(opts.fire)u.fire=opts.fire;
      if(u.state==='work'&&kind==='fire'&&opts.fire)u.fire=opts.fire;
      return u;
    }
  }
  var now=(typeof elapsed!=='undefined')?elapsed:0;
  if(kind==='medical'&&now<EC.cdMedical)return null;
  if(kind==='fire'&&now<EC.cdFire)return null;
  if(kind==='medical')EC.cdMedical=now+26;else EC.cdFire=now+30;
  /* nasce numa rua a 48–80 m: chega rápido sem pipocar na tela */
  var rp=null;
  for(var a=0;a<36&&!rp;a++){
    var ang=rand(0,6.28),d=rand(48,80);
    rp=nearestRoadPoint(x+Math.sin(ang)*d,z+Math.cos(ang)*d,30,95);
  }
  if(!rp)rp=nearestRoadPoint(x,z,26,1e9);
  if(!rp)return null;
  var car=addCar(kind==='medical'?'ambulance':'firetruck',
    kind==='medical'?0xf4f6f8:0xc2222e,rp.x,rp.z,
    Math.atan2(x-rp.x,z-rp.z),'emergency');
  var crewN=PERF.weak?1:2;
  var unit={kind:kind,car:car,state:'respond',tx:x,tz:z,t:0,
    ped:opts.ped||null,fire:opts.fire||null,crew:[],siren:null,
    prevDist:dist2d(car.x,car.z,P.x,P.z),workT:0,announced:false,
    stopX:x,stopZ:z};
  for(var c=0;c<crewN;c++){
    var crewPerson=ecCrewPerson(kind);
    unit.crew.push(crewPerson);
    /* registro central (módulo 28): equipe apanha, foge e volta
       ao trabalho sem quebrar a ocorrência */
    if(typeof npcRegister==='function'){
      (function(person,unitRef){
        npcRegister({type:kind==='medical'?'paramedico':'bombeiro',
          mesh:person.mesh,owner:person,essential:true,
          home:function(){return{x:unitRef.car.x+1.8,z:unitRef.car.z,
            heading:unitRef.car.heading};},
          resume:function(){
            person.mesh.scale.y=1;
            if(person.state!=='in')person.state='go';
          }});
      })(crewPerson,unit);
    }
  }
  EC.units.push(unit);
  if(!unit.announced){
    unit.announced=true;
    toast(kind==='medical'?'🚑 AMBULÂNCIA A CAMINHO':'🚒 BOMBEIROS A CAMINHO',
      kind==='medical'?'Alguém chamou socorro pro ferido':'Alguém chamou os bombeiros pro incêndio',
      3000);
  }
  return unit;
}
function ecUnitStopPoint(unit){
  /* para a ~8 m da ocorrência, do lado da rua mais próxima */
  var rp=nearestRoadPoint(unit.tx,unit.tz,0,26);
  if(rp&&dist2d(rp.x,rp.z,unit.tx,unit.tz)>5.5)
    return{x:rp.x,z:rp.z};
  var dx=unit.car.x-unit.tx,dz=unit.car.z-unit.tz;
  var d=Math.max(1,Math.sqrt(dx*dx+dz*dz));
  return{x:unit.tx+dx/d*8.5,z:unit.tz+dz/d*8.5};
}
function ecCrewStep(person,dt,time,tx,tz,speed){
  var m=person.mesh;
  var dx=tx-m.position.x,dz=tz-m.position.z;
  var d=Math.sqrt(dx*dx+dz*dz);
  if(d<0.4){animatePerson(m,0,dt,time+person.phase);return true;}
  var heading=Math.atan2(dx,dz);
  m.rotation.y=angleLerp(m.rotation.y,heading,1-Math.pow(0.0001,dt));
  m.position.x+=Math.sin(m.rotation.y)*speed*dt;
  m.position.z+=Math.cos(m.rotation.y)*speed*dt;
  m.position.y=groundHeight(m.position.x,m.position.z);
  animatePerson(m,speed,dt,time+person.phase);
  return false;
}
function ecRemoveUnit(unit){
  if(unit.siren){
    try{unit.siren.src.stop();}catch(e){}
    unit.siren=null;
  }
  unit.crew.forEach(function(p){scene.remove(p.mesh);});
  var ci=cars.indexOf(unit.car);
  if(ci>=0)cars.splice(ci,1);
  scene.remove(unit.car.mesh);
  var ui=EC.units.indexOf(unit);
  if(ui>=0)EC.units.splice(ui,1);
}
function ecUpdateUnits(dt,time){
  for(var i=EC.units.length-1;i>=0;i--){
    var u=EC.units[i],car=u.car;
    u.t+=dt;
    /* jogador pegou a unidade / ela virou destroço: encerra */
    if(P.inCar===car||car.wrecked){
      if(P.inCar===car){
        car.mode='parked';
        toast(u.kind==='medical'?'🚑 VOCÊ PEGOU A AMBULÂNCIA':'🚒 VOCÊ PEGOU O CAMINHÃO',
          'A equipe saiu correndo, sócio!',2800);
      }
      ecRemoveUnitKeepCar(u);
      continue;
    }
    if(u.t>150||dist2d(car.x,car.z,P.x,P.z)>230){ecRemoveUnit(u);continue;}
    /* luzes piscando + sirene real com Doppler (só respondendo) */
    var responding=u.state==='respond';
    var mats=car.mesh.userData.ecLightMats;
    if(mats){
      var phase=Math.floor(time*6)%2===0;
      mats.forEach(function(m,mi){
        var on=responding||u.state==='work'
          ?(mi%2===0?phase:!phase):false;
        m.color.setHex(on?(mi===1?0xffffff:0xff2244):0x551118);
        if(on)m.color.multiplyScalar(2.2);
      });
      var glow=car.mesh.userData.ecGlow;
      if(glow)glow.material.opacity=(responding||u.state==='work')
        ?0.4+0.3*Math.sin(time*17):0;
    }
    var dPlayer=dist2d(car.x,car.z,P.x,P.z);
    if(responding&&typeof playSample==='function'){
      if(!u.siren)u.siren=playSample('siren',0.0001,true,0.5);
      if(u.siren){
        var relVel=dt>0?(u.prevDist-dPlayer)/dt:0;
        var vol=clamp(0.34*(1-dPlayer/105),0,0.34)*(P.inCar?0.55:1);
        u.siren.gain.gain.value=lerp(u.siren.gain.gain.value,
          Math.max(vol,0.0001),0.14);
        u.siren.src.playbackRate.value=ecSirenDoppler(relVel,
          u.kind==='medical'?1.07:0.93);
      }
    }else if(u.siren){
      u.siren.gain.gain.value=lerp(u.siren.gain.gain.value,0.0001,0.1);
      if(u.siren.gain.gain.value<0.002){
        try{u.siren.src.stop();}catch(e){}
        u.siren=null;
      }
    }
    u.prevDist=dPlayer;
    if(u.state==='respond'){
      var stop=ecUnitStopPoint(u);
      u.stopX=stop.x;u.stopZ=stop.z;
      var dStop=dist2d(car.x,car.z,stop.x,stop.z);
      var cruise=dStop>26?(u.kind==='medical'?16.5:14.5)
        :clamp((dStop-2.5)*0.9,0,9);
      driveAI(car,stop.x,stop.z,dt,cruise,true);
      if(dist2d(car.x,car.z,P.x,P.z)<60)updateCarFx(car,dt,0.4);
      if(dStop<3.4&&Math.abs(car.speed)<1.6){
        car.speed=0;u.state='deploy';u.workT=0;
        ecSound('door',car.x,car.z,0.4,0.85,0.5);
        u.crew.forEach(function(p,ci){
          var side=ci===0?1:-1;
          var dx2=car.x+Math.cos(car.heading)*1.8*side
            +Math.sin(car.heading)*1.2;
          var dz2=car.z-Math.sin(car.heading)*1.8*side
            +Math.cos(car.heading)*1.2;
          p.mesh.position.set(dx2,groundHeight(dx2,dz2),dz2);
          p.mesh.visible=true;p.state='go';p.step=0;
        });
      }
    }else if(u.state==='deploy'||u.state==='work'){
      car.speed=lerp(car.speed,0,1-Math.pow(0.001,dt));
      alignCarToTerrain(car,dt,0);
      ecUnitWork(u,dt,time);
    }else if(u.state==='return'){
      var allIn=true;
      u.crew.forEach(function(p){
        if(p._npc&&p._npc.state!=='home'){allIn=false;return;}
        if(p.state==='in')return;
        var doorX=car.x+Math.cos(car.heading)*1.8;
        var doorZ=car.z-Math.sin(car.heading)*1.8;
        if(ecCrewStep(p,dt,time,doorX,doorZ,2.6)){
          p.state='in';p.mesh.visible=false;
          ecSound('door',car.x,car.z,0.32,0.95,0.4);
        }else allIn=false;
      });
      if(allIn){
        u.state='leave';u.t=0;
        var ang=rand(0,6.28);
        var rp=nearestRoadPoint(car.x+Math.sin(ang)*95,
          car.z+Math.cos(ang)*95,55,160);
        u.leaveX=rp?rp.x:car.x+Math.sin(ang)*95;
        u.leaveZ=rp?rp.z:car.z+Math.cos(ang)*95;
      }
    }else if(u.state==='leave'){
      driveAI(car,u.leaveX,u.leaveZ,dt,11,true);
      if(dist2d(car.x,car.z,P.x,P.z)>105
          ||dist2d(car.x,car.z,u.leaveX,u.leaveZ)<6)
        ecRemoveUnit(u);
    }
  }
}
function ecRemoveUnitKeepCar(u){
  if(u.siren){try{u.siren.src.stop();}catch(e){}u.siren=null;}
  u.crew.forEach(function(p){scene.remove(p.mesh);});
  var ui=EC.units.indexOf(u);
  if(ui>=0)EC.units.splice(ui,1);
}
function ecUnitWork(u,dt,time){
  var car=u.car;
  if(u.kind==='medical'){
    var ped=u.ped;
    var px=ped?ped.mesh.position.x:u.tx;
    var pz=ped?ped.mesh.position.z:u.tz;
    var treating=false;
    u.crew.forEach(function(p,ci){
      if(p._npc&&p._npc.state!=='home')return; /* apanhou: volta já */
      if(p.state==='go'){
        var tx=px+(ci===0?0.85:-0.85),tz=pz+(ci===0?0.4:-0.5);
        if(ecCrewStep(p,dt,time,tx,tz,2.5)){p.state='treat';}
      }else if(p.state==='treat'){
        treating=true;
        p.mesh.rotation.y=angleLerp(p.mesh.rotation.y,
          Math.atan2(px-p.mesh.position.x,pz-p.mesh.position.z),
          1-Math.pow(0.001,dt));
        p.mesh.scale.y=ci===0?0.76:1; /* ajoelhado do lado do ferido */
        animatePerson(p.mesh,0,dt,time+p.phase);
        if(p.mesh.userData.armR)
          p.mesh.userData.armR.rotation.x=-1.15+Math.sin(time*3.2+p.phase)*0.22;
        if(p.mesh.userData.armL)
          p.mesh.userData.armL.rotation.x=-0.9+Math.cos(time*2.7+p.phase)*0.18;
      }
    });
    if(treating){
      u.state='work';u.workT+=dt;
      if(ped&&ped.state==='down')ped.timer=Math.max(ped.timer,3);
      if(u.workT>4.6){
        u.crew.forEach(function(p){p.mesh.scale.y=1;});
        if(ped&&ped.state==='down'){
          ped.hp=Math.max(ped.hp===undefined?48:ped.hp,48);
          ped.state=ped.isCop?'cop':'flee';ped.timer=4;
          ped.threatX=P.x;ped.threatZ=P.z;
          ped.mesh.rotation.x=0;ped.mesh.rotation.z=0;
          ped.vx=0;ped.vz=0;ped.vy=0;ped._ecPatient=false;
          toast('🚑 FERIDO ATENDIDO','O paramédico levantou ele — vai viver, sócio',3000);
        }else if(!ped&&P.health<92&&!P.dead){
          P.health=Math.min(100,P.health+38);
          toast('🚑 VOCÊ FOI ATENDIDO','Curativo feito. Se cuida, sócio',3000);
        }
        u.state='return';
      }
    }
    if(u.t>70)u.state='return';
  }else{ /* bombeiro: água no fogo até apagar */
    var fire=u.fire&&u.fire.intensity>0.03?u.fire:ecFireAt(u.tx,u.tz,16);
    u.fire=fire;
    var fx=fire?fire.x:u.tx,fz=fire?fire.z:u.tz;
    var spraying=false;
    u.crew.forEach(function(p,ci){
      if(p._npc&&p._npc.state!=='home')return; /* apanhou: volta já */
      if(p.state==='go'){
        var dx=p.mesh.position.x-fx,dz=p.mesh.position.z-fz;
        var d=Math.max(1,Math.sqrt(dx*dx+dz*dz));
        var tx=fx+dx/d*6.2+(ci?1.4:-1.4),tz=fz+dz/d*6.2;
        if(ecCrewStep(p,dt,time,tx,tz,2.7))p.state='spray';
      }else if(p.state==='spray'){
        spraying=true;
        p.mesh.rotation.y=angleLerp(p.mesh.rotation.y,
          Math.atan2(fx-p.mesh.position.x,fz-p.mesh.position.z),
          1-Math.pow(0.001,dt));
        animatePerson(p.mesh,0,dt,time+p.phase);
        if(p.mesh.userData.armR)p.mesh.userData.armR.rotation.x=-1.35;
        if(p.mesh.userData.armL)p.mesh.userData.armL.rotation.x=-1.1;
        /* jato de água: arco de gotas até o fogo + vapor */
        var sx=p.mesh.position.x+Math.sin(p.mesh.rotation.y)*0.55;
        var sz=p.mesh.position.z+Math.cos(p.mesh.rotation.y)*0.55;
        var sy=p.mesh.position.y+1.25;
        var n=Math.round(3*ecScale())+1;
        for(var k=0;k<n;k++){
          var tt=Math.random();
          spawnPuff(lerp(sx,fx,tt)+rand(-0.3,0.3)*(0.3+tt),
            lerp(sy,groundHeight(fx,fz)+0.8,tt)+Math.sin(tt*3.14)*1.5,
            lerp(sz,fz,tt)+rand(-0.3,0.3)*(0.3+tt),{
              color:pick([0xbfe4ff,0xe8f4ff,0x8fc8f2]),size:rand(0.22,0.44),
              vx:(fx-sx)*0.24,vy:rand(-0.4,0.6),vz:(fz-sz)*0.24,
              life:rand(0.3,0.55),opacity:0.75,grow:1.7,drag:0.7});
        }
      }
    });
    if(spraying&&fire){
      u.state='work';
      fire.hosed=0.6;
      fire.fuel-=dt*3.4;
      fire.intensity=Math.max(0,fire.intensity-dt*0.14);
      if(Math.random()<dt*9) /* vapor subindo do fogo molhado */
        spawnPuff(fx+rand(-0.8,0.8),groundHeight(fx,fz)+1.2,fz+rand(-0.8,0.8),{
          color:0xeef2f5,size:rand(1,1.9),vy:rand(1.8,3),
          life:rand(1.2,2.2),opacity:0.55,grow:2.6,drag:0.6});
      if(fire.car&&fire.car.burning>0&&fire.intensity<0.22){
        fire.car.burning=0; /* apagaram antes de explodir */
        if(fire.car.health<=0)fire.car.health=6;
        toast('🚒 FOGO APAGADO','Os bombeiros salvaram o carro antes da explosão',3200);
      }
    }
    if((!fire&&u.state==='work')||u.t>85){
      if(u.state==='work')
        toast('🚒 INCÊNDIO CONTROLADO','Os bombeiros apagaram o fogo, sócio',3000);
      u.state='return';
    }
    if(!fire&&u.state==='deploy'&&u.t>26)u.state='return';
  }
}

/* ocorrência médica: ferido no chão perto do jogador, ou o
   próprio jogador bem machucado a pé */
function ecScanMedical(dt){
  EC.medScanT=(EC.medScanT||0)-dt;
  if(EC.medScanT>0)return;
  EC.medScanT=0.8;
  if(!P.started||P.dead)return;
  for(var i=0;i<peds.length;i++){
    var ped=peds[i];
    if(ped.densityOff||ped.state!=='down'||ped._ecPatient)continue;
    var hp=ped.hp===undefined?60:ped.hp;
    var px=ped.mesh.position.x,pz=ped.mesh.position.z;
    if(hp<40&&ecNearPlayer(px,pz,95)){
      ped._ecPatient=true;
      ped.timer=Math.max(ped.timer,30); /* espera o socorro no chão */
      ecDispatch('medical',px,pz,{ped:ped});
      return;
    }
  }
  if(P.health<30&&!P.inCar&&!P.dead)
    ecDispatch('medical',P.x,P.z,{});
}

/* ---------- ganchos nos sistemas que já existem ---------- */
var _ecOrigExplodeAt=explodeAt;
explodeAt=function(x,y,z,radius,power,opts){
  _ecOrigExplodeAt(x,y,z,radius,power,opts);
  try{ecOnExplosion(x,y,z,radius||11,power||100,opts||{});}catch(e){}
};

/* ---------- tick geral (itens 26–30) ---------- */
function updateEmergenciaCombate(dt,time){
  if(ecMode()==='off'){
    /* desligado no experimental: só limpa o que estiver vivo */
    if(EC.units.length)EC.units.slice().forEach(ecRemoveUnit);
    return;
  }
  ecUpdateFires(dt,time);       /* 27 */
  ecUpdateFlashes(dt);          /* 28+29 clarões */
  ecUpdateDebris(dt);           /* 28 destroço */
  ecUpdateShells(dt);           /* 29 cápsulas */
  ecUpdateDecals(dt);           /* 29 furos */
  ecUpdateRecoilSway(dt,time);  /* 30 recuo e mira */
  ecScanMedical(dt);            /* 26 ocorrência médica */
  ecUpdateUnits(dt,time);       /* 26 ambulância/bombeiro */
}
/* escopeta 12: leque visual de bagos ao redor do tiro principal
   (o dano continua o do sistema atual, um raio só) */
function ecShotgunPellets(origin,dir,range){
  for(var i=0;i<6;i++){
    var d=dir.clone();
    d.x+=rand(-0.045,0.045);d.y+=rand(-0.035,0.035);d.z+=rand(-0.045,0.045);
    d.normalize();
    var t=rand(14,Math.min(range,42));
    var ex=origin.x+d.x*t,ey=Math.max(origin.y+d.y*t,groundHeight(origin.x+d.x*t,origin.z+d.z*t)+0.15),
      ez=origin.z+d.z*t;
    if(typeof sideTracer==='function')
      sideTracer(origin.x+d.x*1.2,origin.y+d.y*1.2-0.12,origin.z+d.z*1.2,ex,ey,ez,0xffe2a8);
    spawnPuff(ex,ey,ez,{color:0xd8c9a8,size:0.32,vy:0.9,life:0.4,
      opacity:0.7,grow:1.8,drag:0.6});
  }
}
