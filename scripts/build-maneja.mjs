// Arte de Maneja y escucha (rediseño, Fase 5) desde el kit VP0411 «Drive & Listen» del paquete Cascarita 2.0.
//   node scripts/build-maneja.mjs
// Sale a maneja/img/ (todo sobre el lienzo de referencia del kit, 1280×720, guardado a 1.5×):
//   camino-<paisaje>.webp   paisaje SIN las rayas del centro (las pone la animación, como pide el kit)
//   rayas.png               las rayas en movimiento: 16 cuadros en tira (road_flow)
//   luces.png               luces que pasan de noche: 16 cuadros en tira (passing_lights)
//   cabina-<estilo>.webp    marco + tablero + retrovisor + velocímetro, con el parabrisas transparente
//   volante-<estilo>.webp   el volante aparte, para moverlo
//   aguja.webp, brillo.webp la aguja del velocímetro y el brillo del tablero cuando suena la radio
import sharp from "sharp";
import path from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP0411_Conduccion/kit") + "/";
const OUT = RAIZ + "/maneja/img/";
mkdirSync(OUT, { recursive: true });
const X = 1.5, AN = 1280 * X, AL = 720 * X;
const svg = (f, quita) => { let t = readFileSync(K + f, "utf8"); if (quita) t = t.replace(quita, ""); return sharp(Buffer.from(t), { density: 72 * X }); };

// Paisajes: se quitan las 10 rayas amarillas del centro (polígonos #f9d17b)
for (const p of ["city", "coastal", "desert", "midnight", "mountain", "stadium"]) {
  await svg("roads/" + p + ".svg", /<polygon points="[^"]*" fill="#f9d17b"[^>]*\/>/g).resize(AN, AL).webp({ quality: 84 }).toFile(OUT + "camino-" + p + ".webp");
}

// Tiras de animación (640×360 por cuadro, como vienen)
async function tira(carpeta, sale) {
  const piezas = [];
  for (let i = 0; i < 16; i++) piezas.push({ input: K + "motion/" + carpeta + "/" + String(i).padStart(2, "0") + ".png", left: i * 640, top: 0 });
  await sharp({ create: { width: 640 * 16, height: 360, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(piezas).png({ compressionLevel: 9, palette: true }).toFile(OUT + sale);
}
await tira("road_flow", "rayas.png");
await tira("passing_lights", "luces.png");

// Cabinas: posiciones del atlas del kit (retrovisor [525,28,230,85], velocímetro [180,519,90,90], volante [85,535,370,370])
const pos = (x, y) => ({ left: Math.round(x * X), top: Math.round(y * X) });
for (const e of ["street", "classic", "sport", "premium", "touring", "neon"]) {
  const espejo = await svg("cockpit/" + e + "_mirror.svg").resize(Math.round(230 * X), Math.round(85 * X)).png().toBuffer();
  const reloj = await svg("cockpit/gauge.svg").resize(Math.round(90 * X), Math.round(90 * X)).png().toBuffer();
  const frente = await svg("cockpit/" + e + "_frame.svg").resize(AN, AL).png().toBuffer();
  const tablero = await svg("cockpit/" + e + "_dashboard.svg").resize(AN, AL).png().toBuffer();
  await sharp(frente).composite([{ input: tablero }, { input: espejo, ...pos(525, 28) }, { input: reloj, ...pos(180, 519) }]).webp({ quality: 86, alphaQuality: 90 }).toFile(OUT + "cabina-" + e + ".webp");
  await svg("cockpit/" + e + "_wheel.svg").resize(Math.round(370 * X), Math.round(370 * X)).webp({ quality: 88, alphaQuality: 90 }).toFile(OUT + "volante-" + e + ".webp");
}
await svg("cockpit/needle.svg").resize(Math.round(90 * X), Math.round(90 * X)).webp({ quality: 90 }).toFile(OUT + "aguja.webp");
await sharp(K + "motion/cabin_glow/08.png").resize(AN, AL).webp({ quality: 80, alphaQuality: 80 }).toFile(OUT + "brillo.webp");
console.log("listo: maneja/img");
