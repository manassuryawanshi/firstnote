// The instrument: shapes, materials, camera, and light that spreads from the keys that are sounding.
import * as T from './three.module.min.js';

export const KEY_LEN = 5.4;
const LIGHT = new T.Color(0x0cff58); // piano is green
const FIELD = 256; // readings across the light field
const isSharp = m => [1, 3, 6, 8, 10].includes(m % 12);

let renderer, scene, camera, wall, field, fieldTex, naturals, sharps, print, printCtx, rig, haze;
let keys = [], half = 1, shift = 0;
const uniforms = { uField: { value: null }, uReach: { value: 1 }, uLight: { value: LIGHT } };

// Rounded box: a unit cube whose corners are pushed onto small spheres.
export function block(w, h, d, r, seg = 3) {
  const n = seg * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const p = g.attributes.position, nm = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  const inner = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.sign(v.x) * inner.x, Math.sign(v.y) * inner.y, Math.sign(v.z) * inner.z);
    v.normalize(); // the unit cube's middle cells become the flat faces
    nm.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  // Flat faces need flat normals.
  const flat = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), fp = flat.attributes.position;
  const e = 0.5 / n + 1e-4;
  for (let i = 0; i < p.count; i += 3) {
    const axis = ['getX', 'getY', 'getZ'].find(a => [0, 1, 2].every(k => Math.abs(fp[a](i + k)) > 0.499 && Math.sign(fp[a](i + k)) === Math.sign(fp[a](i))));
    const others = ['getX', 'getY', 'getZ'].filter(a => a !== axis);
    for (let k = 0; k < 3; k++) if (others.every(a => Math.abs(fp[a](i + k)) <= e)) {
      const s = Math.sign(fp[axis](i));
      nm.setXYZ(i + k, axis === 'getX' ? s : 0, axis === 'getY' ? s : 0, axis === 'getZ' ? s : 0);
    }
  }
  return g;
}

const FIELD_GLSL = `
uniform sampler2D uField; uniform float uReach; uniform vec3 uLight;
vec4 lightAt(float x){ return texture2D(uField, vec2(x/uReach*.5+.5,.5)); }
// Dim light is deep green, strong light burns towards white.
vec3 glow(float v){ return uLight*v + vec3(.42,.5,.40)*max(0.,v-.8)*max(0.,v-.8); }
`;

// Plastic that also catches the light of the keys around it.
function plastic(opts, emit) {
  const m = new T.MeshStandardMaterial(opts);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW, vNw, vP;
        #ifdef USE_INSTANCING
        attribute vec3 aLight; varying vec3 vLight;
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = position; vec4 wp = vec4(position,1.); vNw = normal;
        #ifdef USE_INSTANCING
        wp = instanceMatrix*wp; vLight = aLight;
        #endif
        vW = (modelMatrix*wp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW, vNw, vP;
        ${emit.includes('vLight') ? 'varying vec3 vLight;' : ''}
        ${FIELD_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 N = normalize(vNw); ${emit}`);
  };
  m.customProgramCacheKey = () => emit;
  return m;
}

export function init(canvas) {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = false;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(24, 1, 1, 400);

  // Studio: one long softbox behind the desk and a thin strip each side, everything else black.
  const studio = new T.Scene();
  const lamp = (x, y, z, w, h, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v * 1.02, v * 1.04), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  lamp(0, 3.2, -9, 16, 1.6, 13);
  lamp(-9, 4, 1, 1, 7, 8); lamp(9, 4, 1, 1, 7, 8);
  lamp(0, 9, 5, 12, 3, 1.1);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(studio, 0.03).texture;
  const rim = new T.DirectionalLight(0xf2fff6, 0.3); rim.position.set(0, 7, -8); scene.add(rim);

  field = new Uint16Array(FIELD * 4);
  fieldTex = new T.DataTexture(field, FIELD, 1, T.RGBAFormat, T.HalfFloatType);
  fieldTex.minFilter = fieldTex.magFilter = T.LinearFilter;
  uniforms.uField.value = fieldTex;

  // The wall behind and the desk below, drawn in screen space. The chord name is painted on the wall
  // and only shows what light reaches it.
  wall = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { ...uniforms, uName: { value: null }, uBox: { value: new T.Vector4(0, 0, 1, 1) }, uBack: { value: 0 }, uFront: { value: -1 }, uScale: { value: new T.Vector2(1, 1) }, uFs: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uName; uniform vec4 uBox; uniform float uBack,uFront,uFs; uniform vec2 uScale; ${FIELD_GLSL}
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float spread(float x,float h){ // light widens and weakens with distance
        vec4 l=lightAt(x)*vec4(1.,.62,.36,.2); float s=log2(max(h,.5)/.5)/1.45;
        float v=s<1.?mix(l.r,l.g,s):s<2.?mix(l.g,l.b,s-1.):mix(l.b,l.a,min(1.,s-2.));
        return v*(exp(-h*.75)*.8+exp(-h*.2)*.2); }
      void main(){
        float up=(vUv.y-uBack)*uScale.y, down=(uFront-vUv.y)*uScale.y; float x=vUv.x*uScale.x;
        float h=vUv.y>uFront?max(up,0.):down*1.3;
        float lit=spread(x,h);
        vec3 c=vec3(.0042,.0048,.0046)*(1.+1.6*exp(-pow(length(vUv*vec2(.75,1.)-vec2(0.,.55)),2.)*2.));
        c+=uLight*(.03*exp(-max(up,0.)*.3)*exp(-x*x*.006)*step(uFront,vUv.y)+.03*exp(-max(down,0.)*.9)*exp(-x*x*.006)*step(vUv.y,uFront)); // a lamp behind the instrument, always on
        c+=glow(lit*.5);
        vec2 b=(vUv-uBox.xy)/uBox.zw;
        if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){
          vec2 a=texture2D(uName,b).rg; // red: the letters, green: their halo
          vec4 l=lightAt(x); float on=(l.b*.9+l.a*.9)*(.72+.5*(1.-b.y));
          c+=glow(on*.20)*a.g*(1.-a.r);
          c=mix(c,vec3(.12,.17,.135)+glow(on*1.25),a.r);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)/200.;
      }` }));
  wall.frustumCulled = false; wall.renderOrder = -10;
  scene.add(wall);
}

// plan: { lo, hi, compact, wide } -> builds the instrument and returns where its controls sit.
export function build(plan) {
  if (rig) { scene.remove(rig); rig.traverse(o => { o.geometry?.dispose(); if (o.material && !o.isInstancedMesh) o.material.dispose(); }); naturals.dispose(); sharps.dispose(); print.map.dispose(); }
  rig = new T.Group(); scene.add(rig);
  keys = []; let x = 0;
  for (let i = 0; i <= plan.hi - plan.lo; i++) { const m = plan.lo + i; if (isSharp(m)) keys.push({ x: x - 0.5 + [0, -0.09, 0, 0.09, 0, 0, -0.1, 0, 0, 0, 0.1][m % 12], sharp: true }); else keys.push({ x: x++, sharp: false }); }
  half = x / 2;
  for (const k of keys) { k.x -= half - 0.5; k.press = 0; k.touch = KEY_LEN * 0.7; k.level = 0; k.guide = 0; }
  const W = x, PD = plan.compact ? 3.4 : 2.7;
  uniforms.uReach.value = half + 9;

  const bodyLook = plastic({ color: 0x0d0e0e, roughness: 0.5, metalness: 0.1, envMapIntensity: 3.4 }, `
    float near = vW.z < 0. ? -vW.z : max(0., vW.z - ${KEY_LEN.toFixed(2)});
    vec4 l = lightAt(vW.x); float up = max(0., N.y), face = max(0., vW.z<0. ? N.z : -N.z);
    totalEmissiveRadiance += glow((l.g*exp(-near*1.7)*.5 + l.b*exp(-near*.6)*.035)*up + l.g*face*.6);
    diffuseColor.rgb *= .82+.36*fract(sin(dot(floor(vW.xz*46.),vec2(12.9898,78.233)))*43758.5453);`);
  const add = (g, m, px, py, pz) => { const o = new T.Mesh(g, m); o.position.set(px, py, pz); rig.add(o); return o; };
  const wide = W + 1.1;
  add(block(wide, 1.5, PD, 0.16), bodyLook, 0, -0.42, -PD / 2 - 0.04);           // panel
  for (const s of [-1, 1]) add(block(0.5, 1.2, KEY_LEN + 0.66, 0.1), bodyLook, s * (half + 0.3), -0.72, KEY_LEN / 2 + 0.29); // cheeks
  add(block(W + 0.3, 1.2, 0.56, 0.1), bodyLook, 0, -0.721, KEY_LEN + 0.34);        // lip
  // The bed under the keys: this is where the lights are, so gaps between keys glow.
  add(new T.PlaneGeometry(W, KEY_LEN + 0.1).rotateX(-Math.PI / 2), plastic({ color: 0x000000, roughness: 1, envMapIntensity: 0 }, 'vec4 l=lightAt(vW.x); totalEmissiveRadiance += glow(l.r*1.5+l.g*.25);'), 0, -0.62, KEY_LEN / 2);

  // aLight = brightness, touched point, guide light
  const keyEmit = sharp => `
    float z = vW.z, spot = exp(-pow((z-vLight.y)/${sharp ? '1.1' : '1.35'},2.));
    float own = vLight.x*(.34+1.8*spot) + vLight.x*(1.-max(0.,N.y))*1.1;
    vec4 l = lightAt(vW.x + N.x*.55);
    float spill = max(0., l.g - vLight.x*.5)*(.022 + abs(N.x)*.95 + (1.-max(0.,N.y))*.10) + l.b*.006;
    // One small guide lamp per key, near the front edge, where fingers go.
    vec2 g = vec2(vP.x, vW.z - ${sharp ? '2.92' : (KEY_LEN - 0.55).toFixed(2)});
    float lamp = smoothstep(.085,.055,length(g))*step(.5,N.y);
    totalEmissiveRadiance += glow(own + spill) + (glow(vLight.z*1.7) + vec3(.012))*lamp + glow(vLight.z*.42)*(.22+exp(-g.y*g.y*.55))*step(.5,N.y);`;
  const make = (sharp, g, color, rough) => {
    const list = keys.filter(k => k.sharp === sharp);
    const a = new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); a.setUsage(T.DynamicDrawUsage);
    g.setAttribute('aLight', a);
    const mesh = new T.InstancedMesh(g, plastic({ color, roughness: rough, metalness: 0, envMapIntensity: sharp ? 3.2 : 3.4 }, keyEmit(sharp)), list.length);
    mesh.frustumCulled = false; list.forEach((k, i) => { k.mesh = mesh; k.i = i; }); rig.add(mesh); return mesh;
  };
  naturals = make(false, block(0.93, 0.8, KEY_LEN, 0.07).translate(0, -0.4, KEY_LEN / 2), 0x1b1e1c, 0.42);
  sharps = make(true, block(0.56, 0.86, 3.3, 0.1).translate(0, 0, 1.65), 0x050606, 0.26);

  // Soft light in the air above sounding keys.
  haze = add(new T.PlaneGeometry(W + 6, KEY_LEN + 9).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms,
    vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `varying vec3 vW; ${FIELD_GLSL} void main(){ vec4 l=lightAt(vW.x); float d=(vW.z-3.4)/3.1; gl_FragColor=vec4(uLight*(l.g*.045+l.b*.012)*exp(-d*d),1.);
          #include <colorspace_fragment>
    }` }), 0, 0.5, KEY_LEN / 2);
  haze.renderOrder = 10;

  // Controls. Positions are in key widths, from the middle of the panel.
  const c = [], s = W / 8;
  const top = 0.33;
  const knob = (id, kx, kz, r, ticks) => c.push({ id, kind: 'knob', x: kx, z: kz, r, ticks });
  const pad = (id, px, pz, w, d) => c.push({ id, kind: id.startsWith('pad') ? 'pad' : 'button', x: px, z: pz, w, d });
  if (plan.compact) {
    for (let i = 0; i < 4; i++) { pad('pad' + i, (-3 + i * 2) * s, -2.42, 2 * s - 0.24, 1.4); pad(['play', 'hold', 'down', 'up'][i], (-3 + i * 2) * s, -0.86, 2 * s - 0.24, 0.92); }
  } else {
    for (let i = 0; i < 4; i++) { pad('pad' + i, -half + 1.85 + i * 2.9, -1.36, 2.68, 1.7); pad(['play', 'hold', 'down', 'up'][i], -half + 13.45 + i * 2.35, -1.36, 2.1, 1.1); }
  }
  for (const k of c) {
    if (k.kind === 'knob') {
      const pts = [[0, 0.5], [0.72, 0.5], [0.77, 0.48], [0.8, 0.43], [0.85, 0.05], [0.85, 0]].map(([a, b]) => new T.Vector2(a * k.r, b * k.r));
      k.mesh = add(new T.LatheGeometry(pts, 64), plastic({ color: 0x1c1e1d, roughness: 0.4, metalness: 0.2, envMapIntensity: 2, side: T.DoubleSide }, 'totalEmissiveRadiance += glow(lightAt(vW.x).b*.03);'), k.x, top, k.z);
      const mark = new T.Mesh(new T.BoxGeometry(0.07 * k.r, 0.03, 0.34 * k.r), new T.MeshBasicMaterial({ color: 0xdfe8e1 })); mark.position.set(0, 0.505 * k.r, -0.5 * k.r); k.mesh.add(mark);
      k.glow = { value: 0 }; k.pick = { value: 0 };
      add(new T.PlaneGeometry(k.r * 3.2, k.r * 3.2).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...uniforms, uGlow: k.glow, uPick: k.pick, uTicks: { value: k.ticks } },
        vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xz; vQ/=' + (k.r * 1.6).toFixed(3) + '; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 vQ; uniform float uGlow,uPick,uTicks; ${FIELD_GLSL}
          void main(){ float r=length(vQ), a=atan(vQ.x,-vQ.y)/6.28318; a=fract(a+.5/uTicks)*uTicks; float id=floor(a), f=abs(fract(a)-.5);
            float w=fwidth(r)+.004; float ring=smoothstep(.695-w,.695,r)*smoothstep(.80+w,.80,r)*smoothstep(.47,.43,f);
            float on=1.-step(.5,abs(id-uPick));
            float v=ring*(.018+uGlow*.4+on*(1.1+uGlow*.5)) + exp(-pow((r-.75)/.13,2.))*uGlow*.10;
            gl_FragColor=vec4(glow(v)*step(r,1.),1.);
          #include <colorspace_fragment>
          }` }), k.x, top + 0.012, k.z);
    } else {
      k.lit = { value: 0 };
      const h = 0.3;
      const m = plastic({ color: k.kind === 'pad' ? 0x191b1a : 0x131514, roughness: k.kind === 'pad' ? 0.6 : 0.5, envMapIntensity: 3.2 }, `float v=${'uLit'}; vec2 q=abs(vP.xz)/vec2(${(k.w / 2).toFixed(3)},${(k.d / 2).toFixed(3)}); float rim=max(q.x,q.y); totalEmissiveRadiance += glow(v*(.22+1.5*pow(rim,6.)) + lightAt(vW.x).b*.03);`);
      const base = m.onBeforeCompile; m.onBeforeCompile = sh => { base(sh); sh.uniforms.uLit = k.lit; sh.fragmentShader = 'uniform float uLit;\n' + sh.fragmentShader; };
      k.mesh = add(block(k.w, h, k.d, 0.1), m, k.x, top + h / 2 - 0.04, k.z); k.rest = k.mesh.position.y; k.h = h;
    }
  }

  // Everything printed on the panel is one picture floating just above the pads.
  const cv = document.createElement('canvas'), ppu = Math.min(110, 4096 / wide);
  cv.width = Math.round(wide * ppu); cv.height = Math.round(PD * ppu); printCtx = cv.getContext('2d');
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  print = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  const sheet = add(new T.PlaneGeometry(wide, PD).rotateX(-Math.PI / 2), print, 0, top + 0.275, -PD / 2); sheet.renderOrder = 5;
  const bc = document.createElement('canvas'); bc.width = 512; bc.height = 96; const bg = bc.getContext('2d');
  bg.font = '700 74px Instrument'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillStyle = '#8b948d'; bg.fillText('Chordyn', 256, 50);
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = map.anisotropy;
  add(new T.PlaneGeometry(1.95, 0.366).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, toneMapped: false }), 0, -0.112, KEY_LEN + 0.36);
  Object.assign(plan, { W, PD, wide, ppu, controls: c });
  return plan;
}

// Fits the whole instrument in the lower part of the window and leaves the wall above it.
export function frame(plan, w, h) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix(); shift = 0;
  const pitch = (plan.compact ? 60 : 52) * Math.PI / 180, mid = (KEY_LEN + 0.6 - plan.PD) / 2;
  const v = new T.Vector3(), ndc = (x, y, z) => v.set(x, y, z).project(camera);
  const bottom = -1 + 2 * Math.max(18, h * 0.035) / h, roof = 1 - 2 * Math.max(h * 0.3, 130) / h;
  let lo = 5, hi = 390;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2; camera.position.set(0, Math.sin(pitch) * d, mid + Math.cos(pitch) * d); camera.lookAt(0, 0, mid); camera.updateMatrixWorld();
    const side = ndc(plan.wide / 2, 0, KEY_LEN + 0.6).x, f = ndc(0, -1.2, KEY_LEN + 0.6).y, b = ndc(0, 0.33, -plan.PD).y;
    if (side < 1 - 2 * plan.side / w && f - bottom < 2 && b - f < roof - bottom) hi = d; else lo = d;
  }
  const f = ndc(0, -1.2, KEY_LEN + 0.6).y, b = ndc(0, 0.33, -plan.PD).y;
  // Sit low, but not glued to the floor when there is height to spare.
  shift = bottom - f + Math.max(0, roof - bottom - (b - f)) * 0.2;
  camera.projectionMatrix.elements[9] -= shift; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const back = ndc(0, 0.33, -plan.PD).y, unit = 1 / ndc(1, 0.33, -plan.PD).x, u = wall.material.uniforms;
  u.uBack.value = back; u.uFront.value = ndc(0, -1.2, KEY_LEN + 0.6).y; u.uScale.value.set(unit, unit * h / w);
  return { top: (1 - back) / 2 * h };
}

// Screen box of a control, for the invisible real buttons on top of the drawing.
export function boxOf(k, w, h) {
  const rx = k.r ? k.r * 1.2 : k.w / 2, rz = k.r ? k.r * 1.2 : k.d / 2, y = k.r ? 0.5 : 0.6, v = new T.Vector3(); let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { v.set(k.x + i * rx, y, k.z + j * rz).project(camera); const X = (v.x + 1) / 2 * w, Y = (1 - v.y) / 2 * h; a = Math.min(a, X); c = Math.max(c, X); b = Math.min(b, Y); d = Math.max(d, Y); }
  return [a, b, c - a, d - b];
}

// Where the name of a key goes: near its front edge, where a finger lands.
// The outline of the piano on the screen: middle, half sizes, roundness, and how much wider the front is.
export function outline(plan, w, h) { const at = (x, y, z) => { const v = new T.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }, half = plan.wide / 2, b = at(half, 0.33, -plan.PD), f = at(half, -1.2, KEY_LEN + 0.6); return [w / 2, (b[1] + f[1]) / 2, b[0] - w / 2, (f[1] - b[1]) / 2, 8, (f[0] - w / 2) / (b[0] - w / 2)]; }
export function spot(i, w, h) { const k = keys[i], v = new T.Vector3(k.x, k.sharp ? 0.45 : 0.02, k.sharp ? 2.3 : KEY_LEN - 1.45).project(camera), u = new T.Vector3(k.x + 1, k.sharp ? 0.45 : 0.02, k.sharp ? 2.3 : KEY_LEN - 1.45).project(camera); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h, (u.x - v.x) / 2 * w]; }

const ray = new T.Raycaster(), hit = new T.Vector3(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
// Which key is under this point, and how far along it.
export function keyAt(px, py, w, h) {
  ray.setFromCamera(new T.Vector2(px / w * 2 - 1, 1 - py / h * 2), camera);
  plane.constant = -0.43;
  if (ray.ray.intersectPlane(plane, hit) && hit.z > 0 && hit.z < 3.4) { const i = keys.findIndex(k => k.sharp && Math.abs(k.x - hit.x) < 0.33); if (i >= 0) return { i, z: hit.z, force: hit.z / 3.4 }; }
  plane.constant = 0;
  if (!ray.ray.intersectPlane(plane, hit) || hit.z < -0.05 || hit.z > KEY_LEN + 0.5) return null;
  const i = keys.findIndex(k => !k.sharp && Math.abs(k.x - hit.x) <= 0.5);
  return i < 0 ? null : { i, z: Math.min(hit.z, KEY_LEN), force: Math.min(1, hit.z / KEY_LEN) };
}
export const touchKey = (i, z) => { keys[i].touch = z ?? (keys[i].sharp ? 2.2 : KEY_LEN * 0.72); };

export function setName(canvas, box) {
  const u = wall.material.uniforms; u.uName.value?.dispose();
  const t = new T.CanvasTexture(canvas); t.generateMipmaps = false; t.minFilter = T.LinearFilter; u.uName.value = t; u.uBox.value.set(...box);
}
export function paint(fn) { printCtx.setTransform(1, 0, 0, 1, 0, 0); printCtx.clearRect(0, 0, printCtx.canvas.width, printCtx.canvas.height); fn(printCtx); print.map.needsUpdate = true; }

const M = new T.Matrix4(), WIDTHS = [0.45, 1.3, 3.8, 10];
// levels[i], down[i], guides[i] per key. Returns true while something is still moving.
export function draw(levels, down, guides, dt) {
  let moving = false;
  const ease = 1 - Math.exp(-dt / 0.022), slow = 1 - Math.exp(-dt / 0.09);
  keys.forEach((k, i) => {
    const target = down[i] ? 1 : 0;
    k.press += (target - k.press) * ease; k.guide += (guides[i] - k.guide) * slow; k.level = levels[i];
    if (Math.abs(target - k.press) > 0.004 || Math.abs(guides[i] - k.guide) > 0.004 || k.level > 0.003) moving = true;
    M.makeRotationX(k.press * (k.sharp ? 0.05 : 0.038)); M.setPosition(k.x, k.sharp ? 0 : 0, 0.02);
    k.mesh.setMatrixAt(k.i, M); k.mesh.geometry.attributes.aLight.setXYZ(k.i, k.level, k.touch, k.guide);
  });
  for (const m of [naturals, sharps]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aLight.needsUpdate = true; }
  const reach = uniforms.uReach.value, lit = keys.filter(k => k.level > 0.003);
  for (let j = 0; j < FIELD; j++) {
    const x = ((j + 0.5) / FIELD * 2 - 1) * reach;
    for (let c = 0; c < 4; c++) { let v = 0; for (const k of lit) { const d = (x - k.x) / WIDTHS[c]; v += k.level / (1 + d * d); } field[j * 4 + c] = T.DataUtils.toHalfFloat(c > 1 ? v / (1 + v * 0.22) : v); }
  }
  fieldTex.needsUpdate = true;
  renderer.clear(); renderer.render(scene, camera);
  return moving;
}
