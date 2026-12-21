// Motor del Boliche: física determinista y puntaje de boliche. node --test test/*.test.js
import test from "node:test";
import assert from "node:assert/strict";
import "../boliche/motor.js";
const B = globalThis.Boliche;
const jugar = (n, tiros) => { const g = B.partida(n); tiros.forEach(k => B.anotar(g, k)); return g; };

test("puntaje: partidas conocidas de 10 cuadros", () => {
  assert.equal(B.total(jugar(10, Array(12).fill(10))), 300);
  assert.equal(B.total(jugar(10, Array(21).fill(5))), 150);
  assert.equal(B.total(jugar(10, Array(20).fill(4))), 80);
  assert.equal(B.total(jugar(10, [10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1])), 167);
});
test("puntaje: la partida corta de 5 cuadros llega a 150", () => {
  const g = jugar(5, Array(7).fill(10));
  assert.ok(g.fin); assert.equal(B.total(g), 150); assert.equal(B.maximo(5), 150);
  assert.equal(B.puntaje(150, 5, 5), 1000); assert.equal(B.puntaje(0, 5, 0), 0); assert.equal(B.puntaje(300, 10, 10), 1000);
});
test("la hoja no enseña un acumulado que todavía puede cambiar", () => {
  assert.deepEqual(B.tabla(jugar(5, [10, 3])).map(c => c.acumulado), [null, null]);
  assert.deepEqual(B.tabla(jugar(5, [10, 3, 4])).map(c => c.acumulado), [17, 24, null]);
  assert.deepEqual(B.tabla(jugar(5, [6, 4])).map(c => c.acumulado), [null, null]);
});
test("último cuadro: tiros extra y pinos parados", () => {
  const base = [0, 0, 0, 0, 0, 0, 0, 0];
  const g = jugar(5, base.concat([10])); assert.equal(B.parados(g), 10);
  B.anotar(g, 4); assert.equal(B.parados(g), 6); B.anotar(g, 6); assert.ok(g.fin);
  assert.deepEqual(B.simbolos([10, 4, 6], true), ["X", "4", "/"]);
  assert.deepEqual(B.simbolos([7, 3, 10], true), ["7", "/", "X"]);
  assert.equal(jugar(5, base.concat([3, 4])).fin, true);
  assert.equal(B.parados(jugar(5, base.concat([3, 7]))), 10);
});
test("no acepta tiros imposibles", () => {
  assert.throws(() => jugar(5, [7, 4])); assert.throws(() => jugar(5, [11])); assert.throws(() => jugar(5, [2.5]));
  assert.throws(() => B.anotar(jugar(5, Array(7).fill(10)), 1));
});
test("física: el mismo tiro da siempre lo mismo y las cuentas cuadran", () => {
  for (const c of B.CONDICIONES) for (let i = 0; i < 25; i++) {
    const o = { x: -.35 + i * .029, destino: Math.sin(i) * .5, fuerza: i / 24, efecto: Math.cos(i * 2) };
    const a = B.simular(B.acomodar(), c, 1, o), b = B.simular(B.acomodar(), c, 1, o);
    assert.deepEqual(a, b); assert.equal(a.tirados + a.quedan.length, 10);
    if (a.canal) assert.equal(a.tirados, 0);
  }
});
test("física: al centro tira muchos, a la orilla pocos y muy abierto se va al canal", () => {
  const neon = B.CONDICIONES[0], t = d => B.simular(B.acomodar(), neon, 1, { x: 0, destino: d, fuerza: .6, efecto: 0 });
  assert.ok(t(.05).tirados >= 9); assert.ok(t(.5).tirados <= 3); assert.equal(t(.9).canal, true);
  assert.equal(t(.2).tirados, t(-.2).tirados, "la pista es pareja de los dos lados");
});
test("toda pista se puede ganar: hay tiros de chuza en las 5", () => {
  for (const c of B.CONDICIONES) {
    let chuzas = 0;
    for (let d = -.8; d <= .8; d += .01) if (B.simular(B.acomodar(), c, 1, { x: 0, destino: d, fuerza: .6, efecto: 0 }).tirados === 10) chuzas++;
    assert.ok(chuzas >= 5, c.id + ": " + chuzas);
  }
});
