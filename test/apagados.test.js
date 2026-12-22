// Interruptor de juegos apagados (src/apagados.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { APAGADOS, rutaApagada, sitemapSinApagados, selectoresApagados, avisoApagados } from "../src/apagados.js";

test("rutas: la página y lo que cuelga de un juego apagado; nada más", () => {
  const k = APAGADOS[0];
  assert.equal(rutaApagada(`/${k}/`), k);
  assert.equal(rutaApagada(`/${k}`), k);
  assert.equal(rutaApagada(`/${k}/index.html`), k);
  assert.equal(rutaApagada(`/${k}/img/x.webp`), k);
  assert.equal(rutaApagada(`/assets/portadas/${k}.webp`), null);
  assert.equal(rutaApagada("/wordle/"), null);
  assert.equal(rutaApagada("/"), null);
  assert.equal(rutaApagada(`/${k}x/`), null);
});

test("sitemap: quita solo las <url> de los apagados", () => {
  const url = p => `  <url><loc>https://cascaritas.com.mx${p}</loc><lastmod>2026-07-30</lastmod><priority>0.8</priority></url>\n`;
  const xml = `<?xml version="1.0"?>\n<urlset>\n${url("/")}${url(`/${APAGADOS[0]}/`)}${url("/wordle/")}</urlset>\n`;
  const out = sitemapSinApagados(xml);
  assert.ok(!out.includes(`/${APAGADOS[0]}/`));
  assert.ok(out.includes("/wordle/") && out.includes("cascaritas.com.mx/</loc>") && out.includes("</urlset>"));
});

test("selectores y aviso", () => {
  const s = selectoresApagados();
  for (const k of APAGADOS) assert.ok(s.includes(`[data-juego="${k}"]`) && s.includes(`a.j[href="${k}/"]`));
  assert.match(avisoApagados(), /^<script>window\.CASCARITA_APAGADOS=\[.*\];<\/script>$/);
});
