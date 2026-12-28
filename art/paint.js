/* Offline painter for the game's artwork. Runs in a browser page (see render.js): heightmap -> light, shadow, snow, forest -> webp. */
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mixn = (a, b, k) => a + (b - a) * k, sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const PM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
function reseed(s) { seed = s; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++)PM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = i / 256 * 6.28318; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
let DX = 0, DY = 0; /* derivatives of the last noise() */
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), du = 30 * fx * fx * (fx * (fx - 2) + 1), dv = 30 * fy * fy * (fy * (fy - 2) + 1);
  const a = PM[PM[X] + Y], b = PM[PM[X + 1] + Y], c = PM[PM[X] + Y + 1], d = PM[PM[X + 1] + Y + 1];
  const va = GX[a] * fx + GY[a] * fy, vb = GX[b] * (fx - 1) + GY[b] * fy, vc = GX[c] * fx + GY[c] * (fy - 1), vd = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const k = va - vb - vc + vd;
  DX = GX[a] + u * (GX[b] - GX[a]) + v * (GX[c] - GX[a]) + u * v * (GX[a] - GX[b] - GX[c] + GX[d]) + du * (vb - va + v * k);
  DY = GY[a] + u * (GY[b] - GY[a]) + v * (GY[c] - GY[a]) + u * v * (GY[a] - GY[b] - GY[c] + GY[d]) + dv * (vc - va + u * k);
  return va + u * (vb - va) + v * (vc - va) + u * v * k;
}
const fbm = (x, y, o = 5) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; a *= .5; } return s; };
/* mountain noise: slopes stay smooth, crests stay sharp */
const erode = (x, y, o = 8) => { let s = 0, a = .55, gx = 0, gy = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x, y)) * 1.9, q = DX * DX + DY * DY; gx += DX * a; gy += DY * a; s += a * n / (1 + .9 * (gx * gx + gy * gy)); const t = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = t; a *= .47; } return s; };
const hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)), mix3 = (a, b, k) => [mixn(a[0], b[0], k), mixn(a[1], b[1], k), mixn(a[2], b[2], k)];
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* blocky rock: every cell is a tilted facet, with a crack between cells */
const facet = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, t = 0; for (let j = -1; j < 2; j++)for (let i = -1; i < 2; i++) { const h = PM[PM[(xi + i) & 255] + ((yi + j) & 255)], a = xi + i + .5 + GX[h] * .42 - x, b = yi + j + .5 + GY[h] * .42 - y, d = a * a + b * b; if (d < d1) { d2 = d1; d1 = d; t = -(GX[PM[h]] * a + GY[PM[h]] * b) + PM[h + 7] / 255 * .7; } else if (d < d2) d2 = d; } return [t, Math.sqrt(d2) - Math.sqrt(d1)]; };

/* one conifer, drawn branch by branch */
function conifer(s, snow, col = ['#0b2f3b', '#1f6a5f', '#58b79a']) {
  const c = cv(Math.ceil(s * .62), Math.ceil(s * 1.04)), g = c.getContext('2d'), X = c.width / 2, n = 9 + (rnd() * 3 | 0);
  g.fillStyle = '#2b1d1c'; g.fillRect(X - s * .018, s * .84, s * .036, s * .18);
  for (let i = n; i >= 0; i--) {
    const k = i / n, y = s * (.05 + .84 * k), w = s * (.025 + .27 * k ** .85) * (.86 + rnd() * .28), d = s * (.09 + .055 * k);
    const tiers = 7 + (k * 7 | 0);
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath(); g.moveTo(X, y - d * 1.0);
      const pts = []; for (let j = 0; j <= tiers; j++) { const u = j / tiers * 2 - 1, r = (j % 2 ? 1 : .72) * (.9 + rnd() * .2); pts.push([X + u * w * (pass ? .82 : 1), y + d * (.62 - .5 * u * u) * r + (j % 2 ? d * .28 : 0)]); }
      g.lineTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath();
      const l = g.createLinearGradient(X - w, y - d, X + w, y + d * .4); l.addColorStop(0, col[2]); l.addColorStop(.42, col[1]); l.addColorStop(1, col[0]);
      g.globalAlpha = pass ? .55 : 1; g.fillStyle = pass ? l : col[0]; g.fill(); g.globalAlpha = 1;
    }
    if (snow && k > .04) { g.fillStyle = '#eaf3ff'; const m = 3 + (k * 4 | 0); for (let j = 0; j < m; j++) { const u = (j + .5) / m * 2 - 1 + (rnd() - .5) * .2; if (rnd() > snow) continue; g.globalAlpha = u < .2 ? .95 : .5; g.beginPath(); g.ellipse(X + u * w * .74, y + d * (.2 - .38 * u * u), w * .2 + s * .008, d * .15, u * .5, 0, 7); g.fill(); } g.globalAlpha = 1; }
  }
  return c;
}

/* Heightmap seen from the front. o: {w,h (final px), ss, X (world width), D (world depth), rows, tilt, base (screen y of height 0, world units), height(x,d), albedo(x,d,h,slope,ao), light, amb, sun, sky, fog(h,d,col), trees} */
function terrain(o) {
  const C = o.w * o.ss, R = o.rows, u = o.X / C, v = o.D / R, H = new Float32Array(C * R);
  for (let j = 0; j < R; j++)for (let i = 0; i < C; i++)H[j * C + i] = o.height(i * u, j * v);
  /* wide blur of the heights = cheap ambient occlusion */
  const bl = (S, r) => { const T = new Float32Array(C * R), Q = new Float32Array(C * R); for (let j = 0; j < R; j++) { let s = 0; for (let i = -r; i <= r; i++)s += S[j * C + cl(i, 0, C - 1)]; for (let i = 0; i < C; i++) { T[j * C + i] = s / (2 * r + 1); s += S[j * C + Math.min(C - 1, i + r + 1)] - S[j * C + Math.max(0, i - r)]; } } const rr = Math.max(1, Math.round(r * u / v)); for (let i = 0; i < C; i++) { let s = 0; for (let j = -rr; j <= rr; j++)s += T[cl(j, 0, R - 1) * C + i]; for (let j = 0; j < R; j++) { Q[j * C + i] = s / (2 * rr + 1); s += T[Math.min(R - 1, j + rr + 1) * C + i] - T[Math.max(0, j - rr) * C + i]; } } return Q; };
  const B1 = bl(H, Math.round(o.X * .012 / u)), B2 = bl(H, Math.round(o.X * .04 / u));
  const [lx, ly, ld] = o.light, col = new Uint8ClampedArray(C * R * 3), Wd = o.X;
  for (let j = 0; j < R; j++)for (let i = 0; i < C; i++) {
    const p = j * C + i, h = H[p], hx = (H[j * C + Math.min(C - 1, i + 1)] - H[j * C + Math.max(0, i - 1)]) / (2 * u), hd = (H[Math.min(R - 1, j + 1) * C + i] - H[Math.max(0, j - 1) * C + i]) / (2 * v), l = 1 / Math.hypot(hx, 1, hd);
    let dif = cl((-hx * lx + ly - hd * ld) * l), sh = 1;
    if (dif > 0) { const st = Wd * .004; for (let k = 1, t = st; k < 34; k++, t += st * (1 + k * .06)) { const a = i + lx * t / u | 0, b = j + ld * t / v | 0; if (a < 0 || b < 0 || a >= C || b >= R) break; const e = H[b * C + a] - h - ly * t; if (e > 0) { sh = Math.min(sh, 1 - cl(e / (t * .12 + .01))); if (sh <= 0) break; } } }
    const ao = cl(1 + (h - B1[p]) / (Wd * .011) * .55) * cl(1 + (h - B2[p]) / (Wd * .05) * .6), aoc = cl(.25 + .75 * Math.min(1.25, ao)), a = o.albedo(i * u, j * v, h, 1 - l, ao), up = .5 + .5 * l;
    for (let k = 0; k < 3; k++) { let c = a[k] * (o.amb[k] * aoc * up + o.sun[k] * dif * sh * (.55 + .45 * aoc)); col[p * 3 + k] = 255 * (1 - Math.exp(-c / 255 * 1.35)); }
    if (o.fog) { const f = o.fog(i * u, j * v, h, [col[p * 3], col[p * 3 + 1], col[p * 3 + 2]]); col[p * 3] = f[0]; col[p * 3 + 1] = f[1]; col[p * 3 + 2] = f[2]; }
  }
  const SH = o.h * o.ss, out = new ImageData(C, SH), px = out.data, sy = (j, i) => (o.base - H[j * C + i] - j * v * o.tilt) / u;
  const kinds = o.trees ? [...Array(7)].map((_, k) => conifer(180, o.trees.snow > k / 7 ? .8 : 0, o.trees.col)) : [], cache = new Map();
  const sprite = (k, s) => { const q = k + ':' + s; if (!cache.has(q)) { const src = kinds[k], c = cv(Math.max(1, Math.round(src.width * s / 180)), Math.max(1, Math.round(src.height * s / 180))), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); cache.set(q, g.getImageData(0, 0, c.width, c.height)); } return cache.get(q); };
  const T = o.trees ? [...Array(o.trees.n)].map(() => [rnd() * o.X, rnd() * o.D, rnd()]).filter(t => t[2] < o.trees.where(t[0], t[1], H[Math.min(R - 1, t[1] / v | 0) * C + Math.min(C - 1, t[0] / u | 0)])).sort((a, b) => b[1] - a[1]) : []; let ti = 0;
  for (let j = R - 1; j > 0; j--) {
    for (let i = 0; i < C; i++) { const a = sy(j, i), b = sy(j - 1, i), y0 = Math.max(0, Math.floor(a)), y1 = Math.min(SH - 1, Math.ceil(b)); if (b < a) continue; const p = j * C + i, n = p - C; for (let y = y0; y <= y1; y++) { const k = cl((y - a) / (b - a + 1e-6)), q = (y * C + i) * 4; px[q] = mixn(col[p * 3], col[n * 3], k); px[q + 1] = mixn(col[p * 3 + 1], col[n * 3 + 1], k); px[q + 2] = mixn(col[p * 3 + 2], col[n * 3 + 2], k); px[q + 3] = 255; } }
    while (ti < T.length && T[ti][1] >= j * v) {
      const t = T[ti++], i = cl(t[0] / u | 0, 0, C - 1), p = j * C + i, s = Math.max(6, Math.round(o.trees.size(t[1], H[p]) * (.7 + rnd() * .6) / u)), sp = sprite(o.trees.high ? (H[p] + rnd() * 90 > o.trees.high ? rnd() * 4 | 0 : 4 + (rnd() * 3 | 0)) : rnd() * 7 | 0, s), x0 = i - (sp.width >> 1), y0 = Math.round(sy(j, i)) - sp.height + 2;
      const lum = cl((col[p * 3] + col[p * 3 + 1] + col[p * 3 + 2]) / o.trees.lum, .45, 1.15), f = o.fog ? o.fog(t[0], t[1], H[p], null) : 0;
      for (let y = 0; y < sp.height; y++) { const Y = y + y0; if (Y < 0 || Y >= SH) continue; for (let x = 0; x < sp.width; x++) { const Xx = x + x0, q = (y * sp.width + x) * 4, al = sp.data[q + 3] / 255; if (!al || Xx < 0 || Xx >= C) continue; const r = (Y * C + Xx) * 4, e = px[r + 3] / 255, oa = al + e * (1 - al); for (let k = 0; k < 3; k++) { const s1 = mixn(sp.data[q + k] * lum, o.fogc ? o.fogc[k] : 0, f || 0); px[r + k] = (s1 * al + px[r + k] * e * (1 - al)) / oa; } px[r + 3] = oa * 255; } }
    }
  }
  const big = cv(C, SH); big.getContext('2d').putImageData(out, 0, 0); const c = cv(o.w, o.h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, o.w, o.h); return { c, sy: (x, d) => sy(cl(d / v | 0, 0, R - 1), cl(x / u | 0, 0, C - 1)) / o.ss, H: (x, d) => H[cl(d / v | 0, 0, R - 1) * C + cl(x / u | 0, 0, C - 1)] };
}
const SNOW = hex('#f3f7ff'), ROCK = hex('#6f7fae'), ROCK2 = hex('#4a5688'), GRASS = hex('#2f8f78'), GRASS2 = hex('#1f6b66');

const ART = {
  /* Qornet es-Sawda with the coast of Amchit, 600x900 like the SVG drawn over it */
  scene() {
    reseed(71); const cx = 302, cd = 330;
    const height = (x, d) => { const wx = fbm(x * .009, d * .009, 3) * 34, wd = fbm(x * .009 + 9, d * .009 + 4, 3) * 34, X = x + wx - cx, Dd = d + wd - cd, r = Math.hypot(X, Dd * .95), a = Math.atan2(Dd, X); let h = 545 * Math.pow(cl(1 - r / 455), 1.62); const e = erode(x * .0085 + 3.1, d * .0085 + 7.7, 8), k = sm(0, 34, r); h += (e - .55) * 120 * k * sm(430, 250, r) + Math.sin(a * 5 + fbm(x * .006, d * .006, 2) * 5) * r * .085 * k * sm(380, 180, r); h += erode(x * .03, d * .03, 5) * 13 * sm(-6, 30, r); const s2 = Math.hypot(x - 90, (d - 420) * .8); h = Math.max(h, 250 * Math.pow(cl(1 - s2 / 250), 1.3) + (e - .5) * 150 * sm(0, 26, s2) * sm(250, 120, s2)); const s3 = Math.hypot(x - 520, (d - 450) * .8); h = Math.max(h, 235 * Math.pow(cl(1 - s3 / 270), 1.2) + (e - .5) * 150 * sm(0, 26, s3) * sm(270, 120, s3)); return Math.max(0, h * sm(18, 95, d + fbm(x * .012, 2, 3) * 40) + 2); };
    const t = terrain({
      w: 1200, h: 1800, ss: 2, X: 600, D: 640, rows: 1500, tilt: .35, base: 822, height, light: [-.62, .5, -.6], amb: [.34, .44, .78], sun: [1.55, 1.42, 1.28],
      albedo(x, d, h, sl, ao) { const n = fbm(x * .03, d * .03, 4), line = 235 + n * 130, r = mix3(ROCK2, ROCK, cl(.5 + n * 1.6 + fbm(x * .15, h * .12, 3))), g = mix3(GRASS2, GRASS, cl(.5 + n * 1.5)); let c = mix3(g, r, sm(185, 330, h + n * 120 + sl * 210)); return mix3(c, SNOW, sm(line - 25, line + 35, h + (.36 - sl) * 210) * sm(.8, .58, sl)); },
      fogc: hex('#2b7f8f'), fog(x, d, h, c) { const f = sm(260, 640, d) * .5 * sm(320, 40, h) + sm(60, 0, h) * .1; return c ? mix3(c, hex('#2b7f8f'), f) : f; },
      trees: { n: 9500, high: 170, snow: .5, lum: 215, col: ['#0a3038', '#1c6b60', '#62c0a0'], size: (d, h) => 25 - d * .012 - h * .02, where: (x, d, h) => (h > 4 ? 1 : 0) * sm(330, 130, h + fbm(x * .02, d * .02, 3) * 120) * (.25 + 1.4 * cl(fbm(x * .013 + 5, d * .013, 3) + .35)) }
    });
    const g = t.c.getContext('2d'); g.scale(2, 2);
    /* warm windows: Amchit on the shore, the monastery of Annaya */
    const house = (x, y, s, roof, chapel) => { const w = 15 * s, h = 11 * s; g.fillStyle = '#0006'; g.beginPath(); g.ellipse(x + w * .3, y + 1, w * .95, 3 * s, 0, 0, 7); g.fill(); const l = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); l.addColorStop(0, '#f6e3c4'); l.addColorStop(.6, '#cda98c'); l.addColorStop(1, '#7c6480'); g.fillStyle = l; g.fillRect(x - w / 2, y - h, w, h); g.fillStyle = roof; g.beginPath(); g.moveTo(x - w * .6, y - h); g.lineTo(x - w * .2, y - h - 6 * s); g.lineTo(x + w * .3, y - h - 6 * s); g.lineTo(x + w * .6, y - h); g.fill(); g.fillStyle = '#0003'; g.beginPath(); g.moveTo(x + w * .05, y - h); g.lineTo(x + w * .3, y - h - 6 * s); g.lineTo(x + w * .6, y - h); g.fill(); g.shadowColor = '#ffb545'; g.shadowBlur = 14 * s; g.fillStyle = '#ffd878'; g.fillRect(x - w * .3, y - h * .72, 3 * s, 3.6 * s); g.fillRect(x + w * .12, y - h * .72, 3 * s, 3.6 * s); g.shadowBlur = 0; if (chapel) { g.fillStyle = '#d9c0a5'; g.fillRect(x + w * .3, y - h - 15 * s, 6 * s, 15 * s); g.fillStyle = roof; g.beginPath(); g.moveTo(x + w * .3 - 1.5 * s, y - h - 15 * s); g.lineTo(x + w * .3 + 3 * s, y - h - 22 * s); g.lineTo(x + w * .3 + 7.5 * s, y - h - 15 * s); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.1 * s; g.beginPath(); g.moveTo(x + w * .3 + 3 * s, y - h - 28 * s); g.lineTo(x + w * .3 + 3 * s, y - h - 21 * s); g.moveTo(x + w * .3 + 1 * s, y - h - 26 * s); g.lineTo(x + w * .3 + 5 * s, y - h - 26 * s); g.stroke(); } };
    /* sea with the light of the houses in it */
    const sea = g.createLinearGradient(0, 806, 0, 900); sea.addColorStop(0, '#2fa3b8'); sea.addColorStop(.25, '#15678f'); sea.addColorStop(1, '#06203f'); g.fillStyle = sea; g.beginPath(); g.moveTo(0, 900); for (let x = 0; x <= 600; x += 2)g.lineTo(x, 812 + fbm(x * .013, 5, 4) * 16); g.lineTo(600, 900); g.fill();
    g.strokeStyle = '#e8fbff'; g.lineWidth = 1.6; g.globalAlpha = .75; g.beginPath(); for (let x = 0; x <= 600; x += 2)g.lineTo(x, 812 + fbm(x * .013, 5, 4) * 16); g.stroke();
    for (let i = 0; i < 520; i++) { const y = 818 + rnd() ** 1.4 * 82, x = rnd() * 600, w = 3 + (y - 812) * .22 * rnd(); g.globalAlpha = .08 + rnd() * .28; g.fillStyle = i % 3 ? '#9fe6f2' : '#04182f'; g.fillRect(x, y, w, .9 + (y - 812) * .012); } g.globalAlpha = 1;
    [[208, 806, 1, '#c5553a'], [262, 799, .85, '#b8452f'], [232, 810, 1.15, '#d9663f', 1], [398, 808, 1.1, '#c5553a'], [430, 800, .85, '#b8452f'], [452, 811, 1.2, '#d9663f'], [492, 805, .95, '#c5553a'], [150, 811, 1.05, '#c5553a']].forEach(a => house(...a));
    g.globalCompositeOperation = 'lighter'; for (const x of [150, 208, 232, 262, 398, 430, 452, 492]) for (let k = 0; k < 9; k++) { g.globalAlpha = .34 - k * .034; g.fillStyle = '#ffb545'; g.fillRect(x - 5 + (rnd() - .5) * 6, 820 + k * 4.6, 7 + rnd() * 5, 1.7); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    house(205, 610, .95, '#a8452f', 1);
    return t.c;
  },
  /* two mountain ranges behind the game */
  far: () => range(23, { base: 700, amp: 640, D: 1100, snow: 190, tilt: .12, fog: '#3a68ad', f0: .2, amb: [.42, .52, .92], sun: [1.15, 1.15, 1.2], trees: 0 }),
  mid: () => range(58, { base: 690, amp: 560, D: 900, snow: 215, tilt: .2, fog: '#1a4279', f0: .06, amb: [.26, .36, .7], sun: [.95, .95, 1.05], trees: 9000 }),
  /* dark forest at the edge of the camp */
  wood() {
    reseed(9); const c = cv(2200, 420), g = c.getContext('2d');
    for (let l = 0; l < 4; l++) { const y = 268 + l * 40, pal = [['#12395a', '#1b5672', '#2f7d8f'], ['#0d2c4a', '#154560', '#246b7c'], ['#081f38', '#0f3349', '#1a5260'], ['#04122a', '#07203a', '#0f3646']][l], K = [...Array(6)].map(() => conifer(330, 0, pal)); for (let x = -40; x < 2240; x += 16 + rnd() * (22 + l * 9)) { const s = (120 + l * 28) * (.6 + rnd() * .75) * (1 + .35 * noise(x * .006, l)), q = K[rnd() * 6 | 0]; g.drawImage(q, x - s * .31, y + 34 - s + noise(x * .01, l * 3) * 14, s * .62, s * 1.04); }
      const m = g.createLinearGradient(0, y - 60, 0, y + 70); m.addColorStop(0, pal[2] + '00'); m.addColorStop(.75, pal[1] + (l < 3 ? 'b0' : '00')); m.addColorStop(1, pal[1] + '00'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = m; g.fillRect(0, y - 60, 2200, 130); g.globalCompositeOperation = 'source-over'; }
    const f = g.createLinearGradient(0, 380, 0, 420); f.addColorStop(0, '#04122a'); f.addColorStop(1, '#030d20'); g.fillStyle = f; g.beginPath(); g.moveTo(0, 420); for (let x = 0; x <= 2200; x += 5)g.lineTo(x, 392 + fbm(x * .02, 3, 4) * 14); g.lineTo(2200, 420); g.fill(); return c;
  },
  /* the cliff of the climb: 6 ledges, forest rock at the bottom, ice at the top */
  wall() {
    reseed(404); const W = 1320, H = 2400, S = H / 6, c = cv(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), Z = new Float32Array(W * H);
    const edge = x => fbm(x * .006, 9, 4) * 26;
    for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) { const wx = fbm(x * .004, y * .004, 3) * 60, e = erode((x + wx) * .0052, (y - wx) * .0034 + 2, 7), F = facet((x + wx * .5) * .0125, (y + wx * .4 + x * .25) * .0085), F2 = facet(x * .034 + 9 + wx * .01, (y - x * .2) * .026), str = Math.sin((y + fbm(x * .004, y * .004, 3) * 150 + x * .12) * .075); let z = e * 52 + F[0] * 40 - 15 * Math.exp(-F[1] * 16) + F2[0] * 9 - 4 * Math.exp(-F2[1] * 14) + str * 1.6 + fbm(x * .05, y * .05, 4) * 9; const q = (y + edge(x)) % S, up = q / S; z += 34 * Math.exp(-q / 34) + (q > S - 16 ? 20 * (1 - (S - q) / 16) : 0) - 16 * Math.exp(-(((q - 60) / 26) ** 2)); Z[y * W + x] = z; }
    const blur = (r) => { const A = new Float32Array(W * H), B = new Float32Array(W * H); for (let y = 0; y < H; y++) { let s = 0; for (let i = -r; i <= r; i++)s += Z[y * W + cl(i, 0, W - 1)]; for (let x = 0; x < W; x++) { A[y * W + x] = s / (2 * r + 1); s += Z[y * W + Math.min(W - 1, x + r + 1)] - Z[y * W + Math.max(0, x - r)]; } } for (let x = 0; x < W; x++) { let s = 0; for (let i = -r; i <= r; i++)s += A[cl(i, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { B[y * W + x] = s / (2 * r + 1); s += A[Math.min(H - 1, y + r + 1) * W + x] - A[Math.max(0, y - r) * W + x]; } } return B; };
    const b1 = blur(7), b2 = blur(34), L = [-.5, -.55, .67], PAL = [['#2a7a70', '#17484f'], ['#3f7f8c', '#204a66'], ['#5b74b4', '#303f7c'], ['#8078c4', '#443f86'], ['#8fa4e6', '#4c5ca8'], ['#bcd6ff', '#6f8fd6'], ['#e6f1ff', '#93b2ea']].map(p => p.map(hex));
    for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) {
      const p = y * W + x, z = Z[p], dx = (Z[y * W + Math.min(W - 1, x + 1)] - Z[y * W + Math.max(0, x - 1)]) / 2, dy = (Z[Math.min(H - 1, y + 1) * W + x] - Z[Math.max(0, y - 1) * W + x]) / 2, l = 1 / Math.hypot(dx * .8, dy * .8, 1);
      let dif = cl((-dx * .8 * L[0] - dy * .8 * L[1] + L[2]) * l), sh = 1; for (let k = 1; k < 20; k++) { const a = x + L[0] * k * 4 | 0, b = y + L[1] * k * 4 | 0; if (a < 0 || b < 0) break; const e = Z[b * W + a] - z - L[2] * k * 4 * .75; if (e > 0) { sh = Math.min(sh, 1 - cl(e / 9)); if (!sh) break; } }
      const ao = cl(.35 + .65 * cl(1 + (z - b1[p]) / 9 * .5) * cl(1 + (z - b2[p]) / 30 * .6), 0, 1.2), n = fbm(x * .012, y * .012, 4), lv = cl((H - y) / H * 6 + n * .7, 0, 5.99), i = lv | 0, f = sm(.2, .8, lv - i); let a = mix3(mix3(PAL[i][1], PAL[i][0], cl(.55 + n * 1.3)), mix3(PAL[i + 1][1], PAL[i + 1][0], cl(.55 + n * 1.3)), f);
      const alt = (H - y) / H * 6, upn = -dy * .8 * l; if (alt < 3.1) a = mix3(a, hex('#4fae6a'), sm(.18, .62, upn + n * .55) * .75 * sm(3.2, 1.6, alt)); if (alt > 2.6) a = mix3(a, SNOW, sm(.42, .72, upn + n * .5 + (alt - 4.2) * .13));
      const q = p * 4; for (let k = 0; k < 3; k++)im.data[q + k] = 255 * (1 - Math.exp(-a[k] / 255 * 1.5 * ([.42, .5, .74][k] * ao + [1.2, 1.12, 1][k] * dif * sh))); im.data[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    /* ledges: thick grass or snow, icicles near the top */
    for (let k = 1; k < 6; k++) {
      const y0 = H - k * S, sn = k > 3, top = x => y0 - edge(x) + 2, sd = g.createLinearGradient(0, y0, 0, y0 + 90); sd.addColorStop(0, '#040b2499'); sd.addColorStop(1, '#040b2400'); g.fillStyle = sd; g.beginPath(); g.moveTo(0, y0 + 100); for (let x = 0; x <= W; x += 6)g.lineTo(x, top(x) + 16); g.lineTo(W, y0 + 100); g.fill();
      if (sn) for (let x = 8; x < W; x += 9 + rnd() * 26) { const h = 14 + rnd() ** 2 * 62, w = 3 + h * .1, l = g.createLinearGradient(x - w, 0, x + w, 0); l.addColorStop(0, '#fff'); l.addColorStop(.5, '#b9d8ff'); l.addColorStop(1, '#6d97de'); g.fillStyle = l; g.beginPath(); g.moveTo(x - w, top(x) + 14); g.lineTo(x + w, top(x) + 14); g.quadraticCurveTo(x + w * .3, top(x) + 14 + h * .5, x, top(x) + 14 + h); g.fill(); }
      const l = g.createLinearGradient(0, y0 - 16, 0, y0 + 30); (sn ? [[0, '#ffffff'], [.5, '#e3eeff'], [1, '#93b4ee']] : k === 3 ? [[0, '#b7c4f2'], [.5, '#7b86c9'], [1, '#3b417f']] : [[0, '#8fe08a'], [.45, '#3fa56c'], [1, '#17544f']]).forEach(a => l.addColorStop(...a)); g.fillStyle = l; g.beginPath(); g.moveTo(-5, top(0) - 8); for (let x = 0; x <= W; x += 5)g.lineTo(x, top(x) - 9 + noise(x * .05, k) * 5); for (let x = W; x >= 0; x -= 7)g.lineTo(x, top(x) + 15 + noise(x * .045, k + 5) * 13 + (rnd() * 4)); g.fill();
      if (!sn) for (let x = 0; x < W; x += 2.4) { if (k === 3 && rnd() < .8) continue; const h = 5 + rnd() * 13; g.strokeStyle = ['#2f8a5c', '#62c579', '#a4ec96'][rnd() * 3 | 0]; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, top(x) - 4); g.quadraticCurveTo(x + 1, top(x) - 6 - h * .5, x + (rnd() - .5) * 11, top(x) - 7 - h); g.stroke(); if (rnd() < .012) { g.fillStyle = ['#ffd34d', '#ff8fb0', '#fff'][rnd() * 3 | 0]; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 3.4, top(x) - 14 + Math.sin(q * 1.257) * 3.4, 2.5, 0, 7); g.fill(); } } }
    } return c;
  },
  tree() { reseed(12); return conifer(420, 0, ['#0c3a3c', '#1f7a62', '#74d6a2']); },
  treesnow() { reseed(15); return conifer(420, .85, ['#123a5c', '#2a6f8a', '#8ad0dc']); },
  moon() {
    reseed(31); const n = 360, c = cv(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), cr = [...Array(46)].map(() => [rnd() * 2 - 1, rnd() * 2 - 1, .015 + rnd() ** 5 * .16]);
    const hh = (x, y) => { let h = fbm(x * 5, y * 5, 6) * .04; for (const [a, b, r] of cr) { const d = Math.hypot(x - a, y - b) / r; if (d < 1.35) h += r * (d < 1 ? (d * d - 1) * .42 : .0) + r * .16 * Math.exp(-(((d - 1) / .16) ** 2)); } return h; };
    for (let j = 0; j < n; j++)for (let i = 0; i < n; i++) { const x = (i + .5) / n * 2.04 - 1.02, y = (j + .5) / n * 2.04 - 1.02, r = Math.hypot(x, y); if (r > 1.01) continue; const e = .006, dx = (hh(x + e, y) - hh(x - e, y)) / (2 * e), dy = (hh(x, y + e) - hh(x, y - e)) / (2 * e), z = Math.sqrt(Math.max(0, 1 - r * r)), mare = sm(-.02, .3, fbm(x * 1.5 + 4, y * 1.5 + 2, 4)); let l = cl(.84 + .16 * z - dx * .13 - dy * .1 - mare * .26, .4, 1.1); const q = (j * n + i) * 4; im.data[q] = 255 * l; im.data[q + 1] = 249 * l; im.data[q + 2] = 226 * l + 12 * mare; im.data[q + 3] = 255 * cl((1.0 - r) * 90 + .5); }
    g.putImageData(im, 0, 0); return c;
  },
  /* Milky Way, added over the sky */
  milky() {
    reseed(77); const w = 1100, h = 620, c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++)for (let x = 0; x < w; x++) { const u = (x / w - .5), v = (y / h - .5), a = u * .5 + v * .86, n = fbm(x * .006, y * .006, 6), b = Math.exp(-(((a + n * .16) / .15) ** 2)), dust = sm(.02, .3, fbm(x * .009 + 7, y * .009 + 3, 6)) * Math.exp(-((a / .1) ** 2)), v0 = cl(b * (.55 + n * 1.3) - dust * .7) * cl(1.25 - Math.abs(u) * 1.2) * sm(.5, .3, Math.abs(v)), q = (y * w + x) * 4; im.data[q] = v0 * 150 + v0 * v0 * 60; im.data[q + 1] = v0 * 140; im.data[q + 2] = v0 * 225; im.data[q + 3] = 255; }
    g.putImageData(im, 0, 0); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2600; i++) { const x = rnd() * w, a = (rnd() + rnd() + rnd() - 1.5) * .3, y = (.5 + (a - (x / w - .5) * .5) / .86) * h; if (y < 30 || y > h - 30) continue; g.globalAlpha = rnd() * .6; g.fillStyle = ['#fff', '#cfe0ff', '#ffe6cf'][i % 3]; g.fillRect(x, y, 1.1, 1.1); } return c;
  },
  /* tent lit from inside */
  tent() {
    const c = cv(520, 330), g = c.getContext('2d'); g.scale(2, 2); const P = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, G = (x, y, X, Y, ...s) => { const l = g.createLinearGradient(x, y, X, Y); s.forEach((c, i) => l.addColorStop(i / (s.length - 1), c)); return l; };
    g.fillStyle = '#0007'; g.beginPath(); g.ellipse(134, 151, 122, 9, 0, 0, 7); g.fill();
    P(G(110, 20, 240, 150, '#ff9a4a', '#d2521f', '#7a2a24'), [96, 24], [186, 34], [246, 150], [150, 152]);
    g.strokeStyle = '#5b1d1f66'; g.lineWidth = 1.2; for (const k of [.33, .66]) { g.beginPath(); g.moveTo(96 + 90 * k, 24 + 10 * k); g.lineTo(150 + 96 * k, 152 - 2 * k); g.stroke(); }
    P(G(20, 150, 130, 40, '#e8662c', '#ffb765', '#ffd894'), [96, 24], [150, 152], [22, 152]);
    P(G(90, 60, 90, 152, '#fff2b8', '#ffc14f', '#e0702a'), [95, 58], [122, 152], [66, 152]); P(G(60, 60, 95, 152, '#ff9c48', '#c94f22'), [95, 58], [66, 152], [50, 152]); P(G(120, 60, 100, 152, '#ff9c48', '#b8431f'), [95, 58], [122, 152], [138, 152]);
    g.fillStyle = '#5b2b26'; g.beginPath(); g.arc(99, 128, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(86, 152); g.quadraticCurveTo(88, 134, 99, 134); g.quadraticCurveTo(110, 134, 112, 152); g.fill();
    g.strokeStyle = '#ffe9c7'; g.lineWidth = 1.6; for (const [a, b, d, e] of [[96, 24, 6, 154], [186, 34, 256, 154]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } g.strokeStyle = '#7a4b2c'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(96, 26); g.lineTo(96, 9); g.stroke(); P('#ffd34d', [97, 9], [119, 14], [97, 20]); return c;
  }
};
function range(s, o) {
  reseed(s); const F = hex(o.fog), height = (x, d) => { const w = fbm(x * .0016, d * .0016, 3) * 170, e = erode((x + w) * .00245 + s, (d - w) * .00245, 9), b = Math.exp(-(((d - o.D * .6) / (o.D * .27)) ** 2)), big = .6 + .75 * Math.abs(noise(x * .0036 + 3.3, s + .4)) + .4 * noise(x * .0093, s + 3.5); return Math.max(0, (e * .92 - .1) * o.amp * b * big * 1.45 + erode(x * .012, d * .012, 4) * 13); };
  return terrain({
    w: 2200, h: 640, ss: 2, X: 2200, D: o.D, rows: 900, tilt: o.tilt, base: o.base, height, light: [-.6, .48, -.62], amb: o.amb, sun: o.sun,
    albedo(x, d, h, sl) { const n = fbm(x * .008, d * .008, 4), r = mix3(ROCK2, ROCK, cl(.5 + n * 1.6)), g = mix3(GRASS2, GRASS, cl(.5 + n)), c = mix3(g, r, sm(70, 180, h + n * 70 + sl * 130)); return mix3(c, SNOW, sm(o.snow - 40, o.snow + 50, h + n * 120 + (.3 - sl) * 170) * sm(.85, .6, sl)); },
    fogc: F, fog(x, d, h, c) { const f = cl(o.f0 + .75 * sm(230, 0, h)); return c ? mix3(c, F, f) : f; },
    trees: o.trees ? { n: o.trees, snow: .5, lum: 180, col: ['#0a2844', '#1b5470', '#4b98a6'], size: () => 30, where: (x, d, h) => (h > 8 ? 1 : 0) * sm(190, 80, h) * cl(.4 + fbm(x * .006, d * .006, 3) * 2) } : null
  }).c;
}
