// Emplacement des instruments dans les images du décor (en fraction de l'image).
const PLACES = /*PLACES*/{"paysage":{"jardin":[[0.1861,0.317],[0.2641,0.317]],"maison":[[0.397,0.3175],[0.475,0.3175]],"vent":[[0.6073,0.319],[0.6852,0.319]],"baro":[[0.8203,0.32],[0.8983,0.32]],"ardoise":[[0.4094,0.5509],[0.8646,0.8952]],"jour":[[0.1357,0.8783],[0.1744,0.6231]],"sem":[[0.2236,0.8783],[0.2635,0.6231]],"mois":[[0.3182,0.8783],[0.3578,0.6231]],"plaque":[[0.1738,0.5203],[0.3043,0.5668]],"etiq":[[[0.1163,0.9041],[0.1837,0.9594]],[[0.2078,0.9041],[0.2746,0.9594]],[[0.3036,0.9041],[0.3711,0.9594]]],"flamme":[[0.0383426097711812,0.771513353115727],[0.06307977736549165,0.8269040553907022]]},"tablette":{"jardin":[[0.2685,0.213],[0.4272,0.213]],"maison":[[0.7315,0.213],[0.8901,0.213]],"vent":[[0.2685,0.4846],[0.4272,0.4846]],"baro":[[0.7315,0.4846],[0.8901,0.4846]],"ardoise":[[0.4167,0.6457],[0.9611,0.9623]],"jour":[[0.0416,0.9283],[0.0974,0.777]],"sem":[[0.1638,0.9283],[0.2196,0.777]],"mois":[[0.286,0.9283],[0.3419,0.777]],"plaque":[[0.0972,0.6716],[0.2935,0.7025]],"etiq":[[[0.0165,0.9435],[0.1124,0.9764]],[[0.1387,0.9435],[0.2346,0.9764]],[[0.2609,0.9435],[0.3568,0.9764]]]},"portrait":{"jardin":[[0.258,0.2077],[0.418,0.2077]],"maison":[[0.742,0.2077],[0.902,0.2077]],"vent":[[0.258,0.3692],[0.418,0.3692]],"baro":[[0.742,0.3692],[0.902,0.3692]],"ardoise":[[0.0771,0.4727],[0.9229,0.7196]],"jour":[[0.0895,0.9063],[0.1689,0.7823]],"sem":[[0.3375,0.9063],[0.4169,0.7823]],"mois":[[0.5855,0.9063],[0.6649,0.7823]],"plaque":[[0.17,0.7369],[0.47,0.76]],"etiq":[[[0.0211,0.9244],[0.2151,0.9627]],[[0.2691,0.9244],[0.4631,0.9627]],[[0.5171,0.9244],[0.7111,0.9627]]],"flamme":[[0.8651599999999999,0.8896000000000001],[0.9123600000000001,0.9150153846153846]]}};
const RATIO = { paysage: 0.6252, tablette: 1.5, portrait: 2.6 };
const SVGNS = "http://www.w3.org/2000/svg";
function forme(p, n, a, t) { const e = document.createElementNS(SVGNS, n); for (const k in a) e.setAttribute(k, a[k]); if (t !== undefined) e.textContent = t; p.append(e); return e; }
const polaire = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)];
const arc = (r, a, b) => { const p = polaire(r, a), q = polaire(r, b); return `M${p}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${q}`; };

// Un cadran de rayon 100, aiguille de −130° à +130°
function cadran(S, [c, bord], k, o) {
  const cx = c[0] * 1000, cy = c[1] * k, R = (bord[0] - c[0]) * 1000, g = forme(S, "g", { transform: `translate(${cx} ${cy}) scale(${R / 100})`, class: "cadran" });
  const ang = (v) => -130 + (260 * (Math.min(o.max, Math.max(o.min, v)) - o.min)) / (o.max - o.min);
  for (const [a, b, col] of o.zones || []) forme(g, "path", { d: arc(88, ang(a), ang(b)), stroke: col, "stroke-width": 7, fill: "none" });
  for (let v = o.min; v <= o.max + 1e-6; v += o.fin) {
    const gros = Math.abs((v - o.min) / o.pas - Math.round((v - o.min) / o.pas)) < 1e-6, a = ang(v), p = polaire(gros ? 78 : 85, a), q = polaire(92, a);
    forme(g, "path", { d: `M${p}L${q}`, stroke: "#2a231a", "stroke-width": gros ? 2.4 : 1.1 });
    if (gros && !(o.mots && (v === o.min || v === o.max))) { const t = polaire(65, a); forme(g, "text", { x: t[0], y: t[1] + 5, "text-anchor": "middle", class: "nb" }, String(v)); }
  }
  (o.mots || []).forEach(([v, t]) => { const p = polaire(46, ang(v)); forme(g, "text", { x: p[0], y: p[1] + 3, "text-anchor": "middle", class: "mot" }, t); });
  o.nom.forEach((t, i) => forme(g, "text", { x: 0, y: 31 + i * 12, "text-anchor": "middle", class: "nom" }, t));
  forme(g, "text", { x: 0, y: 55, "text-anchor": "middle", class: "val" }, o.texte);
  if (o.sous) forme(g, "text", { x: 0, y: 69, "text-anchor": "middle", class: "nom" }, o.sous);
  if (o.repere !== undefined && o.repere !== null) { const h = forme(g, "g", { transform: `rotate(${ang(o.repere)})` }); forme(h, "path", { d: "M0 0V-70", stroke: "#a87626", "stroke-width": 2.6 }); forme(h, "circle", { cy: -58, r: 4.5, fill: "none", stroke: "#a87626", "stroke-width": 2.2 }); }
  if (o.v !== null) {
    const a = ang(o.v), forma = "M-1.3-83Q0-85 1.3-83L4.6-2L4.3 15Q0 17-4.3 15L-4.6-2Z", om = forme(g, "g", { transform: "translate(3.5 5.5)", filter: "url(#flou)", opacity: 0.38 });
    forme(om, "path", { d: forma, transform: `rotate(${a})`, fill: "#1b130a" }); forme(om, "circle", { r: 9.5, fill: "#1b130a" }); forme(g, "path", { d: forma, class: "aig", transform: `rotate(${a})`, fill: "url(#acier)" });
  }
  forme(g, "circle", { r: 9, fill: "url(#moyeu)", stroke: "#5b3f10", "stroke-width": 0.8 }); forme(g, "circle", { r: 4.2, fill: "url(#moyeu)", stroke: "#8a6420", "stroke-width": 0.7 });
  forme(g, "path", { d: "M-84-34A91 91 0 0 1-20-88.5Q-58-66-84-34Z", fill: "url(#reflet)" });      // reflet du verre
}
// Texte creusé dans le bois : ombre en haut des lettres, fond de gravure, arête éclairée en bas
const GRAVURE = { fond: "#1d0d04", creux: "#f3e4c4", arete: "rgba(255,214,160,.38)" };
function graver(S, x, y, t, gras, texte, id) {
  const d = t * 0.055, a = { x, "text-anchor": "middle", "font-size": t, "font-weight": gras, class: "taille" }, c = forme(S.querySelector("defs"), "clipPath", { id }); forme(c, "text", { ...a, y }, texte);
  forme(S, "text", { ...a, x: x + d * 0.5, y: y + d, style: `fill:${GRAVURE.arete}` }, texte); forme(S, "text", { ...a, y, style: `fill:${GRAVURE.fond}` }, texte);
  forme(forme(S, "g", { "clip-path": `url(#${id})` }), "text", { ...a, x: x + d * 0.7, y: y + d * 1.15, style: `fill:${GRAVURE.creux}` }, texte);
}
// Éprouvette de la photo, remplie d'une eau photographiée
function tube(S, [bas, haut], etiq, k, o) {
  const x = bas[0] * 1000, w = (haut[0] - bas[0]) * 1000, y0 = bas[1] * k, y1 = haut[1] * k, h = y0 - y1, e = o.v === null ? 0 : Math.min(1, o.v / o.max) * h * 0.92, r = w / 2, ry = w * 0.075, z = w / 178, id = "tu" + Math.round(x);
  if (e > 0.3) {
    const c = forme(S.querySelector("defs"), "clipPath", { id }); forme(c, "path", { d: `M${x} ${y1}V${y0 - ry * 0.6}A${r} ${ry} 0 0 0 ${x + w} ${y0 - ry * 0.6}V${y1}Z` });
    const n = y0 - ry - e, g = forme(S, "g", { "clip-path": `url(#${id})` }), c2 = forme(S.querySelector("defs"), "clipPath", { id: id + "b" }); forme(c2, "path", { d: `M${x} ${y0 + 5}V${n + 26 * z}H${x + w}V${y0 + 5}Z` });
    const im = (src, y, H, a = {}) => forme(g, "image", { href: adresse(src), x, y, width: w, height: H, preserveAspectRatio: "none", ...a });
    im("images/eau.webp", y0 + ry * 0.4 - 814 * z, 814 * z, { "clip-path": `url(#${id}b)` }); im("images/eau-haut.webp", n - 19 * z, 100 * z); forme(g, "path", { d: `M${x} ${n}A${r} ${ry} 0 0 1 ${x + w} ${n}V${y0 + 5}H${x}Z`, class: "voile" });
  }
  for (let i = 1; i <= 4; i++) { const y = y0 - ry - (h * 0.92 * i) / 5; forme(S, "path", { d: `M${x + w * 0.5} ${y}q${w * 0.2} ${w * 0.03} ${w * 0.4} 0`, class: "gradu", "stroke-width": w * 0.035 }); }
  const xm = ((etiq[0][0] + etiq[1][0]) / 2) * 1000, a = etiq[0][1] * k, H = (etiq[1][1] - etiq[0][1]) * k, L = (etiq[1][0] - etiq[0][0]) * 1000, t = Math.min(H * 0.4, L * 0.2);
  graver(S, xm, a + H * 0.47, t * 1.04, 800, o.texte, id + "v"); graver(S, xm, a + H * 0.84, t * 0.84, 700, o.nom, id + "n");
}
function dessinerInstruments(m, avant, fmt) {
  const S = $("cadrans"), k = 1000 * RATIO[fmt], P = PLACES[fmt]; S.replaceChildren(); S.setAttribute("viewBox", `0 0 1000 ${k}`);
  const D = forme(S, "defs", {}), degr = (n, id, a, L) => { const g = forme(D, n, { id, ...a }); L.forEach(([o, c, p = 1]) => forme(g, "stop", { offset: o, "stop-color": c, "stop-opacity": p })); };
  degr("radialGradient", "moyeu", { cx: 0.36, cy: 0.3, r: 0.8 }, [[0, "#fff0bd"], [0.35, "#d7a845"], [0.75, "#94681c"], [1, "#5a3c0c"]]); degr("linearGradient", "acier", {}, [[0, "#33363a"], [0.45, "#0e1012"], [1, "#26282b"]]); degr("linearGradient", "reflet", { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, "#fff", 0.5], [0.6, "#eaf3ff", 0.16], [1, "#fff", 0]]);
  forme(forme(D, "filter", { id: "flou", x: "-60%", y: "-60%", width: "220%", height: "220%" }), "feGaussianBlur", { stdDeviation: 2.4 });
  const petit = fmt === "portrait"; S.setAttribute("class", fmt);
  const deg = (v) => (v === null ? "–" : nb(v) + "°"), hum = (v) => (v === null ? "" : "humidité " + nb(v, 0) + " %");
  cadran(S, P.jardin, k, { min: -10, max: 40, pas: 10, fin: 2, v: m.text, nom: ["Jardin"], texte: deg(m.text), sous: hum(m.hext), zones: [[-10, 0, "#2f8fd0"], [30, 40, "#f0861f"]] });
  cadran(S, P.maison, k, { min: 10, max: 30, pas: 5, fin: 1, v: m.tint, nom: ["Maison"], texte: deg(m.tint), sous: hum(m.hint), zones: [[18, 22, "#58a63a"]] });
  cadran(S, P.vent, k, { min: 0, max: 100, pas: 20, fin: 5, v: m.vent, repere: m.rafale, nom: ["Vent"], texte: m.vent === null ? "–" : nb(m.vent, 0), sous: m.rafale === null ? "km/h" : "km/h, rafale " + nb(m.rafale, 0), zones: [[50, 75, "#f2ab18"], [75, 100, "#d02c24"]] });
  const ec = avant === null || m.prel === null ? null : m.prel - avant;
  cadran(S, P.baro, k, { min: 970, max: 1050, pas: 20, fin: 2, v: m.prel, repere: avant, nom: ["Pression"], texte: m.prel === null ? "–" : String(Math.round(m.prel)), sous: "hPa" + (ec === null ? "" : Math.abs(ec) < 1 ? ", stable" : ec > 0 ? ", en hausse" : ", en baisse"), mots: [[983, "Pluie"], [1010, "Variable"], [1037, "Beau"]] });
  [["jour", m.pjour, 30, "aujourd’hui"], ["sem", m.psem, 60, "semaine"], ["mois", m.pmois, 150, "mois"]].forEach(([n, v, max, nom], i) => tube(S, P[n], P.etiq[i], k, { v, max, texte: v === null ? "–" : nb(v) + " mm", nom }));
  const [q0, q1] = P.plaque, hp = (q1[1] - q0[1]) * k, xp = ((q0[0] + q1[0]) / 2) * 1000, dit = m.averse > 0 ? `Il tombe ${nb(m.averse)} mm/h` : "Pluie tombée", tp = Math.min(hp * 0.6, ((q1[0] - q0[0]) * 1000 * 1.72) / dit.length); for (const [d, c] of [[0.05, "relief"], [0, "grave"]]) forme(S, "text", { x: xp, y: q0[1] * k + hp / 2 + tp * (0.34 + d), "text-anchor": "middle", class: c, "font-size": tp, "font-weight": 700 }, dit);
  // buée et gouttes quand l'air est très humide ou qu'il pleut
  const n = m.averse > 0 ? 110 : m.hext > 88 ? 60 : 0;
  for (let i = 0; i < n; i++) {
    const c = [P.jardin, P.maison, P.vent, P.baro][i % 4], R = (c[1][0] - c[0][0]) * 1000, a = GRAINES[i] * 6.28, d = R * (0.35 + 0.62 * Math.sqrt(GRAINES[i + 99])), r = R * (0.008 + GRAINES[i + 50] ** 3 * 0.028), x = c[0][0] * 1000 + d * Math.cos(a), y = c[0][1] * k + d * Math.sin(a);
    forme(S, "ellipse", { cx: x, cy: y, rx: r, ry: r * 1.15, fill: "#fff", "fill-opacity": 0.22, stroke: "#3b4a55", "stroke-opacity": 0.35, "stroke-width": r * 0.22 }); forme(S, "circle", { cx: x - r * 0.35, cy: y - r * 0.4, r: r * 0.28, fill: "#fff" });
  }
  const B = $("bougie"), F = P.flamme; B.hidden = !F; if (F) B.style.cssText = `left:${F[0][0] * 100}%;top:${F[0][1] * 100}%;width:${(F[1][0] - F[0][0]) * 100}%;height:${(F[1][1] - F[0][1]) * 100}%`;
  // ardoise
  $("etat-station").textContent = cles && m.pabs !== null ? `Piles du capteur : ${m.piles === null ? "état inconnu" : m.piles === 1 ? "à changer" : "bonnes"}. Pression absolue : ${nb(m.pabs, 0)} hPa.` : "";
  const A = $("ardoise"), [a, b] = P.ardoise, { lever, coucher } = leverCoucher(m.heure);
  A.style.cssText = `left:${a[0] * 100}%;top:${a[1] * 100}%;width:${(b[0] - a[0]) * 100}%;height:${(b[1] - a[1]) * 100}%`; A.className = fmt;
  const ligne = (x, y) => { const r = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = x; dd.textContent = y; r.append(dt, dd); return r; };
  const ciel = document.createElement("div"), sv = forme(ciel, "svg", { viewBox: "4 8 292 112", role: "img", "aria-label": "Course du soleil et lune" }), sec = document.createElement("dl"), sec2 = document.createElement("dl"); ciel.className = "astres"; craieSoleil(sv, m, lever, coucher);
  sec2.append(ligne("Durée du jour", lever && coucher ? duree(coucher - lever) : "–"), ligne("Lune", nomLune(phaseLune(m.heure)))); ciel.append(sec2);
  for (const [x, y] of conseils(m)) sec.append(ligne(x, y)); if (m.piles === 1) sec.append(ligne("Piles du capteur", "à changer"));
  A.replaceChildren(ciel, sec);
}
const duree = (ms) => { const t = Math.round(ms / 6e4); return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, "0")}`; };
// Grammes d'eau par m³ d'air : permet de savoir si aérer assèche la maison
const eauAir = (t, h) => (216.7 * (h / 100) * 6.112 * Math.exp((17.62 * t) / (243.12 + t))) / (273.15 + t);
function conseils(m) {
  const L = [], v = m.vent, R = [[1, "calme"], [12, "très léger"], [20, "petite brise"], [29, "jolie brise"], [39, "bonne brise"], [50, "vent frais"], [62, "grand frais"], [75, "coup de vent"], [89, "fort coup de vent"], [1e9, "tempête"]];
  L.push(["Température ressentie", m.ressenti === null ? "–" : nb(m.ressenti) + "°"]);
  L.push(["Force du vent", v === null ? "–" : R.find((x) => v < x[0])[1]]);
  if (m.text !== null && m.rosee !== null) { const e = m.text - m.rosee; L.push(["Rosée ou brume", v !== null && v > 15 ? "peu probable" : e < 1.5 ? "probable" : e < 3 ? "possible" : "peu probable"]); }
  L.push(["Soleil (UV)", m.uv === null ? "–" : m.uv < 3 ? "sans risque" : m.uv < 6 ? "chapeau conseillé" : m.uv < 8 ? "protégez-vous" : "évitez midi"]);
  if (m.hint !== null) L.push(["Air de la maison", m.hint < 40 ? "un peu sec" : m.hint <= 60 ? "confortable" : "un peu humide"]);
  if (m.text !== null && m.hext !== null && m.tint !== null && m.hint !== null) L.push(["Aérer la maison", m.averse > 0 || m.rafale > 50 ? "plus tard" : m.text > 25 && m.text > m.tint ? "ce soir" : eauAir(m.tint, m.hint) - eauAir(m.text, m.hext) > 0.8 ? "bon moment" : "peu utile"]);
  return L;
}
// Dessin à la craie : arc du soleil entre lever et coucher, lune du jour
function craieSoleil(S, m, lever, coucher) {
  const C = "#f3f1e8", J = "#ffe08a", f = lever && coucher ? (m.heure - lever) / (coucher - lever) : -1, jour = f >= 0 && f <= 1, P = (q) => [150 - 118 * Math.cos(q * Math.PI), 86 - 68 * Math.sin(q * Math.PI)];
  forme(S, "path", { d: "M10 87C70 85 210 88 290 86", stroke: C, "stroke-width": 1.8, fill: "none", "stroke-linecap": "round" });
  forme(S, "path", { d: "M32 86A118 68 0 0 1 268 86", stroke: C, "stroke-width": 1.5, "stroke-dasharray": "2 6", fill: "none", "stroke-linecap": "round", opacity: 0.8 });
  if (jour) {
    const [x, y] = P(f); forme(S, "path", { d: Array.from({ length: 25 }, (_, i) => (i ? "L" : "M") + P((f * i) / 24).map((q) => q.toFixed(1)).join(" ")).join(""), stroke: J, "stroke-width": 2.6, fill: "none", "stroke-linecap": "round" });
    forme(S, "circle", { cx: x, cy: y, r: 9, fill: J }); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; forme(S, "path", { d: `M${x + 12.5 * Math.cos(a)} ${y + 12.5 * Math.sin(a)}L${x + 17 * Math.cos(a)} ${y + 17 * Math.sin(a)}`, stroke: J, "stroke-width": 2, "stroke-linecap": "round" }); }
  }
  const p = phaseLune(m.heure), q = Math.cos(p * 2 * Math.PI), r = 15, cx = 150, cy = 56, d = p < 0.5 ? 1 : 0;      // lune : contour, puis partie éclairée
  forme(S, "circle", { cx, cy, r, fill: "none", stroke: C, "stroke-width": 1.2, opacity: 0.65 });
  forme(S, "path", { d: `M${cx} ${cy - r}A${r} ${r} 0 0 ${d} ${cx} ${cy + r}A${Math.abs(q) * r} ${r} 0 0 ${(q > 0) === (d === 1) ? 0 : 1} ${cx} ${cy - r}Z`, fill: C, opacity: 0.92 });
  forme(S, "text", { x: 32, y: 108, "text-anchor": "middle" }, lever ? heure(lever) : "–"); forme(S, "text", { x: 268, y: 108, "text-anchor": "middle" }, coucher ? heure(coucher) : "–");
}
