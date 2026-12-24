// Пример, с которым сайт открывается в первый раз: 40 тканей нарисованы здесь же, чужих картинок нет
const SAMPLE_NAME = 'Нарисованный пример';
const SAMPLE_PHOTO = (() => {
  const S = 120, GAP = 6, COLS = 8, ROWS = 5, cv = document.createElement('canvas');
  cv.width = COLS * (S + GAP) + GAP; cv.height = ROWS * (S + GAP) + GAP;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  // пары «фон, рисунок» от светлых к тёмным
  const tone = [
    [['#f3e7d3', '#c8553d'], ['#f3e7d3', '#2f5d73'], ['#f1dfd2', '#d99a2b'], ['#e9e3d0', '#6f8f5a'], ['#f3e7d3', '#8a6f5a'], ['#efd9d0', '#b23a48'], ['#e6ebe6', '#2f5d73'], ['#f5ead0', '#c8553d']],
    [['#eec3b0', '#fff3e6'], ['#e8b45a', '#fff3e6'], ['#f0c98a', '#c8553d'], ['#b9cba0', '#fff3e6'], ['#a9c6cf', '#fff3e6'], ['#e3a79a', '#b23a48'], ['#d8c2a5', '#8a6f5a'], ['#c5d6cf', '#2f5d73']],
    [['#d99a2b', '#fff0cf'], ['#d8745c', '#fbe3d3'], ['#8aa873', '#eef2dc'], ['#6d9fae', '#e6f0f0'], ['#c98f6b', '#f7e6d3'], ['#d99a2b', '#8c4a1f'], ['#d8745c', '#8e2433'], ['#8aa873', '#3d5a34']],
    [['#c8553d', '#fbe3d3'], ['#b23a48', '#f6d5d0'], ['#4f7a48', '#e2ecd0'], ['#3f7a8f', '#dcebee'], ['#8a6f5a', '#f0e2d0'], ['#b23a48', '#f0c98a'], ['#c8553d', '#7f2418'], ['#3f7a8f', '#16384a']],
    [['#8e2433', '#f0c3b8'], ['#234a5c', '#cfe0e2'], ['#3d5a34', '#d3dfb8'], ['#5c4436', '#e8d3b8'], ['#234a5c', '#e8b45a'], ['#8e2433', '#5c1220'], ['#3d5a34', '#e8b45a'], ['#234a5c', '#eec3b0']],
  ];
  const ring = (n, f) => { for (let i = 0; i < n; i++) f(i * 2 * Math.PI / n); };
  const spots = (step, f) => { for (let y = 0, r = 0; y <= S + step; y += step, r++) for (let x = r % 2 * step / 2; x <= S + step; x += step) f(x, y); };
  const disc = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const petal = (x, y, a, l, w) => { c.beginPath(); c.ellipse(x + Math.cos(a) * l, y + Math.sin(a) * l, l, w, a, 0, 7); c.fill(); };
  const prints = [
    bg => spots(40, (x, y) => { const p = c.fillStyle; ring(5, a => petal(x, y, a, 6, 4)); c.fillStyle = bg; disc(x, y, 3); c.fillStyle = p; }),
    () => spots(15, (x, y) => disc(x, y, 2)),
    () => { c.globalAlpha = .5; for (let i = 0; i < S; i += 20) { c.fillRect(i, 0, 10, S); c.fillRect(0, i, S, 10); } c.globalAlpha = 1; },
    () => spots(34, (x, y) => { petal(x, y, .6, 9, 4); petal(x, y, 2.5, 9, 4); petal(x, y, -1.57, 9, 4); }),
    () => { for (let i = 4; i < S; i += 12) c.fillRect(i, 0, 4, S); },
    bg => { const p = c.fillStyle; [[34, 36], [92, 88]].forEach(([x, y]) => { ring(10, a => petal(x, y, a, 17, 7)); c.fillStyle = bg; disc(x, y, 10); c.fillStyle = p; disc(x, y, 6); }); [[96, 22], [22, 100]].forEach(([x, y]) => { petal(x, y, .8, 12, 5); petal(x, y, 2.4, 12, 5); }); },
    () => { c.globalAlpha = .3; for (let i = 0; i < S; i += 3) { c.fillRect(i, 0, 1, S); c.fillRect(0, i, S, 1); } c.globalAlpha = 1; },
    () => spots(26, (x, y) => ring(4, a => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 * Math.cos(a), y + 8 * Math.sin(a)); c.lineTo(x + 3 * Math.cos(a + .78), y + 3 * Math.sin(a + .78)); c.fill(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 * Math.cos(a), y + 8 * Math.sin(a)); c.lineTo(x + 3 * Math.cos(a - .78), y + 3 * Math.sin(a - .78)); c.fill(); })),
  ];
  tone.forEach((row, r) => row.forEach(([bg, ink], k) => {
    c.save(); c.translate(GAP + k * (S + GAP), GAP + r * (S + GAP)); c.beginPath(); c.rect(0, 0, S, S); c.clip();
    c.fillStyle = bg; c.fillRect(0, 0, S, S); c.fillStyle = ink; prints[(k + r * 3) % prints.length](bg); c.restore();
  }));
  return cv.toDataURL('image/jpeg', .92);
})();
