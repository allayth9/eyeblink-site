/* Eyeblink — the home page's numbers in chrome (1 Dec 2026, Laith: metal, through the blink's opening, counting; no drawn lids).
   EBChrome(canvas) draws one figure into its canvas with WebGL: the digits are written (Oswald 200), softened into a height with a
   bevelled edge and a flat face, and lit as chrome that reflects a studio with a horizon (bright above, deep below, a fine cyan line
   between), seen from close by so the reflection changes down the figure; the plus after it is the same metal tinted with the cyan.
   A soft glint can pass over the row: its place is given across the whole row, so it travels from one figure to the next.
   render.js decides when (countUp); without WebGL it returns null and the figure stays text. */
(function(){
  var VS='attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var BL='precision highp float;varying vec2 uv;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,uv)*.2270270270;'+
    's+=(texture2D(t,uv+d*1.3846153846)+texture2D(t,uv-d*1.3846153846))*.3162162162;s+=(texture2D(t,uv+d*3.2307692308)+texture2D(t,uv-d*3.2307692308))*.0702702703;gl_FragColor=s;}';
  var SH='precision highp float;varying vec2 uv;uniform sampler2D a;uniform sampler2D h;uniform vec2 px;uniform float sw;uniform float si;uniform vec2 yb;uniform vec3 gx;'+
    'float H(vec2 q){return smoothstep(0.,.52,texture2D(h,q).r);}'+
    'vec3 env(vec3 r){float y=(uv.y-yb.x)/yb.y;vec3 d=normalize(r+vec3((uv.x-.5)*.12,(y+.03)*1.15,0.));float v=d.y;'+
    'vec3 sky=mix(vec3(.46,.54,.72),vec3(.97,.99,1.03),smoothstep(.02,.55,v));vec3 gnd=mix(vec3(.05,.07,.14),vec3(.36,.42,.58),smoothstep(-.06,-.7,v));'+
    'vec3 c=mix(gnd,sky,smoothstep(-.014,.014,v));c+=vec3(.25,.88,.91)*exp(-pow(v/.03,2.))*.5;'+
    'c+=vec3(.25,.88,.91)*smoothstep(-.4,-.9,d.x)*.75;c+=vec3(.18,.38,1.)*smoothstep(.4,.9,d.x)*.7;return c;}'+
    'void main(){vec4 t=texture2D(a,uv);float al=t.r;if(al<.004){gl_FragColor=vec4(0.);return;}float pl=clamp((t.r-t.g)/max(t.r,.001),0.,1.);'+
    'float hx=H(uv+vec2(px.x,0.))-H(uv-vec2(px.x,0.));float hy=H(uv+vec2(0.,px.y))-H(uv-vec2(0.,px.y));'+
    'vec3 n=normalize(vec3(-hx*3.,-hy*3.,1.));vec3 r=vec3(2.*n.z*n.x,2.*n.z*n.y,2.*n.z*n.z-1.);float fr=pow(1.-n.z,2.);'+
    'vec3 col=env(r)*mix(vec3(.9,.94,1.),vec3(.35,1.05,1.1),pl)*(.86+.6*fr);'+
    'float X=(gx.x+uv.x*gx.y)/gx.z;float band=exp(-pow((X-sw+n.x*.04-n.y*.015)/.05,2.))*si;col+=vec3(1.,1.,1.02)*band*(.45+.55*n.z)*1.2;'+
    'col=col/(1.+col*.22);gl_FragColor=vec4(col*al,al);}';
  window.EBChrome=function(cv){
    var gl; try{ gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false}); }catch(_){}
    if(!gl) return null;
    function shd(type,s){ var o=gl.createShader(type); gl.shaderSource(o,s); gl.compileShader(o); return o; }
    function prog(fs){ var p=gl.createProgram(); gl.attachShader(p,shd(gl.VERTEX_SHADER,VS)); gl.attachShader(p,shd(gl.FRAGMENT_SHADER,fs)); gl.bindAttribLocation(p,0,'p'); gl.linkProgram(p); return gl.getProgramParameter(p,gl.LINK_STATUS)?p:null; }
    var pB=prog(BL), pS=prog(SH); if(!pB||!pS) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    function tex(){ var t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; }
    var tA=tex(), tB=tex(), tC=tex(), fB=gl.createFramebuffer(), fC=gl.createFramebuffer();
    var src=document.createElement('canvas'), x=src.getContext('2d'), W=2, H=2, fs=10, U={};
    function u(p,n){ var k=n+(p===pB?'B':'S'); return U[k]||(U[k]=gl.getUniformLocation(p,n)); }
    return {
      // fsCss: the figure's size in CSS pixels; the canvas takes its own box at the screen's density (up to 2.5)
      size:function(fsCss){ var dpr=Math.min(2.5,window.devicePixelRatio||1); W=Math.max(2,Math.round(cv.clientWidth*dpr)); H=Math.max(2,Math.round(cv.clientHeight*dpr)); fs=fsCss*dpr;   // the box as laid out (an ancestor may be scaled for a moment, as the home page's opening does)
        cv.width=src.width=W; cv.height=src.height=H;
        [[tB,fB],[tC,fC]].forEach(function(z){ gl.bindTexture(gl.TEXTURE_2D,z[0]); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.bindFramebuffer(gl.FRAMEBUFFER,z[1]); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,z[0],0); }); },
      // val: the digits; plus: what follows them small (a +); sw, si: the glint's place across the row (0 to 1) and strength; g: [left, width, row width]
      draw:function(val,plus,sw,si,g){
        x.setTransform(1,0,0,1,0,0); x.fillStyle='#000'; x.fillRect(0,0,W,H); x.textBaseline='alphabetic';
        var s=String(val); x.font='200 '+fs+'px Oswald'; var m=x.measureText(s), asc=m.actualBoundingBoxAscent||fs*.72, base=H*.52+asc/2;
        x.fillStyle='#fff'; x.textAlign='center'; x.fillText(s,W/2,base);
        if(plus){ x.font='300 '+(fs*.34)+'px Oswald'; var pm=x.measureText(plus); x.fillStyle='#f00'; x.textAlign='left'; x.fillText(plus,W/2+m.width/2+fs*.05,base-asc+(pm.actualBoundingBoxAscent||fs*.25)+fs*.03); }
        var R=fs*.0075;
        gl.bindTexture(gl.TEXTURE_2D,tA); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
        gl.viewport(0,0,W,H); gl.useProgram(pB); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u(pB,'t'),0);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fB); gl.bindTexture(gl.TEXTURE_2D,tA); gl.uniform2f(u(pB,'d'),R/W,0); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fC); gl.bindTexture(gl.TEXTURE_2D,tB); gl.uniform2f(u(pB,'d'),0,R/H); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.useProgram(pS);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tA); gl.uniform1i(u(pS,'a'),0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tC); gl.uniform1i(u(pS,'h'),1);
        gl.uniform2f(u(pS,'px'),1/W,1/H); gl.uniform1f(u(pS,'sw'),sw); gl.uniform1f(u(pS,'si'),si);
        gl.uniform2f(u(pS,'yb'),1-(base-asc/2)/H,asc/H); gl.uniform3f(u(pS,'gx'),g[0],g[1],g[2]);
        gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    };
  };
})();
