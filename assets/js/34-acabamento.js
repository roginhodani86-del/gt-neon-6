/* ============================================================
   GT NEON 6 — Cidade Neon · módulo 34
   ACABAMENTO (veredito do diretor, 30/12/2026)
   ------------------------------------------------------------
   Não é item novo: é a passada que muda a sensação dos
   primeiros minutos. Objetivo na cara, banner de missão nova
   com som real, e o jogador sempre sabendo o que vai aprontar.
   As outras frentes (animação com curva, polícia sem travar,
   sons, calibragem) moram nos módulos donos de cada sistema.
   ============================================================ */
"use strict";

(function(){
  /* banner "NOVO OBJETIVO": entra deslizando com overshoot (curva,
     não linear), fica ~3,4 s e sai. Sem travar o jogo. */
  var banner=document.createElement('div');
  banner.id='objBanner';
  banner.innerHTML='<div class="obTag"></div><div class="obTxt"></div>';
  var st=document.createElement('style');
  st.textContent=
    '#objBanner{position:absolute;left:50%;top:16%;transform:translate(-50%,-18px) scale(.94);'+
    'text-align:center;opacity:0;pointer-events:none;width:min(92vw,640px);z-index:40;'+
    'transition:opacity .38s ease,transform .55s cubic-bezier(.18,1.45,.32,1)}'+
    '#objBanner.show{opacity:1;transform:translate(-50%,0) scale(1)}'+
    '#objBanner .obTag{font-family:"Arial Narrow",Arial,sans-serif;font-size:15px;font-weight:700;'+
    'letter-spacing:4px;color:#ff7ab8;text-shadow:0 2px 8px #000}'+
    '#objBanner .obTxt{font-size:clamp(20px,4.6vw,30px);font-weight:800;line-height:1.2;color:#fff;'+
    'text-shadow:0 2px 10px #000,0 0 24px rgba(255,46,136,.55)}';
  document.head.appendChild(st);
  var hud=document.getElementById('hud');
  (hud||document.body).appendChild(banner);
  var hideT=null;
  function showObjectiveBanner(tag,txt){
    banner.querySelector('.obTag').textContent='🎯 NOVO OBJETIVO — '+tag;
    banner.querySelector('.obTxt').textContent=txt;
    banner.classList.add('show');
    if(hideT)clearTimeout(hideT);
    hideT=setTimeout(function(){banner.classList.remove('show');},3400);
  }

  /* toda missão nova (Capítulo 1) anuncia objetivo + som real de
     moedas; o jogador nunca fica sem saber a próxima encrenca. */
  if(typeof startMission==='function'&&typeof missions!=='undefined'){
    var _startMission=startMission;
    startMission=function(i){
      _startMission(i);
      if(typeof P!=='undefined'&&P.started&&i<missions.length){
        var m=missions[i];
        showObjectiveBanner(m.tag,m.txt+(m.hint?' ('+m.hint+')':''));
        if(typeof sfx==='function')sfx('missionStart');
      }
    };
  }

  /* UI do menu com som real discreto (caixa registradora, domínio
     público) em vez de clique mudo — só depois do primeiro gesto,
     que é quando o áudio já existe. */
  document.addEventListener('pointerdown',function(e){
    var b=e.target&&e.target.closest?e.target.closest('#mainMenu button,#escMenu button'):null;
    if(b&&typeof sfx==='function'&&typeof AC!=='undefined'&&AC)sfx('ui');
  },true);
})();
