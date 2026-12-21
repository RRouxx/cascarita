// Arte del Boliche (Cascarita 2.0, fase 4). Sale del máster del paquete «Strike Night» → boliche/img/*.webp
//   npm i --no-save sharp && node scripts/build-boliche.mjs
// Solo se usan los recortes limpios: 8 bolas, 2 pinos, 3 efectos y la portada de El Strike (recortada para
// quitarle el título en inglés). Los 5 escenarios del paquete NO: son panorámicos, con letreros pegados y
// pinos diminutos; la pista se dibuja en el canvas con sus mismas paletas.
import sharp from "sharp";
import path from "node:path";
import { mkdirSync, statSync, readdirSync } from "node:fs";
const RAIZ = path.resolve(import.meta.dirname, "..");
const SN = path.resolve(RAIZ, "../cascarita-biblioteca/CASCARITA_COMPLETE_MASTER_v09/08_Americano_Boliche/Strike_Night/master_original");
const OUT = path.join(RAIZ, "boliche/img");
mkdirSync(OUT, { recursive: true });
const webp = { quality: 84, alphaQuality: 90 };

const BOLAS = { clasica: "purple_classic", rayo: "thunder_strike", fuego: "red_inferno", fantasma: "cyan_phantom", vibora: "green_viper", sombra: "black_stealth", nebulosa: "cosmic_nebula", rey: "golden_king" };
for (const [k, f] of Object.entries(BOLAS)) await sharp(path.join(SN, "03_Bowling_Balls", f + ".png")).trim().resize(168, 168).webp(webp).toFile(path.join(OUT, `bola-${k}.webp`));
for (const [k, f] of Object.entries({ blanco: "classic_pin", dorado: "golden_pin" })) await sharp(path.join(SN, "04_Pins_and_Lanes/assets", f + ".png")).trim().resize({ height: 168 }).webp(webp).toFile(path.join(OUT, `pino-${k}.webp`));
for (const [k, f] of Object.entries({ chuza: "strike_explosion", spare: "spare_celebration", triple: "turkey_fire" })) await sharp(path.join(SN, "08_Animations_and_VFX/assets", f + ".png")).resize(280, 280).webp(webp).toFile(path.join(OUT, `fx-${k}.webp`));
await sharp(path.join(SN, "11_Promotional_Assets/cover_1920x1080.png")).extract({ left: 330, top: 0, width: 1260, height: 700 }).resize(720, 400).webp({ quality: 80 }).toFile(path.join(OUT, "portada.webp"));
let kb = 0; for (const f of readdirSync(OUT)) kb += statSync(path.join(OUT, f)).size / 1024;
console.log("ok: boliche/img · " + readdirSync(OUT).length + " archivos · " + kb.toFixed(0) + " KB");
