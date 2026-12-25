{
const $ = id => document.getElementById(id);
const st = { sets: chosen, frames: [], id: null, seed: 1, seeds: [], bg: null, scale: 5, src: null, want: null, unit: 'in', flat: false, stock: 'jelly', fixed: null };
let photo, all = [], F = [], ranks = [], undo = [], adding = false, drag = null, downloads = null, guessed = false, open = false, stale = true, homeY = 0, hearts = [], numbers = [];   // numbers: fabric i of the quilt has this number in the palette

const store = { get() { try { return JSON.parse(localStorage.getItem('quiltflow')); } catch { return null; } }, set() { try { localStorage.setItem('quiltflow', JSON.stringify(st)); } catch { /* storage is full or blocked */ } } };
const plural = (n, one, many) => n === 1 ? one : many;
const yards = v => (Math.floor(v) || '') + ['', '¼', '½', '¾'][Math.round(v % 1 * 4)];
const cm = v => Math.round(v * 2.54);
const dpr = () => Math.min(2, devicePixelRatio || 1);
const bg = () => st.bg || bestBack(F);
const things = n => pl(n, STOCK.unit);
// Builds a quilt for the current settings. A favorite brings its own layout, so it stays the same after site updates
const made = (id, back = bg(), want = st.want) => build(id, F, st.seed, back, want, st.fixed && id === st.id && back === bg() && st.fixed.key === heartKey() ? st.fixed : null);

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
  if (own) photo = toCanvas(await loadImg(st.src));   // the same pixels now and after reopening, so the quilts stay the same
  undo = []; detect(); st.id = null; st.bg = null; st.seed = 1; st.seeds = []; refresh();
}

function refresh() {
  all = makeFabrics(photo, st.frames);
  $('count').textContent = `${all.length} ${plural(all.length, 'fabric', 'fabrics')}`;
  $('status').textContent = `${st.src ? 'Your' : `${SAMPLE_NAME}:`} ${all.length} ${plural(all.length, 'fabric', 'fabrics')}`;
  $('check').textContent = guessed ? 'The gaps between fabrics were hard to see. Please check the frames' : 'Something is not a fabric?';
  document.body.classList.toggle('mine', !!st.src); $('sample').hidden = $('again').hidden = !st.src;
  $('undo').disabled = !undo.length;
  drawPhoto(); palette(); recolor();
}

// Palette: frame.off means the fabric was found but is left out of the quilts
function palette() {
  if (st.frames.every(f => f.off)) st.frames = st.frames.map(f => ({ ...f, off: false }));
  setStock(st.stock, all.length);
  F = all.filter((_, i) => !st.frames[i].off); numbers = all.map((_, i) => i + 1).filter(i => !st.frames[i - 1].off);
  $('stock').value = st.stock;
  $('sw').replaceChildren(...all.map((f, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), on = !st.frames[i].off;
    c.width = f.w; c.height = f.h; c.getContext('2d').drawImage(f.tile, 0, 0); b.append(c, Object.assign(document.createElement('b'), { textContent: i + 1 }));
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Fabric ${i + 1}`); b.title = on ? 'Leave out of the quilts' : 'Put back';
    b.onclick = () => toggle(i); return b;
  }));
  const on = F.length === all.length; $('used').textContent = on ? '' : `Using ${F.length} of ${all.length}.`; $('all').hidden = on;
}
const lacking = () => all.length ? stripsOf(all).filter(i => st.frames[i].off).length : 0;   // strips of the roll that were left out
function toggle(i) {
  if (!st.frames[i].off && F.length === 1) { $('lack').textContent = 'At least one fabric has to stay.'; return; }
  st.frames = st.frames.map((f, j) => j === i ? { ...f, off: !f.off } : f);
  palette(); recolor(); $('sw').children[i].focus({ preventScroll: true });
}

function recolor() {
  const ok = F.length > 0;
  $('variants').hidden = !ok; if (!ok) go(null);
  store.set(); if (!ok) return;
  ranks = rate(F, bg());
  if (!st.id || !fit(design(st.id), st.want)) st.id = ranks.find(r => fit(design(r.id), st.want)).id;
  render();
}
// Only the page on screen is drawn; the gallery is drawn again when it comes back
function render() {
  stale = true;
  if (open) show(); else { gallery(); stale = false; }
}

// ---------- two pages: the gallery and one quilt (#quilt/<id>) ----------
function go(id, push = true) {
  if (push) try { history[open && id ? 'replaceState' : 'pushState'](null, '', id ? `#quilt/${id}` : '#'); } catch { /* not allowed in some frames */ }
  if (!open && id) homeY = scrollY;
  const was = open; open = !!id;
  $('home').hidden = open; $('quilt').hidden = !open; $(open ? 'palquilt' : 'palhome').append($('pal'));
  if (open) {
    if (id !== st.id || !was) $('sew').hidden = true;
    st.id = id; show(); store.set(); scrollTo(0, 0); $('name').focus({ preventScroll: true });
  } else {
    if (stale) render(); drawPhoto(); mark(); scrollTo(0, homeY); document.querySelector(`#grid [data-id="${st.id}"]`)?.focus({ preventScroll: true });
  }
}
function route() {
  const id = decodeURIComponent(location.hash).match(/^#quilt\/([\w-]+)$/)?.[1], d = id && DESIGNS.find(d => d.id === id);
  if (d && F.length && fit(d, st.want)) { if (!open || st.id !== id) go(id, false); } else if (open) go(null, false);
}
addEventListener('popstate', route);
$('logo').onclick = e => { e.preventDefault(); if (open) go(null); scrollTo(0, 0); };
$('home-back').onclick = () => go(null);
function step(n) {   // n quilts forward or back in the group that was picked in the gallery
  if (kind === 'heart' && hearts.length) { openHeart(hearts[(hearted() + n + hearts.length) % hearts.length]); return; }
  if (stale) { gallery(); stale = false; }
  const ids = [...document.querySelectorAll('#grid button')].map(b => b.dataset.id); if (ids.length) go(ids[(ids.indexOf(st.id) + n + ids.length) % ids.length]);
}
$('next').onclick = () => step(1);
$('pattern').onclick = () => { $('sew').hidden = false; show(); $('sew').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
$('anysize').onclick = () => setSize(null);
$('check').onclick = e => { e.preventDefault(); if (open) go(null); $('fabrics').hidden = false; drawPhoto(); $('fabrics').scrollIntoView(); };
$('fabdone').onclick = () => { $('fabrics').hidden = true; scrollTo(0, 0); };

// ---------- phone: swipe between quilts, enlarge a picture ----------
let touch = null;
const wall = document.querySelector('.wall');
wall.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
wall.addEventListener('touchend', e => {
  if (!touch || visualViewport?.scale > 1.05) return;
  const x = e.changedTouches[0].clientX - touch[0], y = e.changedTouches[0].clientY - touch[1]; touch = null;
  if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) step(x < 0 ? 1 : -1);
});
function enlarge() {
  const q = made(st.id), w = Math.max(innerWidth * 1.5, Math.min(1400, q.W * 17)), c = $('zoom').querySelector('canvas');
  c.style.width = w + 'px'; drawMap(c, q, design(st.id), F, bg(), w, st.scale, numbers, Math.min(dpr(), 3200 / Math.max(w, w * q.H / q.W)));
  $('zoom').showModal();
}
$('map').onclick = $('zoommap').onclick = enlarge;
$('unzoom').onclick = () => $('zoom').close();
addEventListener('popstate', () => $('zoom').close());

// ---------- favorites ----------
// A favorite remembers everything that makes the picture: photo, frames, pattern, mix, background, size
const photoKey = () => st.src ? hash(st.src) : 'sample';
const heartKey = () => JSON.stringify([photoKey(), st.stock, hash(JSON.stringify(st.frames)), st.id, chosen[st.id] || design(st.id).set || '', st.seed, bg(), st.want, st.scale]);
const hearted = () => { const k = heartKey(); return hearts.findIndex(h => h.key === k); };
function heartButton() { const on = hearted() >= 0; $('heart').setAttribute('aria-pressed', on); $('heart').innerHTML = on ? '♥<span class="long">&nbsp;Saved</span>' : '♡<span class="long">&nbsp;Save</span>'; $('heart').setAttribute('aria-label', on ? 'Remove from favorites' : 'Save to favorites'); }
$('heart').onclick = async () => {
  const i = hearted(), photo = photoKey(), was = heartKey(), old = hearts[i]; stale = true;
  if (i >= 0) hearts.splice(i, 1);
  else {
    const c = document.createElement('canvas'), q = made(st.id);
    drawQuilt(c, q, F, bg(), Math.min(230, 258 * q.W / q.H), st.scale, 2);
    hearts.unshift({ key: heartKey(), photo, frames: st.frames, id: st.id, set: chosen[st.id], seed: st.seed, bg: bg(), want: st.want, scale: st.scale, stock: st.stock, layout: { f: q.P.map(p => p.f), sets: q.sets, rolls: q.rolls }, pic: c.toDataURL('image/jpeg', .85) });
  }
  heartButton(); $('msg').textContent = i >= 0 ? '' : 'Saved. Find it under Favorites, above all quilts.';
  try {
    if (i < 0 && st.src) await vault.set('photo:' + photo, st.src);
    await vault.set('hearts', hearts);
    const last = !hearts.some(h => h.photo === photo); if (i >= 0 && last) await vault.drop('photo:' + photo);
    if (account.on()) (i < 0 ? account.user() ? account.save(hearts.find(h => h.key === was)).then(() => vault.set('hearts', hearts)) : Promise.resolve() : old.synced ? account.remove(old, last) : Promise.resolve()).catch(() => { /* sent at the next visit */ });
  } catch { if (i < 0) $('msg').textContent = 'Saved until you close this page. This browser does not let the site keep it longer.'; }
};
async function openHeart(h) {
  if (h.photo !== photoKey()) {
    const src = h.photo === 'sample' ? null : await vault.get('photo:' + h.photo).catch(() => null);
    if (h.photo !== 'sample' && !src) { $('nothing').textContent = 'The photo of these fabrics is no longer in this browser.'; $('nothing').hidden = false; return; }
    photo = toCanvas(await loadImg(src || SAMPLE_PHOTO)); st.src = src; undo = []; guessed = false;
  }
  if (h.set) chosen[h.id] = h.set;
  Object.assign(st, { frames: h.frames, id: h.id, seed: h.seed, seeds: [], bg: h.bg, want: h.want, scale: h.scale, stock: h.stock || 'jelly', fixed: h.layout ? { key: h.key, ...h.layout } : null }); $('scale').value = h.scale;
  refresh(); go(h.id);
}

const KINDS = [['All', null], ['Stars', 'star'], ['Classic blocks', 'classic'], ['Pictures', 'pic'], ['Log cabins', 'log'], ['Strips', 'strip'], ['Squares', 'square'], ['Triangles', 'tri'], ['One big motif', 'big']];
let kind = null, ideas = [];
const thumbs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { thumbs.unobserve(e.target); thumb(e.target); } }), { rootMargin: '600px' });
function thumb(b) {   // drawn only when it comes near the screen
  const q = made(b.dataset.id), H = innerWidth < 641 ? 190 : 258, w = Math.min(H * q.W / q.H, 230), c = b.querySelector('canvas');
  drawQuilt(c, q, F, bg(), w, st.scale, dpr()); c.style.width = w + 'px';
}
function gallery() {
  const place = new Map(), fits = new Set(DESIGNS.filter(d => fit(d, st.want)).map(d => d.id)), usual = DESIGNS.filter(usable).length, out = usual - fits.size;
  ranks.filter(r => fits.has(r.id)).forEach((r, i) => place.set(r.id, i));
  const word = $('find-name').value.trim().toLowerCase(), level = $('level').value, need = $('need-bg').value;
  const pass = d => fits.has(d.id) && (!word || `${d.name} ${d.note}`.toLowerCase().includes(word)) && (!level || d.level === level) && (!need || !!d.bg === (need === 'yes'));
  const list = ranks.map(r => ({ r, d: design(r.id) })).filter(({ d }) => pass(d)); let shown = list.filter(({ d }) => !kind || d.kind === kind);
  $('many').textContent = `${pl(fits.size, 'quilt')} ${st.want ? 'in this size' : 'from these fabrics'}`;
  $('anysize').hidden = !st.want;
  $('toosmall').textContent = out ? `${pl(out, 'pattern')} ${out === 1 ? 'needs' : 'need'} more room than this size gives.` : '';
  if (kind === 'heart' && !hearts.length) { kind = null; shown = list; }
  const kinds = (hearts.length ? [KINDS[0], ['♥ Favorites', 'heart'], ...KINDS.slice(1)] : KINDS).filter(([, k]) => !k || k === 'heart' || k === kind || list.some(o => o.d.kind === k));
  $('filters').replaceChildren(...kinds.map(([n, k]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', k === kind); b.onclick = () => { kind = k; gallery(); mark(); [...$('filters').children].find(c => c.textContent === n)?.focus(); }; return b; }));
  $('nothing').textContent = 'No quilt matches. Clear the search or pick another group.'; $('nothing').hidden = kind === 'heart' || shown.length > 0;
  thumbs.disconnect(); $('lack').textContent = ''; ideas = shown.slice(0, 6).map(o => o.d); $('share').hidden = !ideas.length || !canSave();
  if (kind === 'heart') {
    $('grid').replaceChildren(...hearts.map(h => {
      const b = document.createElement('button'), d = design(h.id);
      b.innerHTML = `<span class="pic"><img alt=""></span><h3>${d.name}</h3><small>${d.note}</small>`; b.querySelector('img').src = h.pic; b.onclick = () => openHeart(h); return b;
    }));
    return;
  }
  $('grid').replaceChildren(...shown.map(({ r, d }) => {
    const b = document.createElement('button'), i = place.get(r.id); b.dataset.id = r.id;
    b.innerHTML = `<span class="pic"><canvas width="1" height="1"></canvas></span><h3>${d.name}</h3><small>${i < 3 ? `<i>${i ? 'Also good.' : 'Best choice.'}</i> ` : ''}${d.note} <span class="lvl">${d.level}.</span></small>`;
    b.onclick = () => go(r.id);
    thumbs.observe(b); return b;
  }));
}
const mark = () => document.querySelectorAll('#grid button').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.id && b.dataset.id === st.id));
$('find-name').oninput = $('level').onchange = $('need-bg').onchange = () => { gallery(); mark(); };
$('set').onchange = e => { chosen[st.id] = e.target.value; recolor(); };

const sizeText = q => `${inch(Math.round(q.W * 2) / 2)} × ${inch(Math.round(q.H * 2) / 2)} in (${cm(q.W)} × ${cm(q.H)} cm)`;
// Strips to buy on top of the roll, because the fabrics left out were in it. have: strips of fabric i in one roll
function extras(q) {
  if (!lacking()) return 0;
  const roll = stripsOf(all), kept = all.map((_, i) => i).filter(i => !st.frames[i].off);
  return [...q.plan.by].reduce((s, [f, n]) => s + Math.max(0, n - Math.max(roll.filter(i => i === kept[f]).length, all.length > ROLL ? 1 : 0) * q.rolls), 0);
}
const wholeLeft = q => q.rolls * ROLL - q.plan.used + extras(q);
const rollText = q => { const n = extras(q); return `${q.plan.used} of ${q.rolls * ROLL}${q.rolls > 1 ? ` (${pl(q.rolls, STOCK.pack)})` : ''}${n ? `, ${n} to buy` : ''}`; };
function fitNote(q) {
  if (!st.want) return '';
  const off = [st.want[0] - q.W, st.want[1] - q.H], t = [];
  if (q.border) t.push(`A plain border${q.border.bx && q.border.by ? '' : q.border.bx ? ' on the sides' : ' on the top and bottom'} brings the pattern up to your size.`);
  if (off.some(v => v > .4)) t.push(`This is the closest this pattern gets to ${inch(st.want[0])} × ${inch(st.want[1])} in.`);
  if (st.unit === 'cm') t.push('Sizes are rounded to whole inches.');
  return t.join(' ');
}

// ---------- size ----------
const PRESETS = [['Pattern size', null], ['Table runner', [14, 48]], ['Placemat', [18, 14]], ['Wall hanging', [24, 30]], ['Baby quilt', [36, 48]], ['Throw', [54, 70]], ['Twin bed', [68, 88]], ['Queen bed', [90, 96]]];
const factor = () => st.unit === 'cm' ? 2.54 : 1;
function sizeForm(q) {
  const k = PRESETS.findIndex(([, s]) => String(s) === String(st.want));
  $('preset').replaceChildren(...PRESETS.map(([n, s], i) => new Option(s ? `${n}, ${s.map(v => Math.round(v * factor())).join(' × ')} ${st.unit}` : n, i)), new Option('My own size', 'own'));
  $('preset').value = k < 0 ? 'own' : k; $('unit').value = st.unit;
  const [w, h] = st.want || [q.W, q.H]; $('wide').value = Math.round(w * factor()); $('high').value = Math.round(h * factor());
}
function setSize(want) {
  if (want && !DESIGNS.some(d => fit(d, want))) { $('sizemsg').textContent = 'That is too small for these patterns.'; return; }
  $('sizemsg').textContent = ''; st.want = want; recolor();
}
function typedSize() {
  const v = ['wide', 'high'].map(i => parseFloat($(i).value) / factor());
  if (v.some(x => !(x > 0))) return;
  if (v.some(x => x > 120.5)) { $('sizemsg').textContent = `The largest side can be ${Math.round(120 * factor())} ${st.unit}.`; return; }
  setSize(v.map(x => Math.max(1, Math.round(x))));
}
$('preset').onchange = e => { if (e.target.value === 'own') $('wide').focus(); else setSize(PRESETS[e.target.value][1]); };
$('wide').onchange = $('high').onchange = typedSize;
$('turn').onclick = () => { if (st.want) setSize([st.want[1], st.want[0]]); };
$('unit').onchange = e => { st.unit = e.target.value; setSize(st.want); };

function show() {
  const d = design(st.id), ok = ranks.filter(r => fit(design(r.id), st.want)), i = ok.findIndex(r => r.id === st.id), q = made(st.id);
  const box = document.querySelector('.wall').clientWidth, w = Math.min(box, 820 * q.W / q.H);
  drawQuilt($('big'), q, F, bg(), w, st.scale, dpr()); if (!st.flat) quiltLook($('big'), q); $('big').style.width = w + 'px';
  $('look').textContent = st.flat ? 'Show it quilted' : 'Show it flat'; heartButton();
  $('big').setAttribute('aria-label', `${d.name} quilt made from your fabrics`);
  $('tag').textContent = i === 0 ? 'Best choice for these fabrics' : i < 3 ? 'Also a good match' : `Number ${i + 1} of ${ok.length}`;
  $('name').textContent = d.name; $('why').textContent = ok[i].why; $('note').textContent = d.note;
  $('facts').innerHTML = [['Finished size', `${sizeText(q)}`], ['Difficulty', d.level], [`${STOCK.unit[0].toUpperCase() + STOCK.unit.slice(1)}s you cut`, rollText(q)], ['Left whole', wholeLeft(q)], [d.bg || !q.back ? 'Background fabric' : 'Border fabric', q.back ? `${yards(q.back)} yd (${(q.back * .9144).toFixed(1)} m)` : 'None needed']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('bgbox').hidden = !q.back; $('fitnote').textContent = fitNote(q); $('back').hidden = !st.seeds.length; sizeForm(q);
  $('bgs').replaceChildren(...BACKS.map(([n, h]) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), t = made(st.id, h);
    drawQuilt(c, t, F, h, Math.min(72, 90 * t.W / t.H), st.scale, dpr()); b.append(c, n); b.setAttribute('aria-pressed', h === bg()); b.onclick = () => { st.bg = h; recolor(); }; return b;
  }));
  $('bgown').value = bg();
  $('setbox').hidden = !d.sets; $('set').replaceChildren(...(d.sets || []).map(k => new Option(SETTINGS[k], k))); if (d.sets) $('set').value = d.set;
  const n = extras(q);
  $('lack').textContent = !lacking() ? '' : n ? `Without the fabrics you left out, you are ${things(n)} short for this quilt. The remaining fabrics are repeated here instead, so you would need to buy extra.` : 'The fabrics that are left are enough for this size.';
  if (!$('sew').hidden) instructions(d, q);
}

// ---------- sewing instructions ----------
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const chip = i => { const f = F[i], c = el('canvas', { width: f.w, height: f.h }); c.getContext('2d').drawImage(f.tile, 0, 0); return c; };
function instructions(d, q) {
  const s = SEW[d.id], text = sewSteps(d.id, q, !!st.want), need = supplies(q), bgc = q.back ? bgCuts(q) : [], prints = q.P.filter(p => p.f >= 0), n = extras(q);
  $('sewname').textContent = `How to sew ${d.name}`;
  $('need').replaceChildren(...[
    [STOCK.name, `${things(q.plan.used)} ${STOCK.size}${q.rolls > 1 ? `, from ${pl(q.rolls, STOCK.pack)}` : ''}${n ? `. ${n} of them you need to buy` : ''}`],
    ...(q.back ? [[d.bg ? 'Background' : 'Border', `${yards(q.back)} yd`]] : []),
    ['Binding', `${yards(need.bindYd)} yd, ${need.bind} strips 2½ in wide`],
    ['Backing', `${yards(need.back)} yd of 42 in wide fabric`],
    ['Batting', `${need.batting[0]} × ${need.batting[1]} in`]].map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));

  const line = c => el('li', {}, `${cutName(c)}${c[1] > BOLT ? ', join strips to get this length' : ''}`);
  const fromRoll = text.cuts ? text.cuts.map(t => el('li', { textContent: t })) : text.setCut ? ['Sew whole strips into sets first, then cut:', text.setCut].map(t => el('li', { textContent: t })) : groups(prints).map(line);
  $('cutlist').replaceChildren(el('div', {}, el('h4', { textContent: `From the ${STOCK.unit}s` }), el('ul', {}, ...fromRoll)), ...(q.back ? [el('div', {}, el('h4', { textContent: d.bg ? 'From the background fabric' : 'From the border fabric' }), el('ul', {}, ...bgc.map(line)))] : []));

  // block diagram: the same pieces, pulled apart
  let [x, y, w, h, cap] = (typeof s.block === 'function' ? s.block(q) : s.block) || [q.inner[0] / 2 - 7, q.inner[1] / 2 - 7, 14, 14, 'The center of the quilt'];
  if (x < 0) { w += 2 * x; x = 0; } if (y < 0) { h += 2 * y; y = 0; }
  if (x + w > q.inner[0] || y + h > q.inner[1]) { w = Math.min(w, q.inner[0] - x); h = Math.min(h, q.inner[1] - y); if (!/^One/.test(cap)) cap = 'A part of the quilt, up close'; }
  x += q.off[0]; y += q.off[1];
  const part = { W: w, H: h, P: q.P.filter(p => p.x < x + w && p.y < y + h && p.x + p.w > x && p.y + p.h > y).map(p => ({ ...p, x: p.x - x, y: p.y - y, p: p.p?.map(([a, b]) => [a - x, b - y]) })) };
  const bw = Math.min($('blockbox').clientWidth, 420, 420 * w / h);
  drawQuilt($('block'), part, F, bg(), bw, st.scale, dpr(), w > 16 ? .25 : .16); $('block').style.width = bw + 'px';
  $('block').setAttribute('aria-label', cap); $('blockcap').textContent = cap;

  $('least').textContent = q.plan.min < q.plan.used ? `This layout cuts into ${things(q.plan.used)}, because every fabric needs its own. If you mix the prints freely, ${q.plan.min} would be enough.` : '';
  const locked = till.locked(); $('paybox').hidden = !locked; $('full').hidden = locked;
  document.querySelectorAll('.print').forEach(b => { b.hidden = locked || !!window.claude; });
  if (locked) return;

  const used = new Set();
  $('steps').replaceChildren(...text.steps.map(t => { const box = el('div', { innerHTML: figure(t, used) }); box.append(el('span', { textContent: t })); return el('li', {}, box); }));
  $('sets').hidden = !s.sets;
  if (s.sets) $('setlist').replaceChildren(el('h3', { textContent: s.sets }), el('div', { className: q.sets.length > 2 ? 'sets' : 'sets long' }, ...q.sets.map((a, i) => el('div', {}, ...(q.sets.length > 1 ? [el('span', { textContent: `Set ${i + 1}` })] : []), ...a.map(i => el('span', { className: 'num1' }, chip(i), el('b', { textContent: numbers[i] })))))), ...(SLICES[d.id] ? [el('div', { className: 'diagram one', innerHTML: setDiagram(q.sets[0].length, SLICES[d.id]) }), el('p', { className: 'fine', textContent: `Cut every set like this, across all its strips. The numbers are inches.` })] : []));
  $('byfabric').hidden = !!s.sets;
  $('byfabric').className = STOCK.rows > 1 ? 'small' : '';
  if (!s.sets) $('fablist').replaceChildren(...F.map((_, i) => [i, groups(prints.filter(p => p.f === i))]).filter(([, g]) => g.length).map(([i, g]) => {
    const own = q.plan.strips.filter(s => s.f === i);
    return el('li', {}, chip(i), el('div', {}, el('b', { textContent: `${numbers[i]}` }), ` ${things(own.length)}: ${g.map(cutName).join(', ')}`, ...own.map(s => el('div', { className: 'diagram', innerHTML: cutDiagram(s) }))));
  }));
  const mw = Math.min($('mapbox').clientWidth, 1000, 1100 * q.W / q.H); $('map').style.width = mw + 'px';
  drawMap($('map'), q, d, F, bg(), mw, st.scale, numbers, 2);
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
$('mix').onclick = () => { st.seeds.push(st.seed); st.seed = Math.max(st.seed, ...st.seeds) + 1; render(); store.set(); };
$('back').onclick = () => { if (st.seeds.length) { st.seed = st.seeds.pop(); render(); store.set(); } };
$('scale').onchange = e => { st.scale = +e.target.value; render(); store.set(); };
$('scale').oninput = e => { st.scale = +e.target.value; show(); };

async function take(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try { if (open) go(null); await openPhoto(url, true); $('fabrics').hidden = true; scrollTo(0, 0); } catch { $('status').textContent = 'That file did not open. Please use a JPEG, PNG or WebP image.'; }
  URL.revokeObjectURL(url);
}
document.querySelectorAll('input[type=file]').forEach(i => { i.onchange = () => { take(i.files[0]); i.value = ''; }; });
$('sample').onclick = () => openPhoto(SAMPLE_PHOTO, false);
addEventListener('paste', e => take([...e.clipboardData.files].find(f => f.type.startsWith('image/'))));
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); take(e.dataTransfer.files[0]); });

const canSave = () => !window.claude || !!downloads;
async function deliver(cv, filename, say) {
  const data = await new Promise(r => cv.toBlob(r, 'image/jpeg', .92)), file = new File([data], filename, { type: 'image/jpeg' });
  try {
    if (downloads) await downloads.save({ filename, data });
    else if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    say('');
  } catch (e) { say(e?.name === 'AbortError' ? '' : 'The picture was not saved. Please try again.'); }
}
$('save').onclick = () => {
  const c = document.createElement('canvas'), q = made(st.id);
  drawQuilt(c, q, F, bg(), 1600, st.scale, 1); if (!st.flat) quiltLook(c, q);
  deliver(c, `quilt-${st.id}.jpg`, t => { $('msg').textContent = t; });
};
$('share').onclick = async () => {
  const cv = await sharePicture(ideas.map(d => ({ name: d.name, q: made(d.id) })), F, bg(), st.scale);
  deliver(cv, 'my-fabrics-quilts.jpg', t => { $('sharemsg').textContent = t; });
};
$('stock').onchange = e => { st.stock = e.target.value; st.want = null; refresh(); };
$('look').onclick = () => { st.flat = !st.flat; show(); store.set(); };
$('bgown').onchange = e => { st.bg = e.target.value; recolor(); };
// ---------- buying the sewing patterns, see pay.js ----------
$('buy').textContent = `Unlock all patterns, ${PAY.price}`; $('buy').href = PAY.link;
$('paytext').textContent = `Pay once and open the full instructions for all ${DESIGNS.length} quilts, in any size and with any fabrics: a cutting diagram for every fabric, a numbered map of the quilt, sewing steps with pictures, and printing or PDF.`;
$('buy').onclick = () => { store.set(); try { localStorage.setItem('quiltflow-buy', st.id); } catch { /* storage is blocked */ } };
function unlocked() {
  if (account.user()) account.syncKey().catch(() => { /* sent at the next visit */ });
  $('sew').hidden = false; show(); $('paymsg').textContent = ''; $('msg').textContent = `Thank you! All sewing patterns are open ${account.user() ? 'on every device where you sign in' : `in this browser${account.on() ? '. Sign in to open them on your other devices too' : ''}`}.`; $('sew').scrollIntoView(); $('sewname').focus({ preventScroll: true });
}
$('keyform').onsubmit = async e => {
  e.preventDefault(); if (!$('key').value.trim()) return;
  $('paymsg').textContent = 'Checking the key…';
  try { if (await till.unlock($('key').value)) unlocked(); else $('paymsg').textContent = 'This key does not work. Please copy it again from the email.'; }
  catch { $('paymsg').textContent = 'The key could not be checked right now. Please try again in a minute.'; }
};
// Back from the checkout: open the same quilt and unlock it
async function afterPayment(token) {
  let id = null; try { id = localStorage.getItem('quiltflow-buy'); } catch { /* storage is blocked */ }
  go(DESIGNS.some(d => d.id === id) && fit(design(id), st.want) ? id : st.id, false); $('sew').hidden = false; show();
  if (!till.locked()) { unlocked(); return; }
  $('paytitle').textContent = 'Thank you for your purchase!'; $('paytext').hidden = $('paysign').hidden = true; $('buy').parentNode.hidden = true; $('havekey').open = true; $('paybox').scrollIntoView({ block: 'center' });
  if (token) { $('paymsg').textContent = 'Opening your patterns…'; if (await till.claim(token)) { unlocked(); return; } }
  $('paymsg').textContent = 'Your key is in the email with the receipt. Paste it here once.';
}
// ---------- account, see account.js ----------
const PROVIDERS = { google: 'Google', facebook: 'Facebook' };
$('account').hidden = !account.on(); $('paysign').hidden = !account.on();
function who() {
  const u = account.user(); $('account').textContent = u ? 'Account' : 'Sign in'; $('paysign').hidden = !account.on() || !!u;
  $('whotitle').textContent = u ? 'Your account' : 'Sign in'; $('whoin').hidden = !!u; $('whoout').hidden = !u; $('whomail').textContent = u ? `You are signed in as ${u.email || u.displayName || 'a guest'}.` : '';
}
$('whobuttons').replaceChildren(...ACCOUNT.providers.map(p => {
  const b = el('button', { textContent: `Continue with ${PROVIDERS[p]}` });
  b.onclick = async () => {
    $('whomsg').textContent = '';
    try { await account.signIn(p); $('who').close(); }
    catch (e) { $('whomsg').textContent = e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? '' : e.code === 'auth/account-exists-with-different-credential' ? 'You signed in with another button before. Please use that one.' : e.code === 'auth/popup-blocked' ? 'The browser blocked the sign-in window. Please allow it and try again.' : 'That did not work. Please try again.'; }
  };
  return b;
}));
$('account').onclick = $('paysign').onclick = () => { who(); $('whomsg').textContent = ''; $('who').showModal(); account.load().catch(() => { $('whomsg').textContent = 'Sign-in is not available right now. Please try again later.'; }); };
$('whoclose').onclick = () => $('who').close();
// The account keeps its own copy, so a shared computer is left clean
async function leave(all) {
  hearts = all ? [] : hearts.filter(h => !h.synced); kind = null; till.forget(); who();
  try { const keep = new Set(hearts.map(h => h.photo)); for (const k of await vault.keys()) if (k.startsWith('photo:') && !keep.has(k.slice(6))) await vault.drop(k); await vault.set('hearts', hearts); await vault.set('gone', []); } catch { /* storage is blocked */ }
  $('who').close(); render();
}
$('signout').onclick = async () => { try { await account.signOut(); await leave(false); } catch { $('whomsg').textContent = 'That did not work. Please try again.'; } };
let sure = false;
$('erase').onclick = async () => {
  if (!sure) { sure = true; $('erase').textContent = 'Yes, delete everything'; $('whomsg').textContent = `This deletes your favorites and their photos on every device.${till.key() ? ' Your purchase stays valid, the key is in the email from Polar.' : ''}`; return; }
  try { await account.erase(); await leave(true); } catch { $('whomsg').textContent = 'Your account was not deleted. Please try again.'; }
  sure = false; $('erase').textContent = 'Delete my account';
};
$('who').addEventListener('close', () => { sure = false; $('erase').textContent = 'Delete my account'; });
// After a sign-in, and at every visit of someone who is signed in
async function signedIn() {
  who();
  try {
    await account.syncKey();
    hearts = await account.sync(hearts); await vault.set('hearts', hearts);
  } catch { $('msg').textContent = $('sharemsg').textContent = 'Your account could not be reached. It will be tried again at the next visit.'; }
  render(); if (open) heartButton();
}
// Printing (and "Save as PDF" in the print window) works on a regular website, not inside claude.ai
if (!window.claude) $('save').hidden = false;
document.querySelectorAll('.print').forEach(b => { b.onclick = () => print(); });
let wasFlat = false;   // paper gets the flat picture, it is easier to sew from
addEventListener('beforeprint', () => { wasFlat = st.flat; if (open) { st.flat = true; $('sew').hidden = false; show(); } document.title = `${$('name').textContent} quilt, QuiltFlow`; });
addEventListener('afterprint', () => { if (open) { st.flat = wasFlat; show(); } document.title = 'QuiltFlow'; });
window.claude?.use?.('downloads').then(d => { downloads = d; $('save').hidden = !d; $('share').hidden = !d || !ideas.length; }).catch(() => {});

let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW && F.length) { lastW = innerWidth; clearTimeout(st.t); st.t = setTimeout(() => { delete st.t; render(); drawPhoto(); }, 200); } });

(async () => {
  const back = new URLSearchParams(location.search), paid = till.on() && (back.has('paid') || back.has('customer_session_token'));
  if (paid) try { history.replaceState(null, '', location.pathname); } catch { /* not allowed in some frames */ }   // the token must not stay in the address
  const old = store.get();
  try {
    if (!old?.frames) throw 0;
    photo = toCanvas(await loadImg(old.src || SAMPLE_PHOTO)); Object.assign(chosen, old.sets); Object.assign(st, old, { sets: chosen }); $('scale').value = st.scale; refresh();
  } catch { await openPhoto(SAMPLE_PHOTO, false); }
  const own = document.documentElement.dataset.stock;   // pages for one kind of fabric, see tools/pages.js
  if (own && own !== st.stock) { st.stock = own; refresh(); }
  if (paid) afterPayment(back.get('customer_session_token')); else { route(); till.recheck().then(() => { if (open && !$('sew').hidden && till.locked()) show(); }); }
  hearts = await vault.get('hearts').catch(() => null) || []; hearts.forEach(h => { if (!h.stock) { h.stock = 'jelly'; const k = JSON.parse(h.key); k.splice(1, 0, 'jelly'); h.key = JSON.stringify(k); } });   // saved before other precuts were added
  if (hearts.length) { stale = true; if (open) heartButton(); else render(); }
  account.start(signedIn).catch(() => { /* offline */ });
})();

// ---------- on the published site: works offline and can be added to the home screen ----------
if (document.querySelector('link[rel=manifest]') && !matchMedia('(display-mode:standalone)').matches && !navigator.standalone) {
  const box = $('install');
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    const b = Object.assign(document.createElement('button'), { textContent: 'Add QuiltFlow to my home screen', onclick: async () => { e.prompt(); await e.userChoice; box.hidden = true; } });
    box.replaceChildren(b); box.hidden = false;
  });
  if (/iPhone|iPad/.test(navigator.userAgent)) { box.textContent = 'To keep QuiltFlow on your phone, open the Share menu and choose Add to Home Screen.'; box.hidden = false; }
}
if (document.querySelector('link[rel=manifest]')) navigator.serviceWorker?.register('sw.js').catch(() => {});
}
