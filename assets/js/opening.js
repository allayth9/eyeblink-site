/* Eyeblink — the home opening (approved 29 Nov 2026; mockup https://claude.ai/artifact/8CAGcjDh5bU8huytomEEMp v7).
   A giant sphere hangs above the page and only its lower limb shows, lit like the reference video: real light in WebGL,
   with a film response. Its light runs out from the centre and the name gathers from dust. A small sphere on the horizon
   catches the light. Then the page glides down by itself, and the lit limb stays under the menu.
   It plays once per visit: <head> sets html.op-play. Any wheel, touch or key hands the page back at once.
   Reduced motion, a later visit, a #link or the panel's «intro» switch: the same scene, still. */
(function(){
  var cv=document.querySelector('.op-gl'), hero=document.querySelector('.hero.op'), nameCv=hero&&hero.querySelector('.op-name');
  if(!cv) return;
  var still=!hero||!nameCv;   // a page with the light alone (the offline page): settled, no name, no glide
  var root=document.documentElement, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var playing=root.classList.contains('op-play')&&!reduce&&!still;
  var LIFT=4.2, SETTLED=6.2, NAME_AT=.8, TRAVEL=2.6;   // seconds

  // each screen shape on its own grid: landscape 1600×1000, portrait 390×844, laid on the screen like a cover image
  // W: core, halo, glow, haze widths at the centre. F: how far the inside light reaches. P: the inner planet's arcs (x, y, r).
  // S: the small sphere on the horizon (x, y, r, edge softness). T: the thickest its lit crescent gets.
  var G={ d:{w:1600,h:1000,apex:640,R:2300,keep:150,ns:112,ny:388,ss:38, W:[2.6,7,19,115], F:[60,313], P:[811,1000,467], S:[800,678,183,1.6], T:24},
          m:{w:390,h:844,apex:560,R:720,keep:120,ns:36,ny:466,ss:13,lr:.85,lg:32, W:[1.25,3.4,9,52], F:[34,230], P:[198,650,140], S:[195,588,68,.8], T:9} };

  var clamp=function(t){ return t<0?0:t>1?1:t; }, mix=function(a,b,t){ return a+(b-a)*t; }, smooth=function(t){ var c=clamp(t); return c*c*(3-2*c); };
  // CSS cubic-bezier, so the light keeps the curves that were approved
  function bez(x1,y1,x2,y2){ function f(t,a,b){ return ((1-3*b+3*a)*t+(3*b-6*a))*t*t+3*a*t; }
    return function(x){ if(x<=0) return 0; if(x>=1) return 1; var t=x; for(var i=0;i<8;i++){ var dx=f(t,x1,x2)-x, dd=3*(1-3*x2+3*x1)*t*t+2*(3*x2-6*x1)*t+3*x1; if(Math.abs(dx)<1e-5) break; t-=dx/(dd||1e-4); t=clamp(t); } return f(t,y1,y2); }; }
  var rise=bez(.2,.7,.2,1), glide=bez(.7,0,.2,1), run=bez(.3,.7,.2,1);

  /* ---------- the light (one full-screen triangle, all of it computed per pixel) ---------- */
  var VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS=[
  'precision highp float;',
  'uniform vec2 uRes,uGrid;uniform float uR,uRim,uSpread,uFill,uOn,uVH;uniform vec4 uW,uP,uS,uL,uX;uniform vec2 uF;',
  // linear-light colours: core white, a cyan halo (ours, where the reference has violet), the identity blues
  'const vec3 CORE=vec3(.908,.966,1.);const vec3 HALO=vec3(.12,.78,.95);const vec3 GLOW=vec3(.008,.08,.80);',
  'const vec3 BLUE=vec3(.0078,.056,.797);const vec3 FILL=vec3(.004,.035,.80);const vec3 HOUR=vec3(.023,.122,1.);',
  'vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}',
  'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
  'void main(){',
  ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
  ' float s=max(uRes.x/uGrid.x,uVH/uGrid.y);vec2 p=(px-vec2(.5*uRes.x,.5*uVH))/s+.5*uGrid;',
  ' float cx=.5*uGrid.x,hx=abs(p.x-cx);',
  ' float d=length(p-vec2(cx,uRim-uR))-uR,ad=abs(d);',          // < 0 inside the sphere, which hangs above
  ' float e=min(hx/cx,1.25),e2=e*e;',                             // toward the sides the limb turns into a lit crescent
  ' float hw=uSpread*cx*2.2+1.,fin=smoothstep(.9,1.,uSpread);',
  ' float sp=mix(exp(-pow(hx/hw,4.)),1.,fin);',                    // the line runs out from the centre, its ends thinning to a hair
  ' float sg=mix(exp(-pow(hx/(hw+ad*.8),2.)),1.,fin);',            // its glow follows, rounder, never a box
  ' float wc=max(uW.x*(1.+4.*pow(e,2.4))*mix(.3,1.,sp),.6/s);',
  ' float core=exp(-d*d/(wc*wc))*(1.+2.*e2);',
  ' float halo=exp(-ad/(uW.y*(1.+1.4*e2)))*(1.+2.6*e2);',
  // under the limb the light dies quickly (the clean dark under the reference's ring); above it, it lingers
  ' float out1=step(0.,d);',
  ' float glow=exp(-ad/(uW.z*mix(1.,.8,out1)*(1.+mix(1.3,.8,out1)*e2)))*(1.+2.6*e2);',
  ' float haze=exp(-ad/(uW.w*mix(1.,.3,out1)))*mix(.06,1.,pow(e,1.5))*uFill;',
  ' float ins=1.-smoothstep(-1.5*wc,1.5*wc,d);',
  ' float dn=min(d,0.);',
  ' float fill=(.10*exp(dn/uF.x)+.22*exp(dn/uF.y))*(1.+.6*pow(e,1.5))*ins;',
  ' vec3 col=uOn*(CORE*core*sp*sqrt(sp)+(HALO*halo*.3+GLOW*glow*.32)*sg*sg+BLUE*haze*.7*sg)+FILL*fill*uFill*uOn;',
  // the inner planet: two thin blue arcs inside the sphere, as in the reference
  ' vec2 q=p-uP.xy;float rho=length(q);',
  ' float inS=1.-smoothstep(-26.*uW.x,0.,d);',
  ' float pw=uW.x*1.3,up=smoothstep(-.1,.6,-q.y/max(rho,1.));',
  ' float arcs=(.55*exp(-pow((rho-uP.z)/pw,2.))+.28*exp(-pow((rho-.9*uP.z)/pw,2.))+.12*exp(-abs(rho-uP.z)/(pw*8.)))*up;',
  ' col+=HOUR*arcs*uP.w*inS*.85;',
  // the reference's "comet": a small sphere on the horizon, lit from behind; its limb catches the light like a crescent moon
  ' vec2 sv=p-uS.xy;float rs=length(sv),as=atan(sv.y,sv.x),ed=rs-uS.z;',   // ed < 0 inside the small sphere
  ' float fc=max(cos(as-uL.x),0.);',
  ' float T=uL.y*pow(fc,1.2)+.001;',
  ' float cres=smoothstep(-T-3.*uS.w,-T+uS.w,ed)*(1.-smoothstep(-uS.w,uS.w,ed))*pow(fc,1.6)*mix(.3,1.,smoothstep(-T,0.,ed));',
  ' float limb=exp(-ed*ed/(uS.w*uS.w*2.)),sides=pow(abs(cos(as)),8.);',
  ' float atm=exp(-abs(ed)/(uL.y*.9))*smoothstep(-2.*uS.w,uS.w,ed)*pow(fc,1.4);',
  ' float blm=exp(-abs(ed+T*.4)/(uL.y*2.2))*pow(fc,2.2),blm2=exp(-abs(ed)/(uL.y*5.))*pow(fc,3.);',
  ' float body=(1.-smoothstep(-2.*uS.w,0.,ed))*(1.-cres);',
  ' float inC=1.-smoothstep(-3.*uW.x,uW.x,d);',
  ' col*=1.-.3*body*max(uL.z,uL.w)*inC;',
  ' vec3 thread=(mix(CORE,HALO,.45)*exp(-ed*ed/(uS.w*uS.w*3.))*.7+GLOW*exp(-abs(ed)/(uL.y*.6))*.3)*sides*uL.w;',
  ' col+=(CORE*(cres*1.6+limb*pow(fc,2.5)*1.8)*uL.z+(HALO*(atm*.6+blm*.45)+GLOW*(blm*.55+blm2*.3))*uL.z+thread)*inC;',
  // one soft flare where the light first clears the horizon, a little wider than tall, as through cinema glass
  ' vec2 fx=p-uX.xy;float fr=length(fx),fk=uX.w;',
  ' float fc1=exp(-(fx.x*fx.x/4.8+fx.y*fx.y)/(196.*fk*fk)),fh=exp(-fr/(45.*fk));',
  ' col+=(CORE*fc1*1.2+HALO*fh*.35)*uX.z;',
  // film response; the page underneath shows through (the canvas is screen-blended), a hair of dither against banding
  ' vec3 tm=pow(aces(col),vec3(1./2.2))+(hash(px)-.5)/255.;',
  ' gl_FragColor=vec4(tm,1.);',
  '}'].join('\n');

  var gl=null, U={};
  try{ gl=cv.getContext('webgl',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance'}); }catch(e){}
  function setup(){
    function sh(t,src){ var o=gl.createShader(t); gl.shaderSource(o,src); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr=gl.createProgram(); gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS)); gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    var al=gl.getAttribLocation(pr,'a'); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
    ['uRes','uGrid','uR','uRim','uSpread','uFill','uOn','uVH','uW','uP','uS','uL','uX','uF'].forEach(function(n){ U[n]=gl.getUniformLocation(pr,n); });
  }
  if(gl){ try{ setup(); }catch(e){ gl=null; } }
  if(!gl) root.classList.add('op-nogl');
  cv.addEventListener('webglcontextlost',function(e){ e.preventDefault(); gl=null; root.classList.add('op-nogl'); });

  /* ---------- the screen: which grid, its scale, how far the page glides ---------- */
  var k, g, W, H, Hs, s, D, keepY, opTop=0;
  // a phone's browser bar hides part of 100vh: the scene is laid on the part that shows (100svh); the canvas still fills
  // 100vh so nothing opens up when the bar slides away
  var probe=document.createElement('i'); probe.setAttribute('aria-hidden','true');
  probe.style.cssText='position:fixed;left:0;top:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  function measure(){
    W=cv.clientWidth; H=cv.clientHeight; Hs=Math.min(H,probe.offsetHeight||H); k=W<Hs?'m':'d'; g=G[k]; s=Math.max(W/g.w,Hs/g.h);
    // the glide ends with the lit limb at the same height under the menu on every screen, however tall (a short phone too)
    keepY=g.keep*s; D=Math.round((g.apex-g.h/2)*s+Hs/2-keepY);
    // the CSS has the same numbers in vw/vh; these are exact (the scrollbar is not in 100vw). --op-top: the menu sits above
    // the hero in the page, so the hero reaches back up under it and the name lines up with the light from the very top
    if(still) return;
    opTop=Math.round(hero.getBoundingClientRect().top+(window.pageYOffset||0));
    hero.style.setProperty('--op-top',opTop+'px'); hero.style.setProperty('--op-d',D+'px'); hero.style.setProperty('--op-rim',Math.round(keepY)+'px');
    seat();
  }
  // the view after the glide: the headline centred between the lit limb and the fold (the screen's foot, or the top of the
  // phone's menu dock). The space it leaves below becomes the page's one gap (--sec, kept within a range per screen size):
  // buttons to numbers, numbers to the next section, each section to the next, all the same. Set once per screen size;
  // if the headline block grows later («اقرأ رؤيتنا»), it grows downward and the gap under it stays --sec
  var inner=hero&&hero.querySelector('.op-in'), bt=0, sec=64;
  function seat(){
    if(!inner||!g) return;
    var bh=inner.offsetHeight, dk=document.querySelector('.dock'), dr=dk&&dk.offsetHeight? dk.getBoundingClientRect() : null, small=W<861,
        fold=dr? Math.min(Hs,dr.top) : Hs, rb=keepY+Math.round(32*s), free=fold-rb-bh;
    sec=Math.round(Math.min(small?136:240,Math.max(small?56:96,free/2)));
    bt=Math.round(D+rb+Math.max(0,free-sec)-opTop);
    document.body.style.setProperty('--sec',sec+'px'); hero.style.setProperty('--op-bt',bt+'px'); layout();
  }
  function layout(){ if(inner&&g) hero.style.setProperty('--op-h',Math.round(bt+inner.offsetHeight+sec)+'px'); }
  // the block's size changes with the fonts, the panel's text, «اقرأ رؤيتنا»: at the top of the page (nothing of it shown yet)
  // it is seated again; once the page has moved, it only grows or shrinks downward
  if(inner&&'ResizeObserver' in window) new ResizeObserver(function(){ if((window.pageYOffset||0)<4) seat(); else layout(); }).observe(inner);

  function light(t,sy){
    var dpr=Math.min(1.75,window.devicePixelRatio||1), w=Math.round(W*dpr), h=Math.round(H*dpr);
    if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } gl.viewport(0,0,w,h);
    // the sphere comes down into place, then it moves with the page itself
    var off=-.16*g.h*(1-rise(clamp((t-.05)/2.2)))-sy/s;
    gl.uniform2f(U.uRes,w,h); gl.uniform1f(U.uVH,Math.round(Hs*dpr)); gl.uniform2f(U.uGrid,g.w,g.h); gl.uniform1f(U.uR,g.R); gl.uniform1f(U.uRim,g.apex+off);
    gl.uniform1f(U.uSpread,.04+.96*run(clamp((t-.3)/2.5))); gl.uniform1f(U.uFill,smooth((t-.8)/1.8)); gl.uniform1f(U.uOn,smooth((t-.05)/.9));
    gl.uniform4f(U.uW,g.W[0],g.W[1],g.W[2],g.W[3]); gl.uniform2f(U.uF,g.F[0],g.F[1]);
    var out=1-smooth((t-LIFT+.25)/.5);   // the small things leave just before the glide
    gl.uniform4f(U.uP,g.P[0],g.P[1]+off,g.P[2],smooth((t-1.3)/1)*out);
    // the light behind the small sphere: a quiet prelude rising on its left limb while the name gathers, two threads as it
    // passes behind, then it rises over the right limb just as the name lands, one soft flare, and drifts up.
    // hz: where the small sphere's limb meets the horizon (it differs per grid), so the light always rises from exactly there
    var hz=Math.asin((g.apex-g.S[1])/g.S[2])*180/Math.PI,
        right=t>=2.9, ang=right? (t<3.6? mix(364+hz,350+hz,smooth((t-2.95)/.65)) : mix(350+hz,330+hz,smooth((t-3.6)/.8))) : mix(176-hz,202-hz,smooth((t-1.7)/1)),
        A=right? smooth((t-2.95)/.5)*out : .6*smooth((t-1.7)/.5)*(1-smooth((t-2.45)/.45)),
        ring=.7*smooth((t-2.3)/.35)*(1-smooth((t-3.05)/.35)),
        F=Math.exp(-Math.pow((t-3.35)/.2,2))*out, rad=ang*Math.PI/180;
    gl.uniform4f(U.uS,g.S[0],g.S[1]+off,g.S[2],g.S[3]);
    gl.uniform4f(U.uL,rad,g.T*(.55+.45*Math.min(1,A)),A,ring);
    var fx=g.S[0]+Math.cos(hz*Math.PI/180)*g.S[2], fy=g.apex+off-g.R+Math.sqrt(g.R*g.R-Math.pow(fx-g.w/2,2));   // on the horizon line itself
    gl.uniform4f(U.uX,fx,fy,F,g.S[2]/183);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }

  /* ---------- the name gathers from dust (Laith's particle engine, one gathering, then crisp) ---------- */
  function rng(seed){ var a=seed>>>0; return function(){ a=(a+0x6d2b79f5)>>>0; var t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
  var ease=function(t){ var c=clamp(t); return c<.5?4*c*c*c:1-Math.pow(-2*c+2,3)/2; };
  var INK=[244,248,252], DUST=[[63,224,232],[46,98,255],[221,248,251]];
  function gather(){
    var ctx=nameCv.getContext('2d'), dpr=Math.min(2,window.devicePixelRatio||1), oy=Hs/2-g.h/2*s, by=oy+g.ny*s;
    nameCv.width=Math.round(W*dpr); nameCv.height=Math.round(H*dpr);
    var tc=document.createElement('canvas'); tc.width=nameCv.width; tc.height=nameCv.height; var o=tc.getContext('2d'); o.setTransform(dpr,0,0,dpr,0,0);
    // the lockup, as in the menu: EYEBLINK 600, STUDIO 300 at .75, both spaced .3em
    o.fillStyle='rgba(244,248,252,.97)'; o.textBaseline='alphabetic'; o.textAlign='center';
    function spaced(txt,size,weight,y,alpha){ o.font=weight+' '+size+'px Manrope'; var sp=size*.3, w=0, ws=[]; for(var i=0;i<txt.length;i++){ var m=o.measureText(txt[i]).width; ws.push(m); w+=m+(i<txt.length-1?sp:0); }
      var x=W/2-w/2; o.globalAlpha=alpha; for(i=0;i<txt.length;i++){ o.fillText(txt[i],x+ws[i]/2,y); x+=ws[i]+sp; } o.globalAlpha=1; return w; }
    var ew=spaced('EYEBLINK',g.ns*s,600,by,1); spaced('STUDIO',g.ss*s,300,by+g.ss*1.9*s,.75);
    // phones only: the eye mark (the menu's own logo, its exact paths) above the name, 0.85 of EYEBLINK's width and well clear of it; it gathers from the dust with it
    var top=by-g.ns*s, mark=g.lr&&document.querySelector('header .brand .eb-mark');
    if(mark){ var bb=null; try{ bb=mark.getBBox(); }catch(e){} if(!bb||!bb.width){ var vb=mark.viewBox.baseVal; bb={x:vb.x,y:vb.y,width:vb.width,height:vb.height}; }
      var lw=ew*g.lr, lsc=lw/bb.width, ly=by-g.ns*.72*s-g.lg*s-bb.height*lsc; top=Math.min(top,ly);
      o.save(); o.translate(W/2-lw/2,ly); o.scale(lsc,lsc); o.translate(-bb.x,-bb.y);
      [].forEach.call(mark.querySelectorAll('path'),function(pt){ o.fill(new Path2D(pt.getAttribute('d'))); }); o.restore(); }
    var parts=[], cs=2;
    function drawCrisp(){ ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,nameCv.width,nameCv.height); ctx.drawImage(tc,0,0); }
    if(!playing) return drawCrisp;   // no gathering to prepare
    var d=o.getImageData(0,0,tc.width,tc.height).data, Y0=Math.max(0,Math.floor((top-2)*dpr)), Y1=Math.min(tc.height,Math.ceil((by+g.ss*2.4*s)*dpr)), pts;
    cs=Math.max(2,Math.round(2.2*dpr));
    for(;;){ pts=[]; for(var y=Y0;y<Y1;y+=cs) for(var x=0;x<tc.width;x+=cs){ var hit=false; for(var yy=y;yy<y+cs&&yy<tc.height&&!hit;yy++) for(var xx=x;xx<x+cs&&xx<tc.width;xx++) if(d[(yy*tc.width+xx)*4+3]>40){ hit=true; break; } if(hit) pts.push([x,y]); } if(pts.length<=4200) break; cs++; }
    var r=rng(7), fr=rng(11), minX=1e9, maxX=-1e9, fw=Math.min(W,g.w*s);
    pts.forEach(function(p){ p.hx=(p[0]+cs/2)/dpr; p.hy=(p[1]+cs/2)/dpr; minX=Math.min(minX,p.hx); maxX=Math.max(maxX,p.hx); });
    parts=pts.map(function(p){ var u=r(), a=fr()*6.2832, q=Math.pow(fr(),.6);
      return { rx:p[0], ry:p[1], hx:p.hx, hy:p.hy, nx:(p.hx-minX)/Math.max(1,maxX-minX), r1:r(), r2:r(), r3:r(), size:(u<.62?.9+r()*.8:u<.9?1.8+r()*1.4:3.4+r()*3.2)*s*1.6,
        fx:W/2+Math.cos(a)*fw*.42*q, fy:by+Math.sin(a)*Hs*.22*q, fc:DUST[Math.floor(fr()*3)] }; });
    return function(prog){
      if(prog>=1){ drawCrisp(); return; }
      ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,nameCv.width,nameCv.height); if(prog<=0) return;
      // a vortex: the outer letters arrive last, curling in
      for(var i=0;i<parts.length;i++){ var p=parts[i], delay=Math.abs(p.nx-.5)*.9+p.r3*.15, lt=clamp((prog-delay*.55)/.45); p.lt=lt; p.pa=smooth((lt-.82)/.18);
        if(p.pa>.002){ ctx.globalAlpha=p.pa; ctx.drawImage(tc,p.rx,p.ry,cs,cs,p.rx,p.ry,cs,cs); } }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      for(i=0;i<parts.length;i++){ p=parts[i]; if(p.lt<=0||p.lt>=1) continue; var e=ease(p.lt), dx=p.hx-p.fx, dy=p.hy-p.fy, L=Math.hypot(dx,dy)||1, bend=(p.r2>.5?1:-1)*(90+p.r1*140)*s, bow=Math.sin(e*Math.PI)*bend,
          x=mix(p.fx,p.hx,e)+(-dy/L)*bow, y=mix(p.fy,p.hy,e)+(dx/L)*bow, f=1-e, al=(.1+.9*(1-smooth((f-.45)/.55)))*smooth(p.lt/.15)*(1-p.pa);
        if(al<=.004) continue; ctx.globalAlpha=Math.min(1,al); var c=p.fc, m=smooth(f/.6);
        ctx.fillStyle='rgb('+Math.round(mix(INK[0],c[0],m))+','+Math.round(mix(INK[1],c[1],m))+','+Math.round(mix(INK[2],c[2],m))+')';
        ctx.beginPath(); ctx.arc(x,y,p.size*mix(1,1.7,smooth(f))/2,0,6.2832); ctx.fill(); }
      ctx.globalAlpha=1; };
  }

  /* ---------- the glide: the page scrolls itself once; any wheel, touch or key takes over at once ---------- */
  var handed=false, HAND=['wheel','touchstart','pointerdown','keydown'];
  function hand(){ handed=true; }
  function glideTo(target,dur){
    var y0=scrollY, ts=performance.now(), alive=true;
    function stop(){ alive=false; HAND.forEach(function(n){ removeEventListener(n,stop,true); }); }
    HAND.forEach(function(n){ addEventListener(n,stop,{capture:true,passive:true}); });
    (function step(now){ if(!alive) return; var q=clamp((now-ts)/dur); scrollTo(0,Math.round(y0+(target-y0)*glide(q))); if(q<1) requestAnimationFrame(step); else stop(); })(ts);
  }

  /* ---------- one clock for all of it ---------- */
  var t0=0, raf=0, lifted=false, shown=false, name=null, drawn=-1, hidden=false;
  function frame(now){
    raf=0;
    var t=playing? (now-t0)/1000 : SETTLED, sy=window.pageYOffset||0;
    // the scene is drawn only while some of it is on screen
    var rimY=(g.apex-.16*g.h*(1-rise(clamp((t-.05)/2.2)))-g.h/2)*s+Hs/2-sy, gone=rimY<-90;
    if(gone!==hidden){ hidden=gone; cv.style.visibility=gone?'hidden':''; }
    if(gl&&!gone) light(t,sy);
    var np=playing? clamp((t-NAME_AT)/TRAVEL) : 1; if(name&&(np<1||drawn!==1)){ name(np); drawn=np; }
    if(!still){ nameCv.style.opacity=(1-smooth((sy-.15*D)/(.6*D))).toFixed(3);   // the name thins out as it rises under the menu
      // the headline comes in on the way down and leaves on the way back up to the light (1 Dec); the gap keeps it from flickering
      if(!shown&&sy>=.4*D) reveal(); else if(shown&&sy<.25*D) conceal(); }
    if(playing&&!lifted&&t>=LIFT){ lifted=true; if(t<LIFT+1&&!handed&&sy<4) glideTo(D,1250); }
    if(playing){ if(t<SETTLED) raf=requestAnimationFrame(frame); else{ playing=false; HAND.forEach(function(n){ removeEventListener(n,hand,true); }); name=gather(); drawn=-1; kick(); } }
  }
  function kick(){ if(!raf) raf=requestAnimationFrame(frame); }
  function reveal(){ shown=true; hero.classList.add('in'); }
  function conceal(){ shown=false; hero.classList.remove('in'); }
  if(hero) hero.addEventListener('focusin',function(){ if(!shown) reveal(); });
  addEventListener('scroll',kick,{passive:true});
  addEventListener('resize',function(){ var w=cv.clientWidth, h=cv.clientHeight; if(w===W&&Math.abs(h-H)<2) return; measure(); name=still? null : gather(); drawn=-1; kick(); });
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) kick(); });

  function start(){
    measure(); name=still? null : gather();
    if(playing){
      if('scrollRestoration' in history) history.scrollRestoration='manual';
      if(scrollY) scrollTo(0,0);
      HAND.forEach(function(n){ addEventListener(n,hand,{capture:true,passive:true}); });
      t0=performance.now();
    }
    kick();
  }
  // the name is drawn with the site's Manrope: wait for it (briefly), never for long
  var ready=document.fonts&&document.fonts.load? Promise.race([Promise.all([document.fonts.load('600 40px Manrope'),document.fonts.load('300 40px Manrope')]),new Promise(function(r){ setTimeout(r,1200); })]) : Promise.resolve();
  ready.then(start,start);
})();
