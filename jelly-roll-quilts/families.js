// The big collection. Most patterns here are drawn with characters, one character per 2 in cell:
//   ■ a square   ◤ ◥ ◢ ◣ a half-square triangle with the print in that corner   · background
// The roles grid says which fabric a cell gets. Capital letters: one fabric per block. Small letters: a new fabric for every piece.
//   A B C any print   K the darkest   D dark   L light   G green, or dark when the roll has too few greens
const TURN = '◤◥◢◣', CORNER = { '◤': 'tl', '◥': 'tr', '◢': 'br', '◣': 'bl' };
const parse = s => s.trim().split(/\s+|\|/).map(r => [...r]);
const show2 = g => g.map(r => r.join('')).join('|');
const spinCell = (c, k = 1) => TURN.includes(c) ? TURN[(TURN.indexOf(c) + k) % 4] : c;
const spinGrid = g => g[0].map((_, x) => g.map((_, y) => spinCell(g[g.length - 1 - y][x])));
const flipX = g => g.map(r => [...r].reverse().map(c => ({ '◤': '◥', '◥': '◤', '◢': '◣', '◣': '◢' })[c] || c));
const flipY = g => [...g].reverse().map(r => r.map(c => ({ '◤': '◣', '◣': '◤', '◥': '◢', '◢': '◥' })[c] || c));
const beside = (a, b) => a.map((r, i) => [...r, ...b[i]]);
const spin4 = s => { const a = parse(s), b = spinGrid(a), c = spinGrid(b), d = spinGrid(c); return show2([...beside(a, b), ...beside(d, c)]); };
const mirror4 = s => { const a = parse(s), t = beside(a, flipX(a)); return show2([...t, ...flipY(t)]); };
// four mirrored quarters with a cross between them: bar is one arm from the edge inward, mid the center cell
const cross4 = (s, bar, mid) => { const a = parse(s), t = a.map((r, i) => [...r, bar[i], ...flipX([r])[0]]); return show2([...t, [...bar, mid, ...[...bar].reverse()], ...flipY(t)]); };

const LAYOUT = {   // which way block (x, y) of an nx by ny quilt is turned, in quarter turns
  meet: (x, y) => [[0, 1], [3, 2]][y % 2][x % 2],
  furrow: (x, y) => (x + y) % 2 * 2,
  barn: (x, y, nx, ny) => { const l = x < nx / 2, t = y < ny / 2, dx = l ? Math.ceil(nx / 2) - 1 - x : x - (nx >> 1), dy = t ? Math.ceil(ny / 2) - 1 - y : y - (ny >> 1); return ((t ? l ? 0 : 1 : l ? 3 : 2) + 2 * ((dx + dy) % 2)) % 4; },
  zigzag: x => x % 2,
  column: (x, y) => y % 2 * 3,
  wheel: (x, y) => [[1, 2], [0, 3]][y % 2][x % 2],
  one: () => 0,
};

// Turns drawn cells into pieces. cell(x, y) gives [shape, role, role under a triangle]; b(x, y) tells which block a cell belongs to
function cellPieces(w, h, X, Y, cell, b, out) {
  const flat = role => role === '.' || role < 'a';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [c, role = 'A', under = '.'] = cell(x, y), q = (r, p) => { out.push({ q: { ...p, f: -1 }, role: r, b }); };
    const full = c === '·' ? '.' : c === '■' ? role : null;
    if (full === null) { q(under, R(X + x * 2, Y + y * 2, 2, 2, 0)); q(role, tri(X + x * 2, Y + y * 2, CORNER[c], 0)); continue; }
    let n = 1;                                   // equal neighbors in a row become one longer piece, up to a strip of the fabric
    const most = full === '.' ? 10 : Math.min(10, Math.floor((STOCK.row - .5) / 2));
    if (flat(full)) while (x + n < w && n < most) { const [d, s = 'A'] = cell(x + n, y); if ((d === '·' ? '.' : d === '■' ? s : null) !== full) break; n++; }
    q(full, R(X + x * 2, Y + y * 2, n * 2, 2, 0, false)); x += n - 1;
  }
}
// Gives every piece a fabric. K, D, A-C and L get their share of the strips from dark to light.
function dress(jobs, S, F, bg, r) {
  const prints = jobs.filter(j => j.role !== '.'), cls = c => 'KD?LG'.indexOf('KDLG'.includes(c.toUpperCase()) ? c.toUpperCase() : '?');
  const need = [0, 0, 0, 0, 0]; prints.forEach(j => { need[cls(j.role)] += cost(long(j.q)); });
  let pool = byL(prints.length < jobs.length ? contrasty(S, F, bg) : S, F), at = 0, seenNeed = 0; const take = [];
  const green = need.pop();
  if (green) {
    const isGreen = f => F[f].C >= 12 && F[f].hue > 95 && F[f].hue < 185, order = [...pool.filter(isGreen), ...pool.filter(f => !isGreen(f))];
    const n = Math.min(pool.length - 1, Math.max(Math.ceil(green / (WOF * .78)) + 1, Math.round(pool.length * green / (green + need.reduce((a, b) => a + b, 0)) * .8)));
    take[4] = cutter(order.slice(0, n), r); pool = byL(order.slice(n), F);
  }
  const sum = need.reduce((a, b) => a + b, 0) || 1;
  need.forEach((n, i) => { if (!n) return; seenNeed += n; const end = Math.max(at + 1, Math.min(pool.length, Math.round(pool.length * seenNeed / sum))); take[i] = cutter(pool.slice(at, end).length ? pool.slice(at, end) : pool.slice(-1), r); at = Math.min(end, pool.length - 1); });
  const sets = new Map();
  prints.forEach((j, i) => { const k = j.role < 'a' ? j.b + j.role : 'p' + i; sets.has(k) ? sets.get(k).push(j) : sets.set(k, [j]); });
  const used = {};
  [...sets.values()].map(g => ({ g, len: g.reduce((s, j) => s + cost(long(j.q)), 0) })).sort((a, b) => b.len - a.len).forEach(({ g, len }) => {
    const t = take[cls(g[0].role)], u = used[g[0].b] ||= [];
    const one = (list, len) => { const f = t(len, u); u.push(f); list.forEach(j => { j.q.f = f; }); };
    if (t.fits(len)) return one(g, len);
    const parts = []; let left = 0;                // too much for one strip: share it between as few as possible
    g.forEach(j => { const c = cost(long(j.q)); if (left < c) { parts.push({ list: [], len: 0 }); left = WOF; } const p = parts.at(-1); p.list.push(j); p.len += c; left -= c; });
    parts.forEach(p => t.fits(p.len) ? one(p.list, p.len) : p.list.sort((a, b) => long(b.q) - long(a.q)).forEach(j => one([j], cost(long(j.q)))));
  });
  return jobs.map(j => j.q);
}



const add = (d, s) => { DESIGNS.push(d); SEW[d.id] = s; };

// ---------- blocks ----------
// set: side (block to block), sash (2 in strips between), alt (every other block plain)
const SETTINGS = { side: 'Side by side', sash: 'Strips between', alt: 'Every other block plain' };
function block(id, name, kind, level, note, shape, roles, o = {}) {
  const g = parse(shape), h = g.length, w = g[0].length, ro = parse(roles || g.map(r => r.map(() => 'A').join('')).join('|')), un = o.under && parse(o.under), alt = o.alt && [parse(o.alt[0]), parse(o.alt[1] || o.alt[0].replace(/[^|\s]/g, 'A'))];
  if (g.some((r, i) => r.length !== w || ro[i]?.length !== w)) throw Error('Bad grid ' + id);
  const plain = alt && alt[0].every(r => r.every(c => c === '·'));
  // the pieces of one block, first or second kind; they depend on how long the strips are
  const pieces = second => { const out = []; second ? cellPieces(w, h, 0, 0, (x, y) => [alt[0][y][x], alt[1][y][x]], 0, out) : cellPieces(w, h, 0, 0, (x, y) => [g[y][x], ro[y][x], un?.[y][x]], 0, out); return out; };
  const spent = (list, role) => list.filter(j => role ? j.role === role : j.role !== '.').reduce((s, j) => s + cost(long(j.q)), 0), W = w * 2, H = h * 2;
  const layout = set => {
    const one = pieces(), inches = spent(one);
    const sash = set === 'sash', unit = sash ? [W + 2, H + 2] : [W, H], base = sash ? [2, 2] : [0, 0];
    let n = [Math.max(2, Math.round((52 - base[0]) / unit[0])), Math.max(2, Math.round((66 - base[1]) / unit[1]))];
    if (set === 'alt') n = n.map(v => v % 2 ? v : v - 1).map(v => Math.max(3, v));
    const load = () => inches * n[0] * n[1] * (set === 'alt' && !alt ? .5 : 1);
    while (load() > ROLL * WOF * .756 && n[0] * n[1] > 6) { const i = n[0] * unit[0] > n[1] * unit[1] * .82 ? 0 : 1; n[i] -= set === 'alt' ? 2 : 1; }
    return { unit, base, std: n, set, bg: set !== 'side' || one.some(j => j.role === '.') };
  };
  add({ id, name, kind, level, note, theme: o.theme, tooBig: () => ['A', 'B', 'C'].some(c => spent(pieces(), c) > WOF + .001 || alt && spent(pieces(true), c) > WOF + .001), block: [W, H], sets: alt ? null : o.sets || ['sash', 'side', 'alt'], set: alt ? 'side' : o.set || 'sash', layout,
    make(S, F, r, bg, nx, ny) {
      const s = this.set, step = s === 'sash' ? 2 : 0, jobs = [];
      for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
        const X = step + bx * (W + step), Y = step + by * (H + step), b = by * nx + bx, odd = (bx + by) % 2;
        if (odd && (s === 'alt' || plain)) jobs.push({ q: R(X, Y, W, H, -1), role: '.', b });
        else if (odd && alt) cellPieces(w, h, X, Y, (x, y) => [alt[0][y][x], alt[1][y][x]], b, jobs);
        else cellPieces(w, h, X, Y, (x, y) => [g[y][x], ro[y][x], un?.[y][x]], b, jobs);
      }
      const P = dress(jobs, S, F, bg, r);
      if (step) P.push(...sashes(nx, ny, W, H));
      return { P, set: s };
    } }, {
    block: q => { const o = q.set === 'sash' ? 2 : 0; return alt ? [0, 0, W * 2, H, `The two blocks, each ${inch(W + .5)} × ${inch(H + .5)} in before joining`] : [o, o, W, H, `One block, ${inch(W + .5)} × ${inch(H + .5)} in before joining`]; },
    steps: v => {
      const one = pieces(), t = [];
      const take = list => {
        const names = [...new Set(list.map(j => j.role).filter(c => c !== '.').map(c => c < 'a' ? c : 'mixed'))].map(c => {
          const cuts = groups(list.filter(j => j.role === c || c === 'mixed' && j.role >= 'a').map(j => j.q)).map(cutName).join(', ');
          return c < 'a' ? `${{ K: 'a dark fabric', D: 'a dark fabric', L: 'a light fabric', G: 'a green or dark fabric' }[c] || `fabric ${c}`}${spent(list, c) > WOF ? ` (from two similar ${STOCK.unit}s)` : ''}: ${cuts}` : `mixed fabrics: ${cuts}`;
        });
        const back = groups(list.filter(j => j.role === '.').map(j => j.q)).map(cutName).join(', ');
        return [...names, ...(back ? [`background: ${back}`] : [])].join('; ');
      }, tris = one.filter(j => j.q.p).length, made = v.q.set === 'alt' || alt ? Math.ceil(v.n / 2) : v.n;
      t.push(`For each block, take ${take(one)}.`);
      if (tris) t.push(`Triangle squares: lay two 2½ in squares right sides together and sew corner to corner. Trim ¼ in outside the seam and press open. Make ${tris} per block, with the fabrics paired as in the diagram.`);
      t.push(`Lay out the block as in the diagram, in ${pl(h, 'row')}. Sew the pieces of each row side by side and press. Then join the rows. Make ${pl(made, 'block')}.`);
      if (alt && !plain) t.push(`For each block of the second kind, take ${take(pieces(true))}. Sew it the same way. Make ${v.n >> 1}.`, `Place the two kinds in turn, ${v.nx} across and ${v.ny} down, and join them.`);
      else if (v.q.set === 'alt' || plain) t.push(`Cut ${pl(v.n >> 1, 'plain background block')} ${inch(W + .5)} × ${inch(H + .5)} in. Place pieced and plain blocks in turn, ${v.nx} across and ${v.ny} down, and join them.`);
      else if (v.q.set === 'sash') t.push(`Set the blocks ${v.nx} across and ${v.ny} down. Sew 2½ × ${inch(H + .5)} in background strips between them and at both ends of each row, then the long background strips between the rows and on the top and bottom.`);
      else t.push(`${grid(v, 'block')} Sew the blocks into rows, then join the rows.`);
      return t;
    } });
}
function sashes(nx, ny, w, h) {
  const P = [], W = nx * (w + 2) + 2;
  for (let y = 0; y <= ny; y++) P.push(R(0, y * (h + 2), W, 2, -1, false));
  for (let y = 0; y < ny; y++) for (let x = 0; x <= nx; x++) P.push(R(x * (w + 2), 2 + y * (h + 2), 2, h, -1, true));
  return P;
}

// ---------- whole quilts laid out cell by cell ----------
function allover(id, name, kind, level, note, std, cell, o = {}) {
  const m = o.unit || 1;
  add({ id, name, kind, level, note, theme: o.theme, bg: o.bg !== false, unit: [2 * m, 2 * m], base: [0, 0], std, min: o.min || [6, 6], tone: o.tone,
    make(S, F, r, bg, ...n) {
      const [nx, ny] = n.map(v => v * m);   // repeats to cells
      const jobs = [], c = Array.from({ length: ny }, (_, y) => Array.from({ length: nx }, (_, x) => cell(x, y, nx, ny)));
      cellPieces(nx, ny, 0, 0, (x, y) => c[y][x], 0, jobs);
      jobs.forEach(j => { j.b = (j.q.x >> 3) + ',' + (j.q.y >> 3); });
      return { P: dress(jobs, S, F, bg, r) };
    } }, {
    block: () => o.motif ? null : [0, 0, 16, 16, 'The top left corner'],
    steps: v => {
      const tris = v.q.P.filter(p => p.p).length;
      return [...(o.sort ? [o.sort] : []), ...(tris ? [`Triangle squares: lay two 2½ in squares right sides together and sew corner to corner. Trim ¼ in outside the seam and press open. You need ${tris}.`] : []),
        `Lay out the whole quilt row by row, following the picture. It has ${v.ny * m} rows, and each row is ${v.nx * m} squares of 2 in wide when finished.`, 'Check the layout from a distance or in a photo before you sew.', 'Sew the pieces of each row side by side. Press odd rows to the left and even rows to the right.', 'Join the rows and match the seams.'];
    } });
}
// Squares sorted by color or by lightness and placed by a number: the lowest numbers get the first fabrics
function mosaic(id, name, level, note, by, key, o = {}) {
  add({ id, name, kind: 'square', level, note, unit: [2, 2], base: [0, 0], std: o.std || [20, 32], min: [5, 5], tone: by,
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, m = Math.min(S.length, Math.max(Math.ceil(n / per(2.5)), Math.min(40, n))), cells = [];
      if (n > S.length * per(2.5)) shortage = true;
      const order = evenly(by === 'light' ? byL(S, F) : colorOrder(S, F), m);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) cells.push({ x, y, k: key(x, y, nx, ny) + r() * (o.soft ?? .02) });
      cells.sort((a, b) => a.k - b.k);
      return { P: cells.map((c, i) => R(c.x * 2, c.y * 2, 2, 2, order[Math.floor(i * m / n)])) };
    } }, { block: () => [0, 0, 16, 16, 'The top left corner'], steps: v => [by === 'light' ? 'Sort the fabrics from dark to light. Keep the cut squares in stacks in that order.' : 'Sort the fabrics by color: light neutrals first, then darker neutrals, then color by color. Keep the cut squares in stacks in that order.', `Lay out ${v.nx} squares across and ${v.ny} down, following the picture. Use up one stack before you start the next.`, 'Look at the layout from a distance or in a photo and swap squares that stand out.', 'Sew the squares into rows. Press odd rows to the left and even rows to the right.', 'Join the rows. The seams lock together where they meet.'] });
}

// ---------- a ring of flying geese around an octagon ----------
// Block of 16 in: four geese on every side, all flying counterclockwise. b is the block number.
function pondBlock(X, Y, b) {
  const out = [], put = (role, q) => out.push({ role, b, q: { ...q, f: -1 } }), at = (role, x, y, w, h) => put(role, R(X + x, Y + y, w, h, 0)), half = (role, x, y, c) => put(role, tri(X + x, Y + y, c, 0));
  for (let i = 0; i < 4; i++) at('K', 4, 4 + 2 * i, 8, 2);                                                   // the octagon
  half('.', 4, 4, 'tl'); half('.', 10, 4, 'tr'); half('.', 4, 10, 'bl'); half('.', 10, 10, 'br');
  for (const [x, y, c, row] of [[0, 0, 'tl', 0], [12, 0, 'tr', 0], [0, 12, 'bl', 2], [12, 12, 'br', 2]]) {   // dark triangles in the corners
    const left = x === 0, opposite = { tl: 'br', tr: 'bl', bl: 'tr', br: 'tl' }[c];
    at('D', x, y + row, 4, 2); half('.', x + (left ? 2 : 0), y + row, opposite);
    at('.', x, y + 2 - row, 4, 2); half('D', x + (left ? 0 : 2), y + 2 - row, c);
  }
  for (let i = 4; i < 12; i += 2) {
    at('a', i, 0, 2, 4); half('.', i, 0, 'tl'); half('.', i, 2, 'bl');      // top: to the left
    at('a', 0, i, 4, 2); half('.', 0, i, 'bl'); half('.', 2, i, 'br');      // left: down
    at('a', i, 12, 2, 4); half('.', i, 12, 'tr'); half('.', i, 14, 'br');   // bottom: to the right
    at('a', 12, i, 4, 2); half('.', 12, i, 'tl'); half('.', 14, i, 'tr');   // right: up
  }
  return out;
}
add({ id: 'pond', name: 'Geese Around the Pond', kind: 'tri', level: 'Medium', bg: true, unit: [16, 16], base: [0, 0], std: [3, 3], note: 'Sixteen geese circle a dark pond. The dark corners meet and form diamonds.',
  make: (S, F, r, bg, nx, ny) => ({ P: dress(Array.from({ length: nx * ny }, (_, i) => pondBlock(i % nx * 16, (i / nx | 0) * 16, i)).flat(), S, F, bg, r) }) }, {
  block: [0, 0, 16, 16, 'One block, 16½ in before joining'],
  steps: v => ['Each block takes one dark fabric for the pond, another dark fabric for the corners, and 16 geese in mixed prints.',
    `Geese: ${FLIP} Do this at both ends of each 2½ × 4½ in print piece with background squares, so the seams meet at the top center. Make 16 per block.`,
    'Sew the geese into four groups of 4, all pointing the same way. Each group should measure 4½ × 8½ in. Press toward the wide side of each goose.',
    'Pond: sew four 2½ × 8½ in dark pieces together along the long sides. Lay a 2½ in background square on every corner, sew diagonally across it, trim and press open. If you have a larger piece of dark fabric, one 8½ in square can take the place of the four pieces.',
    'Corners, outer half: sew a background square across one end of a 2½ × 4½ in dark piece in the same way. Inner half: sew a dark square across one end of a 2½ × 4½ in background piece. Join the halves so the dark parts make one large triangle. Make 4 per block, two of them mirrored.',
    `Lay out the block as in the diagram, in three rows: corner, geese, corner; geese, pond, geese; corner, geese, corner. All geese fly counterclockwise. Sew the rows, then join them. Make ${pl(v.n, 'block')}. Press away from the geese.`,
    `${grid(v, 'block')} Sew the blocks into rows, then join the rows. The dark corners meet in fours.`] });

// ---------- blocks set on point ----------
// Quarter blocks: a square in one corner with two V-shaped bands around it, thin background strips between everything.
// Four quarters with their squares together make a diamond. The top is sewn in diagonal rows and trimmed to any size.
const ECHO = [   // role, x, y, w, h inside a quarter of 7½ in, the square in the top left corner
  ['a', 0, 0, 2, 2], ['.', 2, 0, .75, 2], ['.', 0, 2, 2.75, .75],
  ['b', 2.75, 0, 2, 2.75], ['b', 0, 2.75, 4.75, 2], ['.', 4.75, 0, .75, 4.75], ['.', 0, 4.75, 5.5, .75],
  ['c', 5.5, 0, 2, 5.5], ['c', 0, 5.5, 7.5, 2]];
function clip(points, W, H) {   // the part of a polygon inside the quilt
  for (const [i, edge, side] of [[0, 0, 1], [0, W, -1], [1, 0, 1], [1, H, -1]]) {
    const ins = p => (p[i] - edge) * side >= -1e-9, out = [];
    points.forEach((p, n) => {
      const q = points[(n + 1) % points.length];
      if (ins(p)) out.push(p);
      if (ins(p) !== ins(q)) { const t = (edge - p[i]) / (q[i] - p[i]); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    });
    points = out;
  }
  return points;
}
add({ id: 'echo', name: 'Echo Diamonds', kind: 'strip', level: 'Medium', bg: true, onpoint: true, unit: [1, 1], base: [0, 0], std: [50, 62], min: [14, 14], note: 'Four squares in the middle of each diamond, with two bands around them like an echo.',
  make(S, F, r, bg, W, H) {
    const step = 8.25, s = Math.SQRT1_2, turn = ([u, v]) => [W / 2 + (u - v) * s, H / 2 + (u + v) * s], quarters = new Map(), P = [], N = Math.ceil((W + H) * s / 2 / step) + 1;
    const piece = (u, v, w, h) => {   // null when it is outside the quilt and its seam allowance
      const raw = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]].map(turn);
      const near = clip(raw.map(([x, y]) => [x + .25, y + .25]), W + .5, H + .5); if (near.length < 3) return null;
      const p = clip(raw, W, H), x = p.map(a => a[0]), y = p.map(a => a[1]), X = p.length ? Math.min(...x) : 0, Y = p.length ? Math.min(...y) : 0, wide = w >= h;
      return { ...R(X, Y, p.length ? Math.max(...x) - X : 0, p.length ? Math.max(...y) - Y : 0, -1), p, cut: [w, h], turn: [...turn(wide ? [u, v] : [u + w, v]), wide ? 45 : 135] };
    };
    const long = [];
    for (let j = -N; j < N; j++) {
      for (let i = -N; i < N; i++) {
        const U = i * step + .375, V = j * step + .375, own = [];
        for (const [role, x, y, w, h] of ECHO) { const p = piece(U + (i % 2 ? 7.5 - x - w : x), V + (j % 2 ? 7.5 - y - h : y), w, h); if (p) { P.push(p); own.push({ role, p }); } }
        if (own.length) quarters.set(`${i},${j}`, own);
        const bar = piece(U - .75, V, .75, 7.5); if (bar) P.push(bar);
      }
      // one long strip between two diagonal rows, only as long as the quilt is there
      const v = j * step - .375, at = []; for (let u = -N * step; u < N * step; u += .25) if (piece(u, v, .25, .75)) at.push(u);
      if (at.length) { const p = piece(at[0], v, at.at(-1) + .25 - at[0], .75); P.push(p); long.push(Math.ceil(p.cut[0] + 1)); }
    }
    const take = cutter(contrasty(S, F, bg), r), used = {};
    for (const role of ['c', 'b', 'a']) for (const [key, own] of quarters) {
      const mine = own.filter(o => o.role === role); if (!mine.length) continue;
      const [i, j] = key.split(',').map(Number), near = role === 'c' ? [[i - 1, j], [i, j - 1], [i + 1, j], [i, j + 1]].map(k => used[k]?.[0]) : role === 'a' ? [[i ^ 1, j], [i, j ^ 1], [i ^ 1, j ^ 1]].map(k => used[k]?.a) : [];
      const f = take(mine.reduce((t, o) => t + cost(Math.max(...o.p.cut) + .5), 0), [...(used[key] || []), ...near.filter(f => f !== undefined)]);
      (used[key] ||= []).push(f); used[key][role] = f; mine.forEach(o => { o.p.f = f; });
    }
    const whole = [...quarters.values()].filter(own => own.length === ECHO.length), short = groups(P.filter(p => p.f < 0 && p.cut[0] <= 7.5 && p.cut[1] <= 7.5)), rows = new Map(); long.forEach(l => rows.set(l, (rows.get(l) || 0) + 1));
    return { P, bg: [...[...rows].sort((a, b) => b[0] - a[0]).map(([l, n]) => [1.25, l, n]), ...short], echo: { whole: whole.length, edge: quarters.size - whole.length, rows: long.length, show: whole[0] || [...quarters.values()].sort((a, b) => b.length - a.length)[0] } };
  } }, {
  block: [0, 0, 7.5, 7.5, 'One quarter block, 8 in before joining'],
  part: q => { const f = {}; q.echo.show.forEach(o => { f[o.role] = o.p.f; }); return { W: 7.5, H: 7.5, P: ECHO.map(([role, x, y, w, h]) => ({ ...R(x, y, w, h, f[role] ?? -1), u: .3, t: .3 })) }; },
  steps: v => {
    const { whole, edge } = v.q.echo;
    return ['Each quarter block takes three fabrics: one 2½ in square, a 3¼ in and a 5¼ in piece of the second fabric, and a 6 in and an 8 in piece of the third. All of them are 2½ in wide. The background strips are 1¼ in wide.',
      'Sew a 2½ in long background strip to the right side of the square, then a 3¼ in long one to the bottom.',
      'First band: sew the 3¼ in piece to the right side and the 5¼ in piece of the same fabric to the bottom. Press away from the square.',
      'Sew a 5¼ in long background strip to the right side, then a 6 in long one to the bottom.',
      `Second band: sew the 6 in piece to the right side and the 8 in piece of the same fabric to the bottom. Press away from the square. The quarter block should measure 8 × 8 in. ${whole ? `Make ${pl(whole, 'whole quarter block')}.` : ''}`,
      ...(edge ? [`Edges: ${pl(edge, 'more quarter block')} ${edge === 1 ? 'crosses' : 'cross'} the edge of the quilt. Make them the same way, but leave out the pieces that fall completely outside the map.`] : []),
      'Lay out all quarter blocks on point, as on the map. Turn them so that four small squares meet in the middle of every diamond.',
      'Sew the quarter blocks into diagonal rows with 8 in long background strips between them. Press toward the background strips.',
      'Join the diagonal rows with a long background strip between them. Cut or join these strips to the length of the row. Press toward the background strips.',
      `Trim the top to ${inch(v.W + .5)} × ${inch(v.H + .5)} in. The edges are cut on the bias and stretch easily, so run a line of stitches ⅛ in from the edge all the way around before you quilt.`];
  } });

// ---------- the collection ----------
Object.entries({ log: 'log', coins: 'strip', stars: 'star', trip: 'square', rail: 'strip', race: 'strip', ombre: 'square', plus: 'square', trees: 'pic', friend: 'star', chain: 'classic', court: 'log', weave: 'strip', pin: 'tri', geese: 'tri', hearts: 'pic', waves: 'square', check: 'square', bricks: 'strip', spools: 'pic', spiral: 'log' })
  .forEach(([id, kind]) => { DESIGNS.find(d => d.id === id).kind = kind; });

// Log cabin and its settings
[['furrow', 'Straight Furrow', 'Light and dark run across the quilt in diagonal bands.', 'Turn every other block halfway around, so that light and dark form diagonal bands.'],
 ['barn', 'Barn Raising', 'Light and dark rings spread out from the center.', 'Start from the center: turn the four middle blocks so their dark corners point inward or outward, then build light and dark rings around them, as in the picture.'],
 ['zigzag', 'Streak of Lightning', 'Light and dark make zigzags from side to side.', 'In every row, turn every second block a quarter turn, so that light and dark zigzag across the quilt.'],
 ['wheel', 'Log Cabin Pinwheels', 'Groups of four blocks spin like pinwheels.', 'Join the blocks in groups of four. In each group, give every next block one more quarter turn, so the dark sides spin.'],
 ['one', 'Log Cabin Shadows', 'All blocks face the same way, like roofs in low sun.', 'Keep all blocks turned the same way, with the light corner at the top left.']].forEach(([k, name, note, last]) => {
  const D = DESIGNS.find(d => d.id === 'log'), s = SEW.log;
  add({ ...D, id: 'log' + k, name, note, turn: LAYOUT[k] }, { ...s, steps: v => [...s.steps(v).slice(0, -1), `${grid(v, 'block')} ${last} Sew the rows, then join them.`] });
});

// Framed squares: rings of one fabric around a center
function rings(id, name, level, note, k, roles) {
  const N = 2 + 4 * k;
  add({ id, name, kind: 'log', level, note, unit: [N, N], base: [0, 0], std: k === 1 ? [7, 10] : [4, 6], tone: roles.includes('D') ? 'dl' : null,
    make(S, F, r, bg, nx, ny) {
      const jobs = [];
      for (let b = 0; b < nx * ny; b++) {
        const X = b % nx * N, Y = (b / nx | 0) * N, sw = roles.length > k + 1 && (b % nx + (b / nx | 0)) % 2 ? k + 1 : 0, go = (x, y, w, h, i) => jobs.push({ q: R(X + x, Y + y, w, h, 0), role: roles[i + sw], b });
        go(2 * k, 2 * k, 2, 2, 0);
        for (let i = 1; i <= k; i++) { const a = 2 * (k - i), s = 4 * i - 2; go(a, a + 2, 2, s, i); go(a + s + 2, a + 2, 2, s, i); go(a, a, s + 4, 2, i); go(a, a + s + 2, s + 4, 2, i); }
      }
      return { P: dress(jobs, S, F, bg, r) };
    } }, { block: () => [0, 0, N, N, `One block, ${N}½ in before joining`], steps: v => ['For each block, take a different fabric for the center and for every ring.', 'Sew the two short pieces of the ring to the left and right of the center square and press outward.', 'Sew the two longer pieces to the top and bottom.', ...(k > 1 ? ['Add the next ring in the same way: sides first, then top and bottom.'] : []), `Make ${pl(v.n, 'block')}. ${grid(v, 'block')} Join them.`] });
}
rings('frames', 'Framed Squares', 'Easy', 'A small square in a frame, again and again.', 1, 'AB');
rings('frames2', 'Light and Dark Frames', 'Easy', 'Dark frames with light centers next to light frames with dark centers.', 1, 'LDDL');
rings('squares3', 'Squares in Squares', 'Medium', 'Two rings around every center, each from another fabric.', 2, 'ABC');
rings('squares4', 'Windows', 'Medium', 'Light and dark rings take turns from block to block.', 2, 'DLDLDL');

// Rail fences
function rails(id, name, k, note, o = {}) {
  const N = 2 * k, per = Math.floor(WOF / (N + .5)), std = o.std || [Math.round(44 / N), Math.round(60 / N)];
  while (Math.ceil(std[0] * std[1] / per) * k > 40) std[std[0] > std[1] * .75 ? 0 : 1]--;
  add({ id, name, kind: 'strip', level: 'Easy', note, unit: [N, N], base: [0, 0], std, tone: 'light',
    make(S, F, r, bg, nx, ny) {
      const n = nx * ny, m = Math.ceil(n / per), T = tiers(some(S, k * m, r), F, k, r), P = [];
      shuffle(Array.from({ length: n }, (_, i) => i % m), r).forEach((s, b) => {
        const x = b % nx, y = b / nx | 0, t = o.turn ? o.turn(x, y, nx, ny) : (x + y) % 2;
        for (let i = 0; i < k; i++) { const j = t > 1 ? k - 1 - i : i; P.push(t % 2 ? R(x * N + j * 2, y * N, 2, N, T[i][s] ?? 0) : R(x * N, y * N + j * 2, N, 2, T[i][s] ?? 0)); }
      });
      return { P, sets: Array.from({ length: m }, (_, s) => T.map(t => t[s])) };
    } }, { block: () => [0, 0, N * 2, N * 2, `Four blocks, each ${N}½ in before joining`], sets: 'Strip sets, dark to light', setCut: v => `${pl(v.n, 'block')} ${N}½ in wide, up to ${per} from each of the ${pl(v.sets, 'strip set')}`,
    steps: v => [`Make ${pl(v.sets, 'strip set')} of ${k} strips each, in the order shown, from dark to light. Press the seams in one direction.`, `Each set should be ${N}½ in wide. Cut it across every ${N}½ in. One set gives up to ${per} blocks, and you need ${v.n}.`, `${grid(v, 'block')} ${o.how || 'Turn every other block so its strips stand up.'}`, 'Sew the blocks into rows, then join the rows.'] });
}
rails('rail2', 'Two-Rail Fence', 2, 'Little pairs of strips, a busy small zigzag.');
rails('rail3', 'Three-Rail Fence', 3, 'The classic rail fence with three strips.');
rails('rail5', 'Five-Rail Fence', 5, 'Large blocks with five strips and a bold zigzag.');
rails('railwheel', 'Rail Pinwheels', 3, 'Four rail blocks turn around every center.', { turn: (x, y) => [[0, 1], [3, 2]][y % 2][x % 2], how: 'Join the blocks in groups of four. Give every next block one more quarter turn, so the dark strips form a square around each group.' });
rails('railin', 'Rail Crossroads', 4, 'Dark strips meet in the middle of every four blocks.', { turn: (x, y) => [[2, 3], [1, 0]][y % 2][x % 2], how: 'Join the blocks in groups of four. Turn them so the dark strips lie next to the center of each group, as in the picture.' });

// Plain strips and planks
function rowsOf(id, name, level, note, std, o) {
  add({ id, name, kind: 'strip', level, note, unit: [2, 2], base: [0, 0], std, min: [6, 4], tone: o.sort,
    make(S, F, r, bg, nx, ny) {
      const W = nx * 2, rows = [];
      for (let y = 0; y < ny; y++) { const a = []; let x = 0; while (x < W) { let n = o.len(r, y, x); if (W - x - n < 2) n = W - x; n = Math.min(n, 40, W - x); a.push([x, n]); x += n; } rows.push(a); }
      const n = rows.reduce((s, a) => s + a.length, 0), all = rows.flatMap((a, y) => a.map(([x, w]) => R(x, y * 2, w, 2, 0, false)));
      if (!o.sort) { const t = cutter(S, r); [...all].sort((a, b) => b.w - a.w).forEach(q => { const near = all.filter(p => p.f !== undefined && p.done && Math.abs(p.y - q.y) < 3 && p.x < q.x + q.w && q.x < p.x + p.w).map(p => p.f); q.f = t(cost(q.w + .5), near); q.done = 1; }); return { P: all }; }
      let i = 0, left = WOF; const at = all.map(q => { const c = cost(q.w + .5); if (left < c) { i++; left = WOF; } left -= c; return i; });
      const pick = evenly(o.sort === 'light' ? byL(S, F) : colorOrder(S, F), i + 1); all.forEach((q, k) => { q.f = pick[at[k]]; });
      return { P: all };
    } }, { block: () => [0, 0, 24, 16, 'The top left corner'], steps: v => [...(o.sort ? [`Sort the fabrics ${o.sort === 'light' ? 'from dark to light' : 'by color'} and work in that order from top to bottom.`] : ['Mix the cut pieces, so equal fabrics do not end up side by side.']), `Sew the pieces end to end into ${v.ny} rows. Each row should measure ${inch(v.W + .5)} in.`, 'Press the seams of each row in one direction.', 'Sew the rows together along the long sides. Start every row from the other end than the row before, so the quilt stays straight.'] });
}
rowsOf('stripes', 'Simple Stripes', 'Very easy', 'Whole strips, one above the other. The fastest quilt here.', [20, 32], { len: () => 40 });
rowsOf('stripeshade', 'Sunset Stripes', 'Very easy', 'Whole strips sorted by color, from top to bottom.', [20, 32], { len: () => 40, sort: 'color' });
rowsOf('stripelight', 'Dark to Light Stripes', 'Very easy', 'Whole strips sorted from dark to light.', [20, 32], { len: () => 40, sort: 'light' });
rowsOf('planks', 'Wood Planks', 'Very easy', 'Long and short pieces laid like a wooden floor.', [24, 28], { len: r => 8 + 2 * (r() * 9 | 0) });
rowsOf('confetti', 'Confetti Strips', 'Easy', 'Short pieces of many lengths, very scrappy.', [22, 30], { len: r => 2 + 2 * (r() * 5 | 0) });
rowsOf('halves', 'Split Stripes', 'Very easy', 'Every row is two fabrics, and the split moves from row to row.', [20, 32], { len: (r, y, x) => x ? 40 : 6 + 2 * Math.round(7 + 7 * Math.sin(y / 3)) });
rowsOf('cascade', 'Color Cascade', 'Easy', 'Bricks sorted by color, flowing from top to bottom.', [20, 32], { len: (r, y, x) => x ? 8 : y % 2 ? 4 : 8, sort: 'color' });

// Upright keys in rows, with background between the rows
[['keys', 'Piano Keys', 10, 'Tall strips stand side by side in rows.'], ['keys2', 'Picket Fence', 6, 'Short strips stand in many low rows.']].forEach(([id, name, h, note]) =>
  add({ id, name, kind: 'strip', level: 'Easy', bg: true, note, unit: [2, h + 2], base: [0, 2], std: h > 8 ? [24, 5] : [24, 8], min: [6, 1],
    make(S, F, r, bg, nx, ny) {
      const all = bag(S, nx * ny, per(h + .5), r), P = [];
      for (let y = 0; y < ny; y++) spread(all.slice(y * nx, (y + 1) * nx)).forEach((f, x) => P.push(R(x * 2, 2 + y * (h + 2), 2, h, f, true)));
      for (let y = 0; y <= ny; y++) P.push(R(0, y * (h + 2), nx * 2, 2, -1, false));
      return { P };
    } }, { block: () => [0, 0, 20, h + 4, 'The start of the first row'], steps: v => [`Lay out ${pl(v.ny, 'row')} of ${v.nx} upright pieces. Keep equal fabrics apart.`, `Sew each row along the long sides. Press the seams in one direction. Each row should measure ${inch(v.W + .5)} × ${h}½ in.`, `Cut or join ${v.ny + 1} background strips 2½ × ${inch(v.W + .5)} in.`, 'Sew the quilt together: background strip, row, background strip, and so on.'] }));

// Stars
const ST = (center, corner = '·') => spin4(`${corner}◣|◥${center}`);
block('pinstar', 'Pinwheel Star', 'star', 'Hard', 'A star with a pinwheel spinning in the middle.', ST('◥'), spin4('.A|AB'));
block('diastar', 'Diamond Star', 'star', 'Hard', 'A star with a square on point in the middle.', ST('◢'), spin4('.A|AB'));
block('framestar', 'Framed Star', 'star', 'Hard', 'Stars with colored corners that join into squares.', ST('■', '■'), spin4('CA|AB'), { set: 'side' });
block('cornerstar', 'Twinkling Star', 'star', 'Hard', 'Extra triangles in the corners make a second star between the blocks.', ST('■', '◤'), spin4('CA|AB'), { set: 'side' });
block('flower4', 'Star Flower', 'star', 'Hard', 'Corner petals fold in toward the star.', ST('■', '◢'), spin4('CA|AB'));
block('bigstar5', "Sister's Choice", 'star', 'Hard', 'A star around a nine patch.', cross4('·◣|◥■', '■■', '■'), cross4('.A|AB', 'CC', 'B'));
block('star6', 'Checkered Star', 'star', 'Hard', 'Wide star points around a checkered center.', mirror4('··◣|·■·|◥·■'), mirror4('..A|.B.|A.B'));
block('spinstar', 'Whirling Star', 'star', 'Hard', 'Eight triangles whirl around a pinwheel.', spin4('·◣|◤◥'), spin4('.A|AB'));
block('moons', 'Moons', 'classic', 'Medium', 'Round centers with a triangle tucked into every corner.', cross4('◣·|·◢', '·■', '■'), cross4('A.|.B', '.B', 'C'));
block('northstar', 'North Star', 'star', 'Hard', 'A large star with a second one shining through.', cross4('··◣|·◢■|◥■■', '■■■', '■'), cross4('..A|.BA|AAC', 'ACC', 'B'));

// Classic blocks
block('ninepatch', 'Nine Patch', 'classic', 'Easy', 'Dark and light squares in threes, the first block of many quilters.', '■■■|■■■|■■■', 'dld|ldl|dld');
block('irish1', 'Single Irish Chain', 'classic', 'Easy', 'Nine patches and plain blocks take turns and form diagonal chains.', '■·■|·■·|■·■', 'aAa|AaA|aAa', { alt: ['···|···|···'] });
{
  const c7 = (x, y) => Math.abs(Math.abs(x - 3) - Math.abs(y - 3)), row = f => Array.from({ length: 7 }, (_, y) => Array.from({ length: 7 }, (_, x) => f(x, y)).join('')).join('|');
  const edge = (x, y) => Math.min(x, 6 - x) + Math.min(y, 6 - y);
  block('irish3', 'Triple Irish Chain', 'classic', 'Medium', 'Three rows of squares run side by side in every chain.', row((x, y) => c7(x, y) < 3 ? '■' : '·'), row((x, y) => 'bac.'[c7(x, y)]), { alt: [row((x, y) => edge(x, y) < 2 ? '■' : '·'), row((x, y) => 'ac.....'[edge(x, y)])] });
}
block('shoofly', 'Shoo Fly', 'classic', 'Medium', 'Four triangles around a square, simple and old.', '◢·◣|·■·|◥·◤', 'AAA|ABA|AAA');
block('puss', 'Puss in the Corner', 'classic', 'Easy', 'A large square with a small one in every corner.', '■··■|·■■·|·■■·|■··■', 'A..A|.BB.|.BB.|A..A');
block('dutch', "Dutchman's Puzzle", 'classic', 'Medium', 'Pairs of geese chase each other around the block.', spin4('◣◣|◤◤'), spin4('AB|AB'));
block('bearpaw', "Bear's Paw", 'classic', 'Hard', 'Four paws with claws around a cross.', cross4('·◣◣|◥■■|◥■■', '···', '■'), cross4('AAA|ABB|ABB', '...', 'C'));
block('swiss', 'Plus Signs', 'classic', 'Easy', 'One bold plus in every block.', '·■·|■■■|·■·', 'AAA|AAA|AAA');
block('hugs', 'Hugs and Kisses', 'classic', 'Easy', 'Rings and crosses take turns, like a letter to a friend.', '■···■|·■·■·|··■··|·■·■·|■···■', null, { alt: ['·■■■·|■···■|■···■|■···■|·■■■·'] });
block('puzzle16', 'Sixteen Patch', 'classic', 'Easy', 'Blocks of sixteen squares, light and dark in turn.', '■■■■|■■■■|■■■■|■■■■', 'dldl|ldld|dldl|ldld', { sets: ['sash', 'side'] });
block('fourpatch', 'Four Patch', 'classic', 'Easy', 'Four small squares in a frame of background.', '■■|■■', 'DL|LD');
block('snowball', 'Snowballs', 'classic', 'Medium', 'Squares with cut corners look round from a distance.', '◢■■◣|■■■■|■■■■|◥■■◤', 'AAAA|AAAA|AAAA|AAAA', { set: 'side' });
block('blossom', 'Buttons', 'classic', 'Medium', 'Round little blocks with a bright center.', '◢■◣|■■■|◥■◤', 'aaa|aBa|aaa');
block('greek', 'Grecian Square', 'classic', 'Medium', 'Bars and triangles around an open square.', cross4('◢◤|◤·', '■·', '■'), cross4('AB|B.', 'C.', 'A'));
block('postage', 'Postage Stamp Blocks', 'classic', 'Easy', 'Little sheets of twenty-five stamps.', '■■■■■|■■■■■|■■■■■|■■■■■|■■■■■', 'aaaaa|aaaaa|aaaaa|aaaaa|aaaaa');

// Triangles
block('diamond', 'Harlequin Diamonds', 'tri', 'Medium', 'Solid diamonds, tip to tip.', mirror4('·◢|◢■'), null, { set: 'side' });
block('diaring', 'Diamond Rings', 'tri', 'Medium', 'Open diamonds linked across the quilt.', mirror4('··◢|·◢■|◢■◤'), mirror4('..A|.AA|AAA'), { set: 'side' });
block('dianest', 'Nested Diamonds', 'tri', 'Medium', 'A diamond inside a diamond.', mirror4('··◢|·◢■|◢■■'), mirror4('..A|.AA|AAB'), { set: 'side' });
block('hourglass', 'Hourglass', 'tri', 'Medium', 'Two triangles meet at the tips.', '◥■■◤|·◥◤·|·◢◣·|◢■■◣', 'AAAA|AAAA|BBBB|BBBB');
block('arrow', 'Arrows', 'tri', 'Medium', 'Arrows in many fabrics, all pointing up.', '·◢◣·|◢■■◣|·■■·|·■■·', 'AAAA|AAAA|BBBB|BBBB');
block('crystal', 'Crystals', 'tri', 'Hard', 'Sharp corners grow around a small square.', mirror4('◤◣|◥■'), mirror4('AB|BC'), { set: 'side' });
block('propeller', 'Picture Frames', 'tri', 'Medium', 'A frame around a diamond window.', spin4('■◤|◤·'));
block('windmill', 'Windmills', 'tri', 'Medium', 'Two-color blades catch the wind.', spin4('◥■|·◥'), spin4('AA|AB'), { set: 'side' });
block('kite', 'Kites', 'tri', 'Medium', 'Kites with a two-color sail and a bow on the tail.', '·◢◣·|◢■■◣|◥■■◤|·◥◤·|·◢◣·|·◥◤·', 'AABB|AABB|BBAA|BBAA|CCCC|CCCC');
block('lantern', 'Lanterns', 'pic', 'Medium', 'Pointed lanterns on small stands.', '◢◣|■■|◥◤|◢◣', 'AA|AA|BB|BB', { under: '..|..|..|BB' });
[['barn', 'Triangle Barn Raising', 'Rings of triangles spread from the center.'], ['furrow', 'Triangle Furrows', 'Triangles make diagonal stripes.'], ['zigzag', 'Mountain Range', 'Rows of small mountains.'], ['meet', 'Little Diamonds', 'Triangles meet in rows of small diamonds.'], ['one', 'Flags', 'Every triangle flies the same way.'], ['column', 'Side Peaks', 'Zigzags climb from top to bottom.']].forEach(([k, name, note]) =>
  allover('hst' + k, name, 'tri', 'Medium', note, [20, 28], (x, y, nx, ny) => [TURN[LAYOUT[k](x, y, nx, ny)], 'a']));
[['barn', 'Light and Dark Barn Raising', 'Dark and light triangles form glowing rings.'], ['zigzag', 'Light and Dark Peaks', 'Dark mountains on a light sky, all from the roll.'], ['furrow', 'Light and Dark Furrows', 'Two-tone diagonal stripes, all from the roll.']].forEach(([k, name, note]) =>
  allover('two' + k, name, 'tri', 'Medium', note, [14, 20], (x, y, nx, ny) => [TURN[LAYOUT[k](x, y, nx, ny)], 'd', 'l'], { bg: false, tone: 'dl' }));

// Squares
const mid = (x, n) => Math.abs(x - (n - 1) / 2);
mosaic('around', 'Trip Around the World', 'Medium', 'Diamond rings of squares spread from the center.', 'color', (x, y, nx, ny) => Math.round(mid(x, nx) + mid(y, ny)) % 13);
mosaic('glow', 'Sunrise', 'Medium', 'Squares shine from a light center to a dark edge.', 'light', (x, y, nx, ny) => -((mid(x, nx) / nx) ** 2 + (mid(y, ny) / ny) ** 2), { soft: .03 });
mosaic('tunnel', 'Color Tunnel', 'Medium', 'Rectangles inside rectangles, color by color.', 'color', (x, y, nx, ny) => -Math.min(x, y, nx - 1 - x, ny - 1 - y));
mosaic('rainbow', 'Color Columns', 'Easy', 'Colors change from left to right.', 'color', x => x, { soft: 1.4 });
mosaic('fade', 'Night to Day', 'Easy', 'Dark squares at the bottom fade to light at the top.', 'light', (x, y) => -y, { soft: 5 });
mosaic('bands', 'Diagonal Bands', 'Medium', 'Color bands repeat across the quilt on the diagonal.', 'color', (x, y) => (x + y) % 10);
mosaic('ripple', 'Ripples', 'Medium', 'Colors roll in soft waves from top to bottom.', 'color', (x, y) => y + 2.6 * Math.sin(x / 3), { soft: .8 });
mosaic('petals', 'Kaleidoscope', 'Hard', 'Mirrored color rings make a big flower of light.', 'color', (x, y, nx, ny) => { const a = mid(x, nx), b = mid(y, ny); return (Math.hypot(a, b) + 2 * Math.cos(4 * Math.atan2(b, a))) % 9; });
mosaic('corner', 'Fan', 'Medium', 'Colors open like a fan from one corner.', 'color', (x, y) => Math.atan2(y + .5, x + .5), { soft: .1 });
allover('stamps', 'Postage Stamps', 'square', 'Easy', 'Every square is different and there is no plan at all.', [20, 32], () => ['■', 'a'], { bg: false, tone: 'any' });
allover('gingham', 'Gingham', 'square', 'Medium', 'Dark, medium and light squares look like a woven check.', [19, 29], (x, y) => ['■', x % 2 && y % 2 ? 'l' : x % 2 || y % 2 ? 'a' : 'd'], { bg: false, tone: 'dl', sort: 'Sort the squares into dark, medium and light. Dark goes where two colored rows cross, light goes in the gaps, medium goes in between.' });
allover('gingham2', 'Picnic Blanket', 'square', 'Medium', 'A large check, two squares wide.', [20, 32], (x, y) => { const a = x >> 1 & 1, b = y >> 1 & 1; return ['■', a && b ? 'l' : a || b ? 'a' : 'd']; }, { bg: false, tone: 'dl', sort: 'Sort the squares into dark, medium and light. Work in groups of four squares.' });
allover('lattice', 'Garden Lattice', 'square', 'Easy', 'Diagonal lines of squares cross on a plain background.', [25, 33], (x, y) => [(x + y) % 8 === 0 || (x - y + 80) % 8 === 0 ? '■' : '·', 'a']);
allover('argyle', 'Argyle', 'square', 'Medium', 'Checkered diamonds with thin crossing lines.', [25, 25], (x, y) => { const u = Math.abs((x + 6) % 12 - 6), v = Math.abs((y + 6) % 12 - 6), d = u + v; return u === 6 - v ? ['·'] : d < 6 ? ['■', 'd'] : ['■', 'l']; }, { tone: 'dl' });
allover('zigsq', 'Zigzag Squares', 'square', 'Easy', 'Squares step up and down in long zigzags.', [21, 32], (x, y) => [(y + Math.abs(x % 8 - 4)) % 4 < 2 ? '■' : '·', 'a']);
allover('islands', 'Little Islands', 'square', 'Easy', 'Groups of four squares float on the background.', [20, 32], (x, y) => [x % 4 && y % 4 && x % 4 < 3 && y % 4 < 3 ? '■' : '·', 'a']);
allover('tiles', 'Bathroom Tiles', 'square', 'Easy', 'Dots of color between rows of plain squares.', [21, 31], (x, y) => [x % 2 && y % 2 ? '■' : '·', 'a']);
allover('hash', 'Woven Ribbons', 'square', 'Easy', 'Ribbons of squares go over and under each other.', [20, 32], (x, y) => { const a = x % 4 < 2, b = y % 4 < 2; return a && b ? ['■', (x >> 2) + (y >> 2) & 1 ? 'd' : 'l'] : a ? ['■', 'l'] : b ? ['■', 'd'] : ['·']; }, { tone: 'dl' });
allover('stairs', 'Stairway', 'square', 'Easy', 'Three-square steps climb across the quilt.', [21, 33], (x, y) => [(x + y) % 6 < 3 ? '■' : '·', 'a']);

// Pictures
block('house', 'Houses', 'pic', 'Hard', 'A street of small houses with doors and windows.', '·◢■◣·|◢■■■◣|■■■■■|■■■■■|■■■■■', 'BBBBB|BBBBB|AAAAA|ACAKA|AAAKA');
block('maple', 'Maple Leaves', 'pic', 'Medium', 'Falling leaves with dark stems.', '◢◢·|■■◤|■■◤', 'AAA|AAA|KAA', { theme: 'red' });
block('pheart', 'Patchwork Hearts', 'pic', 'Medium', 'Hearts pieced from small squares.', '◢◣◢◣|■■■■|◥■■◤|·◥◤·', 'aaaa|aaaa|aaaa|aaaa', { theme: 'red' });
block('oneheart', 'Sweethearts', 'pic', 'Medium', 'Every heart is cut from one fabric.', '◢◣◢◣|■■■■|◥■■◤|·◥◤·', null, { theme: 'red' });
block('tulip', 'Tulips', 'pic', 'Hard', 'Tulips with two leaves.', '·◣■◢·|·■■■·|·◥■◤·|··■··|◣·■·◢|◥■■■◤', 'AABAA|AABAA|AABAA|GGGGG|GGGGG|GGGGG', { theme: 'green' });
block('fish', 'Fish', 'pic', 'Medium', 'A school of fish, all swimming left.', '◢■◣◢|◥■◤◥', 'AABB|AABB');
block('boat', 'Sailboats', 'pic', 'Medium', 'Two sails and a sturdy hull.', '·◢◣·|◢■■◣|····|◥■■◤', 'AABB|AABB|....|KKKK');
block('butterfly', 'Butterflies', 'pic', 'Hard', 'Four wings and a dark body.', '■◣·◢■|◥■■■◤|◢■■■◣|■◤·◥■', 'AAKAA|AAKAA|BBKBB|BBKBB');
block('bow', 'Bows', 'pic', 'Medium', 'Ribbons tied in a neat bow.', '■◣·◢■|■■■■■|■◤·◥■', 'AAKAA|AAKAA|AAKAA');
block('candy', 'Wrapped Candy', 'pic', 'Medium', 'Sweets in twisted paper.', '◣◢■◣◢|◤◥■◤◥', 'BAAAB|BAAAB');
block('mushroom', 'Mushrooms', 'pic', 'Medium', 'Colorful caps on pale stems.', '◢■■◣|■■■■|·■■·|·■■·', 'AAAA|ACAA|.LL.|.LL.', { theme: 'red' });
block('crown', 'Crowns', 'pic', 'Medium', 'Three points and a jeweled band.', '◣◢◣◢|■■■■|■■■■', 'AAAA|AAAA|BCBC');
block('pumpkin', 'Pumpkins', 'pic', 'Hard', 'Round pumpkins with striped sides.', '··■··|◢■■■◣|■■■■■|■■■■■|◥■■■◤', '..G..|ABABA|ABABA|ABABA|ABABA');
block('gift', 'Gifts', 'pic', 'Medium', 'Presents with a ribbon and a bow.', '·◥■◤·|■■■■■|■■■■■|■■■■■|■■■■■', '.BBB.|AABAA|AABAA|BBBBB|AABAA', { theme: 'red' });
block('mug', 'Coffee Mugs', 'pic', 'Medium', 'A cup for every fabric.', '■■■■■◣|■■■■·■|■■■■■◤|■■■■··', 'AAAAAA|BBBBAA|AAAAAA|AAAAAA');
block('cat', 'Cats', 'pic', 'Hard', 'Cat faces with bright eyes.', '◣···◢|■■■■■|■■■■■|◥■■■◤', 'A...A|ACACA|AAKAA|AAAAA');
block('cactus', 'Cactus Garden', 'pic', 'Medium', 'Cacti in little pots.', '··■··|■·■··|■■■·■|··■■■|··■··|·■■■·', 'GGGGG|GGGGG|GGGGG|GGGGG|GGGGG|BBBBB', { theme: 'green' });
block('berry', 'Strawberries', 'pic', 'Medium', 'Berries with a leafy top.', '·◥■◤·|◢■■■◣|■■■■■|◥■■■◤|·◥■◤·', 'GGGGG|aaaaa|aaaaa|aaaaa|aaaaa', { theme: 'red' });
block('icecream', 'Ice Cream', 'pic', 'Medium', 'A scoop in a cone.', '◢■■◣|■■■■|◥■■◤|·◥◤·', 'AAAA|AAAA|BBBB|BBBB');
block('rocket', 'Rockets', 'pic', 'Hard', 'Ready for takeoff.', '·◢◣·|·■■·|·■■·|◢■■◣|·◥◤·', 'BBBB|AAAA|ACCA|BAAB|CCCC');
block('umbrella', 'Umbrellas', 'pic', 'Hard', 'Striped umbrellas for rainy days.', '·◢■◣·|◢■■■◣|■■■■■|··■··|··■··|·■■··', 'AABAA|ABBBA|ABABA|..K..|..K..|.KK..');
block('pine', 'Pine Trees', 'pic', 'Medium', 'Two-tier pines on a short trunk.', '·◢◣·|◢■■◣|·◢◣·|◢■■◣|·■■·', 'aaaa|aaaa|aaaa|aaaa|.KK.', { theme: 'green' });
block('snowflake', 'Snowflakes', 'pic', 'Hard', 'Six-inch arms and icy corners.', cross4('■··|·■◣|·◥■', '■■■', '■'), cross4('A..|.AB|.BA', 'AAA', 'B'));
block('flower', 'Daisies', 'pic', 'Medium', 'Eight petals around a center.', '◢■·■◣|■■·■■|··■··|■■·■■|◥■·■◤', 'AA.AA|AA.AA|..B..|AA.AA|AA.AA');
block('bird', 'Birds', 'pic', 'Hard', 'Small birds with raised wings.', '◣·◢◣·|■◣■■◣|◥■■■·|·◥■◤·', 'A.BBB|AABBC|AAAA.|AAAA.');
block('stocking', 'Christmas Stockings', 'pic', 'Medium', 'Stockings with a cuff, ready for the mantel.', '·■■■|·■■■|·■■■|◢■■■|◥■■◤', 'BBBB|AAAA|AAAA|AAAA|AAAA', { theme: 'red' });
block('ornament', 'Christmas Ornaments', 'pic', 'Hard', 'Striped baubles with a dark cap.', '··■··|·◢■◣·|◢■■■◣|■■■■■|◥■■■◤|·◥■◤·', 'KKKKK|AAAAA|AAAAA|BCBCB|AAAAA|AAAAA', { theme: 'red' });
block('candle', 'Candles', 'pic', 'Medium', 'A warm flame on every candle.', '·◢◣·|·◥◤·|·■■·|·■■·|·■■·|■■■■', 'BBBB|BBBB|AAAA|AAAA|AAAA|KKKK');
block('snowman', 'Snowmen', 'pic', 'Hard', 'Snowmen with top hats and scarves.', '··■■··|·■■■■·|·◢■■◣·|·◥■■◤·|·■■■■·|◢■■■■◣|■■■■■■|◥■■■■◤', 'KKKKKK|KKKKKK|LLLLLL|LLLLLL|AAAAAA|LLLLLL|LLLLLL|LLLLLL');
block('bell', 'Bells', 'pic', 'Medium', 'Bells with a dark clapper.', '··■··|·◢■◣·|·■■■·|◢■■■◣|··■··', 'BBBBB|AAAAA|BBBBB|AAAAA|KKKKK');
block('wreath', 'Wreaths', 'pic', 'Medium', 'Scrappy wreaths with a bow.', '·◢■■◣·|◢■■■■◣|■■··■■|■■··■■|◥■■■■◤|·◥■■◤·', 'aaaaaa|aaaaaa|aaaaaa|aaaaaa|aaBBaa|aaBBaa');
block('apple', 'Apples', 'pic', 'Medium', 'An apple from every fabric.', '··■··|◢■·■◣|■■■■■|■■■■■|◥■■■◤', 'GGGGG|AAAAA|ALAAA|AAAAA|AAAAA', { theme: 'red' });
block('whale', 'Whales', 'pic', 'Medium', 'Whales with their tails up.', '◣◢····|·■◢■■◣|·■■■■■|·◥■■■◤', 'AAAAAA|AAAAAA|AAAACA|ABBBBB');
block('dog', 'Dachshunds', 'pic', 'Medium', 'Long dogs with short legs.', '◢■····■|■■■■■■■|··■■■■·|··■··■·', 'AAAAAAA|KABBBBA|AAAAAAA|AAAAAAA');

// One big motif that fills the whole quilt, drawn with 45 degree lines
// inside(x, y, k) works in cells from the center; k turns a share of half the width into whole cells, so edges meet the seams
const shapeCell = (inside, role) => (x, y, nx, ny) => {
  const s = Math.min(nx, ny * .8) / 2, k = v => Math.round(v * s), at = (a, b) => inside(x + a - nx / 2, y + b - ny / 2, k);
  const t = at(.5, .2), b = at(.5, .8), l = at(.2, .5), r = at(.8, .5), sum = t + b + l + r;
  const c = sum > 2 ? '■' : sum < 2 ? '·' : t && l ? '◤' : t && r ? '◥' : b && r ? '◢' : b && l ? '◣' : '■';
  return [c, role ? role(x + .5 - nx / 2, y + .5 - ny / 2, k) : 'a'];
};
function big(id, name, note, inside, o = {}) {
  const cell = shapeCell(inside, o.role);
  allover(id, name, 'big', 'Medium', note, [13, 16], cell, { motif: true, unit: 2, min: [6, 6], theme: o.theme });
}
const ab = Math.abs, ring = (d, k, ...e) => e.some(([a, b]) => d > k(a) && d < k(b));
big('bigdiamond', 'One Big Diamond', 'A single diamond fills the quilt.', (x, y, k) => ab(x) + ab(y) < k(.95));
big('bigheart', 'One Big Heart', 'A single heart from hundreds of little squares.', (x, y, k) => { const h = k(.46), u = ab(ab(x) - h); return y < 0 ? u < h && y > -k(.45) && u - y < h + k(.2) : ab(x) + y < 2 * h; }, { theme: 'red' });
big('bigstar', 'One Big Star', 'An eight-pointed star across the whole quilt.', (x, y, k) => { const a = ab(x), b = ab(y), h = k(.47); return a < h && b < h || a >= h && a < 2 * h && b < h && b > a - h || b >= h && b < 2 * h && a < h && a > b - h; });
big('bigtree', 'One Big Tree', 'A tall tree in four tiers.', (x, y, k) => ab(x) < k(.15) && y >= k(.8) && y < k(1.08) || [[-1.1, -.6], [-.9, -.2], [-.6, .25], [-.2, .8]].some(([t, b]) => y >= k(t) && y < k(b) && ab(x) < y - k(t)), { theme: 'green' });
big('bigplus', 'One Big Plus', 'A bold plus in the middle of the quilt.', (x, y, k) => ab(x) < k(.32) && ab(y) < k(.95) || ab(y) < k(.32) && ab(x) < k(.95));
big('bigx', 'Crossing Paths', 'Two wide paths cross from corner to corner.', (x, y, k) => ab(ab(x) - ab(y)) < k(.24) && ab(x) < k(.95) && ab(y) < k(.95));
big('bigrings', 'Diamond Medallion', 'Diamond rings around a solid center.', (x, y, k) => ring(ab(x) + ab(y), k, [-1, .38], [.62, .95], [1.2, 1.55]));
big('bigarrow', 'One Big Arrow', 'An arrow that points up.', (x, y, k) => y < 0 ? ab(x) < y + k(.95) : ab(x) < k(.35) && y < k(.95));
big('bigpeaks', 'Three Peaks', 'A dark mountain between two others.', (x, y, k) => y < k(.8) && (ab(x) < y + k(.75) || ab(x + k(.62)) < y + k(.25) || ab(x - k(.62)) < y + k(.25)), { role: (x, y, k) => ab(x + k(.62)) < y + k(.25) ? 'l' : ab(x - k(.62)) < y + k(.25) ? 'a' : 'd' });
big('bigsquares', 'Square Rings', 'Thick square rings around the center.', (x, y, k) => ring(Math.max(ab(x), ab(y)), k, [-1, .24], [.46, .7], [.92, 1.16]));
