// Arte de Toques (rediseño, Fase 5).
//   npm i --no-save sharp && node scripts/build-toques.mjs
//   lugar-<n>.webp        fondos del campo según tu rango (potrero, barrio, academia, profesional, estadio)
//   jugador-<n>.webp      secuencias del personaje (kit motion V2, las de la ilustración original): cuadros de 384×384 en fila
//   balon-<n>.webp        16 cuadros de 112×112 en fila (el balón girando): classic, street, arcade, perfect, golden, legendary
//   fx-<n>.webp           16 cuadros de 160×160 en fila: contact, combo, counter, drop, mastery, perfect, record, upgrade
//   equipo-<n>.webp       íconos de la tienda y de los logros (128×128)
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, readdirSync, statSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP048_Toques/kit") + "/", OUT = RAIZ + "/toques/img/";
const lee = p => readFileSync(path.resolve(K + p));   // rutas de más de 260 letras: sharp no las abre en Windows
mkdirSync(OUT, { recursive: true });
const n2 = i => String(i).padStart(2, "0");
async function tira(archivos, lado, destino, q = 86) {
  const piezas = [];
  for (let i = 0; i < archivos.length; i++) piezas.push({ input: await sharp(lee(archivos[i])).resize(lado, lado).toBuffer(), left: i * lado, top: 0 });
  await sharp({ create: { width: lado * archivos.length, height: lado, channels: 4, background: "#0000" } }).composite(piezas).webp({ quality: q, alphaQuality: 90 }).toFile(OUT + destino);
}

// ---- Lugares ----
for (const [n, f] of Object.entries({ potrero: "street", barrio: "court", academia: "academy", profesional: "professional", estadio: "elite" }))
  await sharp(lee("environments/" + f + ".png")).webp({ quality: 82 }).toFile(OUT + "lugar-" + n + ".webp");

// ---- Personaje: solo las secuencias con la ilustración original (las 3 nuevas dibujan otro cuerpo) ----
const MOV = { quieto: "idle", pie: "foot_touch", control: "ball_control", festejo: "celebration", mejora: "skill_upgrade" };
const atlas = JSON.parse(lee("motion/atlas.json")).sequences;
for (const [n, s] of Object.entries(MOV)) await tira(atlas[s].frames.map(f => "motion/" + f), 384, "jugador-" + n + ".webp");

// ---- Balones ----
for (const b of ["classic", "street", "arcade", "perfect", "golden", "legendary"])
  await tira(Array.from({ length: 16 }, (_, i) => "balls/" + b + "/frame_" + n2(i) + ".png"), 112, "balon-" + b + ".webp");

// ---- Efectos ----
for (const f of ["contact", "combo", "counter", "drop", "mastery", "perfect", "record", "upgrade"])
  await tira(Array.from({ length: 16 }, (_, i) => "fx/" + f + "/frame_" + n2(i) + ".png"), 160, "fx-" + f + ".webp");

// ---- Íconos ----
for (const f of readdirSync(path.resolve(K + "equipment")).filter(f => f.endsWith(".png")))
  await sharp(lee("equipment/" + f)).resize(128, 128).webp({ quality: 88 }).toFile(OUT + "equipo-" + f.replace(".png", ".webp").replace(/_/g, "-"));
for (const f of readdirSync(path.resolve(K + "equipment/shared_collectibles")).filter(f => f.endsWith(".png")))
  await sharp(lee("equipment/shared_collectibles/" + f)).resize(128, 128).webp({ quality: 88 }).toFile(OUT + "equipo-" + f.replace(".png", ".webp"));

let total = 0; for (const f of readdirSync(OUT)) total += statSync(OUT + f).size;
console.log(readdirSync(OUT).length, "archivos,", Math.round(total / 1024), "KB");
