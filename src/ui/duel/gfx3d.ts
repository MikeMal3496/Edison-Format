// 3D table and GPU effects for duels (Three.js, loaded only when the "3D board" setting is on).
//
// Two WebGL layers around the existing DOM board, which still handles every click and rule:
//  - a backdrop under the mat: a lit table with drifting embers; the light leans toward whoever's turn it is
//  - an effects layer over the board (pixel space, clicks pass through): bursts, shockwaves, light
//    pillars, attack trails and shattering cards, all on the GPU
// The DOM board itself gets a gentle CSS perspective tilt (duel.css, .board-3d).
import * as THREE from 'three';

export interface Gfx3D {
  summon(el: Element | null | undefined, kind: 'normal' | 'special' | 'tribute' | 'synchro'): void;
  activate(el: Element | null | undefined, kind: 'spell' | 'trap' | 'monster'): void;
  attack(from: Element | null | undefined, to: Element | null | undefined): void;
  clash(el: Element | null | undefined): void;
  shatter(rect: DOMRect): void;
  damage(el: Element | null | undefined, amount: number): void;
  turn(mine: boolean): void;
  /** Stop and free everything. */
  dispose(): void;
}

const GOLD = new THREE.Color('#ffc46b');
const WHITE = new THREE.Color('#fff6e4');
const COLORS = {
  spell: new THREE.Color('#3ee0a0'),
  trap: new THREE.Color('#ff4fae'),
  monster: GOLD,
  synchro: new THREE.Color('#bfe8ff'),
  dmg: new THREE.Color('#ff3b3b'),
  me: new THREE.Color('#4f8dff'),
  opp: new THREE.Color('#ff5a4a'),
};

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const center = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const rectOf = (el: Element | null | undefined) => (el ? el.getBoundingClientRect() : null);

// ------------------------------------------------------------------ particles (one pooled buffer)

const MAX = 4000;

const P_VERT = /* glsl */ `
attribute float aSize;
attribute float aLife;
attribute vec3 aColor;
varying float vLife;
varying vec3 vColor;
uniform float uDpr;
void main() {
  vLife = aLife;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uDpr * (0.35 + 0.65 * aLife);
}`;
const P_FRAG = /* glsl */ `
varying float vLife;
varying vec3 vColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  if (r > 0.5) discard;
  float core = smoothstep(0.5, 0.0, r);
  float a = core * core * vLife;
  gl_FragColor = vec4(vColor * (0.6 + core), a);
}`;

const RING_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uT;
uniform vec3 uColor;
void main() {
  vec2 d = vUv - 0.5;
  float r = length(d) * 2.0;
  float edge = 1.0 - smoothstep(0.0, 0.07 + 0.1 * (1.0 - uT), abs(r - uT));
  float fill = (1.0 - smoothstep(0.0, uT, r)) * 0.18 * (1.0 - uT);
  float a = (edge * 1.6 + fill) * (1.0 - uT * uT);
  gl_FragColor = vec4(uColor * 1.4, a);
}`;
const PILLAR_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uT;
uniform vec3 uColor;
void main() {
  float x = abs(vUv.x - 0.5) * 2.0;
  float beam = pow(1.0 - x, 3.0);
  float fadeY = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float life = sin(3.14159 * clamp(uT, 0.0, 1.0));
  gl_FragColor = vec4(uColor * (1.0 + beam), beam * fadeY * life);
}`;
const UV_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

interface Timed {
  mesh: THREE.Mesh;
  t0: number;
  dur: number;
  tick(k: number): void;
}

// ------------------------------------------------------------------ backdrop shader

const FLOOR_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform vec3 uMe;
uniform vec3 uOpp;
uniform float uLean;
float grid(vec2 p) {
  vec2 g = abs(fract(p) - 0.5);
  return smoothstep(0.48, 0.5, max(g.x, g.y));
}
void main() {
  vec2 p = vUv - 0.5;
  float vig = 1.0 - smoothstep(0.2, 0.75, length(p * vec2(1.0, 1.3)));
  vec3 base = vec3(0.035, 0.04, 0.055);
  // light pools for each side; the side whose turn it is glows brighter
  float me = exp(-pow(length(p - vec2(0.0, -0.22)) * 3.2, 2.0)) * (0.55 + 0.45 * uLean);
  float op = exp(-pow(length(p - vec2(0.0, 0.22)) * 3.2, 2.0)) * (0.55 + 0.45 * (1.0 - uLean));
  vec3 col = base + uMe * me * 0.22 + uOpp * op * 0.16;
  // faint table grid with a slow sweep of light across it
  float sweep = smoothstep(0.08, 0.0, abs(fract(vUv.y * 0.5 - uTime * 0.04) - 0.5) - 0.38);
  col += vec3(0.9, 0.75, 0.5) * grid(p * 26.0) * (0.035 + 0.06 * sweep) * vig;
  gl_FragColor = vec4(col * (0.35 + 0.65 * vig), 1.0);
}`;

export function createGfx3D(opts: { backdropHost: HTMLElement; fxHost: HTMLElement; reduced: boolean }): Gfx3D {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  let disposed = false;
  let raf = 0;

  // ---------------- backdrop
  const back = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  back.setPixelRatio(Math.min(dpr, 1.25));
  back.domElement.className = 'gfx3d-back';
  opts.backdropHost.prepend(back.domElement);
  const bScene = new THREE.Scene();
  const bCam = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  bCam.position.set(0, -7.2, 9.5);
  bCam.lookAt(0, 0.4, 0);
  const floorU = {
    uTime: { value: 0 },
    uMe: { value: COLORS.me.clone() },
    uOpp: { value: COLORS.opp.clone() },
    uLean: { value: 1 },
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 22),
    new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: FLOOR_FRAG, uniforms: floorU }),
  );
  bScene.add(floor);
  // embers drifting up from the table
  const EMB = opts.reduced ? 0 : 160;
  const embPos = new Float32Array(EMB * 3);
  const embSeed = new Float32Array(EMB);
  for (let i = 0; i < EMB; i++) {
    embPos[i * 3] = (Math.random() - 0.5) * 16;
    embPos[i * 3 + 1] = (Math.random() - 0.5) * 10;
    embPos[i * 3 + 2] = Math.random() * 4;
    embSeed[i] = Math.random();
  }
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embMat = new THREE.PointsMaterial({ color: 0xffb56b, size: 0.06, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const embers = new THREE.Points(embGeo, embMat);
  bScene.add(embers);

  // ---------------- effects layer (pixel space, y down)
  const fx = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false });
  fx.setPixelRatio(dpr);
  fx.setClearColor(0x000000, 0);
  fx.domElement.className = 'gfx3d-fx';
  opts.fxHost.appendChild(fx.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, 1, -100, 100);

  const pos = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX);
  const life = new Float32Array(MAX);
  const decay = new Float32Array(MAX);
  const grav = new Float32Array(MAX);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute('aLife', new THREE.BufferAttribute(life, 1).setUsage(THREE.DynamicDrawUsage));
  const pMat = new THREE.ShaderMaterial({
    vertexShader: P_VERT,
    fragmentShader: P_FRAG,
    uniforms: { uDpr: { value: dpr } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  let alive = 0;

  function emit(x: number, y: number, vx: number, vy: number, c: THREE.Color, s: number, d: number, g = 0) {
    const i = cursor;
    cursor = (cursor + 1) % MAX;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = 0;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    size[i] = s;
    life[i] = 1;
    decay[i] = d;
    grav[i] = g;
    alive = Math.max(alive, 1);
  }
  function burst(x: number, y: number, n: number, c: THREE.Color, speed: number, sz = 10, g = 0) {
    const mixC = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      mixC.copy(c).lerp(WHITE, Math.random() * 0.5);
      emit(x, y, Math.cos(a) * v, Math.sin(a) * v, mixC, sz * (0.5 + Math.random()), 0.9 + Math.random() * 1.1, g);
    }
  }

  /** A big soft light: additive, so it reads as bloom around the hit. */
  function glow(x: number, y: number, c: THREE.Color, sz: number, d = 2.4) {
    emit(x, y, 0, 0, c.clone().multiplyScalar(0.32), Math.min(sz, 420), d);
  }
  /** Tint the whole screen for a moment (big hits). */
  function flash(c: THREE.Color, strength: number, dur = 0.35) {
    const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(quad, mat);
    m.position.set(w / 2, h / 2, -1);
    m.scale.set(w, h, 1);
    scene.add(m);
    timed.push({ mesh: m, t0: now(), dur, tick: (k) => (mat.opacity = strength * (1 - k) * (1 - k)) });
  }

  const timed: Timed[] = [];
  const quad = new THREE.PlaneGeometry(1, 1);
  function ring(x: number, y: number, radius: number, c: THREE.Color, dur = 0.6) {
    const u = { uT: { value: 0 }, uColor: { value: c.clone() } };
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: RING_FRAG, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.position.set(x, y, 0);
    m.scale.set(radius * 2, radius * 2, 1);
    scene.add(m);
    timed.push({ mesh: m, t0: now(), dur, tick: (k) => (u.uT.value = 1 - Math.pow(1 - k, 3)) });
  }
  function pillar(x: number, y: number, w: number, c: THREE.Color, dur = 0.9) {
    const u = { uT: { value: 0 }, uColor: { value: c.clone() } };
    const m = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: PILLAR_FRAG, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    const H = window.innerHeight * 1.4;
    m.position.set(x, y - H / 2 + 40, 0);
    m.scale.set(w, -H, 1); // y-down camera: flip so the beam rises from the card
    scene.add(m);
    timed.push({ mesh: m, t0: now(), dur, tick: (k) => (u.uT.value = k) });
  }
  // shards for a shattered card: small triangles that spin and fall
  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.4, 0, 0.5, -0.3, 0, 0, 0.6, 0]), 3));
  function shards(r: DOMRect) {
    const n = 18;
    for (let k = 0; k < n; k++) {
      const mat = new THREE.MeshBasicMaterial({ color: k % 3 ? 0xd9c7a0 : 0xfff0d0, transparent: true, side: THREE.DoubleSide });
      const m = new THREE.Mesh(shardGeo, mat);
      const x = r.left + Math.random() * r.width;
      const y = r.top + Math.random() * r.height;
      const s = 8 + Math.random() * Math.min(26, r.width / 4);
      m.position.set(x, y, 0);
      m.scale.set(s, s, 1);
      const vx = (x - (r.left + r.width / 2)) * (2 + Math.random() * 3);
      let vy = -120 - Math.random() * 220;
      const spin = (Math.random() - 0.5) * 14;
      scene.add(m);
      let last = 0;
      timed.push({
        mesh: m,
        t0: now(),
        dur: 0.9 + Math.random() * 0.4,
        tick: (k) => {
          const dt = k - last;
          last = k;
          vy += 1400 * dt;
          m.position.x += vx * dt;
          m.position.y += vy * dt;
          m.rotation.z += spin * dt;
          mat.opacity = 1 - k * k;
        },
      });
    }
  }

  const now = () => performance.now() / 1000;
  let lean = 1;
  let leanTarget = 1;
  let lastT = now();
  let w = 0;
  let h = 0;
  let bw = 0;
  let bh = 0;

  function resize() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (W !== w || H !== h) {
      w = W;
      h = H;
      fx.setSize(w, h, false);
      cam.right = w;
      cam.bottom = h;
      cam.updateProjectionMatrix();
    }
    const host = opts.backdropHost;
    const BW = host.clientWidth;
    const BH = host.clientHeight;
    if (BW && BH && (BW !== bw || BH !== bh)) {
      bw = BW;
      bh = BH;
      back.setSize(bw, bh, false);
      bCam.aspect = bw / bh;
      bCam.updateProjectionMatrix();
    }
  }

  let backFrame = 0;
  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const t = now();
    const dt = Math.min(0.05, t - lastT);
    lastT = t;
    resize();
    // backdrop: 30 fps is plenty for a slow scene
    if ((backFrame++ & 1) === 0) {
      floorU.uTime.value = t;
      lean += (leanTarget - lean) * Math.min(1, dt * 3);
      floorU.uLean.value = lean;
      if (EMB) {
        for (let i = 0; i < EMB; i++) {
          embPos[i * 3 + 2] += dt * 2 * (0.3 + embSeed[i] * 0.5);
          embPos[i * 3] += Math.sin(t * 0.6 + embSeed[i] * 9) * dt * 0.15;
          if (embPos[i * 3 + 2] > 4.5) embPos[i * 3 + 2] = 0;
        }
        embGeo.attributes.position.needsUpdate = true;
      }
      back.render(bScene, bCam);
    }
    // effects: skip the draw entirely when nothing is alive
    let any = false;
    if (alive) {
      let live = 0;
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) continue;
        live++;
        life[i] -= decay[i] * dt;
        if (life[i] <= 0) {
          life[i] = 0;
          size[i] = 0;
          continue;
        }
        vel[i * 3 + 1] += grav[i] * dt;
        vel[i * 3] *= 1 - 2.2 * dt;
        vel[i * 3 + 1] *= 1 - 2.2 * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      }
      alive = live;
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aLife.needsUpdate = true;
      pGeo.attributes.aSize.needsUpdate = true;
      pGeo.attributes.aColor.needsUpdate = true;
      any = true;
    }
    for (let i = timed.length - 1; i >= 0; i--) {
      const e = timed[i];
      const k = Math.min(1, (t - e.t0) / e.dur);
      e.tick(k);
      if (k >= 1) {
        scene.remove(e.mesh);
        (e.mesh.material as THREE.Material).dispose();
        timed.splice(i, 1);
      }
    }
    if (any || timed.length || wasDrawing) {
      fx.render(scene, cam);
      wasDrawing = any || timed.length > 0; // one more clear after the last effect ends
    }
  }
  let wasDrawing = false;
  resize();
  raf = requestAnimationFrame(frame);

  return {
    summon(el, kind) {
      const r = rectOf(el);
      if (!r) return;
      const { x, y } = center(r);
      const big = Math.max(r.width, r.height);
      if (kind === 'synchro') {
        pillar(x, y, big * 1.3, COLORS.synchro, 1.1);
        ring(x, y, big * 1.1, COLORS.synchro, 0.7);
        window.setTimeout(() => ring(x, y, big * 1.6, WHITE, 0.8), 120);
        window.setTimeout(() => ring(x, y, big * 2.2, COLORS.synchro, 0.9), 240);
        burst(x, y, 220, COLORS.synchro, 1000, 16);
        glow(x, y, COLORS.synchro, big * 3.2, 1.4);
        flash(COLORS.synchro, 0.22, 0.5);
        return;
      }
      const c = kind === 'special' ? new THREE.Color('#ffd98f') : GOLD;
      ring(x, y, big * (kind === 'tribute' ? 1.6 : 1.1), c, 0.6);
      burst(x, y, kind === 'tribute' ? 160 : 90, c, kind === 'tribute' ? 850 : 560, 14);
      glow(x, y, c, big * (kind === 'tribute' ? 2.8 : 2), 2);
      if (kind === 'tribute') flash(GOLD, 0.12);
      if (kind === 'tribute') pillar(x, y, big, GOLD, 0.8);
    },
    activate(el, kind) {
      const r = rectOf(el);
      if (!r) return;
      const { x, y } = center(r);
      const c = COLORS[kind];
      ring(x, y, Math.max(r.width, r.height) * 1.2, c, 0.7);
      burst(x, y, 60, c, 420, 13);
      glow(x, y, c, Math.max(r.width, r.height) * 2.4, 1.8);
      // a rising swirl of motes
      for (let k = 0; k < 40; k++) emit(x + (Math.random() - 0.5) * r.width, y + r.height * 0.4, (Math.random() - 0.5) * 40, -150 - Math.random() * 200, c, 8, 1.2);
    },
    attack(from, to) {
      const a = rectOf(from);
      const b = rectOf(to);
      if (!a || !b) return;
      const p = center(a);
      const q = center(b);
      // a comet trail drawn over ~0.3 s
      const steps = 22;
      for (let k = 0; k <= steps; k++) {
        window.setTimeout(() => {
          const f = k / steps;
          const x = p.x + (q.x - p.x) * f;
          const y = p.y + (q.y - p.y) * f;
          for (let j = 0; j < 6; j++) emit(x, y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, j % 2 ? GOLD : WHITE, 20 - f * 6, 2.2);
          if (k % 3 === 0) glow(x, y, GOLD, 110, 3.2);
        }, k * 14);
      }
    },
    clash(el) {
      const r = rectOf(el);
      if (!r) return;
      const { x, y } = center(r);
      ring(x, y, Math.max(r.width, r.height) * 1.4, WHITE, 0.45);
      burst(x, y, 110, new THREE.Color('#ffe2a8'), 950, 13);
      glow(x, y, WHITE, Math.max(r.width, r.height) * 3, 2.6);
      flash(WHITE, 0.1, 0.2);
    },
    shatter(r) {
      const { x, y } = center(r);
      shards(r);
      burst(x, y, 80, new THREE.Color('#ffd2a0'), 560, 10, 600);
      glow(x, y, new THREE.Color('#ff9a5a'), Math.max(r.width, r.height) * 2.2, 2.4);
      ring(x, y, Math.max(r.width, r.height), new THREE.Color('#ff9a5a'), 0.5);
    },
    damage(el, amount) {
      const r = rectOf(el);
      if (!r) return;
      const { x, y } = center(r);
      const big = amount >= 2000;
      ring(x, y, big ? 260 : 150, COLORS.dmg, big ? 0.8 : 0.55);
      burst(x, y, big ? 160 : 70, COLORS.dmg, big ? 950 : 520, 14);
      glow(x, y, COLORS.dmg, big ? 380 : 220, 1.8);
      if (big) flash(COLORS.dmg, amount >= 4000 ? 0.3 : 0.2, 0.5);
    },
    turn(mine) {
      leanTarget = mine ? 1 : 0;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      for (const e of timed) (e.mesh.material as THREE.Material).dispose();
      timed.length = 0;
      pGeo.dispose();
      pMat.dispose();
      embGeo.dispose();
      embMat.dispose();
      quad.dispose();
      shardGeo.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      back.dispose();
      fx.dispose();
      back.domElement.remove();
      fx.domElement.remove();
    },
  };
}
