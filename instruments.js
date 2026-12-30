// Emplacement des instruments dans les images du décor (en fraction de l'image).
const PLACES = /*PLACES*/{"paysage":{"hext":[[0.1864,0.2158],[0.2638,0.2158]],"hint":[[0.3955,0.2158],[0.4729,0.2158]],"uv":[[0.6045,0.2158],[0.6819,0.2158]],"pabs":[[0.8136,0.2158],[0.891,0.2158]],"ardoise":[[0.4354,0.5088],[0.8277,0.8442]],"sem":[[0.1224,0.8537],[0.1607,0.583]],"mois":[[0.222,0.8537],[0.2603,0.583]],"an":[[0.3215,0.8537],[0.3599,0.583]]},"tablette":{"hext":[[0.2675,0.1781],[0.4005,0.1781]],"hint":[[0.7325,0.1781],[0.8654,0.1781]],"uv":[[0.2675,0.4192],[0.4005,0.4192]],"pabs":[[0.7325,0.4192],[0.8654,0.4192]],"ardoise":[[0.373,0.673],[0.8312,0.9601]],"sem":[[0.068,0.9644],[0.1201,0.7804]],"mois":[[0.1628,0.9644],[0.2148,0.7804]],"an":[[0.2575,0.9644],[0.3096,0.7804]]},"portrait":{"hext":[[0.258,0.1498],[0.4189,0.1498]],"hint":[[0.742,0.1498],[0.9028,0.1498]],"uv":[[0.258,0.3429],[0.4189,0.3429]],"pabs":[[0.742,0.3429],[0.9028,0.3429]],"ardoise":[[0.0998,0.4657],[0.9002,0.6987]],"sem":[[0.0942,0.956],[0.1747,0.8223]],"mois":[[0.3345,0.956],[0.4149,0.8223]],"an":[[0.5747,0.956],[0.6551,0.8223]]}};
const RATIO = { paysage: 0.64, tablette: 1.5, portrait: 2.25 };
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
  const pc = (v) => (v === null ? "–" : nb(v, 0) + " %");
  cadran(S, P.hext, k, { min: 0, max: 100, pas: 20, fin: 5, v: m.hext, nom: [petit ? "Jardin" : "Humidité du jardin"], texte: pc(m.hext), sous: petit ? "humidité" : "", zones: [[80, 100, "#4d8fbd"]] });
  cadran(S, P.hint, k, { min: 0, max: 100, pas: 20, fin: 5, v: m.hint, nom: [petit ? "Maison" : "Humidité maison"], texte: pc(m.hint), sous: petit ? "humidité" : m.hint === null ? "" : m.hint < 40 ? "air un peu sec" : m.hint <= 60 ? "confortable" : "un peu humide", zones: [[40, 60, "#6f9a4f"]] });
  cadran(S, P.uv, k, { min: 0, max: 12, pas: 2, fin: 1, v: m.uv, nom: ["Indice UV"], texte: m.uv === null ? "–" : nb(m.uv, 0), sous: m.uv === null ? "" : m.uv < 3 ? "faible" : m.uv < 6 ? "modéré" : m.uv < 8 ? "élevé" : m.uv < 11 ? "très élevé" : "extrême", zones: [[0, 3, "#6f9a4f"], [3, 6, "#e0b437"], [6, 8, "#dd8330"], [8, 11, "#c23a30"], [11, 12, "#7d4a9c"]] });
  cadran(S, P.pabs, k, { min: 970, max: 1050, pas: 20, fin: 2, v: m.prel, repere: avant, nom: ["Baromètre"], texte: m.prel === null ? "–" : String(Math.round(m.prel)), sous: petit || avant === null ? "hPa" : "hPa (doré : il y a 3 h)", mots: [[983, "Pluie"], [1010, "Variable"], [1037, "Beau"]] });
  const t = fmt === "paysage" ? 13.5 : fmt === "tablette" ? 17.5 : 36;
  tube(S, P.sem, k, { v: m.psem, max: 50, texte: nb(m.psem) + " mm", nom: "semaine", taille: t, dessus: fmt !== "paysage" });
  tube(S, P.mois, k, { v: m.pmois, max: 150, texte: nb(m.pmois) + " mm", nom: "mois", taille: t, dessus: fmt !== "paysage" });
  tube(S, P.an, k, { v: m.pan, max: 1000, texte: nb(m.pan, m.pan >= 100 ? 0 : 1) + " mm", nom: "année", taille: t, dessus: fmt !== "paysage" });
  // buée et gouttes quand l'air est très humide ou qu'il pleut
  const n = m.averse > 0 ? 110 : m.hext > 88 ? 60 : 0;
  for (let i = 0; i < n; i++) {
    const c = [P.hext, P.hint, P.uv, P.pabs][i % 4], R = (c[1][0] - c[0][0]) * 1000, a = GRAINES[i] * 6.28, d = R * (0.35 + 0.62 * Math.sqrt(GRAINES[i + 99])), r = R * (0.008 + GRAINES[i + 50] ** 3 * 0.028), x = c[0][0] * 1000 + d * Math.cos(a), y = c[0][1] * k + d * Math.sin(a);
    forme(S, "ellipse", { cx: x, cy: y, rx: r, ry: r * 1.15, fill: "#fff", "fill-opacity": 0.22, stroke: "#3b4a55", "stroke-opacity": 0.35, "stroke-width": r * 0.22 }); forme(S, "circle", { cx: x - r * 0.35, cy: y - r * 0.4, r: r * 0.28, fill: "#fff" });
  }
  // ardoise
  const A = $("ardoise"), [a, b] = P.ardoise, { lever, coucher } = leverCoucher(m.heure);
  A.style.cssText = `left:${a[0] * 100}%;top:${a[1] * 100}%;width:${(b[0] - a[0]) * 100}%;height:${(b[1] - a[1]) * 100}%`; A.className = fmt;
  const u = (v, x, d) => (v === null ? "–" : nb(v, d) + " " + x);
  A.replaceChildren(...[
    ["Ressenti", u(m.ressenti, "°C")], ["Point de rosée", u(m.rosee, "°C")], ["Lumière", u(m.soleil, "W/m²", 0)], ["Rafale", u(m.rafale, "km/h", 0)], ["Pluie en ce moment", u(m.averse, "mm/h")],
    ["Lever du soleil", lever ? heure(lever) : "–"], ["Coucher du soleil", coucher ? heure(coucher) : "–"], ["Lune", nomLune(phaseLune(m.heure))], ["Pression absolue", u(m.pabs, "hPa", 0)], ["Piles du capteur", m.piles === null ? "–" : m.piles === 1 ? "à changer" : "bonnes"],
  ].map(([x, y]) => { const r = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = x; dd.textContent = y; r.append(dt, dd); return r; }));
}
