// Soleil, lune, nuages, étoiles, pluie et neige.
const RAD = Math.PI / 180;
function hauteurSoleil(t) {
  const n = t / 864e5 - 10957.5, L = 280.46 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * RAD;
  const l = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const ah = ((280.46062 + 360.98564737 * n + CONFIG.longitude) % 360) * RAD - ra, la = CONFIG.latitude * RAD;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ah)) / RAD;
}
function leverCoucher(t) {
  const d = new Date(t); d.setHours(0, 0, 0, 0);
  let lever = null, coucher = null, avant = hauteurSoleil(d.getTime());
  for (let i = 1; i <= 1440; i++) {
    const x = d.getTime() + i * 6e4, h = hauteurSoleil(x);
    if (avant < -0.83 && h >= -0.83) lever = x;
    if (avant >= -0.83 && h < -0.83) coucher = x;
    avant = h;
  }
  return { lever, coucher };
}
const phaseLune = (t) => (((t / 864e5 - 10962.76) / 29.530588) % 1 + 1) % 1;
const nomLune = (p) => ["Nouvelle lune", "Premier croissant", "Premier quartier", "Gibbeuse croissante", "Pleine lune", "Gibbeuse décroissante", "Dernier quartier", "Dernier croissant"][Math.round(p * 8) % 8];

// Part de ciel couvert (0 à 1), déduite de la lumière reçue. null la nuit : on ne peut pas savoir.
function couverture(m) {
  const h = hauteurSoleil(m.heure);
  if (h < 6 || m.soleil === null) return m.averse > 0 ? 1 : null;
  const s = Math.sin(h * RAD), clair = 1098 * s * Math.exp(-0.057 / s);
  return Math.max(m.averse > 0 ? 0.85 : 0, Math.min(1, Math.max(0, 1.12 - (m.soleil / clair) * 1.15)));
}

// Bruit fractal qui se répète horizontalement
const GRAINES = Float32Array.from({ length: 65536 }, (_, i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); });
function bruit(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const g = (a, b) => GRAINES[((((a % p) + p) % p) * 157 + b * 731) & 65535];
  return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v;
}
function fractale(x, y, p) { let s = 0, a = 0.5; for (let i = 0; i < 6; i++) { s += a * bruit(x, y, p); x *= 2; y *= 2; p *= 2; a *= 0.5; } return s; }

let cleNuages = "";
function peindreNuages(cv, part, clair, ombre) {
  const cle = [part.toFixed(1), clair, ombre].join(); if (cle === cleNuages) return; cleNuages = cle;
  const W = 640, H = 220; cv.width = W * 2; cv.height = H;
  const x = cv.getContext("2d"), im = x.createImageData(W, H), seuil = 0.66 - part * 0.42, doux = 0.1 + part * 0.16;
  for (let j = 0; j < H; j++) {
    const prof = 1 + (j / H) * 1.7;                          // les nuages s'aplatissent vers l'horizon
    for (let i = 0; i < W; i++) {
      const u = (i / W) * 6, v = (j / H) * 2.6 * prof;
      const d = fractale(u, v, 6), k = Math.min(1, Math.max(0, (d - seuil) / doux)), a = k * k * (3 - 2 * k);
      const e = fractale(u + 0.05, v - 0.16, 6), l = Math.min(1, Math.max(0, 0.62 + (d - e) * 3.4 - Math.max(0, d - seuil - doux) * 1.7)), o = (j * W + i) * 4;
      for (let c = 0; c < 3; c++) im.data[o + c] = ombre[c] + (clair[c] - ombre[c]) * l;
      im.data[o + 3] = 255 * a * (0.94 - 0.25 * (j / H) * (1 - part));
    }
  }
  x.putImageData(im, 0, 0); x.putImageData(im, W, 0);
}
function peindreEtoiles(cv) {
  cv.width = innerWidth; cv.height = Math.round(innerHeight * 0.75); const x = cv.getContext("2d"); x.fillStyle = "#fff";
  for (let i = 0; i < 240; i++) { x.globalAlpha = 0.2 + GRAINES[i + 900] ** 3 * 0.8; x.beginPath(); x.arc(GRAINES[i] * cv.width, GRAINES[i + 300] * cv.height, 0.5 + GRAINES[i + 600] ** 4 * 1.2, 0, 7); x.fill(); }
}
function peindreLune(cv, p) {
  const N = 240, R = 96, x = cv.getContext("2d"), im = x.createImageData(N, N), t = p * 2 * Math.PI, sx = Math.sin(t), sz = -Math.cos(t);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = (i - N / 2) / R, b = (j - N / 2) / R, r = a * a + b * b, o = (j * N + i) * 4; if (r > 1.03) continue;
    const z = Math.sqrt(Math.max(0, 1 - r)), l = Math.min(1, Math.max(0, (a * sx + z * sz) * 2.6)), mer = Math.min(1, Math.max(0, (fractale(a * 1.6 + 7, b * 1.6 + 7, 64) - 0.42) * 5)), g = (236 - 62 * mer + 24 * (fractale(a * 9 + 20, b * 9 + 20, 256) - 0.5)) * (0.1 + 0.9 * l);
    im.data[o] = g; im.data[o + 1] = g * 0.98; im.data[o + 2] = g * 0.91; im.data[o + 3] = 255 * Math.min(1, (1.03 - r) * 26) * (0.25 + 0.75 * l);
  }
  x.putImageData(im, 0, 0);
}

// Pluie ou neige, une boucle par toile.
// o.textes : éléments à garder lisibles (les gouttes s'effacent dessus) ; o.efface : force de l'effacement ; o.bords : éléments où les gouttes éclaboussent
const boucles = new Map();
function tomber(cv, m, densite, o = {}) {
  const tour = (boucles.get(cv) || 0) + 1; boucles.set(cv, tour);
  const W = cv.clientWidth, H = cv.clientHeight, e = Math.min(2, devicePixelRatio || 1), x = cv.getContext("2d");
  cv.width = W * e; cv.height = H * e; if (!(m.averse > 0) || !W) return;
  const neige = m.text !== null && m.text <= 1, n = Math.round(Math.min(900, (150 + Math.min(m.averse, 14) * 45) * densite * Math.max(0.45, (W * H) / 9e5)));
  const dx = (Math.sin((m.dir === null ? 270 : m.dir) * RAD) > 0 ? -1 : 1) * Math.min(9, (m.vent || 0) * 0.16);
  const G = Array.from({ length: n }, () => [Math.random() * (W + 400) - 200, Math.random() * H, 0.35 + Math.random() ** 2 * 0.95]), E = [];
  const masque = document.createElement("canvas"); let bords = [], vuMasque = -1e9, avant = 0;
  const mesurer = () => {
    const c = cv.getBoundingClientRect(), y = masque.getContext("2d"); masque.width = W / 2; masque.height = H / 2; y.scale(0.5, 0.5);
    for (const t of document.querySelectorAll(o.textes)) {
      const p = document.createRange(); p.selectNodeContents(t); const r = t.tagName === "SELECT" ? t.getBoundingClientRect() : p.getBoundingClientRect(); if (!r.width) continue;
      for (let k = 0; k < 6; k++) { const b = 10 - k * 2; y.globalAlpha = 0.35; y.beginPath(); y.rect(r.left - c.left - b, r.top - c.top - b * 0.6, r.width + 2 * b, r.height + b * 1.2); y.fill(); }
    }
    bords = o.bords ? [...document.querySelectorAll(o.bords)].map((t) => { const r = t.getBoundingClientRect(); return [r.left - c.left, r.right - c.left, r.top - c.top]; }) : [];
  };
  const pas = (t) => {
    if (boucles.get(cv) !== tour || !cv.clientWidth) return;   // remplacée, ou page quittée
    const v = avant ? Math.min(3, (t - avant) / 16.7) : 1; avant = t;
    if (o.textes && t - vuMasque > 1000) { mesurer(); vuMasque = t; }
    x.setTransform(e, 0, 0, e, 0, 0); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H); x.lineCap = "round";
    for (const g of G) {
      const k = g[2];
      if (neige) { x.fillStyle = `rgba(255,255,255,${0.35 + k * 0.5})`; x.beginPath(); x.arc(g[0], g[1], 1 + k * 2.6, 0, 7); x.fill(); g[0] += (dx * k * 0.5 + Math.sin(g[1] / 38 + k * 9) * 0.6) * v; g[1] += (1.3 * k + 0.4) * v; }
      else {
        const a = g[0] + dx * k * 1.3, b = g[1] + 34 * k; x.lineWidth = 0.6 + k * 0.9;
        x.strokeStyle = `rgba(58,78,104,${0.05 + k * 0.2})`; x.beginPath(); x.moveTo(g[0] + 1, g[1]); x.lineTo(a + 1, b); x.stroke();      // liseré sombre : visible aussi sur le crépi clair
        x.strokeStyle = `rgba(232,241,248,${0.16 + k * 0.36})`; x.beginPath(); x.moveTo(g[0], g[1]); x.lineTo(a, b); x.stroke();
        const y0 = g[1]; g[0] += dx * k * v; g[1] += 26 * k * v;
        for (const r of bords) if (g[0] > r[0] && g[0] < r[1] && y0 < r[2] && g[1] >= r[2]) { if (E.length < 90) E.push([g[0], r[2] + 1 + Math.random() * 3, 0, k]); if (Math.random() < 0.6) g[1] = H + 1; }
      }
      if (g[1] > H) { g[1] = -40 * Math.random() - 30; g[0] = Math.random() * (W + 400) - 200; }
    }
    if (o.textes) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "destination-out"; x.globalAlpha = o.efface; x.drawImage(masque, 0, 0, cv.width, cv.height); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.setTransform(e, 0, 0, e, 0, 0); }
    for (let i = E.length; i--;) {                            // éclaboussures sur le bord des cadres
      const q = E[i]; q[2] += 0.075 * v; if (q[2] >= 1) { E.splice(i, 1); continue; }
      const r = (2 + 5 * q[2]) * (0.6 + q[3] * 0.6); x.strokeStyle = x.fillStyle = `rgba(236,244,250,${(1 - q[2]) * 0.75})`; x.lineWidth = 0.9;
      x.beginPath(); x.ellipse(q[0], q[1], r, r * 0.3, 0, 0, 7); x.stroke();
      for (const c of [-1, 1]) { x.beginPath(); x.arc(q[0] + c * r * 0.9, q[1] - Math.sin(q[2] * Math.PI) * 6 * q[3], 0.9, 0, 7); x.fill(); }
    }
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
