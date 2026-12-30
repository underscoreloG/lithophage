// ---------- RENDER: WebGL2 terrain, instanced shapes, bloom ----------
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function createRenderer(cv, ov) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const g2 = ov.getContext('2d'), HDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const FS = 'out vec2 uv;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=q;gl_Position=vec4(q*2.-1.,0,1);}';
  // Everything is sampled on a grid of 4 art pixels per cell, and brightness is dithered into 9 steps: that is the pixel look.
  const terr = prog(FS, `in vec2 uv;out vec4 o;uniform sampler2D uT,uSh;uniform mediump sampler2DArray uM;uniform vec2 uCam,uRes,uHeart,uP;uniform ivec2 uOrg,uWin;uniform float uS,uTime,uBeat,uWarn,uR;uniform vec3 uRock,uEdge,uFoe;uniform vec4 uL[8];uniform vec3 uLc[8];
  float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  vec4 cel(ivec2 c){c-=uOrg;if(c.x<0||c.y<0||c.x>=uWin.x||c.y>=uWin.y)return vec4(0);return texelFetch(uT,c,0);}
  float bay(ivec2 p){p&=3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[p.y*4+p.x])+.5)/16.;}
  vec3 ramp(vec3 b,float v,ivec2 p){v=floor(clamp(v,0.,1.35)*9.+bay(p)*.9)/9.;vec3 lo=b*vec3(.20,.20,.34),hi=b*1.55+uEdge*.16+.03;return v<.5?mix(lo,b,v*2.):mix(b,hi,v*2.-1.);}
  void main(){vec2 px=vec2(uv.x,1.-uv.y)*uRes;ivec2 ip=ivec2(floor((uCam+(px-uRes*.5)/uS)*4.));vec2 w=(vec2(ip)+.5)*.25;vec2 fc=floor(w),f=w-fc;ivec2 c=ivec2(fc);vec4 s=cel(c);int t=int(s.r*255.+.5);
  float me=t>0?1.:0.,d=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){if(i==0&&j==0)continue;float n=cel(c+ivec2(i,j)).r>0.?1.:0.;if(n!=me){vec2 g=vec2(i==0?0.:(i>0?1.-f.x:f.x),j==0?0.:(j>0?1.-f.y:f.y));d=min(d,max(g.x,g.y));}}
  float dc=distance(w,uHeart),dp=distance(w,uP),hs=h2(fc);vec3 col;float ring=exp(-pow((dc-uBeat)/2.6,2.));
  // the ship's lamp: a shadow map around it says how far light travels in each direction
  float an=fract(atan(w.y-uP.y,w.x-uP.x)/6.2831853+1.)*512.;int ai=int(an);float sh=mix(texelFetch(uSh,ivec2(ai&511,0),0).r,texelFetch(uSh,ivec2((ai+1)&511,0),0).r,fract(an));
  float fall=1./(1.+dp*dp/420.),vis=t>0?smoothstep(sh+6.,sh,dp):smoothstep(sh+1.2,sh-.4,dp);
  vec4 tx=texelFetch(uM,ivec3(ip&127,t),0);vec3 n=normalize(vec3((tx.gb-.5)*vec2(-2.4),1.));
  if(t>0){vec3 l=normalize(vec3(uP-w,7.));float li=.40+.42*dot(n,normalize(vec3(-.55,-.7,.75)))+vis*fall*(.30+.75*max(dot(n,l),0.));
    vec3 b=uRock;bool ore=tx.a>.6;float em=0.;
    if(t==3)b=mix(uRock*.62,vec3(dot(uRock,vec3(.33))),.35);
    else if(t==4&&ore)b=vec3(1.,.72,.12);
    else if(t==5&&ore){b=mix(vec3(.74,.36,1.),.55+.45*cos(6.28*(h2(floor(w*.5))+vec3(0.,.33,.67))),.12);em=.22;}
    else if(t==6&&ore){b=vec3(.45,.92,1.);em=.35+.2*sin(uTime*3.+w.x*.6+w.y*.4);}
    else if(t==7){b=ore?vec3(.50,.90,.16):uRock*.8;if(ore)em=.18+.16*sin(uTime*2.+hs*30.);}
    else if(t==8)b=vec3(.42,.68,.95);
    else if(t==9){if(ore){b=mix(vec3(1.,.28,.03),vec3(1.,.72,.16),tx.r*(.5+.5*sin(w.x*.7+uTime*.9+2.*sin(w.y*.5-uTime*.6))));em=.6;}else b=vec3(.36,.15,.12);}
    else if(t==10)b=mix(uRock,uFoe*.35+uRock*.4,.30)*.92;
    else if(t==11){b=ore?vec3(1.,.14,.20):vec3(.30,.09,.14);if(ore)em=.35+.4*exp(-uBeat*.03);}
    else if(t==12)b=vec3(.62,.64,.70);
    else if(t==13&&ore){b=vec3(1.,.42,.56);em=.12+.08*sin(uTime*4.+hs*9.);}
    else if(t==14){b=ore?uFoe*.9:uRock*.45;if(ore)em=.25+.25*sin(uTime*5.+hs*6.);}
    float v=(.10+.62*tx.r)*li;col=ramp(b,v,ip);col+=b*em*tx.r;
    if(ore&&(t==4||t==5||t==8||t==12)){float gl=max(dot(reflect(-l,n),normalize(vec3(-.3,-.4,1.))),0.);col+=vec3(1.,.96,.85)*step(.97,gl)*vis*fall*.9;col+=vec3(1.,.95,.8)*step(.9925,h2(vec2(ip)+floor(uTime*2.5)))*.8;}
    for(int i=0;i<8;i++){vec2 q=uL[i].xy-w;float z=max(0.,1.-length(q)/max(uL[i].z,.01));col+=b*uLc[i]*z*z*(.35+max(dot(n,normalize(vec3(q,5.))),0.))*(.4+tx.r);}
    // cracks open as the cell loses health
    float hurt_=1.-s.g;if(hurt_>.02){float k=h2(vec2(ip>>1)+7.3);col=mix(col,b*.10,step(k,hurt_*.55));col+=uEdge*.16*hurt_;}
    col+=vec3(1.,.95,.85)*s.b*s.b*.26;col+=uEdge*ring*.5;
    float lw=max(.25,1.5/uS);col=mix(col,uEdge*(1.05+uWarn*.9)*(.70+.25*vis*fall+.2*step(.5,h2(vec2(ip)))),step(d,lw));if(d>lw&&d<=lw+.25)col*=.62;
  }else{float out_=smoothstep(uR-6.,uR+2.,dc);
    float v=tx.r*(.10+.95*vis*fall*(.4+.6*max(dot(n,normalize(vec3(uP-w,5.))),0.)));vec3 b=mix(uRock,uEdge,.12)*.46;col=ramp(b,v,ip)*(.30+.70*vis)*(1.-out_);
    // the wall above an opening shows its cut face, then casts a shadow
    float up=cel(c-ivec2(0,1)).r,up2=cel(c-ivec2(0,2)).r;if(up>0.){float k=h2(vec2(float(ip.x),fc.y));col=f.y<.75?ramp(uRock*.62,(.62-f.y*.55)*(.7+.5*k)*(.45+.8*vis*fall),ip):col*.35;}else if(up2>0.)col*=f.y<.5?.55:.8;
    // dust hanging in the light
    float hz=vn(w*.13+vec2(uTime*.25,-uTime*.12))*.6+vn(w*.31-vec2(uTime*.2,uTime*.1))*.4;hz=floor(hz*7.+bay(ip))/7.;col+=uEdge*.17*hz*vis*fall*(1.-out_);
    vec2 mo=floor((w+vec2(sin(uTime*.3)*2.+uTime*.7,uTime*-.5))*4.);col+=mix(uEdge,vec3(1.),.4)*step(.9984,h2(mo))*vis*fall*(1.-out_)*.9;
    vec2 g=floor(w*3.);float st=h2(g+7.);col+=vec3(.8,.85,1.)*step(.9955,st)*out_*(.5+.5*sin(uTime+st*900.));
    for(int i=0;i<8;i++){vec2 q=uL[i].xy-w;float z=max(0.,1.-length(q)/max(uL[i].z,.01));col+=b*uLc[i]*z*z*(.3+tx.r)*1.5;}
    col+=uEdge*(.16+.3*uWarn)*exp(-d*3.4)*step(d,2.);col+=uEdge*ring*.05;}
  o=vec4(col,1.);}`);
  // Effects sit on a pixel grid like the rock. Sprites do not: they are finer, and turn smoothly.
  const spr = prog(`layout(location=0)in vec4 a;layout(location=1)in float rot;layout(location=2)in vec4 c;layout(location=3)in vec2 sp;uniform vec2 uCam,uRes;uniform float uS;out vec2 wp;out vec4 k;flat out vec2 s;flat out vec4 bx;flat out vec2 cs;
  void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;k=c;s=sp;vec2 h=max(a.zw,vec2(.08)),ce=a.xy;bx=vec4(ce,h);cs=vec2(cos(rot),sin(rot));vec2 p=q*(h+.25);p=vec2(p.x*cs.x-p.y*cs.y,p.x*cs.y+p.y*cs.x)+ce;wp=p;vec2 n=(p-uCam)*uS/uRes*2.;gl_Position=vec4(n.x,-n.y,0,1);}`,
  `in vec2 wp;in vec4 k;flat in vec2 s;flat in vec4 bx;flat in vec2 cs;out vec4 o;uniform sampler2D uAt;uniform vec3 uEdge;uniform float uTime;
  float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  void main(){int t=int(s.x+.5);vec2 ip=floor(wp*8.),l=(ip+.5)*.125-bx.xy;vec2 lo=vec2(l.x*cs.x+l.y*cs.y,-l.x*cs.y+l.y*cs.x),q=lo/bx.zw;if(max(abs(q.x),abs(q.y))>1.)discard;float r=length(q),a=0.,P=.5/(8.*min(bx.z,bx.w));
  if(t==11){float id=floor(s.y+.001),fl=fract(s.y+.001)*1.1;l=wp-bx.xy;lo=vec2(l.x*cs.x+l.y*cs.y,-l.x*cs.y+l.y*cs.x);ivec2 tc=ivec2(floor((lo/bx.z*.5+.5)*${SPR}.));if(tc.x<0||tc.y<0||tc.x>=${SPR}||tc.y>=${SPR})discard;tc.x+=int(id)*${SPR};vec4 e=texelFetch(uAt,tc,0);if(e.a<.5)discard;int c=int(e.g*255./32.+.5);
    vec3 b=c==0?vec3(.68,.69,.74):c==1?k.rgb:c==2?vec3(.45,.90,1.):c==3?vec3(1.,.70,.18):c==4?vec3(1.,.24,.26):vec3(1.,.76,.10);
    vec2 nr=-(texelFetch(uAt,tc+ivec2(0,${SPR}),0).rg-.502)*2.4;nr=-nr;vec3 n=normalize(vec3(nr.x*cs.x-nr.y*cs.y,nr.x*cs.y+nr.y*cs.x,.8)),L=normalize(vec3(-.5,-.75,.8));float dl=max(dot(n,L),0.),li=.42+.86*dl;li=floor(li*12.+.5)/12.;vec3 col=mix(b*vec3(.14,.14,.22),b*1.05,e.r)*mix(li,1.,e.b)+b*e.b*.6;if(c==0||c==2||c==3)col+=vec3(.9,.92,1.)*step(.955,dot(n,normalize(L+vec3(0.,0.,1.))))*.32*e.r;col=mix(col,vec3(1.5),fl);o=vec4(col*k.a,k.a);return;}
  if(t==12){float n=h2(ip+floor(uTime*8.)*3.)*.22+h2(floor(ip/2.)+s.y*57.)*.25+h2(floor(ip/5.)+s.y*91.)*.28;if(r+n>k.a*1.25)discard;o=vec4(k.rgb*(1.-.35*r-.15*q.y),1.)*.88;return;}
  if(t==0){a=max(1.-r,0.);a*=a;}
  else if(t==1)a=step(r,1.);
  else if(t==2){float hw=max(s.y,P);a=step(abs(r-1.+hw),hw);}
  else if(t==3){float e=(q.x+1.)*.5;a=step(abs(q.y),max(e,.05))*floor(e*4.+1.)/4.;}
  else if(t==4)a=1.;
  else if(t==5)a=step(1.-max(s.y,P*2.),max(abs(q.x),abs(q.y)));
  else if(t==6){float g=abs(atan(q.y,q.x));a=step(abs(r-1.+P*1.1),P*1.1)*step(g,s.y);}
  else if(t==7)a=floor(exp(-q.y*q.y*9.)*4.+.5)/4.+.8*step(abs(q.y),.3);
  else if(t==8)a=step(abs(q.y),(1.-q.x)*.5)*step(.7*(1.-abs(q.y))-1.,q.x);
  else if(t==9){float g=atan(q.y,q.x),m=.72+.24*abs(cos(g*s.y*.5));a=step(r,m)*(r>m-.2?1.:.35);}
  else if(t==10){a=step(r,1.);o=vec4(k.rgb*a,a)*k.a;return;}
  a*=k.a;o=vec4(k.rgb*a,0.);}`);
  const down = prog(FS, 'in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0);for(int j=0;j<2;j++)for(int i=0;i<2;i++)c+=texture(uA,uv+(vec2(i,j)-.5)*uPx).rgb;c*=.25;float m=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh+.55,m);o=vec4(min(c,vec3(4)),1);}');
  const blur = prog(FS, 'in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uD;void main(){vec3 c=texture(uA,uv).rgb*.227;c+=(texture(uA,uv+uD*1.385).rgb+texture(uA,uv-uD*1.385).rgb)*.316;c+=(texture(uA,uv+uD*3.231).rgb+texture(uA,uv-uD*3.231).rgb)*.0703;o=vec4(c,1);}');
  const comp = prog(FS, 'in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC;uniform float uHurt,uDim,uAb;void main(){vec2 d=uv-.5;vec3 c;float a=uAb*.006;c.r=texture(uA,uv+d*a).r;c.g=texture(uA,uv).g;c.b=texture(uA,uv-d*a).b;c+=texture(uB,uv).rgb*.62+texture(uC,uv).rgb*.55;c=c/(1.+max(c-.85,0.)*.55);float v=dot(d,d);c*=1.-v*.55;c=mix(c,vec3(.95,.06,.10),uHurt*smoothstep(.08,.55,v));c*=uDim;o=vec4(c,1);}');

  const vao0 = gl.createVertexArray(), vao = gl.createVertexArray(), MAXS = 12000, FL = 11, buf = new Float32Array(MAXS * FL), vb = gl.createBuffer(); let ns = 0;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 1, 4], [2, 4, 5], [3, 2, 9]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FL * 4, o * 4); gl.vertexAttribDivisor(l, 1); });
  const S = (x, y, w, h, rot, c, a, shape, p = 0) => { if (ns >= MAXS) return; const o = ns++ * FL; buf[o] = x; buf[o + 1] = y; buf[o + 2] = w; buf[o + 3] = h; buf[o + 4] = rot; buf[o + 5] = c[0]; buf[o + 6] = c[1]; buf[o + 7] = c[2]; buf[o + 8] = a; buf[o + 9] = shape; buf[o + 10] = p; };
  const line = (x0, y0, x1, y1, w, c, a) => S((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + w * .3, w, Math.atan2(y1 - y0, x1 - x0), c, a, 7);

  const TW = 420, tt = gl.createTexture(); let px = new Uint8Array(TW * TW * 4);
  gl.bindTexture(gl.TEXTURE_2D, tt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, TW, TW); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
  const near = t => { for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(t, q, gl.NEAREST); };
  const mt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, mt); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, TS, TS, 15); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, TS, TS, 15, gl.RGBA, gl.UNSIGNED_BYTE, rockTiles()); near(gl.TEXTURE_2D_ARRAY);
  const st = gl.createTexture(), shade = new Float32Array(512); gl.bindTexture(gl.TEXTURE_2D, st); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, 512, 1); near(gl.TEXTURE_2D);
  const at = gl.createTexture(), putSprite = (i, q) => { gl.bindTexture(gl.TEXTURE_2D, at); [q.a, q.n].forEach((d, k) => gl.texSubImage2D(gl.TEXTURE_2D, 0, i * SPR, k * SPR, SPR, SPR, gl.RGBA, gl.UNSIGNED_BYTE, d)); }; /* colors on top, normals below */ gl.bindTexture(gl.TEXTURE_2D, at); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SPR * SPN, SPR * 2); near(gl.TEXTURE_2D); for (const [i, a] of spriteSheet()) putSprite(i, a);
  // the ship is redrawn whenever its loadout changes
  let shipKey = ''; const refit = run => { const k = run.core + JSON.stringify([run.m, run.b]) + Object.keys(run.relics).length + run.w.map(w => w.id + w.lv + w.evo); if (k === shipKey) return; shipKey = k; for (let f = 0; f < 3; f++) putSprite(f, shipSprite(run.core, run.w, run.m, f, run.b, Object.keys(run.relics).length)); };
  const lamp = run => { const { T, N } = run, x = run.p.x, y = run.p.y; for (let i = 0; i < 512; i++) { const a = i / 512 * TAU, cx = Math.cos(a) * .4, cy = Math.sin(a) * .4; let px = x, py = y, s = 0; for (; s < 66; s += .4) { px += cx; py += cy; if (px < 1 || py < 1 || px >= N - 1 || py >= N - 1) { s = 66; break; } if (s > 2.4 && T[(py | 0) * N + (px | 0)]) break; } shade[i] = s; } };
  const L4 = new Float32Array(32), L3 = new Float32Array(24); let nl = 0; const light = (x, y, r, c, a) => { if (nl > 7) return; L4[nl * 4] = x; L4[nl * 4 + 1] = y; L4[nl * 4 + 2] = r; for (let i = 0; i < 3; i++) L3[nl * 3 + i] = c[i] * a; nl++; };
  let ss = 1, ssMax = matchMedia('(pointer:coarse)').matches ? 1.5 : 2, slowT = 0, W = 0, Hh = 0, dpr = 1, scale = 8, rt = {};
  const target = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, HDR ? gl.RGBA16F : gl.RGBA8, w, h); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); dpr = Math.min(devicePixelRatio || 1, w * h > 2.2e6 ? 1 : 2); W = Math.round(w * dpr); Hh = Math.round(h * dpr); if (W * Hh > 4.2e6) { const k = Math.sqrt(4.2e6 / (W * Hh)); dpr *= k; W = Math.round(w * dpr); Hh = Math.round(h * dpr); }
    cv.width = ov.width = W; cv.height = ov.height = Hh; for (const k in rt) { gl.deleteTexture(rt[k].t); gl.deleteFramebuffer(rt[k].f); }
    const q = n => [Math.max(1, W / n | 0), Math.max(1, Hh / n | 0)]; ss = clamp(Math.sqrt(9e6 / (W * Hh)), 1, ssMax); rt = { main: target(Math.round(W * ss), Math.round(Hh * ss)), a: target(...q(3)), a2: target(...q(3)), b: target(...q(10)), b2: target(...q(10)) };
  }

  // ---- cosmetic state ----
  const CREAM = [1, .96, .86], RED = [1, .25, .3], CY = [.75, 1, 1];
  const MCOL = [[1, 1, 1], null, null, null, [1, .84, .25], [.76, .45, 1], [.7, 1, 1], [.7, 1, .3], [.8, .95, 1], [1, .55, .1], null, [1, .2, .3], [.8, .82, .88], [1, .45, .6], null];
  const parts = [], pops = [], fxs = []; let rock = [0, 0, 0], edge = [1, .6, .2], foe = [0, 1, 1], cam = { x: 0, y: 0, z: 0 }, shake = 0, hurt = 0, ab = 0, dim = 1, spin = 0, beatR = 1e4, cur = null, fireK = 0, ghost = 0, jolt = 0, joltT = 0, lx = 0, ly = 0, thrust = 0;
  const chunk = m => { const k = .5 + Math.random() * .7, c = m === 3 ? [rock[0] * .6, rock[1] * .6, rock[2] * .65] : m === 8 ? [.5, .75, 1] : rock; return [c[0] * k + edge[0] * .08, c[1] * k + edge[1] * .08, c[2] * k + edge[2] * .08]; };
  const smoke = (x, y, n, r, c, T = .9) => { for (let i = 0; i < n && parts.length < 3800; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * 7; parts.push({ x: x + Math.cos(a) * r * .4, y: y + Math.sin(a) * r * .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t: 0, T: T * (.6 + Math.random() * .7), c, s: r * (.35 + Math.random() * .4), sm: Math.random() }); } };
  const part = (x, y, c, n, v, sz, home = 1) => { for (let i = 0; i < n && parts.length < 3800; i++) { const a = Math.random() * TAU, q = v * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, c, s: sz * (.6 + Math.random() * .7), h: home, d: .3 + Math.random() * .5 }); } };
  const R = {
    gl, HDR, resize, get scale() { return scale / dpr; }, get ss() { return ss; }, cam, addShake: v => shake = Math.min(1.4, shake + v),
    reset(run) { cur = run; rock = hex(run.P.rock); edge = hex(run.P.edge); foe = hex(run.P.foe); cam.x = run.p.x; cam.y = run.p.y; parts.length = pops.length = fxs.length = 0; hurt = ab = shake = jolt = 0; lx = run.p.x; ly = run.p.y; shipKey = ''; beatR = 1e4; ghost = 0; },
    // turn sim events into light
    event(e, run) {
      const [k, x, y] = e;
      if (k === 'dust') { const c = MCOL[e[3]] || (e[3] === 14 ? foe : edge); if (e[3] >= 4 && e[3] !== 10 && e[3] !== 8) part(x, y, c, 2, 14, .26); else if (Math.random() < .6) part(x, y, chunk(e[3]), 1, 13, .3); if (Math.random() < .035) smoke(x, y, 1, 1.5, rock.map(v => v * .5), .6); }
      else if (k === 'lumen') part(x, y, CY, 3, 10, .42);
      else if (k === 'boom') { fxs.push({ k, x, y, r: e[3], t: 0, T: .34, src: e[4] }); if (e[3] > 4) { shake = Math.min(1, shake + .10); part(x, y, e[4] === 'gas' ? [.7, 1, .3] : CREAM, 12, 30, .24, 0); smoke(x, y, 4, e[3] * .5, e[4] === 'gas' ? [.20, .30, .08] : [.17, .14, .14]); } }
      else if (k === 'bolt') { fxs.push({ k, seg: x, evo: y, t: 0, T: .3 }); shake = Math.min(1, shake + .05); }
      else if (k === 'arc') fxs.length < 260 && fxs.push({ k, x, y, t: 0, T: .3 });
      else if (k === 'rail') { fxs.push({ k, x, y, a: e[3], s: e[4], t: 0, T: .38 }); shake = Math.min(1, shake + .22); }
      else if (k === 'pulse') { fxs.push({ k, x, y, r: e[3], t: 0, T: .5 }); shake = Math.min(1.2, shake + .5); ab = 1; }
      else if (k === 'kill') { part(x, y, foe, e[3] === 'mite' ? 7 : 20, 18, .3); if (e[3] !== 'mite') smoke(x, y, 5, 2.4, foe.map(v => v * .35)); }
      else if (k === 'hatch' || k === 'mend') fxs.push({ k, x, y, t: 0, T: .8 });
      else if (k === 'tele') fxs.push({ k, x, y, a: e[3], t: 0, T: .75 });
      else if (k === 'hurt') { hurt = Math.min(1, hurt + .15 + x * .035); jolt = Math.min(1, Math.max(jolt, .42 + x * .022)); if (x > 4) ab = 1; part(run.p.x, run.p.y, [1, .8, .4], 8, 24, .26, 0); }
      else if (k === 'block') { fxs.push({ k: 'pulse', x, y, r: 6, t: 0, T: .3 }); part(x, y, CY, 14, 22, .26, 0); jolt = Math.max(jolt, .3); }
      else if (k === 'beat') { beatR = Math.max(0, Math.hypot(run.p.x - run.C, run.p.y - run.C) - 45); shake = Math.min(1.2, shake + .45); }
      else if (k === 'win') { shake = 1.4; ab = 2; }
      else if (k === 'fire' && x === 'cannon') fireK = 1;
      else if (k === 'pop') pops.push({ x, y: y - 1.5, v: e[3], t: 0, k: e[4] });
    },
    draw(run, dt, o) {
      cur = run; const p = run.p, N = run.N, t = run.t; if (dt > .021 && dt < .049 && ssMax > 1) { if (++slowT > 90) { ssMax = 1; slowT = 0; resize(); } } else if (slowT > 0) slowT -= .5; /* too slow for this GPU: stop supersampling */ if (!rt.main) resize();
      const base = Math.max(Math.min(W, Hh) / (W < Hh ? 70 : 80), Math.max(W, Hh) / (W < Hh ? 165 : 190)), wide = 1 - .18 * clamp((run.open - 16) / 16, 0, 1) - (run.phase === 'collapse' ? .35 : 0); scale += (base * (o.zoom || 1) * wide - scale) * Math.min(1, dt * 2.2); if (Math.abs(scale - base) > base * 2) scale = base;
      const k = Math.min(1, dt * 6); cam.x += (p.x + Math.cos(p.aim) * (o.menu ? 0 : 3.5) - cam.x) * k; cam.y += (p.y + Math.sin(p.aim) * (o.menu ? 0 : 3.5) - cam.y) * k;
      shake *= Math.pow(.012, dt); hurt *= Math.pow(.08, dt); ab *= Math.pow(.02, dt); fireK *= Math.pow(.0005, dt); beatR += dt * 90; spin += dt; jolt = Math.max(0, jolt - dt * 1.8); joltT += dt; const sk = o.calm ? 0 : shake * shake * 1.6, jk = jolt * jolt * 1.5; // a hit always shakes the screen a little, even with reduced motion on
      const cx = cam.x + (o.ox || 0) / scale * dpr + (Math.random() - .5) * sk * 2 + Math.sin(joltT * 95) * jk, cy = cam.y + (o.oy || 0) / scale * dpr + (Math.random() - .5) * sk * 2 + Math.sin(joltT * 78 + 1) * jk;
      // terrain window upload
      const ww = Math.min(TW, Math.ceil(W / scale) + 4), wh = Math.min(TW, Math.ceil(Hh / scale) + 4), ox = Math.floor(cx - ww / 2), oy = Math.floor(cy - wh / 2), { T, H, HM, F } = run; let q = 0; const fd = Math.pow(.004, dt);
      for (let j = 0; j < wh; j++) { const gy = oy + j; if (gy < 0 || gy >= N) { px.fill(0, q, q + ww * 4); q += ww * 4; continue; } for (let i = 0; i < ww; i++, q += 4) { const gx = ox + i; if (gx < 0 || gx >= N) { px[q] = 0; continue; } const c = gy * N + gx, m = T[c]; px[q] = m; if (m) { px[q + 1] = H[c] / HM[c] * 255; const f = F[c]; px[q + 2] = f; if (f) F[c] = f * fd; } } }
      gl.bindTexture(gl.TEXTURE_2D, tt); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ww, wh, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const B = run.beat, warn = o.menu ? 0 : B.surge > 0 ? 1 : B.t < 3 ? (.5 + .5 * Math.sin(B.t * 14)) * (1 - B.t / 3.4) : 0;
      gl.disable(gl.BLEND); gl.bindVertexArray(vao0); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.main.f); gl.viewport(0, 0, rt.main.w, rt.main.h); gl.useProgram(terr.p); const u = terr.u;
      refit(run); lamp(run); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, st); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RED, gl.FLOAT, shade); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, mt); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tt);
      nl = 0; L4.fill(0); L3.fill(0); for (let i = fxs.length - 1; i >= 0 && nl < 5; i--) { const f = fxs[i], v = 1 - f.t / f.T; if (f.k === 'boom' && f.r > 2.5) light(f.x, f.y, f.r * 3.2, f.src === 'gas' ? [.7, 1, .3] : [1, .8, .5], 2.6 * v); else if (f.k === 'pulse') light(f.x, f.y, f.r * 3, CREAM, 2.2 * v); else if (f.k === 'rail') light(f.x + Math.cos(f.a) * f.s * .5, f.y + Math.sin(f.a) * f.s * .5, f.s * .7, edge, 1.6 * v); }
      if (Math.hypot(run.heart.x - p.x, run.heart.y - p.y) < 90 && run.phase === 'dig') light(run.heart.x, run.heart.y, 40, RED, 1.1); for (const q of run.pools) if (nl < 8) light(q.x, q.y, 9, [1, .5, .15], .9 * Math.min(1, q.t)); 
      gl.uniform1i(u.uT, 0); gl.uniform1i(u.uM, 3); gl.uniform1i(u.uSh, 4); gl.uniform4fv(u['uL[0]'], L4); gl.uniform3fv(u['uLc[0]'], L3); gl.uniform2f(u.uCam, cx, cy); gl.uniform2f(u.uRes, W, Hh); gl.uniform2f(u.uHeart, run.heart.x, run.heart.y); gl.uniform2f(u.uP, p.x, p.y); gl.uniform2i(u.uOrg, ox, oy); gl.uniform2i(u.uWin, ww, wh); gl.uniform1f(u.uS, scale); gl.uniform1f(u.uTime, t % 1000); gl.uniform1f(u.uBeat, beatR); gl.uniform1f(u.uWarn, warn); gl.uniform1f(u.uR, run.R); gl.uniform3fv(u.uRock, rock); gl.uniform3fv(u.uEdge, edge); gl.uniform3fv(u.uFoe, foe); gl.drawArrays(gl.TRIANGLES, 0, 3);
      ns = 0; shapes(run, dt, o);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(spr.p); gl.uniform2f(spr.u.uCam, cx, cy); gl.uniform2f(spr.u.uRes, W, Hh); gl.uniform1f(spr.u.uS, scale); gl.uniform1f(spr.u.uTime, t % 100); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, at); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(spr.u.uAt, 5); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, ns * FL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ns);
      gl.disable(gl.BLEND); gl.bindVertexArray(vao0);
      const pass = (pr, dst, src, f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : Hh); gl.useProgram(pr.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(pr.u.uA, 0); f(pr.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      pass(down, rt.a, rt.main, u => { gl.uniform2f(u.uPx, 1.5 / W, 1.5 / Hh); gl.uniform1f(u.uTh, .62); });
      pass(blur, rt.a2, rt.a, u => gl.uniform2f(u.uD, 1 / rt.a.w, 0)); pass(blur, rt.a, rt.a2, u => gl.uniform2f(u.uD, 0, 1 / rt.a.h));
      pass(down, rt.b, rt.a, u => { gl.uniform2f(u.uPx, 1.5 / rt.a.w, 1.5 / rt.a.h); gl.uniform1f(u.uTh, -.55); });
      for (let i = 0; i < 2; i++) { pass(blur, rt.b2, rt.b, u => gl.uniform2f(u.uD, 1 / rt.b.w, 0)); pass(blur, rt.b, rt.b2, u => gl.uniform2f(u.uD, 0, 1 / rt.b.h)); }
      dim += ((o.dim || 1) - dim) * Math.min(1, dt * 10); const low = o.menu ? 0 : clamp(1 - p.hp / p.max / .35, 0, 1) * (.28 + .12 * Math.sin(t * 6));
      pass(comp, null, rt.main, u => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.a.t); gl.uniform1i(u.uB, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rt.b.t); gl.uniform1i(u.uC, 2); gl.uniform1f(u.uHurt, Math.max(hurt * .8, low)); gl.uniform1f(u.uDim, dim); gl.uniform1f(u.uAb, o.calm ? 0 : ab); });
      gl.activeTexture(gl.TEXTURE0); overlay(run, dt, o, cx, cy);
    },
  };
  // half sizes in cells (every sprite sheet square is 16 cells wide)
  const SPS = { mite: 8, borer: 8, spitter: 8, mender: 8, brute: 8 }, spriteAt = (x, y, h, rot, c, a, id, fl = 0) => S(x, y, h, h, rot, c, a, 11, id + Math.max(0, Math.min(.9, fl)));
  function shapes(run, dt, o) {
    const p = run.p, t = run.t;
    for (const q of run.pools) { const a = Math.min(1, q.t); S(q.x, q.y, 3.4, 3.4, 0, q.mine ? [1, .75, .3] : [1, .35, .05], .5 * a * (.8 + .2 * Math.sin(t * 20 + q.x)), 0); }
    for (const q of run.pois) if (q.on && q.kind === 'relic') { S(q.x, q.y, 5, 5, 0, [1, 1, 1], .35 + .15 * Math.sin(t * 3), 0); S(q.x, q.y, 1.1, 1.1, t, CREAM, 1.2, 4); S(q.x, q.y, 1.9, 1.9, -t * .7, CREAM, .9, 5, .14); }
    // antibodies
    for (const e of run.foes) {
      const born = e.born > 0 ? 1 - e.born / .8 : 1, c = e.flash > .3 ? [1.6, 1.6, 1.6] : foe, a = Math.atan2(p.y - e.y, p.x - e.x), r = e.r * (.3 + .7 * born);
      if (e.k === 'heart') { heartArt(run, e, t); continue; }
      const g = SPS[e.k] * (.3 + .7 * born), fl = Math.min(.9, e.flash * .8), d = e.k === 'borer' && (e.hit > 0 || e.a2) ? e.a : e.k === 'mender' ? t * 1.4 : e.k === 'brute' ? a : e.dir ?? a, wob = e.k === 'mite' ? Math.sin(t * 26 + e.a * 9) * .16 : 0;
      S(e.x + .5, e.y + .8, r * 1.15, r * 1.15, 0, [0, 0, 0], .4 * born, 10); S(e.x, e.y, r * 2.6, r * 2.6, 0, foe, .26 * born, 0);
      if (e.k === 'borer' && e.hit > 0) line(e.x, e.y, e.x + Math.cos(e.a) * 34, e.y + Math.sin(e.a) * 34, .5, foe, .5 + .4 * Math.sin(t * 40));
      spriteAt(e.x, e.y, g, d + wob, foe, 1, SP[e.k], fl); if (e.k === 'spitter' && e.t < .5) S(e.x, e.y, r * 1.4, r * 1.4, 0, CREAM, .8, 0); if (e.k === 'mender') S(e.x, e.y, 6, 6, 0, foe, .25, 2, .03);
      if (e.hp < e.max && e.k !== 'mite') { S(e.x, e.y - r - 1.2, r, .16, 0, foe, .25, 4); S(e.x - r * (1 - e.hp / e.max), e.y - r - 1.2, r * Math.max(0, e.hp / e.max), .16, 0, CREAM, 1, 4); }
    }
    // weapons fire
    for (const s of run.shots) { const a = Math.atan2(s.vy, s.vx); if (s.kind === 3) { spriteAt(s.x, s.y, 8, a, edge, 1, SP.missile); if (Math.random() < .25) smoke(s.x, s.y, 1, .7, [.22, .19, .18], .4); S(s.x - Math.cos(a) * 1.7, s.y - Math.sin(a) * 1.7, 1.6, .5, a, edge, .9, 3); } else S(s.x, s.y, s.kind === 1 ? 1.8 : 1.25, s.kind === 1 ? .42 : .26, a, CREAM, 1.15, 3); }
    for (const b of run.bombs) { const u = b.t / b.T, x = b.sx + (b.x - b.sx) * u, y = b.sy + (b.y - b.sy) * u, z = 1 + Math.sin(u * Math.PI) * .8; S(x + .4, y + z * 1.6 - 1, 1.1, 1.1, 0, [0, 0, 0], .4, 10); spriteAt(x, y, 8 * z, t * 9, edge, 1, SP.bomb); S(b.x, b.y, b.r, b.r, 0, CREAM, .3, 2, .02); S(b.x, b.y, b.r * u, b.r * u, 0, CREAM, .35, 2, .03); }
    for (const w of run.w) {
      if (w.id === 'saw' && w.n) { S(p.x, p.y, w.r, w.r, 0, CREAM, .1, 2, .01); for (let i = 0; i < w.n; i++) { const a = w.a + i * TAU / w.n, x = p.x + Math.cos(a) * w.r, y = p.y + Math.sin(a) * w.r; S(x, y, w.s * 1.15, w.s * 1.15, -t * 14, CREAM, 1.1, 9, 8); S(p.x, p.y, w.r / .93, w.r / .93, a - .3, CREAM, .3, 6, .28); } }
      if (w.id === 'beam' && w.len) w.len.forEach((s, i) => { const a = w.a + i * Math.PI, x = p.x + Math.cos(a) * s, y = p.y + Math.sin(a) * s; line(p.x, p.y, x, y, 1.25 + .15 * Math.sin(t * 50), edge, .7); line(p.x, p.y, x, y, .55, CREAM, 1.3); S(x, y, 4, 4, 0, CREAM, .7, 0); });
    }
    for (const q of run.orbs) { S(q.x, q.y, 2.2, 2.2, 0, foe, .55, 0); S(q.x, q.y, .72, .72, 0, [1.2, 1.2, 1.2], 1, 1); S(q.x, q.y, 1, 1, 0, foe, 1.2, 2, .16); }
    // lasting effects
    for (let n = fxs.length - 1; n >= 0; n--) {
      const f = fxs[n]; f.t += dt; const u = f.t / f.T, v = 1 - u; if (u >= 1) { fxs[n] = fxs[fxs.length - 1]; fxs.pop(); continue; }
      if (f.k === 'boom') { const c = f.src === 'gas' ? [.7, 1, .3] : f.src === 'swarm' ? edge : CREAM; S(f.x, f.y, f.r * (.55 + .5 * u), f.r * (.55 + .5 * u), 0, c, (f.r > 4 ? 1 : .6) * v, 2, .05 + .1 * v); S(f.x, f.y, f.r * 1.3, f.r * 1.3, 0, c, .5 * v * v, 0); if (f.src === 'bomb') for (let i = 0; i < 6; i++) { const a = f.x * 9 + i * TAU / 6, a2 = a + .5 * Math.sin(f.y + i), m = f.r * .5; line(f.x, f.y, f.x + Math.cos(a) * m, f.y + Math.sin(a) * m, .3, c, v); line(f.x + Math.cos(a) * m, f.y + Math.sin(a) * m, f.x + Math.cos(a2) * f.r, f.y + Math.sin(a2) * f.r, .24, c, v); } }
      else if (f.k === 'bolt') { const j = .5 * v; for (const s of f.seg) { for (let i = 2; i < s.length; i += 2) line(s[i - 2] + (Math.random() - .5) * j, s[i - 1] + (Math.random() - .5) * j, s[i], s[i + 1], .55 * v + .2, CREAM, 1.3 * v); if (f.evo) for (let i = 8; i < s.length; i += 8) S(s[i], s[i + 1], .9, .9, 0, CREAM, 1.2 * v, 5, .25); } }
      else if (f.k === 'arc') S(f.x, f.y, .8, .8, 0, CREAM, 1.2 * v, 4);
      else if (f.k === 'rail') { const x = f.x + Math.cos(f.a) * f.s, y = f.y + Math.sin(f.a) * f.s; line(f.x, f.y, x, y, 2.6 * v, edge, .8 * v); line(f.x, f.y, x, y, .9 * v + .1, CREAM, 1.6 * v); for (let q = 3; q < f.s; q += 5) S(f.x + Math.cos(f.a) * q, f.y + Math.sin(f.a) * q, 1 + 1.6 * u, .5 + 1.2 * u, f.a, CREAM, .5 * v, 2, .07); }
      else if (f.k === 'pulse') { const r = f.r * (1 - v * v * v) * 1.1; S(f.x, f.y, r, r, 0, CREAM, 1.4 * v, 2, .05); S(f.x, f.y, r * .8, r * .8, 0, edge, .8 * v, 2, .12); S(f.x, f.y, f.r * 1.4, f.r * 1.4, 0, CREAM, .7 * v * v, 0); }
      else if (f.k === 'hatch') { S(f.x, f.y, 4 * u + 1, 4 * u + 1, 0, foe, .7 * v, 2, .08); }
      else if (f.k === 'mend') S(f.x, f.y, 6 * u, 6 * u, 0, foe, .8 * v, 2, .06);
    }
    // debris flies out, then comes home
    for (let n = parts.length - 1; n >= 0; n--) {
      const q = parts[n]; q.t += dt; if (q.sm != null) { const v = 1 - q.t / q.T; if (v <= 0) { parts[n] = parts[parts.length - 1]; parts.pop(); continue; } const m = Math.pow(.08, dt); q.vx *= m; q.vy *= m; q.x += q.vx * dt; q.y += q.vy * dt; S(q.x, q.y, q.s * (1.6 - v * .6), q.s * (1.6 - v * .6), 0, q.c, v, 12, q.sm); continue; } let dead = q.t > 2.6; if (q.h && q.t > q.d) { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1, f = 60 + (q.t - q.d) * 260; q.vx += dx / d * f * dt; q.vy += dy / d * f * dt; const m = Math.pow(.12, dt); q.vx *= m; q.vy *= m; if (d < 2.6) dead = true; } else { const m = Math.pow(.03, dt); q.vx *= m; q.vy *= m; if (!q.h && q.t > .5) dead = true; }
      if (dead) { parts[n] = parts[parts.length - 1]; parts.pop(); continue; } const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt; if (q.t < q.d && run.T[(ny | 0) * run.N + (nx | 0)] && !run.T[(q.y | 0) * run.N + (q.x | 0)]) { q.vx *= -.5; q.vy *= -.5; } else { q.x = nx; q.y = ny; } S(q.x, q.y, q.s, q.s, 0, q.c, 1.05, 4);
    }
    if (run.phase === 'dead') { ghost += dt; const v = clamp(1 - ghost, 0, 1); S(p.x, p.y, 3 + ghost * 30, 3 + ghost * 30, 0, CREAM, v, 2, .05); return; }
    if (run.phase === 'collapse') { const r = run.collapse * 85; S(run.hx, run.hy, r, r, 0, CREAM, .9, 2, Math.min(.5, .7 / r)); S(run.hx, run.hy, 40, 40, 0, edge, .8, 0); }
    // the ship: hull and guns are one sprite, rebuilt by refit() on every upgrade
    const inv = p.inv > 0 && Math.sin(t * 50) > 0, mv = Math.min(1, Math.hypot(p.x - lx, p.y - ly) / Math.max(dt, .001) / 9), ca = Math.cos(p.aim), sa = Math.sin(p.aim), B = SHIP[run.core], tail = (B.l + 3 + Math.min(3, run.m.thrusters || 0)) / 4; if (dt > 0) { thrust += (mv - thrust) * Math.min(1, dt * 9); lx = p.x; ly = p.y; }
    S(p.x, p.y, 9, 9, 0, edge, .07, 0); S(p.x + .7, p.y + 1.1, 3.6, 3, p.aim, [0, 0, 0], .45, 10);
    for (const s of [-.8, .8]) { const L = .7 + thrust * 1.7 + Math.random() * .5 + (run.over > 0 ? 1.4 : 0), x = p.x - ca * (tail + L) - sa * s, y = p.y - sa * (tail + L) + ca * s; S(x, y, L, .5, p.aim + Math.PI, edge, 1, 8); S(x + ca * L * .5, y + sa * L * .5, L * .5, .25, p.aim + Math.PI, CREAM, 1.2, 8); if (thrust > .5 && Math.random() < .12) smoke(x, y, 1, .7, [.2, .17, .16], .5); }
    spriteAt(p.x, p.y, 8, p.aim, edge, 1, Math.floor(spin * 16) % 3, inv ? .7 : 0); if (fireK > .1) S(p.x + ca * 3.4, p.y + sa * 3.4, 3 * fireK, 3 * fireK, 0, CREAM, .5 * fireK, 0);
    if (o.menu) return;
    // shop boosts in use: one arc per shield charge, a hot glow during Overdrive
    if (run.over > 0) S(p.x, p.y, 8, 8, 0, [1, .45, .12], .32 * Math.min(1, run.over) * (.8 + .2 * Math.sin(t * 18)), 0);
    for (let i = 0, n = Math.min(6, run.shield); i < n; i++) S(p.x, p.y, 5.2, 5.2, t * .9 + i * TAU / n, CY, .95, 6, Math.PI / n * .8);
    S(p.x + ca * 7, p.y + sa * 7, .75, .75, p.aim, CREAM, .9, 8);
    const pc = 1 - run.pulse / run.pulseCd(); S(p.x, p.y, 6, 6, -Math.PI / 2, edge, pc >= 1 ? .26 + .1 * Math.sin(t * 5) : .12, 6, Math.PI); if (pc < 1) S(p.x, p.y, 6, 6, -Math.PI / 2, edge, .7, 6, Math.PI * pc * .999);
  }
  function heartArt(run, e, t) {
    const B = run.beat, k = B.surge > 0 ? B.surge / BAL.surgeTime : 0, pul = 1 + .16 * k + .03 * Math.sin(t * 3), r = e.r * pul, c = e.flash > .4 ? [1.5, 1.3, 1.3] : RED;
    S(e.x, e.y, r * 3.2, r * 3.2, 0, RED, .30 + .3 * k, 0); S(e.x + 1, e.y + 1.6, r, r, 0, [0, 0, 0], .5, 10); spriteAt(e.x, e.y, 8 * pul * e.r / 7, 0, edge, 1, SP.heart, e.flash > .4 ? .4 : 0);
    if (run.bossOn) { S(e.x, e.y, r * 1.75, r * 1.75, 0, RED, .15, 6, Math.PI); S(e.x, e.y, r * 1.75, r * 1.75, -Math.PI / 2, CREAM, 1, 6, Math.PI * Math.max(0, e.hp / e.max)); }
  }
  function overlay(run, dt, o, cx, cy) {
    g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, W, Hh); if (o.menu) { pops.length = 0; return; } const p = run.p;
    const sx = x => (x - cx) * scale + W / 2, sy = y => (y - cy) * scale + Hh / 2; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    while (pops.length > 26) pops.shift();
    for (let n = pops.length - 1; n >= 0; n--) { const q = pops[n]; q.t += dt; if (q.t > 1) { pops.splice(n, 1); continue; } const big = clamp(Math.log10(q.v + 1) / 5, .2, 1); g2.globalAlpha = Math.min(1, (1 - q.t) * 2) * .92; g2.font = `600 ${Math.round((10 + 9 * big) * dpr)}px ${FONT}`; g2.fillStyle = '#fff'; g2.shadowColor = '#000'; g2.shadowBlur = 4 * dpr; g2.fillText('+$' + money(q.v), sx(q.x), sy(q.y - q.t * 3)); }
    g2.shadowBlur = 0; g2.globalAlpha = 1;
    // bearings: heart always, ore and relics within sonar range
    const range = 95 + 45 * (o.sonar || 0), m = 30 * dpr, mark = (x, y, col, kind, always) => { const d = Math.hypot(x - p.x, y - p.y); if (!always && d > range) return; const X = sx(x), Y = sy(y), tp = 92 * dpr, bt = 40 * dpr; if (X > m && X < W - m && Y > tp && Y < Hh - bt) return; const a = Math.atan2(y - p.y, x - p.x), k = Math.min((W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), ((a < 0 ? Hh / 2 - tp : Hh / 2 - bt)) / Math.abs(Math.sin(a) || 1e-6)), ex = W / 2 + Math.cos(a) * k, ey = Math.max(Hh / 2 + Math.sin(a) * k, Math.abs(W / 2 + Math.cos(a) * k - W / 2) < 200 * dpr ? 150 * dpr : 0), r = 6.5 * dpr;
      g2.globalAlpha = always ? 1 : .55 + .45 * (1 - d / range); g2.fillStyle = g2.strokeStyle = col; g2.lineWidth = 2 * dpr; g2.save(); g2.translate(ex, ey); g2.beginPath();
      if (kind === 'relic') { g2.rotate(Math.PI / 4); g2.strokeRect(-r * .8, -r * .8, r * 1.6, r * 1.6); g2.fillRect(-r * .3, -r * .3, r * .6, r * .6); } else if (kind === 'lumen') g2.fillRect(-r * .55, -r * .55, r * 1.1, r * 1.1); else if (kind === 'nest') { g2.arc(0, 0, r * .75, 0, TAU); g2.stroke(); } else { const b = 1 + .25 * Math.max(0, 1 - run.beat.ago * 2); g2.scale(b, b); g2.arc(0, 0, r, 0, TAU); g2.fill(); }
      g2.restore(); g2.save(); g2.translate(ex + Math.cos(a) * 13 * dpr, ey + Math.sin(a) * 13 * dpr); g2.rotate(a); g2.beginPath(); g2.moveTo(5 * dpr, 0); g2.lineTo(-2 * dpr, 4 * dpr); g2.lineTo(-2 * dpr, -4 * dpr); g2.fill(); g2.restore();
      g2.font = `600 ${10 * dpr}px ${FONT}`; g2.fillText(Math.round(d) + 'm', ex - Math.cos(a) * 20 * dpr, ey - Math.sin(a) * 15 * dpr); g2.globalAlpha = 1; };
    if (run.phase === 'dig') { for (const q of run.pois) if (q.on) mark(q.x, q.y, q.kind === 'relic' ? '#fff5dc' : q.kind === 'lumen' ? '#bffcff' : run.P.foe, q.kind); mark(run.heart.x, run.heart.y, '#ff4452', 'heart', true); }
    if (o.stick) { g2.globalAlpha = .5; g2.strokeStyle = '#fff5dc'; g2.lineWidth = 1.5 * dpr; g2.beginPath(); g2.arc(o.stick.x0 * dpr, o.stick.y0 * dpr, 46 * dpr, 0, TAU); g2.stroke(); g2.fillStyle = '#fff5dc'; g2.beginPath(); g2.arc(o.stick.x * dpr, o.stick.y * dpr, 15 * dpr, 0, TAU); g2.fill(); g2.globalAlpha = 1; }
  }
  return R;
}
