/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 07 de 19
   Áudio
   ------------------------------------------------------------
   Amostras reais: motor, cidade, rádio, vozes e efeitos.
   Carregado pelo index.html, em ordem (defer). Escopo global
   compartilhado: var/function daqui é visível nos módulos
   seguintes, igual ao arquivo único original. Não reordenar.
   Mapa dos módulos: assets/js/README.md
   ============================================================ */
"use strict";

/* ================= audio (amostras reais) ================= */
var AC=null,sampleBufs={},ambientNodes=null,sirenRealGain=null;
/* ---- barramento dos sons de FUNDO (motor, sirene, oceano, cidade, rádio,
   efeitos): tudo passa por um filtro passa-baixa antes de sair. Fora do
   carro ele fica escancarado (18 kHz, volume cheio) e não muda nada.
   No interior do carro (banco de trás da cutscene) o filtro fecha pra
   ~680 Hz e o volume cai um pouco: o fundo fica abafado, igual ouvir a
   rua de dentro do carro com a janela fechada. As VOZES do Jason e da
   Lúcia tocam por <audio> direto, fora deste barramento — normais,
   claras, na frente do fundo abafado (pedido do diretor). ---- */
var bgFilter=null,bgGain=null,bgMuffle=0,bgMuffleTarget=0;
function bgOut(){
  if(!AC)return null;
  if(!bgFilter){
    bgFilter=AC.createBiquadFilter();bgFilter.type='lowpass';
    bgFilter.frequency.value=18000;bgFilter.Q.value=0.4;
    bgGain=AC.createGain();bgGain.gain.value=1;
    bgFilter.connect(bgGain);bgGain.connect(AC.destination);
  }
  return bgFilter;
}
function setInteriorMuffle(on){bgMuffleTarget=on?1:0;}
function updateInteriorMuffle(dt){
  if(!AC||!bgFilter)return;
  /* fecha/abre deslizando (~1s), igual a porta do carro fechando —
     nunca um corte seco no meio da fala */
  bgMuffle=lerp(bgMuffle,bgMuffleTarget,1-Math.pow(0.05,dt||0.016));
  if(Math.abs(bgMuffle-bgMuffleTarget)<0.002)bgMuffle=bgMuffleTarget;
  bgFilter.frequency.value=18000*Math.pow(680/18000,bgMuffle);
  bgGain.gain.value=lerp(1,0.58,bgMuffle);
}
var SOUND_URLS={"siren":"assets/siren.mp3","ocean":"assets/ocean.mp3","city":"assets/city.mp3","crash":"assets/crash.mp3","horn":"assets/horn.mp3","engine":"assets/engine.mp3","radio":"assets/radio.mp3","steps":"assets/steps.mp3","door":"assets/door.mp3","skid":"assets/skid.mp3","cash":"assets/cash.mp3","policeradio":"assets/policeradio.mp3","boom":"assets/boom.mp3",
/* rodada 2026-12-23 — sons REAIS novos, baixados de fonte livre (Wikimedia Commons):
   glass/glassstep/rain = Gravity Sound, CC BY 4.0 (glass breaking 1-3; walking on
   gravel filtrado p/ crocância; rain on leaves, loop cruzado sem emenda);
   thunder = "Thunder 01" de Amuzujoe, CC BY-SA 4.0. Arquivos locais em assets/. */
"glass":"assets/glass.mp3","glassstep":"assets/glassstep.mp3",
"rain":"assets/rain.mp3","thunder":"assets/thunder.mp3",
/* rodada 2026-12-24 itens 11-12 — sons REAIS Wikimedia Commons: dog = "Barking of a dog 2"
   de Amada44 (CC BY-SA); cat = "Felis silvestris catus meows" de Tobias Puderer (CC BY-SA 3.0);
   dove = "Dove cooing" de mary905 (domínio público) — arrulho suave, NADA de gaivota. */
"dog":"assets/dog.mp3","cat":"assets/cat.mp3","dove":"assets/dove.mp3"};
function decodeBuf(buf){
  return new Promise(function(resolve,reject){
    var p=AC.decodeAudioData(buf,resolve,reject);
    if(p&&p.then)p.then(resolve,reject);
  });
}
var sampleLoading={};
function loadSamples(){
  /* sons locais DEPOIS do menu (diretor 23/12): enquanto o mundo monta em
     etapas, nenhum mp3 compete por rede/CPU. Depois, um por vez espaçado
     (fraco mais espaçado) — baixar/decodificar tudo de uma vez engasgava. */
  var boot=window.__gtBoot;
  if(boot&&!boot.ready){boot.audioWanted=true;return;}
  var weak=qIndex<=1||PERF.weak||PERF.mid;
  Object.keys(SOUND_URLS).forEach(function(name,i){
    if(sampleBufs[name]||sampleLoading[name])return;
    sampleLoading[name]=true;
    setTimeout(function(){
      fetch(SOUND_URLS[name])
        .then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();})
        .then(decodeBuf)
        .then(function(decoded){sampleBufs[name]=decoded;sampleLoading[name]=false;})
        .catch(function(){sampleLoading[name]=false;});
    },i*(weak?420:160));
  });
}
function playSample(name,vol,loop,fadeIn,fadeOutAt,rate,maxDur){
  if(!AC||!sampleBufs[name])return null;
  var src=AC.createBufferSource();src.buffer=sampleBufs[name];src.loop=!!loop;if(rate)src.playbackRate.value=rate;
  var g=AC.createGain();var t=AC.currentTime;
  var target=Math.max(vol,0.0001);
  g.gain.setValueAtTime(fadeIn?0.0001:target,t);
  if(fadeIn)g.gain.exponentialRampToValueAtTime(target,t+fadeIn);
  src.connect(g);g.connect(bgOut());
  var started=false;
  try{src.start();started=true;}catch(e){}
  if(fadeOutAt){
    g.gain.setValueAtTime(target,t+fadeOutAt);
    g.gain.exponentialRampToValueAtTime(0.001,t+fadeOutAt+1.1);
    if(started){try{src.stop(t+fadeOutAt+1.2);}catch(e){}}
  }
  if(maxDur&&started){
    try{
      g.gain.setValueAtTime(target,t+Math.max(0,maxDur-0.09));
      g.gain.exponentialRampToValueAtTime(0.001,t+maxDur);
      src.stop(t+maxDur+0.02);
    }catch(e){}
  }
  return{gain:g,src:src,started:started};
}
/* ---- fatia de amostra real com posição no espaço (pan + filtro) ----
   Base dos passos dos NPCs: cada passada é um trecho da gravação real
   de passos, no volume/pan de onde o NPC está. Nada sintetizado. */
function playRealSlice(name,vol,rate,offset,dur,pan,filterFreq){
  if(!AC||!sampleBufs[name]||vol<=0.003)return null;
  try{
    var src=AC.createBufferSource();src.buffer=sampleBufs[name];
    src.playbackRate.value=rate||1;
    var g=AC.createGain();var t=AC.currentTime;
    g.gain.setValueAtTime(Math.max(vol,0.0001),t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+(dur||0.3));
    var out=g;
    if(filterFreq){
      var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=filterFreq;f.Q.value=0.4;
      g.connect(f);out=f;
    }
    if(AC.createStereoPanner&&pan){
      var pn=AC.createStereoPanner();pn.pan.value=clamp(pan,-0.85,0.85);
      out.connect(pn);out=pn;
    }
    src.connect(g);out.connect(bgOut());
    var off=Math.min(offset||0,Math.max(0,sampleBufs[name].duration-0.35));
    src.start(t,off);src.stop(t+(dur||0.3)+0.05);
    return src;
  }catch(e){return null;}
}
function listenerHeading(){
  if(typeof P!=='undefined'&&P.inCar)return P.inCar.heading;
  return (typeof P!=='undefined')?P.heading:0;
}
function panFor(x,z){
  var dx=x-P.x,dz=z-P.z;
  var diff=Math.atan2(dx,dz)-listenerHeading();
  return clamp(Math.sin(diff),-0.85,0.85);
}
/* passos dos NPCs (pedestres, sócio, atores): gravação real fatiada nas
   passadas mais claras do arquivo, volume caindo com a distância */
var NPC_STEP_OFFSETS=[6.86,7.46,8.06];
var npcStepIdx=0,lastNpcStepAt=0;
function npcStepSound(x,z,speed,maxVol){
  if(!AC||!sampleBufs.steps||typeof P==='undefined'||!P.started)return;
  var d=dist2d(x,z,P.x,P.z);
  if(d>28||speed<0.7)return;
  var now=performance.now();
  if(now-lastNpcStepAt<85&&d>9)return; /* multidão não vira metralhadora */
  lastNpcStepAt=now;
  var surf=surfaceAt(x,z);
  var surfVol={asphalt:1,sidewalk:1,grass:0.45,sand:0.4,pier:0.85}[surf];
  if(surfVol===undefined)surfVol=0.8;
  var vol=(maxVol||0.30)*Math.pow(clamp(1-d/28,0,1),1.55)*surfVol*(speed>4?1.25:1);
  var filter={asphalt:9000,sidewalk:9000,grass:1400,sand:1100,pier:3200}[surf]||6000;
  npcStepIdx=(npcStepIdx+1)%NPC_STEP_OFFSETS.length;
  playRealSlice('steps',vol,(speed>4?1.08:0.96)*(npcStepIdx%2?1.03:0.95),
    NPC_STEP_OFFSETS[npcStepIdx],0.30,panFor(x,z),filter);
}
/* ---- motor sintetizado por RPM (exceção autorizada pelo diretor) ----
   A amostra real em loop ficava "vam, vam, vam" bombeando mesmo com o
   acelerador segurado. Agora o som nasce do giro do motor: o RPM sobe
   dentro da marcha conforme a velocidade, cai na troca e segura firme
   enquanto o pé estiver no acelerador — sem bombear. Vale pro carro do
   jogador e pros NPCs. A gravação real antiga do motor não sumiu: virou
   fundo sonoro da cidade, bem abafada e baixa (ver startAmbience). */
function makeEngineVoice(withNoise){
  if(!AC)return null;
  try{
    var out=AC.createGain();out.gain.value=0.0001;
    var filt=AC.createBiquadFilter();filt.type='lowpass';filt.frequency.value=520;filt.Q.value=1.1;
    var mix=AC.createGain();mix.gain.value=1;
    mix.connect(filt);filt.connect(out);
    function osc(type,freq,g){
      var o=AC.createOscillator();o.type=type;o.frequency.value=freq;
      var og=AC.createGain();og.gain.value=g;
      o.connect(og);og.connect(mix);o.start();return o;
    }
    var o1=osc('sawtooth',30,0.55);   /* explosões: 2 por volta (4 cilindros) */
    var o2=osc('sawtooth',60,0.30);   /* harmônico do escapamento */
    var o3=osc('square',15,0.38);     /* sub: a volta do virabrequim */
    var o4=osc('triangle',90,0.15);   /* brilho mecânico */
    var noiseGain=null,noiseBp=null;
    if(withNoise){
      if(!noiseBuf){
        noiseBuf=AC.createBuffer(1,AC.sampleRate*1.4,AC.sampleRate);
        var ch=noiseBuf.getChannelData(0),last=0;
        for(var i=0;i<ch.length;i++){var w=Math.random()*2-1;last=(last+0.32*w)/1.32;ch[i]=last*2.6;}
      }
      var ns=AC.createBufferSource();ns.buffer=noiseBuf;ns.loop=true;
      noiseBp=AC.createBiquadFilter();noiseBp.type='bandpass';noiseBp.frequency.value=1100;noiseBp.Q.value=0.7;
      noiseGain=AC.createGain();noiseGain.gain.value=0;
      ns.connect(noiseBp);noiseBp.connect(noiseGain);noiseGain.connect(mix);ns.start();
    }
    return {out:out,
      set:function(rpm,load,vol,doppler){
        var t=AC.currentTime,f=Math.max(18,rpm/30)*(doppler||1); /* rpm/60 voltas x 2 explosões */
        o1.frequency.setTargetAtTime(f,t,0.035);
        o2.frequency.setTargetAtTime(f*2.003,t,0.035);
        o3.frequency.setTargetAtTime(f*0.5,t,0.035);
        o4.frequency.setTargetAtTime(f*3.01,t,0.035);
        filt.frequency.setTargetAtTime(340+rpm*0.52+load*1050,t,0.06);
        if(noiseGain){
          noiseGain.gain.setTargetAtTime(0.05*load+0.012*clamp(rpm/6500,0,1),t,0.08);
          noiseBp.frequency.setTargetAtTime(700+rpm*0.22,t,0.08);
        }
        out.gain.setTargetAtTime(Math.max(vol,0.0001),t,0.07);
      },
      silence:function(){try{out.gain.setTargetAtTime(0.0001,AC.currentTime,0.08);}catch(e){}}
    };
  }catch(e){return null;}
}
/* giro do motor a partir da velocidade e da marcha: sobe na marcha,
   cai na troca, parado acelerando gira em ponto morto */
var GEAR_TOPS=[12,18,25.5,34,45]; /* topo de cada marcha (m/s), escala pelo tipo do carro */
function engineRpmTarget(car,throttle01){
  var sp=Math.abs(car.speed),max=carMaxSpeed(car);
  var idle=850,red=car.type==='moto'?9000:(car.super?6800:5600);
  if(car.speed<-0.4)return idle+clamp(sp/11,0,1)*(red-idle)*0.7; /* ré */
  /* pé leve troca de marcha mais cedo (cruzeiro calmo); pé no fundo
     estica a marcha e o giro sobe — kickdown natural ao acelerar */
  var scale=(max/34)*(0.66+0.34*clamp(throttle01,0,1));
  var lo=0,rpm=red;
  for(var i=0;i<GEAR_TOPS.length;i++){
    var top=GEAR_TOPS[i]*scale;
    if(sp<=top||i===GEAR_TOPS.length-1){
      var f=clamp((sp-lo)/Math.max(2,top-lo),0,1);
      var bottom=idle+i*520*(red/5600);
      rpm=bottom+(0.02+0.98*Math.pow(f,1.6))*(red-bottom);
      break;
    }
    lo=top;
  }
  /* piso de giro pela velocidade: na troca o RPM cai, mas não despenca;
     teto pelo pé: cruzeiro de pé leve não fica gritando na marcha curta */
  rpm=Math.max(rpm,Math.min(3900,idle+sp*140*(red/5600)));
  if(sp>1.6)rpm=Math.min(rpm,(2600+3200*clamp(throttle01,0,1))*(red/5600));
  if(sp<1.6&&throttle01>0.05){
    var rev=idle+throttle01*(red*0.72-idle);
    rpm=Math.max(rpm,rev*(1-sp/1.6)+rpm*(sp/1.6));
  }
  return Math.min(rpm,red);
}
function smoothRpm(car,target,dt){
  if(car._rpm===undefined||!isFinite(car._rpm))car._rpm=880;
  var k=target>car._rpm?1-Math.pow(0.002,dt):1-Math.pow(0.01,dt);
  car._rpm=lerp(car._rpm,target,k);
  return car._rpm;
}
var playerEngineVoice=null;
function ensurePlayerEngine(){
  if(!AC)return null;
  if(!playerEngineVoice){
    playerEngineVoice=makeEngineVoice(true);
    if(playerEngineVoice)playerEngineVoice.out.connect(bgOut());
  }
  return playerEngineVoice;
}
function playerEngineAudio(car,throttle,turbo,dt){
  var v=ensurePlayerEngine();if(!v)return;
  var load=clamp(Math.abs(throttle),0,1);
  var rpm=smoothRpm(car,engineRpmTarget(car,throttle>0?throttle:0),dt||0.016);
  var vol=0.13+load*0.17+clamp(Math.abs(car.speed)/42,0,1)*0.07+(turbo?0.03:0);
  if(car.health<25)vol*=0.75; /* motor detonado perde fôlego também no som */
  /* escapamento dinâmico: a tosse da falha derruba giro e volume juntos
     (modulação do motor por RPM autorizado, nenhum som sintetizado novo) */
  if(typeof carMisfireFactor==='function'){
    var mf=carMisfireFactor(car,typeof elapsed!=='undefined'?elapsed:0);
    rpm*=0.82+0.18*mf;vol*=0.72+0.28*mf;
  }
  v.set(rpm,load*(throttle<0?0.25:1),vol,1);
}
function silencePlayerEngine(){
  if(playerEngineVoice)playerEngineVoice.silence();
  if(typeof loopNodes!=='undefined'&&loopNodes.engine)loopNodes.engine.gain.gain.value=0;
}
function cutsceneEngineAudio(vol,rate){
  var v=ensurePlayerEngine();if(!v)return;
  v.set(1150+Math.max(0,rate-0.72)*3300,0.72,vol,1);
}
function playSynthRev(vol){
  if(!AC)return;
  var v=makeEngineVoice(true);if(!v)return;
  v.out.connect(bgOut());
  var t0=performance.now();
  (function tick(){
    var k=(performance.now()-t0)/1700;
    if(k>=1){v.silence();return;}
    var rpm=950+Math.sin(Math.min(1,k*1.15)*Math.PI)*3600;
    v.set(rpm,0.85,vol*Math.sin(Math.min(1,k*1.2)*Math.PI*0.5)*(1-k*0.35),1);
    requestAnimationFrame(tick);
  })();
}
/* ---- carros passando: motor por RPM dos NPCs ----
   Uma voz sintetizada por carro próximo (máx. 6): o giro segue a
   velocidade e a marcha de cada carro, com volume, pan, filtro de
   distância e Doppler conforme ele aproxima, passa e afasta. */
var passByVoices=[];
function passByVoice(i){
  if(passByVoices[i])return passByVoices[i];
  if(!AC)return null;
  try{
    var voice=makeEngineVoice(false);if(!voice)return null;
    var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=900;f.Q.value=0.5;
    var pn=AC.createStereoPanner?AC.createStereoPanner():null;
    voice.out.connect(f);
    if(pn){f.connect(pn);pn.connect(bgOut());}else f.connect(bgOut());
    passByVoices[i]={voice:voice,filter:f,pan:pn,car:null};
    return passByVoices[i];
  }catch(e){return null;}
}
function silencePassBy(){
  if(!AC)return;
  passByVoices.forEach(function(v){if(v)v.voice.silence();});
}
function updatePassByAudio(dt){
  if(!AC||typeof P==='undefined'||!P.started)return;
  if(escOpen||garageOpen||(typeof CUT!=='undefined'&&CUT.active)){silencePassBy();return;}
  var cands=[];
  cars.forEach(function(car){
    if(car===P.inCar||Math.abs(car.speed)<2.6)return;
    var d=dist2d(car.x,car.z,P.x,P.z);
    if(d<64)cands.push({car:car,d:d});
  });
  cands.sort(function(a,b){return a.d-b.d;});
  cands=cands.slice(0,6);
  var used={};
  for(var i=0;i<6;i++){
    var v=passByVoice(i);if(!v)continue;
    /* mantém a voz no mesmo carro enquanto ele estiver por perto */
    var mine=null;
    for(var k=0;k<cands.length;k++)if(cands[k].car===v.car)mine=cands[k];
    if(!mine){
      for(var k2=0;k2<cands.length;k2++){
        if(!used[cands[k2].car.x+','+cands[k2].car.z]){mine=cands[k2];break;}
      }
      v.car=mine?mine.car:null;
    }
    if(!mine){v.voice.silence();continue;}
    used[mine.car.x+','+mine.car.z]=true;
    var car=mine.car,d=mine.d,sp=Math.abs(car.speed);
    var rpmScale={moto:1.3,sport:1.08,police:0.97,taxi:0.9,sedan:0.88,pickup:0.8,food:0.72,tow:0.7}[car.type]||0.88;
    /* giro real do carro: sobe na marcha, cai na troca, sem bombear */
    var rpm=smoothRpm(car,engineRpmTarget(car,0.4),dt||0.016)*rpmScale;
    /* Doppler: aproximando sobe o tom, afastando cai */
    var vx=Math.sin(car.heading)*car.speed,vz=Math.cos(car.heading)*car.speed;
    var approach=d>0.5?((P.x-car.x)*vx+(P.z-car.z)*vz)/d:0;
    var doppler=1+clamp(approach*0.0042,-0.09,0.09);
    var vol=0.40*Math.pow(clamp(1-d/64,0,1),1.35)*clamp(sp/9,0.35,1.15);
    if(P.inCar)vol*=0.55; /* de dentro do seu carro, o dos outros abafa */
    var t=AC.currentTime;
    try{
      v.filter.frequency.setTargetAtTime(420+3400*clamp(1-d/64,0,1),t,0.1);
      if(v.pan)v.pan.pan.setTargetAtTime(panFor(car.x,car.z),t,0.08);
    }catch(e){}
    v.voice.set(rpm,0.5,vol,doppler);
  }
}
/* ---- música SÓ no menu/carregamento (direção do diretor): a faixa que
   ele mandou (tema de carregamento), baixada e dentro do jogo como
   arquivo de áudio de verdade — assets/menu-theme.mp3, em loop, sem
   vídeo e sem nada por cima da tela. Toca por <audio> (streaming
   progressivo: entra rápido e não decodifica 7 min na memória).
   A música antiga (menu-music.mp3) NÃO toca no menu/carregamento:
   ficou só pro cartão de título no fim da cutscene de abertura
   (startFinalTitleMusic), e as duas nunca tocam juntas — uma para a
   outra antes de entrar. A abertura segue só com efeitos. ---- */
var menuMusicNode=null,menuMusicWanted=true,menuMusicLoading=false,introDoneFlag=false;
var menuThemeAudio=null,menuThemeFadeTimer=null,menuThemeWanted=false;
var finalTitleMusicWanted=false;
function ensureMenuTheme(){
  if(menuThemeAudio)return menuThemeAudio;
  try{
    menuThemeAudio=new Audio('assets/menu-theme.mp3');
    menuThemeAudio.loop=true;
    menuThemeAudio.preload='metadata'; /* streaming progressivo: não baixa 6,4MB junto com o mundo */
    menuThemeAudio.volume=0;
  }catch(e){menuThemeAudio=null;}
  return menuThemeAudio;
}
function fadeMenuTheme(toVol,durMs,done){
  var a=ensureMenuTheme();
  if(menuThemeFadeTimer){clearInterval(menuThemeFadeTimer);menuThemeFadeTimer=null;}
  if(!a){if(done)done();return;}
  var from=a.volume,t0=performance.now();
  menuThemeFadeTimer=setInterval(function(){
    var k=Math.min(1,(performance.now()-t0)/durMs);
    try{a.volume=Math.max(0,Math.min(1,from+(toVol-from)*k));}catch(e){}
    if(k>=1){clearInterval(menuThemeFadeTimer);menuThemeFadeTimer=null;if(done)done();}
  },50);
}
function playMenuTheme(){
  var a=ensureMenuTheme();
  if(!a)return;
  if(!a.paused){fadeMenuTheme(0.6,600);return;} /* já tocando: não reinicia */
  /* navegador só libera som depois do primeiro toque: se o play for
     barrado aqui, o próximo toque/tecla chama startMenuMusic de novo */
  try{
    a.volume=0;
    var pr=a.play();
    if(pr&&pr.catch)pr.catch(function(){});
    fadeMenuTheme(0.6,1800);
  }catch(e){}
}
function pauseMenuTheme(fadeMs){
  menuThemeWanted=false;
  var a=menuThemeAudio;
  if(!a||a.paused)return;
  fadeMenuTheme(0,fadeMs||900,function(){
    try{if(!menuThemeWanted)a.pause();}catch(e){}
  });
}
function stopLocalMenuMusic(){
  if(!menuMusicNode)return;
  var n=menuMusicNode;menuMusicNode=null;
  try{
    var t=AC.currentTime;
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setValueAtTime(Math.max(n.gain.gain.value,0.0001),t);
    n.gain.gain.exponentialRampToValueAtTime(0.0001,t+1.5);
    if(n.started)n.src.stop(t+1.6);
  }catch(e){}
}
function loadMenuMusic(){
  if(!AC||sampleBufs.menumusic||menuMusicLoading)return;
  menuMusicLoading=true;
  fetch('assets/menu-music.mp3')
    .then(function(r){if(!r.ok)throw new Error(r.status);return r.arrayBuffer();})
    .then(decodeBuf)
    .then(function(decoded){sampleBufs.menumusic=decoded;menuMusicLoading=false;
      if(finalTitleMusicWanted)startFinalTitleMusic();})
    .catch(function(){menuMusicLoading=false;});
}
function startMenuMusic(){
  var boot=window.__gtBoot;
  if(boot&&!boot.ready){boot.audioWanted=true;return;} /* tema só depois do menu/mundo pronto */
  if(!menuMusicWanted||!introDoneFlag||finalTitleMusicWanted)return;
  if(typeof PHOTO_MODE!=='undefined'&&PHOTO_MODE)return;
  if(typeof P!=='undefined'&&P.started)return;
  stopLocalMenuMusic(); /* a antiga nunca toca por cima da nova */
  menuThemeWanted=true;
  playMenuTheme();
}
function stopMenuMusic(){
  menuMusicWanted=false;finalTitleMusicWanted=false;
  pauseMenuTheme(900);
  stopLocalMenuMusic();
}
/* sem pré-carregar o tema (6,4MB) na abertura: ele nasce no startMenuMusic, depois do menu */
/* ---- abertura: só efeitos sonoros (whoosh de edição + sirene ao fundo) ---- */
var introStartT=0,introSfxTimers=[],introSfxScheduled=false,introSirenNode=null,noiseBuf=null; /* 0 = início da navegação, relógio das animações CSS */
function playWhoosh(dur,vol,freqFrom,freqTo,panFrom,panTo){
  if(!AC)return;
  if(AC.state!=='running')resumeAudio(); /* destravando no gesto: agenda mesmo assim */
  try{
    if(!noiseBuf){
      noiseBuf=AC.createBuffer(1,AC.sampleRate*1.4,AC.sampleRate);
      var ch=noiseBuf.getChannelData(0),last=0;
      for(var i=0;i<ch.length;i++){var w=Math.random()*2-1;last=(last+0.32*w)/1.32;ch[i]=last*2.6;}
    }
    var src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;
    var bp=AC.createBiquadFilter();bp.type='bandpass';bp.Q.value=1.1;
    var t=AC.currentTime;
    bp.frequency.setValueAtTime(freqFrom,t);
    bp.frequency.exponentialRampToValueAtTime(freqTo,t+dur*0.72);
    bp.frequency.exponentialRampToValueAtTime(Math.max(180,freqFrom*0.8),t+dur);
    var g=AC.createGain();
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(vol,t+dur*0.38);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    var out=g;
    if(AC.createStereoPanner&&(panFrom||panTo)){
      var pan=AC.createStereoPanner();
      pan.pan.setValueAtTime(panFrom||0,t);
      pan.pan.linearRampToValueAtTime(panTo||0,t+dur);
      g.connect(pan);out=pan;
    }
    src.connect(bp);bp.connect(g);out.connect(bgOut());
    src.start(t);src.stop(t+dur+0.05);
  }catch(e){}
}
function scheduleIntroSfx(){
  if(introSfxScheduled||introDoneFlag||!AC)return;
  introSfxScheduled=true;
  var elapsed=(performance.now()-introStartT)/1000;
  function cue(at,fn){
    if(at<elapsed-0.15)return; /* já passou na animação: não empilha som atrasado */
    introSfxTimers.push(setTimeout(fn,Math.max(0,(at-elapsed)*1000)));
  }
  cue(1.05,function(){playWhoosh(1.15,0.5,380,1900,-0.35,0.1);});   /* R entra */
  cue(4.35,function(){playWhoosh(1.0,0.44,1900,340,0.1,-0.3);});    /* R sai */
  for(var i=0;i<6;i++)(function(k){
    cue(5.35+k*0.62,function(){playWhoosh(0.62,0.44,620,2700,-0.65+k*0.26,-0.4+k*0.26);});
  })(i);                                                             /* estrelas: whoosh, sem plim */
  cue(9.35,function(){playWhoosh(0.95,0.34,480,1600,-0.25,0.25);}); /* título */
  /* sirene ao fundo durante as estrelas (amostra real, volume baixo) */
  var sirenTries=0;
  var sirenTimer=setInterval(function(){
    var el=(performance.now()-introStartT)/1000;
    if(introDoneFlag||el>9.2){clearInterval(sirenTimer);return;}
    if(el<4.85||!AC||AC.state!=='running'||!sampleBufs.siren){
      if(++sirenTries>60)clearInterval(sirenTimer);
      return;
    }
    clearInterval(sirenTimer);
    introSirenNode=playSample('siren',0.15,true,1.2,Math.max(0.6,9.3-el));
  },280);
  introSfxTimers.push(sirenTimer);
}
function cancelIntroSfx(){
  introSfxTimers.forEach(function(t){clearTimeout(t);clearInterval(t);});
  introSfxTimers=[];
  if(introSirenNode){
    var n=introSirenNode;introSirenNode=null;
    try{
      var t=AC.currentTime;
      n.gain.gain.cancelScheduledValues(t);
      n.gain.gain.setValueAtTime(Math.max(n.gain.gain.value,0.0001),t);
      n.gain.gain.exponentialRampToValueAtTime(0.0001,t+0.6);
      if(n.started)n.src.stop(t+0.7);
    }catch(e){}
  }
}
/* final da cutscene: o cartão de título mantém a faixa antiga abafada
   abrindo o filtro, como sempre foi — a do menu/carregamento já parou
   quando a cutscene começou; aqui ela é pausada de novo por garantia,
   pra nunca tocar junto com a antiga */
function startFinalTitleMusic(){
  finalTitleMusicWanted=true;
  pauseMenuTheme(300);
  if(!AC)return;
  if(!menuMusicNode&&!sampleBufs.menumusic){loadMenuMusic();return;}
  if(!menuMusicNode){
    try{
      var src=AC.createBufferSource();src.buffer=sampleBufs.menumusic;src.loop=true;
      var muffle=AC.createBiquadFilter();muffle.type='lowpass';muffle.frequency.value=1150;muffle.Q.value=0.6;
      var g=AC.createGain();var t0=AC.currentTime;
      g.gain.setValueAtTime(0.0001,t0);
      src.connect(muffle);muffle.connect(g);g.connect(bgOut());
      src.start();
      menuMusicNode={src:src,gain:g,muffle:muffle,started:true};
    }catch(e){menuMusicNode=null;}
  }
  if(menuMusicNode&&AC){
    try{
      var t=AC.currentTime;
      menuMusicNode.muffle.frequency.cancelScheduledValues(t);
      menuMusicNode.muffle.frequency.setValueAtTime(menuMusicNode.muffle.frequency.value,t);
      menuMusicNode.muffle.frequency.exponentialRampToValueAtTime(5200,t+3.2);
      menuMusicNode.gain.gain.cancelScheduledValues(t);
      menuMusicNode.gain.gain.setValueAtTime(Math.max(menuMusicNode.gain.gain.value,0.0001),t);
      menuMusicNode.gain.gain.exponentialRampToValueAtTime(0.6,t+2.6);
    }catch(e){}
  }
}
var loopNodes={};
function loopNode(name,vol,rate){
  if(!AC||!sampleBufs[name])return null;
  if(!loopNodes[name])loopNodes[name]=playSample(name,0.0001,true,0.4);
  var n=loopNodes[name];
  if(n){n.gain.gain.value=lerp(n.gain.gain.value,vol,0.12);if(rate)n.src.playbackRate.value=rate;}
  return n;
}
function startAmbience(){
  if(!AC)return;
  if(ambientNodes&&ambientNodes.ocean&&ambientNodes.city&&ambientNodes.engineBg)return;
  /* amostra ainda baixando na primeira chamada não pode matar o ambiente
     pra sempre: completa o que faltou na próxima vez que chamarem */
  ambientNodes=ambientNodes||{ocean:null,city:null,engineBg:null};
  if(!ambientNodes.ocean)ambientNodes.ocean=playSample('ocean',0.0,true,2.5);
  if(!ambientNodes.city)ambientNodes.city=playSample('city',0.0,true,2.5);
  if(!ambientNodes.engineBg&&sampleBufs.engine){
    /* a gravação real antiga do motor vira fundo sonoro da cidade:
       bem abafada (passa-baixa fechado) e baixinha, igual trânsito longe */
    try{
      var src=AC.createBufferSource();src.buffer=sampleBufs.engine;src.loop=true;
      src.loopStart=1.32;src.loopEnd=Math.min(5.26,sampleBufs.engine.duration-0.04);
      src.playbackRate.value=0.82;
      var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=290;f.Q.value=0.5;
      var g=AC.createGain();var t=AC.currentTime;
      g.gain.setValueAtTime(0.0001,t);
      g.gain.exponentialRampToValueAtTime(0.045,t+3);
      src.connect(f);f.connect(g);g.connect(bgOut());src.start(0,2.1);
      ambientNodes.engineBg={src:src,gain:g,filter:f};
    }catch(e){}
  }
}
var radioOn=true;
function resumeAudio(){
  if(!AC||!AC.resume)return;
  /* 'interrupted' é o estado do iOS depois de ligação/aba; resume fora de
     gesto pode rejeitar a promise — sem catch virava erro no console */
  if(AC.state==='suspended'||AC.state==='interrupted'){
    try{var pr=AC.resume();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}
  }
}
function initAudio(){
  var boot=window.__gtBoot;
  if(boot&&!boot.ready){
    /* mundo ainda montando: só destrava o contexto no gesto; amostras,
       vozes e tema esperam o menu/mundo pronto (boot chama de novo) */
    boot.audioWanted=true;
    if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){AC=null;}}
    resumeAudio();return;
  }
  if(AC){resumeAudio();loadSamples();scheduleIntroSfx();startMenuMusic();return;}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    resumeAudio();
    loadSamples();
    preloadVoices(); /* falas em fila desde o primeiro toque, prontas pra cutscene */
    scheduleIntroSfx();
    startMenuMusic();
  }catch(e){AC=null;startMenuMusic();} /* sem WebAudio a música do menu ainda toca pelo <audio> */
}
function blip(){/* sem som sintetizado: amostras reais ou silêncio */}
/* ---- BUZINA nova (exceção autorizada pelo diretor só pra buzina) ----
   Síntese ORIGINAL de buzina dual-tone de sedã moderno encorpado:
   fundamentais 370 Hz + 440 Hz (terça menor), cada uma com harmônicos
   2x/3x/4x/5x decrescentes, leve saturação e presença em 2–3 kHz.
   Sem copiar/baixar áudio de nenhum jogo e sem mudar carro nenhum.
   Segurar = som contínuo estável; toque curto = bipe limpo. */
var hornNodes=null;
function hornStart(vol,pitch){ /* item 75: tom por tipo de carro */
  if(!AC||hornNodes)return;
  try{
    resumeAudio();
    var t=AC.currentTime;
    var master=AC.createGain();
    master.gain.setValueAtTime(0.0001,t);
    master.gain.exponentialRampToValueAtTime(vol||0.42,t+0.008); /* ataque ~8ms */
    var shaper=AC.createWaveShaper();
    var curve=new Float32Array(256);
    for(var i=0;i<256;i++){var v=i/128-1;curve[i]=Math.tanh(v*1.6);}
    shaper.curve=curve;
    var presence=AC.createBiquadFilter();presence.type='peaking';
    presence.frequency.value=2600;presence.Q.value=0.9;presence.gain.value=5;
    var lp=AC.createBiquadFilter();lp.type='lowpass';
    lp.frequency.value=5200;lp.Q.value=0.4;
    master.connect(shaper);shaper.connect(presence);presence.connect(lp);lp.connect(bgOut());
    var oscs=[];
    [370,440].forEach(function(fBase){ var f0=fBase*(pitch||1);
      [[1,0.55],[2,0.34],[3,0.20],[4,0.11],[5,0.06]].forEach(function(h){
        var o=AC.createOscillator();
        o.type=h[0]===1?'triangle':'sine';
        o.frequency.value=f0*h[0];
        var g=AC.createGain();g.gain.value=h[1];
        o.connect(g);g.connect(master);o.start(t);
        oscs.push(o);
      });
    });
    hornNodes={master:master,oscs:oscs};
  }catch(e){hornNodes=null;}
}
function hornStop(){
  if(!AC||!hornNodes)return;
  var n=hornNodes;hornNodes=null;
  try{
    var t=AC.currentTime;
    n.master.gain.cancelScheduledValues(t);
    n.master.gain.setValueAtTime(Math.max(n.master.gain.value,0.0001),t);
    n.master.gain.exponentialRampToValueAtTime(0.0001,t+0.045); /* corte ~45ms */
    n.oscs.forEach(function(o){try{o.stop(t+0.07);}catch(e){}});
  }catch(e){}
}
function playHorn(dur,vol){
  hornStart(vol);
  setTimeout(hornStop,Math.round((dur||0.42)*1000));
}
/* ---- ALARME de carro (correção 24/12 noite, teste do diretor) ----
   Antes o alarme era a própria buzina dual-tone disparada no soco —
   som errado e com cara de buzina mal feita. Alarme de verdade é
   sirene eletrônica: chirps curtos alternados (sobe/desce), envelope
   limpo, harmônico discreto, volume contido pela distância, para
   sozinho em ~2,6 s e tem trava por carro pra não repetir sem parar.
   Não toca no carro da Lúcia/do jogador, nem ao entrar nele, nem em
   destroço. Buzina continua só no botão/tecla de buzina. */
function stopCarAlarm(car){
  if(!car||!car._alarmNodes)return;
  var n=car._alarmNodes;car._alarmNodes=null;
  try{
    var t=AC?AC.currentTime:0;
    if(AC&&n.master){
      n.master.gain.cancelScheduledValues(t);
      n.master.gain.setValueAtTime(Math.max(n.master.gain.value,0.0001),t);
      n.master.gain.exponentialRampToValueAtTime(0.0001,t+0.06);
    }
    n.oscs.forEach(function(o){try{o.stop(t+0.09);}catch(e){}});
  }catch(e){}
}
function carAlarm(car){
  if(!AC||!car||car.wrecked||car.burning>0)return false;
  if(car.owner==='player'||car.mode==='player'||car.mode==='partner')return false;
  if(typeof heroCar!=='undefined'&&car===heroCar)return false;
  if(typeof P!=='undefined'&&P.inCar===car)return false;
  var now=(window.performance&&performance.now)?performance.now():Date.now();
  if(car._alarmNodes||now<(car._alarmCd||0))return false; /* já tocando / trava anti-spam */
  var dist=(typeof P!=='undefined')?dist2d(P.x,P.z,car.x,car.z):8;
  if(dist>58)return false; /* longe demais: nem nasce */
  try{
    resumeAudio();
    car._alarmCd=now+9000;
    var t0=AC.currentTime+0.02;
    var vol=0.17*clamp(1.12-dist/58,0.14,1); /* contido, cai com a distância */
    var master=AC.createGain();master.gain.value=1;
    var bp=AC.createBiquadFilter();bp.type='bandpass';
    bp.frequency.value=1650;bp.Q.value=0.55; /* corpo de sirene eletrônica, sem chiado cru */
    var lp=AC.createBiquadFilter();lp.type='lowpass';
    lp.frequency.value=dist>26?2600:4600;lp.Q.value=0.4; /* longe = abafado */
    master.connect(bp);bp.connect(lp);lp.connect(bgOut());
    var oscs=[];
    /* 6 chirps alternados: sobe 1250→1880, desce 1880→1250, ~2,6 s no total */
    for(var i=0;i<6;i++){
      var up=i%2===0,ct=t0+i*0.43,dur=0.34;
      [[1,1],[2,0.16]].forEach(function(h){
        var o=AC.createOscillator();o.type='sine';
        o.frequency.setValueAtTime((up?1250:1880)*h[0],ct);
        o.frequency.exponentialRampToValueAtTime((up?1880:1250)*h[0],ct+dur*0.82);
        var g=AC.createGain();
        g.gain.setValueAtTime(0.0001,ct);
        g.gain.exponentialRampToValueAtTime(vol*h[1],ct+0.018);
        g.gain.setValueAtTime(vol*h[1],ct+dur-0.07);
        g.gain.exponentialRampToValueAtTime(0.0001,ct+dur);
        o.connect(g);g.connect(master);
        o.start(ct);o.stop(ct+dur+0.03);
        oscs.push(o);
      });
    }
    car._alarmNodes={master:master,oscs:oscs};
    setTimeout(function(){stopCarAlarm(car);},2850); /* para sozinho, sempre */
    return true;
  }catch(e){car._alarmNodes=null;return false;}
}
function sfx(name){
  if(!AC)return;
  if(name==='cash')playSample('cash',0.55);
  else if(name==='mission'){playSample('policeradio',0.4);setTimeout(function(){playSample('cash',0.5);},180);}
  else if(name==='door')playSample('door',0.8);
  else if(name==='jump')playSample('steps',0.25,false,0,0,1.6);
  else if(name==='hurt'){/* silêncio em vez de som de IA */}
  else if(name==='star')playSample('policeradio',0.45);
  else if(name==='crash')playSample('crash',0.85,false,0,0,1,0.58); /* arquivo local cortado no 1º impacto: sem grito, sem 2ª batida */
  else if(name==='horn')playHorn(0.42,0.42); /* buzina dual-tone nova */
  /* ACABAMENTO 30/12: acoes que eram mudas ganham som REAL ja baixado
     (Wikimedia Commons, licencas no modulo 27): soco=canhit (Gravity
     Sound CC BY 4.0), missao nova=coins, UI=cashregister (dominio
     publico). Nada sintetizado novo. */
  else if(name==='punch')playSample('canhit',0.5,false,0,0,rand(0.92,1.08),0.35);
  else if(name==='missionStart')playSample('coins',0.42);
  else if(name==='ui')playSample('cashregister',0.30,false,0,0,1.15,0.4);
}
/* ================= SONS DE CADA TERRENO (pedido do diretor) =================
   Cada superfície soa do seu jeito, a pé e de carro:
   asfalto = batida seca + chiado de pneu liso; calçada = passo duro e
   junta ritmada; grama = farfalhar macio; areia = arrastar fofo;
   píer = madeira oca com claque nas tábuas; água = splash.
   Base de ruído filtrado bem baixinho por baixo das amostras reais
   (passos/motor/oceano), nunca na frente delas. */
function ensureNoiseBuf(){
  if(!AC)return null;
  if(!noiseBuf){
    noiseBuf=AC.createBuffer(1,AC.sampleRate*1.4,AC.sampleRate);
    var ch=noiseBuf.getChannelData(0),last=0;
    for(var i=0;i<ch.length;i++){var w=Math.random()*2-1;last=(last+0.32*w)/1.32;ch[i]=last*2.6;}
  }
  return noiseBuf;
}
var SURF_FOLEY={
  /*          tipo      freq  Q    dur   vol    ataque */
  asphalt:  ['bandpass',2600,0.7,0.09,0.20,0.004],
  sidewalk: ['bandpass',3400,1.1,0.07,0.24,0.003],
  grass:    ['lowpass', 1500,0.6,0.24,0.30,0.045],
  sand:     ['bandpass',1900,0.5,0.30,0.22,0.07],
  pier:     ['bandpass', 420,2.6,0.16,0.42,0.004],
  water:    ['bandpass',1100,0.8,0.34,0.34,0.03]
};
function surfBurst(surf,volMul,durMul,freqMul){
  if(!AC||AC.state!=='running'||!ensureNoiseBuf())return;
  var p=SURF_FOLEY[surf]||SURF_FOLEY.asphalt;
  try{
    var t=AC.currentTime,dur=p[3]*(durMul||1);
    var src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;
    src.playbackRate.value=rand(0.92,1.1);
    var f=AC.createBiquadFilter();f.type=p[0];
    f.frequency.value=p[1]*(freqMul||1)*rand(0.9,1.12);f.Q.value=p[2];
    if(surf==='water')f.frequency.exponentialRampToValueAtTime(520,t+dur);
    if(surf==='pier')f.frequency.exponentialRampToValueAtTime(190,t+dur*0.8);
    var g=AC.createGain(),vol=p[4]*(volMul||1);
    g.gain.setValueAtTime(0.0001,t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol,0.0011),t+p[5]);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    src.connect(f);f.connect(g);g.connect(bgOut());
    src.start(t,rand(0,0.9));src.stop(t+dur+0.05);
    if(surf==='asphalt'||surf==='sidewalk'||surf==='pier'){
      /* corpo grave da batida (sola/tábua), curtinho */
      var o=AC.createOscillator();o.type='sine';
      o.frequency.setValueAtTime(surf==='pier'?128:96,t);
      o.frequency.exponentialRampToValueAtTime(52,t+0.09);
      var og=AC.createGain();
      og.gain.setValueAtTime(0.0001,t);
      og.gain.exponentialRampToValueAtTime(0.10*(volMul||1),t+0.008);
      og.gain.exponentialRampToValueAtTime(0.0001,t+0.1);
      o.connect(og);og.connect(bgOut());
      o.start(t);o.stop(t+0.12);
    }
  }catch(e){}
}
function stepSound(surf,running,inSea){
  if(inSea){ /* água de verdade, nunca sintetizador */
    if(typeof realSplash==='function')realSplash(running?0.34:0.24);
    return;
  }
  surfBurst(surf,running?1.25:0.9,running?0.85:1,running?1.08:1);
}
function landSound(surf){
  if(surf==='water'){
    if(typeof realSplash==='function')realSplash(0.55,0.85);
    if(typeof splashFx==='function'&&typeof P!=='undefined')splashFx(P.x,P.z,3,true);
    return;
  }
  surfBurst(surf,1.7,1.5,0.72);
}
/* junta da calçada / tábua do píer passando sob o pneu */
function jointThump(surf,speedF){
  surfBurst(surf,0.55+speedF*0.8,0.8,surf==='pier'?0.9:1.25);
}
/* loop contínuo do pneu em cada terreno (criado uma vez, só muda filtro/volume) */
var surfLoop=null;
function updateSurfaceLoop(surf,speedAbs,dt){
  if(!AC||AC.state!=='running'||!ensureNoiseBuf())return;
  try{
    if(!surfLoop){
      var src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;
      var f=AC.createBiquadFilter();f.type='bandpass';f.Q.value=0.55;f.frequency.value=900;
      var g=AC.createGain();g.gain.value=0.0001;
      src.connect(f);f.connect(g);g.connect(bgOut());src.start();
      surfLoop={src:src,filter:f,gain:g};
    }
    var sp=clamp(speedAbs/30,0,1);
    var conf={ /* freq base, freq c/ velocidade, volume máx */
      asphalt:[620,1500,0.055],sidewalk:[760,1750,0.07],grass:[480,950,0.13],
      sand:[380,720,0.11],pier:[520,1100,0.085]
    }[surf]||[620,1500,0.055];
    var t=AC.currentTime;
    surfLoop.filter.frequency.setTargetAtTime(conf[0]+(conf[1]-conf[0])*sp,t,0.12);
    surfLoop.gain.gain.setTargetAtTime(speedAbs<1.2?0.0001:conf[2]*clamp(speedAbs/9,0,1),t,0.1);
    surfLoop.src.playbackRate.setTargetAtTime(0.8+sp*0.55,t,0.15);
  }catch(e){}
}
function silenceSurfaceLoop(){
  if(surfLoop&&AC){try{surfLoop.gain.gain.setTargetAtTime(0.0001,AC.currentTime,0.08);}catch(e){}}
}
/* vento na grama/montanha: mesmo ruído, filtro bem grave, sobe com a altura */
var windLoop=null;
function updateWindLoop(strength){
  if(!AC||AC.state!=='running'||!ensureNoiseBuf())return;
  try{
    if(!windLoop){
      var src=AC.createBufferSource();src.buffer=noiseBuf;src.loop=true;src.playbackRate.value=0.5;
      var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=420;f.Q.value=0.4;
      var g=AC.createGain();g.gain.value=0.0001;
      src.connect(f);f.connect(g);g.connect(bgOut());src.start();
      windLoop={filter:f,gain:g};
    }
    var t=AC.currentTime,s=clamp(strength,0,1);
    windLoop.filter.frequency.setTargetAtTime(340+s*520,t,0.4);
    windLoop.gain.gain.setTargetAtTime(0.008+s*0.075,t,0.4);
  }catch(e){}
}

/* ---- falas entre Jason e Lúcia fora da cutscene, com a MESMA voz das
   cutscenes (diretor): batida de carro, soco nos protagonistas e as
   respostas às ordens pro sócio ---- */
var BANTER={
 luciaCrash:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/28-lucia-batida.mp3',text:'Ei, cara, você não sabe dirigir, bonezão?'},
 jasonCrash:{who:'JASON',color:'#2effc4',file:'assets/voices/29-jason-batida.mp3',text:'Esse carro não vai sobreviver nas suas mãos.'},
 luciaReply:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/30-lucia-resposta.mp3',text:'Quem não vai sobreviver é você quando falar isso de novo.'},
 jasonPunch:{who:'JASON',color:'#2effc4',file:'assets/voices/31-jason-soco.mp3',text:'hey lucia, você está brava, ou isso foi pra me manter acordado?'},
 luciaPunch:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/32-lucia-soco.mp3',text:'Nossa esse soco foi uma virada de ano, mas então toma esse'},
 luciaQuiet:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/33-lucia-quietes.mp3',text:'agora estamos quietes'},
 jasonFollow:{who:'JASON',color:'#2effc4',file:'assets/voices/34-jason-seguir.mp3',text:'Tô contigo, sócio. Não desgruda.'},
 luciaFollow:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/35-lucia-seguir.mp3',text:'Tô contigo, sócio. Não desgruda.'},
 jasonStay:{who:'JASON',color:'#2effc4',file:'assets/voices/36-jason-parado.mp3',text:'Beleza, fico parado aqui. Não demora, hein.'},
 luciaStay:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/37-lucia-parada.mp3',text:'Beleza, fico parada aqui. Não demora, hein.'},
 jasonHome:{who:'JASON',color:'#2effc4',file:'assets/voices/38-jason-casa.mp3',text:'Vou pra mansão. Te espero lá, sócio.'},
 luciaHome:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/39-lucia-casa.mp3',text:'Vou pra mansão. Te espero lá, sócio.'},
 jasonDecoy:{who:'JASON',color:'#2effc4',file:'assets/voices/40-jason-despistar.mp3',text:'Deixa comigo — vou chamar a atenção deles por 2 minutos. Some daqui!'},
 luciaDecoy:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/41-lucia-despistar.mp3',text:'Deixa comigo — vou chamar a atenção deles por 2 minutos. Some daqui!'},
 jasonBack:{who:'JASON',color:'#2effc4',file:'assets/voices/42-jason-voltei.mp3',text:'Despistei eles, sócio. Voltei pra você.'},
 luciaBack:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/43-lucia-voltei.mp3',text:'Despistei eles, sócio. Voltei pra você.'},
 jasonArrived:{who:'JASON',color:'#2effc4',file:'assets/voices/44-jason-cheguei.mp3',text:'Cheguei na mansão. Tô te esperando, sócio.'},
 luciaArrived:{who:'LÚCIA',color:'#ff7ab8',file:'assets/voices/45-lucia-cheguei.mp3',text:'Cheguei na mansão. Tô te esperando, sócio.'}
};
var banterAudios={},banterCdUntil=0,banterTimer=null,banterCurrent=null;
/* falas nascem preguiçosas (depois do menu, na fila do preloadVoices):
   criar 18 <audio> na abertura disputava rede com a montagem do mundo */
function ensureBanterAudio(k){
  if(!banterAudios[k]&&BANTER[k]){
    try{var a=new Audio(BANTER[k].file);a.preload='metadata';banterAudios[k]=a;}catch(e){}
  }
  return banterAudios[k];
}
function playBanterLine(key,done,opts){
  /* bug: a fala atrasada tocava mesmo após sair do carro, morrer ou entrar
     na cutscene. opts.foot = fala a pé (soco/ordens); sem isso, só no carro */
  if(!P.started||P.dead||(typeof CUT!=='undefined'&&CUT.active))return;
  if(!(opts&&opts.foot)&&!P.inCar)return;
  var line=BANTER[key],a=ensureBanterAudio(key);
  if(!line)return;
  if(banterCurrent&&banterCurrent!==a){try{banterCurrent.pause();}catch(e){}}
  banterCurrent=a||null;
  $('banterWho').textContent=line.who;$('banterWho').style.color=line.color;
  $('banterLine').textContent=line.text;
  $('banter').classList.add('show');
  var dur=(a&&isFinite(a.duration)&&a.duration>0.4)?a.duration:line.text.length/12.5;
  if(a){try{a.currentTime=0;a.volume=1;var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});}catch(e){}}
  if(banterTimer)clearTimeout(banterTimer);
  banterTimer=setTimeout(function(){
    $('banter').classList.remove('show');
    if(done)setTimeout(done,220);
  },dur*1000+350);
}
function crashBanter(){
  if(!P.started||!P.inCar||P.dead)return;
  if(typeof CUT!=='undefined'&&CUT.active)return;
  var now=performance.now();
  if(now<banterCdUntil)return; /* de vez em quando, não em toda batida */
  banterCdUntil=now+30000;
  if(P.char==='rafa'){ /* Jason bateu: Lúcia provoca */
    setTimeout(function(){playBanterLine('luciaCrash');},450);
  }else{ /* Lúcia bateu: Jason provoca e ela responde */
    setTimeout(function(){playBanterLine('jasonCrash',function(){playBanterLine('luciaReply');});},450);
  }
}
function updateRadio(time){
  loopNode('radio',(radioOn&&P.inCar)?0.34:0);
}
