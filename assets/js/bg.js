/* Eyeblink — the field of light.
   A sphere of points, folded by slow 3D noise, coloured like the sky at blue hour
   (cyan at the top, blue in the body, the violet-pink "belt of Venus" at the bottom).
   The pointer turns it and presses into it. Anchors to [data-field-anchor] when present. */
(function(){
  var canvas=document.getElementById('field'), root2=document.documentElement;
  if(!canvas||!window.THREE) return;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try{ renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:false,alpha:true,powerPreference:'high-performance'}); }catch(e){ return; }
  // phones: fewer points, a lighter pixel ratio and ~30 fps, so scrolling stays smooth
  var SMALL=Math.min(innerWidth,innerHeight)<700, COARSE=matchMedia('(pointer: coarse)').matches;
  // the screen's real density (up to 2×) so the points stay crisp on phones too; it steps down once if frames run slow
  var DPR=Math.min(window.devicePixelRatio||1,2);
  renderer.setPixelRatio(DPR);
  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(35,1,0.1,100); camera.position.z=7;

  // lat-long grid of points -> visible rows, like a woven light
  var ROWS=SMALL?64:110, COLS=SMALL?110:170, n=ROWS*COLS, pos=new Float32Array(n*3), seed=new Float32Array(n), k=0;
  for(var i=0;i<ROWS;i++){
    var v=(i+0.5)/ROWS, phi=Math.acos(1-2*v);
    for(var j=0;j<COLS;j++){
      var th=(j/COLS)*Math.PI*2 + (i%2)*Math.PI/COLS;
      pos[k*3]=Math.sin(phi)*Math.cos(th); pos[k*3+1]=Math.cos(phi); pos[k*3+2]=Math.sin(phi)*Math.sin(th);
      seed[k]=Math.random(); k++;
    }
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setAttribute('aSeed',new THREE.BufferAttribute(seed,1));

  var uniforms={
    uTime:{value:0}, uMouse:{value:new THREE.Vector2(9,9)}, uPress:{value:0}, uAspect:{value:1},
    uSize:{value:2.7*DPR}, uAlpha:{value:1}, uWarp:{value:1}
  };
  var noise=[
    'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
    'float snoise(vec3 v){const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);',
    'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;',
    'vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;',
    'i=mod289(i);vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
    'float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);',
    'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);',
    'vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);',
    'vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;',
    'vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;',
    'return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}'
  ].join('\n');

  var vert=[
    'uniform float uTime,uPress,uAspect,uSize,uWarp;uniform vec2 uMouse;attribute float aSeed;',
    'varying vec3 vColor;varying float vAlpha;', noise,
    'void main(){',
    ' vec3 p=position;',
    ' float t=uTime*0.11;',
    ' float n=snoise(p*1.25+vec3(t,t*0.7,-t*0.5));',
    ' float n2=snoise(p*2.6-vec3(t*0.8))*0.4;',
    ' float d=(n*0.3+n2*0.14)*uWarp;',
    ' p*=1.0+d;',
    ' vec4 mv=modelViewMatrix*vec4(p,1.0);',
    ' vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);',
    ' vec4 clip=projectionMatrix*mv; vec2 ndc=clip.xy/clip.w;',
    ' float md=distance(ndc*vec2(uAspect,1.0),uMouse*vec2(uAspect,1.0));',
    ' float push=smoothstep(0.55,0.0,md)*uPress;',
    ' vec3 dir=normalize(mv.xyz-c.xyz);',
    ' mv.xyz+=dir*push*0.55;',
    ' gl_Position=projectionMatrix*mv;',
    ' float facing=clamp((mv.z-c.z)*0.9+0.55,0.0,1.0);',
    ' gl_PointSize=uSize*(7.0/-mv.z)*(0.75+d*1.4+push*0.9)*(0.55+0.45*facing);',
    // colour by original height, along the identity gradient: deep blue at the bottom -> blue body -> cyan top (was pink/violet below, 27 Nov)
    ' float h=position.y*0.5+0.5;',
    ' vec3 deep=vec3(0.086,0.22,0.77), blue=vec3(0.11,0.27,0.90), hour=vec3(0.165,0.525,0.90), horizon=vec3(0.25,0.88,0.93);',
    ' vec3 col=mix(deep,blue,smoothstep(0.0,0.22,h));',
    ' col=mix(col,hour,smoothstep(0.18,0.45,h));',
    ' col=mix(col,horizon,smoothstep(0.55,0.95,h+n*0.15));',
    ' col+=vec3(0.25,0.3,0.35)*push;',
    ' vColor=col;',
    ' vAlpha=(0.36+0.64*facing)*(0.8+0.2*aSeed);',
    '}'
  ].join('\n');
  var frag=[
    'uniform float uAlpha;varying vec3 vColor;varying float vAlpha;',
    'void main(){ vec2 q=gl_PointCoord-0.5; float r=length(q); if(r>0.5) discard;',
    ' float a=smoothstep(0.5,0.18,r)*vAlpha*uAlpha; gl_FragColor=vec4(vColor*a,a); }'
  ].join('\n');

  var mat=new THREE.ShaderMaterial({uniforms:uniforms,vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  var pts=new THREE.Points(geo,mat); scene.add(pts);
  var mat2=mat.clone(); mat2.uniforms=THREE.UniformsUtils.clone(uniforms); mat2.uniforms.uMouse.value=uniforms.uMouse.value;
  var pts2=new THREE.Points(geo,mat2); scene.add(pts2); pts2.visible=false;
  var endAnchor=document.querySelector('[data-field-end]');
  // the field's shaders are built, and its points sent to the GPU, the first time it is drawn. On the home page (no field at the top)
  // that was the moment the field by the footer came up: a frame of 80-170 ms on a computer (2 Dec). So it is drawn once ahead,
  // unseen (its light at 0, a speck), in a still moment after the opening (no scroll for half a second), or at once when the end
  // comes within a screen and a half. That frame still waits for the GPU's first build of the shader (~30-50 ms): a moment when
  // nothing moves is the one to spend it in
  var warm=false;
  function warmup(){ if(warm) return; warm=true; var u=mat2.uniforms.uAlpha, a=u.value, v=pts2.visible, sc=pts2.scale.x, fc=pts2.frustumCulled;
    pts2.visible=true; u.value=0; pts2.scale.setScalar(1e-4); pts2.frustumCulled=false; renderer.render(scene,camera);
    pts2.visible=v; u.value=a; pts2.scale.setScalar(sc); pts2.frustumCulled=fc; }

  // where the sphere lives on this page
  var anchor=document.querySelector('[data-field-anchor]');
  var mode=document.body.getAttribute('data-field')||'side';
  if(mode==='none') pts.visible=false;   // the home page has its own sphere now (the opening); only the field by the footer stays
  if(!pts.visible&&endAnchor){ var idle=window.requestIdleCallback||function(f){ return setTimeout(f,1); }, scrolled=0;
    addEventListener('scroll',function(){ scrolled=performance.now(); },{passive:true});
    setTimeout(function calm(){ if(warm) return; if(performance.now()-scrolled<500) return setTimeout(calm,500); idle(warmup,{timeout:1000}); },6000);
    if('IntersectionObserver' in window) new IntersectionObserver(function(e){ if(e[0].isIntersecting) idle(warmup,{timeout:200}); },{rootMargin:'0px 0px 150% 0px'}).observe(endAnchor); }
  var W=0,H=0,halfH=Math.tan(THREE.MathUtils.degToRad(35/2))*camera.position.z;
  // the canvas is 100lvh tall (site.css): a phone's browser bars coming and going at the page's end change the window's height but
  // not the canvas's, so the field is not re-made then (2 Dec: on a phone that blanked it for a moment and caught the scroll)
  function size(force){
    var w=innerWidth, h=canvas.clientHeight||innerHeight; if(!force&&w===W&&h===H) return;
    W=w; H=h; renderer.setSize(W,H,false);
    camera.aspect=W/H; camera.updateProjectionMatrix(); uniforms.uAspect.value=mat2.uniforms.uAspect.value=W/H;
  }
  size(true); addEventListener('resize',function(){ size(); });
  function screenToWorld(x,y){ return {x:((x/W)*2-1)*halfH*(W/H), y:-((y/H)*2-1)*halfH}; }

  var mouse={x:9,y:9,tx:9,ty:9}, rot={x:0,y:0,tx:0,ty:0}, press=0, tpress=0, last=0;
  if(!COARSE){   // touch screens: the field does not bulge under a tap or a scrolling finger
  addEventListener('pointermove',function(e){
    mouse.tx=(e.clientX/W)*2-1; mouse.ty=-((e.clientY/H)*2-1);
    rot.ty=mouse.tx*0.6; rot.tx=-mouse.ty*0.35; tpress=1; last=performance.now();
  },{passive:true});
  addEventListener('pointerdown',function(){ tpress=1.8; },{passive:true});
  addEventListener('pointerup',function(){ tpress=1; },{passive:true});
  document.addEventListener('pointerleave',function(){ tpress=0; });
  }

  var t0=performance.now(), cx=0, cy=0, cs=1, visible=true;
  document.addEventListener('visibilitychange',function(){ visible=!document.hidden; if(visible) ask(0); });

  // positions are read when the page scrolls (nothing has changed yet, so reading costs nothing), not inside the frame,
  // where the scroll code has already written styles and a read would make the browser lay out the whole page again
  var SY=scrollY, RA=null, RE=null, fresh=false;
  function grab(){ SY=scrollY; RA=anchor&&anchor.getBoundingClientRect(); RE=endAnchor&&endAnchor.getBoundingClientRect(); fresh=true; }
  function moved(){ grab(); wake(); }
  addEventListener('scroll',moved,{passive:true}); addEventListener('resize',moved);
  function place(){
    if(!fresh) grab(); fresh=false;   // no scroll since the last frame: read now, as before
    var y=SY;
    if(anchor){
      var r=RA;
      var w=screenToWorld(r.left+r.width/2, r.top+r.height/2);
      var rad=(r.width/2)/(H/2)*halfH*1.42;
      return {x:w.x,y:w.y,s:rad,a:1,sx:r.left+r.width/2,sy:r.top+r.height/2};
    }
    // inner pages: a large field on the far side, drifting slowly with scroll
    var side=document.documentElement.dir==='rtl'?-1:1;
    var px=W<760? W*0.5 : (side>0? W*0.78 : W*0.22);
    var py=H*(W<760?0.32:0.42) - Math.min(y*0.12,H*0.25);
    var w2=screenToWorld(px,py);
    return {x:w2.x,y:w2.y,s:halfH*(W<760?0.62:0.78),a:0.85,sx:px,sy:py};
  }

  var lastF=0, MINF=COARSE?32:0, pend=0, asleep=false, blank=false;
  // one request for a frame at a time, so a second loop can never start (coming back to the tab used to add one). «wait» lets the page
  // rest in between: asking at every refresh and skipping the frames not wanted woke the whole page 60 times a second
  function ask(wait){ if(pend) return; pend=1; if(wait) setTimeout(function(){ requestAnimationFrame(run); },wait); else requestAnimationFrame(run); }
  function run(now){ pend=0; frame(now); }
  function wake(){ if(asleep){ asleep=false; ask(0); } }
  function frame(now){
    if(!visible) return;
    // nothing to draw while a full-screen window (player, order) covers the page: look again four times a second
    if(root2.classList.contains('modal-open')){ if(!reduce) ask(250); return; }
    if(MINF && now-lastF<MINF){ if(!reduce) ask(0); return; } lastF=now;
    var t=(now-t0)/1000;
    if(now-last>2500) tpress=0;
    mouse.x+=(mouse.tx-mouse.x)*0.08; mouse.y+=(mouse.ty-mouse.y)*0.08;
    press+=(tpress-press)*0.06;
    rot.x+=(rot.tx-rot.x)*0.04; rot.y+=(rot.ty-rot.y)*0.04;
    var p=place(); cx+=(p.x-cx)*0.12; cy+=(p.y-cy)*0.12; cs+=(p.s-cs)*0.08;
    pts.position.set(cx,cy,0); pts.scale.setScalar(cs);
    pts.rotation.y=t*0.06+rot.y; pts.rotation.x=0.25+rot.x+Math.sin(t*0.2)*0.05;
    uniforms.uTime.value=reduce?8:t; uniforms.uMouse.value.set(mouse.x,mouse.y);
    uniforms.uPress.value=reduce?0:press; uniforms.uAlpha.value=p.a;
    if(endAnchor){
      var er=RE||endAnchor.getBoundingClientRect(), vis=er.top<H && er.bottom>0;
      pts2.visible=vis;
      if(vis){
        // the second field sits on the opposite side of the first, and fades while they would meet (short pages); only while the first
        // is drawn: on the home page there is none, and that fade dimmed the field to half at the very end on a phone (2 Dec)
        var ex=W<760? W*0.5 : W-p.sx, ey=er.top+er.height*0.56;
        var w3=screenToWorld(ex, ey), gap=Math.hypot((ex-p.sx)/W, (ey-p.sy)/H);
        pts2.position.set(w3.x,w3.y,0); pts2.scale.setScalar(halfH*(W<760?0.62:0.86));
        pts2.rotation.y=-t*0.05-rot.y; pts2.rotation.x=-0.35+rot.x*0.6;
        var u2=mat2.uniforms; u2.uTime.value=(reduce?8:t)+40; u2.uMouse.value.set(mouse.x,mouse.y); u2.uPress.value=reduce?0:press;
        u2.uAlpha.value=Math.min(1,Math.max(0,(H-er.top)/(H*0.6)))*(pts.visible?Math.min(1,Math.max(0,(gap-0.28)/0.32)):1);
      }
    }
    // nothing of the field on screen (the home page until its end: the sphere there is the opening's own): one empty frame, then the loop
    // sleeps until the page moves. On phones (~30 frames a second) the next frame is asked for only when it is due
    var any=pts.visible||pts2.visible;
    if(any||!blank){ renderer.render(scene,camera); blank=!any; if(any) pace(now); }
    if(reduce) return;
    if(any) ask(MINF?Math.max(1,MINF-14-(performance.now()-now)):0); else asleep=true;   // 18 ms after this frame began: just past the refresh to skip, well before the one wanted
  }
  // after the first 90 drawn frames: too slow for this device → a lighter density, once (the points keep their size)
  var pf=0, p0=0, pl=0, paced=false;
  function pace(now){ if(paced||reduce) return; if(!p0||now-pl>500){ p0=pl=now; pf=0; return; } pl=now; if(++pf<90) return; paced=true;   // a pause (hidden tab, open window) restarts the count
    var avg=(now-p0)/pf; if(avg>(MINF?52:30)&&DPR>1){ DPR=Math.max(1,DPR*0.7); renderer.setPixelRatio(DPR); size(true); uniforms.uSize.value=mat2.uniforms.uSize.value=2.7*DPR; } }
  pend=1; requestAnimationFrame(function(n){ run(n); canvas.classList.add('on'); });
  if(reduce){ addEventListener('scroll',function(){ ask(0); },{passive:true}); addEventListener('resize',function(){ ask(0); }); }
  // the field by the footer can come into view without a scroll (the page above it changes height): wake for that too
  if(endAnchor&&'IntersectionObserver' in window) new IntersectionObserver(wake).observe(endAnchor);
})();
