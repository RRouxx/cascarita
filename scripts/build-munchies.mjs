// Arte de Munchies Rush (rediseño, Fase 5). Sale del kit VP049 → munchies/img/*.webp
//   npm i --no-save sharp && node scripts/build-munchies.mjs
//   pared-<tema>.webp   la pared de atrás (la parte de arriba del fondo del kit), 1080 de ancho
//   estante-<tema>.webp el estante visto de frente · prod-<id>.webp los productos (128×128)
//   cli-<tipo>-<estado>.webp los clientes (espera, enojo, gusto) · obj-<n>.webp caja, dulcero, refri, vitrina
//   fx-<n>.webp         16 cuadros de 120×120 en fila: sale, coin, pickup, combo
// Los jerseys y el Buldak no vienen en el kit: se dibujan aquí con el mismo trazo (contorno #18232b de 7).
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, readdirSync, statSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP049_Munchies/kit") + "/", OUT = RAIZ + "/munchies/img/";
const lee = p => readFileSync(path.resolve(K + p));   // rutas de más de 260 letras: sharp no las abre en Windows
mkdirSync(OUT, { recursive: true });
const n2 = i => String(i).padStart(2, "0"), Q = { quality: 88, alphaQuality: 92 };

// ---- Tiendas: la pared y el estante de cada una ----
const TEMAS = ["candy", "kiosk", "market", "stadium", "premium", "superstore"];
for (const t of TEMAS) {
  const fondo = await sharp(lee("environments/" + t + ".svg"), { density: 260 }).resize(1200, 750).png().toBuffer();
  await sharp(fondo).extract({ left: 0, top: 40, width: 1200, height: 430 }).resize(1080).webp(Q).toFile(OUT + "pared-" + t + ".webp");
  await sharp(lee("environments/" + t + "_shelf.svg"), { density: 200 }).resize(330, 275).webp(Q).toFile(OUT + "estante-" + t + ".webp");
}

// ---- Productos: los del kit y los que faltan, con su trazo ----
const T = 'stroke="#18232b" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
const grad = c => `<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".23" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>`;
const PLAYERA = "M88 38 L58 50 L22 92 L54 124 L72 108 V224 H184 V108 L202 124 L234 92 L198 50 L168 38 Q128 66 88 38Z";
const svg = c => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">${c}</svg>`;
const PROPIOS = {
  "jersey-futbol": svg(`${grad("#22b35f")}<path d="${PLAYERA}" fill="url(#g)" ${T}/><path d="M58 50 L22 92 L36 106 L70 62Z" fill="#fffdf0" ${T}/><path d="M198 50 L234 92 L220 106 L186 62Z" fill="#fffdf0" ${T}/><path d="M88 38 Q128 66 168 38 L156 34 Q128 52 100 34Z" fill="#fffdf0" ${T}/><text x="128" y="182" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="72" fill="#fffdf0" stroke="#18232b" stroke-width="6" paint-order="stroke">10</text>`),
  "jersey-beisbol": svg(`<defs><pattern id="r" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#fffdf0"/><rect x="9" width="4" height="22" fill="#2b4a9b" opacity=".55"/></pattern></defs><path d="${PLAYERA}" fill="url(#r)" ${T}/><path d="M128 52 V224" stroke="#18232b" stroke-width="6"/><circle cx="140" cy="92" r="5" fill="#18232b"/><circle cx="140" cy="130" r="5" fill="#18232b"/><circle cx="140" cy="168" r="5" fill="#18232b"/><path d="M58 50 L22 92 L36 106 L70 62Z" fill="#d8303a" ${T}/><path d="M198 50 L234 92 L220 106 L186 62Z" fill="#d8303a" ${T}/><path d="M88 38 Q128 66 168 38" fill="none" stroke="#d8303a" stroke-width="12"/><path d="M88 38 Q128 66 168 38" fill="none" ${T}/>`),
  "jersey-nfl": svg(`${grad("#23356e")}<path d="${PLAYERA}" fill="url(#g)" ${T}/><path d="M60 62 L36 90 M70 74 L46 102" stroke="#fffdf0" stroke-width="9"/><path d="M196 62 L220 90 M186 74 L210 102" stroke="#fffdf0" stroke-width="9"/><path d="M98 40 Q128 74 158 40 L150 36 Q128 58 106 36Z" fill="#ff9a2e" ${T}/><text x="128" y="190" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="84" fill="#fffdf0" stroke="#18232b" stroke-width="6" paint-order="stroke">12</text>`),
  "buldak": svg(`${grad("#e0322f")}<path d="M60 86 H196 L180 224 H76Z" fill="url(#g)" ${T}/><path d="M66 132 H190 L184 182 H72Z" fill="#18232b"/><path d="M128 142 C112 158 116 170 128 176 C126 166 136 162 136 152 C146 160 146 172 136 178 C152 174 156 156 140 140 C142 150 136 154 128 142Z" fill="#ff9a2e" stroke="#ffd23a" stroke-width="3"/><ellipse cx="128" cy="86" rx="74" ry="18" fill="#fff0bc" ${T}/><path d="M86 82 q10 -12 20 0 t20 0 t20 0 t20 0" fill="none" stroke="#e8b84a" stroke-width="7" stroke-linecap="round"/><path d="M178 52 c18 0 26 14 18 32 c-8 -8 -18 -10 -26 -8 c-4 -10 0 -20 8 -24Z" fill="#e0322f" ${T}/><path d="M184 50 q4 -10 12 -12" fill="none" ${T}/>`)
};
for (const [id, s] of Object.entries(PROPIOS)) await sharp(Buffer.from(s), { density: 120 }).resize(128, 128).webp(Q).toFile(OUT + "prod-" + id + ".webp");
for (const id of ["choco", "cookies", "gummies", "soda", "lollipop", "candy"]) await sharp(lee("products/" + id + ".svg"), { density: 120 }).resize(128, 128).webp(Q).toFile(OUT + "prod-" + id + ".webp");

// ---- Clientes: la cara de espera, la de enojo y la de gusto de cada uno ----
const CLI = { casual: ["espera", "impaciencia", "satisfaccion"], gamer: ["espera", "impaciencia", "satisfaccion"], player: ["espera", "impaciencia", "satisfaccion"],
  coach: ["espera", "instruccion", "satisfaccion"], vip: ["espera", "llamada", "satisfaccion"], fan: ["pose_1", "pose_2", "pose_4"] };
// Cada cliente viene a distinta escala dentro de su cuadro: se recorta a la figura (la misma caja para sus 3 caras,
// así no brinca al cambiar de cara) y todos quedan de 256 de alto, con la cabeza arriba.
for (const [c, poses] of Object.entries(CLI)) {
  const bufs = poses.map(p => lee("customers/" + c + "/" + p + ".png")), cajas = [];
  for (const b of bufs) { const { info } = await sharp(b).trim({ threshold: 10 }).toBuffer({ resolveWithObject: true }); cajas.push({ x: -info.trimOffsetLeft, y: -info.trimOffsetTop, w: info.width, h: info.height }); }
  const x0 = Math.max(0, Math.min(...cajas.map(k => k.x)) - 3), y0 = Math.max(0, Math.min(...cajas.map(k => k.y)) - 3);
  const x1 = Math.min(384, Math.max(...cajas.map(k => k.x + k.w)) + 3), y1 = Math.min(384, Math.max(...cajas.map(k => k.y + k.h)) + 3);
  for (let i = 0; i < 3; i++)
    await sharp(bufs[i]).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize({ height: 256 }).webp(Q).toFile(OUT + "cli-" + c + "-" + ["espera", "enojo", "gusto"][i] + ".webp");
}

// ---- Objetos del mostrador ----
for (const [n, f] of Object.entries({ caja: "register", dulcero: "dispenser", refri: "cooler", vitrina: "display" }))
  await sharp(lee("objects/" + f + ".svg"), { density: 120 }).resize(128, 128).webp(Q).toFile(OUT + "obj-" + n + ".webp");

// ---- Efectos: 16 cuadros en fila ----
for (const f of ["sale", "coin", "pickup", "combo"]) {
  const piezas = [];
  for (let i = 0; i < 16; i++) piezas.push({ input: await sharp(lee("fx/" + f + "/frame_" + n2(i) + ".png")).resize(120, 120).toBuffer(), left: i * 120, top: 0 });
  await sharp({ create: { width: 1920, height: 120, channels: 4, background: "#0000" } }).composite(piezas).webp(Q).toFile(OUT + "fx-" + f + ".webp");
}
let total = 0; for (const f of readdirSync(OUT)) total += statSync(OUT + f).size;
console.log(readdirSync(OUT).length, "archivos,", Math.round(total / 1024), "KB");
