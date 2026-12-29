/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 26
   Rodada do diretor de 2026-12-25, LOTE 2 (itens 41–50),
   só depois do lote 1 verificado e ZIP guardado:
     ITEM 41 — rádio locutor: notícia do crime do jogador e
               eventos da cidade (texto + voz do aparelho)
     ITEM 42 — celular do jogo no canto, sem pausar a ação
     ITEM 43 — modo foto com filtro, pose, câmera contida e PNG
     ITEM 44 — interiores de loja, posto e garagem com atendente
     ITEM 45 — casa comprável em Vista Alta (placa, save, garagem)
     ITEM 46 — missão curta em cada região (5 regiões)
     ITEM 47 — corrida de rua com aposta e oponente
     ITEM 48 — colecionáveis pelo mapa todo com contador/save
     ITEM 49 — som 3D com eco em interior/beco (amostras reais)
     ITEM 50 — mundo contínuo: streaming/LOD por distância,
               regiões descobertas sem tela de carregamento
   Carregado pelo index.html depois do 25 (escopo global).
   Só muda o que o diretor pediu: Capítulo 1, as 5 secundárias
   roteirizadas, menu antigo, ESC, MODO/DETALHE/META FPS e o
   modo foto ULTRA existente ficam intactos. Nenhum som
   sintetizado novo; locutor usa a voz do próprio aparelho
   (speechSynthesis pt-BR) quando existe, senão só o texto.
   ============================================================ */
"use strict";

/* ---------- lógica pura (testável isolada) ---------- */
function cvNewsForCrime(why,wanted){
  if(wanted>=5)return'URGENTE na Neon FM: perseguição máxima em Neon Bay! A polícia pede pra todo mundo sair das ruas!';
  if(wanted>=3)return'Plantão Neon FM: o xerife tá furioso — '+(why||'crime em Neon Bay')+' Quem viu, ligou pra polícia.';
  return'Neon FM informa: '+(why||'confusão nas ruas de Neon Bay')+' Testemunhas chamaram a polícia.';
}
function cvCityNews(i,phase){
  var list=[
    'Neon FM: trânsito livre na avenida da praça, o metrô elevado tá pontual hoje.',
    'Previsão do tempo: '+(phase==='rain'||phase==='storm'?'chuva forte em Neon Bay — guarda-chuva e farol aceso!':'céu bonito pra passear no Parque do Passeio.'),
    'Corrida de rua clandestina perto da praça: quem tem coragem, aposta e acelera.',
    'Moradores juram que tem estrela neon escondida pela cidade inteira. Quem achar todas, fica rico.',
    'Casa à venda no Condomínio Vista Alta: placa na calçada, preço de gente grande.',
    'Posto Neon com preço novo na bomba e loja de conveniência aberta.',
    'Porto Alto movimentado: guindaste trabalhando e barco saindo pra baía.',
    'Vila Seca em festa: varal cheio, churrasqueira acesa e poeira na estrada de terra.'
  ];
  return list[((i%list.length)+list.length)%list.length];
}
function cvCollectBonus(regionCount,totalCount,regionTotal,total){
  if(totalCount>=total)return 50000;
  if(regionCount>=regionTotal)return 5000;
  return 0;
}
function cvRacePayout(bet,won){return won?bet*2:0;}
function cvEchoAmount(enclosed,dist){
  if(!enclosed)return 0;
  return clamp(0.42-dist*0.004,0.12,0.42);
}
function cvSound3DVol(base,dist,maxD){
  if(dist>=maxD)return 0;
  return base*Math.pow(1-dist/maxD,1.4);
}
function cvStreamTier(dist){
  if(dist<90)return'full';
  if(dist<260)return'mid';
  if(dist<620)return'far';
  return'hidden';
}
function cvHousePrice(){return 250000;}
function cvRegionName(x,z){
  if(typeof expRegionAt==='function'){
    var r=expRegionAt(x,z);
    if(r)return r.name;
  }
  return'NEON BAY';
}

var CV={news:[],newsIdx:0,speaking:0,cityTimer:38,phoneOpen:false,
  phoneTab:'contatos',photo:{on:false,filter:0,pose:0,angle:0,dist:6.5,height:2.2},
  prompt:null,obj:null,houseOwned:false,collect:{},collectMeshes:[],
  regionDone:{},regionMission:null,race:null,attendants:[],built:false,
  discovered:{},streamT:0,echoCd:0};
var CV_SAVE_KEY='gtneon6-cidade-viva-v1';
function cvLoad(){
  try{
    var raw=window.localStorage&&window.localStorage.getItem(CV_SAVE_KEY);
    if(!raw)return;
    var d=JSON.parse(raw);
    if(!d||typeof d!=='object')return;
    CV.houseOwned=!!d.house;
    if(d.collect&&typeof d.collect==='object')CV.collect=d.collect;
    if(d.regionDone&&typeof d.regionDone==='object')CV.regionDone=d.regionDone;
    if(d.discovered&&typeof d.discovered==='object')CV.discovered=d.discovered;
  }catch(e){}
}
function cvSave(){
  try{
    window.localStorage.setItem(CV_SAVE_KEY,JSON.stringify({
      house:CV.houseOwned,collect:CV.collect,
      regionDone:CV.regionDone,discovered:CV.discovered}));
  }catch(e){}
}
cvLoad();
var _cvOrigSaveGame=saveGame;
saveGame=function(force){_cvOrigSaveGame(force);cvSave();};
var _cvOrigReset=resetProgress;
resetProgress=function(){
  _cvOrigReset();
  CV.houseOwned=false;CV.collect={};CV.regionDone={};CV.discovered={};
  CV.collectMeshes.forEach(function(c){c.mesh.visible=true;c.taken=false;});
  cvSave();
};

/* ---------- DOM compartilhado (celular, foto, notícia, prompt) ---------- */
function cvEl(id,css,html){
  var el=document.getElementById(id);
  if(el)return el;
  el=document.createElement('div');el.id=id;el.style.cssText=css;
  if(html)el.innerHTML=html;
  document.body.appendChild(el);
  return el;
}
function cvPromptEl(){
  return cvEl('cvPrompt','position:fixed;left:50%;bottom:96px;transform:translateX(-50%);'+
    'z-index:46;background:rgba(10,2,28,.78);color:#fff;font:700 15px "Arial Narrow",Arial;'+
    'padding:9px 16px;border-radius:12px;border:1px solid rgba(255,210,62,.65);'+
    'display:none;cursor:pointer;text-align:center;max-width:88vw');
}
function cvObjEl(){
  return cvEl('cvObj','position:fixed;left:14px;top:118px;z-index:40;'+
    'background:rgba(10,2,28,.62);color:#fff;font:700 14px "Arial Narrow",Arial;'+
    'padding:8px 12px;border-radius:10px;display:none;max-width:300px;'+
    'border-left:4px solid #ffd23e;pointer-events:none');
}
function cvSetObj(tag,txt,dist){
  CV.obj=tag?{tag:tag,txt:txt,dist:dist}:null;
  var el=cvObjEl();
  if(!tag){el.style.display='none';return;}
  el.style.display='block';
  el.innerHTML='<div style="color:#ffd23e;font-size:11px;letter-spacing:.12em">'+tag+'</div>'+
    '<div>'+txt+'</div>'+(dist!==undefined?'<div style="opacity:.85">◆ '+Math.round(dist)+' m</div>':'');
}

/* ============================================================
   ITEM 49 — SOM 3D COM ECO (base pros outros itens)
   Volume cai com a distância, pan pelo lado da fonte e eco
   curto de amostra real em interior/beco/torre/galpão.
   ============================================================ */
var CV_ECHO_ZONES=[
  {x:-187,z:-68,r:11,name:'loja'},{x:-172,z:-71,r:9,name:'posto'},
  {x:212,z:-52,r:11,name:'garagem'},{x:-35,z:8,r:13,name:'beco'},
  {x:-60,z:-148,r:15,name:'torre'},{x:-285,z:-135,r:16,name:'galpão'},
  {x:675,z:-675,r:12,name:'casa'}
];
function cvEnclosedAt(x,z){
  for(var i=0;i<CV_ECHO_ZONES.length;i++){
    var zn=CV_ECHO_ZONES[i];
    if(dist2d(x,z,zn.x,zn.z)<zn.r)return zn;
  }
  return null;
}
function cvPlay3D(name,x,z,baseVol,rate,maxDur){
  var d=dist2d(x,z,P.x,P.z);
  var vol=cvSound3DVol(baseVol||0.4,d,75);
  if(vol<0.015)return;
  if(P.inCar)vol*=0.55;
  playSample(name,vol,false,0.01,0,rate||1,maxDur||0);
  var zone=cvEnclosedAt(P.x,P.z);
  var echo=cvEchoAmount(!!zone,d);
  if(echo>0){
    setTimeout(function(){
      playSample(name,vol*echo,false,0.01,0,(rate||1)*0.98,maxDur||0);
    },150);
    setTimeout(function(){
      playSample(name,vol*echo*0.5,false,0.01,0,(rate||1)*0.96,maxDur||0);
    },310);
  }
}
/* sons do jogo ouvidos dentro de interior/beco ganham eco */
var _cvOrigPlaySample=playSample;
playSample=function(name,vol,loop,fadeIn,fadeOutAt,rate,maxDur){
  var out=_cvOrigPlaySample(name,vol,loop,fadeIn,fadeOutAt,rate,maxDur);
  try{
    if(!loop&&P.started&&vol>0.08&&elapsed>CV.echoCd&&
       cvEnclosedAt(P.x,P.z)){
      CV.echoCd=elapsed+0.09; /* eco não vira metralhadora */
      var echo=cvEchoAmount(true,8);
      setTimeout(function(){
        _cvOrigPlaySample(name,vol*echo,false,0.01,0,(rate||1)*0.98,maxDur||0);
      },155);
    }
  }catch(e){}
  return out;
};

/* ============================================================
   ITEM 41 — RÁDIO LOCUTOR / NOTÍCIA DO CRIME
   Crime do jogador vira plantão; de tempos em tempos, notícia
   da cidade. Banner na tela + voz do aparelho em pt-BR quando
   o rádio tá ligado no carro. Sem player externo, sem música
   nova, sem direito autoral.
   ============================================================ */
function cvQueueNews(text,urgent){
  CV.news.push({text:text,urgent:!!urgent});
  if(CV.news.length>5)CV.news.shift();
  if(CV.phoneOpen&&CV.phoneTab==='mensagens')cvRenderPhone();
}
var _cvOrigAddWanted=addWanted;
addWanted=function(n,why){
  var before=P.wanted;
  _cvOrigAddWanted(n,why);
  if(P.wanted>before&&n>0)cvQueueNews(cvNewsForCrime(why,P.wanted),P.wanted>=3);
};
var _cvOrigExplodeAt=explodeAt;
explodeAt=function(x,y,z,radius,power,opts){
  _cvOrigExplodeAt(x,y,z,radius,power,opts);
  if(P.started&&dist2d(x,z,P.x,P.z)<160)
    cvQueueNews('Plantão Neon FM: explosão ouvida em '+cvRegionName(x,z)+
      '! Bombeiros a caminho, evitem a área.',true);
};
function cvSpeakNews(item){
  var banner=cvEl('cvNews','position:fixed;left:50%;bottom:26px;transform:translateX(-50%);'+
    'z-index:44;background:linear-gradient(90deg,rgba(120,8,30,.92),rgba(10,2,28,.92));'+
    'color:#fff;font:700 15px "Arial Narrow",Arial;padding:10px 18px;border-radius:12px;'+
    'max-width:88vw;text-align:center;display:none;border:1px solid rgba(255,210,62,.7)');
  banner.textContent='📻 '+item.text;
  banner.style.display='block';
  CV.speaking=Math.max(4.5,item.text.length*0.055);
  try{
    if(window.speechSynthesis&&typeof SpeechSynthesisUtterance!=='undefined'){
      var u=new SpeechSynthesisUtterance(item.text);
      u.lang='pt-BR';u.rate=1.06;u.pitch=0.82;u.volume=0.9;
      var voices=window.speechSynthesis.getVoices()||[];
      for(var i=0;i<voices.length;i++)
        if((voices[i].lang||'').toLowerCase().indexOf('pt')===0){u.voice=voices[i];break;}
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  }catch(e){}
  setTimeout(function(){banner.style.display='none';},CV.speaking*1000);
}
function cvUpdateRadioNews(dt){
  CV.cityTimer-=dt;
  if(CV.cityTimer<=0){
    CV.cityTimer=rand(55,95);
    cvQueueNews(cvCityNews(CV.newsIdx++,
      typeof WEATHER!=='undefined'?WEATHER.phase:'clear'),false);
  }
  if(CV.speaking>0){
    CV.speaking-=dt;
    if(typeof loopNode==='function')loopNode('radio',0.1); /* locutor por cima */
    return;
  }
  if(CV.news.length&&radioOn&&P.inCar&&P.started&&!P.dead){
    cvSpeakNews(CV.news.shift());
  }
}

/* ============================================================
   ITEM 42 — CELULAR DO JOGO (sem pausar)
   T ou botão 📱 abre no canto: contatos, mensagens, mapa e
   foto. O mundo continua andando atrás.
   ============================================================ */
function cvPhoneEl(){
  var el=cvEl('cvPhone','position:fixed;right:14px;bottom:86px;z-index:47;width:248px;'+
    'max-width:78vw;background:rgba(12,8,26,.94);color:#fff;border-radius:22px;'+
    'border:2px solid rgba(255,255,255,.25);padding:12px;display:none;'+
    'font:600 14px "Arial Narrow",Arial;box-shadow:0 14px 40px rgba(0,0,0,.55)');
  return el;
}
function cvPhoneBtn(){
  var b=document.getElementById('cvPhoneBtn');
  if(b)return b;
  b=document.createElement('button');b.id='cvPhoneBtn';b.textContent='📱';
  b.title='Celular do jogo (T)';
  b.style.cssText='position:fixed;right:14px;bottom:34px;z-index:47;width:46px;height:46px;'+
    'border-radius:50%;border:2px solid rgba(255,210,62,.7);background:rgba(10,2,28,.72);'+
    'font-size:21px;cursor:pointer;display:none';
  b.addEventListener('click',function(){cvTogglePhone();});
  document.body.appendChild(b);
  return b;
}
function cvTogglePhone(force){
  CV.phoneOpen=force!==undefined?!!force:!CV.phoneOpen;
  cvPhoneEl().style.display=CV.phoneOpen?'block':'none';
  if(CV.phoneOpen)cvRenderPhone();
  playSample('door',0.16,false,0,0,1.9,0.1);
}
function cvRenderPhone(){
  var el=cvPhoneEl();
  var tabs=[['contatos','Contatos'],['mensagens','Mensagens'],['mapa','Mapa'],['foto','Foto']];
  var html='<div style="display:flex;justify-content:space-between;align-items:center">'+
    '<b>📱 '+(P.char==='luna'?'Lúcia':'Jason')+'</b><span style="opacity:.8">'+
    (typeof sideClockText==='function'?sideClockText():'')+'</span></div>'+
    '<div style="display:flex;gap:5px;margin:9px 0">';
  tabs.forEach(function(t){
    html+='<button data-cvtab="'+t[0]+'" style="flex:1;padding:6px 2px;border-radius:9px;'+
      'border:0;cursor:pointer;font:800 12px Arial;color:'+
      (CV.phoneTab===t[0]?'#160a2e':'#fff')+';background:'+
      (CV.phoneTab===t[0]?'#ffd23e':'rgba(255,255,255,.16)')+'">'+t[1]+'</button>';
  });
  html+='</div><div id="cvPhoneBody" style="min-height:118px;line-height:1.45">';
  if(CV.phoneTab==='contatos'){
    html+='<button data-cvcall="socio" style="width:100%;margin:3px 0;padding:9px;border-radius:10px;border:0;background:rgba(46,255,196,.2);color:#fff;cursor:pointer;text-align:left">☎️ Ligar pro '+
      (P.partnerName||'sócio')+'</button>'+
      '<button data-cvcall="oficina" style="width:100%;margin:3px 0;padding:9px;border-radius:10px;border:0;background:rgba(255,255,255,.13);color:#fff;cursor:pointer;text-align:left">🔧 Oficina Neon</button>'+
      '<button data-cvcall="corrida" style="width:100%;margin:3px 0;padding:9px;border-radius:10px;border:0;background:rgba(255,255,255,.13);color:#fff;cursor:pointer;text-align:left">🏁 Corrida de rua (apostas)</button>'+
      '<div style="opacity:.75;margin-top:6px">O jogo não pausa: fica de olho na rua, sócio.</div>';
  }else if(CV.phoneTab==='mensagens'){
    var msgs=CV.news.slice(-3);
    html+=msgs.length?msgs.map(function(m){
      return'<div style="background:rgba(255,255,255,.1);border-radius:10px;padding:7px 9px;margin:5px 0">📻 '+m.text+'</div>';
    }).join(''):'<div style="opacity:.8">Sem mensagem nova. A Neon FM avisa quando der ruim.</div>';
    if(CV.obj)html+='<div style="margin-top:6px">🎯 '+CV.obj.tag+': '+CV.obj.txt+'</div>';
  }else if(CV.phoneTab==='mapa'){
    var got=Object.keys(CV.collect).filter(function(k){return CV.collect[k];}).length;
    html+='<div>📍 Você tá em <b>'+cvRegionName(P.x,P.z)+'</b></div>'+
      '<div>⭐ Estrelas neon: <b>'+got+'/25</b></div>'+
      '<div>🏠 Casa em Vista Alta: <b>'+(CV.houseOwned?'SUA':'à venda $250.000')+'</b></div>'+
      '<div>🎯 '+(CV.obj?CV.obj.txt:'Sem objetivo extra — segue o Capítulo 1')+'</div>'+
      '<div style="opacity:.75;margin-top:5px">Mapa completo e grande: ESC. Mundo contínuo, sem tela de carregamento entre regiões.</div>';
  }else{
    html+='<button data-cvcall="foto" style="width:100%;padding:11px;border-radius:10px;border:0;background:#ff2e88;color:#fff;cursor:pointer;font-weight:800">📸 Abrir modo foto</button>'+
      '<div style="opacity:.8;margin-top:7px">Filtro, pose, ângulo, zoom e baixar PNG. O modo foto ULTRA do menu continua igual.</div>';
  }
  html+='</div>';
  el.innerHTML=html;
  Array.prototype.forEach.call(el.querySelectorAll('[data-cvtab]'),function(b){
    b.addEventListener('click',function(){CV.phoneTab=b.getAttribute('data-cvtab');cvRenderPhone();});
  });
  Array.prototype.forEach.call(el.querySelectorAll('[data-cvcall]'),function(b){
    b.addEventListener('click',function(){cvPhoneCall(b.getAttribute('data-cvcall'));});
  });
}
function cvPhoneCall(who){
  playSample('door',0.2,false,0,0,2.0,0.12);
  if(who==='socio'){
    var lines=['Tô aqui, sócio. Não faz besteira sem mim.',
      'Atendi. Se a polícia aparecer, eu distraio.',
      'Fala rápido que eu tô de olho na rua.'];
    if(typeof partnerSay==='function')partnerSay(pick(lines),3400,'Phone');
    toast('☎️ '+(P.partnerName||'SÓCIO'),'Ligação feita pelo celular do jogo',2200);
  }else if(who==='oficina'){
    toast('🔧 OFICINA NEON','Conserto, peça e farol: leva o carro pra oficina (marcador no mapa do ESC)',3400);
  }else if(who==='corrida'){
    toast('🏁 CORRIDA DE RUA','Largada perto da praça da fonte — chega de carro e aperta E pra apostar',3600);
  }else if(who==='foto'){
    cvTogglePhone(false);cvTogglePhoto(true);
  }
}

/* ============================================================
   ITEM 43 — MODO FOTO (filtro, pose, câmera contida, PNG)
   ============================================================ */
var CV_FILTERS=[
  {name:'Normal',css:'none'},
  {name:'Neon',css:'saturate(1.65) contrast(1.12) hue-rotate(-8deg)'},
  {name:'Pôr do sol',css:'sepia(.45) saturate(1.5) hue-rotate(-18deg) brightness(1.05)'},
  {name:'Noir',css:'grayscale(1) contrast(1.35) brightness(.96)'},
  {name:'Vintage',css:'sepia(.7) contrast(.92) brightness(1.06)'}
];
var CV_POSES=['Normal','Braços pro alto','Paz e amor','Agachado','Herói'];
function cvPhotoBar(){
  var el=cvEl('cvPhotoBar','position:fixed;left:50%;bottom:24px;transform:translateX(-50%);'+
    'z-index:48;display:none;gap:7px;flex-wrap:wrap;justify-content:center;max-width:94vw');
  if(!el.children.length){
    [['filter','🎨 Filtro'],['pose','🕺 Pose'],['left','◀ Ângulo'],['right','Ângulo ▶'],
     ['zin','＋ Zoom'],['zout','－ Zoom'],['save','⬇ Baixar PNG'],['exit','✕ Sair']
    ].forEach(function(pair){
      var b=document.createElement('button');
      b.textContent=pair[1];
      b.style.cssText='padding:10px 13px;border-radius:12px;border:1px solid rgba(255,210,62,.65);'+
        'background:rgba(10,2,28,.85);color:#fff;font:800 13px Arial;cursor:pointer';
      b.addEventListener('click',function(){cvPhotoAction(pair[0]);});
      el.appendChild(b);
    });
  }
  return el;
}
function cvTogglePhoto(force){
  CV.photo.on=force!==undefined?!!force:!CV.photo.on;
  cvPhotoBar().style.display=CV.photo.on?'flex':'none';
  if(CV.photo.on){
    CV.photo.angle=P.heading+Math.PI;
    toast('📸 MODO FOTO','Filtro, pose, ângulo e zoom — baixa o PNG quando ficar bonito',3200);
  }else if(typeof canvas!=='undefined'&&canvas){
    canvas.style.filter='none';CV.photo.filter=0;
  }
}
function cvPhotoAction(act){
  var ph=CV.photo;
  if(act==='filter'){
    ph.filter=(ph.filter+1)%CV_FILTERS.length;
    if(typeof canvas!=='undefined'&&canvas)
      canvas.style.filter=CV_FILTERS[ph.filter].css;
    toast('🎨 FILTRO: '+CV_FILTERS[ph.filter].name,'',1400);
  }else if(act==='pose'){
    ph.pose=(ph.pose+1)%CV_POSES.length;
    toast('🕺 POSE: '+CV_POSES[ph.pose],'',1400);
  }else if(act==='left')ph.angle-=0.35;
  else if(act==='right')ph.angle+=0.35;
  else if(act==='zin')ph.dist=clamp(ph.dist-0.8,2.6,14);
  else if(act==='zout')ph.dist=clamp(ph.dist+0.8,2.6,14);
  else if(act==='exit')cvTogglePhoto(false);
  else if(act==='save'){
    try{
      if(typeof composer!=='undefined'&&composer&&typeof useComposer==='function'&&useComposer())
        composer.render();
      else renderer.render(scene,camera);
      var url=canvas.toDataURL('image/png');
      var a=document.createElement('a');
      a.href=url;a.download='gt-neon-6-foto.png';
      document.body.appendChild(a);a.click();a.remove();
      toast('📸 FOTO BAIXADA','PNG salvo no aparelho, diretor',2600);
      playSample('door',0.25,false,0,0,1.7,0.12);
    }catch(e){
      toast('📸 FOTO','Não consegui baixar neste aparelho — tenta o modo foto ULTRA do menu',3200);
    }
  }
}
function cvApplyPose(mesh,pose,time){
  var u=mesh.userData;if(!u.armL)return;
  if(pose===1){ /* braços pro alto */
    u.armL.rotation.set(-3.0,0,0.35);u.armR.rotation.set(-3.0,0,-0.35);
    if(u.foreL)u.foreL.rotation.x=-0.15;
    if(u.foreR)u.foreR.rotation.x=-0.15;
  }else if(pose===2){ /* paz e amor */
    u.armR.rotation.set(-2.7,0,-0.25);u.armL.rotation.set(0.25,0,0.55);
    if(u.foreR)u.foreR.rotation.x=-0.35;
    if(u.head)u.head.rotation.z=0.16;
  }else if(pose===3){ /* agachado */
    u.legL.rotation.x=-1.55;u.legR.rotation.x=-1.35;
    if(u.shinL)u.shinL.rotation.x=1.9;
    if(u.shinR)u.shinR.rotation.x=1.9;
    if(u.hips)u.hips.position.y=0.55;
    u.armL.rotation.x=-0.7;u.armR.rotation.x=-0.7;
  }else if(pose===4){ /* herói */
    u.armL.rotation.set(0.3,0,0.85);u.armR.rotation.set(-1.45,0,-0.15);
    if(u.torso)u.torso.rotation.x=-0.08;
    if(u.head)u.head.rotation.x=-0.22;
    u.legL.rotation.x=-0.28;u.legR.rotation.x=0.28;
  }
}
var _cvOrigUpdateCamera=updateCamera;
updateCamera=function(dt,time){
  _cvOrigUpdateCamera(dt,time);
  if(CV.photo.on&&P.started&&!P.dead){
    var ph=CV.photo;
    var cx=P.x+Math.sin(ph.angle)*ph.dist;
    var cz=P.z+Math.cos(ph.angle)*ph.dist;
    camera.position.set(cx,Math.max(groundHeight(cx,cz)+0.7,P.y+ph.height),cz);
    camera.lookAt(P.x,P.y+1.25,P.z);
  }
};

/* ============================================================
   ITEM 44 — INTERIORES: LOJA, POSTO E GARAGEM
   Paredes/teto/porta legíveis sobre os lugares que já existem,
   atendente animado, colisão e saída clara. Mobile: mesmo
   interior, sem enfeite pesado.
   ============================================================ */
function cvWall(w,h,d,x,y,z,mat){
  var m=box(w,h,d,mat,x,y,z);
  colliders.push({x:x,z:z,hw:w/2,hd:d/2});
  return m;
}
function cvAttendant(opt,x,z,heading,label,color){
  var mesh=makePerson(opt);
  mesh.position.set(x,groundHeight(x,z),z);mesh.rotation.y=heading;
  scene.add(mesh);
  if(typeof sideLabelSprite==='function'){
    var lab=sideLabelSprite(label,color||'#ffd23e');
    lab.position.y=2.75;mesh.add(lab);
  }
  var a={mesh:mesh,x:x,z:z,heading:heading,phase:rand(0,6)};
  CV.attendants.push(a);
  /* registro central (módulo 28): atendente vivo, apanha, foge
     e volta pro posto sem fechar o atendimento */
  if(typeof npcRegister==='function')npcRegister({
    type:'atendente',mesh:mesh,owner:a,idleOwned:true,essential:true,
    home:{x:x,z:z,heading:heading}});
  return a;
}
function cvBuildInteriors(){
  if(CV.built)return;CV.built=true;
  var wallLoja=new THREE.MeshStandardMaterial({color:0xe8d8f2,roughness:.85});
  var wallPosto=new THREE.MeshStandardMaterial({color:0xf2e2e8,roughness:.85});
  var roofMat=new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:.85});
  /* LOJA de conveniência do Posto Neon: fecha o interior em volta
     do balcão/prateleiras/atendente que já existiam (missões 01/03) */
  var lx=-187,lz=-68.2,ly=groundHeight(lx,lz);
  box(14.6,0.14,7.6,new THREE.MeshStandardMaterial({color:0xd8c9e8,roughness:.8}),
    lx,ly+0.1,lz).castShadow=false;
  cvWall(14.6,4.1,0.4,lx,ly+2.05,lz-3.7,wallLoja);          /* fundo */
  cvWall(0.4,4.1,7.6,lx-7.2,ly+2.05,lz,wallLoja);           /* oeste */
  cvWall(0.4,4.1,7.6,lx+7.2,ly+2.05,lz,wallLoja);           /* leste */
  cvWall(5.4,4.1,0.4,lx-4.6,ly+2.05,lz+3.7,wallLoja);       /* frente esq. */
  cvWall(5.4,4.1,0.4,lx+4.6,ly+2.05,lz+3.7,wallLoja);       /* frente dir. (porta no meio) */
  box(3.9,1.15,0.4,wallLoja,lx,ly+3.55,lz+3.7);             /* verga da porta */
  box(15.2,0.32,8.2,roofMat,lx,ly+4.3,lz);
  box(4.6,0.9,0.12,new THREE.MeshBasicMaterial({color:0x2effc4}),
    lx,ly+2.9,lz+3.95).castShadow=false;                    /* faixa ABERTO */
  /* geladeira e prateleira extra dentro da loja */
  box(1.6,2.3,0.8,new THREE.MeshStandardMaterial({color:0xbfeaff,roughness:.3,metalness:.2}),
    lx-6.1,ly+1.25,lz-2.9);
  colliders.push({x:lx-6.1,z:lz-2.9,hw:0.9,hd:0.5});
  box(2.6,1.9,0.6,new THREE.MeshStandardMaterial({color:0xff7a3e,roughness:.7}),
    lx+5.9,ly+1.05,lz-3.0);
  colliders.push({x:lx+5.9,z:lz-3.0,hw:1.4,hd:0.4});
  /* POSTO: quiosque do frentista ao lado das bombas, aberto pra pista */
  var px=-171.5,pz=-71,py=groundHeight(px,pz);
  box(6.6,0.14,6.6,new THREE.MeshStandardMaterial({color:0xe8d8dc,roughness:.85}),
    px,py+0.1,pz).castShadow=false;
  cvWall(0.4,3.6,6.6,px+3.2,py+1.8,pz,wallPosto);           /* fundo (leste) */
  cvWall(6.6,3.6,0.4,px,py+1.8,pz-3.2,wallPosto);           /* norte */
  cvWall(6.6,3.6,0.4,px,py+1.8,pz+3.2,wallPosto);           /* sul */
  box(7.2,0.3,7.2,roofMat,px,py+3.85,pz);
  box(2.8,1.05,0.8,new THREE.MeshStandardMaterial({color:0x8a1c3a,roughness:.6}),
    px+1.4,py+0.62,pz);
  colliders.push({x:px+1.4,z:pz,hw:1.5,hd:0.5});
  var priceSign=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.5),
    new THREE.MeshBasicMaterial({map:neonSignTexture('GASOLINA $5,89','#ff2e88',false),transparent:true}));
  priceSign.position.set(px-3.5,py+3.1,pz);priceSign.rotation.y=-Math.PI/2;
  worldGroup.add(priceSign);
  cvAttendant({skin:0x8a5a3c,top:0xff2e88,bottom:0x1c2440,hair:0x14100c,
    cap:0xffffff,hairStyle:'fade',shoes:0xffffff},
    px+2.2,pz,Math.PI/2,'FRENTISTA','#ff8ac2');
  /* GARAGEM DO JÚLIO: interior de oficina de verdade */
  var gx=212,gz=-52,gy=groundHeight(gx,gz);
  [[-2.2],[2.2]].forEach(function(off){ /* postes do elevador */
    box(0.42,3.6,0.42,new THREE.MeshStandardMaterial({color:0xd8342c,roughness:.5,metalness:.4}),
      gx+off[0],gy+1.8,gz+2.6);
    colliders.push({x:gx+off[0],z:gz+2.6,hw:0.32,hd:0.32});
  });
  box(4.8,0.22,0.5,new THREE.MeshStandardMaterial({color:0x3a3f4c,roughness:.6,metalness:.5}),
    gx,gy+3.55,gz+2.6);
  for(var ti=0;ti<3;ti++){ /* pilha de pneus */
    var tire=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.17,8,18),
      new THREE.MeshStandardMaterial({color:0x141418,roughness:.95}));
    tire.rotation.x=Math.PI/2;
    tire.position.set(gx+5.2,gy+0.22+ti*0.36,gz+4.6);
    tire.castShadow=true;worldGroup.add(tire);
  }
  colliders.push({x:gx+5.2,z:gz+4.6,hw:0.6,hd:0.6});
  box(3.4,2.0,0.35,new THREE.MeshStandardMaterial({color:0x2a4d8f,roughness:.7}),
    gx+2.8,gy+1.35,gz-5.6); /* painel de ferramentas */
  box(5.5,0.1,0.5,new THREE.MeshBasicMaterial({color:0xeaf6ff}),
    gx,gy+5.35,gz).castShadow=false; /* luz do teto */
  cvBuildHouse();
  cvBuildCollectibles();
  cvBuildRegionMarkers();
}

/* ============================================================
   ITEM 45 — CASA COMPRÁVEL (Vista Alta)
   Placa VENDE-SE com preço, compra com dinheiro do jogo,
   save persistido, interior pra entrar/dormir e garagem ao
   lado. Mansão da Lúcia intacta.
   ============================================================ */
var CV_HOUSE={x:675,z:-675,signX:666,signZ:-675,garageX:675,garageZ:-692};
var cvHouseSign=null;
function cvBuildHouse(){
  var hx=CV_HOUSE.x,hz=CV_HOUSE.z,hy=groundHeight(hx,hz);
  var wall=new THREE.MeshStandardMaterial({color:0xf2e6d8,roughness:.85});
  var roof=new THREE.MeshStandardMaterial({color:0x8a3a4a,roughness:.8});
  box(13,0.16,11,new THREE.MeshStandardMaterial({color:0xcbbfa8,roughness:.9}),
    hx,hy+0.08,hz).castShadow=false;
  cvWall(13,4.4,0.45,hx,hy+2.2,hz-5.4,wall);
  cvWall(13,4.4,0.45,hx,hy+2.2,hz+5.4,wall);
  cvWall(0.45,4.4,11,hx+6.4,hy+2.2,hz,wall);
  cvWall(0.45,4.4,3.6,hx-6.4,hy+2.2,hz-3.7,wall);   /* frente oeste esq. */
  cvWall(0.45,4.4,3.6,hx-6.4,hy+2.2,hz+3.7,wall);   /* frente oeste dir. (porta no meio) */
  box(0.45,1.5,3.9,wall,hx-6.4,hy+3.7,hz);
  var roofMesh=box(14.2,0.4,12.2,roof,hx,hy+4.75,hz);
  roofMesh.rotation.z=0.06;
  /* interior: sofá, cama, TV, cozinha */
  box(3.2,0.85,1.3,new THREE.MeshStandardMaterial({color:0x2a6ad8,roughness:.9}),
    hx+3.4,hy+0.55,hz-3.4);
  colliders.push({x:hx+3.4,z:hz-3.4,hw:1.7,hd:0.75});
  box(2.6,1.5,0.14,new THREE.MeshBasicMaterial({color:0x101828}),
    hx+3.4,hy+1.8,hz-5.05).castShadow=false;
  box(2.2,0.65,3.4,new THREE.MeshStandardMaterial({color:0xe8e2f2,roughness:.95}),
    hx+4.6,hy+0.45,hz+3.2);
  colliders.push({x:hx+4.6,z:hz+3.2,hw:1.2,hd:1.8});
  box(3.6,1.05,0.9,new THREE.MeshStandardMaterial({color:0x6e4a26,roughness:.8}),
    hx-3.8,hy+0.62,hz+4.6);
  colliders.push({x:hx-3.8,z:hz+4.6,hw:1.9,hd:0.55});
  box(4.5,0.1,0.5,new THREE.MeshBasicMaterial({color:0xfff2d8}),
    hx,hy+4.15,hz).castShadow=false;
  /* garagem ao lado: laje + cobertura */
  var gy2=groundHeight(CV_HOUSE.garageX,CV_HOUSE.garageZ);
  box(8,0.14,7,new THREE.MeshStandardMaterial({color:0x9aa2ae,roughness:.9}),
    CV_HOUSE.garageX,gy2+0.08,CV_HOUSE.garageZ).castShadow=false;
  box(8.6,0.28,7.6,roof,CV_HOUSE.garageX,gy2+3.4,CV_HOUSE.garageZ);
  [[-3.8,-3.3],[3.8,-3.3],[-3.8,3.3],[3.8,3.3]].forEach(function(p){
    box(0.34,3.4,0.34,new THREE.MeshStandardMaterial({color:0x8a93a8,roughness:.6}),
      CV_HOUSE.garageX+p[0],gy2+1.7,CV_HOUSE.garageZ+p[1]);
    colliders.push({x:CV_HOUSE.garageX+p[0],z:CV_HOUSE.garageZ+p[1],hw:0.28,hd:0.28});
  });
  cvRefreshHouseSign();
}
function cvRefreshHouseSign(){
  if(cvHouseSign){worldGroup.remove(cvHouseSign);}
  var sy=groundHeight(CV_HOUSE.signX,CV_HOUSE.signZ);
  var g=new THREE.Group();g.position.set(CV_HOUSE.signX,sy,CV_HOUSE.signZ);
  box(0.14,1.7,0.14,new THREE.MeshStandardMaterial({color:0x6e4a26,roughness:.9}),
    0,0.85,0,g);
  var board=new THREE.Mesh(new THREE.PlaneGeometry(3.6,1.5),
    new THREE.MeshBasicMaterial({
      map:neonSignTexture(CV.houseOwned?'SUA CASA 🏠':'VENDE-SE $250.000',
        CV.houseOwned?'#2effc4':'#ffd23e',false),transparent:true,side:THREE.DoubleSide}));
  board.position.y=1.95;board.rotation.y=-Math.PI/2;g.add(board);
  worldGroup.add(g);cvHouseSign=g;
}
function cvBuyHouse(){
  if(CV.houseOwned)return;
  if(P.money<cvHousePrice()){
    toast('🏠 SEM GRANA','A casa custa $250.000 — missão e corrida enchem o bolso',3400);
    return;
  }
  addMoney(-cvHousePrice());
  CV.houseOwned=true;cvSave();cvRefreshHouseSign();
  sfx('cash');
  toast('🏠 CASA COMPRADA!','Vista Alta é sua, sócio: entra, dorme e guarda o carro na garagem',4200);
  cvQueueNews('Neon FM: casa vendida no Condomínio Vista Alta! Vizinhos curiosos com os novos donos.',false);
}
function cvSleepHouse(){
  P.health=100;P.armor=Math.max(P.armor,50);
  if(typeof gameMinutes!=='undefined')gameMinutes=(gameMinutes+6*60)%(24*60);
  saveGame(true);
  toast('😴 DORMIU EM CASA','Vida cheia e relógio adiantado — casa própria é outra coisa',3400);
}

/* ============================================================
   ITEM 48 — COLECIONÁVEIS (25 estrelas neon, 5 por região)
   ============================================================ */
var CV_COLLECT_SPOTS=[
  ['neon',15,24],['neon',60,120],['neon',-185,98],['neon',-185,-58],['neon',175,-58],
  ['parque',-185,-388],['parque',-110,-430],['parque',-260,-500],['parque',40,-500],['parque',-110,-360],
  ['vila',-820,-748],['vila',-980,-835],['vila',-660,-835],['vila',-820,-615],['vila',-980,-685],
  ['vista',760,-748],['vista',640,-640],['vista',880,-880],['vista',640,-880],['vista',880,-640],
  ['porto',0,-1408],['porto',-440,-1660],['porto',440,-1220],['porto',0,-1732],['porto',-220,-1330]
];
function cvBuildCollectibles(){
  CV_COLLECT_SPOTS.forEach(function(spot,i){
    var id=spot[0]+'-'+i;
    var mesh=new THREE.Mesh(new THREE.OctahedronGeometry(0.55),
      new THREE.MeshBasicMaterial({color:0xffd23e,transparent:true,opacity:0.95}));
    mesh.material.color.multiplyScalar(1.6);
    var y=groundHeight(spot[1],spot[2])+1.35;
    mesh.position.set(spot[1],y,spot[2]);
    var taken=!!CV.collect[id];
    mesh.visible=!taken;
    scene.add(mesh);
    CV.collectMeshes.push({id:id,region:spot[0],x:spot[1],z:spot[2],y:y,
      mesh:mesh,taken:taken});
  });
}
function cvCollectCount(region){
  return CV.collectMeshes.filter(function(c){
    return c.taken&&(!region||c.region===region);
  }).length;
}
function cvUpdateCollectibles(dt,time){
  CV.collectMeshes.forEach(function(c){
    if(c.taken)return;
    var tier=cvStreamTier(dist2d(P.x,P.z,c.x,c.z));
    c.mesh.visible=tier!=='hidden';
    if(!c.mesh.visible)return;
    c.mesh.rotation.y+=dt*2.4;
    c.mesh.position.y=c.y+Math.sin(time*2.6+c.x)*0.22;
    if(P.started&&!P.dead&&dist2d(P.x,P.z,c.x,c.z)<2.4){
      c.taken=true;c.mesh.visible=false;CV.collect[c.id]=true;cvSave();
      cvPlay3D('cash',c.x,c.z,0.5,1.2,0.6);
      var regionGot=cvCollectCount(c.region),totalGot=cvCollectCount(null);
      var bonus=cvCollectBonus(regionGot,totalGot,5,25);
      toast('⭐ ESTRELA NEON '+totalGot+'/25',
        'Região: '+regionGot+'/5'+(bonus?' • BÔNUS +$'+bonus:' • acha as 5 da região pra bônus'),
        3000);
      if(bonus)addMoney(bonus);
      if(totalGot>=25)cvQueueNews('Neon FM: alguém achou TODAS as estrelas neon da cidade! Lenda viva!',true);
    }
  });
}

/* ============================================================
   ITEM 46 — MISSÃO CURTA EM CADA REGIÃO
   Marcador próprio, objetivo próprio (não mexe no Capítulo 1
   nem nas 5 secundárias), recompensa e save.
   ============================================================ */
var CV_REGION_MISSIONS=[
  {id:'neon',region:'NEON BAY',name:'ENTREGA NA PRAIA',reward:3000,
   giver:{x:19,z:22},target:{x:70,z:125},
   go:'Leva o pacote até a praia (marcador)',back:'Volta pra praça e entrega o recibo'},
  {id:'parque',region:'PARQUE DO PASSEIO',name:'CÂMERA NO LAGO',reward:4000,
   giver:{x:-106,z:-424},target:{x:-168,z:-428},
   go:'Busca a câmera perdida na beira do lago',back:'Devolve a câmera no quiosque do parque'},
  {id:'vila',region:'VILA SECA',name:'REMÉDIO PRA VÓ',reward:5000,
   giver:{x:-816,z:-752},target:{x:-700,z:-835},
   go:'Leva o remédio pra casa no fim da rua de terra',back:'Volta e avisa que entregou'},
  {id:'vista',region:'VISTA ALTA',name:'FOTO DA MANSÃO',reward:8000,
   giver:{x:756,z:-752},target:{x:880,z:-868},
   go:'Vai até o alto do condomínio fotografar a mansão',back:'Mostra a foto pra corretora'},
  {id:'porto',region:'PORTO ALTO',name:'CAIXA DO PORTO',reward:10000,
   giver:{x:4,z:-1412},target:{x:330,z:-1660},
   go:'Entrega a caixa no galpão do porto',back:'Volta com o carimbo da entrega'}
];
function cvBuildRegionMarkers(){
  CV_REGION_MISSIONS.forEach(function(m){
    var g=new THREE.Group();
    var gy=groundHeight(m.giver.x,m.giver.z);
    g.position.set(m.giver.x,gy,m.giver.z);
    var ring=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.1,8,28),
      new THREE.MeshBasicMaterial({color:0x2effc4,transparent:true,opacity:0.9,depthWrite:false}));
    ring.material.color.multiplyScalar(1.5);
    ring.rotation.x=Math.PI/2;ring.position.y=0.25;g.add(ring);
    if(typeof sideLabelSprite==='function'){
      var lab=sideLabelSprite('!','#2effc4');lab.position.y=3.1;g.add(lab);
    }
    g.visible=!CV.regionDone[m.id];
    scene.add(g);
    m.marker=g;m.ring=ring;
    /* alvo também ganha anel quando a missão tá ativa */
    var tg=new THREE.Group();
    tg.position.set(m.target.x,groundHeight(m.target.x,m.target.z),m.target.z);
    var tring=new THREE.Mesh(new THREE.TorusGeometry(2.0,0.12,8,28),
      new THREE.MeshBasicMaterial({color:0xffd23e,transparent:true,opacity:0.95,depthWrite:false}));
    tring.material.color.multiplyScalar(1.6);
    tring.rotation.x=Math.PI/2;tring.position.y=0.3;tg.add(tring);
    tg.visible=false;scene.add(tg);
    m.targetMarker=tg;
  });
}
function cvStartRegionMission(m){
  if(CV.regionMission||CV.race)return;
  CV.regionMission={def:m,stage:0};
  m.targetMarker.visible=true;
  toast('🗺️ '+m.region+' — '+m.name,m.go+' • recompensa $'+m.reward,3800);
  sfx('mission');
}
function cvUpdateRegionMission(dt,time){
  CV_REGION_MISSIONS.forEach(function(m){
    if(m.marker){
      m.marker.visible=!CV.regionDone[m.id]&&
        cvStreamTier(dist2d(P.x,P.z,m.giver.x,m.giver.z))!=='hidden';
      if(m.ring)m.ring.scale.setScalar(1+Math.sin(time*4)*0.12);
    }
  });
  var rm=CV.regionMission;
  if(!rm)return;
  var m=rm.def;
  var dest=rm.stage===0?m.target:m.giver;
  var d=dist2d(P.x,P.z,dest.x,dest.z);
  cvSetObj('🗺️ '+m.region+' • '+m.name,rm.stage===0?m.go:m.back,d);
  if(d<5){
    if(rm.stage===0){
      rm.stage=1;
      m.targetMarker.visible=false;
      cvPlay3D('cash',dest.x,dest.z,0.45,1.1,0.5);
      toast('✅ FEITO',m.back,3000);
    }else{
      CV.regionDone[m.id]=true;cvSave();
      CV.regionMission=null;
      cvSetObj(null);
      addMoney(m.reward);sfx('cash');
      toast('🏆 '+m.name+' COMPLETA','+$'+m.reward+' • '+m.region+' agradece, sócio',3800);
      var doneCount=Object.keys(CV.regionDone).filter(function(k){return CV.regionDone[k];}).length;
      if(doneCount>=5){
        addMoney(25000);
        toast('🌎 TODAS AS REGIÕES!','Bônus +$25.000 por ajudar a cidade inteira',4200);
      }
    }
  }
}

/* ============================================================
   ITEM 47 — CORRIDA DE RUA COM APOSTAS
   Largada na praça, checkpoints, oponente dirigindo o mesmo
   trajeto, aposta perdida se perder, prêmio dobrado se ganhar.
   ============================================================ */
var CV_RACE_START={x:15,z:32};
function cvStartRace(){
  if(CV.race||CV.regionMission)return;
  if(!P.inCar){toast('🏁 CORRIDA DE RUA','Chega de carro na largada pra apostar',3000);return;}
  var bet=P.money>=10000?2000:(P.money>=500?500:0);
  if(!bet){toast('🏁 SEM GRANA PRA APOSTA','Precisa de pelo menos $500, sócio',3000);return;}
  addMoney(-bet);
  var opp=addCar(pick(['sedan','sport','pickup']),pick([0x22d3ee,0xffd23e,0x2eff8a]),
    CV_RACE_START.x+4.5,CV_RACE_START.z,P.heading,'race');
  opp.speed=0;opp.owner=null;
  CV.race={bet:bet,cp:0,oppCp:0,opp:opp,t:0,count:3.2,
    points:racePoints.slice()};
  toast('🏁 APOSTA DE $'+bet,'Prepara… 3, 2, 1 — ganha quem passar em todos os checkpoints primeiro!',3800);
  cvQueueNews('Neon FM: corrida de rua começando perto da praça! Apostas abertas, polícia de olho.',false);
}
function cvEndRace(won,reason){
  var race=CV.race;if(!race)return;
  CV.race=null;cvSetObj(null);
  if(race.opp){
    race.opp.mode='parked';race.opp.speed=0;
    setTimeout(function(){
      var i=cars.indexOf(race.opp);
      if(i>=0){cars.splice(i,1);scene.remove(race.opp.mesh);}
    },6000);
  }
  var payout=cvRacePayout(race.bet,won);
  if(payout)addMoney(payout);
  sfx(won?'cash':'crash');
  toast(won?'🏆 VOCÊ GANHOU A CORRIDA!':'🏁 CORRIDA PERDIDA',
    (reason||'')+(won?' Prêmio +$'+payout:' Aposta de $'+race.bet+' ficou com o oponente.'),4200);
  cvQueueNews(won?'Neon FM: corrida decidida na praça — o vencedor levou a aposta e sumiu!':
    'Neon FM: corrida na praça acabou, e nem todo mundo saiu ganhando.',false);
}
function cvUpdateRace(dt,time){
  var race=CV.race;
  if(!race)return;
  if(P.dead){cvEndRace(false,'Você se ferrou no meio da corrida.');return;}
  if(race.count>0){
    race.count-=dt;
    cvSetObj('🏁 CORRIDA DE RUA • APOSTA $'+race.bet,
      'Largada em '+Math.ceil(race.count)+'…',0);
    if(race.opp)race.opp.speed=0;
    return;
  }
  race.t+=dt;
  var pts=race.points;
  var target=pts[race.cp];
  if(!target){cvEndRace(true,'Você fechou o trajeto em '+Math.round(race.t)+'s.');return;}
  var d=dist2d(P.x,P.z,target[0],target[1]);
  cvSetObj('🏁 CORRIDA • CHECKPOINT '+(race.cp+1)+'/'+pts.length,
    'Aposta $'+race.bet+' • oponente no checkpoint '+(race.oppCp+1)+' • '+Math.round(race.t)+'s',d);
  if(d<11){
    race.cp++;
    cvPlay3D('cash',target[0],target[1],0.5,1.3,0.5);
    if(race.cp>=pts.length){cvEndRace(true,'Você fechou o trajeto em '+Math.round(race.t)+'s.');return;}
    toast('🏁 CHECKPOINT '+race.cp+'/'+pts.length,'Vai, vai, vai!',1500);
  }
  /* oponente: dirige pro checkpoint dele com borracha leve */
  var opp=race.opp;
  if(opp){
    var ot=pts[race.oppCp];
    if(!ot){cvEndRace(false,'O oponente fechou o trajeto primeiro.');return;}
    var od=dist2d(opp.x,opp.z,ot[0],ot[1]);
    if(od<11){race.oppCp++;
      if(race.oppCp>=pts.length){cvEndRace(false,'O oponente fechou o trajeto primeiro.');return;}
      ot=pts[race.oppCp];
    }
    var want=Math.atan2(ot[0]-opp.x,ot[1]-opp.z);
    var diff=((want-opp.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
    opp.heading+=clamp(diff,-1.5*dt,1.5*dt);
    var rubber=clamp(1+(race.cp-race.oppCp)*0.06,0.9,1.12);
    var targetSpeed=(Math.abs(diff)>0.7?11:23)*rubber;
    opp.speed=lerp(opp.speed,targetSpeed,1-Math.pow(0.01,dt));
    opp.x+=Math.sin(opp.heading)*opp.speed*dt;
    opp.z+=Math.cos(opp.heading)*opp.speed*dt;
    var tmp={x:opp.x,z:opp.z};
    if(collideCircle(tmp,1.25)){opp.x=tmp.x;opp.z=tmp.z;opp.speed*=0.55;}
    if(typeof alignCarToTerrain==='function')alignCarToTerrain(opp,dt,1,{});
    if(opp.mesh.userData.wheels)opp.mesh.userData.wheels.forEach(function(w){
      w.rotation.x+=opp.speed*dt/0.38;
    });
  }
}

/* ============================================================
   ITEM 50 — MUNDO CONTÍNUO / STREAMING
   Regiões já são ligadas por estrada sem tela; aqui o streaming
   por distância liga/desliga o conteúdo novo, anuncia região
   descoberta ao atravessar e mantém o loader inicial intacto.
   ============================================================ */
function cvUpdateStreaming(dt){
  CV.streamT-=dt;
  if(CV.streamT>0)return;
  CV.streamT=0.5;
  var region=cvRegionName(P.x,P.z);
  if(P.started&&!CV.discovered[region]){
    CV.discovered[region]=true;cvSave();
    if(region!=='NEON BAY')
      toast('🗺️ '+region,'Região nova descoberta — sem tela de carregamento, direto pela estrada',3600);
  }
  CV.attendants.forEach(function(a){
    a.mesh.visible=cvStreamTier(dist2d(P.x,P.z,a.x,a.z))!=='hidden';
  });
  if(cvHouseSign)
    cvHouseSign.visible=cvStreamTier(dist2d(P.x,P.z,CV_HOUSE.signX,CV_HOUSE.signZ))!=='hidden';
}

/* ---------- interações (prompt único, E ou toque) ---------- */
function cvComputePrompt(){
  CV.prompt=null;
  if(!P.started||P.dead||CV.photo.on)return;
  function offer(txt,fn,dist){
    if(!CV.prompt||dist<CV.prompt.dist)CV.prompt={txt:txt,fn:fn,dist:dist};
  }
  if(!P.inCar){
    var dLoja=dist2d(P.x,P.z,-188,-65.8);
    if(dLoja<3.4)offer('🍫 <b>E</b> — Comprar lanche na loja ($20, cura +30)',function(){
      if(P.money<20){toast('SEM GRANA','Lanche custa $20, sócio',2000);return;}
      addMoney(-20);P.health=clamp(P.health+30,0,100);sfx('cash');
      toast('🍫 LANCHE','+30 de vida. A atendente agradece!',2400);
    },dLoja);
    var dPosto=dist2d(P.x,P.z,-174.5,-71);
    if(dPosto<3.6)offer('⛽ <b>E</b> — Falar com o frentista (gasolina $5,89)',function(){
      toast('⛽ FRENTISTA','“Completa o tanque aí do lado, chefia. Loja aberta do outro lado.”',3400);
      cvPlay3D('door',-171.5,-71,0.3,1.4,0.2);
    },dPosto);
    var dJulio=dist2d(P.x,P.z,206,-52);
    if(dJulio<4.2)offer('🔧 <b>E</b> — Júlio conserta seu carro ($200)',function(){
      var car=null,bd=16;
      cars.forEach(function(c){
        var d=dist2d(P.x,P.z,c.x,c.z);
        if(d<bd&&(c.owner==='player'||c===heroCar)){bd=d;car=c;}
      });
      if(!car){toast('🔧 JÚLIO','“Traz teu carro pra cá que eu deixo novo, sócio.”',3000);return;}
      if(P.money<200){toast('SEM GRANA','Conserto custa $200',2200);return;}
      addMoney(-200);car.health=100;car.wrecked=false;car.burning=0;
      if(typeof repairCarVisual==='function')repairCarVisual(car);
      sfx('cash');
      toast('🔧 CARRO CONSERTADO','Peça, farol e amassado restaurados pelo Júlio',3400);
    },dJulio);
    var dSign=dist2d(P.x,P.z,CV_HOUSE.signX,CV_HOUSE.signZ);
    if(!CV.houseOwned&&dSign<4.5)
      offer('🏠 <b>E</b> — Comprar esta casa em Vista Alta ($250.000)',cvBuyHouse,dSign);
    if(CV.houseOwned&&dist2d(P.x,P.z,CV_HOUSE.x,CV_HOUSE.z)<6)
      offer('😴 <b>E</b> — Dormir em casa (vida cheia)',cvSleepHouse,
        dist2d(P.x,P.z,CV_HOUSE.x,CV_HOUSE.z));
    CV_REGION_MISSIONS.forEach(function(m){
      if(CV.regionDone[m.id]||CV.regionMission||CV.race)return;
      var d=dist2d(P.x,P.z,m.giver.x,m.giver.z);
      if(d<4.4)offer('🗺️ <b>E</b> — '+m.region+': '+m.name+' ($'+m.reward+')',
        (function(mm){return function(){cvStartRegionMission(mm);};})(m),d);
    });
  }
  var dRace=dist2d(P.x,P.z,CV_RACE_START.x,CV_RACE_START.z);
  if(!CV.race&&!CV.regionMission&&dRace<9)
    offer(P.inCar?'🏁 <b>E</b> — Apostar na corrida de rua':
      '🏁 Corrida de rua: chega de carro pra apostar',
      function(){cvStartRace();},dRace);
  var el=cvPromptEl();
  if(CV.prompt){
    el.innerHTML=(typeof IS_TOUCH!=='undefined'&&IS_TOUCH)?
      CV.prompt.txt.replace('<b>E</b>','<b>Toque aqui</b>'):CV.prompt.txt;
    el.style.display='block';
  }else el.style.display='none';
}
window.addEventListener('keydown',function(e){
  if(!P.started||P.dead)return;
  if(e.code==='KeyT'){cvTogglePhone();return;}
  if(e.code==='KeyY'){cvTogglePhoto();return;}
  if(e.code==='KeyE'&&CV.prompt&&!escOpen&&!garageOpen){
    e.stopPropagation();e.stopImmediatePropagation();
    var fn=CV.prompt.fn;CV.prompt=null;cvPromptEl().style.display='none';
    fn();
  }
},true);
document.addEventListener('click',function(e){
  if(e.target&&e.target.id==='cvPrompt'&&CV.prompt){
    var fn=CV.prompt.fn;CV.prompt=null;cvPromptEl().style.display='none';fn();
  }
});

/* ---------- tick geral (itens 41–50) ---------- */
function updateCidadeViva(dt,time){
  cvBuildInteriors();
  cvPhoneBtn().style.display=P.started&&!P.dead?'block':'none';
  if(!P.started)return;
  cvUpdateRadioNews(dt);       /* 41 */
  if(CV.photo.on){             /* 43 pose */
    cvApplyPose(P.mesh,CV.photo.pose,time);
    cvApplyPose(P.partner,CV.photo.pose,time);
  }
  /* atendentes vivos, olhando pro jogador quando perto */
  CV.attendants.forEach(function(a){
    if(!a.mesh.visible||a._npc)return; /* registro central cuida */
    var d=dist2d(P.x,P.z,a.x,a.z);
    if(d<26){
      animatePerson(a.mesh,0,dt,time+a.phase);
      if(d<7)a.mesh.rotation.y=angleLerp(a.mesh.rotation.y,
        Math.atan2(P.x-a.x,P.z-a.z),1-Math.pow(0.001,dt));
    }
  });
  /* cura lenta dentro da própria casa */
  if(CV.houseOwned&&!P.inCar&&dist2d(P.x,P.z,CV_HOUSE.x,CV_HOUSE.z)<6&&P.health<100)
    P.health=clamp(P.health+dt*2.2,0,100);
  cvUpdateCollectibles(dt,time); /* 48 */
  cvUpdateRegionMission(dt,time);/* 46 */
  cvUpdateRace(dt,time);         /* 47 */
  cvUpdateStreaming(dt);         /* 50 */
  cvComputePrompt();             /* 44/45/46/47 interações */
}
