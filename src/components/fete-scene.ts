// The fete: a striped marquee with the accounts pegged out as bunting. Every flag is one figure.
import * as THREE from "three";

export type Flag = { label: string; v: number; group: number; total: boolean; back: string; gap: boolean };
export type Scene = {
  setValue(i: number, v: number): void; setWrong(flags: Set<number>, groups: Set<number>): void; setScroll(p: number): void;
  onScreen(i: number): { x: number; y: number }; destroy(): void;
};
const CLOTH = ["#e2361f", "#ffb31f", "#f2548a", "#4a1747", "#ff7a2e", "#ffd3dc"], INK = ["#fff", "#2b0f2e", "#2b0f2e", "#fff", "#2b0f2e", "#2b0f2e"];
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.;a*=.5;}return s;}`;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The face of a flag: what it is, and how much. */
function print(label: string, amount: string, ink: string, font: string, total: boolean) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 512;
  const g = c.getContext("2d")!; g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
  const size = label.length > 22 && !amount ? 33 : amount ? 31 : 37; g.font = `600 ${size}px ${font.split("|")[1]}`;
  const lines: string[] = []; let cur = "";
  for (const w of label.split(" ")) { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width > 290 - lines.length * 45 && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  let y = 72; for (const l of lines.slice(0, 4)) { g.fillText(l, 192, y); y += size * 1.12; }
  if (amount) {
    let px = 82; do { g.font = `400 ${px}px ${font.split("|")[0]}`; px -= 3; } while (g.measureText(amount).width > 215 && px > 40);
    g.fillText(amount, 192, Math.max(y + px * 0.72, 205));
    if (total) { const w = g.measureText(amount).width, b = Math.max(y + px * 0.72, 205) + 16; g.fillRect(192 - w / 2, b, w, 4); g.fillRect(192 - w / 2, b + 9, w, 4); }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

export function createScene(canvas: HTMLCanvasElement, flags: Flag[], fonts: string, reduced: boolean, pick: (i: number | null, click: boolean) => void): Scene {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders work in plain sRGB
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  const U = { t: { value: 0 }, dusk: { value: 0 } };
  const trash: { dispose(): void }[] = [gl];
  const mat = (vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform> = {}, o: THREE.ShaderMaterialParameters = {}) => {
    const m = new THREE.ShaderMaterial({ uniforms: { ...extra, t: U.t, dusk: U.dusk }, vertexShader, fragmentShader: `uniform float t,dusk;${NOISE}${fragmentShader}`, ...o }); trash.push(m); return m;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { trash.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };
  const WP = `varying vec3 wp;varying vec2 vu;void main(){vu=uv;vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

  // Sky, hills and hedges, seen out of the open side.
  add(new THREE.CylinderGeometry(70, 70, 60, 64, 1, true), mat(WP, `varying vec3 wp;varying vec2 vu;void main(){
    float a=atan(wp.x,-wp.z),y=wp.y; vec3 day=mix(vec3(1.,.83,.45),vec3(1.,.60,.48),smoothstep(0.,26.,y)), nite=mix(vec3(.80,.27,.30),vec3(.18,.06,.21),smoothstep(0.,22.,y));
    vec3 c=mix(day,nite,dusk); float s=exp(-pow(length(vec2(a*18.-3.,y-12.)),2.)*.03); c+=s*vec3(.5,.35,.1)*(1.-dusk);
    float cl=smoothstep(.5,.75,fbm(vec2(a*9.+t*.01,y*.35))); c=mix(c,mix(vec3(1.,.95,.86),vec3(.75,.28,.36),dusk),cl*.5*smoothstep(5.,14.,y));
    for(int i=0;i<3;i++){float f=float(i);float hh=7.5-f*2.4+fbm(vec2(a*(4.+f*3.)+f*9.,1.))*2.6+vn(vec2(a*(70.+f*40.),f))*.9; float k=smoothstep(hh+.12,hh-.12,y);
      vec3 hc=mix(mix(vec3(.93,.55,.38),vec3(.78,.50,.16),f*.5),mix(vec3(.45,.13,.30),vec3(.16,.05,.18),f*.5),dusk); hc*=.88+.22*fbm(vec2(a*160.,y*3.)); c=mix(c,hc,k);}
    gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.BackSide }), 0, 0, 0);

  // Dry grass, mown in stripes, with the marquee's shade on it.
  const ground = add(new THREE.CircleGeometry(70, 64), mat(WP, `varying vec3 wp;varying vec2 vu;void main(){
    vec2 p=wp.xz; float m=smoothstep(-.15,.15,sin(p.x*.9+p.y*.12)); vec3 c=mix(vec3(1.,.74,.27),vec3(1.,.79,.36),m);
    float near=smoothstep(22.,4.,length(p-vec2(0.,8.))); c*=1.-.10*fbm(p*vec2(16.,5.))*near-.04; c*=.97+.06*vn(p*60.)*near;
    float sh=smoothstep(27.,21.,length(p)); c=mix(c,c*vec3(.98,.86,.72),sh*.55);
    float st=smoothstep(.2,.8,.5+.5*sin(atan(p.x,p.y+6.)*28.)); c+=vec3(.07,.05,.01)*st*sh; c+=.06*smoothstep(.55,.8,fbm(p*.7+t*.03))*sh;
    float pop=step(.993,h21(floor(p*2.5)))*smoothstep(.22,.1,length(fract(p*2.5)-.5))*smoothstep(12.,24.,length(p)); c=mix(c,vec3(.89,.18,.12),pop);
    c=mix(c,mix(vec3(.30,.10,.26),vec3(.62,.26,.20),smoothstep(18.,0.,length(p))),dusk*.93); gl_FragColor=vec4(c,1.);}`)); ground.rotation.x = -Math.PI / 2;

  // The canvas roof. Sunlight comes through it; by dusk the bulbs light it from inside.
  const R = 24, EAVE = 5.2, TOP = 15;
  const roof = new THREE.CylinderGeometry(0.2, R, TOP - EAVE, 168, 24, true);
  const pos = roof.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z), k = r / R, a = Math.atan2(x, z); const sag = Math.sin(k * Math.PI) * -1.9 - Math.abs(Math.sin(a * 12)) * 0.45 * Math.sin(k * Math.PI); pos.setY(i, pos.getY(i) + sag); }
  add(roof, mat(`uniform float t;varying vec3 wp;varying vec2 vu;void main(){vu=uv;vec3 q=position;q.y+=sin(uv.x*75.+t*1.3)*.05*sin(uv.y*3.14)+sin(uv.x*31.-t*.8)*.08*sin(uv.y*3.14);vec4 w=modelMatrix*vec4(q,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 wp;varying vec2 vu;void main(){
    float seg=vu.x*24.; float k=mod(floor(seg),2.), e=min(fract(seg),1.-fract(seg)); vec3 c=mix(vec3(1.,.68,.10),vec3(1.,.93,.80),k);
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp))); float weave=.98+.03*vn(vec2(vu.x*700.,vu.y*90.)); float wr=fbm(vec2(vu.x*160.,vu.y*5.));
    float sun=exp(-dot(wp-vec3(7.,11.,-9.),wp-vec3(7.,11.,-9.))*.012); float l=.70+.22*abs(n.y)+.5*sun-.10*wr; l*=1.-.28*smoothstep(.05,.0,e); l*=.86+.14*smoothstep(0.,.3,e);
    vec3 d=c*l*weave+vec3(1.,.75,.3)*sun*.18; float b=.35+.65*pow(max(0.,sin(vu.y*12.+1.)),2.)*(.6+.4*sin(vu.x*150.8)); vec3 nt=c*vec3(.50,.20,.30)*(.55+.55*b)*(1.-.2*wr);
    gl_FragColor=vec4(mix(d,nt,dusk),1.);}`, {}, { side: THREE.DoubleSide }), 0, EAVE + (TOP - EAVE) / 2, 0);
  add(new THREE.CylinderGeometry(R, R, 1.5, 240, 1, true), mat(`uniform float t;varying vec3 wp;varying vec2 vu;void main(){vu=uv;vec3 q=position;q.xz*=1.+.012*sin(uv.x*120.+t*2.)*(1.-uv.y);vec4 w=modelMatrix*vec4(q,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 wp;varying vec2 vu;void main(){float s=vu.x*48.,f=fract(s)-.5;float edge=.42-.42*sqrt(max(0.,1.-4.*f*f));if(vu.y<edge)discard;float k=mod(floor(s/2.),2.);vec3 c=mix(vec3(.89,.21,.12),vec3(1.,.93,.80),k);c*=.82+.2*vu.y;c*=mix(vec3(1.),vec3(1.,.85,.3),step(vu.y,edge+.09));c=mix(c,c*vec3(.45,.18,.28),dusk);gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.DoubleSide }), 0, EAVE - 0.55, 0);

  const pole = mat(WP, `varying vec3 wp;varying vec2 vu;void main(){float s=step(.5,fract(vu.x*2.+wp.y*.42));vec3 c=mix(vec3(1.,.94,.84),vec3(.89,.21,.12),s);float l=.62+.5*sin(vu.x*6.283+1.);c*=clamp(l,.55,1.1);c=mix(c,c*vec3(.45,.2,.3),dusk);gl_FragColor=vec4(c,1.);}`);
  add(new THREE.CylinderGeometry(0.32, 0.36, TOP, 28, 1), pole, 0, TOP / 2, -11);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.22; add(new THREE.CylinderGeometry(0.11, 0.11, EAVE + 0.4, 12), pole, Math.sin(a) * (R - 0.4), EAVE / 2, Math.cos(a) * (R - 0.4)); }
  // Hay bales.
  const hay = mat(WP, `varying vec3 wp;varying vec2 vu;void main(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));float s=vn(vec2(vu.x*14.,vu.y*130.))*.5+vn(vec2(vu.x*60.,vu.y*260.))*.5;vec3 c=mix(vec3(.70,.43,.10),vec3(1.,.78,.36),s);c*=.72+.35*max(n.y,0.)+.16*max(n.x,0.);float b=min(abs(vu.x-.28),abs(vu.x-.72));c=mix(vec3(.75,.16,.12),c,step(.02,b));c=mix(c,c*vec3(.45,.17,.25),dusk);gl_FragColor=vec4(c,1.);}`);
  for (const [x, z, r, y] of [[-8.2, -7, 0.3, 0.55], [-6.4, -8, -0.2, 0.55], [-7.3, -7.5, 0.1, 1.65], [7, -9.5, -0.4, 0.55], [9.2, -8, 0.5, 0.55], [12, -13, 0.2, 0.55], [-13, -12, 0.6, 0.55]]) add(new THREE.BoxGeometry(2.1, 1.1, 1.15), hay, x, y, z).rotation.y = r;

  // Festoon bulbs, for the evening.
  const bp: number[] = [], bs: number[] = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.3; for (let i = 1; i < 15; i++) { const f = i / 15, r = f * (R - 1); bp.push(Math.sin(a) * r, 13.2 + (EAVE - 13.0) * f - Math.sin(f * Math.PI) * 2.6, Math.cos(a) * r - 11 * (1 - f)); bs.push(k * 0.1 + f * 0.6); } }
  const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute("s", new THREE.Float32BufferAttribute(bs, 1)); trash.push(bg);
  scene.add(new THREE.Points(bg, mat(`attribute float s;uniform float dusk,t,px;varying float on;void main(){on=smoothstep(s*.6,s*.6+.15,dusk)*(.9+.1*sin(t*3.+s*90.));vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=on*2.1*px/-v.z;gl_Position=projectionMatrix*v;}`, `varying float on;void main(){float d=length(gl_PointCoord-.5);float g=smoothstep(.5,.0,d);vec3 c=mix(vec3(1.,.93,.8),vec3(1.,.72,.25),on);float a=mix(step(d,.4),pow(g,3.)*.75+smoothstep(.10,.06,d),step(.02,on));if(a<.01)discard;gl_FragColor=vec4(c,a);}`, { px: { value: 900 } }, { transparent: true, depthWrite: false })));
  // Chaff in the light.
  const cp = Array.from({ length: 160 }, () => [(Math.random() - 0.5) * 20, Math.random() * 8, 8 - Math.random() * 16]).flat(), cg = new THREE.BufferGeometry(); cg.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3)); trash.push(cg);
  scene.add(new THREE.Points(cg, mat(`uniform float t;varying float o;void main(){vec3 q=position;q.x+=sin(t*.3+position.y*3.)*.6;q.y=mod(q.y+t*.12+sin(t*.5+q.x)*.1,8.);o=.5+.5*sin(t+position.x*9.);vec4 v=modelViewMatrix*vec4(q,1.);gl_PointSize=min(26./-v.z,7.);gl_Position=projectionMatrix*v;}`, `varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.93,.7,smoothstep(.5,.1,d)*.5*o);}`, {}, { transparent: true, depthWrite: false })));

  // ---- Bunting
  type F = { m: THREE.Mesh; u: Record<string, THREE.IUniform>; swing: number; vel: number; home: THREE.Vector3; row: number; wrong: number };
  type Row = { ids: number[]; pts: { x: number; y: number; z: number; px: number; py: number; pz: number }[]; tape: THREE.Mesh; y: number; slack: number; len: number };
  const flagGeo = new THREE.PlaneGeometry(1, 1.34, 14, 14); flagGeo.translate(0, -0.67, 0); trash.push(flagGeo);
  const texts: THREE.Texture[] = [];
  const cash = (v: number) => "£" + v.toLocaleString("en-GB");
  const F: F[] = flags.map((f, i) => {
    const k = f.total ? -1 : i % CLOTH.length, cloth = f.total ? "#fff6e0" : CLOTH[k], ink = f.total ? "#2b0f2e" : INK[k], col = new THREE.Color().setStyle(cloth, THREE.LinearSRGBColorSpace);
    const front = print(f.label, cash(f.v), ink, fonts, f.total), back = print(f.back, "", ink, fonts, false); texts.push(front, back);
    const u: Record<string, THREE.IUniform> = { map: { value: front }, back: { value: back }, cloth: { value: col }, flip: { value: 0 }, gap: { value: f.gap ? 1 : 0 }, wrong: { value: 0 }, tick: { value: 0 }, ph: { value: i * 1.7 }, gust: { value: 0 } };
    const m = new THREE.Mesh(flagGeo, mat(`uniform float t,ph,flip,gust;varying vec2 vu;varying vec3 wp;void main(){vu=uv;vec3 q=position;float d=1.-uv.y;q.x*=1.-pow(d,1.15)*.97;float a=.05+.05*abs(gust);q.z+=sin(d*3.4-t*2.1+ph+q.x*1.6)*a*d*1.6+sin(d*7.+q.x*4.-t*3.3+ph)*.018*d;float c=flip*3.14159;float f=cos(c);q=vec3(q.x*f+q.z*sin(c),q.y,q.z*f-q.x*sin(c));vec4 w=modelMatrix*vec4(q,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `
      uniform sampler2D map,back;uniform vec3 cloth;uniform float flip,gap,wrong,tick;varying vec2 vu;varying vec3 wp;
      float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,r=b-a;return length(q-r*clamp(dot(q,r)/dot(r,r),0.,1.));}
      void main(){float d=1.-vu.y,w=1.-pow(d,1.15)*.97;vec2 tx=vec2(.5+(vu.x-.5)*w,vu.y);float bk=step(.5,flip);if(bk>.5)tx.x=1.-tx.x;
        float e=min(min(vu.x,1.-vu.x)*w,d*.8);vec4 ink=mix(texture2D(map,tx),texture2D(back,tx),bk);
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));if(n.z<0.)n=-n;float l=.80+.30*dot(n,normalize(vec3(.35,.55,.75)));l+=.16*abs(dot(n,normalize(vec3(.6,.4,-.7))));
        vec3 base=mix(cloth,vec3(.89,.16,.09),wrong*.0);vec3 c=base*(.97+.04*vn(tx*vec2(150.,190.)))*(.96+.07*fbm(tx*9.));
        float hem=smoothstep(.006,.0,abs(e-.036))*step(.45,fract((vu.y*38.+vu.x*26.)));c=mix(c,mix(vec3(1.),cloth*.6,step(.6,dot(cloth,vec3(.4,.5,.1)))),hem*.65);c=mix(c*.86,c,smoothstep(0.,.05,e));
        c=mix(c,ink.rgb,ink.a);c*=l;
        vec2 p=(tx-vec2(.5,.60))*vec2(1.,1.34);float an=atan(p.y,p.x);float ring=abs(length(p/vec2(.30,.115))-1.-.07*sin(an*2.+1.))*.17;float on=smoothstep(wrong*6.4-3.2,wrong*6.4-3.3,an);
        vec3 pen=dot(cloth,vec3(.6,.3,.1))>.62&&cloth.b>.6?vec3(.85,.10,.06):vec3(1.,.98,.9);c=mix(c,pen,smoothstep(.016,.008,ring)*on*step(.01,wrong)*(1.-bk));
        vec2 k=(tx-vec2(.5,.36))*vec2(1.,1.34);float a1=clamp(tick*2.5,0.,1.),a2=clamp(tick*2.5-1.,0.,1.5)/1.5;vec2 A=vec2(-.075,.02),B=vec2(-.02,-.045),C=vec2(.085,.085);float td=min(seg(k,A,mix(A,B,a1)),a1<1.?9.:seg(k,B,mix(B,C,a2)));c=mix(c,texture2D(map,vec2(.5,.9)).a>2.?c:(dot(cloth,vec3(.3,.6,.1))>.5?vec3(.17,.06,.18):vec3(1.)),smoothstep(.017,.010,td)*step(.01,tick)*(1.-bk)*(1.-step(.01,wrong)));
        float al=1.;float g=gap*bk;if(g>.5){float dash=step(.45,fract((vu.y+vu.x*.6)*22.));if(e>.028||dash<.5){if(ink.a<.3)al=.62;c=mix(vec3(1.,.97,.9),vec3(.17,.06,.18),ink.a);}else c=vec3(.17,.06,.18);}
        c=mix(c,c*vec3(.72,.46,.52)+vec3(.06,.02,.02),dusk);gl_FragColor=vec4(c,al);}`, u, { side: THREE.DoubleSide, transparent: f.gap }));
    m.frustumCulled = false; scene.add(m);
    return { m, u, swing: 0, vel: 0, home: new THREE.Vector3(), row: 0, wrong: 0 };
  });
  const tapeMat = mat(WP, `varying vec3 wp;varying vec2 vu;void main(){vec3 c=vec3(1.,.95,.86)*(.85+.15*vu.y);c=mix(c,c*vec3(.5,.25,.32),dusk);gl_FragColor=vec4(c,1.);}`, {}, { side: THREE.DoubleSide });
  let rows: Row[] = [], size = 1, hw = 5, narrow = false, wrongGroups = new Set<number>(), target = new Set<number>();
  const rowBad = (r: Row) => r.ids.some((i) => flags[i].total && wrongGroups.has(flags[i].group));

  function layout() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 52 : 45; cam.updateProjectionMatrix(); narrow = w / h < 0.85;
    hw = Math.tan((cam.fov * Math.PI) / 360) * 9 * cam.aspect;
    for (const r of rows) { scene.remove(r.tape); r.tape.geometry.dispose(); }
    const groups = [0, 1].map((g) => flags.flatMap((f, i) => (f.group === g ? [i] : [])));
    const sets = narrow ? groups.flatMap((g) => [g.slice(0, Math.floor(g.length / 2)), g.slice(Math.floor(g.length / 2))]) : groups;
    const most = Math.max(...sets.map((s) => s.length)); size = Math.min(1.42, (hw * 1.8) / most);
    const gapY = Math.min(narrow ? 1.13 : 2.02, size * 1.6 + 0.14), top = narrow ? 6.62 : 5.75;
    rows = sets.map((ids, k) => {
      const y = top - k * gapY, N = ids.length * 4 + 1, half = hw * 0.99, pts = Array.from({ length: N }, (_, i) => { const x = -half + (2 * half * i) / (N - 1), yy = y - Math.sin((i / (N - 1)) * Math.PI) * 0.35; return { x, y: yy, z: 0, px: x, py: yy, pz: 0 }; });
      const g = new THREE.PlaneGeometry(1, 1, N - 1, 1), tape = new THREE.Mesh(g, tapeMat); tape.frustumCulled = false; scene.add(tape);
      ids.forEach((id) => { F[id].row = k; });
      return { ids, pts, tape, y, slack: 0, len: ((2 * half) / (N - 1)) * 1.006 };
    });
    for (let i = 0; i < 240; i++) ropes(1 / 60);
    place();
  }
  function ropes(dt: number) {
    for (const r of rows) {
      const want = rowBad(r) ? 1 : 0; r.slack += (want - r.slack) * Math.min(1, dt * (want ? 9 : 5));
      const half = hw * 0.99, n = r.pts.length, L = r.len * (1 + r.slack * 0.02), wind = reduced ? 0 : 0.25 * Math.sin(U.t.value * 0.7 + r.y);
      for (const p of r.pts) { const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985, vz = (p.z - p.pz) * 0.97; p.px = p.x; p.py = p.y; p.pz = p.z; p.x += vx; p.y += vy - 6 * dt * dt; p.z += vz + wind * dt * dt; }
      const pin = () => { const a = r.pts[0], b = r.pts[n - 1]; a.x = -half; a.y = r.y + 0.12; a.z = 0; b.x = half; b.y = r.y + 0.12 - r.slack * size * 0.3; b.z = 0; };
      for (let k = 0; k < 14; k++) { for (let i = 0; i < n - 1; i++) { const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, q = ((d - L) / d) * 0.5; a.x += dx * q; a.y += dy * q; a.z += dz * q; b.x -= dx * q; b.y -= dy * q; b.z -= dz * q; } pin(); }
      const at = r.tape.geometry.attributes.position as THREE.BufferAttribute;
      r.pts.forEach((p, i) => { at.setXYZ(i, p.x, p.y + 0.035, p.z + 0.01); at.setXYZ(i + n, p.x, p.y - 0.035, p.z + 0.01); }); at.needsUpdate = true;
    }
  }
  let lift = 0;
  function place() {
    for (const r of rows) r.ids.forEach((id, k) => {
      const f = F[id], i = k * 4 + 2, a = r.pts[i - 1], b = r.pts[i + 1], p = r.pts[i];
      f.home.set(p.x, p.y - size * 0.6 + lift, p.z); f.m.position.set(p.x, p.y + lift, p.z + 0.03 + (k % 2) * 0.012); f.m.scale.setScalar(size);
      f.m.rotation.set(f.swing, 0, Math.atan2(b.y - a.y, b.x - a.x) * 0.7 + f.u.wrong.value * 0.0);
      r.tape.position.y = lift;
    });
  }

  // ---- Pointer
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), nd = new THREE.Vector2(), hit = new THREE.Vector3();
  let mx = 0, my = 0, lastX = 0, over: number | null = null, scroll = 0, camP = 0;
  const under = (e: PointerEvent | MouseEvent) => {
    const b = canvas.getBoundingClientRect(); nd.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(nd, cam);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    let best: number | null = null, d = size * 0.62; F.forEach((f, i) => { const q = Math.hypot(f.home.x - hit.x, (f.home.y - hit.y) * 0.8); if (q < d) { d = q; best = i; } }); return best;
  };
  const move = (e: PointerEvent) => {
    if (e.target instanceof Element && e.target.closest("[data-panel]")) return;
    const i = under(e); mx = nd.x; my = nd.y; const gust = (hit.x - lastX) * 5; lastX = hit.x;
    if (!reduced) F.forEach((f) => { const q = Math.hypot(f.home.x - hit.x, f.home.y - hit.y); if (q < size * 1.4) f.vel += Math.max(-3, Math.min(3, Math.abs(gust) + 0.15)) * (1 - q / (size * 1.4)) * -0.5; });
    if (i !== over) { over = i; pick(scroll < 0.13 ? i : null, false); }
  };
  const click = (e: MouseEvent) => { if (scroll > 0.13) return; const i = under(e); if (i !== null) { F[i].vel -= 6; pick(i, true); } };
  canvas.addEventListener("click", click); addEventListener("pointermove", move, { passive: true });

  // ---- Camera
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), eye = V(0, 2.5, 9), look = V(0, 3.2, 0), e2 = V(0, 0, 0), l2 = V(0, 0, 0);
  const tour = flags.flatMap((f, i) => (f.group === 1 ? [i] : []));
  function aim(p: number) {
    const base = narrow ? 3.2 : 2.3;
    eye.set(0, base + 0.1, 9); look.set(0, base, 0);
    const inn = smooth(0.12, 0.2, p), out = smooth(0.43, 0.52, p), a = inn * (1 - out);
    if (a > 0) {
      const k = Math.min(0.999, Math.max(0, (p - 0.19) / 0.23)) * (tour.length - 1), i = Math.floor(k), q = k - i, s = q * q * (3 - 2 * q);
      l2.copy(F[tour[i]].home).lerp(F[tour[Math.min(i + 1, tour.length - 1)]].home, s); const D = narrow ? 2.6 : 4.0;
      e2.set(l2.x + (narrow ? 0.15 : 0.9), l2.y - 0.25, D); if (!narrow) l2.x -= 1.0; eye.lerp(e2, a); look.lerp(l2, a);
    }
    const end = smooth(0.74, 0.92, p); e2.set(0, 1.7, 13); l2.set(0, 7.6, -9); eye.lerp(e2, end); look.lerp(l2, end);
    const low = smooth(0.46, 0.55, p) * (1 - end); eye.y -= low * 0.7; eye.z += low * 0.6;
    if (!reduced) { const f = 1 - a * 0.7; eye.x += mx * 0.45 * f; eye.y += my * 0.22 * f; eye.y += Math.sin(U.t.value * 0.5) * 0.03; }
    cam.position.copy(eye); cam.lookAt(look);
    const flip = smooth(0.47, 0.58, p);
    F.forEach((f, i) => {
      f.u.flip.value = smooth(0, 1, flip * 1.9 - (i / F.length) * 0.9);
      const at = tour.indexOf(i), passed = at < 0 ? p > 0.17 : p > 0.19 + (0.23 * at) / (tour.length - 1) - 0.005; const want = passed && p > 0.13 ? 1 : 0; f.u.tick.value += (want - f.u.tick.value) * (reduced ? 1 : 0.12);
    });
    lift = smooth(0.76, 0.92, p) * 10; U.dusk.value = smooth(0.7, 0.9, p);
  }
  const clock = new THREE.Clock(); let raf = 0, dead = false, seen = true;
  function frame() {
    raf = 0; if (dead || !seen || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 1 / 30); if (!reduced) U.t.value += dt;
    camP += (scroll - camP) * (reduced ? 1 : Math.min(1, dt * 7));
    ropes(dt);
    F.forEach((f, i) => { const w = target.has(i) ? 1 : 0; f.wrong += (w - f.wrong) * (reduced ? 1 : Math.min(1, dt * 5)); f.u.wrong.value = f.wrong < 0.01 ? 0 : f.wrong; f.vel += (-38 * f.swing - 3.2 * f.vel + (reduced ? 0 : 1.1 * Math.sin(U.t.value * 1.3 + i * 0.9))) * dt; f.swing = Math.max(-0.9, Math.min(0.9, f.swing + f.vel * dt)); f.u.gust.value = f.vel; });
    place(); aim(camP); gl.render(scene, cam);
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  // With reduced motion nothing runs by itself: each change settles first, then draws once.
  const wake = () => { if (dead) return; if (reduced) { for (let i = 0; i < 90; i++) ropes(1 / 60); clock.getDelta(); frame(); } else if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(() => { layout(); wake(); }); ro.observe(canvas);
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); }); io.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  layout(); wake();

  return {
    setValue(i, v) { const u = F[i].u, f = flags[i], k = f.total ? -1 : i % CLOTH.length; (u.map.value as THREE.Texture).dispose(); u.map.value = print(f.label, cash(v), f.total ? "#2b0f2e" : INK[k], fonts, f.total); texts.push(u.map.value as THREE.Texture); F[i].vel -= 5; wake(); },
    setWrong(f, g) { target = f; wrongGroups = g; wake(); },
    setScroll(p) { scroll = p; wake(); },
    onScreen(i) { const q = F[i].home.clone().project(cam); return { x: (q.x + 1) / 2, y: (1 - q.y) / 2 }; },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.removeEventListener("click", click); removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", wake); rows.forEach((r) => r.tape.geometry.dispose()); texts.forEach((x) => x.dispose()); trash.forEach((x) => x.dispose()); },
  };
}
