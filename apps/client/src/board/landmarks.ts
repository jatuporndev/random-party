import { RigBuilder, geo, rigMaterial, type Rig } from '../rig/build';

type B = RigBuilder;
type V = [number, number, number];

const m = (hex: string) => rigMaterial(hex);

function house(b: B, at: V, roof: string, s = 1, rot = 0, wall = '#fff3e0') {
  const g = b.joint(`h${Math.random()}`, b.root, ...at);
  g.rotation.y = rot;
  g.scale.setScalar(s);
  b.part(geo.box(0.5, 0.42, 0.44), m(wall), g, [0, 0.21, 0]);
  b.part(geo.cone(0.44, 0.36, 4), m(roof), g, [0, 0.6, 0], { rot: [0, Math.PI / 4, 0], scale: [1.1, 1, 0.95] });
  b.part(geo.box(0.12, 0.2, 0.02), m('#6d4c41'), g, [0, 0.1, 0.225], { outline: 0 });
  b.part(geo.box(0.1, 0.1, 0.02), m('#ffe9a8'), g, [0.15, 0.27, 0.225], { outline: 0 });
  b.part(geo.box(0.08, 0.22, 0.08), m('#8d6e63'), g, [0.12, 0.72, -0.08]);
}

function wallRing(b: B, r: number, h: number, color: string, gateAt = 0, gateWidth = 0.7, segs = 14) {
  const stone = m(color);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const mid = (a0 + a1) / 2;
    const gap = Math.abs(Math.atan2(Math.sin(mid - gateAt), Math.cos(mid - gateAt)));
    if (gap < gateWidth / r) continue;
    const len = 2 * r * Math.sin((a1 - a0) / 2);
    const x = Math.sin(mid) * r;
    const z = Math.cos(mid) * r;
    b.part(geo.box(len + 0.02, h, 0.14), stone, b.root, [x, h / 2, z], { rot: [0, mid, 0] });
    b.part(geo.box(0.12, 0.08, 0.16), stone, b.root, [x, h + 0.04, z], { rot: [0, mid, 0] });
  }
}

function tower(b: B, at: V, r: number, h: number, wall: string, roof: string, flag?: string) {
  b.part(geo.cyl(r, r * 1.08, h, 10), m(wall), b.root, [at[0], at[1] + h / 2, at[2]]);
  b.part(geo.cyl(r * 1.15, r * 1.15, 0.1, 10), m(wall), b.root, [at[0], at[1] + h + 0.05, at[2]]);
  b.part(geo.cone(r * 1.25, r * 2.2, 10), m(roof), b.root, [at[0], at[1] + h + 0.1 + r * 1.1, at[2]]);
  b.part(geo.box(0.06, 0.12, 0.02), m('#3b2a40'), b.root, [at[0], at[1] + h * 0.65, at[2] + r], { outline: 0 });
  if (flag) {
    b.part(geo.cyl(0.012, 0.012, 0.4, 4), m('#5a5a5a'), b.root, [at[0], at[1] + h + r * 2.3 + 0.25, at[2]], { outline: 0 });
    b.part(geo.box(0.22, 0.13, 0.01), m(flag), b.root, [at[0] + 0.11, at[1] + h + r * 2.3 + 0.38, at[2]], { outline: 0 });
  }
}

export function buildTown(roof: string, seed: number, gateAt: number): Rig {
  const b = new RigBuilder();
  const rnd = mulberry(seed);
  b.part(geo.cyl(1.25, 1.32, 0.08, 16), m('#d9c8a5'), b.root, [0, 0.04, 0]);
  wallRing(b, 1.25, 0.32, '#c9bfae', gateAt, 0.55);
  for (const s of [-1, 1]) {
    const a = gateAt + s * 0.42;
    tower(b, [Math.sin(a) * 1.25, 0, Math.cos(a) * 1.25], 0.13, 0.55, '#d8cfbe', roof, roof);
  }
  const roofs = [roof, '#e74c3c', '#3498db', '#f39c12', '#8e44ad', roof];
  const spots: V[] = [
    [-0.45, 0, -0.35],
    [0.4, 0, -0.45],
    [-0.6, 0, 0.25],
    [0.6, 0, 0.15],
    [0.0, 0, -0.75],
  ];
  spots.forEach((p, i) => house(b, p, roofs[i], 0.8 + rnd() * 0.35, rnd() * 0.6 - 0.3 + Math.atan2(-p[0], -p[2])));
  b.part(geo.cyl(0.18, 0.2, 0.12, 10), m('#a9a294'), b.root, [0, 0.12, 0.1]);
  b.part(geo.cyl(0.14, 0.14, 0.02, 10), m('#5fc8f0'), b.root, [0, 0.19, 0.1], { outline: 0 });
  return b.finish(true);
}

export function buildCastle(): Rig {
  const b = new RigBuilder();
  const wall = '#f1ecfa';
  const roof = '#7e57c2';
  b.part(geo.cyl(1.55, 1.62, 0.1, 18), m('#cfc6b4'), b.root, [0, 0.05, 0]);
  wallRing(b, 1.5, 0.5, '#e4def0', 0, 0.75, 16);
  for (const a of [0.55, -0.55, 2.2, -2.2]) tower(b, [Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5], 0.22, 0.9, wall, roof, '#ffd23f');
  b.part(geo.box(1.1, 1.3, 0.9), m(wall), b.root, [0, 0.75, -0.25]);
  for (let i = -2; i <= 2; i++) b.part(geo.box(0.14, 0.14, 0.14), m(wall), b.root, [i * 0.22, 1.47, 0.18]);
  tower(b, [0, 1.3, -0.35], 0.3, 0.9, wall, roof, '#ffd23f');
  for (const x of [-0.5, 0.5]) tower(b, [x, 0.1, -0.1], 0.2, 1.4, wall, roof);
  b.part(geo.box(0.36, 0.5, 0.04), m('#5d4037'), b.root, [0, 0.35, 0.21], { outline: 0 });
  b.part(geo.cyl(0.18, 0.18, 0.04, 10, false), m('#5d4037'), b.root, [0, 0.6, 0.21], { rot: [Math.PI / 2, 0, 0], outline: 0 });
  b.part(geo.box(0.5, 0.06, 0.04), m('#ffd23f'), b.root, [0, 0.95, 0.21], { outline: 0 });
  b.part(geo.box(0.6, 0.02, 0.9), m('#8d6e63'), b.root, [0, 0.03, 1.75]);
  return b.finish(true);
}

export function buildCave(): Rig {
  const b = new RigBuilder();
  const rock = m('#4e342e');
  const dark = m('#3a2622');
  b.part(geo.cone(1.3, 1.6, 7), rock, b.root, [0, 0.8, -0.3]);
  b.part(geo.ball(0.7, 8, 6), dark, b.root, [-0.75, 0.35, 0.1], { scale: [1, 0.7, 1] });
  b.part(geo.ball(0.6, 8, 6), dark, b.root, [0.8, 0.3, 0.05], { scale: [1, 0.7, 1] });
  b.part(geo.dome(0.55, 1.6, 10, 5), rigMaterial('#120808', 'flat'), b.root, [0, 0, 0.55], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9] });
  for (const s of [-1, 1]) b.part(geo.ball(0.08, 6, 4), rigMaterial('#ff7b00', 'glow'), b.root, [0.17 * s, 0.4, 0.62], { scale: [1.3, 0.6, 0.5] });
  for (const [x, z, h] of [
    [-0.55, 0.75, 0.35],
    [0.55, 0.7, 0.3],
    [-0.2, 0.85, 0.22],
    [0.25, 0.85, 0.24],
  ]) b.part(geo.cone(0.07, h, 5), m('#f1e6d0'), b.root, [x, 0.75 - h / 2, z], { rot: [Math.PI, 0, 0] });
  b.part(geo.cyl(0.3, 0.3, 0.05, 12), rigMaterial('#ff6d00', 'glow'), b.root, [0, 1.6, -0.3]);
  return b.finish(true);
}

export function buildTileProps(items: { type: string; x: number; y: number; z: number }[]): Rig {
  const b = new RigBuilder();
  for (const it of items) {
    const g = b.joint(`t${it.x},${it.z}`, b.root, it.x, it.y, it.z);
    switch (it.type) {
      case 'monster':
        for (const s of [-1, 1]) {
          b.part(geo.box(0.06, 0.5, 0.025), m('#eceff1'), g, [0, 0.32, 0], { rot: [0, 0, s * 0.7] });
          b.part(geo.box(0.16, 0.04, 0.04), m('#8d6e63'), g, [s * 0.12, 0.16, 0], { rot: [0, 0, s * 0.7] });
        }
        break;
      case 'trap':
        for (const [x, z] of [
          [-0.18, -0.1],
          [0.18, -0.1],
          [0, 0.18],
          [0, -0.3],
          [0.3, 0.15],
          [-0.3, 0.15],
        ]) b.part(geo.cone(0.06, 0.22, 5), m('#cfd8dc'), g, [x, 0.11, z]);
        break;
      case 'treasure':
        b.part(geo.box(0.45, 0.28, 0.3), m('#a0522d'), g, [0, 0.16, 0]);
        b.part(geo.cyl(0.15, 0.15, 0.45, 10), m('#c0742d'), g, [0, 0.3, 0], { rot: [0, 0, Math.PI / 2], scale: [1, 1, 1] });
        b.part(geo.box(0.47, 0.05, 0.32), m('#ffd23f'), g, [0, 0.2, 0], { outline: 0 });
        b.part(geo.box(0.09, 0.11, 0.02), m('#ffd23f'), g, [0, 0.2, 0.16], { outline: 0 });
        g.rotation.y = Math.atan2(-it.x, -it.z);
        break;
      case 'empty':
        b.part(geo.ball(0.06, 6, 4), m('#ffffff'), g, [0, 0.03, 0], { scale: [1, 0.4, 1] });
        break;
    }
  }
  return b.finish(true);
}

function mulberry(a: number) {
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

