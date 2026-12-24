// Finds fabrics in a photo, lays out quilts and rates them. No DOM except canvases for fabric tiles.
const WOF = 42;            // usable strip length, inches
const ROLL = 40;           // strips in a roll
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
function cutter(strips, r) {
  const left = strips.map(f => ({ f, len: WOF }));
  const take = (len, avoid = []) => {
    const ok = left.filter(s => s.len >= len), good = ok.filter(s => !avoid.includes(s.f));
    const list = good.length ? good : ok;
    if (!list.length) return strips[r() * strips.length | 0];
    const top = Math.max(...list.map(s => s.len)), near = list.filter(s => s.len >= top - 12);
    const s = near[r() * near.length | 0]; s.len -= len; return s.f;
  };
  return take;
}

// Piece: x,y,w,h in finished inches; f is the fabric index or -1 (background); v means a vertical strip; p holds polygon points
const R = (x, y, w, h, f, v = h > w) => ({ x, y, w, h, f, v });
const byL = (S, F) => [...S].sort((a, b) => F[a].L - F[b].L);
function tiers(S, F, k, r) {     // k groups from dark to light
  const s = byL(S, F), n = s.length / k; return Array.from({ length: k }, (_, i) => shuffle(s.slice(i * n, (i + 1) * n), r));
}
const contrasty = (S, F, bg, n) => [...S].sort((a, b) => dE(F[b], bg) - dE(F[a], bg)).slice(0, n);

const DESIGNS = [
  { id: 'log', name: 'Log Cabin', level: 'Medium', note: 'The light and dark halves of the blocks join into large diamonds.',
    make(S, F, r) {
      const s = byL(S, F), c = [...S].sort((a, b) => F[b].C - F[a].C).slice(0, 2), rest = [...s];
      c.forEach(f => rest.splice(rest.indexOf(f), 1));
      const light = cutter(rest.slice(-16), r), dark = cutter(rest.slice(0, 22), r), P = [], jobs = [];
      for (let by = 0; by < 6; by++) for (let bx = 0; bx < 4; bx++) {
        // the light side is top left of the center; the blocks are turned so equal corners meet
        const fx = bx % 2, fy = by % 2;
        const add = (x, y, w, h, kind) => { const [X, Y, A, B] = fx ? (fy ? [10 - x - w, 10 - y - h, w, h] : [10 - y - h, x, h, w]) : (fy ? [y, 10 - x - w, h, w] : [x, y, w, h]), q = R(bx * 10 + X, by * 10 + Y, A, B, 0); P.push(q); jobs.push({ q, kind, b: by * 4 + bx }); };
        add(4, 4, 2, 2, 'c');
        add(4, 2, 2, 2, 'l'); add(2, 2, 2, 4, 'l'); add(2, 6, 4, 2, 'd'); add(6, 2, 2, 6, 'd');
        add(2, 0, 6, 2, 'l'); add(0, 0, 2, 8, 'l'); add(0, 8, 8, 2, 'd'); add(8, 0, 2, 10, 'd');
      }
      const seen = {};
      jobs.sort((a, b) => Math.max(b.q.w, b.q.h) - Math.max(a.q.w, a.q.h)).forEach(j => {
        const u = seen[j.b] ||= []; j.q.f = j.kind === 'c' ? c[j.b % 2] : (j.kind === 'l' ? light : dark)(Math.max(j.q.w, j.q.h) + .5, u); u.push(j.q.f);
      });
      return { W: 40, H: 60, P };
    } },
  { id: 'coins', name: 'Stacked Coins', level: 'Easy', bg: true, note: 'Stacks of short strips with a calm background between them. The prints are easy to see.',
    make(S, F, r) {
      const P = [], coins = Array.from({ length: 5 }, () => []);
      shuffle(S, r).forEach((f, i) => { for (let k = 0; k < 4; k++) coins[(i + k) % 5].push(f); });
      coins.forEach((c, i) => spread(shuffle(c, r)).forEach((f, j) => P.push(R(3 + i * 11, 3 + j * 2, 8, 2, f))));
      for (let i = 0; i < 6; i++) P.push(R(i * 11, 0, 3, 70, -1));
      for (let i = 0; i < 5; i++) P.push(R(3 + i * 11, 0, 8, 3, -1), R(3 + i * 11, 67, 8, 3, -1));
      return { W: 58, H: 70, P };
    } },
  { id: 'stars', name: 'Sawtooth Stars', level: 'Hard', bg: true, note: 'One strip per star, with the center from another fabric.',
    make(S, F, r, bg) {
      const s = shuffle(contrasty(S, F, bg, 35), r), P = [];
      for (let i = 0; i < 35; i++) {
        const X = 2 + (i % 5) * 10, Y = 2 + (i / 5 | 0) * 10, f = s[i], c = s[(i + 17) % 35];
        for (const [x, y] of [[0, 0], [6, 0], [0, 6], [6, 6]]) P.push(R(X + x, Y + y, 2, 2, -1));
        for (const [x, y] of [[2, 2], [4, 2], [2, 4], [4, 4]]) P.push(R(X + x, Y + y, 2, 2, c));
        const goose = (x, y, w, h, t1, t2) => { P.push(R(X + x, Y + y, w, h, -1)); [t1, t2].forEach(p => P.push({ ...R(X + Math.min(...p.map(q => q[0])), Y + Math.min(...p.map(q => q[1])), 2, 2, f), p: p.map(q => [X + q[0], Y + q[1]]) })); };
        goose(2, 0, 4, 2, [[2, 0], [2, 2], [4, 2]], [[6, 0], [6, 2], [4, 2]]);
        goose(2, 6, 4, 2, [[2, 8], [2, 6], [4, 6]], [[6, 8], [6, 6], [4, 6]]);
        goose(0, 2, 2, 4, [[0, 2], [2, 2], [2, 4]], [[0, 6], [2, 6], [2, 4]]);
        goose(6, 2, 2, 4, [[8, 2], [6, 2], [6, 4]], [[8, 6], [6, 6], [6, 4]]);
      }
      for (let y = 0; y < 8; y++) P.push(R(0, y * 10, 52, 2, -1));
      for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) P.push(R(x * 10, 2 + y * 10, 2, 8, -1));
      return { W: 52, H: 72, P };
    } },
  { id: 'trip', name: 'Scrappy Trip Around the World', level: 'Medium', note: 'Small squares run diagonally from dark to light and form diamonds.',
    make(S, F, r) {
      const T = tiers(shuffle(S, r).slice(0, 36), F, 6, r), P = [], order = shuffle([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5], r);
      for (let b = 0; b < 12; b++) {
        const bx = b % 3, by = b / 3 | 0, k = order[b];
        for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
          const u = bx % 2 ? 5 - x : x, v = by % 2 ? 5 - y : y;
          P.push(R((bx * 6 + x) * 2, (by * 6 + y) * 2, 2, 2, T[(u + v + 1) % 6][k]));
        }
      }
      return { W: 36, H: 48, P, sets: [0, 1, 2, 3, 4, 5].map(k => T.map(t => t[k])) };
    } },
  { id: 'rail', name: 'Rail Fence', level: 'Easy', note: 'Every other four-strip block is turned, which makes a zigzag.',
    make(S, F, r) {
      const T = tiers(S, F, 4, r), P = [], sets = shuffle(Array.from({ length: 40 }, (_, i) => i % 10), r);
      sets.forEach((k, b) => {
        const X = (b % 5) * 8, Y = (b / 5 | 0) * 8, turn = (b % 5 + (b / 5 | 0)) % 2;
        for (let i = 0; i < 4; i++) P.push(turn ? R(X + i * 2, Y, 2, 8, T[i][k]) : R(X, Y + i * 2, 8, 2, T[i][k]));
      });
      return { W: 40, H: 64, P, sets: Array.from({ length: 10 }, (_, k) => T.map(t => t[k])) };
    } },
  { id: 'race', name: 'Jelly Roll Race', level: 'Very easy', note: 'The strips are sewn into one long ribbon, which is folded in half and sewn five times.',
    make(S, F, r) {
      const order = spread(shuffle(S, r));
      let x = -18, rows = [[]];                        // the first 18" is cut off so the joins do not line up
      order.forEach(f => { rows[0].push({ a: Math.max(0, x), b: x + WOF, f }); x += WOF; });
      let L = x;
      for (let k = 0; k < 5; k++) {
        const h = L / 2, a = rows.map(q => q.filter(s => s.a < h).map(s => ({ ...s, b: Math.min(s.b, h) })));
        const b = rows.map(q => q.filter(s => s.b > h).map(s => ({ f: s.f, a: L - s.b, b: L - Math.max(s.a, h) })));
        rows = [...a, ...b.reverse()]; L = h;
      }
      return { W: L, H: 64, sets: [order], P: rows.flatMap((q, y) => q.map(s => R(s.a, y * 2, s.b - s.a, 2, s.f, false))) };
    } },
  { id: 'ombre', name: 'Ombre Squares', level: 'Medium', note: 'All 640 squares are sorted by color from corner to corner.',
    make(S, F, r) {
      const q = colorOrder(S, F).flatMap(f => Array(16).fill(f)), cells = [];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 20; x++) cells.push({ x, y, k: x * 1.15 + y + r() * 3.2 });
      cells.sort((a, b) => a.k - b.k);
      return { W: 40, H: 64, P: cells.map((c, i) => R(c.x * 2, c.y * 2, 2, 2, q[i])) };
    } },
  { id: 'plus', name: 'Plus Quilt', level: 'Medium', note: 'The pluses interlock with no background, so the whole top comes from the roll.',
    make(S, F, r) {
      const take = cutter(S, r), P = [], at = {}, W = 20, H = 26;
      const clip = (x, y, w, h, f) => { const a = Math.max(0, x), b = Math.max(0, y), c = Math.min(W, x + w), d = Math.min(H, y + h); if (c > a && d > b) P.push(R(a * 2, b * 2, (c - a) * 2, (d - b) * 2, f, false)); };
      for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) if (((x + 2 * y) % 5 + 5) % 5 === 0) {
        const inside = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < W && y + b >= 0 && y + b < H).length;
        if (!inside) continue;
        const f = at[x + ',' + y] = take(inside === 5 ? 11.5 : inside * 2.5, [[-2, 1], [-1, -2], [1, 2], [2, -1], [-1, 3], [1, -3]].map(([a, b]) => at[(x + a) + ',' + (y + b)]));
        clip(x - 1, y, 3, 1, f); clip(x, y - 1, 1, 1, f); clip(x, y + 1, 1, 1, f);
      }
      return { W: 40, H: 52, P };
    } },
  { id: 'trees', name: 'Strip Trees', level: 'Medium', bg: true, note: 'Each tree has four tiers in different fabrics.',
    make(S, F, r, bg) {
      const s = contrasty(S, F, bg, 36), trunk = byL(s, F).slice(0, 2), rest = [...s]; trunk.forEach(f => rest.splice(rest.indexOf(f), 1));
      const take = cutter(rest, r), P = [R(0, 0, 62, 74, -1)], jobs = [];
      P[0].plain = true;
      for (let i = 0; i < 30; i++) {
        const X = 2 + (i % 5) * 12, Y = 2 + (i / 5 | 0) * 12;
        [4, 6, 8, 10].forEach((w, t) => {
          const x = X + 5 - w / 2, y = Y + t * 2, q = { ...R(x, y, w, 2, 0), p: w === 4 ? [[x, y + 2], [x + 2, y], [x + 4, y + 2]] : [[x, y + 2], [x + 2, y], [x + w - 2, y], [x + w, y + 2]] };
          jobs.push({ q, w, i });
        });
        P.push(R(X + 4, Y + 8, 2, 2, trunk[i % 2], true));
      }
      const seen = {};
      jobs.sort((a, b) => b.w - a.w).forEach(j => { const u = seen[j.i] ||= []; j.q.f = take(j.w + .5, u); u.push(j.q.f); P.push(j.q); });
      return { W: 62, H: 74, P };
    } },
  { id: 'friend', name: 'Friendship Stars', level: 'Medium', bg: true, note: 'Small stars with a spin, three from every strip.',
    make(S, F, r, bg) {
      const s = spread(shuffle(contrasty(S, F, bg, 36).flatMap(f => [f, f, f]), r)), P = [];
      s.forEach((f, i) => {
        const X = 2 + (i % 9) * 6, Y = 2 + (i / 9 | 0) * 6;
        for (const [x, y] of [[0, 0], [4, 0], [0, 4], [4, 4], [2, 0], [4, 2], [2, 4], [0, 2]]) P.push(R(X + x, Y + y, 2, 2, -1));
        P.push(R(X + 2, Y + 2, 2, 2, f), tri(X + 2, Y, 'bl', f), tri(X + 4, Y + 2, 'tl', f), tri(X + 2, Y + 4, 'tr', f), tri(X, Y + 2, 'br', f));
      });
      return { W: 58, H: 76, P: [...frame(58, 76), ...P] };
    } },
  { id: 'chain', name: 'Double Irish Chain', level: 'Easy', bg: true, note: 'Chains of squares cross a plain background. Finishes at twin bed size.',
    make(S, F, r, bg) {
      const sq = shuffle(contrasty(S, F, bg, 36).flatMap(f => Array(16).fill(f)), r), P = [];
      let n = 0;
      for (let b = 0; b < 63; b++) {
        const bx = b % 7, by = b / 7 | 0, X = bx * 10, Y = by * 10, odd = (bx + by) % 2;
        if (odd) {
          P.push(R(X + 2, Y, 6, 2, -1), R(X + 2, Y + 8, 6, 2, -1), R(X, Y + 2, 10, 6, -1));
          for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]]) P.push(R(X + x, Y + y, 2, 2, sq[n++]));
        } else for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) P.push(R(X + x * 2, Y + y * 2, 2, 2, (x + y) % 2 ? -1 : sq[n++]));
      }
      return { W: 70, H: 90, P };
    } },
  { id: 'court', name: 'Courthouse Steps', level: 'Medium', note: 'Light steps left and right, dark steps above and below.',
    make(S, F, r) {
      const s = byL(S, F), dark = cutter(s.slice(0, 24), r), light = cutter(s.slice(24), r), P = [], jobs = [], seen = {};
      for (let b = 0; b < 24; b++) {
        const add = (x, y, w, h, get) => { const q = R(b % 4 * 10 + x, (b / 4 | 0) * 10 + y, w, h, 0); P.push(q); jobs.push({ q, get, b }); };
        add(4, 4, 2, 2, dark); add(2, 4, 2, 2, light); add(6, 4, 2, 2, light); add(2, 2, 6, 2, dark); add(2, 6, 6, 2, dark);
        add(0, 2, 2, 6, light); add(8, 2, 2, 6, light); add(0, 0, 10, 2, dark); add(0, 8, 10, 2, dark);
      }
      jobs.sort((a, b) => Math.max(b.q.w, b.q.h) - Math.max(a.q.w, a.q.h)).forEach(j => { const u = seen[j.b] ||= []; j.q.f = j.get(Math.max(j.q.w, j.q.h) + .5, u); u.push(j.q.f); });
      return { W: 40, H: 60, P };
    } },
  { id: 'weave', name: 'Basket Weave', level: 'Easy', note: 'Light blocks lie across, dark blocks stand up, like a woven basket.',
    make(S, F, r) {
      const s = byL(S, F), cut = a => { a = shuffle(a, r); return [0, 1, 2, 3, 4, 5].map(i => a.slice(i * 3, i * 3 + 3)); }, six = a => shuffle(a.flatMap(t => Array(6).fill(t)), r);
      const D = cut(s.slice(0, 18)), E = cut(s.slice(-18)), dark = six(D), light = six(E), P = [];
      for (let b = 0; b < 72; b++) {
        const x = b % 8, y = b / 8 | 0, up = (x + y) % 2, set = (up ? dark : light).pop();
        set.forEach((f, i) => P.push(up ? R(x * 6 + i * 2, y * 6, 2, 6, f) : R(x * 6, y * 6 + i * 2, 6, 2, f)));
      }
      return { W: 48, H: 54, P, sets: [...D, ...E] };
    } },
  { id: 'pin', name: 'Pinwheels', level: 'Medium', bg: true, note: 'Four half-square triangles make each little pinwheel.',
    make(S, F, r, bg) {
      const s = spread(shuffle(contrasty(S, F, bg, 36).flatMap(f => [f, f, f, f]).slice(0, 130), r)), P = [];
      s.forEach((f, i) => {
        const X = 2 + i % 10 * 5, Y = 2 + (i / 10 | 0) * 5;
        for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) P.push(R(X + x, Y + y, 2, 2, -1));
        const right = i % 10 < 9;
        if (right) P.push(R(X + 4, Y, 1, 4, -1));
        if (i < 120) P.push(R(X, Y + 4, right ? 5 : 4, 1, -1));
        P.push(tri(X, Y, 'bl', f), tri(X + 2, Y, 'tl', f), tri(X + 2, Y + 2, 'tr', f), tri(X, Y + 2, 'br', f));
      });
      return { W: 53, H: 68, P: [...frame(53, 68), ...P] };
    } },
  { id: 'geese', name: 'Flying Geese', level: 'Medium', bg: true, note: 'Eight columns of geese, all flying up.',
    make(S, F, r, bg) {
      const s = spread(shuffle(contrasty(S, F, bg, 32).flatMap(f => Array(9).fill(f)), r)), P = [];
      s.forEach((f, i) => {
        const X = 2 + i % 8 * 6, Y = 2 + (i / 8 | 0) * 2;
        P.push(R(X, Y, 2, 2, -1), R(X + 2, Y, 2, 2, -1), { ...R(X, Y, 4, 2, f), p: [[X, Y + 2], [X + 2, Y], [X + 4, Y + 2]] });
      });
      for (let i = 0; i < 9; i++) P.push(R(i * 6, 2, 2, 72, -1));
      P.push(R(0, 0, 50, 2, -1), R(0, 74, 50, 2, -1));
      return { W: 50, H: 76, P };
    } },
  { id: 'hearts', name: 'Strip Hearts', level: 'Medium', bg: true, note: 'Each heart is built from rows of different fabrics.',
    make(S, F, r, bg) {
      const take = cutter(contrasty(S, F, bg, 36), r), P = [{ ...R(0, 0, 52, 72, -1), plain: true }], jobs = [], seen = {};
      for (let i = 0; i < 35; i++) {
        const X = 2 + i % 5 * 10, Y = 2 + (i / 5 | 0) * 10, add = (x, y, w, pts, row) => jobs.push({ i, w, row, q: { ...R(X + x, Y + y, w, 2, 0), p: pts.map(([a, b]) => [X + a, Y + b]) } });
        add(0, 0, 4, [[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 2]], 0); add(4, 0, 4, [[4, 1], [5, 0], [7, 0], [8, 1], [8, 2], [4, 2]], 1);
        add(0, 2, 8, [[0, 2], [8, 2], [8, 4], [0, 4]], 2); add(0, 4, 8, [[0, 4], [8, 4], [6, 6], [2, 6]], 3); add(2, 6, 4, [[2, 6], [6, 6], [4, 8]], 4);
      }
      jobs.sort((a, b) => b.w - a.w).forEach(j => { const u = seen[j.i] ||= []; j.q.f = take(j.w + .5, u); u.push(j.q.f); P.push(j.q); });
      return { W: 52, H: 72, P };
    } },
  { id: 'waves', name: 'Bargello Waves', level: 'Hard', note: 'Two color-sorted strip sets are cut into rows and shifted to make waves.',
    make(S, F, r) {
      const o = colorOrder(S, F), sets = [0, 1].map(k => o.filter((_, i) => i % 2 === k)), P = [], turn = r() * 20 | 0;
      for (let y = 0; y < 32; y++) { const d = Math.round(4 * Math.sin(y / 32 * 4 * Math.PI)) + turn; for (let x = 0; x < 20; x++) P.push(R(x * 2, y * 2, 2, 2, sets[y % 2][(x + d + 40) % 20])); }
      return { W: 40, H: 64, P, sets };
    } },
  { id: 'check', name: 'Checkerboard', level: 'Easy', note: 'Light and dark squares take turns. Simple and scrappy.',
    make(S, F, r) {
      const s = byL(S, F), sq = a => shuffle(a.flatMap(f => Array(16).fill(f)), r), d = sq(s.slice(0, 20)), l = sq(s.slice(20)), P = [];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 20; x++) P.push(R(x * 2, y * 2, 2, 2, ((x + y) % 2 ? d : l).pop()));
      return { W: 40, H: 64, P };
    } },
  { id: 'bricks', name: 'Brick Wall', level: 'Very easy', note: 'Short strips laid like bricks, every other row shifted by half.',
    make(S, F, r) {
      const s = shuffle(S, r), full = spread(shuffle(s.slice(0, 36).flatMap(f => [f, f, f, f]), r)), half = shuffle(s.slice(36).flatMap(f => Array(9).fill(f)), r), P = [];
      for (let y = 0; y < 32; y++) {
        const odd = y % 2;
        if (odd) P.push(R(0, y * 2, 4, 2, half.pop()), R(36, y * 2, 4, 2, half.pop()));
        for (let x = 0; x < 5 - odd; x++) P.push(R(x * 8 + odd * 4, y * 2, 8, 2, full.pop()));
      }
      return { W: 40, H: 64, P };
    } },
  { id: 'spools', name: 'Thread Spools', level: 'Medium', bg: true, note: 'Dark fabrics make the spools, all the others are the thread.',
    make(S, F, r, bg) {
      const s = contrasty(S, F, bg, 38), d = byL(s, F).slice(0, 18), rest = [...s]; d.forEach(f => rest.splice(rest.indexOf(f), 1));
      const ends = shuffle(d.flatMap(f => [f, f]), r), thread = shuffle(rest.flatMap(f => [f, f]), r), P = sash(5, 7, 8);
      for (let i = 0; i < 35; i++) {
        const X = 2 + i % 5 * 10, Y = 2 + (i / 5 | 0) * 10, e = ends[i], t = thread[i];
        for (const y of [0, 6]) for (const x of [0, 6]) P.push(R(X + x, Y + y, 2, 2, -1));
        P.push(R(X, Y + 2, 2, 4, -1), R(X + 6, Y + 2, 2, 4, -1), R(X + 2, Y + 2, 4, 2, t), R(X + 2, Y + 4, 4, 2, t));
        P.push({ ...R(X, Y, 8, 2, e), p: [[X, Y], [X + 8, Y], [X + 6, Y + 2], [X + 2, Y + 2]] }, { ...R(X, Y + 6, 8, 2, e), p: [[X + 2, Y + 6], [X + 6, Y + 6], [X + 8, Y + 8], [X, Y + 8]] });
      }
      return { W: 52, H: 72, P };
    } },
  { id: 'spiral', name: 'Giant Log Cabin', level: 'Easy', note: 'One big block. Strips are joined in color order and wrap around the center.',
    make(S, F) {
      const o = colorOrder(S, F), P = [], N = 54; let i = 0, left = WOF, x = 26, y = 26, w = 2, h = 2;
      const log = (X, Y, len, v, back) => {       // one side: takes ribbon from the current strip, then the next one
        let at = 0; left -= .5;
        while (at < len - .01) {
          if (left < 1) { i++; left = WOF - .5; }
          const n = Math.min(left, len - at), a = back ? len - at - n : at; left -= n;
          P.push(v ? R(X, Y + a, 2, n, o[i], true) : R(X + a, Y, n, 2, o[i], false)); at += n;
        }
      };
      log(x, y, 2, false);
      while (w < N) { log(x, y - 2, w, false); y -= 2; h += 2; log(x + w, y, h, true); w += 2; log(x, y + h, w, false, true); h += 2; log(x - 2, y, h, true, true); x -= 2; w += 2; }
      return { W: N, H: N, P, sets: [o.slice(0, i + 1)] };
    } },
];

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

const BACKS = [['Cream', '#f6efe0'], ['White', '#ffffff'], ['Gray', '#a9a7a3'], ['Charcoal', '#33363b'], ['Navy', '#1f2c4d'], ['Dark green', '#1d4034']];
const stripsOf = F => Array.from({ length: ROLL }, (_, i) => i % F.length);
function separation(F, hex) {  // how well the strips closest to the background still stand out
  const b = hexLab(hex), d = contrasty(stripsOf(F), F, b, 36).map(f => dE(F[f], b)); return d[32];
}
const bestBack = F => BACKS.map(([, h], i) => [h, separation(F, h) - (i > 1 ? 4 : 0)]).sort((a, b) => b[1] - a[1])[0][0];

function build(id, F, seed, bgHex) {
  const D = DESIGNS.find(d => d.id === id), q = D.make(stripsOf(F), F, rng(seed * 7919 + DESIGNS.indexOf(D)), hexLab(bgHex)), r = rng(seed + 5);
  q.P.forEach(p => { p.u = r(); p.t = r(); });
  if (D.bg) q.back = yardage(bgCuts(id, q));   // yards of 42" wide fabric
  return q;
}

// ---------- what looks better ----------
function rate(F, bgHex) {
  const S = stripsOf(F), L = S.map(f => F[f].L), mL = mean(L), sd = Math.sqrt(mean(L.map(v => (v - mL) ** 2)));
  const s = byL(S, F), split = mean(s.slice(-16).map(f => F[f].L)) - mean(s.slice(0, 22).map(f => F[f].L));
  const color = S.filter(f => F[f].C >= 22), hues = new Set(color.map(f => F[f].hue / 30 | 0)).size, big = S.filter(f => F[f].big > 5.5).length / S.length;
  const lights = L.filter(v => v > 78).length, darks = L.filter(v => v < 62).length, sep = separation(F, bgHex);
  const con = clamp(split / 32), val = clamp(sd / 17), pop = clamp(sep / 34), many = clamp(hues / 5);
  const lost = contrasty(S, F, hexLab(bgHex), 40).filter(f => dE(F[f], hexLab(bgHex)) < 14).length;
  const reds = S.filter(f => F[f].C >= 22 && (F[f].hue < 45 || F[f].hue > 335)).length / S.length;
  const T = `${lights} light and ${darks} dark strips`;
  const popYes = 'The strips stand out from this background.', popNo = `${lost} of 40 strips almost blend into the background. Try another one.`;
  const popTxt = lost > 4 ? popNo : popYes, bigTxt = big > .3 ? 'Many prints are large, and the small pieces here cut them up.' : 'Most prints are small, so they still read well in small pieces.';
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
  return DESIGNS.map(d => ({ id: d.id, score: res[d.id][0], why: res[d.id][1] })).sort((a, b) => b.score - a.score);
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
      const f = F[p.f], along = (p.v ? H : W) / z, across = (p.v ? W : H) / z;
      const ox = p.u * (along < f.w ? f.w - along : f.w), oy = p.t * Math.max(0, f.h - across);
      pat[p.f].setTransform(p.v ? new DOMMatrix([0, z, -z, 0, X + W + oy * z, Y - ox * z]) : new DOMMatrix([z, 0, 0, z, X - ox * z, Y - oy * z]));
      c.fillStyle = pat[p.f];
    }
    c.beginPath();
    if (p.p) { p.p.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.closePath(); } else c.rect(X, Y, W, H);
    c.fill();
    if (!p.plain) { c.strokeStyle = p.f < 0 ? 'rgba(40,30,20,.10)' : `rgba(40,30,20,${k > 8 ? .28 : .14})`; c.stroke(); }
    if (p.f >= 0 && !p.p && k > 5) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(X, Y, W, k * .1); c.fillStyle = 'rgba(30,20,10,.10)'; c.fillRect(X, Y + H - k * .14, W, k * .14); }
  }
}
