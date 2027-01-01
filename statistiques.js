// Page « Statistiques » : une période, un thème par onglet, courbes et chiffres clés.
const COURBES = {
  text: { nom: "Température du jardin", court: "Jardin", u: "°C", g: "outdoor", k: "temperature", c: "#c2331f" },
  rosee: { nom: "Point de rosée", court: "Point de rosée", u: "°C", g: "outdoor", k: "dew_point", c: "#1f5fae" },
  tint: { nom: "Température de la maison", court: "Maison", u: "°C", g: "indoor", k: "temperature", c: "#b87400" },
  ressenti: { nom: "Température ressentie", court: "Ressentie", u: "°C", g: "outdoor", k: "feels_like", c: "#008575" },
  hext: { nom: "Humidité du jardin", court: "Jardin", u: "%", g: "outdoor", k: "humidity", c: "#1f5fae" },
  hint: { nom: "Humidité de la maison", court: "Maison", u: "%", g: "indoor", k: "humidity", c: "#b87400" },
  pluie: { nom: "Pluie", u: "mm", g: "rainfall", k: "yearly", c: "#1f5fae", barres: true },
  vent: { nom: "Vent", court: "Vent moyen", u: "km/h", g: "wind", k: "wind_speed", c: "#008575", zero: true },
  rafale: { nom: "Rafales", court: "Rafales", u: "km/h", g: "wind", k: "wind_gust", c: "#c2331f", zero: true },
  dir: { nom: "Direction du vent", u: "rose", g: "wind", k: "wind_direction", c: "#008575" },
  prel: { nom: "Pression", u: "hPa", g: "pressure", k: "relative", c: "#1f5fae", d: 0 },
  soleil: { nom: "Lumière du soleil", u: "W/m²", g: "solar_and_uvi", k: "solar", c: "#b87400", zero: true, d: 0 },
  uv: { nom: "Indice UV", u: "", g: "solar_and_uvi", k: "uvi", c: "#b87400", zero: true, d: 0 },
};
const PANNEAUX = { "°C": "Températures (°C)", "%": "Humidité (%)", mm: "Pluie (mm)", "km/h": "Vent (km/h)", rose: "D’où vient le vent", hPa: "Pression (hPa)", "W/m²": "Lumière du soleil (W/m²)", "": "Indice UV" };
const PERIODES = { "24h": "24 h", jour: "Jour", semaine: "Semaine", mois: "Mois", annee: "Année", dates: "Dates" };
const THEMES = {
  ensemble: { nom: "Vue d’ensemble", court: "Résumé", c: "#5b6b4a" },
  temp: { nom: "Températures", court: "Temp.", c: "#c2331f", champs: ["text", "tint", "ressenti", "rosee"], defaut: ["text", "tint"] },
  hum: { nom: "Humidité", c: "#3f86c4", champs: ["hext", "hint"], defaut: ["hext", "hint"] },
  pluie: { nom: "Pluie", c: "#1f4f98", champs: ["pluie"] },
  vent: { nom: "Vent", c: "#008575", champs: ["vent", "rafale"], defaut: ["vent", "rafale"] },
  pres: { nom: "Pression", c: "#76528c", champs: ["prel"] },
  soleil: { nom: "Soleil", c: "#d29a12", champs: ["soleil", "uv"] },
  comparer: { nom: "Comparer", c: "#6d5a48" },
  prevu: { nom: "Prévu et mesuré", court: "Prévu", c: "#5a4632" },
};
const JOUR = 864e5, HEURE = 36e5;
let ST = { vue: "ensemble", champs: ["text", "pluie"], montre: {}, periode: "24h", recul: 0, du: "", au: "" }, stJeton = 0, stVu = "", stTraces = [];
const stMemo = new Map();
try {
  const g = JSON.parse(localStorage.getItem("chez-laurette-stats")); if (g) { const k = { 1: "24h", 7: "semaine", 30: "mois", 365: "annee" }[g.periode] || g.periode;
    ST = { ...ST, vue: THEMES[g.vue] ? g.vue : "ensemble", champs: (g.champs || []).filter((c) => COURBES[c]), montre: g.montre || {}, periode: PERIODES[k] ? k : "24h", du: g.du || "", au: g.au || "" }; }
} catch (e) { /* réglages d'origine */ }
const stGarder = () => { try { localStorage.setItem("chez-laurette-stats", JSON.stringify({ ...ST, recul: 0 })); } catch (e) { /* tant pis */ } };
const stMontre = (v) => { const T = THEMES[v]; return T.defaut ? T.champs.filter((c) => (ST.montre[v] || T.defaut).includes(c)) : T.champs; };

const stFin = () => (cles ? Math.floor(Date.now() / 3e5) * 3e5 : M ? M.heure : Date.now());     // arrondi : changer d'onglet ne relit pas la station
const minuit = (t, j = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + j); return d.getTime(); };
// a, b : bornes du dessin ; fin : dernière mesure possible
function stPlage() {
  const fin = stFin(), d = new Date(fin), r = ST.recul, rend = (a, b) => ({ a, b, fin: Math.min(b, fin) });
  if (ST.periode === "dates") {
    if (!ST.du || !ST.au) return null;
    const a = new Date(ST.du + "T00:00").getTime(), b = minuit(new Date(ST.au + "T00:00").getTime(), 1);
    if (!(a < b)) return { err: "La date de fin doit suivre la date de début." };
    if (b - a > 367 * JOUR) return { err: "Choisissez une période d’un an au plus." };
    if (a > fin) return { err: "Cette période n’a pas encore commencé." };
    return rend(a, Math.min(b, minuit(fin, 1)));
  }
  if (ST.periode === "24h") return rend(fin - JOUR, fin);
  if (ST.periode === "jour") return rend(minuit(fin, -r), minuit(fin, 1 - r));
  if (ST.periode === "semaine") { const l = -((d.getDay() + 6) % 7) - 7 * r; return rend(minuit(fin, l), minuit(fin, l + 7)); }
  if (ST.periode === "mois") return rend(new Date(d.getFullYear(), d.getMonth() - r, 1).getTime(), new Date(d.getFullYear(), d.getMonth() - r + 1, 1).getTime());
  return rend(new Date(d.getFullYear() - r, 0, 1).getTime(), new Date(d.getFullYear() - r + 1, 0, 1).getTime());
}
function stTitre(p) {
  const j = { day: "numeric", month: "short" };
  if (ST.periode === "24h") return `depuis ${stDate(p.a, { weekday: "long" })} ${heure(p.a)}`;
  if (ST.periode === "jour") return stDate(p.a, { weekday: "long", day: "numeric", month: "long" });
  if (ST.periode === "mois") return stDate(p.a, { month: "long", year: "numeric" });
  if (ST.periode === "annee") return "année " + new Date(p.a).getFullYear();
  return `du ${stDate(p.a, j)} au ${stDate(p.b - 1, { ...j, year: "numeric" })}`;
}

// --- Lecture -------------------------------------------------------------------------------
async function stLire(p, champs) {
  const duree = p.b - p.a, pas = duree <= 1.05 * JOUR ? "5min" : duree <= 7.1 * JOUR ? "30min" : duree <= 31.1 * JOUR ? "4hour" : "1day", S = {};
  if (!cles) { for (const c of champs) S[c] = stExemple(c, { a: p.a, b: p.fin }, { "5min": 6e5, "30min": 18e5, "4hour": 2 * HEURE, "1day": JOUR }[pas]); return { S, pas }; }
  const manque = [...new Set(champs.map((c) => COURBES[c].g))].filter((g) => !stMemo.has([g, p.a, p.fin].join()));
  if (manque.length) {
    const d = await demander("history", cles, { start_date: dateApi(p.a), end_date: dateApi(p.fin), cycle_type: pas, call_back: manque.join() });
    if (stMemo.size > 40) stMemo.clear();
    for (const g of manque) stMemo.set([g, p.a, p.fin].join(), (d && d[g]) || {});
  }
  for (const c of champs) {
    const b = stMemo.get([COURBES[c].g, p.a, p.fin].join());
    if (c === "pluie") { const an = serie(b.yearly), j = serie(b.daily); S[c] = an.length ? { cumul: an, jour: j } : { cumul: j, jour: j }; } else S[c] = serie(b[COURBES[c].k]);
  }
  return { S, pas };
}
// Mesures inventées, mais vraisemblables, pour les exemples
function stExemple(c, p, pas) {
  const r = [], n = (t, e, k) => fractale(t / e + k * 17, k * 3.1, 1e6) - 0.49; let cumul = 0;
  for (let t = Math.ceil(p.a / pas) * pas; t <= p.b; t += pas) {
    const d = new Date(t), h = d.getHours() + d.getMinutes() / 60, an = Math.cos(((d.getMonth() + d.getDate() / 30 - 6.7) / 12) * 2 * Math.PI), lent = n(t, 4 * JOUR, 1), jr = pas < JOUR ? Math.sin(((h - 9.5) / 12) * Math.PI) : 0, alt = Math.max(0, Math.sin(hauteurSoleil(pas < JOUR ? t : minuit(t) + 13 * HEURE) * RAD));
    const T = 12.5 + 7.5 * an + 14 * lent + (2 + 2.6 * (an + 1)) * jr * (0.6 - lent), hu = Math.min(99, Math.max(28, 78 - 10 * an - 14 * jr - 40 * lent)), v = Math.max(0, 11 + 48 * n(t, 14 * HEURE, 2)), pl = Math.max(0, n(t, 9 * HEURE, 5) - 0.1);
    if (c === "pluie") { cumul += pl * 9 * (pas / HEURE) * (pas < JOUR ? 1 : 0.35); r.push([t, cumul]); continue; }
    r.push([t, { text: T, tint: 20 + 1.6 * an + 0.7 * jr + 2 * n(t, JOUR, 3), ressenti: v > 12 && T < 11 ? T - v / 7 : T, rosee: T - (100 - hu) / 5, hext: hu, hint: 50 + 5 * an + 18 * n(t, 2 * JOUR, 4), vent: v, rafale: v * 1.55 + 2, dir: (235 + 300 * n(t, 30 * HEURE, 6) + 360) % 360, prel: 1015 + 52 * lent, soleil: 960 * alt * Math.max(0.12, Math.min(1, 0.6 + 2 * lent)), uv: Math.round(9 * alt * alt * Math.max(0.2, Math.min(1, 0.7 + 2 * lent))) }[c]]);
  }
  return c === "pluie" ? { cumul: r, jour: [] } : r;
}
// Pluie par heure, jour ou mois, d'après les hausses du cumul annuel
function stPluie({ cumul, jour }, p) {
  const duree = p.b - p.a, deb = duree <= 1.05 * JOUR ? (t) => Math.floor(t / HEURE) * HEURE : duree <= 62 * JOUR ? (t) => minuit(t) : (t) => { const d = new Date(minuit(t)); d.setDate(1); return d.getTime(); };
  const suiv = duree <= 1.05 * JOUR ? (t) => t + HEURE : duree <= 62 * JOUR ? (t) => minuit(t, 1) : (t) => { const d = new Date(t); d.setMonth(d.getMonth() + 1); return d.getTime(); }, B = new Map();
  for (let t = deb(p.a); t < p.fin; t = suiv(t)) B.set(t, 0);
  if (!cumul.length) return { barres: [], suiv };
  const plus = (t, v) => { const k = deb(t); if (v > 0 && B.has(k)) B.set(k, B.get(k) + v); };
  // station mise en route pendant la période : on compte ce qui est déjà tombé ce jour-là
  if (cumul.length > 1 && cumul[0][0] - p.a > 3 * (cumul[1][0] - cumul[0][0]) && jour.length) plus(cumul[0][0], jour[0][1]);
  for (let i = 1; i < cumul.length; i++) plus((cumul[i][0] + cumul[i - 1][0]) / 2, cumul[i][1] >= cumul[i - 1][1] ? cumul[i][1] - cumul[i - 1][1] : cumul[i][1]);
  return { barres: [...B].map(([t, v]) => [t, Math.round(v * 10) / 10]), suiv };
}

// --- Dessin --------------------------------------------------------------------------------
const stDate = (t, o) => new Date(t).toLocaleString("fr-FR", o);
function stGrad(p, W) {
  const d = p.b - p.a, r = [], n = W < 560;
  if (d <= 1.05 * JOUR) { const e = n ? 6 : 3; for (let t = Math.ceil(p.a / HEURE) * HEURE; t <= p.b; t += HEURE) { const h = new Date(t).getHours(); if (h % e === 0) r.push([t, h ? h + " h" : "minuit"]); } }
  else if (d <= 62 * JOUR) { const e = Math.max(1, Math.ceil(d / JOUR / (n ? 4 : 8))); let i = 0; for (let t = minuit(p.a + JOUR - 1); t <= p.b; t = minuit(t, 1)) if (i++ % e === 0) r.push([t, stDate(t, d <= 8 * JOUR ? { weekday: "short", day: "numeric" } : { day: "numeric", month: "short" })]); }
  else { let i = 0; const x = new Date(p.a), e = n ? 3 : 1; x.setDate(1); x.setHours(0, 0, 0, 0); for (;;) { x.setMonth(x.getMonth() + 1); if (x.getTime() > p.b) break; if (i++ % e === 0) r.push([x.getTime(), stDate(x, { month: "short" })]); } }
  return r;
}
function stPanneau(dest, u, champs, S, p, pas, Ht, titre = true) {
  const sec = document.createElement("section"), hd = document.createElement("header"), h = document.createElement("h3"); sec.className = "panneau"; h.textContent = PANNEAUX[u]; hd.append(h);
  if (titre && champs.length > 1) for (const c of champs) { const k = document.createElement("span"), i = document.createElement("i"); k.className = "cle"; i.style.setProperty("--c", COURBES[c].c); k.append(i, COURBES[c].court); hd.append(k); }
  sec.append(hd); dest.append(sec);
  if (u === "rose") { stRose(sec, S.dir, S.vent); return; }
  const W = Math.max(280, sec.clientWidth), g = 46, dr = 10, y1 = Ht - 28, y0 = 12, X = (t) => g + ((t - p.a) / (p.b - p.a)) * (W - g - dr);
  const pluie = u === "mm" ? stPluie(S.pluie, p) : null, pr = pluie && champs[1] ? stPluie(S[champs[1]], p) : null; if (pluie && pr) pluie.prevu = pr.barres; const tous = pluie ? [...pluie.barres, ...(pluie.prevu || [])].map((b) => b[1]) : champs.flatMap((c) => S[c].map((q) => q[1]));
  if (!tous.length) { sec.classList.add("vide"); const q = document.createElement("p"); q.textContent = "Pas de mesures pour cette période."; sec.append(q); return; }
  let lo = tous.reduce((a, b) => Math.min(a, b)), hi = tous.reduce((a, b) => Math.max(a, b)); if (pluie || COURBES[champs[0]].zero) lo = 0;
  const mini = u === "hPa" ? 6 : u === "°C" ? 4 : u === "" ? 3 : 2; if (hi - lo < mini) { if (lo !== 0) lo -= (mini - hi + lo) / 2; hi = lo + mini; }
  const br = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(br)), s = Math.max(u === "" ? 1 : 0, [1, 2, 5, 10].find((k) => k * e >= br) * e); lo = Math.floor(lo / s + 1e-6) * s; hi = Math.ceil(hi / s - 1e-6) * s; if (u === "%") hi = Math.min(100, hi);
  const Y = (v) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0), sv = forme(sec, "svg", { viewBox: `0 0 ${W} ${Ht}`, tabindex: 0, role: "img", "aria-label": PANNEAUX[u] + ". Valeurs dans les chiffres clés." });
  // fond : nuits ombrées sur les périodes courtes, dégradés sous les courbes
  const id = "dg" + stTraces.length + u.length, df = forme(sv, "defs", {}); for (const c of champs) { const gr = forme(df, "linearGradient", { id: id + c, x1: 0, y1: 0, x2: 0, y2: 1 }); forme(gr, "stop", { offset: 0, "stop-color": COURBES[c].c, "stop-opacity": pluie ? 1 : champs.length > 1 ? 0.16 : 0.3 }); forme(gr, "stop", { offset: 1, "stop-color": pluie ? "#6fb0e6" : COURBES[c].c, "stop-opacity": pluie ? 1 : 0.02 }); }
  forme(sv, "rect", { x: g, y: y0, width: W - g - dr, height: y1 - y0, fill: "#fff8ea", "fill-opacity": 0.5, rx: 6 });
  if (p.b - p.a <= 8 * JOUR) for (const [a, b] of stNuits(p)) forme(sv, "rect", { x: X(a), y: y0, width: Math.max(0, X(b) - X(a)), height: y1 - y0, fill: "#2b3f6b", "fill-opacity": 0.13 });
  for (let v = lo; v <= hi + s / 9; v += s) { forme(sv, "path", { d: `M${g} ${Y(v)}H${W - dr}`, stroke: "#a98a60", "stroke-opacity": 0.55, "stroke-width": 1 }); forme(sv, "text", { x: g - 7, y: Y(v) + 4.5, "text-anchor": "end" }, nb(v, s < 1 ? 1 : 0)); }
  if (lo < 0 && hi > 0) forme(sv, "path", { d: `M${g} ${Y(0)}H${W - dr}`, stroke: "#22303f", "stroke-width": 1.2 });
  for (const [t, x] of stGrad(p, W)) { if (X(t) > g + 1) forme(sv, "path", { d: `M${X(t)} ${y1}v5`, stroke: "#7a5a34" }); if (X(t) > g + 14 && X(t) < W - 20) forme(sv, "text", { x: X(t), y: Ht - 8, "text-anchor": "middle" }, x); }
  const T = { sv, X, Y, y0, y1, W, u, champs, S, pluie };
  if (pluie) for (const [t, v, f] of [...pluie.barres, ...(pluie.prevu || []).map((x) => [...x, 1])]) { if (!v) continue; let g0 = Math.max(g, X(t)) + 1, d0 = Math.min(W - dr, X(pluie.suiv(t))) - 1; if (pluie.prevu) { const m = (g0 + d0) / 2, k = Math.min(24, (d0 - g0) / 2 - 1); if (f) { g0 = m + 1; d0 = m + k; } else { d0 = m - 1; g0 = m - k; } } const l = Math.min(30, Math.max(1.5, d0 - g0)), a = (g0 + d0 - l) / 2, y = Y(v), r = Math.min(4, l / 2, y1 - y); forme(sv, "path", { d: `M${a} ${y1}V${y + r}Q${a} ${y} ${a + r} ${y}H${a + l - r}Q${a + l} ${y} ${a + l} ${y + r}V${y1}Z`, ...(f ? { fill: "#5a3a1e", "fill-opacity": 0.16, stroke: "#5a3a1e", "stroke-width": 1.6, "stroke-dasharray": "4 3" } : { fill: `url(#${id}pluie)` }) }); }
  else for (const c of champs) {
    const q = S[c]; if (!q.length) continue; const trou = Math.max({ "5min": 40 * 6e4, "30min": 2 * HEURE, "4hour": 13 * HEURE, "1day": 3 * JOUR }[pas], 0); let d = "";
    q.forEach((x, i) => { d += (i && x[0] - q[i - 1][0] < trou ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1); });
    let ai = "", i0 = 0; const bloc = (i) => { if (i - i0 > 1) ai += "M" + X(q[i0][0]).toFixed(1) + " " + y1 + q.slice(i0, i).map((x) => "L" + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1)).join("") + "L" + X(q[i - 1][0]).toFixed(1) + " " + y1 + "Z"; i0 = i; };
    q.forEach((x, i) => { if (i && x[0] - q[i - 1][0] >= trou) bloc(i); }); bloc(q.length); if (!COURBES[c].prevu) forme(sv, "path", { d: ai, fill: `url(#${id}${c})` });
    forme(sv, "path", { d, fill: "none", stroke: COURBES[c].c, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round", ...(COURBES[c].prevu ? { "stroke-dasharray": "1 6.5", "stroke-width": 3.4 } : {}) }); if (q.length === 1) forme(sv, "circle", { cx: X(q[0][0]), cy: Y(q[0][1]), r: 4, fill: COURBES[c].c });
  }
  if (!pluie && champs.length <= 2 && u !== "" && !champs.some((c) => COURBES[c].prevu)) for (const c of champs) if (S[c].length > 2) { const { mi, ma } = stBornes(S[c]); for (const [x, y] of COURBES[c].zero ? [[ma, -11]] : [[ma, -11], [mi, 20]]) { const X1 = X(x[0]), Y1 = Y(x[1]), h = Y1 + y < y0 + 12 || Y1 + y > y1 - 3 ? -y + 8 : y; forme(sv, "circle", { cx: X1, cy: Y1, r: 4.5, fill: "#fff", stroke: COURBES[c].c, "stroke-width": 2.5 }); forme(sv, "text", { x: Math.min(W - dr - 26, Math.max(g + 26, X1)), y: Y1 + h, "text-anchor": "middle", class: "pic" }, nb(x[1], COURBES[c].d === undefined ? 1 : COURBES[c].d) + (u === "°C" ? "°" : "")); } }
  T.cur = forme(sv, "path", { stroke: "#22303f", "stroke-width": 1, visibility: "hidden" }); T.pts = forme(sv, "g", {}); stTraces.push(T);
  const vers = (x) => p.a + ((Math.min(W - dr, Math.max(g, x)) - g) / (W - g - dr)) * (p.b - p.a);
  sv.onpointermove = sv.onpointerdown = (ev) => { const b = sv.getBoundingClientRect(); stViser(vers(((ev.clientX - b.left) / b.width) * W), T, ev.clientX, ev.clientY); };
  sv.onpointerleave = sv.onblur = stLacher; let tk = p.b;
  sv.onkeydown = (ev) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!k) return; ev.preventDefault(); tk = Math.min(p.b, Math.max(p.a, tk + (k * (p.b - p.a)) / 48)); const b = sv.getBoundingClientRect(); stViser(tk, T, b.left + (X(tk) / W) * b.width, b.top + 40); };
}
function stViser(t, T0, cx, cy) {
  const L = [], pres = (q) => { let a = 0, b = q.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q[m][0] < t) a = m; else b = m; } return Math.abs(q[a][0] - t) < Math.abs(q[b][0] - t) ? q[a] : q[b]; }; let quand = null;
  for (const T of stTraces) {
    T.pts.replaceChildren(); T.cur.setAttribute("d", `M${T.X(t)} ${T.y0}V${T.y1}`); T.cur.setAttribute("visibility", "visible");
    if (T.pluie) { const b = T.pluie.barres.filter((x) => x[0] <= t).pop(); if (b) { L.push(["pluie", b[1], T]); if (b && T.pluie.prevu) L.push(["pm-pluie", T.pluie.prevu.find((x) => x[0] === b[0])[1], T]); if (T === T0) quand = [b[0], T.pluie.suiv(b[0])]; } }
    else for (const c of T.champs) { if (!T.S[c].length) continue; const q = pres(T.S[c]); if (Math.abs(q[0] - t) > (stTraces.p.b - stTraces.p.a) / 12) continue; L.push([c, q[1], T]); forme(T.pts, "circle", { cx: T.X(q[0]), cy: T.Y(q[1]), r: 4.5, fill: COURBES[c].c, stroke: "#fff", "stroke-width": 2 }); if (T === T0 && !quand) quand = [q[0]]; }
  }
  const B = $("st-bulle"), d = stTraces.p.b - stTraces.p.a, w = quand ? quand[0] : t, h = document.createElement("p");
  h.textContent = quand && quand[1] ? (d <= 1.05 * JOUR ? `de ${heure(quand[0])} à ${heure(quand[1])}` : d <= 62 * JOUR ? stDate(w, { weekday: "long", day: "numeric", month: "long" }) : stDate(w, { month: "long", year: "numeric" })) : d > 31.1 * JOUR ? stDate(w, { day: "numeric", month: "long", year: "numeric" }) : stDate(w, { weekday: "short", day: "numeric", month: "short" }) + " à " + heure(w);
  B.replaceChildren(h, ...L.map(([c, v]) => { const r = document.createElement("div"), i = document.createElement("i"), b = document.createElement("b"); i.style.setProperty("--c", COURBES[c].c); if (COURBES[c].prevu) i.className = "pt"; b.textContent = stVal(c, v); r.append(i, COURBES[c].nom, b); return r; }));
  const pm = L.find(([c]) => c.startsWith("pm-")); if (pm) { const me = L.find(([c]) => "pm-" + c === pm[0]); if (me) { B.querySelectorAll("div")[0].childNodes[1].data = "Mesuré"; const r = document.createElement("div"), b = document.createElement("b"), e = pm[1] - me[1]; r.className = "ecart"; b.textContent = (e > 0 ? "+" : "") + stVal(me[0], e); r.append("Écart", b); B.append(r); } }
  // sens du vent, dès qu'une courbe de vent est affichée : la flèche montre où va le vent, le texte d'où il vient
  const V = L.find(([c]) => c === "vent" || c === "rafale");
  if (V && V[2].S.dir.length) {
    const q = pres(V[2].S.dir), f = V[2].S.vent.length ? pres(V[2].S.vent) : null;
    if (Math.abs(q[0] - t) <= d / 12) { const r = document.createElement("div"), b = document.createElement("b"); r.className = "sens"; const calme = f && f[1] < 1;
      if (calme) r.append("Sens du vent", b); else { const k = forme(r, "svg", { viewBox: "-8 -8 16 16", "aria-hidden": "true" }); forme(k, "path", { d: "M0 7L-5 -6L0 -3L5 -6Z", fill: COURBES.dir.c, transform: `rotate(${q[1]})` }); r.append("Sens du vent", b); }
      b.textContent = calme ? "calme" : VENTS[Math.round(q[1] / 22.5) % 16]; B.append(r); }
  }
  // hors du cadre en bois : son ombre (filter) décalerait un élément placé par rapport à l'écran
  B.hidden = false; const l = B.offsetWidth, k = B.offsetHeight, e = 16, W = document.documentElement.clientWidth, borne = (v, m) => Math.max(8, Math.min(m - 8, v));
  const droite = cx + e + l <= W - 8, gauche = cx - e - l >= 8, cote = droite || gauche;
  B.style.left = (droite ? cx + e : gauche ? cx - e - l : borne(cx - l / 2, W - l)) + "px";
  B.style.top = (cote ? borne(cy - k / 2, innerHeight - k) : cy - e - k >= 8 ? cy - e - k : borne(cy + e, innerHeight - k)) + "px";
}
function stLacher() { $("st-bulle").hidden = true; for (const T of stTraces) { T.cur.setAttribute("visibility", "hidden"); T.pts.replaceChildren(); } }
const stVal = (c, v) => nb(v, COURBES[c].d === undefined ? 1 : COURBES[c].d) + (COURBES[c].u ? " " + COURBES[c].u : "");

function stNuits(p) {
  const L = []; let deb = null;
  for (let t = p.a; t <= p.b; t += 6e5) { const n = hauteurSoleil(t) < -0.83; if (n && deb === null) deb = t; if (!n && deb !== null) { L.push([deb, t]); deb = null; } } if (deb !== null) L.push([deb, p.b]); return L;
}
// Rose des vents : part du temps par direction
function stSecteurs(dir, vent) {
  const v = new Map((vent || []).map((q) => q)), N = Array(16).fill(0); let calme = 0;
  for (const [t, d] of dir) { if (v.has(t) && v.get(t) < 1) calme++; else N[Math.round(d / 22.5) % 16]++; }
  const n = dir.length || 1; return { N: N.map((x) => (100 * x) / n), calme: (100 * calme) / n };
}
function stRose(sec, dir, vent) {
  if (!dir.length) { const q = document.createElement("p"); q.textContent = "Pas de mesures pour cette période."; sec.append(q); return; }
  const { N, calme } = stSecteurs(dir, vent), mx = Math.max(10, Math.ceil(Math.max(...N) / 5) * 5), sv = forme(sec, "svg", { viewBox: "-190 -170 380 340", role: "img", "aria-label": "Rose des vents : part du temps par direction", style: "max-width:27rem;margin-inline:auto;cursor:default" }), P = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)];
  for (let i = 1; i <= 4; i++) forme(sv, "circle", { r: 33 * i, fill: "none", stroke: "#9a7a50", "stroke-width": i === 4 ? 1.6 : 0.8 });
  for (let i = 0; i < 16; i++) { const q = P(132, i * 22.5); forme(sv, "path", { d: `M0 0L${q}`, stroke: "#b59a72", "stroke-width": i % 4 ? 0.5 : 1 }); }
  N.forEach((v, i) => { if (!v) return; const r = (132 * v) / mx, a = P(r, i * 22.5 - 9.5), b = P(r, i * 22.5 + 9.5), s = forme(sv, "path", { d: `M0 0L${a}A${r} ${r} 0 0 1 ${b}Z`, fill: COURBES.dir.c, stroke: "#fff", "stroke-width": 2 }); forme(s, "title", {}, `Vent ${VENTS[i]} : ${nb(v, 0)} % du temps`); });
  [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SO", 225], ["O", 270], ["NO", 315]].forEach(([t, a]) => { const q = P(150, a); forme(sv, "text", { x: q[0], y: q[1] + 5, "text-anchor": "middle", style: t.length < 2 ? "font-weight:700;font-size:17px;fill:#22303f" : "" }, t); });
  forme(sv, "text", { x: 58, y: -128 }, mx + " %"); const p = document.createElement("p"); p.style.textAlign = "center"; p.textContent = `Le plus souvent ${VENTS[N.indexOf(Math.max(...N))]}, ${nb(Math.max(...N), 0)} % du temps.` + (calme >= 0.5 ? ` Sans vent : ${nb(calme, 0)} %.` : ""); sec.append(p);
}
// --- Chiffres clés -------------------------------------------------------------------------
const stTerme = (n, v, q) => { const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = n; b.textContent = v; d.append(a, b); if (q) { const c = document.createElement("dd"); c.className = "quand"; c.textContent = q; d.append(c); } return d; };
const stBornes = (q) => ({ mi: q.reduce((x, y) => (y[1] < x[1] ? y : x)), ma: q.reduce((x, y) => (y[1] > x[1] ? y : x)), moy: q.reduce((x, y) => x + y[1], 0) / q.length });
function stQuand(t, p) { const d = p.b - p.a; return ST.periode === "jour" ? heure(t) : d <= 8 * JOUR ? stDate(t, { weekday: "short" }) + " " + heure(t) : stDate(t, d > 62 * JOUR ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric" }); }
function stPluieCles(S, p) {
  const { barres } = stPluie(S.pluie, p); if (!barres.length) return null; const d = p.b - p.a, un = d <= 1.05 * JOUR ? "heure" : d <= 62 * JOUR ? "jour" : "mois", m = barres.reduce((a, b) => (b[1] > a[1] ? b : a));
  return { un, m, tot: barres.reduce((a, b) => a + b[1], 0), n: barres.filter((b) => b[1] > 0).length, barres };
}
function stFiche(dest, c, S, p, bascule) {
  const f = document.createElement("section"), t = document.createElement(bascule ? "label" : "h3"); f.className = "fiche"; f.style.setProperty("--c", COURBES[c].c);
  if (bascule) { const i = document.createElement("input"); Object.assign(i, { type: "checkbox", value: c, name: "montre", checked: bascule.includes(c) }); t.append(i, document.createElement("i")); f.classList.toggle("eteinte", !i.checked); }
  t.append(COURBES[c].nom); f.append(t); const l = document.createElement("dl"); f.append(l); dest.append(f);
  if (c === "pluie") {
    const k = stPluieCles(S, p); if (!k) { l.append(stTerme("Pas de mesures", "–")); return; }
    l.append(stTerme("Total", stVal(c, k.tot))); l.append(stTerme({ heure: "Heures avec pluie", jour: "Jours avec pluie", mois: "Mois avec pluie" }[k.un], String(k.n)));
    if (k.m[1]) l.append(stTerme({ heure: "Heure la plus arrosée", jour: "Jour le plus arrosé", mois: "Mois le plus arrosé" }[k.un], stVal(c, k.m[1]), k.un === "heure" ? "vers " + heure(k.m[0]) : stDate(k.m[0], k.un === "jour" ? { weekday: "long", day: "numeric", month: "long" } : { month: "long" })));
    return;
  }
  if (!S[c].length) { l.append(stTerme("Pas de mesures", "–")); return; }
  const { mi, ma, moy } = stBornes(S[c]), z = COURBES[c].zero; if (!z) l.append(stTerme("Minimum", stVal(c, mi[1]), stQuand(mi[0], p))); if (c !== "uv") l.append(stTerme("Moyenne", stVal(c, moy))); l.append(stTerme("Maximum", stVal(c, ma[1]), stQuand(ma[0], p)));
}
// Courbe en pied de carte
function stMini(dest, champs, S, p, large) {
  const W = large ? 620 : 300, H = 84, c = champs[0], sv = forme(dest, "svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true", class: "mini" }), X = (t) => ((t - p.a) / (p.b - p.a)) * W, id = "mi" + c;
  const gr = forme(forme(sv, "defs", {}), "linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }); forme(gr, "stop", { offset: 0, "stop-color": COURBES[c].c, "stop-opacity": c === "pluie" ? 0.95 : 0.46 }); forme(gr, "stop", { offset: 1, "stop-color": c === "pluie" ? "#6fb0e6" : COURBES[c].c, "stop-opacity": c === "pluie" ? 0.95 : 0.2 });
  if (c === "pluie") { const { barres, suiv } = stPluie(S.pluie, p), mx = Math.max(1, ...barres.map((b) => b[1])); for (const [t, v] of barres) if (v) forme(sv, "rect", { x: X(Math.max(t, p.a)) + 1.5, y: H - (v / mx) * (H - 8), width: Math.max(1, X(suiv(t)) - X(t) - 3), height: (v / mx) * (H - 8) + 6, rx: 3, fill: `url(#${id})` }); return; }
  const q = S[c]; if (q.length < 2) return; const v = q.map((x) => x[1]); let lo = COURBES[c].zero ? 0 : v.reduce((a, b) => Math.min(a, b)), hi = v.reduce((a, b) => Math.max(a, b)); if (hi - lo < 2) { hi += 1; lo -= lo ? 1 : 0; }
  const d = q.map((x, i) => (i ? "L" : "M") + X(x[0]).toFixed(1) + " " + (H - 14 - ((x[1] - lo) / (hi - lo)) * (H - 22)).toFixed(1)).join("");
  forme(sv, "path", { d: d + `L${X(q[q.length - 1][0])} ${H}L${X(q[0][0])} ${H}Z`, fill: `url(#${id})` }); forme(sv, "path", { d, fill: "none", stroke: COURBES[c].c, "stroke-width": 2.5, "vector-effect": "non-scaling-stroke", "stroke-linejoin": "round" });
}
// Petits dessins des thèmes
const DESSINS = {
  ensemble: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  temp: '<path d="M9 5a3 3 0 0 1 6 0v8.2a5 5 0 1 1-6 0z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="17.200" r="2.700"/><path d="M11 8h2v8h-2z"/>',
  hum: '<path d="M9 3.500c3 3.900 5 6.500 5 9.200a5 5 0 0 1-10 0C4 10 6 7.400 9 3.500z"/><path d="M17.500 11c1.900 2.500 3 4.100 3 5.900a3 3 0 0 1-6 0c0-1.800 1.100-3.400 3-5.900z"/>',
  pluie: '<path d="M7 14a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 7 3.500 3.500 0 0 1 17 14z"/><path d="M8 16.500 7 20M12.500 16.500l-1 3.500M17 16.500 16 20" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>',
  vent: '<path d="M3 9h11a2.700 2.700 0 1 0-2.700-2.700M3 13h15a2.800 2.800 0 1 1-2.800 2.800M3 17h7.500a2 2 0 1 1-2 2" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>',
  pres: '<circle cx="12" cy="12" r="8.300" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M11 13.200 15.800 7.500 13 14.200z"/><circle cx="12" cy="13.200" r="1.700"/>',
  soleil: '<circle cx="12" cy="12" r="4.300"/><path d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M5.500 18.500l1.700-1.700M16.800 7.200l1.700-1.700" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  comparer: '<path d="M3 16l5-6 4 3 8-8M3 20l5-3 5 1 7-5" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>',
};
const stDessin = (k) => { const s = document.createElement("span"); s.className = "dessin"; s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${DESSINS[k]}</svg>`; return s; };
function stEnsemble(dest, S, p) {
  const G = document.createElement("div"); G.className = "cartes"; dest.append(G);
  const B = (c) => (S[c].length ? stBornes(S[c]) : null), carte = (v, gros, petit, champs) => { const b = document.createElement("button"), h = document.createElement("h3"), g = document.createElement("p"), q = document.createElement("p"); b.type = "button"; b.className = "carte " + v; b.style.setProperty("--c", THEMES[v].c); h.textContent = THEMES[v].nom; g.className = "gros"; g.textContent = gros || "–"; q.textContent = gros ? petit : "Pas de mesures"; h.prepend(stDessin(v)); b.append(h, g, q); if (gros) stMini(b, champs, S, p, v === "temp" || v === "soleil"); b.onclick = () => stAller(v); G.append(b); };
  const t = B("text"), ti = B("tint"), h = B("hext"), hi = B("hint"), r = B("rafale"), pr = B("prel"), s = B("soleil"), uv = B("uv"), k = stPluieCles(S, p);
  carte("temp", t && `${nb(t.mi[1])}° à ${nb(t.ma[1])}°`, "au jardin" + (ti ? `, ${nb(ti.moy)}° en moyenne dans la maison` : ""), ["text"]);
  carte("pluie", k && nb(k.tot) + " mm", k && (k.n ? `${k.n} ${k.un}${k.n > 1 && k.un !== "mois" ? "s" : ""} avec pluie` : "pas de pluie"), ["pluie"]);
  const sect = S.dir.length ? stSecteurs(S.dir, S.vent).N : null;
  carte("vent", r && nb(r.ma[1], 0) + " km/h", "la plus forte rafale" + (sect ? `, vent surtout ${VENTS[sect.indexOf(Math.max(...sect))]}` : ""), ["rafale"]);
  carte("hum", h && nb(h.moy, 0) + " %", "en moyenne au jardin" + (hi ? `, ${nb(hi.moy, 0)} % dans la maison` : ""), ["hext"]);
  const q = S.prel, ec = q.length ? q[q.length - 1][1] - q[0][1] : 0; carte("pres", pr && nb(pr.moy, 0) + " hPa", Math.abs(ec) < 1 ? "en moyenne, stable" : `en moyenne, ${ec > 0 ? "en hausse" : "en baisse"} de ${nb(Math.abs(ec), 0)} hPa`, ["prel"]);
  carte("soleil", s && nb(s.ma[1], 0) + " W/m²", "au plus fort" + (uv ? `, indice UV jusqu’à ${nb(uv.ma[1], 0)}` : ""), ["soleil"]);
}

// --- Page ----------------------------------------------------------------------------------
const TOUT = Object.keys(COURBES);
function stAller(v) { ST.vue = v; stGarder(); afficherStatistiques(true); const o = document.querySelector(`#st-onglets [value="${v}"]`); o.checked = true; o.focus({ preventScroll: true }); $("statistiques").scrollTo({ top: 0 }); }
function stControles() {
  const P = $("st-periodes"); if (P.children.length) return;
  const puce = (type, name, value, texte, coche, couleur) => { const l = document.createElement("label"), i = document.createElement("input"), t = document.createElement("span"); l.className = "puce"; Object.assign(i, { type, name, value, checked: coche }); l.append(i); if (couleur) { const s = document.createElement("i"); l.style.setProperty("--c", couleur); l.append(s); } t.textContent = texte; l.append(t); return l; };
  for (const k in PERIODES) P.append(puce("radio", "periode", k, PERIODES[k], ST.periode === k));
  for (const k in THEMES) { const l = puce("radio", "vue", k, THEMES[k].nom, ST.vue === k, THEMES[k].c); l.className = "onglet"; l.querySelector("i").replaceWith(stDessin(k)); if (THEMES[k].court) { const c = document.createElement("span"); c.className = "court"; c.textContent = THEMES[k].court; l.lastElementChild.className = "long"; l.append(c); } $("st-onglets").append(l); }
  for (const k in THEMES) { const c = k === "vent" ? ["vent", "rafale", "dir"] : THEMES[k].champs; if (!c) continue; const d = document.createElement("div"), b = document.createElement("b"); b.textContent = THEMES[k].nom; d.append(b); for (const x of c) d.append(puce("checkbox", "champ", x, c.length === 1 ? COURBES[x].nom : { text: "Jardin", tint: "Maison", ressenti: "Ressentie", rosee: "Point de rosée", hext: "Jardin", hint: "Maison", vent: "Vent moyen", rafale: "Rafales", dir: "Direction", soleil: "Lumière", uv: "Indice UV" }[x], ST.champs.includes(x), COURBES[x].c)); $("st-champs").append(d); }
  const F = $("f-stat"); F.elements.du.value = ST.du; F.elements.au.value = ST.au; F.onsubmit = (e) => e.preventDefault();
  F.onchange = (ev) => {
    const n = ev.target.name;
    if (n === "periode") { ST.periode = ev.target.value; ST.recul = 0; if (ST.periode === "dates" && !ST.du) { ST.au = dateApi(stFin()).slice(0, 10); ST.du = dateApi(stFin() - 6 * JOUR).slice(0, 10); F.elements.du.value = ST.du; F.elements.au.value = ST.au; } }
    else if (n === "vue") ST.vue = ev.target.value;
    else if (n === "champ") ST.champs = TOUT.filter((c) => F.querySelector(`[name=champ][value="${c}"]`).checked); else { ST.du = F.elements.du.value; ST.au = F.elements.au.value; }
    stGarder(); afficherStatistiques(true);
  };
  $("st-courbes").onchange = (ev) => { if (ev.target.name !== "montre") return; const c = ev.target.value; ST.montre[ST.vue] = THEMES[ST.vue].champs.filter((x) => $("st-courbes").querySelector(`[name=montre][value="${x}"]`).checked); stGarder(); afficherStatistiques(true).then(() => { const i = $("st-courbes").querySelector(`[name=montre][value="${c}"]`); if (i) i.focus({ preventScroll: true }); }); };
  const va = (n) => () => { ST.recul = Math.max(0, n(ST.recul)); afficherStatistiques(true); }; $("st-av").onclick = va((r) => r + 1); $("st-ap").onclick = va((r) => r - 1); $("st-auj").onclick = va(() => 0);
}
async function afficherStatistiques(force) {
  stControles(); const Z = $("st-courbes"), vu = [Z.clientWidth, cles ? Math.floor(Date.now() / 6e5) : essai, !!cles, LIEU.lat, LIEU.lon].join(); if (!force && vu === stVu) return; stVu = vu;
  const p = stPlage(), jeton = ++stJeton, E = $("st-etat"), dire = (t, g) => { E.textContent = t; E.classList.toggle("grave", !!g); }, fl = ST.periode !== "dates" && ST.periode !== "24h";
  $("st-note").textContent = cles ? "" : "Exemples : aucune station n’est reliée sur cet appareil."; $("st-dates").hidden = ST.periode !== "dates"; $("st-av").hidden = $("st-ap").hidden = !fl; $("st-ap").disabled = !ST.recul; $("st-auj").hidden = !fl || !ST.recul; $("st-champs").hidden = ST.vue !== "comparer"; $("statistiques").dataset.vue = ST.vue;
  document.querySelector(".fleches").hidden = ST.periode === "dates"; const vider = () => { Z.replaceChildren(); stTraces = []; stLacher(); };
  if (!p || p.err) { vider(); dire(p ? p.err : "Choisissez une date de début et une date de fin.", !!p); return; }
  $("st-plage").textContent = stTitre(p); dire(cles && !Z.children.length ? "Lecture des mesures…" : ""); Z.classList.add("attend");
  try {
    const { S, pas } = await stLire(p, TOUT); if (jeton !== stJeton) return; const pm = ST.vue === "prevu" ? await pmLire(S, p, pas) : null; if (jeton !== stJeton) return; Z.style.minHeight = Z.offsetHeight + "px"; vider(); dire(""); stTraces.p = p; const v = ST.vue, d = p.b - p.a;
    if (v === "ensemble") stEnsemble(Z, S, p); else if (v === "prevu") stPrevu(Z, pm, p, pas);
    else if (v === "comparer") {
      const G = new Map(); for (const c of ST.champs) { const u = COURBES[c].u; G.set(u, [...(G.get(u) || []), c]); } if (!G.size) dire("Choisissez les mesures à superposer.");
      for (const [u, cs] of G) stPanneau(Z, u, cs, S, p, pas, G.size === 1 ? 330 : 200);
    } else {
      const D = document.createElement("div"), g = document.createElement("div"), c = document.createElement("div"); D.className = "detail"; g.className = "graphes"; c.className = "chiffres"; D.append(g, c); Z.append(D);
      const m = stMontre(v), H = innerWidth < 600 ? 250 : 370;
      if (v === "soleil") { stPanneau(g, "W/m²", ["soleil"], S, p, pas, H * 0.62); stPanneau(g, "", ["uv"], S, p, pas, H * 0.45); }
      else if (m.length) stPanneau(g, COURBES[m[0]].u, m, S, p, pas, H, false); else { const q = document.createElement("p"); q.textContent = "Cochez au moins une courbe."; g.append(q); }
      for (const x of THEMES[v].champs) stFiche(c, x, S, p, THEMES[v].defaut && m);
      if (v === "vent") stPanneau(c, "rose", ["dir"], S, p, pas);
    }
    if (d > 8 * JOUR && v !== "ensemble" && v !== "prevu" && v !== "pluie") { const n = document.createElement("p"); n.id = "st-fin"; n.textContent = d > 31.1 * JOUR ? "Une valeur par jour : un pic bref peut ne pas apparaître." : "Une valeur toutes les 4 heures : un pic bref peut ne pas apparaître."; Z.append(n); }
  } catch (e) { if (jeton !== stJeton) return; vider(); stVu = ""; dire(e.message, true); } finally { if (jeton === stJeton) { Z.classList.remove("attend"); Z.style.minHeight = ""; } }
}
addEventListener("scroll", () => { if (!$("st-bulle").hidden) stLacher(); }, { passive: true, capture: true });
