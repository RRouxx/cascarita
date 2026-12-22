// Datos semanales de jugadores (scripts/datos-semanales.mjs, cada domingo por GitHub Actions).
// Lo nuevo se publica como «próximo» con DESDE = un día después; a partir de esa medianoche
// (hora de México) el Worker sirve data/proximo/* en lugar de data/* y usa su POOL del
// Mini-manager. Así la respuesta de los retos diarios nunca cambia a mitad del día.
import { DESDE, POOL as POOL_PROXIMO } from "./manager-pool-proximo.js";
import { POOL as POOL_VIGENTE } from "./manager-pool.js";

const SEMANALES = new Set(["/data/jugadores.js", "/data/jugadores.json", "/data/manager-pool.js"]);

export function proximoVigente(dia, desde = DESDE) {
  return !!desde && typeof dia === "string" && dia >= desde;
}
// Ruta real del asset para hoy (null = servir la normal).
export function rutaDatos(pathname, dia, desde = DESDE) {
  return SEMANALES.has(pathname) && proximoVigente(dia, desde) ? "/data/proximo/" + pathname.slice("/data/".length) : null;
}
export function poolDel(dia) {
  return proximoVigente(dia) && POOL_PROXIMO ? POOL_PROXIMO : POOL_VIGENTE;
}
export const esSemanal = pathname => SEMANALES.has(pathname);
