// Arte de Tiro al Ángulo (rediseño, Fase 5). Los balones son los de Penales (penales/img/).
//   npm i --no-save sharp && node scripts/build-tiroalangulo.mjs
//   fondo.webp    la portería de cerca (720×1040; el lienzo es 360×520). La portería va donde la espera el juego: ZONA + 26 de margen
//   dianas.webp   3 columnas de 256: normal, de precisión (día de dianas chicas) y dorada (racha ×2)
//   arbitro.webp  8 columnas de 192: tarjeta amarilla (4) y roja (4)
//   fx.webp       8 cuadros de 200 × 4 filas: acierto, al centro, pedazos, ¡al árbitro no!
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, statSync, readdirSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP043_Tiro_Angulo/kit") + "/", OUT = RAIZ + "/tiroalangulo/img/";
const lee = p => readFileSync(path.resolve(K + p + ".png"));   // rutas de más de 260 letras: sharp no las abre en Windows
const hoja = (w, h, piezas) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).composite(piezas);
mkdirSync(OUT, { recursive: true });

// Fondo: cielo, gradas acercadas y un poco fuera de foco, pasto, red y postes
const W = 720, H = 1040, HORIZONTE = 806;
const cielo = await sharp(lee("environment/01_sky")).resize(W, H, { fit: "fill" }).png().toBuffer();
const gradas = await sharp(await sharp(lee("environment/02_stands")).extract({ left: 250, top: 196, width: 700, height: 512 }).png().toBuffer()).resize(W).blur(1.6).png().toBuffer();
const altoG = (await sharp(gradas).metadata()).height;
let pasto = "", red = "";
for (let i = 0; i < 6; i++) pasto += `<rect y="${HORIZONTE + i * 42}" width="${W}" height="42" fill="${i % 2 ? "#0f6a3c" : "#147a47"}"/>`;
const F = { x1: 62, y1: 190, x2: 658, y2: 852 }, A = { x1: 104, y1: 224, x2: 616, y2: 812 };   // boca de la portería y fondo de la red
for (let i = 0; i <= 15; i++) { const p = i / 15, xa = A.x1 + (A.x2 - A.x1) * p, xf = F.x1 + (F.x2 - F.x1) * p; red += `M${xa} ${A.y1}V${A.y2}M${xa} ${A.y1}L${xf} ${F.y1}M${xa} ${A.y2}L${xf} ${F.y2}`; }
for (let i = 0; i <= 17; i++) { const p = i / 17, ya = A.y1 + (A.y2 - A.y1) * p, yf = F.y1 + (F.y2 - F.y1) * p; red += `M${A.x1} ${ya}H${A.x2}M${A.x1} ${ya}L${F.x1} ${yf}M${A.x2} ${ya}L${F.x2} ${yf}`; }
const poste = `M62 862V190H658V862`;
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04150b" stop-opacity=".55"/><stop offset=".3" stop-color="#04150b" stop-opacity=".12"/><stop offset=".8" stop-color="#04150b" stop-opacity=".3"/></linearGradient></defs>
  <rect width="${W}" height="${HORIZONTE}" fill="url(#s)"/>${pasto}
  <path d="M62 852H658L700 1040H20Z" fill="#04150b" opacity=".16"/>
  <path d="M0 856H${W}" stroke="#fffdf0" stroke-width="6" opacity=".8"/><path d="M0 960H${W}" stroke="#fffdf0" stroke-width="5" opacity=".28"/>
  <path d="${red}" fill="none" stroke="#e8f3ee" stroke-width="1.8" opacity=".3"/>
  <path d="${poste}" fill="none" stroke="#04150b" stroke-width="27" stroke-linejoin="round" stroke-linecap="round"/><path d="${poste}" fill="none" stroke="#c9d6d0" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/><path d="${poste}" fill="none" stroke="#fffdf0" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" transform="translate(-2 -2)"/></svg>`);
await sharp(cielo).composite([{ input: gradas, left: 0, top: HORIZONTE - altoG + 6 }, { input: svg }]).webp({ quality: 82 }).toFile(OUT + "fondo.webp");

await hoja(768, 256, ["classic", "precision", "golden"].map((n, i) => ({ input: lee(`targets/${n}/idle/06`), left: i * 256, top: 0 }))).webp({ quality: 88, alphaQuality: 92 }).toFile(OUT + "dianas.webp");
const ref = []; for (const [k, n] of ["yellow", "red"].entries()) for (let i = 0; i < 4; i++) ref.push({ input: await sharp(lee(`referee/${n}_0${i + 1}`)).resize(192, 192).png().toBuffer(), left: (k * 4 + i) * 192, top: 0 });
await hoja(1536, 192, ref).webp({ quality: 84, alphaQuality: 90 }).toFile(OUT + "arbitro.webp");
const fx = []; for (const [y, n] of ["target_hit", "bullseye", "target_break", "referee_hit"].entries()) for (let c = 0; c < 8; c++) fx.push({ input: await sharp(lee(`precision_fx/${n}/frame_${String(c * 2).padStart(2, "0")}`)).resize(200, 200).png().toBuffer(), left: c * 200, top: y * 200 });
await hoja(1600, 800, fx).webp({ quality: 76, alphaQuality: 80 }).toFile(OUT + "fx.webp");
for (const f of readdirSync(OUT)) console.log(f, (statSync(OUT + f).size / 1024).toFixed(0) + " KB");
