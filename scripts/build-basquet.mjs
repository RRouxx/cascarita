// Arte del Básquet (Cascarita 2.0, fase 4). Sale del máster «Buzzer Beater» → basquet/img/*.webp
//   npm i --no-save sharp && node scripts/build-basquet.mjs
// Fondos: los 4 del paquete, recortados en vertical para dejar fuera la canasta pintada y el letrero en inglés
// (la canasta del juego se arma en el canvas: así el balón pasa de verdad por dentro del aro).
import sharp from "sharp";
import path from "node:path";
import { mkdirSync, statSync, readdirSync, readFileSync, renameSync } from "node:fs";
const RAIZ = path.resolve(import.meta.dirname, "..");
const BIB = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09");
const BB = path.join(BIB, "05_Baloncesto_Beisbol/Cascarita_VP057_Basketball_Baseball_Master_v09/Buzzer_Beater");
const MO = path.join(BB, "Cascarita_VP051_Basketball/master_original"), EB = path.join(BB, "Cascarita_VP052_El_Bote/normalizados");
const lee = (...p) => sharp(readFileSync(path.join(...p)));      // las rutas pasan de 260 letras: sharp solo no las abre en Windows
const OUT = path.join(RAIZ, "basquet/img"), o = n => path.join(OUT, n + ".webp");
mkdirSync(OUT, { recursive: true });
const FONDO = { quality: 74 }, PIEZA = { quality: 86, alphaQuality: 92 };

// Fondos: [archivo, borde izquierdo del recorte 661×941]
const CORTE = { duela: ["gym", 40], azotea: ["rooftop", 610], barrio: ["street", 560], final: ["neon", 0] };
for (const [k, [f, x]] of Object.entries(CORTE)) await lee(MO, "08_fondos_originales", f + ".png").extract({ left: x, top: 0, width: 661, height: 941 }).resize(720, 1024).webp(FONDO).toFile(o("cancha-" + k));

// «Noche de final» trae un letrero en inglés en la valla: se tapa con el nuestro
const letrero = Buffer.from(`<svg width="720" height="1024"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#6a1fd0"/><stop offset="1" stop-color="#4a17a8"/></linearGradient></defs>
  <path d="M86 573 L318 576 L268 670 L86 682 Z" fill="url(#g)"/><text transform="translate(98 642) rotate(-3) skewX(-10)" font-family="Arial Black, Arial" font-weight="900" font-size="31" fill="#ffd23a" stroke="#1a0a33" stroke-width="7" paint-order="stroke" textLength="190">CASCARITA</text></svg>`);
await sharp(readFileSync(o("cancha-final"))).composite([{ input: letrero }]).webp({ quality: 80 }).toFile(o("cancha-final") + ".tmp");
renameSync(o("cancha-final") + ".tmp", o("cancha-final"));

// El Bote: 5 cuadros del tiro con el MISMO recorte, para que no brinque al cambiar de cuadro
const TIRO = { left: 60, top: 20, width: 270, height: 480 };
for (const i of [1, 2, 4, 5, 6]) await lee(EB, "shot", `0${i}.png`).extract(TIRO).resize({ height: 340 }).webp(PIEZA).toFile(o("bote-" + i));

// Balones: el del paquete y sus variantes de color
const BALON = { clasico: {}, verde: { hue: 85 }, azul: { hue: 175 }, morado: { hue: 240 }, blanco: { saturation: 0, brightness: 1.5 }, cereza: { hue: 325, brightness: .85 }, dorado: { hue: 20, brightness: 1.25, saturation: 1.2 } };
for (const [k, m] of Object.entries(BALON)) await lee(EB, "ball.png").trim().resize(96, 96, { fit: "fill" }).modulate(m).webp(PIEZA).toFile(o("balon-" + k));

await lee(MO, "01_recursos_individuales/equipamiento/tablero_lateral.png").trim().flop().resize({ height: 260 }).webp(PIEZA).toFile(o("tablero"));

// Portada: la azotea + El Bote en grande (arma propia: la del paquete trae el título en inglés)
const bote = await lee(BIB, "12_Visual_Polish/04_VP106_Covers/buzzer_beater/personaje_fuente.png").trim().resize({ height: 600 }).toBuffer();
const plano = await lee(MO, "08_fondos_originales/rooftop.png").extract({ left: 470, top: 150, width: 1201, height: 667 }).resize(720, 400).modulate({ brightness: .92 }).toBuffer();
await sharp(plano).composite([{ input: await sharp(bote).extract({ left: 0, top: 0, width: (await sharp(bote).metadata()).width, height: 380 }).toBuffer(), left: 60, top: 20 }]).webp({ quality: 80 }).toFile(o("portada"));
let kb = 0; for (const f of readdirSync(OUT)) kb += statSync(path.join(OUT, f)).size / 1024;
console.log("ok: basquet/img · " + readdirSync(OUT).length + " archivos · " + kb.toFixed(0) + " KB");
