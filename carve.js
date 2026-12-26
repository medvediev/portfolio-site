/* ---------- Scroll carving ----------
   Turns the Process section into a full-screen pinned scene: scrolling takes a
   wood block through the four steps until it is a finished bird, with one caption on
   screen at a time. Drawn with one WebGL shader, no libraries. Without WebGL,
   or with "reduce motion" on, the plain heading, cards and quote stay. */
(function carve() {
  const root = document.querySelector("[data-carve]");
  if (!root) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const stage = root.querySelector(".carve__stage");
  const view = root.querySelector(".carve__view");
  const head = root.querySelector(".section-head");
  const steps = [...root.querySelectorAll(".steps > li")];
  const quote = root.querySelector(".quote");
  const glc = document.createElement("canvas");
  const back = document.createElement("canvas");
  const front = document.createElement("canvas");
  const opts = { alpha: true, antialias: false, depth: false, premultipliedAlpha: true };
  let gl = glc.getContext("webgl", opts);
  if (!gl || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision) return;
  back.className = glc.className = front.className = "carve__canvas";
  view.append(back, glc, front);
  root.classList.add("is-live");

  /* ---------- Small maths ---------- */
  const V = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lin = (a, b, x) => clamp((x - a) / (b - a));
  // Matrices are lists of three rows.
  const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const mv = (A, v) => A.map((r) => dot(r, v));
  const tr = (A) => [0, 1, 2].map((i) => A.map((r) => r[i]));
  const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
  const ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
  const rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  const cols = (A) => new Float32Array([...tr(A).flat()]);

  /* ---------- The wood ----------
     x runs along the grain, tail to head. The first four cuts are the sides
     of the block we start from, the rest saw the outline. The last two are mirrored front and back. */
  const X0 = -2.02, X1 = 1.3, PITH = -1.05, LOG_R = 2.42;
  const unit = (x, y, z, d) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d]; };
  const CUTS = [
    [0, -1, 0, 0.8], [0, 0, 1, 0.74], [0, 0, -1, 0.74], [0, 1, 0, 1.08],
    unit(-0.231, 0.973, 0, 0.94), unit(-0.42, -0.907, 0, 0.8),
    unit(0.643, 0.766, 0, 1.41), unit(0.8, -0.6, 0, 0.93),
    unit(-0.55, 0, 0.835, 1.32), unit(0.6, 0, 0.8, 0.98),
  ];
  const SIDES = 4, FACE = 0.74, N1 = 8, N2 = 13;

  const cutDist = (p, i) => {
    const c = CUTS[i];
    return c[0] * p[0] + c[1] * p[1] + c[2] * (i > 7 ? Math.abs(p[2]) : p[2]) - c[3];
  };
  const solid = (p, n) => {
    let d = Math.max(Math.hypot(p[1] - PITH, p[2]) - LOG_R, p[0] - X1, X0 - p[0]);
    for (let i = 0; i < n; i++) d = Math.max(d, cutDist(p, i));
    return d;
  };
  // Same bird as in the shader, used to rest the gouge on the surface.
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const ell = (p, r) => { const a = Math.hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]); const b = Math.hypot(p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2); return (a * (a - 1)) / Math.max(b, 1e-4); };
  const bird = (p) => {
    let d = ell(p, [0.96, 0.68, 0.61]);
    d = smin(d, Math.hypot(p[0] - 0.7, p[1] - 0.5, p[2]) - 0.46, 0.42);
    const t = clamp((-0.55 - p[0]) / 1.33), cy = mix(0.1, 0.27, t);
    const w = mix(0.3, 0.2, t), q = [Math.abs(p[0] + 1.215) - 0.6, Math.abs(p[1] - cy) - mix(0.14, 0.035, t), Math.abs(p[2]) - w];
    const tail = Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.05;
    return smin(d, tail, 0.42);
  };

  // The bird's outline as drawn on the block, by angle around O, with its length so far.
  const O = [-0.2, 0.12], outline = [];
  for (let i = 0; i <= 240; i++) {
    const a = Math.PI / 2 - (i / 240) * Math.PI * 2;
    let r = 2.2;
    while (r > 0.05 && bird([O[0] + Math.cos(a) * r, O[1] + Math.sin(a) * r, 0]) > 0) r -= 0.01;
    const x = O[0] + Math.cos(a) * r, y = O[1] + Math.sin(a) * r, b = outline[i - 1];
    outline.push({ x, y, turn: i / 240, len: b ? b.len + Math.hypot(x - b.x, y - b.y) : 0 });
  }
  const penAt = (t) => {
    const len = t * outline[240].len, i = Math.max(1, outline.findIndex((o) => o.len >= len));
    const a = outline[i - 1], b = outline[i], k = clamp((len - a.len) / (b.len - a.len || 1));
    return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), turn: mix(a.turn, b.turn, k) };
  };

  const cutInfo = CUTS.map((c, i) => {
    if (i < SIDES) return null;
    const n = [c[0], c[1], c[2]];
    let a = i > 7 ? norm([-n[2], 0, n[0]]) : norm([n[1], -n[0], 0]);
    if (i === 5 || i === 7) a = mul(a, -1);
    let lo = 9, hi = -9, m = [0, 0, 0], k = 0;
    for (let x = X0; x <= X1; x += 0.07) for (let y = -3.3; y <= 1.3; y += 0.09) for (let z = i > 7 ? 0 : -2.3; z <= 2.3; z += 0.12) {
      const p = [x, y, z];
      if (solid(p, i) > 0) continue;
      const d = cutDist(p, i);
      if (d > 0) { m = add(m, p); k++; }
      if (Math.abs(d) < 0.08) { lo = Math.min(lo, dot(p, a)); hi = Math.max(hi, dot(p, a)); }
    }
    return { n, a, lo: lo - 0.05, hi: hi + 0.05, mid: mul(m, 1 / Math.max(k, 1)) };
  });

  /* ---------- Shader ---------- */
  const FRAG = `
precision highp float;
uniform vec2 uMid; uniform float uSize, uZoom, uPx;
uniform vec3 uRo; uniform mat3 uCam;
uniform vec4 uCuts[10]; uniform float uCount, uActive;
uniform vec4 uKerf; uniform mat3 uOR; uniform vec3 uOC, uOT;
uniform vec4 uPass;
uniform float uMark, uOil, uDress, uDraw;
uniform vec3 uUp, uKey;
uniform float uTool; uniform mat3 uTR; uniform vec3 uTP;
const float X0=${X0.toFixed(2)}, X1=${X1.toFixed(2)}, PITH=${PITH.toFixed(2)}, LOGR=${LOG_R.toFixed(2)}, PI=3.14159265;

float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,s=b-a;return length(q-s*clamp(dot(q,s)/dot(s,s),0.,1.))-r;}
float h1(float n){return fract(sin(n)*43758.5453);}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0,1);
  return mix(mix(mix(h3(i).x,h3(i+e.yxx).x,f.x),mix(h3(i+e.xyx).x,h3(i+e.yyx).x,f.x),f.y),
             mix(mix(h3(i+e.xxy).x,h3(i+e.yxy).x,f.x),mix(h3(i+e.xyy).x,h3(i+e.yyy).x,f.x),f.y),f.z);}

float cutD(vec3 p,int i){vec4 c=uCuts[i];return 0.;}
float solid(vec3 p,float n){
  float d=max(length(vec2(p.y-PITH,p.z))-LOGR,max(p.x-X1,X0-p.x));
  for(int i=0;i<10;i++){ if(float(i)>=n) break;
    vec4 c=uCuts[i]; vec3 q=p; if(i>7) q.z=abs(q.z);
    d=max(d,dot(c.xyz,q)-c.w); }
  return d; }

float bird(vec3 p){
  float d=ell(p,vec3(.96,.68,.61));
  d=smin(d,length(p-vec3(.7,.5,0.))-.46,.42);
  float t=clamp((-.55-p.x)/1.33,0.,1.);
  float tail=box(vec3(p.x+1.215,p.y-mix(.1,.27,t),p.z),vec3(.6,mix(.14,.035,t),mix(.3,.2,t)))-.05;
  return smin(d,tail,.42); }
// Folded wing, a shallow raised leaf shape on each side.
float wing(vec3 p){
  vec2 q=p.xy-vec2(-.28,.1); q=mat2(.985,.17,-.17,.985)*q;
  float w=mix(.36,.05,smoothstep(.45,-1.05,q.x))*sqrt(max(0.,1.-pow(abs((q.x+.22)/.82),3.)));
  float e=(w-abs(q.y+.02))*smoothstep(.12,.3,abs(p.z)+.12*step(q.x,-.5));
  return .045*smoothstep(-.012,.05,e)*smoothstep(0.,.04,w)-.02*smoothstep(.05,.0,abs(e+.012))*smoothstep(.0,.08,w); }
// Scoops left by the gouge.
float scoops(vec3 p){
  vec3 s=p*vec3(3.2,5.2,5.2),i=floor(s),f=fract(s); float m=1.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z)); vec3 r=g+.2+.6*h3(i+g+41.)-f; m=min(m,dot(r,r)); }
  return 1.-m; }

float ang(vec3 p){return abs(atan(p.z,p.y-.05));}
float lane(vec3 p,float n){float u=fract(ang(p)/PI*n)*2.-1.;return 1.-u*u;}
// Wood the current pass has not reached yet: lanes run head to tail, top to bottom.
float left_(vec3 p,float n){
  float f=ang(p)/PI*n, r=length(vec2(p.z,p.y-.05))*PI/n;
  float a=(uPass.y+1.-f)*r, b=(uPass.y-f)*r;
  return min(a,max(b,p.x-uPass.z)); }

// x distance, y material: 1 wood, 2 steel, 3 handle, 4 brass, 5 glass, 6 base
float wood(vec3 p,bool fine){
  if(uPass.x<.5) {
    float d=solid(p,uCount);
    if(uActive>-.5){
      vec3 q=p; if(uActive>7.5) q.z=abs(q.z);
      vec4 c=uCuts[0]; for(int i=0;i<10;i++) if(float(i)==uActive) c=uCuts[i];
      float s=dot(c.xyz,q)-c.w;
      float kerf=max(abs(s)-.014,dot(uKerf.xyz,q)-uKerf.w);
      float keep=max(d,max(s,-kerf));
      vec3 o=uOR*(q-uOC-uOT)+uOC;
      float so=dot(c.xyz,o)-c.w;
      float ko=max(abs(so)-.014,dot(uKerf.xyz,o)-uKerf.w);
      float off=max(solid(o,uCount),max(-so,-ko));
      d=min(keep,off);
    }
    return d; }
  float b=bird(p);
  if(uPass.x<1.5){
    float b1=b-.1+.04*lane(p,${N1}.);
    return min(max(b1,solid(p,10.)),max(solid(p,10.),left_(p,${N1}.))); }
  float b2=b-wing(p);
  if(fine) b2+=uMark*scoops(p);
  if(uPass.x<2.5){
    float b1=max(b-.1+.04*lane(p,${N1}.),solid(p,10.));
    return min(max(b2,b1-.02),max(b1,left_(p,${N2}.))); }
  return b2; }

vec2 tool(vec3 p){
  vec3 q=uTR*(p-uTP);
  if(uTool<1.5){ // pencil: point at the origin, shaft along y
    float r=length(q.xz), tip=max(r-.006-q.y*.17,max(-q.y,q.y-.36))*.9;
    float body=max(max(abs(q.x)*.866+abs(q.z)*.5,abs(q.z))-.062,max(.33-q.y,q.y-2.3));
    return body<tip?vec2(body,3.):vec2(tip,q.y<.12?5.:1.); }
  if(uTool<2.5){ // saw: teeth at y=0, blade along x
    float teeth=.045*abs(fract(q.x*5.)-.5)*2.;
    float bl=max(max(abs(q.z)-.012,teeth-q.y),max(q.y-mix(.62,.34,clamp((q.x+1.8)/4.2,0.,1.)),abs(q.x-.3)-2.1))*.8;
    float hn=abs(length((q.xy-vec2(2.72,.24))*vec2(1.,.85))-.3)-.1; hn=max(hn,abs(q.z)-.09)*.85;
    return bl<hn?vec2(bl,2.):vec2(hn,3.); }
  // gouge: cutting edge at the origin, shaft along y
  float r=length(q.xz);
  float sh=max(abs(r-.085)-.016,max(-q.y,q.y-.95)); sh=max(sh,q.z-.035+max(0.,.12-q.y)*.2);
  sh=min(sh,cap(q,vec3(0.,.9,0.),vec3(0.,1.35,0.),.06));
  float hr=.15+.045*sin(clamp((q.y-1.3)/1.35,0.,1.)*PI);
  float hn=max(r-hr,max(1.3-q.y,q.y-2.6))*.9-.02;
  return sh<hn?vec2(sh*.9,2.):vec2(hn,3.); }

vec2 dress(vec3 p){ // beak, eyes, legs and base
  vec2 r=vec2(1e3,0.);
  float k=uDress; vec3 q=vec3(p.xy,abs(p.z));
  float bt=clamp((p.x-1.08)/.42,0.,1.);
  vec3 bk=p-vec3(1.08,.47-.05*bt,0.);
  float beak=max(length(bk.yz*vec2(1.1,1.))-.105*(1.-bt)*min(k*2.,1.)-.006,max(1.02-p.x,p.x-1.08-.42*min(k*2.,1.)))*.8;
  if(k>.01) r=vec2(beak,4.);
  float eye=length(q-vec3(.93,.62,.325))-.062*clamp(k*3.-.6,0.,1.);
  if(k>.2&&eye<r.x) r=vec2(eye,5.);
  if(k>.35){
    float g=smoothstep(.35,.85,k);
    vec3 fwd=normalize(vec3(uUp.y,-uUp.x,0.));
    vec3 a=vec3(.02,-.45,.2), f=a-uUp*1.12+vec3(0.,0.,.04);
    float leg=cap(q,a,mix(a,f,g),.032);
    vec3 c=vec3(.0,0.,0.)-uUp*(1.56)-fwd*.02-uUp*(1.-g)*3.;
    vec3 m=p-c; float hy=dot(m,uUp); float rr=length(m-uUp*hy);
    vec2 w=abs(vec2(rr,hy))-vec2(.92,.085);
    float base=min(max(w.x,w.y),0.)+length(max(w,0.))-.03;
    if(leg<r.x) r=vec2(leg,4.);
    if(base<r.x) r=vec2(base,6.); }
  return r; }

vec2 map(vec3 p,bool fine){
  vec2 r=vec2(wood(p,fine),1.);
  if(uDress>.01){vec2 d=dress(p); if(d.x<r.x) r=d;}
  if(uTool>.5){vec2 t=tool(p); if(t.x<r.x) r=t;}
  return r; }

vec3 grain(vec3 p,out float bark){
  float w=vn(p*vec3(.7,1.3,1.3))*.22+vn(p*vec3(.4,.5,.5)+9.)*.3;
  float rr=length(vec2(p.y-PITH,p.z))+w*.45;
  float ring=fract(rr*7.5); float late=smoothstep(.45,.95,ring)*(1.-smoothstep(.95,1.,ring));
  vec3 c=mix(vec3(.62,.44,.275),vec3(.40,.235,.125),late*.72);
  c*=.93+.14*vn(p*vec3(3.,42.,42.));
  c*=.96+.08*vn(p*vec3(1.2,5.,5.));
  float sap=smoothstep(1.6,2.2,rr); c=mix(c,vec3(.70,.54,.36),sap*.4);
  float R=length(vec2(p.y-PITH,p.z)); bark=smoothstep(LOGR-.10,LOGR-.08,R);
  float th=atan(p.z,p.y-PITH);
  float cr=vn(vec3(p.x*1.6,th*13.,1.))*.6+vn(vec3(p.x*6.,th*34.,4.))*.4;
  c=mix(c,mix(vec3(.10,.075,.055),vec3(.33,.265,.20),smoothstep(.3,.72,cr)),bark);
  return c; }

void main(){
  vec2 uv=(gl_FragCoord.xy-uMid)*2./uSize;
  vec3 rd=normalize(uCam*vec3(uv,-uZoom)), ro=uRo;
  float t=max(length(ro)-6.5,.5), best=1e3, bt=0.; bool hit=false; vec2 m;
  for(int i=0;i<110;i++){
    m=map(ro+rd*t,false);
    if(m.x<.0012*t*.35){hit=true;break;}
    float a=m.x/t; if(a<best){best=a;bt=t;}
    t+=m.x*.82; if(t>24.) break; }
  float alpha=1.;
  if(!hit){ alpha=1.-smoothstep(0.,uPx,best); if(alpha<.02||t<24.&&best>uPx){gl_FragColor=vec4(0);return;} t=bt; }
  vec3 p=ro+rd*t; float id=map(p,false).y;
  vec2 e=vec2(1.,-1.)*max(.0025,uPx*t*.6);
  vec3 n=normalize(e.xyy*map(p+e.xyy,true).x+e.yyx*map(p+e.yyx,true).x+e.yxy*map(p+e.yxy,true).x+e.xxx*map(p+e.xxx,true).x);
  float ao=1.; { float s=0.; for(int i=1;i<4;i++){float h=.09*float(i); s+=(h-map(p+n*h,false).x)/float(i);} ao=clamp(1.-1.5*s,.25,1.); }
  float sh=1.; { float d=.05; for(int i=0;i<16;i++){float h=map(p+n*.02+uKey*d,false).x; sh=min(sh,.5+.5*h/(.09*d+.01)); d+=clamp(h,.05,.4); if(sh<.02||d>4.) break;} sh=smoothstep(0.,1.,clamp(sh,0.,1.)); }
  float nl=max(dot(n,uKey),0.)*sh, sky=.5+.5*dot(n,uUp);
  vec3 hv=normalize(uKey-rd); float nh=max(dot(n,hv),0.), fr=pow(1.-max(dot(n,-rd),0.),4.);
  vec3 c; float spec=0.;
  vec3 light=vec3(1.62,1.52,1.38)*nl+vec3(.44,.49,.53)*sky*ao+vec3(.17,.145,.115)*ao;
  if(id<1.5||id>5.5){
    vec3 q=p; float bark;
    if(id<1.5&&uActive>-.5&&uPass.x<.5){ // offcuts keep their own grain
      vec3 a=p; if(uActive>7.5) a.z=abs(a.z); vec3 o=uOR*(a-uOC-uOT)+uOC;
      vec4 cc=uCuts[0]; for(int i=0;i<10;i++) if(float(i)==uActive) cc=uCuts[i];
      if(dot(cc.xyz,o)-cc.w>-.002&&solid(o,uCount)<.02) q=o; }
    if(id>5.5) q=vec3(dot(p,vec3(uUp.y,-uUp.x,0.))*.8+7.,dot(p,uUp)*.8+1.6,p.z*.8+.5);
    c=grain(q,bark);
    if(id<1.5&&uPass.x<.5&&uDraw>0.&&abs(p.z-.74)<.004){ // pencil outline on the front face
      float a=fract(.25-atan(p.y-.12,p.x+.2)/(2.*PI));
      float ln=1.-smoothstep(.009,.021,abs(bird(vec3(p.xy,0.))));
      c=mix(c,vec3(.035),ln*step(a,uDraw)*(.72+.28*vn(p*60.))); }
    float oil=id>5.5?1.:smoothstep(-.12,.12,uOil*3.9-2.3-p.x+.12*vn(p*5.));
    if(id>5.5) c*=vec3(.50,.40,.34);
    vec3 deep=pow(c,vec3(1.35,1.55,1.75))*vec3(.98,.82,.70);
    c=mix(c,deep,oil*(1.-bark));
    spec=oil*(.30*pow(nh,46.)+.10*pow(nh,9.))*sh+oil*fr*.12;
    c=c*light+spec*vec3(1.,.95,.86);
  } else if(id<2.5){
    vec3 r=reflect(rd,n); float s=.5+.5*dot(r,uUp);
    c=mix(vec3(.16,.17,.17),vec3(.82,.85,.84),smoothstep(.2,.95,s))*(.45+.55*ao)+.7*pow(nh,60.)*sh;
  } else if(id<3.5){
    c=vec3(.345,.80,.165)*(light*.62+.12)+.12*pow(nh,30.)*sh;
  } else if(id<4.5){
    vec3 r=reflect(rd,n); float s=.5+.5*dot(r,uUp);
    c=mix(vec3(.20,.10,.022),vec3(.86,.56,.17),smoothstep(.15,.95,s))*(.4+.6*ao)+vec3(1.,.85,.5)*.8*pow(nh,50.)*sh;
  } else c=vec3(.012)+vec3(1.4)*pow(nh,70.)+fr*.2;
  c=c/(1.+c*.18); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  gl_FragColor=vec4(c*alpha,alpha);
}`.replace(/^float cutD.*\n/m, "");

  let U = {};
  const setup = () => {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    gl.uniform4fv(U["uCuts[0]"], new Float32Array(CUTS.flat()));
  };

  /* ---------- What the scene looks like at progress p ---------- */
  const T = { draw: [0.04, 0.2], saw: [0.27, 0.46], p1: [0.49, 0.62], p2: [0.635, 0.8], end: [0.8, 0.95] };

  const surface = (x, phi, off) => {
    // Walk in from outside until the bird is reached.
    let r = 1.4;
    for (let i = 0; i < 40; i++) {
      const d = bird([x, 0.05 + Math.cos(phi) * r, Math.sin(phi) * r]) - off;
      if (d < 0.004 || r < 0.05) break;
      r -= d * 0.8;
    }
    return [x, 0.05 + Math.cos(phi) * r, Math.sin(phi) * r];
  };

  const sceneAt = (p, q) => {
    const s = { count: SIDES, draw: 0, active: -1, kerf: [1, 0, 0, -99], OR: rz(0), OC: V(0, 0, 0), OT: V(0, 0, 0), pass: [0, 0, 0, 0], tool: 0, TR: rz(0), TP: V(0, 0, 0), chips: 0 };
    const fin = ramp(0.8, 0.93, p);

    // Pose: the block turns into view, rolls under the gouge, tips up when done,
    // and the finished bird makes one full turn.
    const work = ramp(0.48, 0.5, p) * (1 - ramp(0.79, 0.84, p));
    const lap = p < T.p2[0] ? lin(...T.p1, p) : lin(...T.p2, p);
    const roll = fin * 0.3;
    const yaw = -0.3 - 0.8 * (1 - ramp(0, INTRO + 0.02, q)) - ramp(0.22, 0.46, p) * 0.12
      + ramp(0.47, 0.8, p) * 0.28 - fin * 0.28 - ramp(OUTRO, 1, q) * Math.PI * 2;
    const pitch = work * mix(0.42, -0.42, lap);
    const M = mm(ry(yaw), mm(rx(pitch), rz(roll)));
    const Mi = tr(M);
    const up = mv(Mi, V(0, 1, 0));

    const focus = mix3(V(-0.36, 0.05, 0), V(-0.16, -0.46, 0), fin);
    const dist = mix(mix(10.4, 8.6, ramp(0, INTRO, q)), 7.3, ramp(0.46, 0.56, p)) + fin * 1.4;
    const el = 0.3 - fin * 0.12;
    const camW = rx(-el);
    const cam = mm(Mi, camW);
    s.ro = add(focus, mv(cam, V(0, 0, dist)));
    s.cam = cam; s.up = up; s.M = M;
    s.key = norm(mv(Mi, V(-0.55, 0.95, 0.62)));

    // Drawing the outline
    const pen = lin(...T.draw, p);
    if (pen > 0) {
      const at = penAt(pen), Y = norm(V(0.62, 0.72, 0.4)), X = norm(cross(Y, V(0, 0, 1)));
      const away = (1 - ramp(0, 0.05, pen)) * 0.5 + ramp(T.draw[1], T.draw[1] + 0.035, p) * 5;
      s.draw = pen < 1 ? at.turn : 1.01;
      if (away < 4.9) { s.tool = 1; s.TR = [X, Y, cross(X, Y)]; s.TP = add(V(at.x, at.y, FACE), mul(Y, away)); }
    }

    // Sawing
    const k = SIDES + lin(...T.saw, p) * (CUTS.length - SIDES);
    s.count = Math.min(Math.floor(k), CUTS.length);
    if (p > T.saw[0] && p < T.saw[1] && s.count < CUTS.length) {
      const f = k - s.count, c = cutInfo[s.count], go = lin(0.08, 0.6, f);
      s.active = s.count;
      const depth = mix(c.lo - 0.1, c.hi + 0.05, go);
      s.kerf = [...c.a, f > 0.02 ? depth : -99];
      const w = clamp((f - 0.6) / 0.4), down = mul(up, -1);
      s.OC = c.mid;
      s.OT = add(mul(c.n, 0.9 * (1 - (1 - w) ** 2)), mul(down, 8.5 * w ** 2.4));
      const ax = cross(down, c.n);
      if (Math.hypot(...ax) > 0.1) s.OR = tr(axis(norm(ax), -w * w * 1.6));

      // Tool frame: rows are the tool's own x, y and z in the wood's space.
      const gone = ramp(0.62, 0.86, f), side = s.count > 7;
      const X = side ? V(0, 1, 0) : V(0, 0, 1), Y = mul(c.a, -1);
      s.TR = [X, Y, norm(cross(X, Y))];
      let at = add(mul(c.n, CUTS[s.count][3]), mul(c.a, depth));
      at = add(at, mul(X, Math.sin(f * 46) * 0.55 - 0.3 + (side ? 0.2 : 0)));
      at = add(at, mul(Y, (1 - ramp(0, 0.08, f)) * 1.4 + gone * 6));
      if (gone < 0.98) { s.tool = 2; s.TP = at; }
      s.chips = go > 0.03 && go < 0.97 ? 0.45 : 0;
      s.dust = true;
    } else if (p >= T.saw[1]) s.count = CUTS.length;

    // Gouge passes
    if (p >= T.p1[0]) {
      const one = p < T.p2[0], n = one ? N1 : N2;
      const q = lin(...(one ? T.p1 : T.p2), p) * n;
      const lane = Math.min(Math.floor(q), n - 1), f = q >= n ? 1 : q - lane;
      const cut = ramp(0.04, 0.86, f);
      const x = mix(1.36, -2.08, cut);
      s.pass = [one ? 1 : p < T.p2[1] ? 2 : 3, q >= n ? n + 1 : lane, x, 0];
      if (q > 0 && q < n) {
        const phi = ((lane + 0.5) / n) * Math.PI;
        const sx = clamp(x, -1.8, 1.12);
        const o = surface(sx, phi, one ? 0.08 : 0.0);
        const out = norm(V(0, Math.cos(phi), Math.sin(phi)));
        const Y = norm(add(mul(out, 0.62), V(0.8, 0, 0.0)));
        const Zt = norm(add(out, mul(Y, -dot(out, Y))));
        s.TR = [norm(cross(Y, Zt)), Y, Zt];
        s.TP = add(o, mul(out, 0.02 + 0.55 * (1 - ramp(0, 0.06, f)) + 0.55 * ramp(0.86, 1, f)));
        s.tool = 3;
        s.chips = cut > 0.03 && cut < 0.97 ? 1 : 0;
      }
    }
    s.mark = mix(0.05, 0.02, ramp(0.8, 0.86, p));
    s.oil = lin(0.82, 0.91, p);
    s.dress = lin(0.86, 0.97, p);
    s.fin = fin; s.lift = ramp(0.22, 0.29, p);
    return s;
  };
  function axis(a, t) {
    const c = Math.cos(t), s = Math.sin(t), [x, y, z] = a, k = 1 - c;
    return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  }

  /* ---------- Drawing ---------- */
  const ZOOM = 3.3;
  let W = 0, H = 0, dpr = 1, scale = 0.8;
  // Scroll runs through an opening title, the carving itself, then the quote.
  const INTRO = 0.1, OUTRO = 0.84;
  const carving = (q) => lin(INTRO, OUTRO, q);
  // Where the work sits: centred under the titles, moved aside for the captions.
  let CX = 0, CY = 0, M = 1;
  const place = (q) => {
    const aside = ramp(0.03, INTRO + 0.01, q) * (1 - ramp(OUTRO, 0.92, q));
    if (W >= 1024) {
      M = Math.min(H, W * 0.62);
      CX = W * mix(0.5, 0.66, aside); CY = H * mix(0.63, 0.5, aside);
    } else {
      M = Math.min(W * 1.05, H * 0.56);
      CX = W / 2; CY = H * mix(0.68, 0.35, aside);
    }
  };
  const resize = () => {
    W = view.clientWidth; H = view.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [back, front]) { c.width = W * dpr; c.height = H * dpr; }
    drawnAt = -1; wake();
  };
  const render = (s, q, most) => {
    q = Math.min(q, Math.sqrt(most / (W * H))); // keep big screens smooth
    const w = Math.max(2, Math.round(W * q)), h = Math.max(2, Math.round(H * q));
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uMid, CX * q, h - CY * q); gl.uniform1f(U.uSize, M * q);
    gl.uniform1f(U.uZoom, ZOOM); gl.uniform1f(U.uPx, 2 / (M * q * ZOOM));
    gl.uniform3fv(U.uRo, s.ro); gl.uniformMatrix3fv(U.uCam, false, cols(s.cam));
    gl.uniform1f(U.uCount, s.count); gl.uniform1f(U.uActive, s.active);
    gl.uniform4fv(U.uKerf, s.kerf); gl.uniformMatrix3fv(U.uOR, false, cols(s.OR));
    gl.uniform3fv(U.uOC, s.OC); gl.uniform3fv(U.uOT, s.OT);
    gl.uniform4fv(U.uPass, s.pass);
    gl.uniform1f(U.uMark, s.mark); gl.uniform1f(U.uOil, s.oil); gl.uniform1f(U.uDress, s.dress); gl.uniform1f(U.uDraw, s.draw);
    gl.uniform3fv(U.uUp, s.up); gl.uniform3fv(U.uKey, s.key);
    gl.uniform1f(U.uTool, s.tool); gl.uniformMatrix3fv(U.uTR, false, cols(s.TR)); gl.uniform3fv(U.uTP, s.TP);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const project = (s, p) => {
    const c = mv(tr(s.cam), add(p, mul(s.ro, -1))), k = (M / 2) * ZOOM / -c[2];
    return [CX + c[0] * k, CY - c[1] * k];
  };

  /* ---------- Shavings ---------- */
  const INK = "#0e0f0c", WOODS = ["#ecd3a6", "#e2c08c", "#f3e0bd", "#d9b27a"];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const curl = (g, c, size) => {
    // A ribbon rolled up on itself.
    g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(1, c.flat);
    g.beginPath();
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, a = t * c.turns * 6.283, r = size * (0.22 + 0.78 * t * t);
      g[i ? "lineTo" : "moveTo"](Math.cos(a) * r + t * t * size * 1.5, Math.sin(a) * r);
    }
    g.lineCap = g.lineJoin = "round";
    g.lineWidth = size * 0.27 + 1.4; g.strokeStyle = INK; g.stroke();
    g.lineWidth = size * 0.27; g.strokeStyle = c.tone; g.stroke();
    g.restore();
  };
  const PILE = Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.39996 + rnd() * 0.5, d = Math.sqrt((((i * 17) % 46) + 0.5) / 46);
    return { u: Math.cos(a) * d, v: Math.sin(a) * d, r: rnd() * 6.28, flat: 0.55 + rnd() * 0.45, turns: 0.7 + rnd() * 1.1, size: 0.75 + rnd() * 0.95, tone: WOODS[(rnd() * 4) | 0], at: 0 };
  });
  PILE.forEach((c, i) => { c.at = mix(0.5, 0.79, i / PILE.length); });
  let bits = [];
  const spawn = (s, amount) => {
    const [x, y] = project(s, s.TP), u = M / 100;
    const n = s.dust ? 2 : 1;
    if (rnd() > amount) return;
    for (let i = 0; i < n && bits.length < 70; i++)
      bits.push({ x, y, vx: (rnd() - 0.25) * u * (s.dust ? 34 : 70), vy: -(0.35 + rnd()) * u * (s.dust ? 30 : 72), r: rnd() * 6.28, w: (rnd() - 0.5) * 11, flat: 0.5 + rnd() * 0.5, turns: 0.6 + rnd() * 0.9, size: u * (s.dust ? 0.35 : 1.3 + rnd() * 1.3), tone: WOODS[(rnd() * 4) | 0], dust: s.dust });
  };
  const draw2d = (s, p, dt) => {
    const b = back.getContext("2d"), f = front.getContext("2d"), m = M, u = m / 100;
    for (const g of [b, f]) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); }
    // A flat patch of bench: the block stands on it, then is lifted to be worked.
    const foot = project(s, [-0.36, -0.8, 0])[1], base = project(s, mul(s.up, -1.62))[1];
    const fy = mix(mix(foot, CY + m * 0.36, s.lift), base, s.fin), fw = Math.min(W * 0.46, m * 0.6);
    b.fillStyle = "#e8ebe6"; b.beginPath(); b.ellipse(CX, fy, fw, fw * 0.2, 0, 0, 6.3); b.fill();
    for (const c of PILE) {
      const on = clamp((p - c.at) / 0.012);
      if (!on) continue;
      // Swept off to the sides while the bird is finished, so it ends on a clean bench.
      const wait = Math.abs(c.v) * 0.03, off = ramp(0.85 + wait, 0.95 + wait, p);
      if (off === 1) continue;
      const side = c.u < 0 ? -1 : 1, g = c.v > 0.28 ? f : b;
      const x = CX + c.u * fw * 0.92 + side * off * fw * 0.7, y = fy + c.v * fw * 0.17;
      g.globalAlpha = 1 - off;
      curl(g, { ...c, x, y: y - (1 - on) * u * 14, r: c.r + side * off * 3 }, c.size * u * 2.1);
      g.globalAlpha = 1;
    }
    bits = bits.filter((c) => {
      c.vy += u * 230 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.w * dt;
      if (c.y > H + 40) return false;
      if (c.dust) { f.fillStyle = c.tone; f.beginPath(); f.arc(c.x, c.y, c.size, 0, 6.3); f.fill(); }
      else curl(f, c, c.size);
      return true;
    });
  };

  /* ---------- Loop: only runs while something is changing ---------- */
  let target = 0, now = -1, drawnAt = -1, sharp = false, raf = 0, last = 0, ready = false, slow = 0, visible = false;
  const BOUNDS = [0, 0.235, 0.475, 0.8];
  const measure = () => {
    const r = root.getBoundingClientRect(), top = parseFloat(getComputedStyle(stage).top) || 0;
    target = clamp((top - r.top) / Math.max(1, r.height - stage.offsetHeight));
  };
  // Each caption rises in, holds, and leaves before the next one arrives.
  const show = (el, on, off) => {
    el.style.opacity = (on * (1 - off)).toFixed(3);
    el.style.transform = `translateY(${((1 - on) * 40 - off * 40).toFixed(1)}px)`;
  };
  const captions = (q) => {
    const p = carving(q);
    show(head, 1, ramp(0.03, 0.075, q));
    steps.forEach((el, i) => {
      const from = i ? BOUNDS[i] : 0.005, to = i < 3 ? BOUNDS[i + 1] : 1;
      show(el, ramp(from, from + 0.035, p), ramp(to - 0.035, to, p));
    });
    show(quote, ramp(0.88, 0.93, q), 0);
  };
  const frame = (t) => {
    raf = 0;
    if (!ready || !visible) return;
    const dt = clamp((t - last) / 1000, 0.001, 0.05), gap = t - last; last = t;
    if (now < 0) now = target;
    if (Math.abs(target - now) > 0.35) now = target; // a link jumped here, so don't replay
    const before = now;
    now += (target - now) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - now) < 0.00008) now = target;
    const p = carving(now), s = sceneAt(p, now), speed = p - carving(before);
    place(now);
    if (speed > 0.00012 && s.tool && s.chips) spawn(s, s.chips * clamp(speed * 190, 0.12, 0.9));
    captions(now);
    if (now !== drawnAt) {
      // Drop the resolution a little on phones that can't keep up.
      if (gap > 34 && gap < 400) { if (++slow > 5 && scale > 0.45) { scale *= 0.84; slow = 0; } } else slow = Math.max(0, slow - 0.5);
      render(s, scale * dpr, 2.4e6); drawnAt = now; sharp = false;
    } else if (!sharp) { render(s, Math.min(dpr, scale * dpr * 1.6), 6e6); sharp = true; }
    draw2d(s, p, dt);
    if (now !== target || bits.length || !sharp) wake();
  };
  const wake = () => { if (!raf && ready && visible) raf = requestAnimationFrame(frame); };

  const start = () => {
    try { setup(); ready = true; resize(); }
    catch (err) { console.warn("Carving scene is off:", err); root.classList.remove("is-live"); view.replaceChildren(); [head, ...steps, quote].forEach((el) => el.removeAttribute("style")); }
  };
  glc.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; });
  glc.addEventListener("webglcontextrestored", start);
  window.addEventListener("scroll", () => { measure(); wake(); }, { passive: true });
  new ResizeObserver(() => { measure(); if (ready) resize(); }).observe(view);
  let begun = false;
  new IntersectionObserver((en) => {
    visible = en[en.length - 1].isIntersecting;
    if (visible && !begun) { begun = true; measure(); start(); }
    measure(); wake();
  }, { rootMargin: "60% 0px" }).observe(root);
  captions(0);
})();
