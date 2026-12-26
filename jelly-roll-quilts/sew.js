// Sewing instructions for the selected quilt. Counts come from the same pieces that are drawn.
// block: the part of the quilt shown as a diagram [x, y, w, h, caption], or a function of the quilt that returns it; steps(v): how to sew it, where v holds
// nx, ny: blocks across and down; n: blocks in all; W, H: size without the outer border; sets: number of strip sets
const pl = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
const FLIP = 'Lay a 2½ in square on the end of the strip, right sides together, and sew corner to corner across the square. Trim ¼ in outside the seam and press the corner open.';
const HST = 'Lay a print square on a background square, right sides together, and sew corner to corner. Trim ¼ in outside the seam and press open. You get one 2½ in half-square triangle from each pair.';
const grid = (v, what) => v.n === 1 ? `This size takes a single ${what}.` : `Lay out ${pl(v.nx, what)} across and ${v.ny} down.`;
const sashing = (v, what, len) => `Set the ${what}s ${v.nx} across and ${v.ny} down. Sew 2½ × ${len} in background strips between them and at both ends of each row, then the long background strips between the rows and on the top and bottom.`;
const SEW = {
  log: { block: [0, 0, 10, 10, 'One block, 10½ in before joining'], steps: v => ['Sort the strips. The lightest go to the light side, the darker ones to the dark side. Keep the brightest for the block centers.', 'Sew a light 2½ in square to the top of a center square, then a light 4½ in log to the left side. Press away from the center after every log.', 'Add a dark 4½ in log to the bottom and a dark 6½ in log to the right. That is the first round.', `Go around once more in the same order: light 6½ in on top, light 8½ in on the left, dark 8½ in at the bottom, dark 10½ in on the right. Make ${pl(v.n, 'block')}.`, `${grid(v, 'block')} Turn the blocks so that light corners meet light corners and dark corners meet dark ones. Sew the rows, then join them.`] },
  coins: { block: [3, 3, 8, 16, 'The top of one stack, 8½ in wide'], steps: v => [`Mix the short pieces and lay out ${pl(v.nx, 'stack')} of ${v.ny}. Keep equal fabrics apart.`, `Sew each stack along the long sides. Press all seams in one direction. Each stack should measure 8½ × ${inch(v.H - 5.5)} in.`, 'Sew a 3½ × 8½ in background piece to the top and bottom of every stack.', `Cut or join background strips to make ${v.nx + 1} long pieces, 3½ × ${inch(v.H + .5)} in. Measure your stacks first and cut the long pieces to match.`, 'Sew the quilt together: long strip, stack, long strip, and so on, with a long strip on both outer sides.'] },
  stars: { block: [2, 2, 8, 8, 'One star, 8½ in before joining'], steps: v => ['For each star, take 8 squares of one fabric for the points and 4 squares of another fabric for the center.', 'Star points: ' + FLIP + ' Do this at both ends of each 2½ × 4½ in background piece, so the print triangles meet in the middle. Make 4 per star.', 'Sew the 4 center squares into a four-patch.', `Lay out the star: background squares in the corners, points on the sides, four-patch in the center. Sew three rows, then join them. Make ${pl(v.n, 'star')}.`, sashing(v, 'star', '8½')] },
  trip: { block: [0, 0, 12, 12, 'One block, 12½ in before joining'], sets: 'Strip sets, dark to light', setCut: v => `Slices 2½ in wide: 6 for each block, up to 12 from each of the ${pl(v.sets, 'tube')}`, steps: v => [`Make ${pl(v.sets, 'strip set')} of 6 strips each, in the order shown. Sew the long sides together and press.`, 'Sew the first strip of each set to the last one, so the set becomes a tube.', 'Lay the tube flat and cut it across into slices 2½ in wide. Each block takes 6 slices, and one tube is enough for 2 blocks.', 'For one block, take 6 slices from the same tube. Open the seam of the first slice between fabrics 1 and 2, of the next slice between 2 and 3, and so on. Each row now starts one fabric later.', `Sew the 6 rows together in that order. Make ${pl(v.n, 'block')}.`, `${grid(v, 'block')} Give every other block a quarter turn so the diagonals form diamonds. Join the blocks.`] },
  rail: { block: [0, 0, 16, 16, 'Four blocks, each 8½ in before joining'], sets: 'Strip sets, dark to light', setCut: v => `${pl(v.n, 'block')} 8½ in wide, up to 4 from each of the ${pl(v.sets, 'strip set')}`, steps: v => [`Make ${pl(v.sets, 'strip set')} of 4 strips each, in the order shown, from dark to light. Press the seams in one direction.`, `Each set should be 8½ in wide. Cut it across every 8½ in. One set gives up to 4 blocks, and you need ${v.n}.`, `${grid(v, 'block')} Turn every other block so its strips stand up. Keep the darkest strip at the top of the lying blocks and at the left of the standing ones.`, 'Sew the blocks into rows, then join the rows.'] },
  race: { block: [0, 0, 26, 8, 'A corner of the finished top'], sets: 'Sewing order of the strips', cuts: v => [`${pl(v.strips, 'whole strip')}. No cutting except the first 18 in`], steps: v => v.custom
    ? [`Sew ${pl(v.strips, 'strip')} end to end into one long ribbon, in the order shown or as they come.`, 'Cut 18 in off the start of the ribbon, so the joins do not line up later.', `Cut the ribbon into ${v.ny} rows, each ${inch(v.W + .5)} in long.`, 'Mix the rows and lay them out so that equal fabrics and joins do not touch.', 'Sew the rows together along the long sides. Press the seams in one direction.']
    : ['Sew all 40 strips end to end into one long ribbon, in the order shown or as they come.', 'Cut 18 in off the start of the ribbon, so the joins do not line up later.', 'Bring the two ends of the ribbon together, right sides facing. Sew down the long side and cut the fold open. You now have 2 rows.', 'Do the same four more times: bring the short ends together, sew the long side, cut the fold. The rows go from 2 to 4, 8, 16 and 32.', 'Press and trim the edges straight. The width depends on your seams, so expect 50 to 52 in.'] },
  ombre: { block: [0, 0, 16, 16, 'The top left corner'], steps: v => ['Sort the fabrics by color: light neutrals first, then darker neutrals, then color by color. Keep the cut squares in labeled stacks.', `Lay out ${v.nx} squares across and ${v.ny} down on a table or design wall. Start in the top left corner and work on the diagonal.`, 'Swap a few squares near each color change to soften it. Take a photo and look at it before you sew.', 'Sew the squares into rows. Press odd rows to the left and even rows to the right.', 'Join the rows. The seams lock together where they meet.'] },
  plus: { block: [0, 0, 14, 14, 'The top left corner'], steps: v => ['Each full plus takes one 2½ × 6½ in bar and two 2½ in squares of the same fabric. The smaller pieces are for the pluses cut off by the edge.', 'Lay out the whole quilt first, following the picture. A plus always spans three rows: a square, the bar, a square.', `Sew the pieces of each row side by side. There are ${v.ny} rows. Do not sew the pluses one by one.`, 'Press odd rows to the left and even rows to the right.', 'Join the rows and match the seams so each plus lines up.'] },
  trees: { block: [2, 2, 10, 10, 'One tree, 10½ in before joining'], steps: v => ['Each tree has four tiers: 4½, 6½, 8½ and 10½ in long. Take four different fabrics.', 'Sloped ends: ' + FLIP + ' Slope both ends of every tier. On the 4½ in piece the two corners meet and make the tree top.', 'Add background to both ends so each row is 10½ in long: 3½ in pieces for the top tier, 2½ in for the second, 1½ in for the third. The bottom tier needs none.', 'Trunk row: sew a 4½ in background piece to each side of a 2½ in trunk square.', `Join the five rows. Make ${pl(v.n, 'tree')}.`, sashing(v, 'tree', '10½')] },
  friend: { block: [2, 2, 6, 6, 'One star, 6½ in before joining'], steps: v => ['Each star takes 5 squares of one print and 8 background squares.', 'Star points: ' + HST + ' Make 4 per star.', 'Lay out the block as in the diagram, with a plain print square in the center and plain background squares in the corners. Turn all four triangles the same way around, so the star spins.', `Sew three rows, then join them. Make ${pl(v.n, 'star')}.`, `Join the stars ${v.nx} across and ${v.ny} down. Add the 2½ in background strips around them: sides first, then top and bottom.`] },
  chain: { block: [0, 0, 20, 10, 'Block A and block B, each 10½ in before joining'], steps: v => [`Block A: lay out 13 print squares and 12 background squares like a checkerboard, 5 by 5, with prints in the corners. Sew the rows and join them. Make ${Math.ceil(v.n / 2)}.`, ...(v.n > 1 ? [`Block B: sew a print square to both ends of each 2½ × 6½ in background piece. Sew these to the top and bottom of a 6½ × 10½ in background piece. Make ${v.n >> 1}.`, `${grid(v, 'block')} Start with block A in the corner and alternate A and B.`, 'Sew the blocks into rows, then join the rows. The squares form diagonal chains.'] : [])] },
  court: { block: [0, 0, 10, 10, 'One block, 10½ in before joining'], steps: v => ['Sort the strips. The darker ones are for the centers and for the top and bottom logs, the lighter ones for the left and right logs.', 'Sew light 2½ in squares to the left and right of a dark center square.', 'Sew dark 6½ in logs to the top and bottom.', 'Sew light 6½ in logs to the left and right.', `Sew dark 10½ in logs to the top and bottom. Press away from the center after every log. Make ${pl(v.n, 'block')}.`, `${grid(v, 'block')} Keep all of them the same way up and join them.`] },
  weave: { block: [0, 0, 12, 12, 'Four blocks, each 6½ in before joining'], sets: 'Strip sets, dark ones first, then light', setCut: v => `${pl(v.n >> 1, 'dark block')} and ${pl(Math.ceil(v.n / 2), 'light block')} 6½ in wide, up to 6 from each strip set`, steps: v => [`Sort the strips. Make ${pl(v.dark, 'strip set')} of 3 dark strips and ${pl(v.sets - v.dark, 'set')} of 3 light strips. Press the seams in one direction.`, `Each set should be 6½ in wide. Cut it across every 6½ in. One set gives up to 6 blocks, and you need ${v.n >> 1} dark and ${Math.ceil(v.n / 2)} light.`, `${grid(v, 'block')} Light blocks lie with the strips across, dark blocks stand with the strips up. Alternate them.`, 'Sew the blocks into rows, then join the rows.'] },
  pin: { block: [2, 2, 4, 4, 'One pinwheel, 4½ in before joining'], steps: v => ['Each pinwheel takes 4 squares of one print and 4 background squares.', 'Blades: ' + HST + ' Make 4 per pinwheel.', `Lay out the four squares as in the diagram so the print triangles turn around the center. Sew two pairs, then join them. Make ${v.n}.`, ...(v.nx > 1 ? ['Sew a 1½ × 4½ in background strip to the right side of every pinwheel, except the last one in each row.'] : []), ...(v.ny > 1 ? ['Sew the other 1½ in strips along the bottom of every pinwheel, except in the last row.'] : []), `Join the pinwheels ${v.nx} across and ${v.ny} down. Add the 2½ in background strips around them: sides first, then top and bottom.`] },
  geese: { block: [2, 2, 4, 8, 'Four geese'], steps: v => ['Each goose takes one 2½ × 4½ in print piece and two 2½ in background squares.', `Wings: ${FLIP} Do this at both ends of the print piece, so the seams meet at the top center. Make ${v.n}.`, `Sew ${v.ny} geese into a column, all pointing up. Make ${pl(v.nx, 'column')}. Each should measure 4½ × ${inch(v.H - 3.5)} in.`, `Cut or join background strips to make ${v.nx + 1} long pieces, 2½ × ${inch(v.H - 3.5)} in. Measure your columns first and cut the pieces to match.`, 'Sew the columns together with a long strip between them and one on each outer side. Add the top and bottom strips.'] },
  hearts: { block: [2, 2, 8, 8, 'One heart, 8½ in before joining'], steps: v => ['Each heart takes three 2½ × 4½ in pieces and two 2½ × 8½ in pieces.', 'Top row: put 1½ in background squares on both top corners of two 4½ in pieces. Sew corner to corner, trim and press. Sew the two pieces side by side.', 'Second row: one plain 8½ in piece.', 'Third row: ' + FLIP + ' Do this on both bottom corners of an 8½ in piece.', 'Point: do the same on both bottom corners of the last 4½ in piece, so it becomes a triangle. Sew a 2½ in background square to each side.', `Join the four rows. Make ${pl(v.n, 'heart')}.`, sashing(v, 'heart', '8½')] },
  waves: { block: [0, 0, 24, 12, 'Six rows from the top left corner'], sets: 'Strip sets, in color order', setCut: v => `${v.ny * v.per} slices 2½ in wide, up to 16 from each of the ${pl(v.sets, 'tube')}`, steps: v => [`Sort the strips by color. Make ${pl(v.sets, 'set')} of 20 strips in the order shown. Sew the long sides in pairs first, then join the pairs, so the set stays straight.`, 'Sew the first strip of each set to the last one to make a tube.', `Cut the tubes across into slices 2½ in wide. You need ${v.ny * v.per}.`, `Take slices from the tubes in turn${v.per > 1 ? `, ${v.per} from the same tube for each row` : ''}. Open one seam in each slice so that the row starts with the fabric shown at its left edge in the picture.${v.nx % 20 ? ` ${v.nx < 20 ? 'Take off the squares that are left over: each row' : 'Join the slices of a row and take off the squares that are left over: each row'} is ${v.nx} squares long.` : v.per > 1 ? ' Join the slices of a row end to end.' : ''}`, `Pin the ${v.ny} rows to a wall in order, then join them along the long sides. Pin at every seam.`] },
  check: { block: [0, 0, 12, 12, 'The top left corner'], steps: v => ['Sort the strips into a light half and a dark half. Cut them into squares.', `Lay out ${v.nx} squares across and ${v.ny} down, light and dark in turn. Every row starts with the opposite tone to the row above.`, 'Sew the squares into rows. Always press toward the dark square.', 'Join the rows. The seams lock together where they meet.'] },
  bricks: { block: [0, 0, 40, 8, 'The first four rows'], steps: v => [`Make ${Math.ceil(v.ny / 2)} rows of ${pl(v.nx, 'brick')}, each brick 8½ in long.`, `Make ${pl(v.ny >> 1, 'row')} with a 4½ in half brick at both ends${v.nx > 1 ? ` and ${pl(v.nx - 1, 'whole brick')} between them` : ''}.`, `Every row should measure ${inch(v.W + .5)} in. Press the seams in one direction.`, 'Join the rows. Alternate the two kinds and keep equal fabrics apart.'] },
  spools: { block: [2, 2, 8, 8, 'One spool, 8½ in before joining'], steps: v => ['Each spool takes two 2½ × 8½ in pieces of a dark fabric and two 2½ × 4½ in pieces of another fabric for the thread.', 'Spool ends: ' + FLIP + ' Do this at both ends of the dark piece. The corners slope toward the thread, on the bottom edge of the top piece and on the top edge of the bottom piece.', 'Thread: sew the two thread pieces together along the long side. Sew a 2½ × 4½ in background piece to the left and right.', `Join top, thread and bottom. Make ${pl(v.n, 'spool')}.`, sashing(v, 'spool', '8½')] },
  spiral: { block: null, sets: 'Order of the strips, from the center outward', cuts: v => [`${pl(v.strips, 'whole strip')}. Trim each log as you sew`], steps: v => [`Sort the strips by color in the order shown. Sew them end to end into one long ribbon. Cut a piece ${v.ny ? `2½ × ${inch(Math.abs(v.ny) + 2.5)} in` : '2½ in square'} off the start for the center.${v.ny ? ` Lay it ${v.ny > 0 ? 'upright' : 'across'}.` : ''}`, 'Sew the ribbon to the top of the center piece. Trim it even with the edge and press away from the center.', 'Turn the block and sew the next piece of ribbon to the right side, then to the bottom, then to the left. That is one round.', `Go on in the same direction for ${pl(v.nx, 'round')} in all. Every round makes the quilt 4 in larger.`, 'Measure through the middle after each round, cut the next pieces to that length and pin them. This keeps the big block flat.'] },
};

const inch = v => { const q = Math.round(v * 4), part = ['', '¼', '½', '¾'][q % 4]; return `${q >= 4 || !part ? q >> 2 : ''}${part}`; };
const sizeOf = p => [Math.min(...p.cut || [p.w, p.h]) + .5, long(p)];
const cutName = ([w, h, n]) => w === h ? `${pl(n, 'square')} ${inch(w)} in` : `${pl(n, 'piece')} ${inch(w)} × ${inch(h)} in`;
function groups(P) {   // [short side, long side, count] sorted from long to short
  const m = new Map();
  P.forEach(p => { const s = sizeOf(p), k = s.join(); m.set(k, [...s, (m.get(k)?.[2] || 0) + 1]); });
  return [...m.values()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
}
function bgCuts(q) {
  const own = q.bg || groups(q.P.slice(0, q.P.length - (q.border?.cuts.reduce((s, c) => s + c[2], 0) || 0)).filter(p => p.f < 0));
  return [...own, ...(q.border?.cuts || [])];
}
// Lays pieces of the given lengths on strips and returns the strips with their cuts.
// Two ways are tried and the one with fewer strips wins.
const pack = lengths => { const a = packFull(lengths), b = packFirst(lengths); return b.length < a.length ? b : a; };
function packFirst(lengths) {    // longest pieces first, each on the first strip with room
  const strips = [];
  [...lengths].sort((a, b) => b - a).forEach(len => {
    let s = strips.find(s => s.left >= len - .001);
    if (!s) strips.push(s = { cuts: [], left: STOCK.row });
    s.cuts.push(len); s.left -= len;
  });
  return strips;
}
function packFull(lengths) {     // each strip starts with the longest piece left and is then filled as full as possible
  const count = new Map(); lengths.forEach(l => count.set(l, (count.get(l) || 0) + 1));
  const sizes = [...count.keys()].sort((a, b) => b - a), strips = [];
  for (let rest = lengths.length; rest;) {
    let best = [], full = -1;
    const fill = (i, left, cuts) => {
      if (STOCK.row - left > full) { full = STOCK.row - left; best = cuts; }
      for (; i < sizes.length && full < STOCK.row - .001; i++) for (let n = Math.min(count.get(sizes[i]), Math.floor((left + .001) / sizes[i])); n > 0; n--) fill(i + 1, left - n * sizes[i], [...cuts, ...Array(n).fill(sizes[i])]);
    };
    const first = sizes.find(l => count.get(l)); count.set(first, count.get(first) - 1);
    fill(0, STOCK.row - first, [first]);
    best.slice(1).forEach(l => count.set(l, count.get(l) - 1));
    strips.push({ cuts: best, left: STOCK.row - full }); rest -= best.length;
  }
  return strips;
}
// The one source for every count on the page. strips: each piece of fabric that gets cut, with its 2½ in rows; by: pieces per fabric,
// min: pieces needed when the prints may be mixed freely. Strip sets and ribbons take whole strips.
function stripPlan(q) {
  let strips, min;
  if (q.sets) { strips = q.sets.flat().map(f => ({ f, rows: [] })); min = strips.length; }
  else {
    const prints = q.P.filter(p => p.f >= 0), lengths = new Map(), n = STOCK.rows;
    prints.forEach(p => lengths.has(p.f) ? lengths.get(p.f).push(long(p)) : lengths.set(p.f, [long(p)]));
    strips = [...lengths].sort((a, b) => a[0] - b[0]).flatMap(([f, l]) => { const rows = pack(l); return Array.from({ length: Math.ceil(rows.length / n) }, (_, i) => ({ f, rows: rows.slice(i * n, i * n + n) })); });
    min = Math.min(strips.length, Math.ceil(pack(prints.map(long)).length / n));
  }
  const by = new Map(); strips.forEach(s => by.set(s.f, (by.get(s.f) || 0) + 1));
  return { strips, by, used: strips.length, min };
}
const quarter = v => Math.ceil(v * 4 - .001) / 4;
function yardage(cuts) {   // whole strips across 42" of fabric; pieces longer than that are joined
  let len = 0;
  for (const [w, h, n] of cuts) len += w * (h <= BOLT ? Math.ceil(n / Math.floor(BOLT / h)) : Math.ceil(n * (h + 1) / BOLT));
  return quarter(len / 36 + .1);
}
function supplies(q) {
  const extra = Math.min(q.W, q.H) < 24 ? 4 : 8, bind = Math.ceil((2 * (q.W + q.H) + 12) / BOLT), a = q.W + extra, b = q.H + extra;
  return { bind, bindYd: quarter(bind * 2.5 / 36), batting: [Math.ceil(a), Math.ceil(b)], back: quarter(Math.min(Math.ceil(a / BOLT) * b, Math.ceil(b / BOLT) * a) / 36) };
}
function sewSteps(id, q, custom) {
  const [nx, ny] = q.n, v = { nx, ny, n: nx * ny, W: q.inner[0], H: q.inner[1], custom, per: q.per, dark: q.dark, sets: q.sets?.length, strips: q.sets?.[0].length, q }, s = SEW[id];
  const steps = s.steps(v), b = q.border, plain = design(id).bg ? 'background' : 'border';
  if (b) steps.push(`Border: ${[b.bx && `sew ${inch(b.bx + .5)} in wide ${plain} strips to the left and right`, b.by && `sew ${inch(b.by + .5)} in wide ${plain} strips to the top and bottom`].filter(Boolean).join(', then ')}. This brings the top to ${inch(q.W)} × ${inch(q.H)} in finished.`);
  if (STOCK.rows > 1) steps.unshift(`Cut every ${STOCK.unit} you use into 2½ in wide strips, ${STOCK.rows} from each. Cut the pieces for the quilt from these strips.`);
  return { steps: steps.map(pressing), cuts: s.cuts?.(v), setCut: s.setCut?.(v) };
}

// Adds where to press when a step sews something and neither it nor the next step says so
function pressing(step, i, all) {
  if (/press|before you sew|^Cut |the fold/i.test(step) || !/\b(sew|join|add)\b/i.test(step) || /^Press|^Every row should/.test(all[i + 1] || '')) return step;
  const where = /^Border/.test(step) ? 'toward the border' : /between them and at both ends|Add the 2½ in background strips/.test(step) ? 'toward the background strips'
    : /in logs? (to|in)|\bring\b|longer pieces|one round/.test(step) ? 'away from the center' : /background/.test(step) ? 'toward the print fabric' : null;
  return `${step} Press ${where || (/rows|join them|join the/i.test(step) ? 'the long seams in one direction' : 'the seams to one side')}.`;
}
// How strip sets are cut: [slice width, slices from one set]
const SLICES = { rail: [8.5, 4], trip: [2.5, 12], weave: [6.5, 6], waves: [2.5, 16], rail2: [4.5, 9], rail3: [6.5, 6], rail5: [10.5, 3], railwheel: [6.5, 6], railin: [8.5, 4] };
