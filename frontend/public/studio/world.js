// The studio Home flies through: a dark city of light with a wall of lyrics, a piano, a guitar and a staircase in it. Everything here is silent.
import { pace } from './pace.js';
import * as T from './three.module.min.js';
import { block } from './stage.js';
import { SONGS, parse, shift, keyAfter, describe, TUNING } from './songs.js';
import { shapes } from './ways.js';
import { label, voice } from './theory.js';
import { LEVELS } from './levels.js';

const C = { amber: new T.Color(1, .42, .06), green: new T.Color(.02, .92, .16), pink: new T.Color(1, .07, .3), blue: new T.Color(.13, .34, 1) };
const SONG = [0, 0, -24], PIANO = [92, 0, -62], GUITAR = [-84, 0, -112], STAIR = [14, 0, -196];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, glide = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };

// Where the camera stands and looks at each stop. `side` is where the subject sits: -1 left, 1 right. `wide` is how much further back a phone stands.
export const SHOTS = [
  { eye: [0, 7, 62], look: [0, 8, -20], side: 0, roll: 0 },
  { eye: [-25, 5, 28], look: [1, 9, -24], side: 1.75, back: 1.65 },
  { eye: [-22, 13.5, -17], look: [20, 9.4, -26], side: .35, roll: -.05 },
  { eye: [73, 19, -2], look: [94, 9, -63], side: -1.2, back: 1.3 },
  { eye: [116, 4.6, -47], look: [84, 6.2, -64], side: .5, roll: .04 },
  { eye: [-74, 21, -84], look: [-101, 4.500, -114], side: 1, back: 1.35 },
  { eye: [-140, 8, -76], look: [-127, 10.500, -114], side: -1, back: 1.5 },
  { eye: [-26, 9, -148], look: [12, 12.500, -198], side: 1.2, back: 1.45 },
  { eye: [2, 140, 92], look: [2, 0, -104], side: 0, back: 1.700 },
];
// One direction leads and the other follows, and a long way lifts the camera over the city.
export function cameraAt(t, tall) {
  const i = clamp(Math.floor(t), 0, SHOTS.length - 2), f = clamp(t - i), pose = s => ({ eye: s.eye.map((v, k) => s.look[k] + (v - s.look[k]) * (tall ? s.back ?? 1.15 : 1)), look: s.look }), a = pose(SHOTS[i]), b = pose(SHOTS[i + 1]);
  const lead = glide((f - .08) / .76), late = glide((f - .16) / .76), k = glide((f - .1) / .8), far = Math.hypot(b.eye[0] - a.eye[0], b.eye[2] - a.eye[2]), m = (p, q, x) => p + (q - p) * x, drift = f < .5 ? f : f - 1;
  const eye = [m(a.eye[0], b.eye[0], i % 2 ? late : lead) + drift * 3, m(a.eye[1], b.eye[1], k) + Math.sin(Math.PI * k) * Math.max(0, far - 50) * .06, m(a.eye[2], b.eye[2], i % 2 ? lead : late)], look = a.look.map((v, n) => m(v, b.look[n], n === 1 ? k : late));
  return { eye, look, side: m(SHOTS[i].side, SHOTS[i + 1].side, k), roll: m(SHOTS[i].roll ?? 0, SHOTS[i + 1].roll ?? 0, k) + Math.sin(Math.PI * k) * clamp((a.eye[0] - b.eye[0]) * .0009, -.09, .09), k };
}

export function world(canvas) {
  const phone = Math.min(innerWidth, innerHeight) < 600, gl = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false }); gl.autoClear = true; gl.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), root = new T.Group(), cam = new T.PerspectiveCamera(34, 1, .5, 600); scene.add(root); scene.background = new T.Color(0x010202); scene.fog = new T.FogExp2(0x010202, .0085);
  { const room = new T.Scene(), lamp = (x, y, z, w, h, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); }; lamp(0, 4, -9, 16, 1.4, 10); lamp(-9, 5, 1, 1, 8, 7); lamp(9, 5, 1, 1, 8, 7); lamp(0, 9, 5, 14, 2, 1.500); const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(room, .03).texture; scene.environmentIntensity = .16; p.dispose(); }
  const time = { value: 0 }, haze = { value: .0085 }, hit = { value: [0, 0, 0, 0] }, hand = { value: new T.Vector3(0, -999, 0) }, lit = { value: Array.from({ length: 4 }, () => new T.Vector4()) };
  // uLit: where the stream arrives at a place (x, z), how far the light has spread from there, and how bright its front is. Everything belongs to the nearest place and is dark until then.
  const LIT = 'uniform vec4 uLit[4]; float alight(vec3 w){ float m=1e9,f=0.,g=0.; for(int i=0;i<4;i++){ float d=distance(w.xz,uLit[i].xy); if(d<m){ m=d; f=uLit[i].z; g=uLit[i].w; } } return mix(.06,1.,1.-smoothstep(f-12.,f,m))+g*exp(-pow((m-f)/4.,2.)); }\n';
  const FOG = LIT + 'uniform float uFog; float mist(vec3 w){ float d=length(w-cameraPosition)*uFog; return exp(-d*d); } float fog(vec3 w){ return mist(w)*alight(w); }';
  const own = (vertex, fragment, uniforms = {}, more = {}) => new T.ShaderMaterial({ uniforms: { uTime: time, uFog: haze, uLit: lit, ...uniforms }, vertexShader: vertex, fragmentShader: FOG + fragment, transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...more });
  const add = (g, m, x = 0, y = 0, z = 0, to = root) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o; };
  const place = ([x, y, z], turn = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = turn; root.add(g); return g; };
  const black = (rough = .3) => new T.MeshStandardMaterial({ color: 0x060707, roughness: rough, metalness: .2, envMapIntensity: .9 });
  const glow = (color, power = 1) => new T.MeshBasicMaterial({ color: color.clone().multiplyScalar(power) });

  /* words made of light */
  const face = getComputedStyle(document.documentElement).getPropertyValue('--show').trim() || 'Instrument', cache = new Map();
  function sign(text, weight = 700) { // white letters on nothing; the size of one is always 1 unit of capital height
    const id = text + weight; if (cache.has(id)) return cache.get(id); const cv = document.createElement('canvas'), g = cv.getContext('2d'), k = text.length < 5 ? 2 : 1, size = 128 * k, font = `${weight} ${size}px ${face}, Instrument, sans-serif`; g.font = font; const w = Math.ceil(g.measureText(text).width) + 24 * k; cv.width = w; cv.height = 184 * k; g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(text, 12 * k, 132 * k);
    const map = new T.CanvasTexture(cv); map.anisotropy = 8; map.colorSpace = T.NoColorSpace; const out = { map, w: w / 92 / k, h: 184 / 92, base: (184 - 132) / 92, pad: 12 / 92 }; cache.set(id, out); return out; }
  const letters = (color, power) => own('varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    'varying vec2 vUv; varying vec3 vW; uniform sampler2D uMap; uniform vec3 uColor; uniform float uPower; void main(){ gl_FragColor=vec4(uColor*uPower*texture2D(uMap,vUv).r*fog(vW),1.); }', { uMap: { value: null }, uColor: { value: color.clone() }, uPower: { value: power } }, { side: T.DoubleSide });
  function say(o, text) { const s = sign(text); o.material.uniforms.uMap.value = s.map; o.scale.set(s.w * o.size, s.h * o.size, 1); o.wide = s.w * o.size; o.position.x = o.at[0] + (o.left ? o.wide / 2 - s.pad * o.size : 0); o.position.y = o.at[1] + (s.h / 2 - s.base) * o.size; o.text = text; return o; }
  const flat = new T.PlaneGeometry(1, 1), words = (text, color, power, size, x, y, z, to, left) => { const o = add(flat, letters(color, power), x, y, z, to); Object.assign(o, { size, at: [x, y], left }); return say(o, text); };

  let dust; /* the city: thousands of thin lamps that rise and fall with the music near them */
  const PLACES = [[SONG, C.amber], [PIANO, C.green], [GUITAR, C.pink], [STAIR, C.blue]], clear = (x, z) => Math.abs(x) < 34 && z > -34 || Math.abs(x - PIANO[0]) < 34 && z > -76 && z < -16 || x > -146 && x < -44 && z > -128 && z < -66 || x > -36 && x < 44 && z > -226 && z < -138 && z > -190 - x * .7 || x > 40 && x < 74 && z > -40 && z < -10;
  const seeds = []; { let n = 7; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, gap = phone ? 6.4 : 4.7; for (let x = -176; x < 176; x += gap) for (let z = -270; z < 34; z += gap) { const X = x + rnd() * gap, Z = z + rnd() * gap, tall = rnd(); if (!clear(X, Z)) seeds.push([X, Z, .8 + tall ** 4 * 15 + tall * 2.500, rnd()]); } }
  { const g = new T.InstancedBufferGeometry(), b = new T.BoxGeometry(.13, 1, .13).translate(0, .5, 0); g.index = b.index; g.attributes.position = b.attributes.position; g.instanceCount = seeds.length; g.setAttribute('aSeed', new T.InstancedBufferAttribute(new Float32Array(seeds.flat()), 4));
    const m = add(g, own(`attribute vec4 aSeed; varying vec3 vW,vC; varying float vUp,vOn; uniform float uTime; uniform float uHit[4]; uniform vec3 uHand; uniform vec2 uAt[4]; uniform vec3 uCol[4];
      void main(){ vec3 c=vec3(0.); float sum=0., push=0.; for(int i=0;i<4;i++){ float d=distance(aSeed.xy,uAt[i]), w=1./(d*d*d*d+4000.); c+=uCol[i]*w; sum+=w; push+=uHit[i]*exp(-d*.022)*(.5+.5*sin(d*.35-uTime*7.+aSeed.w*2.)); } vC=c/sum;
        float near=exp(-pow(distance(aSeed.xy,uHand.xz)/11.,2.)), beat=.62+.2*sin(uTime*(.5+aSeed.w)+aSeed.w*40.)+push*.55+near*.9; float h=aSeed.z*beat+near*2.; vUp=position.y; vOn=.32+push*1.1+near*1.6;
        vW=vec3(position.x+aSeed.x,position.y*h,position.z+aSeed.y); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(vW,1.); vW=(modelMatrix*vec4(vW,1.)).xyz; }`,
      'varying vec3 vW,vC; varying float vUp,vOn; void main(){ float tip=smoothstep(.0,1.,vUp); gl_FragColor=vec4((vC*(.1+.75*tip*tip)+vec3(.5)*smoothstep(.93,1.,vUp))*vOn*fog(vW)*smoothstep(5.,16.,length(vW-cameraPosition)),1.); }',
      { uHit: hit, uHand: hand, uAt: { value: PLACES.map(([p]) => new T.Vector2(p[0], p[2])) }, uCol: { value: PLACES.map(([, c]) => c) } })); m.frustumCulled = false; }
  { const n = phone ? 260 : 620, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(i * 137.5) % 320 - 160, (i * 31.7) % 46 + 1, 40 - (i * 91.3) % 300], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3));
    const p = new T.Points(g, own('varying vec3 vW; uniform float uTime; void main(){ vW=position+vec3(sin(uTime*.12+position.z),sin(uTime*.2+position.x)*.8,0.)*1.500; vec4 q=viewMatrix*modelMatrix*vec4(vW,1.); gl_PointSize=clamp(70./-q.z,1.,5.); gl_Position=projectionMatrix*q; }', 'varying vec3 vW; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.5,.55,.55)*smoothstep(.5,.1,d)*mist(vW)*.55,1.); }')); p.frustumCulled = false; root.add(p); dust = p; }

  /* songs: a wall of lyrics whose chords move to another key */
  const song = SONGS[0].id === 'amazing-grace' ? SONGS[0] : SONGS.find(s => s.id === 'amazing-grace'), wall = place(SONG), rows = [], chords = [];
  parse(song.text).filter(p => p.type === 'line').slice(0, 4).forEach((p, r) => { let x = -18.5; const y = 14.2 - r * 4.1; const row = []; for (const w of p.words) { for (const s of w) { if (s.chord) { const c = words(s.chord, C.amber, 1.5, .95, x, y + 2.15, .1, wall, true); c.raw = s.chord; c.lit = 0; chords.push(c); } if (s.text) { const o = words(s.text, new T.Color(1, .93, .84), .3, 1.34, x, y, 0, wall, true); o.on = 0; row.push(o); x += o.wide - 24 / 92 * o.size; } } x += .62; } rows.push(row); });
  const sung = rows.flat(); let key = 0, spoken = -1;
  const singing = t => { const n = Math.floor(t / .42) % (sung.length + 6); if (n === spoken) return; spoken = n; if (n === 0) { key = (key + 1) % 4; const by = [0, 3, 10, 5][key]; for (const c of chords) { say(c, shift(c.raw, by, keyAfter(song.key, by))); c.lit = 1; } hit.value[0] = 1; } const o = sung[n]; if (!o) return; o.on = 1; const c = chords.find(c => Math.abs(c.at[0] - o.at[0]) < .1 && Math.abs(c.at[1] - o.at[1] - 2.15) < .1); if (c) { c.lit = 1; hit.value[0] = Math.max(hit.value[0], .7); } };


  /* piano: notes come down as bars of light and press the keys they land on */
  const stage = place(PIANO, -.12), WAY = [[0, ''], [9, 'm'], [5, ''], [7, '']].map(([root, kind]) => ({ root, kind })), LOW = 48, HIGH = 84, isBlack = m => [1, 3, 6, 8, 10].includes(m % 12), STEP = 2.4, FALL = 6.2, keys = new Map(); let whites = 0;
  for (let m = LOW; m <= HIGH; m++) if (!isBlack(m)) whites++;
  { let x = -whites / 2 * 1.600 + .8; const w = block(1.5, 1, 9.4, .12).translate(0, 0, 4.7), b = block(.92, 1.1, 5.9, .14).translate(0, .62, 2.95); for (let m = LOW; m <= HIGH; m++) { const dark = isBlack(m), mat = new T.MeshStandardMaterial({ color: dark ? 0x050606 : 0x1b1e1c, roughness: dark ? .22 : .36, envMapIntensity: dark ? 2 : 1.300, emissive: C.green, emissiveIntensity: 0 }), k = add(dark ? b : w, mat, dark ? x - .8 : x, 2.4, 0, stage); keys.set(m, { k, x: dark ? x - .8 : x, on: 0, dark }); if (!dark) x += 1.6; } }
  add(block(whites * 1.6 + 2.2, 2.6, 4, .3), black(), 0, 2.500, -2.05, stage); add(block(whites * 1.6 + 2.2, 1.500, 1, .25), black(), 0, 1.700, 9.95, stage); for (const s of [-1, 1]) add(block(1, 2.2, 13, .25), black(), s * (whites * .8 + .56), 2.1, 4, stage);
  add(new T.BoxGeometry(whites * 1.6 + 1, .07, .07), glow(C.green, 1.4), 0, 3.6, -.1, stage); // the strip of light behind the keys
  const falls = []; WAY.forEach((c, i) => { voice(c, 60).forEach((m, n) => { while (m < LOW) m += 12; falls.push({ m, at: i * STEP + n * .02, long: STEP * .84 }); }); const up = voice(c, 72).slice(1); [0, 1, 2, 1].forEach((n, k) => { let m = up[n % up.length]; while (m > HIGH) m -= 12; falls.push({ m, at: i * STEP + (k + .5) * STEP / 4, long: STEP / 9 }); }); });
  const LOOP = STEP * 4, bars = [], barLook = () => own('varying vec3 vW; varying vec2 vUv; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', 'varying vec3 vW; varying vec2 vUv; uniform float uFloor; void main(){ if(abs(vW.y)<uFloor) discard; float e=min(vUv.x,1.-vUv.x), top=smoothstep(26.,9.,abs(vW.y)); gl_FragColor=vec4((vec3(.015,.85,.13)*(.2+.6*smoothstep(.14,0.,e))+vec3(.2)*exp(-(abs(vW.y)-uFloor)*2.2))*top*fog(vW),1.); }', { uFloor: { value: 3.05 } }, { side: T.FrontSide });
  { const look = barLook(), g = new T.BoxGeometry(1, 1, .5).translate(0, .5, 0); for (const f of falls) for (let n = 0; n < 2; n++) { const k = keys.get(f.m), b = add(g, look, k.x, 0, k.dark ? 3.2 : 6.6, stage); b.scale.set(k.dark ? .8 : 1.3, f.long * FALL * .94, 1); bars.push({ b, f, n }); } }
  const chordSign = words('C', C.green, .85, 7.5, -13, 12, -13, stage); chordSign.next = words('Am', C.green, .16, 4.2, 6, 12, -15, stage); let chordNow = -1;
  const playing = t => { const T0 = t % LOOP, i = Math.floor(T0 / STEP); if (i !== chordNow) { chordNow = i; say(chordSign, label(WAY[i])); chordSign.pop = 1; say(chordSign.next, label(WAY[(i + 1) % 4])); hit.value[1] = 1; } for (const k of keys.values()) k.want = 0; for (const { b, f, n } of bars) { const a = f.at - T0 + (n ? LOOP : 0), y = 3 + a * FALL; b.visible = y < 27 && a + f.long > 0; b.position.y = y; if (a <= 0 && a + f.long > 0) { const k = keys.get(f.m); k.want = 1; } } };

  /* guitar: a neck as long as a street, with lamps where the fingers go */
  const neck = place(GUITAR, .04), LONG = 74, FRET = 6.6, WIDE = 10, sx = f => 6 - LONG / 2 + f * FRET, sz = s => -(s - 2.5) * 1.55;
  add(block(LONG, 1.500, WIDE, .5), new T.MeshStandardMaterial({ color: 0x1a0d0a, roughness: .42, metalness: 0, envMapIntensity: 1.400 }), 0, 1.700, 0, neck); add(new T.BoxGeometry(1, 1.100, WIDE), new T.MeshStandardMaterial({ color: 0xd9ddd8, roughness: .4 }), sx(0) - .3, 2.700, 0, neck);
  for (let f = 1; f < 10; f++) add(new T.CylinderGeometry(.16, .16, WIDE, 10).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xaeb6b2, roughness: .2, metalness: 1, envMapIntensity: 2.500 }), sx(f), 2.52, 0, neck);
  for (const f of [3, 5, 7, 9]) add(new T.CylinderGeometry(.45, .45, .04, 28), new T.MeshStandardMaterial({ color: 0xc9cec9, roughness: .3 }), sx(f - .5), 2.47, 0, neck);
  const strings = Array.from({ length: 6 }, (_, s) => { const amp = { value: 0 }, m = add(new T.CylinderGeometry(.05 + (5 - s) * .018, .05 + (5 - s) * .018, LONG, 6, 120, true).rotateZ(Math.PI / 2), own(`varying vec3 vW; uniform float uTime,uAmp; void main(){ vec3 p=position; float u=clamp((p.x+${(LONG / 2).toFixed(1)})/${LONG.toFixed(1)},0.,1.); p.z+=uAmp*sin(3.1416*u)*sin(uTime*58.)*.42; vW=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, 'varying vec3 vW; uniform float uAmp; void main(){ gl_FragColor=vec4((vec3(1.,.09,.32)*(.3+uAmp*1.4)+vec3(.3)*(.08+uAmp*.8))*fog(vW),1.); }', { uAmp: amp }), 0, 3.05, sz(s), neck); m.frustumCulled = false; return { amp, m }; });
  const dots = Array.from({ length: 6 }, () => { const g = new T.Group(), ball = add(new T.SphereGeometry(.78, 28, 18), new T.MeshStandardMaterial({ color: 0xff2f6e, emissive: C.pink, emissiveIntensity: .5, roughness: .6, envMapIntensity: .3 }), 0, 0, 0, g), n = words('1', new T.Color(1, 1, 1), 1.6, .72, 0, 0, 0, g); ball.scale.y = .72; n.rotation.x = -Math.PI / 2; n.renderOrder = 4; n.material.depthTest = false; neck.add(g); g.to = new T.Vector3(0, 3.200, 0); g.n = n; return g; });
  const ROW = [[7, ''], [4, 'm'], [0, ''], [2, '']], name = words('G', C.pink, .8, 8, -20, 6.5, -17, neck); let held = -1, plucked = [];
  const holding = t => { const i = Math.floor(t / 2.8) % 4; if (i === held) return; held = i; const [root, kind] = ROW[i], d = describe(label({ root, kind })), w = shapes(TUNING, root, kind, d.frets)[0]; say(name, label({ root, kind })); name.pop = 1; hit.value[2] = 1; let k = 0; plucked = []; w.frets.forEach((f, s) => { if (f > 0) { const g = dots[k++]; g.visible = true; g.to.set(sx(f - .42), 3.05, sz(s)); say(g.n, String(w.on[s])); g.n.position.set(0, .62, .02); } if (f >= 0) plucked.push([s, t + .35 + s * .05]); }); for (; k < 6; k++) dots[k].visible = false; };
  // the head of the guitar: a dial as tall as a house
  const dial = place([GUITAR[0] - 42, 0, GUITAR[2] - 2], .06), lamps = [], swing = new T.Group(); dial.add(swing); swing.position.y = 3.2;
  for (let i = -20; i <= 20; i++) { const a = i / 20 * 1.1, big = i % 10 === 0, l = add(new T.BoxGeometry(.2, big ? 2 : 1.250, .2), new T.MeshBasicMaterial(), Math.sin(a) * 14.5, 3.2 + Math.cos(a) * 14.5, 0, dial); l.rotation.z = -a; lamps.push({ l, c: i * 2.500, v: 0 }); }
  add(new T.CylinderGeometry(.05, .17, 13, 12).translate(0, 6.5, 0), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.5, 1.5) }), 0, 0, .1, swing); add(new T.SphereGeometry(.8, 28, 20), black(.2), 0, 3.2, .2, dial); const note = words('E', C.pink, 1, 4.300, 0, 6.6, -.6, dial), tint = new T.Color(); let cents = -44, good = 0;
  const tuning = t => { const u = t % 9, i = Math.floor(t / 9) % 6, from = [-44, 32, -26, 40, -36, 22][i], s = clamp((u - 1) / 4.500), want = from * (1 - smooth(s)) + (s > 0 && s < 1 ? Math.sin(t * 9) * 2.500 * (1 - s) : 0); const letter = 'EADGBE'[i]; if (note.text !== letter) say(note, letter); return want; };

  /* the course: eleven steps that climb out of the city */
  const climb = place(STAIR), tread = block(9.6, .7, 5, .16), treads = LEVELS.map(([title], i) => { const g = new T.Group(); g.position.set(-22 + i * 4.5, 1 + i * 2.2, 9 - i * 2.7 + Math.sin(i * .9)); g.rotation.y = -.3; climb.add(g); add(tread, black(.25), 0, 0, 0, g); const edge = add(new T.BoxGeometry(9.6, .1, .1), glow(C.blue, .25), 0, .1, 2.54, g), n = words(String(i + 1), C.blue, .3, 1.9, -4.5, .62, 1.4, g, true), w = words(title, new T.Color(.72, .82, 1), .25, .8, 0, .62, 1.4, g, true); w.at[0] = -4.5 + n.wide + .2; say(w, title); if (w.wide + n.wide > 9) { w.size *= (8.800 - n.wide) / w.wide; say(w, title); } return { g, edge, n, w, v: 0 }; });
  
  /* the string from the search bar: it leads the way from one place to the next */
  const path = new T.CatmullRomCurve3([[0, 3, 58], [-8, 1.2, 20], [-21, .8, -14], [0, .8, -19], [22, .8, -19], [46, 3, -26], [66, 1.2, -45], [92, .9, -48], [118, 1.200, -52], [126, 9, -76], [80, 13, -98], [10, 10, -92], [-38, 6, -104], [-84, 5, -104.5], [-132, 2, -106], [-128, 5, -140], [-70, 9, -166], [-24, 1.500, -172], [-8, 2, -180], [10, 9, -188], [28, 18, -198], [44, 27, -210], [40, 46, -226], [10, 80, -240]].map(p => new T.Vector3(...p)), false, 'centripetal'), head = { value: 0 };
  const NOISE = 'float h1(float x){ return fract(sin(x*127.1)*43758.5453); } float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }';
  const lead = add(new T.TubeGeometry(path, phone ? 1100 : 1800, .13, 8), own(`varying vec3 vW; varying float vU,vN; uniform float uTime; ${NOISE} void main(){ vU=uv.x; vN=n1(vU*210.-uTime*1.5)*n1(vU*67.-uTime*.8+9.); vW=(modelMatrix*vec4(position+normal*(vN*.62-.05),1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `varying vec3 vW; varying float vU,vN; uniform float uHead,uTime; void main(){ if(vU>uHead) discard; vec3 a=vec3(1.,.42,.06),b=vec3(.02,.92,.16),c=vec3(1.,.07,.3),d=vec3(.13,.34,1.); vec3 k=vU<.33?mix(a,b,smoothstep(.2,.3,vU)):vU<.62?mix(b,c,smoothstep(.45,.56,vU)):mix(c,d,smoothstep(.68,.76,vU)); float run=smoothstep(.3,.75,vN); gl_FragColor=vec4((k*(1.15+run*2.)+vec3(.3)*run+vec3(1.4)*smoothstep(uHead-.006,uHead,vU))*mist(vW),1.); }`, { uHead: head })); lead.frustumCulled = false;

  /* the stream reaches a place, and from there a wave of light switches everything on */
  const line = path.getSpacedPoints(600), meets = [[-21, -14], [72, -47], [-40, -104], [-21, -174]].map(([x, z], i) => { let u = 0, best = 1e9; line.forEach((p, k) => { const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; u = k / 600; } }); lit.value[i].set(x, z, 0, 0); return { u, on: 0 }; });
  const MARKS = [[0, .045], [.72, meets[0].u], [2.72, meets[1].u], [4.7, meets[2].u], [6.66, meets[3].u], [8, 1.02]]; // where the stream is at each stop
  const streamAt = t => { const k = Math.max(1, MARKS.findIndex(([s]) => t <= s)), [a, p] = MARKS[k - 1], [b, q] = MARKS[k]; return p + (q - p) * clamp((t - a) / (b - a)); };
  scene.traverse(({ material: m }) => { if (!m || m.isShaderMaterial || m.onBeforeCompile.lit) return; m.onBeforeCompile = s => { s.uniforms.uLit = lit; s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvL=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = 'varying vec3 vL;\n' + LIT + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb*=alight(vL);'); }; m.onBeforeCompile.lit = true; });

  /* a floor like black glass, and the glow around everything bright */
  const type = T.HalfFloatType, target = (o = {}) => new T.WebGLRenderTarget(2, 2, { type, depthBuffer: false, ...o }), main = target({ depthBuffer: true, samples: 2 }), under = target({ depthBuffer: true }), levels = Array.from({ length: 4 }, () => [target(), target()]);
  const floor = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uFog: haze, uLit: lit, uMap: { value: under.texture }, uSize: { value: new T.Vector2() }, uAt: { value: PLACES.map(([p]) => new T.Vector2(p[0], p[2])) }, uCol: { value: PLACES.map(([, c]) => c) }, uHit: hit }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `${FOG} varying vec3 vW; uniform sampler2D uMap; uniform vec2 uSize; uniform vec2 uAt[4]; uniform vec3 uCol[4]; uniform float uHit[4]; float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 u=gl_FragCoord.xy/uSize; vec3 c=vec3(0.); float s=0., j=n(gl_FragCoord.xy); for(int i=0;i<5;i++){ float k=(float(i)+j)/5., w=1.-k*.8; c+=texture2D(uMap,u-vec2((n(vec2(float(i),j))-.5)*.004,k*k*.05)).rgb*w; s+=w; } vec3 v=normalize(cameraPosition-vW); float f=.16+.6*pow(1.-max(0.,v.y),3.); vec3 pool=vec3(0.),ring=vec3(0.); for(int i=0;i<4;i++){ float d=distance(vW.xz,uAt[i]); pool+=uCol[i]*exp(-d*d*.0011)*(.02+.035*uHit[i]); d=distance(vW.xz,uLit[i].xy)-uLit[i].z; ring+=uCol[i]*uLit[i].w*(exp(-d*d*.12)*.5+exp(-abs(d)*.12)*.1); } gl_FragColor=vec4(vec3(.0015,.002,.002)+c/s*f+pool*fog(vW)+ring*mist(vW),1.); }` })); scene.add(floor);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), over = new T.Scene().add(quad), eyeless = new T.Camera(); quad.frustumCulled = false; const pass = (f, u) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D a,b; uniform vec2 d; uniform float k; ' + f });
  const blur = pass('void main(){ vec3 c=texture2D(a,u).rgb*.227; c+=(texture2D(a,u+d*1.385).rgb+texture2D(a,u-d*1.385).rgb)*.316; c+=(texture2D(a,u+d*3.231).rgb+texture2D(a,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(min(c,vec3(12.)),1.); }', { a: { value: null }, d: { value: new T.Vector2() } });
  const join = pass('void main(){ gl_FragColor=vec4(texture2D(a,u).rgb+texture2D(b,u).rgb*k,1.); }', { a: { value: null }, b: { value: null }, k: { value: .8 } });
  const last = pass('float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ vec3 c=texture2D(a,u).rgb+texture2D(b,u).rgb*.3; c*=1.-.42*pow(length((u-.5)*vec2(1.1,1.)),2.)*1.6; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.4545))*k+(n(u*913.)-.5)/160.*k,1.); }', { a: { value: null }, b: { value: null }, k: { value: 1 } });
  const shoot = (m, to, set) => { for (const q in set) m.uniforms[q].value = set[q]; quad.material = m; gl.setRenderTarget(to); gl.render(over, eyeless); };

  let W = 0, H = 0, most = Math.min(devicePixelRatio, phone ? 2 : 1.500), ratio = most, scale = 1; const mouse = new T.Vector2(), ease = new T.Vector2(), ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), P = new T.Vector3(), step = new T.Vector2();
  const keep = pace(.6, s => { scale = s; fit(); });
  function fit(w = W, h = H) { W = w; H = h; ratio = scale * Math.min(most, Math.sqrt((phone ? 1.4e6 : 2.4e6) / (w * h))); /* a big screen gets the same work as a small one */ gl.setPixelRatio(ratio); gl.setSize(w, h, false); const x = Math.round(w * ratio), y = Math.round(h * ratio); main.setSize(x, y); under.setSize(x >> 1, y >> 1); levels.forEach(([p, q], i) => { const a = Math.max(2, x >> i + 1), b = Math.max(2, y >> i + 1); p.setSize(a, b); q.setSize(a, b); }); floor.material.uniforms.uSize.value.set(x, y); cam.aspect = w / h; }
  function draw(t, dt) { // t: which stop, 1.5 is halfway from the first to the second
    const now = time.value += dt, tall = H > W, v = cameraAt(t, tall), near = n => Math.abs(t - n) < 1.4 || t > 7.2; wall.visible = t < 2.900 || t > 7.2; stage.visible = near(3.5); neck.visible = dial.visible = near(5.5); climb.visible = t > 5.900; const soft = 1 - Math.exp(-dt * 8), slowly = 1 - Math.exp(-dt * 2.500);
    head.value += (streamAt(t) - head.value) * (dt ? slowly : 1);
    meets.forEach((m, i) => { const here = head.value >= m.u - .004; if (here && m.on === 0) hit.value[i] = 1; m.on = dt ? clamp(m.on + dt * (here ? .5 : -1.1)) : +here; lit.value[i].z = 170 * m.on * m.on; lit.value[i].w = m.on > 0 ? 1.6 * (1 - m.on) ** 2 : 0; }); hit.value.forEach((x, i) => { hit.value[i] = x * Math.exp(-dt * 1.900); });
    if (near(1.5)) { singing(now); for (const o of sung) { o.on *= Math.exp(-dt * .55); o.material.uniforms.uPower.value = .34 + o.on * 1.1; } for (const c of chords) { c.lit *= Math.exp(-dt * 1.500); c.material.uniforms.uPower.value = 1 + c.lit * 2.200; } }
    if (near(3.5)) { playing(now); for (const k of keys.values()) { k.on += (k.want - k.on) * (1 - Math.exp(-dt * (k.want ? 40 : 7))); k.k.rotation.x = k.on * .055; k.k.material.emissiveIntensity = k.on * (k.dark ? .9 : .8); } chordSign.pop *= Math.exp(-dt * 2); chordSign.material.uniforms.uPower.value = .6 + chordSign.pop * .8; }
    if (near(5.5)) { holding(now); plucked = plucked.filter(([s, at]) => now < at || (strings[s].amp.value = 1, false)); for (const s of strings) s.amp.value *= Math.exp(-dt * 1.700); for (const g of dots) g.position.lerp(g.to, 1 - Math.exp(-dt * 9)); name.pop *= Math.exp(-dt * 2); name.material.uniforms.uPower.value = (.5 + name.pop * .9) * (t > 7.2 ? 1 : smooth(1.900 - Math.abs(t - 5) * 2.500));
      const want = tuning(now); cents += (want - cents) * (1 - Math.exp(-dt * 14)); const ok = Math.abs(cents) < 3; good += (ok - good) * soft; swing.rotation.z = -cents / 50 * 1.1; tint.copy(C.pink).lerp(C.green, good); note.material.uniforms.uColor.value.copy(tint); note.material.uniforms.uPower.value = .9 + good * .5; for (const { l, c } of lamps) { const on = ok ? Math.abs(c) < 6 : cents < 0 ? c <= 0 && c >= cents : c >= 0 && c <= cents; l.material.color.copy(tint).multiplyScalar(on ? 2.2 : c === 0 ? .5 : .13); } }
    if (near(7)) treads.forEach((s, i) => { const u = (now * .9 - i * .45) % 9, on = u > 0 && u < 6 ? 1 : 0; s.v += (on - s.v) * soft; s.edge.material.color.copy(C.blue).multiplyScalar(.4 + s.v * 3); s.n.material.uniforms.uPower.value = .6 + s.v * 1.5; s.w.material.uniforms.uPower.value = .4 + s.v * .75; });
    haze.value = scene.fog.density = .0085 - .0066 * smooth((t - 6.95) * 1.6);
    ease.lerp(mouse, slowly); cam.fov = tall ? 46 : 34; cam.position.set(...v.eye); cam.up.set(Math.sin(v.roll), Math.cos(v.roll), 0); P.set(...v.look); cam.lookAt(P); cam.translateX(ease.x * 1.500); cam.translateY(ease.y * .7); cam.position.y = Math.max(1.4, cam.position.y); cam.lookAt(P);
    if (tall) cam.setViewOffset(W, H, 0, v.side ? H * .15 : t > 7 ? H * .1 : 0, W, H); else cam.setViewOffset(W, H, -v.side * W * .15, 0, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    ray.setFromCamera(mouse, cam); if (mouse.lengthSq() && ray.ray.intersectPlane(ground, P)) hand.value.lerp(P, hand.value.y < -9 ? 1 : soft); 
    // The city once upside down for the floor, then the right way up.
    floor.visible = dust.visible = false; root.scale.y = -1; gl.setRenderTarget(under); gl.render(scene, cam); root.scale.y = 1; floor.visible = dust.visible = true; gl.setRenderTarget(main); gl.render(scene, cam);
    let from = main.texture; for (const [p, q] of levels) { shoot(blur, p, { a: from, d: step.set(1 / p.width, 0) }); shoot(blur, q, { a: p.texture, d: step.set(0, 1 / q.height) }); from = q.texture; }
    for (let i = levels.length - 1; i > 0; i--) { shoot(join, levels[i - 1][0], { a: levels[i - 1][1].texture, b: from, k: .9 }); from = levels[i - 1][0].texture; } shoot(last, null, { a: main.texture, b: from, k: 1 });
    keep(dt);
  }
  const where = p => { P.set(...p).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; };
  // Everything is sent to the graphics card before the flight, so nothing stops for it on the way.
  for (const by of [0, 3, 10, 5]) for (const c of chords) sign(shift(c.raw, by, keyAfter(song.key, by))); for (const c of [...WAY, ...ROW.map(([root, kind]) => ({ root, kind }))]) sign(label(c)); for (const s of 'EADGB1234') sign(s);
  const ready = gl.compileAsync(scene, cam).catch(() => {}).then(() => { for (const s of cache.values()) gl.initTexture(s.map); const all = []; scene.traverse(o => { if (o.frustumCulled) { all.push(o); o.frustumCulled = false; } }); fit(W || 64, H || 64); gl.setRenderTarget(main); gl.render(scene, cam); all.forEach(o => { o.frustumCulled = true; }); });
  return { fit, draw, ready, where, places: [[0, 27, -24], [92, 30, -66], [-84, 3, -96], [-16, 0, -170]], point: (x, y) => mouse.set(x, y), get ratio() { return ratio; }, info: gl.info };
}
