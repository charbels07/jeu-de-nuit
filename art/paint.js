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

const SNOW = hex('#f3f7ff');

const ART = {
  /* snowy hills with pines, far away */
  hills() {
    reseed(9); const W = 2200, c = cv(W, 520), g = c.getContext('2d');
    for (let l = 0; l < 3; l++) {
      const base = 150 + l * 105, top = x => base - 70 * noise(x * .0021 + l * 7, l + .5) * 1.7 - 26 * noise(x * .006, l + 3), pal = [['#39407f', '#5a68ad', '#8d9ad6'], ['#26326f', '#3f5599', '#7d95d2'], ['#15305a', '#28598a', '#5f9cc0']][l], K = [...Array(6)].map(() => conifer(260, .8, pal));
      const f = g.createLinearGradient(0, base - 90, 0, base + 200); [['#8f97dc', '#5a63ad'], ['#9fb0ec', '#4f63ac'], ['#c3d4fb', '#5673bd']][l].forEach((q, i) => f.addColorStop(i, q)); g.fillStyle = f; g.beginPath(); g.moveTo(0, 520); for (let x = 0; x <= W; x += 6) g.lineTo(x, top(x)); g.lineTo(W, 520); g.fill();
      const T = []; for (let i = 0; i < 230 - l * 30; i++) { const x = rnd() * W; if (noise(x * .004 + 5, l * 4 + 1) < -.12) continue; T.push([x, rnd()]); }
      for (const [x, d] of T.sort((a, b) => a[1] - b[1])) { const s = (46 + l * 24) * (.6 + rnd() * .7), y = top(x) + 6 + d * 85; g.fillStyle = '#26357a40'; g.beginPath(); g.ellipse(x + s * .1, y, s * .3, s * .06, 0, 0, 7); g.fill(); g.drawImage(K[rnd() * 6 | 0], x - s * .31, y - s, s * .62, s * 1.04); }
    } return c;
  },
  /* the Christmas village, on the snow in front */
  village() {
    reseed(24); const W = 2200, H = 520, c = cv(W, H), g = c.getContext('2d'), top = x => 330 - 40 * noise(x * .003, 2.5) * 1.6 - 10 * noise(x * .012, 8), near = x => 440 - 24 * noise(x * .0035 + 9, 1.5) * 1.6;
    const R4 = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, L = (x, y, X, Y, ...s) => { const l = g.createLinearGradient(x, y, X, Y); s.forEach((q, i) => l.addColorStop(i / (s.length - 1), q)); return l; }, halo = (x, y, r, q, a = '99') => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, q + a); l.addColorStop(.4, q + '38'); l.addColorStop(1, q + '00'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }, P = (f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    const ground = (t, a, b, y) => { g.fillStyle = L(0, y - 30, 0, H, a, b); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, t(x)); g.lineTo(W, H); g.fill(); };
    const win = (x, y, w, h) => { halo(x + w / 2, y + h / 2, w * 2.6, '#ffb347', '66'); R4(x - 3, y - 3, w + 6, h + 6, '#4a2418'); R4(x, y, w, h, L(x, y, x, y + h, '#fff3b5', '#ffc552', '#f58a2c')); R4(x + w / 2 - 1.2, y, 2.4, h, '#5a2c1b'); R4(x, y + h * .45, w, 2.4, '#5a2c1b'); g.fillStyle = '#f4f8ff'; g.beginPath(); g.ellipse(x + w / 2, y + h + 3, w * .68, 3.6, 0, 0, 7); g.fill(); };
    const COLS = ['#ffd34d', '#ff4d5e', '#4dffa0', '#58c4ff'];
    const snowcap = (x0, y0, xm, ym, x1, y1, t) => { /* a thick wavy layer of snow on both sides of a roof */ g.fillStyle = L(0, ym - t, 0, y0 + t, '#ffffff', '#e4edff', '#a9bff0'); g.beginPath(); g.moveTo(x0 - 6, y0 + 3); g.quadraticCurveTo((x0 + xm) / 2 - 5, (y0 + ym) / 2 - t, xm, ym - t); g.quadraticCurveTo((x1 + xm) / 2 + 5, (y1 + ym) / 2 - t, x1 + 6, y1 + 3); for (let k = 0; k <= 16; k++) { const u = k / 16, a = u < .5 ? u * 2 : 2 - u * 2, x = u < .5 ? x1 + (xm - x1) * a : x0 + (xm - x0) * a, y = u < .5 ? y1 + (ym - y1) * a : y0 + (ym - y0) * a; g.lineTo(x, y + (k % 2 ? 3 : t * .55 + rnd() * 5)); } g.closePath(); g.fill(); };
    const house = (x, w, wall, o = {}) => {
      const y = top(x + w / 2) + 26, h = w * .5, r = w * .5, X = x + w / 2, ry = y - h; halo(X, y, w * .95, '#ffab4a', '4d'); g.fillStyle = '#1d2a6a55'; g.beginPath(); g.ellipse(X, y, w * .62, 11, 0, 0, 7); g.fill();
      if (!o.church) { R4(X + w * .2, ry - r * .95, w * .12, r * .7, L(X + w * .2, 0, X + w * .32, 0, '#a4553f', '#5b2a27')); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X + w * .26, ry - r * .95, w * .085, 6, 0, 0, 7); g.fill(); for (let k = 0; k < 9; k++) { g.globalAlpha = .17 * (1 - k / 9); g.fillStyle = '#dfe6ff'; g.beginPath(); g.arc(X + w * .26 + Math.sin(k * .8) * 7 + k * 2.5, ry - r - 8 - k * 13, 8 + k * 2.6, 0, 7); g.fill(); } g.globalAlpha = 1; }
      P(L(x, 0, x + w, 0, wall[0], wall[1]), [x + 6, y], [x + 6, ry], [X, ry - r * .86], [x + w - 6, ry], [x + w - 6, y]); g.strokeStyle = '#0000001f'; g.lineWidth = 1.5; for (let k = 1; k < 9; k++) { const yy = y - k * h / 6, q = yy < ry ? (ry - yy) / (r * .86) * (w / 2) : 0; if (q > w / 2) break; g.beginPath(); g.moveTo(x + 7 + q, yy); g.lineTo(x + w - 7 - q, yy); g.stroke(); }
      snowcap(x - 10, ry + 8, X, ry - r * .86 - 4, x + w + 10, ry + 8, 15);
      if (o.church) { const tw = w * .3, ty = ry - r * 1.25; R4(X - tw / 2, ty, tw, r * 1.0, L(X - tw / 2, 0, X + tw / 2, 0, wall[0], wall[1])); P('#8a3048', [X - tw * .62, ty + 2], [X, ty - w * .52], [X + tw * .62, ty + 2]); snowcap(X - tw * .62, ty + 2, X, ty - w * .52, X + tw * .62, ty + 2, 7); g.strokeStyle = '#ffd97a'; g.lineWidth = 3; g.beginPath(); g.moveTo(X, ty - w * .52 - 26); g.lineTo(X, ty - w * .52 - 4); g.moveTo(X - 7, ty - w * .52 - 18); g.lineTo(X + 7, ty - w * .52 - 18); g.stroke(); halo(X, ty + r * .34, 26, '#ffb347'); g.fillStyle = '#ffd56b'; g.beginPath(); g.arc(X, ty + r * .34, 9, 0, 7); g.fill(); }
      const dw = w * .17, dh = h * .66; P('#4a2418', [X - dw / 2 - 3, y], [X - dw / 2 - 3, y - dh - 3], [X + dw / 2 + 3, y - dh - 3], [X + dw / 2 + 3, y]); R4(X - dw / 2, y - dh, dw, dh, L(X - dw / 2, 0, X + dw / 2, 0, o.door || '#c33a3f', '#7d1f2c')); g.strokeStyle = '#2f9a5b'; g.lineWidth = 5; g.beginPath(); g.arc(X, y - dh * .64, dw * .24, 0, 7); g.stroke(); g.fillStyle = '#ff4d5e'; g.beginPath(); g.arc(X, y - dh * .64 + dw * .24, 3.2, 0, 7); g.fill();
      win(x + w * .13, y - h * .72, w * .17, h * .38); win(x + w * .7, y - h * .72, w * .17, h * .38); if (!o.church) win(X - w * .07, ry - r * .42, w * .14, r * .27);
      for (let k = 0; k <= 14; k++) { const u = k / 14, a = Math.abs(u - .5) * 2, bx = x + 4 + u * (w - 8), by = ry + 14 - (1 - a) * r * .84 + 9, q = COLS[k % 4]; halo(bx, by, 13, q); g.fillStyle = q; g.beginPath(); g.arc(bx, by, 2.9, 0, 7); g.fill(); }
      g.fillStyle = '#eef4ff'; g.beginPath(); g.ellipse(X, y + 6, w * .6, 9, 0, 0, 7); g.fill(); P(L(0, y, 0, y + 60, '#ffcf7a90', '#ffcf7a00'), [X - dw * .5, y + 2], [X + dw * .5, y + 2], [X + dw * 1.5, y + 60], [X - dw * 1.5, y + 60]);
    };
    const K = [...Array(6)].map(() => conifer(300, .9, ['#0c2f4c', '#1d6a72', '#62b7a6'])), pine = (x, y, s) => { g.fillStyle = '#26357a45'; g.beginPath(); g.ellipse(x + s * .08, y, s * .32, s * .05, 0, 0, 7); g.fill(); g.drawImage(K[rnd() * 6 | 0], x - s * .31, y - s, s * .62, s * 1.04); };
    for (let x = 10; x < W; x += 34 + rnd() * 46) pine(x, top(x) + 12, 110 + rnd() * 90);
    ground(top, '#dfe9ff', '#7f9adf', 330);
    const WALL = [['#c9764a', '#7a3a2e'], ['#d9a05a', '#8a5434'], ['#b8584a', '#6b2a30'], ['#e2c39a', '#9a7458'], ['#8f6fb0', '#4f3a78']];
    [[60, 190, 0], [300, 150, 1], [520, 200, 2], [770, 150, 3, { church: 1, door: '#8a5434' }], [1290, 170, 4], [1500, 205, 1], [1745, 150, 2], [1950, 195, 0]].forEach(([x, w, k, o]) => house(x, w, WALL[k], o));
    for (const x of [22, 272, 480, 745, 955, 1020, 1235, 1475, 1722, 1922, 2175]) pine(x, top(x) + 40, 100 + rnd() * 60);
    /* street lamps */
    for (const x of [470, 985, 1245, 1716]) { const y = top(x) + 74; R4(x - 2.5, y - 96, 5, 96, '#1d2450'); halo(x, y - 102, 62, '#ffc766'); g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(x, y - 102, 8, 0, 7); g.fill(); g.fillStyle = '#f4f8ff'; g.beginPath(); g.ellipse(x, y - 111, 12, 5, 0, 0, 7); g.fill(); }
    ground(near, '#f1f6ff', '#6f8bd6', 430); for (let i = 0; i < 700; i++) { const x = rnd() * W, y = near(x) + rnd() * 80; g.globalAlpha = rnd() * .8; R4(x, y, 1.6, 1.6, '#fff'); } g.globalAlpha = 1;
    return c;
  },
  /* the big tree; its lights are drawn live by fx.js */
  xmas() {
    reseed(18); const t = conifer(900, .34, ['#07332c', '#137a4d', '#4fd08a']), c = cv(t.width + 60, t.height + 120), g = c.getContext('2d'); g.drawImage(t, 30, 90); const X = c.width / 2, C = ['#ff3b4f', '#ffc93c', '#4db8ff', '#ff7ab8', '#fff'];
    for (let r = 0; r < 7; r++) { const k = .2 + r * .115, y = 90 + 900 * (.07 + .84 * k), w = 900 * .235 * k ** .85; g.strokeStyle = '#ffd97acc'; g.lineWidth = 5; g.beginPath(); g.moveTo(X - w, y - 14); g.quadraticCurveTo(X, y + 52, X + w, y - 26); g.stroke(); const n = 3 + r; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, bx = X + u * w * .9, by = y + 26 * (1 - u * u) + 10 + rnd() * 10, s = 11 + rnd() * 7, q = C[(i + r * 2) % 5], l = g.createRadialGradient(bx - s * .35, by - s * .4, 1, bx, by, s); l.addColorStop(0, '#fff'); l.addColorStop(.25, q); l.addColorStop(1, '#30102a'); g.fillStyle = l; g.beginPath(); g.arc(bx, by, s, 0, 7); g.fill(); } }
    const st = (r, f) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .44 : r; g.lineTo(X + Math.cos(a) * q, 84 + Math.sin(a) * q); } g.closePath(); g.fill(); }; const l = g.createRadialGradient(X, 84, 0, X, 84, 84); l.addColorStop(0, '#ffe07acc'); l.addColorStop(1, '#ffe07a00'); g.fillStyle = l; g.fillRect(X - 84, 0, 168, 168); st(50, '#e89a1c'); st(42, '#ffe680');
    /* gifts */
    [[-190, 118, 86, '#d92f45', '#ffd34d'], [96, 128, 78, '#2f7fe0', '#fff'], [-78, 84, 104, '#1f9d62', '#ff5a6b'], [12, 92, 66, '#8c4fd6', '#ffd34d']].forEach(([dx, w, h, q, b]) => { const x = X + dx, y = c.height - 8, v = g.createLinearGradient(x, 0, x + w, 0); v.addColorStop(0, q); v.addColorStop(1, '#1a0f35'); g.fillStyle = q; g.fillRect(x, y - h, w, h); g.globalAlpha = .45; g.fillStyle = v; g.fillRect(x, y - h, w, h); g.globalAlpha = 1; g.fillStyle = b; g.fillRect(x + w * .42, y - h, w * .16, h); g.fillRect(x, y - h * .62, w, h * .14); g.strokeStyle = b; g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + w / 2 + s * 15, y - h - 9, 15, 9, s * -.5, 0, 7); g.stroke(); } });
    return c;
  },
  snowman() {
    const c = cv(300, 420), g = c.getContext('2d'), B = (x, y, r) => { const l = g.createRadialGradient(x - r * .4, y - r * .45, r * .1, x, y, r); l.addColorStop(0, '#ffffff'); l.addColorStop(.55, '#dfe9ff'); l.addColorStop(1, '#8aa3e0'); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, D = (x, y, r, f = '#1c1f3d') => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    g.strokeStyle = '#5b3a28'; g.lineWidth = 7; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(150 + s * 55, 225); g.lineTo(150 + s * 128, 165); g.moveTo(150 + s * 108, 181); g.lineTo(150 + s * 122, 196); g.stroke(); }
    B(150, 325, 88); B(150, 212, 66); B(150, 122, 50); D(134, 112, 6); D(167, 112, 6); for (const y of [195, 222, 249]) D(150, y, 6); g.strokeStyle = '#1c1f3d'; g.lineWidth = 4; g.beginPath(); g.arc(150, 126, 24, .5, 2.6); g.stroke(); g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(149, 118); g.lineTo(199, 130); g.lineTo(149, 132); g.fill();
    g.strokeStyle = '#e0283f'; g.lineWidth = 20; g.beginPath(); g.moveTo(108, 158); g.quadraticCurveTo(150, 182, 192, 158); g.stroke(); g.beginPath(); g.moveTo(180, 166); g.lineTo(192, 224); g.stroke(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 5; g.beginPath(); g.moveTo(176, 200); g.lineTo(202, 194); g.stroke();
    /* scout hat */ g.fillStyle = '#7a4a28'; g.beginPath(); g.ellipse(150, 82, 76, 15, 0, 0, 7); g.fill(); g.fillStyle = '#98602f'; g.beginPath(); g.moveTo(106, 80); g.quadraticCurveTo(112, 22, 150, 30); g.quadraticCurveTo(188, 22, 194, 80); g.quadraticCurveTo(150, 94, 106, 80); g.fill(); g.strokeStyle = '#e0283f'; g.lineWidth = 9; g.beginPath(); g.moveTo(106, 73); g.quadraticCurveTo(150, 88, 194, 73); g.stroke(); return c;
  },
  /* Santa's sleigh, flying to the right */
  santa() {
    const c = cv(760, 190), g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; const S = (w, f, ...p) => { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, E = (x, y, a, b, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
    const deer = (x, y, red) => { const q = '#a8683c', d = '#7d4a2b'; S(6, d, [x - 26, y + 6], [x - 44, y + 26], [x - 58, y + 34]); S(6, d, [x + 24, y + 6], [x + 46, y + 18], [x + 42, y + 34]); S(6, q, [x - 22, y + 8], [x - 30, y + 32], [x - 46, y + 42]); S(6, q, [x + 20, y + 8], [x + 36, y + 26], [x + 54, y + 24]); E(x, y, 34, 15, q, -.08); S(15, q, [x + 26, y - 6], [x + 42, y - 32]); E(x + 52, y - 38, 16, 8.5, q, .2); S(3.4, '#f0d3a2', [x + 42, y - 44], [x + 34, y - 64], [x + 40, y - 76]); S(3.4, '#f0d3a2', [x + 36, y - 58], [x + 24, y - 66]); E(x - 35, y - 5, 6, 4, '#fff'); E(x + 67, y - 35, red ? 5.5 : 3.6, red ? 5.5 : 3.6, red ? '#ff2d45' : '#2b1712'); S(4, '#ff3b4f', [x + 31, y - 22], [x + 44, y - 14]); };
    S(2.4, '#ffd97a', [190, 104], [330, 92], [470, 86], [610, 78]); deer(340, 100); deer(480, 92); deer(620, 84, 1);
    S(6, '#ffcf5a', [36, 158], [186, 158], [214, 146], [216, 130]); S(5, '#ffcf5a', [70, 140], [66, 158]); S(5, '#ffcf5a', [158, 140], [164, 158]);
    E(74, 76, 32, 36, '#8a5a34'); E(60, 56, 13, 10, '#d92f45'); E(84, 48, 11, 9, '#2f9a5b'); /* sack */
    E(130, 88, 27, 32, '#e0283f'); E(136, 52, 15, 15, '#ffd2b0'); E(140, 63, 17, 14, '#fff'); g.fillStyle = '#e0283f'; g.beginPath(); g.moveTo(120, 46); g.quadraticCurveTo(128, 20, 104, 22); g.quadraticCurveTo(140, 8, 152, 42); g.fill(); S(8, '#fff', [120, 46], [152, 41]); E(103, 24, 6, 6, '#fff'); S(11, '#e0283f', [142, 82], [180, 90]); E(186, 92, 7, 7, '#fff');
    const l = g.createLinearGradient(0, 84, 0, 148); l.addColorStop(0, '#f0384c'); l.addColorStop(1, '#8a1230'); g.fillStyle = l; g.beginPath(); g.moveTo(24, 74); g.quadraticCurveTo(40, 100, 104, 104); g.quadraticCurveTo(160, 106, 184, 92); g.quadraticCurveTo(206, 92, 196, 116); g.quadraticCurveTo(184, 146, 150, 146); g.lineTo(66, 146); g.quadraticCurveTo(22, 142, 24, 74); g.fill(); g.strokeStyle = '#ffd97a'; g.lineWidth = 5; g.stroke(); return c;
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
  }
};
