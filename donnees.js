// Lecture des mesures sur ecowitt.net.
const API = "https://api.ecowitt.net/api/v3/device/";
const UNITES = { temp_unitid: 1, pressure_unitid: 3, wind_speed_unitid: 7, rainfall_unitid: 12, solar_irradiance_unitid: 16 };
const RANGEMENT = "chez-laurette-cles";

function lireCles() { try { return JSON.parse(localStorage.getItem(RANGEMENT)); } catch (e) { return null; } }
function garderCles(c) { try { localStorage.setItem(RANGEMENT, JSON.stringify(c)); return true; } catch (e) { return false; } }
function oublierCles() { try { localStorage.removeItem(RANGEMENT); } catch (e) { /* rien à effacer */ } }

async function demander(service, cles, options) {
  const q = new URLSearchParams({ application_key: cles.app, api_key: cles.api, mac: cles.mac, ...UNITES, ...options });
  let r;
  try { r = await fetch(API + service + "?" + q, { cache: "no-store", credentials: "omit" }); }
  catch (e) { throw new Error("Ecowitt ne répond pas. Vérifiez la connexion Internet."); }
  if (!r.ok) throw new Error("Ecowitt est indisponible (erreur " + r.status + "). Nouvel essai dans une minute.");
  const j = await r.json();
  if (j.code !== 0) throw new Error("Réponse d’Ecowitt : " + (j.msg || "erreur " + j.code));
  return j.data || {};
}

// Va chercher une valeur, par ex. val(d, "outdoor", "temperature"). Renvoie null si elle manque.
function val(d, ...chemin) {
  let o = d;
  for (const c of chemin) o = o && o[c];
  if (!o || o.value === undefined || o.value === "") return null;
  const n = Number(o.value);
  return Number.isFinite(n) ? n : null;
}

async function mesuresActuelles(cles) {
  const d = await demander("real_time", cles, { call_back: "all" });
  if (!d.outdoor && !d.indoor) throw new Error("La station est connue, mais n’a envoyé aucune mesure récente.");
  const pluie = d.rainfall || d.rainfall_piezo || {};
  const t = (d.outdoor && d.outdoor.temperature) || (d.indoor && d.indoor.temperature) || {};
  return {
    heure: Number(t.time) * 1000 || Date.now(),
    text: val(d, "outdoor", "temperature"), ressenti: val(d, "outdoor", "feels_like"),
    rosee: val(d, "outdoor", "dew_point"), hext: val(d, "outdoor", "humidity"),
    tint: val(d, "indoor", "temperature"), hint: val(d, "indoor", "humidity"),
    vent: val(d, "wind", "wind_speed"), rafale: val(d, "wind", "wind_gust"), dir: val(d, "wind", "wind_direction"),
    averse: val(pluie, "rain_rate"), pjour: val(pluie, "daily"), psem: val(pluie, "weekly"),
    pmois: val(pluie, "monthly"), pan: val(pluie, "yearly"),
    soleil: val(d, "solar_and_uvi", "solar"), uv: val(d, "solar_and_uvi", "uvi"),
    prel: val(d, "pressure", "relative"), pabs: val(d, "pressure", "absolute"),
    piles: val(d, "battery", "sensor_array"),
  };
}

function dateApi(ms) {
  const d = new Date(ms), z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
}

function serie(bloc) {
  return Object.entries((bloc && bloc.list) || {})
    .map(([t, v]) => [Number(t) * 1000, Number(v)])
    .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[1] > -90)
    .sort((a, b) => a[0] - b[0]);
}

async function dernieres24h(cles) {
  const fin = Date.now();
  const d = await demander("history", cles, {
    start_date: dateApi(fin - 864e5), end_date: dateApi(fin), cycle_type: "30min",
    call_back: "outdoor,pressure",
  });
  return { temp: serie(d.outdoor && d.outdoor.temperature), pression: serie(d.pressure && d.pressure.relative) };
}

// --- Exemples affichés tant qu'aucune station n'est reliée ---------------------------------
const EXEMPLES = {
  "Ce matin": { h: "2026-12-30T10:16", min: 9.4, max: 11.6, m: { text: 10.9, ressenti: 10.9, rosee: 9.7, hext: 92, tint: 21.3, hint: 55, vent: 1.1, rafale: 1.8, dir: 258, averse: 0, pjour: 0.5, psem: 1, pmois: 6.1, pan: 6.1, soleil: 15, uv: 0, prel: 1012.4, pabs: 1011.3, piles: 0 } },
  "Averse": { h: "2026-10-14T15:20", min: 9, max: 15, m: { text: 13.2, ressenti: 13.2, rosee: 12.1, hext: 93, tint: 20.4, hint: 58, vent: 22, rafale: 38, dir: 225, averse: 5.2, pjour: 14.6, psem: 31, pmois: 58, pan: 612, soleil: 38, uv: 0, prel: 1001.2, pabs: 1000.1, piles: 0 } },
  "Plein été": { h: "2026-07-18T16:00", min: 17, max: 31, m: { text: 29.4, ressenti: 30.1, rosee: 14.8, hext: 41, tint: 25.2, hint: 46, vent: 9, rafale: 17, dir: 60, averse: 0, pjour: 0, psem: 0, pmois: 12, pan: 380, soleil: 760, uv: 7, prel: 1021, pabs: 1019.9, piles: 0 } },
  "Grand vent": { h: "2026-03-08T11:30", min: 6, max: 12, m: { text: 10.1, ressenti: 6.6, rosee: 3, hext: 61, tint: 19.6, hint: 44, vent: 43, rafale: 71, dir: 290, averse: 0, pjour: 1.2, psem: 9, pmois: 22, pan: 170, soleil: 330, uv: 2, prel: 1004, pabs: 1002.9, piles: 0 } },
  "Nuit de gel": { h: "2026-01-22T22:40", min: -3.5, max: 5, m: { text: -2.1, ressenti: -4.6, rosee: -4, hext: 86, tint: 19.1, hint: 41, vent: 6, rafale: 9, dir: 40, averse: 0, pjour: 0, psem: 0, pmois: 34, pan: 34, soleil: 0, uv: 0, prel: 1031, pabs: 1029.9, piles: 0 } },
};
function exemple(nom) {
  const e = EXEMPLES[nom], fin = new Date(e.h).getTime(), temp = [], pression = [];
  for (let i = 48; i >= 0; i--) {
    const t = fin - i * 18e5, d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
    const c = (1 + Math.sin(((h - 9.5) / 12) * Math.PI)) / 2;
    const v = e.min + (e.max - e.min) * c, ecart = e.m.text - (e.min + (e.max - e.min) * (1 + Math.sin(((new Date(fin).getHours() + new Date(fin).getMinutes() / 60 - 9.5) / 12) * Math.PI)) / 2);
    temp.push([t, v + ecart * Math.exp(-i / 5) + Math.sin(i * 1.7) * 0.15]);
    pression.push([t, e.m.prel + i * (e.m.prel > 1015 ? -0.18 : 0.25)]);
  }
  temp[temp.length - 1][1] = e.m.text;
  return { m: { ...e.m, heure: fin }, h: { temp, pression } };
}
