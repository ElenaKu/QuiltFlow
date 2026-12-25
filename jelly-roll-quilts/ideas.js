// Extras that help to fall for a quilt: the quilted look, the picture to share and the favorites kept in this browser

// Draws wavy quilting over a finished drawing: a soft valley along every line of stitches and light on the edge below it
function quiltLook(cv, q) {
  const c = cv.getContext('2d'), k = cv.width / (q.W + 1), W = cv.width, H = cv.height, gap = 2;   // inches between the lines
  const wave = (y, off) => { c.beginPath(); for (let x = 0; x <= q.W + 1.5; x += .5) c.lineTo(x * k, (y + off + .55 * Math.sin(x * Math.PI / 5)) * k); c.stroke(); };
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(k * .5, k * .5, W - k, H - k); c.clip(); c.lineJoin = 'round';
  for (let y = -.5; y < q.H + 2; y += gap) {
    for (const [off, width, color] of [[0, 1, 'rgba(30,20,10,.07)'], [0, .5, 'rgba(30,20,10,.10)'], [.42, .34, 'rgba(255,255,255,.07)'], [-1, .6, 'rgba(255,255,255,.03)']]) { c.lineWidth = width * k; c.strokeStyle = color; wave(y, off); }
    c.lineWidth = Math.max(.6, k * .07); c.strokeStyle = 'rgba(30,20,10,.38)'; if (k > 6) c.setLineDash([k * .26, k * .1]); wave(y, 0); c.setLineDash([]);
  }
  c.restore();
}

// One tall picture: the fabrics on top, up to six quilts below. quilts: [{ name, q }]
async function sharePicture(quilts, F, bgHex, scale) {
  await Promise.all(['600 54px Unbounded', '500 24px "Golos Text"'].map(f => document.fonts.load(f))).catch(() => {});
  const cv = document.createElement('canvas'), W = cv.width = 1000, H = cv.height = 1500, c = cv.getContext('2d'), M = 50, cols = quilts.length > 4 ? 3 : 2, rows = Math.ceil(quilts.length / cols);
  c.fillStyle = '#faf8f3'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#163f40';
  c.font = '600 54px Unbounded, sans-serif'; c.fillText(`My fabrics, ${quilts.length} quilts`, W / 2, 108, W - 2 * M);
  const list = F.slice(0, 40), per = Math.ceil(list.length / (list.length > 20 ? 2 : 1)), s = Math.min(70, (W - 2 * M) / per), top = 146;
  list.forEach((f, i) => { const n = Math.min(per, list.length - (i / per | 0) * per), m = Math.min(f.w, f.h); c.drawImage(f.tile, 0, 0, m, m, W / 2 - n * s / 2 + i % per * s + 2, top + (i / per | 0) * s, s - 4, s - 4); });
  const y0 = top + s * Math.ceil(list.length / per) + 26, cw = (W - 2 * M) / cols, ch = (H - 70 - y0) / rows;
  const tall = q => Math.min(ch - 74, (cw - 24) * q.H / q.W);
  quilts.forEach(({ name, q }, i) => {
    const row = i / cols | 0, rowH = Math.max(...quilts.slice(row * cols, (row + 1) * cols).map(o => tall(o.q))), h = tall(q), w = h * q.W / q.H, t = document.createElement('canvas');
    drawQuilt(t, q, F, bgHex, w, scale, 2); quiltLook(t, q);
    const inRow = Math.min(cols, quilts.length - (i / cols | 0) * cols), x = W / 2 - inRow * cw / 2 + (i % cols + .5) * cw, y = y0 + row * ch + (ch - 74 - rowH) / 2 + rowH - h;
    c.save(); c.shadowColor = '#0005'; c.shadowBlur = 16; c.shadowOffsetY = 7; c.drawImage(t, x - w / 2, y, w, h); c.restore();
    c.font = '500 24px "Golos Text", sans-serif'; c.fillText(name, x, y + h + 40, cw - 14);
  });
  c.font = '500 22px "Golos Text", sans-serif'; c.fillStyle = '#5b6560'; c.fillText('Made with QuiltFlow, elenaku.github.io/QuiltFlow', W / 2, H - 28);
  return cv;
}

// A small key-value store for favorites and their photos. Without one, favorites last until the page is closed
const vault = {
  db: null,
  open() { return this.db ||= new Promise((ok, no) => { const r = indexedDB.open('quiltflow', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async run(mode, fn) { const db = await this.open(); return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); },
  get(key) { return this.run('readonly', s => s.get(key)); },
  set(key, v) { return this.run('readwrite', s => s.put(v, key)); },
  keys() { return this.run('readonly', s => s.getAllKeys()); },
  drop(key) { return this.run('readwrite', s => s.delete(key)); },
};
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
