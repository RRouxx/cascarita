// Portadas de los juegos para la página de inicio (rediseño, Fase 5). Correr: node scripts/build-portadas.mjs
// Necesita sharp (npm i --no-save sharp) y la biblioteca de arte en ../cascarita-biblioteca. Salida: assets/portadas/
//   <carpeta>.webp      640×360  tarjeta del catálogo
//   <carpeta>-g.webp    1440×810 reto del día en grande (solo los 10 retos diarios)
//   <carpeta>-m.webp    860×484  el mismo, para teléfono
import { createRequire } from "node:module"; import { readFileSync, existsSync, mkdirSync } from "node:fs"; import path from "node:path";
const AQUI = path.resolve(import.meta.dirname, ".."), sharp = createRequire(AQUI + "/package.json")("sharp");
const B = path.resolve(AQUI, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09") + "/", K = B + "14_Historicos_adicionales/";
const KIT = K + "cascarita_cover_art_kit/", OUT = AQUI + "/assets/portadas/";
const lee = p => readFileSync(path.resolve(p));   // las rutas pasan de 260 letras: sharp no las abre en Windows
mkdirSync(OUT, { recursive: true });
// carpeta del sitio → nombre en el paquete
const DE = { dt: "dt", carrera: "carrera", bingo: "bingo", perfil: "aficionado", pingpong: "pingpong", wordle: "quien", conecta: "conecta", quiniela: "quiniela", manager: "mini_manager",
  trivia: "trivia", mayoromenor: "mayor", orbita: "orbita", costomas: "costos", comparador: "comparador", cancha: "cancha", banderas: "banderas", trayectoria: "trayectoria", escudos: "escudos",
  draft: "draft", contragolpe: "contragolpe", penales: "penales", atajadas: "atajadas", tiroalangulo: "tiro", memorama: "memorama", vitrina: "vitrina", toques: "toques", maneja: "maneja" };
const DIARIOS = ["wordle", "conecta", "trivia", "mayoromenor", "orbita", "costomas", "escudos", "trayectoria", "banderas", "memorama"];
const guarda = async (img, w, h, q, f, pos) => sharp(img).resize(w, h, { fit: "cover", position: pos || "centre" }).webp({ quality: q }).toFile(OUT + f + ".webp");
for (const [c, n] of Object.entries(DE)) {
  const img = lee([KIT + "candidatas/", KIT + "revision/"].map(d => d + n + "/original.png").find(existsSync));
  await guarda(img, 640, 360, 74, c);
  if (DIARIOS.includes(c)) { await guarda(img, 1440, 810, 76, c + "-g"); await guarda(img, 860, 484, 74, c + "-m"); }
}
for (const c of ["boliche", "basquet", "beisbol"]) await guarda(lee(AQUI + "/" + c + "/img/portada.webp"), 640, 360, 78, c, "top");

// Munchies: la portada del paquete trae tacos y el juego es una tienda de dulces → se arma con las piezas de la tienda.
const MU = B + "04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP049_Munchies/kit/", W = 1280, H = 720;
const pieza = async (f, cx, pie, alto, giro = 0) => {
  let s = await sharp(await sharp(lee(f)).trim().toBuffer()).resize({ height: alto }).png().toBuffer();
  if (giro) s = await sharp(s).rotate(giro, { background: "#0000" }).png().toBuffer();
  const m = await sharp(s).metadata(), left = Math.round(cx - m.width / 2), top = Math.round(pie - m.height);
  const x0 = Math.max(0, -left), y0 = Math.max(0, -top), w = Math.min(m.width - x0, W - Math.max(0, left)), h = Math.min(m.height - y0, H - Math.max(0, top));
  return { input: await sharp(s).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer(), left: Math.max(0, left), top: Math.max(0, top) };
};
const pr = n => MU + "products/" + n + ".png", fondo = await sharp(lee(MU + "environments/candy.png")).resize(W, H, { fit: "cover", position: "top" }).toBuffer();
const estante = (cx, lista) => [[MU + "environments/candy_shelf.png", cx, 560, 520], ...lista.map((p, i) => [pr(p), cx - 170 + (i % 4) * 113, 224 + (i / 4 | 0) * 131, 98])];
const capas = [...estante(300, ["chips", "candy", "soda", "gummies", "choco", "popcorn", "cookies", "lollipop", "water", "juice", "slush", "chips"]),
  ...estante(980, ["soda", "gummies", "juice", "pretzel", "lollipop", "slush", "choco", "candy", "popcorn", "chips", "water", "cookies"])];
const rayos = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe45c" stop-opacity=".95"/><stop offset=".55" stop-color="#ff9ad5" stop-opacity=".45"/><stop offset="1" stop-color="#ff9ad5" stop-opacity="0"/></radialGradient></defs><ellipse cx="640" cy="330" rx="430" ry="380" fill="url(#g)"/></svg>`);
const frente = [[AQUI + "/assets/cascara/celebrar.webp", 640, 660, 600], [MU + "environments/candy_counter.png", 640, 850, 330],
  [pr("popcorn"), 300, 640, 230, -8], [pr("candy"), 985, 640, 150, 10], [pr("lollipop"), 205, 330, 190, -20], [pr("soda"), 1080, 330, 180, 16], [pr("gummies"), 860, 620, 170, 5]];
const munchies = await sharp(fondo).composite([...await Promise.all(capas.map(a => pieza(...a))), { input: rayos, left: 0, top: 0 }, ...await Promise.all(frente.map(a => pieza(...a)))]).png().toBuffer();
await guarda(munchies, 640, 360, 80, "munchies");
