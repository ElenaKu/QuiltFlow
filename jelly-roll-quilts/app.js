{
const $ = id => document.getElementById(id);
const st = { frames: [], id: null, seed: 1, seeds: [], bg: null, scale: 5, auto: true, src: null };
let photo, all = [], F = [], ranks = [], undo = [], adding = false, drag = null, downloads = null, guessed = false;

const store = { get() { try { return JSON.parse(localStorage.getItem('quiltflow')); } catch { return null; } }, set() { try { localStorage.setItem('quiltflow', JSON.stringify(st)); } catch { /* места нет или хранилище закрыто */ } } };
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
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
  $('count').textContent = `${all.length} ${plural(all.length, 'ткань', 'ткани', 'тканей')}`;
  const s = $('status'); s.textContent = guessed ? 'Не вижу границ между тканями, поэтому поделил фото на сетку. ' : `${st.src ? 'На фото' : 'Пример Christmas Stitched:'} ${all.length} ${plural(all.length, 'ткань', 'ткани', 'тканей')}. `;
  const a = document.createElement('a'); a.href = '#fabrics'; a.textContent = guessed ? 'Поправить рамки' : 'Проверить'; s.append(a);
  $('undo').disabled = !undo.length;
  drawPhoto(); palette(); recolor();
}

// Палитра: frame.off — ткань найдена, но в квилты не идёт
function palette() {
  if (st.frames.every(f => f.off)) st.frames = st.frames.map(f => ({ ...f, off: false }));
  F = all.filter((_, i) => !st.frames[i].off);
  $('sw').replaceChildren(...all.map((f, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), on = !st.frames[i].off;
    c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(f.tile, 0, 0); b.append(c);
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Ткань ${i + 1}`); b.title = on ? 'Убрать из квилтов' : 'Вернуть';
    b.onclick = () => toggle(i); return b;
  }));
  $('used').textContent = F.length === all.length ? `В квилте все ткани: ${all.length}` : `В квилте ${F.length} из ${all.length} тканей`;
  $('all').hidden = F.length === all.length;
  const n = lacking();
  $('lack').textContent = n ? `Без убранных тканей не хватает ${n} ${plural(n, 'полосы', 'полос', 'полос')}. Здесь вместо них повторяются оставшиеся ткани, их нужно будет докупить.` : '';
}
const lacking = () => all.length ? stripsOf(all).filter(i => st.frames[i].off).length : 0;   // сколько полос рулона убрано
function toggle(i) {
  if (!st.frames[i].off && F.length === 1) { $('lack').textContent = 'Последнюю ткань убрать нельзя.'; return; }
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

function gallery() {
  $('grid').replaceChildren(...ranks.map((r, i) => {
    const d = DESIGNS.find(x => x.id === r.id), b = document.createElement('button'); b.dataset.id = r.id;
    b.innerHTML = `<span class="pic"><canvas></canvas></span><h3>${d.name}</h3><small>${i < 3 ? `<i>${i ? 'Тоже хорошо.' : 'Лучший выбор.'}</i> ` : ''}${r.why}</small>`;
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
  $('big').setAttribute('aria-label', `Квилт «${d.name}» из ваших тканей`);
  $('tag').textContent = i === 0 ? 'Лучший выбор для этих тканей' : i < 3 ? 'Тоже хорошо подходит' : `${i + 1}-е место из 9`;
  $('name').textContent = d.name; $('en').textContent = d.en; $('why').textContent = ranks[i].why; $('note').textContent = d.note;
  $('facts').innerHTML = [['Размер', `${cm(q.W)} × ${cm(q.H)} см`], ['Сложность', d.level], ['Полосы', lacking() ? `${ROLL - lacking()} из рулона + ${lacking()}` : '40, один рулон'], ['Ткань для фона', d.bg ? `${String(q.back.toFixed(1)).replace('.', ',')} м` : 'не нужна']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('bgbox').hidden = !d.bg; $('back').disabled = !st.seeds.length;
  $('bgs').replaceChildren(...BACKS.map(([n, h]) => { const b = document.createElement('button'); b.style.background = h; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', h === bg()); b.onclick = () => { st.bg = h; recolor(); }; return b; }), Object.assign(document.createElement('input'), { type: 'color', value: bg(), title: 'Свой цвет', ariaLabel: 'Свой цвет фона', onchange: e => { st.bg = e.target.value; recolor(); } }));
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
$('add').onclick = () => { adding = !adding; $('add').setAttribute('aria-pressed', adding); $('add').textContent = adding ? 'Готово' : 'Добавить рамку'; $('addbox').hidden = !adding; $('photo').classList.toggle('add', adding); };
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
  try { await openPhoto(url, true); scrollTo(0, 0); } catch { $('status').textContent = 'Этот файл не открылся. Нужна картинка JPEG, PNG или WebP.'; }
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
  if (!downloads) {   // обычный сайт, вне claude.ai
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return;
  }
  try { await downloads.save({ filename, data }); $('msg').textContent = ''; }
  catch { $('msg').textContent = 'Картинка не сохранилась. Попробуйте ещё раз.'; }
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
