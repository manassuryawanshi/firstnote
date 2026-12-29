// Light that falls like a liquid, lands on a panel and runs round its edges. One canvas, one panel at a time. The canvas lies in the page itself, fixed to its panel, so a scrolling phone moves both as one. It is behind the pages, and on Home over the net but under the words.
import { calm } from './kit.js';
import { pace } from './pace.js';
const VERT = `#version 300 es
const vec2 P[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.)); void main(){ gl_Position=vec4(P[gl_VertexID],0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform vec4 uBox; uniform float uT,uAge,uPower,uScale,uRound,uSlant,uLand,uFrom; uniform vec3 uTint; out vec4 o;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uScale-gl_FragCoord.y)/uScale, c=p-uBox.xy; float top=uBox.y-uBox.w;
  c.x/=mix(1.,uSlant,clamp((c.y+uBox.w)/(2.*uBox.w),0.,1.)); // a piano seen from above is wider at the front
  vec2 q=abs(c)-uBox.zw+uRound; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uRound;
  float reach=max(0.,uAge-.55)*620., up=top-p.y, L=0., hot=0.;
  // s: how far round the edge from where it landed
  vec2 K=uBox.zw-uRound, near_=clamp(c,-K,K), v=c-near_; float half_=2.*(K.x+K.y)+3.1416*uRound, round_=uRound*atan(abs(v.x)+1e-4,-v.y)+near_.y+K.y+(v.y<0.?abs(near_.x):2.*K.x-abs(near_.x));
  float s=(c.x<0.?-round_:round_)-uLand+uBox.x;
  // The fall: a thin stream that sways, thins as it speeds up, and spreads where it lands.
  float sway=sin(p.y*.011-uT*1.5)*5.+sin(p.y*.027-uT*2.7)*2.2, x=p.x-uLand-sway*smoothstep(0.,90.,up);
  if(up>-220.){ float off=max(d,0.), touch=smoothstep(46.,0.,off), below=1./(1.+exp(-(up+34.)/17.)); up=max(up,0.); // the splash follows the edge, so it bends round a corner instead of running on past it
    float run=smoothstep(0.,60.,p.y+40.)*smoothstep(-60.,0.,uFrom+uAge/.55*(top-uFrom+60.)-p.y), splash=exp(-off/11.);
    float w=1.6+1.5*noise(vec2(3.,p.y*.02-uT*3.4))+44.*splash*splash, a=mix(abs(x),abs(s),touch);
    float beads=.55+.75*noise(vec2(x*.05,p.y*.013-uT*3.8)), near=mix(.34,1.,smoothstep(420.,20.,up));
    hot+=exp(-a*a/(w*w))*run*near*beads*mix(below*below,1.,touch); run*=below; L+=(exp(-a/13.)*.34+exp(-a/60.)*.13+exp(-a/190.)*.05)*run*near*(.75+.35*beads);
    float veil=noise(vec2(x*.035+40.,p.y*.006-uT*1.9))*noise(vec2(x*.09,p.y*.012-uT*2.6)); L+=veil*exp(-a*a/(5200.+up*30.))*.42*run*near; // threads of the same water, further back
  }
  // On the panel: a film that runs out from where it landed, over the corners and down the sides.
  if(d>-1.5){
    // way: which way round, blended where the two streams meet
    s-=2.*half_*floor(s/(2.*half_)+.5); float way=sign(s); s=abs(s); way=.5+.5*way*smoothstep(0.,40.,min(s,half_-s));
    float wave=mix(noise(vec2(s*.013-uT*.95,-7.)),noise(vec2(s*.013-uT*.95,7.)),way), lump=mix(noise(vec2(s*.034-uT*1.7,17.)),noise(vec2(s*.034-uT*1.7,23.)),way), film=.9+7.*wave*wave*wave+2.2*lump*lump*exp(-s/420.);
    float wet=smoothstep(0.,70.,reach-s)*exp(-s/(uBox.z*.85+130.)); float e=max(0.,d);
    hot+=smoothstep(film+1.3,film-.9,e)*wet*(.6+.6*wave); L+=(exp(-e/7.)*.5+exp(-e/26.)*.3+exp(-e/90.)*.11)*wet*(.6+.7*wave);
    vec2 g=vec2(p.x-uLand,p.y-top); L+=exp(-dot(g,g)/9000.)*.3*smoothstep(.5,.8,uAge); // mist where it lands
  } else { L=0.; hot=0.; }
  float low=smoothstep(120.,30.,p.y-uBox.y-uBox.w); L*=low; hot*=low; // gone before the edge of what is drawn
  vec3 k=uTint*L+mix(uTint,vec3(1.),.6)*min(1.1,hot); float grain=(h1(gl_FragCoord.xy)-.5)/200.;
  o=vec4(k*uPower+grain,1.); }`;
const TINT = { home: [1, 0.42, 0.05], piano: [0.05, 1, 0.3], guitar: [1, 0.09, 0.36], learn: [0.16, 0.4, 1] };
const SIDES = [0.8, -0.8, 0.6, -0.64]; // the light comes down on the other side for each next panel
// `panels` gives the elements of the open page that light may fall on, or a shape: [x, y, half width, half height, roundness, slant].
export function flow(canvas, panels) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false }); if (!gl) return () => {};
  const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('flow: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const at = Object.fromEntries(['uSize', 'uBox', 'uT', 'uAge', 'uPower', 'uScale', 'uRound', 'uSlant', 'uLand', 'uFrom', 'uTint'].map(n => [n, gl.getUniformLocation(p, n)]));
  let page = null, now = null, age = 0, power = 0, t = 0, frame = 0, last = 0, mouse = null, lean = 0, W = 0, H = 0, V = 0, odd = false, scale = 1, fine = 1, X = 0, Y = 0, from = 0, stood = 0, side = SIDES[0];
  const keep = pace(0.5, s => { fine = s; W = 0; });
  const shape = e => { if (typeof e === 'function') return e(); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2, Math.min(r.height / 2, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0), 1] : null; };
  const top = s => s && s[1] - s[3], fits = s => s && top(s) > 70 && top(s) < V * 0.94;
  // From one screen above the panel to just below it, but never past the end of the page.
  function lay(s) {
    let r = canvas.getBoundingClientRect(); const fall = V * 1.1, up = top(s) - fall;
    if (Math.abs(r.top - up) > 1) { canvas.style.top = (parseFloat(canvas.style.top) || 0) + up - r.top + 'px'; r = canvas.getBoundingClientRect(); }
    const w = canvas.clientWidth, h = Math.round(Math.min(fall + Math.min(s[3] * 2, 1400) + 130, document.body.getBoundingClientRect().bottom - r.top));
    if (w !== W || h !== H) { W = w; H = h; scale = fine * Math.min(devicePixelRatio, 2, Math.sqrt(2.4e6 / (W * V))); canvas.style.height = H + 'px'; canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); gl.viewport(0, 0, canvas.width, canvas.height); }
    X = r.left; Y = r.top;
  }
  function tick(ms) {
    frame = 0; if (!page || document.hidden) return; const dt = Math.min(0.25, (ms - last) / 1000);
    if ((odd = !odd) && dt < 0.012) return run(); last = ms;
    keep(dt); V = innerHeight;
    // 60 pictures a second are enough on a fast screen
    const list = panels(page), here = now && shape(now); let next = list.includes(now) && fits(here) ? now : null;
    if (!next) next = list.find(e => fits(shape(e))) ?? null;
    if (next !== now) { power = calm ? 0 : power - dt * 5; if (power <= 0 || !here) { now = next; side = SIDES[(list.indexOf(next) + (page === 'learn')) % 4] ?? side; age = calm ? 9 : 0; power = calm ? 1 : 0; from = null; } } else if (now) power = calm ? 1 : Math.min(1, power + dt * 4);
    const s = now && shape(now); t += dt; age += dt;
    if (s) {
      lay(s); from ??= Math.max(0, -Y); const moved = Math.abs(Y - stood) > 1; stood = Y;
      const rest = s[0] + s[2] * side, want = mouse === null ? 0 : (Math.max(s[0] - s[2] * 0.9, Math.min(s[0] + s[2] * 0.9, mouse)) - rest) * 0.3; lean += (want - lean) * (1 - Math.exp(-dt * 2.5));
      gl.uniform2f(at.uSize, W, H); gl.uniform1f(at.uFrom, from); gl.uniform4f(at.uBox, s[0] - X, s[1] - Y, s[2], s[3]); gl.uniform1f(at.uRound, s[4]); gl.uniform1f(at.uSlant, s[5]); gl.uniform1f(at.uLand, rest + lean - X); gl.uniform1f(at.uT, calm ? 4 : t); gl.uniform1f(at.uAge, age); gl.uniform1f(at.uPower, Math.max(0, power)); gl.uniform1f(at.uScale, scale); gl.uniform3fv(at.uTint, TINT[page]);
      gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); const more = V * (moved ? 0.4 : 0.15), low = Math.max(0, H + Y - V - more); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, low * scale, canvas.width, Math.max(0, H - low + Math.min(0, Y + more)) * scale); // only what is in the window, and what the next moment of scrolling brings in
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else { gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); if (!next) return; } // nothing to light: sleep until the page moves
    if (!calm) run();
  }
  function run() { if (!frame && page && !document.hidden) { if (performance.now() - last > 400) last = performance.now() - 16; frame = requestAnimationFrame(tick); } }
  addEventListener('scroll', run, { passive: true }); addEventListener('resize', run); document.addEventListener('visibilitychange', run);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = e.clientX; } }, { passive: true });
  return name => { page = TINT[name] ? name : null; canvas.hidden = !page; now = null; power = 0; run(); };
}
