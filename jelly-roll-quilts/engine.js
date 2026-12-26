// Finds fabrics in a photo, lays out quilts and rates them. No DOM except canvases for fabric tiles.
const BOLT = 41;           // inches used across background fabric

// What the fabrics are cut from. Everything is sewn from 2½ in wide strips, so other precuts are cut into such strips first.
// row: usable strip length, rows: strips from one piece, count: pieces in a pack (null: one of every fabric in the photo)
const STOCKS = {
  jelly: { name: 'Jelly Roll', row: 41, rows: 1, count: 40, unit: 'strip', pack: 'roll', size: '2½ × 42 in' },
  charm: { name: 'Charm Pack', row: 5, rows: 2, count: 42, unit: 'square', pack: 'pack', size: '5 × 5 in' },
  cake: { name: 'Layer Cake', row: 10, rows: 4, count: 42, unit: 'square', pack: 'pack', size: '10 × 10 in' },
  fat: { name: 'Fat Quarters', row: 21, rows: 7, count: null, unit: 'fat quarter', pack: 'bundle', size: '18 × 22 in' },
};
let STOCK = STOCKS.jelly, WOF = 41, ROLL = 40;   // WOF: inches of 2½ in strip in one piece, ROLL: pieces in a pack
function setStock(id, fabrics = 40) { STOCK = STOCKS[id] || STOCKS.jelly; WOF = STOCK.row * STOCK.rows; ROLL = STOCK.count || Math.max(1, fabrics); }
// Inches a cut takes from a piece of fabric, with the share of the strip end that is lost
const cost = len => STOCK.rows === 1 ? len : STOCK.row / Math.floor((STOCK.row + .001) / len);
const per = (...lens) => Math.floor(WOF / lens.reduce((s, l) => s + cost(l), 0) + .001);   // how many times such a group of cuts fits
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] || 0; };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(a, r) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

function lab(r, g, b) {
  const f = v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; };
  const R = f(r), G = f(g), B = f(b), h = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = h((.4124 * R + .3576 * G + .1805 * B) / .95047), y = h(.2126 * R + .7152 * G + .0722 * B), z = h((.0193 * R + .1192 * G + .9505 * B) / 1.08883);
  return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}
const dE = (p, q) => Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
const hexLab = h => lab(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));

// ---------- finding swatches: white gaps by rows, then by columns ----------
function findSwatches(img) {
  const { width: W, height: H, data: d } = img;
  // Gap color: the lightest color in the photo (paper is not always pure white)
  const top = [0, 1, 2].map(j => { const v = []; for (let i = j; i < d.length; i += 4 * 97) v.push(d[i]); v.sort((p, q) => p - q); return v[v.length * .985 | 0]; });
  const dark = (x, y) => { const i = (y * W + x) * 4; return Math.max(0, top[0] - d[i]) + Math.max(0, top[1] - d[i + 1]) + Math.max(0, top[2] - d[i + 2]); };
  // Runs between gaps. A "gap" that is too wide is a light fabric, not a gap.
  const cutAt = (level, tol) => {
    const n = level.length, runs = [];
    for (let i = 0; i < n; i++) { const g = level[i] < tol, l = runs.at(-1); if (l && l.g === g) l.b = i + 1; else runs.push({ g, a: i, b: i + 1 }); }
    const cells = runs.filter(r => !r.g && r.b - r.a > n * .012);
    const m = median(cells.map(r => r.b - r.a));
    runs.forEach(r => { if (r.g && m && r.b - r.a > m * .6 && r.a > 0 && r.b < n) cells.push(r); });
    return cells.sort((p, q) => p.a - q.a);
  };
  // Try several thresholds: the best one gives the most cells of equal size
  const cut = (n, m, get) => {
    const level = Array.from({ length: n }, (_, i) => { const v = new Uint16Array(m); for (let j = 0; j < m; j++) v[j] = get(i, j); v.sort(); return v[m * .93 | 0]; });
    let best = [], top = -1e9;
    for (const tol of [16, 24, 32, 42, 54, 66]) {
      const c = cutAt(level, tol), md = median(c.map(r => r.b - r.a)), same = c.filter(r => Math.abs(r.b - r.a - md) < md * .2).length, s = same * 2 - c.length;
      if (s > top) { top = s; best = c; }
    }
    return best;
  };
  const rows = cut(H, W, (y, x) => dark(x, y));
  let cells = [];
  rows.forEach((r, ri) => {
    const h = r.b - r.a;
    const cols = cut(W, h, (x, y) => dark(x, r.a + y));
    const m = median(cols.map(c => c.b - c.a));
    // join pieces of one fabric back together
    for (let i = 0; i < cols.length - 1; i++)
      if (Math.min(cols[i].b - cols[i].a, cols[i + 1].b - cols[i + 1].a) < m * .6 && cols[i + 1].b - cols[i].a < m * 1.15) { cols[i] = { a: cols[i].a, b: cols[i + 1].b }; cols.splice(i + 1, 1); i--; }
    cols.forEach(c => cells.push({ x: c.a, y: r.a, w: c.b - c.a, h, ri, only: cols.length === 1 }));
  });
  const mh = median(cells.map(c => c.h)), mw = median(cells.map(c => c.w));
  cells = cells.filter(c => c.h > mh * .45 && c.w > mw * .45 && c.w > 12 && c.h > 12 && !(c.only && cells.length > 4 && c.w > W * .7));
  return cells.map(c => {
    const edge = (c.x < 4 || c.x + c.w > W - 4) && (c.y < 4 || c.y + c.h > H - 4);
    const k = edge ? .13 : .03;   // corner swatches are often rounded
    return { x: (c.x + c.w * k) / W, y: (c.y + c.h * k) / H, w: c.w * (1 - 2 * k) / W, h: c.h * (1 - 2 * k) / H };
  });
}

function splitFrame(f, rows, cols) {
  const out = [], w = f.w / cols, h = f.h / rows, k = rows * cols > 1 ? .05 : 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: f.x + (c + k) * w, y: f.y + (r + k) * h, w: w * (1 - 2 * k), h: h * (1 - 2 * k) });
  return out;
}

// ---------- fabric: mirrored tile and its color ----------
function makeFabrics(photo, frames) {
  return frames.map(f => {
    const sx = f.x * photo.width, sy = f.y * photo.height, w = Math.max(4, Math.round(f.w * photo.width)), h = Math.max(4, Math.round(f.h * photo.height));
    const t = document.createElement('canvas'); t.width = 2 * w; t.height = 2 * h;
    const c = t.getContext('2d', { willReadFrequently: true });
    [[1, 1, 0, 0], [-1, 1, 2 * w, 0], [1, -1, 0, 2 * h], [-1, -1, 2 * w, 2 * h]].forEach(m => { c.setTransform(m[0], 0, 0, m[1], m[2], m[3]); c.drawImage(photo, sx, sy, w, h, 0, 0, w, h); });
    const d = c.getImageData(0, 0, w, h).data, N = 6, g = Array.from({ length: N * N }, () => [0, 0, 0, 0]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, k = g[(y * N / h | 0) * N + (x * N / w | 0)]; k[0] += d[i]; k[1] += d[i + 1]; k[2] += d[i + 2]; k[3]++; }
    const rgb = [0, 1, 2].map(j => g.reduce((s, k) => s + k[j], 0) / (w * h));
    const L = g.filter(k => k[3]).map(k => lab(k[0] / k[3], k[1] / k[3], k[2] / k[3]).L), ml = mean(L);
    const o = lab(...rgb);
    return { tile: t, w, h, rgb, ...o, C: Math.hypot(o.a, o.b), hue: (Math.atan2(o.b, o.a) * 180 / Math.PI + 360) % 360, big: Math.sqrt(mean(L.map(v => (v - ml) ** 2))) };
  });
}

// ---------- cutting: each piece comes from a strip that still has room for it ----------
let shortage = false;      // set when the strips run out, so build() adds another roll
function cutter(strips, r) {
  const left = strips.map(f => ({ f, len: WOF }));
  const take = (len, avoid = []) => {
    let near = [];                 // strips with the most left, other fabrics than the ones to avoid if possible
    for (const no of avoid.length ? [avoid, []] : [avoid]) {
      let top = 0;
      for (const s of left) if (s.len > top && s.len >= len && !no.includes(s.f)) top = s.len;
      if (top) { near = left.filter(s => s.len >= len && s.len >= top - 12 && !no.includes(s.f)); break; }
    }
    if (!near.length) { shortage = true; return strips[0]; }
    const s = near[r() * near.length | 0]; s.len -= len; return s.f;
  };
  take.fits = len => left.some(s => s.len >= len);
  return take;
}
// n equal pieces, at most `per` from one strip, spread over as many strips as possible
function bag(strips, n, per, r) {
  if (per < 1 || n > strips.length * per) shortage = true;
  const s = shuffle(strips, r); return shuffle(Array.from({ length: n }, (_, i) => s[i % s.length]), r);
}
const some = (S, n, r) => { if (n > S.length) shortage = true; return shuffle(S, r).slice(0, n); };
const evenly = (a, n) => { if (n > a.length) shortage = true; return Array.from({ length: n }, (_, i) => a[Math.min(a.length - 1, Math.floor((i + .5) * a.length / n))]); };

// Piece: x,y,w,h in finished inches; f is the fabric index or -1 (background); v means a vertical strip; p holds polygon points.
// Pieces set at 45 degrees also have cut, the finished size [w, h] before the quilt is trimmed, and turn, the corner and direction of the print
const R = (x, y, w, h, f, v = h > w) => ({ x, y, w, h, f, v });
const long = p => Math.max(...p.cut || [p.w, p.h]) + .5;
const byL = (S, F) => [...S].sort((a, b) => F[a].L - F[b].L);
function tiers(S, F, k, r) {     // k groups from dark to light
  const s = byL(S, F), n = s.length / k; return Array.from({ length: k }, (_, i) => shuffle(s.slice(i * n, (i + 1) * n), r));
}
const contrasty = (S, F, bg, part = .9) => [...S].sort((a, b) => dE(F[b], bg) - dE(F[a], bg)).slice(0, Math.round(S.length * part));
// Longest pieces are cut first; pieces of one block get different fabrics
function cutJobs(jobs) {
  const seen = {};
  jobs.sort((a, b) => long(b.q) - long(a.q)).forEach(j => { const u = seen[j.b] ||= []; j.q.f = j.take(cost(long(j.q)), u); u.push(j.q.f); });
}

// unit: size of one repeat, base: what is added once, std: repeats across and down in the standard size, min: fewest repeats.
// make gets nx and ny, the repeats across and down; strips S come in full rolls.
const DESIGNS = [
  { id: 'log', name: 'Log Cabin', level: 'Medium', unit: [10, 10], base: [0, 0], std: [4, 6], note: 'The light and dark halves of the blocks join into large diamonds.',
    make(S, F, r, bg, nx, ny) {
      const c = [...S].sort((a, b) => F[b].C - F[a].C).slice(0, Math.max(1, S.length * .05)), rest = byL(S, F);
      c.forEach(f => rest.splice(rest.indexOf(f), 1));
      const half = Math.max(1, Math.round(S.length * .4)), light = cutter(rest.slice(-half), r), dark = cutter(rest.slice(0, -half), r), mid = cutter(c, r), P = [], jobs = [];
      for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
        // the light side is top left of the center; the blocks are turned so equal corners meet
        const t = this.turn ? this.turn(bx, by, nx, ny) : [[0, 1], [3, 2]][by % 2][bx % 2], fx = t === 1 || t === 2, fy = t > 1;
        const add = (x, y, w, h, take) => { const [X, Y, A, B] = fx ? (fy ? [10 - x - w, 10 - y - h, w, h] : [10 - y - h, x, h, w]) : (fy ? [y, 10 - x - w, h, w] : [x, y, w, h]), q = R(bx * 10 + X, by * 10 + Y, A, B, 0); P.push(q); jobs.push({ q, take, b: by * nx + bx }); };
        add(4, 4, 2, 2, mid);
        add(4, 2, 2, 2, light); add(2, 2, 2, 4, light); add(2, 6, 4, 2, dark); add(6, 2, 2, 6, dark);
        add(2, 0, 6, 2, light); add(0, 0, 2, 8, light); add(0, 8, 8, 2, dark); add(8, 0, 2, 10, dark);
      }
      cutJobs(jobs); return { P };
    } },
  { id: 'coins', name: 'Stacked Coins', level: 'Easy', bg: true, unit: [11, 2], base: [3, 6], std: [5, 32], min: [1, 4], note: 'Stacks of short strips with a calm background between them. The prints are easy to see.',
    make(S, F, r, bg, nx, ny) {
      const P = [], all = bag(S, nx * ny, per(8.5), r), H = ny * 2 + 6;
      for (let i = 0; i < nx; i++) spread(all.slice(i * ny, (i + 1) * ny)).forEach((f, j) => P.push(R(3 + i * 11, 3 + j * 2, 8, 2, f, false)));
      for (let i = 0; i <= nx; i++) P.push(R(i * 11, 0, 3, H, -1));
      for (let i = 0; i < nx; i++) P.push(R(3 + i * 11, 0, 8, 3, -1), R(3 + i * 11, H - 3, 8, 3, -1));
      return { P };
    } },
  { id: 'stars', name: 'Sawtooth Stars', level: 'Hard', bg: true, unit: [10, 10], base: [2, 2], std: [5, 7], note: 'Scrappy stars, each with a center from another fabric.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, take = cutter(contrasty(S, F, bg), r), pts = Array.from({ length: n }, () => take(8 * cost(2.5))), mid = pts.map(f => take(4 * cost(2.5), [f])), P = sash(nx, ny, 8);
      for (let i = 0; i < n; i++) {
        const X = 2 + (i % nx) * 10, Y = 2 + (i / nx | 0) * 10, f = pts[i], c = mid[i];
        for (const [x, y] of [[0, 0], [6, 0], [0, 6], [6, 6]]) P.push(R(X + x, Y + y, 2, 2, -1));
        for (const [x, y] of [[2, 2], [4, 2], [2, 4], [4, 4]]) P.push(R(X + x, Y + y, 2, 2, c));
        P.push(R(X + 2, Y, 4, 2, -1), R(X + 2, Y + 6, 4, 2, -1), R(X, Y + 2, 2, 4, -1), R(X + 6, Y + 2, 2, 4, -1));
        P.push(tri(X + 2, Y, 'bl', f), tri(X + 4, Y, 'br', f), tri(X + 2, Y + 6, 'tl', f), tri(X + 4, Y + 6, 'tr', f));
        P.push(tri(X, Y + 2, 'tr', f), tri(X, Y + 4, 'br', f), tri(X + 6, Y + 2, 'tl', f), tri(X + 6, Y + 4, 'bl', f));
      }
      return { P };
    } },
  { id: 'trip', name: 'Scrappy Trip Around the World', level: 'Medium', unit: [12, 12], base: [0, 0], std: [3, 4], note: 'Small squares run diagonally from dark to light and form diamonds.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, m = Math.ceil(n / 2), T = tiers(some(S, 6 * m, r), F, 6, r), P = [], order = shuffle(Array.from({ length: n }, (_, i) => i % m), r);
      for (let b = 0; b < n; b++) {
        const bx = b % nx, by = b / nx | 0;
        for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
          const u = bx % 2 ? 5 - x : x, v = by % 2 ? 5 - y : y;
          P.push(R((bx * 6 + x) * 2, (by * 6 + y) * 2, 2, 2, T[(u + v + 1) % 6][order[b]]));
        }
      }
      return { P, sets: Array.from({ length: m }, (_, k) => T.map(t => t[k])) };
    } },
  { id: 'rail', name: 'Rail Fence', level: 'Easy', unit: [8, 8], base: [0, 0], std: [5, 8], note: 'Every other four-strip block is turned, which makes a zigzag.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, m = Math.ceil(n / 4), T = tiers(some(S, 4 * m, r), F, 4, r), P = [];
      shuffle(Array.from({ length: n }, (_, i) => i % m), r).forEach((k, b) => {
        const bx = b % nx, by = b / nx | 0, X = bx * 8, Y = by * 8, turn = (bx + by) % 2;
        for (let i = 0; i < 4; i++) P.push(turn ? R(X + i * 2, Y, 2, 8, T[i][k]) : R(X, Y + i * 2, 8, 2, T[i][k]));
      });
      return { P, sets: Array.from({ length: m }, (_, k) => T.map(t => t[k])) };
    } },
  { id: 'race', name: 'Jelly Roll Race', level: 'Very easy', unit: [2, 2], base: [0, 0], std: [26, 32], min: [4, 3], note: 'The strips are sewn into one long ribbon, and the ribbon becomes the rows.',
    make(S, F, r, bg, nx, ny, custom) {
      if (!custom) {                                      // standard size: fold in half five times
        const order = spread(shuffle(S, r));
        let x = -18, rows = [[]];                         // the first 18" is cut off so the joins do not line up
        order.forEach(f => { rows[0].push({ a: Math.max(0, x), b: x + WOF, f }); x += WOF; });
        let L = x;
        for (let k = 0; k < 5; k++) {
          const h = L / 2, a = rows.map(q => q.filter(s => s.a < h).map(s => ({ ...s, b: Math.min(s.b, h) })));
          const b = rows.map(q => q.filter(s => s.b > h).map(s => ({ f: s.f, a: L - s.b, b: L - Math.max(s.a, h) })));
          rows = [...a, ...b.reverse()]; L = h;
        }
        return { W: L, sets: [order], P: rows.flatMap((q, y) => q.map(s => R(s.a, y * 2, s.b - s.a, 2, s.f, false))) };
      }
      const W = nx * 2, m = Math.ceil((18 + ny * (W + .5)) / (WOF - .5)), order = spread(some(S, m, r)), P = [];
      let i = 0, left = WOF - 18.5;                       // any other size: cut the ribbon into rows
      const gap = Math.ceil(WOF / W) + 1, mixed = Array.from({ length: ny }, (_, y) => y).sort((a, b) => a % gap - b % gap || a - b);
      for (const y of mixed) {                            // neighbors on the ribbon do not end up side by side
        let x = 0;
        while (x < W - .01) { if (left < .6) { i++; left = WOF - .5; } const n = Math.min(left, W - x); P.push(R(x, y * 2, n, 2, order[i] ?? order[0], false)); x += n; left -= n; }
        left -= .5;
      }
      return { P, sets: [order] };
    } },
  { id: 'ombre', name: 'Ombre Squares', level: 'Medium', unit: [2, 2], base: [0, 0], std: [20, 32], min: [3, 3], note: 'The squares are sorted by color from corner to corner.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, m = Math.max(Math.ceil(n / per(2.5)), Math.min(S.length, 40, n)), o = evenly(colorOrder(S, F), Math.min(m, S.length)), cells = [];
      if (n > S.length * per(2.5)) shortage = true;
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) cells.push({ x, y, k: x / nx * 23 + y / ny * 32 + r() * 3.2 });
      cells.sort((a, b) => a.k - b.k);
      return { P: cells.map((c, i) => R(c.x * 2, c.y * 2, 2, 2, o[Math.floor(i * o.length / n)])) };
    } },
  { id: 'plus', name: 'Plus Quilt', level: 'Medium', unit: [2, 2], base: [0, 0], std: [20, 26], min: [5, 5], note: 'The pluses interlock with no background, so the whole top comes from the roll.',
    make(S, F, r, bg, W, H) {
      const take = cutter(S, r), P = [], at = {};
      const clip = (x, y, w, h, f) => { const a = Math.max(0, x), b = Math.max(0, y), c = Math.min(W, x + w), d = Math.min(H, y + h); if (c > a && d > b) P.push(R(a * 2, b * 2, (c - a) * 2, (d - b) * 2, f, false)); };
      for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) if (((x + 2 * y) % 5 + 5) % 5 === 0) {
        const inside = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < W && y + b >= 0 && y + b < H).length;
        if (!inside) continue;
        const f = at[x + ',' + y] = take(inside === 5 ? cost(6.5) + 2 * cost(2.5) : inside * cost(2.5), [[-2, 1], [-1, -2], [1, 2], [2, -1], [-1, 3], [1, -3]].map(([a, b]) => at[(x + a) + ',' + (y + b)]));
        clip(x - 1, y, 3, 1, f); clip(x, y - 1, 1, 1, f); clip(x, y + 1, 1, 1, f);
      }
      return { P };
    } },
  { id: 'trees', name: 'Strip Trees', level: 'Medium', bg: true, unit: [12, 12], base: [2, 2], std: [5, 6], note: 'Each tree has four tiers in different fabrics.',
    make(S, F, r, bg, nx, ny) {
      const rest = contrasty(S, F, bg), trunks = byL(rest, F).slice(0, Math.max(1, S.length / 20)); trunks.forEach(f => rest.splice(rest.indexOf(f), 1));
      const take = cutter(rest, r), n = nx * ny, trunk = bag(trunks, n, per(2.5), r), P = [{ ...R(0, 0, nx * 12 + 2, ny * 12 + 2, -1), plain: true }], jobs = [];
      for (let i = 0; i < n; i++) {
        const X = 2 + (i % nx) * 12, Y = 2 + (i / nx | 0) * 12;
        [4, 6, 8, 10].forEach((w, t) => {
          const x = X + 5 - w / 2, y = Y + t * 2, q = { ...R(x, y, w, 2, 0), p: w === 4 ? [[x, y + 2], [x + 2, y], [x + 4, y + 2]] : [[x, y + 2], [x + 2, y], [x + w - 2, y], [x + w, y + 2]] };
          P.push(q); jobs.push({ q, take, b: i });
        });
        P.push(R(X + 4, Y + 8, 2, 2, trunk[i], true));
      }
      cutJobs(jobs);
      return { P, bg: [[2.5, 2.5, n * 10], [1.5, 2.5, n * 2], [2.5, 3.5, n * 2], [2.5, 4.5, n * 2], [2.5, 10.5, (nx + 1) * ny], [2.5, nx * 12 + 2.5, ny + 1]] };
    } },
  { id: 'friend', name: 'Friendship Stars', level: 'Medium', bg: true, unit: [6, 6], base: [4, 4], std: [9, 12], note: 'Small stars with a spin, three from every strip.',
    make(S, F, r, bg, nx, ny) {
      const P = frame(nx * 6 + 4, ny * 6 + 4);
      spread(bag(contrasty(S, F, bg), nx * ny, per(2.5, 2.5, 2.5, 2.5, 2.5), r)).forEach((f, i) => {
        const X = 2 + (i % nx) * 6, Y = 2 + (i / nx | 0) * 6;
        for (const [x, y] of [[0, 0], [4, 0], [0, 4], [4, 4], [2, 0], [4, 2], [2, 4], [0, 2]]) P.push(R(X + x, Y + y, 2, 2, -1));
        P.push(R(X + 2, Y + 2, 2, 2, f), tri(X + 2, Y, 'bl', f), tri(X + 4, Y + 2, 'tl', f), tri(X + 2, Y + 4, 'tr', f), tri(X, Y + 2, 'br', f));
      });
      return { P };
    } },
  { id: 'chain', name: 'Double Irish Chain', level: 'Easy', bg: true, unit: [10, 10], base: [0, 0], std: [7, 9], note: 'Chains of squares cross a plain background.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, sq = bag(contrasty(S, F, bg), Math.ceil(n / 2) * 13 + (n >> 1) * 4, per(2.5), r), P = [];
      let i = 0;
      for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
        const X = bx * 10, Y = by * 10;
        if ((bx + by) % 2) {
          P.push(R(X + 2, Y, 6, 2, -1), R(X + 2, Y + 8, 6, 2, -1), R(X, Y + 2, 10, 6, -1));
          for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]]) P.push(R(X + x, Y + y, 2, 2, sq[i++]));
        } else for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) P.push(R(X + x * 2, Y + y * 2, 2, 2, (x + y) % 2 ? -1 : sq[i++]));
      }
      return { P };
    } },
  { id: 'court', name: 'Courthouse Steps', level: 'Medium', unit: [10, 10], base: [0, 0], std: [4, 6], note: 'Light steps left and right, dark steps above and below.',
    make(S, F, r, bg, nx, ny) {
      const s = byL(S, F), cutAt = S.length * .6, dark = cutter(s.slice(0, cutAt), r), light = cutter(s.slice(cutAt), r), P = [], jobs = [];
      for (let b = 0; b < nx * ny; b++) {
        const add = (x, y, w, h, take) => { const q = R(b % nx * 10 + x, (b / nx | 0) * 10 + y, w, h, 0); P.push(q); jobs.push({ q, take, b }); };
        add(4, 4, 2, 2, dark); add(2, 4, 2, 2, light); add(6, 4, 2, 2, light); add(2, 2, 6, 2, dark); add(2, 6, 6, 2, dark);
        add(0, 2, 2, 6, light); add(8, 2, 2, 6, light); add(0, 0, 10, 2, dark); add(0, 8, 10, 2, dark);
      }
      cutJobs(jobs); return { P };
    } },
  { id: 'weave', name: 'Basket Weave', level: 'Easy', unit: [6, 6], base: [0, 0], std: [8, 9], min: [2, 2], note: 'Light blocks lie across, dark blocks stand up, like a woven basket.',
    make(S, F, r, bg, nx, ny) {
      const s = byL(S, F), half = Math.floor(S.length * .45 / 3) * 3, n = nx * ny, P = [];
      const cut = (a, k) => { const m = Math.ceil(k / 6), x = some(a, m * 3, r); return Array.from({ length: m }, (_, i) => x.slice(i * 3, i * 3 + 3)); };
      const D = cut(s.slice(0, half), n >> 1), E = cut(s.slice(-half), Math.ceil(n / 2)), deal = (a, k) => shuffle(Array.from({ length: k }, (_, i) => a[i % a.length]), r), dark = deal(D, n >> 1), light = deal(E, Math.ceil(n / 2));
      for (let b = 0; b < n; b++) {
        const x = b % nx, y = b / nx | 0, up = (x + y) % 2;
        (up ? dark : light).pop().forEach((f, i) => P.push(up ? R(x * 6 + i * 2, y * 6, 2, 6, f ?? 0) : R(x * 6, y * 6 + i * 2, 6, 2, f ?? 0)));
      }
      return { P, sets: [...D, ...E], dark: D.length };
    } },
  { id: 'pin', name: 'Pinwheels', level: 'Medium', bg: true, unit: [5, 5], base: [3, 3], std: [10, 13], note: 'Four half-square triangles make each little pinwheel.',
    make(S, F, r, bg, nx, ny) {
      const P = frame(nx * 5 + 3, ny * 5 + 3);
      spread(bag(contrasty(S, F, bg), nx * ny, per(2.5, 2.5, 2.5, 2.5), r)).forEach((f, i) => {
        const X = 2 + i % nx * 5, Y = 2 + (i / nx | 0) * 5, right = i % nx < nx - 1;
        for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) P.push(R(X + x, Y + y, 2, 2, -1));
        if (right) P.push(R(X + 4, Y, 1, 4, -1));
        if (i < nx * (ny - 1)) P.push(R(X, Y + 4, right ? 5 : 4, 1, -1));
        P.push(tri(X, Y, 'bl', f), tri(X + 2, Y, 'tl', f), tri(X + 2, Y + 2, 'tr', f), tri(X, Y + 2, 'br', f));
      });
      return { P };
    } },
  { id: 'geese', name: 'Flying Geese', level: 'Medium', bg: true, unit: [6, 2], base: [2, 4], std: [8, 36], min: [1, 4], note: 'Columns of geese, all flying up.',
    make(S, F, r, bg, nx, ny) {
      const W = nx * 6 + 2, P = [];
      spread(bag(contrasty(S, F, bg), nx * ny, per(4.5), r)).forEach((f, i) => {
        const X = 2 + i % nx * 6, Y = 2 + (i / nx | 0) * 2;
        P.push(R(X, Y, 2, 2, -1), R(X + 2, Y, 2, 2, -1), { ...R(X, Y, 4, 2, f), p: [[X, Y + 2], [X + 2, Y], [X + 4, Y + 2]] });
      });
      for (let i = 0; i <= nx; i++) P.push(R(i * 6, 2, 2, ny * 2, -1));
      P.push(R(0, 0, W, 2, -1), R(0, ny * 2 + 2, W, 2, -1));
      return { P };
    } },
  { id: 'hearts', name: 'Strip Hearts', level: 'Medium', bg: true, unit: [10, 10], base: [2, 2], std: [5, 7], note: 'Each heart is built from rows of different fabrics.',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, take = cutter(contrasty(S, F, bg), r), P = [{ ...R(0, 0, nx * 10 + 2, ny * 10 + 2, -1), plain: true }], jobs = [];
      for (let i = 0; i < n; i++) {
        const X = 2 + i % nx * 10, Y = 2 + (i / nx | 0) * 10, add = (x, y, w, pts) => { const q = { ...R(X + x, Y + y, w, 2, 0), p: pts.map(([a, b]) => [X + a, Y + b]) }; P.push(q); jobs.push({ q, take, b: i }); };
        add(0, 0, 4, [[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 2]]); add(4, 0, 4, [[4, 1], [5, 0], [7, 0], [8, 1], [8, 2], [4, 2]]);
        add(0, 2, 8, [[0, 2], [8, 2], [8, 4], [0, 4]]); add(0, 4, 8, [[0, 4], [8, 4], [6, 6], [2, 6]]); add(2, 6, 4, [[2, 6], [6, 6], [4, 8]]);
      }
      cutJobs(jobs);
      return { P, bg: [[1.5, 1.5, n * 4], [2.5, 2.5, n * 6], [2.5, 8.5, (nx + 1) * ny], [2.5, nx * 10 + 2.5, ny + 1]] };
    } },
  { id: 'waves', name: 'Bargello Waves', level: 'Hard', unit: [2, 2], base: [0, 0], std: [20, 32], min: [4, 6], note: 'Color-sorted strip sets are cut into rows and shifted to make waves.',
    make(S, F, r, bg, nx, ny) {
      const per = Math.ceil(nx / 20), P = [], turn = r() * 20 | 0, most = S.length / 20; let m = Math.min(2, ny);
      while (Math.ceil(ny / m) * per > 16) m++;
      if (m > most) { shortage = true; m = most; }
      const o = colorOrder(S, F), sets = Array.from({ length: m }, (_, k) => o.filter((_, i) => i % most === k));
      for (let y = 0; y < ny; y++) { const d = Math.round(4 * Math.sin(y / 32 * 4 * Math.PI)) + turn; for (let x = 0; x < nx; x++) P.push(R(x * 2, y * 2, 2, 2, sets[y % m][(x + d + 40) % 20])); }
      return { P, sets, per };
    } },
  { id: 'check', name: 'Checkerboard', level: 'Easy', unit: [2, 2], base: [0, 0], std: [20, 32], min: [3, 3], note: 'Light and dark squares take turns. Simple and scrappy.',
    make(S, F, r, bg, nx, ny) {
      const s = byL(S, F), h = S.length / 2, n = nx * ny, l = bag(s.slice(h), Math.ceil(n / 2), per(2.5), r), d = bag(s.slice(0, h), n >> 1, per(2.5), r), P = [];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) P.push(R(x * 2, y * 2, 2, 2, ((x + y) % 2 ? d : l).pop()));
      return { P };
    } },
  { id: 'bricks', name: 'Brick Wall', level: 'Very easy', unit: [8, 2], base: [0, 0], std: [5, 32], min: [1, 3], note: 'Short strips laid like bricks, every other row shifted by half.',
    make(S, F, r, bg, nx, ny) {
      const take = cutter(S, r), odd = ny >> 1, full = spread(shuffle(Array.from({ length: nx * ny - odd }, () => take(cost(8.5))), r)), half = Array.from({ length: odd * 2 }, () => take(cost(4.5))), P = [], W = nx * 8;
      for (let y = 0; y < ny; y++) {
        const k = y % 2;
        if (k) P.push(R(0, y * 2, 4, 2, half.pop()), R(W - 4, y * 2, 4, 2, half.pop()));
        for (let x = 0; x < nx - k; x++) P.push(R(x * 8 + k * 4, y * 2, 8, 2, full.pop()));
      }
      return { P };
    } },
  { id: 'spools', name: 'Thread Spools', level: 'Medium', bg: true, unit: [10, 10], base: [2, 2], std: [5, 7], note: 'Dark fabrics make the spools, all the others are the thread.',
    make(S, F, r, bg, nx, ny) {
      const s = byL(contrasty(S, F, bg, .95), F), k = S.length * .45, n = nx * ny, ends = bag(s.slice(0, k), n, per(8.5, 8.5), r), thread = bag(s.slice(k), n, per(4.5, 4.5), r), P = sash(nx, ny, 8);
      for (let i = 0; i < n; i++) {
        const X = 2 + i % nx * 10, Y = 2 + (i / nx | 0) * 10, e = ends[i], t = thread[i];
        for (const y of [0, 6]) for (const x of [0, 6]) P.push(R(X + x, Y + y, 2, 2, -1));
        P.push(R(X, Y + 2, 2, 4, -1), R(X + 6, Y + 2, 2, 4, -1), R(X + 2, Y + 2, 4, 2, t), R(X + 2, Y + 4, 4, 2, t));
        P.push({ ...R(X, Y, 8, 2, e), p: [[X, Y], [X + 8, Y], [X + 6, Y + 2], [X + 2, Y + 2]] }, { ...R(X, Y + 6, 8, 2, e), p: [[X + 2, Y + 6], [X + 6, Y + 6], [X + 8, Y + 8], [X, Y + 8]] });
      }
      return { P };
    } },
  { id: 'spiral', name: 'Giant Log Cabin', level: 'Easy', std: [13, 0], note: 'One big block. Strips are joined in color order and wrap around the center.',
    // nx: rounds, ny: how much longer than wide the quilt is (negative: wider than long)
    make(S, F, r, bg, k, d) {
      const W = 2 + 4 * k + Math.max(0, -d), H = 2 + 4 * k + Math.max(0, d), logs = 1 + 4 * k, m = Math.ceil((W * H / 2 + logs / 2) / (WOF - .5)) + 1;
      const o = evenly(colorOrder(S, F), Math.min(m, S.length)), P = []; let i = 0, left = WOF, x = 2 * k, y = 2 * k, w = W - 4 * k, h = H - 4 * k;
      if (m > S.length) shortage = true;
      const log = (X, Y, len, v, back) => {       // one side: takes ribbon from the current strip, then the next one
        let at = 0; left -= .5;
        while (at < len - .01) {
          if (left < 1) { i++; left = WOF - .5; }
          const n = Math.min(left, len - at), a = back ? len - at - n : at, f = o[i] ?? o.at(-1); left -= n;
          P.push(v ? R(X, Y + a, 2, n, f, true) : R(X + a, Y, n, 2, f, false)); at += n;
        }
      };
      log(x, y, Math.max(w, h), h > w);
      for (let c = 0; c < k; c++) { log(x, y - 2, w, false); y -= 2; h += 2; log(x + w, y, h, true); w += 2; log(x, y + h, w, false, true); h += 2; log(x - 2, y, h, true, true); x -= 2; w += 2; }
      return { W, H, P, sets: [o.slice(0, i + 1)] };
    } },
];

// Patterns made of blocks can be set in several ways; chosen holds the user's choice for each id
const chosen = {};
const resolve = D => D.layout ? { ...D, ...D.layout(D.sets?.includes(chosen[D.id]) ? chosen[D.id] : D.set) } : D;
const design = id => resolve(DESIGNS.find(d => d.id === id));

// Can the pattern be cut from this kind of fabric? Tried once with plenty of pretend fabric.
const tried = new Map();
function usable(D) {
  if (STOCK.rows === 1) return true;
  const key = [STOCK.name, D.id, D.set].join();
  if (!tried.has(key)) {
    const F = Array.from({ length: 40 }, (_, i) => ({ L: i * 37 % 100, a: i, b: 40 - i, C: i * 13 % 60, hue: i * 9, big: 3 })), was = shortage;
    let ok = !['race', 'spiral'].includes(D.id) && !D.tooBig?.();
    if (ok) { shortage = false; const q = D.make(Array.from({ length: 1200 }, (_, i) => i % 40), F, rng(1), [50, 0, 0], ...D.std, false); ok = !shortage && !q.sets && q.P.every(p => p.f < 0 || long(p) <= STOCK.row + .001); }
    shortage = was; tried.set(key, ok);
  }
  return tried.get(key);
}
// The pattern's own size, smaller when a pack holds less fabric than a jelly roll
function ownSize(D) {
  const k = Math.min(1, Math.sqrt(ROLL * WOF / 1640));
  return D.layout || k === 1 ? D.std : D.std.map((n, i) => Math.max(D.min?.[i] || 1, Math.round(n * k)));
}

// How many repeats fit the wanted size [W, H]; null when not even the smallest version fits
function fit(D, want) {
  D = resolve(D);
  if (!usable(D)) return null;
  if (!want) return ownSize(D);
  if (D.id === 'spiral') { const k = Math.floor((Math.min(...want) - 2) / 4); return k < 1 ? null : [k, Math.trunc((want[1] - want[0]) / 2) * 2]; }
  const n = [0, 1].map(i => Math.floor((want[i] - D.base[i]) / D.unit[i])), min = D.min || [1, 1];
  return n[0] < min[0] || n[1] < min[1] ? null : n;
}

// Half-square triangle in a 2" square; the corner name says where the right angle is
function tri(x, y, c, f) {
  const a = [x, y], b = [x + 2, y], d = [x, y + 2], e = [x + 2, y + 2];
  return { ...R(x, y, 2, 2, f), p: { tl: [a, b, d], tr: [b, e, a], bl: [d, a, e], br: [e, b, d] }[c] };
}
const frame = (W, H) => [R(0, 0, W, 2, -1), R(0, H - 2, W, 2, -1), R(0, 2, 2, H - 4, -1), R(W - 2, 2, 2, H - 4, -1)];
function sash(cols, rows, b) {   // 2" background strips around blocks of size b
  const P = [], s = b + 2, W = cols * s + 2;
  for (let y = 0; y <= rows; y++) P.push(R(0, y * s, W, 2, -1));
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) P.push(R(x * s, 2 + y * s, 2, b, -1));
  return P;
}

function spread(a) {   // keep equal fabrics apart
  a = [...a];
  for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1]) for (let j = 0; j < a.length; j++) if (a[j] !== a[i] && a[j - 1] !== a[i] && a[j + 1] !== a[i] && a[i + 1] !== a[j]) { [a[i], a[j]] = [a[j], a[i]]; break; }
  return a;
}
function colorOrder(S, F) {   // neutrals from light to dark, then colors around the wheel starting at the widest gap
  const n = S.filter(f => F[f].C < 22).sort((a, b) => F[b].L - F[a].L), c = S.filter(f => F[f].C >= 22);
  const h = [...new Set(c.map(f => F[f].hue))].sort((a, b) => a - b);
  let start = 0, gap = -1;
  h.forEach((v, i) => { const g = (v - h[(i - 1 + h.length) % h.length] + 360) % 360 || 360; if (g > gap) { gap = g; start = v; } });
  const key = f => (F[f].hue - start + 360) % 360;
  c.sort((a, b) => key(b) - key(a) || F[b].L - F[a].L);
  return [...n, ...c];
}

const BACKS = [['Cream', '#f6efe0'], ['White', '#ffffff'], ['Gray', '#a9a7a3'], ['Charcoal', '#33363b'], ['Navy', '#1f2c4d'], ['Dark green', '#1d4034'], ['Sage', '#a5b3a1'], ['Dusty blue', '#8fa9b8']];
const stripsOf = (F, rolls = 1) => Array.from({ length: ROLL * rolls }, (_, i) => i % ROLL % F.length);
function separation(F, hex) {  // how well the strips closest to the background still stand out
  const b = hexLab(hex), d = contrasty(stripsOf(F), F, b).map(f => dE(F[f], b)); return d[Math.floor(d.length * .9)];
}
const bestBack = F => {
  const warm = mean(F.map(f => f.b)) > 8, cream = BACKS[0][1], white = BACKS[1][1];   // soft backgrounds first, if the fabrics stand out on them
  if (warm && separation(F, cream) >= 16) return cream;
  if (separation(F, white) >= 24) return white;
  return BACKS.slice(0, 6).map(([, h], i) => [h, separation(F, h) - (i > 1 ? 4 : 0)]).sort((a, b) => b[1] - a[1])[0][0];
};

const idNumber = id => [...id].reduce((h, c) => (h * 31 + c.charCodeAt()) % 9973, 7);   // so a layout does not depend on the place in the list
const bestBuild = new Map();   // rolls needed, so that a redraw does not search again
// want: finished size [W, H] in inches, or null for the pattern's own size. Returns null when the pattern does not fit.
function build(id, F, seed, bgHex, want, fixed) {   // fixed: a saved layout { f: fabric of every piece, sets, rolls }
  const D = design(id), n = fit(D, want);
  if (!n) return null;
  const key = [STOCK.name, ROLL, id, D.set, F.length, want].join(); let rolls = bestBuild.get(key) || 1, q;
  // The cutting plan has the last word: when it needs more strips of a fabric than there are, mix again, then add a roll
  for (let mix = 0; ; mix++) {
    const S = stripsOf(F, rolls); shortage = false;
    q = D.make(S, F, rng(seed * 7919 + idNumber(id) + mix * 1e6), hexLab(bgHex), ...n, !!want); q.plan = stripPlan(q);
    if (rolls >= 30) break;
    if (shortage) { rolls++; mix = -1; continue; }
    if ([...q.plan.by].every(([f, k]) => k <= S.filter(s => s === f).length)) break;
    if (mix === 4) { rolls++; mix = -1; }
  }
  bestBuild.set(key, rolls);
  q.rolls = rolls; q.n = n; q.W ??= n[0] * D.unit[0] + D.base[0]; q.H ??= n[1] * D.unit[1] + D.base[1];
  q.inner = [q.W, q.H]; q.off = [0, 0];
  if (want) border(q, want);
  if (fixed?.f.length === q.P.length && fixed.f.every((f, i) => f < F.length && (f < 0) === (q.P[i].f < 0))) { q.P.forEach((p, i) => { p.f = fixed.f[i]; }); q.sets = fixed.sets || q.sets; q.rolls = fixed.rolls; q.plan = stripPlan(q); }
  const r = rng(seed + 5);
  q.P.forEach(p => { p.u = r(); p.t = r(); });
  q.back = D.bg || q.border ? yardage(bgCuts(q)) : 0;   // yards of 42" wide fabric
  return q;
}
// Background strips around the pattern make up the difference to the wanted size
function border(q, want) {
  const [bx, by] = [0, 1].map(i => { const d = (want[i] - q.inner[i]) / 2; return d >= 1 ? Math.floor(d * 2) / 2 : 0; });
  if (!bx && !by) return;
  const [w, h] = q.inner, W = w + 2 * bx, H = h + 2 * by, add = [];
  q.P.forEach(p => { p.x += bx; p.y += by; if (p.p) p.p = p.p.map(([x, y]) => [x + bx, y + by]); });
  if (bx) add.push(R(0, by, bx, h, -1, true), R(W - bx, by, bx, h, -1, true));
  if (by) add.push(R(0, 0, W, by, -1, false), R(0, H - by, W, by, -1, false));
  q.P.push(...add); q.border = { bx, by, cuts: groups(add) }; q.W = W; q.H = H; q.off = [bx, by];
}

// ---------- what looks better ----------
function rate(F, bgHex) {
  const S = stripsOf(F), L = S.map(f => F[f].L), mL = mean(L), sd = Math.sqrt(mean(L.map(v => (v - mL) ** 2)));
  const s = byL(S, F), split = mean(s.slice(-Math.ceil(s.length * .4)).map(f => F[f].L)) - mean(s.slice(0, Math.ceil(s.length * .55)).map(f => F[f].L));
  const color = S.filter(f => F[f].C >= 22), hues = new Set(color.map(f => F[f].hue / 30 | 0)).size, big = S.filter(f => F[f].big > 5.5).length / S.length;
  const lights = L.filter(v => v > 78).length, darks = L.filter(v => v < 62).length, sep = separation(F, bgHex);
  const con = clamp(split / 32), val = clamp(sd / 17), pop = clamp(sep / 34), many = clamp(hues / 5);
  const lost = contrasty(S, F, hexLab(bgHex), 1).filter(f => dE(F[f], hexLab(bgHex)) < 14).length;
  const reds = S.filter(f => F[f].C >= 22 && (F[f].hue < 45 || F[f].hue > 335)).length / S.length;
  const T = `${lights} light and ${darks} dark ${STOCK.unit}s`;
  const popYes = 'The strips stand out from this background.', popNo = `${lost} of ${S.length} ${STOCK.unit}s almost blend into the background. Try another one.`;
  const popTxt = lost > 6 ? popNo : popYes, bigTxt = big > .3 ? 'Many prints are large, and the small pieces here cut them up.' : 'Most prints are small, so they still read well in small pieces.';
  const res = {
    log: [.3 + .62 * con, con > .75 ? `With ${T}, the diamonds show clearly.` : `With ${T}, the contrast is low and the diamonds will look soft.`],
    coins: [.38 + .3 * pop + .2 * big + .08 * many, `${popTxt} ${big > .3 ? 'Large prints stay visible.' : 'A good pick for an open, airy look.'}`],
    stars: [.3 + .5 * pop - .15 * big + .08 * con, `${popTxt} ${bigTxt}`],
    trip: [.32 + .45 * val + .08 * many - .1 * big, val > .7 ? 'There is enough range for six steps from dark to light.' : 'The tones are close, so the diagonals will look soft.'],
    rail: [.36 + .42 * val, val > .7 ? 'Light and dark strips contrast well, so the zigzag shows.' : 'The strips have little contrast, so the zigzag barely shows.'],
    race: [.5 + .15 * many + .12 * (1 - val) - .1 * val, val > .8 ? 'The strips fall in random order, and with this much contrast the quilt will look busy.' : 'The tones are close, so a random strip order looks even.'],
    ombre: [.3 + .25 * val + .32 * many - .1 * big, hues > 3 ? 'There are enough colors for a long, smooth blend.' : 'There are few color groups, so the blend will look stepped.'],
    plus: [.5 + .16 * many + .12 * val - .18 * big, bigTxt],
    trees: [.34 + .42 * pop - .06 * big + (hues && color.some(f => F[f].hue > 100 && F[f].hue < 170) ? .06 : 0), `${popTxt} ${color.some(f => F[f].hue > 100 && F[f].hue < 170) ? 'The green fabrics suit the theme.' : 'There are no green fabrics, so the trees will look more abstract.'}`],
    friend: [.3 + .46 * pop - .1 * big, `${popTxt} ${bigTxt}`],
    chain: [.3 + .42 * pop - .08 * big, `${popTxt} The chains stay clean and easy to follow.`],
    court: [.28 + .6 * con, con > .75 ? `With ${T}, the steps show clearly.` : `With ${T}, the contrast is low and the steps will look soft.`],
    weave: [.32 + .46 * con, con > .75 ? 'Light and dark sets differ enough for the weave to show.' : 'Light and dark sets are close, so the weave will look subtle.'],
    pin: [.3 + .44 * pop - .16 * big, `${popTxt} ${bigTxt}`],
    geese: [.32 + .44 * pop - .06 * big + .03 * many, `${popTxt} The rows of geese show off many fabrics side by side.`],
    hearts: [.32 + .4 * pop + (reds > .12 ? .08 : 0), `${popTxt} ${reds > .12 ? 'The reds and pinks suit the hearts.' : 'There is little red or pink here, so the hearts will look playful.'}`],
    waves: [.28 + .2 * val + .34 * many - .1 * big, hues > 3 ? 'The colors are varied enough for the waves to show.' : 'There are few color groups, so the waves will look muted.'],
    check: [.32 + .44 * con - .1 * big, con > .75 ? 'Light and dark halves of the roll differ well, so the board is crisp.' : 'Light and dark halves are close, so the board will look blurred.'],
    bricks: [.46 + .1 * many + .16 * big, big > .3 ? 'The longer pieces keep large prints visible.' : 'It works with any mix of fabrics and is quick to sew.'],
    spools: [.3 + .28 * pop + .18 * con, `${popTxt} ${darks > 9 ? 'There are enough dark strips for the spools.' : 'There are few dark strips, so some spools will look light.'}`],
    spiral: [.34 + .18 * val + .28 * many, hues > 3 ? 'The colors flow outward in wide bands.' : 'With few color groups, the bands will be broad and calm.'],
  };
  const greens = S.filter(f => F[f].C >= 18 && F[f].hue > 95 && F[f].hue < 175).length / S.length;
  const all = DESIGNS.map(D => {
    const d = resolve(D), r = res[d.id];
    if (r) return { d, score: r[0], why: r[1] };
    if (d.turn) return { d, score: res.log[0] - .02, why: con > .75 ? `With ${T}, the light and dark sides show clearly.` : `With ${T}, the contrast is low and the pattern will look soft.` };
    if (d.tone === 'color') return { d, score: .28 + .22 * val + .32 * many - .1 * big, why: hues > 3 ? 'There are enough colors for the pattern to show.' : 'There are few color groups, so the pattern will look quiet.' };
    if (d.tone === 'light' || d.tone === 'dl') return { d, score: .3 + .44 * con - (d.unit[0] < 3 ? .1 * big : 0), why: con > .75 ? 'Light and dark fabrics differ enough for the pattern to show.' : 'Light and dark fabrics are close, so the pattern will look soft.' };
    if (!d.bg) return { d, score: .44 + .12 * many + .1 * big, why: 'It works with any mix of fabrics.' };
    const fits = d.theme === 'red' ? reds : d.theme === 'green' ? greens : 0;
    const theme = !d.theme ? '' : fits > .12 ? (d.theme === 'red' ? 'The reds and pinks suit it.' : 'The green fabrics suit it.') : '';
    return { d, score: .3 + .4 * pop - .08 * big + .04 * many + (fits > .12 ? .07 : 0), why: `${popTxt} ${theme || bigTxt}` };
  }).sort((a, b) => b.score - a.score);
  // Keep the top of the list varied: each pattern of the same kind already listed costs a little
  const out = [], seen = {};
  while (all.length) {
    let best = 0, top = -9;
    all.forEach((a, i) => { const s = a.score - .035 * (seen[a.d.kind] || 0); if (s > top) { top = s; best = i; } });
    const [a] = all.splice(best, 1); seen[a.d.kind] = (seen[a.d.kind] || 0) + 1; out.push({ id: a.d.id, score: a.score, why: a.why });
  }
  return out;
}

// ---------- drawing ----------
// gap > 0 draws a block diagram: no binding, pieces pulled apart by that many inches
function drawQuilt(cv, q, F, bgHex, cssW, scaleIn, dpr, gap = 0) {
  const e = gap ? 0 : .5, k = cssW * dpr / (q.W + 2 * e);
  cv.width = Math.round((q.W + 2 * e) * k); cv.height = Math.round((q.H + 2 * e) * k);
  const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high';
  const used = new Set(q.P.map(p => p.f)), bindF = F.map((f, i) => i).filter(i => used.has(i)).sort((a, b) => (F[a].L - F[a].C * .4) - (F[b].L - F[b].C * .4))[0];
  c.fillStyle = `rgb(${F[bindF].rgb.map(Math.round)})`; c.fillRect(0, 0, cv.width, cv.height);
  c.translate(e * k, e * k);
  c.fillStyle = gap ? '#fff' : bgHex; c.fillRect(0, 0, q.W * k, q.H * k);
  const ppi = median(F.map(f => Math.min(f.w, f.h))) / scaleIn, z = k / ppi;   // photo pixels -> screen
  const pat = F.map((f, i) => used.has(i) ? c.createPattern(f.tile, 'repeat') : null);
  c.lineWidth = Math.max(.5, k * .05);
  for (const p of q.P) {
    if (gap) { const a = p.x + p.w / 2, b = p.y + p.h / 2; c.setTransform(1 - gap / p.w, 0, 0, 1 - gap / p.h, a * k * gap / p.w, b * k * gap / p.h); }
    const X = p.x * k, Y = p.y * k, W = p.w * k, H = p.h * k;
    if (p.f < 0) c.fillStyle = bgHex; else {
      const f = F[p.f], [cw, ch] = p.cut ? [Math.max(...p.cut) * k, Math.min(...p.cut) * k] : p.v ? [H, W] : [W, H], along = cw / z, across = ch / z;
      const ox = p.u * (along < f.w ? f.w - along : f.w), oy = p.t * Math.max(0, f.h - across);
      if (p.turn) { const [x, y, a] = p.turn; pat[p.f].setTransform(new DOMMatrix([1, 0, 0, 1, x * k, y * k]).rotate(a).scale(z).translate(-ox, -oy)); }
      else pat[p.f].setTransform(p.v ? new DOMMatrix([0, z, -z, 0, X + W + oy * z, Y - ox * z]) : new DOMMatrix([z, 0, 0, z, X - ox * z, Y - oy * z]));
      c.fillStyle = pat[p.f];
    }
    c.beginPath();
    if (p.p) { p.p.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.closePath(); } else c.rect(X, Y, W, H);
    c.fill();
    if (!p.plain) { c.strokeStyle = p.f < 0 ? 'rgba(40,30,20,.10)' : `rgba(40,30,20,${k > 8 ? .28 : .14})`; c.stroke(); }
    if (p.f >= 0 && !p.p && k > 5) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(X, Y, W, k * .1); c.fillStyle = 'rgba(30,20,10,.10)'; c.fillRect(X, Y + H - k * .14, W, k * .14); }
  }
}
