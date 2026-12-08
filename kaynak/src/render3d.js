// Ada Kolonileri — 3D tahta. THREE ve OrbitControls bu dosyanın başındaki import'larla gelir (build birleştirir).
const TOP = 0.26;
const LOWEND = (typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches) || (typeof innerWidth !== 'undefined' && innerWidth < 820);
// Grafik kalitesi
const QUALITY = {
  low: { pr: 1, shadow: 1024, ao: false, bloom: false, tilt: false, grade: false, env: false, envDyn: false, clouds: false, seaSeg: 120, shoreRes: 256, dens: .55, life: .4, water: false, lights: false, elev: false, hexSeg: 0, wild: 0 },
  med: { pr: 1.25, shadow: 2048, ao: false, bloom: true, tilt: true, grade: true, env: true, envDyn: false, clouds: true, seaSeg: 130, shoreRes: 384, dens: .8, life: .8, water: true, lights: false, elev: true, hexSeg: 10, wild: .7 },
  high: { pr: 1.5, shadow: 4096, ao: true, bloom: true, tilt: true, grade: true, env: true, envDyn: true, clouds: true, seaSeg: 170, shoreRes: 512, dens: 1, life: 1, water: true, lights: true, elev: true, hexSeg: 16, wild: 1 }
};
let Q = QUALITY[(() => { try { return JSON.parse(localStorage.getItem('ak-q')); } catch (e) { return null; } })()] || QUALITY.low;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.1 }, contrast: { value: 1.06 }, vig: { value: .26 }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, contrast, vig; uniform vec3 tint; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb * tint; float l = dot(col, vec3(.2126, .7152, .0722)); col = mix(vec3(l), col, sat);
col = max(vec3(0.), (col - .18) * contrast + .18); float d = distance(vUv, vec2(.5)); col *= 1. - vig * smoothstep(.4, .95, d); gl_FragColor = vec4(col, c.a); }`
};
// Gece yanan pencere ve fener malzemeleri (gün döngüsü yoğunluğu ayarlar)
const WINMAT = new THREE.MeshStandardMaterial({ color: '#3b2e22', emissive: '#ffb35a', emissiveIntensity: 0, roughness: .6 });
const LANTMAT = new THREE.MeshStandardMaterial({ color: '#4a3a24', emissive: '#ffc26b', emissiveIntensity: 0, roughness: .5 });
const FIREMAT = new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: .95 });
function waterNormalTex() {
  return cached('wn', () => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), H = new Float32Array(S * S);
    const W = [[3, 1, .5, 0], [1, 4, .35, 1.3], [5, 2, .22, 2.1], [2, 7, .15, .7], [9, 5, .08, 4.2], [7, 11, .06, 3.1], [13, 3, .05, 5.5]];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let h = 0; for (const [fx, fy, a, ph] of W) h += a * Math.sin(2 * Math.PI * (fx * x + fy * y) / S + ph); H[y * S + x] = h; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = H[y * S + (x + 1) % S] - H[y * S + (x - 1 + S) % S], dy = H[((y + 1) % S) * S + x] - H[((y - 1 + S) % S) * S + x];
      const nx = -dx * 2.2, ny = -dy * 2.2, nz = 1, l = Math.hypot(nx, ny, nz), o = (y * S + x) * 4;
      im.data[o] = (nx / l * .5 + .5) * 255; im.data[o + 1] = (ny / l * .5 + .5) * 255; im.data[o + 2] = (nz / l * .5 + .5) * 255; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  });
}
function cloudGeo(seed) {
  const R = mulberry(seed), parts = [];
  for (let i = 0; i < 6; i++) parts.push({ geo: lumpy(2, .12, 2.5, seed + i), color: i % 2 ? '#ffffff' : '#f2f5fa', pos: [(R() - .5) * 2.2, (R() - .3) * .5, (R() - .5) * 1.1], scale: [.6 + R() * .5, .45 + R() * .3, .55 + R() * .4] });
  return mergeParts(parts);
}
let ICON_IMGS = null;
function setIconImages(m) { ICON_IMGS = m; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const _C = {};
const cached = (k, f) => _C[k] || (_C[k] = f());
function canvasTex(size, draw, h) {
  const c = document.createElement('canvas'); c.width = size; c.height = h || size; const g = c.getContext('2d'); draw(g, size, h || size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const mat = (color, o = {}) => cached('m' + color + JSON.stringify(o), () => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .85, metalness: o.m ?? 0, flatShading: !!o.flat, vertexColors: !!o.vc, side: o.ds ? THREE.DoubleSide : THREE.FrontSide }));

// ---------- Geometri yardımcıları ----------
const hn = (x, y, z) => Math.sin(x * 1.7 + y * 3.1) * Math.sin(y * 2.3 + z * 1.3) * Math.sin(z * 2.9 + x * .7);
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), K = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = K(i); const a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(K(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
function lumpy(detail, amp, freq, seed) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = 1 + amp * (hn(v.x * freq + seed, v.y * freq + seed * 1.3, v.z * freq - seed) + .5 * hn(v.x * freq * 2.3 - seed, v.y * freq * 2.3, v.z * freq * 2.3 + seed));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  return smoothNormals(g);
}
function jitter(geo, amt, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + seed * 19.3) * 43758.5453; return v - Math.floor(v) - .5; }; p.setXYZ(i, x + r(x, y, z) * amt, y + r(z, x, y) * amt * .6, z + r(y, z, x) * amt); }
  geo.computeVertexNormals(); return geo;
}
// Birden çok parçayı tek geometride, köşe renkleriyle birleştir
function mergeParts(parts) {
  const pos = [], nor = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const pt of parts) {
    const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone();
    m.compose(new THREE.Vector3(...(pt.pos || [0, 0, 0])), q.setFromEuler(e.set(...(pt.rot || [0, 0, 0]))), new THREE.Vector3(...(pt.scale || [1, 1, 1])));
    g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals();
    c.set(pt.color); const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// ---------- Rüzgâr (vertex shader) ve kıyı köpüğü ----------
const UT = { value: 0 };
function windMat(strength) {
  return cached('wind' + strength, () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .9 }), uW = { value: strength };
    m.onBeforeCompile = sh => {
      sh.uniforms.uTime = UT; sh.uniforms.uWind = uW;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
float hh = max(transformed.y, 0.0);
float ph = mvPosition.x * 1.3 + mvPosition.z * .9;
float gust = .6 + .4 * sin(uTime * .55 + mvPosition.x * .25 - mvPosition.z * .15);
mvPosition.x += sin(uTime * 1.9 + ph) * hh * hh * uWind * gust;
mvPosition.z += cos(uTime * 1.45 + ph * 1.3) * hh * hh * uWind * .55 * gust;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
    };
    m.customProgramCacheKey = () => 'wind';
    return m;
  });
}
// Kara kıyısına işaretli uzaklık alanı (altıgenlerin birleşimi) → köpük için doku
function shoreTexture(land, res) {
  const xs = land.map(t => t.x), ys = land.map(t => t.y);
  const x0 = Math.min(...xs) - 3, z0 = Math.min(...ys) - 3, size = Math.max(Math.max(...xs) + 3 - x0, Math.max(...ys) + 3 - z0);
  const data = new Uint8Array(res * res * 4), k0 = -0.866025404, k1 = .5, k2 = .577350269, r = 1.05;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const wx = x0 + (i + .5) / res * size, wz = z0 + (j + .5) / res * size; let best = 9;
    for (const t of land) {
      let px = Math.abs(wz - t.y), py = Math.abs(wx - t.x); if (px > 2.6 || py > 2.6) continue;
      const d0 = 2 * Math.min(k0 * px + k1 * py, 0); px -= d0 * k0; py -= d0 * k1;
      px -= Math.max(-k2 * r, Math.min(k2 * r, px)); py -= r;
      const d = Math.hypot(px, py) * Math.sign(py); if (d < best) best = d;
    }
    const v = Math.max(0, Math.min(255, Math.round(best / 1.5 * 255))), o = (j * res + i) * 4; data[o] = data[o + 1] = data[o + 2] = v; data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, sb: new THREE.Vector4(x0, z0, size, 0) };
}
function seaMaterial(shore) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: Q.water ? .07 : .25, metalness: Q.water ? .0 : .08, transparent: Q.water });
  if (Q.water) { m.normalMap = waterNormalTex(); m.normalScale = new THREE.Vector2(.32, .32); m.envMapIntensity = .45; }
  const ALPHA = Q.water ? 'diffuseColor.a = max(mix(.55, .97, smoothstep(.0, 1.1, d)), foam);' : '';
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = UT; sh.uniforms.uShore = { value: shore.tex }; sh.uniforms.uSB = { value: shore.sb };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime; attribute float amp;')
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal;
{ float x = position.x, z = position.z, t = uTime, q = (x + z) * 2.7 + t * 2.1;
  float dx = (cos(x * 1.1 + t * 1.3) * .033 + cos(q) * .027) * amp, dz = (cos(z * 1.6 - t * 1.1) * .0352 + cos(q) * .027) * amp;
  objectNormal = normalize(vec3(-dx, 1., -dz)); }
#ifdef USE_TANGENT
vec3 objectTangent = vec3( tangent.xyz );
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float x = position.x, z = position.z, t = uTime; transformed.y = (sin(x * 1.1 + t * 1.3) * .03 + sin(z * 1.6 - t * 1.1) * .022 + sin((x + z) * 2.7 + t * 2.1) * .01) * amp - .02; }
vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform float uTime; uniform sampler2D uShore; uniform vec4 uSB;
float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 suv = (vWP.xz - uSB.xy) / uSB.z; float d = texture2D(uShore, suv).r * 1.5;
  float n = fn(vWP.xz * 7. + vec2(uTime * .25, -uTime * .2)), n2 = fn(vWP.xz * 19. - uTime * .4);
  float shore = (1. - smoothstep(.0, .06 + n * .06, d)) * (.7 + .3 * n2);
  float ph = fract(d * 2.6 + uTime * .32 + n * .12);
  float band = smoothstep(.0, .05, ph) * (1. - smoothstep(.05, .2, ph));
  float wave = band * (1. - smoothstep(.05, .85, d)) * smoothstep(.3, .75, n2 * .5 + n * .6);
  float wash = (1. - smoothstep(.0, .22, d)) * smoothstep(.55, .95, fract(uTime * .32 + .3)) * .35;
  float foam = clamp(shore + wave * .85 + wash * n2, 0., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .98, 1.), foam); ${ALPHA} }`);
  };
  return m;
}

// ---------- Dokular ----------
const TBASE = { gold: '#7d8a48', forest: '#3a6a2f', hills: '#a8693d', pasture: '#7fb54c', fields: '#b79239', mountains: '#8b8d95', desert: '#ddc68d' };
const TSPOT = { gold: ['#8f7d3c', '#a3a356', '#6c7a3e'], forest: ['#2b5522', '#4a8239', '#5a4a2a'], hills: ['#8f5130', '#7ea045', '#a8603a'], pasture: ['#6ea43f', '#9bcc64', '#5f913a'], fields: ['#8f6e2c', '#d9b24c', '#a5812f'], mountains: ['#77797f', '#a0a2a8', '#6a6c72'], desert: ['#d2b87d', '#e8d4a0', '#c8ac70'] };
function terrainTex(kind) {
  return cached('tt' + kind, () => canvasTex(512, (g, s) => {
    const R = mulberry(kind.length * 977 + 13);
    g.fillStyle = TBASE[kind]; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) { g.globalAlpha = .06 + R() * .18; g.fillStyle = TSPOT[kind][Math.floor(R() * 3)]; g.beginPath(); g.arc(R() * s, R() * s, 3 + R() * 22, 0, 7); g.fill(); }
    g.globalAlpha = .35;
    if (kind === 'fields') { for (let y = 0; y < s; y += 14) { g.fillStyle = '#6e5222'; g.fillRect(0, y, s, 5); g.fillStyle = '#e0bb55'; g.fillRect(0, y + 7, s, 3); } }
    if (kind === 'gold') {
      g.globalAlpha = 1; g.lineCap = 'round';
      const path = () => { g.beginPath(); g.moveTo(-20, s * .2); g.bezierCurveTo(s * .3, s * .05, s * .35, s * .75, s * .62, s * .55); g.bezierCurveTo(s * .85, s * .4, s * .8, s * .9, s + 20, s * .85); };
      g.strokeStyle = '#c9b27a'; g.lineWidth = 74; path(); g.stroke(); g.strokeStyle = '#2f7fb0'; g.lineWidth = 46; path(); g.stroke(); g.strokeStyle = '#5fb1d8'; g.lineWidth = 18; path(); g.stroke();
      for (let i = 0; i < 260; i++) { g.globalAlpha = .9; g.fillStyle = R() < .5 ? '#ffd84a' : '#ffe98a'; g.beginPath(); const tt = R(), x = tt * s, y = s * (.2 + .65 * tt) + (R() - .5) * 90; g.arc(x, y, 1 + R() * 2.5, 0, 7); g.fill(); }
      g.globalAlpha = .28;
    }
    if (kind === 'desert') { g.strokeStyle = '#b89a60'; g.lineWidth = 3; for (let y = 10; y < s; y += 26) { g.beginPath(); for (let x = 0; x <= s; x += 10) g.lineTo(x, y + Math.sin(x / 28 + y) * 6); g.stroke(); } }
    if (kind === 'mountains') { g.strokeStyle = '#5d5f66'; g.lineWidth = 2; for (let i = 0; i < 70; i++) { g.beginPath(); let x = R() * s, y = R() * s; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - .5) * 50; y += R() * 30; g.lineTo(x, y); } g.stroke(); } }
    if (kind === 'pasture' || kind === 'forest' || kind === 'hills') { for (let i = 0; i < 6000; i++) { g.globalAlpha = .25; g.strokeStyle = R() < .5 ? '#2f5a20' : '#a8d070'; g.lineWidth = 1; const x = R() * s, y = R() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 3, y - 3 - R() * 5); g.stroke(); } }
    for (let i = 0; i < 6000; i++) { g.globalAlpha = .12; g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(R() * s, R() * s, 1, 1); }
    g.globalAlpha = 1;
  }));
}
function numberTex(n) {
  return cached('nt' + n, () => canvasTex(256, (g, s) => {
    const hot = n === 6 || n === 8;
    g.fillStyle = '#f2e6c4'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, 7); g.fill();
    g.strokeStyle = '#b5965a'; g.lineWidth = 10; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 10, 0, 7); g.stroke();
    g.fillStyle = hot ? '#c0261f' : '#2a2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${hot ? 128 : 112}px Fredoka, "Trebuchet MS", Arial, sans-serif`; g.fillText(String(n), s / 2, s / 2 - 16);
    const pips = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 }[n];
    for (let i = 0; i < pips; i++) { g.beginPath(); g.arc(s / 2 + (i - (pips - 1) / 2) * 24, s / 2 + 72, 9, 0, 7); g.fill(); }
  }));
}
function badgeTex(type) {
  return cached('bt' + type, () => canvasTex(256, (g, s) => {
    g.fillStyle = '#fbf4e2'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 8, 0, 7); g.fill();
    g.strokeStyle = '#6f4f26'; g.lineWidth = 12; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2e2210';
    if (type === 'any') { g.font = '900 104px Nunito, Arial, sans-serif'; g.fillText('3:1', s / 2, s / 2 + 4); }
    else {
      if (ICON_IMGS && ICON_IMGS[type]) g.drawImage(ICON_IMGS[type], s / 2 - 100, 2, 200, 200);
      else { g.font = '120px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(Engine.RIC[type], s / 2, s / 2 - 22); }
      g.font = '900 52px Nunito, Arial, sans-serif'; g.lineWidth = 10; g.strokeStyle = '#fbf4e2'; g.strokeText('2:1', s / 2, s - 42); g.fillText('2:1', s / 2, s - 42);
    }
  }));
}
function fxTex(r, n) {
  return cached('fx' + r + n, () => canvasTex(128, (g, s) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (ICON_IMGS && ICON_IMGS[r]) g.drawImage(ICON_IMGS[r], 22, 0, 84, 84);
    else { g.font = '60px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(Engine.RIC[r] || '✨', s / 2, s / 2 - 16); }
    g.font = '900 40px Nunito, Arial, sans-serif'; g.lineWidth = 7; g.strokeStyle = '#1b1b1b'; g.fillStyle = '#ffe27a';
    g.strokeText('+' + n, s / 2, s - 24); g.fillText('+' + n, s / 2, s - 24);
  }));
}
function strawTex(cap) {
  return cached('straw' + cap, () => canvasTex(256, (g, s) => {
    const R = mulberry(cap ? 7 : 3); g.fillStyle = '#d9b04c'; g.fillRect(0, 0, s, s);
    if (cap) { g.translate(s / 2, s / 2); for (let a = 0; a < 70; a += .05) { const r = a * 1.75; g.globalAlpha = .35; g.fillStyle = R() < .5 ? '#9c7a2a' : '#f0d27a'; g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 3, 3); } }
    else for (let i = 0; i < 900; i++) { g.globalAlpha = .4; g.strokeStyle = R() < .5 ? '#a8842c' : '#f2d886'; g.lineWidth = 1 + R() * 1.5; const y = R() * s, x = R() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + R() * 40, y + (R() - .5) * 3); g.stroke(); }
    g.globalAlpha = 1;
  }));
}
function skyTex() {
  return canvasTex(512, (g, s) => { const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, '#6fa9d6'); gr.addColorStop(.55, '#b9d6ea'); gr.addColorStop(1, '#e9eff0'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
}

// ---------- Modeller ----------
const G = {};
function geos() {
  if (G.ready) return G;
  G.hex = new THREE.CylinderGeometry(.965, .985, .22, 6, 1);
  G.beach = new THREE.CylinderGeometry(1.1, 1.24, .14, 6, 1);
  G.box = new THREE.BoxGeometry(1, 1, 1);
  G.sphere = new THREE.SphereGeometry(1, 12, 9);
  const sph = new THREE.SphereGeometry(1, 14, 10), cyl = new THREE.CylinderGeometry(1, 1.15, 1, 7), cone = (seg, sd) => jitter(new THREE.ConeGeometry(1, 1, seg, 2), .12, sd);
  // Koyun (ayakta ve otlarken)
  const wool = '#f1ebdd', face = '#2c2522', leg = '#3b312b';
  const body = lumpy(3, .1, 3.3, 1.7), fluff = lumpy(2, .14, 4.2, 3.3), cap = lumpy(2, .16, 5, 2.2);
  const legs = [[.042, .024], [.042, -.024], [-.04, .024], [-.04, -.024]].map(([x, z]) => ({ geo: cyl, color: leg, pos: [x, .032, z], scale: [.0085, .064, .0085] }));
  const sheep = (graze) => mergeParts([
    { geo: body, color: wool, pos: [0, .09, 0], scale: [.08, .058, .056] },
    { geo: fluff, color: wool, pos: [-.015, .125, 0], scale: [.055, .03, .042] },
    { geo: fluff, color: wool, pos: [.03, .118, 0], scale: [.04, .026, .036] },
    { geo: sph, color: face, pos: graze ? [.088, .052, 0] : [.088, .115, 0], rot: [0, 0, graze ? -1.15 : -.35], scale: [.034, .023, .021] },
    { geo: cap, color: wool, pos: graze ? [.076, .078, 0] : [.07, .135, 0], scale: [.022, .016, .022] },
    { geo: sph, color: face, pos: graze ? [.075, .072, .027] : [.072, .124, .027], rot: [.6, 0, 0], scale: [.017, .0055, .0095] },
    { geo: sph, color: face, pos: graze ? [.075, .072, -.027] : [.072, .124, -.027], rot: [-.6, 0, 0], scale: [.017, .0055, .0095] },
    ...legs, { geo: fluff, color: wool, pos: [-.084, .095, 0], scale: [.02, .02, .017] }]);
  G.sheep = [sheep(false), sheep(true)];
  // Ağaçlar
  const trunk = '#5a3a20';
  G.pines = [0, 1, 2].map(v => mergeParts([
    { geo: cyl, color: trunk, pos: [0, .04, 0], scale: [.015, .08, .015] },
    ...[0, 1, 2].map(k => ({ geo: cone(9, v * 3 + k), color: ['#24512a', '#2c5f2f', '#356d35'][k], pos: [0, .1 + k * .075, 0], rot: [0, k * .7 + v, 0], scale: [.105 - k * .026, .14 - k * .018, .105 - k * .026] }))]));
  G.leafy = [0, 1].map(v => mergeParts([
    { geo: cyl, color: trunk, pos: [0, .05, 0], scale: [.018, .1, .018] },
    { geo: lumpy(2, .18, 3, v + 5), color: '#4f8a34', pos: [0, .17, 0], scale: [.085, .075, .085] },
    { geo: lumpy(2, .2, 3.5, v + 9), color: '#5d973b', pos: [.05, .15, .02], scale: [.055, .05, .055] },
    { geo: lumpy(2, .2, 3.5, v + 13), color: '#467f2f', pos: [-.04, .2, -.03], scale: [.05, .045, .05] }]));
  // Çimen öbeği, çiçek, çalı
  const blade = new THREE.ConeGeometry(1, 1, 3);
  G.tuft = mergeParts([[0, 0, 0, .2], [.006, .004, .5, -.3], [-.005, -.004, -.4, .1], [.002, -.007, .15, .4], [-.006, .006, -.2, -.45]].map(([x, z, rx, rz], i) => ({ geo: blade, color: i % 2 ? '#5d9a37' : '#4b8a2e', pos: [x, .02, z], rot: [rx * .6, i, rz * .6], scale: [.005, .045 - i * .004, .004] })));
  G.flower = mergeParts([{ geo: cyl, color: '#4b8a2e', pos: [0, .012, 0], scale: [.0025, .024, .0025] }, { geo: sph, color: '#ffffff', pos: [0, .026, 0], scale: [.008, .005, .008] }]);
  G.bush = lumpy(2, .2, 3, 4);
  // Buğday sapı (sap + başak)
  const stalkCyl = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true), ear = new THREE.SphereGeometry(1, 5, 4), awn = new THREE.CylinderGeometry(.3, 1, 1, 3, 1, true);
  G.stalk = mergeParts([
    { geo: stalkCyl, color: '#a88a35', pos: [0, .055, 0], scale: [.0026, .11, .0026] },
    { geo: ear, color: '#e2bb4c', pos: [0, .124, 0], scale: [.0052, .023, .0052] },
    { geo: awn, color: '#d9b75a', pos: [.004, .152, 0], rot: [0, 0, -.25], scale: [.0008, .03, .0008] },
    { geo: awn, color: '#d9b75a', pos: [-.004, .152, 0], rot: [0, 0, .25], scale: [.0008, .03, .0008] },
    { geo: awn, color: '#d9b75a', pos: [0, .154, .003], rot: [-.2, 0, 0], scale: [.0008, .03, .0008] }]);
  // Saman balyası (yuvarlak)
  G.bale = new THREE.CylinderGeometry(.062, .062, .085, 24, 1); G.bale.rotateZ(Math.PI / 2);
  // Tepe, dağ, çöl
  G.mound = lumpy(2, .12, 2.5, 6);
  G.peaks = [0, 1, 2].map(i => {
    const g = jitter(new THREE.ConeGeometry(.27, .52, 8, 5), .055, i + 1).toNonIndexed(); g.computeVertexNormals();
    const P = g.attributes.position, col = [], c = new THREE.Color(), lo = new THREE.Color('#5f5a53'), mid = new THREE.Color('#8e9098'), sn = new THREE.Color('#f4f7fa');
    for (let f = 0; f < P.count; f += 3) {
      const yc = (P.getY(f) + P.getY(f + 1) + P.getY(f + 2)) / 3 / .52 + .5, nz = Math.sin(P.getX(f) * 40 + P.getZ(f) * 33) * .06;
      if (yc + nz > .7) c.copy(sn); else c.copy(lo).lerp(mid, Math.min(1, Math.max(0, yc * 1.4 + nz)));
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  });
  G.snow = new THREE.ConeGeometry(.1, .16, 7);
  G.rock = lumpy(1, .25, 3, 2);
  G.cactus = mergeParts([
    { geo: cyl, color: '#4f8f45', pos: [0, .08, 0], scale: [.022, .16, .022] }, { geo: sph, color: '#4f8f45', pos: [0, .16, 0], scale: [.022, .016, .022] },
    { geo: cyl, color: '#4a8740', pos: [.032, .1, 0], scale: [.013, .06, .013] }, { geo: cyl, color: '#4a8740', pos: [.018, .075, 0], rot: [0, 0, Math.PI / 2], scale: [.011, .03, .011] },
    { geo: cyl, color: '#4a8740', pos: [-.03, .085, 0], scale: [.012, .045, .012] }, { geo: cyl, color: '#4a8740', pos: [-.017, .066, 0], rot: [0, 0, Math.PI / 2], scale: [.01, .028, .01] }]);
  G.bricks = new THREE.BoxGeometry(1, 1, 1);
  G.tokBase = new THREE.CylinderGeometry(.27, .285, .04, 32);
  G.tokTop = new THREE.CircleGeometry(.265, 40); G.tokTop.rotateX(-Math.PI / 2);
  G.glow = new THREE.TorusGeometry(.31, .022, 8, 48); G.glow.rotateX(Math.PI / 2);
  // Oyun parçaları
  const tri = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
  G.hBody = new THREE.BoxGeometry(.24, .17, .21); G.hBody.translate(0, .085, 0);
  G.hRoof = tri(.3, .14, .24); G.hRoof.translate(0, .17, 0);
  G.cTower = new THREE.BoxGeometry(.2, .35, .24); G.cTower.translate(-.11, .175, 0);
  G.cTRoof = tri(.25, .14, .27); G.cTRoof.translate(-.11, .35, 0);
  G.cHall = new THREE.BoxGeometry(.24, .18, .22); G.cHall.translate(.105, .09, 0);
  G.cHRoof = tri(.27, .11, .25); G.cHRoof.translate(.105, .18, 0);
  G.road = new THREE.BoxGeometry(.7, .095, .16);
  G.robber = new THREE.LatheGeometry([[0, 0], [.15, 0], [.15, .04], [.1, .065], [.125, .21], [.095, .35], [.065, .39], [.095, .46], [.088, .54], [.05, .59], [0, .6]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  G.mkV = new THREE.CylinderGeometry(.13, .13, .035, 28);
  G.hitV = new THREE.SphereGeometry(.22, 10, 8);
  G.mkC = new THREE.TorusGeometry(.36, .035, 8, 36); G.mkC.rotateX(Math.PI / 2);
  G.hitC = new THREE.SphereGeometry(.36, 10, 8);
  G.mkE = new THREE.BoxGeometry(.6, .035, .1);
  G.hitE = new THREE.BoxGeometry(.72, .26, .28);
  G.mkT = new THREE.CircleGeometry(.92, 6, Math.PI / 6); G.mkT.rotateX(-Math.PI / 2);
  const hs = new THREE.Shape(); hs.moveTo(-.15, -.06); hs.lineTo(.1, -.06); hs.lineTo(.18, 0); hs.lineTo(.1, .06); hs.lineTo(-.15, .06); hs.lineTo(-.15, -.06);
  G.hull = new THREE.ExtrudeGeometry(hs, { depth: .07, bevelEnabled: false }); G.hull.rotateX(-Math.PI / 2);
  G.mast = new THREE.CylinderGeometry(.008, .008, .32, 6); G.mast.translate(0, .2, 0);
  G.sail = new THREE.BufferGeometry(); G.sail.setAttribute('position', new THREE.Float32BufferAttribute([0, .08, 0, 0, .34, 0, .13, .09, 0], 3)); G.sail.computeVertexNormals(); G.sail.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2));
  G.post = new THREE.CylinderGeometry(.018, .018, .2, 6);
  const bx = new THREE.BoxGeometry(1, 1, 1);
  // İnsanlar (+x yönüne bakar, ayaklar y=0)
  const skin = '#e2b48c', pants = '#4a3a2a', strawc = '#c9a45a', sleeve = '#6e5236', wd = '#7a5530', steel = '#9aa0a8';
  const bodyParts = shirt => [
    { geo: cyl, color: pants, pos: [0, .026, .009], scale: [.0075, .052, .0075] }, { geo: cyl, color: pants, pos: [0, .026, -.009], scale: [.0075, .052, .0075] },
    { geo: cyl, color: shirt, pos: [0, .074, 0], scale: [.018, .046, .016] }, { geo: sph, color: skin, pos: [0, .108, 0], scale: [.0135, .0145, .0135] },
    { geo: cyl, color: strawc, pos: [0, .118, 0], scale: [.021, .003, .021] }, { geo: cyl, color: strawc, pos: [0, .124, 0], scale: [.011, .011, .011] },
    { geo: cyl, color: shirt, pos: [0, .07, -.022], rot: [.18, 0, 0], scale: [.0055, .042, .0055] }];
  G.wBody = ['#3d6fa8', '#a3462f', '#5d7d36', '#c08a2e'].map(c => mergeParts(bodyParts(c)));
  G.wCarry = mergeParts([...bodyParts('#7a5a9a').slice(0, 4),
    { geo: cyl, color: '#7a5a9a', pos: [0, .108, .02], rot: [-.25, 0, 0], scale: [.0055, .04, .0055] }, { geo: cyl, color: '#7a5a9a', pos: [0, .108, -.02], rot: [.25, 0, 0], scale: [.0055, .04, .0055] },
    { geo: bx, color: '#b24b31', pos: [0, .134, 0], scale: [.042, .02, .03] }, { geo: bx, color: '#9c3f28', pos: [0, .151, 0], scale: [.036, .014, .026] }]);
  const armBase = [{ geo: cyl, color: sleeve, pos: [0, -.02, 0], scale: [.0055, .042, .0055] }, { geo: sph, color: skin, pos: [0, -.042, 0], scale: [.0062, .0062, .0062] }];
  const handle = (len, rz = 0, y = -.042) => ({ geo: cyl, color: wd, pos: [len / 2 * Math.cos(rz), y - len / 2 * Math.sin(rz), 0], rot: [0, 0, Math.PI / 2 + rz], scale: [.003, len, .003] });
  G.wArm = {
    axe: mergeParts([...armBase, handle(.068), { geo: bx, color: steel, pos: [.064, -.033, 0], scale: [.013, .026, .004] }]),
    pick: mergeParts([...armBase, handle(.068), { geo: bx, color: '#5d6470', pos: [.066, -.042, 0], rot: [0, 0, .2], scale: [.007, .055, .006] }]),
    hammer: mergeParts([...armBase, handle(.048), { geo: bx, color: '#6a6f78', pos: [.048, -.042, 0], scale: [.013, .02, .013] }]),
    scythe: mergeParts([...armBase, handle(.11, .35), { geo: bx, color: steel, pos: [.1, -.08, .022], rot: [0, .25, 0], scale: [.004, .006, .055] }]),
    staff: mergeParts([...armBase, { geo: cyl, color: wd, pos: [.012, -.01, 0], scale: [.0035, .17, .0035] }, { geo: new THREE.TorusGeometry(1, .25, 6, 10, Math.PI), color: wd, pos: [.022, .075, 0], scale: [.011, .011, .011] }])
  };
  // Dekor parçaları
  G.kiln = mergeParts([{ geo: cyl, color: '#8e4e33', pos: [0, .006, 0], scale: [.125, .012, .125] }, { geo: lumpy(2, .06, 3, 8), color: '#a65d3d', pos: [0, .02, 0], scale: [.11, .1, .11] },
    { geo: cyl, color: '#7b4630', pos: [-.02, .13, 0], scale: [.022, .08, .022] }, { geo: bx, color: '#140c08', pos: [.1, .035, 0], scale: [.03, .05, .046] }, { geo: sph, color: '#ff8a3a', pos: [.09, .03, 0], scale: [.01, .014, .018] }]);
  G.logs = mergeParts([[0, .016, -.017], [0, .016, .017], [0, .045, 0]].map(([x, y, z], i) => ({ geo: cyl, color: i % 2 ? '#6b4526' : '#7d5430', pos: [x, y, z], rot: [0, 0, Math.PI / 2], scale: [.016, .11, .016] })));
  G.stump = mergeParts([{ geo: cyl, color: '#6b4526', pos: [0, .015, 0], scale: [.022, .03, .022] }, { geo: cyl, color: '#d8b07a', pos: [0, .0305, 0], scale: [.019, .002, .019] }]);
  G.fence = mergeParts([...[-.18, -.09, 0, .09, .18].map(x => ({ geo: cyl, color: '#8a6a45', pos: [x, .03, 0], scale: [.005, .06, .005] })), { geo: bx, color: '#a07c50', pos: [0, .045, 0], scale: [.38, .006, .004] }, { geo: bx, color: '#a07c50', pos: [0, .022, 0], scale: [.38, .006, .004] }]);
  G.barrow = mergeParts([{ geo: bx, color: '#7a5a3a', pos: [0, .04, 0], scale: [.07, .025, .045] }, { geo: bx, color: '#b24b31', pos: [.005, .056, 0], scale: [.05, .012, .032] }, { geo: cyl, color: '#2e2a26', pos: [.045, .018, 0], rot: [Math.PI / 2, 0, 0], scale: [.018, .008, .018] },
    { geo: cyl, color: '#6b4c2e', pos: [-.055, .035, .016], rot: [0, 0, Math.PI / 2 - .3], scale: [.003, .05, .003] }, { geo: cyl, color: '#6b4c2e', pos: [-.055, .035, -.016], rot: [0, 0, Math.PI / 2 - .3], scale: [.003, .05, .003] }]);
  G.pallet = mergeParts([{ geo: bx, color: '#8a6a45', pos: [0, .006, 0], scale: [.23, .012, .1] }]);
  G.pit = mergeParts([{ geo: cyl, color: '#7a4428', pos: [0, .002, 0], scale: [.16, .004, .125] }, { geo: cyl, color: '#4e2a1b', pos: [0, .004, 0], scale: [.13, .004, .1] }, { geo: cyl, color: '#6b4c2e', pos: [.09, .035, .04], rot: [.3, 0, .4], scale: [.003, .07, .003] }, { geo: bx, color: '#8a8f98', pos: [.1, .004, .05], scale: [.02, .004, .016] }]);
  G.mine = mergeParts([{ geo: lumpy(1, .22, 3, 4), color: '#6f727b', pos: [-.06, .05, 0], scale: [.08, .09, .11] }, { geo: cyl, color: '#6b4c2e', pos: [0, .045, .04], scale: [.008, .09, .008] }, { geo: cyl, color: '#6b4c2e', pos: [0, .045, -.04], scale: [.008, .09, .008] },
    { geo: bx, color: '#6b4c2e', pos: [0, .094, 0], scale: [.018, .014, .11] }, { geo: bx, color: '#0c0908', pos: [-.012, .045, 0], scale: [.02, .09, .072] }]);
  G.rail = mergeParts([{ geo: bx, color: '#55504a', pos: [0, .004, .014], scale: [1, .006, .004] }, { geo: bx, color: '#55504a', pos: [0, .004, -.014], scale: [1, .006, .004] }, ...[-.4, -.2, 0, .2, .4].map(x => ({ geo: bx, color: '#6b4c2e', pos: [x, .002, 0], scale: [.04, .004, .045] }))]);
  G.cart = mergeParts([{ geo: bx, color: '#4a3c30', pos: [0, .03, 0], scale: [.05, .028, .034] }, ...[[-.016, .017], [.016, .017], [-.016, -.017], [.016, -.017]].map(([x, z]) => ({ geo: cyl, color: '#222222', pos: [x, .01, z], rot: [Math.PI / 2, 0, 0], scale: [.009, .005, .009] })), { geo: lumpy(1, .3, 3, 7), color: '#5b6474', pos: [0, .047, 0], scale: [.022, .012, .015] }]);
  G.smokeTex = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(235,235,235,.9)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  G.flag = new THREE.BufferGeometry(); G.flag.setAttribute('position', new THREE.Float32BufferAttribute([0, .3, 0, 0, .36, 0, .09, .33, 0], 3)); G.flag.computeVertexNormals(); G.flag.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, .5], 2));
  G.dock = new THREE.BoxGeometry(.16, .03, .16);
  // Yerleşim dokuları
  G.timberTex = canvasTex(128, (g, s) => { g.fillStyle = '#ece0c6'; g.fillRect(0, 0, s, s); const R = mulberry(5); for (let i = 0; i < 400; i++) { g.globalAlpha = .08; g.fillStyle = R() < .5 ? '#bfae8c' : '#fff'; g.fillRect(R() * s, R() * s, 3, 3); } g.globalAlpha = 1; g.fillStyle = '#4a3523'; g.fillRect(0, 0, s, 9); g.fillRect(0, s - 9, s, 9); g.fillRect(0, 0, 9, s); g.fillRect(s - 9, 0, 9, s); g.fillRect(s / 2 - 4, 0, 8, s); g.lineWidth = 7; g.strokeStyle = '#4a3523'; g.beginPath(); g.moveTo(9, s - 9); g.lineTo(s / 2, s / 2); g.moveTo(s - 9, s - 9); g.lineTo(s / 2, s / 2); g.stroke(); });
  G.stoneTex = canvasTex(128, (g, s) => { g.fillStyle = '#8d877c'; g.fillRect(0, 0, s, s); const R = mulberry(9); for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) { const x = c * 28 + (r % 2) * 14 - 14, y = r * 16; g.fillStyle = ['#bdb5a8', '#c9c1b3', '#aea697', '#b6ae9f'][Math.floor(R() * 4)]; g.fillRect(x + 2, y + 2, 25, 12); } });
  G.shingleTex = canvasTex(128, (g, s) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); for (let r = 0; r < 10; r++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, r * 13 + 10, s, 3); for (let c = 0; c < 9; c++) g.fillRect(c * 16 + (r % 2) * 8, r * 13, 2, 12); } });
  G.shingleTex.wrapS = G.shingleTex.wrapT = THREE.RepeatWrapping; G.shingleTex.repeat.set(7, 7);
  G.plankTex = canvasTex(128, (g, s) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < 6; i++) g.fillRect(i * 22, 0, 3, s); g.fillRect(0, s / 2, s, 2); });
  G.wallMat = new THREE.MeshStandardMaterial({ map: G.timberTex, roughness: .9 }); G.stoneMat = new THREE.MeshStandardMaterial({ map: G.stoneTex, roughness: .95 }); G.woodMat = mat('#3c2a1a', { r: .8 });
  // Köy: sıva + ahşap çatkı duvar, kiremitli çatı, baca, kapı, pencereler
  G.sWall = new THREE.BoxGeometry(.24, .17, .21); G.sWall.translate(0, .085, 0);
  G.sRoof = tri(.31, .15, .25); G.sRoof.translate(0, .17, 0);
  G.sChim = new THREE.BoxGeometry(.035, .1, .035); G.sChim.translate(-.05, .24, .06);
  G.sDoor = new THREE.BoxGeometry(.008, .085, .05); G.sDoor.translate(.121, .043, 0);
  G.sWin = mergeParts([{ geo: bx, color: '#ffffff', pos: [0, .1, .106], scale: [.05, .045, .006] }, { geo: bx, color: '#ffffff', pos: [0, .1, -.106], scale: [.05, .045, .006] }, { geo: bx, color: '#ffffff', pos: [-.121, .1, 0], scale: [.006, .045, .05] }]);
  // Şehir: taş kule + konik çatı + sancak, ahşap salon, mazgallı sur
  G.cTowerS = new THREE.CylinderGeometry(.085, .095, .38, 12); G.cTowerS.translate(-.1, .19, 0);
  G.cTowerR = new THREE.ConeGeometry(.125, .18, 12); G.cTowerR.translate(-.1, .47, 0);
  G.cPole = new THREE.CylinderGeometry(.005, .005, .14, 5); G.cPole.translate(-.1, .62, 0);
  G.cFlag = new THREE.BoxGeometry(.075, .045, .004); G.cFlag.translate(-.06, .665, 0);
  G.cHallW = new THREE.BoxGeometry(.22, .19, .2); G.cHallW.translate(.09, .095, 0);
  G.cHallR = tri(.28, .13, .24); G.cHallR.translate(.09, .19, 0);
  G.cWall = mergeParts([{ geo: bx, color: '#ffffff', pos: [0, .035, .145], scale: [.36, .07, .03] }, ...[-.15, -.075, 0, .075, .15].map(x => ({ geo: bx, color: '#ffffff', pos: [x, .08, .145], scale: [.035, .025, .03] }))]);
  G.cWin = mergeParts([{ geo: bx, color: '#ffffff', pos: [-.012, .3, 0], scale: [.006, .045, .025] }, { geo: bx, color: '#ffffff', pos: [-.1, .3, .088], scale: [.025, .045, .006] }, { geo: bx, color: '#ffffff', pos: [.09, .1, .101], scale: [.05, .045, .006] }, { geo: bx, color: '#ffffff', pos: [.2, .1, 0], scale: [.006, .045, .05] }]);
  G.scaffold = mergeParts([...[[-.15, -.13], [.15, -.13], [-.15, .13], [.15, .13]].map(([x, z]) => ({ geo: cyl, color: '#8a6a45', pos: [x, .16, z], scale: [.006, .32, .006] })), ...[.1, .22].flatMap(y => [{ geo: bx, color: '#a07c50', pos: [0, y, .13], scale: [.31, .008, .02] }, { geo: bx, color: '#a07c50', pos: [0, y, -.13], scale: [.31, .008, .02] }, { geo: bx, color: '#a07c50', pos: [.15, y, 0], scale: [.02, .008, .27] }])]);
  // Yük arabası ve yükler
  G.hcart = mergeParts([{ geo: bx, color: '#7a5634', pos: [0, .04, 0], scale: [.075, .018, .05] }, { geo: bx, color: '#6b4a2c', pos: [0, .052, .024], scale: [.075, .02, .004] }, { geo: bx, color: '#6b4a2c', pos: [0, .052, -.024], scale: [.075, .02, .004] },
    { geo: cyl, color: '#2e2a26', pos: [0, .022, .03], rot: [Math.PI / 2, 0, 0], scale: [.022, .007, .022] }, { geo: cyl, color: '#2e2a26', pos: [0, .022, -.03], rot: [Math.PI / 2, 0, 0], scale: [.022, .007, .022] },
    { geo: cyl, color: '#6b4c2e', pos: [-.06, .045, .016], rot: [0, 0, Math.PI / 2 - .25], scale: [.003, .05, .003] }, { geo: cyl, color: '#6b4c2e', pos: [-.06, .045, -.016], rot: [0, 0, Math.PI / 2 - .25], scale: [.003, .05, .003] }]);
  G.cargo = {
    wood: mergeParts([[0, .06, -.012], [0, .06, .012], [0, .08, 0]].map(([x, y, z]) => ({ geo: cyl, color: '#7a5230', pos: [x, y, z], rot: [0, 0, Math.PI / 2], scale: [.011, .085, .011] }))),
    brick: mergeParts([0, 1].flatMap(ly => [-1, 0, 1].map(k => ({ geo: bx, color: ly ? '#a3412a' : '#b24b31', pos: [k * .024, .058 + ly * .015, 0], scale: [.022, .013, .04] })))),
    wool: mergeParts([0, 1, 2].map(i => ({ geo: lumpy(1, .2, 3, i + 3), color: '#f3efe6', pos: [(i - 1) * .022, .065, (i % 2) * .01], scale: [.016, .014, .016] }))),
    grain: mergeParts([-1, 0, 1].map(k => ({ geo: cyl, color: '#e0b84a', pos: [k * .02, .07, 0], rot: [Math.PI / 2, 0, 0], scale: [.012, .045, .012] }))),
    ore: mergeParts([0, 1, 2].map(i => ({ geo: lumpy(1, .3, 3, i + 9), color: i === 2 ? '#c9a94a' : '#5b6474', pos: [(i - 1) * .02, .062, 0], scale: [.016, .013, .016] }))),
    gold: mergeParts([{ geo: bx, color: '#7a4a22', pos: [0, .062, 0], scale: [.05, .028, .034] }, { geo: bx, color: '#f1c232', pos: [0, .08, 0], scale: [.044, .01, .028] }])
  };
  // Eşkıya, kamp ateşi, çadır
  G.bandit = mergeParts([
    { geo: cyl, color: '#2a2420', pos: [0, .045, .02], scale: [.014, .09, .014] }, { geo: cyl, color: '#2a2420', pos: [0, .045, -.02], scale: [.014, .09, .014] },
    { geo: new THREE.ConeGeometry(1, 1, 12), color: '#3b2f28', pos: [0, .2, 0], scale: [.085, .27, .085] },
    { geo: sph, color: '#33281f', pos: [0, .345, 0], scale: [.056, .062, .056] }, { geo: sph, color: '#120d0a', pos: [.026, .336, 0], scale: [.034, .036, .036] },
    { geo: lumpy(1, .2, 3, 5), color: '#8a6a40', pos: [-.06, .26, 0], scale: [.045, .05, .04] },
    { geo: cyl, color: '#3b2f28', pos: [.04, .23, .055], rot: [.6, 0, -.3], scale: [.016, .1, .016] }, { geo: bx, color: '#c9cdd4', pos: [.075, .19, .085], rot: [0, 0, -.6], scale: [.006, .05, .012] }]);
  G.fire = mergeParts([...[0, 1, 2, 3, 4, 5, 6].map(i => ({ geo: lumpy(1, .3, 3, i + 20), color: '#6b6a68', pos: [Math.cos(i / 7 * 6.283) * .05, .01, Math.sin(i / 7 * 6.283) * .05], scale: [.016, .012, .016] })),
    { geo: cyl, color: '#4a2f1a', pos: [0, .016, 0], rot: [0, .5, Math.PI / 2], scale: [.008, .08, .008] }, { geo: cyl, color: '#4a2f1a', pos: [0, .02, 0], rot: [0, -.6, Math.PI / 2], scale: [.008, .08, .008] }]);
  G.flame = new THREE.ConeGeometry(.028, .09, 7); G.flame.translate(0, .065, 0);
  G.tent = mergeParts([{ geo: new THREE.ConeGeometry(1, 1, 4), color: '#8a7a5a', pos: [0, .07, 0], rot: [0, Math.PI / 4, 0], scale: [.1, .14, .1] }, { geo: bx, color: '#2a2018', pos: [.05, .03, .0], scale: [.012, .05, .03] }]);
  G.sluice = mergeParts([{ geo: bx, color: '#7a5530', pos: [0, .015, 0], rot: [0, 0, -.15], scale: [.16, .012, .045] }, { geo: bx, color: '#6b4c2e', pos: [0, .03, .021], rot: [0, 0, -.15], scale: [.16, .02, .004] }, { geo: bx, color: '#6b4c2e', pos: [0, .03, -.021], rot: [0, 0, -.15], scale: [.16, .02, .004] }, { geo: cyl, color: '#6b4c2e', pos: [.06, .012, 0], scale: [.006, .03, .006] }]);
  const skullTex = canvasTex(64, (g, s) => { g.fillStyle = '#1d1a1a'; g.fillRect(0, 0, s, s); g.translate(-s * .12, s * .02); g.scale(.62, .62); g.translate(s * .05, s * .3); g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(s / 2, s * .42, s * .2, 0, 7); g.fill(); g.fillRect(s * .38, s * .52, s * .24, s * .14); g.fillStyle = '#151515'; g.beginPath(); g.arc(s * .42, s * .42, s * .05, 0, 7); g.arc(s * .58, s * .42, s * .05, 0, 7); g.fill(); g.strokeStyle = '#f2f2f2'; g.lineWidth = 4; g.beginPath(); g.moveTo(s * .2, s * .75); g.lineTo(s * .8, s * .9); g.moveTo(s * .8, s * .75); g.lineTo(s * .2, s * .9); g.stroke(); });
  G.skullMat = new THREE.MeshStandardMaterial({ map: skullTex, side: THREE.DoubleSide, roughness: .8 });
  // Geyik (ayakta / otlarken)
  const hide = '#8a5a34', belly = '#d8c0a0', dark = '#3a2618', ant = '#cdb48e';
  const dlegs = [[.045, .02], [.045, -.02], [-.042, .02], [-.042, -.02]].map(([x, z]) => ({ geo: cyl, color: dark, pos: [x, .05, z], scale: [.007, .1, .007] }));
  const deer = (graze) => mergeParts([
    { geo: lumpy(2, .06, 3, 4.4), color: hide, pos: [0, .12, 0], scale: [.075, .04, .036] },
    { geo: sph, color: belly, pos: [-.005, .105, 0], scale: [.06, .022, .03] },
    { geo: cyl, color: hide, pos: graze ? [.07, .09, 0] : [.07, .165, 0], rot: [0, 0, graze ? -2.1 : -.5], scale: [.013, .07, .013] },
    { geo: sph, color: hide, pos: graze ? [.11, .055, 0] : [.098, .205, 0], rot: [0, 0, graze ? -1.2 : -.3], scale: [.03, .017, .016] },
    { geo: sph, color: dark, pos: graze ? [.124, .035, 0] : [.124, .198, 0], scale: [.009, .008, .008] },
    ...[1, -1].map(sd => ({ geo: cyl, color: ant, pos: graze ? [.1, .075, .012 * sd] : [.09, .24, .012 * sd], rot: [.5 * sd, 0, graze ? -1.6 : -.2], scale: [.003, .05, .003] })),
    ...[1, -1].map(sd => ({ geo: cyl, color: ant, pos: graze ? [.112, .08, .025 * sd] : [.1, .255, .028 * sd], rot: [1.1 * sd, 0, graze ? -1.4 : -.1], scale: [.0025, .03, .0025] })),
    { geo: sph, color: '#f2ebe0', pos: [-.078, .135, 0], scale: [.012, .016, .012] }, ...dlegs]);
  G.deer = [deer(false), deer(true)];
  // Martı
  G.gullBody = mergeParts([{ geo: sph, color: '#f4f4f2', pos: [0, 0, 0], scale: [.04, .014, .014] }, { geo: sph, color: '#f8f8f6', pos: [.036, .006, 0], scale: [.013, .011, .011] }, { geo: new THREE.ConeGeometry(1, 1, 5), color: '#e8a02c', pos: [.054, .005, 0], rot: [0, 0, -Math.PI / 2], scale: [.004, .014, .004] }, { geo: bx, color: '#c9ccd2', pos: [-.04, .002, 0], scale: [.02, .004, .016] }]);
  G.gullWing = mergeParts([{ geo: bx, color: '#bfc4cc', pos: [.004, 0, .03], rot: [0, .15, 0], scale: [.026, .003, .06] }, { geo: bx, color: '#3a3d44', pos: [-.004, 0, .062], rot: [0, .3, 0], scale: [.018, .003, .014] }]);
  // Yunus
  G.dolphin = mergeParts([
    { geo: lumpy(2, .04, 3, 7.7), color: '#5f7686', pos: [0, 0, 0], scale: [.11, .032, .03] }, { geo: sph, color: '#d6dde2', pos: [.01, -.012, 0], scale: [.08, .016, .022] },
    { geo: cyl, color: '#5f7686', pos: [.115, -.004, 0], rot: [0, 0, Math.PI / 2], scale: [.008, .04, .008] },
    { geo: new THREE.ConeGeometry(1, 1, 4), color: '#4f6676', pos: [-.005, .04, 0], rot: [0, 0, .5], scale: [.018, .04, .005] },
    { geo: bx, color: '#4f6676', pos: [-.115, 0, 0], rot: [0, 0, 0], scale: [.02, .004, .06] }]);
  G.ready = true; return G;
}

// ---------- Arazi yüksekliği ----------
const ELEV = { hills: .11, mountains: .11, forest: .04, pasture: .05, fields: .014, desert: .05, gold: .035 };
const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function tileH(T, x, z) {
  const A = ELEV[T.terrain]; if (!A) return 0;
  const lx = x - T.x, lz = z - T.y, dh = Math.max(Math.abs(lx), Math.abs(lx * .5 + lz * .866), Math.abs(-lx * .5 + lz * .866)) / .866;
  const w = ss(.3, .48, dh) * (1 - ss(.74, .93, dh)); if (w <= 0) return 0;
  const sd = (T.id || 0) * 1.618, n = Math.sin(lx * 6.2 + sd) * Math.sin(lz * 5.4 + sd * 1.3) * .5 + Math.sin(lx * 11.3 - lz * 9.1 + sd * 2.1) * .2;
  return A * w * (.62 + .38 * n + (T.terrain === 'mountains' ? .25 * Math.max(0, Math.sin(lx * 4.1 + lz * 3.3 + sd)) : 0));
}
function hexTopGeo(T, N) {
  const r = .965, pos = [0, tileH(T, T.x, T.y), 0], idx = [], C = [];
  for (let i = 0; i < 6; i++) { const a = (30 + 60 * i) * Math.PI / 180; C.push([Math.cos(a), Math.sin(a)]); }
  const start = [0]; let cnt = 1;
  for (let k = 1; k <= N; k++) {
    start.push(cnt); const rr = r * k / N;
    for (let i = 0; i < 6; i++) for (let j = 0; j < k; j++) { const a = C[i], b = C[(i + 1) % 6], f = j / k, x = (a[0] + (b[0] - a[0]) * f) * rr, y = (a[1] + (b[1] - a[1]) * f) * rr; pos.push(x, k === N ? 0 : tileH(T, T.x + x, T.y + y), y); cnt++; }
  }
  const O = (k, i, j) => { const n = 6 * k, q = (i * k + j) % n; return start[k] + q; }, I = (k, i, j) => k === 0 ? 0 : O(k, i, j);
  for (let k = 1; k <= N; k++) for (let i = 0; i < 6; i++) {
    for (let j = 0; j < k; j++) idx.push(O(k, i, j), I(k - 1, i, j), O(k, i, j + 1));
    for (let j = 0; j < k - 1; j++) idx.push(I(k - 1, i, j), I(k - 1, i, j + 1), O(k, i, j + 1));
  }
  const g = new THREE.BufferGeometry(), uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2] / (2 * r) + .5, pos[i] / (2 * r) + .5);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
function inst(geo, material, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)); m.count = list.length;
  const d = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((it, i) => {
    d.position.set(it.x, it.y, it.z); d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    const s = it.s == null ? [1, 1, 1] : typeof it.s === 'number' ? [it.s, it.s, it.s] : it.s; d.scale.set(s[0], s[1], s[2]); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    c.set(it.c || '#ffffff'); m.setColorAt(i, c);
  });
  m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}
function samplePts(R, cx, cz, n, minR, maxR, sep, avoid) {
  const pts = []; let tries = 0;
  while (pts.length < n && tries < 600) {
    tries++; const a = R() * Math.PI * 2, r = Math.sqrt(minR * minR + R() * (maxR * maxR - minR * minR));
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (pts.some(p => Math.hypot(p.x - x, p.z - z) < sep)) continue;
    if (avoid && avoid.some(p => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
    pts.push({ x, z });
  }
  return pts;
}
const pickC = (R, arr) => arr[Math.floor(R() * arr.length)];

class Board3D {
  constructor(el, opts) {
    this.el = el; this.opts = opts || {}; geos();
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(r.domElement);
    const sc = this.scene = new THREE.Scene(); sc.fog = new THREE.Fog(0xcfe0ea, 20, 60);
    this.camera = new THREE.PerspectiveCamera(40, 1, .1, 2500);
    this.sky = new Sky(); this.sky.scale.setScalar(1800); const su = this.sky.material.uniforms; su.turbidity.value = 5; su.rayleigh.value = 1.3; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .82; sc.add(this.sky);
    { const N = 1600, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { let x, y, z; do { x = Math.random() * 2 - 1; y = Math.random(); z = Math.random() * 2 - 1; } while (x * x + y * y + z * z > 1 || y < .04); const l = Math.hypot(x, y, z) / 1500; pos[i * 3] = x / l; pos[i * 3 + 1] = y / l; pos[i * 3 + 2] = z / l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); sc.add(this.stars); }
    // Dolunay: hale, disk ve koyu "deniz" lekeleri
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, (g, s) => {
      const c = s / 2, gr = g.createRadialGradient(c, c, s * .1, c, c, c); gr.addColorStop(0, 'rgba(220,230,255,.55)'); gr.addColorStop(.35, 'rgba(190,210,255,.18)'); gr.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
      const d = g.createRadialGradient(c - s * .03, c - s * .03, 0, c, c, s * .16); d.addColorStop(0, '#fffdf2'); d.addColorStop(.85, '#eef0f4'); d.addColorStop(1, '#d4d9e4'); g.fillStyle = d; g.beginPath(); g.arc(c, c, s * .16, 0, 7); g.fill();
      g.fillStyle = 'rgba(150,160,180,.35)'; for (const [x, y, r] of [[-.05, -.04, .045], [.035, -.06, .03], [.02, .03, .05], [-.06, .05, .025], [.07, .02, .02]]) { g.beginPath(); g.arc(c + x * s, c + y * s, r * s, 0, 7); g.fill(); }
    }), fog: false, transparent: true, depthWrite: false, opacity: 0 }));
    this.moon.scale.setScalar(260); sc.add(this.moon);
    this.cloudG = new THREE.Group(); sc.add(this.cloudG); this.shadowClouds = [];
    this.day = .62; this.dayTarget = .62; this.dayApplied = -1; this.night = 0;
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: .08, maxPolarAngle: 1.3, minPolarAngle: .12, screenSpacePanning: false, autoRotateSpeed: .5 });
    this.hemi = new THREE.HemisphereLight(0xe8f3ff, 0x6b5a3c, 1.05); sc.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.7); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    sc.add(sun); sc.add(sun.target);
    this.world = new THREE.Group(); this.pieceG = new THREE.Group(); this.hlG = new THREE.Group(); this.fxG = new THREE.Group();
    sc.add(this.world, this.pieceG, this.hlG, this.fxG);
    this.pieces = new Map(); this.anims = []; this.hits = []; this.boats = []; this.sheep = []; this.workers = []; this.wMeshes = []; this.smokes = []; this.carts = []; this.shipPieces = []; this.glows = new Map(); this.hover = null; this.fresh = true;
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    const cv = r.domElement; let down = null;
    cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    cv.addEventListener('pointerup', e => {
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
      if (moved > 7 || dt > 700) return; const h = this.pick(e); if (h && this.opts.onPick) this.opts.onPick(h.userData.kind, h.userData.id);
    });
    cv.addEventListener('pointermove', e => { if (e.buttons) return; this.setHover(this.pick(e)); });
    cv.addEventListener('pointerleave', () => this.setHover(null));
    this.pmrem = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene(); this.envSky = new Sky(); this.envSky.scale.setScalar(10); this.envScene.add(this.envSky);
    this.buildPost();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    this.clock = new THREE.Clock(); this.frame = 0;
    const loop = () => { requestAnimationFrame(loop); this.tick(); }; loop();
  }
  resize() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%'; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.composer) this.composer.setSize(w, h); }
  buildPost() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    if (this.composer) { try { this.composer.dispose(); } catch (e) { } } this.composer = null; this.post = {};
    if (!(Q.ao || Q.bloom || Q.tilt || Q.grade)) return;
    const c = this.composer = new EffectComposer(this.renderer);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (Q.ao) { try { const ao = new GTAOPass(this.scene, this.camera, w, h); ao.blendIntensity = .95; ao.updateGtaoMaterial({ radius: .2, distanceExponent: 1.3, thickness: 1, scale: 1.1, samples: 12, distanceFallOff: 1 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 }); c.addPass(ao); this.post.ao = ao;
      const orig = ao.renderOverride.bind(ao); // tabelalar, vurgular ve görünmez bulutlar AO derinliğine girmesin
      ao.renderOverride = (...a) => { const hid = []; this.scene.traverseVisible(o => { if (o.isSprite || o.isPoints || o.userData.noAO || o === this.hlG || o === this.fxG) hid.push(o); }); hid.forEach(o => { o.visible = false; }); orig(...a); hid.forEach(o => { o.visible = true; }); }; } catch (e) { console.warn('GTAO', e); } }
    if (Q.tilt) { const ht = new ShaderPass(HorizontalTiltShiftShader), vt = new ShaderPass(VerticalTiltShiftShader); c.addPass(ht); c.addPass(vt); this.post.ht = ht; this.post.vt = vt; }
    if (Q.bloom) { const b = new UnrealBloomPass(new THREE.Vector2(w, h), .3, .5, .88); c.addPass(b); this.post.bloom = b; }
    if (Q.grade) { const g = new ShaderPass(GradeShader); c.addPass(g); this.post.grade = g; }
    c.addPass(new OutputPass());
    c.setPixelRatio(this.renderer.getPixelRatio()); c.setSize(w, h);
  }
  quality() { return Object.keys(QUALITY).find(k => QUALITY[k] === Q); }
  produce(items) { if (Q.life >= .8 && this.lastV) this.haul(items.filter(i => i.k === 'prod' || i.k === 'gold'), this.lastV); else this.play(items); }
  hauling() { return Q.life >= .8; }
  // Oyun başında kamera adanın üstünden süzülerek yerine gelir
  intro() {
    const end = this.camera.position.clone(), endT = this.controls.target.clone(), R = this.R || 4;
    const a1 = Math.atan2(end.z, end.x), d1 = Math.hypot(end.x, end.z), a0 = a1 - 2.4, d0 = R * 2.6, h0 = R * 1.1;
    let stop = false; const cancel = () => { stop = true; }; this.controls.addEventListener('start', cancel);
    this.anims.push({ t0: performance.now(), dur: 5200, fn: k => {
      if (stop) return; const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const a = a0 + (a1 - a0) * e, d = d0 + (d1 - d0) * e, y = h0 + (end.y - h0) * e;
      this.camera.position.set(Math.cos(a) * d, y, Math.sin(a) * d); this.controls.target.set(endT.x * e, 0, endT.z * e);
    }, done: () => { this.controls.removeEventListener('start', cancel); } });
  }
  setQuality(level) {
    Q = QUALITY[level] || Q; const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr)); this.resize();
    this.sun.shadow.mapSize.set(Q.shadow, Q.shadow); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.buildPost(); this.dayApplied = -1;
  }
  setDay(d) { if (d < this.dayTarget - .5) d += Math.ceil(this.dayTarget - d); this.dayTarget = d; }
  applyDay(d) {
    const f = ((d % 1) + 1) % 1; let elev, az, isDay = f >= .05 && f < .8;
    if (isDay) { const a = (f - .05) / .75 * Math.PI; elev = Math.sin(a); az = Math.cos(a); } else { const nd = ((f - .8 + 1) % 1) / .25; elev = -Math.sin(nd * Math.PI) * .6; az = -Math.cos(nd * Math.PI); }
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const night = sm(.1, -.12, elev), golden = (1 - night) * (1 - sm(.12, .5, elev)); this.night = night; this.golden = golden;
    const R = this.R || 5, sunDir = new THREE.Vector3(az * .85, Math.max(elev, .02), .5).normalize();
    const moonDir = new THREE.Vector3(-.32, .5, -.8).normalize(), lightDir = night > .5 ? moonDir : sunDir;
    this.sun.position.copy(lightDir).multiplyScalar(R * 2.8); this.sun.target.position.set(0, 0, 0);
    const cDay = new THREE.Color('#fff1dc'), cGold = new THREE.Color('#ffb070'), cNight = new THREE.Color('#9db4ff');
    this.sun.color.copy(cDay).lerp(cGold, golden).lerp(cNight, night);
    this.sun.intensity = night > .5 ? 1.3 * night + .2 : 2.8 * sm(-.02, .25, elev) + .15;
    this.hemi.color.set('#e8f3ff').lerp(new THREE.Color('#ffd6b0'), golden * .8).lerp(new THREE.Color('#7088c0'), night);
    this.hemi.groundColor.set('#6b5a3c').lerp(new THREE.Color('#2c3040'), night);
    this.hemi.intensity = 1.05 + .12 * night;
    const su = this.sky.material.uniforms, sp = new THREE.Vector3(az, elev, .35).normalize(); su.sunPosition.value.copy(sp); this.envSky.material.uniforms.sunPosition.value.copy(sp);
    su.rayleigh.value = 1.3 + golden * 1.5;
    this.renderer.toneMappingExposure = .96 - .1 * night + golden * .06;
    this.scene.fog.color.set('#cfe0ea').lerp(new THREE.Color('#e9b38f'), golden * .7).lerp(new THREE.Color('#26344e'), night);
    this.stars.material.opacity = night; this.moon.material.opacity = night;
    this.moon.position.set(.05, .01, -1).normalize().multiplyScalar(1500);   // ufukta yükselen dolunay (kamerayı yatırınca görünür)
    WINMAT.emissiveIntensity = night * 2.6 + golden * .25; LANTMAT.emissiveIntensity = night * 3.2 + golden * .4; for (const k in _C) if (k.startsWith('bm')) _C[k].color.setRGB(1 - night * .5, 1 - night * .45, 1 - night * .3);
    if (this.post && this.post.grade) { const u = this.post.grade.uniforms.tint.value; u.set(1, 1, 1).lerp(new THREE.Vector3(1.07, .99, .9), golden).lerp(new THREE.Vector3(.93, .97, 1.07), night); }
    if (this.post && this.post.bloom) this.post.bloom.strength = .3 + night * .12;
    for (const c of this.shadowClouds) c.visible = night < .5;
    if (this.fireLights) for (const l of this.fireLights) l.visible = Q.lights && night > .2;
    // gökyüzü ışığını suya yansıt
    if (Q.env && this.seaMat && (this.envDay == null || (Q.envDyn ? Math.abs(d - this.envDay) > .012 : Math.abs(d - this.envDay) > .08))) {
      this.envDay = d; if (this.envRT) this.envRT.dispose(); this.envRT = this.pmrem.fromScene(this.envScene, 0, .1, 100); this.seaMat.envMap = this.envRT.texture; this.seaMat.needsUpdate = true;
    }
  }
  pick(e) {
    if (!this.hits.length) return null;
    const rc = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
    const hit = this.ray.intersectObjects(this.hits, false)[0];
    return hit ? hit.object : null;
  }
  setHover(h) {
    if (this.hover === h) return;
    if (this.hover && this.hover.userData.vis) this.hover.userData.vis.material = this.hover.userData.baseMat;
    this.hover = h; this.renderer.domElement.style.cursor = h ? 'pointer' : '';
    if (h && h.userData.vis) h.userData.vis.material = this.hoverMat;
  }
  setAutoRotate(b) { this.controls.autoRotate = b; }
  resetCamera() {
    const R = this.R || 4, asp = this.camera.aspect || 1.5, k = Math.max(.9, Math.min(2.8, 1.3 / asp));
    this.camera.position.set(0, R * 1.95 * k, R * 1.8 * k); this.controls.target.set(0, 0, R * .12); this.controls.update();
  }
  clearWorld() {
    for (const o of [...this.world.children]) { this.world.remove(o); if (o.isInstancedMesh) o.dispose(); }
    if (this.seaGeo) { this.seaGeo.dispose(); this.seaGeo = null; }
    this.boats = []; this.glows.clear(); this.sheep = []; this.workers = []; this.wMeshes = []; this.smokes = []; this.carts = []; this.shipPieces = [];
    for (const m of this.pieces.values()) this.pieceG.remove(m); this.pieces.clear();
    if (this.robber) { this.pieceG.remove(this.robber); this.robber = null; this.flames = null; this.fireLights = []; }
    if (this.pirate) { this.pieceG.remove(this.pirate); this.pirate = null; }
  }
  setBoard(board, keepCamera) {
    this.clearWorld(); this.board = board; this.fresh = true;
    const T = board.tiles.filter(t => t.terrain !== 'sea'); const R = this.R = Math.max(...T.map(t => Math.hypot(t.x, t.y))) + 1.3;
    this.sun.position.set(R * .9, R * 2.3, R * 1.2); const sh = this.sun.shadow.camera;
    sh.left = sh.bottom = -(R + 1); sh.right = sh.top = R + 1; sh.near = .5; sh.far = R * 6; sh.updateProjectionMatrix();
    this.scene.fog.near = R * 2.6; this.scene.fog.far = R * 7.5;
    Object.assign(this.controls, { minDistance: 1.6, maxDistance: R * 4.2 });
    if (!keepCamera) this.resetCamera();
    // deniz
    const size = Math.max(70, R * 12), seg = Q.seaSeg;
    const sg = this.seaGeo = new THREE.PlaneGeometry(size, size, seg, seg); sg.rotateX(-Math.PI / 2);
    const pos = sg.attributes.position, col = new Float32Array(pos.count * 3), amp = new Float32Array(pos.count);
    const cS = new THREE.Color('#5cc7c4'), cM = new THREE.Color('#2b8cb6'), cD = new THREE.Color('#174f7b'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); let d = 1e9;
      for (const t of T) { const dd = Math.hypot(x - t.x, z - t.y); if (dd < d) d = dd; }
      if (d < 1.4) c.copy(cS); else if (d < 2.6) c.copy(cS).lerp(cM, (d - 1.4) / 1.2); else c.copy(cM).lerp(cD, Math.min(1, (d - 2.6) / 3));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; amp[i] = Math.min(1, Math.max(.15, (d - 1) / 2));
    }
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.setAttribute('amp', new THREE.BufferAttribute(amp, 1));
    const sea = new THREE.Mesh(sg, this.seaMat = seaMaterial(shoreTexture(T, Q.shoreRes)));
    sea.receiveShadow = false; this.world.add(sea);   // bulut gölgesi denizde koyu leke gibi duruyordu this.envDay = null; this.dayApplied = -1;
    if (Q.water) {
      const bg = new THREE.PlaneGeometry(size, size, Math.round(seg / 2), Math.round(seg / 2)); bg.rotateX(-Math.PI / 2);
      const bp = bg.attributes.position, bc = new Float32Array(bp.count * 3), sand = new THREE.Color('#d8c08a'), deep = new THREE.Color('#1d5866'), cc = new THREE.Color();
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); let d = 1e9; for (const t of T) { const dd = Math.hypot(x - t.x, z - t.y); if (dd < d) d = dd; } const k = Math.min(1, Math.max(0, (d - 1.05) / 2.2)); bp.setY(i, -.08 - k * .9); cc.copy(sand).lerp(deep, Math.min(1, k * 1.4)); bc[i * 3] = cc.r; bc[i * 3 + 1] = cc.g; bc[i * 3 + 2] = cc.b; }
      bg.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bg.computeVertexNormals();
      const bed = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); bed.receiveShadow = false; this.world.add(bed);
    }
    // bulutlar: ufukta görünen + tahtaya gölge düşüren görünmez bulutlar
    for (const o of [...this.cloudG.children]) this.cloudG.remove(o); this.shadowClouds = [];
    if (Q.clouds) {
      const cm = cached('cloudM', () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: .05 }));
      for (let i = 0; i < 14; i++) { const g = cached('cg' + (i % 5), () => cloudGeo(i % 5 + 11)), m = new THREE.Mesh(g, cm), a = i / 14 * Math.PI * 2 + Math.random() * .3, rr = R * (2.4 + Math.random() * 1.6); m.position.set(Math.cos(a) * rr, R * (.7 + Math.random() * .5), Math.sin(a) * rr); m.scale.setScalar(R * (.25 + Math.random() * .2)); this.cloudG.add(m); }
      const sm = cached('cloudShadowM', () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(cached('cg' + i, () => cloudGeo(i + 11)), sm); m.castShadow = true; m.userData.noAO = true; m.position.set((Math.random() - .5) * R * 2, 3.2, (Math.random() - .5) * R * 2); m.scale.setScalar(.9 + Math.random() * .8); m.userData.sp = .08 + Math.random() * .06; this.cloudG.add(m); this.shadowClouds.push(m); }
    }
    const sand = mat('#e3cf9c', { r: .95 }), soil = mat('#6a5034', { r: .95 });
    const L = {}; const push = (k, it) => (L[k] || (L[k] = [])).push(it);
    for (const t of T) {
      const b = new THREE.Mesh(G.beach, sand); b.position.set(t.x, .03, t.y); b.receiveShadow = true; this.world.add(b);
      const topM = cached('top' + t.terrain, () => new THREE.MeshStandardMaterial({ map: terrainTex(t.terrain), roughness: .95 }));
      const h = new THREE.Mesh(G.hex, [soil, Q.elev ? soil : topM, soil]); h.position.set(t.x, TOP - .11, t.y); h.receiveShadow = true; h.castShadow = true; this.world.add(h);
      if (Q.elev) { const tg = new THREE.Mesh(hexTopGeo(t, Q.hexSeg), topM); tg.position.set(t.x, TOP + .001, t.y); tg.receiveShadow = true; tg.castShadow = true; tg.userData.own = true; this.world.add(tg); }
      this.decorate(t, (k, it) => { if (Q.elev) it.y += tileH(t, it.x, it.z); it.tile = t; push(k, it); });
      if (t.number) {
        const tb = new THREE.Mesh(G.tokBase, mat('#e9dcb8', { r: .7 })); tb.position.set(t.x, TOP + .02, t.y); tb.castShadow = true; tb.receiveShadow = true; this.world.add(tb);
        const tt = new THREE.Mesh(G.tokTop, cached('tok' + t.number, () => new THREE.MeshStandardMaterial({ map: numberTex(t.number), roughness: .65 }))); tt.position.set(t.x, TOP + .0415, t.y); tt.receiveShadow = true; this.world.add(tt);
        const gl = new THREE.Mesh(G.glow, cached('glowM', () => new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .95 }))); gl.position.set(t.x, TOP + .045, t.y); gl.visible = false; this.world.add(gl); this.glows.set(t.id, gl);
      }
    }
    const VC = mat('#ffffff', { vc: true, r: .9 }), VCW = mat('#ffffff', { vc: true, r: 1 });
    const add = (k, geo, m, shadow) => { if (L[k] && L[k].length) { const im = inst(geo, m, L[k], shadow); this.world.add(im); return im; } return null; };
    G.pines.forEach((g, i) => add('pine' + i, g, windMat(.32))); G.leafy.forEach((g, i) => add('leafy' + i, g, windMat(.22)));
    for (const [nm, geos] of [['sheep', G.sheep], ['deer', G.deer]]) geos.forEach((g, i) => { const im = add(nm + i, g, VCW); if (!im) return; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); L[nm + i].forEach((it, j) => this.sheep.push({ m: im, i: j, x: it.x, z: it.z, ry: it.ry, s: it.s, cx: it.cx, cz: it.cz, tile: it.tile, graze: i === 1, deer: nm === 'deer', mode: 'idle', timer: Math.random() * 6, tx: it.x, tz: it.z })); });
    add('tuft', G.tuft, windMat(9), false); add('flower', G.flower, windMat(14), false); add('bush', G.bush, mat('#ffffff', { r: .9 }));
    add('stalk', G.stalk, windMat(3.2), false);
    for (const k of ['kiln', 'logs', 'stump', 'fence', 'barrow', 'pallet', 'pit', 'mine', 'rail', 'sluice']) add(k, G[k], VC);
    add('nugget', G.rock, mat('#e8b93a', { r: .22, m: .95, flat: true }));
    add('ore', G.rock, mat('#ffffff', { r: .35, m: .55, flat: true }));
    // çalışan insanlar
    const groups = {};
    for (const w of this.workers) { (groups['B' + w.body] || (groups['B' + w.body] = [])).push(w); if (w.tool) (groups['A' + w.tool] || (groups['A' + w.tool] = [])).push(w); }
    for (const k of Object.keys(groups)) {
      const list = groups[k], geo = k[0] === 'B' ? (k === 'Bcarry' ? G.wCarry : G.wBody[+k.slice(1)]) : G.wArm[k.slice(1)];
      const im = new THREE.InstancedMesh(geo, VC, list.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; this.world.add(im); this.wMeshes.push(im);
      list.forEach((w, i) => { if (k[0] === 'B') { w.bm = im; w.bi = i; } else { w.am = im; w.ai = i; } });
    }
    for (const c of this.carts) { const m = new THREE.Mesh(G.cart, VC); m.castShadow = true; this.world.add(m); c.g = m; }
    for (const sm of this.smokes) for (let i = 0; i < 6; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.smokeTex, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(.05); this.world.add(sp); sm.sp.push(sp); }
    add('bale', G.bale, cached('baleM', () => [new THREE.MeshStandardMaterial({ map: strawTex(false), roughness: 1 }), new THREE.MeshStandardMaterial({ map: strawTex(true), roughness: 1 }), new THREE.MeshStandardMaterial({ map: strawTex(true), roughness: 1 })]));
    add('mound', G.mound, mat('#ffffff', { r: .95 })); add('brick', G.bricks, mat('#ffffff', { r: .9 }));
    G.peaks.forEach((g, i) => add('peak' + i, g, mat('#ffffff', { flat: true, vc: true, r: .8 })));
    add('rock', G.rock, mat('#ffffff', { r: .55, m: .25 })); add('dune', G.sphere, mat('#d7bb7e', { r: 1 })); add('cactus', G.cactus, VC);
    // kıyı kayaları (liman kenarları hariç)
    const RR = mulberry(T.length * 131 + 7), rocks = []; this.coast = [];
    for (const t of T) for (let s6 = 0; s6 < 6; s6++) {
      const a = s6 * Math.PI / 3, nx = t.x + Math.cos(a) * 1.732, nz = t.y + Math.sin(a) * 1.732;
      if (T.some(o => Math.hypot(o.x - nx, o.y - nz) < .3)) continue;
      this.coast.push({ x: t.x + Math.cos(a) * 1.5, z: t.y + Math.sin(a) * 1.5, t });
      const mx = t.x + Math.cos(a) * .866, mz = t.y + Math.sin(a) * .866;
      if (board.ports.some(p => Math.hypot(p.ex - mx, p.ey - mz) < .3)) continue;
      const n = 1 + Math.floor(RR() * 3);
      for (let k = 0; k < n; k++) {
        const off = (RR() - .5) * .9, d = .99 + RR() * .17, x = t.x + Math.cos(a) * d - Math.sin(a) * off, z = t.y + Math.sin(a) * d + Math.cos(a) * off, big = RR() < .3;
        rocks.push({ x, y: d > 1.08 ? .045 : .085, z, ry: RR() * 6, rx: RR(), s: big ? [.07, .055, .06] : [.035 + RR() * .02, .028, .035], c: pickC(RR, ['#7d776c', '#8a8478', '#6b665e', '#948c7c']) });
      }
    }
    if (rocks.length) this.world.add(inst(G.rock, mat('#ffffff', { r: .8, flat: true }), rocks));
    for (const [i, p] of board.ports.entries()) this.addPort(p, i);
    this.spawnWildlife(T, R);
    this.hoverMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .95, depthWrite: false });
  }
  decorate(t, push) {
    const R = mulberry(Math.round((t.x * 1000 + 7) * 31 + (t.y * 1000 + 3) * 17) + t.terrain.length);
    const cx = t.x, cz = t.y, y0 = TOP, dens = Q.dens;
    const face = (x, z, tx, tz) => -Math.atan2(tz - z, tx - x);
    const rot = (lx, lz, ry) => [lx * Math.cos(ry) + lz * Math.sin(ry), -lx * Math.sin(ry) + lz * Math.cos(ry)];
    const polar = (a, r) => ({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    const tufts = (n, minR = .33, avoid) => { for (const p of samplePts(R, cx, cz, Math.round(n * dens), minR, .8, .05, avoid)) push('tuft', { x: p.x, y: y0, z: p.z, ry: R() * 6, s: .8 + R() * .7, c: pickC(R, ['#ffffff', '#e8f5d0', '#d6ecb8', '#f2ffe0']) }); };
    const worker = w => this.workers.push(Object.assign({ s: 1.15, sp: .75 + R() * .3, ph: R() * 10, body: Math.floor(R() * 4), tile: t }, w));
    if (t.terrain === 'forest') {
      const cl = polar(R() * 6.28, .5 + R() * .1), avoid = [{ x: cl.x, z: cl.z, r: .17 }];
      const trees = samplePts(R, cx, cz, 17, .33, .79, .11, avoid);
      for (const p of trees) {
        const s = .8 + R() * .5;
        if (R() < .7) push('pine' + Math.floor(R() * 3), { x: p.x, y: y0, z: p.z, ry: R() * 6, s, c: pickC(R, ['#ffffff', '#e6f2e0', '#dce8d4', '#f0fff0']) });
        else push('leafy' + Math.floor(R() * 2), { x: p.x, y: y0, z: p.z, ry: R() * 6, s, c: pickC(R, ['#ffffff', '#f2ffd8', '#e2f0c8']) });
      }
      push('logs', { x: cl.x + .05, y: y0, z: cl.z + .05, ry: R() * 6 }); push('stump', { x: cl.x - .06, y: y0, z: cl.z - .02 }); push('stump', { x: cl.x + .02, y: y0, z: cl.z - .08, s: .8 });
      const tr = trees.slice().sort((a, b) => Math.hypot(a.x - cl.x, a.z - cl.z) - Math.hypot(b.x - cl.x, b.z - cl.z))[0];
      if (tr) { const d = Math.hypot(tr.x - cl.x, tr.z - cl.z) || 1, wx = tr.x + (cl.x - tr.x) / d * .085, wz = tr.z + (cl.z - tr.z) / d * .085; worker({ x: wx, z: wz, ry: face(wx, wz, tr.x, tr.z), tool: 'axe', anim: 'chop' }); }
      tufts(14, .33, avoid);
      if (Q.wild) { const n = R() < Q.wild ? (R() < .5 ? 2 : 1) : 0; for (const p of samplePts(R, cx, cz, n, .4, .7, .2, avoid)) push('deer' + (R() < .5 ? 1 : 0), { x: p.x, y: y0, z: p.z, ry: R() * 6, s: 1.05 + R() * .2, cx, cz, c: pickC(R, ['#ffffff', '#f0e6dc', '#e6d8c8']) }); }
    } else if (t.terrain === 'hills') {
      const a0 = R() * 6.28, K = polar(a0, .55), ST = polar(a0 + 1.5, .55), DR = polar(a0 + 3.1, .53), PIT = polar(a0 + 4.6, .55);
      const kr = face(K.x, K.z, cx, cz); push('kiln', { x: K.x, y: y0, z: K.z, ry: kr, s: 1.05 });
      const [ox, oz] = rot(-.02, 0, kr); this.smokes.push({ x: K.x + ox * 1.05, y: y0 + .2 + this.hAt(t, K.x, K.z), z: K.z + oz * 1.05, sp: [], ph: R() * 5 });
      const sr = face(ST.x, ST.z, cx, cz) + Math.PI / 2; push('pallet', { x: ST.x, y: y0, z: ST.z, ry: sr });
      for (const off of [-.055, .055]) {
        const [bxo, bzo] = rot(off, 0, sr);
        for (let ly = 0; ly < 3; ly++) for (let row = 0; row < 2; row++) for (let k = 0; k < 2; k++) {
          const [lx, lz] = rot((k - .5) * .046, (row - .5) * .036, sr);
          push('brick', { x: ST.x + bxo + lx, y: y0 + .028 + ly * .03, z: ST.z + bzo + lz, ry: sr + (R() - .5) * .08, s: [.044, .028, .032], c: pickC(R, ['#a3412a', '#b24b31', '#963a25', '#b85a3a']) });
        }
      }
      const dr = face(DR.x, DR.z, cx, cz) + Math.PI / 2;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const [lx, lz] = rot((i - 2) * .058, (j - 1) * .036, dr); push('brick', { x: DR.x + lx, y: y0 + .008, z: DR.z + lz, ry: dr, s: [.048, .014, .026], c: pickC(R, ['#c98d63', '#d39a70', '#c08458']) }); }
      push('pit', { x: PIT.x, y: y0, z: PIT.z, ry: R() * 6 });
      for (const k of [-.5, .5]) { const q = polar(a0 + 4.6 + k * .45, .68); push('mound', { x: q.x, y: y0 - .02, z: q.z, ry: R() * 6, s: [.07, .045, .06], c: '#8a4a2a' }); }
      const BR = polar(a0 + 4.0, .42); push('barrow', { x: BR.x, y: y0, z: BR.z, ry: R() * 6 });
      // daha dolu: ikinci tuğla yığını, ikinci kurutma sırası, dağınık tuğlalar, kil yığınları
      const stack = (P, rows, layers) => { const sr2 = face(P.x, P.z, cx, cz) + Math.PI / 2; push('pallet', { x: P.x, y: y0, z: P.z, ry: sr2, s: .9 });
        for (let ly = 0; ly < layers; ly++) for (let row = 0; row < rows; row++) for (let k = 0; k < 2; k++) { const [lx, lz] = rot((k - .5) * .046, (row - (rows - 1) / 2) * .034, sr2); push('brick', { x: P.x + lx, y: y0 + .028 + ly * .03, z: P.z + lz, ry: sr2 + (R() - .5) * .08, s: [.044, .028, .032], c: pickC(R, ['#a3412a', '#b24b31', '#963a25', '#b85a3a']) }); } };
      stack(polar(a0 + .78, .44), 2, 3); stack(polar(a0 + 5.45, .5), 2, 2);
      const D2 = polar(a0 + 2.3, .6), dr2 = face(D2.x, D2.z, cx, cz) + Math.PI / 2;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const [lx, lz] = rot((i - 1.5) * .058, (j - 1) * .036, dr2); push('brick', { x: D2.x + lx, y: y0 + .008, z: D2.z + lz, ry: dr2, s: [.048, .014, .026], c: pickC(R, ['#c98d63', '#d39a70', '#c08458']) }); }
      for (const q of samplePts(R, cx, cz, 9, .34, .8, .06, [{ x: K.x, z: K.z, r: .13 }, { x: ST.x, z: ST.z, r: .12 }, { x: DR.x, z: DR.z, r: .17 }, { x: D2.x, z: D2.z, r: .15 }])) push('brick', { x: q.x, y: y0 + .012, z: q.z, ry: R() * 6, rz: (R() - .5) * .5, s: [.044, .028, .032], c: pickC(R, ['#a3412a', '#b24b31', '#963a25']) });
      for (const k of [-1.2, 1.3]) { const q = polar(a0 + k, .74); push('mound', { x: q.x, y: y0 - .02, z: q.z, ry: R() * 6, s: [.06, .04, .05], c: '#9a5634' }); }
      const [dxo, dzo] = rot(0, -.085, dr); worker({ x: DR.x + dxo, z: DR.z + dzo, ry: face(DR.x + dxo, DR.z + dzo, DR.x, DR.z), tool: 'hammer', anim: 'hammer', sp: 1.3 });
      const [kxo, kzo] = rot(.17, 0, kr), A = { x: K.x + kxo, z: K.z + kzo }, B = { x: ST.x + (cx - ST.x) * .2, z: ST.z + (cz - ST.z) * .2 };
      worker({ body: 'carry', anim: 'walk', a: A, b: B, x: A.x, z: A.z, ry: 0, sp: .5 });
      for (const p of samplePts(R, cx, cz, 4, .4, .8, .12)) push('rock', { x: p.x, y: y0 + .01, z: p.z, ry: R() * 6, s: [.028, .02, .026], c: '#8a7f73' });
      tufts(9, .36, [{ x: K.x, z: K.z, r: .14 }, { x: ST.x, z: ST.z, r: .14 }, { x: DR.x, z: DR.z, r: .16 }]);
    } else if (t.terrain === 'pasture') {
      const flock = samplePts(R, cx, cz, Math.round(13 * (.7 + .3 * dens)), .36, .74, .1);
      flock.forEach((p, i) => push('sheep' + (R() < .45 ? 1 : 0), { x: p.x, y: y0, z: p.z, ry: R() * 6, s: i % 4 === 3 ? .72 + R() * .1 : 1.05 + R() * .3, cx, cz, c: R() < .03 ? '#3b3431' : pickC(R, ['#ffffff', '#f6f1e6', '#efe8da']) }));
      { const TR = polar(R() * 6.28, .62); push('fence', { x: TR.x, y: y0, z: TR.z, ry: face(TR.x, TR.z, cx, cz) + Math.PI / 2, s: [.55, 1, 1] }); push('bale', { x: TR.x + (cx - TR.x) * .12, y: y0 + .05, z: TR.z + (cz - TR.z) * .12, ry: R() * 6, s: .8 }); }
      for (const p of samplePts(R, cx, cz, 5, .5, .8, .16)) push('bush', { x: p.x, y: y0 + .025, z: p.z, ry: R() * 6, s: [.05, .045, .05], c: pickC(R, ['#5c9b3c', '#6aa845']) });
      for (const p of samplePts(R, cx, cz, Math.round(22 * dens), .33, .8, .04)) push('flower', { x: p.x, y: y0, z: p.z, s: .9 + R() * .5, c: pickC(R, ['#ffffff', '#fff3a0', '#ffd0e8', '#d8c8ff']) });
      const fa = R() * 6.28, F = polar(fa, .7); push('fence', { x: F.x, y: y0, z: F.z, ry: face(F.x, F.z, cx, cz) + Math.PI / 2 });
      const A = polar(fa + 2, .56), B = polar(fa + 3.1, .56); worker({ tool: 'staff', anim: 'walk', a: A, b: B, x: A.x, z: A.z, ry: 0, sp: .22, body: 2 });
      tufts(46);
    } else if (t.terrain === 'fields') {
      const bales = samplePts(R, cx, cz, 2, .52, .7, .3).map(p => ({ x: p.x, z: p.z, r: .1 }));
      for (const b of bales) push('bale', { x: b.x, y: y0 + .062, z: b.z, ry: R() * 6, s: 1 + R() * .15 });
      const fa = R() * 6.28, FM = polar(fa, .5); bales.push({ x: FM.x, z: FM.z, r: .075 });
      worker({ x: FM.x, z: FM.z, ry: face(FM.x, FM.z, cx, cz) + Math.PI / 2, tool: 'scythe', anim: 'scythe', sp: .55 });
      const th = Math.floor(R() * 3) * Math.PI / 3 + (R() - .5) * .2, ux = Math.cos(th), uz = Math.sin(th), wx = -uz, wz = ux;
      const step = Q.dens < .7 ? .042 : Q.dens < .9 ? .033 : .028;
      for (let k = -.74; k <= .74; k += .056) for (let tt = -.78; tt <= .78; tt += step) {
        const jx = (R() - .5) * .02, jt = (R() - .5) * .02, x = cx + wx * (k + jx) + ux * (tt + jt), z = cz + wz * (k + jx) + uz * (tt + jt), d = Math.hypot(x - cx, z - cz);
        if (d > .78 || d < .34 || bales.some(b => Math.hypot(b.x - x, b.z - z) < b.r)) continue;
        push('stalk', { x, y: y0, z, rx: (R() - .5) * .14, rz: (R() - .5) * .14, ry: R() * 6, s: .9 + R() * .22, c: pickC(R, ['#ffffff', '#fff4dc', '#f6e7c0', '#fff1c8']) });
      }
    } else if (t.terrain === 'mountains') {
      const a0 = R() * 6.28, M = polar(a0, .56), tg = { x: -Math.sin(a0), z: Math.cos(a0) }, mr = -Math.atan2(tg.z, tg.x);
      push('mine', { x: M.x, y: y0, z: M.z, ry: mr, s: 1.1 });
      const r0 = { x: M.x + tg.x * .07, z: M.z + tg.z * .07 }, r1 = { x: M.x + tg.x * .33, z: M.z + tg.z * .33 };
      push('rail', { x: (r0.x + r1.x) / 2, y: y0, z: (r0.z + r1.z) / 2, ry: mr, s: [.27, 1, 1] });
      this.carts.push({ a: r0, b: { x: M.x + tg.x * .3, z: M.z + tg.z * .3 }, ry: mr, ph: R() * 6, tile: t });
      const OP = { x: M.x + tg.x * .3 - Math.cos(a0) * .1, z: M.z + tg.z * .3 - Math.sin(a0) * .1 };
      for (let i = 0; i < 7; i++) push('ore', { x: OP.x + (R() - .5) * .07, y: y0 + .012, z: OP.z + (R() - .5) * .07, ry: R() * 6, rx: R() * 3, s: [.022 + R() * .01, .02, .022], c: pickC(R, ['#4e5868', '#5b6577', '#3f4858', '#c9a94a', '#6f8fb8']) });
      const MW = { x: OP.x - Math.cos(a0) * .08, z: OP.z - Math.sin(a0) * .08 }; worker({ x: MW.x, z: MW.z, ry: face(MW.x, MW.z, OP.x, OP.z), tool: 'pick', anim: 'mine', sp: .9 });
      const avoid = [{ x: M.x, z: M.z, r: .28 }, { x: OP.x, z: OP.z, r: .2 }, { x: (r0.x + r1.x) / 2, z: (r0.z + r1.z) / 2, r: .2 }];
      for (const p of samplePts(R, cx, cz, 4, .36, .66, .26, avoid.slice())) { const s = .8 + R() * .45, i = Math.floor(R() * 3); avoid.push({ x: p.x, z: p.z, r: .15 * s }); push('peak' + i, { x: p.x, y: y0 + .26 * s, z: p.z, s: [s, s * (.9 + R() * .3), s], ry: R() * 6, c: pickC(R, ['#ffffff', '#f2f0ec', '#e8ebf0']) }); }
      for (const p of samplePts(R, cx, cz, 14, .4, .8, .075, avoid)) push('rock', { x: p.x, y: y0 + .015, z: p.z, ry: R() * 6, rx: R(), s: [.03 + R() * .03, .022 + R() * .015, .03 + R() * .02], c: pickC(R, ['#4e5868', '#5b6577', '#6b7280', '#7a808c']) });
      // daha çok cevher: iki yığın daha, parlak damarlı kayalar
      for (const P of samplePts(R, cx, cz, 2, .35, .72, .25, avoid)) { avoid.push({ x: P.x, z: P.z, r: .12 }); for (let i = 0; i < 9; i++) { const rr = R() * .045, aa = R() * 6.28; push('ore', { x: P.x + Math.cos(aa) * rr, y: y0 + .012 + (rr < .02 ? .018 : 0), z: P.z + Math.sin(aa) * rr, ry: R() * 6, rx: R() * 3, s: [.02 + R() * .01, .018, .02], c: pickC(R, ['#4e5868', '#5b6577', '#3f4858', '#c9a94a', '#6f8fb8', '#8aa4c8']) }); } }
      for (const p of samplePts(R, cx, cz, 6, .36, .78, .1, avoid)) push('ore', { x: p.x, y: y0 + .014, z: p.z, ry: R() * 6, rx: R() * 3, s: [.028, .024, .026], c: pickC(R, ['#6f8fb8', '#c9a94a', '#8aa4c8']) });
      for (const p of samplePts(R, cx, cz, 3, .62, .8, .12, avoid)) push('pine' + Math.floor(R() * 3), { x: p.x, y: y0, z: p.z, ry: R() * 6, s: .6 + R() * .2 });
    } else if (t.terrain === 'gold') {
      for (let i = 0; i < 9; i++) { const q = polar(R() * 6.28, .38 + R() * .38); push('nugget', { x: q.x, y: y0 + .008, z: q.z, ry: R() * 6, rx: R() * 3, s: [.016 + R() * .012, .012, .016] }); }
      const sa = R() * 6.28, SL = polar(sa, .55); push('sluice', { x: SL.x, y: y0, z: SL.z, ry: face(SL.x, SL.z, cx, cz) + Math.PI / 2 });
      const W = polar(sa + .35, .55); worker({ x: W.x, z: W.z, ry: face(W.x, W.z, SL.x, SL.z), tool: 'pick', anim: 'mine', sp: .8, body: 3 });
      for (const p of samplePts(R, cx, cz, 5, .4, .8, .12)) push('rock', { x: p.x, y: y0 + .01, z: p.z, ry: R() * 6, s: [.03, .022, .028], c: '#8a8578' });
      tufts(16);
    } else if (t.terrain === 'desert') {
      for (const p of samplePts(R, cx, cz, 4, .2, .72, .3)) push('dune', { x: p.x, y: y0, z: p.z, ry: R() * 6, s: [.3, .06, .18] });
      for (const p of samplePts(R, cx, cz, 3, .35, .7, .25)) push('cactus', { x: p.x, y: y0, z: p.z, ry: R() * 6, s: 1 + R() * .4 });
      for (const p of samplePts(R, cx, cz, 4, .3, .8, .12)) push('rock', { x: p.x, y: y0 + .01, z: p.z, ry: R() * 6, s: [.03, .02, .025], c: '#b89c70' });
    }
  }
  // Liman takası: tekne verilen kaynakla dolar, en yakın uygun araziye gidip alınan kaynakla döner
  tradeTrip(it) {
    const b = this.boats.find(x => x.i === it.port); if (!b || !this.coast) return;
    if (b.busy) { if (b.q.length < 3) b.q.push(it); return; }
    const TER = { wood: 'forest', brick: 'hills', wool: 'pasture', grain: 'fields', ore: 'mountains' }, home = b.home;
    const tiles = this.board.tiles.filter(t => t.terrain === TER[it.get]); if (!tiles.length) return;
    const tgt = tiles.reduce((m, t) => Math.hypot(t.x - home.x, t.y - home.z) < Math.hypot(m.x - home.x, m.y - home.z) ? t : m);
    const anc = this.coast.reduce((m, c) => { const sc = Math.hypot(c.x - tgt.x, c.z - tgt.y) * 2 + Math.hypot(c.x - home.x, c.z - home.z) * .15; return !m || sc < m.sc ? { c, sc } : m; }, null).c;
    const VC = cached('VCm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
    const load = (r, n) => { const g = new THREE.Group(); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(G.cargo[r] || G.cargo.ore, VC); m.scale.setScalar(1.35); m.position.set(-.1 + (k % 2) * .075 + (k > 1 ? .04 : 0), .022 + (k > 1 ? .04 : 0), (k % 2 ? .012 : -.012)); m.castShadow = true; g.add(m); } b.g.add(g); return g; };
    // Kutup koordinatında adanın dışından dolaşan rota
    const a0 = Math.atan2(home.z, home.x), r0 = Math.hypot(home.x, home.z), a1 = Math.atan2(anc.z, anc.x), r1 = Math.hypot(anc.x, anc.z);
    let da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    const Rout = (this.R || 5) - .1, bulge = Math.max(0, Rout - Math.min(r0, r1)) * Math.min(1, Math.abs(da) / .5);
    const at = u => { const a = a0 + da * u, r = r0 + (r1 - r0) * u + bulge * Math.sin(Math.PI * u); return [Math.cos(a) * r, Math.sin(a) * r]; };
    const sail = (u, back) => { const uu = back ? 1 - u : u, [x, z] = at(uu), [x2, z2] = at(Math.min(1, Math.max(0, uu + (back ? -.01 : .01)))); b.g.position.x = x; b.g.position.z = z; b.g.rotation.y = -Math.atan2(z2 - z, x2 - x); b.g.scale.setScalar(1 + .35 * Math.min(1, Math.sin(Math.PI * u) * 4)); };
    b.busy = true; let cargo = load(it.give, Math.min(it.n, 3)); this.splash(home.x, home.z);
    const t0 = performance.now(), OUT = 1350, STAY = 500, ease = k => k * k * (3 - 2 * k);
    this.anims.push({ t0, dur: OUT, fn: k => sail(ease(k), false), done: () => {
      b.g.remove(cargo); cargo = load(it.get, 1); this.sprite(b.g.position.x, .5, b.g.position.z, it.get, 1, 0);
      this.anims.push({ t0: performance.now() + STAY, dur: OUT, fn: k => sail(ease(k), true), done: () => {
        b.g.position.x = home.x; b.g.position.z = home.z; b.g.rotation.y = b.rot; b.g.scale.setScalar(1);
        setTimeout(() => { b.g.remove(cargo); b.busy = false; const nx = b.q.shift(); if (nx) this.tradeTrip(nx); }, 600);
      } });
    } });
  }
  // Balıkçı tekneleri, martılar, yunuslar
  spawnWildlife(T, R) {
    this.fishers = []; this.gulls = []; this.dolphins = [];
    if (!Q.wild) return;
    const RR = mulberry(T.length * 977 + 3), VC = cached('VCm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
    const seaAt = (x, z, m) => !T.some(t => Math.hypot(t.x - x, t.y - z) < m);
    for (let i = 0; i < Math.round(4 * Q.wild); i++) {
      const g = new THREE.Group(), hull = new THREE.Mesh(G.hull, mat('#7a5232', { r: .85 })), mast = new THREE.Mesh(G.mast, mat('#6b4c2e')), sail = new THREE.Mesh(G.sail, mat(i % 2 ? '#e9dcc0' : '#d9b48a', { ds: true, r: .9 }));
      hull.castShadow = sail.castShadow = true; g.add(hull, mast, sail); g.scale.setScalar(.8); this.world.add(g);
      this.fishers.push({ g, r: R + .2 + RR() * 1.3, a: RR() * 6.28, w: (.018 + RR() * .02) * (RR() < .5 ? 1 : -1), ph: RR() * 6 });
    }
    for (let i = 0; i < Math.round(6 * Q.wild); i++) {
      const g = new THREE.Group(), b = new THREE.Mesh(G.gullBody, VC), wl = new THREE.Mesh(G.gullWing, VC), wr = new THREE.Mesh(G.gullWing, VC);
      wr.scale.z = -1; g.add(b, wl, wr); g.scale.setScalar(1.3); this.world.add(g);
      const a = RR() * 6.28, rr = R * (.35 + RR() * .7);
      this.gulls.push({ g, wl, wr, cx: Math.cos(a) * rr, cz: Math.sin(a) * rr, r: .5 + RR() * .9, h: 1 + RR() * .7, w: (.35 + RR() * .3) * (RR() < .5 ? 1 : -1), a: RR() * 6.28, ph: RR() * 6 });
    }
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Mesh(G.dolphin, VC); g.castShadow = true; g.visible = false; g.rotation.order = 'YZX'; this.world.add(g);
      this.dolphins.push({ g, next: 2 + i * 3 + RR() * 4, t0: 0, R, seaAt, sx: 0, sz: 0, dir: 0 });
    }
  }
  animateWild(t, dt) {
    for (const f of this.fishers || []) { f.a += f.w * dt; const x = Math.cos(f.a) * f.r, z = Math.sin(f.a) * f.r; f.g.position.set(x, .02 + Math.sin(t * 1.4 + f.ph) * .015, z); f.g.rotation.set(0, -f.a + (f.w > 0 ? Math.PI : 0), Math.sin(t * 1.1 + f.ph) * .05); }
    const nightFew = this.night > .5;
    for (const s of this.gulls || []) {
      s.g.visible = !nightFew; if (nightFew) continue;
      s.a += s.w * dt / s.r * .6; const x = s.cx + Math.cos(s.a) * s.r, z = s.cz + Math.sin(s.a) * s.r, y = s.h + Math.sin(t * .7 + s.ph) * .08;
      s.g.position.set(x, y, z); s.g.rotation.set(0, -s.a + (s.w > 0 ? -Math.PI / 2 : Math.PI / 2), (s.w > 0 ? 1 : -1) * .25);
      const glide = Math.sin(t * .4 + s.ph) > .3, f = glide ? .12 : Math.sin(t * 9 + s.ph) * .7; s.wl.rotation.x = f; s.wr.rotation.x = -f;
    }
    for (const d of this.dolphins || []) {
      if (!d.t0) {
        if (t < d.next) continue;
        for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = d.R * (.4 + Math.random() * .75), x = Math.cos(a) * r, z = Math.sin(a) * r; if (d.seaAt(x, z, 1.75)) { d.sx = x; d.sz = z; d.dir = Math.random() * 6.28; d.t0 = t; d.n = 1 + Math.floor(Math.random() * 2); this.splash(x, z); break; } }
        if (!d.t0) { d.next = t + 2; continue; }
      }
      const k = (t - d.t0) / 1.25, kk = k % 1;
      if (k >= d.n) { d.t0 = 0; d.g.visible = false; d.next = t + 5 + Math.random() * 8; continue; }
      const L = .55, seg = Math.floor(k), x = d.sx + Math.cos(d.dir) * L * (seg + kk), z = d.sz + Math.sin(d.dir) * L * (seg + kk);
      d.g.visible = true; d.g.position.set(x, -.06 + Math.sin(Math.PI * kk) * .26, z); d.g.rotation.set(0, -d.dir, Math.cos(Math.PI * kk) * .95);
      if (kk > .93 && !d.sp) { d.sp = 1; this.splash(x, z); } if (kk < .5) d.sp = 0;
    }
  }
  splash(x, z) {
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.smokeTex, color: '#ffffff', transparent: true, depthWrite: false, opacity: .85 })), a = Math.random() * 6.28, v = .3 + Math.random() * .3;
      sp.position.set(x, .03, z); sp.scale.setScalar(.04); this.fxG.add(sp);
      this.anims.push({ t0: performance.now(), dur: 650, fn: k => { sp.position.set(x + Math.cos(a) * k * .08, .03 + Math.sin(Math.PI * k) * .1 * v * 3, z + Math.sin(a) * k * .08); sp.scale.setScalar(.04 + k * .06); sp.material.opacity = .85 * (1 - k); }, done: () => { this.fxG.remove(sp); sp.material.dispose(); } });
    }
  }
  addPort(p, i) {
    const wood = mat('#8a6239', { r: .9 }), dx = p.x - p.ex, dz = p.y - p.ey, d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
    const dkx = p.x - dx / d * .16, dkz = p.y - dz / d * .16;
    const dock = new THREE.Mesh(G.dock, wood); dock.position.set(dkx, .1, dkz); dock.rotation.y = -ang; dock.castShadow = true; dock.receiveShadow = true; this.world.add(dock);
    for (const v of [p.v1, p.v2]) {
      const V = this.board.vertices[v], sx = V.x + (dkx - V.x) * .1, sz = V.y + (dkz - V.y) * .1, L2 = Math.hypot(dkx - sx, dkz - sz), y1 = TOP - .02, y2 = .1;
      const pier = new THREE.Mesh(G.box, wood); pier.rotation.order = 'YZX'; pier.rotation.y = -Math.atan2(dkz - sz, dkx - sx); pier.rotation.z = Math.atan2(y2 - y1, L2);
      pier.scale.set(Math.hypot(L2, y2 - y1), .024, .075); pier.position.set((sx + dkx) / 2, (y1 + y2) / 2, (sz + dkz) / 2); pier.castShadow = true; pier.receiveShadow = true; this.world.add(pier);
      for (const k of [.45, .8]) { const po = new THREE.Mesh(G.post, wood); po.scale.set(.7, .7, .7); po.position.set(sx + (dkx - sx) * k, .02, sz + (dkz - sz) * k); this.world.add(po); }
    }
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(G.hull, mat('#6b4423', { r: .8 })); hull.castShadow = true;
    const mast = new THREE.Mesh(G.mast, wood); const sail = new THREE.Mesh(G.sail, mat('#f3ead2', { ds: true, r: .9 })); sail.castShadow = true;
    boat.add(hull, mast, sail); boat.position.set(p.x + dx / d * .12, .02, p.y + dz / d * .12); boat.rotation.y = -ang + Math.PI / 2;
    this.world.add(boat); this.boats.push({ g: boat, ph: i * 1.7, i, home: boat.position.clone(), rot: boat.rotation.y, q: [] });
    const sp = new THREE.Sprite(cached('bm' + p.type, () => new THREE.SpriteMaterial({ map: badgeTex(p.type), depthWrite: false })));
    sp.position.set(p.x + dx / d * .14, .78, p.y + dz / d * .14); sp.scale.set(.66, .66, .66); this.world.add(sp);
  }
  vpos(v) { const V = this.board.vertices[v]; return new THREE.Vector3(V.x, TOP, V.y); }
  colorMats(hex) {
    return cached('pc' + hex, () => {
      const c = new THREE.Color(hex), roofC = c.clone().multiplyScalar(hex.toLowerCase() === '#f1eee6' ? .9 : 1.05);
      return { body: new THREE.MeshStandardMaterial({ color: c, roughness: .5 }), roof: new THREE.MeshStandardMaterial({ color: roofC, roughness: .6, map: G.shingleTex }), road: new THREE.MeshStandardMaterial({ color: c, roughness: .7, map: G.plankTex }) };
    });
  }
  makePiece(kind, color, idSeed) {
    const m = this.colorMats(color), g = new THREE.Group();
    if (kind === 'ship') {
      const inner = new THREE.Group(); g.add(inner); inner.scale.setScalar(1.45);
      const outM = cached('outline', () => new THREE.MeshBasicMaterial({ color: '#17110b', side: THREE.BackSide }));
      const hull = new THREE.Mesh(G.hull, m.body), ho = new THREE.Mesh(G.hull, outM); ho.scale.setScalar(1.08); ho.position.y = -.003;
      const mast = new THREE.Mesh(G.mast, mat('#6b4c2e')), sail = new THREE.Mesh(G.sail, mat('#f6efdc', { ds: true, r: .9 })), flag = new THREE.Mesh(G.flag, cached('flag' + color, () => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })));
      for (const o of [hull, mast, sail, flag]) { o.castShadow = true; } inner.add(hull, ho, mast, sail, flag);
      return g;
    }
    // [geometri, malzeme, kontur?]
    const parts = kind === 'road' ? [[G.road, m.road, 1]]
      : kind === 'settlement' ? [[G.sWall, G.wallMat, 1], [G.sRoof, m.roof, 1], [G.sChim, G.stoneMat, 0], [G.sDoor, G.woodMat, 0], [G.sWin, WINMAT, 0]]
      : [[G.cTowerS, G.stoneMat, 1], [G.cTowerR, m.roof, 1], [G.cPole, G.woodMat, 0], [G.cFlag, m.body, 0], [G.cHallW, G.wallMat, 1], [G.cHallR, m.roof, 1], [G.cWall, G.stoneMat, 0], [G.cWin, WINMAT, 0]];
    const inner = new THREE.Group(); g.add(inner); if (kind !== 'road') inner.scale.setScalar(1.25); g.userData.inner = inner;
    const outM = cached('outline', () => new THREE.MeshBasicMaterial({ color: '#17110b', side: THREE.BackSide }));
    for (const [geo, mt, ol] of parts) {
      const me = new THREE.Mesh(geo, mt); me.castShadow = true; me.receiveShadow = true; inner.add(me);
      if (!ol) continue;
      const o = new THREE.Mesh(geo, outM); o.scale.setScalar(kind === 'road' ? 1.0 : 1.06); if (kind === 'road') o.scale.set(1.04, 1.3, 1.3); o.position.y = kind === 'road' ? 0 : -.004; inner.add(o);
    }
    if (kind !== 'road') g.rotation.y = (mulberry(idSeed * 7 + 3)() - .5) * 1.4;
    return g;
  }
  // İnşaat: iskele kurulur, bina yerden yükselir, toz kalkar
  construct(g) {
    if (this.fresh) return;
    const inner = g.userData.inner, base = inner.scale.x, sc = new THREE.Mesh(G.scaffold, cached('VCm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })));
    sc.position.copy(g.position); sc.rotation.y = g.rotation.y; sc.scale.setScalar(base); sc.castShadow = true; this.pieceG.add(sc);
    inner.scale.y = .02; this.dust(g.position, 6);
    this.anims.push({ t0: performance.now() + 250, dur: 1300, fn: k => { const e = k * k * (3 - 2 * k); inner.scale.y = Math.max(.02, base * e); }, done: () => { inner.scale.y = base; this.dust(g.position, 4); setTimeout(() => this.pieceG.remove(sc), 350); } });
  }
  dust(pos, n) {
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.smokeTex, color: '#cdb68a', transparent: true, depthWrite: false, opacity: .7 })); const a = Math.random() * 6.28;
      sp.position.set(pos.x + Math.cos(a) * .05, pos.y + .03, pos.z + Math.sin(a) * .05); sp.scale.setScalar(.05); this.fxG.add(sp);
      this.anims.push({ t0: performance.now() + i * 40, dur: 900, fn: k => { sp.scale.setScalar(.05 + k * .16); sp.position.x += Math.cos(a) * .002; sp.position.z += Math.sin(a) * .002; sp.position.y += .0015; sp.material.opacity = .7 * (1 - k); }, done: () => { this.fxG.remove(sp); sp.material.dispose(); } });
    }
  }
  // Üretim: arazideki kaynak yük arabasıyla yerleşime taşınır
  haul(items, V) {
    let i = 0; const VC = cached('VCm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
    for (const it of items) {
      const T = this.board.tiles[it.t]; if (!T) continue;
      const vs = T.verts.filter(v => { const b = V.board.vertices[v].building; return b && b.p === it.p; });
      const r = it.k === 'gold' ? 'gold' : it.r;
      if (!vs.length) { this.sprite(T.x, TOP + .3, T.y, r, it.n, i++ * 90); continue; }
      const VV = this.board.vertices[vs[Math.floor(Math.random() * vs.length)]], dx = VV.x - T.x, dz = VV.y - T.y, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      const sx = T.x + ux * .36, sz = T.y + uz * .36, ex = VV.x - ux * .1, ez = VV.y - uz * .1;
      const g = new THREE.Group(), cart = new THREE.Mesh(G.hcart, VC), cargo = new THREE.Mesh(G.cargo[r] || G.cargo.ore, VC), man = new THREE.Mesh(G.wBody[(it.p + it.t) % 4], VC);
      man.position.x = -.1; for (const o of [cart, cargo, man]) { o.castShadow = true; g.add(o); }
      g.scale.setScalar(1.25); g.rotation.y = -Math.atan2(uz, ux); g.position.set(sx, TOP + this.hAt(T, sx, sz), sz); g.visible = false; this.fxG.add(g);
      const delay = i++ * 160, dur = 2300 + Math.random() * 500;
      this.anims.push({ t0: performance.now() + delay, dur, fn: k => { g.visible = true; const e = k < .1 ? k / .1 : 1; const x = sx + (ex - sx) * k, z = sz + (ez - sz) * k; g.position.set(x, TOP + this.hAt(T, x, z) + Math.abs(Math.sin(k * 40)) * .004, z); g.scale.setScalar(1.25 * Math.min(e, k > .9 ? (1 - k) / .1 + .01 : 1)); },
        done: () => { this.fxG.remove(g); this.sprite(VV.x, TOP + .42, VV.y, r, it.n, 0); } });
    }
  }
  sprite(x, y, z, r, n, delay) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(r, n), transparent: true, depthTest: false })); sp.scale.setScalar(.55); sp.renderOrder = 10; sp.position.set(x, y, z); sp.visible = false; this.fxG.add(sp);
    this.anims.push({ t0: performance.now() + delay, dur: 1600, fn: k => { sp.visible = true; sp.position.y = y + k * .7; sp.material.opacity = k < .6 ? 1 : 1 - (k - .6) / .4; }, done: () => { this.fxG.remove(sp); sp.material.dispose(); } });
  }
  hAt(T, x, z) {
    if (!Q.elev || !this.board) return 0;
    if (!T) { let b = 1e9; for (const t of this.board.tiles) { if (t.terrain === 'sea') continue; const d = (t.x - x) ** 2 + (t.y - z) ** 2; if (d < b) { b = d; T = t; } } if (!T) return 0; }
    return tileH(T, x, z);
  }
  banditModel() {
    const g = new THREE.Group(), VC = cached('VCm', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
    const outM = cached('outline', () => new THREE.MeshBasicMaterial({ color: '#17110b', side: THREE.BackSide }));
    const b = new THREE.Mesh(G.bandit, VC), bo = new THREE.Mesh(G.bandit, outM); b.scale.setScalar(1.3); bo.scale.setScalar(1.37); b.castShadow = true; g.add(b, bo);
    const fire = new THREE.Mesh(G.fire, VC); fire.position.set(.15, 0, .08); fire.castShadow = true; g.add(fire);
    const fl = new THREE.Mesh(G.flame, FIREMAT); fl.position.copy(fire.position); g.add(fl); const fl2 = new THREE.Mesh(G.flame, cached('fire2', () => new THREE.MeshBasicMaterial({ color: '#ffe27a' }))); fl2.scale.setScalar(.55); fl2.position.copy(fire.position); g.add(fl2);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.smokeTex, color: '#ff9a3a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })); glow.scale.setScalar(.22); glow.position.set(.15, .07, .08); g.add(glow);
    const tent = new THREE.Mesh(G.tent, VC); tent.position.set(-.1, 0, -.14); tent.rotation.y = .6; tent.castShadow = true; g.add(tent);
    this.flames = [fl, fl2, glow]; this.fireLights = [];
    if (Q.lights) { const l = new THREE.PointLight('#ff9a4a', 1.6, 1.6, 2); l.position.set(.15, .12, .08); l.visible = false; g.add(l); this.fireLights.push(l); }
    return g;
  }
  pop(obj) { if (this.fresh) return; obj.scale.setScalar(.01); const t0 = performance.now(); this.anims.push({ t0, dur: 420, fn: k => { const s = k < .7 ? (k / .7) * 1.18 : 1.18 - (k - .7) / .3 * .18; obj.scale.setScalar(Math.max(.01, s)); } }); }
  pirateModel() {
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.scale.setScalar(2.1);
    const outM = cached('outline', () => new THREE.MeshBasicMaterial({ color: '#17110b', side: THREE.BackSide }));
    const hull = new THREE.Mesh(G.hull, mat('#211d22', { r: .6 })), ho = new THREE.Mesh(G.hull, outM); ho.scale.setScalar(1.08);
    const mast = new THREE.Mesh(G.mast, mat('#3a2a1c')), sail = new THREE.Mesh(G.sail, G.skullMat), flag = new THREE.Mesh(G.flag, mat('#b3221c', { ds: true }));
    for (const o of [hull, mast, sail, flag]) o.castShadow = true; inner.add(hull, ho, mast, sail, flag); g.userData.ph = 3.3; return g;
  }
  update(V, hl) {
    this.lastV = V;
    if (!this.board || !V) return;
    if (V.pirate >= 0) {
      const T = this.board.tiles[V.pirate], pp = new THREE.Vector3(T.x, .03, T.y);
      if (!this.pirate) { this.pirate = this.pirateModel(); this.pirate.position.copy(pp); this.pieceG.add(this.pirate); this.shipPieces.push(this.pirate); this.pirateT = V.pirate; }
      else if (this.pirateT !== V.pirate) { this.pirateT = V.pirate; const from = this.pirate.position.clone(), pg = this.pirate; pg.rotation.y = -Math.atan2(pp.z - from.z, pp.x - from.x); this.anims.push({ t0: performance.now(), dur: 1100, fn: k => { const e = k * k * (3 - 2 * k); pg.position.x = from.x + (pp.x - from.x) * e; pg.position.z = from.z + (pp.z - from.z) * e; } }); }
    }
    const want = new Map();
    for (const e of V.board.edges) if (e.road >= 0) want.set('r' + e.id + ':' + e.road, { kind: 'road', e });
    for (const e of V.board.edges) if (e.ship >= 0) want.set('s' + e.id + ':' + e.ship, { kind: 'ship', e });
    for (const v of V.board.vertices) if (v.building) want.set('b' + v.id + ':' + v.building.type + ':' + v.building.p, { kind: v.building.type, v });
    for (const [k, m] of this.pieces) if (!want.has(k)) { this.pieceG.remove(m); this.pieces.delete(k); }
    for (const [k, w] of want) {
      if (this.pieces.has(k)) continue;
      if (w.kind === 'road') {
        const a = this.vpos(w.e.v1), b = this.vpos(w.e.v2), g = this.makePiece('road', V.players[w.e.road].color, w.e.id);
        g.position.set((a.x + b.x) / 2, TOP + .048, (a.z + b.z) / 2); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        this.pieceG.add(g); this.pieces.set(k, g); this.pop(g); if (!this.fresh) this.dust(g.position, 3);
      } else if (w.kind === 'ship') {
        const a = this.vpos(w.e.v1), b = this.vpos(w.e.v2), g = this.makePiece('ship', V.players[w.e.ship].color, w.e.id);
        let mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; const st = this.board.tiles[w.e.tiles.find(t => this.board.tiles[t].terrain === 'sea')];
        if (st && w.e.tiles.some(t => this.board.tiles[t].terrain !== 'sea')) { const dd = Math.hypot(st.x - mx, st.y - mz); mx += (st.x - mx) / dd * .24; mz += (st.y - mz) / dd * .24; }
        g.position.set(mx, .02, mz); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); g.userData.ph = w.e.id;
        this.pieceG.add(g); this.pieces.set(k, g); this.shipPieces.push(g); this.pop(g);
      } else {
        const g = this.makePiece(w.kind, V.players[w.v.building.p].color, w.v.id); g.position.copy(this.vpos(w.v.id)); this.pieceG.add(g); this.pieces.set(k, g); this.construct(g);
        if (Q.life >= .8) { const [lx, lz] = w.kind === 'city' ? [-.1, 0] : [-.05, .06], ry = g.rotation.y, wx = lx * Math.cos(ry) + lz * Math.sin(ry), wz = -lx * Math.sin(ry) + lz * Math.cos(ry); this.smokes.push({ x: g.position.x + wx * 1.25, y: TOP + (w.kind === 'city' ? .62 : .36), z: g.position.z + wz * 1.25, sp: [], ph: Math.random() * 5, small: true, owner: g }); }
      }
    }
    const rt = this.board.tiles[V.robber], rp = new THREE.Vector3(rt.x + (rt.number ? .45 : 0), TOP, rt.y + (rt.number ? .14 : 0)); if (rt.terrain !== 'sea') rp.y += this.hAt(rt, rp.x, rp.z);
    if (!this.robber) { this.robber = this.banditModel(); this.robber.position.copy(rp); this.pieceG.add(this.robber); this.robberT = V.robber; this.dayApplied = -1; }
    else if (this.robberT !== V.robber) {
      this.robberT = V.robber; const from = this.robber.position.clone(), rob = this.robber;
      this.anims.push({ t0: performance.now(), dur: 700, fn: k => { rob.position.lerpVectors(from, rp, k); rob.position.y += Math.sin(k * Math.PI) * .8; } });
    }
    const sum = V.rolled && V.dice ? V.dice[0] + V.dice[1] : 0;
    for (const [id, gl] of this.glows) gl.visible = sum !== 7 && this.board.tiles[id].number === sum && id !== V.robber;
    this.setHighlights(hl || {});
    this.fresh = false;
  }
  setHighlights(hl) {
    for (const o of [...this.hlG.children]) this.hlG.remove(o);
    this.hits = []; this.hover = null; this.renderer.domElement.style.cursor = '';
    const mk = (k) => cached('hl' + k, () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: k === 't' ? .22 : .85, depthWrite: false }));
    const hitM = cached('hitM', () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const addHit = (geo, pos, rotY, kind, id, vis) => { const h = new THREE.Mesh(geo, hitM); h.position.copy(pos); h.rotation.y = rotY || 0; h.userData = { kind, id, vis, baseMat: vis && vis.material }; this.hlG.add(h); this.hits.push(h); };
    for (const v of hl.verts || []) { const p = this.vpos(v); const m = new THREE.Mesh(G.mkV, mk('v')); m.position.copy(p).setY(TOP + .04); this.hlG.add(m); addHit(G.hitV, p, 0, 'v', v, m); }
    for (const v of hl.cities || []) { const p = this.vpos(v); const m = new THREE.Mesh(G.mkC, mk('v')); m.position.copy(p).setY(TOP + .07); this.hlG.add(m); addHit(G.hitC, p.clone().setY(TOP + .12), 0, 'c', v, m); }
    const shipM = cached('hls', () => new THREE.MeshBasicMaterial({ color: '#5fe0ff', transparent: true, opacity: .85, depthWrite: false }));
    for (const e of hl.ships || []) { const E = this.board.edges[e], a = this.vpos(E.v1), b = this.vpos(E.v2), r = -Math.atan2(b.z - a.z, b.x - a.x), c = a.clone().add(b).multiplyScalar(.5); const m = new THREE.Mesh(G.mkE, shipM); m.scale.set(1.05, 2, 1.8); m.position.copy(c).setY(.1); m.rotation.y = r; this.hlG.add(m); addHit(G.hitE, c.clone().setY(.1), r, 's', e, m); }
    for (const e of hl.edges || []) { const E = this.board.edges[e], a = this.vpos(E.v1), b = this.vpos(E.v2), r = -Math.atan2(b.z - a.z, b.x - a.x), c = a.clone().add(b).multiplyScalar(.5); const m = new THREE.Mesh(G.mkE, mk('e')); m.position.copy(c).setY(TOP + .04); m.rotation.y = r; this.hlG.add(m); addHit(G.hitE, c.clone().setY(TOP + .06), r, 'e', e, m); }
    const movM = cached('hlm', () => new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .9, depthWrite: false }));
    for (const e of hl.moveFrom || []) { const E = this.board.edges[e], a = this.vpos(E.v1), b = this.vpos(E.v2), r = -Math.atan2(b.z - a.z, b.x - a.x), c = a.clone().add(b).multiplyScalar(.5); const m = new THREE.Mesh(G.mkE, movM); m.scale.set(1.1, 3, 2.4); m.position.copy(c).setY(.14); m.rotation.y = r; this.hlG.add(m); addHit(G.hitE, c.clone().setY(.12), r, 'm', e, m); }
    for (const t of hl.tiles || []) { const T = this.board.tiles[t]; const m = new THREE.Mesh(G.mkT, T.terrain === 'sea' ? cached('hlsea', () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .25, depthWrite: false })) : mk('t')); m.position.set(T.x, T.terrain === 'sea' ? .07 : TOP + .05, T.y); this.hlG.add(m); m.userData = { kind: 't', id: t, vis: m, baseMat: m.material }; this.hits.push(m); }
  }
  // İşçinin gece gideceği ev: en yakın köy/şehir; yoksa arazinin en yakın köşesi
  homeFor(w) {
    let best = null, bd = 2.4;
    const B = this.lastV && this.lastV.board;
    if (B) for (const v of B.vertices) { if (!v.building) continue; const d = Math.hypot(v.x - w.x, v.y - w.z); if (d < bd) { bd = d; best = v; } }
    if (!best && w.tile) for (const vi of w.tile.verts) { const v = this.board.vertices[vi], d = Math.hypot(v.x - w.x, v.y - w.z); if (!best || d < bd) { bd = d; best = v; } }
    if (!best) return { x: w.x, z: w.z };
    const d = Math.max(.001, Math.hypot(w.x - best.x, w.z - best.y));
    return { x: best.x + (w.x - best.x) / d * .07, z: best.y + (w.z - best.y) / d * .07 };
  }
  animateLife(t, dt) {
    const M = this._m || (this._m = { m: new THREE.Matrix4(), a: new THREE.Matrix4(), r: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3(), sh: new THREE.Matrix4().makeTranslation(0, .092, .023) });
    const compose = (x, y, z, ry, sc) => { M.p.set(x, y, z); M.q.setFromEuler(M.e.set(0, ry, 0)); M.s.set(sc, sc, sc); return M.m.compose(M.p, M.q, M.s); };
    // koyunlar: otla, dolaş
    const touched = new Set();
    for (const h of this.sheep) {
      let bob = 0;
      if (h.mode === 'walk') {
        const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz);
        if (d < .008) { h.mode = 'idle'; h.timer = t + (h.graze ? 6 : 2.5) + Math.random() * 7; }
        else {
          const st = Math.min(d, dt * (h.graze ? .025 : .055)); h.x += dx / d * st; h.z += dz / d * st;
          let da = -Math.atan2(dz, dx) - h.ry; da = Math.atan2(Math.sin(da), Math.cos(da)); h.ry += da * Math.min(1, dt * 4); bob = Math.abs(Math.sin(t * 11 + h.i)) * .006;
        }
      } else if (t > h.timer) {
        for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28, r = .38 + Math.random() * .34, x = h.cx + Math.cos(a) * r, z = h.cz + Math.sin(a) * r; if (Math.hypot(x - h.x, z - h.z) < (h.graze ? .12 : .3)) { h.tx = x; h.tz = z; h.mode = 'walk'; break; } }
        if (h.mode !== 'walk') h.timer = t + 2;
      }
      h.m.setMatrixAt(h.i, compose(h.x, TOP + bob + this.hAt(h.tile, h.x, h.z), h.z, h.ry, h.s)); touched.add(h.m);
    }
    // insanlar: balta, kazma, çekiç, tırpan, yürüyüş
    for (const w of this.workers) {
      if (!w.bm) continue;
      let x = w.x, z = w.z, ry = w.ry, y = TOP, rz = .2, yaw = 0;
      if (w.anim === 'walk') {
        const u = Math.sin(t * w.sp + w.ph), k = (u + 1) / 2, dir = Math.cos(t * w.sp + w.ph);
        x = w.a.x + (w.b.x - w.a.x) * k; z = w.a.z + (w.b.z - w.a.z) * k;
        ry = dir >= 0 ? -Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) : -Math.atan2(w.a.z - w.b.z, w.a.x - w.b.x);
        if (Math.abs(dir) > .15) y += Math.abs(Math.sin(t * 9 + w.ph)) * .007; rz = .25;
      } else {
        const c = (t * w.sp + w.ph) % 1;
        if (w.anim === 'chop' || w.anim === 'mine') rz = c < .62 ? .45 + 2.4 * (c / .62) ** 1.5 : c < .72 ? 2.85 - 2.55 * ((c - .62) / .1) : .3;
        else if (w.anim === 'hammer') rz = c < .6 ? .5 + 1.3 * (c / .6) : c < .7 ? 1.8 - 1.4 * ((c - .6) / .1) : .4;
        else if (w.anim === 'scythe') { rz = 1.05; yaw = Math.sin(c * 6.283) * .95; }
      }
      // Gece: işçiler en yakın eve yürüyüp içeri girer, sabah işlerine döner
      const want = this.night > .35 + ((w.ph * 7.3) % 1) * .15 ? 1 : 0; let sc = w.s;
      if (want || w.out) {
        if (!w.home) w.home = this.homeFor(w);
        const hx = w.home.x, hz = w.home.z, L = Math.max(.3, Math.hypot(hx - x, hz - z));
        w.out = Math.max(0, Math.min(1, (w.out || 0) + (want ? 1 : -1) * dt * .1 / L));
        if (w.out > 0 && w.out < 1) {
          const e = w.out, fx = x, fz = z; x = fx + (hx - fx) * e; z = fz + (hz - fz) * e;
          ry = want ? -Math.atan2(hz - fz, hx - fx) : -Math.atan2(fz - hz, fx - hx); y = TOP + Math.abs(Math.sin(t * 9 + w.ph)) * .007; rz = .25; yaw = 0;
          if (e > .92) sc *= Math.max(.01, (1 - e) / .08);   // kapıdan içeri
        } else if (w.out >= 1) sc = 0.0001;
        if (!w.out && !want) w.home = null;
      }
      const base = compose(x, y + this.hAt(w.tile, x, z), z, ry, sc); w.bm.setMatrixAt(w.bi, base);
      if (w.am) { if (!M.rz) M.rz = new THREE.Matrix4(); M.a.copy(base).multiply(M.sh).multiply(M.r.makeRotationY(yaw)).multiply(M.rz.makeRotationZ(rz)); w.am.setMatrixAt(w.ai, M.a); }
    }
    for (const m of this.wMeshes) m.instanceMatrix.needsUpdate = true; for (const m of touched) m.instanceMatrix.needsUpdate = true;
    // maden vagonu
    for (const c of this.carts) { if (!c.g) continue; c.tt = (c.tt || 0) + dt * Math.max(0, 1 - this.night * 1.6); const u = (Math.sin(c.tt * .45 + c.ph) + 1) / 2; const cx = c.a.x + (c.b.x - c.a.x) * u, cz = c.a.z + (c.b.z - c.a.z) * u; c.g.position.set(cx, TOP + .004 + this.hAt(c.tile, cx, cz), cz); c.g.rotation.y = c.ry; }
    // fırın dumanı
    this.smokes = this.smokes.filter(sm => { if (sm.owner && !sm.owner.parent) { sm.sp.forEach(x => this.world.remove(x)); return false; } if (!sm.sp.length) { for (let i = 0; i < (sm.small ? 3 : 6); i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.smokeTex, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(.05); this.world.add(sp); sm.sp.push(sp); } } return true; });
    if (this.flames) { const f = 1 + Math.sin(t * 13) * .12 + Math.sin(t * 23.7) * .08; this.flames[0].scale.set(1, f, 1); this.flames[1].scale.set(.55, .55 * (2 - f), .55); this.flames[2].material.opacity = .4 + .15 * f + this.night * .3; if (this.fireLights) this.fireLights.forEach(l => { l.intensity = (1.4 + .4 * Math.sin(t * 17)) * (.3 + this.night); }); }
    for (const sm of this.smokes) sm.sp.forEach((sp, i) => { const k = ((t * .22 + sm.ph + i / sm.sp.length) % 1); sp.position.set(sm.x + k * .12 + Math.sin(t + i) * .01, sm.y + k * .55, sm.z + k * .05); const sc = sm.small ? .55 : 1; sp.scale.setScalar((.04 + k * .16) * sc); sp.material.opacity = (k < .15 ? k / .15 : 1 - (k - .15) / .85) * (sm.small ? .4 : .55); });
    this.animateWild(t, dt);
    // gemiler
    this.shipPieces = this.shipPieces.filter(g => g.parent); for (const g of this.shipPieces) { g.position.y = (g === this.pirate ? .03 : .02) + Math.sin(t * 1.5 + g.userData.ph) * .015; g.rotation.x = Math.sin(t * 1.2 + g.userData.ph) * .04; }
  }
  // Kameranın baktığı yere göre ortam sesi ağırlıkları
  focusMix() {
    if (!this.board) return null;
    const tg = this.controls.target, D = this.camera.position.distanceTo(tg), R = this.R || 4;
    const zoom = Math.max(0, Math.min(1, (R * 1.9 - D) / (R * 1.9 - 1.8)));
    // ekranın tam ortasındaki arazi baskın; komşulara doğru hızla söner
    const w = { forest: 0, hills: 0, pasture: 0, fields: 0, mountains: 0, desert: 0, gold: 0 }; let landMax = 0;
    for (const t of this.board.tiles) { if (t.terrain === 'sea') continue; const d = Math.hypot(t.x - tg.x, t.y - tg.z), f = Math.exp(-Math.pow(d / .8, 4)); if (f > w[t.terrain]) w[t.terrain] = f; if (f > landMax) landMax = f; }
    w.sea = 1 - landMax;
    return { zoom, w };
  }
  play(items) {
    let i = 0;
    for (let it of items || []) {
      if (it.k !== 'prod' && it.k !== 'gold') continue; if (it.k === 'gold') it = Object.assign({}, it, { r: 'gold' });
      const T = this.board.tiles[it.t]; if (!T) continue;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(it.r, it.n), transparent: true, depthTest: false }));
      sp.scale.setScalar(.55); sp.renderOrder = 10; const ox = (Math.random() - .5) * .5, oz = (Math.random() - .5) * .3;
      sp.position.set(T.x + ox, TOP + .3, T.y + oz); sp.visible = false; this.fxG.add(sp);
      const delay = i++ * 90;
      this.anims.push({ t0: performance.now() + delay, dur: 1800, fn: k => { sp.visible = true; sp.position.y = TOP + .3 + k * .9; sp.material.opacity = k < .6 ? 1 : 1 - (k - .6) / .4; }, done: () => { this.fxG.remove(sp); sp.material.dispose(); } });
    }
  }
  tick() {
    const t = this.clock.getElapsedTime(), now = performance.now(); this.frame++;
    // done() içinde eklenen yeni animasyonlar kaybolmasın
    const cur = this.anims; this.anims = [];
    const keep = cur.filter(a => { if (now < a.t0) return true; const k = Math.min(1, (now - a.t0) / a.dur); a.fn(k); if (k >= 1) { if (a.done) a.done(); return false; } return true; });
    this.anims = keep.concat(this.anims);
    for (const b of this.boats) { b.g.position.y = .02 + Math.sin(t * 1.6 + b.ph) * .018; b.g.rotation.z = Math.sin(t * 1.3 + b.ph) * .05; }
    const dt = Math.min(.1, t - (this.lastT || t));
    UT.value = t; this.animateLife(t, dt); this.lastT = t;
    this.day += (this.dayTarget - this.day) * Math.min(1, dt * .9); if (Math.abs(this.day - this.dayApplied) > .0005) { this.applyDay(this.day); this.dayApplied = this.day; }
    if (this.seaMat && this.seaMat.normalMap) { this.seaMat.normalMap.offset.set(t * .011, t * .007); this.seaMat.normalMap.repeat.set(26, 26); }
    for (const c of this.shadowClouds) { c.position.x += dt * c.userData.sp; const L = (this.R || 5) + 3; if (c.position.x > L) { c.position.x = -L; c.position.z = (Math.random() - .5) * (this.R || 5) * 2; } }
    this.cloudG.children.forEach(c => { if (!this.shadowClouds.includes(c)) c.rotation.y += dt * .01; });
    if (this.post && this.post.ht) { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, D = this.camera.position.distanceTo(this.controls.target), z = Math.max(0, Math.min(1, ((this.R || 5) * 2.4 - D) / ((this.R || 5) * 2.4 - 1.6))), k = 1.1 + z * 3.2; this.post.ht.uniforms.h.value = k / w; this.post.vt.uniforms.v.value = k / h; this.post.ht.uniforms.r.value = this.post.vt.uniforms.r.value = .5; }
    const pulse = .55 + Math.sin(t * 5) * .3;
    for (const k of ['v', 'e', 's']) { const m = _C['hl' + k]; if (m) m.opacity = .55 + pulse * .4; }
    if (_C.hlt) _C.hlt.opacity = .12 + pulse * .15;
    for (const gl of this.glows.values()) if (gl.visible) gl.scale.setScalar(1 + Math.sin(t * 4) * .06);
    const tg = this.controls.target, lim = (this.R || 4) * .8, d = Math.hypot(tg.x, tg.z); if (d > lim) { tg.x *= lim / d; tg.z *= lim / d; } tg.y = 0;
    this.controls.update();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}

// ---------- 3D zar atışı (ekranın üstünde ayrı, şeffaf katman) ----------
class Dice3D {
  // Kalıcı zar tepsisi: verilen kutunun içinde durur, son atılan zarlar tepside kalır
  constructor(box) {
    const cv = this.cv = document.createElement('canvas'); cv.id = 'dice3d'; this.box = box;
    Object.assign(cv.style, { display: 'block', width: '100%', height: '100%', borderRadius: 'inherit' });
    box.appendChild(cv);
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 100); this.cam.position.set(0, 10.2, 7.2); this.cam.lookAt(0, 0, 1.72);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x887766, 1.5));
    const dl = new THREE.DirectionalLight(0xfff3e0, 2.4); dl.position.set(-3, 9, 4); dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024);
    Object.assign(dl.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sc.add(dl);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: .35 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, v = new THREE.Vector3(), cl = new THREE.Vector3(), rr = .14, lim = .5 - rr;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cl.set(Math.max(-lim, Math.min(lim, v.x)), Math.max(-lim, Math.min(lim, v.y)), Math.max(-lim, Math.min(lim, v.z))); const dlt = v.clone().sub(cl); if (dlt.lengthSq() > 0) v.copy(cl.add(dlt.normalize().multiplyScalar(rr))); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    const face = (n, red) => canvasTex(128, (c, s) => {
      c.fillStyle = red ? '#d8473c' : '#fbf8ef'; c.fillRect(0, 0, s, s); c.fillStyle = red ? '#ffffff' : '#231c16';
      const P = { 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]], 6: [[.27, .23], [.73, .23], [.27, .5], [.73, .5], [.27, .77], [.73, .77]] }[n];
      for (const [x, y] of P) { c.beginPath(); c.arc(x * s, y * s, s * .085, 0, 7); c.fill(); }
    });
    this.FACES = [3, 4, 1, 6, 2, 5]; // +x,-x,+y,-y,+z,-z
    this.NORM = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
    this.dice = [false, true].map(red => { const m = new THREE.Mesh(g, this.FACES.map(n => new THREE.MeshStandardMaterial({ map: face(n, red), roughness: .35 }))); m.castShadow = true; m.scale.setScalar(.72); sc.add(m); return m; });
    // Keçe kaplı ahşap zar tepsisi
    const wood = canvasTex(256, (c, s) => { c.fillStyle = '#7a4a26'; c.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 20},8,${.15 + Math.random() * .25})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); const y = Math.random() * s; c.moveTo(0, y); c.bezierCurveTo(s * .3, y + Math.random() * 8 - 4, s * .7, y + Math.random() * 8 - 4, s, y + Math.random() * 6 - 3); c.stroke(); } });
    const felt = canvasTex(256, (c, s) => { c.fillStyle = '#23573a'; c.fillRect(0, 0, s, s); const d = c.getImageData(0, 0, s, s); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * 22; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } c.putImageData(d, 0, 0); });
    felt.wrapS = felt.wrapT = THREE.RepeatWrapping; felt.repeat.set(3, 2);
    const tray = this.tray = new THREE.Group(), wm = new THREE.MeshStandardMaterial({ map: wood, roughness: .55 }), fm = new THREE.MeshStandardMaterial({ map: felt, roughness: 1 });
    const TW = 6.2, TD = 3.5, WH = .42, WT = .24;
    const fl = new THREE.Mesh(new THREE.BoxGeometry(TW, .12, TD), fm); fl.position.y = -.06; fl.receiveShadow = true; tray.add(fl);
    for (const [w, d, x, z] of [[TW + WT * 2, WT, 0, -TD / 2 - WT / 2], [TW + WT * 2, WT, 0, TD / 2 + WT / 2], [WT, TD, -TW / 2 - WT / 2, 0], [WT, TD, TW / 2 + WT / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, WH, d), wm); m.position.set(x, WH / 2 - .1, z); m.castShadow = m.receiveShadow = true; tray.add(m); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(TW + WT * 2 + .1, .1, TD + WT * 2 + .1), wm); base.position.y = -.15; tray.add(base);
    tray.position.set(0, 0, 1.95); sc.add(tray);
    // Deri zar kupası
    const prof = [[0, 0], [.46, 0], [.5, .04], [.56, 1.02], [.6, 1.06], [.58, 1.12], [.5, 1.1], [.46, .12], [0, .12]].map(([x, y]) => new THREE.Vector2(x, y));
    const cupM = this.cupM = new THREE.MeshStandardMaterial({ color: '#6a3a22', roughness: .7, transparent: true }), bandM = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: .35, metalness: .7, transparent: true });
    const cup = this.cup = new THREE.Group(), body = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), cupM); body.castShadow = true; cup.add(body);
    for (const y of [.18, .92]) { const b = new THREE.Mesh(new THREE.TorusGeometry(.53 + y * .05, .025, 8, 32), bandM); b.rotation.x = Math.PI / 2; b.position.y = y; cup.add(b); }
    cup.scale.setScalar(.95); sc.add(cup); this.bandM = bandM;
    try { this.r.compile(sc, this.cam); } catch (e) { }   // ilk atışta takılma olmasın diye gölgelendiriciler önceden derlenir
    this.CB = new THREE.Vector3(2.15, 0, 1.95); cup.position.copy(this.CB);
    for (const d of this.dice) d.visible = false;
    this.token = 0; this.rolling = false; this.shown = null;
    new ResizeObserver(() => this.fit()).observe(box); this.fit();
  }
  fit() {
    const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1.4 ? 29 : 25.5; this.cam.updateProjectionMatrix();
    if (!this.rolling) this.render();
  }
  render() { if (this.box.clientWidth) this.r.render(this.sc, this.cam); }
  // Zarları atmadan tepsiye koy (oyuna sonradan katılınca, kayıttan dönünce)
  rest(vals) {
    if (this.rolling) return; const key = vals ? vals.join() : ''; if (this.shown === key) return; this.shown = key;
    const up = new THREE.Vector3(0, 1, 0);
    this.dice.forEach((m, i) => {
      m.visible = !!vals; if (!vals) return;
      m.position.set(i ? .35 : -1.05, .36, i ? 2.35 : 1.55);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(...this.NORM[vals[i]]), up).premultiply(new THREE.Quaternion().setFromAxisAngle(up, i ? -.35 : .4));
    });
    this.cup.visible = true; this.cup.position.copy(this.CB); this.cup.rotation.set(0, 0, 0); this.cupM.opacity = this.bandM.opacity = 1;
    this.render();
  }
  // ---- Zar fiziği: iki küp, yerçekimi, köşe temasları (keçe + duvarlar), sürtünme, zar–zar çarpışması ----
  // Önce tüm atış hızlıca hesaplanır (kareler kaydedilir), sonra oynatılır. Gelmesi gereken sayı için
  // zarın yüzleri gövdeye göre yeniden döndürülür: küp simetrik olduğu için hareket hiç değişmez.
  simulate(quick) {
    const H = .36, IM = 1, II = 1 / (1 * (.72 * .72) / 6), g = 24, DT = 1 / 240;
    const planes = [[0, 1, 0, 0, .5, .32], [1, 0, 0, -3.1, .6, .25], [-1, 0, 0, -3.1, .6, .25], [0, 0, 1, .2, .6, .25], [0, 0, -1, -3.7, .6, .25]]; // n, d (n·p ≥ d), e, mu
    const C = []; for (const x of [-H, H]) for (const y of [-H, H]) for (const z of [-H, H]) C.push(new THREE.Vector3(x, y, z));
    const V3 = () => new THREE.Vector3(), r = V3(), pw = V3(), vp = V3(), n = V3(), tmp = V3(), t = V3(), rxn = V3();
    const mouth = new THREE.Vector3(1.25, 1.05, 1.95);
    const B = [0, 1].map(i => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
      return { p: mouth.clone().add(new THREE.Vector3(i * .12, i * .25, (i - .5) * .7)), v: new THREE.Vector3(-(3.6 + Math.random() * 3.2), 1.2 + Math.random() * 1.2, (Math.random() - .5) * 3 + (i - .5) * 1),
        q, w: new THREE.Vector3((Math.random() - .5) * 22, (Math.random() - .5) * 14, (Math.random() - .5) * 22), rest: 0 };
    });
    const frames = [], hits = []; let time = 0, still = 0, lastHit = [-1, -1];
    const applyImp = (b, rr, J) => { b.v.addScaledVector(J, IM); b.w.add(tmp.crossVectors(rr, J).multiplyScalar(II)); };
    for (let step = 0; step < 240 * 7; step++) {
      for (const [bi, b] of B.entries()) {
        b.v.y -= g * DT; b.p.addScaledVector(b.v, DT);
        const wl = b.w.length(); if (wl > 1e-6) b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(tmp.copy(b.w).divideScalar(wl), wl * DT)).normalize();
        let touching = false;
        for (const [nx, ny, nz, d, e, mu] of planes) {
          n.set(nx, ny, nz); let maxPen = 0;
          for (const c of C) {
            r.copy(c).applyQuaternion(b.q); pw.copy(b.p).add(r); const pen = d - n.dot(pw); if (pen <= 0) continue;
            touching = touching || ny === 1; maxPen = Math.max(maxPen, pen);
            vp.copy(b.w).cross(r).add(b.v); const vn = vp.dot(n); if (vn >= 0) continue;
            rxn.crossVectors(r, n); const k = IM + II * rxn.lengthSq(), ee = -vn > .6 ? e : 0, j = -(1 + ee) * vn / k;
            applyImp(b, r, tmp.copy(n).multiplyScalar(j));
            if (-vn > 1.2 && time - lastHit[bi] > .06) { hits.push({ t: time, v: Math.min(1, -vn / 7), wall: ny !== 1 }); lastHit[bi] = time; }
            vp.copy(b.w).cross(r).add(b.v); t.copy(vp).addScaledVector(n, -vp.dot(n)); const vt = t.length();
            if (vt > 1e-5) { t.divideScalar(vt); rxn.crossVectors(r, t); const jt = Math.min(vt / (IM + II * rxn.lengthSq()), mu * j); applyImp(b, r, t.multiplyScalar(-jt)); }
          }
          if (maxPen > 0) b.p.addScaledVector(n, maxPen * .85);
        }
        // keçe üstünde yuvarlanma direnci ve hava sönümü
        b.v.multiplyScalar(touching ? .998 : .9997); b.w.multiplyScalar(touching ? .9955 : .9997);
      }
      // zar–zar: küre yaklaşımı
      const [a, c] = B; tmp.subVectors(c.p, a.p); const dist = tmp.length(), R2 = .78;
      if (dist < R2 && dist > 1e-4) {
        n.copy(tmp).divideScalar(dist); const rel = vp.subVectors(c.v, a.v).dot(n);
        if (rel < 0) { const j = -(1.4) * rel / 2; a.v.addScaledVector(n, -j); c.v.addScaledVector(n, j); a.w.multiplyScalar(.9).add(tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(-rel * 2)); if (-rel > 1) hits.push({ t: time, v: Math.min(1, -rel / 6), wall: false }); }
        const push = (R2 - dist) / 2; a.p.addScaledVector(n, -push); c.p.addScaledVector(n, push);
      }
      time += DT;
      if (step % 4 === 0) frames.push(B.map(b => [b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w]));
      const calm = B.every(b => b.v.length() < .13 && b.w.length() < .25 && b.p.y < H + .02);
      still = calm ? still + DT : 0; if (still > .25 && time > .8) break;
    }
    return { frames, hits, fps: 60, B };
  }
  // Kupada sallanır, keçeye dökülür; zarlar gerçekten seker, duvara çarpar, yuvarlanıp durur. Sonuç ancak zarlar durunca görünür.
  roll(vals, quick, onLand) {
    this.fit(); this.rolling = true; this.shown = vals.join();
    const sc = quick ? .55 : 1, T_SHAKE = 1250 * sc, T_TIP = 1650 * sc, T_REL = 1480 * sc, ang = 1.95;
    const sim = this.simulate(quick), SP = quick ? 1.2 : .85, simMs = sim.frames.length / sim.fps * 1000 / SP, dur = T_REL + simMs;
    const up = new THREE.Vector3(0, 1, 0), tk = ++this.token, t0 = performance.now(), cup = this.cup, CB = this.CB;
    // son duruşta üstte kalan yüz → istenen sayıya eşle
    const last = sim.frames[sim.frames.length - 1], qf = new THREE.Quaternion(), corr = this.dice.map((m, i) => {
      qf.set(...last[i].slice(3)); let best = 1, bd = -9;
      for (const v of [1, 2, 3, 4, 5, 6]) { const d = new THREE.Vector3(...this.NORM[v]).applyQuaternion(qf).y; if (d > bd) { bd = d; best = v; } }
      return { c: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...this.NORM[vals[i]]), new THREE.Vector3(...this.NORM[best])), flat: bd };
    });
    this.dice.forEach(m => { m.visible = false; });
    cup.visible = true; cup.position.copy(CB); cup.rotation.set(0, 0, 0); this.cupM.opacity = this.bandM.opacity = 1;
    let landed = false, hi = 0; const q = new THREE.Quaternion();
    const frame = () => {
      if (tk !== this.token) return;
      const el = performance.now() - t0;
      if (el < T_SHAKE) { const a = Math.min(1, el / 200); cup.position.set(CB.x + Math.sin(el * .045) * .12 * a, Math.abs(Math.sin(el * .03)) * .18 * a + .02, CB.z + Math.cos(el * .037) * .08 * a); cup.rotation.set(Math.sin(el * .05) * .12 * a, 0, Math.sin(el * .041) * .16 * a); }
      else if (el < T_TIP) { const k = (el - T_SHAKE) / (T_TIP - T_SHAKE), e = k * k * (3 - 2 * k); cup.position.set(CB.x, .02 + e * .55, CB.z); cup.rotation.set(0, 0, e * ang); }
      else if (el < dur) { const k = Math.min(1, (el - T_TIP) / (700 * sc)); cup.position.set(CB.x + k * 1.2, .57 + k * 1.6, CB.z - k * .4); cup.rotation.set(0, 0, ang - k * .8); this.cupM.opacity = this.bandM.opacity = 1 - k; cup.visible = k < 1; }
      if (el >= T_REL) {
        const st = Math.min((el - T_REL) / 1000 * SP, (sim.frames.length - 1) / sim.fps), fi = st * sim.fps, f0 = Math.floor(fi), f1 = Math.min(f0 + 1, sim.frames.length - 1), u = fi - f0;
        this.dice.forEach((m, i) => {
          const A = sim.frames[f0][i], Bf = sim.frames[f1][i]; m.visible = true;
          m.position.set(A[0] + (Bf[0] - A[0]) * u, A[1] + (Bf[1] - A[1]) * u, A[2] + (Bf[2] - A[2]) * u);
          q.set(A[3], A[4], A[5], A[6]).slerp(qf.set(Bf[3], Bf[4], Bf[5], Bf[6]), u); m.quaternion.copy(q).multiply(corr[i].c);
        });
        while (hi < sim.hits.length && sim.hits[hi].t <= st) { if (this.onHit) this.onHit(sim.hits[hi].v, sim.hits[hi].wall); hi++; }
      }
      if (el > dur) { const k = Math.min(1, (el - dur) / 450); cup.visible = true; cup.position.copy(CB); cup.rotation.set(0, 0, 0); this.cupM.opacity = this.bandM.opacity = k; }
      this.render();
      if (el < dur + 450) requestAnimationFrame(frame); else this.rolling = false;
      if (el >= dur && !landed) { landed = true; if (onLand) onLand(); }
    };
    requestAnimationFrame(frame);
    return dur;
  }
}

// Kaynak kartları için küçük 3D ikonlar (bir kez çizilip resme çevrilir)
function makeResourceIcons() {
  try {
    geos();
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(192, 192); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x705a40, 1.4));
    const dl = new THREE.DirectionalLight(0xfff2dd, 2.6); dl.position.set(1, 2, 1.5); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(32, 1, .1, 10); cam.position.set(.75, .7, 1.05); cam.lookAt(0, .1, 0);
    const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8 }, o || {}));
    const mk = {
      wood() { const g = new THREE.Group(), geo = new THREE.CylinderGeometry(.075, .075, .5, 16), bark = M('#6b4526'), end = M('#d8b07a'); [[-.08, .075], [.08, .075], [0, .205]].forEach(([x, y]) => { const m = new THREE.Mesh(geo, [bark, end, end]); m.rotation.z = Math.PI / 2; m.rotation.y = .5; m.position.set(x * .9, y, x * .5); g.add(m); }); return g; },
      brick() { const g = new THREE.Group(), geo = new THREE.BoxGeometry(.2, .08, .1), cs = ['#a3412a', '#b44c31', '#963a25']; let i = 0; for (let ly = 0; ly < 3; ly++) for (let k = 0; k < 3 - ly; k++) for (let rw = 0; rw < 2; rw++) { const m = new THREE.Mesh(geo, M(cs[i++ % 3])); m.position.set((k - (2 - ly) / 2) * .21, .04 + ly * .085, (rw - .5) * .11); g.add(m); } g.rotation.y = .5; return g; },
      wool() { const m = new THREE.Mesh(G.sheep[0], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.scale.setScalar(2.9); m.position.y = -.04; m.rotation.y = -.75; return m; },
      grain() { const g = new THREE.Group(), st = new THREE.CylinderGeometry(.012, .012, .42, 6), ear = new THREE.SphereGeometry(.03, 10, 8); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, rr = i ? .05 : 0, tilt = rr ? .18 : 0; const s = new THREE.Mesh(st, M('#c99a2e')); s.position.set(Math.cos(a) * rr, .21, Math.sin(a) * rr); s.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); g.add(s); const e = new THREE.Mesh(ear, M('#e6bd4c')); e.scale.set(1, 2.4, 1); e.position.set(Math.cos(a) * (rr + .04 * (rr ? 1 : 0)), .44, Math.sin(a) * (rr + .04 * (rr ? 1 : 0))); g.add(e); } const tie = new THREE.Mesh(new THREE.TorusGeometry(.06, .012, 8, 20), M('#8a4b22')); tie.rotation.x = Math.PI / 2; tie.position.y = .2; g.add(tie); return g; },
      ore() { const g = new THREE.Group(); [[0, .1, 0, 1.2, '#5b6474'], [.16, .07, .06, .8, '#6d7586'], [-.14, .07, .07, .85, '#4b5462'], [.02, .06, .17, .7, '#7a8394'], [.05, .21, -.02, .6, '#c9a94a']].forEach(([x, y, z, s, c], i) => { const m = new THREE.Mesh(lumpy(1, .22, 3, i + 1), M(c, { flatShading: true, metalness: c === '#c9a94a' ? .7 : .35, roughness: .45 })); m.position.set(x, y, z); m.scale.setScalar(s * .11); g.add(m); }); return g; }
    };
    const out = {};
    for (const k of Object.keys(mk)) { const o = mk[k](); sc.add(o); r.render(sc, cam); out[k] = r.domElement.toDataURL('image/png'); sc.remove(o); }
    r.dispose(); try { r.forceContextLoss(); } catch (e) { }
    return out;
  } catch (e) { console.warn(e); return null; }
}
