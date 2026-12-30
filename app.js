const $ = (i) => document.getElementById(i);
const nb = (v, d = 1) => (v === null || v === undefined ? "–" : v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }).replace("-", "−"));
const heure = (t) => { const d = new Date(t); return d.getHours() + " h " + String(d.getMinutes()).padStart(2, "0"); };
const VENTS = ["du nord", "du nord-nord-est", "du nord-est", "d’est-nord-est", "d’est", "d’est-sud-est", "du sud-est", "du sud-sud-est", "du sud", "du sud-sud-ouest", "du sud-ouest", "d’ouest-sud-ouest", "d’ouest", "d’ouest-nord-ouest", "du nord-ouest", "du nord-nord-ouest"];
let cles = lireCles(), M = null, H = null, minuteur = 0, dernierHisto = 0, essai = "Ce matin";

// --- Les mots ------------------------------------------------------------------------------
function phrase(m, c) {
  if (m.text === null) return "Le capteur du jardin ne répond pas.";
  const t = m.text, v = m.vent;
  const a = t <= 0 ? "Il gèle" : t < 6 ? "Il fait froid" : t < 12 ? "Il fait frais" : t < 18 ? "Il fait doux" : t < 25 ? "Il fait bon" : t < 30 ? "Il fait chaud" : "Il fait très chaud";
  const b = m.averse > 0 ? (t <= 1 ? "il neige peut-être" : m.averse < 2 ? "il pleut un peu" : m.averse < 8 ? "il pleut" : "il pleut fort")
    : c === null ? "" : c < 0.25 ? "avec un grand soleil" : c < 0.65 ? "avec des nuages et du soleil" : "sous un ciel couvert";
  const w = v === null ? "" : v < 2 ? "sans un souffle de vent" : v < 12 ? "avec une petite brise" : v < 30 ? "avec du vent" : v < 50 ? "avec un vent fort" : "avec un vent très fort";
  if (m.averse > 0) return `${a} et ${b}${w ? ", " + w : ""}.`;
  if (b.startsWith("avec") && w.startsWith("avec")) return `${a}, ${b}, et ${w.slice(5)}.`;
  return a + (b ? " " + b : "") + (w ? ", " + w : "") + ".";
}
function conseil(m) {
  if (m.piles === 1) return "Les piles du capteur du jardin sont à changer.";
  if (m.rafale >= 50) return "Mettez à l’abri ce qui pourrait s’envoler.";
  if (m.averse > 0) return "Rentrez le linge !";
  if (m.text !== null && m.text <= 2) return "Protégez les plantes fragiles.";
  if (m.uv >= 6) return "Le soleil tape : chapeau et crème solaire.";
  if (hauteurSoleil(m.heure) < 4) return "";
  if (m.hext > 85) return "Le linge sèchera mal dehors.";
  if (m.hext !== null && m.hext < 70 && m.vent >= 3 && m.vent < 35 && m.text > 8) return "Bon moment pour étendre le linge.";
  return "";
}
function pressionAvant() {
  const p = H ? H.pression : []; if (!p.length) return null;
  const but = M.heure - 108e5, q = p.reduce((a, b) => (Math.abs(b[0] - but) < Math.abs(a[0] - but) ? b : a));
  return Math.abs(q[0] - but) < 36e5 ? q[1] : null;
}

// --- Ambiance commune aux deux pages ---------------------------------------------------------
const borne = (x) => Math.min(1, Math.max(0, x));
const mel = (a, b, x) => a.map((v, i) => Math.round(v + (b[i] - v) * borne(x)));
const rgb = (c) => `rgb(${c})`;
function ambiance(m) {
  const h = hauteurSoleil(m.heure), c = couverture(m), nuage = c === null ? 0.3 : c;
  return { h, c, nuage, nuit: borne((3 - h) / 9), soleil: borne((0.72 - nuage) / 0.35) * borne((h - 1) / 6), mois: new Date(m.heure).getMonth() };
}
const adresse = (s) => (window.IMAGES && window.IMAGES[s]) || s;
function image(id, src, op) { const e = $(id); e.style.opacity = op; if (op > 0.01 && e.dataset.src !== src) { e.dataset.src = src; e.src = adresse(src); } }

// --- La maison -----------------------------------------------------------------------------
function dessinerMaison(m, A) {
  const s = $("maison"), froid = A.mois < 3 || A.mois > 9, dossier = "images/" + (froid ? "hiver" : "ete"), gris = A.nuage;
  image("ph-couvert", dossier + "-couvert.webp", 1); image("ph-soleil", dossier + "-soleil.webp", A.soleil); image("ph-nuit", dossier + "-nuit.webp", A.nuit);
  const gel = m.text !== null && (m.text <= 0 || (m.averse > 0 && m.text <= 1)); image("ph-givre", dossier + "-couvert.webp", gel ? 0.62 * (1 - A.nuit * 0.72) : 0);
  $("photo").style.filter = m.averse > 0 ? "brightness(.84) saturate(1.05)" : "";
  $("ph-soleil").style.filter = A.h < 9 ? "sepia(.28) saturate(1.25)" : "";
  // ciel
  let haut = mel([38, 104, 178], [120, 135, 148], gris * 1.15), bas = mel([176, 212, 236], [205, 212, 216], gris * 1.15);
  if (m.averse > 0) { haut = [92, 106, 118]; bas = [168, 178, 184]; }
  const rose = borne(1 - Math.abs(A.h) / 7) * (1 - gris * 0.75); haut = mel(haut, [62, 78, 128], rose); bas = mel(bas, [240, 164, 116], rose);
  haut = mel(haut, [8, 15, 34], A.nuit); bas = mel(bas, [38, 56, 92], A.nuit);
  s.style.background = `linear-gradient(${rgb(haut)},${rgb(bas)} 62%)`; document.querySelector("meta[name=theme-color]").content = rgb(haut);
  const lum = haut[0] * 0.3 + haut[1] * 0.59 + haut[2] * 0.11; document.body.classList.toggle("encre", lum > 124);
  peindreNuages($("nuages"), m.averse > 0 ? 1 : gris, mel(mel([255, 255, 255], [206, 212, 217], gris), [66, 80, 108], A.nuit), mel(mel([176, 192, 208], m.averse > 0 ? [92, 102, 112] : [146, 156, 165], gris), [20, 30, 52], A.nuit));
  $("nuages").style.animationDuration = Math.max(90, 420 - (m.vent || 0) * 7) + "s";
  $("etoiles").style.opacity = A.nuit > 0.6 ? 1 : 0;
  const { lever, coucher } = leverCoucher(m.heure), p = lever && coucher ? borne((m.heure - lever) / (coucher - lever)) : 0.5, S = $("soleil");
  S.style.opacity = A.h > -2 && !(m.averse > 0) ? Math.max(0, 1 - gris * 0.85) : 0; S.style.left = 42 + p * 36 + "%"; S.style.top = 30 - Math.sin(p * Math.PI) * 22 + "%";
  $("lune").style.opacity = A.nuit > 0.5 ? 1 : 0; if (A.nuit > 0.5) peindreLune($("lune"), phaseLune(m.heure));
  // vent
  const v = m.vent || 0, d = m.dir === null ? 270 : m.dir, x = Math.sin(d * RAD);
  $("fleche").setAttribute("transform", `scale(${(x > 0 ? -1 : 1) * Math.max(0.28, Math.abs(x))} 1)`); $("girouette").style.opacity = m.dir === null ? 0 : 1;
  const B = $("branche"), feuilles = !froid; B.hidden = !feuilles; if (feuilles && !B.getAttribute("src")) B.src = adresse("images/branche.webp");
  B.style.setProperty("--a", Math.min(7, 0.5 + v * 0.14) + "deg"); B.style.setProperty("--d", Math.max(0.9, 5 - v * 0.085) + "s");
  B.style.filter = `${A.mois > 7 ? "hue-rotate(-" + (A.mois - 7) * 16 + "deg) " : ""}brightness(${(0.72 + 0.28 * A.soleil) * (1 - A.nuit * 0.84)}) saturate(${0.75 + 0.25 * A.soleil})`;
  $("brume").style.opacity = m.hext >= 97 && v < 6 ? 0.75 - A.nuit * 0.45 : m.averse > 4 ? 0.3 - A.nuit * 0.2 : 0;
  tomber($("averse"), m, 1);
  // textes
  $("t-ext").textContent = nb(m.text) + "°"; $("phrase").textContent = phrase(m, A.c); $("conseil").textContent = conseil(m);
  $("q-int").textContent = nb(m.tint) + "°"; $("q-int2").textContent = m.hint === null ? "" : `humidité ${nb(m.hint, 0)} %`;
  $("q-pluie").textContent = nb(m.pjour) + " mm"; $("q-pluie2").textContent = m.averse > 0 ? `il tombe ${nb(m.averse)} mm/h` : "pas de pluie";
  $("q-vent").textContent = nb(m.vent, 0) + " km/h"; $("q-vent2").textContent = (m.dir === null ? "" : VENTS[Math.round(m.dir / 22.5) % 16]) + (m.rafale === null ? "" : `, rafale ${nb(m.rafale, 0)}`);
  const av = pressionAvant(), e = av === null || m.prel === null ? null : m.prel - av;
  $("q-pres").textContent = m.prel === null ? "–" : Math.round(m.prel) + " hPa"; $("q-pres2").textContent = e === null ? "au niveau de la mer" : e > 1 ? "en hausse depuis 3 h" : e < -1 ? "en baisse depuis 3 h" : "stable depuis 3 h";
}
// Cale la photo : la maison reste entière, le texte a son morceau de ciel.
function cadrer() {
  const W = $("maison").clientWidth, Ht = $("maison").clientHeight; if (!W) return;
  const tel = W < 600, debout = Ht > W, s = Math.max(W / 1373, tel ? 0.53 : debout ? (W * 1.1) / 1373 : 0), hp = document.querySelector(".plaques").offsetHeight + 26, tx = document.querySelector(".texte"), bt = tx.offsetTop + tx.offsetHeight;
  const bas = Ht - 1146 * s, T = Math.max(bas, Math.min(bt - 158 * s, Ht - hp - 792 * s)), foyer = tel ? 690 : 690, X = Math.min(0, Math.max(W - 1373 * s, W / 2 - foyer * s));
  $("photo").style.cssText += `;width:${1373 * s}px;height:${1146 * s}px;transform:translate(${X}px,${T}px)`;
  $("branche").style.width = Math.max(230, Math.min(560, W * (debout ? 0.46 : 0.3))) + "px";
}

// --- Les instruments -----------------------------------------------------------------------
function dessinerTerrasse(m, A) {
  const z = $("instruments"), W = z.clientWidth, Ht = z.clientHeight; if (!W) return;
  const fmt = W < 600 ? "portrait" : Ht > W * 0.95 ? "tablette" : "paysage", D = $("decor"), l = fmt === "paysage" ? Math.max(W, Ht / 0.64) : W;
  D.style.width = l + "px"; D.style.height = l * RATIO[fmt] + "px"; D.style.marginLeft = (W - l) / 2 + "px"; D.style.setProperty("--u", l / 1000 + "px");
  image("in-couvert", `images/terrasse-${fmt}-couvert.webp`, 1); image("in-soleil", `images/terrasse-${fmt}-soleil.webp`, A.soleil); image("in-nuit", `images/terrasse-${fmt}-nuit.webp`, A.nuit);
  D.classList.toggle("nuit", A.nuit > 0.6); D.classList.toggle("mouille", m.averse > 0); $("froid").style.opacity = m.text !== null && m.text <= 0 ? 1 : 0;
  dessinerInstruments(m, pressionAvant(), fmt); tomber($("averse2"), m, 0.45); dessinerCourbe(H);
}
function dessinerCourbe(h) {
  const z = $("graphe"); z.replaceChildren(); $("lecture").textContent = ""; const p = h ? h.temp : [];
  if (p.length < 3) { const q = document.createElement("p"); q.textContent = "La courbe apparaîtra après quelques heures de mesures."; z.append(q); return; }
  const W = Math.max(300, z.clientWidth), Ht = 220, y0 = 44, y1 = 162, t0 = p[0][0], t1 = p[p.length - 1][0], v = p.map((q) => q[1]), mi = Math.min(...v), ma = Math.max(...v), e = Math.max(3, ma - mi);
  const X = (t) => 12 + ((t - t0) / (t1 - t0)) * (W - 24), Y = (x) => y1 - ((x - mi) / e) * (y1 - y0), s = forme(z, "svg", { viewBox: `0 0 ${W} ${Ht}`, role: "img", "aria-label": `Minimum ${nb(mi)} degrés, maximum ${nb(ma)} degrés` });
  const l = p.map((q, i) => (i ? "L" : "M") + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)).join("");
  forme(s, "path", { d: `${l}L${X(t1)} 188L${X(t0)} 188Z`, class: "aire" }); forme(s, "path", { d: l, class: "trait" });
  const d = new Date(t0); d.setMinutes(0, 0, 0); const pas = W < 560 ? 6 : 3;
  for (let t = d.getTime(); t <= t1; t += 36e5) { const k = new Date(t).getHours(); if (k % pas === 0 && X(t) > 24 && X(t) < W - 24) forme(s, "text", { x: X(t), y: 211, "text-anchor": "middle" }, k === 0 ? "minuit" : k + " h"); }
  for (const [i, dy] of [[v.indexOf(ma), -14], [v.indexOf(mi), 24]]) { const x = X(p[i][0]); forme(s, "circle", { cx: x, cy: Y(v[i]), r: 6, class: "point" }); forme(s, "text", { x: Math.min(W - 30, Math.max(30, x)), y: Y(v[i]) + dy, "text-anchor": "middle", class: "gros" }, nb(v[i]) + "°"); }
  const c = forme(s, "line", { y1: 20, y2: 188, class: "curseur", visibility: "hidden" });
  s.onpointermove = (ev) => { const b = s.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width) * W, q = p.reduce((a, r) => (Math.abs(X(r[0]) - x) < Math.abs(X(a[0]) - x) ? r : a)); c.setAttribute("x1", X(q[0])); c.setAttribute("x2", X(q[0])); c.setAttribute("visibility", "visible"); $("lecture").textContent = `À ${heure(q[0])} : ${nb(q[1])} °C`; };
  s.onpointerleave = () => { c.setAttribute("visibility", "hidden"); $("lecture").textContent = ""; };
}

// --- Fonctionnement ------------------------------------------------------------------------
function afficher() {
  if (!M) return; const A = ambiance(M), inst = location.hash === "#instruments";
  document.body.classList.toggle("p-inst", inst);
  if (inst) { document.body.classList.toggle("encre", A.nuit < 0.5); dessinerTerrasse(M, A); } else { dessinerMaison(M, A); cadrer(); }
}
function direEtat(t, grave) { document.querySelectorAll(".etat").forEach((e) => { e.textContent = t; e.classList.toggle("grave", !!grave); }); }
function fraicheur() {
  const age = (Date.now() - M.heure) / 6e4;
  if (age > 15) direEtat(`La station n’envoie plus rien depuis ${heure(M.heure)}${age > 1200 ? ", le " + new Date(M.heure).toLocaleDateString("fr-FR") : ""}. Vérifiez son alimentation et le Wi-Fi.`, true);
  else direEtat(`Mesuré à ${heure(M.heure)}`);
}
async function actualiser() {
  clearTimeout(minuteur); if (!cles) return; const k = cles;
  try {
    const n = await mesuresActuelles(k); let g = H;
    if (Date.now() - dernierHisto > 6e5) { dernierHisto = Date.now(); try { g = await dernieres24h(k); } catch (e) { dernierHisto = Date.now() - 48e4; } }
    if (k !== cles) return; M = n; H = g; afficher(); fraicheur(); if (location.hash !== "#instruments") cadrer();
  } catch (e) { if (k !== cles) return; direEtat(e.message, true); if (!M) $("phrase").textContent = "Pas de mesures pour l’instant."; cadrer(); }
  clearTimeout(minuteur); minuteur = setTimeout(actualiser, CONFIG.actualisation * 1000);
}
function montrerExemple(n) { essai = n; const x = exemple(n); M = x.m; H = x.h; direEtat(""); document.querySelectorAll(".s-essai").forEach((s) => (s.value = n)); afficher(); }
function demarrer() {
  $("nom").textContent = CONFIG.nom; document.querySelectorAll(".essai").forEach((e) => (e.hidden = !!cles)); $("b-oublier").hidden = !cles;
  if (cles) { dernierHisto = 0; M = H = null; actualiser(); } else montrerExemple(essai);
}
document.querySelectorAll(".s-essai").forEach((s) => { Object.keys(EXEMPLES).forEach((n) => s.append(new Option(n))); s.onchange = () => montrerExemple(s.value); });
const F = $("f-regl");
$("b-reglages").onclick = () => { $("err").textContent = ""; if (cles) for (const k of ["app", "api", "mac"]) F.elements[k].value = cles[k]; $("reglages").showModal(); };
$("b-fermer").onclick = () => $("reglages").close();
$("b-oublier").onclick = () => { oublierCles(); cles = null; F.reset(); clearTimeout(minuteur); $("reglages").close(); demarrer(); };
F.onsubmit = async (ev) => {
  ev.preventDefault();
  const n = { app: F.elements.app.value.trim(), api: F.elements.api.value.trim(), mac: F.elements.mac.value.trim().toUpperCase().replace(/[^0-9A-F]/g, "").replace(/(..)(?=.)/g, "$1:") };
  if (n.mac.length !== 17) { $("err").textContent = "L’adresse MAC compte 12 caractères, de 0 à 9 et de A à F. Appuyez sur SET sur la console pour l’afficher."; return; }
  $("b-relier").disabled = true; $("err").textContent = "Essai de connexion…";
  try { await mesuresActuelles(n); cles = n; const ok = garderCles(n); $("reglages").close(); demarrer(); if (!ok) direEtat("Les clés n’ont pas pu être gardées : elles seront à ressaisir.", true); }
  catch (e) { $("err").textContent = e.message; }
  $("b-relier").disabled = false;
};
document.addEventListener("visibilitychange", () => { if (!document.hidden && cles) actualiser(); });
$("instruments").onscroll = () => document.body.classList.toggle("defile", $("instruments").scrollTop > 24);
addEventListener("hashchange", () => { scrollTo(0, 0); $("instruments").scrollTop = 0; afficher(); });
let attente = 0; addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { peindreEtoiles($("etoiles")); afficher(); }, 120); });
peindreEtoiles($("etoiles")); demarrer(); document.fonts && document.fonts.ready.then(() => location.hash !== "#instruments" && cadrer());
