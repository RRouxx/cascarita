/* ============================================================
   Cascarita — actualización SEMANAL de jugadores de la Liga MX.
   La corre GitHub Actions cada domingo (.github/workflows/datos-semanales.yml);
   también se puede correr a mano:   node scripts/datos-semanales.mjs
   Port a Node de scripts/build-jugadores.ps1 (misma lógica de jugador).

   Por qué hay «próximo»: los retos diarios (¿Quién es?, Órbita, Mayor o menor,
   Trivia, Draft) eligen la respuesta del día por su posición en la lista. Si la
   lista cambiara a media mañana, la respuesta de HOY cambiaría. Así que nunca se
   toca lo vigente: lo nuevo se escribe en data/proximo/ + src/manager-pool-proximo.js
   con DESDE = mañana (hora de México), y el Worker lo sirve a partir de esa medianoche.

   Pasos:
     1. Promover: si el «próximo» ya entró en vigor (DESDE <= hoy), se copia a
        data/ y src/manager-pool.js, y se regenera Aprende › Equipos.
     2. Bajar plantillas (ESPN site roster; si viene vacío, core API) y las stats
        del ÚLTIMO TORNEO REGULAR TERMINADO (se elige solo por fecha de cierre).
     3. Revisar: si los datos vienen incompletos, NO se escribe nada nuevo
        (sale con código 2; lo vigente sigue funcionando igual).
     4. Escribir el «próximo» con DESDE = mañana.
   Opciones: --solo-promover · --sin-promover · --desde=AAAA-MM-DD
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { armarPool, mapaServidor, textoCliente, textoServidor, leerDatos } from "./build-manager.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = (...r) => path.join(RAIZ, ...r);
const LIGA = "mex.1";
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" };
const args = process.argv.slice(2);
const opt = k => args.find(a => a === `--${k}` || a.startsWith(`--${k}=`));
const valor = k => (opt(k) || "").split("=")[1];

// Umbrales de salud: si no se cumplen, no se publica nada nuevo.
const MIN_EQUIPOS = 16;            // ESPN da 18
const MIN_POR_EQUIPO = 15;
const MIN_JUGADORES = 400;         // hoy ~566
const MIN_COBERTURA_STATS = 0.5;   // jugadores con partidos conocidos (hoy ~70%)
const MAX_BAJAS = 0.4;             // ids vigentes que desaparecen (entre torneos ~20%)

export function hoyMX(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(d);
}
export function diaSiguiente(iso) {
  const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const ARCH_DATA = ["jugadores.json", "jugadores.js", "manager-pool.js"];
const STUB_PROXIMO = `// Generado por scripts/datos-semanales.mjs — NO editar a mano.
// Datos de la PRÓXIMA semana (el Worker los sirve desde DESDE, medianoche de México). null = no hay.
export const DESDE = null;
export const POOL = null;
`;

// ---------- 1. Promover ----------
async function promover() {
  const rutaProx = P("src", "manager-pool-proximo.js");
  if (!fs.existsSync(rutaProx)) { fs.writeFileSync(rutaProx, STUB_PROXIMO); return false; }
  const mod = await import("file://" + rutaProx.replace(/\\/g, "/") + "?t=" + Date.now());
  if (!mod.DESDE || !mod.POOL) return false;
  if (mod.DESDE > hoyMX()) { console.log(`Próximo aún no entra en vigor (DESDE ${mod.DESDE}); se reemplaza.`); return false; }
  for (const f of ARCH_DATA) fs.copyFileSync(P("data", "proximo", f), P("data", f));
  fs.writeFileSync(P("src", "manager-pool.js"), textoServidor(mod.POOL));
  for (const f of ARCH_DATA) fs.rmSync(P("data", "proximo", f), { force: true });
  fs.writeFileSync(rutaProx, STUB_PROXIMO);
  execFileSync(process.execPath, [P("scripts", "build-aprende.mjs")], { stdio: "inherit" });
  console.log(`Promovido a vigente el próximo de ${mod.DESDE}.`);
  return true;
}

// ---------- 2. Bajar de ESPN ----------
async function getJson(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url.replace(/^http:/, "https:"), { headers: UA, signal: AbortSignal.timeout(25000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i >= intentos) throw new Error(`${url}: ${e.message}`);
      await new Promise(res => setTimeout(res, 800 * i));
    }
  }
}
async function enParalelo(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

// Último torneo regular (Apertura/Clausura, con tabla) cuya fecha de cierre ya pasó.
export async function torneoTerminado(ahora = new Date()) {
  const yr = Number(hoyMX(ahora).slice(0, 4));
  const cand = [];
  for (const s of [yr, yr - 1]) {
    const lst = await getJson(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${LIGA}/seasons/${s}/types?limit=50`);
    for (const it of (lst && lst.items) || []) {
      const t = await getJson(String(it.$ref).replace(/^http:/, "https:"));
      // ESPN: name «Torneo Apertura» (sin año), id = número de tipo en la URL; el año sale del inicio.
      const m = /^Torneo (Apertura|Clausura)\b/.exec((t && t.name) || "");
      if (t && t.hasStandings && m && new Date(t.endDate) < ahora) {
        cand.push({ season: s, type: Number(t.id), nombre: `${m[1]} ${hoyMX(new Date(t.startDate)).slice(0, 4)}`, fin: t.endDate });
      }
    }
  }
  cand.sort((a, b) => new Date(b.fin) - new Date(a.fin));
  if (!cand.length) throw new Error("ESPN no reporta ningún torneo terminado");
  return cand[0];
}

const mapPos = a => ({ G: "POR", D: "DEF", M: "MED", F: "DEL" })[a] || "MED";
function edadDesdeDOB(dob) {
  if (!dob) return null;
  const f = new Date(dob); if (isNaN(f)) return null;
  const e = Math.floor((Date.now() - f) / (365.25 * 86400e3));
  return e > 12 && e < 55 ? e : null;
}

async function atletasDe(teamId) {
  try {
    const r = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${LIGA}/teams/${teamId}/roster`);
    if (r && r.athletes && r.athletes.length && r.athletes[0].id) return { lista: r.athletes, via: "roster" };
  } catch {}
  const yr = Number(hoyMX().slice(0, 4));
  for (const s of [yr, yr - 1, yr - 2]) {
    try {
      const lst = await getJson(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${LIGA}/seasons/${s}/teams/${teamId}/athletes?limit=100`);
      if (lst && lst.count > 0 && lst.items) {
        const out = (await enParalelo(lst.items, 6, it => getJson(it.$ref).catch(() => null))).filter(Boolean);
        if (out.length) return { lista: out, via: `core ${s}` };
      }
    } catch {}
  }
  return { lista: [], via: "nada" };
}

async function statsDe(id, t) {
  try {
    const s = await getJson(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${LIGA}/seasons/${t.season}/types/${t.type}/athletes/${id}/statistics`, 2);
    if (!s) return null;
    let partidos = null, goles = null;
    for (const cat of (s.splits && s.splits.categories) || []) for (const st of cat.stats || []) {
      if (st.name === "appearances") partidos = Math.round(st.value);
      else if (st.name === "totalGoals") goles = Math.round(st.value);
    }
    return { partidos, goles };
  } catch { return null; }
}

async function bajar() {
  const torneo = await torneoTerminado();
  console.log(`Stats del torneo: ${torneo.nombre} (ESPN ${torneo.season}/${torneo.type})`);
  const tr = await getJson(`https://site.api.espn.com/apis/site/v2/sports/soccer/${LIGA}/teams`);
  const equipos = tr.sports[0].leagues[0].teams.map(x => x.team);
  const jugadores = []; const vistos = new Set(); const porEquipo = {};
  for (const team of equipos) {
    const { lista, via } = await atletasDe(team.id);
    const nuevos = [];
    for (const a of lista) {
      if (!a.id || vistos.has(String(a.id))) continue;
      vistos.add(String(a.id));
      const edad = a.age ? Math.round(a.age) : edadDesdeDOB(a.dateOfBirth);
      const dorsal = a.jersey != null && a.jersey !== "" && !isNaN(parseInt(a.jersey, 10)) ? parseInt(a.jersey, 10) : null;
      nuevos.push({
        id: String(a.id), nombre: String(a.displayName || ""), equipo: String(team.displayName), abbr: String(team.abbreviation),
        pos: mapPos(a.position && a.position.abbreviation), nac: a.citizenship ? String(a.citizenship) : "",
        edad, dorsal, partidos: null, goles: null, titular: !!dorsal,
      });
    }
    const st = await enParalelo(nuevos, 8, j => statsDe(j.id, torneo));
    nuevos.forEach((j, i) => { if (st[i]) { j.partidos = st[i].partidos; j.goles = st[i].goles; } });
    const conEdad = nuevos.filter(j => j.edad != null);
    porEquipo[team.abbreviation] = conEdad.length;
    jugadores.push(...conEdad);
    console.log(`  ${team.displayName} (${team.abbreviation}): ${conEdad.length} jugadores · ${via}`);
  }
  return {
    liga: "Liga MX",
    fuente: "ESPN (site + core API)",
    actualizado: hoyMX(),
    torneo: torneo.nombre,
    temporadaStats: { season: torneo.season, type: torneo.type },
    totalEquipos: Object.values(porEquipo).filter(n => n > 0).length,
    totalJugadores: jugadores.length,
    jugadores,
    _porEquipo: porEquipo,
  };
}

// ---------- 3. Revisar ----------
export function revisar(nuevo, vigente) {
  const fallas = [];
  const j = nuevo.jugadores;
  const llenos = Object.entries(nuevo._porEquipo).filter(([, n]) => n > 0);
  if (llenos.length < MIN_EQUIPOS) fallas.push(`solo ${llenos.length} equipos con jugadores (mín ${MIN_EQUIPOS})`);
  const flacos = llenos.filter(([, n]) => n < MIN_POR_EQUIPO).map(([a, n]) => `${a} ${n}`);
  if (flacos.length) fallas.push(`equipos con menos de ${MIN_POR_EQUIPO} jugadores: ${flacos.join(", ")}`);
  if (j.length < MIN_JUGADORES) fallas.push(`solo ${j.length} jugadores (mín ${MIN_JUGADORES})`);
  const cob = j.filter(x => x.partidos != null).length / Math.max(1, j.length);
  if (cob < MIN_COBERTURA_STATS) fallas.push(`solo ${Math.round(cob * 100)}% con estadísticas (mín ${MIN_COBERTURA_STATS * 100}%)`);
  if (vigente && vigente.jugadores && vigente.jugadores.length) {
    const ids = new Set(j.map(x => x.id));
    const bajas = vigente.jugadores.filter(x => !ids.has(String(x.id))).length / vigente.jugadores.length;
    if (bajas > MAX_BAJAS) fallas.push(`${Math.round(bajas * 100)}% de los jugadores vigentes desaparecen (máx ${MAX_BAJAS * 100}%)`);
  }
  return fallas;
}

// ---------- 4. Escribir el próximo ----------
async function escribirProximo(nuevo, desde) {
  const { _porEquipo, ...data } = nuevo;
  data.desde = desde;
  fs.mkdirSync(P("data", "proximo"), { recursive: true });
  fs.writeFileSync(P("data", "proximo", "jugadores.json"), JSON.stringify(data, null, 1) + "\n");
  fs.writeFileSync(P("data", "proximo", "jugadores.js"), `window.CASCARITA_DATA = ${JSON.stringify(data)};\n`);
  const cliente = armarPool(data);
  fs.writeFileSync(P("data", "proximo", "manager-pool.js"), textoCliente(data, cliente));
  const anterior = (await import("file://" + P("src", "manager-pool.js").replace(/\\/g, "/") + "?t=" + Date.now())).POOL;
  const mapa = mapaServidor(cliente, anterior);
  fs.writeFileSync(P("src", "manager-pool-proximo.js"),
    `// Generado por scripts/datos-semanales.mjs — NO editar a mano.
// Datos de la PRÓXIMA semana: el Worker los usa desde DESDE (medianoche de México).
export const DESDE = ${JSON.stringify(desde)};
export const POOL = ${JSON.stringify(mapa)};
`);
  return cliente.length;
}

// ---------- main ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!opt("sin-promover")) await promover();
  if (opt("solo-promover")) process.exit(0);
  const nuevo = await bajar();
  let vigente = null; try { vigente = leerDatos(P("data", "jugadores.js")); } catch {}
  const fallas = revisar(nuevo, vigente);
  const ids = new Set((vigente && vigente.jugadores || []).map(x => String(x.id)));
  const altas = nuevo.jugadores.filter(x => !ids.has(x.id)).length;
  console.log(`\nResumen: ${nuevo.totalEquipos} equipos · ${nuevo.totalJugadores} jugadores · ${altas} altas vs vigente · torneo ${nuevo.torneo}`);
  if (fallas.length) {
    console.error("\nRECHAZADO — no se publica nada nuevo:\n  - " + fallas.join("\n  - "));
    process.exit(2);
  }
  const desde = valor("desde") || diaSiguiente(hoyMX());
  const n = await escribirProximo(nuevo, desde);
  console.log(`Próximo listo: entra en vigor ${desde} (00:00 hora de México). Mini-manager: ${n} jugadores.`);
}
