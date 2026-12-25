'use strict';
/* ═══════════════════════════════════════════════════════════════
   HANDS BLOOM 3D
   여덟 가지 오브젝트를 WebGL2로 그립니다. 외부 라이브러리를 쓰지 않습니다.
   WebGL2를 쓸 수 없으면 create()가 null을 돌려주고 script.js의 2D 그림이 대신 나옵니다.

   고치기 쉬운 곳
     OBJECTS  오브젝트마다 색(c0 안쪽, c1 가운데, c2 끝), 배경빛(glow), 떠다니는 입자(sprite)
     PETALS   꽃잎 겹마다 장수, 길이, 폭, 벌어지는 각도
═══════════════════════════════════════════════════════════════ */
(() => {

const D2R = Math.PI / 180, TAU = Math.PI * 2, GOLD = Math.PI * (3 - Math.sqrt(5));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));

/* 늘 같은 모양이 나오도록 정해진 순서의 난수를 씁니다 */
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ── 오브젝트 색과 입자 ─────────────────────────────────────── */
const OBJECTS = [
  { name: 'Peony',     kind: 'petal',   c0: '#52021f', c1: '#d3145f', c2: '#ff83b6', glow: '#ff2f8a', key: 0.98, sprite: 'petal' },
  { name: 'Lotus',     kind: 'petal',   c0: '#f7dfa0', c1: '#ffe6ee', c2: '#e5558f', glow: '#ff8fbd', key: 0.82, sprite: 'petal' },
  { name: 'Crystal',   kind: 'crystal', c0: '#7a5cff', c1: '#ff5fc4', c2: '#58d7ff', glow: '#8b6bff', key: 1.00, sprite: 'spark' },
  { name: 'Dandelion', kind: 'dandel',  c0: '#8a6428', c1: '#ffe9b8', c2: '#ffffff', glow: '#9a6a24', key: 1.00, sprite: 'seed' },
  { name: 'Rose',      kind: 'petal',   c0: '#12000a', c1: '#74020f', c2: '#b80c1f', glow: '#c9152a', key: 1.05, sprite: 'petal' },
  { name: 'Jellyfish', kind: 'jelly',   c0: '#0a3bd6', c1: '#29b6ff', c2: '#c6f4ff', glow: '#1a7dff', key: 1.00, sprite: 'bubble' },
  { name: 'Snowflake', kind: 'snow',    c0: '#5fa8ff', c1: '#bfe3ff', c2: '#ffffff', glow: '#4d9bff', key: 1.00, sprite: 'snow' },
  { name: 'Orbit',     kind: 'orbit',   c0: '#ff7a18', c1: '#ffd35a', c2: '#8c6bff', glow: '#8f4a1c', key: 1.00, sprite: 'spark' },
];

/* ── 꽃잎 겹: n 장수, L 길이, W 폭, cup 오목함, ruf 물결, a0 닫힘 각, a1 열림 각,
      c0 닫힐 때 말림, c1 열릴 때 젖혀짐, p 넓은 위치, q 끝 모양, r 밑동 반지름,
      te 끝까지 남는 폭(1이면 뾰족), rd 끝을 둥글리는 정도,
      wr 안쪽 겹을 감싸는 정도(1이면 완전히 감쌈), tl 옆 꽃잎과 비껴 겹치는 정도, lip 끝이 바깥으로 말리는 각 ── */
const PETALS = {
  0: [ // 작약: 바깥은 넓고 안쪽은 촘촘하고 주름이 많음
    { n: 9,  L: 1.62, W: .64, cup: .16, ruf: .045, a0: 28, a1: 92, c0: -95, c1: 12,  p: .74, q: .60, r: .21, te: .80, rd: .24, wr: .45, tl: .10, lip: 10 },
    { n: 10, L: 1.45, W: .57, cup: .20, ruf: .055, a0: 28, a1: 77, c0: -95, c1: 6,   p: .74, q: .60, r: .18, te: .80, rd: .24, wr: .55, tl: .10, lip: 14 },
    { n: 11, L: 1.24, W: .49, cup: .24, ruf: .060, a0: 28,  a1: 62, c0: -95, c1: 2,   p: .74, q: .60, r: .15, te: .80, rd: .24, wr: .62, tl: .10, lip: 18 },
    { n: 12, L: 1.03, W: .41, cup: .26, ruf: .062, a0: 28,  a1: 47, c0: -95, c1: -2,  p: .74, q: .60, r: .12, te: .80, rd: .24, wr: .70, tl: .10, lip: 20 },
    { n: 12, L: .84,  W: .33, cup: .28, ruf: .060, a0: 28,  a1: 33, c0: -95, c1: -6,  p: .74, q: .60, r: .09, te: .80, rd: .24, wr: .78, tl: .10, lip: 22 },
    { n: 10, L: .66,  W: .25, cup: .30, ruf: .050, a0: 28,  a1: 20, c0: -95, c1: -10, p: .74, q: .60, r: .06, te: .80, rd: .24, wr: .85, tl: .10, lip: 24 },
  ],
  1: [ // 연꽃: 끝이 뾰족하고 배처럼 오목함
    { n: 9, L: 1.76, W: .50, cup: .30, ruf: .008, a0: 28, a1: 91, c0: -95, c1: -30, p: .86, q: .92, r: .21, te: 1, rd: 0, wr: .50, tl: .09, lip: 0 },
    { n: 9, L: 1.66, W: .47, cup: .32, ruf: .008, a0: 28, a1: 73, c0: -95, c1: -28, p: .86, q: .92, r: .19, te: 1, rd: 0, wr: .60, tl: .09, lip: 0 },
    { n: 8, L: 1.48, W: .43, cup: .34, ruf: .007, a0: 28, a1: 55, c0: -95, c1: -26, p: .86, q: .92, r: .17, te: 1, rd: 0, wr: .70, tl: .09, lip: 0 },
    { n: 7, L: 1.24, W: .37, cup: .36, ruf: .006, a0: 28, a1: 38, c0: -95, c1: -22, p: .86, q: .92, r: .16, te: 1, rd: 0, wr: .80, tl: .09, lip: 0 },
  ],
};
const SEPAL = { n: 5, L: .98, W: .18, cup: .10, ruf: .010, a0: 33, a1: 128, c0: -36, c1: 40, p: .50, q: 1.10, r: .25, te: 1, rd: 0, wr: .85, tl: .05, lip: 30 };
const SEPAL_COLOR = ['#1d3312', '#3d6424', '#8aa04c'];
/* 꽃잎 표면: sheen 윤기, vein 잎맥, thin 빛이 비치는 정도, deep 안쪽 그늘(작을수록 어두움), amb 그늘 색, rim 가장자리 빛, tip 끝 색이 시작하고 끝나는 위치 */
const PETAL_LOOK = {
  0: { sheen: .09, vein: .7, thin: 1.10, deep: .15, amb: [.055, .035, .065], rim: [.62, .10, .34], tip: [.46, 1.16] },
  1: { sheen: .08, vein: .7, thin: .62, deep: .40, amb: [.330, .170, .225], rim: [.34, .14, .24], tip: [.54, 1.08] },
  4: { sheen: .05, vein: .25, thin: .40, deep: .06, amb: [.040, .015, .035], rim: [.55, .035, .07], tip: [.60, 1.30] },
};
/* 장미는 황금각으로 한 장씩 돌려 붙입니다. t = 0 바깥, 1 가운데 */
const ROSE_N = 40;
function rosePetal(i, R) {
  const t = i / (ROSE_N - 1), e = Math.pow(t, .80);
  return { layer: Math.min(7, Math.floor(t * 8)), az: i * GOLD, L: mix(1.44, .54, e), W: mix(1.02, .36, e), cup: 0, ruf: mix(.034, .008, t), te: .74, rd: mix(.26, .16, t),
    a0: mix(28, 20, t), a1: mix(82, 8, Math.pow(t, .66)), c0: mix(-95, -78, t), c1: mix(4, -26, t), p: .74, q: .58, r: mix(.20, .012, e), wr: 1, tl: mix(.075, .11, t), lip: mix(70, 14, Math.pow(t, .60)), s: R() };
}

/* ═══════════════════ GLSL ═══════════════════ */
const HEAD = `#version 300 es
precision highp float; precision highp int;
float pw(float x,float e){return pow(max(x,0.),e);} float sq(float x){return x*x;}   // 음수의 거듭제곱은 그래픽카드에 따라 계산되지 않아 화면이 까매집니다
vec4 safe(vec4 c){return vec4(c.r>=0.?min(c.r,40.):0.,c.g>=0.?min(c.g,40.):0.,c.b>=0.?min(c.b,40.):0.,c.a>=0.?min(c.a,1.):0.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 hueR(vec3 c,float a){float s=sin(a),k=cos(a);const vec3 n=vec3(.57735);return max(c*k+cross(n,c)*s+n*dot(n,c)*(1.-k),0.);}
`;
const U3 = `uniform mat4 uVP,uM; uniform vec3 uEye; uniform float uT,uHue,uFade; uniform vec3 uC0,uC1,uC2; uniform float uOpen[8];
`;

const PETAL_VS = HEAD + U3 + `
layout(location=0) in vec2 aUV;
layout(location=1) in vec4 iA; // 방위각, 겹, 씨앗값, 밑동 반지름
layout(location=2) in vec4 iB; // 길이, 폭, 오목함, 물결
layout(location=3) in vec4 iC; // 닫힘 각, 열림 각, 닫힘 말림, 열림 젖힘
layout(location=4) in vec4 iD; // 넓은 위치, 끝 모양, 끝 폭, 둥글기
layout(location=5) in vec4 iE; // 감싸는 정도, 비껴 겹침, 끝 말림, 바깥 순서(0 안쪽, 1 바깥쪽)
layout(location=6) in float iF; // 닫혔을 때 길이
uniform float uDroop;
out vec2 vUV; out vec3 vN,vP; out float vSeed,vR,vO; flat out int vL;
vec3 petal(vec2 q,float o){
  float seed=iA.z, w1=sin(uT*.7+seed*40.)*.016*o;
  float a0=mix(iC.x,iC.y,o)+w1+uDroop*(.25+.35*h11(seed*91.))*o, cu=mix(iC.z,iC.w,smoothstep(.15,1.,o)), lip=iE.z*smoothstep(.35,1.,o);
  float tip=1.-iD.w*pw(abs(q.x),2.6)*smoothstep(.35,1.,q.y)+iD.w*(.10*sin(q.x*5.+seed*30.)-.10*exp(-q.x*q.x*22.))*smoothstep(.7,1.,q.y);
  float L=mix(iF,iB.x,o)*tip, v=q.y; vec2 p=vec2(iA.w*(.4+.6*o),0.); float a=a0;
  for(int i=0;i<10;i++){float s=(float(i)+.5)*v/10.;a=a0+cu*s*s+lip*pw(s,7.);p+=vec2(sin(a),cos(a))*v/10.*L;}
  a=a0+cu*v*v+lip*pw(v,7.); vec2 n2=vec2(-cos(a),sin(a));
  float pr=pw(max(sin(3.14159*pw(v*.985*iD.z+.004,iD.x)),0.),iD.y), W=iB.y*mix(.80,1.,o)*pr, x=q.x*W;
  float ruf=iB.w*(sin(q.x*6.5+seed*50.+v*3.)*.6+sin(q.x*11.-seed*33.)*.4)*smoothstep(.45,1.,v)*(.20+q.x*q.x)*mix(.06,1.,smoothstep(0.,.8,o));
  vec2 e=vec2(cos(iA.x),sin(iA.x)),t=vec2(-e.y,e.x); float tl=iE.y*q.x*(.25+.75*v)*mix(.28,1.,smoothstep(0.,.5,o)), shell=1.+.42*iE.w*(1.-smoothstep(0.,.6,o));
  vec2 f2=p+n2*(iB.z*W*q.x*q.x+ruf-tl*W), g2=p+n2*ruf; g2.x*=(1.+tl)*shell;       // 한쪽 가장자리는 이웃 위, 다른 쪽은 이웃 아래
  vec3 flatP=vec3(e*f2.x+t*x,f2.y);
  float r=max(g2.x,.02), lim=mix(1.15,2.3,o), w=iA.x+lim*tanh(x/max(p.x,.10)/lim);             // 축을 감싼 모양
  vec3 wrapP=vec3(cos(w)*r,sin(w)*r,g2.y);
  return mix(wrapP,flatP,smoothstep(.40,1.,o)*(1.-iE.x));
}
void main(){
  int l=int(iA.y+.5); float o=uOpen[l]; vec2 q=aUV; const float E=.012;
  vec3 p=petal(q,o),px=petal(q+vec2(E,0),o),py=petal(q+vec2(0,q.y>.98?-E:E),o)-p; if(q.y>.98)py=-py;
  vec3 n=cross(px-p,py); if(dot(n,n)<1e-14)n=vec3(0,0,1);
  vN=mat3(uM)*normalize(n); vec4 w=uM*vec4(p,1); vP=w.xyz; vUV=q; vSeed=iA.z; vL=l; vR=length(p.xy); vO=o;
  gl_Position=uVP*w;
}`;
const PETAL_FS = HEAD + U3 + `
in vec2 vUV; in vec3 vN,vP; in float vSeed,vR,vO; flat in int vL; out vec4 o;
uniform vec3 uKey,uRim,uAmb; uniform vec2 uTip; uniform float uKeyI,uIn[8],uSheen,uVein,uThin,uDeep;
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vP); bool back0=dot(N,V)>0.; if(!back0)N=-N; float f=abs(dot(N,V)); // back0: 꽃잎 바깥면이 보이는 경우
  float u=vUV.x,v=vUV.y, tex=fbm(vec2(u*5.+vSeed*17.,v*20.)), grain=fbm(vec2(u*26.+vSeed*9.,v*5.));
  float vx=u*(1.+.45*v)+.012*sin(v*9.+vSeed*40.), vein=pw(1.-abs(sin(vx*31.4)),7.)*smoothstep(.02,.22,v)*(1.-smoothstep(.45,.95,v))*uVein;
  float mid=exp(-u*u*420.)*smoothstep(.02,.2,v)*(1.-smoothstep(.4,.95,v))*uVein, ed=smoothstep(.80,1.,max(abs(u),v));
  vec3 c=mix(uC0,uC1,smoothstep(.02,.46,v)); c=mix(c,uC2,smoothstep(uTip.x,uTip.y,v+.14*u*u+.10*(tex-.5)));
  c=hueR(c,uHue)*(.90+.20*h11(vSeed*71.))*(.86+.16*tex+.12*grain)*(1.-.22*vein-.14*mid)*(1.+.14*ed);
  if(back0)c*=.84;                                                       // 꽃잎 바깥면은 조금 더 짙게
  float occ=back0?mix(.50,1.,smoothstep(0.,.40,v)):mix(uDeep,1.,smoothstep(uIn[vL]*.86,uIn[vL]*1.34+.02,vR))*mix(uDeep+.04,1.,smoothstep(0.,.55,v));
  float d=dot(N,uKey),w=clamp((d+.40)/1.40,0.,1.); w*=w;
  float back=pw(clamp((.55-d)/1.55,0.,1.),1.5)*(1.-.45*vein);
  vec3 H=normalize(uKey+V); float sp=pw(max(dot(N,H),0.),30.)*uSheen*(.6+.8*grain), fr=pw(1.-f,3.4);
  vec3 col=c*(w*1.75*uKeyI*mix(.55,1.,occ)+hueR(uAmb,uHue)*mix(.35,1.,occ))*occ;
  col+=c*c*uThin*back*mix(.35,1.,occ)+c*.16*fr*occ;                        // 빛이 얇은 꽃잎을 통과하는 느낌
  col+=(hueR(uRim,uHue)*fr*.70+vec3(1.,.96,.98)*sp)*mix(.15,1.,occ);
  o=safe(vec4(col*uFade,1.));
}`;

/* 선: 꽃술, 민들레, 해파리 촉수, 궤도를 모두 화면 폭 기준의 리본으로 그립니다 */
const LINE_VS = mode => HEAD + U3 + `
layout(location=0) in vec2 aTS; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iC;
uniform vec2 uRes; uniform float uPx,uBlow; out float vS,vA,vTT; out vec3 vCol;
#define O0 uOpen[0]
#define O3 uOpen[3]
${{
  stamen: `vec3 C(float t){float o=smoothstep(.45,1.,O3);float a=iA.x,h=iA.z*mix(.4,1.,o);float an=mix(.08,iA.y,o)*(.3+.7*t);
    return vec3(cos(a),sin(a),0.)*(iA.w+sin(an)*h*t)+vec3(0,0,.05+cos(an)*h*t);}
  void sh(float t){float o=smoothstep(.40,.95,O3);vA=o*mix(.35,1.,t);vCol=mix(vec3(.55,.24,.05),vec3(1.7,1.15,.36),t)*mix(1.,1.5,iB.x);} float wd(float t){return 1.15+iB.x*.5;}`,
  dandel: `vec3 C(float t){float o=O0;vec3 d=iA.xyz;float s=iA.w;float R=mix(.20,1.28,o)*(.965+.07*h11(s*37.));
    float b=smoothstep(s*.75,s*.75+.25,uBlow);vec3 off=(d*.9+vec3(1.4,.55,.5)+vec3(sin(s*50.+uT),cos(s*70.+uT*.8),sin(s*33.))*.5)*b*b*2.4;
    d=normalize(d+.03*vec3(sin(uT*.8+s*40.),cos(uT*.7+s*61.),0.));
    if(iB.x<.5)return d*R*mix(b>.01?.72:.10,1.,t)+off;
    vec3 x=normalize(cross(d,abs(d.z)<.9?vec3(0,0,1):vec3(1,0,0))),y=cross(d,x);float a=iB.y,fl=iB.z*mix(.18,1.,smoothstep(.1,.9,o));
    float cn=mix(.22,1.12,smoothstep(.15,1.,o))+.08*sin(uT*1.3+s*30.);return d*R+off+(d*cos(cn*(.55+.45*t))+(x*cos(a)+y*sin(a))*sin(cn*(.55+.45*t)))*fl*t;}
  void sh(float t){float s=iA.w,b=smoothstep(s*.75,s*.75+.25,uBlow);vec3 d=mat3(uM)*iA.xyz;float dep=.28+.72*smoothstep(-1.,.8,d.z);
    vA=(iB.x<.5?mix(.10,.55,t):mix(.62,.16,t))*dep*(1.-.8*b)*smoothstep(0.,.12,O0);vCol=iB.x<.5?mix(uC0,uC1,t)*1.1:mix(uC1,uC2,t)*1.25;} float wd(float t){return iB.x<.5?1.1:mix(1.15,.7,t);}`,
  tent: `vec3 C(float t){float o=O0,a=iA.x,s=iA.w;float pul=sin(uT*1.5)*.5+.5;float R=mix(.34,.98,o)*(1.-.13*pul)*iB.x;float L=iA.z*mix(.35,1.,o);
    float k=t*t;vec2 e=vec2(cos(a),sin(a));float ph=uT*(1.1+.3*s)-t*4.6+s*20.;float am=(.04+.30*t)*iB.y;
    vec2 xz=e*R*(1.-.55*k*iB.z)+vec2(sin(ph),cos(ph*.83+s*9.))*am;return vec3(xz.x,-.06-L*t+.05*pul,xz.y);}
  void sh(float t){float a=1.-t;vA=mix(.0,.85,smoothstep(0.,.06,t))*pw(a,.75)*(iB.w>.5?.55:.8)*smoothstep(0.,.2,O0);vCol=mix(uC2*.9,mix(uC1,uC0*2.4,t),smoothstep(0.,.5,t))*(1.+.6*exp(-20.*abs(fract(t-uT*.22+iA.w)-.5)));}
  float wd(float t){return (iB.w>.5?mix(13.,2.,t)*(.7+.3*sin(t*40.+iA.w*30.+uT*2.)):mix(2.3,.7,t));}`,
  ring: `vec3 C(float t){float o=smoothstep(iB.y,iB.y+.42,O0);float a=t*6.28318;float R=iA.x*mix(.25,1.,o);vec3 p=vec3(cos(a),sin(a),0.)*R;
    float c1=cos(iA.y),s1=sin(iA.y),c2=cos(iA.z+uT*.05),s2=sin(iA.z+uT*.05);p=vec3(p.x,p.y*c1,p.y*s1);return vec3(p.x*c2-p.y*s2,p.x*s2+p.y*c2,p.z);}
  void sh(float t){float o=smoothstep(iB.y,iB.y+.3,O0),g=0.;for(int i=0;i<4;i++){if(float(i)>=iB.z)break;float h=fract(uT*iA.w+float(i)/iB.z);float d=fract(h-t);g+=exp(-d*iB.w);}
    vec4 w=uM*vec4(C(t),1.);vA=(.13+1.4*g)*o*mix(.45,1.,smoothstep(-1.2,1.2,w.z));vCol=iC.rgb*(.55+3.2*g);} float wd(float t){float g=0.;for(int i=0;i<4;i++){if(float(i)>=iB.z)break;float h=fract(uT*iA.w+float(i)/iB.z);g+=exp(-fract(h-t)*iB.w*1.6);}return 1.1+3.4*g;}`,
}[mode]}
void main(){
  float t=aTS.x,e=.004; vec4 w=uM*vec4(C(t),1.),w2=uM*vec4(C(min(t+e,1.)),1.),w0=uM*vec4(C(max(t-e,0.)),1.);
  vec4 c=uVP*w,c2=uVP*w2,c0=uVP*w0; vec2 s2=c2.xy/c2.w*uRes,s0=c0.xy/c0.w*uRes,d=s2-s0; d=length(d)<1e-5?vec2(1,0):normalize(d);
  sh(t); float px=wd(t)*uPx*(6.2/max(c.w,1.)), k=min(px,1.); px=max(px,1.)+.8; vA*=k;
  c.xy+=vec2(-d.y,d.x)*aTS.y*px/uRes*c.w; gl_Position=c; vS=aTS.y; vTT=t; vCol=hueR(vCol,uHue);
}`;
const LINE_FS = HEAD + `in float vS,vA,vTT; in vec3 vCol; out vec4 o; uniform float uFade,uSolid;
void main(){float a=1.-vS*vS; a*=a*clamp(vA,0.,3.)*uFade; o=safe(vec4(vCol*a,min(a,1.)*uSolid));}`;

/* 유리 느낌: 크리스털과 눈 결정 */
const GLASS_VS = HEAD + U3 + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aB;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; uniform float uSnow;
flat out vec3 vN; out vec3 vP,vB; out float vH,vSeed,vZ;
void main(){
  vec3 dir,base; float len,rad=iB.x,o;
  if(uSnow>.5){ o=smoothstep(iC.x,iC.x+.26,uOpen[0]); base=vec3(iA.xy*mix(.55,1.,uOpen[0]),iC.w); dir=vec3(cos(iA.z),sin(iA.z),0.); len=iA.w*o; rad*=mix(.4,1.,o); }
  else { o=uOpen[int(iC.x+.5)]; float a=iA.x+uT*.02*(iC.x-1.), th=mix(.10+.12*iC.y,iA.y,o)+.02*sin(uT*.6+iC.y*30.); dir=vec3(cos(a)*sin(th),sin(a)*sin(th),cos(th)); base=dir*mix(.02,iA.w,o); len=iA.z*mix(.42,1.,o); rad*=mix(.7,1.,o); }
  vec3 up=uSnow>.5?vec3(0,0,1):(abs(dir.z)>.95?vec3(1,0,0):vec3(0,0,1)); vec3 x=normalize(cross(up,dir)),y=cross(dir,x);
  float tw=iB.z; vec3 p=aP; p.xy=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*p.xy; vec3 n=aN; n.xy=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*n.xy;
  p.y*=iB.y; n.y/=max(iB.y,.05);
  vec3 q=base+x*p.x*rad+y*p.y*rad+dir*p.z*len; vec3 nn=normalize(x*n.x/rad+y*n.y/rad+dir*n.z/max(len,.02));
  vec4 w=uM*vec4(q,1.); vN=mat3(uM)*nn; vP=w.xyz; vB=aB; vH=iB.w; vSeed=iC.y; vZ=aP.z; gl_Position=uVP*w;
}`;
const GLASS_FS = HEAD + U3 + `flat in vec3 vN; in vec3 vP,vB; in float vH,vSeed,vZ; out vec4 o; uniform float uSnow; uniform vec3 uKey;
vec3 env(vec3 d){
  vec3 c=mix(vec3(.012,.014,.035),vec3(.07,.09,.19),d.y*.5+.5);
  c+=vec3(2.1,2.2,2.5)*smoothstep(.78,.96,dot(d,normalize(vec3(-.55,.70,.45))));
  c+=hueR(uC1,uHue)*1.8*smoothstep(.66,.97,dot(d,normalize(vec3(.86,.15,.35))));
  c+=hueR(uC2,uHue)*1.5*smoothstep(.62,.97,dot(d,normalize(vec3(-.65,-.60,.35))));
  c+=vec3(5.)*smoothstep(.975,.995,dot(d,normalize(vec3(.25,.48,.84)))); return c;}
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.)N=-N; float f=max(dot(N,V),0.),fr=.06+.94*pw(1.-f,4.);
  vec3 I=-V; float n=uSnow>.5?1.31:1.50; vec3 a=refract(I,N,1./(n-.05)),b=refract(I,N,1./n),c=refract(I,N,1./(n+.06));
  vec3 jg=sin(vP.yzx*vec3(7.,9.,8.)+vSeed*20.+vZ*5.)*.16+vP*.22; vec3 rf=vec3(env(normalize(reflect(a,-N.zxy)+jg)).r,env(normalize(reflect(b,-N.zxy)+jg)).g,env(normalize(reflect(c,-N.zxy)+jg)).b);
  vec3 tint=uSnow>.5?mix(uC0,uC2,.30+.25*vZ):mix(mix(uC0,uC1,smoothstep(.0,.55,vH)),uC2,smoothstep(.5,1.,vH)); tint=hueR(tint,uHue);
  float film=.5+.5*sin(f*9.+vH*8.+vSeed*6.); vec3 col=rf*tint*1.7+env(reflect(I,N))*fr*1.15;
  col+=tint*(.07+.30*pw(1.-f,1.6))*(uSnow>.5?.50:1.)+tint.gbr*film*.07;
  float e=min(min(vB.x,vB.y),vB.z),w=fwidth(e); col+=mix(tint,vec3(1.),.6)*(1.-smoothstep(w*.2,w*1.15,e))*(uSnow>.5?.36:.20);
  col*=mix(.35,1.,smoothstep(-.02,.35,vZ))*(.75+.5*max(dot(N,uKey),0.)); o=safe(vec4(col*uFade,1.));
}`;

/* 해파리 갓 */
const BELL_VS = HEAD + U3 + `layout(location=0) in vec2 aUV; out vec3 vN,vP; out vec2 vUV; uniform float uIn;
vec3 S(vec2 q){float o=uOpen[0],pul=sin(uT*1.5)*.5+.5,a=q.x*6.28318,v=q.y; float R=mix(.40,1.10,o)*(1.-.15*pul*v)*uIn,H=mix(.66,.74,o)*(1.+.12*pul)*mix(1.,.72,1.-uIn);
  float r=R*pw(sin(min(v*1.02,1.)*1.72),.86), y=H*cos(v*1.72)*1.02; y+=.035*sin(a*16.)*smoothstep(.82,1.,v)*uIn; r*=1.+.018*sin(a*16.)*smoothstep(.7,1.,v)+.02*sin(a*3.+uT)*v;
  return vec3(cos(a)*r,y,sin(a)*r);}
void main(){vec3 p=S(aUV),x=S(aUV+vec2(.004,0))-p,y=S(aUV+vec2(0,.004))-p,n=cross(y,x); if(dot(n,n)<1e-14)n=vec3(0,1,0); vec4 w=uM*vec4(p,1.); vN=mat3(uM)*normalize(n); vP=w.xyz; vUV=aUV; gl_Position=uVP*w;}`;
const BELL_FS = HEAD + U3 + `in vec3 vN,vP; in vec2 vUV; out vec4 o; uniform float uIn; uniform vec3 uKey;
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float f=abs(dot(N,V)),fr=pw(1.-f,2.4),v=vUV.y,a=vUV.x*6.28318;
  float can=pw(.5+.5*cos(a*16.),18.)*smoothstep(.10,.35,v),fine=pw(.5+.5*cos(a*64.),6.)*smoothstep(.55,1.,v),rim=exp(-sq((v-.985)*26.)),spot=pw(max(dot(reflect(-uKey,N),V),0.),40.);
  float gon=0.; if(uIn<.99){float q=fract(vUV.x*4.)-.5; gon=exp(-sq((length(vec2(q*1.5,(v-.42)*1.6))-.26)*15.));}
  vec3 c=mix(uC0,uC1,.35+.5*fr)*(.10+.95*fr)+uC2*(can*.20+fine*.10+rim*.46+spot*.9+gon*.55)+uC1*.10*(1.-v); c=hueR(c,uHue);
  float al=clamp(.10+.62*fr+rim*.24,0.,1.)*smoothstep(0.,.18,uOpen[0]); o=safe(vec4(c*al*1.25*uFade,al*.42*uFade));}`;

/* 빛나는 구: 궤도의 중심, 크리스털과 눈 결정의 핵 */
const CORE_VS = HEAD + U3 + `layout(location=0) in vec2 aQ; uniform vec4 uCore; out vec2 vQ; void main(){vec4 w=uM*vec4(0,0,uCore.y,1.);vec4 c=uVP*w;c.xy+=aQ*uCore.x*vec2(uVP[0][0],uVP[1][1]);gl_Position=c;vQ=aQ;}`;
const CORE_FS = HEAD + U3 + `in vec2 vQ; out vec4 o; uniform vec4 uCore; uniform vec3 uA,uB;
void main(){float r=length(vQ)*3.2; float body=smoothstep(1.02,.94,r); vec3 n=vec3(vQ*3.2,sqrt(max(1.-r*r,0.)));
  float pl=fbm(n.xy*2.6/(n.z+.55)+uT*.12+fbm(n.xy*4.-uT*.2)); vec3 s=mix(uA,uB,smoothstep(.25,.75,pl))*(1.1+2.6*sq(pl))*(.55+.6*n.z);
  float g=pw(max(1.-r/3.2,0.),3.)*.85+exp(-abs(r-1.)*9.)*.35; vec3 c=s*body*uCore.z+hueR(uB,0.)*g*uCore.w; c=hueR(c,uHue); o=safe(vec4(c*uFade,body*step(.01,uCore.z)*uFade));}`;

/* 떠다니는 입자 */
const SPR_VS = HEAD + U3 + `layout(location=0) in vec2 aQ; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iC; out vec2 vQ; out vec4 vC; flat out float vK; flat out float vBl;
void main(){vec4 c=uVP*vec4(iA.xyz,1.);float r=iB.x;vec2 q=aQ*vec2(iB.y,1.);q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;c.xy+=q*iA.w*vec2(uVP[0][0],uVP[1][1]);gl_Position=c;vQ=aQ;vC=vec4(hueR(iC.rgb,uHue),iC.a);vK=iB.z;vBl=iB.w;}`;
const SPR_FS = HEAD + `in vec2 vQ; in vec4 vC; flat in float vK,vBl; out vec4 o; uniform float uFade;
void main(){vec2 q=vQ*1.25;float r=length(q),a=0.,g=1.,b=.03+vBl*.55;
  if(vK<.5){float w=.46*pw(max(sin(3.14159*pw(clamp((q.y+1.)*.5,0.,1.),.72)),0.),.8);a=smoothstep(b,-b,abs(q.x)-w)*smoothstep(1.+b,1.-b,abs(q.y));g=.55+.65*clamp(.5+q.y*.5+q.x*.35,0.,1.);}
  else if(vK<1.5){a=exp(-r*r*mix(9.,3.4,vBl))+.6*exp(-r*r*60.);}
  else if(vK<2.5){a=smoothstep(b,0.,abs(r-.82))*.75+exp(-dot(q-vec2(-.3,.3),q-vec2(-.3,.3))*30.)*.7+.05*step(r,.82);}
  else if(vK<3.5){float an=atan(q.y,q.x),k=cos(an*3.);a=smoothstep(.10+b,.0,abs(sin(an*3.))*r)*smoothstep(1.,.3,r)+.5*exp(-r*r*30.)+.0*k;}
  else {float an=atan(q.y-.1,q.x);float fan=pw(.5+.5*cos(an*14.),7.)*smoothstep(1.,.15,r)*step(-.05,q.y);a=fan*.9+smoothstep(.05,.0,abs(q.x))*step(-.95,q.y)*step(q.y,.05)*.8+exp(-dot(q-vec2(0,-.95),q-vec2(0,-.95))*90.);}
  a*=vC.a*uFade; if(a<.002)discard; float sol=vK<.5?1.:0.; o=safe(vec4(vC.rgb*g*a,a*sol));}`;

const FULL_VS = `#version 300 es
out vec2 vU; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vU=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const BG_FS = HEAD + `in vec2 vU; out vec4 o; uniform vec3 uGlow; uniform vec2 uAsp,uCtr; uniform float uB,uT,uHue;
void main(){vec2 p=(vU-.5-uCtr)*uAsp;float r=length(p);vec3 g=hueR(uGlow,uHue);float hz=fbm(p*1.7+vec2(uT*.02,-uT*.03));
  vec3 c=vec3(.0035,.0036,.0046)+g*(.040*exp(-r*r*3.4)+.009*exp(-r*1.6))*uB*(.55+.9*hz); o=safe(vec4(c,1.));}`;
const DOWN_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uS; uniform vec2 uPx; uniform float uK;
vec3 s(float x,float y){return texture(uS,vU+vec2(x,y)*uPx).rgb;}
void main(){vec3 a=s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.),b=s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.),c=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.),d=s(0.,0.);
  vec3 r=a*.03125+b*.0625+c*.125+d*.125; if(uK>0.){r=min(r,vec3(12.));float l=max(r.r,max(r.g,r.b));r*=smoothstep(.30,1.35,l);} o=vec4(max(r,0.),1.);}`;
const UP_FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uS; uniform vec2 uPx; uniform float uK;
void main(){vec3 r=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=float((2-abs(x))*(2-abs(y)));r+=texture(uS,vU+vec2(x,y)*uPx).rgb*w;}o=vec4(r/16.*uK,1.);}`;
const OUT_FS = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D uS,uBl; uniform float uT,uBloom,uEv; uniform vec2 uRes;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=vU-.5;float d=dot(q,q);vec2 s=q*d*.0026;vec3 c=vec3(texture(uS,vU+s).r,texture(uS,vU).g,texture(uS,vU-s).b)+texture(uBl,vU).rgb*uBloom;
  c*=uEv*(1.-smoothstep(.12,.62,d)*.72);c=aces(c*.92);c=pow(max(c,0.),vec3(1./2.2));c+=(h21(vU*uRes+fract(uT)*61.)-.5)*.010;o=vec4(c,1.);}`;

/* ═══════════════════ 엔진 ═══════════════════ */
function create(canvas, opt = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  if (!gl) return null;
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  const FMT = hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  const maxS = hdr ? (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] : gl.getParameter(gl.MAX_SAMPLES);

  const progs = {};
  function prog(name, vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return progs[name] = { p, u };
  }
  try {
    prog('petal', PETAL_VS, PETAL_FS); for (const m of ['stamen', 'dandel', 'tent', 'ring']) prog(m, LINE_VS(m), LINE_FS);
    prog('glass', GLASS_VS, GLASS_FS); prog('bell', BELL_VS, BELL_FS); prog('core', CORE_VS, CORE_FS); prog('spr', SPR_VS, SPR_FS);
    prog('bg', FULL_VS, BG_FS); prog('down', FULL_VS, DOWN_FS); prog('up', FULL_VS, UP_FS); prog('out', FULL_VS, OUT_FS);
  } catch (e) { console.warn('3D를 시작하지 못해 2D로 표시합니다.', e.message); return null; }

  /* ── 버퍼 만들기 ── */
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
  /* attrs: [위치, 개수, 간격(실수), 시작(실수), 인스턴스 여부] */
  function mesh(parts, idx) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const bs = [];
    for (const { data, attrs, stride, inst, dyn } of parts) { const b = buf(data, gl.ARRAY_BUFFER, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); bs.push(b); for (const [l, n, o] of attrs) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, o * 4); if (inst) gl.vertexAttribDivisor(l, 1); } }
    if (idx) buf(idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { v, bs, n: idx ? idx.length : 0 };
  }
  function grid(nu, nv, u0 = -1, u1 = 1) { const p = [], q = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(mix(u0, u1, i / nu), j / nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; q.push(a, a + 1, b, a + 1, b + 1, b); } return [new Float32Array(p), new Uint16Array(q)]; }
  function strip(n) { const p = [], q = []; for (let i = 0; i <= n; i++) p.push(i / n, -1, i / n, 1); for (let i = 0; i < n; i++) { const a = i * 2; q.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } return [new Float32Array(p), new Uint16Array(q)]; }

  const R = rng(20260513), M = {};
  { /* 꽃잎 */
    const [g, gi] = grid(24, 28);
    /* 닫혔을 때 꽃잎 끝이 한가운데 한 점에 모이도록 말리는 각을 찾습니다 */
    const closeCurl = p => { let lo = -2.6, hi = 0; for (let k = 0; k < 30; k++) { const c = (lo + hi) / 2; let r = p.r * .4; for (let i = 0; i < 24; i++) { const v = (i + .5) / 24; r += Math.sin(p.a0 * D2R + c * v * v) * p.Lc / 24; } if (r > .010) hi = c; else lo = c; } return (lo + hi) / 2; };
    const pack = L => { const a = new Float32Array(L.length * 21); L.forEach((p, i) => a.set([p.az, p.layer, p.s, p.r, p.L, p.W, p.cup, p.ruf, p.a0 * D2R, p.a1 * D2R, p.sep ? p.c0 * D2R : closeCurl(p), p.c1 * D2R, p.p, p.q, p.te, p.rd, p.wr, p.tl, p.lip * D2R, p.ord, p.Lc], i * 21)); return a; };
    const vao = (L) => ({ ...mesh([{ data: g, attrs: [[0, 2, 0]], stride: 2 }, { data: pack(L), attrs: [[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 4, 12], [5, 4, 16], [6, 1, 20]], stride: 21, inst: 1 }], gi), c: L.length });
    M.sepal = vao(Array.from({ length: SEPAL.n }, (_, i) => ({ ...SEPAL, sep: 1, ord: 1.15, Lc: SEPAL.L * .66, layer: 0, az: i / SEPAL.n * TAU + .3, s: R() })));
    for (const k of [0, 1, 4]) {
      const L = [];
      if (k === 4) for (let i = 0; i < ROSE_N; i++) { const p = rosePetal(i, R); L.push({ ...p, ord: 1 - i / ROSE_N, Lc: p.L * .66 }); }
      else PETALS[k].forEach((c, l) => { for (let i = 0; i < c.n; i++) L.push({ ...c, ord: (PETALS[k].length - 1 - l) / (PETALS[k].length - 1), Lc: c.L * .66, layer: l, az: (i / c.n) * TAU + l * 1.17 + (R() - .5) * .16, L: c.L * (.95 + R() * .10), W: c.W * (.93 + R() * .14), a1: c.a1 + (R() - .5) * 3, s: R() }); });
      M['petal' + k] = vao(L);
    }
  }
  const lineMesh = (seg, rows) => { const [s, i] = strip(seg), w = 12, a = new Float32Array(rows.length * w); rows.forEach((r, k) => a.set(r, k * w)); return { ...mesh([{ data: s, attrs: [[0, 2, 0]], stride: 2 }, { data: a, attrs: [[1, 4, 0], [2, 4, 4], [3, 4, 8]], stride: w, inst: 1 }], i), c: rows.length }; };
  { /* 꽃술 */
    const r = (n, rad, len, tilt) => Array.from({ length: n }, (_, i) => { const a = i * GOLD, k = Math.sqrt((i + .5) / n); return [a, tilt * (.3 + .7 * k), len * (.75 + R() * .45), rad * k, R(), 0, 0, 0, 0, 0, 0, 0]; });
    M.stamen0 = lineMesh(8, r(46, .10, .34, .85)); M.stamen1 = lineMesh(8, r(90, .24, .30, 1.05));
  }
  { /* 민들레: 씨앗 190개, 갓털 15가닥씩 */
    const N = 190, rows = []; for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, q = Math.sqrt(1 - y * y), a = i * GOLD, s = R(), d = [Math.cos(a) * q, y, Math.sin(a) * q, s]; rows.push([...d, 0, 0, 0, 0, 0, 0, 0, 0]); for (let k = 0; k < 15; k++) rows.push([...d, 1, k / 15 * TAU + s * 6, .30 * (.8 + R() * .35), 0, 0, 0, 0, 0]); }
    M.dandel = lineMesh(3, rows);
  }
  { /* 해파리 촉수와 입팔 */
    const rows = []; for (let i = 0; i < 34; i++) rows.push([i / 34 * TAU + R() * .1, 0, 1.45 + R() * .85, R(), .97, .55 + R() * .6, .5, 0, 0, 0, 0, 0]); for (let i = 0; i < 7; i++) rows.push([i / 7 * TAU, 0, 1.15 + R() * .35, R(), .26, .45, .1, 1, 0, 0, 0, 0]);
    M.tent = lineMesh(36, rows); const [g, gi] = grid(96, 34, 0, 1); M.bell = mesh([{ data: g, attrs: [[0, 2, 0]], stride: 2 }], gi);
  }
  { /* 궤도 */
    const C = [lin('#ffd35a'), lin('#57d2ff'), lin('#a784ff'), lin('#ff8a5c'), lin('#7af0d2'), lin('#ffb45a'), lin('#6f8cff')];
    M.ring = lineMesh(220, [[.62, 1.25, .2, .115, 0, 0, 2, 15], [.92, 1.05, 1.35, .078, 0, .10, 2, 17], [1.20, 1.32, 2.55, .058, 0, .22, 3, 21], [1.46, .92, 3.75, .044, 0, .36, 3, 24], [1.70, 1.18, 5.05, .034, 0, .50, 4, 28], [1.06, .62, .9, .070, 0, .16, 2, 11], [1.58, 1.42, 1.9, .039, 0, .44, 3, 15]].map((r, i) => [...r, ...C[i], 0]));
  }
  { /* 유리 조각: 육각 기둥에 양끝이 뾰족한 결정 */
    const P = [], ring = (z, r) => Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU) * r, Math.sin(i / 6 * TAU) * r, z]);
    const tri = (a, b, c, e) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; [a, b, c].forEach((p, i) => P.push(...p, ...n.map(x => x / l), i === 0 ? 1 : e[0], i === 1 ? 1 : e[1], i === 2 ? 1 : e[2])); };
    const build = (z0, r0, z1, r1) => { P.length = 0; const A = ring(z0, r0), B = ring(z1, r1), t0 = [0, 0, 0], t1 = [0, 0, 1]; for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(t0, A[j], A[i], [0, 0, 0]); tri(A[i], A[j], B[j], [0, 1, 0]); tri(A[i], B[j], B[i], [0, 0, 1]); tri(B[i], B[j], t1, [0, 0, 0]); } return new Float32Array(P); };
    const gm = (geo, rows) => { const a = new Float32Array(rows.length * 12); rows.forEach((r, i) => a.set(r, i * 12)); return { ...mesh([{ data: geo, attrs: [[0, 3, 0], [1, 3, 3], [2, 3, 6]], stride: 9 }, { data: a, attrs: [[3, 4, 0], [4, 4, 4], [5, 4, 8]], stride: 12, inst: 1 }]), n: geo.length / 9, c: rows.length }; };
    /* 크리스털: 방위각, 벌어지는 각, 길이, 밑동 거리 | 굵기, 납작함, 비틀림, 색 | 겹, 씨앗값 */
    const C = []; [[9, 86, 1.34, .30, .155, 0], [9, 66, 1.22, .26, .140, 1], [7, 46, 1.06, .20, .125, 2], [5, 25, .92, .14, .115, 3], [1, 0, .86, .04, .135, 3]].forEach(([n, t, l, b, w, k], j) => { for (let i = 0; i < n; i++) C.push([(i / n) * TAU + j * .62 + (R() - .5) * .22, (t + (R() - .5) * 13) * D2R, l * (.78 + R() * .42), b, w * (.8 + R() * .45), 1, R() * 3, R(), k, R(), 0, 0]); });
    for (let i = 0; i < 16; i++) C.push([R() * TAU, (30 + R() * 66) * D2R, .34 + R() * .34, .22, .05 + R() * .035, 1, R() * 3, R(), 1 + Math.floor(R() * 2), R(), 0, 0]);
    M.crystal = gm(build(.16, .82, .70, 1), C);
    /* 눈 결정: x, y, 방향, 길이 | 굵기, 납작함, 비틀림, 색 | 자라는 순서, 씨앗값, 0, 높이 */
    const F = [], arm = (ax, x, y, d, l, w, o, z = 0) => { const c = Math.cos(ax), s = Math.sin(ax); F.push([x * c - y * s, x * s + y * c, d + ax, l, w, .62, 0, R(), o, R(), 0, z]); };
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + Math.PI / 6; arm(a, .10, 0, 0, 1.58, .040, 0, .012);
      [[.34, .30, .024], [.56, .52, .026], [.80, .47, .024], [1.03, .36, .021], [1.24, .23, .018]].forEach(([p, l, w], i) => { for (const s of [-1, 1]) { arm(a, p, 0, s * Math.PI / 3, l, w, .16 + i * .10); if (l > .3) for (const [f, m] of [[.42, .15], [.68, .11]]) for (const q of [-1, 1]) arm(a, p + Math.cos(Math.PI / 3) * l * f, s * Math.sin(Math.PI / 3) * l * f, s * Math.PI / 3 + q * Math.PI / 3, m, .013, .40 + i * .08); } });
      const h = r => { const x0 = r, x1 = r * Math.cos(TAU / 6), y1 = r * Math.sin(TAU / 6); arm(a, x0, 0, Math.atan2(y1, x1 - x0), r, r > .3 ? .020 : .030, r > .3 ? .12 : 0, -.006); }; h(.22); h(.42); }
    M.snow = gm(build(.05, 1, .95, 1), F);
  }
  M.quad = mesh([{ data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), attrs: [[0, 2, 0]], stride: 2 }], new Uint16Array([0, 1, 2, 1, 3, 2]));
  const MAXP = opt.dust ?? (opt.mobile ? 110 : 190),   // 떠다니는 입자 수
    SP = new Float32Array(MAXP * 12);
  M.spr = mesh([{ data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), attrs: [[0, 2, 0]], stride: 2 }, { data: SP, attrs: [[1, 4, 0], [2, 4, 4], [3, 4, 8]], stride: 12, inst: 1, dyn: 1 }], new Uint16Array([0, 1, 2, 1, 3, 2]));
  const empty = gl.createVertexArray();

  /* ── 화면 크기와 그리는 곳 ── */
  let W = 0, H = 0, cssW = 0, cssH = 0, dpr = 1, q = opt.mobile ? .8 : 1, T = {}, chain = [];
  const maxDpr = opt.mobile ? 2 : 2;
  function tex(w, h) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, FMT[0], w, h, 0, FMT[1], FMT[2], null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  function drop() { for (const c of [T.scene, ...chain]) if (c) { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); } if (T.ms) { gl.deleteFramebuffer(T.ms); gl.deleteRenderbuffer(T.rc); gl.deleteRenderbuffer(T.rd); } T = {}; chain = []; }
  function resize() {
    cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight; dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * q;
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr)); if (w === W && h === H && T.scene) return; W = w; H = h; canvas.width = W; canvas.height = H; drop();
    T.scene = tex(W, H); T.ms = gl.createFramebuffer(); T.rc = gl.createRenderbuffer(); T.rd = gl.createRenderbuffer(); const s = Math.min(4, maxS || 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, T.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, FMT[0], W, H); gl.bindRenderbuffer(gl.RENDERBUFFER, T.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.rd);
    let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); chain.push(tex(a, b)); }
  }

  /* ── 상태 ── */
  const open = new Float32Array(8), vel = new Float32Array(8), inner = new Float32Array(8);
  let cur = 0, next = -1, show = 1, showV = 0, t = 0, blow = 0, droop = 0, sway = [0, 0], follow = 1, room = 0, parts = [], acc = 0, slow = 0, fast = 0, lost = false, hueC = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); // 그래픽이 끊기면 script.js가 2D 그림으로 이어받습니다
  /* 임계 감쇠 스프링: 중간에 방향이 바뀌어도 속도가 끊기지 않습니다 */
  const spring = (x, v, to, resp, dt) => { const w = TAU / resp; const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { v += (w * w * (to - x) - 2 * w * v) * h; x += v * h; } return [x, v]; };

  const KIND = { petal: 0, spark: 1, bubble: 2, snow: 3, seed: 4 };
  function spawn(n, o = {}) {
    const ob = OBJECTS[cur], k = KIND[ob.sprite], c = [lin(ob.c1), lin(ob.c2)]; const hw = view.hw * 1.15, hh = view.hh * 1.1;
    for (let i = 0; i < n && parts.length < MAXP; i++) {
      const z = o.burst ? -1 + Math.random() * 3.4 : -2.6 + Math.pow(Math.random(), 1.5) * 6.0, near = smooth(1.7, 3.3, z), a = Math.random() * TAU, m = Math.random(), sp = o.burst ? .9 + Math.random() * 2.4 : 0;
      const col = c[0].map((x, j) => mix(x, c[1][j], m)), base = k === 0 ? .055 + Math.random() * .085 : k === 1 ? .018 + Math.random() * .030 : k === 2 ? .018 + Math.pow(Math.random(), 2) * .075 : k === 3 ? .025 + Math.random() * .045 : .07 + Math.random() * .07;
      parts.push({ k, z, near, x: o.burst ? Math.cos(a) * .4 : (Math.random() * 2 - 1) * hw, y: o.burst ? Math.sin(a) * .4 : o.fall ? hh * (.4 + Math.random() * .8) : -hh * (1 + Math.random() * .15), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + (o.burst ? .5 : 0), r: Math.random() * TAU, vr: (Math.random() - .5) * 1.4, f: Math.random() * TAU, vf: .6 + Math.random() * 1.5, s: base * (1 + near * 1.1), bl: near * (k === 2 ? .25 : .9), a: 0, am: (k === 0 ? .92 : k === 1 ? 1.6 : k === 2 ? .8 : k === 3 ? .95 : .7) * mix(1, .30, near) * (z < -1.4 ? .55 : 1), life: 5 + Math.random() * 6, age: 0, col: col.map(x => x * (k === 0 ? 1.1 : 1.5)), w: Math.random() * TAU });
    }
  }
  function scatter() { const n = Math.round(MAXP * (opt.calm ? .12 : .34)), at = parts.length; spawn(n); for (let i = at; i < parts.length; i++) { const p = parts[i]; p.x = (Math.random() * 2 - 1) * view.hw * 1.1; p.y = (Math.random() * 2 - 1) * view.hh * 1.05; p.vy = Math.random() * .2; p.age = Math.random() * 2; } }
  function stepParts(dt, bloom, wither) {
    if (!parts.length) scatter();
    const hw = view.hw * 1.3, hh = view.hh * 1.25; acc += dt * (opt.calm ? .25 : 1) * (3.0 + bloom * 13); while (acc > 1) { acc -= 1; spawn(1, wither ? { fall: 1 } : {}); }
    const up = OBJECTS[cur].kind === 'snow' ? -.22 : OBJECTS[cur].kind === 'jelly' ? .34 : mix(-.30, .30, smooth(.1, .4, bloom));
    parts = parts.filter(p => {
      p.age += dt; p.w += dt * (.6 + p.f * .06); const g = up * (.6 + .4 * Math.sin(p.f * 3)) - (wither ? .35 : 0);
      p.vx += (Math.sin(p.w) * .16 - p.vx * .9) * dt * 1.2; p.vy += (g - p.vy) * dt * (p.age < 1.2 ? .55 : 1.1); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.f += p.vf * dt;
      const end = p.age > p.life ? 0 : 1, sp = p.k === 1 ? .7 + .5 * Math.sin(p.f * 3) : 1; p.a += (p.am * end * sp - p.a) * Math.min(1, dt * 2.6); return p.age < p.life + 1.6 && Math.abs(p.x) < hw + 1 && Math.abs(p.y) < hh + 1.4;
    });
    parts.sort((a, b) => a.z - b.z); parts.forEach((p, i) => SP.set([p.x, p.y, p.z, p.s, p.r, p.k === 0 ? .25 + .75 * Math.abs(Math.cos(p.f)) : 1, p.k, p.bl, ...p.col, p.a], i * 12));
  }

  /* 한 겹이 차지하는 바깥 반지름: 바로 바깥 겹에 드리우는 그늘을 계산할 때 씁니다 */
  const ROSE_MID = Array.from({ length: 8 }, (_, j) => rosePetal(Math.min(ROSE_N - 1, Math.round((j + .3) / 8 * ROSE_N)), () => 0));
  function profile(c, o) { const a0 = mix(c.a0, c.a1, o) * D2R, cu = mix(-95, c.c1, smooth(.15, 1, o)) * D2R, L = c.L * mix(.66, 1, o); let r = c.r * (.4 + .6 * o), m = r; for (let i = 0; i < 8; i++) { const v = (i + .5) / 8; r += Math.sin(a0 + cu * v * v) * L / 8; m = Math.max(m, r); } return m; }

  /* ── 카메라와 자세 ── */
  const FOV = 34 * D2R, view = { hw: 2, hh: 2, d: 6.4 }, VP = new Float32Array(16), MM = new Float32Array(16), eye = [0, 0, 6.4];
  function camera() { const asp = cssW / cssH, k = Math.tan(FOV / 2); view.d = Math.max(1.96, 1.80 / asp) / k; view.hh = view.d * k; view.hw = view.hh * asp; eye[2] = view.d; const n = .5, f = view.d + 12, y = 1 / k; VP.fill(0); VP[0] = y / asp; VP[5] = y; VP[10] = (f + n) / (n - f); VP[11] = -1; VP[14] = (2 * f * n) / (n - f) + ((f + n) / (n - f)) * -view.d; VP[15] = view.d; }
  function pose(rx, ry, rz, s, x, y) { const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz); MM.set([c * e * s, (b * d * e + a * f) * s, (-a * d * e + b * f) * s, 0, -c * f * s, (-b * d * f + a * e) * s, (a * d * f + b * e) * s, 0, d * s, -b * c * s, a * c * s, 0, x, y, 0, 1]); }

  function use(name) { const g = progs[name]; gl.useProgram(g.p); return g.u; }
  function common(u) { const o = OBJECTS[cur]; gl.uniformMatrix4fv(u.uVP, false, VP); u.uM && gl.uniformMatrix4fv(u.uM, false, MM); u.uEye && gl.uniform3fv(u.uEye, eye); u.uT && gl.uniform1f(u.uT, t); u.uHue && gl.uniform1f(u.uHue, hueC); u.uFade && gl.uniform1f(u.uFade, smooth(0, .8, show)); u.uC0 && gl.uniform3fv(u.uC0, lin(o.c0)); u.uC1 && gl.uniform3fv(u.uC1, lin(o.c1)); u.uC2 && gl.uniform3fv(u.uC2, lin(o.c2)); u.uOpen && gl.uniform1fv(u.uOpen, open); u.uKey && gl.uniform3fv(u.uKey, [-.46, .62, .636]); u.uRes && gl.uniform2f(u.uRes, W, H); u.uPx && gl.uniform1f(u.uPx, dpr * Math.max(.75, Math.min(cssW, cssH) / 860)); }
  const inst = (m) => { gl.bindVertexArray(m.v); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, m.c); };
  const add = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); };
  const solid = () => { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); };
  function line(name, m, sol = 0) { const u = use(name); common(u); gl.uniform1f(u.uSolid, sol); u.uBlow && gl.uniform1f(u.uBlow, blow); add(); inst(m); }
  function core(size, z, body, glow, a, b) { const u = use('core'); common(u); gl.uniform4f(u.uCore, size, z, body, glow); gl.uniform3fv(u.uA, lin(a)); gl.uniform3fv(u.uB, lin(b)); add(); gl.bindVertexArray(M.quad.v); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); }
  function sprites(from, to) { if (to <= from) return; const u = use('spr'); common(u); add(); gl.bindVertexArray(M.spr.v); gl.bindBuffer(gl.ARRAY_BUFFER, M.spr.bs[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, SP, from * 12, (to - from) * 12); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, to - from); }

  function draw(bloom) {
    const o = OBJECTS[cur], B = open[0] * show;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    let u = use('bg'); gl.uniform3fv(u.uGlow, lin(o.glow)); gl.uniform2f(u.uAsp, cssW / Math.min(cssW, cssH), cssH / Math.min(cssW, cssH)); gl.uniform2f(u.uCtr, MM[12] / view.hw * .5, MM[13] / view.hh * .5); gl.uniform1f(u.uB, .35 + .9 * B); gl.uniform1f(u.uT, t); gl.uniform1f(u.uHue, hueC); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); let mid = parts.findIndex(p => p.z > .3); if (mid < 0) mid = parts.length; const spr = SP.slice(0, parts.length * 12); sprites(0, mid);

    if (o.kind === 'petal') {
      solid(); u = use('petal'); common(u); const lay = PETALS[cur], n = lay ? lay.length : 8;
      for (let i = 0; i < 8; i++) { const j = i + 1; inner[i] = j >= n ? .02 : profile(lay ? lay[j] : ROSE_MID[j], open[j]); }
      gl.uniform1fv(u.uIn, inner); gl.uniform1f(u.uDroop, droop); gl.uniform1f(u.uKeyI, o.key); const k = PETAL_LOOK[cur]; gl.uniform1f(u.uSheen, k.sheen); gl.uniform1f(u.uVein, k.vein); gl.uniform1f(u.uThin, k.thin); gl.uniform1f(u.uDeep, k.deep); gl.uniform3fv(u.uAmb, k.amb); gl.uniform3fv(u.uRim, k.rim); gl.uniform2fv(u.uTip, k.tip);
      inst(M['petal' + cur]); if (cur !== 1) { ['uC0', 'uC1', 'uC2'].forEach((n, i) => gl.uniform3fv(u[n], lin(SEPAL_COLOR[i]))); gl.uniform1f(u.uHue, 0); gl.uniform3fv(u.uRim, [.10, .16, .05]); gl.uniform2f(u.uTip, .5, 1.1); inst(M.sepal); }
      if (cur !== 4) line('stamen', cur === 1 ? M.stamen1 : M.stamen0, .85); if (cur === 1) core(.34 * smooth(.3, 1, open[2]), .16, .9, .28, '#8a6a12', '#ffd76a'); else if (cur === 0) core(.30 * smooth(.4, 1, open[3]), .12, 0, .42, '#ff9a3c', '#ffc46a');
    } else if (o.kind === 'crystal' || o.kind === 'snow') {
      solid(); u = use('glass'); common(u); gl.uniform1f(u.uSnow, o.kind === 'snow' ? 1 : 0); const m = o.kind === 'snow' ? M.snow : M.crystal; gl.bindVertexArray(m.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, m.c);
      if (o.kind === 'snow') core(.62 * open[0], .03, 0, .55, '#9fd0ff', '#cfe8ff'); else core(.95 * open[0], .10, 0, .55, '#a98bff', '#d9a6ff');
    } else if (o.kind === 'dandel') { core(.42 * mix(.7, 1, open[0]), 0, .85, .50, '#6b4a16', '#e7b35c'); line('dandel', M.dandel); }
    else if (o.kind === 'jelly') {
      add(); line('tent', M.tent); for (const k of [.52, 1]) { u = use('bell'); common(u); gl.uniform1f(u.uIn, k); add(); gl.bindVertexArray(M.bell.v); gl.enable(gl.CULL_FACE); for (const f of [gl.FRONT, gl.BACK]) { gl.cullFace(f); gl.drawElements(gl.TRIANGLES, M.bell.n, gl.UNSIGNED_SHORT, 0); } gl.disable(gl.CULL_FACE); }
    } else if (o.kind === 'orbit') { gl.depthMask(true); core(.86 * mix(.55, 1, open[0]), 0, 1.0, .95, '#ff5a0a', '#ffd06a'); line('ring', M.ring); }
    SP.set(spr); sprites(mid, parts.length); gl.depthMask(true);

    /* 뒤처리: 빛 번짐, 톤 맞춤 */
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0); u = use('down'); gl.uniform1i(u.uS, 0); let src = T.scene; chain.forEach((c, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(u.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(u.uK, i === 0 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); src = c; });
    u = use('up'); gl.uniform1i(u.uS, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length - 1; i > 0; i--) { const a = chain[i], b = chain[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(u.uPx, 1 / a.w, 1 / a.h); gl.uniform1f(u.uK, .86); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); u = use('out'); gl.uniform1i(u.uS, 0); gl.uniform1i(u.uBl, 1); gl.uniform1f(u.uT, t); gl.uniform1f(u.uBloom, .10); gl.uniform1f(u.uEv, 1.06); gl.uniform2f(u.uRes, W, H); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, chain[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.scene.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  resize(); let dirty = false; addEventListener('resize', () => { dirty = true; });

  return {
    names: OBJECTS.map(o => o.name),
    get index() { return next >= 0 ? next : cur; },
    set(i) { i = ((i % 8) + 8) % 8; if (i === cur && next < 0) return; next = i; },
    jump(i) { cur = i; next = -1; show = 1; showV = 0; parts = []; },   // 접었다 펴는 동작 없이 바로 바꾸기
    get lost() { return lost || gl.isContextLost(); },
    /* 입자를 한꺼번에: rising이면 가운데에서 터지고, 아니면 위에서 떨어집니다 */
    burst(n, rising = true) { spawn(n, rising ? { burst: 1 } : { fall: 1 }); },
    /* 오브젝트 중심이 화면의 어디에 있는지(px) */
    center: () => [cssW / 2 * (1 + MM[12] / view.hw), cssH / 2 * (1 - MM[13] / view.hh)],
    /* 처음 바꿀 때 멈칫하지 않도록 로딩 중에 여덟 가지를 한 번씩 그려 둡니다 */
    warm(limit = 900) { const t0 = performance.now(), keep = cur; camera(); pose(-.4, 0, 0, 1, 0, 0); open.fill(.9); for (let i = 0; i < 8 && performance.now() - t0 < limit; i++) { cur = i; draw(1); } cur = keep; open.fill(0); vel.fill(0); show = 0; showV = 0; parts = []; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(.0235, .0235, .0275, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    /* s: { bloom 0~1, dt 초, time 빠르기, hue 색 각도, px·py 기울기 -1~1, follow 따라오는 거리, room 아래쪽 비우기 0~1, wither 지는 중 } */
    render(s) {
      if (lost) return; if (dirty) { dirty = false; resize(); } const dt = Math.min(s.dt, .05); t += dt * (s.time ?? 1); camera();
      /* 오브젝트를 바꿀 때 접혔다가 새로 피어납니다 */
      if (next >= 0) { [show, showV] = spring(show, showV, 0, .34, dt); if (show < .04) { cur = next; next = -1; show = 0; showV = 0; open.fill(0); vel.fill(0); parts = []; } } else [show, showV] = spring(show, showV, 1, .62, dt);
      const o = OBJECTS[cur], n = o.kind === 'petal' ? (PETALS[cur] ? PETALS[cur].length : 8) : 4, b = s.bloom * smooth(0, .9, show);
      for (let i = 0; i < 8; i++) { const d = Math.min(i, n - 1) / Math.max(1, n - 1) * .26, to = clamp((b - d) / (1 - d)); [open[i], vel[i]] = spring(open[i], vel[i], to, .42 + i * .035, dt); open[i] = clamp(open[i], 0, 1.04); }
      hueC += (((s.hue * D2R - hueC + Math.PI) % TAU + TAU) % TAU - Math.PI) * Math.min(1, dt * 3.2);
      blow += ((s.wither && s.bloom < .5 ? 1 : 0) * clamp(1 - s.bloom * 1.7) - blow) * Math.min(1, dt * (s.wither ? 1.1 : 2.4)); droop += ((s.wither ? .5 : 0) - droop) * Math.min(1, dt * 1.8);
      sway[0] += (s.px - sway[0]) * Math.min(1, dt * 4.5); sway[1] += (s.py - sway[1]) * Math.min(1, dt * 4.5);
      follow += ((s.follow ?? 1) - follow) * Math.min(1, dt * 4); room += ((s.room ?? 0) - room) * Math.min(1, dt * 2.6);
      const calm = opt.calm ? .25 : 1, k = mix(.86, 1, show) * (1 - .15 * room), sx = Math.sin(t * .31) * .07 * calm, sy = Math.sin(t * .23 + 1) * .05 * calm;
      const X = sway[0] * view.hw * .24 * follow, Y = -sway[1] * view.hh * .18 * follow + .30 * room * Math.max(1, view.hh / 2.2);
      const tx = sway[0] / Math.max(1, follow * .6), ty = sway[1] / Math.max(1, follow * .6);     // 멀리 따라갈 때는 덜 돌아갑니다
      if (o.kind === 'jelly') pose(.20 + ty * .30 + sy, tx * .5 + t * .10 * calm, Math.sin(t * .4) * .06 - tx * .18, k * .98, X * 1.2, .52 + Math.sin(t * 1.5 - .6) * .05 + Y);
      else if (o.kind === 'dandel') pose(.25 + ty * .5, tx * .8 + t * .09 * calm, .1, k, X, .10 + Y);
      else if (o.kind === 'orbit') pose(-.42 + ty * .5 + sy, tx * .7 + sx, t * .02, k * .96, X, .08 + Y);
      else if (o.kind === 'snow') pose(-.30 + ty * .55 + sy, .16 + tx * .75 + sx * 1.6, t * .045 * calm, k * .98, X, .10 + Y);
      else { const f = smooth(.05, .72, open[0]); pose(mix(-1.22, -.42, f) + ty * .55 + sy, .10 + tx * .75 + sx, t * .035 * calm, k * mix(1.75, cur === 4 ? .97 : .90, f), X, mix(-.92, .06, f) + Y); }
      stepParts(dt * (s.time ?? 1), s.bloom * show, s.wither); draw(s.bloom);
      /* 기기가 버거워하면 해상도를 낮추고, 여유가 있으면 되돌립니다 */
      if (!opt.fixed) { if (s.dt > .030) { slow += 1; fast = 0; } else { slow = Math.max(0, slow - .5); fast += s.dt < .019 ? 1 : 0; } if (slow > 45 && q > .5) { q = Math.max(.5, q * .82); slow = 0; dirty = true; } else if (fast > 240 && q < 1 && !opt.mobile) { q = Math.min(1, q * 1.2); fast = 0; dirty = true; } }
    },
    info: () => ({ W, H, q, hdr, samples: Math.min(4, maxS || 0), parts: parts.length }),
  };
}

window.Bloom3D = { create, OBJECTS };
})();
