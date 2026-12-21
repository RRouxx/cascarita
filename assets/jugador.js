/* Cascarita — jugadores dibujados: el muñeco del paquete DT teñido con los colores del club, la piel y el pelo.
   Uso: CasJugador.html({ id, pos, a, b, pose }) → '<cas-jugador …>'. a/b: playera y medias ("" deja el uniforme original).
   El arte sale de scripts/build-dt.mjs (dt/img/jugador.webp + jugador-mapa.png). El DT trae su propia copia (dt-jugador). */
(function () {
  "use strict";
  var PIELES = ["#f8d2a4", "#e8b57f", "#c98d55", "#9a6532", "#714722"];
  var PELOS = ["#2b211c", "#4a3524", "#84592f", "#1d1b1f", "#77787c", "#b0702c"];
  var CUADRO = { quieto: 0, corre1: 1, corre2: 2, corre3: 3, carga: 4, tira: 5, festeja: 6, portero: 7, mueve: 8, lanza1: 9, lanza2: 10, atrapa: 11 };
  var ARTE = { hoja: new Image(), mapa: new Image(), listos: 0, datos: null, tenidos: {}, espera: [] };
  ARTE.hoja.onload = ARTE.mapa.onload = function () {
    if (++ARTE.listos < 2) return;
    var c = document.createElement("canvas"); c.width = 896; c.height = 256;
    var x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(ARTE.mapa, 0, 0); ARTE.datos = { mapa: x.getImageData(0, 0, 896, 256).data };
    x.clearRect(0, 0, 896, 256); x.drawImage(ARTE.hoja, 0, 0); ARTE.datos.hoja = x.getImageData(0, 0, 896, 256).data;
    ARTE.espera.splice(0).forEach(function (e) { e.pinta(); });
  };
  ARTE.hoja.src = "/dt/img/jugador.webp"; ARTE.mapa.src = "/dt/img/jugador-mapa.png";
  function rgb(h) { return [1, 3, 5].map(function (i) { return Math.max(30, parseInt(h.substr(i, 2), 16)); }); }
  function tenido(n, playera, medias, piel, pelo) {
    var k = [n, playera, medias, piel, pelo].join("|"); if (ARTE.tenidos[k]) return ARTE.tenidos[k];
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var x = c.getContext("2d"), im = x.createImageData(128, 128), ox = (n % 7) * 128, oy = Math.floor(n / 7) * 128, por = n >= 7;
    var tintas = [null, playera && rgb(playera), medias && rgb(medias), rgb(piel), rgb(pelo)], base = [0, por ? 246 : 126, por ? 246 : 126, 246, 140], H = ARTE.datos.hoja, M = ARTE.datos.mapa;
    for (var y = 0; y < 128; y++) for (var u = 0; u < 128; u++) {
      var o = ((oy + y) * 896 + ox + u) * 4, d = (y * 128 + u) * 4, q = Math.round(M[o] / 50), t = tintas[q];
      var luz = t ? Math.min(1.35, Math.max(H[o], H[o + 1], H[o + 2]) / base[q]) : 1;
      for (var i = 0; i < 3; i++) im.data[d + i] = t ? t[i] * luz : H[o + i];
      im.data[d + 3] = H[o + 3];
    }
    x.putImageData(im, 0, 0);
    return ARTE.tenidos[k] = c;
  }
  customElements.define("cas-jugador", class extends HTMLElement {
    static get observedAttributes() { return ["pose"]; }
    connectedCallback() { if (!this.firstChild) { var c = document.createElement("canvas"); c.width = c.height = 128; this.appendChild(c); } this.pinta(); }
    attributeChangedCallback() { if (this.firstChild) this.pinta(); }
    pinta() {
      if (!ARTE.datos) { if (ARTE.espera.indexOf(this) < 0) ARTE.espera.push(this); return; }
      var a = this.dataset, x = this.firstChild.getContext("2d"); x.clearRect(0, 0, 128, 128);
      x.drawImage(tenido(CUADRO[this.getAttribute("pose")] || 0, a.a, a.b, a.piel, a.pelo), 0, 0);
    }
  });
  // La piel y el pelo salen siempre iguales para el mismo jugador (por su id)
  window.CasJugador = {
    html: function (o) {
      var h = Number(o.id) || 7, por = o.pos === "POR";
      return '<cas-jugador aria-hidden="true" pose="' + (o.pose || (por ? "portero" : "quieto")) + '" data-a="' + (o.a || "") + '" data-b="' + (o.b || "") +
        '" data-piel="' + PIELES[h % PIELES.length] + '" data-pelo="' + PELOS[Math.floor(h / 7) % PELOS.length] + '"></cas-jugador>';
    }
  };
})();
