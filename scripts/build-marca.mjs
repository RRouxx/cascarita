// ============================================================
// Marca de Cascarita 2.0 — Fase 2: El Cáscara en todo el sitio (2026-12-20)
// ------------------------------------------------------------
// Toma el arte de la biblioteca (Desktop\Future\cascarita-biblioteca, el paquete «Cascarita 2.0»
// ya extraído) y genera:
//   assets/cascara/<pose>.webp     El Cáscara de cuerpo completo (reacciones, bienvenida, 404, sin conexión)
//   assets/retos/<pieza>.svg       kit de Retos Diarios: calendario, escudos de racha y cofre
//   assets/icon-{180,192,512,1024}.png + assets/icon-maskable-512.png   íconos de la app (PWA)
//   assets/og.png                  imagen social 1200×630 (el mensaje de siempre + El Cáscara)
//   assets/logros/<insignia>.webp  insignias de logros y de nivel (las que pide src/logros.js)
//
// Uso:  npm i --no-save sharp     (una vez; no va en package.json para no tocar el build de Cloudflare)
//       node scripts/build-marca.mjs [ruta-de-la-biblioteca]
// ============================================================
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";

let sharp;
try { sharp = (await import("sharp")).default; }
catch { console.error("Falta sharp. Corre: npm i --no-save sharp"); process.exit(1); }

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const BIB = process.argv[2] || path.resolve(RAIZ, "..", "cascarita-biblioteca", "CASCARITA_COMPLETE_MASTER_v09");
const POSES = path.join(BIB, "12_Visual_Polish/01_VP103_Character/entregas/Cascarita_VP101_El_Cascara_HD/poses");
const KIT = path.join(BIB, "04_Juegos_originales/Cascarita_Original_Games_Master_v09/juegos/VP0412_Retos_Diarios/kit");
const APP = path.join(BIB, "13_App_Promocion");
if (!existsSync(POSES)) { console.error("No encuentro la biblioteca en " + BIB); process.exit(1); }

const A = (...p) => path.join(RAIZ, "assets", ...p);
const FONDO = "#0b1310";   // el theme_color del manifest

// ── 1) Poses de cuerpo completo (a su tamaño real: el paquete las trae de ~384 px; no se agrandan) ──
const POSES_SITIO = {
  listo: "listo", trofeo: "trofeo", celebrar: "saltar_celebrar", agotado: "agotado",
  pensar: "pensar", dormir: "dormir", senalar: "senalar",
};
mkdirSync(A("cascara"), { recursive: true });
for (const [id, archivo] of Object.entries(POSES_SITIO)) {
  await sharp(path.join(POSES, archivo + ".png")).trim().webp({ quality: 85, alphaQuality: 90 }).toFile(A("cascara", id + ".webp"));
}

// ── 2) Kit de Retos Diarios (SVG tal cual, < 1 KB c/u) ──
const KIT_SITIO = {
  calendar: ["completed", "missed", "today", "pending", "streak_day", "streak_bronze", "streak_emerald", "streak_gold", "streak_legend"],
  rewards: ["chest_gold_closed", "chest_gold_open"],
};
mkdirSync(A("retos"), { recursive: true });
for (const [carpeta, piezas] of Object.entries(KIT_SITIO)) {
  for (const p of piezas) copyFileSync(path.join(KIT, carpeta, p + ".svg"), A("retos", p.replace(/_/g, "-") + ".svg"));
}

// ── 3) Íconos de la app: los del paquete, aplanados sobre el fondo (iOS pinta de negro lo transparente) ──
const plano = (src, lado) => sharp(src).resize(lado, lado).flatten({ background: FONDO }).png();
await plano(path.join(APP, "pwa/icons/icon-192.png"), 192).toFile(A("icon-192.png"));
await plano(path.join(APP, "pwa/icons/icon-512.png"), 512).toFile(A("icon-512.png"));
await plano(path.join(APP, "pwa/icons/maskable-512.png"), 512).toFile(A("icon-maskable-512.png"));
await plano(path.join(APP, "pwa/icons/apple-touch-icon.png"), 180).toFile(A("icon-180.png"));

// 1024 (tiendas / material de prensa): el paquete no lo trae; se arma igual que el de 512 desde la fuente grande.
const fuente = path.join(APP, "fuentes/el_cascara.png");
const anillo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
  <rect width="1024" height="1024" fill="#12271c"/>
  <circle cx="512" cy="512" r="452" fill="#1d4a30" stroke="#34d17f" stroke-width="22"/></svg>`);
const mascota1024 = await sharp(fuente).trim().resize(700, 700, { fit: "inside" }).toBuffer();
const m1024 = await sharp(mascota1024).metadata();
await sharp(anillo).composite([{ input: mascota1024, left: Math.round(512 - m1024.width / 2), top: Math.round(530 - m1024.height / 2) }])
  .png().toFile(A("icon-1024.png"));

// ── 4) Imagen social 1200×630: el mensaje de siempre («El Wordle del fútbol mexicano») + El Cáscara ──
const F = "Segoe UI, Arial, sans-serif";
const cuadros = ["#22c55e", "#eab308", "#3a3f44", "#22c55e", "#eab308"]
  .map((c, i) => `<rect x="${60 + i * 60}" y="214" width="48" height="48" rx="4" fill="${c}"/>`).join("");
const og = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><radialGradient id="luz" cx="0.82" cy="0.5" r="0.55"><stop offset="0" stop-color="#1d4a30"/><stop offset="1" stop-color="${FONDO}"/></radialGradient></defs>
  <rect width="1200" height="630" fill="url(#luz)"/>
  <rect width="12" height="630" fill="#22c55e"/>
  <circle cx="930" cy="330" r="250" fill="none" stroke="#ffffff" stroke-opacity=".07" stroke-width="4"/>
  <text x="60" y="150" font-family="${F}" font-size="92" font-weight="700" fill="#ffffff">Cascarita</text>
  <text x="60" y="196" font-family="${F}" font-size="44" font-weight="700" fill="#ffffff">El <tspan fill="#22c55e">Wordle</tspan> del fútbol mexicano</text>
  ${cuadros}
  <text x="60" y="350" font-family="${F}" font-size="34" fill="#e5e7eb">Un reto nuevo cada día · gratis y sin registro</text>
  <text x="60" y="400" font-family="${F}" font-size="26" fill="#9ca3af">¿Quién es? · Órbita · Quiniela · Draft · Penales · y 26 más</text>
  <text x="60" y="560" font-family="${F}" font-size="32" font-weight="700" fill="#22c55e">cascaritas.com.mx</text>
</svg>`);
const mascotaOg = await sharp(fuente).trim().resize(430, 560, { fit: "inside" }).toBuffer();
const mOg = await sharp(mascotaOg).metadata();
await sharp(og).composite([{ input: mascotaOg, left: Math.round(930 - mOg.width / 2), top: Math.round(330 - mOg.height / 2) }])
  .png({ palette: true, quality: 90, compressionLevel: 9, dither: 1 }).toFile(A("og.png"));   // ~100 KB: WhatsApp no previsualiza > ~300 KB

// ── 5) Insignias de logros (fase 3): las que usa src/logros.js (logros + niveles), 128 px webp ──
const { ARTES } = await import("../src/logros.js");
const LOGR = path.join(BIB, "11_Logros_Rankings/Cascarita_Achievements_Master_v09");
const mapa = (await import("node:fs")).readFileSync(path.join(LOGR, "mapa_recursos.csv"), "utf8").split(/\r?\n/);
const insignia = {};   // nombre (carpeta de origen) → archivo individual de 512
for (const linea of mapa) {
  const [ruta, archivo] = linea.replace(/^\uFEFF/, "").split(",");
  if (ruta && ruta.endsWith("/badge_512.png")) insignia[ruta.split("/").slice(-2, -1)[0]] ??= archivo;
}
mkdirSync(A("logros"), { recursive: true });
for (const a of ARTES) {
  if (!insignia[a]) { console.error("No encuentro la insignia " + a); process.exit(1); }
  await sharp(path.join(LOGR, insignia[a])).resize(128, 128).webp({ quality: 85, alphaQuality: 90 }).toFile(A("logros", a + ".webp"));
}

console.log("ok: poses " + Object.keys(POSES_SITIO).length + " · kit " + Object.values(KIT_SITIO).flat().length + " · íconos 5 · og.png · insignias " + ARTES.length);
