/* node art/render.js [names...]  -> art/out/*.webp (large for the big screen, small for the phones) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const SMALL = { hills: 1100, village: 1300, xmas: 260, snowman: 130, santa: 360, wall: 640, tree: 110, treesnow: 110, moon: 220, milky: 600 }, Q = { wall: .74, milky: .6 };
(async () => {
  const b = await chromium.launch(), names = process.argv.slice(2);
  const src = fs.readFileSync(path.join(__dirname, 'paint.js'), 'utf8'), all = names.length ? names : ['hills', 'village', 'xmas', 'snowman', 'santa', 'wall', 'tree', 'treesnow', 'moon', 'milky'];
  await Promise.all(all.map(async n => {
    const p = await b.newPage(); p.on('pageerror', e => console.error(n, e.message)); await p.addScriptTag({ content: src });
    const r = await p.evaluate(([n, s, q]) => { const c = ART[n](), o = { big: c.toDataURL('image/webp', q) }; if (s) { const k = document.createElement('canvas'); k.width = s; k.height = Math.round(c.height * s / c.width); const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, k.width, k.height); o.small = k.toDataURL('image/webp', q * .92); } return o; }, [n, SMALL[n], Q[n] || .82]);
    for (const k in r) { const f = path.join(__dirname, 'out', `${n}.${k}.webp`), d = Buffer.from(r[k].split(',')[1], 'base64'); fs.writeFileSync(f, d); console.log(f, d.length); }
  }));
  await b.close();
})();
