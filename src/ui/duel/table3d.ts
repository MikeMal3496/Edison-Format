// The 3D table under the duel board (Three.js).
//
// The DOM board (zones, cards, mats) stays the thing you click, so rules, drag, hover and tests are unchanged.
// It is tilted with a CSS perspective, and this module renders a WebGL camera that reproduces that CSS
// projection exactly, so the table drawn here lines up with the tilted DOM above it to the pixel:
//  - a felt table running past the mats, with a metal frame that reflects a studio environment
//  - a light strip in the frame and a spotlight that move to whoever's turn it is
//  - bloom, embers rising off the table, and short camera "punches" for big moments
// The CSS tilt and zoom are written from here each frame (one source of truth for both layers).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** CSS perspective distance (px) and the resting tilt of the table. */
const PERSP = 1500;
const TILT = 8;
const ME = new THREE.Color('#4f8dff');
const OPP = new THREE.Color('#ff5a4a');

export interface Table3D {
  frame(t: number, dt: number): void;
  turn(mine: boolean): void;
  /** A camera push-in: 0.4 for a tribute, 1 for a Synchro Summon or a huge hit. */
  punch(strength: number): void;
  dispose(): void;
}

function feltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const img = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const v = 118 + (Math.random() - 0.5) * 60;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  return t;
}

function roundedRect(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2;
  const y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const ease = (k: number) => 1 - Math.pow(1 - k, 3);

export function createTable(host: HTMLElement, mat: HTMLElement, opts: { reduced: boolean; dpr: number }): Table3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = 'gfx3d-back';
  host.prepend(renderer.domElement);
  host.style.perspective = `${PERSP}px`;
  host.style.perspectiveOrigin = '50% 8%';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07080b');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = true;

  // everything on the table lives in this group: origin at the mat's bottom-centre (the CSS transform-origin)
  const group = new THREE.Group();
  scene.add(group);

  const felt = feltTexture();
  const tableMat = new THREE.MeshStandardMaterial({ color: '#17181e', roughness: 0.92, metalness: 0, bumpMap: felt, bumpScale: 1.2 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tableMat);
  table.position.z = -2;
  group.add(table);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#1b1c22', metalness: 1, roughness: 0.26 });
  const stripMat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: ME.clone(), emissiveIntensity: 1, roughness: 0.4 });
  let frame: THREE.Mesh | null = null;
  let strip: THREE.Mesh | null = null;

  const hemi = new THREE.HemisphereLight('#c8d4ff', '#1a120c', 0.35);
  scene.add(hemi);
  const spot = new THREE.SpotLight('#ffffff', 0, 0, Math.PI / 5, 0.6, 0);
  group.add(spot);
  group.add(spot.target);
  const key = new THREE.DirectionalLight('#ffe9cc', 0.7);
  key.position.set(-400, 900, 900);
  scene.add(key);

  // embers
  const EMB = opts.reduced ? 0 : 140;
  const embPos = new Float32Array(EMB * 3);
  const embSeed = new Float32Array(EMB);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embMat = new THREE.PointsMaterial({ color: '#ffb56b', size: 3, sizeAttenuation: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const embers = new THREE.Points(embGeo, embMat);
  embers.frustumCulled = false;
  group.add(embers);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.4, 0.8);
  bloom.enabled = false; // glow off: it cost the most on laptops
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let Wc = 0;
  let Hc = 0;
  let Wm = 0;
  let Hm = 0;
  let mL = 0;
  let mT = 0;
  // camera state: tilt (deg) and zoom, with a punch tween on top
  let punchT0 = -1;
  let punchS = 0;
  let lean = 1;
  let leanTarget = 1;
  let lastCss = '';

  function rebuildTable() {
    table.geometry.dispose();
    table.geometry = new THREE.PlaneGeometry(Wm * 3.2, Hm * 3.2);
    table.position.set(0, Hm / 2, -2);
    frame?.geometry.dispose();
    strip?.geometry.dispose();
    if (frame) group.remove(frame);
    if (strip) group.remove(strip);
    const pad = Math.max(10, Wm * 0.012);
    const outer = roundedRect(Wm + pad * 6, Hm + pad * 6, pad * 3.4, 0, Hm / 2);
    outer.holes.push(roundedRect(Wm + pad * 1.2, Hm + pad * 1.2, pad * 1.4, 0, Hm / 2));
    frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(outer, { depth: pad * 0.9, bevelEnabled: true, bevelThickness: pad * 0.5, bevelSize: pad * 0.5, bevelSegments: 4, curveSegments: 10 }),
      frameMat,
    );
    frame.position.z = -pad * 0.9;
    group.add(frame);
    const so = roundedRect(Wm + pad * 2.6, Hm + pad * 2.6, pad * 2, 0, Hm / 2);
    so.holes.push(roundedRect(Wm + pad * 2.0, Hm + pad * 2.0, pad * 1.7, 0, Hm / 2));
    strip = new THREE.Mesh(new THREE.ShapeGeometry(so, 10), stripMat);
    strip.position.z = pad * 0.55;
    group.add(strip);
    for (let i = 0; i < EMB; i++) {
      embPos[i * 3] = (Math.random() - 0.5) * Wm * 1.6;
      embPos[i * 3 + 1] = -Hm * 0.3 + Math.random() * Hm * 1.6;
      embPos[i * 3 + 2] = Math.random() * 260;
      embSeed[i] = Math.random();
    }
  }

  function measure(): boolean {
    const wc = host.clientWidth;
    const hc = host.clientHeight;
    const wm = mat.offsetWidth;
    const hm = mat.offsetHeight;
    const ml = mat.offsetLeft;
    const mt = mat.offsetTop;
    if (!wc || !hc || !wm || !hm) return false;
    if (wc !== Wc || hc !== Hc) {
      Wc = wc;
      Hc = hc;
      renderer.setSize(Wc, Hc, false);
      composer.setSize(Wc, Hc);
      bloom.resolution.set(Wc / 2, Hc / 2);
    }
    if (wm !== Wm || hm !== Hm) {
      Wm = wm;
      Hm = hm;
      rebuildTable();
    }
    mL = ml;
    mT = mt;
    return true;
  }

  function view(t: number) {
    let tilt = TILT;
    let zoom = 1;
    if (punchT0 >= 0) {
      const k = (t - punchT0) / 0.9;
      if (k >= 1) punchT0 = -1;
      else {
        // in fast, settle slowly
        const amt = k < 0.25 ? ease(k / 0.25) : 1 - ease((k - 0.25) / 0.75);
        tilt -= 5 * punchS * amt;
        zoom += 0.045 * punchS * amt;
      }
    }
    return { tilt, zoom };
  }

  function place(tilt: number, zoom: number) {
    // CSS: the mat rotates about its bottom-centre, seen from the host's perspective origin
    const css = `rotateX(${tilt.toFixed(3)}deg) scale(${zoom.toFixed(4)})`;
    if (css !== lastCss) {
      mat.style.transformOrigin = '50% 100%';
      mat.style.transform = css;
      lastCss = css;
    }
    // the same projection in WebGL: host pixels = world units on the z = 0 plane, y flipped
    const Ex = Wc * 0.5;
    const Ey = Hc * 0.08;
    const n = 10;
    const f = 20000;
    camera.position.set(Ex, -Ey, PERSP);
    camera.rotation.set(0, 0, 0);
    camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective((0 - Ex) * (n / PERSP), (Wc - Ex) * (n / PERSP), Ey * (n / PERSP), (Ey - Hc) * (n / PERSP), n, f);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const Tx = mL + Wm / 2;
    const Ty = mT + Hm;
    group.position.set(Tx, -Ty, 0);
    group.rotation.set((-tilt * Math.PI) / 180, 0, 0);
    group.scale.set(zoom, zoom, 1);
  }

  let frameNo = 0;
  // auto quality: if frames run slow for a couple of seconds, drop bloom, then resolution
  let slowFor = 0;
  let quality = 1;
  function adapt(dt: number) {
    if (quality === 0) return;
    slowFor = dt > 0.034 ? slowFor + dt : Math.max(0, slowFor - dt * 0.5);
    if (slowFor < 2) return;
    slowFor = 0;
    quality--;
    if (quality === 1) bloom.enabled = false;
    else {
      renderer.setPixelRatio(1);
      Wc = 0; // force a resize at the new ratio
    }
  }
  return {
    frame(t, dt) {
      if (!measure()) return;
      adapt(dt);
      const v = view(t);
      place(v.tilt, v.zoom);
      // the table redraws at ~30 fps unless the camera is moving
      if (punchT0 < 0 && frameNo++ % 2) return;
      lean += (leanTarget - lean) * Math.min(1, dt * 2.5);
      const c = OPP.clone().lerp(ME, lean);
      stripMat.emissive.copy(c);
      stripMat.emissiveIntensity = 0.9 + Math.sin(t * 2.2) * 0.2;
      spot.color.copy(c).lerp(new THREE.Color('#ffffff'), 0.55);
      spot.intensity = 2.2;
      spot.position.set(0, lean > 0.5 ? Hm * 0.2 : Hm * 0.8, 900);
      spot.target.position.set(0, Hm * (0.25 + 0.5 * (1 - lean)), 0);
      if (EMB) {
        for (let i = 0; i < EMB; i++) {
          embPos[i * 3 + 2] += dt * 2 * (30 + embSeed[i] * 50);
          embPos[i * 3] += Math.sin(t * 0.7 + embSeed[i] * 9) * dt * 6;
          if (embPos[i * 3 + 2] > 300) embPos[i * 3 + 2] = 0;
        }
        embGeo.attributes.position.needsUpdate = true;
      }
      composer.render();
    },
    turn(mine) {
      leanTarget = mine ? 1 : 0;
    },
    punch(strength) {
      if (opts.reduced) return;
      punchS = Math.max(strength, punchT0 >= 0 ? punchS : 0);
      punchT0 = performance.now() / 1000;
    },
    dispose() {
      mat.style.transform = '';
      mat.style.transformOrigin = '';
      host.style.perspective = '';
      host.style.perspectiveOrigin = '';
      composer.dispose();
      envTex.dispose();
      pmrem.dispose();
      felt.dispose();
      tableMat.dispose();
      frameMat.dispose();
      stripMat.dispose();
      table.geometry.dispose();
      frame?.geometry.dispose();
      strip?.geometry.dispose();
      embGeo.dispose();
      embMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
