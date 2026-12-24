// Genera img/ciudad-del-este.svg (calles y agua) y muestra el recorrido del hilo.
// Datos: © colaboradores de OpenStreetMap, licencia ODbL.
// Uso: node tools/build-map.mjs datos.json
// datos.json sale de Overpass con esta consulta:
//   [out:json][timeout:60][bbox:-25.575,-54.70,-25.455,-54.565];
//   (way[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified)$"];way[natural=water];
//    relation[natural=water];way[waterway~"^(river|riverbank)$"];); out geom;
import { readFileSync, writeFileSync } from 'node:fs';

const { elements } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const WEST = -54.697, EAST = -54.588, NORTH = -25.459, SOUTH = -25.571, W = 1000;
const k = Math.cos(25.515 * Math.PI / 180), scale = W / ((EAST - WEST) * k), H = Math.round((NORTH - SOUTH) * scale);
const project = p => [(p.lon - WEST) * k * scale, (NORTH - p.lat) * scale];

function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  let far = 0, index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((points[i][0] - a[0]) * dx + (points[i][1] - a[1]) * dy) / l)) : 0;
    const d = Math.hypot(points[i][0] - a[0] - dx * t, points[i][1] - a[1] - dy * t);
    if (d > far) [far, index] = [d, i];
  }
  if (far <= tolerance) return [a, b];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}
// Une tramos que comparten extremos para gastar menos trazos.
function join(lines) {
  const key = p => p.map(v => v.toFixed(2)).join(), starts = new Map(), ends = new Map(), used = new Set(), joined = [];
  const add = (index, k, i) => (index.get(k) ?? index.set(k, []).get(k)).push(i);
  lines.forEach((l, i) => { add(starts, key(l[0]), i); add(ends, key(l.at(-1)), i); });
  const take = (index, k) => (index.get(k) ?? []).find(i => !used.has(i));
  lines.forEach((l, i) => {
    if (used.has(i)) return;
    used.add(i);
    let line = [...l];
    for (let n; (n = take(starts, key(line.at(-1)))) !== undefined;) { used.add(n); line.push(...lines[n].slice(1)); }
    for (let n; (n = take(ends, key(line[0]))) !== undefined;) { used.add(n); line = [...lines[n], ...line.slice(1)]; }
    joined.push(line);
  });
  return joined;
}
const inside = ([x, y]) => x > -20 && x < W + 20 && y > -20 && y < H + 20;
const path = (lines, tolerance) => lines.map(l => simplify(l, tolerance)).filter(l => l.length > 1 && l.some(inside))
  .map(l => 'M' + l.map(p => p.map(v => Math.round(v)).join(' ')).join('L')).join('');

const ways = elements.filter(e => e.type === 'way' && e.geometry);
const river = ways.filter(e => /R[ií]o Paran/.test(e.tags?.name ?? '') && e.tags.waterway === 'river').flatMap(e => e.geometry.map(project));
const riverX = y => river.reduce((best, p) => Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best)[0];
const paraguay = line => { const m = line[line.length >> 1]; return m[0] < riverX(m[1]); };
const roads = level => join(ways.filter(e => level.test(e.tags?.highway ?? '')).map(e => e.geometry.map(project)).filter(paraguay));

const water = [];
for (const e of elements) {
  if (e.tags?.natural !== 'water') continue;
  if (e.type === 'way' && e.geometry) water.push(e.geometry.map(project));
  if (e.type === 'relation') water.push(...join(e.members.filter(m => m.geometry).map(m => m.geometry.map(project))));
}

// Camino más corto por la ruta principal: del borde oeste al otro lado del Puente de la Amistad.
const graph = new Map(), node = p => p.lat.toFixed(6) + ',' + p.lon.toFixed(6), at = new Map();
for (const e of ways.filter(e => /trunk/.test(e.tags?.highway ?? ''))) e.geometry.forEach((p, i, g) => {
  at.set(node(p), project(p));
  if (!i) return;
  const a = node(g[i - 1]), b = node(p), d = Math.hypot(...at.get(a).map((v, n) => v - at.get(b)[n]));
  for (const [f, t] of [[a, b], [b, a]]) (graph.get(f) ?? graph.set(f, []).get(f)).push([t, d]);
});
const bridge = ways.filter(e => /Amistad|Amizade/.test(e.tags?.name ?? '') && e.tags.highway).flatMap(e => e.geometry);
const goal = node(bridge.reduce((a, b) => a.lon > b.lon ? a : b));
const distance = new Map([[goal, 0]]), previous = new Map(), open = new Set([goal]);
while (open.size) {
  const current = [...open].reduce((a, b) => distance.get(a) < distance.get(b) ? a : b);
  open.delete(current);
  for (const [next, d] of graph.get(current)) if (distance.get(current) + d < (distance.get(next) ?? Infinity)) {
    distance.set(next, distance.get(current) + d); previous.set(next, current); open.add(next);
  }
}
let step = [...distance.keys()].reduce((a, b) => at.get(a)[0] < at.get(b)[0] ? a : b);
const route = [];
for (; step; step = previous.get(step)) route.push(at.get(step));

const streets = path(roads(/^(residential|unclassified)$/), 2.5);
const minor = path(roads(/^(tertiary|secondary)$/), 2.2), major = path(roads(/^(motorway|trunk|primary)$/), 1.6);
const lake = path(water.filter(l => { const x = l.map(p => p[0]), y = l.map(p => p[1]); return Math.max(...x) - Math.min(...x) + Math.max(...y) - Math.min(...y) > 40; }), 2);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><!-- © colaboradores de OpenStreetMap, ODbL -->` +
  `<g id="mapa" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="${lake}" fill="currentColor" fill-rule="evenodd" fill-opacity=".09" stroke-width="1.2" stroke-opacity=".5"/>` +
  `<path d="${streets}" stroke-width=".7" stroke-opacity=".26"/><path d="${minor}" stroke-width="1.1" stroke-opacity=".34"/><path d="${major}" stroke-width="1.9" stroke-opacity=".62"/></g></svg>\n`;
writeFileSync(new URL('../img/ciudad-del-este.svg', import.meta.url), svg);
console.log(`viewBox 0 0 ${W} ${H} · ${Math.round(svg.length / 1024)} KB`);
console.log(simplify(route, 1.5).map(p => p.map(v => Math.round(v)).join(',')).join(' '));
