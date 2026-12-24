// Genera js/hand-geometry.js: dos manos en pinza como nubes de puntos.
// Uso: node tools/build-hands.mjs
// Cada mano es un campo de distancias (cápsulas unidas con suavidad) muestreado en su superficie.
// x = hacia los dedos, y = dorso, z = hacia quien mira. El origen es el punto de la pinza.
import { writeFileSync } from 'node:fs';

const POINTS = 15000;
const EXTENT = 4.2; // unidades que caben en un Int16

let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const rad = d => d * Math.PI / 180;

function capsule(p, [a, b, ra, rb]) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

function finger(base, angles, lengths, radii, spread = 0) {
  const chain = [];
  let from = base;
  angles.forEach((angle, i) => {
    const to = [from[0] + Math.cos(rad(angle)) * lengths[i], from[1] + Math.sin(rad(angle)) * lengths[i], from[2] + spread * lengths[i]];
    chain.push([from, to, radii[i], radii[i + 1]]);
    from = to;
  });
  return chain;
}

function buildHand(pose) {
  const fingers = [
    finger([0, 0, .3], pose.index, [.46, .28, .2], [.125, .108, .094, .076], .02),
    finger([.05, .04, .1], pose.middle, [.5, .32, .22], [.128, .11, .096, .078]),
    finger([.0, .02, -.1], pose.ring, [.46, .3, .21], [.12, .104, .09, .074], -.04),
    finger([-.09, -.03, -.29], pose.pinky, [.36, .22, .18], [.104, .088, .078, .064], -.1),
  ];
  const tip = fingers[0].at(-1)[1];
  // El pulgar llega por debajo hasta tocar la yema del índice.
  const thumbTip = [tip[0] - .035, tip[1] - .135, tip[2] + .03];
  const thumb = [
    [[-.78, -.14, .24], [-.36, -.42, .4], .19, .15],
    [[-.36, -.42, .4], [thumbTip[0] - .36, thumbTip[1] - .03, .42], .15, .118],
    [[thumbTip[0] - .36, thumbTip[1] - .03, .42], thumbTip, .122, .078],
  ];
  const wrist = [-1.02, -.05, 0];
  const palm = [
    ...fingers.map(f => [[wrist[0], wrist[1], f[0][0][2] * .42], f[0][0], .185, .14]),
    [[-.62, -.17, .16], [-.38, -.2, .2], .2, .14],
    [[-.7, -.14, -.16], [-.3, -.14, -.2], .19, .13],
    [wrist, [-1.7, -.02, 0], .2, .235],
    [[-1.7, -.02, 0], [-4, .06, 0], .235, .36],
  ];
  const chain = (p, list, k) => list.reduce((d, c) => smin(d, capsule(p, c), k), 9);
  const sdf = p => {
    let digits = 9;
    for (const f of fingers) digits = Math.min(digits, chain(p, f, .03));
    return smin(smin(digits, chain(p, palm, .14), .09), chain(p, thumb, .04), .07);
  };
  const gradient = p => {
    const e = .002, d = i => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return sdf(a) - sdf(b); };
    const g = [d(0), d(1), d(2)], l = Math.hypot(...g) || 1;
    return g.map(v => v / l);
  };

  const caps = [...fingers.flat(), ...thumb, ...palm];
  const area = caps.map(([a, b, ra, rb]) => (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + ra) * (ra + rb));
  const total = area.reduce((a, b) => a + b);
  const samples = [];
  while (samples.length < POINTS * 5) {
    let pick = rnd() * total, i = 0;
    while ((pick -= area[i]) > 0 && i < caps.length - 1) i++;
    const [a, b, ra, rb] = caps[i], t = rnd() * 1.16 - .08, r = ra + (rb - ra) * t;
    const th = rnd() * 6.2832, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u);
    const p = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t + r * [s * Math.cos(th), s * Math.sin(th), u][k]);
    for (let n = 0; n < 6; n++) { const d = sdf(p), g = gradient(p); for (let k = 0; k < 3; k++) p[k] -= d * g[k]; }
    if (Math.abs(sdf(p)) > .004) continue;
    // El antebrazo se deshace en polvo.
    if (rnd() > Math.min(1, Math.max(.05, 1 - (-1.15 - p[0]) / 2.4))) continue;
    samples.push([p, gradient(p)]);
  }
  // Iguala la densidad: las uniones entre cápsulas reciben muestras de más.
  const cell = p => p.map(v => Math.floor(v / .07)).join();
  const density = new Map();
  for (const [p] of samples) density.set(cell(p), (density.get(cell(p)) || 0) + 1);
  const chosen = samples
    .map(s => [Math.pow(rnd(), density.get(cell(s[0])) ** .75), s])
    .sort((a, b) => b[0] - a[0]).slice(0, POINTS).map(x => x[1]);
  const pinch = [(tip[0] + thumbTip[0]) / 2 + .02, (tip[1] + thumbTip[1]) / 2, tip[2]];
  return chosen.map(([p, n]) => [p.map((v, k) => v - pinch[k]), n]);
}

const hands = [
  buildHand({ index: [-14, -52, -78], middle: [2, -30, -50], ring: [16, -12, -30], pinky: [30, 6, -10] }),
  buildHand({ index: [-6, -50, -82], middle: [-8, -46, -70], ring: [2, -34, -58], pinky: [18, -14, -36] }),
];
// 6 bytes de posición (Int16) + 4 de normal (Int8, relleno) por punto.
const buffer = Buffer.alloc(hands.length * POINTS * 10);
hands.flat().forEach(([p, n], i) => {
  p.forEach((v, k) => buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v / EXTENT)) * 32767), i * 10 + k * 2));
  n.forEach((v, k) => buffer.writeInt8(Math.round(v * 127), i * 10 + 6 + k));
});
writeFileSync(new URL('../js/hand-geometry.js', import.meta.url),
  `window.handGeometry={points:${POINTS},extent:${EXTENT},data:"${buffer.toString('base64')}"};\n`);
console.log('js/hand-geometry.js', Math.round(buffer.length * 4 / 3 / 1024), 'KB');
