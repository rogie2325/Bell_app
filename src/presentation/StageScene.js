// Three.js stage that plays behind the call. One persistent particle field
// reacts to the presenter's voice; each cue swaps in its own visual.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const THEMES = {
  dark: {
    violet: new THREE.Color('#8b5cf6'), cyan: new THREE.Color('#22d3ee'), pink: new THREE.Color('#f472b6'),
    muted: new THREE.Color('#262a40'), core: 0x111827, node: 0x0f1020, grid: 0x1f2235,
    clear: 0x05060b, fog: 0.03, blending: THREE.AdditiveBlending, bloom: true,
    ambientOpacity: [0.45, 0.85], ambientSize: 0.08,
  },
  light: {
    violet: new THREE.Color('#7c3aed'), cyan: new THREE.Color('#0891b2'), pink: new THREE.Color('#db2777'),
    muted: new THREE.Color('#dde1ee'), core: 0xffffff, node: 0xffffff, grid: 0xd7dbe8,
    clear: 0xf6f7fb, fog: 0.022, blending: THREE.NormalBlending, bloom: false,
    ambientOpacity: [0.35, 0.6], ambientSize: 0.07,
  },
};
let C = THEMES.dark;
const ENTER = 1.1;
const EXIT = 0.7;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const now = () => performance.now() / 1000;

const materialsOf = (o) => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []);
function prepFade(group) {
  group.traverse((o) => materialsOf(o).forEach((m) => {
    if (m.userData.base === undefined) {
      m.userData.base = m.opacity ?? 1;
      m.transparent = true;
    }
  }));
}
function setAlpha(group, a) {
  group.traverse((o) => materialsOf(o).forEach((m) => { m.opacity = m.userData.base * a; }));
}
function disposeGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    materialsOf(o).forEach((m) => { m.map?.dispose(); m.dispose(); });
  });
}

function makeSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- icon discs ----------

// A round sprite with an icon. 'solid' = brand gradient fill, white icon;
// 'soft' = white disc with a colored ring and colored icon. Brand logos keep
// their own colors. The image loads async; the disc shows immediately.
function iconSprite(ctx, id, size, style = 'soft') {
  const C = ctx.palette;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (img) => {
    g.clearRect(0, 0, 256, 256);
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    if (style === 'solid') {
      const grd = g.createLinearGradient(20, 20, 236, 236);
      grd.addColorStop(0, `#${C.violet.getHexString()}`);
      grd.addColorStop(1, `#${C.cyan.getHexString()}`);
      g.fillStyle = grd;
      g.fill();
    } else {
      g.fillStyle = '#ffffff';
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = `#${C.violet.getHexString()}55`;
      g.stroke();
    }
    if (img) g.drawImage(img, 64, 64, 128, 128);
    tex.needsUpdate = true;
  };
  draw(null);
  const color = style === 'solid' ? '#ffffff' : `#${C.violet.getHexString()}`;
  const pending = ctx.iconImage?.(id || 'Sparkles', color);
  if (pending) Promise.resolve(pending).then((img) => { if (img) draw(img); });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

// ---------- cue visuals ----------

function buildTitle(cue, ctx) {
  const C = ctx.palette;
  const g = new THREE.Group();
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.25, 0.32, 240, 20, 2, 3),
    new THREE.MeshBasicMaterial({ color: C.violet, wireframe: true, opacity: 0.35 }),
  );
  const core = iconSprite(ctx, cue.icon, 1.55, 'solid');
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.012, 8, 220), new THREE.MeshBasicMaterial({ color: C.pink, opacity: 0.85 }));
  g.add(knot, core, halo);
  return {
    group: g,
    labels: [],
    update(t, dt, s) {
      knot.rotation.x += dt * 0.15 * s.speed;
      knot.rotation.y += dt * 0.22 * s.speed;
      const k = 1.55 * (1 + s.level * 0.3 + Math.sin(t * 1.6) * 0.03);
      core.scale.set(k, k, 1);
      halo.rotation.x = 1.2 + Math.sin(t * 0.4) * 0.2;
      halo.rotation.y = t * 0.3 * s.speed;
    },
  };
}

function buildStat(cue, ctx) {
  const C = ctx.palette;
  const pct = clamp01((cue.stat?.gauge ?? cue.stat?.value ?? 50) / 100);
  const N = 90;
  const R = 1.9;
  const g = new THREE.Group();
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < N; i++) {
    const ang = Math.PI / 2 - (i / N) * Math.PI * 2;
    p.set(Math.cos(ang) * R, Math.sin(ang) * R, 0);
    e.set(0, 0, ang - Math.PI / 2);
    q.setFromEuler(e);
    m.compose(p, q, one);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, C.muted);
  }
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.01, 6, 160), new THREE.MeshBasicMaterial({ color: C.cyan, opacity: 0.5 }));
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const badge = iconSprite(ctx, cue.icon, 1.1, 'solid');
  g.add(inst, inner, marker, badge);
  const tmp = new THREE.Color();
  return {
    group: g,
    labels: [],
    update(t, dt, s) {
      const lit = Math.floor(N * pct * ease(s.age / 1.8));
      for (let i = 0; i < N; i++) {
        if (i < lit) tmp.copy(C.violet).lerp(C.cyan, i / Math.max(1, N * pct)).multiplyScalar(1 + s.level * 0.9);
        else tmp.copy(C.muted);
        inst.setColorAt(i, tmp);
      }
      inst.instanceColor.needsUpdate = true;
      const ang = Math.PI / 2 - (lit / N) * Math.PI * 2;
      marker.position.set(Math.cos(ang) * (R + 0.4), Math.sin(ang) * (R + 0.4), 0);
      inner.rotation.z = -t * 0.3 * s.speed;
      const bk = 1.1 * (1 + s.level * 0.25);
      badge.scale.set(bk, bk, 1);
      g.rotation.y = Math.sin(t * 0.3) * 0.25 * s.speed;
    },
  };
}

function buildBars(cue, ctx) {
  const C = ctx.palette;
  const items = cue.items || [];
  const max = Math.max(1e-6, ...items.map((i) => i.value));
  const g = new THREE.Group();
  g.rotation.set(-0.12, -0.45, 0);
  const gap = 1.05;
  const x0 = -((items.length - 1) * gap) / 2;
  const base = -1.6;
  const H = 3.2;
  const floor = new THREE.GridHelper(8, 16, C.violet, C.grid);
  floor.position.y = base;
  floor.material.opacity = 0.35;
  g.add(floor);
  const geo = new THREE.BoxGeometry(0.6, 1, 0.6);
  geo.translate(0, 0.5, 0);
  const bars = items.map((it, i) => {
    const color = it.accent ? C.cyan : C.violet;
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: it.accent ? 0.55 : 0.25, metalness: 0.2, roughness: 0.4 });
    const mesh = new THREE.Mesh(geo, mat);
    const x = x0 + i * gap;
    mesh.position.set(x, base, 0);
    mesh.scale.y = 0.001;
    g.add(mesh);
    return {
      mesh, mat, accent: it.accent,
      target: (it.value / max) * H,
      delay: 0.15 + i * 0.18,
      top: { el: ctx.label(it.display ?? String(it.value), 'value'), pos: new THREE.Vector3(x, base, 0), w: 0 },
      bottom: { el: ctx.label(it.label, 'caption'), pos: new THREE.Vector3(x, base - 0.4, 0.3) },
    };
  });
  return {
    group: g,
    labels: bars.flatMap((b) => [b.top, b.bottom]),
    update(t, dt, s) {
      bars.forEach((b) => {
        const k = ease((s.age - b.delay) / 1.1);
        const h = Math.max(0.001, b.target * k);
        b.mesh.scale.y = h;
        b.top.pos.y = base + h + 0.32;
        b.top.w = k;
        b.mat.emissiveIntensity = (b.accent ? 0.55 : 0.25) + s.level * 0.6;
      });
      g.rotation.y = -0.45 + Math.sin(t * 0.25) * 0.12 * s.speed;
    },
  };
}

function buildFlow(cue, ctx) {
  const C = ctx.palette;
  const steps = cue.steps || [];
  const n = steps.length;
  const g = new THREE.Group();
  const span = Math.min(5.4, Math.max(1, n - 1) * 1.8);
  const pts = steps.map((_, i) => new THREE.Vector3(
    n > 1 ? -span / 2 + (i / (n - 1)) * span : 0,
    Math.sin(i * 1.3) * 0.5,
    Math.cos(i * 0.9) * 0.4,
  ));
  const nodes = pts.map((p, i) => {
    const disc = iconSprite(ctx, cue.stepIcons?.[i] || 'CircleCheck', 0.62, 'soft');
    disc.position.copy(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 6, 64), new THREE.MeshBasicMaterial({ color: C.cyan, opacity: 0.6 }));
    ring.position.copy(p);
    g.add(disc, ring);
    return { disc, ring };
  });
  const links = [];
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.5, 0));
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.016, 6), new THREE.MeshBasicMaterial({ color: C.violet, opacity: 0.45 })));
    const pulses = [0, 0.5].map((off) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshBasicMaterial({ color: C.cyan }));
      g.add(mesh);
      return { mesh, off };
    });
    links.push({ curve, pulses });
  }
  const labels = steps.map((text, i) => {
    const el = ctx.label(text, 'step');
    el.dataset.n = String(i + 1).padStart(2, '0');
    // alternate below / above so neighbouring labels never collide
    return { el, pos: pts[i].clone().add(new THREE.Vector3(0, i % 2 ? 0.78 : -0.78, 0)), w: 0 };
  });
  return {
    group: g,
    labels,
    update(t, dt, s) {
      nodes.forEach((nd, i) => {
        const on = ease((s.age - 0.3 - i * 0.45) / 0.5);
        const k = 0.62 * (0.55 + on * 0.45 + s.level * 0.12);
        nd.disc.scale.set(k, k, 1);
        nd.ring.rotation.y = t * 0.8 * s.speed + i;
        nd.ring.scale.setScalar(0.8 + on * 0.2 + s.level * 0.15);
        labels[i].w = 0.25 + on * 0.75;
      });
      links.forEach((l, i) => {
        const lit = s.age > 0.3 + (i + 1) * 0.45;
        l.pulses.forEach((p) => {
          p.mesh.visible = lit;
          if (lit) l.curve.getPointAt((t * 0.45 * s.speed + p.off) % 1, p.mesh.position);
        });
      });
      g.rotation.y = Math.sin(t * 0.2) * 0.15 * s.speed;
    },
  };
}

function buildOrbit(cue, ctx) {
  const C = ctx.palette;
  const items = (cue.chips || cue.items || []).map((x) => (typeof x === "string" ? x : x.label));
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 2), new THREE.MeshBasicMaterial({ color: C.cyan, wireframe: true, opacity: 0.3 }));
  const core = iconSprite(ctx, cue.icon, 1.15, 'solid');
  g.add(shell, core);
  const rings = [
    { r: 1.9, tilt: [1.2, 0, 0.25], speed: 0.35 },
    { r: 2.6, tilt: [1.35, 0, -0.35], speed: -0.22 },
  ].map((cfg) => {
    const holder = new THREE.Group();
    holder.rotation.set(...cfg.tilt);
    holder.add(new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.006, 4, 240), new THREE.MeshBasicMaterial({ color: C.violet, opacity: 0.5 })));
    g.add(holder);
    return { ...cfg, holder };
  });
  const tmp = new THREE.Vector3();
  const sats = items.map((text, i) => {
    const ring = rings[i % rings.length];
    const onRing = items.filter((_, j) => j % rings.length === i % rings.length).length;
    const slot = Math.floor(i / rings.length);
    const mesh = iconSprite(ctx, cue.chipIcons?.[i] || 'Sparkles', 0.5, 'soft');
    ring.holder.add(mesh);
    return { mesh, ring, phase: (slot / onRing) * Math.PI * 2, label: { el: ctx.label(text, 'chip'), obj: mesh, offset: new THREE.Vector3(0, -0.42, 0), w: 1 } };
  });
  return {
    group: g,
    labels: sats.map((s) => s.label),
    update(t, dt, s) {
      shell.rotation.y += dt * 0.2 * s.speed;
      const ck = 1.15 * (1 + s.level * 0.25);
      core.scale.set(ck, ck, 1);
      sats.forEach((st) => {
        const a = st.phase + t * st.ring.speed * s.speed;
        st.mesh.position.set(Math.cos(a) * st.ring.r, Math.sin(a) * st.ring.r, 0);
        st.mesh.getWorldPosition(tmp);
        // items behind the core fade out so labels never pile up
        const front = clamp01((tmp.z + 0.2) / 1.1);
        st.label.w = front;
        st.mesh.material.opacity = st.mesh.material.userData.base * (0.25 + 0.75 * front) * (s.alpha ?? 1);
      });
    },
  };
}

function buildCta(cue, ctx) {
  const C = ctx.palette;
  const g = new THREE.Group();
  const colors = [C.violet, C.cyan, C.pink, C.violet];
  const rings = [1.0, 1.45, 1.9, 2.35].map((r, i) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 8, 220), new THREE.MeshBasicMaterial({ color: colors[i] }));
    g.add(mesh);
    return { mesh, sx: 0.2 + i * 0.13, sy: 0.3 - i * 0.07 };
  });
  const center = iconSprite(ctx, cue.icon, 1.0, 'solid');
  g.add(center);
  const N = 420;
  const pos = new Float32Array(N * 3);
  const seeds = Array.from({ length: N }, () => ({ dir: new THREE.Vector3().randomDirection(), u: Math.random(), v: 0.15 + Math.random() * 0.3 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, map: ctx.sprite, color: C.cyan, depthWrite: false, blending: C.blending }));
  g.add(pts);
  return {
    group: g,
    labels: [],
    update(t, dt, s) {
      rings.forEach((r) => {
        r.mesh.rotation.x += dt * r.sx * s.speed;
        r.mesh.rotation.y += dt * r.sy * s.speed;
      });
      const cs = 1 + s.level * 0.8 + Math.sin(t * 2) * 0.05;
      center.scale.set(cs, cs, 1);
      seeds.forEach((sd, i) => {
        sd.u = (sd.u + dt * sd.v * s.speed * (1 + s.level)) % 1;
        const rad = 4.2 * (1 - sd.u) + 0.3;
        pos[i * 3] = sd.dir.x * rad;
        pos[i * 3 + 1] = sd.dir.y * rad;
        pos[i * 3 + 2] = sd.dir.z * rad;
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}

const BUILDERS = { title: buildTitle, stat: buildStat, bars: buildBars, flow: buildFlow, orbit: buildOrbit, cta: buildCta };

// ---------- stage ----------

export class StageScene {
  constructor(canvas, labelLayer, { theme = 'dark', brand = null, iconImage = null } = {}) {
    const basePalette = THEMES[theme] || THEMES.dark;
    this.palette = brand?.primary
      ? { ...basePalette, violet: new THREE.Color(brand.primary), cyan: new THREE.Color(brand.accent || brand.primary), pink: new THREE.Color(brand.secondary || brand.accent || brand.primary) }
      : basePalette;
    this.iconImage = iconImage;
    C = this.palette;
    this.canvas = canvas;
    this.labelLayer = labelLayer;
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.level = 0;
    this.targetLevel = 0;
    this.mode = 'talk';
    this.key = null;
    this.insetRight = 0;
    this.current = null;
    this.leaving = [];
    this.sprite = makeSprite();
    this.v = new THREE.Vector3();

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setClearColor(this.palette.clear, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(this.palette.clear, this.palette.fog);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 0, 10);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const k1 = new THREE.PointLight(0x8b5cf6, 60, 40);
    k1.position.set(-4, 3, 6);
    const k2 = new THREE.PointLight(0x22d3ee, 60, 40);
    k2.position.set(5, -2, 5);
    this.scene.add(k1, k2);

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.85, 0.55, 0.12);
    this.bloom.enabled = this.palette.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ambient = this.makeAmbient();
    this.scene.add(this.ambient);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement);
    this.resize();
    this.last = now();
    r.setAnimationLoop(() => this.frame());
  }

  makeAmbient() {
    const N = 2400;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const d = new THREE.Vector3().randomDirection().multiplyScalar(5 + Math.random() * 11);
      pos.set([d.x, d.y, d.z], i * 3);
      const roll = Math.random();
      c.copy(roll < 0.12 ? this.palette.pink : this.palette.violet.clone().lerp(this.palette.cyan, Math.random()));
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.08, map: this.sprite, vertexColors: true, transparent: true, opacity: 0.5,
      depthWrite: false, blending: this.palette.blending,
    }));
  }

  resize() {
    const el = this.canvas.parentElement;
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    this.w = w;
    this.h = h;
    this.wide = w / h > 1.15;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setLevel(v) {
    this.targetLevel = clamp01(v * 2.2);
  }

  setCue(cue, mode) {
    this.mode = mode;
    const key = mode === 'talk' || !cue ? 'talk' : cue.id;
    if (key === this.key) return;
    this.key = key;
    if (this.current) this.leaving.push({ ...this.current, start: now() });
    this.current = null;
    // a visual with no data falls back to the title visual instead of an empty frame
    const hasData = {
      stat: Number.isFinite(cue?.stat?.value),
      bars: cue?.items?.length > 0,
      flow: cue?.steps?.length > 0,
      orbit: (cue?.chips || cue?.items || []).length > 0,
    };
    const kind = cue && cue.kind in hasData && !hasData[cue.kind] ? 'title' : cue?.kind;
    const build = key !== 'talk' && BUILDERS[kind];
    if (!build) return;
    const ctx = { palette: this.palette, iconImage: this.iconImage, sprite: this.sprite, label: (text, cls) => this.makeLabel(text, cls) };
    const v = build(cue, ctx);
    prepFade(v.group);
    setAlpha(v.group, 0);
    this.scene.add(v.group);
    // measure the visual itself, ignoring decorative floors like the bar chart grid
    const box = new THREE.Box3();
    v.group.children.forEach((child) => { if (!child.isLineSegments) box.expandByObject(child); });
    const natW = Math.max(1, box.max.x - box.min.x);
    this.current = { ...v, natW, start: now() };
  }

  makeLabel(text, cls = '') {
    const el = document.createElement('div');
    el.className = `stage-label ${cls}`;
    el.textContent = text;
    el.style.opacity = '0';
    this.labelLayer.appendChild(el);
    return el;
  }

  // Pixels covered by a floating panel on the right; the visual shifts left to stay clear.
  setInsetRight(px) {
    this.insetRight = Math.max(0, px || 0);
  }

  // Fit each visual into the right half of the frame (below the copy on
  // narrow screens) so it never runs into the headline on the left.
  place(item, scale) {
    const { group, natW = 4.5 } = item;
    const visibleWidth = 2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z * this.camera.aspect;
    const inset = this.insetRight ? (this.insetRight / this.w) * visibleWidth : 0;
    if (this.wide) {
      const region = visibleWidth * 0.5 - inset;
      const fit = Math.min(1.0, (region * 0.74) / natW);
      group.position.set(visibleWidth * 0.25 - inset / 2, -0.1, 0);
      group.scale.setScalar(fit * scale);
    } else {
      const fit = Math.min(0.72, (visibleWidth * 0.86) / natW);
      group.position.set(0, -1.4, 0);
      group.scale.setScalar(fit * scale);
    }
  }

  drawLabels(item, alpha) {
    for (const l of item.labels) {
      if (l.obj) l.obj.getWorldPosition(this.v).add(l.offset);
      else item.group.localToWorld(this.v.copy(l.pos));
      this.v.project(this.camera);
      const x = (this.v.x * 0.5 + 0.5) * this.w;
      const y = (-this.v.y * 0.5 + 0.5) * this.h;
      l.el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      l.el.style.opacity = String(alpha * (l.w ?? 1));
    }
  }

  frame() {
    const t = now();
    const dt = Math.min(0.05, t - this.last);
    this.last = t;
    const speed = this.reduced ? 0.3 : 1;
    this.level += (this.targetLevel - this.level) * Math.min(1, dt * 8);

    const talk = this.mode === 'talk';
    const am = this.ambient.material;
    const [talkOp, presentOp] = this.palette.ambientOpacity;
    am.opacity += ((talk ? talkOp : presentOp) - am.opacity) * Math.min(1, dt * 3);
    am.size = this.palette.ambientSize + this.level * 0.06;
    this.ambient.rotation.y += dt * (0.02 + this.level * 0.2) * speed;
    this.ambient.rotation.x += dt * 0.005 * speed;

    if (!this.reduced) {
      this.camera.position.x = Math.sin(t * 0.1) * 0.4;
      this.camera.position.y = Math.cos(t * 0.13) * 0.25;
    }
    this.camera.lookAt(0, 0, 0);

    const s = { level: this.level, speed, age: 0 };
    if (this.current) {
      const c = this.current;
      const a = ease((t - c.start) / ENTER);
      this.place(c, 0.7 + 0.3 * a);
      setAlpha(c.group, a);
      s.age = t - c.start;
      s.alpha = a;
      c.update(t, dt, s);
      this.drawLabels(c, a);
    }
    this.leaving = this.leaving.filter((c) => {
      const p = (t - c.start) / EXIT;
      if (p >= 1) {
        this.scene.remove(c.group);
        disposeGroup(c.group);
        c.labels.forEach((l) => l.el.remove());
        return false;
      }
      const a = 1 - ease(p);
      this.place(c, 1 + 0.15 * (1 - a));
      setAlpha(c.group, a);
      s.age = t - c.start + 10;
      s.alpha = a;
      c.update(t, dt, s);
      this.drawLabels(c, a);
      return true;
    });

    this.composer.render();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    [this.current, ...this.leaving].filter(Boolean).forEach((c) => {
      disposeGroup(c.group);
      c.labels.forEach((l) => l.el.remove());
    });
    disposeGroup(this.ambient);
    this.sprite.dispose();
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
