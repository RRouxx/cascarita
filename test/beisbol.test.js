// Motor del Béisbol: lanzamientos, batazos, vuelo y puntos. node --test test/*.test.js
import test from "node:test";
import assert from "node:assert/strict";
import "../beisbol/motor.js";
const B = globalThis.Beisbol;
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const buena = { tipo: "recta", lado: 1, mala: -1, oro: false }, mala = { ...buena, mala: 0 };

test("el guion del día: mismo azar, mismos lanzamientos; 12 buenos y las malas bien repartidas", () => {
  for (const c of B.CONDICIONES) for (let s = 1; s < 60; s++) {
    const a = B.guion(rng(s * 991), c); assert.deepEqual(a, B.guion(rng(s * 991), c));
    const ok = a.filter(g => g.mala < 0); assert.equal(ok.length, B.TURNOS); assert.equal(a.length, B.TURNOS + c.malas);
    ok.forEach((g, i) => assert.equal(g.oro, i % 4 === 3));
    assert.ok(a[0].mala < 0 && a.at(-1).mala < 0, "ni la primera ni la última son malas");
    a.forEach((g, i) => { if (i && g.mala >= 0) assert.ok(a[i - 1].mala < 0, "nunca dos malas seguidas"); assert.ok(!(g.mala >= 0 && g.oro)); assert.ok(B.TIPOS[g.tipo] && B.MALAS[g.mala] !== undefined || g.mala === -1); });
  }
});
test("toda bola buena llega al aro; las malas se notan antes de llegar", () => {
  for (const c of B.CONDICIONES) for (const tipo of Object.keys(B.TIPOS)) for (const lado of [-1, 1]) {
    const g = { ...buena, tipo, lado }, f = B.bola(g, 1, c); assert.ok(Math.hypot(f.x - B.PLATO.x, f.y - B.PLATO.y) < 1e-6);
    let ant = 0; for (let u = 0; u <= 1; u += .05) { const b = B.bola(g, u, c); assert.ok(b.r >= ant); ant = b.r; assert.ok(b.x > 90 && b.x < 340 && b.y > 200 && b.y < 360); }
    for (let m = 0; m < B.MALAS.length; m++) {
      const q = B.bola({ ...g, mala: m }, 1, c); assert.ok(Math.hypot(q.x - B.PLATO.x, q.y - B.PLATO.y) > 65);
      const a = B.bola({ ...g, mala: m }, .6, c), b = B.bola(g, .6, c); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 24, "a medio camino ya se separó");
    }
  }
});
test("mientras más justo el toque, más lejos; pronto a la izquierda y tarde a la derecha", () => {
  let ant = 999; for (let e = 0; e <= B.FOUL; e += .005) { const a = B.batazo(-e, buena), b = B.batazo(e, buena); assert.equal(a.metros, b.metros); assert.ok(a.metros <= ant); ant = a.metros; if (e) assert.ok(a.ang < 0 && b.ang > 0); }
  assert.equal(B.batazo(0, buena).tipo, "fuera"); assert.equal(B.batazo(.03, buena).tipo, "jonron"); assert.equal(B.batazo(-.055, buena).tipo, "barda"); assert.equal(B.batazo(.095, buena).tipo, "hit");
  assert.equal(B.batazo(.12, buena).tipo, "foul"); assert.equal(B.batazo(-.3, buena).tipo, "aire"); assert.equal(B.batazo(null, buena).tipo, "cantado");
  assert.equal(B.batazo(null, mala).tipo, "ojo"); assert.equal(B.batazo(0, mala).tipo, "aire");
});
test("jonrón = la bola pasa la barda dibujada; lo demás se queda adentro", () => {
  for (let e = -.1; e <= .1; e += .002) { const r = B.batazo(e, buena); if (r.tipo === "fuera") assert.ok(r.metros > 139); else assert.equal(r.tipo === "jonron", 140 - 540 * Math.abs(e) >= B.barda(r.ang)); }
  assert.equal(B.barda(0), 122); assert.equal(B.barda(45), 100); assert.equal(B.barda(-45), 100);
});
test("todos los vuelos terminan y no se salen de la vida real", () => {
  for (let e = -.149; e <= .149; e += .004) { const r = B.batazo(e, buena); let t = 0, v; do { t += 1 / 120; v = B.vuelo(r, t); assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && v.r >= 4); } while (!v.fin && t < 5); assert.ok(t > .4 && t < 2.6, r.tipo + " " + t); }
});
test("puntos: doradas, racha y buen ojo", () => {
  const o = (racha, oro) => ({ racha, oro: !!oro }), t = tipo => ({ tipo });
  assert.equal(B.puntosDe(t("jonron"), o(1)), 40); assert.equal(B.puntosDe(t("fuera"), o(2)), 55); assert.equal(B.puntosDe(t("jonron"), o(3)), 55); assert.equal(B.puntosDe(t("fuera"), o(4, true)), 140);
  assert.equal(B.puntosDe(t("barda"), o(0, true)), 30); assert.equal(B.puntosDe(t("hit"), o(5)), 8); assert.equal(B.puntosDe(t("ojo"), o(5)), 10);
  for (const x of ["foul", "aire", "cantado"]) assert.equal(B.puntosDe(t(x), o(0, true)), 0);
  assert.equal(B.puntaje(1300), 1000); assert.equal(B.puntaje(640), 640);
});
