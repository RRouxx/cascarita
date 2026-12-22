// El Camino de La Vitrina: motor de niveles (assets/vitrina-motor.js) y guardado del avance (src/vitrinacamino.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { limpiar, fusionar } from "../src/vitrinacamino.js";

// script clásico (en el navegador queda en window): aquí se carga en este mismo contexto
vm.runInThisContext(readFileSync(new URL("../assets/vitrina-motor.js", import.meta.url), "utf8"));
const M = globalThis.VitrinaMotor;

function cuenta(est) { return est.reduce((k, e) => k + [e.front, e.back, ...(e.mas || [])].reduce((j, f) => j + f.filter(Boolean).length, 0), 0); }

test("cada nivel es el mismo para todos (semilla fija)", () => {
  for (const n of [1, 9, 23, 40]) {
    const a = M.nivel(n), b = M.nivel(n);
    assert.equal(JSON.stringify(a.est), JSON.stringify(b.est), "nivel " + n);
    assert.deepEqual({ ...a.meta }, { ...b.meta });
  }
});

test("los niveles 1–40 están bien armados y tienen salida", () => {
  for (let n = 1; n <= 40; n++) {
    const L = M.nivel(n);
    assert.ok(L, "nivel " + n);
    assert.equal(L.cfg.n, n);
    // 3 de cada artículo, nada más
    const tipos = {};
    for (const e of L.est) for (const f of [e.front, e.back, ...(e.mas || [])]) for (const x of f) if (x) tipos[x] = (tipos[x] || 0) + 1;
    assert.equal(cuenta(L.est), L.cfg.trios * 3, "nivel " + n);
    for (const t in tipos) assert.equal(tipos[t] % 3, 0, "nivel " + n + " " + t);
    // nada regalado ni atascado al arrancar
    assert.ok(!L.est.some(e => e.front[0] && e.front[0] === e.front[1] && e.front[1] === e.front[2]), "trío regalado en " + n);
    assert.ok(!M.atascado(L.est, 0), "atascado de fábrica en " + n);
    // la salida que encontró el solucionador existe y la meta sale de ella
    assert.ok(L.movsSol >= L.cfg.trios, "nivel " + n);
    assert.ok(L.meta.oro > L.movsSol && L.meta.plata > L.meta.oro);
    // los estantes con candado tienen algo que abrir
    for (const e of L.est) if (e.candado) assert.ok(e.front.some(Boolean));
  }
});

test("la dificultad sube: más tríos, más fondo, tapados y candados", () => {
  const c1 = M.config(1), c30 = M.config(30), c60 = M.config(60);
  assert.equal(c1.filas, 2); assert.equal(c1.tapado, 0); assert.equal(c1.candados, 0);
  assert.equal(c30.filas, 3); assert.ok(c30.tapado > 0); assert.equal(c30.candados, 1);
  assert.equal(c60.candados, 2);
  const prom = (a, b) => { let s = 0; for (let n = a; n <= b; n++) s += M.config(n).trios; return s / (b - a + 1); };
  assert.ok(prom(1, 9) < prom(41, 49) && prom(41, 49) < prom(81, 89));
  assert.ok(M.config(10).jefe && M.config(20).jefe && !M.config(11).jefe);
  assert.ok(M.config(10).trios > M.config(9).trios);
  assert.equal(M.config(1).nombreCap, "La tienda del barrio");
  assert.equal(M.config(101).nombreCap, "La tienda del barrio 2");
});

test("las reglas: el frente avanza con lo de atrás, el candado bloquea, el trío limpia", () => {
  const est = [
    { front: ["⚽", null, "🏆"], back: ["🏆", "⚽", null], mas: [["🏆", null, null]], candado: 0 },
    { front: ["⚽", "⚽", null], back: ["🧤", null, null], mas: [[null, null, null]], candado: 0 },
    { front: ["🧤", "🧤", null], back: [null, null, null], mas: [[null, null, null]], candado: 2 },
  ];
  M.promover(est[0]);
  assert.deepEqual(est[0].front, ["⚽", "⚽", "🏆"]);
  assert.deepEqual(est[0].back, ["🏆", null, null]);
  assert.deepEqual(est[0].mas[0], ["🏆", null, null]);
  // con candado (2 tríos), el estante 2 no es origen ni destino
  assert.ok(M.movidas(est, 0).every(([i, , j]) => i !== 2 && j !== 2));
  assert.ok(M.movidas(est, 2).some(([i]) => i === 2));
  // ⚽ del estante 0 al hueco del 1: trío, se limpia y avanza lo de atrás
  const hechos = M.aplicar(est, [0, 0, 1], 0);
  assert.equal(hechos, 1);
  assert.deepEqual(est[1].front, ["🧤", null, null]);
  assert.deepEqual(est[0].front, ["🏆", "⚽", "🏆"]);
  assert.deepEqual(est[0].back, ["🏆", null, null]);
  assert.ok(M.vacio([{ front: [null, null, null], back: [null, null, null] }]));
});

test("cada nivel se arma rápido (presupuesto del teléfono)", () => {
  let peor = 0;
  for (const n of [5, 15, 35, 55, 75, 95]) { const t = Date.now(); M.nivel(n); peor = Math.max(peor, Date.now() - t); }
  assert.ok(peor < 5000, "peor " + peor + " ms");
});

test("guardado del avance: limpiar rechaza basura", () => {
  assert.deepEqual(limpiar({ nivel: 12, estrellas: "3321" }), { nivel: 12, estrellas: "3321" });
  assert.equal(limpiar({ nivel: 0, estrellas: "" }), null);
  assert.equal(limpiar({ nivel: 5, estrellas: "34" }), null);
  assert.equal(limpiar({ nivel: "x" }), null);
  assert.equal(limpiar(null), null);
  assert.deepEqual(limpiar({ nivel: 3.7 }), { nivel: 3, estrellas: "" });
});

test("guardado del avance: fusionar nunca baja", () => {
  assert.deepEqual(fusionar({ nivel: 8, estrellas: "3312" }, { nivel: 5, estrellas: "1233" }), { nivel: 8, estrellas: "3333" });
  assert.deepEqual(fusionar(null, { nivel: 2, estrellas: "3" }), { nivel: 2, estrellas: "3" });
  assert.deepEqual(fusionar({ nivel: 4, estrellas: "321" }, { nivel: 4, estrellas: "32100" }), { nivel: 4, estrellas: "321" });
});

test("la ruta del solucionador, jugada con las reglas de la página, vacía la vitrina", () => {
  for (const n of [1, 12, 27, 52]) {
    const L = M.nivel(n);
    const sol = M.resolver(L.est, { ancho: 96 });
    assert.ok(sol.ok, "nivel " + n);
    const est = M.clonar(L.est);
    let trios = 0;
    for (const mv of sol.ruta) {
      assert.ok(M.movidas(est, trios).some(m => m[0] === mv[0] && m[1] === mv[1] && m[2] === mv[2]), "movida ilegal en " + n);
      trios += M.aplicar(est, mv, trios);
    }
    assert.ok(M.vacio(est), "nivel " + n + " no quedó vacío");
    assert.equal(trios, L.cfg.trios);
  }
});
