import { POINTS } from './rooms.js';
// Strings running from the horizon to the viewer, crossed by frets. Scrolling bends the same lines into piano keys,
// guitar strings and the circle of keys, whose shapes come from rooms.js as a texture.
// height() and place() exist twice, here for touch and in the shader for drawing. Keep the two the same.
const FRETS = 30, MAX = 72, NEAR = 1.3, FAR = 17, SPEED = 0.3, EYE = 1.55;
let gl, scene, glow, fill, shape, W = 1, H = 1, count = 72, spread = 17, floor = 0, lens = 1, bar = [0, 0, 1, 1], t = 0, part = 0, wave = -1, stage = 0, slide = 0, rooms = null;
const TINTS = [[1, 0.4, 0.035], [0.02, 1, 0.12], [1, 0.04, 0.34], [0.05, 0.24, 1]], ROW = MAX + FRETS; // songs, piano, guitar, learn
const data = new Float32Array(MAX * 4); // where, age, pull, light
const strings = Array.from({ length: MAX }, () => ({ s: 0.5, age: 99, amp: 0, light: 0 }));
const hand = { x: 0, z: 5, tx: 0, tz: 5, on: 0, want: 0 };

const lerp = (a, b, x) => a + (b - a) * x, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const depth = s => 1 / (1 / FAR + (1 / NEAR - 1 / FAR) * s ** 1.7);
function height(x, z) {
  const w = z + t * SPEED;
  const land = 0.62 * Math.sin(x * 0.42 + Math.sin(w * 0.23) * 1.3) * Math.sin(w * 0.47 + 0.6) + 0.34 * Math.sin(x * 0.83 - w * 0.61 + 2) + 0.2 * Math.sin(x * 1.7 + w * 0.9);
  const d2 = (x - hand.x) ** 2 + (z - hand.z) ** 2;
  return land * smooth(1.6, 5.5, z) + 0.42 * hand.on * Math.exp(-d2 * 0.55) * smooth(1.3, 4, z);
}
// Screen position of string k (-1 to 1) at s (0 at the horizon, 1 at the viewer).
export function place(k, s) { const z = depth(s), x = k * spread; return [W / 2 + lens * x / z, floor + lens * (EYE - height(x, z)) / z]; }

const COMMON = `#version 300 es
precision highp float;
`;
const RAINBOW = `vec3 rainbow(float u){ vec3 a=vec3(1.,.40,.035), p=vec3(1.,.04,.34), g=vec3(.02,1.,.12), b=vec3(.05,.24,1.);
  return mix(mix(mix(a,p,smoothstep(.12,.36,u)),g,smoothstep(.42,.60,u)),b,smoothstep(.64,.88,u)); }`;
const VERT = COMMON + RAINBOW + `
uniform vec2 uSize; uniform vec4 uStr[${MAX}]; uniform float uT,uCount,uPart,uWave,uFret,uSpread,uSky,uFocal,uMix; uniform vec3 uHand,uTints[4]; uniform sampler2D uShape; uniform ivec2 uStage; uniform vec4 uLines,uBars;
out float vD,vLevel,vRest,vCore,vEnd; flat out float vHalf; out vec3 vTint,vLit;
float height(float x,float z){ float w=z+uT*${SPEED};
  float land=.62*sin(x*.42+sin(w*.23)*1.3)*sin(w*.47+.6)+.34*sin(x*.83-w*.61+2.)+.2*sin(x*1.7+w*.9);
  vec2 d=vec2(x,z)-uHand.xy; return land*smoothstep(1.6,5.5,z)+.42*uHand.z*exp(-dot(d,d)*.55)*smoothstep(1.3,4.,z); }
vec2 spot(float x,float z){ return vec2(uSize.x*.5+uFocal*x/z, uSky+uFocal*(${EYE}-height(x,z))/z); }
vec2 net(float i,float s,out float x,out float z){
  if(uFret>.5){ z=${NEAR}+mod(i/${FRETS}.*(${FAR}.-${NEAR})-uT*${SPEED},${FAR}.-${NEAR}); x=(s*2.-1.)*min(uSpread,uSize.x*.55*z/uFocal+.8); }
  else { x=((i+.5)/uCount*2.-1.)*uSpread; z=1./mix(1./${FAR}.,1./${NEAR},pow(clamp(s,0.,1.),1.7)); }
  return spot(x,z); }
float many(int stage){ return uFret>.5?uBars[stage]:uLines[stage]; }
// Neighbouring lines go to neighbouring shapes, so nothing tangles on the way.
int part(int stage,int i){ int n=max(1,int(many(stage))); return uFret>.5?i%n:i*n/int(uCount); }
vec2 point(int stage,int i,int v,out float x,out float z){ x=0.; z=2.;
  if(stage==0) return net(float(i),float(v)/float(${POINTS - 1}),x,z);
  return texelFetch(uShape,ivec2(v,(stage-1)*${ROW}+part(stage,i)+(uFret>.5?${MAX}:0)),0).xy; }
// 1 for the one line of each group that stays when several share a shape
float lead(int stage,int i){ return stage==0?1.:i<int(many(stage))&&uFret>.5||(uFret<.5&&(i==0||part(stage,i-1)!=part(stage,i)))?1.:0.; }
void main(){
  int i=gl_InstanceID, v=gl_VertexID/2; float s=float(v)/float(${POINTS - 1}), e=gl_VertexID%2==0?-1.:1., x,z,a,b;
  // each line leaves a little after the one before it
  float m=smoothstep(0.,1.,clamp(uMix*1.5-.5*(uFret>.5?.5:float(i)/uCount),0.,1.)), land=(uStage.x==0?1.-m:0.)+(uStage.y==0?m:0.);
  int w=land>.5?2:1, v0=max(0,v-w), v1=min(${POINTS - 1},v+w);
  int from=many(uStage.x)<1.?uStage.y:uStage.x, to=many(uStage.y)<1.?uStage.x:uStage.y; // a room without frets: they fade where they are
  vec2 p=mix(point(from,i,v,x,z),point(to,i,v,a,b),m);
  vec2 n=mix(point(from,i,v1,a,b),point(to,i,v1,a,b),m)-mix(point(from,i,v0,a,b),point(to,i,v0,a,b),m);
  if(uStage.x!=0){ x=0.; z=2.; }
  n=normalize(n+vec2(1e-5)); n=vec2(-n.y,n.x);
  float shown=mix(lead(uStage.x,i),lead(uStage.y,i),m), string=land+(uStage.x==2?1.-m:0.)+(uStage.y==2?m:0.);
  float fog=mix(1.,smoothstep(${FAR}.,${FAR}.*.42,z),land), level=0.;
  float roam=pow(.5+.5*sin(x*.33+z*.5-uT*.28),3.); // a slow band of light always travels over the hills
  vRest=mix(uFret>.5?.16:.30,(uFret>.5?.26:.46)*(.10+.62*smoothstep(-.35,1.05,height(x,z))+.38*roam)*fog,land);
  vRest*=1.+1.1*sin(3.14159*m); // brighter while it is changing shape
  vec2 dh=vec2(x,z)-uHand.xy; level+=uHand.z*.5*exp(-dot(dh,dh)*.9)*land;
  if(uFret<.5){ int near=m<.5?uStage.x:uStage.y; vec4 q=uStr[near==0?i:part(near,i)]; float age=q.y, bend=0., k=mix(0.,x/uSpread,land);
    for(float h=1.;h<6.5;h++) bend+=sin(h*3.14159*q.x)*sin(h*3.14159*s)/(h*h)*cos(age*h*(36.+k*7.))*exp(-age*(.9+h*.5));
    p+=n*bend*q.z*q.x*(1.-q.x)*4.*min(1.,3./z)*string;
    float run=abs(s-q.x)-age*.9;
    level+=mix(q.w*exp(-age*1.1),q.w*exp(-age*1.2)*smoothstep(.04,-.06,run)*.8+q.w*exp(-pow(run/.05,2.))*exp(-age*1.3),string); }
  // Opening a song: light rushes in from the horizon, then the land splits and passes on both sides.
  if(uWave>=0.){ float q=s-uWave*1.9; if(uFret>.5) q=(1./z-1./${FAR}.)/(1./${NEAR}-1./${FAR}.)-uWave*1.9; level+=1.5*exp(-pow(q/.16,2.))+.9*smoothstep(0.,-.1,q)*exp(-max(0.,-q)*1.1); }
  if(uFret<.5) p.x+=sign(x)*uPart*uSize.x*(.25+.9*s); p.y+=uPart*uSize.y*(uFret>.5?.9*min(1.,3./z):.5*s);
  vTint=mix(uTints[uStage.x],uTints[uStage.y],m); vLit=mix(vTint,rainbow(p.x/uSize.x),land); // the net rests in one colour and answers in all four
  vTint=mix(vTint,vLit,clamp(uWave*3.,0.,1.));
  vLevel=level*fog; vCore=mix(1.05,clamp(5.5/z,.75,1.9),land); vEnd=shown*mix(1.,uFret>.5?1.:smoothstep(0.,.04,s),land)*(uFret>.5?exp(-uPart*7.):1.-uPart*.6);
  vHalf=mix(vCore*2.2+.6,(uFret>.5?16.:26.)*mix(.22,1.,smoothstep(9.,3.5,z)),smoothstep(0.,.3,vLevel)); vHalf=mix(min(vHalf,8.),vHalf,max(string,step(.5,uFret))); vD=e*vHalf; p+=n*vD;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
}`;
const FRAG = COMMON + `in float vD,vLevel,vRest,vCore,vEnd; flat in float vHalf; in vec3 vTint,vLit; out vec4 o;
void main(){ float d=abs(vD), core=exp(-d*d/(vCore*vCore));
  vec3 c=mix(vTint,vec3(1.,.97,.93),smoothstep(.28,.62,vRest)*.55)*core*vRest;
  c+=core*(vLit*vLevel*1.3+vec3(1.,.95,.9)*max(0.,vLevel-.3)*.7);
  c+=vLit*vLevel*(exp(-d*.42)*.45+exp(-d*.13)*.16)*smoothstep(vHalf,vHalf*.5,d);
  o=vec4(c*vEnd,1.); }`;
// The inside of a key or a wedge, lit from beneath: a fan of triangles from its middle.
const FILL = COMMON + `uniform vec2 uSize; uniform vec4 uStr[${MAX}]; uniform sampler2D uShape; uniform int uRoom; uniform float uOn; out float vEdge,vLevel;
void main(){ int c=gl_VertexID%3, v=c==0?${POINTS}:gl_VertexID/3+c-1; vec2 p=texelFetch(uShape,ivec2(v,(uRoom-1)*${ROW}+gl_InstanceID),0).xy;
  vec4 q=uStr[gl_InstanceID]; vEdge=c==0?0.:1.; vLevel=(q.w*exp(-q.y*1.5)*.62+.014)*uOn; gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.); }`;
const INSIDE = COMMON + `in float vEdge,vLevel; uniform vec3 uTint; out vec4 o; void main(){ o=vec4((uTint+vec3(.25)*vLevel)*vLevel*(1.-.72*vEdge*vEdge),1.); }`;
// Light coming out from under the search bar, brightest where it is walking round the edge, and a faint one behind each instrument.
const QUAD = COMMON + `const vec2 P[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.)); void main(){ gl_Position=vec4(P[gl_VertexID],0.,1.); }`;
const GLOW = COMMON + `uniform vec2 uSize; uniform vec4 uBar; uniform float uT,uPower,uScale,uSky,uHaze,uTall; uniform vec3 uTint; out vec4 o;
void main(){ vec2 p=vec2(gl_FragCoord.x,uSize.y*uScale-gl_FragCoord.y)/uScale-uBar.xy; float r=uBar.w;
  vec2 q=abs(p)-uBar.zw+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; float inside=step(-5.,d); d=max(d,0.);
  float a=p.x/uBar.z*1.15+sign(p.y)*.35-uT*.55, l=(.55*exp(-d*.075)+.16*exp(-d*.024)+.9*exp(-d*.9))*(.42+.58*pow(.5+.5*sin(a),1.5));
  vec2 s=(p+uBar.xy-vec2(uSize.x*.5,uSky))/uSize; float haze=exp(s.y<0.?s.y*uTall:-s.y*16.)*exp(-s.x*s.x*7.)*.12*uHaze;
  float grain=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; // keeps the slow fade from showing bands
  o=vec4(uTint*(l*uPower*inside+haze)+grain,1.); }`;

function program(vert, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
  return { p, at };
}
export function init(canvas) {
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  scene = program(VERT, FRAG); glow = program(QUAD, GLOW); fill = program(FILL, INSIDE); shape = gl.createTexture(); gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0.012, 0.012, 0.013, 1);
  return true;
}
let scale = 1;
// room: piano, guitar and circle from rooms.js, in the order they are scrolled past.
export function resize(w, h, horizon, box, room) {
  W = w; H = h; floor = horizon; bar = box; lens = Math.max((h - horizon) * 1.35, 240); spread = Math.max(6, W * 0.56 * FAR / lens); count = W <= 640 ? 34 : 72;
  scale = Math.min(devicePixelRatio, 2); const c = gl.canvas; c.width = Math.round(w * scale); c.height = Math.round(h * scale); gl.viewport(0, 0, c.width, c.height);
  rooms = room; const wide = POINTS + 1, px = new Float32Array(wide * ROW * 3 * 2);
  room.forEach((r, k) => [[r.lines, 0], [r.frets, MAX]].forEach(([list, down]) => list.forEach((line, i) => {
    const row = (k * ROW + down + i) * wide * 2; line.forEach((p, v) => px.set(p, row + v * 2)); px.set(!down && r.middles?.[i] || [0, 1].map(n => line.reduce((a, p) => a + p[n], 0) / line.length), row + POINTS * 2);
  })));
  gl.bindTexture(gl.TEXTURE_2D, shape); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, wide, ROW * 3, 0, gl.RG, gl.FLOAT, px);
  for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
}
// Which room is on screen: 0 the net, 1 piano, 2 guitar, 3 the circle, and everything between.
export function show(at, scrolled) { stage = at; slide = scrolled; }
const ground = (x, y) => { const z = Math.min(FAR * 0.8, Math.max(NEAR * 1.15, lens * EYE / Math.max(1, y - floor))); return [(x - W / 2) * z / lens, z]; };
export function reach(x, y, on) { [hand.tx, hand.tz] = ground(x, y); hand.want = on && y > floor ? 1 : 0; if (hand.on < 0.05) { hand.x = hand.tx; hand.z = hand.tz; } }
// Every string that the pointer's path crosses, in the order it meets them.
export function crossed(x0, y0, x1, y1) {
  const hits = [], N = 48;
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count * 2 - 1; let a = place(k, 0.02);
    for (let j = 1; j <= N; j++) {
      const s = 0.02 + 0.98 * j / N, b = place(k, s), rx = x1 - x0, ry = y1 - y0, sx = b[0] - a[0], sy = b[1] - a[1], cross = rx * sy - ry * sx;
      if (cross) { const f = ((a[0] - x0) * sy - (a[1] - y0) * sx) / cross, g = ((a[0] - x0) * ry - (a[1] - y0) * rx) / cross; if (f >= 0 && f <= 1 && g >= 0 && g <= 1) { hits.push({ i, s, f, x: (x0 + rx * f) / W, way: Math.sign(rx) || 1 }); break; } }
      a = b;
    }
  }
  return hits.sort((a, b) => a.f - b.f);
}
export function pull(i, s, amp, light) { Object.assign(strings[i], { s: Math.min(0.97, Math.max(0.03, s)), age: 0, amp, light }); }
export const size = () => count;
export function open(p, w) { part = p; wave = w; }
// Returns true while something still answers a touch.
export function draw(dt, still, focus) {
  if (!still) t += dt * (1 + Math.max(0, wave) ** 2 * 16); // the land rushes past when a song opens
  let busy = hand.want > 0 || hand.on > 0.02;
  const ease = 1 - Math.exp(-dt * 7); hand.x += (hand.tx - hand.x) * ease; hand.z += (hand.tz - hand.z) * ease; hand.on += (hand.want - hand.on) * ease;
  for (let i = 0; i < count; i++) { const g = strings[i]; g.age += dt; data.set([g.s, g.age, g.amp, g.light], i * 4); if (g.age < 3.5) busy = true; }
  gl.clear(gl.COLOR_BUFFER_BIT);
  // Opening a song lifts the horizon, so the floor becomes the whole room before it splits.
  const lift = smooth(0, 0.5, wave), sky = lerp(floor, H * 0.3, lift), focal = lerp(lens, H * 0.86, lift);
  const now = wave < 0 ? stage : 0, a = Math.min(3, Math.floor(now)), b = Math.min(3, a + 1), m = now - a, tint = TINTS[a].map((v, i) => lerp(v, TINTS[b][i], m));
  let { at } = scene; gl.useProgram(scene.p);
  gl.uniform2f(at.uSize, W, H); gl.uniform4fv(at.uStr, data); gl.uniform3f(at.uHand, hand.x, hand.z, hand.on); gl.uniform3fv(at.uTints, TINTS.flat()); gl.uniform2i(at.uStage, a, b);
  gl.uniform4f(at.uLines, count, ...rooms.map(r => r.lines.length)); gl.uniform4f(at.uBars, FRETS, ...rooms.map(r => r.frets.length));
  for (const [n, v] of Object.entries({ uT: t, uCount: count, uPart: part, uWave: wave, uSpread: spread, uSky: sky, uFocal: focal, uMix: m })) gl.uniform1f(at[n], v);
  gl.uniform1f(at.uFret, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, FRETS);
  gl.uniform1f(at.uFret, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, count);
  const near = Math.round(now), on = Math.max(0, 1 - Math.abs(now - near) * 5);
  if (near % 2 && on) { ({ at } = fill); gl.useProgram(fill.p); gl.uniform2f(at.uSize, W, H); gl.uniform4fv(at.uStr, data); gl.uniform1i(at.uRoom, near); gl.uniform1f(at.uOn, on); gl.uniform3fv(at.uTint, tint); gl.drawArraysInstanced(gl.TRIANGLES, 0, (POINTS - 1) * 3, rooms[near - 1].lines.length); }
  if (wave < 0.4) {
    const fade = 1 - 2.5 * Math.max(0, wave), mid = [sky, ...rooms.map(r => r.y)];
    ({ at } = glow); gl.useProgram(glow.p); gl.uniform2f(at.uSize, W, H); gl.uniform4f(at.uBar, bar[0], bar[1] - slide, bar[2], bar[3]); gl.uniform3fv(at.uTint, tint);
    for (const [n, v] of Object.entries({ uSky: lerp(mid[a], mid[b], m), uTall: 7, uHaze: fade, uT: t, uScale: scale, uPower: (0.62 + (focus ? 0.5 : 0)) * fade * Math.max(0, 1 - now * 2) * Math.max(0, 1 - slide / H * 2.8) })) gl.uniform1f(at[n], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return busy;
}
