// Jelly roll calculator: fabric for popular patterns in a given size. Used by the calculator page and by tools/pages.js.

const POPULAR = ['race', 'rail', 'trip', 'log', 'stars', 'coins', 'irish1', 'chain', 'friend', 'plus', 'check', 'geese', 'bricks', 'hearts', 'pin'];
const QUILTS = [['Table runner', 14, 48], ['Baby', 36, 48], ['Throw', 54, 70], ['Twin', 68, 88], ['Queen', 90, 96]];
const PRETEND = Array.from({ length: 40 }, (_, i) => ({ L: i * 37 % 100, a: i, b: 40 - i, C: i * 13 % 60, hue: i * 9, big: 3 }));
const yd = v => v ? `${Math.floor(v) || ''}${['', '¼', '½', '¾'][Math.round(v % 1 * 4)]} yd` : 'none';

function amounts(w, h) {
  return POPULAR.map(id => {
    const q = build(id, PRETEND, 1, '#ffffff', [w, h]), name = design(id).name; if (!q) return { id, name };
    const need = supplies(q);
    return { id, name, size: `${inch(q.W)} × ${inch(q.H)} in`, strips: q.plan.used, rolls: q.rolls, back: yd(q.back), bind: need.bind, backing: yd(need.back) };
  });
}
const link = r => `<th scope="row"><a href="./#quilt/${r.id}">${r.name}</a></th>`;
const amountRows = (w, h) => amounts(w, h).map(r => `<tr>${link(r)}${r.size ? `<td>${r.size}</td><td>${r.rolls}</td><td>${r.strips}</td><td>${r.back}</td><td>${r.bind}</td><td>${r.backing}</td>` : '<td colspan="6">Does not fit this size</td>'}</tr>`).join('');

if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id), show = () => {
    const w = +$('w').value, h = +$('h').value, ok = w >= 10 && h >= 10 && w <= 120 && h <= 120;
    $('note').textContent = ok ? '' : 'Enter a width and a length from 10 to 120 in.';
    if (ok) $('amounts').innerHTML = amountRows(w, h);
  };
  $('w').onchange = $('h').onchange = () => { $('preset').value = ''; show(); };
  $('preset').onchange = e => { const [, w, h] = QUILTS[e.target.value] || []; if (w) { $('w').value = w; $('h').value = h; show(); } };
}
