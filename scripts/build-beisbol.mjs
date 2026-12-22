// Arte del Béisbol (Cascarita 2.0, fase 4). Sale del máster «Home Run Rush» → beisbol/img/*.webp
//   npm i --no-save sharp && node scripts/build-beisbol.mjs
// Los estadios del paquete son láminas apaisadas y chicas, con letrero en inglés: de ahí salen SOLO las gradas y el
// cielo (con nuestro letrero encima); el campo se pinta aquí con la misma proyección que usa el motor, así la barda
// dibujada es la barda que cuenta.
import sharp from "sharp";
import path from "node:path";
import { mkdirSync, statSync, readdirSync, readFileSync } from "node:fs";
import "../beisbol/motor.js";
const B = globalThis.Beisbol;
const RAIZ = path.resolve(import.meta.dirname, "..");
const BIB = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09");
const HR = path.join(BIB, "05_Baloncesto_Beisbol/Cascarita_VP057_Basketball_Baseball_Master_v09/Home_Run_Rush");
const lee = (...p) => sharp(readFileSync(path.join(...p)));      // las rutas pasan de 260 letras: sharp solo no las abre en Windows
const OUT = path.join(RAIZ, "beisbol/img"), o = n => path.join(OUT, n + ".webp");
mkdirSync(OUT, { recursive: true });
const PIEZA = { quality: 86, alphaQuality: 92 };

/* ---------- Estadios ---------- */
const LAMINA = readFileSync(path.join(HR, "Cascarita_VP056_Baseball_Equipment/original/referencias/a_highly_detailed_colorful_comic_cartoon_infogra.png"));
// corte: [x, y, ancho, alto] en la lámina · letrero: esquinas de la pantalla en la lámina · colores del campo
const ESTADIOS = {
  clasico: { corte: [113, 124, 339, 127], letrero: [[252, 171], [352, 164], [354, 222], [254, 221]], pasto: ["#5fae3a", "#549f33"], tierra: "#c9793f", luz: "" },
  noche: { corte: [650, 124, 339, 127], letrero: [[784, 169], [891, 167], [889, 223], [785, 222]], pasto: ["#3f8f3f", "#378238"], tierra: "#a5613c", luz: "rgba(20,14,70,.20)" },
  costa: { corte: [240, 318, 300, 108], letrero: [[363, 356], [446, 350], [445, 402], [364, 400]], pasto: ["#6bb03d", "#5fa236"], tierra: "#d58a47", luz: "rgba(255,140,60,.10)" },
  barrio: { corte: [717, 318, 290, 109], letrero: [[834, 367], [919, 360], [920, 410], [834, 409]], pasto: ["#4a9440", "#418639"], tierra: "#b06a45", luz: "rgba(40,16,80,.16)" }
};
const P = (lat, prof, alto) => { const p = B.proy(lat, prof, alto); return [p.x * 2, p.y * 2]; };
const poli = l => l.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
const polar = (d, a, alto) => P(Math.sin(a * Math.PI / 180) * d, Math.cos(a * Math.PI / 180) * d, alto);
function arco(f, a0, a1) { const l = []; for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40; l.push(polar(f(a), a)); } return l; }
const TECHO = 78;                                                   // hasta aquí tapa la pizarra (pixeles lógicos)

function campo(e) {
  let s = `<rect x="0" y="424" width="720" height="600" fill="${e.pasto[1]}"/>`;
  for (let k = 0; k < 9; k++) if (k % 2 === 0) s += `<polygon points="${poli([...arco(() => 14 + k * 12, -88, 88), ...arco(() => 2 + k * 12, 88, -88)])}" fill="${e.pasto[0]}"/>`;   // podado en franjas
  s += `<polygon points="${poli([...arco(a => B.barda(a), -89, 89), ...arco(a => B.barda(a) - 9, 89, -89)])}" fill="${e.tierra}"/>`;                                 // pista de tierra junto a la barda
  // cuadro: tierra en abanico, pasto adentro
  const base = 27.4, D = [[0, 0], [base * .707, base * .707], [0, base * 1.414], [-base * .707, base * .707]];
  const abanico = []; for (let i = 0; i <= 40; i++) { const a = (-90 + 180 * i / 40) * Math.PI / 180; abanico.push(P(Math.sin(a) * 27, 18 + Math.cos(a) * 27)); }
  s += `<polygon points="${poli([P(0, .5), P(-22, 22.5), ...abanico.slice(3, 38), P(22, 22.5)])}" fill="${e.tierra}"/>`;
  s += `<polygon points="${poli([P(0, 2.6), P(17, 19.4), P(0, 36), P(-17, 19.4)])}" fill="${e.pasto[0]}"/>`;
  // plato y su círculo
  const circ = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; circ.push(P(Math.cos(a) * 5.4, -.3 + Math.sin(a) * 3.3)); }
  s += `<polygon points="${poli(circ)}" fill="${e.tierra}"/>`;
  const mont = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; mont.push(P(3 + Math.cos(a) * 5.4, 18.4 + Math.sin(a) * 3.4)); }
  s += `<polygon points="${poli(mont)}" fill="${e.tierra}" stroke="rgba(60,20,10,.35)" stroke-width="3"/>`;
  for (const l of [-1, 1]) s += `<polygon points="${poli([P(l * 1.2, 1.2), P(l * 1.5, 1.2), P(l * 70.9, 70.5), P(l * 70.3, 70.9)])}" fill="#fff"/>`;     // líneas de foul
  for (const b of D.slice(1)) { const [x, y] = P(...b); s += `<ellipse cx="${x}" cy="${y}" rx="${9 - b[1] * .08}" ry="${4.4 - b[1] * .04}" fill="#fff" stroke="#3a1b10" stroke-width="2"/>`; }
  s += `<polygon points="${poli([P(-.72, .1), P(.72, .1), P(.72, -.45), P(0, -1.05), P(-.72, -.45)])}" fill="#fff" stroke="#3a1b10" stroke-width="4"/>`;
  for (const l of [-1, 1]) s += `<polygon points="${poli([P(l * 1.3, 1.1), P(l * 3.6, 1.1), P(l * 3.9, -1.5), P(l * 1.35, -1.5)])}" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="5"/>`;
  // barda azul con filo amarillo, y los postes
  s += `<polygon points="${poli([...arco(a => B.barda(a), -89, 89), ...Array.from({ length: 41 }, (_, i) => { const a = 89 - 178 * i / 40; return polar(B.barda(a), a, 5.2); })])}" fill="#1d3f8f"/>`;
  s += `<polyline points="${poli(Array.from({ length: 41 }, (_, i) => { const a = -89 + 178 * i / 40; return polar(B.barda(a), a, 5.2); }))}" fill="none" stroke="#ffd23a" stroke-width="4"/>`;
  for (const a of [-45, 45]) s += `<polyline points="${poli([polar(100, a), polar(100, a, 26)])}" stroke="#150a22" stroke-width="9"/><polyline points="${poli([polar(100, a), polar(100, a, 26)])}" stroke="#ffd23a" stroke-width="5"/>`;
  if (e.luz) s += `<rect x="0" y="424" width="720" height="600" fill="${e.luz}"/>`;
  return s + `<linearGradient id="v" x1="0" x2="0" y1="0" y2="1"><stop offset=".55" stop-color="#1a0830" stop-opacity="0"/><stop offset="1" stop-color="#1a0830" stop-opacity=".5"/></linearGradient><rect width="720" height="1024" fill="url(#v)"/>`;
}
for (const [k, e] of Object.entries(ESTADIOS)) {
  const [x, y, w, h] = e.corte, esc = 720 / w, alto = Math.round(h * esc), pie = 434, top = pie - alto;
  const q = e.letrero.map(([a, b]) => [(a - x) * esc, (b - y) * esc + top]);
  const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4, ancho = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), g = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180 / Math.PI;
  const letrero = `<polygon points="${poli(q)}" fill="#2b1266" stroke="#0f0622" stroke-width="5"/><g transform="translate(${cx} ${cy}) rotate(${g}) skewX(-8)" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" stroke="#10051f" stroke-width="7" paint-order="stroke"><text y="-2" font-size="${ancho * .155}" fill="#fff" textLength="${ancho * .82}">CASCARITA</text><text y="${ancho * .2}" font-size="${ancho * .17}" fill="#ffd23a" textLength="${ancho * .74}">BÉISBOL</text></g>`;
  // Se guarda a 1.5× (1080×1536): el campo y el letrero son vectores y salen nítidos; las gradas vienen de un recorte chico,
  // así que van suavizadas a propósito (fondo lejano), sin el realce que les dejaba bordes «crujientes».
  const X = 1.5, gradas = await sharp(LAMINA).extract({ left: x, top: y, width: w, height: h }).resize(Math.round(720 * X), Math.round(alto * X), { kernel: "lanczos3" }).blur(1.1)
    .extend({ top: Math.round(Math.max(0, top) * X), extendWith: "mirror" }).png().toBuffer();
  await sharp({ create: { width: 720 * X, height: 1024 * X, channels: 3, background: "#241046" } })
    .composite([{ input: gradas, left: 0, top: 0 }, { input: Buffer.from(`<svg width="${720 * X}" height="${1024 * X}" viewBox="0 0 720 1024"><rect width="720" height="${TECHO * 2 - 12}" fill="#160626"/>${campo(e)}${letrero}</svg>`) }]).webp({ quality: 82 }).toFile(o("estadio-" + k));
}

/* ---------- El Jonrón: 4 poses con el mismo recuadro ---------- */
const EJ = path.join(BIB, "12_Visual_Polish/01_VP103_Character/entregas/Cascarita_VP102B_Acciones/sprites/el_jonron");
for (const [n, f] of [["listo", "01_bateo_listo"], ["carga", "02_carga"], ["swing", "03_swing"], ["fiesta", "06_celebracion"]]) await lee(EJ, f + ".png").resize(768, 640, { kernel: "lanczos3" }).webp(PIEZA).toFile(o("jonron-" + n));   // al doble: el lienzo lo pinta grande y el navegador escala peor

/* ---------- El Curvas, volteado para que mire al bateador ---------- */
const EC = path.join(HR, "Cascarita_VP055_Baseball_Motion/normalizados");
const limpia = async (dir, f, tapa) => {                                 // quita sobras de otros cuadros en la orilla
  const { data, info } = await lee(EC, dir, f + ".png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [x, y, w, h] of tapa || []) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data[(j * info.width + i) * 4 + 3] = 0;
  return sharp(data, { raw: info }).flop().extract({ left: 20, top: 110, width: 344, height: 320 }).resize(688, 640, { kernel: "lanczos3" }).webp(PIEZA);   // tamaño original al doble (antes se achicaba a 260)
};
for (const [n, f, tapa] of [["1", "01"], ["2", "03"], ["3", "04"], ["4", "05"], ["5", "06"]]) await (await limpia("curvas_pitch", f, tapa)).toFile(o("curvas-" + n));
for (const [n, f] of [["gana", "01"], ["pierde", "04"]]) await (await limpia("curvas_reactions", f)).toFile(o("curvas-" + n));

await lee(HR, "Cascarita_VP056_Baseball_Equipment/original/assets/ball_classic.png").trim().resize(72, 72, { fit: "fill" }).extract({ left: 4, top: 4, width: 64, height: 64 }).composite([{ input: Buffer.from('<svg width="64" height="64"><circle cx="32" cy="32" r="30.5"/></svg>'), blend: "dest-in" }]).webp(PIEZA).toFile(o("bola"));

/* ---------- Portada: el estadio clásico y El Jonrón en grande ---------- */
const fondo = await sharp(LAMINA).extract({ left: 16, top: 128, width: 222, height: 123 }).resize(720, 400).modulate({ brightness: .95 }).toBuffer();
const heroe = await lee(EJ, "03_swing.png").trim().resize({ height: 370 }).toBuffer(), hm = await sharp(heroe).metadata();
await sharp(fondo).composite([{ input: heroe, left: Math.round(360 - hm.width / 2), top: 26 }]).webp({ quality: 82 }).toFile(o("portada"));
let kb = 0; for (const f of readdirSync(OUT)) kb += statSync(path.join(OUT, f)).size / 1024;
console.log("ok: beisbol/img · " + readdirSync(OUT).length + " archivos · " + kb.toFixed(0) + " KB");
