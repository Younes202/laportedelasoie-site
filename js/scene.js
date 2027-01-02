import * as THREE from 'three';
import { HUBS, PORTS, route } from './network.js';

const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* Camera path. u is the stage: 0 gate, 1 factory quay, 2 inspection, 3 loading, 4 at sea, 5 Casablanca. */
const KEYS = [
  [0, V(0, 5.2, 97), V(0, 7.4, 60)],
  [0.45, V(0, 5, 75), V(0, 6, 50)],
  [0.72, V(0, 5, 58), V(0, 5.5, 0)],
  [1, V(-6, 7, 42), V(0, 6, 0)],
  [2, V(-29, 9, 18), V(-8, 5.5, 0)],
  [3, V(16, 22, 38), V(-2, 5, 0)],
  [3.6, V(-34, 7, 50), V(0, 13, 0)],
  [4.3, V(-18, 5, 54), V(0, 14, 0)],
  [5, V(52, 17, 14), V(-60, 10, -2)]
];

/* Smooth curve through [u, value] points, without overshoot */
function track(points, u) {
  const n = points.length;
  if (u <= points[0][0]) return points[0][1];
  if (u >= points[n - 1][0]) return points[n - 1][1];
  let i = 0;
  while (u > points[i + 1][0]) i++;
  const slope = (k) => (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0]);
  const tangent = (k) => {
    if (k === 0) return slope(0);
    if (k === n - 1) return slope(n - 2);
    const a = slope(k - 1), b = slope(k);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [u0, v0] = points[i], [u1, v1] = points[i + 1], d = u1 - u0, t = (u - u0) / d;
  return v0 * (1 + 2 * t) * (1 - t) ** 2 + tangent(i) * d * t * (1 - t) ** 2 + v1 * t * t * (3 - 2 * t) + tangent(i + 1) * d * t * t * (t - 1);
}
// The plane crosses the sky, stays beside the day counter, then heads for Casablanca
const FLIGHT = [[3.35, 70], [3.8, -6], [4.4, -21], [4.7, -56], [5, -97]];
const FLIGHT_PHONE = [[3.35, 60], [3.8, 9], [4.4, -3], [4.7, -50], [5, -97]];

const WAVES = /* glsl */`
  vec3 wave(vec2 p, float t) { // height, dh/dx, dh/dz
    vec3 r = vec3(0.);
    vec2 d[4]; d[0] = vec2(.86,.5); d[1] = vec2(-.42,.91); d[2] = vec2(.98,-.17); d[3] = vec2(.3,.95);
    vec4 k = vec4(.11,.17,.31,.055), a = vec4(.42,.26,.1,.6), s = vec4(.7,.9,1.3,.42);
    for (int i = 0; i < 4; i++) {
      float f = dot(d[i], p) * k[i] + t * s[i];
      r += vec3(sin(f) * a[i], cos(f) * a[i] * k[i] * d[i]);
    }
    return r;
  }`;

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Signs are drawn once straight away, then again when the brand font and logo are ready
const logo = new Image();
logo.src = '/assets/logo-mark.png';
const artReady = Promise.all([document.fonts.load('80px Marcellus'), logo.decode()]).catch(() => {});
function sign(w, h, draw, anisotropy = 8) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint();
  artReady.then(paint);
  return t;
}
function fitText(g, text, x, y, width, size, color) {
  g.font = `${size}px Marcellus, Georgia, serif`;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  const k = Math.min(1, width / g.measureText(text).width);
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.fillText(text, 0, 0);
  g.restore();
}
const drawLogo = (g, x, y, h) => { if (logo.complete && logo.naturalWidth) g.drawImage(logo, x, y, h * logo.naturalWidth / logo.naturalHeight, h); };

/* Lofts a wing-like surface through airfoil sections: p = leading edge, c = chord, t = thickness, up = thickness direction */
function loft(sections) {
  const N = 12, ring = [];
  for (let i = 0; i <= N; i++) ring.push([0.5 - 0.5 * Math.cos(Math.PI * i / N), 1]);
  for (let i = N - 1; i > 0; i--) ring.push([0.5 - 0.5 * Math.cos(Math.PI * i / N), -1]);
  const pos = [], idx = [], R = ring.length;
  for (const { p, c, t, up } of sections) for (const [x, side] of ring) {
    const y = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) * side * (side < 0 ? 0.7 : 1);
    pos.push(p[0] + x * c + up[0] * y * c, p[1] + up[1] * y * c, p[2] + up[2] * y * c);
  }
  for (let k = 0; k < sections.length - 1; k++) for (let i = 0; i < R; i++) {
    const a = k * R + i, b = k * R + (i + 1) % R;
    idx.push(a, b, a + R, b, b + R, a + R);
  }
  const last = (sections.length - 1) * R;
  for (let i = 1; i < R - 1; i++) idx.push(last, last + i, last + i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createWorld({ canvas, onVoyage, reduced }) {
  const small = innerWidth < 820;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  renderer.setPixelRatio(ratio);
  const glow = glowTexture();

  /* ================= Voyage ================= */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x16264f, 0.0042);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 1400);

  // Reflections for the gold, painted from a few light panels
  {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x0b1430);
    const panel = (w, h, color, k, pos) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.copy(pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(8, 5, 0xffe2a8, 5, V(-6, 6, 7));
    panel(3, 9, 0x9db8ff, 2.5, V(9, 2, 3));
    panel(12, 2, 0xffb070, 2, V(0, -3, 9));
    panel(7, 7, 0xffffff, 1.6, V(0, 10, -2));
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    scene.environmentIntensity = 0.75;
    pm.dispose();
  }

  const hemi = new THREE.HemisphereLight(0x7f9be0, 0x0a1732, 0.9);
  const key = new THREE.DirectionalLight(0xbfd0ff, 1.3);
  const fill = new THREE.DirectionalLight(0xffdcb8, 0); // morning light on the sea-facing side of the city
  fill.position.set(90, 60, 80);
  scene.add(hemi, key, fill);

  const U = {
    uTime: { value: 0 }, uTravel: { value: 0 }, uDawn: { value: 0 },
    uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() }, uSheen: { value: new THREE.Color() },
    uLight: { value: V(0, 1, 0) }
  };
  const TONE = {
    horizon: [new THREE.Color(0x1b2d5e), new THREE.Color(0xf0a36b)],
    zenith: [new THREE.Color(0x040817), new THREE.Color(0x27457f)],
    deep: [new THREE.Color(0x060d24), new THREE.Color(0x1d2f5c)],
    sheen: [new THREE.Color(0x53689f), new THREE.Color(0xffc58a)],
    key: [new THREE.Color(0xbfd0ff), new THREE.Color(0xffb878)],
    sky: [new THREE.Color(0x7f9be0), new THREE.Color(0xffd9b8)]
  };
  const nightDir = V(-0.35, 0.42, -1).normalize();
  const sunDir = V(-1, 0.1, 0.02).normalize();

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uHorizon, uZenith, uLight, uSheen; uniform float uDawn;
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.);
        vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0., .75, h), .55));
        float s = max(dot(d, uLight), 0.);
        c += uSheen * (pow(s, 7.) * .35 + smoothstep(.9988, .9993, s) * 1.6) * uDawn;
        gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
      }`.replace('#include', '\n#include')
  }));
  scene.add(sky);

  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 6.283, y = Math.random() * 0.95 + 0.05, r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xdfe7ff, size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })
  );
  scene.add(stars);

  // Sea of silk
  const seg = small ? 120 : 200;
  const seaGeo = new THREE.PlaneGeometry(900, 900, seg, seg).rotateX(-Math.PI / 2);
  {
    // Concentrate vertices near the ship, where folds are visible
    const p = seaGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = (v) => Math.sign(v) * Math.pow(Math.abs(v) / 450, 1.7) * 900;
      p.setX(i, f(p.getX(i)));
      p.setZ(i, f(p.getZ(i)));
    }
  }
  const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${WAVES} uniform float uTime, uTravel; varying vec3 vP;
      void main(){ vec3 p = position; p.y += wave(vec2(p.x - uTravel, p.z), uTime).x - .6; vP = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${WAVES} uniform float uTime, uTravel, uDawn; uniform vec3 uHorizon, uZenith, uDeep, uSheen, uLight; varying vec3 vP;
      void main(){
        vec2 q = vec2(vP.x - uTravel, vP.z);
        float dist = length(cameraPosition - vP);
        vec3 w = wave(q, uTime);
        vec3 w2 = wave(q * 3.1 + 17., uTime * 1.3) * exp(-dist * .018);
        vec3 n = normalize(vec3(-w.y * 2.4 - w2.y * 1.1, 1., -w.z * 2.4 - w2.z * 1.1));
        vec3 v = normalize(cameraPosition - vP);
        float fres = pow(1. - max(dot(n, v), 0.), 3.);
        vec3 r = reflect(-v, n);
        float spec = pow(max(dot(r, uLight), 0.), 26.);
        float satin = pow(max(dot(n, normalize(v + uLight)), 0.), 14.);
        vec3 c = uDeep + mix(uZenith, uHorizon, .7) * fres * .75 + uSheen * (spec * .7 + satin * .14);
        c += vec3(.85, .62, .2) * smoothstep(.55, 1.15, w.x) * .07;
        c = mix(uHorizon, c, exp(-pow(dist * .0042, 2.)));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sea);

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  const gold = std(0xd6a83a, { metalness: 0.95, roughness: 0.3 });
  const box = (parent, mat, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  /* ---- The gate ---- */
  const gate = new THREE.Group();
  gate.position.z = 60;
  scene.add(gate);
  const leaves = [];
  {
    const R = 3.1, H = 7;
    const arch = (r, h) => {
      const s = new THREE.Path();
      s.moveTo(-r, 0); s.lineTo(-r, h); s.absarc(0, h, r, Math.PI, 0, true); s.lineTo(r, 0);
      return s;
    };
    const wall = new THREE.Shape([[-5.2, 0], [5.2, 0], [5.2, 11.6], [-5.2, 11.6]].map((p) => new THREE.Vector2(...p)));
    wall.holes.push(arch(R, H));
    const ex = (shape, depth, mat, z, bevel = 0.08) => {
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 40 }), mat);
      m.position.z = z;
      gate.add(m);
      return m;
    };
    const stone = std(0x8d6a22, { metalness: 0.85, roughness: 0.48 });
    ex(wall, 1.8, stone, -0.9);
    const trim = new THREE.Shape();
    trim.moveTo(-R - 0.55, 0); trim.lineTo(-R - 0.55, H); trim.absarc(0, H, R + 0.55, Math.PI, 0, true); trim.lineTo(R + 0.55, 0); trim.lineTo(R, 0);
    trim.lineTo(R, H); trim.absarc(0, H, R, 0, Math.PI, false); trim.lineTo(-R, 0);
    ex(trim, 0.35, gold, 0.95);
    // Columns
    for (const x of [-5.7, -4.35, 4.35, 5.7]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 9.6, 20), gold);
      col.position.set(x, 5.9, 1.7);
      gate.add(col);
      box(gate, gold, 1.25, 1.1, 1.25, x, 0.55, 1.7);
      box(gate, gold, 1.2, 0.5, 1.2, x, 10.9, 1.7);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 8, 24).rotateX(Math.PI / 2), gold);
      ring.position.set(x, 10.45, 1.7);
      gate.add(ring);
    }
    box(gate, gold, 14, 0.8, 3.8, 0, 11.6, 0.7);
    box(gate, stone, 13.4, 1.1, 3.2, 0, 12.5, 0.6);
    box(gate, gold, 14.4, 0.35, 4, 0, 13.2, 0.7);
    const ped = new THREE.Shape([new THREE.Vector2(-7.1, 0), new THREE.Vector2(7.1, 0), new THREE.Vector2(0, 3.3)]);
    const inner = new THREE.Path([new THREE.Vector2(-5, 0.5), new THREE.Vector2(0, 2.75), new THREE.Vector2(5, 0.5)]);
    ped.holes.push(inner);
    ex(ped, 2.4, gold, -0.5).position.y = 13.4;
    ex(new THREE.Shape([new THREE.Vector2(-5.2, 0.4), new THREE.Vector2(5.2, 0.4), new THREE.Vector2(0, 2.9)]), 1.6, stone, -0.3, 0).position.y = 13.4;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), gold);
    boss.position.set(0, 14.7, 1.5);
    gate.add(boss);
    for (let i = 0; i < 3; i++) box(gate, stone, 15 + i * 1.6, 0.4, 5 + i * 1.6, 0, 0.1 - i * 0.4, 0.8);

    // Door leaves
    const doorMat = std(0x6d1f2a, { roughness: 0.42, metalness: 0.25 });
    const stud = new THREE.SphereGeometry(0.13, 12, 8);
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * R, 0, -0.2);
      const sh = new THREE.Shape();
      sh.moveTo(0, 0.35); sh.lineTo(-s * (R - 0.03), 0.35); sh.lineTo(-s * (R - 0.03), H + R - 0.03);
      sh.absarc(-s * R, H, R - 0.05, Math.PI / 2, s > 0 ? 0 : Math.PI, s > 0);
      const leaf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false, curveSegments: 24 }), doorMat);
      hinge.add(leaf);
      const pts = [];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) pts.push([-s * (0.5 + c * 0.68), 1.2 + r * 0.92]);
      const studs = new THREE.InstancedMesh(stud, gold, pts.length);
      pts.forEach(([x, y], i) => studs.setMatrixAt(i, new THREE.Matrix4().setPosition(x, y, 0.26)));
      hinge.add(studs);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 10, 28), gold);
      ring.position.set(-s * (R - 0.55), 4.4, 0.42);
      hinge.add(ring);
      gate.add(hinge);
      leaves.push([hinge, s]);
    }
  }
  const gateGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffc873, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  gateGlow.scale.set(24, 24, 1);
  gateGlow.position.set(0, 6, 54);
  scene.add(gateGlow);
  const gateLight = new THREE.PointLight(0xffc06a, 0, 60, 1.6);
  gateLight.position.set(0, 6, 56);
  const frontLight = new THREE.PointLight(0xffe0ae, 260, 60, 1.8);
  frontLight.position.set(-9, 10, 76);
  scene.add(gateLight, frontLight);

  /* ---- Silk ribbons ---- */
  const ribbons = new THREE.Group();
  scene.add(ribbons);
  [[-1.3, 1.5, 0x9c2a35, 0], [0.4, 2.2, 0xd8b04a, 1.9], [1.8, 1.2, 0xe9dfc8, 3.7]].forEach(([x, w, color, ph]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 74, 18, 200).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true,
      uniforms: { uTime: U.uTime, uColor: { value: new THREE.Color(color) }, uPh: { value: ph }, uFade: { value: 1 } },
      vertexShader: `uniform float uTime, uPh; varying vec3 vN; varying vec3 vP; varying float vE;
        vec3 f(vec3 p){ float z = p.z; float t = uTime * .8 + uPh;
          p.x += sin(z * .11 + t) * 1.5 * smoothstep(0., 16., abs(z + 4.)) + sin(z * .05 - t * .6) * .5;
          float o = position.x; p.y += sin(o * 5. + z * .22 + t) * .13 + sin(o * 9. - z * .13 + t * .7) * .06;
          p.y += sin(z * .16 + t * 1.2) * .7 + sin(z * .33 + p.x * .8 + t) * .28 + p.x * sin(z * .09 + t * .7) * .28;
          return p; }
        void main(){ vec3 p = f(position); vec3 a = f(position + vec3(.05,0.,0.)) - p; vec3 b = f(position + vec3(0.,0.,.05)) - p;
          vN = normalize(cross(b, a)); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vE = abs(position.z) / 37.;
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uFade; varying vec3 vN; varying vec3 vP; varying float vE;
        void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vP); if (dot(n, v) < 0.) n = -n;
          float d = max(dot(n, normalize(vec3(-.65, .7, .3))), 0.);
          float s = pow(max(dot(n, normalize(v + normalize(vec3(-.2, .7, .6)))), 0.), 22.);
          vec3 c = uColor * (.05 + pow(d, 3.) * 1.05) + mix(uColor, vec3(1.), .5) * s * .8;
          float a = smoothstep(1., .72, vE) * uFade * smoothstep(2., 7., length(cameraPosition - vP));
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`
    }));
    m.position.set(x, 2.3 + ph * 0.12, 56);
    ribbons.add(m);
  });

  /* ---- Ship ---- */
  const ship = new THREE.Group();
  scene.add(ship);
  const hullShape = new THREE.Shape();
  hullShape.moveTo(27, -4.6); hullShape.lineTo(-20, -4.6);
  hullShape.quadraticCurveTo(-29, -4, -34, 0); hullShape.quadraticCurveTo(-29, 4, -20, 4.6);
  hullShape.lineTo(27, 4.6); hullShape.quadraticCurveTo(29, 0, 27, -4.6);
  const hullPart = (y0, y1, narrow, mat) => {
    const g = new THREE.ExtrudeGeometry(hullShape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 18, steps: 4 }).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 - narrow * (1 - (p.getY(i) / (y1 - y0)));
      p.setZ(i, p.getZ(i) * k);
      if (p.getX(i) < -20) p.setX(i, -20 + (p.getX(i) + 20) * lerp(k, 1, 0.2));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.y = y0;
    ship.add(m);
  };
  const flat = { flatShading: false, side: THREE.DoubleSide };
  hullPart(-2.5, 0.7, 0.25, std(0x8c2d2a, flat));
  hullPart(0.7, 3.6, 0.1, std(0x101f45, { ...flat, roughness: 0.45, metalness: 0.3 }));
  hullPart(3.6, 3.95, 0, gold);
  const white = std(0xece6d8, { roughness: 0.7 });
  box(ship, white, 4.4, 8.6, 8, 21.5, 8.2, 0);
  box(ship, white, 5, 1.7, 10.4, 21.3, 13, 0);
  const windows = std(0x1a2238, { emissive: 0xffcf80, emissiveIntensity: 1.1, roughness: 0.3 });
  box(ship, windows, 5.06, 0.75, 9.8, 21.28, 13.15, 0);
  for (let i = 0; i < 3; i++) box(ship, windows, 4.46, 0.35, 6.4, 21.5, 6 + i * 2, 0);
  box(ship, std(0xd6a83a, { metalness: 0.5 }), 2.4, 4.6, 2.6, 25.3, 7.6, 0);
  box(ship, white, 0.25, 4.5, 0.25, 21, 16, 0);
  box(ship, white, 0.25, 6, 0.25, -29.5, 6.8, 0);

  // Company name on both sides of the hull and on the back of the bridge
  {
    const hull = sign(2048, 200, (g) => {
      drawLogo(g, 0, 8, 184);
      fitText(g, 'LA PORTE DE LA SOIE COMMERCE', 420, 106, 1610, 128, '#f5efe1');
    });
    const m = new THREE.MeshStandardMaterial({ map: hull, transparent: true, roughness: 0.6, emissive: 0xffffff, emissiveMap: hull, emissiveIntensity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const side of [1, -1]) {
      const board = new THREE.Group();
      const text = new THREE.Mesh(new THREE.PlaneGeometry(25, 25 * 200 / 2048), m);
      text.rotation.x = 0.157;
      board.add(text);
      board.position.set(1, 2.2, side * 4.43);
      if (side < 0) board.rotation.y = Math.PI;
      ship.add(board);
    }
    const back = sign(1024, 168, (g) => fitText(g, 'LA PORTE DE LA SOIE', 30, 88, 964, 118, '#101f45'));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2 * 168 / 1024), new THREE.MeshStandardMaterial({ map: back, transparent: true, roughness: 0.7, depthWrite: false }));
    plate.rotation.y = Math.PI / 2;
    plate.position.set(23.74, 11.25, 0);
    ship.add(plate);
  }

  const COLS = 9, ROWS = 5, TIERS = 4, total = COLS * ROWS * TIERS;
  const cGeo = new THREE.BoxGeometry(4.35, 1.62, 1.62);
  const cTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 32);
    for (let x = 3; x < 128; x += 7) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 3, 3, 26); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 32);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return tx;
  })();
  const boxes = new THREE.InstancedMesh(cGeo, std(0xffffff, { map: cTex, roughness: 0.62, metalness: 0.15 }), total);
  boxes.frustumCulled = false;
  const palette = [0xa63d2f, 0xc99a2e, 0x1f5f68, 0x2c4683, 0xe2d8c0, 0x7a3040, 0x3c7690].map((c) => new THREE.Color(c));
  const slots = [];
  for (let t = 0; t < TIERS; t++) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const i = slots.length;
    const paint = (c * 5 + r * 11 + t * 7 + ((c * r + t) % 3)) % palette.length;
    slots.push({ c, r, t, paint, x: -21.5 + c * 4.62, y: 4.8 + t * 1.68, z: (r - 2) * 1.72, at: (t + ((c * 7 + r * 3) % 9) / 9) / TIERS });
    boxes.setColorAt(i, palette[paint]);
  }
  ship.add(boxes);

  // Name on the outward-facing containers and on top of the upper ones
  const mark = sign(1024, 374, (g) => {
    fitText(g, 'PORTE DE LA SOIE', 42, 158, 940, 132, '#fff');
    fitText(g, 'COMMERCE', 360, 272, 300, 58, '#fff');
  });
  const named = slots.flatMap((c, n) => [
    ...(c.r === ROWS - 1 ? [{ n, turn: 0 }] : []),
    ...(c.r === 0 ? [{ n, turn: 1 }] : []),
    ...(c.t === TIERS - 1 && (c.c + c.r) % 2 === 0 ? [{ n, turn: 2 }] : [])
  ]);
  const labels = new THREE.InstancedMesh(new THREE.PlaneGeometry(4, 4 * 374 / 1024), new THREE.MeshStandardMaterial({ map: mark, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), named.length);
  labels.frustumCulled = false;
  const faces = [
    new THREE.Matrix4().makeTranslation(0, 0, 0.825),
    new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -0.825),
    new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.825, 0)
  ];
  named.forEach((l, i) => labels.setColorAt(i, new THREE.Color(slots[l.n].paint === 4 ? 0x13244a : 0xf7f1e3)));
  ship.add(labels);

  // Inspection light that sweeps the cargo
  const scan = new THREE.Group();
  const scanMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  box(scan, scanMat, 0.12, 0.12, 10.4, 0, 11.4, 0);
  box(scan, scanMat, 0.12, 7.6, 0.12, 0, 7.6, 5.2);
  box(scan, scanMat, 0.12, 7.6, 0.12, 0, 7.6, -5.2);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 7.6).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  veil.position.y = 7.6;
  const scanLight = new THREE.PointLight(0xffd08a, 0, 26, 1.6);
  scanLight.position.set(0, 9, 8);
  scan.add(veil, scanLight);
  ship.add(scan);

  /* ---- Factory quay ---- */
  const quay = new THREE.Group();
  scene.add(quay);
  {
    const steel = std(0x9c3b2e, { roughness: 0.5, metalness: 0.4 });
    const conc = std(0x2a3352, { roughness: 0.9 });
    box(quay, conc, 150, 3, 40, 0, 0.6, -29);
    for (const x of [-14, 8]) {
      const c = new THREE.Group();
      c.position.x = x;
      quay.add(c);
      for (const dx of [-3.4, 3.4]) for (const z of [-12, -22]) box(c, steel, 0.8, 24, 0.8, dx, 14, z);
      box(c, steel, 7.6, 0.8, 0.8, 0, 12, -12); box(c, steel, 7.6, 0.8, 0.8, 0, 12, -22);
      box(c, steel, 1, 1.2, 46, -1.6, 26, -10); box(c, steel, 1, 1.2, 46, 1.6, 26, -10);
      box(c, steel, 0.7, 10, 0.7, 0, 31, -14);
      box(c, windows, 2.4, 2, 2.4, 0, 24.4, -4);
      const stay = box(c, steel, 0.25, 0.25, 27, 0, 31, -1.6);
      stay.rotation.x = 0.36;
      box(c, white, 0.1, 10, 0.1, -1, 20, 0); box(c, white, 0.1, 10, 0.1, 1, 20, 0);
      box(c, gold, 4.4, 0.4, 1.7, 0, 15, 0);
    }
    for (let i = 0; i < 5; i++) {
      const w = 20, h = 7 + (i % 3) * 2;
      box(quay, conc, w, h, 13, -52 + i * 26, h / 2 + 2, -41);
      for (let k = 0; k < 5; k++) box(quay, windows, 2.2, 1.2, 0.2, -52 + i * 26 - 7.5 + k * 3.7, h - 0.5, -34.4);
    }
  }

  /* ---- Cargo plane: nose towards -x ---- */
  const plane = new THREE.Group();
  {
    const L = 23, R = 1.12, steps = 72, around = 40;
    const shape = (k) => { // radius and centre height along the fuselage
      const nose = 0.115, tail = 0.66;
      if (k < nose) return [Math.sqrt(Math.max(0, 1 - ((nose - k) / nose) ** 2)) ** 1.12, -0.2 * (1 - k / nose) ** 2];
      if (k > tail) { const q = (k - tail) / (1 - tail); return [1 - 0.9 * q ** 1.55, 0.62 * q ** 1.5]; }
      return [1, 0];
    };
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const k = (i / steps) ** 1.25, [r, cy] = shape(k);
      for (let j = 0; j <= around; j++) {
        const a = (j / around) * Math.PI * 2;
        pos.push(-L / 2 + k * L, cy + Math.cos(a) * r * R, Math.sin(a) * r * R);
        uv.push(k, 1 - j / around);
        if (i < steps && j < around) { const p = i * (around + 1) + j; idx.push(p, p + 1, p + around + 1, p + 1, p + around + 2, p + around + 1); }
      }
    }
    const body = new THREE.BufferGeometry();
    body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    body.setIndex(idx);
    body.computeVertexNormals();
    const livery = sign(2048, 640, (g, w, h) => {
      g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
      const side = () => { // drawn for the left side, then turned half a circle for the right
        g.fillStyle = '#c3c8d2'; g.fillRect(0, 236, w, 90);
        g.fillStyle = '#101f45';
        g.beginPath(); g.moveTo(1560, 326); g.bezierCurveTo(1660, 230, 1740, 90, 1800, -8); g.lineTo(w, -8); g.lineTo(w, 326); g.fill();
        g.strokeStyle = '#d4af37'; g.lineWidth = 12;
        g.beginPath(); g.moveTo(1532, 326); g.bezierCurveTo(1632, 230, 1712, 90, 1772, -8); g.stroke();
        g.lineWidth = 5; g.beginPath(); g.moveTo(120, 226); g.lineTo(1596, 226); g.stroke();
        g.strokeStyle = '#8d95a6'; g.lineWidth = 2;
        for (const x of [212, 1500]) { g.beginPath(); g.roundRect(x, 102, 26, 68, 6); g.stroke(); }
        g.strokeStyle = 'rgba(70,80,105,.16)'; g.lineWidth = 1.5;
        for (let x = 320; x < 1900; x += 150) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke(); }
        // Cockpit glass
        g.fillStyle = '#121a30';
        g.beginPath(); g.moveTo(62, 0); g.lineTo(104, 0); g.lineTo(112, 54); g.lineTo(74, 64); g.fill();
        g.beginPath(); g.moveTo(78, 72); g.lineTo(114, 60); g.lineTo(134, 104); g.lineTo(96, 112); g.fill();
        fitText(g, 'LA PORTE DE LA SOIE', 268, 146, 1200, 128, '#101f45');
      };
      side();
      // Right side: same artwork mirrored top to bottom, with the lettering kept readable
      g.save(); g.translate(0, h); g.scale(1, -1);
      g.beginPath(); g.rect(0, 0, w, h / 2); g.clip();
      g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h / 2);
      side();
      g.fillStyle = '#f4f2ec'; g.fillRect(262, 70, 1215, 148);
      g.restore();
      g.save(); g.translate(1468, h - 146); g.rotate(Math.PI);
      fitText(g, 'LA PORTE DE LA SOIE', 0, 0, 1200, 128, '#101f45');
      g.restore();
    });
    const skin = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.32, metalness: 0.12, side: THREE.DoubleSide });
    plane.add(new THREE.Mesh(body, skin));

    const metal = std(0xdfe2e8, { roughness: 0.34, metalness: 0.35, side: THREE.DoubleSide });
    const navy = std(0x101f45, { roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide });
    const Y = [0, 1, 0];
    const tilt = (a) => [0, Math.cos(a), -Math.sin(a)];
    const wing = loft([
      { p: [-4.3, -0.55, 0.5], c: 6, t: 0.13, up: Y },
      { p: [-1.9, -0.3, 3.9], c: 3.7, t: 0.115, up: Y },
      { p: [2.9, 0.35, 10.4], c: 1.5, t: 0.1, up: tilt(0.05) },
      { p: [3.5, 0.6, 11.1], c: 1.2, t: 0.1, up: tilt(0.6) },
      { p: [4.7, 1.9, 11.6], c: 0.6, t: 0.09, up: tilt(1.25) }
    ]);
    const stab = loft([{ p: [7.7, 0.45, 0.2], c: 2.8, t: 0.1, up: Y }, { p: [10.3, 0.75, 4.3], c: 1.1, t: 0.09, up: Y }]);
    const fin = loft([{ p: [5.6, 0.95, 0], c: 4.6, t: 0.09, up: [0, 0, 1] }, { p: [6.9, 1.7, 0], c: 3.6, t: 0.09, up: [0, 0, 1] }, { p: [9.9, 5.1, 0], c: 1.7, t: 0.09, up: [0, 0, 1] }]);
    plane.add(new THREE.Mesh(fin, navy));

    const fan = sign(256, 256, (g) => {
      g.fillStyle = '#0c101c'; g.fillRect(0, 0, 256, 256);
      g.translate(128, 128);
      for (let i = 0; i < 26; i++) { g.rotate(Math.PI * 2 / 26); g.fillStyle = i % 2 ? '#3a4256' : '#555f78'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(70, -22, 126, -6); g.lineTo(126, 8); g.quadraticCurveTo(70, -6, 0, 0); g.fill(); }
      g.fillStyle = '#c9ccd4'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill();
      g.resetTransform();
    });
    const nacelle = new THREE.LatheGeometry([[0.56, 1.1], [0.57, 1.5], [0.63, 1.64], [0.71, 1.52], [0.77, 0.95], [0.75, 0.1], [0.6, -1], [0.52, -1.35]].map((p) => new THREE.Vector2(...p)), 36).rotateZ(Math.PI / 2);
    const lip = new THREE.TorusGeometry(0.635, 0.06, 10, 40).rotateY(Math.PI / 2);
    const core = new THREE.ConeGeometry(0.42, 1.5, 24).rotateZ(-Math.PI / 2);
    const disc = new THREE.CircleGeometry(0.57, 36).rotateY(-Math.PI / 2);
    for (const side of [1, -1]) {
      const half = new THREE.Group();
      half.scale.z = side;
      half.add(new THREE.Mesh(wing, metal), new THREE.Mesh(stab, metal));
      const e = new THREE.Group();
      e.position.set(-2.2, -1.32, 3.9);
      const ring = new THREE.Mesh(lip, gold);
      ring.position.x = -1.58;
      const blades = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ map: fan, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide }));
      blades.position.x = -1.2;
      const exhaust = new THREE.Mesh(core, std(0x4a5064, { metalness: 0.8, roughness: 0.4 }));
      exhaust.position.x = 1.55;
      e.add(new THREE.Mesh(nacelle, navy), ring, blades, exhaust);
      box(e, metal, 2.6, 0.75, 0.16, 0.9, 0.85, 0);
      half.add(e);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: side > 0 ? 0xff5040 : 0x50ff90, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      lamp.scale.setScalar(1.1);
      lamp.position.set(3.4, 0.55, 11.3);
      half.add(lamp);
      plane.add(half);
    }
    const crest = sign(512, 244, (g) => drawLogo(g, 0, 1, 242));
    for (const side of [1, -1]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.19), new THREE.MeshStandardMaterial({ map: crest, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.5 }));
      d.position.set(9.35, 2.55, side * 0.19);
      if (side < 0) d.rotation.y = Math.PI;
      plane.add(d);
    }
    scene.add(plane);
  }

  /* ---- Casablanca: Hassan II Mosque on the water, the port to its left, the white city behind ---- */
  const city = new THREE.Group();
  scene.add(city);
  {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const unit = new THREE.BoxGeometry(1, 1, 1);
    // Collects many boxes into one draw call
    const bulk = (material) => {
      const list = [], o = new THREE.Object3D(), c = new THREE.Color();
      return {
        add(w, h, d, x, y, z, color = 0xffffff, ry = 0, rx = 0) {
          o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.set(w, h, d); o.updateMatrix();
          list.push([o.matrix.clone(), c.set(color).clone()]);
        },
        into(parent) {
          const m = new THREE.InstancedMesh(unit, material, list.length);
          list.forEach(([a, b], i) => { m.setMatrixAt(i, a); m.setColorAt(i, b); });
          m.frustumCulled = false;
          parent.add(m);
        }
      };
    };
    const matte = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 0.5, ...o });
    const STONE = '#e6d6b8', SHADE = '#b99f78', GREEN = '#1f7f68', DEEP = '#0f5747';
    // Moroccan horseshoe arch
    const arch = (g, x, y, w, h) => {
      const r = w * 0.56;
      g.beginPath();
      g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + r);
      g.arc(x, y - h + r * 0.82, r, Math.PI * 0.94, Math.PI * 0.06);
      g.lineTo(x + w / 2, y); g.closePath();
    };
    const lattice = (g, x, y, w, h, n, color, line) => { // sebka: interlaced diamonds
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.strokeStyle = color; g.lineWidth = line;
      const s = w / n;
      for (let i = -n; i < n * 2 + h / s; i++) {
        g.beginPath(); g.moveTo(x + i * s, y); g.lineTo(x + i * s - h * 0.62, y + h); g.stroke();
        g.beginPath(); g.moveTo(x + i * s - h * 0.62, y); g.lineTo(x + i * s, y + h); g.stroke();
      }
      g.restore();
    };
    const zellige = (g, x, y, w, h, s) => {
      g.fillStyle = GREEN; g.fillRect(x, y, w, h);
      for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) {
        g.fillStyle = (i + j) % 2 ? DEEP : '#e9dfc6';
        g.beginPath(); g.moveTo(x + i * s + s / 2, y + j * s + s * 0.15); g.lineTo(x + i * s + s * 0.85, y + j * s + s / 2);
        g.lineTo(x + i * s + s / 2, y + j * s + s * 0.85); g.lineTo(x + i * s + s * 0.15, y + j * s + s / 2); g.fill();
      }
    };

    const shaft = sign(512, 2048, (g, w, h) => {
      g.fillStyle = STONE; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(120,95,60,.2)'; g.lineWidth = 2;
      for (let y = 0; y < h; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = SHADE; g.fillRect(0, 0, 20, h); g.fillRect(w - 20, 0, 20, h);
      zellige(g, 20, 24, w - 40, 96, 32);                       // green crown band
      g.fillStyle = GREEN; g.fillRect(50, 170, w - 100, 640);   // great lattice panel
      lattice(g, 50, 170, w - 100, 640, 5, '#efe2c6', 15);
      g.strokeStyle = SHADE; g.lineWidth = 12; g.strokeRect(50, 170, w - 100, 640);
      zellige(g, 20, 850, w - 40, 64, 32);
      for (const x of [128, 256, 384]) {                        // tall blind arches
        g.fillStyle = SHADE; arch(g, x, 1390, 104, 430); g.fill();
        g.fillStyle = '#cdb78f'; arch(g, x, 1390, 80, 400); g.fill();
        lattice(g, x - 38, 1010, 76, 170, 3, GREEN, 6);
        g.fillStyle = '#54442f'; arch(g, x, 1380, 34, 170); g.fill();
      }
      zellige(g, 20, 1420, w - 40, 64, 32);
      g.fillStyle = SHADE; arch(g, 256, 2048, 330, 520); g.fill();
      zellige(g, 120, 1560, w - 240, 60, 30);
      g.fillStyle = '#d8c39a'; arch(g, 256, 2048, 270, 440); g.fill();
      g.fillStyle = '#4b3a26'; arch(g, 256, 2048, 180, 340); g.fill();
    });
    const facade = sign(2048, 512, (g, w, h) => {
      g.fillStyle = STONE; g.fillRect(0, 0, w, h);
      zellige(g, 0, 0, w, 40, 20);
      g.fillStyle = SHADE; g.fillRect(0, 46, w, 10);
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * w / 9;
        g.fillStyle = '#cbb68f'; g.fillRect(x - 96, 76, 192, h);
        g.fillStyle = GREEN; g.fillRect(x - 90, 82, 180, 54);
        lattice(g, x - 90, 82, 180, 54, 6, '#efe2c6', 5);
        g.fillStyle = '#f0e4cb'; arch(g, x, h, 156, 350); g.fill();
        g.fillStyle = GREEN; arch(g, x, h, 134, 326); g.fill();
        const l = g.createLinearGradient(0, 200, 0, h);
        l.addColorStop(0, '#5b4223'); l.addColorStop(1, '#e0a552');
        g.fillStyle = l; arch(g, x, h, 112, 300); g.fill();
        g.strokeStyle = 'rgba(40,28,14,.65)'; g.lineWidth = 4;
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 20, 220); g.lineTo(x + k * 20, h); g.stroke(); }
        for (let y = 260; y < h; y += 42) { g.beginPath(); g.moveTo(x - 54, y); g.lineTo(x + 54, y); g.stroke(); }
      }
    });
    const clerestory = sign(1024, 128, (g, w, h) => {
      g.fillStyle = STONE; g.fillRect(0, 0, w, h);
      zellige(g, 0, 0, w, 24, 12);
      for (let i = 0; i < 24; i++) { const x = (i + 0.5) * w / 24; g.fillStyle = SHADE; arch(g, x, h - 8, 30, 86); g.fill(); g.fillStyle = '#7d5c33'; arch(g, x, h - 8, 18, 70); g.fill(); }
    });
    const tiles = sign(512, 128, (g, w, h) => {
      g.fillStyle = '#23806a'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(5,50,40,.55)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(190,240,215,.22)'; g.fillRect(x + 4, 0, 2, h); }
    });
    const arcade = sign(1024, 128, (g, w, h) => {
      g.fillStyle = STONE; g.fillRect(0, 0, w, h);
      g.fillStyle = GREEN; g.fillRect(0, 0, w, 16);
      for (let i = 0; i < 16; i++) { g.fillStyle = '#6a5233'; arch(g, (i + 0.5) * w / 16, h, 42, 92); g.fill(); }
    });
    const stoneMat = matte({ color: 0xe6d6b8 }), tileMat = matte({ map: tiles, roughness: 0.45, side: THREE.DoubleSide });
    // Hipped roof, ridge along z
    const hip = (w, l, h, inset) => {
      const a = [-w / 2, 0, -l / 2], b = [w / 2, 0, -l / 2], c = [w / 2, 0, l / 2], d = [-w / 2, 0, l / 2], e = [0, h, -l / 2 + inset], f = [0, h, l / 2 - inset];
      const p = [], uv = [];
      const tri = (q, t) => { q.forEach((v) => p.push(...v)); t.forEach((v) => uv.push(...v)); };
      for (const [q, r, s, t] of [[c, b, e, f], [a, d, f, e]]) { tri([q, r, s], [[0, 0], [1, 0], [0.9, 1]]); tri([q, s, t], [[0, 0], [0.9, 1], [0.1, 1]]); }
      tri([b, a, e], [[0, 0], [0.3, 0], [0.15, 1]]);
      tri([d, c, f], [[0, 0], [0.3, 0], [0.15, 1]]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    };
    const put = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

    /* Hassan II Mosque. The hall runs towards the ocean (-z), the minaret stands at its landward end. 1 unit is about 2.8 m. */
    const mosque = new THREE.Group();
    mosque.position.set(-34, 0, 2);
    mosque.rotation.y = -0.3;
    city.add(mosque);
    const parts = bulk(matte());
    parts.add(56, 4.2, 96, 0, 0.6, -40, 0xcdbb98);               // sea platform
    parts.add(60, 1.2, 100, 0, -0.2, -40, 0x8f7d62);
    parts.add(74, 3.2, 74, -6, 0.5, 44, 0xd9c9a6);               // esplanade
    const fm = matte({ map: facade }), cm = matte({ map: clerestory });
    put(mosque, new THREE.BoxGeometry(40, 15, 74), [fm, fm, stoneMat, stoneMat, fm, fm], 0, 10.2, -43);
    put(mosque, new THREE.BoxGeometry(22, 7, 68), [cm, cm, stoneMat, stoneMat, cm, cm], 0, 21, -43);
    parts.add(42, 0.9, 76, 0, 18, -43, 0x23806a);                // green eaves
    parts.add(23.4, 0.7, 69.6, 0, 24.7, -43, 0x23806a);
    put(mosque, hip(24, 70.5, 6, 11), tileMat, 0, 25, -43);
    for (const side of [1, -1]) {
      const lean = put(mosque, new THREE.PlaneGeometry(74, 10.5).rotateX(-Math.PI / 2), tileMat, side * 15.4, 19.5, -43);
      lean.rotation.y = Math.PI / 2;
      lean.rotation.order = 'ZYX';
      lean.rotation.z = -side * 0.2;
    }
    const cap = new THREE.ConeGeometry(3.5, 3, 4).rotateY(Math.PI / 4);
    for (let i = 0; i < 7; i++) for (const side of [1, -1]) {    // buttress pavilions with green caps
      const z = -8 - i * 11.7;
      parts.add(4.2, 18.4, 4.2, side * 20.6, 11.4, z, 0xe2d1b0);
      parts.add(4.9, 0.7, 4.9, side * 20.6, 20.4, z, 0x1f7f68);
      put(mosque, cap, tileMat, side * 20.6, 22.2, z);
    }
    // Minaret
    const sm = matte({ map: shaft });
    put(mosque, new THREE.BoxGeometry(10, 60, 10), [sm, sm, stoneMat, stoneMat, sm, sm], 0, 32, 0);
    parts.add(11, 0.9, 11, 0, 62.3, 0, 0xd8c6a2);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) {       // stepped merlons
      const k = -4.6 + i * 1.84;
      parts.add(1.05, 1.9, 0.7, k, 63.6, s * 5, 0xe9dabc);
      parts.add(0.7, 1.9, 1.05, s * 5, 63.6, k, 0xe9dabc);
    }
    const top = sign(256, 512, (g, w, h) => {
      g.fillStyle = STONE; g.fillRect(0, 0, w, h);
      zellige(g, 0, 0, w, 64, 32);
      g.fillStyle = GREEN; g.fillRect(40, 100, w - 80, 190); lattice(g, 40, 100, w - 80, 190, 4, '#efe2c6', 10);
      g.fillStyle = '#4b3a26'; arch(g, w / 2, h - 30, 90, 170); g.fill();
    });
    const tm = matte({ map: top });
    put(mosque, new THREE.BoxGeometry(5.4, 11, 5.4), [tm, tm, stoneMat, stoneMat, tm, tm], 0, 68.2, 0);
    parts.add(6, 0.6, 6, 0, 73.9, 0, 0xd8c6a2);
    put(mosque, new THREE.SphereGeometry(2.3, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), tileMat, 0, 74.1, 0);
    [[0.95, 77], [0.7, 78.5], [0.48, 79.6]].forEach(([r, y]) => put(mosque, new THREE.SphereGeometry(r, 16, 12), gold, 0, y, 0));
    put(mosque, new THREE.CylinderGeometry(0.1, 0.16, 7, 8), gold, 0, 78, 0);
    // Arcades framing the esplanade
    const am = matte({ map: arcade });
    for (const [x, z, ry, l] of [[26, 40, 0, 60], [-38, 40, 0, 60], [-6, 74, Math.PI / 2, 60]]) {
      const b = put(mosque, new THREE.BoxGeometry(6, 7, l), [am, am, stoneMat, stoneMat, am, am], x, 5.4, z);
      b.rotation.y = ry;
      const r = put(mosque, hip(7, l + 1, 1.8, 3), tileMat, x, 8.9, z);
      r.rotation.y = ry;
    }
    parts.into(mosque);
    // Rocks and foam along the sea wall
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), matte({ color: 0x6b5f55 }), 240);
    const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9d6, transparent: true, opacity: 0.4 }), 70);
    const o = new THREE.Object3D();
    for (let i = 0; i < 240; i++) {
      const end = i % 4 === 0;
      o.position.set(end ? (rnd() - 0.5) * 62 : 29.5 + rnd() * 4.5, -0.3 + rnd() * 0.8, end ? -89 - rnd() * 4 : 78 - rnd() * 168);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); o.scale.setScalar(0.8 + rnd() * 1.5); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix);
    }
    for (let i = 0; i < 70; i++) {
      o.position.set(34.5 + rnd() * 2, -0.4, 78 - rnd() * 172); o.rotation.set(0, 0, 0); o.scale.set(1 + rnd() * 1.6, 0.22, 2 + rnd() * 3.4); o.updateMatrix(); foam.setMatrixAt(i, o.matrix);
    }
    rocks.frustumCulled = foam.frustumCulled = false;
    mosque.add(rocks, foam);

    /* The white city */
    const windowsTex = (cols, rows) => sign(256, 256, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      const a = w / cols, b = h / rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        g.fillStyle = (i * 7 + j * 5) % 11 === 0 ? '#ffc878' : (i + j * 3) % 4 ? '#7d8291' : '#5d6478';
        g.fillRect(i * a + a * 0.24, j * b + b * 0.28, a * 0.52, b * 0.46);
        g.fillStyle = 'rgba(90,80,70,.25)'; g.fillRect(i * a + a * 0.14, j * b + b * 0.8, a * 0.72, b * 0.07);
      }
    }, 4);
    const low = bulk(matte({ map: windowsTex(7, 4) })), mid = bulk(matte({ map: windowsTex(6, 9) })), high = bulk(matte({ map: windowsTex(7, 22) })), ground = bulk(matte());
    const whites = [0xf4ead9, 0xefe2cc, 0xfaf3e6, 0xe6d5bd, 0xf2e6d8, 0xddcbb4];
    ground.add(150, 3.4, 620, -142, 0.5, 20, 0xb7a58a);
    ground.add(3, 1.6, 620, -66.5, 2.4, 20, 0xe7dcc8);           // corniche wall
    for (let row = 0; row < 7; row++) for (let z = -270; z < 320; z += 9 + rnd() * 5) {
      const tall = rnd() > 0.9 && row > 1, h = tall ? 17 + rnd() * 11 : 5 + rnd() * 6 + row * 1.1;
      (tall || h > 12 ? mid : low).add(8 + rnd() * 5, h, 8 + rnd() * 5, -74 - row * 15 - rnd() * 6, h / 2 + 2, z, whites[Math.floor(rnd() * 6)], (rnd() - 0.5) * 0.16);
      if (rnd() > 0.55) ground.add(2.4, 1.8, 2.4, -74 - row * 15, h + 2.8, z, 0xd9cbb5); // rooftop rooms
    }
    // Twin Center
    for (const z of [66, 79]) {
      high.add(10, 41, 10, -128, 22.5, z, 0xe9e3dc, 0.5);
      ground.add(7.4, 3.4, 7.4, -128, 44.5, z, 0xcfc8c0, 0.5);
      ground.add(0.5, 7, 0.5, -128, 49, z, 0xbdb6ae);
    }
    high.add(11, 30, 11, -138, 17, 128, 0xdfd8d0, 0.2);
    high.add(10, 27, 12, -132, 15.5, -96, 0xe7dfd4, -0.2);
    low.into(city); mid.into(city); high.into(city);
    // Palms along the corniche
    const palms = 46, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 5.4, 6), matte({ color: 0x6d5540 }), palms);
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(2, 1.5, 7, 1, true), matte({ color: 0x3f6b4a, side: THREE.DoubleSide }), palms);
    for (let i = 0; i < palms; i++) {
      const z = -230 + i * 10.6 + rnd() * 3;
      o.rotation.set(0, rnd() * 3, 0); o.scale.setScalar(0.85 + rnd() * 0.4);
      o.position.set(-69.5, 5, z); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      o.position.y = 7.8; o.updateMatrix(); crown.setMatrixAt(i, o.matrix);
    }
    trunk.frustumCulled = crown.frustumCulled = false;
    city.add(trunk, crown);

    /* Port of Casablanca */
    const port = bulk(matte({ roughness: 0.6, metalness: 0.15 }));
    const PX = -14;
    port.add(46, 3.6, 150, PX - 22, 0.6, 150, 0x8c8a88);         // container terminal
    port.add(5, 3, 128, 26, 0.3, 112, 0x8a7f72);                 // breakwater
    port.add(3.2, 1.6, 128, 26, 2.4, 112, 0xb3a795);
    put(city, new THREE.CylinderGeometry(1.1, 1.6, 9, 14), matte({ color: 0xf6efe2 }), 26, 7.5, 50);
    put(city, new THREE.CylinderGeometry(1.25, 1.25, 1.6, 14), matte({ color: 0xb6392b }), 26, 12.6, 50);
    put(city, new THREE.SphereGeometry(0.75, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), 26, 14, 50);
    const colors = [0xa63d2f, 0xc99a2e, 0x1f5f68, 0x2c4683, 0xe2d8c0, 0x3c7690, 0x7a3040];
    for (let z = 84; z < 220; z += 6.4) for (let r = 0; r < 4; r++) for (let t = 0, n = 2 + Math.floor(rnd() * 4); t < n; t++) port.add(2.3, 2.3, 5.9, PX - 15 - r * 2.7, 3.6 + t * 2.35, z, colors[Math.floor(rnd() * 7)]);
    for (const [z, up] of [[88, 0], [108, 1], [128, 0], [150, 0], [174, 1]]) {   // ship-to-shore cranes
      const C = 0x2f63a0, W = 0xe9e6df, b = (w, h, d, x, y, dz, c = C, rx = 0) => port.add(w, h, d, PX + x, y, z + dz, c, 0, rx);
      for (const x of [-1, -11]) for (const dz of [-5, 5]) b(0.9, 27, 0.9, x, 15.5, dz);
      for (const x of [-1, -11]) { b(0.8, 0.9, 10.5, x, 12, 0); b(1, 1.2, 10.5, x, 28.6, 0); }
      for (const dz of [-5, 5]) b(10.5, 0.8, 0.8, -6, 18, dz);
      b(22, 1.4, 1.1, -11, 30, -1.3); b(22, 1.4, 1.1, -11, 30, 1.3);
      b(4, 3.2, 4.4, -13, 32.4, 0, W);
      b(0.9, 13, 0.9, -2, 36, -1.3); b(0.9, 13, 0.9, -2, 36, 1.3); b(0.9, 0.9, 3.4, -2, 42.4, 0);
      if (up) { b(1.2, 27, 1, 3.5, 43, -1.3, W); b(1.2, 27, 1, 3.5, 43, 1.3, W); } else { b(28, 1.3, 1, 13, 30, -1.3, W); b(28, 1.3, 1, 13, 30, 1.3, W); b(2.2, 2, 2.4, 12, 28.4, 0, 0xf2c14a); }
    }
    // A ship at berth
    port.add(11, 6, 62, PX + 11, 2.6, 128, 0x7c2b28); port.add(11.2, 2.4, 62.4, PX + 11, 6, 128, 0x1d2c4c);
    port.add(9, 11, 6, PX + 11, 12, 152, 0xf1ebde);
    for (let z = 101; z < 146; z += 6.3) for (let r = 0; r < 4; r++) for (let t = 0; t < 3; t++) port.add(2.3, 2.3, 5.9, PX + 7.4 + r * 2.4, 8.4 + t * 2.35, z, colors[Math.floor(rnd() * 7)]);
    port.into(city); ground.into(city);
  }

  /* ================= World: a satellite globe that unrolls into a flat map ================= */
  const gScene = new THREE.Scene();
  gScene.background = new THREE.Color(0x050a1a);
  const gCam = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const globe = new THREE.Group();
  gScene.add(globe);
  const WEST = -30, FW = 5.2; // the flat map is cut in the Atlantic, so every route from China stays in one piece
  const toVec = (lat, lon, r = 1) => {
    const a = degToRad(lat), b = degToRad(lon);
    return V(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)).multiplyScalar(r);
  };
  const toFlat = (lat, lon, z = 0) => V(((lon - WEST) / 360 - 0.5) * FW, (lat / 360) * FW - 0.16, z);
  const place = (target, lat, lon, lift, m) => target.copy(toVec(lat, lon, 1 + lift)).lerp(toFlat(lat, lon, lift), m);
  const uFlat = { value: 0 };
  const world = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 160, 80), new THREE.ShaderMaterial({
    uniforms: { uDay: { value: null }, uData: { value: null }, uReady: { value: 0 }, uFlat },
    vertexShader: `uniform float uFlat; varying vec2 vU; varying vec2 vS; varying vec3 vN, vV;
      void main(){
        vS = uv;
        float lon = radians(${WEST.toFixed(1)} + 360. * uv.x), lat = (uv.y - .5) * 3.14159265;
        vec3 s = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
        vec3 f = vec3((uv.x - .5) * ${FW.toFixed(1)}, (uv.y - .5) * ${(FW / 2).toFixed(1)} - .16, 0.);
        vU = vec2((${WEST.toFixed(1)} + 360. * uv.x + 180.) / 360., uv.y);
        vec4 p = modelViewMatrix * vec4(mix(s, f, uFlat), 1.);
        vN = normalize(normalMatrix * mix(s, vec3(0., 0., 1.), uFlat)); vV = normalize(-p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform sampler2D uDay, uData; uniform float uReady, uFlat; varying vec2 vU, vS; varying vec3 vN, vV;
      void main(){
        vec3 day = mix(vec3(.01, .03, .09), pow(texture2D(uDay, vU).rgb, vec3(2.2)) * 1.75, uReady);
        vec3 d = texture2D(uData, vU).rgb * uReady;
        vec2 e = vec2(1. / 2048., 1. / 1024.) * 1.2;
        float relief = (texture2D(uData, vU - vec2(e.x, -e.y)).r - texture2D(uData, vU + vec2(e.x, -e.y)).r) * (1. - d.g) * uReady;
        vec3 n = normalize(vN), v = normalize(vV), sun = normalize(vec3(-.12, .38, .92));
        float l = dot(n, sun), round = 1. - uFlat;
        float light = mix(smoothstep(-.12, .75, l), .78, uFlat);
        vec3 c = day * (light * 1.15 + .02) * (1. + relief * 2.4);
        c += vec3(1., .72, .36) * pow(d.b, 1.6) * 1.5 * (1. - smoothstep(.05, .5, l)) * round;
        c += vec3(1., .86, .62) * pow(max(dot(reflect(-sun, n), v), 0.), 28.) * d.g * .28 * round;
        float rim = pow(1. - max(dot(n, v), 0.), 3.2);
        c = mix(c, vec3(.16, .36, .85) * (.25 + light), rim * .7 * round);
        // The flat map melts into the page at its edges and leaves out the poles
        float edge = smoothstep(0., .035, vS.x) * smoothstep(1., .965, vS.x) * smoothstep(.18, .235, vS.y) * smoothstep(.965, .9, vS.y);
        c = mix(c, vec3(.0015, .003, .0103), (1. - edge) * uFlat);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`
  }));
  world.frustumCulled = false;
  globe.add(world);
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.05, 96, 64), new THREE.ShaderMaterial({
    uniforms: { uFlat }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uFlat; varying vec3 vN, vV; void main(){ float f = clamp(-dot(normalize(vN), normalize(vV)), 0., 1.);
      gl_FragColor = vec4(vec3(.22, .48, 1.) * pow(f, 3.) * 16. * pow(1. - uFlat, 4.), 1.);
      #include <colorspace_fragment>
    }`
  }));
  gScene.add(air);

  // Points: a solid dot with a ring, readable on land and sea
  const dotMap = sign(64, 64, (g) => {
    g.fillStyle = 'rgba(4,8,26,.85)'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 19, 0, 7); g.fill();
  });
  const point = (color, size, map = dotMap, add = false) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.scale.setScalar(size);
    s.userData.size = size;
    s.renderOrder = 3;
    globe.add(s);
    return s;
  };
  const portDots = PORTS.map((p) => ({ p, s: point(0xffffff, 0.05) }));
  const fromDot = point(0xff8a5b, 0.07);
  const runner = point(0xffffff, 0.15, glow, true);

  // Real imagery and the routes are prepared shortly before the section comes into view
  const routes = {};
  let asked = false;
  function loadEarth() {
    if (asked) return;
    asked = true;
    for (const from of ['ningbo', 'guangzhou']) for (const p of PORTS) {
      const path = route(from, p.id);
      const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 170, r, 5);
      const geo = tube(path.map(([a, b]) => toVec(a, b, 1.008)), 0.0042);
      geo.morphAttributes.position = [tube(path.map(([a, b]) => toFlat(a, b, 0.008)), 0.0066).attributes.position];
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf2cf7a, transparent: true, opacity: 0.5, depthWrite: false }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 1;
      globe.add(mesh);
      routes[`${from}-${p.id}`] = { mesh, path, from, port: p.id, count: geo.index.count };
    }
    setRoute(G.hub, G.port);
    const loader = new THREE.TextureLoader();
    const big = !small && renderer.capabilities.maxTextureSize >= 4096;
    Promise.all([loader.loadAsync(big ? '/assets/earth-day.jpg' : '/assets/earth-day-small.jpg'), loader.loadAsync('/assets/earth-data.jpg')]).then(([day, data]) => {
      for (const t of [day, data]) { t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; }
      world.material.uniforms.uDay.value = day;
      world.material.uniforms.uData.value = data;
      world.material.uniforms.uReady.value = 1;
      dirty = true;
    }).catch((err) => console.warn('Earth imagery unavailable:', err));
  }

  const mapArea = document.getElementById('mapArea');
  const G = { hub: 'yiwu', port: 'rotterdam', view: 'map', m: 0, lat: 22, lon: 70, tLat: 22, tLon: 70, start: 0, drag: null };
  function setRoute(hub, port) {
    G.hub = hub; G.port = port;
    const from = HUBS[hub].port;
    for (const r of Object.values(routes)) {
      const on = r.port === port;
      r.mesh.visible = r.from === from;
      r.mesh.material.color.set(on ? 0xff7d45 : 0xf2cf7a);
      r.mesh.material.opacity = on ? 1 : 0.42;
      r.mesh.renderOrder = on ? 2 : 1;
      r.mesh.geometry.setDrawRange(0, Infinity);
    }
    portDots.forEach(({ p, s }) => { s.material.color.set(p.id === port ? 0xffc53d : 0xffffff); s.userData.size = p.id === port ? 0.08 : 0.05; });
    // On the globe, turn so that the middle of the route faces the reader
    const path = route(from, port), mid = path[Math.floor(path.length / 2)];
    G.tLat = clamp(mid[0] + 8, -30, 40); G.tLon = mid[1];
    while (G.tLon - G.lon > 180) G.tLon -= 360;
    while (G.tLon - G.lon < -180) G.tLon += 360;
    G.start = clock;
    dirty = true;
  }
  function setView(view) { G.view = view; mapArea.classList.toggle('turn', view === 'globe'); dirty = true; }
  mapArea.addEventListener('pointerdown', (e) => {
    if (G.view !== 'globe') return;
    G.drag = [e.clientX, e.clientY, G.lon, G.lat];
    mapArea.setPointerCapture(e.pointerId);
  });
  mapArea.addEventListener('pointermove', (e) => {
    if (!G.drag) return;
    G.tLon = G.drag[2] - (e.clientX - G.drag[0]) * 0.4;
    G.tLat = clamp(G.drag[3] + (e.clientY - G.drag[1]) * 0.25, -60, 70);
    dirty = true;
  });
  for (const ev of ['pointerup', 'pointercancel']) mapArea.addEventListener(ev, () => { G.drag = null; });
  const names = [...document.querySelectorAll('#mapLabels [data-port]')].map((el) => [el, PORTS.find((p) => p.id === el.dataset.port)]);
  const fromLabel = document.getElementById('fromLabel');

  /* ================= Layout and loop ================= */
  const voyage = document.getElementById('voyage');
  const globeEl = document.getElementById('reseau');
  const stages = [...voyage.querySelectorAll('.stage')];
  let marks = [], W = 1, H = 1, clock = 0, last = 0, u = 0, side = 1, dirty = true, running = false, lost = false;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  function measure() {
    W = document.documentElement.clientWidth;
    H = canvas.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = gCam.aspect = W / H;
    camera.fov = W < H ? 62 : 48;
    const y = scrollY;
    marks = stages.map((s, i) => {
      const r = s.getBoundingClientRect();
      const mid = r.top + y + r.height / 2 - innerHeight / 2;
      return i === 0 ? 0 : i === stages.length - 1 ? Math.min(mid, voyage.offsetTop + voyage.offsetHeight - innerHeight) : mid;
    });
    dirty = true;
  }
  function stageAt(y) {
    if (y <= marks[0]) return 0;
    for (let i = 1; i < marks.length; i++) if (y < marks[i]) return i - 1 + (y - marks[i - 1]) / (marks[i] - marks[i - 1]);
    return marks.length - 1;
  }
  const pos = V(0, 0, 0), look = V(0, 0, 0), tmp = V(0, 0, 0), mat = new THREE.Matrix4();
  const mix = (target, pair, k) => target.copy(pair[0]).lerp(pair[1], k);

  function drawVoyage() {
    let i = 1;
    while (i < KEYS.length - 1 && u > KEYS[i][0]) i++;
    const a = KEYS[i - 1], b = KEYS[i];
    const k = smoothstep(u, a[0], b[0]);
    pos.lerpVectors(a[1], b[1], k);
    look.lerpVectors(a[2], b[2], k);
    if (W < H && u < 0.3) pos.z += 7 * (1 - u / 0.3);
    if (W < 820) look.y += 15 * smoothstep(u, 4.4, 5);
    pos.x += mouse.sx * 1.6; pos.y = Math.max(3, pos.y - mouse.sy * 0.9);
    camera.position.copy(pos);
    camera.lookAt(look);

    // Keep the subject clear of the text
    const j = Math.min(Math.floor(u), stages.length - 2);
    const s0 = +stages[j].dataset.side, s1 = +stages[j + 1].dataset.side;
    side = lerp(s0, s1, smoothstep(u - j, 0.2, 0.8)) * (document.documentElement.dir === 'rtl' ? -1 : 1);
    if (W >= 820) camera.setViewOffset(W, H, -side * W * 0.2, 0, W, H);
    else camera.setViewOffset(W, H, 0, H * (0.17 * Math.abs(side) - 0.09 * (1 - Math.abs(side))), W, H);
    camera.updateProjectionMatrix();

    const open = smoothstep(u, 0.04, 0.5);
    leaves.forEach(([h, s]) => { h.rotation.y = s * (0.1 + open * 1.75) * -1; });
    gate.visible = u < 1.35;
    gateGlow.visible = u < 0.75;
    gateGlow.material.opacity = 0.55 * (1 - smoothstep(u, 0.25, 0.7));
    gateLight.intensity = 150 + open * 40;
    ribbons.visible = u < 1.7;
    const fade = 1 - smoothstep(u, 1.1, 1.6);
    ribbons.children.forEach((r) => { r.material.uniforms.uFade.value = fade; });

    const load = lerp(0.24, 1.12, smoothstep(u, 1.4, 3.35));
    for (let n = 0; n < total; n++) {
      const c = slots[n];
      const f = clamp((load - c.at) / 0.1, 0, 1);
      const e = 1 - Math.pow(1 - f, 3);
      if (f <= 0) mat.makeScale(0, 0, 0);
      else mat.makeTranslation(c.x, c.y + (1 - e) * 13, c.z);
      boxes.setMatrixAt(n, mat);
    }
    boxes.instanceMatrix.needsUpdate = true;
    named.forEach((l, i) => {
      boxes.getMatrixAt(l.n, mat);
      labels.setMatrixAt(i, mat.multiply(faces[l.turn]));
    });
    labels.instanceMatrix.needsUpdate = true;

    const sc = smoothstep(u, 1.5, 1.8) * (1 - smoothstep(u, 2.3, 2.6));
    scan.visible = sc > 0.01;
    scan.position.x = lerp(-15, 13, reduced.matches ? 0.3 : 0.5 + 0.5 * Math.sin(clock * 1.1));
    scanMat.opacity = sc;
    veil.material.opacity = 0.13 * sc;
    scanLight.intensity = 260 * sc;

    const T = smoothstep(u, 3.3, 5);
    U.uTravel.value = T * 330;
    quay.position.x = T * 420;
    quay.visible = T < 0.75;
    city.position.set(-150 - (1 - T) * 520, 0, 0);
    city.visible = T > 0.3;
    ship.position.y = Math.sin(clock * 0.7) * 0.22 - 0.2;
    ship.rotation.set(Math.sin(clock * 0.5) * 0.012, 0, Math.sin(clock * 0.62) * 0.009);

    const fly = clamp((u - 3.35) / 1.9, 0, 1);
    plane.visible = fly > 0 && fly < 1;
    // Banked towards the viewer at sea, so the company name is in full view, then level over the city
    const level = smoothstep(u, 4.5, 4.95), phone = W < 820;
    plane.scale.setScalar(phone ? 1.05 : 1.5);
    plane.position.set(track(phone ? FLIGHT_PHONE : FLIGHT, u), (phone ? 16.5 : 23) + fly * 9 + level * (phone ? 13 : 9) + Math.sin(clock * 0.5) * 0.25, -8);
    plane.rotation.set(lerp(0.56, 0.14, level) + Math.sin(clock * 0.4) * 0.02, 0.04, -0.06);

    const dawn = smoothstep(u, 3.4, 4.85);
    U.uDawn.value = dawn;
    mix(U.uHorizon.value, TONE.horizon, dawn);
    mix(U.uZenith.value, TONE.zenith, dawn);
    mix(U.uDeep.value, TONE.deep, dawn);
    mix(U.uSheen.value, TONE.sheen, dawn);
    mix(key.color, TONE.key, dawn);
    mix(hemi.color, TONE.sky, dawn);
    scene.fog.color.copy(U.uHorizon.value);
    U.uLight.value.lerpVectors(nightDir, sunDir, dawn).normalize();
    key.position.copy(tmp.set(-20, 34, 40).lerp(V(-60, 30, 26), dawn));
    key.intensity = lerp(1.5, 2.6, dawn);
    hemi.intensity = lerp(1, 1.3, dawn);
    fill.intensity = 1.5 * smoothstep(u, 4.2, 4.9);
    scene.fog.density = lerp(0.0042, 0.0021, smoothstep(u, 4.1, 4.9));
    stars.material.opacity = 1 - smoothstep(dawn, 0.1, 0.7);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    renderer.render(scene, camera);
    return Math.round(lerp(1, 30, smoothstep(u, 3.35, 4.85)));
  }

  function drawGlobe(dt) {
    const a = mapArea.getBoundingClientRect(), narrow = W < 820;
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 3);
    const wantFlat = G.view === 'map' && a.top + a.height / 2 < innerHeight * 0.85 ? 1 : 0;
    G.m = reduced.matches ? wantFlat : clamp(G.m + Math.sign(wantFlat - G.m) * dt * 0.75, 0, 1);
    const m = smoothstep(G.m, 0, 1);
    uFlat.value = m;
    air.visible = m < 0.9;
    G.lat += (G.tLat - G.lat) * k;
    G.lon += (G.tLon - G.lon) * k;
    const turn = THREE.MathUtils.euclideanModulo(G.lon + 180, 360) - 180;
    globe.rotation.set(degToRad(G.lat) * (1 - m), -degToRad(turn) * (1 - m), 0);

    // Fit the map, or the globe, inside its area of the page
    const t = Math.tan(degToRad(17));
    const flat = (H * FW) / (2 * t * a.width * (narrow ? 1.06 : 1.02));
    const ball = ((H * 2.1) / (2 * t * a.height * 0.96)) * 1.02;
    gCam.position.z = lerp(ball, flat, m);
    gCam.setViewOffset(W, H, W / 2 - (a.left + a.width / 2), H / 2 - (a.top + a.height / 2), W, H);
    gCam.updateProjectionMatrix();
    globe.updateMatrixWorld();
    gCam.updateMatrixWorld();

    const px = (2 * t * gCam.position.z) / H; // size of one pixel, to keep points the same size on screen
    const size = (s, v) => s.scale.setScalar(v * 260 * px * (narrow ? 0.8 : 1));
    for (const { p, s } of portDots) { place(s.position, p.at[0], p.at[1], 0.012, m); size(s, s.userData.size); }
    place(fromDot.position, ...HUBS[G.hub].at, 0.014, m);
    size(fromDot, 0.07);

    const R = routes[`${HUBS[G.hub].port}-${G.port}`];
    runner.visible = !!R;
    if (R) {
      const age = clock - G.start, n = R.path.length - 1;
      const draw = reduced.matches ? 1 : clamp(age / 2.2, 0, 1);
      R.mesh.geometry.setDrawRange(0, Math.floor((R.count * draw) / 30) * 30);
      const at = (reduced.matches ? 0.5 : draw < 1 ? draw : ((age - 2.2) / 11) % 1) * n, i = Math.min(n - 1, Math.floor(at));
      place(runner.position, lerp(R.path[i][0], R.path[i + 1][0], at - i), lerp(R.path[i][1], R.path[i + 1][1], at - i), 0.014, m);
      size(runner, 0.15);
      for (const r of Object.values(routes)) if (r.mesh.visible) r.mesh.morphTargetInfluences[0] = m;
    }
    const write = (el, lat, lon, side) => {
      place(tmp, lat, lon, 0, m).applyMatrix4(globe.matrixWorld);
      const front = m > 0.5 || tmp.dot(gCam.position) > 1.05;
      tmp.project(gCam);
      const x = (tmp.x * 0.5 + 0.5) * W, y = (0.5 - tmp.y * 0.5) * H, w = el.offsetWidth, h = el.offsetHeight;
      el.style.opacity = front && y > a.top - 20 && y < a.bottom + 20 ? 1 : 0;
      const left = side === 'left' ? x - w - 11 : side === 'below' ? x - w / 2 : x + 11;
      const top = side === 'below' ? y + 11 : y - h / 2;
      el.style.transform = `translate(${clamp(left, 6, Math.max(6, W - w - 6)).toFixed(1)}px, ${top.toFixed(1)}px)`;
    };
    for (const [el, p] of names) if (!p.minor || p.id === G.port) write(el, p.at[0], p.at[1], p.label); else el.style.opacity = 0;
    write(fromLabel, ...HUBS[G.hub].at, 'right');
    renderer.render(gScene, gCam);
  }

  let mode = '';
  // Lower the 3D resolution in steps when the device cannot keep up
  let slow = 0, seen = 0;
  function adapt(ms) {
    if (ms > 200) return;
    seen++;
    if (ms > 22) slow++;
    if (seen < 45) return;
    if (slow > 25 && ratio > 0.75) {
      ratio = Math.max(0.75, ratio * 0.8);
      renderer.setPixelRatio(ratio);
      canvas.dataset.ratio = ratio.toFixed(2);
    }
    slow = seen = 0;
  }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    if (mode && !reduced.matches) adapt(now - last);
    last = now;
    if (!reduced.matches) clock += dt;
    U.uTime.value = clock;
    const target = stageAt(scrollY);
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 5.5);
    const moved = Math.abs(target - u) > 0.0004;
    u = clamp(u + (target - u) * ease, 0, stages.length - 1);
    mouse.sx += (mouse.x - mouse.sx) * ease * 0.5;
    mouse.sy += (mouse.y - mouse.sy) * ease * 0.5;
    const v = voyage.getBoundingClientRect(), g = globeEl.getBoundingClientRect();
    const next = v.bottom > 0 ? 'voyage' : g.top < innerHeight && g.bottom > 0 ? 'globe' : '';
    if (next !== mode) {
      if (next === 'globe') G.start = clock;
      if (mode === 'globe') [...names.map(([el]) => el), fromLabel].forEach((el) => { el.style.opacity = 0; });
      if (next !== 'voyage') onVoyage(u, 30, false);
      mode = next;
      dirty = true;
    }
    if (g.top < innerHeight * 2.5) loadEarth();
    if (!mode || lost) return;
    if (reduced.matches && !moved && !dirty) return;
    dirty = false;
    if (mode === 'voyage') onVoyage(u, drawVoyage(), v.bottom > innerHeight * 0.6);
    else drawGlobe(dt);
  }
  function wake() {
    const on = !document.hidden;
    if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!on) running = false;
  }

  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (e) => {
      if (reduced.matches) return;
      mouse.x = (e.clientX / innerWidth - 0.5) * 2;
      mouse.y = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
  }
  if (reduced.matches) addEventListener('scroll', () => { dirty = true; }, { passive: true });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; dirty = true; });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  measure();
  u = stageAt(scrollY);
  wake();
  // Prepare shaders and textures ahead of time, a few per pause, so later scenes appear without a stutter
  artReady.then(() => renderer.compileAsync(scene, camera)).then(() => {
    const queue = new Set();
    scene.traverse((m) => { for (const x of [m.material].flat()) if (x?.map) queue.add(x.map); });
    const list = [...queue];
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60));
    const next = () => { if (!list.length || lost) return; renderer.initTexture(list.pop()); idle(next); };
    idle(next);
  }).catch(() => {});
  return { setRoute, setView, measure };
}
