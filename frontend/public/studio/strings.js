// Strings running from the horizon to the viewer, crossed by frets.
// height() and place() exist twice, here for touch and in the shader for drawing. Keep the two the same.
const POINTS = 150, FRETS = 30, MAX = 72, NEAR = 1.3, FAR = 17, SPEED = 0.3, EYE = 1.55;
let gl, scene, glow, W = 1, H = 1, count = 72, spread = 17, floor = 0, lens = 1, bar = [0, 0, 1, 1], t = 0, part = 0, wave = -1, slide = 0;
const AMBER = [1, 0.4, 0.035];
const data = new Float32Array(MAX * 4); // where, age, pull, light
const strings = Array.from({ length: MAX }, () => ({ s: 0.5, age: 99, amp: 0, light: 0 }));
const lamp = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 }; // the pointer near the search bar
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
uniform vec2 uSize; uniform vec4 uStr[${MAX}]; uniform float uT,uCount,uPart,uWave,uFret,uSpread,uSky,uFocal; uniform vec3 uHand,uTint;
out float vD,vLevel,vRest,vCore,vEnd; flat out float vHalf; out vec3 vTint,vLit;
float height(float x,float z){ float w=z+uT*${SPEED};
  float land=.62*sin(x*.42+sin(w*.23)*1.3)*sin(w*.47+.6)+.34*sin(x*.83-w*.61+2.)+.2*sin(x*1.7+w*.9);
  vec2 d=vec2(x,z)-uHand.xy; return land*smoothstep(1.6,5.5,z)+.42*uHand.z*exp(-dot(d,d)*.55)*smoothstep(1.3,4.,z); }
vec2 spot(float x,float z){ return vec2(uSize.x*.5+uFocal*x/z, uSky+uFocal*(${EYE}-height(x,z))/z); }
vec2 net(float i,float s,out float x,out float z){
  if(uFret>.5){ z=${NEAR}+mod(i/${FRETS}.*(${FAR}.-${NEAR})-uT*${SPEED},${FAR}.-${NEAR}); x=(s*2.-1.)*min(uSpread,uSize.x*.55*z/uFocal+.8); }
  else { x=((i+.5)/uCount*2.-1.)*uSpread; z=1./mix(1./${FAR}.,1./${NEAR},pow(clamp(s,0.,1.),1.7)); }
  return spot(x,z); }
void main(){
  int i=gl_InstanceID, v=gl_VertexID/2; float s=float(v)/float(${POINTS - 1}), e=gl_VertexID%2==0?-1.:1., x,z,a,b;
  vec2 p=net(float(i),s,x,z), n=net(float(i),float(min(${POINTS - 1},v+2))/float(${POINTS - 1}),a,b)-net(float(i),float(max(0,v-2))/float(${POINTS - 1}),a,b);
  n=normalize(n+vec2(1e-5)); n=vec2(-n.y,n.x);
  float fog=smoothstep(${FAR}.,${FAR}.*.42,z), level=0.;
  float roam=pow(.5+.5*sin(x*.33+z*.5-uT*.28),3.); // a slow band of light always travels over the hills
  vRest=(uFret>.5?.26:.46)*(.10+.62*smoothstep(-.35,1.05,height(x,z))+.38*roam)*fog;
  vec2 dh=vec2(x,z)-uHand.xy; level+=uHand.z*.5*exp(-dot(dh,dh)*.9);
  if(uFret<.5){ vec4 q=uStr[i]; float age=q.y, bend=0., k=x/uSpread;
    for(float h=1.;h<6.5;h++) bend+=sin(h*3.14159*q.x)*sin(h*3.14159*s)/(h*h)*cos(age*h*(36.+k*7.))*exp(-age*(.9+h*.5));
    p+=n*bend*q.z*q.x*(1.-q.x)*4.*min(1.,3./z);
    float run=abs(s-q.x)-age*.9;
    level+=q.w*exp(-age*1.2)*smoothstep(.04,-.06,run)*.8+q.w*exp(-pow(run/.05,2.))*exp(-age*1.3); }
  // Opening a song: light rushes in from the horizon, then the land splits and passes on both sides.
  if(uWave>=0.){ float q=s-uWave*1.9; if(uFret>.5) q=(1./z-1./${FAR}.)/(1./${NEAR}-1./${FAR}.)-uWave*1.9; level+=1.5*exp(-pow(q/.16,2.))+.9*smoothstep(0.,-.1,q)*exp(-max(0.,-q)*1.1); }
  if(uFret<.5) p.x+=sign(x)*uPart*uSize.x*(.25+.9*s); p.y+=uPart*uSize.y*(uFret>.5?.9*min(1.,3./z):.5*s);
  vLit=vTint=mix(uTint,rainbow(p.x/uSize.x),clamp(uWave*3.,0.,1.)); // the net is one light, and shows all four only while a song opens
  vLevel=level*fog; vCore=clamp(5.5/z,.75,1.9); vEnd=(uFret>.5?1.:smoothstep(0.,.04,s))*(uFret>.5?exp(-uPart*7.):1.-uPart*.6);
  vHalf=mix(vCore*2.2+.6,(uFret>.5?16.:26.)*mix(.22,1.,smoothstep(9.,3.5,z)),smoothstep(0.,.3,vLevel)); vD=e*vHalf; p+=n*vD;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
}`;
const FRAG = COMMON + `in float vD,vLevel,vRest,vCore,vEnd; flat in float vHalf; in vec3 vTint,vLit; out vec4 o;
void main(){ float d=abs(vD), core=exp(-d*d/(vCore*vCore));
  vec3 c=mix(vTint,vec3(1.,.97,.93),smoothstep(.28,.62,vRest)*.55)*core*vRest;
  c+=core*(vLit*vLevel*1.3+vec3(1.,.95,.9)*max(0.,vLevel-.3)*.7);
  c+=vLit*vLevel*(exp(-d*.42)*.45+exp(-d*.13)*.16)*smoothstep(vHalf,vHalf*.5,d);
  o=vec4(c*vEnd,1.); }`;
// Light coming out from under the search bar, brightest where it is walking round the edge or where the pointer is.
const QUAD = COMMON + `const vec2 P[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.)); void main(){ gl_Position=vec4(P[gl_VertexID],0.,1.); }`;
const GLOW = COMMON + `uniform vec2 uSize; uniform vec4 uBar; uniform float uT,uPower,uScale,uSky,uHaze; uniform vec3 uTint,uLamp; out vec4 o;
void main(){ vec2 p=vec2(gl_FragCoord.x,uSize.y*uScale-gl_FragCoord.y)/uScale-uBar.xy; float r=uBar.w;
  vec2 q=abs(p)-uBar.zw+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; float inside=step(-5.,d); d=max(d,0.);
  float a=p.x/uBar.z*1.15+sign(p.y)*.35-uT*.55, l=(.55*exp(-d*.075)+.16*exp(-d*.024)+.9*exp(-d*.9))*mix(.42+.58*pow(.5+.5*sin(a),1.5),.16+2.1*exp(-dot(p-uLamp.xy,p-uLamp.xy)/14000.),uLamp.z);
  vec2 s=(p+uBar.xy-vec2(uSize.x*.5,uSky))/uSize; float haze=exp(s.y<0.?s.y*7.:-s.y*16.)*exp(-s.x*s.x*7.)*.12*uHaze;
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
  scene = program(VERT, FRAG); glow = program(QUAD, GLOW); gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0.012, 0.012, 0.013, 1);
  return true;
}
let scale = 1;
export function resize(w, h, horizon, box) {
  W = w; H = h; floor = horizon; bar = box; lens = Math.max((h - horizon) * 1.35, 240); spread = Math.max(6, W * 0.56 * FAR / lens); count = W <= 640 ? 34 : 72;
  scale = Math.min(devicePixelRatio, 2); const c = gl.canvas; c.width = Math.round(w * scale); c.height = Math.round(h * scale); gl.viewport(0, 0, c.width, c.height);
}
export function show(scrolled) { slide = scrolled; }
// How close the pointer is to the search bar: 1 on it, 0 from 170 pixels away.
export function light(x, y) { const gap = Math.hypot(Math.max(0, Math.abs(x - bar[0]) - bar[2]), Math.max(0, Math.abs(y + slide - bar[1]) - bar[3])); lamp.want = Math.max(0, 1 - gap / 170); lamp.tx = x - bar[0]; lamp.ty = y + slide - bar[1]; if (lamp.on < 0.02) { lamp.x = lamp.tx; lamp.y = lamp.ty; } }
const ground = (x, y) => { const z = Math.min(FAR * 0.8, Math.max(NEAR * 1.15, lens * EYE / Math.max(1, y - floor))); return [(x - W / 2) * z / lens, z]; };
export function reach(x, y, on) { y += slide; [hand.tx, hand.tz] = ground(x, y); hand.want = on && y > floor ? 1 : 0; if (hand.on < 0.05) { hand.x = hand.tx; hand.z = hand.tz; } }
// Every string that the pointer's path crosses, in the order it meets them.
export function crossed(x0, y0, x1, y1) { y0 += slide; y1 += slide;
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
  const soon = 1 - Math.exp(-dt * 14); lamp.x += (lamp.tx - lamp.x) * soon; lamp.y += (lamp.ty - lamp.y) * soon; lamp.on += (lamp.want - lamp.on) * (1 - Math.exp(-dt * 6)); if (Math.abs(lamp.want - lamp.on) > 0.01 || Math.hypot(lamp.tx - lamp.x, lamp.ty - lamp.y) > 0.5 && lamp.on > 0.02) busy = true;
  for (let i = 0; i < count; i++) { const g = strings[i]; g.age += dt; data.set([g.s, g.age, g.amp, g.light], i * 4); if (g.age < 3.5) busy = true; }
  gl.clear(gl.COLOR_BUFFER_BIT);
  // Opening a song lifts the horizon, so the floor becomes the whole room before it splits.
  const lift = smooth(0, 0.5, wave), sky = lerp(floor, H * 0.3, lift), focal = lerp(lens, H * 0.86, lift);
  let { at } = scene; gl.useProgram(scene.p);
  gl.uniform2f(at.uSize, W, H); gl.uniform4fv(at.uStr, data); gl.uniform3f(at.uHand, hand.x, hand.z, hand.on); gl.uniform3fv(at.uTint, AMBER);
  for (const [n, v] of Object.entries({ uT: t, uCount: count, uPart: part, uWave: wave, uSpread: spread, uSky: sky, uFocal: focal })) gl.uniform1f(at[n], v);
  gl.uniform1f(at.uFret, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, FRETS);
  gl.uniform1f(at.uFret, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, POINTS * 2, count);
  if (wave < 0.4) {
    const fade = 1 - 2.5 * Math.max(0, wave);
    ({ at } = glow); gl.useProgram(glow.p); gl.uniform2f(at.uSize, W, H); gl.uniform4f(at.uBar, bar[0], bar[1], bar[2], bar[3]); gl.uniform3fv(at.uTint, AMBER); gl.uniform3f(at.uLamp, lamp.x, lamp.y, lamp.on);
    for (const [n, v] of Object.entries({ uSky: sky, uHaze: fade, uT: t, uScale: scale, uPower: (0.62 + (focus ? 0.5 : 0)) * fade * Math.max(0, 1 - slide / H * 2.8) })) gl.uniform1f(at[n], v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return busy;
}
