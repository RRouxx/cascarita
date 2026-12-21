// Arte de Atajadas (rediseño, Fase 5): el estadio, el portero, los balones y los efectos son los de Penales (penales/img/).
//   npm i --no-save sharp && node scripts/build-atajadas.mjs
//   rival.webp    6 columnas × 2 filas de 256: espera, pasos, arma la pierna, golpea y se recupera (con jersey rojo, para que no parezca de tu equipo)
//   reflejo.webp  8 cuadros de 200: el rayo de la atajada de reflejo
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, statSync, readdirSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP042_Atajadas/kit") + "/", OUT = RAIZ + "/atajadas/img/";
const lee = p => readFileSync(path.resolve(K + p + ".png"));   // rutas de más de 260 letras: sharp no las abre en Windows
const hoja = (w, h, piezas) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).composite(piezas);
mkdirSync(OUT, { recursive: true });
async function rojo(buf, lado) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (g > r * 1.25 && g > b * 1.08 && g > 40) { data[i] = Math.min(255, g * 1.62); data[i + 1] = r * .95; data[i + 2] = b * .62; }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).resize(lado, lado).png().toBuffer();
}
const F = 256, E = 200, piezas = [], fx = [];
for (let i = 0; i < 12; i++) piezas.push({ input: await rojo(lee("characters/shooter/frame_" + String(i).padStart(2, "0")), F), left: (i % 6) * F, top: Math.floor(i / 6) * F });
await hoja(F * 6, F * 2, piezas).webp({ quality: 82, alphaQuality: 90 }).toFile(OUT + "rival.webp");
for (let i = 0; i < 8; i++) fx.push({ input: await sharp(lee("feedback/reflex/frame_" + String(i * 2).padStart(2, "0"))).resize(E, E).png().toBuffer(), left: i * E, top: 0 });
await hoja(E * 8, E, fx).webp({ quality: 78, alphaQuality: 85 }).toFile(OUT + "reflejo.webp");
for (const f of readdirSync(OUT)) console.log(f, (statSync(OUT + f).size / 1024).toFixed(0) + " KB");
