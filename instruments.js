// Emplacement des instruments dans les images du décor (en fraction de l'image).
const PLACES = /*PLACES*/{"paysage":{"jardin":[[0.1864,0.2811],[0.2638,0.2811]],"maison":[[0.3955,0.2811],[0.4729,0.2811]],"vent":[[0.6045,0.2811],[0.6819,0.2811]],"baro":[[0.8136,0.2811],[0.891,0.2811]],"ardoise":[[0.4132,0.5051],[0.8504,0.8396]],"jour":[[0.1224,0.8537],[0.1607,0.583]],"sem":[[0.217,0.8537],[0.2553,0.583]],"mois":[[0.3116,0.8537],[0.3499,0.583]]},"tablette":{"jardin":[[0.2675,0.2104],[0.3987,0.2104]],"maison":[[0.7325,0.2104],[0.8637,0.2104]],"vent":[[0.2675,0.4385],[0.3987,0.4385]],"baro":[[0.7325,0.4385],[0.8637,0.4385]],"ardoise":[[0.361,0.6126],[0.8694,0.9577]],"jour":[[0.041,0.9644],[0.0931,0.7804]],"sem":[[0.1357,0.9644],[0.1878,0.7804]],"mois":[[0.2304,0.9644],[0.2825,0.7804]]},"portrait":{"jardin":[[0.258,0.2057],[0.4189,0.2057]],"maison":[[0.742,0.2057],[0.9028,0.2057]],"vent":[[0.258,0.369],[0.4189,0.369]],"baro":[[0.742,0.369],[0.9028,0.369]],"ardoise":[[0.0732,0.4847],[0.9268,0.7371]],"jour":[[0.0942,0.9661],[0.1747,0.8504]],"sem":[[0.3345,0.9661],[0.4149,0.8504]],"mois":[[0.5747,0.9661],[0.6551,0.8504]]}};
const RATIO = { paysage: 0.64, tablette: 1.5, portrait: 2.6 };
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
  if (o.v !== null) for (const [cl, dx, dy] of [["ombre", 2.5, 4], ["aig", 0, 0]]) forme(forme(g, "g", { transform: `translate(${dx} ${dy})` }), "path", { d: "M-1.4-80L1.4-80L4 0L2.6 14L-2.6 14L-4 0Z", class: cl, transform: `rotate(${ang(o.v)})` });
  forme(g, "circle", { r: 7, fill: "#b98a35", stroke: "#6d4c14", "stroke-width": 1 }); forme(g, "circle", { cx: -2, cy: -2, r: 2.4, fill: "#f4dfa6" });
}
function tube(S, [bas, haut], k, o) {
  const x = bas[0] * 1000, w = (haut[0] - bas[0]) * 1000, y0 = bas[1] * k, y1 = haut[1] * k, h = y0 - y1, e = o.v === null ? 0 : Math.min(1, o.v / o.max) * h * 0.94;
  if (e > 0.5) {
    const r = w / 2, ry = w * 0.11; forme(S, "path", { d: `M${x} ${y0 - e}V${y0 - ry}A${r} ${ry} 0 0 0 ${x + w} ${y0 - ry}V${y0 - e}Z`, fill: "url(#eau)" });
    forme(S, "ellipse", { cx: x + r, cy: y0 - e, rx: r, ry, fill: "#9fd0ea", "fill-opacity": 0.75, stroke: "#e8f6fd", "stroke-width": 1 });
    forme(S, "path", { d: `M${x + w * 0.2} ${y0 - e + 3}V${y0 - ry - 3}`, stroke: "#fff", "stroke-opacity": 0.45, "stroke-width": w * 0.07, "stroke-linecap": "round" });
  }
  for (let i = 1; i <= 4; i++) { const y = y0 - (h * 0.94 * i) / 5; forme(S, "path", { d: `M${x + w * 0.6} ${y}H${x + w * 0.95}`, class: "gradu" }); }
  const t = o.taille; forme(S, "text", { x: x + w / 2, y: o.dessus ? y1 - t * 2.1 : y0 + t * 2.75, "text-anchor": "middle", class: "bois", "font-size": t * 1.2, "font-weight": 700 }, o.texte); forme(S, "text", { x: x + w / 2, y: o.dessus ? y1 - t * 0.95 : y0 + t * 3.95, "text-anchor": "middle", class: "bois", "font-size": t }, o.nom);
}
function dessinerInstruments(m, avant, fmt) {
  const S = $("cadrans"), k = 1000 * RATIO[fmt], P = PLACES[fmt]; S.replaceChildren(); S.setAttribute("viewBox", `0 0 1000 ${k}`);
  const g = forme(forme(S, "defs", {}), "linearGradient", { id: "eau" }); [["0", "#1c5f8f", 0.85], ["0.35", "#5fa9d3", 0.7], ["1", "#174f7a", 0.88]].forEach(([a, c, b]) => forme(g, "stop", { offset: a, "stop-color": c, "stop-opacity": b }));
  const petit = fmt === "portrait"; S.setAttribute("class", fmt);
  const deg = (v) => (v === null ? "–" : nb(v) + "°"), hum = (v) => (v === null ? "" : "humidité " + nb(v, 0) + " %");
  cadran(S, P.jardin, k, { min: -10, max: 40, pas: 10, fin: 2, v: m.text, nom: ["Jardin"], texte: deg(m.text), sous: hum(m.hext), zones: [[-10, 0, "#4d8fbd"], [30, 40, "#dd8330"]] });
  cadran(S, P.maison, k, { min: 10, max: 30, pas: 5, fin: 1, v: m.tint, nom: ["Maison"], texte: deg(m.tint), sous: hum(m.hint), zones: [[18, 22, "#6f9a4f"]] });
  cadran(S, P.vent, k, { min: 0, max: 100, pas: 20, fin: 5, v: m.vent, repere: m.rafale, nom: ["Vent"], texte: m.vent === null ? "–" : nb(m.vent, 0), sous: m.rafale === null ? "km/h" : "km/h, rafale " + nb(m.rafale, 0), zones: [[50, 75, "#e0b437"], [75, 100, "#c23a30"]] });
  const ec = avant === null || m.prel === null ? null : m.prel - avant;
  cadran(S, P.baro, k, { min: 970, max: 1050, pas: 20, fin: 2, v: m.prel, repere: avant, nom: ["Pression"], texte: m.prel === null ? "–" : String(Math.round(m.prel)), sous: "hPa" + (ec === null ? "" : Math.abs(ec) < 1 ? ", stable" : ec > 0 ? ", en hausse" : ", en baisse"), mots: [[983, "Pluie"], [1010, "Variable"], [1037, "Beau"]] });
  const t = fmt === "paysage" ? 13.5 : fmt === "tablette" ? 17 : 36;
  for (const [n, v, max, nom] of [["jour", m.pjour, 30, fmt === "tablette" ? "jour" : "aujourd’hui"], ["sem", m.psem, 60, "semaine"], ["mois", m.pmois, 150, "mois"]]) tube(S, P[n], k, { v, max, texte: v === null ? "–" : nb(v) + " mm", nom, taille: t, dessus: fmt !== "paysage" });
  const xt = ((P.jour[0][0] + P.mois[1][0]) / 2) * 1000, yt = P.jour[1][1] * k - t * (fmt === "paysage" ? 1.5 : 4); forme(S, "text", { x: xt, y: yt, "text-anchor": "middle", class: "bois", "font-size": t * 1.25, "font-weight": 700 }, m.averse > 0 ? `Il tombe ${nb(m.averse)} mm/h` : "Pluie tombée");
  // buée et gouttes quand l'air est très humide ou qu'il pleut
  const n = m.averse > 0 ? 110 : m.hext > 88 ? 60 : 0;
  for (let i = 0; i < n; i++) {
    const c = [P.jardin, P.maison, P.vent, P.baro][i % 4], R = (c[1][0] - c[0][0]) * 1000, a = GRAINES[i] * 6.28, d = R * (0.35 + 0.62 * Math.sqrt(GRAINES[i + 99])), r = R * (0.008 + GRAINES[i + 50] ** 3 * 0.028), x = c[0][0] * 1000 + d * Math.cos(a), y = c[0][1] * k + d * Math.sin(a);
    forme(S, "ellipse", { cx: x, cy: y, rx: r, ry: r * 1.15, fill: "#fff", "fill-opacity": 0.22, stroke: "#3b4a55", "stroke-opacity": 0.35, "stroke-width": r * 0.22 }); forme(S, "circle", { cx: x - r * 0.35, cy: y - r * 0.4, r: r * 0.28, fill: "#fff" });
  }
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
