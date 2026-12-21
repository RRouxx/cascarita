// Arte de Penales (rediseño, Fase 5). Sale del kit del paquete → penales/img/*.webp
//   npm i --no-save sharp && node scripts/build-penales.mjs
//   fondo.webp    estadio, césped y sombra de la portería (720×960; el lienzo del juego es 360×480)
//   red.webp      la red, aparte para sacudirla en el gol · postes.webp van encima del portero
//   portero.webp  hoja de 8 columnas × 4 filas: listo, prepara / alto, lado / atrapa, desvía / bajo, se levanta
//   tirador.webp · balon.webp · balon-oro.webp (muerte súbita) · fx.webp (8 cuadros × gol, golazo, atajada, falla)
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, statSync, readdirSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP041_Penales/kit_visual") + "/", OUT = RAIZ + "/penales/img/";
const lee = p => readFileSync(path.resolve(K + p + ".png"));   // rutas de más de 260 letras: sharp no las abre en Windows
mkdirSync(OUT, { recursive: true });
const capa = async n => sharp(lee("environment/" + n)).resize(720, 960).png().toBuffer();
await sharp(await capa("01_sky")).composite(await Promise.all(["02_stands", "03_pitch", "04_goal_shadow"].map(async n => ({ input: await capa(n) })))).webp({ quality: 82 }).toFile(OUT + "fondo.webp");
await sharp(await capa("05_net")).webp({ quality: 80, alphaQuality: 80 }).toFile(OUT + "red.webp");
await sharp(await capa("06_posts")).webp({ quality: 86 }).toFile(OUT + "postes.webp");
// Los dibujos traen restos de color magenta del recorte: se oscurecen para que se pierdan en el contorno.
async function limpia(buf, lado) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) if (data[i] > 70 && data[i + 2] > 70 && data[i + 1] < Math.min(data[i], data[i + 2]) * 0.62) { data[i] = 24; data[i + 1] = 18; data[i + 2] = 14; }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).resize(lado, lado).png().toBuffer();
}
const F = 224, B = "characters/goalkeeper_basics/", V = "characters/goalkeeper_diving_v2/", R = "characters/goalkeeper_reactions/";
const filas = [[B + "ready", B + "prepare"], [V + "high", V + "side"], [R + "catch", R + "parry"], [V + "low", R + "recovery"]];
const piezas = [];
for (const [y, par] of filas.entries()) for (const [m, base] of par.entries()) for (let c = 0; c < 4; c++) piezas.push({ input: await limpia(lee(`${base}_0${c + 1}`), F), left: (m * 4 + c) * F, top: y * F });
await sharp({ create: { width: F * 8, height: F * 4, channels: 4, background: "#0000" } }).composite(piezas).webp({ quality: 80, alphaQuality: 90 }).toFile(OUT + "portero.webp");
await sharp(await limpia(lee("characters/player_rear"), 320)).webp({ quality: 84 }).toFile(OUT + "tirador.webp");
for (const [k, n] of [["balon", "classic"], ["balon-oro", "golden"]]) await sharp(lee(`balls/${n}/ball_512`)).resize(96, 96).webp({ quality: 86 }).toFile(OUT + k + ".webp");
const E = 200, fx = [];
for (const [y, n] of ["goal", "perfect", "save", "miss"].entries()) for (let c = 0; c < 8; c++) fx.push({ input: await sharp(lee(`effects/${n}/${String(c * 2).padStart(2, "0")}`)).resize(E, E).png().toBuffer(), left: c * E, top: y * E });
await sharp({ create: { width: E * 8, height: E * 4, channels: 4, background: "#0000" } }).composite(fx).webp({ quality: 76, alphaQuality: 80 }).toFile(OUT + "fx.webp");
let kb = 0; for (const f of readdirSync(OUT)) { const s = statSync(OUT + f).size / 1024; kb += s; console.log(f, s.toFixed(0) + " KB"); }
console.log("total", kb.toFixed(0) + " KB");
