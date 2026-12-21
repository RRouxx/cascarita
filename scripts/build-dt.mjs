// Arte del DT (rediseño, Fase 5).
//   npm i --no-save sharp && node scripts/build-dt.mjs
//   jugador.webp      14 cuadros de 128 (7 × 2): quieto, corre ×3, tira ×2, festeja · portero quieto, se mueve, se lanza ×2, atrapa
//   jugador-mapa.png  mismo tamaño: qué se pinta en cada punto (1 playera, 2 medias, 3 piel, 4 pelo). El juego tiñe con los colores del club
//   carta-<r>.webp    carta completa (300×425) · fondo-<r>.webp  carta chica (200×283), una por rareza
//   sobre-<t>.webp · sello-<t>.webp   sobre sin tapa y su tapa (300×425)
//   cancha-<n>.webp   barrio, clasica, noche y estadio (780×1180): cambia con la división · partido-<n>.webp la misma acostada
//   moneda.webp
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, statSync, readdirSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const J = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos") + "/", K = J + "VP045_DT/kit/", OUT = RAIZ + "/dt/img/";
const lee = p => readFileSync(path.resolve(p)), png = p => lee(K + p + ".png"), svg = p => lee(K + p + ".svg").toString("utf8");   // rutas de más de 260 letras: sharp no las abre en Windows
const hoja = (w, h, piezas) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).composite(piezas);
mkdirSync(OUT, { recursive: true });

// ---- Jugadores y mapa de teñido ----
const C = 128, D = "mini_players/defender/", G = "mini_players/keeper/";
const CUADROS = [["cards/portraits/defender", 0], [D + "run/frame_00", 0], [D + "run/frame_02", 0], [D + "run/frame_05", 0], [D + "shoot/frame_01", 0], [D + "shoot/frame_02", 0], [D + "celebrate/frame_02", 0],
  ["cards/portraits/keeper", 1], [G + "move/frame_01", 1], [G + "parry/frame_01", 1], [G + "parry/frame_02", 1], [G + "catch/frame_02", 1]];
const color = [], mapa = Buffer.alloc(C * 7 * C * 2);
for (const [n, [f, portero]] of CUADROS.entries()) {
  const b = png(f), d = await sharp(b).ensureAlpha().raw().toBuffer(), ox = (n % 7) * C, oy = Math.floor(n / 7) * C; color.push({ input: b, left: ox, top: oy });
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const q = (y * C + x) * 4, r = d[q], g = d[q + 1], a = d[q + 2]; if (d[q + 3] < 40) continue;
    let t = 0;
    if (portero ? r > 110 && g > r * .62 && a < r * .34 : g > 34 && g > r * 1.25 && g > a * 1.12) t = y > C * .74 ? 2 : 1;
    else if (r > 120 && g > r * .5 && g < r * .92 && a > r * .28 && a < g * .9) t = 3;
    else if (y < C * .56 && r > 26 && r > g * 1.35 && a < r * .62) t = 4;
    mapa[(oy + y) * C * 7 + ox + x] = t * 50;
  }
}
await hoja(C * 7, C * 2, color).webp({ quality: 88, alphaQuality: 92 }).toFile(OUT + "jugador.webp");
await sharp(mapa, { raw: { width: C * 7, height: C * 2, channels: 1 } }).png({ compressionLevel: 9 }).toFile(OUT + "jugador-mapa.png");

// ---- Cartas y sobres: el vector del paquete con nuestras rarezas, en español ----
const RAREZA = { bronce: "#e0935a", plata: "#b9cbd6", oro: "#ffca51", elite: "#b58bff", totw: "#4fb8ff", leyenda: "#ff7d5c", carrera: "#35e68b" };
for (const [r, c] of Object.entries(RAREZA)) {
  const pinta = s => Buffer.from(s.replace(/#ffca51/gi, c));
  await sharp(pinta(svg("cards/legendary/card_blank"))).resize(300).webp({ quality: 84, alphaQuality: 90 }).toFile(OUT + `carta-${r}.webp`);
  await sharp(pinta(svg("cards/legendary/background"))).resize(200).webp({ quality: 80, alphaQuality: 90 }).toFile(OUT + `fondo-${r}.webp`);
}
const SOBRE = { bronce: ["#e0935a", "BRONCE"], oro: ["#ffca51", "ORO"], elite: ["#b58bff", "ÉLITE"], especial: ["#4fb8ff", "ESPECIAL"] };
for (const [t, [c, nombre]] of Object.entries(SOBRE)) {
  const cuerpo = svg("packs/legendary/body").replace(/#ffca51/gi, c).replace("FOOTBALL CLUB", "CLUB DE CARTAS").replace('letter-spacing="5"', 'letter-spacing="3"').replace("LEGENDARY", nombre).replace("PLAYER PACK", "SOBRE DE JUGADOR").replace('letter-spacing="4"', 'letter-spacing="2"').replace(/font-family="sans-serif"/g, 'font-family="Nunito, Arial, sans-serif"').replace('font-size="31"', 'font-size="40"');
  await sharp(Buffer.from(cuerpo)).resize(300).webp({ quality: 86, alphaQuality: 90 }).toFile(OUT + `sobre-${t}.webp`);
  await sharp(Buffer.from(svg("packs/legendary/seal").replace(/#ffca51/gi, c))).resize(300).webp({ quality: 84, alphaQuality: 90 }).toFile(OUT + `sello-${t}.webp`);
}

// ---- Canchas y moneda ----
for (const [n, k] of Object.entries({ barrio: "street", clasica: "classic", noche: "night", estadio: "elite" }))
{
  const c = await sharp(png(`pitch/${k}/complete`)).extract({ left: 110, top: 110, width: 780, height: 1180 }).png().toBuffer();
  await sharp(c).webp({ quality: 82 }).toFile(OUT + `cancha-${n}.webp`); await sharp(c).rotate(90).webp({ quality: 80 }).toFile(OUT + `partido-${n}.webp`);
}
await sharp(lee(J + "VP044_Contragolpe/kit/collectibles/coin/icon.png")).trim().resize(96, 96, { fit: "contain", background: "#0000" }).webp({ quality: 90 }).toFile(OUT + "moneda.webp");
for (const f of readdirSync(OUT)) console.log(f, (statSync(OUT + f).size / 1024).toFixed(0) + " KB");
