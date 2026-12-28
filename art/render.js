/* node art/render.js [names...]  -> art/out/*.webp  */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const Q = { milky: .6 };
(async () => {
  const b = await chromium.launch(), names = process.argv.slice(2);
  const src = fs.readFileSync(path.join(__dirname, 'paint.js'), 'utf8'), all = names.length ? names : ['hills', 'village', 'xmas', 'snowman', 'santa', 'moon', 'milky'];
  await Promise.all(all.map(async n => {
    const p = await b.newPage(); p.on('pageerror', e => console.error(n, e.message)); await p.addScriptTag({ content: src });
    const r = await p.evaluate(([n, q]) => ART[n]().toDataURL('image/webp', q), [n, Q[n] || .82]);
    const f = path.join(__dirname, 'out', `${n}.webp`), d = Buffer.from(r.split(',')[1], 'base64'); fs.writeFileSync(f, d); console.log(f, d.length);
  }));
  await b.close();
})();
