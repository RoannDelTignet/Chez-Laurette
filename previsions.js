// Page « Prévisions » : une fenêtre par jour, puis les prochaines heures.
// Source : modèles AROME et ARPEGE de Météo-France, servis sans clé par Open-Meteo (données CC BY 4.0).
// PREV : { maj, h: [{ t, temp, pluie, vent, raf, dir, code }], j: [{ t, min, max, pluie, raf, code }] }, codes météo WMO.
let PREV = null, pvDuree = 24, pvVu = "", pvErreur = "", pvEnCours = null, LIEU = { nom: "Nantes", lat: CONFIG.latitude, lon: CONFIG.longitude, defaut: true };
try { const l = JSON.parse(localStorage.getItem("chez-laurette-lieu")); if (l && isFinite(l.lat) && isFinite(l.lon)) LIEU = l; } catch (e) { /* Nantes */ }
const pvPlacer = () => { CONFIG.latitude = LIEU.lat; CONFIG.longitude = LIEU.lon; }; pvPlacer();          // lever et coucher du soleil au même endroit
const TEMPS = (c) => c === 0 ? ["Grand soleil", 0.04, 1] : c === 1 ? ["Beau temps", 0.2, 1] : c === 2 ? ["Éclaircies", 0.5, 1] : c === 3 ? ["Ciel couvert", 0.95, 0] : c < 50 ? ["Brouillard", 1, 0] : c < 60 ? ["Bruine", 0.95, 0] : c < 70 ? ["Pluie", 1, 0] : c < 80 ? ["Neige", 1, 0] : c < 83 ? ["Averses", 0.7, 0.7] : c < 90 ? ["Averses de neige", 0.8, 0.5] : ["Orages", 1, 0];
const pvPluie = (c) => c >= 51, pvNuit = (t) => hauteurSoleil(t) < -0.83;

// --- Lecture ---------------------------------------------------------------------------------
async function pvJson(url, attente = 15000) {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(attente) : undefined }); } catch (e) { throw new Error("Pas de réponse du service de prévisions. Vérifiez la connexion internet."); }
  if (!r.ok) throw new Error(r.status === 429 ? "Trop de demandes au service de prévisions. Réessayez plus tard." : "Le service de prévisions ne répond pas correctement. Réessayez plus tard."); return r.json();
}
function pvTraduire(d) {
  const H = d.hourly, D = d.daily, h = H.time.map((t, i) => ({ t: t * 1000, temp: H.temperature_2m[i], pluie: H.precipitation[i], vent: H.wind_speed_10m[i], raf: H.wind_gusts_10m[i], dir: H.wind_direction_10m[i], code: H.weather_code[i] })).filter((x) => x.temp !== null && x.pluie !== null && x.vent !== null && x.code !== null)
    // pluie et rafales sont données pour l'heure écoulée : on les range dans l'heure où elles tombent
    .map((x, i, T) => { const n = T[i + 1]; return n ? { ...x, pluie: n.pluie, raf: n.raf, code: n.code >= 51 ? n.code : x.code >= 51 ? (n.code < 51 && n.pluie < 0.1 ? Math.min(3, n.code) : x.code) : x.code } : null; }).filter(Boolean);
  const j = D.time.map((t, i) => {
    const a = t * 1000, q = h.filter((x) => x.t >= a && x.t < minuit(a, 1)); if (q.length < 12 || D.temperature_2m_max[i] === null) return null;
    // temps dominant de la journée (7 h à 21 h) : le code du jour ne garde que le pire moment
    const c = q.filter((x) => { const k = new Date(x.t).getHours(); return k >= 7 && k <= 21; }), ciel = (c.length ? c : q).map((x) => (x.code > 48 ? 3 : x.code)).sort((x, y) => x - y), med = ciel[ciel.length >> 1], p = D.precipitation_sum[i] || 0, w = D.weather_code[i];
    const mouille = q.filter((x) => x.pluie >= 0.2), brume = ciel.filter((x) => x >= 45).length > ciel.length / 2;
    const code = w >= 95 && p >= 1 ? 95 : p >= 0.8 && mouille.length ? (mouille.length <= 5 && med <= 2 && w < 70 ? 80 : w >= 51 ? w : 61) : brume ? 45 : Math.min(3, med);
    return { t: a + 12 * 36e5, min: D.temperature_2m_min[i], max: D.temperature_2m_max[i], pluie: p, raf: D.wind_gusts_10m_max[i], code };
  }).filter(Boolean);
  if (!h.length || !j.length) throw new Error("Les prévisions reçues sont vides. Réessayez plus tard."); return { maj: Date.now(), h, j };
}
function pvLire(force) {
  const cle = `${LIEU.lat},${LIEU.lon}`; if (!PREV) try { const g = JSON.parse(localStorage.getItem("chez-laurette-previsions9")); if (g && g.cle === cle && Date.now() - g.maj < 12 * 36e5) PREV = g; } catch (e) { /* rien en réserve */ }
  if (PREV && PREV.cle !== cle) PREV = null; if (!force && PREV && Date.now() - PREV.maj < 18e5) return Promise.resolve(); if (pvEnCours) return pvEnCours;
  const U = (modele, n) => `https://api.open-meteo.com/v1/forecast?latitude=${LIEU.lat}&longitude=${LIEU.lon}&hourly=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max&models=${modele}&timezone=auto&timeformat=unixtime&forecast_days=${n}`;
  // Météo-France va jusqu'à 4 jours ; la suite vient du modèle européen (ECMWF). S'il manque, on garde les 4 jours.
  return (pvEnCours = Promise.all([pvJson(U("meteofrance_seamless", 5)), pvJson(U("ecmwf_ifs", 9)).then(pvTraduire).catch(() => null)]).then(([d, E]) => {
    const P = pvTraduire(d); if (cle !== `${LIEU.lat},${LIEU.lon}`) return; if (E) { const fin = P.j[P.j.length - 1].t; P.h = [...P.h.filter((x) => x.t < minuit(fin, 1)), ...E.h.filter((x) => x.t >= minuit(fin, 1))]; P.j = [...P.j, ...E.j.filter((x) => x.t > fin + 36e5).map((x) => ({ ...x, suite: true }))].slice(0, 8); }
    PREV = { ...P, cle }; pvErreur = ""; try { localStorage.setItem("chez-laurette-previsions9", JSON.stringify(PREV)); } catch (e) { /* tant pis */ }
  }).catch((e) => { pvErreur = e.message; }).finally(() => { pvEnCours = null; }));
}
const pvSuite = (P) => P.h.filter((x) => x.t > Date.now() - 36e5);
// Phrase en clair : la prochaine pluie, ou la fin de celle qui tombe, puis le gel et le vent
function pvPhrase(P) {
  const q = pvSuite(P).slice(0, 24), mouille = (x) => x.pluie >= 0.2, H = (t) => new Date(t).getHours(), dem = (t) => minuit(t) !== minuit(q[0].t) && H(t) > 0, quand = (t) => (dem(t) ? "demain " : "") + (H(t) ? `vers ${H(t)} h` : "vers minuit"), L = [];
  const i = q.findIndex(mouille);
  if (i < 0) L.push("Pas de pluie dans les prochaines 24 heures"); else { let f = i; while (f < q.length && q.slice(f, f + 2).some(mouille)) f++; const n = nb(q.slice(i, f).reduce((s, x) => s + x.pluie, 0), 0), fin = f < q.length ? q[f].t : 0; L.push(i === 0 ? `La pluie devrait s’arrêter ${fin ? quand(fin) : "demain"}` : `Pluie attendue ${quand(q[i].t)}${fin ? `, jusqu’à ${H(fin) ? H(fin) + " h" : "minuit"}${dem(fin) && !dem(q[i].t) ? " demain" : ""} environ` : ""}${+n > 0 ? ` (${n}\u00a0mm)` : ""}`); }
  const g = q.find((x) => x.temp <= 0.5), vm = q.reduce((a, b) => ((b.raf || 0) > (a.raf || 0) ? b : a)), v = vm.raf || 0; if (g) L.push(`gel possible ${quand(g.t)}`); if (v >= 50) L.push(`rafales jusqu’à ${nb(v, 0)} km/h ${quand(vm.t)}`);
  return L.join(", ") + ".";
}
// Petits dessins peints
function pvIcone(S, x, y, r, code, nuit) {
  const g = forme(S, "g", { transform: `translate(${x} ${y}) scale(${r / 20})`, class: "pv-ic" }), [, , sol] = TEMPS(code), nu = code >= 2;
  if (sol) { const dx = nu ? (nuit ? -8 : -6) : 0, dy = nu ? (nuit ? -8 : -6) : 0, R = nu ? 7 : 8.5; if (nuit) forme(g, "path", { d: `M${dx + 3} ${dy - R}A${R} ${R} 0 1 0 ${dx + R} ${dy + 3}A${R * 0.8} ${R * 0.8} 0 0 1 ${dx + 3} ${dy - R}Z`, fill: "#6f7fa8", stroke: "#26345c", "stroke-width": 1.3 }); else { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; forme(g, "path", { d: `M${dx + (R + 2.5) * Math.cos(a)} ${dy + (R + 2.5) * Math.sin(a)}L${dx + (R + 6) * Math.cos(a)} ${dy + (R + 6) * Math.sin(a)}`, stroke: "#c07c08", "stroke-width": 2.4, "stroke-linecap": "round" }); } forme(g, "circle", { cx: dx, cy: dy, r: R, fill: "#f2b01e", stroke: "#a86a05", "stroke-width": 1.4 }); } }
  if (nu) forme(g, "path", { d: "M-9 9a5.5 5.5 0 0 1-.500-11A8 8 0 0 1 14.5-3a6 6 0 0 1-.500 12z", fill: sol ? "#fdfaf2" : "#aebccd", stroke: "#3c4d68", "stroke-width": 1.5, "stroke-linejoin": "round" });
  if (code === 45 || code === 48) for (const d of [13, 17]) forme(g, "path", { d: `M-10 ${d}h22`, stroke: "#5b6c86", "stroke-width": 1.8, "stroke-linecap": "round" });
  if (pvPluie(code)) for (const d of code < 60 ? [-3, 7] : [-7, 1.5, 10]) forme(g, "path", (code >= 71 && code < 80) || code === 85 ? { d: `M${d} 13v5M${d - 2.2} 14.2l4.4 2.6M${d + 2.2} 14.2l-4.4 2.6`, stroke: "#4a78b5", "stroke-width": 1.3 } : { d: `M${d} 12.5l-2 6`, stroke: "#1f5fb4", "stroke-width": 2.4, "stroke-linecap": "round" });
  if (code >= 95) forme(g, "path", { d: "M4 9l-5 7h4l-2 6 7-8h-4l2-5z", fill: "#f2b01e", stroke: "#a86a05", "stroke-width": 0.9 });
}
const PV_OBJETS = ["lavande", "hortensia", "livres", "siamois", "geranium", "livres", "lavande", "hortensia"];
// --- Le temps qui passe derrière les carreaux ---------------------------------------------------
// Une seule boucle pour toutes les fenêtres, et seules celles qu'on voit sont dessinées.
const pvScenes = new Map(), pvCalme = matchMedia("(prefers-reduced-motion: reduce)"), alea = (a, b) => a + Math.random() * (b - a); let pvTourne = 0, pvAvant = 0;
const pvOeil = new IntersectionObserver((L) => { for (const e of L) { const c = pvScenes.get(e.target); if (c) c.vu = e.isIntersecting; } if (!pvTourne && [...pvScenes.values()].some((c) => c.vu)) pvTourne = requestAnimationFrame(pvBoucle); });
function pvScene(cv, o) {
  const c = { ...o, cv, vu: false, x: cv.getContext("2d"), l: 0, h: 0, P: [], R: [], F: [], eclair: alea(1500, 5000), oiseaux: null, prochain: alea(2000, 16000) }; pvScenes.set(cv, c); pvOeil.observe(cv);
}
function pvPreparer(c) {
  const e = Math.min(2, devicePixelRatio || 1); c.l = c.cv.clientWidth; c.h = c.cv.clientHeight; c.cv.width = c.l * e; c.cv.height = c.h * e; c.x.setTransform(e, 0, 0, e, 0, 0); const S = c.l * c.h / 42000;
  const n = c.neige ? Math.min(170, 55 + c.neige * 12) : c.pluie ? (c.bruine ? 45 : Math.min(150, 42 + c.pluie * 6)) : 0; c.P = Array.from({ length: Math.round(n * S) }, () => ({ x: alea(-0.3, 1.1) * c.l, y: alea(0, 1) * c.h, k: alea(0.35, 1), f: alea(0, 6) }));
  c.R = Array.from({ length: c.pluie ? Math.round((c.bruine ? 3 : Math.min(10, 4 + c.pluie / 3)) * Math.min(1.4, S)) : 0 }, () => ({ x: alea(0.03, 0.97) * c.l, y: alea(-0.2, 0.9) * c.h, r: alea(1.3, 2.5), a: alea(0, 2500), v: 0, tr: [] }));
  c.F = Array.from({ length: c.raf >= 45 && !c.neige ? Math.min(9, Math.round((c.raf - 30) / 9)) : 0 }, () => ({ x: alea(-1.5, 1) * c.l, y: alea(0.35, 0.95) * c.h, a: alea(0, 6), t: alea(2, 3.8), v: alea(0.7, 1.3), c: ["#7a4a1c", "#94672a", "#5d5a22", "#a4561f"][Math.floor(alea(0, 4))] }));
}
function pvDessiner(c, dt) {
  const { x, l, h } = c, k = dt / 16.7, vent = Math.min(1, c.raf / 110); x.clearRect(0, 0, l, h); x.lineCap = "round";
  if (c.orage && (c.eclair -= dt) < 0) {                       // un éclair isolé, sans clignotement
    if (!c.trait) { let a = alea(0.15, 0.85) * l, b = 0; c.trait = [[a, 0]]; while (b < h * 0.46) { a += alea(-9, 9); b += alea(5, 13); c.trait.push([a, b]); } }
    const f = Math.max(0, 1 + c.eclair / 520); x.fillStyle = `rgba(226,234,255,${0.42 * f * f})`; x.fillRect(0, 0, l, h);
    for (const [w, q] of [[5, 0.2], [1.5, 0.95]]) { x.strokeStyle = `rgba(246,246,255,${q * f})`; x.lineWidth = w; x.beginPath(); c.trait.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }
    if (f <= 0) { c.eclair = alea(6000, 13000); c.trait = null; }
  }
  if (c.beau && c.raf < 50) {                                  // quelques oiseaux, de temps en temps
    if (!c.oiseaux && (c.prochain -= dt) < 0) c.oiseaux = { x: -20, y: alea(0.1, 0.34) * h, t: 0, L: Array.from({ length: Math.ceil(alea(1, 4)) }, (_, i) => [-i * alea(9, 15), alea(-7, 7), alea(0, 6)]) };
    const o = c.oiseaux; if (o) { o.x += 0.42 * k; o.t += dt; x.strokeStyle = "rgba(38,46,60,.72)"; x.lineWidth = 1.1; for (const [a, b, f] of o.L) { const p = o.x + a, q = o.y + b + Math.sin(o.t / 900 + f) * 2, u = Math.sin(o.t / 130 + f) * 1.9; x.beginPath(); x.moveTo(p - 3.6, q - u); x.quadraticCurveTo(p - 1.4, q - 0.9, p, q); x.quadraticCurveTo(p + 1.4, q - 0.9, p + 3.6, q - u); x.stroke(); } if (o.x > l + 60) { c.oiseaux = null; c.prochain = alea(14000, 32000); } }
  }
  if (c.neige) for (const p of c.P) { p.f += 0.018 * k; x.fillStyle = `rgba(255,255,255,${0.45 + p.k * 0.5})`; x.beginPath(); x.arc(p.x, p.y, 0.55 + p.k * 1.45, 0, 7); x.fill(); p.x += (Math.sin(p.f * 1.6) * 0.28 + vent * 2.6 * p.k) * k; p.y += (0.32 + p.k * 0.55) * k; if (p.y > h + 3) { p.y = -4; p.x = alea(-0.3 - vent * 0.5, 1.05) * l; } }
  else if (c.pluie) {
    const dx = 0.4 + vent * 4.6, dy = c.bruine ? 3.4 : 7.4, L = c.bruine ? 1.5 : 2.3;
    for (const p of c.P) { const a = dx * p.k, b = dy * (0.5 + p.k * 0.5); x.lineWidth = 0.5 + p.k * (c.bruine ? 0.25 : 0.6); x.strokeStyle = `rgba(228,238,246,${0.2 + p.k * 0.42})`; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + a * L, p.y + b * L); x.stroke(); p.x += a * k; p.y += b * k; if (p.y > h) { p.y = alea(-24, -4); p.x = alea(-0.15 - vent * 0.6, 1.05) * l; } }
  }
  for (const f of c.F) { f.a += 0.11 * f.v * k; f.x += (1.1 + vent * 3.4) * f.v * k; f.y += (Math.sin(f.a * 0.8) * 0.9 - 0.05) * k; x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.scale(1, 0.35 + 0.5 * Math.abs(Math.sin(f.a * 1.3))); x.fillStyle = f.c; x.beginPath(); x.moveTo(-f.t, 0); x.quadraticCurveTo(0, -f.t, f.t, 0); x.quadraticCurveTo(0, f.t, -f.t, 0); x.fill(); x.restore(); if (f.x > l + 12) { f.x = alea(-1.3, -0.05) * l; f.y = alea(0.35, 0.95) * h; } }
  for (const g of c.R) {                                       // gouttes qui glissent sur la vitre, par à-coups
    if ((g.a -= dt) < 0) { g.v = g.v > 0.05 ? 0 : alea(0.25, 1.15); g.a = g.v ? alea(300, 1100) : alea(250, 2400); } if (g.v) { g.y += g.v * k; g.x += Math.sin(g.y / 7) * 0.1 * k; g.tr.push([g.x, g.y]); } if (g.tr.length > 70 || (!g.v && g.tr.length)) g.tr.shift();
    if (g.tr.length > 1) { x.strokeStyle = "rgba(236,243,248,.3)"; x.lineWidth = g.r * 0.9; x.beginPath(); g.tr.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); }
    x.fillStyle = "rgba(60,74,88,.34)"; x.beginPath(); x.ellipse(g.x, g.y, g.r, g.r * 1.3, 0, 0, 7); x.fill(); x.fillStyle = "rgba(255,255,255,.62)"; x.beginPath(); x.ellipse(g.x, g.y + g.r * 0.5, g.r * 0.7, g.r * 0.55, 0, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(g.x - g.r * 0.3, g.y - g.r * 0.5, g.r * 0.26, 0, 7); x.fill();
    if (g.y > h + 5) { g.y = alea(-0.1, 0.3) * h; g.x = alea(0.03, 0.97) * l; g.tr = []; g.v = 0; }
  }
}
function pvBoucle(t) {
  const L = [...pvScenes.values()].filter((c) => c.vu && c.cv.clientWidth); if (!L.length || pvCalme.matches) { for (const c of L) { pvPreparer(c); c.orage = false; pvDessiner(c, 0); } pvTourne = 0; pvAvant = 0; return; }
  pvTourne = requestAnimationFrame(pvBoucle); if (pvAvant && t - pvAvant < 30) return; const dt = pvAvant ? Math.min(60, t - pvAvant) : 33; pvAvant = t;      // 30 images par seconde suffisent et ménagent la batterie
  for (const c of L) { if (c.l !== c.cv.clientWidth || c.h !== c.cv.clientHeight) pvPreparer(c); pvDessiner(c, dt); }
}
function pvFenetres(P) {
  $("pv-jours").replaceChildren(); $("pv-jours2").replaceChildren(); $("pv-suite").hidden = P.j.length < 5; pvScenes.clear(); pvOeil.disconnect();
  P.j.slice(0, 8).forEach((d, i) => {
    const Z = $(i < 4 ? "pv-jours" : "pv-jours2");
    const [mot, nuage, sol] = TEMPS(d.code), s = document.createElement("section"), v = document.createElement("div"), pl = document.createElement("div"); s.className = "pv-jour"; v.className = "vue";
    v.innerHTML = '<div class="pv-ciel"><i class="pv-soleil"></i><canvas class="pv-nu"></canvas><i class="pv-jardin"></i><i class="pv-haie"></i><i class="pv-brume"></i><canvas class="pv-pl"></canvas><i class="pv-gouttes"></i></div><img src="' + adresse(`images/fen-${PV_OBJETS[i]}-${sol >= 0.5 ? "soleil" : PV_OBJETS[i] === "lavande" ? "gris2" : "gris"}.webp`) + '" alt="">'; pl.className = "plaque";
    const g = nuage > 0.9 ? 1 : nuage; v.querySelector(".pv-ciel").style.background = `linear-gradient(${`rgb(${mel([38, 104, 190], [122, 136, 150], g)})`},${`rgb(${mel([164, 208, 242], [192, 200, 206], g)})`} 78%)`; v.querySelector(".pv-soleil").style.opacity = sol; const mois = new Date(d.t).getMonth(), neige = (d.code >= 71 && d.code < 78) || d.code === 85 || d.code === 86;
    const J = v.querySelector(".pv-jardin"); J.style.backgroundImage = `url(${adresse(`images/vue-${neige ? "neige" : mois < 3 || mois > 9 ? "hiver" : "ete"}.webp`)})`; J.style.filter = `brightness(${(d.code >= 95 ? 0.8 : 1.03) - (neige ? 0.06 : 0.22) * g}) saturate(${1.05 - 0.4 * g})`;
    v.querySelector(".pv-brume").style.opacity = d.code === 45 || d.code === 48 ? 1 : pvPluie(d.code) ? 0.28 : 0; v.querySelector(".pv-gouttes").style.opacity = pvPluie(d.code) && !neige ? Math.min(1, 0.55 + d.pluie / 20) : 0;
    const h = document.createElement("h3"), t = document.createElement("p"), a = document.createElement("b"), b = document.createElement("span"), m = document.createElement("p"), e = document.createElement("p"); h.textContent = i === 0 ? "Aujourd’hui" : i === 1 ? "Demain" : (stDate(d.t, { weekday: "long", day: "numeric" }).replace(/ 1$/, " 1er").replace(/^./, (x) => x.toUpperCase()));
    t.className = "tt"; a.textContent = nb(d.max, 0) + "°"; b.textContent = nb(d.min, 0) + "°"; a.title = "Maximum"; b.title = "Minimum"; t.append(a, b); m.className = "mot"; for (const [k, x] of [["", mot], ["tiret", " - "], ["", d.pluie >= 0.2 ? nb(d.pluie, d.pluie < 10 ? 1 : 0) + "\u00a0mm" : "Pas de pluie"]]) { const y = document.createElement("span"); y.className = k; y.textContent = x; m.append(y); } if (d.pluie < 0.2) m.classList.add("sec"); e.textContent = `Rafales ${nb(d.raf, 0)}\u00a0km/h`; e.className = "det"; const o = document.createElement("button"); o.type = "button"; o.className = "pv-ouvrir"; o.setAttribute("aria-label", `Détail de la journée : ${h.textContent}`); o.onclick = () => pvDetail(i); const w = document.createElement("p"); w.className = "pv-voir"; w.textContent = "Détails"; pl.append(h, t, m, e, w); s.append(v, pl, o); Z.append(s);
    cleNuages = "";      // chaque fenêtre a son ciel, même si deux jours se ressemblent
    peindreNuages(v.querySelector(".pv-nu"), nuage, mel([255, 255, 255], [206, 212, 217], g), mel([176, 192, 208], pvPluie(d.code) ? [92, 102, 112] : [146, 156, 165], g));
    // vent : les nuages filent et la haie se balance selon les rafales
    const K = v.querySelector(".pv-haie"); K.style.backgroundImage = J.style.backgroundImage; K.style.filter = J.style.filter; const raf = d.raf || 0;
    v.style.setProperty("--nu", Math.round(Math.max(26, 190 - raf * 1.9)) + "s"); v.style.setProperty("--ha", Math.min(2.6, raf / 34).toFixed(2) + "deg"); v.style.setProperty("--hs", Math.max(1.5, 4.6 - raf / 28).toFixed(2) + "s"); v.style.setProperty("--dec", -i * 7 + "s");
    pvScene(v.querySelector(".pv-pl"), { mois, raf, pluie: pvPluie(d.code) && !neige ? Math.max(0.8, d.pluie) : 0, bruine: d.code >= 51 && d.code < 58, neige: neige ? Math.max(1, d.pluie) : 0, orage: d.code >= 95, beau: d.code <= 2 });
  });
}
function pvHeures(P) {
  const Z = $("pv-heures"); Z.replaceChildren(); const W = Math.max(300, Z.clientWidth), petit = W < 600, q = pvSuite(P).slice(0, pvDuree + 1), Ht = petit ? 282 : 268, g = 14, S = forme(Z, "svg", { viewBox: `0 0 ${W} ${Ht}`, width: W, height: Ht, role: "img", "aria-label": "Prévisions heure par heure" });
  const n = q.length - 1, X = (i) => g + ((W - 2 * g) * i) / n, v = q.map((x) => x.temp), lo = Math.min(...v), hi = Math.max(...v), Y = (t) => 142 - ((t - lo) / Math.max(3, hi - lo)) * 46, y1 = 218, mx = Math.max(3, ...q.map((x) => x.pluie)), pas = [1, 2, 3, 4, 6, 8, 12].find((p) => ((W - 2 * g) * p) / n > (petit ? 40 : 58));
  const D = forme(S, "defs", {}), dg = forme(D, "linearGradient", { id: "pvt", x1: 0, y1: 0, x2: 0, y2: 1 }); forme(dg, "stop", { offset: 0, "stop-color": "#c2331f", "stop-opacity": 0.34 }); forme(dg, "stop", { offset: 1, "stop-color": "#c2331f", "stop-opacity": 0.02 }); const dp = forme(D, "linearGradient", { id: "pvp", x1: 0, y1: 0, x2: 0, y2: 1 }); forme(dp, "stop", { offset: 0, "stop-color": "#1f5fb4" }); forme(dp, "stop", { offset: 1, "stop-color": "#6fb0e6" });
  for (const [a, b] of stNuits({ a: q[0].t, b: q[n].t })) { const x = X((a - q[0].t) / 36e5), w = X((b - q[0].t) / 36e5) - x; forme(S, "rect", { x, y: 26, width: w, height: y1 - 26, fill: "#2b3f6b", "fill-opacity": 0.14 }); }
  const c = q.map((x, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(x.temp).toFixed(1)).join(""); forme(S, "path", { d: `${c}L${X(n)} ${y1}L${X(0)} ${y1}Z`, fill: "url(#pvt)" });
  const l = (X(1) - X(0)) * 0.72; q.slice(0, n).forEach((x, i) => { if (x.pluie >= 0.1) { const h = Math.max(3, (Math.min(x.pluie, mx) / mx) * 52); forme(S, "rect", { x: X(i) + (X(1) - X(0) - l) / 2, y: y1 - h, width: l, height: h, rx: 2.5, fill: "url(#pvp)" }); } });
  forme(S, "path", { d: `M${g} ${y1}H${W - g}`, stroke: "#7a5a34", "stroke-width": 1.2 }); forme(S, "path", { d: c, fill: "none", stroke: "#c2331f", "stroke-width": 2.8, "stroke-linejoin": "round" });
  const T = (x, y, t, k) => forme(S, "text", { x, y, "text-anchor": "middle", class: k }, t); let jour = new Date(q[0].t).getDate();
  for (let i = Math.floor(pas / 2); i < n; i += pas) {
    const x = q[i], d = new Date(x.t), nv = d.getDate() !== jour; jour = d.getDate(); T(X(i), 18, nv && !petit ? `${stDate(x.t, { weekday: "short" })} ${d.getHours()} h` : d.getHours() + " h", nv ? "hr fort" : "hr"); pvIcone(S, X(i), 48, petit ? 14 : 16.5, x.code, pvNuit(x.t)); T(X(i), Y(x.temp) - 9, nb(x.temp, 0) + "°", "tp");
    const s = q.slice(i - Math.floor(pas / 2), i + Math.ceil(pas / 2)).reduce((a, b) => a + b.pluie, 0); if (s >= 0.2) T(X(i), y1 + 15, (petit ? nb(s, s < 1 ? 1 : 0) : nb(s)) + " mm", "mm");
    forme(S, "path", { d: "M0-6.5L4 4.5 0 2-4 4.5Z", fill: "#00705f", transform: `translate(${X(i) - (petit ? 9 : 12)} ${y1 + 32}) rotate(${x.dir + 180})` }); T(X(i) + (petit ? 7 : 8), y1 + 37, nb(x.vent, 0), "vt");
  }
}
function afficherPrevisions(force) {
  for (const i of document.querySelectorAll("[name=pvduree]")) { i.checked = +i.value === pvDuree; i.onchange = () => { pvDuree = +i.value; if (PREV) pvHeures(PREV); }; }
  const montrer = () => {
    const E = $("pv-phrase"), J = $("pv-jours"); $("previsions").classList.toggle("sans", !PREV); $("pv-reessayer").hidden = !pvErreur;
    if (!PREV) { E.textContent = pvErreur || "Lecture des prévisions…"; J.replaceChildren(); $("pv-jours2").replaceChildren(); $("pv-suite").hidden = true; $("pv-heures").replaceChildren(); $("pv-lieu").textContent = LIEU.nom; pvVu = ""; return; }
    $("pv-lieu").textContent = `${LIEU.nom}, prévisions lues à ${heure(PREV.maj)}${pvErreur ? " (pas de mise à jour depuis)" : ""}`;
    const vu = [PREV.maj, Math.floor(Date.now() / 36e5), $("pv-heures").clientWidth, PREV.cle].join(); if (vu === pvVu) return; pvVu = vu;
    E.textContent = pvPhrase(PREV).replace(/(\d) (h|km|mm)/g, "$1\u00a0$2"); pvFenetres({ j: PREV.j.filter((d) => d.t + 12 * 36e5 > Date.now()) }); pvHeures(PREV);
  };
  if (force === "taille") { montrer(); return; } const p = pvLire(force === true); montrer(); p.then(() => { if (document.body.dataset.page === "previsions") montrer(); });
}
// --- Le détail d'une journée --------------------------------------------------------------------
// Heure par heure avec Météo-France ; ensuite par 3 puis 6 heures, au rythme réel du modèle européen.
let pvI = 0; const pvJoursVus = () => PREV.j.filter((d) => d.t + 12 * 36e5 > Date.now()).slice(0, 8);
function pvTranches(d) {
  const a = minuit(d.t), rang = Math.round((a - minuit(Date.now())) / 864e5), pas = !d.suite ? 1 : rang <= 5 ? 3 : 6, R = [], q = PREV.h.filter((x) => x.t >= a && x.t < minuit(a, 1));
  for (let k = 0; k < 24; k += pas) {
    const z = q.filter((x) => { const h = new Date(x.t).getHours(); return h >= k && h < k + pas; }); if (!z.length) continue; const som = (c) => z.reduce((m, x) => m + x[c], 0), pl = som("pluie"), ciel = z.map((x) => (x.code > 48 ? 3 : x.code)).sort((x, y) => x - y)[z.length >> 1], eau = z.filter((x) => x.code >= 51).sort((x, y) => y.pluie - x.pluie)[0], fort = z.reduce((m, x) => ((x.raf || 0) > (m.raf || 0) ? x : m));
    R.push({ h: k, t: z[0].t, fin: z[z.length - 1].t + 36e5, temp: som("temp") / z.length, pluie: pl, vent: som("vent") / z.length, raf: fort.raf || 0, dir: z[z.length >> 1].dir, code: pas === 1 ? z[0].code : pl >= 0.2 && eau ? eau.code : ciel, nuit: pvNuit(z[z.length >> 1].t) });
  }
  return { pas, R };
}
function pvResume(d, T) {
  const { pas, R } = T, H = (h) => (h === 24 || h === 0 ? "minuit" : h + "\u00a0h"), L = []; let i = 0;
  while (i < R.length) { if (R[i].pluie < 0.2 * Math.sqrt(pas)) { i++; continue; } let f = i, s = 0; while (f < R.length && R[f].pluie >= 0.1) s += R[f++].pluie; L.push([R[i].h, R[f - 1].h + pas, s]); i = f; }
  const g = R.reduce((m, x) => (x.raf > m.raf ? x : m)), n = d.code >= 71 && d.code < 78 ? "Neige" : "Pluie"; L.sort((a, b) => b[2] - a[2]); const P = L.slice(0, 2).sort((a, b) => a[0] - b[0]).map(([a, b]) => (a === 0 && b === 24 ? "toute la journée" : `de ${H(a)} à ${H(b)}`));
  return `${P.length ? `${n} ${P.join(", puis ")}.` : "Pas de pluie."} Rafales jusqu’à ${nb(g.raf, 0)}\u00a0km/h ${pas === 1 ? `vers ${H(g.h)}` : `entre ${H(g.h)} et ${H(g.h + pas)}`}.`;
}
function pvDetail(i) {
  const J = pvJoursVus(); if (!J.length) return; pvI = Math.max(0, Math.min(J.length - 1, i)); const d = J[pvI], T = pvTranches(d), D = $("pv-detail"), E = (n, k, t) => { const e = document.createElement(n); if (k) e.className = k; if (t !== undefined) e.textContent = t; return e; };
  $("pvd-titre").textContent = (pvI === 0 ? "Aujourd’hui, " : pvI === 1 ? "Demain, " : "") + (pvI > 1 ? stDate(d.t, { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (x) => x.toUpperCase()) : stDate(d.t, { weekday: "long", day: "numeric", month: "long" })).replace(/ 1 (?=[a-zéû])/, " 1er ");
  $("pvd-phrase").textContent = pvResume(d, T); $("pvd-avant").disabled = pvI === 0; $("pvd-apres").disabled = pvI === J.length - 1;
  const Z = $("pvd-heures"), v = T.R.map((x) => x.temp), lo = Math.min(...v), hi = Math.max(...v), Y = (t) => 78 - ((t - lo) / Math.max(4, hi - lo)) * 46, mx = Math.max(2 * Math.sqrt(T.pas), ...T.R.map((x) => x.pluie)); Z.replaceChildren(); Z.className = "p" + T.pas; Z.style.setProperty("--n", T.R.length);
  const C = E("div", "pvd-noms"); for (const [k, t] of [["hr", "Heure"], ["ic", "Ciel"], ["te", "Température"], ["pl", "Pluie"], ["ve", "Vent moyen"], ["ra", "Rafales"]]) { const e = E("span", k, t); if (k === "pl") e.append(E("small", "", "mm")); if (k === "ve" || k === "ra") e.append(E("small", "", "km/h")); C.append(e); } Z.append(C);
  const O = E("ol"), S = forme(O, "svg", { class: "courbe", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" }), n = T.R.length, c = T.R.map((x, k) => `${k ? "L" : "M"}${((k + 0.5) / n * 100).toFixed(2)} ${Y(x.temp).toFixed(1)}`).join("");
  forme(S, "path", { d: `${c}L${(100 - 50 / n).toFixed(2)} 100L${(50 / n).toFixed(2)} 100Z`, fill: "#c2331f", "fill-opacity": 0.13 }); forme(S, "path", { d: c, fill: "none", stroke: "#c2331f", "stroke-width": 2.6, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" });
  const noms = { 0: "Nuit", 6: "Matin", 12: "Après-midi", 18: "Soirée" }, max = T.R.reduce((m, x) => (x.raf > m.raf ? x : m));
  for (const x of T.R) {
    const l = E("li", (x.nuit ? "nuitee " : "") + (x.fin <= Date.now() ? "passe" : "") + (x.t <= Date.now() && x.fin > Date.now() ? " ici" : "")), h = E("span", "hr"), ic = E("span", "ic"), te = E("span", "te"), pl = E("span", "pl"), ve = E("span", "ve"), ra = E("span", "ra" + (x === max && x.raf >= 40 ? " fort" : ""));
    if (T.pas === 1) h.textContent = x.h + "\u00a0h"; else { if (T.pas === 6) h.append(E("b", "", noms[x.h])); h.append(E("small", "", `${x.h} à ${x.h + T.pas}\u00a0h`)); }
    const g = forme(ic, "svg", { viewBox: "-16 -16 32 32", role: "img", "aria-label": TEMPS(x.code)[0] }); pvIcone(g, 0, 0, 13, x.code, x.nuit); ic.append(E("em", "", TEMPS(x.code)[0])); te.style.setProperty("--y", Y(x.temp) + "%"); te.append(E("b", "", nb(x.temp, 0) + "°"));
    if (x.pluie >= 0.1) { const b = E("i"); b.style.setProperty("--h", Math.max(6, x.pluie / mx * 100).toFixed(1)); pl.append(b, E("b", "", nb(x.pluie, x.pluie < 10 ? 1 : 0))); pl.append(E("small", "", "mm")); } else pl.append(E("s", "", "–"));
    const f = forme(ve, "svg", { viewBox: "-8 -8 16 16", role: "img", "aria-label": "vent " + VENTS[Math.round(x.dir / 22.5) % 16] }); forme(f, "path", { d: "M0-7L5 6 0 3-5 6Z", fill: "#00705f", transform: `rotate(${x.dir + 180})` }); ve.append(E("b", "", nb(x.vent, 0)), E("small", "", "km/h")); ra.append(E("small", "", "raf."), E("b", "", nb(x.raf, 0))); l.append(h, ic, te, pl, ve, ra); O.append(l);
  }
  Z.append(O); $("pvd-note").textContent = T.pas === 1 ? "Météo-France, heure par heure. Pluie en mm, vent et rafales en km/h." : `Modèle européen ECMWF, par tranches de ${T.pas} heures : aussi loin, l’heure exacte n’est pas fiable. Pluie en mm, vent et rafales en km/h.`;
  if (!D.open) D.showModal(); D.scrollTop = 0;
}
// --- Choix de la commune, dans les Réglages -----------------------------------------------------
function pvReglages() {
  const F = $("f-lieu"), R = $("lieux"), D = (t, g) => { const o = $("lieu-dit"); o.textContent = t; o.classList.toggle("grave", !!g); }, dire = () => D(LIEU.defaut ? "Commune utilisée : Nantes (par défaut)." : `Commune utilisée : ${LIEU.nom}.`); dire(); R.replaceChildren(); F.elements.commune.value = "";
  const choisir = (l) => { LIEU = l; try { localStorage.setItem("chez-laurette-lieu", JSON.stringify(LIEU)); } catch (e) { /* tant pis */ } pvPlacer(); pvErreur = ""; pvEnCours = null; R.replaceChildren(); F.elements.commune.value = ""; dire(); afficher(); };
  F.onsubmit = async (e) => {
    e.preventDefault(); const v = F.elements.commune.value.trim(); if (v.length < 2) { D("Écrivez le nom de votre commune ou son code postal.", 1); return; }
    // coordonnées collées telles quelles : arrondies au centième de degré (environ 1 km), la maille du modèle est plus large
    const c = v.match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/); if (c && Math.abs(c[1]) <= 90 && Math.abs(c[2]) <= 180) { choisir({ nom: "Chez Laurette", lat: +(+c[1]).toFixed(2), lon: +(+c[2]).toFixed(2) }); return; }
    D("Recherche…"); R.replaceChildren();
    try {
      const d = await pvJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(v)}&count=20&language=fr&format=json`), L = (d.results || []).filter((x) => /^(PPL|ADM)/.test(x.feature_code || "PPL")).sort((a, b) => (b.country_code === "FR") - (a.country_code === "FR")), vus = new Set();
      for (const x of L) { const n = x.name + (x.admin2 || x.country ? ` (${x.country_code === "FR" ? x.admin2 || x.admin1 : x.country})` : ""); if (vus.has(n) || vus.size > 5) continue; vus.add(n); const b = document.createElement("button"); b.type = "button"; b.textContent = n;
        b.onclick = () => choisir({ nom: x.name, lat: +x.latitude.toFixed(2), lon: +x.longitude.toFixed(2) }); R.append(b); }
      D(vus.size ? "Choisissez votre commune :" : "Aucune commune trouvée. Vérifiez l’orthographe, ou essayez le code postal.", !vus.size);
    } catch (x) { D(x.message, 1); }
  };
}
