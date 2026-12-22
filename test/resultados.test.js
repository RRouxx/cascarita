// Guardado de resultados: tope por juego (src/index.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { __test } from "../src/index.js";

test("Contragolpe ya no se recorta a 1000; los demás siguen en 1000", () => {
  assert.equal(__test.topeDe("contragolpe"), 5000);
  for (const j of ["penales", "tiro", "vitrina", "dt", "memorama"]) assert.equal(__test.topeDe(j), 1000);
});
