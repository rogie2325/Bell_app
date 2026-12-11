// The 3D scenes on the Bell Live slides. Every scene has the same glossy bell,
// hung from its crown so it swings like a real one, with different company
// around it. `ring()` swings it, sends out sound waves and wakes the rest.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const VIOLET = new THREE.Color('#7c3aed');
const CYAN = new THREE.Color('#06b6d4');
const INK = new THREE.Color('#12142a');
const PALE = new THREE.Color('#ede9fe');
const mix = (t) => VIOLET.clone().lerp(CYAN, Math.max(0, Math.min(1, t)));

const gloss = (opts) => new THREE.MeshPhysicalMaterial({ roughness: 0.2, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.62, ...opts });

// Colours a geometry violet (top left) to cyan (bottom right), like the logo.
function tint(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const p = geo.attributes.position;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const x = (p.getX(i) - min.x) / (max.x - min.x || 1);
    const y = (p.getY(i) - min.y) / (max.y - min.y || 1);
    mix(x * 0.45 + (1 - y) * 0.6).toArray(out, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

// A bell whose origin is its crown. Returns the group with its own pendulum.
function makeBell(size = 1, { tip = 0.34, sway = 1, phase = 0 } = {}) {
  const outer = [[0, 0], [0.2, -0.01], [0.4, -0.07], [0.56, -0.2], [0.65, -0.4], [0.69, -0.66], [0.73, -0.94], [0.81, -1.2], [0.95, -1.42], [1.1, -1.56], [1.13, -1.63], [1.09, -1.69]];
  const inner = [[1.0, -1.66], [0.86, -1.46], [0.72, -1.2], [0.64, -0.9], [0.58, -0.5], [0.42, -0.2], [0, -0.1]];
  const curve = (pts) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(56).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  const g = new THREE.Group();
  const shell = new THREE.Mesh(tint(new THREE.LatheGeometry([...curve(outer), ...curve(inner)], 72)), gloss({ vertexColors: true, side: THREE.DoubleSide, iridescence: 0.12, iridescenceIOR: 1.4 }));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.735, 0.022, 14, 72), gloss({ color: PALE }));
  band.rotation.x = Math.PI / 2; band.position.y = -0.94;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 18, 40), gloss({ color: VIOLET }));
  loop.position.y = 0.13;
  const clap = new THREE.Group();
  clap.position.y = -0.3;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 12), gloss({ color: VIOLET }));
  rod.position.y = -0.65;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), gloss({ color: CYAN }));
  ball.position.y = -1.42;
  clap.add(rod, ball);
  g.add(shell, band, loop, clap);
  g.scale.setScalar(size);
  let a = 0.5; let v = 0; let ca = -0.3; let cv = 0; let heat = 0;
  g.rotation.order = 'YXZ';
  g.userData.shell = shell;
  g.userData.hit = (power = 1) => { v += (v >= 0 ? 1 : -1) * 6.4 * power; cv -= 9 * power; heat = power; };
  g.userData.step = (dt, t) => {
    const s = t + phase;
    // a pendulum that never quite comes to rest: a light push in time with its
    // own swing keeps it swaying, and a ring throws it much further
    v += (-40 * a - 1.25 * v + Math.sin(s * 2.5) * 7.5 * sway) * dt; a += v * dt;
    cv += (-62 * (ca + a * 1.1) - 2 * cv) * dt; ca += cv * dt;
    ca = Math.max(-0.46, Math.min(0.46, ca));
    heat = Math.max(0, heat - dt * 1.1);
    // the metal shivers while it sounds
    const buzz = heat * heat * 0.05;
    g.rotation.z = a + Math.sin(t * 61) * buzz;
    // its mouth tips toward you and rolls round, so you see inside to the clapper
    g.rotation.x = -tip - Math.sin(s * 1.15) * 0.2 * sway + Math.cos(t * 53) * buzz;
    g.rotation.y = Math.sin(s * 0.8) * 0.55 * sway;
    clap.rotation.z = ca;
    clap.rotation.x = Math.sin(s * 2.1) * 0.12 * sway + tip * 0.45;
  };
  return g;
}

// See-through copies of a bell that follow it a moment late.
function makeEchoes(bell, count) {
  return Array.from({ length: count }, (_, i) => {
    const m = new THREE.Mesh(bell.userData.shell.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2 - i * 0.045, depthWrite: false }));
    m.scale.copy(bell.scale);
    m.rotation.order = 'YXZ';
    return m;
  });
}

function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose());
  });
}

// Scene kinds. Each adds to `root`, and returns { bells, update(dt, t, wake), ring() }.
const KINDS = {
  hero(root) {
    const bell = makeBell(1.55);
    root.add(bell);
    return { bells: [bell], update: (dt, t) => { bell.position.y = 1.3 + Math.sin(t * 1.4) * 0.1; } };
  },
  // a bell lagging behind itself, the way a shared screen does; a ring pulls the copies together
  lost(root) {
    const bell = makeBell(1.45, { sway: 1.25 });
    const echoes = makeEchoes(bell, 4);
    root.add(...echoes.slice().reverse(), bell);
    const past = [];
    let calm = 0;
    return {
      bells: [bell],
      ring: () => { calm = 1; },
      update: (dt, t) => {
        calm = Math.max(0, calm - dt * 0.3);
        bell.position.set(Math.sin(t * 0.9) * 0.75, 1.2 + Math.sin(t * 1.7) * 0.12, 0);
        past.push({ t, p: bell.position.clone(), r: bell.rotation.clone() });
        while (past.length > 2 && past[0].t < t - 1.6) past.shift();
        const late = 0.3 * (1 - Math.min(1, calm * 2));
        echoes.forEach((m, i) => {
          // the copies move in jumps, a few frames a second
          const want = late < 0.01 ? t : Math.floor((t - late * (i + 1)) * 7) / 7;
          const was = past.findLast?.((x) => x.t <= want) || past[0];
          m.position.copy(was.p); m.position.z -= 0.12 * (i + 1);
          m.rotation.copy(was.r);
        });
      },
    };
  },
  // three bells, one ring: what one person does, everyone gets
  devices(root) {
    const all = [makeBell(1.02), makeBell(0.58, { phase: 1.7 }), makeBell(0.58, { phase: 3.4 })];
    const at = [[0, 1.5, 0.3], [-2.05, 0.15, 0], [2.05, 0.15, 0]];
    root.add(...all);
    return {
      bells: all,
      update: (dt, t) => all.forEach((b, i) => b.position.set(at[i][0], at[i][1] + Math.sin(t * 1.3 + i * 1.9) * 0.14, at[i][2])),
    };
  },
  // a stair of discs; the bell hops up one step at a time
  steps(root, { count = 4 }) {
    const n = Math.max(2, Math.min(6, count));
    const spot = (i) => new THREE.Vector3(-2.2 + (4.4 * i) / (n - 1), -1.35 + (1.7 * i) / (n - 1), 0);
    const discs = Array.from({ length: n }, (_, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 56), gloss({ color: mix(i / (n - 1)) }));
      m.position.copy(spot(i));
      root.add(m);
      return m;
    });
    const bell = makeBell(0.62, { tip: 0.2, sway: 0.8 });
    root.add(bell);
    let at = 0; let from = 0; let k = 1; let rest = 0;
    const hop = () => { from = at; at = (at + 1) % n; k = 0; rest = 0; };
    return {
      bells: [bell],
      ring: () => { if (k >= 1) hop(); },
      update: (dt) => {
        if (k < 1) {
          k = Math.min(1, k + dt * 1.7);
          if (k === 1) discs[at].userData.dip = 1;
        } else { rest += dt; if (rest > 1.9) hop(); }
        const e = k * k * (3 - 2 * k);
        const p = spot(from).lerp(spot(at), e);
        bell.position.set(p.x, p.y + 1.16 + Math.sin(Math.PI * k) * (at === 0 ? 1.2 : 0.7), 0.1);
        discs.forEach((d, i) => {
          d.userData.dip = Math.max(0, (d.userData.dip || 0) - dt * 2.6);
          d.position.y = spot(i).y - Math.sin((d.userData.dip || 0) * Math.PI) * 0.1;
        });
      },
    };
  },
  // the presenter's tools circling the bell
  orbit(root, { count = 5 }) {
    const bell = makeBell(1.15);
    bell.position.y = 1.0;
    root.add(bell);
    const paths = [[2.35, 0.42], [2.75, -0.35]].map(([r, tilt]) => {
      const g = new THREE.Group();
      g.rotation.set(Math.PI / 2 - 0.32, tilt, 0);
      const line = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.28 }));
      g.add(line);
      root.add(g);
      return { g, r };
    });
    const balls = Array.from({ length: count }, (_, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), gloss({ color: mix(i / Math.max(1, count - 1)) }));
      paths[i % 2].g.add(m);
      return m;
    });
    let turn = 0; let boost = 0;
    return {
      bells: [bell],
      ring: () => { boost = 1; },
      update: (dt) => {
        boost = Math.max(0, boost - dt * 0.7);
        turn += dt * (0.4 + boost * 3.2);
        balls.forEach((m, i) => {
          const a = turn * (i % 2 ? -1 : 1) + (i / count) * Math.PI * 2;
          m.position.set(Math.cos(a) * paths[i % 2].r, Math.sin(a) * paths[i % 2].r, 0);
        });
      },
    };
  },
  // guests gathered round; they jump when it rings
  crowd(root) {
    const bell = makeBell(1, { tip: 0.22 });
    bell.position.y = 1.75;
    root.add(bell);
    const people = Array.from({ length: 5 }, (_, i) => {
      const g = new THREE.Group();
      const c = mix(i / 4);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 24), gloss({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.45) }));
      head.position.y = 0.68;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.32, 10, 28), gloss({ color: c }));
      body.position.y = 0.08;
      g.add(head, body);
      const a = (i - 2) * 0.52;
      g.position.set(Math.sin(a) * 2.6, -1.3, Math.cos(a) * 1.3 - 0.6);
      root.add(g);
      return { g, y: g.position.y, j: 0, wait: 0 };
    });
    return {
      bells: [bell],
      ring: () => people.forEach((p, i) => { p.wait = 0.08 + Math.abs(i - 2) * 0.09; }),
      update: (dt, t) => people.forEach((p, i) => {
        if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) p.j = 1; }
        p.j = Math.max(0, p.j - dt * 1.7);
        p.g.position.y = p.y + Math.sin(p.j * Math.PI) * 0.55 + Math.sin(t * 1.6 + i) * 0.025;
      }),
    };
  },
  // the AI agent that is coming: a friendly head with a bell on its antenna
  agent(root) {
    const head = new THREE.Group();
    head.position.y = -0.55;
    const skull = new THREE.Mesh(tint(new RoundedBoxGeometry(2.5, 1.85, 1.5, 8, 0.5)), gloss({ vertexColors: true }));
    const visor = new THREE.Mesh(new RoundedBoxGeometry(1.95, 1.05, 0.2, 8, 0.1), gloss({ color: INK, roughness: 0.12 }));
    visor.position.z = 0.72;
    const eyes = [-0.42, 0.42].map((x) => {
      const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.16, 8, 20), new THREE.MeshBasicMaterial({ color: '#a5f3fc' }));
      e.position.set(x, 0.02, 0.84);
      return e;
    });
    const ears = [-1, 1].map((s) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 36), gloss({ color: PALE }));
      m.rotation.z = Math.PI / 2; m.position.x = s * 1.32;
      return m;
    });
    const mast = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 12, 40, Math.PI), gloss({ color: VIOLET }));
    mast.position.y = 0.92; mast.scale.y = 2.75;
    const bell = makeBell(0.46, { tip: 0.1, sway: 0.7 });
    bell.position.set(0, 1.95, 0);
    head.add(skull, visor, ...eyes, ...ears, mast, bell);
    root.add(head);
    let happy = 0;
    return {
      bells: [bell],
      ring: () => { happy = 1; },
      update: (dt, t) => {
        happy = Math.max(0, happy - dt * 0.6);
        const blink = t % 3.6 < 0.14 ? 0.12 : 1;
        eyes.forEach((e) => { e.scale.y = Math.min(blink, 1 - Math.min(1, happy * 2) * 0.55); e.scale.x = 1 + Math.min(1, happy * 2) * 0.5; });
        head.rotation.y = Math.sin(t * 0.7) * 0.22;
        head.rotation.z = Math.sin(happy * Math.PI * 3) * 0.1;
        head.position.y = -0.55 + Math.sin(t * 1.2) * 0.06;
      },
    };
  },
};
export const SCENES = Object.keys(KINDS);

// `manual` (for videos): no animation loop; the caller moves time on with step(dt)
// and sets the drawing size with fixedRatio, so each frame comes out the same.
export function createBellScene(canvas, { kind = 'hero', count, still = false, onReady, manual = false, fixedRatio } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: manual });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  scene.environment = env;
  const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(-3, 5, 6);
  const rim = new THREE.DirectionalLight('#67e8f9', 1.3); rim.position.set(5, -1, 3);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const root = new THREE.Group();
  scene.add(root);
  const world = (KINDS[kind] || KINDS.hero)(root, { count });

  // sound waves: thin hoops that grow out of the bell and fade
  const waves = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 8, 96), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.userData.k = 2;
    scene.add(m);
    return m;
  });
  let wave = 0;
  const centre = new THREE.Vector3();
  const sendWaves = () => {
    const b = world.bells[0];
    b.getWorldPosition(centre);
    centre.y -= 0.85 * b.getWorldScale(new THREE.Vector3()).y;
    for (let i = 0; i < 3; i += 1) {
      const m = waves[wave]; wave = (wave + 1) % waves.length;
      m.position.copy(centre); m.position.z -= 0.4;
      m.userData.k = -i * 0.16; m.material.color.copy(mix(i / 2));
    }
  };

  const aim = { x: 0, y: 0 };
  const clock = new THREE.Clock();
  let raf = 0; let t = 0; let gone = false; let w = 0; let h = 0; let ratio = 0;
  let quiet = 0;
  const draw = (dt) => {
    t += dt;
    // left alone, it swings itself (without the chime) so it never looks parked
    quiet += dt;
    if (quiet > 4.5) { quiet = 0; world.bells.forEach((b) => b.userData.hit(0.5)); }
    // small steps keep the pendulum steady when frames are slow
    const n = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < n; i += 1) world.bells.forEach((b) => b.userData.step(dt / n, t));
    world.update?.(dt, t);
    root.rotation.y += (aim.x * 0.5 - root.rotation.y) * Math.min(1, dt * 5);
    root.rotation.x += (aim.y * 0.25 - root.rotation.x) * Math.min(1, dt * 5);
    waves.forEach((m) => {
      m.userData.k += dt * 0.95;
      const k = m.userData.k;
      m.visible = k > 0 && k < 1;
      if (!m.visible) return;
      const e = 1 - (1 - k) ** 2;
      m.scale.setScalar(0.7 + e * 2.5);
      m.material.opacity = (1 - k) * 0.6;
    });
    renderer.render(scene, camera);
  };
  const size = () => {
    const nw = canvas.clientWidth; const nh = canvas.clientHeight;
    if (!nw || !nh) return;
    // the slide is scaled to fit the window, so draw for the pixels really on screen
    // (checked every frame: the slide can grow after it appears)
    const onScreen = canvas.getBoundingClientRect().width / nw || 1;
    const nr = fixedRatio || Math.round(Math.max(0.5, Math.min(2, onScreen * (window.devicePixelRatio || 1) * 1.25)) * 20) / 20;
    if (nw === w && nh === h && nr === ratio) return;
    w = nw; h = nh; ratio = nr;
    renderer.setPixelRatio(nr);
    renderer.setSize(nw, nh, false);
    camera.aspect = nw / nh;
    // fit 6.4 x 4.6 units whatever the shape
    const half = Math.tan(THREE.MathUtils.degToRad(15));
    camera.position.z = Math.max(4.6 / 2 / half, 6.4 / 2 / half / camera.aspect) + 0.8;
    camera.updateProjectionMatrix();
  };
  const loop = () => {
    if (gone) return;
    size();
    if (w) draw(Math.min(0.05, clock.getDelta()));
    if (!still) raf = requestAnimationFrame(loop);
  };
  if (manual) size(); else loop();
  onReady?.();

  return {
    step(dt) { size(); if (w) draw(dt); },
    ring() {
      if (still) return; // reduced motion: the chime plays, nothing moves
      quiet = 0;
      world.bells.forEach((b, i) => b.userData.hit(i ? 0.8 : 1));
      world.ring?.();
      sendWaves();
    },
    aim(x, y) { aim.x = x; aim.y = y; },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      disposeTree(scene); disposeTree(room);
      env.dispose(); pmrem.dispose(); renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
