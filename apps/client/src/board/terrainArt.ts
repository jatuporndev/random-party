import * as THREE from 'three';
import { once } from '../render/cache';

function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, R: () => number) => void, seed: number, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, rand(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function wrapDraw(S: number, x: number, y: number, r: number, fn: (x: number, y: number) => void) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) fn(x + dx, y + dy);
}

function blotches(g: CanvasRenderingContext2D, R: () => number, S: number, rgb: string, n: number, a: [number, number], r: [number, number]) {
  for (let i = 0; i < n; i++) {
    const x = R() * S;
    const y = R() * S;
    const rr = r[0] + R() * (r[1] - r[0]);
    const alpha = a[0] + R() * (a[1] - a[0]);
    wrapDraw(S, x, y, rr, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, `rgba(${rgb},${alpha})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    });
  }
}

function speckle(g: CanvasRenderingContext2D, R: () => number, S: number, css: string, n: number, s: [number, number], a: number) {
  g.fillStyle = css;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * (0.4 + R() * 0.6);
    const z = s[0] + R() * (s[1] - s[0]);
    g.fillRect(R() * S, R() * S, z, z);
  }
  g.globalAlpha = 1;
}

export const groundDetail = () =>
  once('art.ground', () =>
    paint(
      256,
      256,
      (g, R) => {
        const S = 256;
        g.fillStyle = '#ededed';
        g.fillRect(0, 0, S, S);
        blotches(g, R, S, '255,255,255', 26, [0.25, 0.5], [18, 46]);
        blotches(g, R, S, '120,120,120', 30, [0.12, 0.28], [14, 40]);
        speckle(g, R, S, '#6a6a6a', 900, [1, 2.5], 0.5);
        speckle(g, R, S, '#ffffff', 500, [1, 2], 0.6);
        g.strokeStyle = 'rgba(90,90,90,0.35)';
        g.lineCap = 'round';
        for (let i = 0; i < 160; i++) {
          const x = R() * S;
          const y = R() * S;
          const a = -Math.PI / 2 + (R() - 0.5) * 0.9;
          const l = 3 + R() * 6;
          g.lineWidth = 1 + R();
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
          g.stroke();
        }
      },
      11,
    ),
  );

export const pathDetail = () =>
  once('art.path', () =>
    paint(
      256,
      256,
      (g, R) => {
        const S = 256;
        g.fillStyle = '#efe6d6';
        g.fillRect(0, 0, S, S);
        blotches(g, R, S, '150,120,90', 30, [0.12, 0.25], [12, 34]);
        for (let i = 0; i < 70; i++) {
          const x = R() * S;
          const y = R() * S;
          const r = 2 + R() * 5;
          wrapDraw(S, x, y, r, (px, py) => {
            g.fillStyle = `rgba(${150 + R() * 60},${140 + R() * 50},${120 + R() * 40},0.9)`;
            g.beginPath();
            g.ellipse(px, py, r, r * 0.75, R() * 3, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,0.35)';
            g.beginPath();
            g.ellipse(px - r * 0.25, py - r * 0.3, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
            g.fill();
          });
        }
        speckle(g, R, S, '#7a6650', 700, [1, 2], 0.45);
      },
      23,
    ),
  );

export const soilTexture = () =>
  once('art.soil', () =>
    paint(
      256,
      256,
      (g, R) => {
        const S = 256;
        const bands = ['#7a5a3c', '#6a4b31', '#5c4029', '#6e5034', '#4e3622', '#3d2a1b'];
        let y = 0;
        let k = 0;
        while (y < S) {
          const h = 26 + R() * 34;
          g.fillStyle = bands[k % bands.length];
          g.beginPath();
          g.moveTo(0, y);
          for (let x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin((x / S) * Math.PI * 2 * 2 + k) * 3);
          g.lineTo(S, y + h + 4);
          g.lineTo(0, y + h + 4);
          g.fill();
          y += h;
          k++;
        }
        for (let i = 0; i < 90; i++) {
          const x = R() * S;
          const yy = R() * S;
          const r = 2 + R() * 6;
          wrapDraw(S, x, yy, r, (px, py) => {
            const v = 90 + R() * 70;
            g.fillStyle = `rgb(${v},${v * 0.92},${v * 0.82})`;
            g.beginPath();
            g.ellipse(px, py, r, r * 0.7, R() * 3, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,0.25)';
            g.fillRect(px - r * 0.5, py - r * 0.5, r * 0.6, 1.5);
          });
        }
        speckle(g, R, S, '#2a1c10', 900, [1, 3], 0.5);
        speckle(g, R, S, '#c9a77a', 300, [1, 2], 0.4);
      },
      37,
    ),
  );

export const lipTexture = () =>
  once('art.lip', () =>
    paint(
      256,
      64,
      (g, R) => {
        const W = 256;
        g.clearRect(0, 0, W, 64);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(0, 0);
        let x = 0;
        while (x < W) {
          const w = 6 + R() * 16;
          const d = 18 + R() * 38;
          g.quadraticCurveTo(x + w * 0.5, d * 1.15, x + w, 14 + R() * 8);
          x += w;
        }
        g.lineTo(W, 0);
        g.closePath();
        g.fill();
        g.globalCompositeOperation = 'source-atop';
        const gr = g.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = gr;
        g.fillRect(0, 0, W, 64);
        speckle(g, R, 256, '#000000', 260, [1, 2], 0.25);
      },
      41,
    ),
  );

export const woodTexture = () =>
  once('art.wood', () =>
    paint(
      512,
      512,
      (g, R) => {
        const S = 512;
        const planks = 4;
        const ph = S / planks;
        for (let j = 0; j < planks; j++) {
          const base = 70 + R() * 18;
          g.fillStyle = `rgb(${base + 22},${base - 4},${base - 30})`;
          g.fillRect(0, j * ph, S, ph);
          for (let i = 0; i < 60; i++) {
            const y = j * ph + R() * ph;
            g.strokeStyle = `rgba(${R() < 0.5 ? '30,16,8' : '150,100,60'},${0.12 + R() * 0.18})`;
            g.lineWidth = 1 + R() * 2.5;
            g.beginPath();
            g.moveTo(0, y);
            for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x * 0.012 + i) * 3 + (R() - 0.5) * 1.5);
            g.stroke();
          }
          for (let k = 0; k < 2; k++) {
            const cx = R() * S;
            const cy = j * ph + ph * (0.3 + R() * 0.4);
            for (let r = 12; r > 2; r -= 3) {
              g.strokeStyle = `rgba(40,20,10,${0.25 + (12 - r) * 0.03})`;
              g.lineWidth = 1.5;
              g.beginPath();
              g.ellipse(cx, cy, r * 2.4, r, 0, 0, Math.PI * 2);
              g.stroke();
            }
          }
          g.fillStyle = 'rgba(15,8,4,0.85)';
          g.fillRect(0, j * ph, S, 3);
          g.fillStyle = 'rgba(255,220,170,0.08)';
          g.fillRect(0, j * ph + 3, S, 2);
          const seam = R() * S;
          g.fillStyle = 'rgba(15,8,4,0.8)';
          g.fillRect(seam, j * ph, 3, ph);
        }
      },
      53,
    ),
  );
