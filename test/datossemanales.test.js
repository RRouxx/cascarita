import test from "node:test";
import assert from "node:assert/strict";
import { proximoVigente, rutaDatos, esSemanal } from "../src/datossemanales.js";
import { revisar, diaSiguiente, hoyMX } from "../scripts/datos-semanales.mjs";
import { mapaServidor, armarPool, precioDe } from "../scripts/build-manager.mjs";

test("el próximo entra a la medianoche de DESDE, ni antes ni después", () => {
  assert.equal(proximoVigente("2026-12-21", "2026-12-22"), false);
  assert.equal(proximoVigente("2026-12-22", "2026-12-22"), true);
  assert.equal(proximoVigente("2027-01-05", "2026-12-22"), true);
  assert.equal(proximoVigente("2026-12-22", null), false);
});

test("solo los archivos semanales se redirigen a data/proximo", () => {
  assert.equal(rutaDatos("/data/jugadores.js", "2026-12-22", "2026-12-22"), "/data/proximo/jugadores.js");
  assert.equal(rutaDatos("/data/manager-pool.js", "2026-12-23", "2026-12-22"), "/data/proximo/manager-pool.js");
  assert.equal(rutaDatos("/data/jugadores.js", "2026-12-21", "2026-12-22"), null);
  assert.equal(rutaDatos("/data/clubes.js", "2026-12-23", "2026-12-22"), null);
  assert.equal(rutaDatos("/data/jugadores_global.js", "2026-12-23", "2026-12-22"), null);
  assert.ok(esSemanal("/data/jugadores.json"));
});

test("fechas en hora de México", () => {
  assert.equal(diaSiguiente("2026-12-31"), "2027-01-01");
  assert.equal(hoyMX(new Date("2026-12-22T05:30:00Z")), "2026-12-21");   // 23:30 CDMX
  assert.equal(hoyMX(new Date("2026-12-22T06:30:00Z")), "2026-12-22");   // 00:30 CDMX
});

const jug = (id, abbr, partidos = 10) => ({ id: String(id), nombre: "J" + id, equipo: abbr, abbr, pos: "MED", partidos, goles: 1, titular: true, edad: 25 });
function lote(nEquipos, porEquipo, conStats = 1) {
  const jugadores = []; const _porEquipo = {}; let id = 1;
  for (let e = 0; e < nEquipos; e++) {
    const a = "E" + e; _porEquipo[a] = porEquipo;
    for (let i = 0; i < porEquipo; i++) jugadores.push(jug(id++, a, Math.random() < conStats ? 10 : null));
  }
  return { jugadores, _porEquipo };
}

test("revisar acepta datos sanos y rechaza los incompletos", () => {
  assert.deepEqual(revisar(lote(18, 30), null), []);
  assert.ok(revisar(lote(12, 30), null).some(f => /equipos/.test(f)));
  assert.ok(revisar(lote(18, 10), null).some(f => /menos de 15/.test(f)));
  assert.ok(revisar(lote(18, 30, 0), null).some(f => /estadísticas/.test(f)));
  const vigente = { jugadores: lote(18, 30).jugadores.map(j => ({ ...j, id: "v" + j.id })) };
  assert.ok(revisar(lote(18, 30), vigente).some(f => /desaparecen/.test(f)));
});

test("quien sale del pool se conserva con fuera:1 (puntúa, no se elige)", () => {
  const cliente = armarPool({ jugadores: [jug(1, "AME"), jug(2, "GDL")] });
  const anterior = { "1": { abbr: "AME", pos: "MED", precio: 7 }, "9": { abbr: "TOL", pos: "DEL", precio: 9 } };
  const m = mapaServidor(cliente, anterior);
  assert.equal(m["9"].fuera, 1);
  assert.equal(m["9"].precio, 9);
  assert.equal(m["1"].fuera, undefined);
  assert.equal(m["1"].precio, precioDe(jug(1, "AME")));   // el precio nuevo manda
  assert.equal(Object.keys(m).length, 3);
});

import { __test as W } from "../src/index.js";
test("ESPN por meses: los meses que cubren un rango", () => {
  assert.deepEqual(W.mesesEntre("20261230", "20270102"), ["202612", "202701"]);
  assert.deepEqual(W.mesesEntre("20261005", "20261010"), ["202610"]);
  assert.equal(W.mesesEntre("20200101", "20291231").length, 24);   // tope
});

test("Mini-manager: un jugador con dos partidos en la jornada suma ambos", () => {
  const p1 = { evento: "1", jugo: true, titular: true, goles: 1, asis: 0, ownGoals: 0, amarillas: 0, rojas: 0, saves: 0, concedidosEquipo: 0 };
  const p2 = { evento: "2", jugo: true, titular: false, goles: 0, asis: 1, ownGoals: 0, amarillas: 1, rojas: 0, saves: 0, concedidosEquipo: 2 };
  const a = W.puntosJugador("DEF", p1).pts, b = W.puntosJugador("DEF", p2).pts;
  assert.equal(a, 2 + 6 + 4);
  assert.equal(W.puntosJugador("DEF", { multi: [p1, p2] }).pts, a + b);
  assert.equal(W.puntuarEquipo(["x"], "x", { x: { multi: [p1, p2] } }).total, 0);   // fuera del pool no puntúa
});

test("Mini-manager entre torneos: próxima, última y día en que se abre", () => {
  const cal = ["2026-12-10", "2026-12-13", "2027-01-08", "2027-01-09"];
  assert.deepEqual(W.proximaYUltima(cal, "2026-12-21"), { proxima: "2027-01-08", ultima: "2026-12-13", abre: "2026-12-27" });
  assert.deepEqual(W.proximaYUltima([], "2026-12-21"), { proxima: null, ultima: null, abre: null });
  const pool = { a: { pos: "DEL", abbr: "AME", precio: 9 }, b: { pos: "POR", abbr: "TOL", precio: 5 } };
  const st = { jugo: true, titular: true, goles: 2, asis: 0, ownGoals: 0, amarillas: 0, rojas: 0, saves: 0, concedidosEquipo: 1 };
  const m = W.mejoresDe({ a: st, b: { ...st, goles: 0 }, z: st }, pool);
  assert.deepEqual(m.map(x => x.id), ["a", "b"]);
  assert.equal(m[0].pts, 2 + 8);
});
