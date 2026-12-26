// Drawings for the sewing pattern: cutting diagrams, the numbered map of the quilt and small pictures for the steps

const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const box = (x, y, w, h, c = 'a', more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${c}" ${more}/>`;
const line = (x1, y1, x2, y2, c = 'cut') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`;
const poly = (points, c) => `<polygon points="${points}" class="${c}"/>`;
const arrow = (x, y, dx, dy) => { const l = Math.hypot(dx, dy), a = dx / l, b = dy / l, X = x + dx, Y = y + dy; return line(x, y, X, Y, 'go') + poly(`${X + a * 5},${Y + b * 5} ${X - b * 4},${Y + a * 4} ${X + b * 4},${Y - a * 4}`, 'tip'); };

// One piece of fabric with its cuts: every 2½ in row, the length of each cut and what is left
function cutDiagram(s) {
  const k = 400 / (STOCK.row + 1), h = Math.max(20, 2.5 * k), W = (STOCK.row + 1) * k; let body = '';
  const small = k > 30;   // short rows of a charm square or layer cake
  s.rows.forEach((row, i) => {
    let x = 0; const y = i * h;
    row.cuts.forEach(len => { body += box(x, y, len * k, h, 'piece') + `<text x="${x + len * k / 2}" y="${y + h / 2 + 4}" ${small ? 'style="font-size:26px" dy="5"' : ''}>${inch(len)}</text>`; x += len * k; });
    if (W - x > 1) body += box(x, y, W - x, h, 'left');
  });
  return svg(W, s.rows.length * h, body, `Cuts in inches: ${s.rows.map(r => r.cuts.map(inch).join(', ')).join('; ')}`);
}

// A strip set seen from the front with the cuts across it
function setDiagram(strips, [width, n]) {
  const k = 400 / 42, h = Math.min(18, 160 / strips); let body = '';
  for (let i = 0; i < strips; i++) body += box(0, i * h, 400, h, i % 2 ? 'a' : 'b');
  for (let i = 1; i <= n; i++) body += line(i * width * k, 0, i * width * k, strips * h);
  for (let i = 0; i < n; i++) if (width > 2.5 || i % 2 === 0) body += `<text x="${(i + .5) * width * k}" y="${strips * h / 2 + 4}" class="over">${inch(width)}</text>`;
  return svg(400, strips * h, body, `A set of ${strips} strips, cut across every ${inch(width)} in, up to ${n} times`);
}

// The whole quilt, paler than the picture, with the fabric number on every piece and row and column numbers along the edges
function drawMap(cv, q, D, F, bgHex, cssW, scale, numbers, dpr) {
  const m = 2.4, t = document.createElement('canvas'), k = cssW * dpr / (q.W + m + 1);
  drawQuilt(t, q, F, bgHex, (q.W + 1) * k, scale, 1);
  cv.width = Math.round((q.W + m + 1) * k); cv.height = Math.round((q.H + m + 1) * k);
  const c = cv.getContext('2d'), X = m * k, Y = m * k, write = (s, x, y, size) => { c.font = `600 ${size}px "Golos Text",sans-serif`; c.fillText(s, x, y + size * .35); };
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(t, X, Y); c.fillStyle = 'rgba(255,255,255,.62)'; c.fillRect(X, Y, t.width, t.height);
  c.textAlign = 'center'; c.fillStyle = '#111'; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = Math.max(.7, k * .04);
  for (const p of q.P) {
    const x = X + (p.x + .5) * k, y = Y + (p.y + .5) * k, w = p.w * k, h = p.h * k;
    if (!p.plain && (p.f >= 0 || p.w * p.h > 1)) { c.beginPath(); if (p.p) { p.p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](X + (a + .5) * k, Y + (b + .5) * k)); c.closePath(); } else c.rect(x, y, w, h); c.stroke(); }
    if (p.f < 0 || p.cut && w * h < 2 * k * k) continue;
    let cx = x + w / 2, cy = y + h / 2; if (p.p) { cx = X + (p.p.reduce((s, a) => s + a[0], 0) / p.p.length + .5) * k; cy = Y + (p.p.reduce((s, a) => s + a[1], 0) / p.p.length + .5) * k; }
    write(numbers[p.f], cx, cy, Math.min(k * (p.p && p.w < 3 ? .72 : 1.05), 15 * dpr));
  }
  const cells = !D.unit || (D.unit[0] < 5 && D.unit[1] < 5), unit = D.unit ? cells ? [2, 2] : D.unit : [q.W, q.H], base = D.base || [0, 0]; c.fillStyle = '#444';
  for (const i of D.onpoint ? [] : D.id === 'race' ? [1] : D.unit ? [0, 1] : []) for (let n = 0; n < Math.round((q.inner[i] - base[i]) / unit[i]); n++) {
    const at = (q.off[i] + base[i] / 2 + (n + .5) * unit[i] + .5) * k, size = Math.min(k * 1.1, 14 * dpr);
    i ? write(n + 1, X / 2, Y + at, size) : write(n + 1, X + at, Y / 2, size);
  }
}

// Small pictures for sewing steps, chosen by what the step says
const FIGURES = {
  strips: () => box(4, 8, 70, 50) + [18, 33, 48].map(y => line(4, y, 74, y)).join('') + arrow(84, 33, 18, 0) + [6, 21, 36, 51].map(y => box(116, y, 70, 10)).join(''),
  triangle: () => box(4, 12, 44, 44) + line(4, 56, 48, 12, 'sew') + arrow(54, 34, 12, 0) + poly('76,56 76,12 120,12', 'a') + line(76, 56, 120, 12, 'sew') + line(80, 62, 126, 16) + arrow(128, 34, 8, 0) + poly('146,56 146,12 190,12', 'a') + poly('146,56 190,56 190,12', 'b'),
  corner: () => box(4, 18, 80, 32) + box(52, 18, 32, 32, 'b') + line(52, 50, 84, 18, 'sew') + arrow(90, 34, 10, 0) + box(112, 18, 80, 32) + poly('160,50 192,50 192,18', 'b'),
  set: () => [0, 1, 2, 3].map(i => box(10, 6 + i * 14, 176, 14, i % 2 ? 'a' : 'b')).join('') + [54, 98, 142].map(x => line(x, 0, x, 68)).join(''),
  tube: () => '<path class="a" d="M20 12h140v44H20z"/><ellipse class="b" cx="160" cy="34" rx="12" ry="22"/><path class="none" d="M20 12a12 22 0 0 0 0 44"/>' + [44, 68, 92, 116].map(x => line(x, 6, x, 62)).join(''),
  ribbon: () => box(4, 24, 60, 20) + box(64, 24, 60, 20, 'b') + box(124, 24, 66, 20) + line(64, 18, 64, 50, 'sew') + line(124, 18, 124, 50, 'sew'),
  row: () => [0, 1, 2, 3, 4].map(i => box(6 + i * 38, 20, 34, 28, i % 2 ? 'b' : 'a')).join('') + [0, 1, 2, 3].map(i => arrow(36 + i * 38, 58, 10, 0)).join(''),
  rows: () => [0, 1].map(y => [0, 1, 2, 3].map(i => box(30 + i * 34, y * 38 + 2, 34, 26, (i + y) % 2 ? 'b' : 'a')).join('')).join('') + arrow(16, 6, 0, 18) + arrow(182, 62, 0, -18),
  sashes: () => box(26, 2, 140, 64, 'plain') + [0, 1].map(y => [0, 1, 2].map(x => box(34 + x * 44, 8 + y * 29, 36, 23)).join('')).join('') + arrow(8, 20, 14, 0) + arrow(8, 50, 14, 0),
  border: () => box(50, 12, 90, 44) + box(34, 12, 12, 44, 'plain') + box(144, 12, 12, 44, 'plain') + arrow(14, 34, 12, 0) + arrow(178, 34, -12, 0),
  rings: () => box(84, 24, 20, 20, 'b') + box(84, 8, 20, 14) + box(68, 8, 14, 36) + box(68, 46, 36, 14) + box(106, 8, 14, 52) + '<text x="94" y="19">1</text><text x="75" y="30">2</text><text x="86" y="57">3</text><text x="113" y="38">4</text>',
  around: () => box(84, 24, 20, 20, 'b') + box(62, 24, 20, 20) + box(106, 24, 20, 20) + box(62, 6, 64, 16) + box(62, 46, 64, 16) + '<text x="72" y="38">1</text><text x="116" y="38">1</text><text x="94" y="18">2</text><text x="94" y="58">2</text>',
  stack: () => [0, 1, 2, 3].map(i => box(60, 4 + i * 16, 70, 14, i % 2 ? 'b' : 'a')).join('') + arrow(146, 10, 0, 40),
};
const WHICH = [[/^Border/, 'border', 'border strips go on the sides first'], [/into 2½ in wide strips/, 'strips', 'one piece of fabric cut into strips'], [/between them and at both ends/, 'sashes', 'background strips between and around the blocks'],
  [/on the end of the strip|on both top corners|on both bottom corners/, 'corner', 'a square sewn across a corner and pressed open'], [/corner to corner/, 'triangle', 'two squares sewn corner to corner, trimmed and pressed open'],
  [/tube/, 'tube', 'a tube of strips with cuts across it'], [/end to end into one long ribbon/, 'ribbon', 'strips sewn end to end'], [/strip sets? of|^Make \d+ sets? of|^Each set should/, 'set', 'a strip set with cuts across it'],
  [/top of a center square|ribbon to the top of the center/, 'rings', 'logs added around the center in the order 1 to 4'], [/left and right of (a dark|the) center|sides first, then top and bottom\.$/, 'around', 'sides first, then top and bottom'],
  [/geese into a column|each stack along/, 'stack', 'pieces sewn into a column'], [/into rows|each row side by side|end to end into \d+ rows/, 'row', 'pieces of a row sewn side by side, seams pressed one way'], [/^Join the rows|rows together|rows to a wall/, 'rows', 'rows joined along their long sides']];
function figure(step, used) {   // each picture is shown once
  const f = WHICH.find(([re]) => re.test(step)); if (!f || used.has(f[1])) return '';
  used.add(f[1]); return svg(196, 70, FIGURES[f[1]](), f[2]);
}
