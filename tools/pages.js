// Builds the published site in _site: the app itself and pages for common searches. Run: node tools/pages.js
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const SITE = 'https://elenaku.github.io/QuiltFlow/', src = path.join(__dirname, '../jelly-roll-quilts'), out = path.join(__dirname, '../_site');

// One app page for each kind of fabric: file, link text, title, heading, first line, description, fabric kind
const APPS = [
  ['', 'Jelly Roll quilts', 'QuiltFlow: see your fabrics as quilts'],
  ['jelly-roll-quilt-generator.html', 'Jelly Roll generator', 'Jelly Roll Quilt Generator: 152 quilts from your fabrics', 'Jelly Roll quilt generator', 'Upload a photo of your Jelly Roll and see it sewn into 152 different quilts, each with a sewing pattern.', 'Free Jelly Roll quilt generator. Upload a photo of your strips, preview 152 quilts in your own fabrics, choose the size and print the sewing pattern.', 'jelly'],
  ['charm-pack-quilts.html', 'Charm Pack', 'Charm Pack Quilt Ideas from your own fabrics', 'Charm Pack quilt ideas', 'Upload a photo of your Charm Pack and see the quilts you could make from its 5 in squares.', 'Upload a photo of your Charm Pack and preview quilts made from its 5 inch squares, with sizes, cutting diagrams and printable instructions.', 'charm'],
  ['layer-cake-quilts.html', 'Layer Cake', 'Layer Cake Quilt Ideas from your own fabrics', 'Layer Cake quilt ideas', 'Upload a photo of your Layer Cake and see the quilts you could make from its 10 in squares.', 'Upload a photo of your Layer Cake and preview quilts made from its 10 inch squares, with sizes, cutting diagrams and printable instructions.', 'cake'],
  ['fat-quarter-quilts.html', 'Fat Quarters', 'Fat Quarter Quilt Ideas from your own fabrics', 'Fat Quarter quilt ideas', 'Upload a photo of your Fat Quarters and see the quilts you could make from them.', 'Upload a photo of your Fat Quarters and preview quilts made from them, with sizes, cutting diagrams and printable instructions.', 'fat'],
];
const CALC = ['jelly-roll-quilt-calculator.html', 'Jelly Roll calculator'];

const swap = (text, from, to) => { if (text.split(from).length !== 2) throw Error(`Expected once: ${from}`); return text.replace(from, () => to); };
const footer = own => `<footer class="in more">${[...APPS.map(a => a.slice(0, 2)), CALC].filter(([file]) => file !== own).map(([file, name]) => `<a href="./${file}">${name}</a>`).join(' ')}</footer>`;
const FOOT = 'footer.more{display:flex;flex-wrap:wrap;gap:4px 22px;padding-block:28px 40px;font-size:15px}footer.more a{color:var(--mut);line-height:44px}@media print{footer.more{display:none}}';
const head = file => `<link rel="canonical" href="${SITE}${file}"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/192.png"><link rel="apple-touch-icon" href="icons/180.png"><meta name="theme-color" content="#faf8f3"><meta name="apple-mobile-web-app-title" content="QuiltFlow">`;

fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true });
const index = fs.readFileSync(path.join(src, 'index.html'), 'utf8'), description = index.match(/<meta name="description" content="([^"]*)">/)[1];
const H1 = index.match(/<h1>.*?<\/h1><p>.*?<\/p>/)[0];
for (const [file, , title, h1, first, about, stock] of APPS) {
  let page = swap(index, '<title>QuiltFlow</title>', `<title>${title}</title>${head(file)}`);
  page = swap(swap(page, '</style>', `${FOOT}\n</style>`), '<script src="sample.js">', `${footer(file)}\n<script src="sample.js">`);
  if (file) {
    page = swap(swap(page, H1, `<h1>${h1}</h1><p>${first}</p>`), description, about);
    page = swap(page, '<html lang="en">', `<html lang="en" data-stock="${stock}">`);
  }
  fs.writeFileSync(path.join(out, file || 'index.html'), page);
}

// ---------- calculator ----------
const box = vm.createContext({});
const { QUILTS, amounts, amountRows, link } = vm.runInContext(`${['engine.js', 'sew.js', 'families.js', 'calculator.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n')}\n({ QUILTS, amounts, amountRows, link })`, box);
const bySize = QUILTS.map(([, w, h]) => amounts(w, h)), start = 2;
const base = index.slice(index.indexOf('<style>') + 7, index.indexOf('@media print{'));
fs.writeFileSync(path.join(out, CALC[0]), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Jelly Roll Quilt Calculator: rolls, background and backing</title>${head(CALC[0])}
<meta name="description" content="How many Jelly Rolls do you need? Enter the quilt size and see the strips, rolls, background, binding and backing for ${bySize[0].length} popular patterns.">
<meta name="viewport" content="width=device-width,initial-scale=1">
${index.match(/<link rel="stylesheet"[^>]*>/)[0]}
<style>${base}
${FOOT}
main{padding-bottom:20px}main h1{margin:22px 0 10px}main h2{margin:44px 0 8px}.lead{margin-bottom:18px}.wide{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px}th,td{padding:10px 14px 10px 0;text-align:left;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums;white-space:nowrap}tbody th{white-space:normal;min-width:120px}.fine+p{margin-top:18px}thead th{color:var(--mut);font-weight:500;font-size:14px}tbody th{font-weight:600}a{color:inherit}.row{margin-bottom:14px}#note{color:var(--hot);min-height:24px}
</style></head><body>
<header class="in top"><a class="logo" href="./">QuiltFlow</a></header>
<main class="in"><h1>Jelly Roll quilt calculator</h1>
<p class="lead">Enter the size of your quilt and see how much fabric each pattern takes. One roll is 40 strips, 2½ × 42 in.</p>
<div class="row"><label>Quilt <select id="preset"><option value="">Own size</option>${QUILTS.map(([name, w, h], i) => `<option value="${i}"${i === start ? ' selected' : ''}>${name}, ${w} × ${h} in</option>`).join('')}</select></label>
<label>Width <input class="num" id="w" type="number" min="10" max="120" value="${QUILTS[start][1]}"> in</label><label>Length <input class="num" id="h" type="number" min="10" max="120" value="${QUILTS[start][2]}"> in</label></div><p id="note" role="status"></p>
<div class="wide"><table><thead><tr><th>Pattern</th><th>Finished size</th><th>Jelly Rolls</th><th>Strips you cut</th><th>Background or border</th><th>Binding strips</th><th>Backing, 42 in wide</th></tr></thead><tbody id="amounts">${amountRows(QUILTS[start][1], QUILTS[start][2])}</tbody></table></div>
<p class="fine">The finished size is the largest one that fits inside yours. Background and backing are rounded up to a quarter yard. Binding strips are 2½ in wide.</p>
<p><a class="btn hot" href="./">See these quilts in your own fabrics</a></p>
<h2>How many Jelly Rolls do I need?</h2><p class="lead">Rolls for each pattern and quilt size.</p>
<div class="wide"><table><thead><tr><th>Pattern</th>${QUILTS.map(([name, w, h]) => `<th>${name}, ${w} × ${h} in</th>`).join('')}</tr></thead><tbody>${bySize[0].map((r, i) => `<tr>${link(r)}${bySize.map(s => `<td>${s[i].rolls || 'too small'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
</main>
${footer(CALC[0])}
<script src="engine.js"></script><script src="sew.js"></script><script src="families.js"></script><script src="calculator.js"></script>
</body></html>
`);

fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...APPS, CALC].map(([file]) => `<url><loc>${SITE}${file}</loc></url>`).join('\n')}\n</urlset>\n`);

// ---------- phone app: manifest and offline copy ----------
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({
  name: 'QuiltFlow', short_name: 'QuiltFlow', description, id: './', start_url: './', scope: './', display: 'standalone', background_color: '#faf8f3', theme_color: '#faf8f3',
  icons: [192, 512].flatMap(n => ['any', 'maskable'].map(purpose => ({ src: `icons/${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))),
}));
const files = fs.readdirSync(out).filter(f => /\.(html|js|webmanifest)$/.test(f) && f !== 'sw.js' && f !== 'index.html').sort(), hash = crypto.createHash('sha256');
for (const f of ['index.html', ...files]) hash.update(fs.readFileSync(path.join(out, f)));
fs.writeFileSync(path.join(out, 'sw.js'), swap(swap(fs.readFileSync(path.join(src, 'sw.js'), 'utf8'), "'VERSION'", `'${hash.digest('hex').slice(0, 12)}'`), '[/* FILES */]', JSON.stringify(['./', ...files])));
console.log(`${APPS.length + 1} pages in _site`);
