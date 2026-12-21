// Arte de Carrera (rediseño, Fase 5).
//   npm i --no-save sharp && node scripts/build-carrera.mjs
//   lugar-<n>.webp      880×450: potrero, academia, vestidores, oficina, tunel, estadio (el fondo de cada escena)
//   <quien>-<pose>.webp personajes recortados: agent, coach, doctor, journalist, protagonist, rival, scout
//   insignia-<n>.webp   hitos (192×192) · objeto-<n>.webp íconos de evento (128×128)
//   sello-<n>.webp      positivo, negativo, hito: 16 cuadros de 100×100 en fila (se reproducen una vez)
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, readdirSync, statSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP046_Carrera/kit") + "/", OUT = RAIZ + "/carrera/img/";
const lee = p => readFileSync(path.resolve(K + p));   // rutas de más de 260 letras: sharp no las abre en Windows
mkdirSync(OUT, { recursive: true });

// ---- Lugares ----
const LUGARES = { potrero: "beginning", vestidores: "captain", estadio: "champion", oficina: "contract", tunel: "debut" };
for (const [n, f] of Object.entries(LUGARES)) await sharp(lee("milestones/layers/" + f + "_background.png")).webp({ quality: 80 }).toFile(OUT + "lugar-" + n + ".webp");
await sharp(lee("environment/academia.png")).resize(880, 450, { fit: "cover" }).webp({ quality: 80 }).toFile(OUT + "lugar-academia.webp");

// ---- Personajes (recortados, sin agrandar) ----
for (const quien of readdirSync(path.resolve(K + "characters"))) {
  if (!statSync(path.resolve(K + "characters/" + quien)).isDirectory()) continue;
  for (const f of readdirSync(path.resolve(K + "characters/" + quien)).filter(f => f.endsWith("_full.png")))
    await sharp(await sharp(lee("characters/" + quien + "/" + f)).trim().toBuffer()).webp({ quality: 86, alphaQuality: 90 }).toFile(OUT + quien + "-" + f.replace("_full.png", "") + ".webp");
}

// ---- Insignias e íconos ----
for (const f of readdirSync(path.resolve(K + "milestones/badges")).filter(f => f.endsWith(".png")))
  await sharp(lee("milestones/badges/" + f)).resize(192, 192).webp({ quality: 88 }).toFile(OUT + "insignia-" + f.replace(".png", ".webp"));
for (const f of readdirSync(path.resolve(K + "events/objects")).filter(f => f.endsWith(".png")))
  await sharp(lee("events/objects/" + f)).resize(128, 128).webp({ quality: 88 }).toFile(OUT + "objeto-" + f.replace(".png", ".webp"));

// ---- Sellos animados: el centro de cada cuadro (640×360), a la mitad ----
for (const [n, f] of Object.entries({ positivo: "positive", negativo: "negative", hito: "milestone" })) {
  const piezas = [];
  for (let i = 0; i < 16; i++) piezas.push({ input: await sharp(lee("motion/" + f + "/frame_" + String(i).padStart(2, "0") + ".png")).extract({ left: 220, top: 85, width: 200, height: 200 }).resize(100, 100).toBuffer(), left: i * 100, top: 0 });
  await sharp({ create: { width: 1600, height: 100, channels: 4, background: "#0000" } }).composite(piezas).webp({ quality: 88, alphaQuality: 90 }).toFile(OUT + "sello-" + n + ".webp");
}
let total = 0; for (const f of readdirSync(OUT)) total += statSync(OUT + f).size;
console.log(readdirSync(OUT).length, "archivos,", Math.round(total / 1024), "KB");
