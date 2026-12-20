// ============================================================
// Avatares de Cascarita 2.0 (2026-12-20)
// ------------------------------------------------------------
// Toma los personajes de la biblioteca de arte (Desktop\Future\cascarita-biblioteca, el paquete
// «Cascarita 2.0» ya extraído) y genera:
//   assets/avatares/<id>.webp     160×160, fondo transparente, recortado al personaje
//   assets/avatares/catalogo.js   window.CASCARITA_AVATARES (lo usa la página /cuenta)
//   src/avatares.js               el mismo catálogo para el Worker (valida lo que elige la gente)
//
// El catálogo vive AQUÍ y solo aquí: el cliente y el servidor se generan de la misma lista.
//
// Uso:  npm i --no-save sharp     (una vez; no va en package.json para no tocar el build de Cloudflare)
//       node scripts/build-avatares.mjs [ruta-de-la-biblioteca]
// ============================================================
import { mkdirSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

let sharp;
try { sharp = (await import("sharp")).default; }
catch { console.error("Falta sharp. Corre: npm i --no-save sharp"); process.exit(1); }

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const BIB = process.argv[2] || path.resolve(RAIZ, "..", "cascarita-biblioteca", "CASCARITA_COMPLETE_MASTER_v09");
const POSES = path.join(BIB, "12_Visual_Polish/01_VP103_Character/entregas/Cascarita_VP101_El_Cascara_HD/poses");
const PORTADAS = path.join(BIB, "12_Visual_Polish/04_VP106_Covers");
if (!existsSync(POSES)) { console.error("No encuentro la biblioteca en " + BIB); process.exit(1); }

// grupo: "cascara" (El Cáscara, fútbol) | "deportes" (los personajes de las otras disciplinas).
// Los nombres de los deportes salen de Expansion_Multideportiva.md del paquete (provisionales);
// boliche y hockey no traían nombre: «El Chuza» y «El Témpano» son nuestros.
const CATALOGO = [
  // ── El Cáscara: sus 20 poses ──
  ["cascara-listo", "cascara", "El Cáscara", POSES + "/listo.png"],
  ["cascara-patear", "cascara", "Cáscara pateando", POSES + "/patear.png"],
  ["cascara-correr", "cascara", "Cáscara corriendo", POSES + "/correr.png"],
  ["cascara-driblar", "cascara", "Cáscara driblando", POSES + "/driblar.png"],
  ["cascara-cabecear", "cascara", "Cáscara cabeceando", POSES + "/cabecear.png"],
  ["cascara-atajar", "cascara", "Cáscara portero", POSES + "/atajar.png"],
  ["cascara-deslizar", "cascara", "Cáscara barrida", POSES + "/deslizar.png"],
  ["cascara-celebrar", "cascara", "Cáscara celebrando", POSES + "/saltar_celebrar.png"],
  ["cascara-trofeo", "cascara", "Cáscara campeón", POSES + "/trofeo.png"],
  ["cascara-numero-uno", "cascara", "Cáscara número uno", POSES + "/numero_uno.png"],
  ["cascara-senalar", "cascara", "Cáscara señalando", POSES + "/senalar.png"],
  ["cascara-determinado", "cascara", "Cáscara encendido", POSES + "/determinado.png"],
  ["cascara-gafas", "cascara", "Cáscara con lentes", POSES + "/gafas.png"],
  ["cascara-megafono", "cascara", "Cáscara de porra", POSES + "/megafono.png"],
  ["cascara-musica", "cascara", "Cáscara con audífonos", POSES + "/musica.png"],
  ["cascara-laptop", "cascara", "Cáscara analista", POSES + "/laptop.png"],
  ["cascara-pensar", "cascara", "Cáscara pensando", POSES + "/pensar.png"],
  ["cascara-corazones", "cascara", "Cáscara enamorado", POSES + "/corazones.png"],
  ["cascara-agotado", "cascara", "Cáscara agotado", POSES + "/agotado.png"],
  ["cascara-dormir", "cascara", "Cáscara dormido", POSES + "/dormir.png"],
  // ── Los personajes de los otros deportes ──
  ["bote", "deportes", "El Bote · básquet", PORTADAS + "/buzzer_beater/personaje_fuente.png"],
  ["jonron", "deportes", "El Jonrón · béisbol", PORTADAS + "/home_run_rush/personaje_fuente.png"],
  ["mariscal", "deportes", "El Mariscal · americano", PORTADAS + "/pocket_qb/personaje_fuente.png"],
  ["chuza", "deportes", "El Chuza · boliche", PORTADAS + "/strike_night/personaje_fuente.png"],
  ["ace", "deportes", "El Ace · tenis", PORTADAS + "/rally_masters/personaje_fuente.png"],
  ["gancho", "deportes", "El Gancho · box", PORTADAS + "/knockout_club/personaje_fuente.png"],
  ["putt", "deportes", "El Putt · golf", PORTADAS + "/mini_golf_club/personaje_fuente.png"],
  ["turbo", "deportes", "El Turbo · carreras", PORTADAS + "/apex_rush/personaje_fuente.png"],
  ["remate", "deportes", "El Remate · vóley", PORTADAS + "/beach_smash/personaje_fuente.png"],
  ["tempano", "deportes", "El Témpano · hockey", PORTADAS + "/ice_breaker/personaje_fuente.png"],
];
export const AVATAR_INICIAL = "cascara-listo";

const TAM = 160;
const OUT = path.join(RAIZ, "assets/avatares");
if (existsSync(OUT)) for (const f of readdirSync(OUT)) if (f.endsWith(".webp")) rmSync(path.join(OUT, f));
mkdirSync(OUT, { recursive: true });

let total = 0;
for (const [id, , , origen] of CATALOGO) {
  if (!existsSync(origen)) { console.error("Falta " + origen); process.exit(1); }
  // 1) recorta lo transparente alrededor del personaje
  const recorte = await sharp(origen).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = recorte.info;
  // 2) si es alto (de pie), toma el cuadro de ARRIBA: cabeza y torso se leen mejor a 32 px.
  //    Si es ancho (barrida, dormido), cabe completo.
  let img = sharp(recorte.data);
  if (h > w * 1.08) img = img.extract({ left: 0, top: 0, width: w, height: Math.min(h, Math.round(w * 1.12)) });
  const buf = await img
    .resize(TAM - 8, TAM - 8, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: 4, bottom: 4, left: 4, right: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82, alphaQuality: 90 })
    .toBuffer();
  writeFileSync(path.join(OUT, id + ".webp"), buf);
  total += buf.length;
}

const lista = CATALOGO.map(([id, grupo, nombre]) => ({ id, grupo, nombre }));
const aviso = "// GENERADO por scripts/build-avatares.mjs — no editar a mano.\n";
writeFileSync(path.join(OUT, "catalogo.js"),
  aviso + "window.CASCARITA_AVATARES = " + JSON.stringify({ inicial: AVATAR_INICIAL, lista }) + ";\n");
writeFileSync(path.join(RAIZ, "src/avatares.js"),
  aviso + "export const AVATAR_INICIAL = " + JSON.stringify(AVATAR_INICIAL) + ";\n" +
  "export const AVATARES = " + JSON.stringify(lista) + ";\n");
console.log(`Listo: ${CATALOGO.length} avatares, ${(total / 1024).toFixed(0)} KB en total → assets/avatares/`);
