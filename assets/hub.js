/* ============================================================
   Cascarita — utilidades compartidas por todos los juegos
   - Reto "del día" determinista (todos ven el mismo cada día)
   - Rachas y estado en localStorage
   - Normalización de texto para búsquedas
   ============================================================ */

window.Cascarita = (function () {

  // Fecha local YYYY-MM-DD (el "día" corta a medianoche local, como Wordle)
  function fechaHoy() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  }

  // Número de día desde el lanzamiento (para el "#123" al compartir)
  function numeroDia() {
    const epoca = Date.UTC(2026, 0, 1); // 1 ene 2026
    const h = new Date();
    const hoy = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
    return Math.floor((hoy - epoca) / 86400000);
  }

  // Hash determinista de un string -> entero (xmur3)
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }

  // PRNG determinista (mulberry32)
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Índice determinista del día en [0, n) para un juego dado
  // Juegos apagados (los decide el servidor en src/apagados.js y los avisa en window.CASCARITA_APAGADOS)
  function apagado(k) { return (window.CASCARITA_APAGADOS || []).includes(k); }

  function indiceDelDia(n, sufijo) {
    const semilla = xmur3(fechaHoy() + "|" + (sufijo || ""))();
    return mulberry32(semilla)() * n | 0;
  }

  // Generador de aleatorios del día (mismo stream para todos hoy). Úsalo para armar
  // retos deterministas con varias tiradas: const r = rngDelDia("trivia"); r(); r(); ...
  function rngDelDia(sufijo) {
    return mulberry32(xmur3(fechaHoy() + "|" + (sufijo || ""))());
  }

  // ---- Estado en localStorage (namespaced) ----
  function cargar(clave, porDefecto) {
    try {
      const v = localStorage.getItem("cascarita:" + clave);
      return v == null ? porDefecto : JSON.parse(v);
    } catch (e) { return porDefecto; }
  }
  function guardar(clave, valor) {
    try { localStorage.setItem("cascarita:" + clave, JSON.stringify(valor)); }
    catch (e) { /* modo privado / lleno: se ignora */ }
  }

  // Quita acentos y baja a minúsculas (para autocompletar/buscar)
  function normaliza(s) {
    return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }

  // Copia texto al portapapeles con fallback
  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = texto; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) {}
      document.body.removeChild(ta);
      return ok;
    }
  }

  // Países (como los nombra ESPN, en inglés) -> nombre en español + ISO2 para la bandera
  const PAISES_INFO = {
    "Mexico":{es:"México",iso:"MX"}, "Argentina":{es:"Argentina",iso:"AR"},
    "Uruguay":{es:"Uruguay",iso:"UY"}, "Colombia":{es:"Colombia",iso:"CO"},
    "Brazil":{es:"Brasil",iso:"BR"}, "Spain":{es:"España",iso:"ES"},
    "USA":{es:"Estados Unidos",iso:"US"}, "United States":{es:"Estados Unidos",iso:"US"},
    "Ecuador":{es:"Ecuador",iso:"EC"}, "Venezuela":{es:"Venezuela",iso:"VE"},
    "Portugal":{es:"Portugal",iso:"PT"}, "France":{es:"Francia",iso:"FR"},
    "Chile":{es:"Chile",iso:"CL"}, "Paraguay":{es:"Paraguay",iso:"PY"},
    "Panama":{es:"Panamá",iso:"PA"}, "Morocco":{es:"Marruecos",iso:"MA"},
    "Canada":{es:"Canadá",iso:"CA"}, "Peru":{es:"Perú",iso:"PE"},
    "Costa Rica":{es:"Costa Rica",iso:"CR"}, "Cameroon":{es:"Camerún",iso:"CM"},
    "Senegal":{es:"Senegal",iso:"SN"}, "Italy":{es:"Italia",iso:"IT"},
    "Cape Verde Islands":{es:"Cabo Verde",iso:"CV"}, "Nigeria":{es:"Nigeria",iso:"NG"},
    "Guatemala":{es:"Guatemala",iso:"GT"}, "Montenegro":{es:"Montenegro",iso:"ME"},
    "Honduras":{es:"Honduras",iso:"HN"}, "Ghana":{es:"Ghana",iso:"GH"},
    "Netherlands":{es:"Países Bajos",iso:"NL"}, "Germany":{es:"Alemania",iso:"DE"},
    "England":{es:"Inglaterra",iso:"GB"}, "Croatia":{es:"Croacia",iso:"HR"},
    "Serbia":{es:"Serbia",iso:"RS"}, "Poland":{es:"Polonia",iso:"PL"},
    "Dominican Republic":{es:"Rep. Dominicana",iso:"DO"}, "Bolivia":{es:"Bolivia",iso:"BO"},
    "Ivory Coast":{es:"Costa de Marfil",iso:"CI"}, "Nicaragua":{es:"Nicaragua",iso:"NI"},
    "El Salvador":{es:"El Salvador",iso:"SV"}, "Jamaica":{es:"Jamaica",iso:"JM"},
    // Europa (para el modo Global de 5 grandes ligas)
    "Scotland":{es:"Escocia",iso:""}, "Wales":{es:"Gales",iso:""}, "Northern Ireland":{es:"Irlanda del Norte",iso:""},
    "Ireland":{es:"Irlanda",iso:"IE"}, "Republic of Ireland":{es:"Irlanda",iso:"IE"},
    "Belgium":{es:"Bélgica",iso:"BE"}, "Bosnia and Herzegovina":{es:"Bosnia",iso:"BA"},
    "Albania":{es:"Albania",iso:"AL"}, "Kosovo":{es:"Kosovo",iso:"XK"},
    "North Macedonia":{es:"Macedonia del Norte",iso:"MK"}, "Slovenia":{es:"Eslovenia",iso:"SI"},
    "Slovakia":{es:"Eslovaquia",iso:"SK"}, "Czech Republic":{es:"Chequia",iso:"CZ"}, "Czechia":{es:"Chequia",iso:"CZ"},
    "Ukraine":{es:"Ucrania",iso:"UA"}, "Russia":{es:"Rusia",iso:"RU"}, "Hungary":{es:"Hungría",iso:"HU"},
    "Romania":{es:"Rumania",iso:"RO"}, "Bulgaria":{es:"Bulgaria",iso:"BG"}, "Greece":{es:"Grecia",iso:"GR"},
    "Turkey":{es:"Turquía",iso:"TR"}, "Türkiye":{es:"Turquía",iso:"TR"}, "Denmark":{es:"Dinamarca",iso:"DK"},
    "Sweden":{es:"Suecia",iso:"SE"}, "Norway":{es:"Noruega",iso:"NO"}, "Finland":{es:"Finlandia",iso:"FI"},
    "Iceland":{es:"Islandia",iso:"IS"}, "Austria":{es:"Austria",iso:"AT"}, "Switzerland":{es:"Suiza",iso:"CH"},
    "Georgia":{es:"Georgia",iso:"GE"}, "Armenia":{es:"Armenia",iso:"AM"}, "Azerbaijan":{es:"Azerbaiyán",iso:"AZ"},
    "Kazakhstan":{es:"Kazajistán",iso:"KZ"}, "Israel":{es:"Israel",iso:"IL"},
    "Moldova":{es:"Moldavia",iso:"MD"}, "Belarus":{es:"Bielorrusia",iso:"BY"},
    "Lithuania":{es:"Lituania",iso:"LT"}, "Latvia":{es:"Letonia",iso:"LV"}, "Estonia":{es:"Estonia",iso:"EE"},
    "Luxembourg":{es:"Luxemburgo",iso:"LU"}, "Malta":{es:"Malta",iso:"MT"}, "Cyprus":{es:"Chipre",iso:"CY"},
    // África
    "Algeria":{es:"Argelia",iso:"DZ"}, "Tunisia":{es:"Túnez",iso:"TN"}, "Egypt":{es:"Egipto",iso:"EG"},
    "Mali":{es:"Malí",iso:"ML"}, "Burkina Faso":{es:"Burkina Faso",iso:"BF"}, "Guinea":{es:"Guinea",iso:"GN"},
    "Guinea-Bissau":{es:"Guinea-Bisáu",iso:"GW"}, "Gambia":{es:"Gambia",iso:"GM"},
    "DR Congo":{es:"RD del Congo",iso:"CD"}, "Congo DR":{es:"RD del Congo",iso:"CD"}, "Congo":{es:"Congo",iso:"CG"},
    "Angola":{es:"Angola",iso:"AO"}, "Mozambique":{es:"Mozambique",iso:"MZ"}, "Zambia":{es:"Zambia",iso:"ZM"},
    "Zimbabwe":{es:"Zimbabue",iso:"ZW"}, "South Africa":{es:"Sudáfrica",iso:"ZA"}, "Togo":{es:"Togo",iso:"TG"},
    "Benin":{es:"Benín",iso:"BJ"}, "Gabon":{es:"Gabón",iso:"GA"}, "Equatorial Guinea":{es:"Guinea Ecuatorial",iso:"GQ"},
    "Central African Republic":{es:"Rep. Centroafricana",iso:"CF"}, "Kenya":{es:"Kenia",iso:"KE"},
    "Tanzania":{es:"Tanzania",iso:"TZ"}, "Uganda":{es:"Uganda",iso:"UG"}, "Ethiopia":{es:"Etiopía",iso:"ET"},
    "Libya":{es:"Libia",iso:"LY"}, "Mauritania":{es:"Mauritania",iso:"MR"}, "Niger":{es:"Níger",iso:"NE"},
    "Sierra Leone":{es:"Sierra Leona",iso:"SL"}, "Liberia":{es:"Liberia",iso:"LR"},
    "Madagascar":{es:"Madagascar",iso:"MG"}, "Comoros":{es:"Comoras",iso:"KM"}, "Burundi":{es:"Burundi",iso:"BI"},
    // Asia, Oceanía y Caribe
    "Japan":{es:"Japón",iso:"JP"}, "South Korea":{es:"Corea del Sur",iso:"KR"}, "Korea Republic":{es:"Corea del Sur",iso:"KR"},
    "China PR":{es:"China",iso:"CN"}, "Australia":{es:"Australia",iso:"AU"}, "New Zealand":{es:"Nueva Zelanda",iso:"NZ"},
    "Iran":{es:"Irán",iso:"IR"}, "Iraq":{es:"Irak",iso:"IQ"}, "Saudi Arabia":{es:"Arabia Saudita",iso:"SA"},
    "Uzbekistan":{es:"Uzbekistán",iso:"UZ"}, "Jordan":{es:"Jordania",iso:"JO"}, "Syria":{es:"Siria",iso:"SY"},
    "Lebanon":{es:"Líbano",iso:"LB"}, "Philippines":{es:"Filipinas",iso:"PH"}, "Indonesia":{es:"Indonesia",iso:"ID"},
    "Thailand":{es:"Tailandia",iso:"TH"}, "India":{es:"India",iso:"IN"},
    "Suriname":{es:"Surinam",iso:"SR"}, "Curacao":{es:"Curazao",iso:"CW"}, "Haiti":{es:"Haití",iso:"HT"},
    "French Guiana":{es:"Guayana Francesa",iso:""}, "Guadeloupe":{es:"Guadalupe",iso:""}
  };
  function paisES(nac) { const p = PAISES_INFO[nac]; return p ? p.es : (nac || ""); }
  function bandera(nac) {
    const p = PAISES_INFO[nac];
    if (!p || !p.iso || p.iso.length !== 2) return ""; // Escocia/Gales/etc no tienen emoji ISO
    return String.fromCodePoint(...[...p.iso].map(c => 127397 + c.charCodeAt(0))) + " ";
  }
  // La bandera como imagen (flagcdn), para las páginas rediseñadas que no usan emojis en pantalla
  function banderaImg(nac) {
    const p = PAISES_INFO[nac];
    if (!p || !p.iso || p.iso.length !== 2) return "";
    return '<img class="bnd" src="https://flagcdn.com/w40/' + p.iso.toLowerCase() + '.png" alt="" width="20" height="15" loading="lazy">';
  }

  // ============ Cuenta / login (OPCIONAL; degrada solo si no hay backend) ============
  // Desde el 20-dic la cuenta vive en /cuenta/ (correo y contraseña, o Google): la barra solo muestra
  // «Entrar» o tu avatar + usuario. Ya no se carga el SDK de Google en cada página (ni el de Facebook,
  // que se retiró): las páginas pesan menos y nada de terceros corre sin que entres.
  const auth = { usuario: null, cuentas: false, listos: false, subs: [] };

  function api(path, opts) {
    return fetch(path, Object.assign({ credentials: "same-origin" }, opts)).then(r => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function apiPost(path, body) {
    return api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  }

  function alCambiarSesion(fn) { auth.subs.push(fn); if (auth.listos) fn(auth.usuario); }
  function notificarSesion() { auth.subs.forEach(fn => { try { fn(auth.usuario); } catch (e) {} }); }
  // A dónde mandar para entrar, regresando a esta misma página al terminar.
  function urlEntrar() { return "/cuenta/?volver=" + encodeURIComponent(location.pathname + location.search); }
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function urlSegura(u) { u = String(u || ""); return (/^\/[^/]/.test(u) || /^https:\/\//.test(u)) ? u : ""; }

  async function initAuth() {
    try {
      const cfg = await api("/api/config");
      auth.cuentas = !!(cfg && (cfg.cuentas || cfg.googleClientId));
      auth.vapidPublic = (cfg && cfg.vapidPublic) || "";
      const m = await api("/api/me");
      auth.usuario = (m && m.usuario) || null;
      if (auth.usuario && m.dias) _unirDiasCuenta(m.dias);
    } catch (e) {
      auth.cuentas = false; auth.usuario = null; // sin backend: login off
    }
    auth.listos = true;
    montarWidget();
    notificarSesion();
    _pushSetup();
  }
  // /cuenta/ avisa aquí cuando entras, sales o cambias tu perfil sin recargar.
  function fijarUsuario(u) { auth.usuario = u || null; auth.listos = true; montarWidget(); notificarSesion(); }

  async function salir() {
    try { await apiPost("/api/logout"); } catch (e) {}
    fijarUsuario(null);
  }

  // Los juegos llaman esto al terminar; si no hay login, no hace nada (las rachas locales siguen).
  // ---- Racha del hub: días SEGUIDOS jugando, cruzada entre juegos (local) ----
  // Se marca al completar CUALQUIER juego (guardarResultado), con o sin login.
  function marcarJugado() {
    const hoy = numeroDia();
    const r = cargar("racha", { dias: 0, ultimoDia: null, mejor: 0 });
    if (r.ultimoDia === hoy) return r;          // ya contó hoy
    r.dias = (r.ultimoDia === hoy - 1) ? r.dias + 1 : 1;  // sigue o reinicia
    r.ultimoDia = hoy;
    if (r.primer == null) r.primer = hoy - r.dias + 1;   // 1er día conocido (para el calendario de la semana)
    if (r.dias > (r.mejor || 0)) r.mejor = r.dias;
    guardar("racha", r);
    return r;
  }
  // Racha de la cuenta: la de arriba vive en este aparato. Con sesión, /api/me trae los días que jugó la cuenta
  // (en cualquier aparato) y aquí se juntan con los de este navegador: la racha y el récord salen de la unión.
  function _diaDe(f) { const p = String(f).split("-"); return Math.floor((Date.UTC(+p[0], p[1] - 1, +p[2]) - Date.UTC(2026, 0, 1)) / 86400000); }
  function _unirDiasCuenta(fechas) {
    if (!Array.isArray(fechas) || !fechas.length) return false;
    guardar("cuenta:dias", fechas.slice(-60));
    const hoy = numeroDia(), r = cargar("racha", { dias: 0, ultimoDia: null, mejor: 0 });
    const set = new Set(fechas.map(_diaDe).filter(n => Number.isFinite(n) && n <= hoy));
    if (r.ultimoDia != null) for (let n = r.ultimoDia - Math.max(1, r.dias || 1) + 1; n <= r.ultimoDia; n++) set.add(n);
    for (let i = 0; i < 60; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (cargar("jugados:" + _fechaDe(d), []).length) set.add(hoy - i); }
    const dias = [...set].sort((a, b) => a - b);
    let mejor = 0, seguidos = 0, prev = null;
    for (const n of dias) { seguidos = prev === n - 1 ? seguidos + 1 : 1; prev = n; if (seguidos > mejor) mejor = seguidos; }
    const nuevo = { dias: seguidos, ultimoDia: prev, mejor: Math.max(r.mejor || 0, mejor), primer: Math.min(r.primer != null ? r.primer : prev, dias[0]) };
    if (nuevo.dias === r.dias && nuevo.ultimoDia === r.ultimoDia && nuevo.mejor === (r.mejor || 0) && nuevo.primer === r.primer) return false;
    guardar("racha", Object.assign(r, nuevo));
    return true;
  }
  // Racha para MOSTRAR: viva si jugaste hoy o ayer; si es más vieja, rota (0).
  function racha() {
    const hoy = numeroDia();
    const r = cargar("racha", { dias: 0, ultimoDia: null, mejor: 0 });
    const viva = r.ultimoDia === hoy || r.ultimoDia === hoy - 1;
    return { dias: viva ? r.dias : 0, mejor: r.mejor || 0, hoy: r.ultimoDia === hoy };
  }

  // ---- Reto entre amigos (head-to-head, SIN backend) ----
  // Los juegos son deterministas por día → un reto solo carga en el link
  // {juego, día, nombre, puntaje}. El amigo abre el mismo juego, lo juega, y
  // al terminar ve el marcador. Funciona en los 16 juegos vía guardarResultado.
  let _retoEntrante = null, _ultimoResultado = null;
  const _juego = () => location.pathname.replace(/^\/|\/index\.html$|\/$/g, "").split("/")[0] || "juego";
  function _b64u(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function _deB64u(s) { try { return JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/-/g, "+").replace(/_/g, "/"))))); } catch (e) { return null; } }

  function _tituloJuego() {
    const h = document.querySelector(".encabezado h1"); if (h) return h.textContent.trim();
    const c = document.querySelector(".creced"); return c ? c.textContent.trim() : "el reto";
  }
  function _bannerReto(html, color) {
    let b = document.getElementById("cx-reto");
    if (!b) {
      b = document.createElement("div"); b.id = "cx-reto";
      b.style.cssText = "max-width:480px;margin:0 auto 14px;padding:11px 16px;border-radius:12px;font-weight:700;font-size:.92rem;text-align:center;border:1px solid var(--borde);background:var(--card)";
      const cont = document.querySelector(".encabezado") || document.querySelector(".contenedor");
      if (cont && cont.parentNode) cont.parentNode.insertBefore(b, cont.nextSibling);
    }
    b.style.borderLeft = "4px solid " + (color || "var(--amarillo)");
    b.innerHTML = html;
  }
  function _leerReto() {
    const p = new URLSearchParams(location.search).get("reto");
    if (!p) return;
    const d = _deB64u(p);
    if (d && d.d === numeroDia() && d.j === _juego()) {
      _retoEntrante = d;
      _bannerReto(`🥊 <b>${(d.n || "Un amigo").slice(0, 20)}</b> te reta en ${_tituloJuego()} de hoy — hizo <b>${d.p}</b>. ¿Le ganas?`);
    }
  }
  // Comparación al terminar (la llama guardarResultado con el puntaje del jugador).
  function _resolverReto(puntaje) {
    if (!_retoEntrante) return;
    const yo = +puntaje || 0, riv = +_retoEntrante.p || 0;
    const nom = (_retoEntrante.n || "tu amigo").slice(0, 20);
    let txt, col;
    if (yo > riv) { txt = `🏆 <b>¡LE GANASTE!</b> Tú ${yo} · ${nom} ${riv}`; col = "var(--verde)"; }
    else if (yo < riv) { txt = `😤 ${nom} te ganó: ${riv} · tú ${yo}. ¡Revancha mañana!`; col = "#e5484d"; }
    else { txt = `🤝 <b>Empate</b> — ${yo} y ${yo}. Desempaten mañana.`; col = "var(--amarillo)"; }
    _bannerReto(txt, col);
  }
  // Construye y comparte un reto con el ÚLTIMO resultado del jugador en este juego.
  function retar() {
    if (!_ultimoResultado) return;
    const nombre = (auth.usuario && auth.usuario.nombre) ? auth.usuario.nombre : "Un amigo";
    const payload = _b64u({ n: nombre, p: _ultimoResultado.puntaje, d: numeroDia(), j: _juego() });
    const url = location.origin + location.pathname + "?reto=" + payload;
    const texto = `🥊 Te reto en ${_tituloJuego()} de hoy en Cascarita — yo hice ${_ultimoResultado.puntaje}. ¿Me ganas?`;
    compartir(texto, url);
  }

  // Juegos (carpetas) jugados HOY — para el tablero de la portada.
  function _marcarJugadoHoy() {
    const k = "jugados:" + fechaHoy(), f = _juego();
    const lista = cargar(k, []);
    if (!lista.includes(f)) { lista.push(f); guardar(k, lista); }
  }
  function jugadosHoy() { return cargar("jugados:" + fechaHoy(), []); }

  // ---- Semana de la racha (Cascarita 2.0, fase 2): los últimos 7 días ----
  // Sale de la libreta local jugados:<fecha> (nunca se borra) + el tramo de la racha guardada.
  // «falto» solo después de tu primer día conocido; antes es «antes» (no te culpamos por días previos).
  function _fechaDe(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function semana() {
    const r = cargar("racha", { dias: 0, ultimoDia: null, mejor: 0 });
    const hoy = numeroDia();
    const ini = r.ultimoDia != null ? r.ultimoDia - Math.max(1, r.dias || 1) + 1 : null;
    const primero = r.primer != null ? r.primer : ini;
    const LETRAS = ["D", "L", "M", "M", "J", "V", "S"];
    const deCuenta = auth.usuario ? cargar("cuenta:dias", []) : [];
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const n = hoy - i;
      const jugo = cargar("jugados:" + _fechaDe(d), []).length > 0 || (ini != null && n >= ini && n <= r.ultimoDia) || deCuenta.includes(_fechaDe(d));
      const estado = jugo ? "hecho" : i === 0 ? "hoy" : (primero != null && n > primero ? "falto" : "antes");
      out.push({ fecha: _fechaDe(d), letra: LETRAS[d.getDay()], estado: estado, hoy: i === 0 });
    }
    return out;
  }

  // ---- Cofre del día: al completar COFRE_META retos diarios se abre en la portada y regala 1 sobre de DT ----
  // (la misma moneda que ya regala ganar cualquier juego: dt:sobresGratis). 1 por día, local.
  const COFRE_META = 3;
  function cofreHoy() { return !!cargar("cofre:" + fechaHoy(), 0); }
  function abrirCofre() {
    if (cofreHoy()) return false;
    guardar("cofre:" + fechaHoy(), 1);
    const s = cargar("dt:sobresGratis", { n: 0, dados: {} }); s.n = (s.n || 0) + 1; guardar("dt:sobresGratis", s);
    return true;
  }

  // ============ Consentimiento / privacidad (LFPDPPP + /cookies) ============
  // Tres capas, de menos a más invasivo:
  //   1. ESENCIAL (sesión, progreso de los juegos): siempre, sin preguntar.
  //   2. MEDICIÓN propia y anónima ("cid" → /api/hit): activa por defecto, DECLARADA en el
  //      aviso y con interruptor para apagarla en /cookies. Es de primera parte, no se
  //      cruza con la cuenta ni se comparte: sin ella el proyecto queda ciego de audiencia.
  //   3. PUBLICIDAD de Google: solo con consentimiento EXPRESO ("todo").
  // ADS_ACTIVOS apaga la capa 3 completa (script + banner). Está en false porque la cuenta
  // de AdSense sigue RECHAZADA (contenido de bajo valor, 2026-08): no puede servir anuncios,
  // así que no tiene sentido interrumpir a nadie para pedirle permiso. Al aprobar → true.
  const ADS_ACTIVOS = false;
  const AD_CLIENT = "ca-pub-2452147421495188";
  let _consentEl = null;

  function adsActivos() { return ADS_ACTIVOS; }
  function consentimiento() { const c = cargar("consent", null); return (c && c.estado) || null; }
  // "esenciales" = la persona apagó TODO lo no esencial (medición incluida).
  function medicionActiva() { return consentimiento() !== "esenciales"; }
  function fijarConsentimiento(estado) {
    estado = (estado === "todo") ? "todo" : "esenciales";
    guardar("consent", { v: 1, estado: estado, ms: Date.now() });
    _cerrarConsent();
    if (estado === "todo") { _cargarAds(); try { _hitVisita(); } catch (e) {} }
    else { try { localStorage.removeItem("cascarita:cid"); } catch (e) {} }  // apagar = olvidar el id
    return estado;
  }

  // AdSense se inyecta desde aquí (ya NO va en el <head>) para que respete la decisión.
  function _cargarAds() {
    if (!ADS_ACTIVOS || consentimiento() !== "todo" || location.protocol === "file:") return;
    if (document.getElementById("ads-sdk")) return;
    const s = document.createElement("script");
    s.id = "ads-sdk"; s.async = true; s.crossOrigin = "anonymous";
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + AD_CLIENT;
    document.head.appendChild(s);
  }

  function _cerrarConsent() { if (_consentEl) { _consentEl.remove(); _consentEl = null; } }
  function abrirBannerCookies() {
    if (_consentEl) return _consentEl;
    const d = document.createElement("div");
    d.className = "consent"; d.setAttribute("role", "dialog");
    d.setAttribute("aria-label", "Aviso de cookies");
    d.innerHTML =
      '<p class="cs-tx">Usamos cookies necesarias para que Cascarita funcione y, si lo aceptas, cookies de ' +
      '<b>publicidad</b> y de <b>medición anónima</b>. Los juegos funcionan igual si dices que no. ' +
      '<a href="/cookies/">Saber más</a></p>' +
      '<div class="cs-btns">' +
      '<button class="cs-no" type="button">Solo esenciales</button>' +
      '<button class="cs-ok" type="button">Aceptar</button>' +
      '</div>';
    d.querySelector(".cs-ok").addEventListener("click", () => fijarConsentimiento("todo"));
    d.querySelector(".cs-no").addEventListener("click", () => fijarConsentimiento("esenciales"));
    document.body.appendChild(d); _consentEl = d;
    if (window.requestAnimationFrame) requestAnimationFrame(() => d.classList.add("visible")); else d.classList.add("visible");
    return d;
  }
  function _consentArranque() {
    if (location.protocol === "file:") return;
    if (consentimiento()) { _cargarAds(); return; }   // ya decidió: se respeta
    if (!ADS_ACTIVOS) return;                          // sin publicidad que gatear, no se interrumpe
    abrirBannerCookies();
  }

  // ---- Analítica anónima (crecimiento): visitante + juego, SIN datos personales ----
  // "cid" = id aleatorio del navegador. Sirve para contar cuánta gente (sin login)
  // llega, juega y regresa. Se manda 1 visita por juego por día (dedup local).
  // Es finalidad SECUNDARIA: solo corre con consentimiento "todo".
  function _cid() {
    let c = cargar("cid", null);
    if (!c) { c = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); guardar("cid", c); }
    return c;
  }
  function _enviarHit(juego, jugo) {
    if (location.protocol === "file:") return;
    if (!medicionActiva()) return;
    try {
      const body = JSON.stringify({ cid: _cid(), juego: juego || "portada", jugo: jugo ? 1 : 0 });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/hit", new Blob([body], { type: "application/json" }));
      else fetch("/api/hit", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch (e) {}
  }
  function _hitVisita() {
    if (!medicionActiva()) return;                            // apagada: ni se marca ni se manda
    const jg = _juego() === "juego" ? "portada" : _juego();  // raíz -> portada
    const k = "hit:" + fechaHoy() + ":" + jg;
    if (cargar(k, 0)) return;                                 // ya contó esta visita hoy
    guardar(k, 1); _enviarHit(jg, 0);
  }
  function _hitJugo() {
    if (!medicionActiva()) return;
    const jg = _juego(), k = "hitj:" + fechaHoy() + ":" + jg;
    if (cargar(k, 0)) return;                                 // 1 "jugó" por juego por día
    guardar(k, 1); _enviarHit(jg, 1);
  }

  // 🏗️ Columna vertebral: ganar en CUALQUIER juego del hub regala un sobre en DT
  // (1 por juego por día → no se farmea). Comparten localStorage (mismo origen).
  function _premioDT(juego, gano) {
    if (!gano || juego === "dt") return;   // DT no se auto-regala
    const dia = numeroDia();
    const s = cargar("dt:sobresGratis", { n: 0, dados: {} });
    const clave = juego + "|" + dia;
    if (s.dados[clave]) return;            // ya premió hoy este juego
    Object.keys(s.dados).forEach(k => { if (k.split("|")[1] != dia) delete s.dados[k]; }); // limpia días viejos
    s.dados[clave] = true; s.n = (s.n || 0) + 1;
    guardar("dt:sobresGratis", s);
  }
  // 🥅 Columna vertebral: practicar penales/atajadas en el hub mejora tu skill del
  // momento decisivo en Carrera (Mundial/final). Se acumula (tope), lo lee Carrera.
  function _penalPractica(juego, gano) {
    if (!gano || ["penales", "tiroalangulo", "atajadas"].indexOf(juego) < 0) return;
    const s = cargar("carrera:penalSkill", { n: 0 });
    s.n = Math.min(10, (s.n || 0) + 1);
    guardar("carrera:penalSkill", s);
  }
  // 🎭 El Cáscara reacciona al terminar (Cascarita 2.0, fase 2): trofeo si ganaste, agotado si no.
  // Va ARRIBA (bajo la barra) para no taparse con el banner de avisos, que sale abajo. Se quita solo.
  const FRASES_GANA = ["¡Golazo!", "¡Eso, crack!", "¡Campeón del día!", "¡Qué nivel!"];
  const FRASES_PIERDE = ["¡Uff! Mañana hay revancha", "¡A la próxima, crack!", "Casi… ¡mañana sale!"];
  const SIN_SONIDO_FINAL = ["dt", "perfil"];   // DT guarda a medio juego (cada récord); el perfil no se gana ni se pierde
  const SIN_REACCION = ["perfil", "penales", "atajadas", "tiro", "contragolpe", "dt", "carrera", "draft", "draftg", "beisbol", "basquet", "boliche", "pingpong"];   // perfil: no se gana ni se pierde · los rediseñados ya traen al Cáscara en su final
  function reaccionCascara(gano, texto) {
    try {
      const viejo = document.getElementById("cascara-toast"); if (viejo) viejo.remove();
      const frases = gano ? FRASES_GANA : FRASES_PIERDE;
      const d = document.createElement("div"); d.id = "cascara-toast"; d.className = "cascara-toast" + (gano ? " gana" : "");
      d.setAttribute("role", "status");
      d.innerHTML = '<img src="/assets/cascara/' + (gano ? "trofeo" : "agotado") + '.webp" alt="" width="64" height="64">' +
        '<span class="ct-txt">' + escH(texto || frases[Math.floor(Math.random() * frases.length)]) + "</span>";
      const quitar = () => { d.classList.remove("visible"); setTimeout(() => d.remove(), 350); };
      d.addEventListener("click", quitar);
      document.body.appendChild(d);
      requestAnimationFrame(() => d.classList.add("visible"));
      setTimeout(quitar, 3200);
    } catch (e) {}
  }
  async function guardarResultado(juego, datos) {
    marcarJugado();  // la racha se cuenta al jugar, aunque no haya login
    _marcarJugadoHoy();
    _ultimoResultado = { juego, dia: numeroDia(), puntaje: (datos && datos.puntaje) || 0, gano: !!(datos && datos.gano) };
    try { _premioDT(juego, _ultimoResultado.gano); } catch (e) {}
    try { _penalPractica(juego, _ultimoResultado.gano); } catch (e) {}
    if (SIN_REACCION.indexOf(juego) < 0) setTimeout(() => reaccionCascara(_ultimoResultado.gano), 450);
    if (SIN_SONIDO_FINAL.indexOf(juego) < 0) setTimeout(() => sonar(_ultimoResultado.gano ? "premio.victory" : "premio.game_over"), 250);
    try { _hitJugo(); } catch (e) {}
    try { setTimeout(function () { _nudgeAvisosTrasJugar(); }, 1100); } catch (e) {}  // retención: engancha al que llega hoy
    _resolverReto(_ultimoResultado.puntaje);
    if (!auth.usuario) return;
    try {
      const r = await apiPost("/api/resultado", Object.assign({ juego: juego }, datos));
      if (r && r.logros && r.logros.length) setTimeout(() => toastLogros(r.logros), 3700);   // después de la reacción
    } catch (e) {}
  }

  // 🏅 «¡Logro desbloqueado!» (fase 3). Lo calcula el servidor al guardar el resultado. Toca → tu vitrina.
  const COLOR_RAREZA = { comun: "#9aa4ad", poco: "#34d17f", raro: "#3b8cff", epico: "#a06bff", iconico: "#ff4d6d", legendario: "#f5c518" };
  function toastLogros(lista) {
    try {
      const l = lista[0]; if (!l) return;
      const viejo = document.getElementById("cascara-toast"); if (viejo) viejo.remove();
      const d = document.createElement("a"); d.id = "cascara-toast"; d.className = "cascara-toast logro"; d.href = "/cuenta/#logros";
      d.setAttribute("role", "status");
      d.style.borderColor = COLOR_RAREZA[l.rareza] || "";
      const mas = lista.length > 1 ? `<small class="ct-mas">y ${lista.length - 1} más</small>` : "";
      d.innerHTML = (urlSegura(l.arte) ? `<img src="${escH(l.arte)}" alt="" width="56" height="56">` : "") +
        `<span class="ct-txt"><small>🏅 ¡Logro desbloqueado!</small>${escH(l.nombre)}${mas}</span>`;
      document.body.appendChild(d);
      requestAnimationFrame(() => d.classList.add("visible"));
      sonar("premio.achievement");
      setTimeout(() => { d.classList.remove("visible"); setTimeout(() => d.remove(), 350); }, 5000);
    } catch (e) {}
  }
  function ranking(juego) { return api("/api/ranking/" + encodeURIComponent(juego)); }

  // ---- Widget en la barra ----
  // Sin sesión: «Entrar». Con sesión: tu avatar + tu usuario (lleva a Mi cuenta). Si entraste con Google
  // y aún no eliges usuario, un aviso para completar el perfil (en los rankings no sale tu nombre real).
  function montarWidget() {
    const barra = document.querySelector(".barra");
    if (!barra) return;
    let cont = document.getElementById("cuenta");
    if (!cont) { cont = document.createElement("div"); cont.id = "cuenta"; cont.className = "cuenta"; barra.appendChild(cont); }
    cont.innerHTML = "";
    if (!auth.listos || !auth.cuentas) return;
    const tro = document.createElement("button");
    tro.className = "cta-icono"; tro.title = "Ranking"; tro.textContent = "🏆"; tro.type = "button";
    tro.addEventListener("click", () => abrirRanking());
    cont.appendChild(tro);
    if (location.pathname.indexOf("/cuenta") === 0) return;   // en la propia página de cuenta no hace falta
    const u = auth.usuario;
    if (u) {
      const a = document.createElement("a");
      a.className = "perfil"; a.href = "/cuenta/"; a.title = "Mi cuenta";
      if (u.nivel && /^#[0-9a-f]{6}$/i.test(u.nivel.color || "")) {   // aro del color de tu nivel (fase 3)
        a.classList.add("con-nivel"); a.style.setProperty("--aro", u.nivel.color); a.title = "Mi cuenta · nivel " + u.nivel.nombre;
      }
      const av = urlSegura(u.avatar);
      a.innerHTML = (av ? `<img src="${escH(av)}" alt="" referrerpolicy="no-referrer">` : `<span class="ini">${escH((u.nombre || "?").charAt(0))}</span>`) +
        (u.perfilCompleto ? `<span class="nom">${escH(u.usuario || u.nombre)}</span>` : `<span class="nom completa" title="Completa tu perfil">Tu perfil ›</span>`);
      cont.appendChild(a);
    } else {
      const e = document.createElement("a");
      e.className = "cta-entrar"; e.href = urlEntrar(); e.textContent = "Entrar";
      cont.appendChild(e);
    }
  }

  // «Borrar mi cuenta» vive en /cuenta/ (pide tu contraseña si la tienes). Se conserva el nombre para
  // quien lo llamaba: ahora lleva a esa sección.
  function borrarCuenta() { location.href = "/cuenta/#borrar"; return null; }

  // Número compacto para el ranking de Toques (1.23 M)
  function fmtCompacto(n) {
    n = Number(n) || 0;
    if (n < 1000) return String(Math.floor(n));
    const u = ["K", "M", "B", "T", "Q"]; let i = -1;
    while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)) + " " + u[i];
  }

  // ---- Modal de ranking (todos los juegos con tabla) ----
  const RK_JUEGOS = [
    ["dt", "DT 🎩"],
    ["carrera", "Carrera 🧑‍🎓"],
    ["wordle", "¿Quién es?"], ["trivia", "Trivia"], ["mayoromenor", "Mayor o menor"],
    ["costomas", "¿Quién costó más?"], ["contexto", "Órbita"], ["banderas", "Banderas"], ["escudos", "Escudos"],
    ["trayectoria", "Trayectoria"], ["memorama", "Memorama"], ["penales", "Penales"],
    ["atajadas", "Atajadas"], ["tiro", "Tiro al Ángulo"], ["contragolpe", "Contragolpe"], ["boliche", "Boliche 🎳"], ["basquet", "Básquet 🏀"], ["beisbol", "Béisbol ⚾"],
    ["vitrina", "Vitrina"], ["draft", "Draft"], ["toques", "Toques 👟"]
  ];
  // Avatar + nombre (+ escudo del club favorito). TODO escapado: nombre y avatar vienen de la base.
  function rkAvatar(f) {
    const av = urlSegura(f.avatar);
    return av ? `<img src="${escH(av)}" alt="" referrerpolicy="no-referrer">` : `<span class="rk-ini">${escH((f.nombre || "?").charAt(0))}</span>`;
  }
  function rkClub(f) {
    return f.club && /^[0-9]{1,6}$/.test(String(f.club)) ? `<img class="rk-club" src="/assets/escudos/${f.club}.png" alt="" loading="lazy">` : "";
  }
  function rkFila(f, i, valor) {
    return `<div class="rk-fila"><span class="rk-pos">${i + 1}</span>${rkAvatar(f)}` +
      (f.perfil ? `<a class="rk-nom" href="/jugador/?u=${encodeURIComponent(f.perfil)}">${escH(f.nombre || f.perfil)}${rkClub(f)}</a>`
        : `<span class="rk-nom">${escH(f.nombre || "Jugador")}${rkClub(f)}</span>`) + `<span class="rk-pts">${valor}</span></div>`;
  }
  function rkYo(m, valor) {
    return `<div class="rk-sep">· · ·</div><div class="rk-fila rk-yo"><span class="rk-pos">${m.pos}</span>${rkAvatar(m)}` +
      `<span class="rk-nom">${escH(m.nombre || "Tú")} · tú${rkClub(m)}</span><span class="rk-pts">${valor}</span></div>`;
  }
  function valToques(f) {
    return fmtCompacto(f.mejor) + (f.estrellas > 0 ? ` <span style="color:#eab308">⭐${f.estrellas}</span>` : "");
  }
  async function abrirRanking(juego) {
    const actual = juego || "wordle";
    let overlay = document.getElementById("ranking-overlay");
    if (!overlay) {
      overlay = document.createElement("div"); overlay.id = "ranking-overlay"; overlay.className = "rk-overlay";
      overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = `<div class="rk-caja">
      <div class="rk-top"><b>🏆 Ranking</b><button class="rk-cerrar" aria-label="Cerrar">✕</button></div>
      <div class="rk-tabs">${RK_JUEGOS.map(j => `<button class="rk-tab${j[0] === actual ? " on" : ""}" data-j="${j[0]}">${j[1]}</button>`).join("")}</div>
      <div class="rk-lista" id="rk-lista"><div class='rk-vacio'><img src="/assets/cascara/pensar.webp" alt="" width="72" height="72">Cargando…</div></div>
    </div>`;
    overlay.querySelector(".rk-cerrar").addEventListener("click", () => overlay.remove());
    overlay.querySelectorAll(".rk-tab").forEach(t => t.addEventListener("click", () => abrirRanking(t.dataset.j)));
    const lista = overlay.querySelector("#rk-lista");
    try {
      if (actual === "toques") {
        const r = await api("/api/toques/ranking");
        const filas = r.tabla || [];
        if (!filas.length && !r.miRank) { lista.innerHTML = "<div class='rk-vacio'><img src='/assets/cascara/senalar.webp' alt='' width='72' height='72'>Aún no hay nadie. ¡Sé el primero!</div>"; return; }
        let html = filas.map((f, i) => rkFila(f, i, valToques(f))).join("");
        if (r.miRank && r.miRank.pos > filas.length) html += rkYo(r.miRank, valToques(r.miRank));
        lista.innerHTML = html;
      } else {
        const r = await ranking(actual);
        const filas = r.tabla || [];
        if (!filas.length && !r.miRank) { lista.innerHTML = "<div class='rk-vacio'><img src='/assets/cascara/senalar.webp' alt='' width='72' height='72'>Aún no hay resultados. ¡Sé el primero!</div>"; return; }
        let html = filas.map((f, i) => rkFila(f, i, f.puntos || 0)).join("");
        if (r.miRank && r.miRank.pos > filas.length) html += rkYo(r.miRank, r.miRank.puntos || 0);
        lista.innerHTML = html;
      }
    } catch (e) {
      lista.innerHTML = "<div class='rk-vacio'>No se pudo cargar el ranking.</div>";
    }
  }

  // Compartir reutilizable: modal con botones de redes (lo usan los juegos)
  // Tarjeta compartible (imagen 1080x1080 con marca) — para estados/redes.
  function _imagen(src) {
    return new Promise(res => {
      const i = new Image(); let listo = false;
      const fin = v => { if (!listo) { listo = true; res(v); } };
      i.onload = () => fin(i); i.onerror = () => fin(null); setTimeout(() => fin(null), 2500);  // sin red: sigue sin mascota
      i.src = src;
    });
  }
  async function tarjetaImagen(t) {
    const cv = document.createElement("canvas");
    cv.width = 1080; cv.height = 1080;
    const x = cv.getContext("2d");
    if (!x || !cv.toBlob) return null;
    // Encoge la fuente hasta que el texto quepa (evita desbordes en cualquier juego).
    const fit = (txt, maxW, size, peso) => {
      let s = size;
      do { x.font = (peso || "bold ") + s + "px system-ui, sans-serif"; s -= 4; }
      while (s > 26 && x.measureText(txt || "").width > maxW);
    };
    const g = x.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, "#0e2b1c"); g.addColorStop(1, "#071b11");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
    x.fillStyle = "rgba(255,255,255,.035)";
    for (let i = 0; i < 1080; i += 120) x.fillRect(0, i, 1080, 60);
    x.strokeStyle = "rgba(52,209,127,.5)"; x.lineWidth = 10; x.strokeRect(24, 24, 1032, 1032);
    x.textAlign = "center";
    x.fillStyle = "#eaf1ea"; x.font = "bold 64px system-ui, sans-serif";
    // El Cáscara a la izquierda del nombre: trofeo/agotado según tu último resultado, «listo» si no hay.
    const pose = t.pose || (_ultimoResultado ? (_ultimoResultado.gano ? "trofeo" : "agotado") : "listo");
    const img = await _imagen("/assets/cascara/" + pose + ".webp");
    if (img) {
      const anchoTxt = x.measureText("Cascarita").width, alto = 150, ancho = alto * img.width / img.height;
      const x0 = 540 - (ancho + 18 + anchoTxt) / 2;
      x.drawImage(img, x0, 30, ancho, alto);
      x.textAlign = "left"; x.fillText("Cascarita", x0 + ancho + 18, 130); x.textAlign = "center";
    } else {
      x.fillText("⚽ Cascarita", 540, 130);
    }
    x.fillStyle = "#8fd9ae"; fit(t.titulo, 980, 44);
    x.fillText(t.titulo || "", 540, 214);
    if (t.grid && t.grid.length) {
      // Variante estilo Wordle: renglones de emojis (sin spoiler) + leyenda.
      x.fillStyle = "#ffffff"; fit(t.grande, 980, 74);
      x.fillText(t.grande || "", 540, 320);
      if (t.leyenda) { x.fillStyle = "#9db0a4"; x.font = "34px system-ui, sans-serif"; x.fillText(t.leyenda, 540, 384); }
      const filas = t.grid.slice(0, 8);
      x.font = "64px serif";
      const y0 = 470, dy = filas.length > 6 ? 66 : 76;
      filas.forEach((f, i) => x.fillText(f, 540, y0 + i * dy));
      if (t.grid.length > 8) { x.fillStyle = "#9db0a4"; x.font = "32px system-ui, sans-serif"; x.fillText("… y " + (t.grid.length - 8) + " más", 540, y0 + 8 * dy); }
    } else {
      x.font = "150px serif";
      x.fillText(t.emoji || "⚽", 540, 410);
      x.fillStyle = "#ffffff"; fit(t.grande, 980, 92);
      x.fillText(t.grande || "", 540, 560);
      x.fillStyle = "#eaf1ea";
      (t.lineas || []).slice(0, 3).forEach((l, i) => { fit(l, 980, 48, ""); x.fillText(l, 540, 660 + i * 68); });
    }
    x.fillStyle = "#f5c518"; x.font = "bold 42px system-ui, sans-serif";
    x.fillText(t.reto || "¿Me superas?", 540, 930);
    x.fillStyle = "#9db0a4"; x.font = "36px system-ui, sans-serif";
    x.fillText("cascaritas.com.mx", 540, 1008);
    return new Promise(res => cv.toBlob(res, "image/png"));
  }
  // Comparte la imagen (share nativo con archivo en móvil; descarga en escritorio).
  async function compartirTarjeta(t, textoFallback, url) {
    try {
      const blob = await tarjetaImagen(t);
      if (!blob) throw new Error("sin canvas");
      const file = new File([blob], "cascarita.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: textoFallback || "" });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "cascarita.png"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { compartir(textoFallback, url); }
  }

  // Tarjeta AUTOMÁTICA desde el texto de compartir: si un juego no da una a
  // medida, igual ofrecemos imagen. Toma "Cascarita <emoji> <Juego> #N" como
  // título, las líneas de en medio como resultado y la última con "?" como reto.
  function autoTarjeta(texto) {
    const lineas = String(texto || "").split("\n").map(s => s.trim()).filter(Boolean);
    if (!lineas.length) return null;
    let t0 = lineas[0].replace(/^cascarita\s*/i, "");
    const emo = (t0.match(/\p{Extended_Pictographic}/u) || ["⚽"])[0];
    const titulo = t0.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
    const resto = lineas.slice(1);
    let reto = "¿Me superas?";
    if (resto.length && /[?¿]/.test(resto[resto.length - 1])) reto = resto.pop();
    return { titulo: titulo || "Cascarita", emoji: emo, grande: resto.shift() || "", lineas: resto, reto };
  }

  function compartir(texto, url, tarjeta) {
    if (!tarjeta) tarjeta = autoTarjeta(texto);
    const eTxt = encodeURIComponent(texto);
    const eUrl = encodeURIComponent(url || "");
    const full = url ? (texto + "\n" + url) : texto;
    const eFull = encodeURIComponent(full);
    let ov = document.getElementById("cx-share");
    if (!ov) { ov = document.createElement("div"); ov.id = "cx-share"; ov.className = "cx-ov"; ov.addEventListener("click", e => { if (e.target === ov) ov.remove(); }); document.body.appendChild(ov); }
    ov.innerHTML =
      '<div class="cx-caja"><div class="cx-top"><b>📤 Compartir</b><button class="cx-x" aria-label="Cerrar">✕</button></div>' +
      '<div class="cx-body"><div class="cx-grid">' +
        '<a class="cx-btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + eFull + '">WhatsApp</a>' +
        '<a class="cx-btn tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + eUrl + '&text=' + eTxt + '">Telegram</a>' +
        '<a class="cx-btn xx" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=' + eFull + '">X</a>' +
      '</div>' +
      (tarjeta ? '<button class="cx-btn cx-img" style="background:#0f8a46;color:#fff">🖼️ Tarjeta para compartir</button>' : '') +
      ((_ultimoResultado && !/[?&]reto=/.test(url || "")) ? '<button class="cx-btn cx-retar" style="background:#f5c518;color:#150f00">🥊 Retar a un amigo</button>' : '') +
      '<button class="cx-btn cx-copiar">📋 Copiar</button>' +
      '<button class="cx-btn cx-mas">📲 Más…</button>' +
      '</div></div>';
    if (tarjeta) ov.querySelector(".cx-img").addEventListener("click", () => compartirTarjeta(tarjeta, full, url));
    const btnRetar = ov.querySelector(".cx-retar");
    if (btnRetar) btnRetar.addEventListener("click", () => retar());
    ov.querySelector(".cx-x").addEventListener("click", () => ov.remove());
    ov.querySelector(".cx-copiar").addEventListener("click", async e => { const ok = await copiar(full); e.target.textContent = ok ? "✅ Copiado" : "No se pudo"; });
    const mas = ov.querySelector(".cx-mas");
    if (navigator.share) { mas.addEventListener("click", () => { navigator.share({ text: texto, url: url || undefined }).catch(() => {}); }); }
    else { mas.style.display = "none"; }
  }

  // Copyright en el pie de todas las páginas
  function agregarCopyright() {
    document.querySelectorAll(".pie").forEach(pie => {
      if (pie.querySelector(".copyright")) return;
      const c = document.createElement("div");
      c.className = "copyright";
      c.style.cssText = "margin-top:10px; font-size:.75rem; opacity:.65;";
      c.innerHTML = '© 2026 RRoux · <a href="/aprende/" style="color:inherit">Aprende</a> · <a href="/acerca/" style="color:inherit">Acerca de</a> · <a href="/contacto/" style="color:inherit">Contacto</a> · <a href="/privacidad/" style="color:inherit">Privacidad</a> · <a href="/terminos/" style="color:inherit">Términos</a> · <a href="/cookies/" style="color:inherit">Cookies</a>';
      pie.appendChild(c);
    });
  }

  // ---- Avisos push (Web Push sobre la PWA) ----
  function _urlB64ToUint8(base64) {
    const pad = "=".repeat((4 - base64.length % 4) % 4);
    const b64 = (base64 + pad).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(b64), arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }
  async function _pushEstado() {
    if (location.protocol === "file:" || !("serviceWorker" in navigator) || !("PushManager" in window) || !window.Notification || !auth.vapidPublic) return "no-soportado";
    if (Notification.permission === "denied") return "bloqueado";
    const reg = await navigator.serviceWorker.ready.catch(() => null);
    if (!reg || !reg.pushManager) return "sin-sw";
    const sub = await reg.pushManager.getSubscription().catch(() => null);
    return sub ? "activo" : "inactivo";
  }
  async function activarAvisos() {
    if (!auth.vapidPublic) return false;
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return false;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: _urlB64ToUint8(auth.vapidPublic) });
    await apiPost("/api/push/subscribe", sub.toJSON());
    return true;
  }
  async function desactivarAvisos() {
    const reg = await navigator.serviceWorker.ready.catch(() => null); if (!reg) return;
    const sub = await reg.pushManager.getSubscription(); if (!sub) return;
    try { await apiPost("/api/push/unsubscribe", { endpoint: sub.endpoint }); } catch (e) {}
    try { await sub.unsubscribe(); } catch (e) {}
  }
  async function _pushSetup() {
    const estado = await _pushEstado();
    if (estado === "no-soportado" || estado === "bloqueado" || estado === "sin-sw") return;
    const barra = document.querySelector(".barra"); if (!barra || document.getElementById("btnAvisos")) return;
    const b = document.createElement("button");
    b.id = "btnAvisos"; b.className = "cta-icono";
    const pinta = e => { b.textContent = e === "activo" ? "🔔" : "🔕"; b.style.opacity = e === "activo" ? "1" : ".55"; b.title = e === "activo" ? "Avisos activos — toca para desactivar" : "Recibe los retos del día"; };
    pinta(estado);
    b.addEventListener("click", async () => {
      const e = await _pushEstado();
      b.disabled = true;
      if (e === "activo") { await desactivarAvisos(); pinta("inactivo"); }
      else { const ok = await activarAvisos(); pinta(ok ? "activo" : "inactivo"); }
      b.disabled = false;
    });
    barra.insertBefore(b, barra.firstChild.nextSibling || null);
  }

  // ---- 🔊 Sonido (Cascarita 2.0, audio; 22-dic) ----
  // Efectos y música originales de Cascarita (síntesis procedural, ver assets/audio/LEEME.md).
  // Web Audio: poco retraso y volumen que sí obedece en iPhone. Nada suena antes de que toques algo
  // (los navegadores no dejan) y en iPhone respeta el interruptor de silencio sin cortar tu música.
  //   Cascarita.sonar("futbol.goal")       un efecto (si los efectos están prendidos)
  //   Cascarita.musica("focus_mode")       música de fondo en bucle (si la música está prendida); null = callar
  //   Cascarita.precargar([...ids])        baja y decodifica antes de que haga falta
  //   Cascarita.ambiente("football_stadium") ambiente del estadio en bucle mientras juegas; null = callar
  // Ajustes en "sonido": { efectos, ambiente, musica }. Efectos y ambiente prendidos de inicio; música apagada.
  const SND = { ctx: null, bufs: {}, pend: {}, ajustes: null, bus: null, canales: {}, ultimo: {}, log: [] };
  const SND_VOL = { efectos: 0.7, musica: 0.32, ambiente: 0.22 };
  function sndAjustes() {
    if (!SND.ajustes) SND.ajustes = Object.assign({ efectos: true, musica: false, ambiente: true }, cargar("sonido", {}));
    return SND.ajustes;
  }
  function sndRuta(id) {
    // "futbol.goal" → futbol/goal · "deportes.strike_night.pins" → deportes/strike_night/pins · musica: "focus_mode"
    return "/assets/audio/" + String(id).replace(/[^a-z0-9_.]/gi, "").split(".").join("/") + ".mp3";
  }
  function sndCtx() {
    if (SND.ctx) return SND.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (navigator.audioSession) navigator.audioSession.type = "ambient";   // iPhone: obedece el silencio y no corta tu música
      SND.ctx = new AC();
      SND.bus = SND.ctx.createGain(); SND.bus.gain.value = SND_VOL.efectos; SND.bus.connect(SND.ctx.destination);
    } catch (e) { SND.ctx = null; }
    return SND.ctx;
  }
  function sndBuffer(id) {
    if (SND.bufs[id]) return Promise.resolve(SND.bufs[id]);
    if (SND.pend[id]) return SND.pend[id];
    const ctx = sndCtx(); if (!ctx) return Promise.resolve(null);
    SND.pend[id] = fetch(sndRuta(id)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
      .then(ab => new Promise((ok, mal) => ctx.decodeAudioData(ab, ok, mal)))
      .then(b => { SND.bufs[id] = b; delete SND.pend[id]; return b; })
      .catch(() => { delete SND.pend[id]; return null; });
    return SND.pend[id];
  }
  function precargar(ids) { if (!sndAjustes().efectos) return; (ids || []).forEach(id => { sndBuffer(id); }); }
  // Desbloqueo: el primer toque/tecla despierta el audio (y arranca la música pendiente, si la hay).
  function _sndDespierta() {
    const ctx = sndCtx(); if (!ctx) return;
    const sigue = () => Object.keys(SND.canales).forEach(k => { const C = SND.canales[k]; if (C.quiere && !C.fuente) _bucle(k, C.quiere); });
    if (ctx.state === "suspended") ctx.resume().then(sigue, () => {}); else sigue();
  }
  ["pointerdown", "keydown", "touchend"].forEach(t => document.addEventListener(t, _sndDespierta, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (!SND.ctx) return;
    if (document.hidden) SND.ctx.suspend().catch(() => {}); else SND.ctx.resume().catch(() => {});
  });
  function sonar(id, opts) {
    try {
      if (!sndAjustes().efectos || document.hidden) return;
      const ctx = sndCtx(); if (!ctx || ctx.state !== "running") return;   // aún sin tocar: no se acumula para después
      const ahora = ctx.currentTime;
      if (SND.ultimo[id] && ahora - SND.ultimo[id] < 0.045) return;        // el mismo sonido dos veces en 45 ms suena a error
      SND.ultimo[id] = ahora;
      opts = opts || {};
      sndBuffer(id).then(b => {
        if (!b || !sndAjustes().efectos) return;
        const src = ctx.createBufferSource(); src.buffer = b;
        if (opts.tono) src.playbackRate.value = opts.tono;
        const g = ctx.createGain(); g.gain.value = opts.vol == null ? 1 : opts.vol;
        src.connect(g); g.connect(SND.bus);
        src.start();
        SND.log.push(id); if (SND.log.length > 40) SND.log.shift();   // para las pruebas: qué sonó
      });
    } catch (e) {}
  }
  // Bucles: la música y el ambiente del estadio son dos canales iguales, cada uno con su interruptor.
  //   Cascarita.musica("focus_mode") · Cascarita.ambiente("football_stadium") · null = callar
  const BUCLES = { musica: { vol: SND_VOL.musica, ruta: "musica." }, ambiente: { vol: SND_VOL.ambiente, ruta: "ambiente." } };
  function _bucle(canal, pista) {
    const C = SND.canales[canal] || (SND.canales[canal] = { quiere: null, pista: null, fuente: null, bus: null });
    C.quiere = pista || null;
    const ctx = SND.ctx;
    const apagar = () => {
      if (!C.fuente || !ctx) return;
      const f = C.fuente, g = C.bus; C.fuente = null; C.pista = null;
      try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => { try { f.stop(); } catch (e) {} }, 1200); } catch (e) {}
    };
    if (!pista || !sndAjustes()[canal]) { apagar(); return; }
    if (C.pista === pista && C.fuente) return;
    if (!ctx || ctx.state !== "running") return;                           // arranca al primer toque (_sndDespierta)
    apagar();
    C.pista = pista;
    sndBuffer(BUCLES[canal].ruta + pista).then(b => {
      if (!b || C.quiere !== pista || !sndAjustes()[canal] || C.fuente) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination);
      const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
      src.connect(g); src.start();
      C.fuente = src; C.bus = g;
      g.gain.linearRampToValueAtTime(BUCLES[canal].vol, ctx.currentTime + 1.2);
    });
  }
  const musica = pista => _bucle("musica", pista);
  const ambiente = pista => _bucle("ambiente", pista);
  function ajustarSonido(cambios) {
    const a = sndAjustes(); Object.assign(a, cambios || {}); guardar("sonido", a);
    Object.keys(BUCLES).forEach(canal => {
      const C = SND.canales[canal]; if (!C) return;
      const q = C.quiere;
      if (!a[canal]) { _bucle(canal, null); C.quiere = q; }               // calla, pero recuerda qué pista va aquí
      else if (q) { C.pista = null; _bucle(canal, q); }
    });
    _sndPinta();
    try { document.dispatchEvent(new CustomEvent("cascarita:sonido", { detail: Object.assign({}, a) })); } catch (e) {}   // DT y Ping Pong tienen su propio botón
    return a;
  }
  // Botón de la barra: bocina → panel con dos interruptores (efectos / música).
  function _sndPinta() {
    const b = document.getElementById("btnSonido"); if (!b) return;
    const a = sndAjustes(), algo = a.efectos || a.musica || a.ambiente;
    b.classList.toggle("mudo", !algo);
    b.setAttribute("aria-label", algo ? "Sonido prendido" : "Sonido apagado");
    const p = document.getElementById("panelSonido");
    if (p) p.querySelectorAll("[data-s]").forEach(x => { x.setAttribute("aria-checked", a[x.dataset.s] ? "true" : "false"); });
  }
  function _sndBoton() {
    const barra = document.querySelector(".barra"); if (!barra || document.getElementById("btnSonido")) return;
    const b = document.createElement("button");
    b.id = "btnSonido"; b.className = "cta-icono"; b.type = "button"; b.setAttribute("aria-haspopup", "true"); b.setAttribute("aria-expanded", "false");
    b.textContent = "Sonido";
    const p = document.createElement("div");
    p.id = "panelSonido"; p.hidden = true; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Sonido");
    p.innerHTML = '<b>Sonido</b>' +
      '<button type="button" role="switch" data-s="efectos"><span>Efectos</span><i></i></button>' +
      '<button type="button" role="switch" data-s="ambiente"><span>Ambiente<small>estadio y cancha al jugar</small></span><i></i></button>' +
      '<button type="button" role="switch" data-s="musica"><span>Música<small>en algunos juegos</small></span><i></i></button>';
    const cierra = () => { p.hidden = true; b.setAttribute("aria-expanded", "false"); };
    b.addEventListener("click", e => { e.stopPropagation(); p.hidden = !p.hidden; b.setAttribute("aria-expanded", p.hidden ? "false" : "true"); });
    p.addEventListener("click", e => {
      e.stopPropagation();
      const s = e.target.closest("[data-s]"); if (!s) return;
      const a = ajustarSonido({ [s.dataset.s]: !sndAjustes()[s.dataset.s] });
      if (s.dataset.s === "efectos" && a.efectos) setTimeout(() => sonar("ui.toggle_switch"), 30);
    });
    document.addEventListener("click", cierra);
    document.addEventListener("keydown", e => { if (e.key === "Escape") cierra(); });
    barra.appendChild(b); barra.appendChild(p);
    _sndPinta();
  }

  // PWA: registra el service worker y asegura el manifest en todas las páginas.
  function _pwa() {
    if (location.protocol === "file:") return;
    if (!document.querySelector('link[rel="manifest"]')) {
      const l = document.createElement("link"); l.rel = "manifest"; l.href = "/manifest.webmanifest";
      document.head.appendChild(l);
    }
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  // ---- Promo: instalar la app (si entra por navegador) / activar avisos (si ya está instalada) ----
  let _deferInstall = null, _promoInstalarPend = false, _promoEl = null, _avisoJugarHecho = false;
  try {
    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault(); _deferInstall = e;
      if (_promoInstalarPend) { _promoInstalarPend = false; _mostrarInstalar(); }
    });
    window.addEventListener("appinstalled", () => { try { guardar("app:instalada", 1); } catch (e) {} _cerrarPromo(); });
  } catch (e) {}

  function _esApp() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; }
  function _esIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent || ""); }
  function _promoSnoozeOK(clave, dias) { const t = +cargar(clave, 0); return !t || (Date.now() - t) > dias * 86400000; }
  function _promoSnooze(clave) { try { guardar(clave, Date.now()); } catch (e) {} }
  function _cerrarPromo() { if (_promoEl) { _promoEl.remove(); _promoEl = null; } }

  function _banner(o) {
    _cerrarPromo();
    const d = document.createElement("div"); d.className = "promo-app";
    d.innerHTML =
      '<span class="pa-ic">' + o.icono + '</span>' +
      '<span class="pa-tx">' + o.texto + '</span>' +
      (o.accion ? '<button class="pa-ok" type="button">' + o.accion + '</button>' : '') +
      '<button class="pa-x" type="button" aria-label="Cerrar">✕</button>';
    d.querySelector(".pa-x").addEventListener("click", () => { try { o.onCerrar && o.onCerrar(); } catch (e) {} _cerrarPromo(); });
    if (o.accion) d.querySelector(".pa-ok").addEventListener("click", () => { try { o.onAccion(d.querySelector(".pa-ok")); } catch (e) { _cerrarPromo(); } });
    document.body.appendChild(d); _promoEl = d;
    if (window.requestAnimationFrame) requestAnimationFrame(() => d.classList.add("visible")); else d.classList.add("visible");
    return d;
  }

  function _mostrarInstalar() {
    if (!_promoSnoozeOK("promo:instalar", 4)) return;
    _banner({
      icono: "📲", accion: "Instalar",
      texto: "Instala <b>Cascarita</b> como app: entra más rápido y recibe el reto del día.",
      onAccion: async (btn) => {
        if (!_deferInstall) { _cerrarPromo(); return; }
        btn.disabled = true;
        try { _deferInstall.prompt(); const r = await _deferInstall.userChoice; if (!r || r.outcome !== "accepted") _promoSnooze("promo:instalar"); } catch (e) {}
        _deferInstall = null; _cerrarPromo();
      },
      onCerrar: () => _promoSnooze("promo:instalar"),
    });
  }

  async function _nudgeNotis() {
    const estado = await _pushEstado().catch(() => "no-soportado");
    if (estado !== "inactivo") return;                      // solo si SE PUEDE activar y no está ya activo
    if (!_promoSnoozeOK("promo:notis", 5)) return;
    _banner({
      icono: "🔔", accion: "Activar",
      texto: "¡Ya estás en la app! <b>Activa los avisos</b> y no te pierdas el reto del día ni tu quiniela.",
      onAccion: async (btn) => { btn.disabled = true; try { await activarAvisos(); } catch (e) {} _cerrarPromo(); },
      onCerrar: () => _promoSnooze("promo:notis"),
    });
  }

  // Empujón post-juego (navegador): tras completar un reto, ofrece activar avisos web
  // para volver mañana. Solo si SE PUEDE (push soportado, no activo) y NO es app instalada.
  // Convierte el tráfico frío (WhatsApp) en jugadores que regresan.
  async function _nudgeAvisosTrasJugar() {
    if (_avisoJugarHecho || location.protocol === "file:" || _esApp()) return;
    if (!_promoSnoozeOK("promo:avisos-jugar", 6)) return;
    const estado = await _pushEstado().catch(() => "no-soportado");
    if (estado !== "inactivo") return;                      // solo si se puede activar y no está activo
    _avisoJugarHecho = true;
    _banner({
      icono: "🔔", accion: "Avísame",
      texto: "¿Te aviso cuando salga <b>el reto de mañana</b>? Así no pierdes tu racha 🔥",
      onAccion: async (btn) => { btn.disabled = true; try { await activarAvisos(); } catch (e) {} _cerrarPromo(); },
      onCerrar: () => _promoSnooze("promo:avisos-jugar"),
    });
  }

  function _promoApp() {
    if (location.protocol === "file:") return;
    if (_consentEl) return;   // no competir con el banner de cookies; espera a la siguiente visita
    if (_esApp()) { _nudgeNotis(); return; }               // ya instalada → recomienda avisos
    if (!_promoSnoozeOK("promo:instalar", 4)) return;
    if (_esIOS()) {                                          // iPhone: no hay prompt programático → instrucciones
      _banner({
        icono: "📲", accion: null,
        texto: "Instala <b>Cascarita</b>: toca <b>Compartir</b> y luego <b>«Añadir a inicio»</b> 📥.",
        onCerrar: () => _promoSnooze("promo:instalar"),
      });
      return;
    }
    if (_deferInstall) _mostrarInstalar();                   // Android/desktop: botón directo
    else _promoInstalarPend = true;                          // aún no es instalable → se muestra cuando lo sea
  }

  // Arranque (cuando el DOM esté listo)
  function arranque() { initAuth(); try { _sndBoton(); } catch (e) {} agregarCopyright(); _leerReto(); _pwa(); try { _consentArranque(); } catch (e) {} try { _hitVisita(); } catch (e) {} setTimeout(_promoApp, 2800); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arranque);
  else arranque();

  try { window.__cascaritaPromo = { promoApp: _promoApp, esApp: _esApp, esIOS: _esIOS, banner: _banner, mostrarInstalar: _mostrarInstalar, cerrar: _cerrarPromo, nudgeAvisosTrasJugar: _nudgeAvisosTrasJugar }; } catch (e) {}

  return {
    apagado, fechaHoy, numeroDia, xmur3, mulberry32, indiceDelDia, rngDelDia,
    cargar, guardar, normaliza, copiar, paisES, bandera, banderaImg,
    guardarResultado, ranking, abrirRanking, salir, alCambiarSesion, urlEntrar, fijarUsuario, compartir, tarjetaImagen, compartirTarjeta, racha, marcarJugado, retar, jugadosHoy,
    semana, cofreHoy, abrirCofre, COFRE_META, reaccionCascara, toastLogros, escH, urlSegura,
    activarAvisos, desactivarAvisos,
    sonar, musica, ambiente, precargar, ajustarSonido, ajustesSonido: sndAjustes, _sonidos: () => ({ log: SND.log.slice(), musica: (SND.canales.musica || {}).fuente ? SND.canales.musica.pista : null, ambiente: (SND.canales.ambiente || {}).fuente ? SND.canales.ambiente.pista : null, estado: SND.ctx ? SND.ctx.state : "sin" }),
    consentimiento, medicionActiva, adsActivos, fijarConsentimiento, abrirBannerCookies, borrarCuenta
  };
})();
