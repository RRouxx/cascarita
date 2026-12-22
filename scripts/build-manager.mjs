/* ============================================================
   Cascarita — genera el POOL del Mini-manager semanal.
   Lee data/jugadores.js (window.CASCARITA_DATA) y produce:
     - data/manager-pool.js  (cliente: window.CASCARITA_MANAGER, con todo lo del picker)
     - src/manager-pool.js    (servidor/Worker: export const POOL = { id: {abbr,pos,precio} })
   El PRECIO se deriva de las stats de la última temporada como proxy de calidad,
   y es la MISMA fórmula en ambos lados (aquí es la fuente de verdad) para que el
   presupuesto que ve el usuario cuadre con lo que valida el servidor.
   Uso manual:  node scripts/build-manager.mjs
   La actualización semanal (scripts/datos-semanales.mjs) usa armarPool() y textos*().
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const PRESUPUESTO = 45;
export const TAM_EQUIPO = 5;
export const MAX_POR_EQUIPO = 2;

const num = v => (typeof v === "number" && isFinite(v)) ? v : 0;
const POS_VALIDAS = new Set(["POR", "DEF", "MED", "DEL"]);

// Peso del gol por posición: que un defensa/portero goleador valga más (es raro y decisivo).
const PESO_GOL = { DEL: 0.7, MED: 1.0, DEF: 1.7, POR: 2.5 };

export function precioDe(j) {
  const pos = j.pos;
  const goles = num(j.goles);
  const partidos = num(j.partidos);
  const titular = j.titular ? 1 : 0;
  let p = 3.5 + goles * (PESO_GOL[pos] || 1.0) + titular * 1.0 + Math.min(partidos, 17) * 0.12;
  p = Math.round(p * 2) / 2;              // a media unidad
  return Math.max(3.5, Math.min(15, p));  // techo/piso
}

// Lista del cliente (ordenada por precio) a partir de CASCARITA_DATA.
export function armarPool(data) {
  return (data.jugadores || []).filter(j => POS_VALIDAS.has(j.pos)).map(j => ({
    id: String(j.id),
    nombre: j.nombre,
    equipo: j.equipo,
    abbr: j.abbr,
    pos: j.pos,
    nac: j.nac || "",
    edad: j.edad || null,
    goles: num(j.goles),
    partidos: num(j.partidos),
    precio: precioDe(j)
  })).sort((a, b) => b.precio - a.precio || a.nombre.localeCompare(b.nombre));
}

// Mapa compacto del servidor. `anterior` (opcional) es el POOL vigente: quien ya no
// está en la lista nueva se conserva con fuera:1 — no se puede elegir, pero los equipos
// que ya lo tenían siguen sumando sus puntos (puntuarEquipo ignora ids sin meta).
export function mapaServidor(cliente, anterior = null) {
  const mapa = {};
  for (const j of cliente) mapa[j.id] = { abbr: j.abbr, pos: j.pos, precio: j.precio };
  if (anterior) for (const [id, m] of Object.entries(anterior)) {
    if (!mapa[id]) mapa[id] = { abbr: m.abbr, pos: m.pos, precio: m.precio, fuera: 1 };
  }
  return mapa;
}

export function textoCliente(data, cliente) {
  const torneo = data.torneo || "";
  return `/* Generado por scripts/build-manager.mjs — NO editar a mano.
   Pool del Mini-manager semanal. Precio = proxy de calidad (stats del último torneo terminado). */
window.CASCARITA_MANAGER = {
  fuente: ${JSON.stringify(data.fuente || "ESPN")},
  actualizado: ${JSON.stringify(data.actualizado || "")},
  torneo: ${JSON.stringify(torneo)},
  temporadaStats: ${JSON.stringify((torneo || "última temporada") + " (proxy de calidad para el precio)")},
  jugadores: ${JSON.stringify(cliente)}
};
`;
}

export function textoServidor(mapa) {
  return `// Generado por scripts/build-manager.mjs — NO editar a mano.
// Pool compacto para validar equipos en el Worker (id -> {abbr,pos,precio}; fuera:1 = ya no está, solo puntúa).
export const POOL = ${JSON.stringify(mapa)};
export const PRESUPUESTO = ${PRESUPUESTO};
export const TAM_EQUIPO = ${TAM_EQUIPO};
export const MAX_POR_EQUIPO = ${MAX_POR_EQUIPO};
`;
}

export function leerDatos(ruta) {
  const src = fs.readFileSync(ruta, "utf8");
  // data/jugadores.js es `window.CASCARITA_DATA = {...};` — lo evaluamos aislado.
  const sandbox = {};
  return new Function("window", src + "\nreturn window.CASCARITA_DATA;")(sandbox);
}

// ---- Uso manual (node scripts/build-manager.mjs) ----
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = leerDatos(path.join(RAIZ, "data", "jugadores.js"));
  const cliente = armarPool(data);
  let anterior = null;
  try { anterior = (await import("../src/manager-pool.js")).POOL; } catch {}
  fs.writeFileSync(path.join(RAIZ, "data", "manager-pool.js"), textoCliente(data, cliente));
  fs.writeFileSync(path.join(RAIZ, "src", "manager-pool.js"), textoServidor(mapaServidor(cliente, anterior)));

  // ---- Reporte de distribución (para calibrar presupuesto) ----
  const precios = cliente.map(j => j.precio).sort((a, b) => b - a);
  const top = cliente.slice(0, 10).map(j => `${j.precio}  ${j.nombre} (${j.abbr} ${j.pos}, ${j.goles}g)`);
  console.log(`Jugadores en el pool: ${cliente.length}`);
  console.log(`Precio máx ${precios[0]}  ·  mediana ${precios[Math.floor(precios.length/2)]}  ·  mín ${precios[precios.length-1]}`);
  console.log(`Top-5 más caros suman: ${precios.slice(0,5).reduce((a,b)=>a+b,0)}  (presupuesto = ${PRESUPUESTO})`);
  console.log("Top 10 por precio:\n  " + top.join("\n  "));
}
