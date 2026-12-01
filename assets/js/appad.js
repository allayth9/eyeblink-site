/* Eyeblink — the app, advertised on the home page (1 Dec, Laith chose «A, the perfume»: https://claude.ai/artifact/JnCfkuTmUS9uHBUvqnUToQ).
   A phone in studio light, like a perfume bottle: three.js (r128, the same file the sky on the other pages loads), drawn only while the
   section is on the screen, at thirty frames a second on a phone, and once (still) with «reduce motion». Its screen shows the eye mark
   (assets/img/mark.svg, exact) and the wordmark; the badges under it are install.js's. If WebGL is not there, a quiet glow stays. */
(function(){
  var stage=document.querySelector('.appad-stage'); if(!stage) return;
  var cv=stage.querySelector('.appad-gl'), still=matchMedia('(prefers-reduced-motion: reduce)').matches, fine=matchMedia('(hover: hover) and (pointer: fine)').matches;
  var started=false;
  var io=new IntersectionObserver(function(e){ if(e[0].isIntersecting&&!started){ started=true; load(); } },{rootMargin:'700px 0px'}); io.observe(stage);
  function load(){ if(window.THREE) return go();
    var s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; s.onload=go; s.onerror=fail; document.head.appendChild(s); }
  function fail(){ stage.classList.add('nogl'); }
  function go(){ var T=window.THREE, R; if(!T) return fail();
    try{ R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'}); }catch(_){ return fail(); }
    R.setPixelRatio(Math.min(fine?2:1.5,devicePixelRatio||1)); R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.05;
    var S=new T.Scene(); S.background=new T.Color(0x04061A);
    S.fog=new T.Fog(0x04061A,10.5,20);   // r128 mixes the fog in after the output encoding: its colour stays as seen; the floor's is made linear below
    var cam=new T.PerspectiveCamera(26,1,.1,60);
    // the studio the metal and the glass reflect: a dark room with soft boxes (white above, a pale cyan strip at the left, a pale blue at the right)
    (function(){ var es=new T.Scene(); es.background=new T.Color(0x010208);
      var box=function(w,h,x,y,z,c,i){ var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,0,0); es.add(m); };
      box(7,1.6,0,7,3,0xffffff,5); box(1.1,9,-7,1.5,2.5,0xdff8ff,2.6); box(1.1,9,7,1,-1.5,0xb4c2ff,2.2); box(3,3,4,3,6,0xffffff,1.4); box(2,6,-3,2,-7,0xffffff,.9);
      var pm=new T.PMREMGenerator(R); S.environment=pm.fromScene(es,.02).texture; pm.dispose(); })();
    // the phone: an extruded rounded slab with bevelled edges (titanium), its screen (lit by itself), a glass skin, a glint now and then
    var W=1.46, H=3.0, D=.16, RAD=.27, BV=.035, FLOOR=-1.62;
    function rr(w,h,r){ var s=new T.Shape(), x=-w/2, y=-h/2; s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r); s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r); s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s; }
    function flatUV(g,w,h){ var p=g.attributes.position, uv=[]; for(var i=0;i<p.count;i++) uv.push(p.getX(i)/w+.5,p.getY(i)/h+.5); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); return g; }
    function radial(stops,size){ var c=document.createElement('canvas'); c.width=c.height=size||256; var g=c.getContext('2d'), s=c.width/2, gr=g.createRadialGradient(s,s,0,s,s,s); stops.forEach(function(x){ gr.addColorStop(x[0],x[1]); }); g.fillStyle=gr; g.fillRect(0,0,c.width,c.height); return new T.CanvasTexture(c); }
    var metal=new T.MeshPhysicalMaterial({color:0x6b7486,metalness:1,roughness:.26,clearcoat:.7,clearcoatRoughness:.18,envMapIntensity:1.15,side:T.DoubleSide});
    var back=new T.MeshPhysicalMaterial({color:0x0d1226,metalness:.4,roughness:.35,clearcoat:1,clearcoatRoughness:.1,envMapIntensity:.8,side:T.DoubleSide});
    var bodyG=new T.ExtrudeGeometry(rr(W-2*BV,H-2*BV,RAD-BV),{depth:D-2*BV,bevelEnabled:true,bevelThickness:BV,bevelSize:BV,bevelSegments:8,curveSegments:40}); bodyG.translate(0,0,-(D-2*BV)/2);
    var phone=new T.Group(); phone.add(new T.Mesh(bodyG,[back,metal]));
    var SW=W-.1, SH=H-.1, scrC=document.createElement('canvas'); scrC.width=880; scrC.height=Math.round(880*SH/SW);
    var scrT=new T.CanvasTexture(scrC); scrT.encoding=T.sRGBEncoding; scrT.anisotropy=8;
    var screen=new T.Mesh(flatUV(new T.ShapeGeometry(rr(SW,SH,RAD-.05),40),SW,SH),new T.MeshBasicMaterial({map:scrT,toneMapped:false,side:T.DoubleSide})); screen.position.z=D/2+.002; phone.add(screen);
    var skin=new T.Mesh(new T.ShapeGeometry(rr(W-.03,H-.03,RAD-.015),40),new T.MeshStandardMaterial({color:0,metalness:1,roughness:.05,envMapIntensity:.85,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
    skin.position.z=D/2+.004; phone.add(skin);
    var gC=document.createElement('canvas'); gC.width=gC.height=512; (function(g){ var gr=g.createLinearGradient(0,512,512,0); gr.addColorStop(.46,'rgba(255,255,255,0)'); gr.addColorStop(.5,'rgba(255,255,255,.5)'); gr.addColorStop(.54,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,512,512); })(gC.getContext('2d'));
    var gT=new T.CanvasTexture(gC);
    var glint=new T.Mesh(flatUV(new T.ShapeGeometry(rr(SW,SH,RAD-.05),40),SW,SH),new T.MeshBasicMaterial({map:gT,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0,toneMapped:false})); glint.position.z=D/2+.005; phone.add(glint);
    [[-W/2-.006,.75,.32],[-W/2-.006,.32,.32],[W/2+.006,.55,.5]].forEach(function(k){ var m=new T.Mesh(new T.BoxGeometry(.03,k[2],.06),metal); m.position.set(k[0],k[1],0); phone.add(m); });
    S.add(phone);
    var mirror=phone.clone(); mirror.scale.y=-1; S.add(mirror);   // its reflection in the floor
    // the floor: the background's own colour (made linear, kept out of the tone mapping), the reflection showing through it near the phone;
    // drawn first and hiding nothing, so the glows go on over it and no horizon line shows
    var floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshBasicMaterial({color:new T.Color(0x04061A).convertSRGBToLinear(),toneMapped:false,transparent:true,depthWrite:false,alphaMap:radial([[0,'#9a9a9a'],[.07,'#c8c8c8'],[.16,'#fff']],512)}));
    floor.rotation.x=-Math.PI/2; floor.position.y=FLOOR; floor.renderOrder=-1; S.add(floor);
    var glow=function(stops,w,h){ var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:radial(stops),transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})); m.renderOrder=1; return m; };
    var pool=glow([[0,'rgba(70,120,255,.24)'],[.4,'rgba(46,98,255,.06)'],[1,'rgba(0,0,0,0)']],6,6); pool.rotation.x=-Math.PI/2; pool.position.y=FLOOR+.003; S.add(pool);
    var shadow=new T.Mesh(new T.PlaneGeometry(2.6,1),new T.MeshBasicMaterial({map:radial([[0,'rgba(0,0,0,.7)'],[1,'rgba(0,0,0,0)']]),transparent:true,depthWrite:false})); shadow.rotation.x=-Math.PI/2; shadow.position.y=FLOOR+.006; shadow.renderOrder=1; S.add(shadow);
    var aura=glow([[0,'rgba(46,98,255,.5)'],[.4,'rgba(28,69,230,.16)'],[1,'rgba(0,0,0,0)']],7,7); aura.position.set(0,FLOOR+3.5,-1.6); S.add(aura);
    // the beam from above
    var beamM=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uC:{value:new T.Color(0xbfe9ff)},uA:{value:.22}},
      vertexShader:'varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);vY=uv.y;gl_Position=projectionMatrix*mv;}',
      fragmentShader:'uniform vec3 uC;uniform float uA;varying vec3 vN;varying vec3 vV;varying float vY;void main(){float f=pow(abs(dot(vN,vV)),2.2);float h=smoothstep(0.,1.,vY)*.85+.15*smoothstep(.0,.25,vY);gl_FragColor=vec4(uC,uA*f*h);}'});
    var beam=new T.Mesh(new T.ConeGeometry(1.9,7.4,64,1,true),beamM); beam.position.set(0,FLOOR+3.7,0); beam.renderOrder=1; S.add(beam);
    // the big word behind the phone
    var wC=document.createElement('canvas'); wC.width=2400; wC.height=520; var wT=new T.CanvasTexture(wC); wT.encoding=T.sRGBEncoding;
    var word=new T.Mesh(new T.PlaneGeometry(10.5,2.275),new T.MeshBasicMaterial({map:wT,transparent:true,depthWrite:false,opacity:.5})); word.position.set(0,.55,-3.2); S.add(word);
    // dust in the light
    var N=still?0:(fine?260:140), pos=new Float32Array(N*3), spd=new Float32Array(N); for(var i=0;i<N;i++){ pos[i*3]=(Math.random()-.5)*6; pos[i*3+1]=FLOOR+Math.random()*6; pos[i*3+2]=(Math.random()-.5)*4; spd[i]=.05+Math.random()*.12; }
    var dG=new T.BufferGeometry(); dG.setAttribute('position',new T.BufferAttribute(pos,3));
    S.add(new T.Points(dG,new T.PointsMaterial({size:.035,map:radial([[0,'rgba(255,255,255,1)'],[.4,'rgba(200,235,255,.5)'],[1,'rgba(0,0,0,0)']],64),transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xbfe6ff,opacity:.7,toneMapped:false})));
    // lights: a key from above and two rims (cyan at the left, blue at the right)
    var key=new T.SpotLight(0xffffff,2.4,30,.42,.9,1.2); key.position.set(0,7,4); S.add(key,key.target);
    var rimA=new T.DirectionalLight(0x3FE0E8,1.3); rimA.position.set(-5,3,-4); S.add(rimA);
    var rimB=new T.DirectionalLight(0x2E62FF,1.0); rimB.position.set(5,2,-4); S.add(rimB);
    S.add(new T.HemisphereLight(0x22346e,0x000000,.35));
    // the screen: the eye mark glowing on the night, under the edge of the light (as the home page's opening), and the wordmark
    var X=scrC.getContext('2d'), CW=scrC.width, CH=scrC.height, markImg=new Image();
    function rrect(x,y,w,h,r){ X.beginPath(); X.moveTo(x+r,y); X.arcTo(x+w,y,x+w,y+h,r); X.arcTo(x+w,y+h,x,y+h,r); X.arcTo(x,y+h,x,y,r); X.arcTo(x,y,x+w,y,r); X.closePath(); }
    function drawScreen(){ var g=X.createLinearGradient(0,0,0,CH); g.addColorStop(0,'#050822'); g.addColorStop(1,'#0b1648'); X.fillStyle=g; X.fillRect(0,0,CW,CH);
      var r=X.createRadialGradient(CW/2,CH*.47,10,CW/2,CH*.47,CW*.85); r.addColorStop(0,'rgba(46,98,255,.5)'); r.addColorStop(1,'rgba(4,6,26,0)'); X.fillStyle=r; X.fillRect(0,0,CW,CH);
      var ar=X.createRadialGradient(CW/2,-CW*1.35,CW*1.3,CW/2,-CW*1.35,CW*1.62); ar.addColorStop(0,'rgba(170,220,255,0)'); ar.addColorStop(.1,'rgba(200,240,255,.85)'); ar.addColorStop(.3,'rgba(63,224,232,.25)'); ar.addColorStop(1,'rgba(4,6,26,0)'); X.fillStyle=ar; X.fillRect(0,0,CW,CH*.45);
      var mw=CW*.5, mh=mw*320/970; X.save(); X.shadowColor='rgba(63,224,232,.85)'; X.shadowBlur=60; X.drawImage(markImg,(CW-mw)/2,CH*.44-mh/2,mw,mh); X.restore(); X.drawImage(markImg,(CW-mw)/2,CH*.44-mh/2,mw,mh);
      try{ X.letterSpacing=(CW*.022)+'px'; }catch(_){}
      var y=CH*.44+mh/2+CW*.16, f=CW*.052; X.textBaseline='alphabetic'; X.direction='ltr'; X.textAlign='left';
      X.font='600 '+f+'px Manrope'; var a=X.measureText('EYEBLINK').width; X.font='300 '+f+'px Manrope'; var b=X.measureText(' STUDIO').width, x0=(CW-a-b)/2;
      X.fillStyle='#EEF2F6'; X.font='600 '+f+'px Manrope'; X.fillText('EYEBLINK',x0,y); X.fillStyle='#AEBBD2'; X.font='300 '+f+'px Manrope'; X.fillText(' STUDIO',x0+a,y);
      try{ X.letterSpacing='0px'; }catch(_){}
      X.fillStyle='#000'; var iw=CW*.3, ih=CW*.085; rrect((CW-iw)/2,CW*.04,iw,ih,ih/2); X.fill();
      X.fillStyle='rgba(238,242,246,.55)'; rrect(CW*.36,CH-CW*.045,CW*.28,CW*.012,CW*.006); X.fill(); scrT.needsUpdate=true; }
    function drawWord(){ var g=wC.getContext('2d'); g.clearRect(0,0,wC.width,wC.height); var gr=g.createLinearGradient(0,0,0,wC.height); gr.addColorStop(0,'rgba(238,242,246,.95)'); gr.addColorStop(1,'rgba(238,242,246,.15)');
      g.fillStyle=gr; g.textAlign='center'; g.textBaseline='middle'; try{ g.letterSpacing='60px'; }catch(_){} g.font='600 260px Manrope'; g.fillText('EYEBLINK',wC.width/2+30,wC.height/2+20); wT.needsUpdate=true; }
    var narrow=false;
    function size(){ var r=cv.getBoundingClientRect(), w=Math.max(1,r.width), h=Math.max(1,r.height); narrow=matchMedia('(max-width:760px)').matches; R.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();
      word.scale.setScalar(narrow?.62:1); if(still&&ready) draw(0); }
    var t=0, last=performance.now(), vis=false, skip=false, ready=false;
    function draw(dt){ t+=still?0:dt;
      var sway=still?0:Math.sin(t*.35)*.13, bob=still?0:Math.sin(t*.9)*.035, y=.2+bob, yaw=-.32+sway;
      phone.position.set(0,y,0); phone.rotation.set(0,yaw,0); mirror.position.set(0,2*FLOOR-y,0); mirror.rotation.set(0,yaw,0);
      key.position.x=Math.sin(t*.4)*2.2;
      var gp=(t%7)/7; gT.offset.x=-1.1+Math.min(1,gp/.28)*2.4; glint.material.opacity=still?0:(gp<.28?.42:0);
      if(N){ var a=dG.attributes.position.array; for(var i=0;i<N;i++){ a[i*3+1]+=spd[i]*dt; a[i*3]+=Math.sin(t*.6+i)*.0015; if(a[i*3+1]>FLOOR+6) a[i*3+1]=FLOOR; } dG.attributes.position.needsUpdate=true; }
      // a little low, looking up at the phone like at a bottle; the words sit under it
      if(narrow){ cam.position.set(0,.3,12.4); cam.lookAt(0,-.1,0); } else { cam.position.set(0,.15,13.2); cam.lookAt(0,-1.0,0); }
      R.render(S,cam); }
    // drawn only while it is on the screen (and the tab is in front); a phone draws every other frame
    function spin(now){ if(!vis) return; requestAnimationFrame(spin); var dt=Math.min(.05,(now-last)/1000); last=now; if(document.hidden||!ready) return; if(!fine&&(skip=!skip)) return; draw(dt); }
    new IntersectionObserver(function(e){ var v=e[0].isIntersecting; if(v&&!vis){ vis=true; last=performance.now(); if(still){ if(ready) draw(0); } else requestAnimationFrame(spin); } else if(!v) vis=false; }).observe(stage);
    addEventListener('resize',size);
    markImg.onload=function(){ Promise.all([document.fonts.load('600 40px Manrope'),document.fonts.load('300 40px Manrope')]).catch(function(){}).then(function(){ drawScreen(); drawWord(); ready=true; size(); stage.classList.add('gl-on'); if(still||vis) draw(0); }); };
    fetch('/assets/img/mark.svg').then(function(r){ return r.text(); }).then(function(svg){ markImg.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg fill="#EEF2F6" ')); }).catch(fail);
  }
})();
