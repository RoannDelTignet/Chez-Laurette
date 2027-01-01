// Statistiques, onglet « Prévu et mesuré » : les mesures de la station face aux prévisions de Météo-France faites 1, 2 ou 3 jours plus tôt.
const PM = {
  text: { nom: "Température", la: "La température", u: "°C", plus: "trop chaud", moins: "trop froid", biais: 0.3, amp: 2.4, seuil: 0.3 },
  hext: { nom: "Humidité", la: "L’humidité", u: "%", plus: "trop humide", moins: "trop sec", biais: -2, amp: 14, seuil: 2, d: 0 },
  pluie: { nom: "Pluie", la: "La pluie", u: "mm" },
  vent: { nom: "Vent moyen", la: "Le vent moyen", u: "km/h", plus: "trop fort", moins: "trop faible", biais: 3, amp: 9, seuil: 1 },
  rafale: { nom: "Rafales", la: "Les rafales", u: "km/h", plus: "trop fortes", moins: "trop faibles", biais: 4, amp: 16, seuil: 2, pl: true },
  prel: { nom: "Pression", la: "La pression", u: "hPa", plus: "trop haute", moins: "trop basse", biais: 0.2, amp: 1.8, seuil: 0.3 },
};
const AVANCE = { 1: ["La veille", "la veille"], 2: ["2 jours avant", "2 jours avant"], 3: ["3 jours avant", "3 jours avant"] };
let pmC = "text", pmA = 1;
DESSINS.prevu = '<path d="M3 17l5-7 5 4 8-9" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 21l5-5 5 3 8-7" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-dasharray="2.500 3"/>';
for (const c in PM) COURBES["pm-" + c] = { ...COURBES[c], nom: "Prévu", court: "Prévu", c: "#5a3a1e", prevu: true };
// Prévisions inventées, pour le mode exemple
function pmExemple(c, S, p, a) {
  const i = Object.keys(PM).indexOf(c), n = (t, e) => 2 * (0.8 * fractale(t / e + i * 31, i * 2.3, 1e6) + 0.2 * fractale(t / e + i * 31 + a * 7, i * 2.3 + a, 1e6) - 0.49), k = PM[c];
  if (c === "pluie") { const r = S.pluie.cumul.map((x) => [...x]); let cu = 0; r.forEach((x, j) => { const d = j ? Math.max(0, S.pluie.cumul[j][1] - S.pluie.cumul[j - 1][1]) : 0; cu += Math.max(0, d * (1 + 0.9 * a * n(x[0], 30 * HEURE)) + Math.max(0, n(x[0], 17 * HEURE) - 0.3) * 0.5 * a); x[1] = cu; }); return { cumul: r, jour: [] }; }
  return S[c].map(([t, v]) => { const w = v + k.biais + k.amp * (0.55 + 0.45 * a) * n(t, 9 * HEURE); return [t, c === "hext" ? Math.min(100, w) : COURBES[c].zero ? Math.max(0, w) : w]; });
}
// --- Lecture ---------------------------------------------------------------------------------
// Anciennes prévisions archivées par Open-Meteo : chaque heure, telle qu'annoncée 24, 48 ou 72 heures plus tôt.
const PMV = { text: "temperature_2m", hext: "relative_humidity_2m", pluie: "precipitation", vent: "wind_speed_10m", rafale: "wind_gusts_10m", prel: "pressure_msl" }, pmMemo = new Map();
// Les mesures toutes les 5 ou 30 minutes sont ramenées à l'heure : vent moyen autour de l'heure, plus forte rafale de l'heure écoulée, comme dans le modèle
function pmHeures(q, max) {
  const G = new Map(); for (const [t, v] of q) { const h = (max ? Math.ceil(t / HEURE) : Math.round(t / HEURE)) * HEURE; if (!G.has(h)) G.set(h, []); G.get(h).push(v); }
  return [...G].map(([h, v]) => [h, max ? Math.max(...v) : v.reduce((a, b) => a + b, 0) / v.length]);
}
async function pmLire(S0, p, pas) {
  const fin = pas === "5min" || pas === "30min", S = { ...S0 }, f = { 1: {}, 2: {}, 3: {} };
  if (fin) { S.rafale = pmHeures(S0.rafale, true).filter(([t]) => t <= p.fin); S.vent = pmHeures(S0.vent, false).filter(([t]) => t <= p.fin); }
  if (!cles) { for (const a in f) for (const c in PM) f[a][c] = pmExemple(c, S, p, +a); return { S, f, debut: p.a }; }
  const t0 = [...Object.keys(PM).filter((c) => c !== "pluie").map((c) => S0[c]), S0.pluie.cumul].filter((q) => q.length).map((q) => q[0][0]); if (!t0.length) return { S, f: null, debut: p.a };
  // la station peut avoir démarré en cours de période : on ne compare pas ce qu'elle n'a pas pu mesurer
  const un = Math.min(...t0), debut = un - p.a > 3 * HEURE ? Math.ceil(un / HEURE) * HEURE : p.a, jour = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const u = `https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${LIEU.lat}&longitude=${LIEU.lon}&hourly=${Object.values(PMV).flatMap((v) => [1, 2, 3].map((a) => `${v}_previous_day${a}`)).join()}&models=meteofrance_seamless&timezone=auto&timeformat=unixtime&start_date=${jour(debut)}&end_date=${jour(p.fin)}`;
  let d = pmMemo.get(u); if (!d) { d = (await pvJson(u, p.fin - debut > 40 * JOUR ? 90000 : 20000)).hourly; if (!d || !d.time) throw new Error("Les prévisions passées reçues sont vides. Réessayez plus tard."); pmMemo.set(u, d); }
  const pasMs = { "4hour": 4 * HEURE, "1day": JOUR }[pas];
  for (const a in f) for (const c in PM) {
    const V = d[`${PMV[c]}_previous_day${a}`] || [], H = d.time.map((t, i) => [t * 1000, V[i]]).filter((x) => x[1] !== null && x[1] !== undefined);
    if (c === "pluie") { let cu = 0; const Q = H.filter(([t]) => t > debut && t <= p.fin + 6e4); f[a][c] = { cumul: Q.length ? [[debut, 0], ...Q.map(([t, v]) => [t, (cu += v)])] : [], jour: [] }; continue; }
    const M1 = new Map(H); f[a][c] = S[c].map(([t]) => {
      if (fin) { const h = Math.floor(t / HEURE) * HEURE, x = M1.get(h), y = M1.get(h + HEURE); return t === h ? [t, x] : [t, x === undefined || y === undefined ? undefined : x + ((y - x) * (t - h)) / HEURE]; }
      const q = H.filter(([h]) => h >= t && h < t + pasMs && h <= p.fin); return [t, q.length ? q.reduce((m, x) => m + x[1], 0) / q.length : undefined];
    }).filter((x) => x[1] !== undefined);
  }
  return { S, f, debut };
}
// Écart moyen, sens de l'écart et plus gros écart
function pmBilan(c, D, a, p) {
  if (!D.f) return null; const P = D.f[a][c], S = D.S, som = (x) => x.reduce((m, b) => m + b[1], 0), pire = (q) => q.reduce((m, b) => (Math.abs(b[1]) > Math.abs(m[1]) ? b : m)), moy = (q) => q.reduce((m, b) => m + Math.abs(b[1]), 0) / q.length;
  if (c === "pluie") { const B = stPluie(S.pluie, p), ici = (x) => D.debut === p.a || x[0] >= D.debut, m = B.barres.filter(ici), f = stPluie(P, p).barres.filter(ici); if (!m.length || m.length !== f.length) return null; const q = m.map(([t, v], i) => [t, f[i][1] - v]); return { e: moy(q), pire: pire(q), prevu: som(f), tombe: som(m), ok: m.filter((x, i) => (x[1] >= 0.2) === (f[i][1] >= 0.2)).length, n: m.length }; }
  const F = new Map(P), q = S[c].filter(([t]) => F.has(t)).map(([t, v]) => [t, F.get(t) - v]); return q.length ? { e: moy(q), b: som(q) / q.length, pire: pire(q) } : null;
}
const pmU = (c, v) => nb(v, PM[c].d === undefined ? 1 : PM[c].d) + (c === "text" ? "°" : " " + PM[c].u), pmUn = (p) => { const d = p.b - p.a; return d <= 1.05 * JOUR ? "heure" : d <= 62 * JOUR ? "jour" : "mois"; };
const pmSens = (c, B, p) => (c === "pluie" ? `prévu ${nb(B.prevu, 0)} mm, tombé ${nb(B.tombe, 0)} mm` : Math.abs(B.b) < PM[c].seuil ? "sans pencher d’un côté" : `prévu${PM[c].pl ? "es" : c === "prel" ? "e" : ""} ${B.b > 0 ? PM[c].plus : PM[c].moins}`);
function stPrevu(Z, D0, p, pas) {
  const E = (n, k, t) => { const e = document.createElement(n); if (k) e.className = k; if (t) e.textContent = t; return e; }, D = E("div", "detail pm"), g = E("div", "graphes"), d = E("div", "chiffres"); D.append(g, d); Z.append(D);
  const S = D0.S, bil = (c, a) => pmBilan(c, D0, a, p), choix = (nom, val, coche, f) => { const l = E("label", "pm-choix"), i = E("input"); Object.assign(i, { type: "radio", name: nom, value: val, checked: coche }); i.onchange = (ev) => { ev.stopPropagation(); f(); afficherStatistiques(true).then(() => { const n = document.querySelector(`[name=${nom}]:checked`); if (n) n.focus({ preventScroll: true }); }); }; l.append(i); return l; };
  // les six mesures : on choisit et on lit le résultat au même endroit
  const T = E("fieldset", "pm-mesures"); T.append(E("legend", "", "Écart moyen")); d.append(T);
  for (const c in PM) { const B = bil(c, pmA), l = choix("pm-c", c, c === pmC, () => { pmC = c; }); l.style.setProperty("--c", COURBES[c].c); l.append(E("b", "", PM[c].nom), E("span", "val", B ? pmU(c, B.e) : "–"), E("small", "", B ? pmSens(c, B, p) : "pas de mesures")); T.append(l); }
  const B = bil(pmC, pmA), u = pmUn(p), F = E("p", "pm-phrase"); g.append(F); if (!B) { F.textContent = D0.f ? "Pas encore de mesures et de prévisions à comparer pour cette période." : "Pas de mesures pour cette période."; return; }
  const q = B.pire, quand = u === "heure" ? "vers " + heure(q[0]) : pmC === "pluie" ? stDate(q[0], u === "jour" ? { weekday: "long", day: "numeric", month: "long" } : { month: "long" }) : `${stDate(q[0], { weekday: "long", day: "numeric" })}${p.b - p.a <= 8 * JOUR ? " vers " + heure(q[0]) : ""}`;
  F.textContent = pmC === "pluie" ? `Pluie ou temps sec, c’était juste ${B.ok} ${u}${B.ok > 1 && u !== "mois" ? "s" : ""} sur ${B.n}.` + (Math.abs(q[1]) < 0.05 ? "" : ` Plus gros écart : ${pmU(pmC, Math.abs(q[1]))} ${q[1] > 0 ? "de trop" : "de moins que tombé"}, ${quand}.`) : `${PM[pmC].la} ${PM[pmC].pl ? "ont été prévues" : pmC === "vent" ? "a été prévu" : "a été prévue"} à ${pmU(pmC, B.e)} près. Plus gros écart : ${pmU(pmC, Math.abs(q[1]))} de ${q[1] > 0 ? "trop" : "moins"}, ${quand}.`;
  // vent et rafales : un point par heure, donc une heure d’écart n’est pas une coupure
  const S2 = { ...S, ["pm-" + pmC]: D0.f[pmA][pmC] }; stPanneau(g, COURBES[pmC].u, [pmC, "pm-" + pmC], S2, p, (pmC === "vent" || pmC === "rafale") && pas === "5min" ? "30min" : pas, innerWidth < 600 ? 250 : 330);
  g.querySelector(".panneau h3").textContent = `${PM[pmC].nom} (${PM[pmC].u})`; g.querySelectorAll(".cle")[0].lastChild.textContent = "Mesuré chez Laurette"; g.querySelectorAll(".cle")[1].lastChild.textContent = "Prévu par Météo-France " + AVANCE[pmA][1];
  // écart selon l'avance de la prévision
  const A = E("fieldset", "pm-avance"), R = [1, 2, 3].map((a) => (bil(pmC, a) || { e: null }).e), mx = Math.max(0.01, ...R); A.append(E("legend", "", "Écart selon l’avance de la prévision")); R.forEach((e, i) => { const l = choix("pm-a", i + 1, pmA === i + 1, () => { pmA = i + 1; }), b = E("i"); b.style.setProperty("--l", 100 * (e || 0) / mx + "%"); l.append(E("b", "", AVANCE[i + 1][0]), b, E("span", "val", pmU(pmC, e))); A.append(l); }); g.append(A);
  const long = pas === "4hour" ? "Au-delà d’une semaine, les mesures sont regroupées par 4 heures : les pointes sont adoucies." : pas === "1day" ? "Sur cette période, les mesures sont regroupées par jour : les pointes sont adoucies." : "";
  const n = { vent: 1, rafale: 1 }[pmC] ? "Météo-France prévoit le vent à 10 mètres de haut, en terrain dégagé. Une station plus basse ou abritée mesure normalement moins." : pmC === "text" ? "Une station exposée au soleil peut mesurer trop chaud en journée." : pmC === "prel" ? "Un écart toujours identique vient du réglage de pression de la station, pas de la prévision." : "";
  if (n) g.append(E("p", "pm-note", n)); if (long && pmC !== "pluie") g.append(E("p", "pm-note", long));
  const o = E("p", "pm-note", cles ? `Prévisions pour ${LIEU.nom}${LIEU.defaut ? " (choisissez votre commune dans les Réglages)" : ""} : ` : "Prévisions d’exemple. Source des vraies : "), k = E("a", "", "Météo-France via Open-Meteo"); Object.assign(k, { href: "https://open-meteo.com/", target: "_blank", rel: "noopener" }); o.append(k); g.append(o);
}
