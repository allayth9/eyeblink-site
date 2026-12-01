/* Eyeblink — installing the app (the workspace, as an app on the phone or the computer). 1 Dec, Laith: the home page sells it with
   «Install on iPhone / Android» (the perfume advert, appad.js), and the workspace offers it once with a small glass bar (C).
   · Android and the computer (Chrome, Edge): the browser lets the page open its own install window: one tap, then «Install».
   · iPhone: Apple lets no page install itself: a short guide (Share → Add to Home Screen → Add).
   · The other platform's badge (the iPhone badge on a computer, say): a QR code that opens the page on that phone.
   EBInstall.start(target, from) — target 'ios' | 'android' | null (this device); from: the element the sheet grows out of. */
(function(){
  var root=document.documentElement, AR=root.lang!=='en', body=document.body, BASE=body.getAttribute('data-base')||'';
  var ua=navigator.userAgent, IOS=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), AND=/Android/i.test(ua);
  var HERE=IOS?'ios':AND?'android':'desk', still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function standalone(){ return (matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true; }
  if(standalone()) root.classList.add('is-app');
  var T=AR?{ios:'أضف تطبيق Eyeblink إلى شاشتك',iosS:['اضغط زر المشاركة في المتصفح، أو ⋯ ثم «مشاركة»','اختر «إضافة إلى الشاشة الرئيسية»','اضغط «إضافة»، وستجده بين تطبيقاتك'],
      and:'ثبّت تطبيق Eyeblink',andS:['افتح قائمة المتصفح ⋮','اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»','اضغط «تثبيت»، وستجده بين تطبيقاتك'],
      qr:'افتحه على هاتفك',qrS:{ios:'وجّه كاميرا الآيفون إلى الرمز، ثم اضغط «ثبّته على iPhone»',android:'وجّه كاميرا هاتفك إلى الرمز، ثم اضغط «ثبّته على Android»',desk:'وجّه كاميرا هاتفك إلى الرمز، ثم اضغط «ثبّته»'},
      here:'أو ثبّته على هذا الجهاز',done:'التطبيق مثبّت، وأنت داخله الآن',x:'إغلاق',app:'تطبيق Eyeblink',go:'تثبيت'}
    :{ios:'Add the Eyeblink app to your Home Screen',iosS:['Tap Share in the browser, or ⋯ then Share','Choose “Add to Home Screen”','Tap “Add”, and find it with your apps'],
      and:'Install the Eyeblink app',andS:['Open the browser menu ⋮','Choose “Install app” or “Add to Home screen”','Tap “Install”, and find it with your apps'],
      qr:'Open it on your phone',qrS:{ios:'Point your iPhone camera at the code, then tap “Install on iPhone”',android:'Point your phone camera at the code, then tap “Install on Android”',desk:'Point your phone camera at the code, then tap “Install”'},
      here:'Or install it on this device',done:'The app is installed, and you are in it',x:'Close',app:'The Eyeblink app',go:'Install'};
  var IC={share:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4"/><path d="M6 11H5a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 5 21h14a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 19 11h-1"/></svg>',
    plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    dots:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/></svg>',
    ok:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>'};
  // the browser's own install window, kept for the moment a badge or the bar is tapped (its little bar of its own stays away)
  var bip=null;
  addEventListener('beforeinstallprompt',function(e){ e.preventDefault(); bip=e; root.classList.add('can-install'); });
  addEventListener('appinstalled',function(){ bip=null; root.classList.remove('can-install'); try{ localStorage.setItem('eb-app-x','1'); }catch(_){} hidePill(); });
  function native(){ var p=bip; bip=null; root.classList.remove('can-install'); p.prompt(); return p.userChoice.catch(function(){}); }

  /* ---- the sheet: the site's glass. On a phone it rises from the bottom over a dimmed page. On a computer its glass grows out of the
     badge itself: it starts as the badge's own shape and opens into the sheet (its edges and corner move, nothing is scaled, so the
     corners stay round all the way), and goes back into it on closing. The glass never fades in: glass at any opacity under 1 shows the
     page behind it sharp (measured: frost-probe.cjs), so only the words fade. As it settles, a glint of light crosses the glass once, the
     app advert's way, in the reading direction. ---- */
  var sheet=null, dim=null, last=null;
  function spring(z){ var w=6.2/z, wd=w*Math.sqrt(1-z*z), p=[]; for(var i=0;i<=48;i++){ var t=i/48; p.push(+(1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))).toFixed(4)); } p[48]=1;
    var s='linear('+p.join(',')+')'; try{ document.createElement('i').animate([{opacity:0},{opacity:1}],{duration:1,easing:s}).cancel(); return s; }catch(_){ return z>.75?'cubic-bezier(.16,1,.3,1)':'cubic-bezier(.2,1.25,.35,1)'; } }
  var SPR=spring(.66), RISE=spring(.86), POP=spring(.8), OUT='cubic-bezier(.16,1,.3,1)', IN='cubic-bezier(.4,0,.85,.35)';
  function onto(m,el){ var M=m.getBoundingClientRect(), A=el.getBoundingClientRect(), r=Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,A.height/2);
    return {top:(A.top-M.top)+'px',right:(M.right-A.right)+'px',bottom:(M.bottom-A.bottom)+'px',left:(A.left-M.left)+'px',borderRadius:r+'px'}; }   // el's box, in the sheet's glass
  function seen(el){ var A=el&&el.isConnected&&el.getBoundingClientRect(); return !!A&&A.width>0&&A.bottom>0&&A.top<innerHeight; }
  function below(m){ return 'translateY(calc(100% + '+(parseFloat(getComputedStyle(m).bottom)+8)+'px))'; }   // just under the screen's bottom edge
  function steps(L,icons){ return '<ol class="inst-st">'+L.map(function(s,i){ return '<li><span>'+icons[i]+'</span><span>'+s+'</span></li>'; }).join('')+'</ol>'; }
  function open(kind,target,from){ close(true); last=from||document.activeElement;
    var ph=matchMedia('(max-width:860px)').matches, icon=BASE+(IOS?'assets/img/apple-touch-icon.png':'assets/img/icon-192.png'), h, inner;
    if(kind==='ios'){ h=T.ios; inner=steps(T.iosS,[IC.share,IC.plus,IC.ok]); }
    else if(kind==='android'){ h=T.and; inner=steps(T.andS,[IC.dots,IC.plus,IC.ok]); }
    else if(kind==='done'){ h=T.done; inner=''; }
    else { h=T.qr; inner='<div class="inst-qr"><canvas width="196" height="196" aria-hidden="true"></canvas><p>'+T.qrS[target||'desk']+'</p></div>'+(bip?'<button type="button" class="inst-here">'+T.here+'</button>':''); }
    sheet=document.createElement('div'); sheet.className='inst'+(ph?' ph':''); sheet.setAttribute('role','dialog'); sheet.setAttribute('aria-modal',ph?'true':'false'); sheet.setAttribute('aria-label',h);
    sheet.innerHTML='<div class="hm-glass"></div><i class="inst-gl" aria-hidden="true"><i></i></i><div class="inst-in"><div class="inst-h"><img src="'+icon+'" alt=""><b>'+h+'</b><button type="button" class="inst-x" aria-label="'+T.x+'">×</button></div>'+inner+'</div>';
    if(ph){ dim=document.createElement('div'); dim.className='hm-dim inst-dim'; body.appendChild(dim); dim.addEventListener('click',function(){ close(); }); }
    body.appendChild(sheet); sheet.classList.add('show');   // «show»: the phone's back button closes it (back.js)
    if(!ph&&from){ var A=from.getBoundingClientRect(), W=sheet.offsetWidth, H=sheet.offsetHeight, cx=A.left+A.width/2, x=Math.min(innerWidth-16-W,Math.max(16,cx-W/2)), y=A.top-H-14, up=y>=16;
      if(!up) y=Math.min(innerHeight-16-H,A.bottom+14); sheet.style.left=x+'px'; sheet.style.top=y+'px'; }
    if(kind==='qr') qr(sheet.querySelector('canvas'),'https://eyeblinkstudio.com/'+(AR?'':'en/')+'#app');
    var here=sheet.querySelector('.inst-here'); if(here) here.onclick=function(){ close(); native(); };
    sheet.querySelector('.inst-x').onclick=function(){ close(); };
    var g=sheet.querySelector('.hm-glass'), inn=sheet.querySelector('.inst-in'), band=sheet.querySelector('.inst-gl i');
    if(dim) dim.animate([{opacity:0},{opacity:1}],{duration:still?0:380,easing:'ease-out',fill:'forwards'});
    if(still) inn.animate([{opacity:0},{opacity:1}],{duration:160});
    else { var grow=!ph&&seen(from);
      if(ph) sheet.animate([{transform:below(sheet)},{transform:'none'}],{duration:640,easing:RISE});
      else if(grow) g.animate([onto(sheet,from),{top:'0px',right:'0px',bottom:'0px',left:'0px',borderRadius:'26px'}],{duration:620,easing:POP});
      [].forEach.call(inn.children,function(r,i){ r.animate([{opacity:0,transform:'translateY('+(ph?16:8)+'px)'},{opacity:1,transform:'none'}],{duration:480,delay:(ph?150:grow?220:60)+i*45,easing:OUT,fill:'backwards'}); });
      var a=AR?330:-140, z=AR?-140:330;
      band.animate([{opacity:0,transform:'translateX('+a+'%) rotate(20deg)'},{opacity:1,offset:.25},{opacity:1,offset:.7},{opacity:0,transform:'translateX('+z+'%) rotate(20deg)'}],{duration:1150,delay:ph?380:grow?360:200,easing:'cubic-bezier(.45,.05,.3,1)'}); }
    setTimeout(function(){ if(sheet) sheet.querySelector('.inst-x').focus({preventScroll:true}); },still?0:260);
  }
  function close(quick){ if(!sheet) return; var m=sheet, d=dim, from=last; sheet=null; dim=null; m.classList.remove('show'); m.style.pointerEvents='none';
    var end=function(){ m.remove(); if(d) d.remove(); };
    if(quick||still){ end(); }
    else { if(d){ d.getAnimations().forEach(function(x){ x.cancel(); }); d.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-in',fill:'forwards'}); }
      var a, g=m.querySelector('.hm-glass');
      if(m.classList.contains('ph')){ var now=getComputedStyle(m).transform;   // from wherever it is, even mid-opening
        m.getAnimations().forEach(function(x){ x.cancel(); }); a=m.animate([{transform:now==='none'?'none':now},{transform:below(m)}],{duration:320,easing:IN,fill:'forwards'}); }
      else { var c=getComputedStyle(g), at={top:c.top,right:c.right,bottom:c.bottom,left:c.left,borderRadius:c.borderTopLeftRadius,opacity:1},
          to=seen(from)?onto(m,from):{top:'18px',right:'18px',bottom:'18px',left:'18px',borderRadius:'22px'};
        to.opacity=0; g.getAnimations().forEach(function(x){ x.cancel(); });
        a=g.animate([at,{opacity:1,offset:.55},to],{duration:360,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'});   // back into the badge, and gone into it
        [].forEach.call(m.children,function(e){ if(e!==g) e.animate([{opacity:getComputedStyle(e).opacity},{opacity:0}],{duration:140,easing:'ease-in',fill:'forwards'}); }); }
      a.onfinish=end; }
    if(!quick&&from&&from.isConnected) try{ from.focus({preventScroll:true}); }catch(_){} }
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&sheet) close(); });
  document.addEventListener('click',function(e){ if(sheet&&!sheet.classList.contains('ph')&&!e.target.closest('.inst,[data-install],.inst-pill')) close(); });

  // the QR code: drawn with the panel's own generator (admin/vendor/qrcode.js, loaded only when a code is wanted), dark on a light tile
  var qrLib=null;
  function qr(c,url){ (qrLib=qrLib||new Promise(function(ok,no){ if(window.qrcode) return ok(); var s=document.createElement('script'); s.src='/admin/vendor/qrcode.js'; s.onload=ok; s.onerror=no; document.head.appendChild(s); }))
    .then(function(){ var q=qrcode(0,'M'); q.addData(url); q.make(); var n=q.getModuleCount(), g=c.getContext('2d'), pad=14, cell=Math.floor((c.width-pad*2)/n), off=Math.floor((c.width-cell*n)/2);
      g.fillStyle='#EEF2F6'; g.fillRect(0,0,c.width,c.height); g.fillStyle='#04061A';
      for(var r=0;r<n;r++) for(var k=0;k<n;k++) if(q.isDark(r,k)) g.fillRect(off+k*cell,off+r*cell,cell,cell); })
    .catch(function(){ c.replaceWith(Object.assign(document.createElement('b'),{className:'inst-url',textContent:url.replace('https://','')})); }); }

  function start(target,from){
    if(standalone()) return open('done',null,from);
    var t=target||HERE;
    if(t===HERE||(HERE==='desk'&&!target)){ if(bip) return native(); if(HERE==='ios') return open('ios',null,from); if(HERE==='android') return open('android',null,from); }
    open('qr',t==='desk'?null:t,from);
  }
  document.addEventListener('click',function(e){ var b=e.target.closest('[data-install]'); if(!b) return; e.preventDefault(); start(b.getAttribute('data-install')||null,b); });

  /* ---- the workspace's small glass bar (C): once, from a client's second day, until it is closed or the app is installed ---- */
  var pill=null;
  function hidePill(){ if(!pill) return; var p=pill; pill=null; if(still) return p.remove();
    p.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(16px)'}],{duration:260,easing:'cubic-bezier(.55,0,.7,.2)',fill:'forwards'}).onfinish=function(){ p.remove(); }; }
  function maybePill(){ if(standalone()||body.getAttribute('data-page')!=='workspace') return;
    var x=null, d={}; try{ x=localStorage.getItem('eb-app-x'); d=JSON.parse(localStorage.getItem('eb-app-d')||'{}'); }catch(_){ return; }
    var today=new Date().toISOString().slice(0,10); if(d.last!==today){ d={last:today,n:(d.n||0)+1}; try{ localStorage.setItem('eb-app-d',JSON.stringify(d)); }catch(_){} }
    if(x||d.n<2) return;
    setTimeout(function(){ if(pill||document.querySelector('.inst')) return; var ph=matchMedia('(max-width:860px)').matches, nav=document.querySelector('body>.wnav');
      pill=document.createElement('div'); pill.className='inst-pill'; pill.setAttribute('role','dialog'); pill.setAttribute('aria-label',T.app);
      pill.innerHTML='<div class="hm-glass"></div><img src="'+BASE+'assets/img/icon-192.png" alt=""><span>'+T.app+'</span><button type="button" class="go" data-install>'+T.go+'</button><button type="button" class="x" aria-label="'+T.x+'">×</button>';
      body.appendChild(pill);
      if(ph){ var b=nav&&getComputedStyle(nav).display!=='none'?innerHeight-nav.getBoundingClientRect().top+12:16; pill.style.bottom='calc('+b+'px + env(safe-area-inset-bottom,0px))'; pill.classList.add('ph'); }
      pill.querySelector('.x').onclick=function(){ try{ localStorage.setItem('eb-app-x','1'); }catch(_){} hidePill(); };
      if(!still) pill.animate([{opacity:0,transform:'translateY(24px) scale(.96)'},{opacity:1,transform:'none'}],{duration:620,easing:SPR}); },2600); }
  if(document.readyState==='complete') maybePill(); else addEventListener('load',maybePill);

  window.EBInstall={start:start, close:close, can:function(){ return !!bip; }};
})();
