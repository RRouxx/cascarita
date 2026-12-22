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
/* ---------- Gradas y cielo, dibujados (antes: un recorte chico de la lámina, que se veía borroso y de otro estilo) ---------- */
const CIELO = {
  clasico: { cielo: ["#5db4ff", "#bfe6ff"], astro: ["#fff3b0", 620, 196, 30], fondo: "#7fa8c9", grada: ["#2e4f86", "#264372"], gente: ["#e5322d", "#ffffff", "#ffd23a", "#1d3f8f", "#2fbf71", "#ff8a3d"] },
  noche: { cielo: ["#0b0d33", "#2b2366"], astro: ["#fff6d6", 610, 188, 26], estrellas: true, fondo: "#1b1f4a", grada: ["#22285c", "#1b2050"], gente: ["#8b6cf0", "#ffffff", "#ffd23a", "#3aa0ec", "#ef4b6c", "#2fdc7c"] },
  costa: { cielo: ["#ff8a5b", "#ffd27a"], astro: ["#fff0b8", 600, 246, 40], palmas: true, fondo: "#c76a52", grada: ["#2b6f8f", "#245f7b"], gente: ["#ff5da2", "#ffffff", "#ffd23a", "#22b3a6", "#ff8a3d", "#6a4fc0"] },
  barrio: { cielo: ["#3a1a6b", "#c25a8f"], astro: ["#ffe0f0", 612, 204, 22], ciudad: true, fondo: "#2a1550", grada: ["#3b2470", "#33205f"], gente: ["#ffd23a", "#ffffff", "#ff5da2", "#3aa0ec", "#2fdc7c", "#ff8a3d"] }
};
function gradas(k) {
  const c = CIELO[k]; let n = 7; const azar = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  let s = `<defs><linearGradient id="cielo" x2="0" y2="1"><stop stop-color="${c.cielo[0]}"/><stop offset="1" stop-color="${c.cielo[1]}"/></linearGradient></defs>`;
  s += `<rect width="720" height="440" fill="url(#cielo)"/>`;
  if (c.estrellas) for (let i = 0; i < 40; i++) s += `<circle cx="${(azar() * 720).toFixed(0)}" cy="${(150 + azar() * 120).toFixed(0)}" r="${(1 + azar() * 1.6).toFixed(1)}" fill="#fff" opacity="${(.4 + azar() * .6).toFixed(2)}"/>`;
  const [ac, ax, ay, ar] = c.astro; s += `<circle cx="${ax}" cy="${ay}" r="${ar + 10}" fill="${ac}" opacity=".25"/><circle cx="${ax}" cy="${ay}" r="${ar}" fill="${ac}"/>`;
  if (c.ciudad) { let x = -10; while (x < 720) { const w = 40 + azar() * 50, h = 60 + azar() * 90; s += `<rect x="${x.toFixed(0)}" y="${(330 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${c.fondo}"/>`;
    for (let yy = 330 - h + 10; yy < 320; yy += 16) for (let xx = x + 8; xx < x + w - 8; xx += 14) if (azar() < .45) s += `<rect x="${xx.toFixed(0)}" y="${yy.toFixed(0)}" width="6" height="8" fill="#ffd96b" opacity=".85"/>`; x += w + 6; } }
  else s += `<path d="M0 300 Q120 250 240 290 T480 280 T720 290 V440 H0Z" fill="${c.fondo}"/>`;
  if (c.palmas) for (const [px, h] of [[70, 120], [668, 104]]) { s += `<path d="M${px} 330 q6 -${h / 2} -4 -${h}" stroke="#4a2a1c" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    for (const a of [-60, -20, 20, 60, 100, 140]) { const r = a * Math.PI / 180; s += `<path d="M${px - 4} ${330 - h} q${(Math.cos(r) * 30).toFixed(0)} ${(-Math.sin(r) * 30 - 10).toFixed(0)} ${(Math.cos(r) * 52).toFixed(0)} ${(-Math.sin(r) * 20 + 14).toFixed(0)}" stroke="#1f6b3a" stroke-width="10" fill="none" stroke-linecap="round"/>`; } }
  // torres de luz
  for (const tx of [40, 680]) { s += `<rect x="${tx - 4}" y="170" width="8" height="170" fill="#14182e"/><rect x="${tx - 34}" y="150" width="68" height="34" rx="5" fill="#14182e"/>`;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) s += `<rect x="${tx - 29 + i * 15}" y="${155 + j * 14}" width="11" height="10" rx="2" fill="#fff8cc"/>`; }
  // dos pisos de gradas con gente (puntos con cabeza), techo y barandal
  const piso = (y0, y1, col) => { s += `<rect x="0" y="${y0}" width="720" height="${y1 - y0}" fill="${col}"/>`;
    for (let y = y0 + 10, f = 0; y < y1 - 4; y += 13, f++) for (let x = 6 + (f % 2) * 6; x < 720; x += 12) { const g = c.gente[Math.floor(azar() * c.gente.length)];
      s += `<rect x="${x - 4}" y="${y}" width="8" height="7" rx="3" fill="${g}"/><circle cx="${x}" cy="${y - 2}" r="3" fill="${azar() < .5 ? "#f2c7a0" : "#a8704a"}"/>`; } };
  s += `<rect x="0" y="292" width="720" height="10" fill="#14182e"/>`;
  piso(302, 352, c.grada[0]);
  s += `<rect x="0" y="352" width="720" height="8" fill="#14182e"/><rect x="0" y="354" width="720" height="3" fill="#ffd23a"/>`;
  piso(360, 424, c.grada[1]);
  return s;
}
for (const [k, e] of Object.entries(ESTADIOS)) {
  const letrero = `<rect x="226" y="286" width="10" height="8" fill="#14182e"/><rect x="484" y="286" width="10" height="8" fill="#14182e"/><rect x="200" y="176" width="320" height="112" rx="14" fill="#2b1266" stroke="#14182e" stroke-width="8"/><rect x="212" y="188" width="296" height="88" rx="8" fill="none" stroke="#ffd23a" stroke-width="3" opacity=".7"/><g text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" stroke="#10051f" stroke-width="7" paint-order="stroke"><text x="360" y="230" font-size="40" fill="#fff" textLength="250">CASCARITA</text><text x="360" y="270" font-size="36" fill="#ffd23a" textLength="190">BÉISBOL</text></g>`;
  // Se guarda a 1.5× (1080×1536): el campo y el letrero son vectores y salen nítidos; las gradas vienen de un recorte chico,
  // así que van suavizadas a propósito (fondo lejano), sin el realce que les dejaba bordes «crujientes».
  const X = 1.5;
  await sharp({ create: { width: 720 * X, height: 1024 * X, channels: 3, background: "#241046" } })
    .composite([{ input: Buffer.from(`<svg width="${720 * X}" height="${1024 * X}" viewBox="0 0 720 1024">${gradas(k)}<rect width="720" height="${TECHO * 2 - 12}" fill="#160626"/>${campo(e)}${letrero}</svg>`) }]).webp({ quality: 82 }).toFile(o("estadio-" + k));
}

/* ---------- Orilla limpia: los recortes del paquete traen orilla dentada y halo claro ---------- */
// Se trabaja al doble del tamaño final: la orilla se corta firme (adiós halo), se le pone un contorno parejo oscuro tipo
// calcomanía y al reducir a la mitad queda suave.
async function calca(pieza, w, h, grosor = 7, cuadritos = false) {
  const W2 = w * 2, H2 = h * 2;
  const { data, info } = await pieza.resize(W2, H2, { kernel: "lanczos3" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const canal = b => sharp(b, { raw: { width: W2, height: H2, channels: 1 } });
  const corta = (b, u) => { const r = Buffer.alloc(b.length); for (let i = 0; i < b.length; i++) r[i] = b[i] >= u ? 255 : 0; return r; };
  const difumina = async (b, sig) => canal(b).blur(sig).extractChannel(0).raw().toBuffer();
  const a = Buffer.alloc(W2 * H2); for (let i = 0; i < W2 * H2; i++) a[i] = data[i * 4 + 3];
  if (cuadritos) {          // borra, desde afuera hacia adentro, los grises claros pegados (el fondo de cuadritos); la línea oscura del dibujo los frena
    const gris = i => { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; return Math.max(r, g, b) - Math.min(r, g, b) < 34 && r + g + b > 330; };
    const cola = []; for (let i = 0; i < W2 * H2; i++) if (a[i] < 40) cola.push(i);
    while (cola.length) { const i = cola.pop(), x = i % W2;
      for (const j of [x > 0 ? i - 1 : -1, x < W2 - 1 ? i + 1 : -1, i - W2, i + W2]) if (j >= 0 && j < W2 * H2 && a[j] >= 40 && gris(j)) { a[j] = 0; cola.push(j); } }
  }
  const firme = corta(await difumina(corta(a, 150), 1.2), 200);          // un pelo hacia adentro: se va el halo
  const suave = await difumina(firme, .8);
  const borde = await difumina(corta(await difumina(firme, grosor), 14), .8);
  const fig = Buffer.from(data), cont = Buffer.alloc(W2 * H2 * 4);
  for (let i = 0; i < W2 * H2; i++) { fig[i * 4 + 3] = suave[i]; cont[i * 4] = 0x1a; cont[i * 4 + 1] = 0x10; cont[i * 4 + 2] = 0x2e; cont[i * 4 + 3] = borde[i]; }
  const junto = await sharp(cont, { raw: info }).composite([{ input: fig, raw: info }]).png().toBuffer();
  return sharp(junto).resize(w, h, { kernel: "lanczos3" }).webp(PIEZA);
}

/* ---------- El Jonrón: 4 poses con el mismo recuadro ---------- */
const EJ = path.join(BIB, "12_Visual_Polish/01_VP103_Character/entregas/Cascarita_VP102B_Acciones/sprites/el_jonron");
for (const [n, f] of [["listo", "01_bateo_listo"], ["carga", "02_carga"], ["swing", "03_swing"], ["fiesta", "06_celebracion"]]) await (await calca(lee(EJ, f + ".png"), 768, 640)).toFile(o("jonron-" + n));   // al doble: el lienzo lo pinta grande y el navegador escala peor

/* ---------- El Curvas, volteado para que mire al bateador ---------- */
// Sale de los cuadros originales del máster (más limpios que los «normalizados», que traían el fondo de cuadritos pegado
// en la orilla). Se acomodan para que la figura quede donde quedaba antes (mismo alto y mismos pies): el juego no cambia.
const EC = path.join(HR, "Cascarita_VP054_Baseball/master_original/02_curvas/frames");
const curvas = async f => calca(sharp(await lee(EC, f + ".png").flop().resize(741, 926, { kernel: "lanczos3" }).extract({ left: 26, top: 210, width: 688, height: 640 }).png().toBuffer()), 688, 640, 8, true);
for (const [n, f] of [["1", "01_idle"], ["2", "03_windup"], ["3", "04_leg_kick"], ["4", "05_rotation"], ["5", "06_release"], ["gana", "09_out"], ["pierde", "10_hit_reaction"]]) await (await curvas(f)).toFile(o("curvas-" + n));

await lee(HR, "Cascarita_VP056_Baseball_Equipment/original/assets/ball_classic.png").trim().resize(72, 72, { fit: "fill" }).extract({ left: 4, top: 4, width: 64, height: 64 }).composite([{ input: Buffer.from('<svg width="64" height="64"><circle cx="32" cy="32" r="30.5"/></svg>'), blend: "dest-in" }]).webp(PIEZA).toFile(o("bola"));

/* ---------- Portada: el estadio clásico y El Jonrón en grande ---------- */
const fondo = await sharp(LAMINA).extract({ left: 16, top: 128, width: 222, height: 123 }).resize(720, 400).modulate({ brightness: .95 }).toBuffer();
const heroe = await lee(EJ, "03_swing.png").trim().resize({ height: 370 }).toBuffer(), hm = await sharp(heroe).metadata();
await sharp(fondo).composite([{ input: heroe, left: Math.round(360 - hm.width / 2), top: 26 }]).webp({ quality: 82 }).toFile(o("portada"));
let kb = 0; for (const f of readdirSync(OUT)) kb += statSync(path.join(OUT, f)).size / 1024;
console.log("ok: beisbol/img · " + readdirSync(OUT).length + " archivos · " + kb.toFixed(0) + " KB");
