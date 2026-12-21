// Motor del Básquet: física determinista, zona de tiro y puntos. node --test test/*.test.js
import test from "node:test";
import assert from "node:assert/strict";
import "../basquet/motor.js";
const B = globalThis.Basquet, DUELA = B.CONDICIONES[0];
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test("el mismo tiro da siempre lo mismo", () => {
  for (const c of B.CONDICIONES) for (let i = 0; i < 20; i++) assert.deepEqual(B.simular(64, i / 20, c, .5), B.simular(64, i / 20, c, .5));
});
test("la zona verde dice la verdad: todo lo que marca limpio entra limpio (sin viento)", () => {
  for (const c of B.CONDICIONES) for (const x of B.LUGARES) {
    const z = B.zona(x, c), k = z.limpia;
    assert.ok(z.entra[0] <= k[0] && z.entra[1] >= k[1]);
    for (let i = 0; i <= 8; i++) { const p = k[0] + (k[1] - k[0]) * i / 8; assert.ok(B.simular(x, p, Object.assign({}, c, { viento: 0 }), 0).limpia, c.id + " " + x + " " + p); }
    const ms = (k[1] - k[0]) * B.CARGA / (c.vel || 1) * 1000; assert.ok(ms >= 20 && ms <= 130, "ventana humana: " + ms);
  }
});
test("de más lejos hay que cargar más, y la ventana es más chica", () => {
  const z = B.LUGARES.map(x => B.zona(x, DUELA).limpia);
  for (let i = 1; i < z.length; i++) { assert.ok(z[i][0] < z[i - 1][0]); assert.ok(z[i][1] - z[i][0] >= z[i - 1][1] - z[i - 1][0]); }
});
test("sin fuerza se queda corta y el viento mueve el tiro", () => {
  assert.equal(B.simular(28, 0, DUELA, 0).dentro, false);
  const az = B.CONDICIONES.find(c => c.id === "azotea"), k = B.zona(28, az).limpia, p = (k[0] + k[1]) / 2;
  assert.ok(B.simular(28, p, az, 0).limpia); assert.ok(!B.simular(28, p, az, 1).limpia); assert.ok(!B.simular(28, p, az, -1).limpia);
});
test("la barra sube, llega a 1 y baja", () => {
  assert.equal(B.barra(0, DUELA), 0); assert.ok(Math.abs(B.barra(B.CARGA, DUELA) - 1) < 1e-9);
  assert.ok(Math.abs(B.barra(B.CARGA * 1.5, DUELA) - .5) < 1e-9); assert.ok(B.barra(.4, B.CONDICIONES[3]) > B.barra(.4, DUELA));
});
test("puntos: de 2, de 3, limpia, dorado, en llamas y chicharra", () => {
  const no = { dentro: false }, si = { dentro: true, limpia: false }, li = { dentro: true, limpia: true }, o = (x, m) => Object.assign({ x, oro: false, racha: 0, chicharra: false }, m);
  assert.equal(B.puntosDe(no, o(28, { oro: true })), 0); assert.equal(B.puntosDe(si, o(148)), 2); assert.equal(B.puntosDe(si, o(28)), 3);
  assert.equal(B.puntosDe(li, o(28)), 4); assert.equal(B.puntosDe(li, o(28), B.CONDICIONES[2]), 5);
  assert.equal(B.puntosDe(si, o(148, { oro: true })), 4); assert.equal(B.puntosDe(si, o(148, { racha: 2 })), 2); assert.equal(B.puntosDe(si, o(148, { racha: 3 })), 4);
  assert.equal(B.puntosDe(li, o(28, { oro: true, racha: 5, chicharra: true })), 16); assert.equal(B.puntaje(500), 1000); assert.equal(B.puntaje(100), 700);
});
test("el guion del día: mismo azar, mismos tiros; sin repetir lugar; dorado cada 5", () => {
  const a = B.guion(rng(7), 60), b = B.guion(rng(7), 60); assert.deepEqual(a, b); assert.equal(a.length, 60);
  a.forEach((t, i) => { if (i) assert.notEqual(t.x, a[i - 1].x); assert.equal(t.oro, i % 5 === 4); assert.ok(Math.abs(t.viento) >= .35 && Math.abs(t.viento) <= 1); });
});
