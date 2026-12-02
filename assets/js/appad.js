/* Eyeblink — the app, advertised on the home page (v2, 1 Dec: Laith chose «المنصة», https://claude.ai/artifact/XUnE5rxRM6DUqBp9joYchD).
   A photographed phone (Higgsfield) whose screen is drawn here on its glass: a plane the size of the glass set in the photo's
   perspective (a homography from the glass's four corners, measured on the photo: notes/app-ad-2026-12-01/mask.py), drawn at the size it
   shows so nothing fine is lost, its outline the black glass's own less a hair (screen.py: the generated phone's corners are not alike),
   and added onto the glass (screen) so its own reflection stays over it. The camera pill is masked where
   this phone carries it (a little off the middle). The shots (the studio with the exact eye mark, your workspace, your task arrived, its
   stages, approving a version: the real workspace, notes/app-ad-2026-12-01/screens/capture-all.cjs) come in one after another under a
   glint of light crossing the glass (transform and opacity only). A fine drizzle of light falls through the beam on either side of the
   phone (Laith, 1 Dec). Nothing loads until the section comes near; the shots go round and the drizzle falls only while it is on the
   screen; «reduce motion» keeps the first shot and no drizzle. */
(function(){
  var stage=document.querySelector('.appad-stage'); if(!stage) return;
  var art=stage.querySelector('.appad-art'), scr=art.querySelector('.appad-scr'), dsp=scr.querySelector('.appad-dsp'), pl=scr.querySelector('.appad-pl'), gw=dsp.querySelector('.appad-gw');
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches, narrow=matchMedia('(max-width:860px)');
  // the glass's corners (top-left, top-right, bottom-right, bottom-left) as fractions of each photo, from the frame's inner edge all
  // round (notes/app-ad-2026-12-01/mask.py), and where its camera pill sits; the screen's own outline inside it (the black glass's, less
  // a hair) is the mask .appad-dsp wears (glass-pc.svg / glass-ph.svg, from screen.py)
  var GLASS={pc:{w:2688,h:1520,q:[[.18617,.092429],[.306676,.162319],[.372925,.801928],[.261643,.83595]],p:{cx:.5595,cy:.0412,w:.276,h:.0359}},
             ph:{w:1520,h:2688,q:[[.342788,.190111],[.622236,.248972],[.695528,.661668],[.413881,.683275]],p:{cx:.5334,cy:.0459,w:.236,h:.0378}}};
  var HOLD={brand:1300,home:3600,done:3300,track:3600,review:3400};   // the studio's shot: the eye shut a quarter of a second, open, and on (Laith, 2 Dec)
  var shots=[].slice.call(dsp.querySelectorAll('.appad-sc')), order=shots.map(function(s){ return s.dataset.k; });
  var pos=0, tm=[], vis=false, loaded=false, started=false, mark=null, rain=null, drops=[];
  function homog(src,dst){ var A=[],b=[],i,c,r,k;
    for(i=0;i<4;i++){ var x=src[i][0],y=src[i][1],u=dst[i][0],v=dst[i][1]; A.push([x,y,1,0,0,0,-u*x,-u*y]); b.push(u); A.push([0,0,0,x,y,1,-v*x,-v*y]); b.push(v); }
    for(c=0;c<8;c++){ var p=c; for(r=c+1;r<8;r++) if(Math.abs(A[r][c])>Math.abs(A[p][c])) p=r;
      var t=A[c]; A[c]=A[p]; A[p]=t; t=b[c]; b[c]=b[p]; b[p]=t;
      for(r=0;r<8;r++) if(r!==c){ var f=A[r][c]/A[c][c]; for(k=c;k<8;k++) A[r][k]-=f*A[c][k]; b[r]-=f*b[c]; } }
    return b.map(function(v,i){ return v/A[i][i]; }); }
  function dist(a,b){ return Math.hypot(a[0]-b[0],a[1]-b[1]); }
  function place(){ var s=GLASS[narrow.matches?'ph':'pc'], W=art.clientWidth, H=art.clientHeight; if(!W||!H) return;
    var sc=Math.max(W/s.w,H/s.h), ox=(W-s.w*sc)*.5, oy=(H-s.h*sc)*(narrow.matches?.42:.5);
    var Q=s.q.map(function(q){ return [q[0]*s.w*sc+ox,q[1]*s.h*sc+oy]; });
    // the plane is the glass (about 0.472 as wide as tall), drawn a little larger than it shows
    var PW=Math.max(200,Math.round(Math.max(dist(Q[0],Q[1]),dist(Q[3],Q[2]),dist(Q[0],Q[3])/2.118,dist(Q[1],Q[2])/2.118)*1.15)), PH=PW*2.118;
    scr.style.setProperty('--u',(PW/1000)+'px');
    var h=homog([[0,0],[PW,0],[PW,PH],[0,PH]],Q);
    scr.style.transform='matrix3d('+[h[0],h[3],0,h[6],h[1],h[4],0,h[7],0,0,1,0,h[2],h[5],0,1].join(',')+')';
    var pw=s.p.w*PW*1.1, ph=s.p.h*PH*1.3; pl.style.left=(s.p.cx*PW-pw/2)+'px'; pl.style.top=(s.p.cy*PH-ph/2)+'px'; pl.style.width=pw+'px'; pl.style.height=ph+'px';
    if(rain){ // the drops' lanes: beside the phone (its side shows on the left, so more room there), never over it, nor under the words
      var xs=Q.map(function(q){ return q[0]; }), x0=Math.min.apply(0,xs), x1=Math.max.apply(0,xs), g=x1-x0, band=g*(narrow.matches?.7:.95),
        lft=x0-g*.24, rgt=x1+g*.12, far=narrow.matches?W-4:W*.5, y1=Math.max.apply(0,Q.map(function(q){ return q[1]; }));
      var y0=-H*.06, yb=y1+H*.03;
      drops.forEach(function(d){ d.style.left=(d._s<0?Math.max(4,lft-band*d._x):Math.min(far,rgt+band*d._x))+'px';
        var t=d.a?d.a.currentTime:d._t*d._d; if(d.a) d.a.cancel();      // a fall of its own, carried on from where it was
        d.a=d.animate([{transform:'translate3d(0,'+y0+'px,0)',opacity:0},{opacity:d._o,offset:.14},{opacity:d._o,offset:.78},{transform:'translate3d('+d._dx+'px,'+yb+'px,0)',opacity:0}],{duration:d._d,iterations:Infinity});
        d.a.currentTime=t%d._d; if(!rainOn) d.a.pause(); }); } }
  // the drizzle: each drop its own small layer, moved by transform and faded by opacity with set values (Web Animations, so the
  // compositor runs them on its own: as CSS keyframes reading per-drop variables they cost the main thread ~15% on a computer)
  var rainOn=false;
  function makeRain(){ if(still||rain) return; rain=document.createElement('div'); rain.className='appad-rain'; rain.setAttribute('aria-hidden','true');
    for(var i=0,n=narrow.matches?18:30;i<n;i++){ var d=document.createElement('i'), r=Math.random;
      d._s=i%2?1:-1; d._x=Math.pow(r(),.8); d._d=6000+r()*6000; d._t=r(); d._o=+(.16+r()*.42).toFixed(2); d._dx=+((r()-.5)*26).toFixed(1);
      if(r()<.24){ d.className='m'; d.style.width=d.style.height=(1.6+r()*1.8).toFixed(1)+'px'; }
      else { d.style.width=(.9+r()*.7).toFixed(2)+'px'; d.style.height=(5+r()*9).toFixed(1)+'px'; }
      rain.appendChild(d); drops.push(d); }
    art.appendChild(rain); place(); }
  function falling(on){ rainOn=!!on; if(!rain) return; rain.classList.toggle('run',rainOn); drops.forEach(function(d){ if(d.a){ if(rainOn) d.a.play(); else d.a.pause(); } }); }
  function load(){ if(loaded) return; loaded=true;
    [].forEach.call(stage.querySelectorAll('img[data-src]'),function(i){ i.addEventListener('load',function(){ i.classList.add('in'); }); i.src=i.dataset.src; i.removeAttribute('data-src'); });
    fetch('/assets/img/mark.svg').then(function(r){ return r.text(); }).then(function(t){ var mk=stage.querySelector('.appad-mk'); mk.innerHTML=t.replace(/<\?xml[^>]*>/,'');
      mark=mk.querySelector('svg'); if(mark&&!still){ mark.classList.add('shut'); if(started) eyeOpen(); } }).catch(function(){}); }
  function eyeOpen(){ if(!mark||still) return; mark.classList.remove('open'); mark.classList.add('shut'); void mark.getBoundingClientRect(); mark.classList.remove('shut'); mark.classList.add('open'); }
  function show(k){ shots.forEach(function(s){ s.classList.toggle('on',s.dataset.k===k); s.classList.remove('nx'); }); }
  // a glint crosses the glass; the next shot comes in under it
  function glint(k,then){ var nx=dsp.querySelector('.appad-sc[data-k="'+k+'"]'), D=1750; nx.classList.add('nx');
    if(k==='brand'&&mark){ mark.classList.remove('open'); mark.classList.add('shut'); }
    gw.animate([{transform:'translateX(-170%) rotate(24deg)',opacity:0},{opacity:1,offset:.2},{opacity:1,offset:.8},{transform:'translateX(260%) rotate(24deg)',opacity:0}],{duration:D,easing:'cubic-bezier(.45,.05,.55,.95)'});
    var a=nx.animate([{opacity:0},{opacity:1}],{duration:560,delay:D*.36,easing:'ease-in-out',fill:'backwards'});
    if(k==='brand') tm.push(setTimeout(eyeOpen,D*.45));
    a.onfinish=function(){ show(k); if(then) then(); }; }
  function step(){ tm.push(setTimeout(function(){ if(!vis||document.hidden) return; pos=(pos+1)%order.length; glint(order[pos],step); },HOLD[order[pos]]||3600)); }
  function stop(){ tm.forEach(clearTimeout); tm=[]; }
  // the studio's shot showing its eye shut opens it a quarter of a second later (stop() had cancelled start's own timer, so on the
  // first pass the eye stayed shut for the whole shot)
  function run(){ stop(); if(still) return; step(); if(order[pos]==='brand'&&mark&&!mark.classList.contains('open')) tm.push(setTimeout(eyeOpen,250)); }
  function start(){ started=true; makeRain(); place(); show(order[pos]); setTimeout(function(){ scr.classList.add('on'); falling(vis&&!document.hidden); },0); tm.push(setTimeout(eyeOpen,250)); run(); }
  // the shots start once the visitor stops at the section (no scroll for a moment), not while passing by
  var idle=0; function settle(){ clearTimeout(idle); idle=setTimeout(function(){ if(vis&&!started&&!document.hidden) start(); },160); }
  addEventListener('scroll',function(){ if(vis&&!started) settle(); },{passive:true});
  new IntersectionObserver(function(e){ if(e[0].isIntersecting){ load(); } },{rootMargin:'800px 0px'}).observe(stage);
  new IntersectionObserver(function(e){ vis=e[0].isIntersecting; falling(vis&&started); if(!vis) return stop(); if(!started) settle(); else run(); },{threshold:.35}).observe(art);
  document.addEventListener('visibilitychange',function(){ falling(!document.hidden&&vis&&started); if(document.hidden) stop(); else if(vis&&started) run(); else if(vis) settle(); });
  if(window.ResizeObserver) new ResizeObserver(place).observe(art); else addEventListener('resize',place);
})();
