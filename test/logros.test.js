// Pruebas del motor de logros (lógica pura). Correr: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { LOGROS, RAREZAS, NIVELES, ARTES, resumir, evaluar, nivelDe, puntosDe, fichaLogro } from "../src/logros.js";

const fila = (juego, fecha, puntaje = 0, gano = 0, hora = "18:00:00") => ({ juego, fecha, puntaje, gano, creado: fecha + " " + hora });
const tiene = (d, id) => evaluar(d).find(x => x.id === id).ok;

test("catálogo: ids únicos, rareza válida, arte único y archivo generado", () => {
  const ids = LOGROS.map(l => l.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const l of LOGROS) {
    assert.ok(RAREZAS[l.rareza], l.id + " rareza");
    assert.ok(l.meta > 0, l.id + " meta");
  }
  const artes = LOGROS.map(l => l.arte);
  assert.equal(new Set(artes).size, artes.length, "cada logro con su insignia");
  for (const a of ARTES) assert.ok(existsSync(new URL("../assets/logros/" + a + ".webp", import.meta.url)), "falta assets/logros/" + a + ".webp");
});

test("racha: cuenta días seguidos por fecha, sin importar el juego", () => {
  const d = resumir([
    fila("wordle", "2026-12-01"), fila("trivia", "2026-12-02"), fila("wordle", "2026-12-03"),
    fila("wordle", "2026-12-05"), fila("wordle", "2026-12-06"),
  ]);
  assert.equal(d.mejorRacha, 3);
  assert.equal(d.dias, 5);
  assert.ok(tiene(d, "racha-3"));
  assert.ok(!tiene(d, "racha-7"));
});

test("racha cruza fin de mes y de año", () => {
  const d = resumir([fila("wordle", "2026-12-30"), fila("wordle", "2026-12-31"), fila("wordle", "2027-01-01")]);
  assert.equal(d.mejorRacha, 3);
});

test("¿Quién es?: 80 (3 intentos) cuenta, 70 no; 100 es a la primera; perder no cuenta", () => {
  assert.ok(tiene(resumir([fila("wordle", "2026-12-01", 80, 1)]), "ojo-de-scout"));
  assert.ok(!tiene(resumir([fila("wordle", "2026-12-01", 70, 1)]), "ojo-de-scout"));
  assert.ok(!tiene(resumir([fila("wordle", "2026-12-01", 90, 0)]), "ojo-de-scout"));
  assert.ok(tiene(resumir([fila("contexto", "2026-12-01", 100, 1)]), "a-la-primera"));
  assert.ok(!tiene(resumir([fila("contexto", "2026-12-01", 90, 1)]), "a-la-primera"));
});

test("juegos distintos y máximo en un día", () => {
  const juegos = ["wordle", "trivia", "banderas", "escudos", "memorama"];
  const d = resumir(juegos.map(j => fila(j, "2026-12-10")));
  assert.equal(d.juegos, 5);
  assert.equal(d.maxDia, 5);
  assert.ok(tiene(d, "multiusos") && tiene(d, "dia-completo") && !tiene(d, "maraton"));
});

test("hora CDMX (UTC−6): 05:30 UTC es 23:30 del día anterior → no es búho; 07:00 UTC = 01:00 sí", () => {
  assert.ok(!tiene(resumir([fila("wordle", "2026-12-01", 0, 0, "05:30:00")]), "buho"));
  assert.ok(tiene(resumir([fila("wordle", "2026-12-01", 0, 0, "07:00:00")]), "buho"));
  assert.ok(tiene(resumir([fila("wordle", "2026-12-01", 0, 0, "12:00:00")]), "madrugador"));   // 06:00 CDMX
});

test("fin de semana: sábado + domingo siguiente (no domingo + lunes)", () => {
  assert.ok(tiene(resumir([fila("wordle", "2026-12-19"), fila("wordle", "2026-12-20")]), "fin-de-semana"));   // sáb 19 + dom 20
  assert.ok(!tiene(resumir([fila("wordle", "2026-12-20"), fila("wordle", "2026-12-21")]), "fin-de-semana"));
});

test("extras: quiniela, fantasy, toques, perfil", () => {
  const d = resumir([], { predicciones: 12, gruposCreados: 1, jornadas: 5, toques: 2e9, perfil: { usuario: "Roge", avatar: "bote", club: "227" } });
  for (const id of ["quinielero", "capitan", "fantasy-5", "toques-1m", "toques-1b", "con-camiseta"]) assert.ok(tiene(d, id), id);
  assert.ok(!tiene(d, "pronosticador") && !tiene(d, "toques-1t") && !tiene(d, "primer-partido"));
});

test("sin datos: nada desbloqueado y no truena", () => {
  const d = resumir([], {});
  assert.equal(evaluar(d).filter(x => x.ok).length, 0);
});

test("niveles y puntos", () => {
  assert.equal(nivelDe(0).id, "novato");
  assert.equal(nivelDe(39).id, "novato");
  assert.equal(nivelDe(40).id, "promesa");
  assert.equal(nivelDe(5000).id, "leyenda");
  assert.equal(nivelDe(5000).siguiente, null);
  assert.equal(puntosDe(["primer-partido", "racha-30", "no-existe"]), RAREZAS.comun.pts + RAREZAS.legendario.pts);
  assert.ok(NIVELES.every((n, i) => i === 0 || n.desde > NIVELES[i - 1].desde));
});

test("secretos no desbloqueados no revelan nombre ni insignia", () => {
  const l = LOGROS.find(x => x.id === "buho");
  const f = fichaLogro(l, false);
  assert.equal(f.nombre, "???");
  assert.equal(f.arte, null);
  assert.equal(fichaLogro(l, true).nombre, "Búho");
});
