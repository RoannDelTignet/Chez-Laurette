// Page « Statistiques » : choix des données et de la période, courbes et résumé.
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
const PERIODES = { 1: "24 heures", 7: "7 jours", 30: "30 jours", 365: "1 an", dates: "Choisir les dates" };
const JOUR = 864e5, HEURE = 36e5;
let ST = { champs: ["text", "pluie"], periode: "1", recul: 0, du: "", au: "" }, stJeton = 0, stVu = "", stTraces = [];
const stMemo = new Map();
try { const s = JSON.parse(localStorage.getItem("chez-laurette-stats")); if (s && PERIODES[s.periode]) ST = { ...ST, champs: s.champs.filter((c) => COURBES[c]), periode: s.periode, du: s.du || "", au: s.au || "" }; } catch (e) { /* réglages d'origine */ }
const stGarder = () => { try { localStorage.setItem("chez-laurette-stats", JSON.stringify({ ...ST, recul: 0 })); } catch (e) { /* tant pis */ } };

const stFin = () => (cles ? Date.now() : M ? M.heure : Date.now());
const minuit = (t, j = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + j); return d.getTime(); };
function stPlage() {
  const fin = stFin();
  if (ST.periode === "dates") {
    if (!ST.du || !ST.au) return null;
    const a = new Date(ST.du + "T00:00").getTime(), b = minuit(new Date(ST.au + "T00:00").getTime(), 1);
    if (!(a < b)) return { err: "La date de fin doit suivre la date de début." };
    if (b - a > 367 * JOUR) return { err: "Choisissez une période d’un an au plus." };
    if (a > fin) return { err: "Cette période n’a pas encore commencé." };
    return { a, b: Math.min(b, fin) };
  }
  const n = Number(ST.periode); if (n === 1) return { a: fin - (ST.recul + 1) * JOUR, b: fin - ST.recul * JOUR };
  const b = ST.recul ? minuit(fin, 1 - ST.recul * n) : fin; return { a: minuit(fin, 1 - (ST.recul + 1) * n), b };
}

// --- Lecture -------------------------------------------------------------------------------
async function stLire(p, champs) {
  const duree = p.b - p.a, pas = duree <= 1.05 * JOUR ? "5min" : duree <= 7.1 * JOUR ? "30min" : duree <= 31.1 * JOUR ? "4hour" : "1day", S = {};
  if (!cles) { for (const c of champs) S[c] = stExemple(c, p, { "5min": 6e5, "30min": 18e5, "4hour": 2 * HEURE, "1day": JOUR }[pas]); return { S, pas }; }
  const manque = [...new Set(champs.map((c) => COURBES[c].g))].filter((g) => !stMemo.has([g, p.a, p.b].join()));
  if (manque.length) {
    const d = await demander("history", cles, { start_date: dateApi(p.a), end_date: dateApi(p.b), cycle_type: pas, call_back: manque.join() });
    if (stMemo.size > 40) stMemo.clear();
    for (const g of manque) stMemo.set([g, p.a, p.b].join(), (d && d[g]) || {});
  }
  for (const c of champs) {
    const b = stMemo.get([COURBES[c].g, p.a, p.b].join());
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
  for (let t = deb(p.a); t < p.b; t = suiv(t)) B.set(t, 0);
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
function stPanneau(u, champs, S, p, pas, seul) {
  const sec = document.createElement("section"), hd = document.createElement("header"), h = document.createElement("h3"); sec.className = "panneau"; h.textContent = PANNEAUX[u]; hd.append(h);
  if (champs.length > 1) for (const c of champs) { const k = document.createElement("span"), i = document.createElement("i"); k.className = "cle"; i.style.setProperty("--c", COURBES[c].c); k.append(i, COURBES[c].court); hd.append(k); }
  sec.append(hd); $("st-courbes").append(sec);
  if (u === "rose") { stRose(sec, S.dir, S.vent); return; }
  const W = Math.max(280, sec.clientWidth), Ht = seul ? 330 : 215, g = 46, dr = 10, y1 = Ht - 28, y0 = 12, X = (t) => g + ((t - p.a) / (p.b - p.a)) * (W - g - dr);
  const pluie = u === "mm" ? stPluie(S.pluie, p) : null, tous = pluie ? pluie.barres.map((b) => b[1]) : champs.flatMap((c) => S[c].map((q) => q[1]));
  if (!tous.length) { const q = document.createElement("p"); q.textContent = "Pas de mesures pour cette période."; sec.append(q); return; }
  let lo = tous.reduce((a, b) => Math.min(a, b)), hi = tous.reduce((a, b) => Math.max(a, b)); if (pluie || COURBES[champs[0]].zero) lo = 0;
  const mini = u === "hPa" ? 6 : u === "°C" ? 4 : u === "" ? 3 : 2; if (hi - lo < mini) { if (lo !== 0) lo -= (mini - hi + lo) / 2; hi = lo + mini; }
  const br = (hi - lo) / 4, e = 10 ** Math.floor(Math.log10(br)), s = Math.max(u === "" ? 1 : 0, [1, 2, 5, 10].find((k) => k * e >= br) * e); lo = Math.floor(lo / s + 1e-6) * s; hi = Math.ceil(hi / s - 1e-6) * s; if (u === "%") hi = Math.min(100, hi);
  const Y = (v) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0), sv = forme(sec, "svg", { viewBox: `0 0 ${W} ${Ht}`, tabindex: 0, role: "img", "aria-label": PANNEAUX[u] + ". Valeurs dans le tableau plus bas." });
  // papier millimétré
  const id = "mm" + Object.keys(PANNEAUX).indexOf(u), pt = forme(forme(sv, "defs", {}), "pattern", { id, width: 30, height: 30, patternUnits: "userSpaceOnUse", x: g, y: y0 });
  forme(pt, "path", { d: "M6 0V30M12 0V30M18 0V30M24 0V30M0 6H30M0 12H30M0 18H30M0 24H30", stroke: "#e0a878", "stroke-opacity": 0.24, "stroke-width": 0.6 }); forme(pt, "path", { d: "M0 0V30M0 0H30", stroke: "#dc9a68", "stroke-opacity": 0.42, "stroke-width": 0.9 });
  forme(sv, "rect", { x: g, y: y0, width: W - g - dr, height: y1 - y0, fill: `url(#${id})`, stroke: "#cf9a6e", "stroke-width": 1 });
  for (let v = lo; v <= hi + s / 9; v += s) { forme(sv, "path", { d: `M${g} ${Y(v)}H${W - dr}`, stroke: "#a77a55", "stroke-opacity": 0.55, "stroke-width": 0.9 }); forme(sv, "text", { x: g - 7, y: Y(v) + 4.5, "text-anchor": "end" }, nb(v, s < 1 ? 1 : 0)); }
  if (lo < 0 && hi > 0) forme(sv, "path", { d: `M${g} ${Y(0)}H${W - dr}`, stroke: "#22303f", "stroke-width": 1.2 });
  for (const [t, x] of stGrad(p, W)) { if (X(t) > g + 1) forme(sv, "path", { d: `M${X(t)} ${y1}v5`, stroke: "#8a6a4c" }); if (X(t) > g + 14 && X(t) < W - 20) forme(sv, "text", { x: X(t), y: Ht - 8, "text-anchor": "middle" }, x); }
  const T = { sv, X, Y, y0, y1, W, u, champs, S, pluie };
  if (pluie) for (const [t, v] of pluie.barres) { if (!v) continue; const g0 = Math.max(g, X(t)) + 1, d0 = Math.min(W - dr, X(pluie.suiv(t))) - 1, l = Math.min(30, Math.max(1.5, d0 - g0)), a = (g0 + d0 - l) / 2, y = Y(v), r = Math.min(4, l / 2, y1 - y); forme(sv, "path", { d: `M${a} ${y1}V${y + r}Q${a} ${y} ${a + r} ${y}H${a + l - r}Q${a + l} ${y} ${a + l} ${y + r}V${y1}Z`, fill: COURBES.pluie.c }); }
  else for (const c of champs) {
    const q = S[c]; if (!q.length) continue; const trou = Math.max({ "5min": 40 * 6e4, "30min": 2 * HEURE, "4hour": 13 * HEURE, "1day": 3 * JOUR }[pas], 0); let d = "";
    q.forEach((x, i) => { d += (i && x[0] - q[i - 1][0] < trou ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1); });
    forme(sv, "path", { d, fill: "none", stroke: COURBES[c].c, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }); if (q.length === 1) forme(sv, "circle", { cx: X(q[0][0]), cy: Y(q[0][1]), r: 4, fill: COURBES[c].c });
  }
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
    if (T.pluie) { const b = T.pluie.barres.filter((x) => x[0] <= t).pop(); if (b) { L.push(["pluie", b[1], T]); if (T === T0) quand = [b[0], T.pluie.suiv(b[0])]; } }
    else for (const c of T.champs) { if (!T.S[c].length) continue; const q = pres(T.S[c]); if (Math.abs(q[0] - t) > (stTraces.p.b - stTraces.p.a) / 12) continue; L.push([c, q[1], T]); forme(T.pts, "circle", { cx: T.X(q[0]), cy: T.Y(q[1]), r: 4.5, fill: COURBES[c].c, stroke: "#f7f1e1", "stroke-width": 2 }); if (T === T0 && !quand) quand = [q[0]]; }
  }
  const B = $("st-bulle"), d = stTraces.p.b - stTraces.p.a, w = quand ? quand[0] : t, h = document.createElement("p");
  h.textContent = quand && quand[1] ? (d <= 1.05 * JOUR ? `de ${heure(quand[0])} à ${heure(quand[1])}` : d <= 62 * JOUR ? stDate(w, { weekday: "long", day: "numeric", month: "long" }) : stDate(w, { month: "long", year: "numeric" })) : d > 31.1 * JOUR ? stDate(w, { day: "numeric", month: "long", year: "numeric" }) : stDate(w, { weekday: "short", day: "numeric", month: "short" }) + " à " + heure(w);
  B.replaceChildren(h, ...L.map(([c, v]) => { const r = document.createElement("div"), i = document.createElement("i"), b = document.createElement("b"); i.style.setProperty("--c", COURBES[c].c); b.textContent = stVal(c, v); r.append(i, COURBES[c].nom, b); return r; }));
  B.hidden = false; const l = B.offsetWidth, k = B.offsetHeight; B.style.left = Math.max(8, cx + 18 + l > innerWidth - 8 ? cx - l - 18 : cx + 18) + "px"; B.style.top = Math.max(8, Math.min(innerHeight - k - 8, cy - k / 2)) + "px";
}
function stLacher() { $("st-bulle").hidden = true; for (const T of stTraces) { T.cur.setAttribute("visibility", "hidden"); T.pts.replaceChildren(); } }
const stVal = (c, v) => nb(v, COURBES[c].d === undefined ? 1 : COURBES[c].d) + (COURBES[c].u ? " " + COURBES[c].u : "");

// Rose des vents : part du temps par direction
function stSecteurs(dir, vent) {
  const v = new Map((vent || []).map((q) => q)), N = Array(16).fill(0); let calme = 0;
  for (const [t, d] of dir) { if (v.has(t) && v.get(t) < 1) calme++; else N[Math.round(d / 22.5) % 16]++; }
  const n = dir.length || 1; return { N: N.map((x) => (100 * x) / n), calme: (100 * calme) / n };
}
function stRose(sec, dir, vent) {
  if (!dir.length) { const q = document.createElement("p"); q.textContent = "Pas de mesures pour cette période."; sec.append(q); return; }
  const { N, calme } = stSecteurs(dir, vent), mx = Math.max(10, Math.ceil(Math.max(...N) / 5) * 5), sv = forme(sec, "svg", { viewBox: "-190 -170 380 340", role: "img", "aria-label": "Rose des vents : part du temps par direction", style: "max-width:27rem;margin-inline:auto;cursor:default" }), P = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)];
  for (let i = 1; i <= 4; i++) forme(sv, "circle", { r: 33 * i, fill: "none", stroke: "#cf9a6e", "stroke-width": i === 4 ? 1.6 : 0.8 });
  for (let i = 0; i < 16; i++) { const q = P(132, i * 22.5); forme(sv, "path", { d: `M0 0L${q}`, stroke: "#dcae86", "stroke-width": i % 4 ? 0.5 : 1 }); }
  N.forEach((v, i) => { if (!v) return; const r = (132 * v) / mx, a = P(r, i * 22.5 - 9.5), b = P(r, i * 22.5 + 9.5), s = forme(sv, "path", { d: `M0 0L${a}A${r} ${r} 0 0 1 ${b}Z`, fill: COURBES.dir.c, stroke: "#f7f1e1", "stroke-width": 2 }); forme(s, "title", {}, `Vent ${VENTS[i]} : ${nb(v, 0)} % du temps`); });
  [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SO", 225], ["O", 270], ["NO", 315]].forEach(([t, a]) => { const q = P(150, a); forme(sv, "text", { x: q[0], y: q[1] + 5, "text-anchor": "middle", style: t.length < 2 ? "font-weight:700;font-size:17px;fill:#22303f" : "" }, t); });
  forme(sv, "text", { x: 58, y: -128 }, mx + " %"); const p = document.createElement("p"); p.style.textAlign = "center"; p.textContent = `Le plus souvent ${VENTS[N.indexOf(Math.max(...N))]}, ${nb(Math.max(...N), 0)} % du temps.` + (calme >= 0.5 ? ` Sans vent : ${nb(calme, 0)} %.` : ""); sec.append(p);
}
function stResume(S, p, champs) {
  const Z = $("st-resume"), d = p.b - p.a, qd = (t) => stDate(t, d > 31.1 * JOUR ? { day: "numeric", month: "short", year: "numeric" } : { weekday: "short", day: "numeric", month: "short" }) + (d > 31.1 * JOUR ? "" : ", " + heure(t)); Z.replaceChildren();
  const L = []; for (const c of champs) {
    if (c === "dir") continue;
    if (c === "pluie") { const { barres } = stPluie(S.pluie, p); if (!barres.length) continue; const m = barres.reduce((a, b) => (b[1] > a[1] ? b : a)), tot = barres.reduce((a, b) => a + b[1], 0), pl = barres.filter((b) => b[1] > 0).length, un = d <= 1.05 * JOUR ? "heure" : d <= 62 * JOUR ? "jour" : "mois"; L.push([c, ["Total " + stVal(c, tot), un === "mois" ? "" : `${pl} ${un}${pl > 1 ? "s" : ""} avec pluie`], ["", ""], m[1] ? [stVal(c, m[1]), un === "heure" ? "vers " + heure(m[0]) : stDate(m[0], un === "jour" ? { weekday: "short", day: "numeric", month: "short" } : { month: "long", year: "numeric" })] : ["–", ""]]); continue; }
    const q = S[c]; if (!q.length) continue; const a = q.reduce((x, y) => (y[1] < x[1] ? y : x)), b = q.reduce((x, y) => (y[1] > x[1] ? y : x)); L.push([c, [stVal(c, a[1]), qd(a[0])], [stVal(c, q.reduce((x, y) => x + y[1], 0) / q.length), ""], [stVal(c, b[1]), qd(b[0])]]);
  }
  if (!L.length) return; const t = document.createElement("table"), cap = t.createCaption(), h = t.createTHead().insertRow(), b = t.createTBody(); cap.textContent = "Résumé de la période";
  for (const x of ["Mesure", "Minimum", "Moyenne", "Maximum"]) { const th = document.createElement("th"); th.scope = "col"; th.textContent = x; h.append(th); }
  for (const [c, ...v] of L) { const r = b.insertRow(), th = document.createElement("th"); th.scope = "row"; th.textContent = COURBES[c].nom; r.append(th); for (const [x, y] of v) { const td = r.insertCell(), g = document.createElement("b"), s = document.createElement("small"); g.textContent = x; s.textContent = y; td.append(g, s); } }
  Z.append(t); if (d > 7.1 * JOUR) { const n = document.createElement("p"); n.id = "st-fin"; n.textContent = d > 31.1 * JOUR ? "Sur cette durée, les courbes utilisent une valeur par jour : un pic bref peut ne pas apparaître." : "Sur cette durée, les courbes utilisent une valeur toutes les 4 heures : un pic bref peut ne pas apparaître."; Z.append(n); }
}

// --- Page ----------------------------------------------------------------------------------
function stControles() {
  const P = $("st-periodes"), C = $("st-champs"); if (P.children.length) return;
  const puce = (type, name, value, texte, coche, couleur) => { const l = document.createElement("label"), i = document.createElement("input"); l.className = "puce"; Object.assign(i, { type, name, value, checked: coche }); l.append(i); if (couleur) { const s = document.createElement("i"); s.style.setProperty("--c", couleur); l.append(s); } l.append(texte); return l; };
  for (const k of ["1", "7", "30", "365", "dates"]) P.append(puce("radio", "periode", k, PERIODES[k], ST.periode === k));
  for (const c in COURBES) C.append(puce("checkbox", "champ", c, COURBES[c].nom, ST.champs.includes(c), COURBES[c].c));
  const F = $("f-stat"); F.elements.du.value = ST.du; F.elements.au.value = ST.au; F.onsubmit = (e) => e.preventDefault();
  F.onchange = (ev) => {
    if (ev.target.name === "periode") { ST.periode = ev.target.value; ST.recul = 0; if (ST.periode === "dates" && !ST.du) { ST.au = dateApi(stFin()).slice(0, 10); ST.du = dateApi(stFin() - 6 * JOUR).slice(0, 10); F.elements.du.value = ST.du; F.elements.au.value = ST.au; } }
    else if (ev.target.name === "champ") ST.champs = Object.keys(COURBES).filter((c) => F.querySelector(`[value="${c}"]`).checked); else { ST.du = F.elements.du.value; ST.au = F.elements.au.value; }
    stGarder(); afficherStatistiques(true);
  };
  $("st-av").onclick = () => { ST.recul++; afficherStatistiques(true); }; $("st-ap").onclick = () => { ST.recul = Math.max(0, ST.recul - 1); afficherStatistiques(true); };
}
async function afficherStatistiques(force) {
  stControles(); const L = $("st-courbes").clientWidth, vu = [L, cles ? Math.floor(Date.now() / 6e5) : essai, !!cles].join(); if (!force && vu === stVu) return; stVu = vu;
  const p = stPlage(), jeton = ++stJeton, E = $("st-etat"), dire = (t, g) => { E.textContent = t; E.classList.toggle("grave", !!g); };
  $("st-note").textContent = cles ? "" : "Aucune station n’est reliée sur cet appareil : ces courbes sont des exemples."; $("st-dates").hidden = ST.periode !== "dates"; document.querySelector(".fleches").hidden = ST.periode === "dates"; $("st-ap").disabled = !ST.recul;
  const vider = () => { $("st-courbes").replaceChildren(); $("st-resume").replaceChildren(); stTraces = []; stLacher(); };
  if (!p || p.err) { vider(); dire(p ? p.err : "Choisissez une date de début et une date de fin.", !!p); return; }
  const j = { day: "numeric", month: "short" }, an = { ...j, year: "numeric" }; $("st-plage").textContent = ST.periode === "1" ? `du ${stDate(p.a, j)} à ${heure(p.a)} au ${stDate(p.b, j)} à ${heure(p.b)}` : `du ${stDate(p.a, ST.periode === "365" ? an : j)} au ${stDate(p.b - 1, an)}`;
  if (!ST.champs.length) { vider(); dire("Cochez au moins une mesure pour afficher une courbe."); return; }
  const demandes = ST.champs.includes("dir") && !ST.champs.includes("vent") ? [...ST.champs, "vent"] : ST.champs; dire(cles ? "Lecture des mesures…" : "");
  try {
    const { S, pas } = await stLire(p, demandes); if (jeton !== stJeton) return; vider(); dire(""); stTraces.p = p;
    const G = new Map(); for (const c of ST.champs) { const u = COURBES[c].u; G.set(u, [...(G.get(u) || []), c]); }
    for (const [u, cs] of G) stPanneau(u, cs, S, p, pas, G.size === 1); stResume(S, p, ST.champs);
  } catch (e) { if (jeton !== stJeton) return; vider(); stVu = ""; dire(e.message, true); }
}
