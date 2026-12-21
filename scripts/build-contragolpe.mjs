// Arte de Contragolpe (rediseño, Fase 5). El balón blanco es el de Penales (penales/img/).
//   npm i --no-save sharp && node scripts/build-contragolpe.mjs
//   gradas.webp        la tribuna sin cielo (800 de ancho): el cielo lo pinta el juego según la condición del día
//   corredor.webp      8 columnas de 240 × 3 filas: carrera (8) · salto (5), giro a la derecha y a la izquierda · caída (4)
//   rival-<id>.webp    9 columnas de 224: trote (4), brazos abiertos (3) y barrida (2). Una por condición: cambia el color del uniforme
//   dorado.webp        8 cuadros de 96: el balón dorado girando
//   cono.webp · fx.webp (8 cuadros de 200 × 5 filas: recoge, choque, aterriza, polvo, esquiva)
import { createRequire } from "node:module"; import { readFileSync, mkdirSync, statSync, readdirSync } from "node:fs"; import path from "node:path";
const RAIZ = path.resolve(import.meta.dirname, ".."), sharp = createRequire(RAIZ + "/package.json")("sharp");
const K = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP044_Contragolpe/kit") + "/", OUT = RAIZ + "/contragolpe/img/";
const lee = p => readFileSync(path.resolve(K + p + ".png"));   // rutas de más de 260 letras: sharp no las abre en Windows
const hoja = (w, h, piezas) => sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).composite(piezas);
const dos = n => String(n).padStart(2, "0"), chico = (b, t) => sharp(b).resize(t, t, { fit: "contain", background: "#0000" }).png().toBuffer();
mkdirSync(OUT, { recursive: true });

await sharp(lee("environment/02_stands")).extract({ left: 0, top: 226, width: 1200, height: 342 }).resize(800).webp({ quality: 82, alphaQuality: 90 }).toFile(OUT + "gradas.webp");

// Corredor. El giro a la izquierda es el de la derecha volteado, con el «10» puesto otra vez al derecho.
const giro = lee("rear/direction/02"), parche = { left: 116, top: 108, width: 48, height: 46 };
const ovalo = Buffer.from(`<svg width="48" height="46"><ellipse cx="24" cy="23" rx="21" ry="19"/></svg>`);
const numero = await sharp(await sharp(await sharp(giro).extract(parche).png().toBuffer()).composite([{ input: ovalo, blend: "dest-in" }]).png().toBuffer()).rotate(14, { background: "#0000" }).png().toBuffer();
const mn = await sharp(numero).metadata(), cx = 256 - (parche.left + 24), cy = parche.top + 23;
const giroIzq = await sharp(await sharp(giro).flop().png().toBuffer()).composite([{ input: numero, left: Math.round(cx - mn.width / 2), top: Math.round(cy - mn.height / 2) }]).png().toBuffer();
const cor = [], pon = async (b, c, f) => cor.push({ input: await chico(b, 240), left: c * 240, top: f * 240 });
for (let i = 0; i < 8; i++) await pon(lee("rear/running/" + dos(i + 1)), i, 0);
for (let i = 0; i < 5; i++) await pon(lee("recovery/jump/" + dos(i + 1)), i, 1);
await pon(giro, 5, 1); await pon(giroIzq, 6, 1);
for (let i = 0; i < 4; i++) await pon(lee("recovery/collision/" + dos(i + 1)), i, 2);
await hoja(1920, 720, cor).webp({ quality: 84, alphaQuality: 90 }).toFile(OUT + "corredor.webp");

// Rival: se recorta igual en todos los cuadros (pies a .975 del alto) y se tiñe solo el rojo del uniforme, que empieza abajo de la barbilla
const POSES = [...[0, 1, 2, 3].map(n => ["shuffle", n, 234]), ...[1, 2, 3].map(n => ["block", n, 234]), ...[1, 2].map(n => ["tackle", n, 252])];
const COLORES = { clasico: null, nocturno: [74, 96, 232], aguacero: [20, 168, 196], muralla: [232, 66, 150], cosecha: [150, 74, 232], vendaval: [244, 116, 24] };
for (const [id, color] of Object.entries(COLORES)) {
  const piezas = [];
  for (const [i, [pose, n, barbilla]] of POSES.entries()) {
    const { data, info } = await sharp(lee(`defenders/${pose}/frame_${dos(n)}`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (color) for (let y = barbilla; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      const q = (y * info.width + x) * 4, r = data[q], g = data[q + 1], b = data[q + 2]; if (r < 40 || g > r * .34 || b > r * .34) continue;
      const luz = Math.min(1.08, r / 200); for (let c = 0; c < 3; c++) data[q + c] = Math.min(255, color[c] * luz);
    }
    const png = await sharp(data, { raw: info }).png().toBuffer();
    piezas.push({ input: await sharp(png).extract({ left: 74, top: 120, width: 236, height: 236 }).resize(224, 224).png().toBuffer(), left: i * 224, top: 0 });
  }
  await hoja(2016, 224, piezas).webp({ quality: 84, alphaQuality: 90 }).toFile(OUT + `rival-${id}.webp`);
}

const oro = []; for (let i = 0; i < 8; i++) oro.push({ input: await sharp(lee(`collectibles/golden_ball/spin/frame_${dos(i * 2)}`)).extract({ left: 34, top: 34, width: 188, height: 188 }).resize(96, 96).png().toBuffer(), left: i * 96, top: 0 });
await hoja(768, 96, oro).webp({ quality: 88, alphaQuality: 92 }).toFile(OUT + "dorado.webp");
await sharp(lee("obstacles/cone")).resize(224, 224).webp({ quality: 88 }).toFile(OUT + "cono.webp");
const fx = []; for (const [y, n] of ["collect", "collision", "landing", "dust", "dodge"].entries()) for (let c = 0; c < 8; c++) fx.push({ input: await chico(lee(`fx/${n}/frame_${dos(c * 2)}`), 200), left: c * 200, top: y * 200 });
await hoja(1600, 1000, fx).webp({ quality: 76, alphaQuality: 80 }).toFile(OUT + "fx.webp");
for (const f of readdirSync(OUT)) console.log(f, (statSync(OUT + f).size / 1024).toFixed(0) + " KB");
