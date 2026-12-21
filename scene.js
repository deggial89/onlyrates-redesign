// The OnlyRates house: one 3D model, reused on every page.
// The part you own is solid. The part you borrow is glass. Cash you take out is blue.
import * as T from './vendor/three.module.min.js';

const C = { wall: 0xffffff, roof: 0x1d4468, trim: 0xe9eff5, door: 0xd23b1b, pane: 0x9fcbea, glass: 0xdff3ff,
            cash: 0x0a7fe0, ground: 0xf4f7fa, path: 0xd7e0e8, leaf: 0x6fae84, leaf2: 0x558f6c, old: 0x9fb0c0 };
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- building blocks ---------- */
const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

// A volume is a box, with an optional gable whose ridge runs front to back.
function volumeGeo(v) {
  const s = new T.Shape(), a = v.w / 2;
  s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, v.h);
  if (v.r) s.lineTo(0, v.h + v.r);
  s.lineTo(-a, v.h); s.closePath();
  return new T.ExtrudeGeometry(s, { depth: v.d, bevelEnabled: false }).translate(v.x, 0, v.z - v.d / 2);
}
function roofGeos(v) {
  if (!v.r) return [box(v.w + .22, .13, v.d + .22, v.x, v.h, v.z)];
  const a = v.w / 2, over = .2, ang = Math.atan2(v.r, a), len = Math.hypot(a, v.r) + over, th = .11;
  return [1, -1].map(s => {
    const g = new T.BoxGeometry(len, th, v.d + .34);
    g.translate(s * len / 2, th / 2, 0); g.rotateZ(-s * ang);
    return g.translate(v.x, v.h + v.r, v.z);
  });
}
const MODELS = {
  single: {
    vols: [{ x: -.55, z: 0, w: 2.7, d: 2.7, h: 1.75, r: 1.35 }, { x: 1.75, z: -.2, w: 1.9, d: 2.1, h: 1.25 }],
    doors: [{ x: -1.15, z: 1.35 }], chimney: { x: .25, z: -.5, h: 3.15 },
    wins: [[-.1, .45, 1.35, .95, .85], [-.55, 1.85, 1.35, .62, .62], [1.75, .3, .85, 1.35, .7], ['r', 2.7, .3, -.2, 1.2, .7], ['l', -1.9, .5, .4, .7, .8], ['l', -1.9, .5, -.6, .7, .8]]
  },
  condo: {
    vols: [{ x: -.5, z: 0, w: 2.6, d: 2.3, h: 3.3 }, { x: 1.35, z: .1, w: 1.5, d: 2, h: 2.3 }],
    doors: [{ x: -1.35, z: 1.15 }],
    wins: [[-.2, .35, 1.15, 1.3, .6], [-1.2, 1.55, 1.15, .7, .6], [-.2, 1.55, 1.15, .9, .6], [-1.2, 2.45, 1.15, .7, .6], [-.2, 2.45, 1.15, .9, .6], [1.35, .35, 1.1, .9, .6], [1.35, 1.4, 1.1, .9, .6], ['r', 2.1, .35, .1, 1.1, .6], ['r', 2.1, 1.4, .1, 1.1, .6], ['l', -1.8, 1.55, 0, 1.2, .6], ['l', -1.8, 2.45, 0, 1.2, .6], ['l', -1.8, .35, 0, 1.2, .6]]
  },
  townhouse: {
    vols: [{ x: -1.55, z: 0, w: 1.5, d: 2.5, h: 2.1, r: .95 }, { x: 0, z: .12, w: 1.5, d: 2.5, h: 2.35, r: .95 }, { x: 1.55, z: 0, w: 1.5, d: 2.5, h: 2.1, r: .95 }],
    doors: [{ x: -.32, z: 1.37 }, { x: -1.87, z: 1.25, plain: 1 }, { x: 1.23, z: 1.25, plain: 1 }],
    wins: [[.35, .4, 1.37, .45, .75], [0, 1.5, 1.37, .9, .6], [-1.2, .4, 1.25, .45, .75], [-1.55, 1.4, 1.25, .9, .5], [1.9, .4, 1.25, .45, .75], [1.55, 1.4, 1.25, .9, .5], ['r', 2.3, .5, 0, 1.2, .6], ['l', -2.3, .5, 0, 1.2, .6]]
  },
  multi: {
    vols: [{ x: 0, z: 0, w: 4, d: 2.4, h: 2.35, r: .9 }],
    doors: [{ x: -.42, z: 1.2 }, { x: .42, z: 1.2, plain: 1 }],
    wins: [[-1.35, .35, 1.2, .85, .7], [1.35, .35, 1.2, .85, .7], [-1.35, 1.5, 1.2, .85, .6], [0, 1.5, 1.2, .85, .6], [1.35, 1.5, 1.2, .85, .6], ['r', 2, .5, 0, 1, .7], ['l', -2, .5, 0, 1, .7], ['l', -2, 1.5, 0, 1, .6]]
  },
  small: {
    vols: [{ x: 0, z: 0, w: 2.3, d: 2.2, h: 1.35, r: 1 }],
    doors: [{ x: -.45, z: 1.1 }], wins: [[.5, .45, 1.1, .7, .65], ['r', 1.15, .45, 0, .9, .65], ['l', -1.15, .45, 0, .9, .65]]
  },
  grand: {
    vols: [{ x: 0, z: 0, w: 2.6, d: 2.8, h: 2.5, r: 1.35 }, { x: -2.05, z: -.2, w: 1.7, d: 2.2, h: 1.9 }, { x: 2.05, z: -.2, w: 1.7, d: 2.2, h: 1.9 }],
    doors: [{ x: 0, z: 1.4 }], chimney: { x: .75, z: -.6, h: 3.9 },
    wins: [[-.82, .45, 1.4, .5, .85], [.82, .45, 1.4, .5, .85], [0, 1.75, 1.4, 1.3, .7], [-2.05, .4, .9, 1, .9], [2.05, .4, .9, 1, .9], ['r', 2.9, .4, -.2, 1.2, .9], ['l', -2.9, .4, -.2, 1.2, .9]]
  },
  farm: {
    vols: [{ x: -.6, z: 0, w: 2.2, d: 2.4, h: 1.6, r: 1.15 }], silo: { x: 1.35, z: -.2 },
    doors: [{ x: -1.1, z: 1.2 }], wins: [[-.15, .45, 1.2, .75, .7], [-.6, 1.65, 1.2, .5, .5], ['l', -1.7, .45, 0, 1, .7]]
  },
  row: {
    vols: [{ x: 0, z: 0, w: 1.7, d: 2.4, h: 2.3, r: 1 }],
    doors: [{ x: -.38, z: 1.2 }], wins: [[.4, .45, 1.2, .5, .8], [0, 1.6, 1.2, .95, .6], ['r', .85, .5, 0, 1, .7], ['l', -.85, .5, 0, 1, .7]]
  }
};
const heightOf = m => Math.max(...m.vols.map(v => v.h + (v.r || .13)));
const DOOR = { w: .58, h: 1.12 };

const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .82, metalness: 0, side: T.DoubleSide, ...o });

// One horizontal slice of a house, with its own two clipping planes.
function slice(m, look) {
  const lo = new T.Plane(new T.Vector3(0, 1, 0), 0), hi = new T.Plane(new T.Vector3(0, -1, 0), 0), planes = [lo, hi];
  const g = new T.Group(), caps = [];
  let mats;
  if (look === 'solid') mats = { wall: std(C.wall, { clippingPlanes: planes }), roof: std(C.roof, { clippingPlanes: planes, roughness: .7 }), pane: std(C.pane, { clippingPlanes: planes, roughness: .15, metalness: .1, emissive: 0xffc774, emissiveIntensity: 0 }), trim: std(C.trim, { clippingPlanes: planes }) };
  else if (look === 'cash') { const a = std(C.cash, { clippingPlanes: planes, roughness: .5 }); mats = { wall: a, roof: a, pane: std(0x5fb8ff, { clippingPlanes: planes, roughness: .3 }), trim: a }; }
  else {
    const a = new T.MeshStandardMaterial({ color: C.glass, transparent: true, opacity: .3, depthWrite: false, roughness: .1, metalness: .1, side: T.DoubleSide, clippingPlanes: planes });
    const b = a.clone(); b.opacity = .42; b.clippingPlanes = planes;
    mats = { wall: a, roof: b, pane: a, trim: a };
    mats.line = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, clippingPlanes: planes });
  }
  const add = (geo, mat) => {
    const me = new T.Mesh(geo, mats[mat]);
    me.castShadow = look !== 'glass'; me.receiveShadow = look !== 'glass'; g.add(me);
    if (mats.line) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 20), mats.line));
  };
  for (const v of m.vols) { add(volumeGeo(v), 'wall'); roofGeos(v).forEach(r => add(r, 'roof')); }
  if (m.chimney) add(box(.36, m.chimney.h, .36, m.chimney.x, 0, m.chimney.z), 'wall');
  if (m.silo) { add(new T.CylinderGeometry(.55, .55, 2.5, 32).translate(m.silo.x, 1.25, m.silo.z), 'wall'); add(new T.SphereGeometry(.58, 32, 16, 0, 7, 0, Math.PI / 2).translate(m.silo.x, 2.5, m.silo.z), 'roof'); }
  for (const w of m.wins) {
    if (typeof w[0] === 'number') { const [x, y, z, ww, hh] = w; add(box(ww + .12, hh + .12, .06, x, y - .06, z), 'trim'); add(box(ww, hh, .1, x, y, z), 'pane'); }
    else { const [, x, y, z, ww, hh] = w; add(box(.06, hh + .12, ww + .12, x, y - .06, z), 'trim'); add(box(.1, hh, ww, x, y, z), 'pane'); }
  }
  // The cut surface on top of a slice, so it reads as a solid block and not a shell.
  if (look !== 'glass') {
    const cm = std(look === 'cash' ? 0x3aa5f5 : 0xffffff, { roughness: .6 });
    for (const v of m.vols) { const c = new T.Mesh(new T.BoxGeometry(1, .02, 1), cm); c.receiveShadow = true; c.userData.v = v; g.add(c); caps.push(c); }
  }
  return {
    g, mats,
    set(a, b, H, lift) {
      g.visible = b - a > .001;
      g.position.y = lift;
      lo.constant = -(a * H + lift) + (a <= 0 ? 1 : 0) + g.userData.base * -1;
      hi.constant = b * H + lift + (b >= 1 ? 2 : 0) + g.userData.base;
      for (const c of caps) {
        const v = c.userData.v, y = b * H, top = v.h + (v.r || 0), k = y <= v.h ? 1 : v.r ? 1 - (y - v.h) / v.r : 0;
        c.visible = b < .999 && y < top && k > .02;
        if (c.visible) { c.scale.set(v.w * k - .01, 1, v.d - .01); c.position.set(v.x, y - .012, v.z); }
      }
    }
  };
}

function tree(x, z, s = 1) {
  const g = new T.Group(), a = new T.Mesh(new T.IcosahedronGeometry(.42 * s, 4), std(C.leaf)), b = new T.Mesh(new T.IcosahedronGeometry(.3 * s, 4), std(C.leaf2));
  const t = new T.Mesh(new T.CylinderGeometry(.04, .05, .6 * s, 10), std(0xcfd8e0));
  t.position.y = .3 * s; a.position.y = .88 * s; b.position.set(.24 * s, .66 * s, .14 * s);
  [a, b, t].forEach(o => { o.castShadow = o.receiveShadow = true; g.add(o); });
  g.position.set(x, 0, z); return g;
}
function plinth(w, d, h, color = C.ground, r = .5) {
  const s = new T.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new T.ExtrudeGeometry(s, { depth: h - .08, bevelEnabled: true, bevelSize: .05, bevelThickness: .04, bevelSegments: 3, curveSegments: 16 });
  g.rotateX(-Math.PI / 2).translate(0, -h + .04, 0);
  const m = new T.Mesh(g, std(color)); m.receiveShadow = m.castShadow = true; return m;
}

class House {
  constructor(kind, { doorColor = C.door, looks = ['solid', 'cash', 'glass'] } = {}) {
    const m = this.m = MODELS[kind]; this.H = heightOf(m); this.g = new T.Group(); this.kind = kind;
    this.s = Object.fromEntries(looks.map(l => [l, slice(m, l)]));
    for (const k in this.s) { this.s[k].g.userData.base = 0; this.g.add(this.s[k].g); }
    this.doors = m.doors.map(d => {
      const h = new T.Group(), mat = std(d.plain ? 0x35597b : doorColor, { roughness: .5 });
      const p = new T.Mesh(new T.BoxGeometry(DOOR.w, DOOR.h, .07).translate(DOOR.w / 2, DOOR.h / 2, 0), mat); p.castShadow = true;
      const k = new T.Mesh(new T.SphereGeometry(.035, 12, 8), std(0xf2c14e, { metalness: .6, roughness: .3 })); k.position.set(DOOR.w - .1, .52, .06);
      h.add(p, k); h.position.set(d.x - DOOR.w / 2, 0, d.z + .05); this.g.add(h);
      const inside = new T.Mesh(new T.PlaneGeometry(DOOR.w, DOOR.h), new T.MeshBasicMaterial({ color: 0xffdf9e })); inside.position.set(d.x, DOOR.h / 2, d.z + .012); this.g.add(inside);
      const st = new T.Mesh(box(DOOR.w + .3, .07, .4, d.x, 0, d.z + .2), std(C.trim)); st.receiveShadow = true; this.g.add(st);
      return { h, mat, plain: d.plain };
    });
  }
  // own, cash: shares of the house, 0 to 1. The rest is borrowed.
  split(own, cash = 0, { apart = 0, slide = 0, base = 0 } = {}) {
    const { solid, cash: blue, glass } = this.s, H = this.H;
    for (const k in this.s) this.s[k].g.userData.base = base;
    solid.set(0, own, H, 0);
    if (blue) { blue.set(own, own + cash, H, apart * .5 * (cash > .001)); blue.g.position.z = slide; blue.g.position.x = slide * .25; }
    if (glass) glass.set(own + cash, 1, H, apart);
  }
  door(t) { const d = this.doors[0]; d.h.rotation.y = -t * 1.75; }
  lights(t) { this.s.solid.mats.pane.emissiveIntensity = t * 1.1; }
}

/* ---------- stage ---------- */
export function createStage() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
  const cam = new T.PerspectiveCamera(26, 1, .1, 120), scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xeaf6ff, 0xa9c4da, 2.1));
  const sun = new T.DirectionalLight(0xfff1dc, 2.5); sun.position.set(-6, 10, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; scene.add(sun, sun.target);
  const fill = new T.DirectionalLight(0xbfe2ff, .7); fill.position.set(8, 4, 2); scene.add(fill);

  let world, act, el, ro, io, visible = true, raf = 0, last = 0, yaw = 0, yawT = 0, labels = [], dead = false;
  const cur = {}, want = {}, v = new T.Vector3();

  const ACTS = {
    // Buying, calculators, quote: the house splits into yours and borrowed.
    split: { view: [-.42, .3, 15.5], look: [0, 1.25, 0], init: { own: .2, cash: 0, door: 0, light: 0 },
      build(o) { const h = new House(o.kind || 'single'); world.add(plinth(6.6, 5.4, .34), h.g, tree(-2.55, 1.2), tree(-2.6, -1.3, 1.3), tree(2.75, 1.65, .8)); path(h); this.h = h; },
      draw(c) { this.h.split(c.own, c.cash); this.h.door(c.door); this.h.lights(c.light); },
      tags(c) { const H = this.h.H, x = this.h.m.vols.reduce((a, q) => Math.max(a, q.x + q.w / 2), 0); return { own: [x + .1, c.own * H / 2, 1], cash: [x + .1, (c.own + c.cash / 2) * H, 1], loan: [this.h.m.vols[0].x - .15, H * 1.02, .9] }; } },
    // Buying: your house among the ones you could pick.
    street: { view: [-.42, .27, 18], look: [0, 1.2, 0], init: { own: .2, cash: 0, pick: 1 },
      build() { this.hs = [new House('row'), new House('single'), new House('small')]; world.add(plinth(11.8, 5, .34)); [-3.9, 0, 4.35].forEach((x, i) => { this.hs[i].g.position.x = x; world.add(this.hs[i].g); path(this.hs[i], x); }); world.add(tree(-2.45, 1.2, .9), tree(5.4, -1.5, 1.2), tree(-5.2, 1.4, .8), tree(2.95, 1.7, .7)); },
      draw(c) { this.hs.forEach((h, i) => { const on = clamp(1 - Math.abs(c.pick - i), 0, 1); h.split(lerp(1, c.own, on)); h.doors[0].mat.color.set(C.wall).lerp(new T.Color(C.door), on); h.door(0); }); } },
    // Refinancing: the home stays, the loan under it changes.
    swap: { view: [-.45, .24, 16.5], look: [0, 1.5, 0], init: { t: 1 },
      build() { const h = this.h = new House('single', { looks: ['solid'] }); world.add(plinth(8.8, 5.4, .3), h.g, tree(-3.7, 1.6), tree(3.85, -1.6, 1.2));
        this.old = plinth(5.2, 3.5, .55, C.old, .25); this.neu = plinth(5.2, 3.5, .55, C.cash, .25); this.old.traverse(o => o.castShadow = true); world.add(this.old, this.neu); h.split(1); },
      draw(c) { const lift = Math.sin(clamp(c.t, 0, 1) * Math.PI) * .75, y = .55 + lift; this.h.g.position.y = y; this.h.split(1, 0, { base: y });
        const a = clamp(c.t * 1.6, 0, 1), b = clamp(c.t * 1.6 - .6, 0, 1), e = q => q * q * (3 - 2 * q); this.old.position.set(e(a) * -4.6, .55, e(a) * .8); this.neu.position.set((1 - e(b)) * 4.8, .55, (1 - e(b)) * .8); this.old.visible = a < .97; this.neu.visible = b > .03;
        this.old.scale.setScalar(1 - Math.max(0, a - .45) * 1.8); this.neu.scale.setScalar(1 - Math.max(0, .55 - b) * 1.8); } },
    // Home equity: part of the solid home slides out as cash.
    equity: { view: [-.5, .3, 17], look: [0, 1.65, .2], init: { own: .38, cash: .14, apart: .55, slide: 1.15 },
      build() { const h = this.h = new House('single'); world.add(plinth(6.8, 5.8, .34), h.g, tree(-2.7, 1.6), tree(2.9, -1.7, 1.25)); path(h); },
      draw(c) { this.h.split(c.own, c.cash, { apart: c.apart, slide: c.slide }); },
      tags(c) { const H = this.h.H; return { own: [2.7, c.own * H * .15, 1], cash: [2.9, (c.own + c.cash / 2) * H + c.apart * .5, 1.2 + c.slide], loan: [-.7, H * 1.02 + c.apart, .9] }; } },
    // Rates: one house for each loan program.
    row: { view: [-.32, .22, 31], look: [0, .9, 0], init: { pick: 0 },
      build() { const ks = ['single', 'grand', 'small', 'row', 'farm', 'townhouse']; this.xs = [-11.4, -5.6, -1.15, 1.95, 5.5, 10.6]; world.add(plinth(29, 4.8, .3)); this.hs = ks.map((k, i) => { const h = new House(k, { looks: ['solid'] }); h.g.position.x = this.xs[i]; h.split(1); world.add(h.g); path(h, this.xs[i]); return h; });
        [-13.6, -8.55, -2.75, .55, 3.35, 7.75, 13.4].forEach((x, i) => world.add(tree(x, i % 2 ? 1.5 : -1.2, .8 + (i % 3) * .2)));
        const pole = new T.Mesh(new T.CylinderGeometry(.03, .03, 3.4, 10).translate(3.05, 1.7, 1.2), std(0xc9d4de)), flag = new T.Mesh(box(.75, .45, .02, 3.45, 2.85, 1.2), std(C.cash)); pole.castShadow = flag.castShadow = true; world.add(pole, flag); },
      draw(c) { this.hs.forEach((h, i) => { const on = clamp(1 - Math.abs(c.pick - i), 0, 1); h.doors.forEach((d, j) => j || d.mat.color.set(0x35597b).lerp(new T.Color(C.door), on)); h.door(on * .8); h.lights(on); }); },
      frame(c, asp) { const i = Math.floor(c.pick), x = lerp(this.xs[i], this.xs[Math.min(5, i + 1)], c.pick - i), wide = clamp((asp - 1.2) / 2, 0, 1); return { x: x * (1 - wide * .78), dist: lerp(17, 23, wide) }; } }
  };
  function path(h, x = 0) { const d = h.m.doors[0], p = new T.Mesh(box(.62, .02, 2.55 - d.z, d.x + x, 0, d.z + (2.55 - d.z) / 2), std(C.path)); p.receiveShadow = true; world.add(p); }

  function resize() {
    if (!el) return; const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); kick();
  }
  function render() {
    if (!act || !el) return;
    act.draw(cur);
    const asp = cam.aspect, f = act.frame?.(cur, asp), [a, p, d0] = act.view, half = act.half || 1;
    let d = f?.dist ?? d0 * Math.max(1, (act === ACTS.street ? 1.6 : act === ACTS.swap ? 1.5 : 1.28) / asp) * half * (el.dataset.zoom || 1);
    const yy = a + yaw, x0 = f?.x || 0, [lx, ly, lz] = act.look;
    cam.position.set(x0 + Math.sin(yy) * Math.cos(p) * d, ly + Math.sin(p) * d, Math.cos(yy) * Math.cos(p) * d); cam.lookAt(x0 + lx, ly, lz);
    const s = act === ACTS.row ? 9 : act === ACTS.street ? 8 : 6.2, sc = sun.shadow.camera; if (sc.right !== s) { sc.left = sc.bottom = -s; sc.right = sc.top = s; sc.far = 40; sc.updateProjectionMatrix(); }
    sun.position.set(x0 - 6, 10, 8); sun.target.position.set(x0, 0, 0);
    // The sun only casts from the solid parts, so clip shadows with the same planes.
    r.render(scene, cam);
    if (labels.length && act.tags) {
      const t = act.tags(cur), w = el.clientWidth, h = el.clientHeight, put = [];
      for (const l of labels) { const q = t[l.dataset.tag]; if (!q) continue; v.set(...q).project(cam); const x = (v.x + 1) / 2 * w, sp = l.firstElementChild, left = l.classList.contains('left'), gap = w < 600 ? 16 : 26, sw = sp.offsetWidth;
        put.push({ l, x, y: (1 - v.y) / 2 * h, left, hh: sp.offsetHeight });
        sp.style.marginLeft = (left ? Math.max(0, 10 - (x - gap - sw)) : Math.min(0, w - 10 - (x + gap + sw))).toFixed(1) + 'px'; }
      // Two labels on the same side never cover each other.
      put.sort((a, b) => a.y - b.y);
      for (let i = 1; i < put.length; i++) for (let j = 0; j < i; j++) { const a = put[j], b = put[i], lap = a.hh / 2 + b.hh / 2 + 6 - (b.y - a.y); if (a.left === b.left && lap > 0) { a.y -= lap / 2; b.y += lap / 2; } }
      for (const p of put) p.l.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
    }
  }
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let moving = false;
    for (const k in want) { const rate = k === 't' ? 0 : 7, dlt = want[k] - cur[k]; if (Math.abs(dlt) < .0008) { cur[k] = want[k]; continue; } moving = true; cur[k] = reduce.matches ? want[k] : k === 't' ? clamp(cur[k] + Math.sign(dlt) * dt / 2, Math.min(cur[k], want[k]), Math.max(cur[k], want[k])) : cur[k] + dlt * (1 - Math.exp(-rate * dt)); }
    const dy = yawT - yaw; if (Math.abs(dy) > .0008) { yaw += reduce.matches ? dy : dy * (1 - Math.exp(-6 * dt)); moving = true; }
    render(); if (moving) kick();
  }
  function kick() { if (!raf && visible && !document.hidden && !dead) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(tick); } }

  // Drag sideways to turn the model. Vertical swipes still scroll the page.
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: yawT }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (down) { yawT = clamp(down.y - (e.clientX - down.x) * .007, -1.1, 1.5); kick(); } });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => down = null));
  document.addEventListener('visibilitychange', kick);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; canvas.remove(); });

  function free() { world?.traverse(o => { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m?.dispose()); }); world && scene.remove(world); }
  return {
    canvas,
    mount(slot, name, params = {}, from) {
      if (dead) return; ro?.disconnect(); io?.disconnect(); free();
      el = slot; act = ACTS[name]; world = new T.Group(); scene.add(world); act.build(params); yaw = yawT = 0;
      for (const o of [cur, want]) for (const k in o) delete o[k];
      Object.assign(cur, act.init, params, from); delete cur.kind; Object.assign(want, act.init, params); delete want.kind;
      el.append(canvas); el.classList.add('live'); labels = [...el.querySelectorAll('[data-tag]')];
      ro = new ResizeObserver(resize); ro.observe(el); io = new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; kick(); }); io.observe(el); visible = true; resize();
    },
    set(p) { Object.assign(want, p); kick(); },
    turn(d) { yawT = clamp(yawT + d, -1.1, 1.5); kick(); },
    snap() { Object.assign(cur, want); yaw = yawT; resize(); render(); return canvas; },
    unmount() { ro?.disconnect(); io?.disconnect(); canvas.remove(); free(); el = act = null; },
    stats: () => r.info.render
  };
}
