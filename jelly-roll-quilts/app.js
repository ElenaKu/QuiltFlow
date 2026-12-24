{
const $ = id => document.getElementById(id);
const st = { frames: [], id: null, seed: 1, seeds: [], bg: null, scale: 5, auto: true, src: null };
let photo, all = [], F = [], ranks = [], undo = [], adding = false, drag = null, downloads = null, guessed = false;

const store = { get() { try { return JSON.parse(localStorage.getItem('quiltflow')); } catch { return null; } }, set() { try { localStorage.setItem('quiltflow', JSON.stringify(st)); } catch { /* storage is full or blocked */ } } };
const plural = (n, one, many) => n === 1 ? one : many;
const yards = v => (Math.floor(v) || '') + ['', '¼', '½', '¾'][Math.round(v % 1 * 4)];
const cm = v => Math.round(v * 2.54);
const dpr = () => Math.min(2, devicePixelRatio || 1);
const bg = () => st.bg || bestBack(F);

function toCanvas(img) {
  const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 1400 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c;
}
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function detect() {
  st.frames = findSwatches(photo.getContext('2d').getImageData(0, 0, photo.width, photo.height));
  guessed = st.frames.length < 4;
  if (guessed) st.frames = splitFrame({ x: 0, y: 0, w: 1, h: 1 }, 6, 6);
}

async function openPhoto(src, own) {
  photo = toCanvas(await loadImg(src));
  st.src = own ? photo.toDataURL('image/jpeg', .88) : null;
  undo = []; detect(); st.id = null; st.bg = null; st.seed = 1; st.seeds = []; refresh();
}

function refresh() {
  all = makeFabrics(photo, st.frames);
  $('count').textContent = `${all.length} ${plural(all.length, 'fabric', 'fabrics')}`;
  const s = $('status'); s.textContent = guessed ? 'Could not see the gaps between fabrics, so the photo was split into a grid. ' : `${st.src ? 'Your photo:' : `${SAMPLE_NAME}:`} ${all.length} ${plural(all.length, 'fabric', 'fabrics')}. `;
  const a = document.createElement('a'); a.href = '#fabrics'; a.textContent = guessed ? 'Fix the frames' : 'Check them'; s.append(a);
  $('undo').disabled = !undo.length;
  drawPhoto(); palette(); recolor();
}

// Palette: frame.off means the fabric was found but is left out of the quilts
function palette() {
  if (st.frames.every(f => f.off)) st.frames = st.frames.map(f => ({ ...f, off: false }));
  F = all.filter((_, i) => !st.frames[i].off);
  $('sw').replaceChildren(...all.map((f, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), on = !st.frames[i].off;
    c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(f.tile, 0, 0); b.append(c);
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Fabric ${i + 1}`); b.title = on ? 'Leave out of the quilts' : 'Put back';
    b.onclick = () => toggle(i); return b;
  }));
  $('used').textContent = F.length === all.length ? `Using all ${all.length} ${plural(all.length, 'fabric', 'fabrics')}` : `Using ${F.length} of ${all.length} fabrics`;
  $('all').hidden = F.length === all.length;
  const n = lacking();
  $('lack').textContent = n ? `Without the fabrics you left out, the roll is ${n} ${plural(n, 'strip', 'strips')} short. The remaining fabrics are repeated here instead, so you would need to buy extra.` : '';
}
const lacking = () => all.length ? stripsOf(all).filter(i => st.frames[i].off).length : 0;   // strips of the roll that were left out
function toggle(i) {
  if (!st.frames[i].off && F.length === 1) { $('lack').textContent = 'At least one fabric has to stay.'; return; }
  st.frames = st.frames.map((f, j) => j === i ? { ...f, off: !f.off } : f);
  palette(); recolor(); $('sw').children[i].focus({ preventScroll: true });
}

function recolor() {
  const ok = F.length > 0;
  document.querySelector('.show').hidden = $('variants').hidden = !ok;
  store.set(); if (!ok) return;
  ranks = rate(F, bg());
  if (!st.id) st.id = ranks[0].id;
  gallery(); show();
}

const FILTERS = [['All', () => true], ['Easy to sew', d => /easy/i.test(d.level)], ['Jelly roll only', d => !d.bg], ['With background', d => d.bg]];
let filter = 0;
function gallery() {
  const list = ranks.map((r, i) => ({ r, i, d: DESIGNS.find(x => x.id === r.id) })).filter(({ d }) => FILTERS[filter][1](d));
  $('filters').replaceChildren(...FILTERS.map(([n, f], k) => { const b = document.createElement('button'); b.textContent = `${n} (${DESIGNS.filter(f).length})`; b.setAttribute('aria-pressed', k === filter); b.onclick = () => { filter = k; gallery(); show(); $('filters').children[k].focus(); }; return b; }));
  $('grid').replaceChildren(...list.map(({ r, i, d }) => {
    const b = document.createElement('button'); b.dataset.id = r.id;
    b.innerHTML = `<span class="pic"><canvas></canvas></span><h3>${d.name}</h3><small>${i < 3 ? `<i>${i ? 'Also good.' : 'Best choice.'}</i> ` : ''}${r.why}</small>`;
    const q = build(r.id, F, st.seed, bg()), H = innerWidth < 641 ? 190 : 258, w = Math.min(H * q.W / q.H, 230), c = b.querySelector('canvas');
    drawQuilt(c, q, F, bg(), w, st.scale, dpr()); c.style.width = w + 'px';
    b.onclick = () => { st.id = r.id; show(); store.set(); document.querySelector('.stage').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
    return b;
  }));
}

function show() {
  const d = DESIGNS.find(x => x.id === st.id), i = ranks.findIndex(r => r.id === st.id), q = build(st.id, F, st.seed, bg());
  const box = document.querySelector('.wall').clientWidth, w = Math.min(box, 820 * q.W / q.H);
  drawQuilt($('big'), q, F, bg(), w, st.scale, dpr()); $('big').style.width = w + 'px';
  $('big').setAttribute('aria-label', `${d.name} quilt made from your fabrics`);
  $('tag').textContent = i === 0 ? 'Best choice for these fabrics' : i < 3 ? 'Also a good match' : `Number ${i + 1} of ${DESIGNS.length}`;
  $('name').textContent = d.name; $('why').textContent = ranks[i].why; $('note').textContent = d.note;
  $('facts').innerHTML = [['Finished size', `${Math.round(q.W)} × ${Math.round(q.H)} in (${cm(q.W)} × ${cm(q.H)} cm)`], ['Difficulty', d.level], ['Strips', lacking() ? `One roll + ${lacking()} extra` : 'One jelly roll'], ['Background fabric', d.bg ? `${yards(q.back)} yd (${(q.back * .9144).toFixed(1)} m)` : 'None needed']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('bgbox').hidden = !d.bg; $('back').disabled = !st.seeds.length;
  $('bgs').replaceChildren(...BACKS.map(([n, h]) => { const b = document.createElement('button'); b.style.background = h; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', h === bg()); b.onclick = () => { st.bg = h; recolor(); }; return b; }), Object.assign(document.createElement('input'), { type: 'color', value: bg(), title: 'Custom color', ariaLabel: 'Custom background color', onchange: e => { st.bg = e.target.value; recolor(); } }));
  document.querySelectorAll('#grid button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === st.id));
}

function drawPhoto() {
  const c = $('photo'), x = c.getContext('2d'), W = c.width = photo.width, H = c.height = photo.height, u = W / (c.clientWidth || W);
  x.drawImage(photo, 0, 0);
  const box = (f, col) => { x.lineWidth = 4 * u; x.strokeStyle = '#fff'; x.strokeRect(f.x * W, f.y * H, f.w * W, f.h * H); x.lineWidth = 2 * u; x.strokeStyle = col; x.strokeRect(f.x * W, f.y * H, f.w * W, f.h * H); };
  st.frames.forEach(f => box(f, '#12363b'));
  if (drag) splitFrame(norm(drag), num('rows'), num('cols')).forEach(f => box(f, '#e0321b'));
}
const num = id => Math.min(12, Math.max(1, $(id).value | 0));
const norm = d => ({ x: Math.min(d.x, d.X), y: Math.min(d.y, d.Y), w: Math.abs(d.X - d.x), h: Math.abs(d.Y - d.y) });
const at = e => { const r = $('photo').getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)]; };
function change(fn) { undo.push(st.frames); guessed = false; fn(); refresh(); }

$('photo').addEventListener('click', e => {
  if (adding) return;
  const [x, y] = at(e), i = st.frames.findIndex(f => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h);
  if (i >= 0) change(() => { st.frames = st.frames.filter((_, j) => j !== i); });
});
$('photo').addEventListener('pointerdown', e => { if (!adding) return; const [x, y] = at(e); drag = { x, y, X: x, Y: y }; $('photo').setPointerCapture(e.pointerId); });
$('photo').addEventListener('pointermove', e => { if (!drag) return; [drag.X, drag.Y] = at(e); drawPhoto(); });
$('photo').addEventListener('pointerup', () => { if (!drag) return; const f = norm(drag); drag = null; if (f.w > .015 && f.h > .015) change(() => { st.frames = [...st.frames, ...splitFrame(f, num('rows'), num('cols'))]; }); else drawPhoto(); });
$('photo').addEventListener('pointercancel', () => { drag = null; drawPhoto(); });
$('add').onclick = () => { adding = !adding; $('add').setAttribute('aria-pressed', adding); $('add').textContent = adding ? 'Done' : 'Add a frame'; $('addbox').hidden = !adding; $('photo').classList.toggle('add', adding); };
$('undo').onclick = () => { if (undo.length) { st.frames = undo.pop(); guessed = false; refresh(); } };
$('find').onclick = () => { undo.push(st.frames); detect(); refresh(); };
$('clear').onclick = () => change(() => { st.frames = []; });
$('all').onclick = () => { st.frames = st.frames.map(f => ({ ...f, off: false })); palette(); recolor(); };
$('mix').onclick = () => { st.seeds.push(st.seed); st.seed = Math.max(st.seed, ...st.seeds) + 1; gallery(); show(); store.set(); };
$('back').onclick = () => { if (st.seeds.length) { st.seed = st.seeds.pop(); gallery(); show(); store.set(); } };
$('scale').onchange = e => { st.scale = +e.target.value; gallery(); show(); store.set(); };
$('scale').oninput = e => { st.scale = +e.target.value; show(); };

async function take(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try { await openPhoto(url, true); scrollTo(0, 0); } catch { $('status').textContent = 'That file did not open. Please use a JPEG, PNG or WebP image.'; }
  URL.revokeObjectURL(url);
}
$('file').onchange = e => { take(e.target.files[0]); e.target.value = ''; };
addEventListener('paste', e => take([...e.clipboardData.files].find(f => f.type.startsWith('image/'))));
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); take(e.dataTransfer.files[0]); });

$('save').onclick = async () => {
  const d = DESIGNS.find(x => x.id === st.id), c = document.createElement('canvas');
  drawQuilt(c, build(st.id, F, st.seed, bg()), F, bg(), 1600, st.scale, 1);
  const filename = `quilt-${d.id}.jpg`, data = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  if (!downloads) {   // a regular website, outside claude.ai
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return;
  }
  try { await downloads.save({ filename, data }); $('msg').textContent = ''; }
  catch { $('msg').textContent = 'The picture was not saved. Please try again.'; }
};
if (!window.claude) $('save').hidden = false;
window.claude?.use?.('downloads').then(d => { downloads = d; $('save').hidden = !d; }).catch(() => {});

let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW && F.length) { lastW = innerWidth; clearTimeout(st.t); st.t = setTimeout(() => { delete st.t; gallery(); show(); drawPhoto(); }, 200); } });

(async () => {
  const old = store.get();
  try {
    if (!old?.frames) throw 0;
    photo = toCanvas(await loadImg(old.src || SAMPLE_PHOTO)); Object.assign(st, old); $('scale').value = st.scale; refresh();
  } catch { await openPhoto(SAMPLE_PHOTO, false); }
})();
}
