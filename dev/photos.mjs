// npm run photos: gets the photos for Who Da Contri? and IPL HAWA, as listed in site/contri/questions.js and dev/faces.js. Run it after a change
// to one of those lists. Only what is new or has another cut is fetched. For Who Da Contri? it makes, and removes what is no longer used:
//   site/contri/img/       the photos, cut and made small. Their names say nothing about what is on them
//   site/contri/photos.js  which photo belongs to which country, and the colored squares that are shown while a picture is still hidden
//   site/contri/credits.html  who took each photo, its license and where it's from, which the licenses ask for
//   dev/photos.json        the same as data, for this script and the tests
// A photo must be in the public domain or have a CC0, CC BY or CC BY-SA license. With any other, the script stops.
// For IPL HAWA it makes the same, in site/hawa/ and dev/faces.json: three parts of one photo of each cricketer. See the end of this file.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(ROOT, ...p);
const COUNTRIES = createRequire(import.meta.url)(at('site/contri/questions.js'));
const IMG = at('site/contri/img'), RECORD = at('dev/photos.json'), CACHE = at('node_modules/.cache/who-what-photos');
const KINDS = [{ w: 640, h: 800 }, { w: 640, h: 480 }, { w: 640, h: 480 }];      // the person stands, the food and the thing lie. site/contri/index.html counts on 4:5 and 4:3
const GRID = [8, 6];
const FREE = /^(public domain|cc0( 1\.0)?|cc by(-sa)? [1-4]\.\d( [a-z]{2,4})?)$/i;
const UA = 'quiz-photo-fetch/1.0', wait = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {                       // Commons asks to come back later when it is busy
  for (let k = 0; ; k++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }).then(async r => ({ ok: r.ok, status: r.status, headers: r.headers, body: r.ok && Buffer.from(await r.arrayBuffer()) })).catch(e => ({ ok: false, status: e.message }));      // the whole of it within half a minute
    if (r.ok) return r.body;
    if (k === 5 || r.status === 404) throw new Error(`${r.status} for ${url}`);
    const s = Math.max(2 ** (k + 1), Number(r.headers?.get('retry-after')) || 0); if (s > 60) throw new Error(`Wikimedia Commons asks to wait ${Math.ceil(s / 60)} minutes`);
    await wait(s * 1000);
  }
}
const plain = html => String(html || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/&#0?39;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function about(files, also) {             // size, address, photographer and license. also: one more license that is fine
  const out = {};
  for (let i = 0; i < files.length; i += 40) {
    const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1920', iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Attribution', titles: files.slice(i, i + 40).map(f => 'File:' + f).join('|') });
    const { query } = JSON.parse(await get('https://commons.wikimedia.org/w/api.php?' + q)), was = Object.fromEntries((query.normalized || []).map(n => [n.to, n.from]));
    for (const p of Object.values(query.pages)) {
      const f = (was[p.title] || p.title).slice(5), x = p.imageinfo?.[0]; if (!x) throw new Error('Not on Wikimedia Commons: ' + f);
      const m = k => plain(x.extmetadata[k]?.value), lic = m('LicenseShortName');
      if (!FREE.test(lic) && !(also && also.test(lic))) throw new Error(`${f} has the license “${lic}”, which isn't one of the allowed ones`);
      out[f] = { by: (m('Attribution') || m('Artist') || 'Unknown').slice(0, 120), lic, licUrl: /^https?:\/\/(creativecommons\.org|(www\.)?data\.gov\.in)\//.test(m('LicenseUrl')) ? m('LicenseUrl').replace(/^http:/, 'https:') : '', page: x.descriptionurl, url: x.width > 1920 ? x.thumburl : x.url };
    }
  }
  return out;
}
async function original(f, url) {
  const p = path.join(CACHE, createHash('sha1').update(f).digest('hex')); if (fs.existsSync(p)) return p;
  const b = await get(url); await sharp(b).metadata();      // a photo, not a page that says sorry
  fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(p, b); await wait(300); return p;
}
async function cut(file, [x, y, zoom], { w, h }, id) {
  const img = sharp(await sharp(file, { failOn: 'error' }).rotate().flatten({ background: '#fff' }).toColourspace('srgb').toBuffer()), m = await img.metadata();
  const cw = Math.min(m.width, m.height * w / h) / zoom, ch = cw * h / w, mid = (at, size, all) => Math.round(Math.min(all - size, Math.max(0, all * at / 100 - size / 2)));
  const small = await img.extract({ left: mid(x, cw, m.width), top: mid(y, ch, m.height), width: Math.floor(cw), height: Math.floor(ch) }).resize(Math.min(w, Math.round(cw)), Math.min(h, Math.round(ch)), { fit: 'fill' }).toBuffer();
  await sharp(small).webp({ quality: 76, effort: 6 }).toFile(path.join(IMG, id + '.webp'));
  return (await sharp(small).resize(...GRID, { fit: 'fill', kernel: 'cubic' }).removeAlpha().raw().toBuffer()).toString('hex');
}

const old = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD)) : {}, photos = {};
for (const c of COUNTRIES.ALL) c.pics.forEach((p, kind) => {
  const file = p.file.replace(/_/g, ' '), id = createHash('sha1').update([file, p.cut, kind].join()).digest('hex').slice(0, 10);
  if (photos[id]) throw new Error('Twice in the list: ' + file);
  photos[id] = { country: c.name, kind, t: p.t, file, cut: p.cut };
});
fs.mkdirSync(IMG, { recursive: true });
const ready = id => old[id]?.grid && fs.existsSync(path.join(IMG, id + '.webp')), todo = Object.keys(photos).filter(id => !ready(id));
const known = await about([...new Set(todo.map(id => photos[id].file))]);
let n = 0; const missing = [];
const next = async () => {
  for (let id; (id = todo.shift());) {
    const p = photos[id], { url, ...from } = known[p.file];
    try { Object.assign(p, from, { grid: await cut(await original(p.file, url), p.cut, KINDS[p.kind], id) }); console.log(`${++n}. ${p.country}: ${p.t}`); }
    catch (e) { missing.push(`${p.country}: ${p.t}. ${e.message}`); }
  }
};
await Promise.all([next(), next(), next()]);
for (const [id, p] of Object.entries(photos)) if (!p.grid && ready(id)) { const { by, lic, licUrl, page, grid } = old[id]; Object.assign(p, { by, lic, licUrl, page, grid }); }
fs.writeFileSync(RECORD, JSON.stringify(Object.fromEntries(Object.entries(photos).filter(([, p]) => p.grid)), null, 1) + '\n');
if (missing.length) { console.log(`\nNot there yet:\n  ${missing.join('\n  ')}\nThe others are saved. Run npm run photos again later for the rest.`); process.exit(1); }
for (const f of fs.readdirSync(IMG)) if (f.endsWith('.webp') && !photos[f.slice(0, -5)]) fs.unlinkSync(path.join(IMG, f));

const of = (c, kind) => Object.entries(photos).find(([, p]) => p.country === c.name && p.kind === kind);
fs.writeFileSync(at('site/contri/photos.js'), `// Made by npm run photos, so don't edit it. For each country its three photos in img/, and for the food and the thing the ${GRID.join(' x ')} colored squares
// that stand in for it while it's hidden, as RGB in hex.
const PHOTOS = {
${COUNTRIES.ALL.map(c => `  ${JSON.stringify(c.name)}: [${[0, 1, 2].map(k => { const [id, p] = of(c, k); return k ? `['${id}','${p.grid}']` : `['${id}']`; }).join(', ')}]`).join(',\n')}
};
if (typeof module!=='undefined') module.exports=PHOTOS;
`);
fs.writeFileSync(at('site/contri/credits.html'), `<!DOCTYPE html>
<!-- Made by npm run photos, so don't edit it -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Photo credits · Who Da Contri? · Who What</title>
<meta name="description" content="Who took the photos in Who Da Contri?, and their licenses.">
<link rel="stylesheet" href="../fonts/fonts.css">
<link rel="stylesheet" href="../shared.css">
<style>
:root{--own:#00796b;--dots:#0f9384}
body{display:block;height:auto;overflow:auto}
main{max-width:1000px;margin:0 auto;padding:24px 16px 48px}
h1{color:#fff;text-shadow:3px 3px 0 #000;font-size:clamp(36px,6vw,60px)}
.panel{margin-top:20px}
ul{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:12px}
li{overflow-wrap:anywhere;line-height:1.4}
li b{display:block}
a{color:#0b5c9e}
main>.btn{color:#111}
</style>
</head>
<body>
<main>
<h1>Photo credits</h1>
<section class="panel"><p style="margin:0">The photos in Who Da Contri? are from Wikimedia Commons. They were cut and made smaller for the game, and nothing else on them was changed. Our versions have the same license as the originals. The people on them have nothing to do with this game.</p>
<p class="note">This list gives the answers away.</p></section>
${COUNTRIES.ALL.map(c => `<section class="panel"><h2>${esc(c.name)}</h2><ul>${[0, 1, 2].map(k => { const [, p] = of(c, k); return `<li><b>${esc(p.t)}</b><a href="${esc(p.page)}" rel="noopener">${esc(p.file)}</a> by ${esc(p.by)}, ${p.licUrl ? `<a href="${esc(p.licUrl)}" rel="noopener license">${esc(p.lic)}</a>` : esc(p.lic)}</li>`; }).join('')}</ul></section>`).join('\n')}
</main>
</body>
</html>
`);
const kb = fs.readdirSync(IMG).reduce((s, f) => s + fs.statSync(path.join(IMG, f)).size, 0) / 1024;
console.log(`${n} new. ${Object.keys(photos).length} photos, ${(kb / 1024).toFixed(1)} MB in all.`);

/* ---------- IPL HAWA: one photo of each cricketer, cut three times ----------
   dev/faces.js says where each photo is from and where to cut it. This makes site/hawa/img, photos.js and credits.html, and dev/faces.json.
   A photo from Wikimedia Commons needs one of the licenses above, or GODL-India, the Indian government's open license for what its offices
   publish. A photo from anywhere else belongs to someone, who has to say yes. `npm run photos -- cleared` leaves out the ones without a yes. */
const FACES = createRequire(import.meta.url)(at('dev/faces.js')), CRICKETERS = createRequire(import.meta.url)(at('site/hawa/questions.js'));
const HIMG = at('site/hawa/img'), HRECORD = at('dev/faces.json'), CLEARED = process.argv.includes('cleared');
const PARTS = [{ w: 720, ar: 3 }, { w: 720, ar: 3 }, { w: 640, ar: .8 }];      // his eyes, his lips and his face, in the order they are shown. site/hawa/index.html counts on 3:1 and 4:5
async function part(file, [x, y, w], { w: most, ar }, id) {        // x, y: the middle of the cut, w: its width, all in percent of the photo. Never made larger than it is
  const img = sharp(await sharp(file, { failOn: 'error' }).rotate().flatten({ background: '#fff' }).toColourspace('srgb').toBuffer()), m = await img.metadata();
  const cw = Math.min(m.width * w / 100, m.width, m.height * ar), ch = cw / ar, mid = (at, size, all) => Math.round(Math.min(all - size, Math.max(0, all * at / 100 - size / 2))), out = Math.min(most, Math.floor(cw));
  await img.extract({ left: mid(x, cw, m.width), top: mid(y, ch, m.height), width: Math.floor(cw), height: Math.floor(ch) }).resize(out, Math.round(out / ar), { fit: 'fill' }).webp({ quality: 80, effort: 6 }).toFile(path.join(HIMG, id + '.webp'));
  return out;
}
const was = fs.existsSync(HRECORD) ? JSON.parse(fs.readFileSync(HRECORD)) : {}, faces = {};
for (const [name, from, ...cuts] of FACES) {
  if (!CRICKETERS.find(name)) throw new Error(`${name} is in dev/faces.js, but not in site/hawa/questions.js`);
  const src = typeof from === 'string' ? { file: from.replace(/_/g, ' ') } : { url: from.url, page: from.page, by: from.by, ok: !!from.ok };
  if (cuts.length !== 3 || (!src.file && !(/^https:\/\//.test(src.url) && /^https:\/\//.test(src.page) && src.by))) throw new Error(`${name}: a line in dev/faces.js needs a photo and three cuts`);
  if (CLEARED && !src.file && !src.ok) continue;
  cuts.forEach((cut, k) => {
    const id = createHash('sha1').update([src.file || src.url, cut, k].join()).digest('hex').slice(0, 10);
    if (faces[id] || Object.values(faces).some(p => p.name === name && p.part === k)) throw new Error('Twice in dev/faces.js: ' + name);
    faces[id] = { name, part: k, ...src, cut };
  });
}
fs.mkdirSync(HIMG, { recursive: true });
const done = id => was[id]?.w && fs.existsSync(path.join(HIMG, id + '.webp')), left = Object.keys(faces).filter(id => !done(id));
const commons = await about([...new Set(left.map(id => faces[id].file).filter(Boolean))], /^godl-india$/i);
let made = 0; const late = [];
const names = [...new Set(left.map(id => faces[id].name))];
const more = async () => {                      // one cricketer at a time, so that his photo is fetched once for its three parts
  for (let name; (name = names.shift());) for (const id of left.filter(id => faces[id].name === name)) {
    const p = faces[id], { url, ...from } = p.file ? commons[p.file] : { url: p.url };
    try { Object.assign(p, from, { w: await part(await original(p.file || p.url, url), p.cut, PARTS[p.part], id) }); made++; }
    catch (e) { late.push(`${p.name}. ${e.message}`); break; }
  }
};
await Promise.all([more(), more()]);
for (const [id, p] of Object.entries(faces)) if (!p.w && done(id)) { const { by, lic, licUrl, page, w } = was[id]; Object.assign(p, p.file ? { by, lic, licUrl, page, w } : { w }); }
fs.writeFileSync(HRECORD, JSON.stringify(Object.fromEntries(Object.entries(faces).filter(([, p]) => p.w)), null, 1) + '\n');
if (late.length) { console.log(`\nNot there yet:\n  ${[...new Set(late)].join('\n  ')}\nThe others are saved. Run npm run photos again later for the rest.`); process.exit(1); }
for (const f of fs.readdirSync(HIMG)) if (f.endsWith('.webp') && !faces[f.slice(0, -5)]) fs.unlinkSync(path.join(HIMG, f));

const shown = CRICKETERS.ALL.filter(c => Object.values(faces).some(p => p.name === c.name)), parts = c => [0, 1, 2].map(k => Object.entries(faces).find(([, p]) => p.name === c.name && p.part === k)), one = c => parts(c)[2][1];
fs.writeFileSync(at('site/hawa/photos.js'), `// Made by npm run photos from dev/faces.js, so don't edit it. For each cricketer who has a photo: its three parts in img/ (his eyes, his lips and
// his face), the page the photo is from, whose it is, and its license.
const PHOTOS = {
${shown.map(c => `  ${JSON.stringify(c.name)}: [[${parts(c).map(([id]) => `'${id}'`).join(',')}], ${JSON.stringify(one(c).page)}, ${JSON.stringify(one(c).by)}, ${JSON.stringify(one(c).lic || '')}]`).join(',\n')}
};
if (typeof module!=='undefined') module.exports=PHOTOS;
`);
const others = shown.some(c => !one(c).file);
fs.writeFileSync(at('site/hawa/credits.html'), `<!DOCTYPE html>
<!-- Made by npm run photos, so don't edit it -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Photo credits · IPL HAWA · Who What</title>
<meta name="description" content="Where the photos in IPL HAWA are from, who took them, and their licenses.">
<link rel="stylesheet" href="../fonts/fonts.css">
<link rel="stylesheet" href="../shared.css">
<style>
:root{--own:#c2410c;--dots:#d95a22}
body{display:block;height:auto;overflow:auto}
main{max-width:1000px;margin:0 auto;padding:24px 16px 48px}
h1{color:#fff;text-shadow:3px 3px 0 #000;font-size:clamp(36px,6vw,60px)}
.panel{margin-top:20px}
ul{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:12px}
li{overflow-wrap:anywhere;line-height:1.4}
li b{display:block}
a{color:#0b5c9e}
</style>
</head>
<body>
<main>
<h1>Photo credits</h1>
<section class="panel"><p style="margin:0">The photos in IPL HAWA were cut and made smaller for the game, and nothing else on them was changed. ${others ? 'Most are' : 'They are'} from Wikimedia Commons, under the license named beside each one, and our versions have the same license.${others ? ' The others belong to the owners named beside them.' : ''} The players on them have nothing to do with this game.</p>
<p class="note">This list gives the answers away.</p></section>
<section class="panel"><ul>${shown.map(c => { const p = one(c); return `<li><b>${esc(c.name)}</b><a href="${esc(p.page)}" rel="noopener">${esc(p.file || new URL(p.page).hostname)}</a> ${p.file ? `by ${esc(p.by)}, ${p.licUrl ? `<a href="${esc(p.licUrl)}" rel="noopener license">${esc(p.lic)}</a>` : esc(p.lic)}` : `© ${esc(p.by)}${p.ok ? ', used with permission' : ''}`}</li>`; }).join('')}</ul></section>
</main>
</body>
</html>
`);
const hkb = fs.readdirSync(HIMG).reduce((s, f) => s + fs.statSync(path.join(HIMG, f)).size, 0) / 1024, ask = shown.filter(c => !one(c).file && !one(c).ok).map(c => c.name);
console.log(`IPL HAWA: ${made} new. ${shown.length} cricketers have a photo, ${(hkb / 1024).toFixed(1)} MB in all.${ask.length ? ` Still without a yes from the owner: ${ask.join(', ')}.` : ''}`);
