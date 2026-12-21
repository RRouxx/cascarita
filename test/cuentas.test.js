// Nombres reservados: nadie se los queda, salvo el admin con correo confirmado. node --test test/*.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { validarUsuario, RESERVADOS } from "../src/cuentas.js";

test("los nombres reservados se rechazan, con mayúsculas o guiones bajos", () => {
  for (const u of ["RRoux", "r_roux", "Admin", "a_d_m_i_n", "ElCascara"]) assert.equal(validarUsuario(u).ok, false, u);
  assert.ok(RESERVADOS.includes("rroux"));
});
test("el dueño sí puede usar su nombre, pero no saltarse las demás reglas", () => {
  assert.deepEqual(validarUsuario("RRoux", true), { ok: true, usuario: "RRoux", llave: "rroux" });
  assert.equal(validarUsuario("a", true).ok, false); assert.equal(validarUsuario("con espacio", true).ok, false);
});
test("un nombre normal pasa", () => assert.equal(validarUsuario("Chiva_Mayor").ok, true));
