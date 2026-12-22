// Arte de Ping Pong (rediseño, Fase 5) desde el kit VP0410 del paquete Cascarita 2.0.
//   node scripts/build-pingpong.mjs
// Sale a pingpong/img/:
//   grada-<arena>.webp  la parte de arriba de cada arena (gradas y luces), lista para el modo Estadio
//   fx.png              efectos en tira: golpe, punto y remate (8 cuadros cada uno, 160 px)
// La mesa, las paletas y la bola se dibujan en el lienzo con los colores del kit (son vectores simples).
import sharp from "sharp";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP0410_PingPong/kit") + "/";
const OUT = RAIZ + "/pingpong/img/";
mkdirSync(OUT, { recursive: true });

// Gradas: de la arena (1200×750) se toma el centro (820 de ancho) y la parte de arriba (430 de alto),
// a 1080 px de ancho = el lienzo de 360 a 3×. Queda de 566 px (189 del lienzo), justo hasta el horizonte.
const ARENAS = { comunidad: "community", pro: "professional", campeones: "champions" };
const ESC = 1080 / 820;
for (const [nom, arch] of Object.entries(ARENAS)) {
  const grande = await sharp(K + "arenas/" + arch + ".svg", { density: 72 * ESC }).png().toBuffer();
  await sharp(grande).extract({ left: Math.round(190 * ESC), top: 0, width: 1080, height: Math.round(430 * ESC) }).webp({ quality: 88 }).toFile(OUT + "grada-" + nom + ".webp");
}

// Efectos: 8 de los 16 cuadros (uno sí, uno no), a 160 px, en una tira por fila.
const FX = ["impact", "point", "smash"], LADO = 160, N = 8;
const piezas = [];
for (let f = 0; f < FX.length; f++) for (let i = 0; i < N; i++) {
  const cuadro = await sharp(K + "fx/" + FX[f] + "/frame_" + String(i * 2).padStart(2, "0") + ".png").resize(LADO, LADO).png().toBuffer();
  piezas.push({ input: cuadro, left: i * LADO, top: f * LADO });
}
await sharp({ create: { width: LADO * N, height: LADO * FX.length, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(piezas).png({ compressionLevel: 9 }).toFile(OUT + "fx.png");
console.log("listo:", Object.keys(ARENAS).map(a => "grada-" + a + ".webp").join(", "), "+ fx.png");
