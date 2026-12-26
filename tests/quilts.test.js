// Checks every pattern and block arrangement: geometry, cutting plan and instructions. Run: node --test tests/
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const box = vm.createContext({ console });
for (const f of ['engine.js', 'sew.js', 'families.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../jelly-roll-quilts', f), 'utf8'), box, { filename: f });
const { DESIGNS, SEW, build, chosen, sewSteps, stripPlan, stripsOf, bgCuts, groups, long, inch, setStock, fit, SLICES, stock } =
  vm.runInContext('({ DESIGNS, SEW, build, chosen, sewSteps, stripPlan, stripsOf, bgCuts, groups, long, inch, setStock, fit, SLICES, stock: () => ({ ...STOCK, WOF, ROLL }) })', box);

const SIZES = [null, [14, 48], [18, 14], [24, 30], [36, 48], [54, 70], [68, 88], [90, 96], [13, 71], [120, 120], [48, 14]];
const fabrics = n => Array.from({ length: n }, (_, i) => ({ L: (i * 37) % 100, a: i, b: 40 - i, C: (i * 13) % 60, hue: i * 9, big: 3 }));
const VARIANTS = DESIGNS.flatMap(d => (d.sets || [null]).map(set => ({ d, set })));
const RIBBON = ['race', 'spiral'];   // strips sewn end to end first, so a piece in the picture is not a separate cut
function each(count, sizes, check) {
  const F = fabrics(count), bad = [];
  for (const { d, set } of VARIANTS) {
    if (set) chosen[d.id] = set;
    for (const size of sizes) {
      const q = build(d.id, F, 2, '#ffffff', size); if (!q) continue;
      try { check(d, q, size, F); } catch (e) { bad.push(`${d.id}${set ? '/' + set : ''} ${size || 'own size'}: ${e.message.split('\n')[0]}`); }
    }
  }
  assert.equal(bad.length, 0, `${bad.length} problems\n${bad.slice(0, 40).join('\n')}`);
}
const ok = (v, text) => { if (!v) throw Error(text); };

const FEW = [null, [14, 48], [54, 70], [120, 120]];
for (const [kind, count, sizes] of [['jelly', 40, SIZES], ['jelly', 27, FEW], ['jelly', 20, FEW], ['jelly', 8, FEW], ['charm', 30, [null, [14, 48], [36, 48]]], ['cake', 30, [null, [14, 48], [54, 70]]], ['fat', 18, [null, [14, 48], [54, 70]]]]) {
  test(`pieces and cutting plan, ${kind}, ${count} fabrics`, () => {
    setStock(kind, count); let built = 0; const { WOF, row, rows, ROLL } = stock();
    each(count, sizes, (d, q, size, F) => {
      built++; let area = 0;
      for (const p of q.P) {
        ok(Number.isInteger(p.f) && p.f >= -1 && p.f < count, 'piece without a fabric');
        ok(p.x > -.01 && p.y > -.01 && p.x + p.w < q.W + .01 && p.y + p.h < q.H + .01, 'piece outside the quilt');
        if (!p.p && !p.plain) area += p.w * p.h;
      }
      if (!q.P.some(p => p.p)) ok(Math.abs(area - q.W * q.H) < 1, `pieces cover ${area} of ${q.W * q.H}`);
      if (size) ok(q.W <= size[0] && q.H <= size[1], 'larger than asked');

      const plan = stripPlan(q), have = {}, prints = q.P.filter(p => p.f >= 0);
      stripsOf(F, q.rolls).forEach(f => { have[f] = (have[f] || 0) + 1; });
      ok(plan.used === plan.strips.length && plan.min <= plan.used, `minimum ${plan.min}, used ${plan.used}`);
      plan.by.forEach((n, f) => { ok(n === plan.strips.filter(s => s.f === f).length, 'count by fabric differs'); ok(n <= have[f], `fabric ${f}: ${n} pieces of ${have[f]}`); });
      const need = {}; prints.forEach(p => { need[p.f] = (need[p.f] || 0) + (RIBBON.includes(d.id) ? (p.v ? p.h : p.w) : long(p)); });
      for (const f in need) ok(need[f] <= (plan.by.get(+f) || 0) * WOF + .01, `fabric ${f} needs ${need[f]} in from ${plan.by.get(+f) || 0} pieces`);
      if (!q.sets) {
        const all = plan.strips.flatMap(s => s.rows);
        plan.strips.forEach(s => ok(s.rows.length <= rows, 'too many rows')); all.forEach(s => ok(s.cuts.reduce((a, b) => a + b, 0) <= row + .01, 'strip too short'));
        ok(all.reduce((n, s) => n + s.cuts.length, 0) === prints.length, 'plan misses pieces');
      }
      sewSteps(d.id, q, !!size).steps.concat(JSON.stringify(bgCuts(q))).forEach(s => ok(!/undefined|NaN|null|\[object/.test(s), `text: ${s}`));
    });
    setStock('jelly');
    assert.ok(built >= { jelly: 153, charm: 60, cake: 100, fat: 120 }[kind], `only ${built} quilts were built`);
    console.log(`${kind}: ${built} quilts`);
  });
}

test('own size takes one roll, also after shuffling', () => each(40, [null], (d, q, size, F) => { for (let seed = 1; seed < 9; seed++) ok(build(d.id, F, seed, '#ffffff', null).rolls === 1, `2 rolls with mix ${seed}`); }));

test('Sawtooth Stars baby quilt from the audit', () => {
  const q = build('stars', fabrics(40), 1, '#ffffff', [36, 48]), prints = q.P.filter(p => p.f >= 0), by = {}, plan = stripPlan(q);
  prints.forEach(p => { by[p.f] = (by[p.f] || 0) + 1; });
  const strips = Object.values(by).reduce((s, n) => s + Math.ceil(n / 16), 0);   // 16 squares from a strip
  assert.equal(prints.length, 144); assert.equal(plan.used, strips); assert.equal(plan.min, 9);
  assert.ok(plan.used > 15, 'one strip per fabric that was started');
});

// What the written steps ask for in every block (n) or once, compared with the drawn pieces
const S = '2.5x2.5', B = (w, h) => `${w}x${h}`;
const PER_BLOCK = {
  log: { [S]: 2, [B(2.5, 4.5)]: 2, [B(2.5, 6.5)]: 2, [B(2.5, 8.5)]: 2, [B(2.5, 10.5)]: 1 },
  court: { [S]: 3, [B(2.5, 6.5)]: 4, [B(2.5, 10.5)]: 2 },
  stars: { [S]: 12 }, friend: { [S]: 5 }, pin: { [S]: 4 }, geese: { [B(2.5, 4.5)]: 1 }, coins: { [B(2.5, 8.5)]: 1 },
  trees: { [S]: 1, [B(2.5, 4.5)]: 1, [B(2.5, 6.5)]: 1, [B(2.5, 8.5)]: 1, [B(2.5, 10.5)]: 1 },
  pond: { [B(2.5, 8.5)]: 4, [B(2.5, 4.5)]: 20, [S]: 4 },
  hearts: { [B(2.5, 4.5)]: 3, [B(2.5, 8.5)]: 2 }, spools: { [B(2.5, 8.5)]: 2, [B(2.5, 4.5)]: 2 },
};
const BACK_PER_BLOCK = {
  pond: { [S]: 40, [B(2.5, 4.5)]: 4 },
  stars: { [S]: 4, [B(2.5, 4.5)]: 4 }, friend: { [S]: 8 }, pin: { [S]: 4 }, geese: { [S]: 2 }, spools: { [S]: 4, [B(2.5, 4.5)]: 2 },
  trees: { [S]: 10, [B(1.5, 2.5)]: 2, [B(2.5, 3.5)]: 2, [B(2.5, 4.5)]: 2 }, hearts: { [B(1.5, 1.5)]: 4, [S]: 6 },
};
test('written steps ask for the pieces that are drawn', () => each(40, [[54, 70], [36, 48]], (d, q) => {
  const n = q.n[0] * q.n[1], count = list => Object.fromEntries(list.map(([w, h, c]) => [B(w, h), c]));
  const prints = count(groups(q.P.filter(p => p.f >= 0))), back = count(bgCuts({ ...q, border: null, P: q.P.slice(0, q.P.length - (q.border?.cuts.reduce((s, c) => s + c[2], 0) || 0)) }));
  if (PER_BLOCK[d.id]) assert.deepEqual(prints, Object.fromEntries(Object.entries(PER_BLOCK[d.id]).map(([k, c]) => [k, c * n])));
  for (const k in BACK_PER_BLOCK[d.id] || {}) ok(back[k] === BACK_PER_BLOCK[d.id][k] * n, `background ${k}: ${back[k]}, steps ask for ${BACK_PER_BLOCK[d.id][k] * n}`);
  // block patterns: "take fabric A: 3 squares ..." times the number of blocks
  const steps = sewSteps(d.id, q, true).steps, take = steps[0].match(/^For each block, take (.*)\.$/), made = +steps.find(s => /Make \d+ blocks?\.$/.test(s))?.match(/Make (\d+) blocks?\.$/)[1];
  if (take && made && !steps.some(s => s.includes('second kind'))) {
    const got = {}, num = s => s.replace('½', '.5');
    take[1].split('; ').filter(s => !s.startsWith('background')).join(', ').replace(/(\d+) (square|piece)s? ([\d½]+)(?: × ([\d½]+))? in/g, (_, c, kind, w, h) => { const k = B(num(w), num(h || w)); got[k] = (got[k] || 0) + c * made; });
    assert.deepEqual(got, prints);
  }
}));

test('strip sets are cut the way the diagram shows', () => {
  for (const [id, [width, n]] of Object.entries(SLICES)) assert.ok(width * n <= 41, `${id}: ${width * n} in`);
  each(40, [null], (d, q) => ok(!q.sets || RIBBON.includes(d.id) || SLICES[d.id], 'no slices for the diagram'));
});

test('blocks on point cover the whole quilt and stay inside it', () => {
  const size = pts => Math.abs(pts.reduce((s, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return s + x * b - a * y; }, 0)) / 2;
  each(40, SIZES, (d, q) => {
    if (!q.P.some(p => p.cut)) return;
    const area = q.P.reduce((s, p) => s + size(p.p), 0);
    ok(Math.abs(area - q.W * q.H) < 1, `pieces cover ${area} of ${q.W * q.H}`);
    const { whole, edge, show } = q.echo, count = Object.fromEntries(groups(q.P.filter(p => p.f >= 0)).map(([w, h, n]) => [`${w}x${h}`, n]));
    for (const k of ['2.5x2.5', '2.5x3.25', '2.5x5.25', '2.5x6', '2.5x8']) ok((count[k] || 0) >= whole && (count[k] || 0) <= whole + edge, `${k}: ${count[k]} pieces for ${whole} whole and ${edge} edge blocks`);
    ok(Object.keys(count).length === 5 && show.length, 'a cut that the steps do not name');
  });
});
