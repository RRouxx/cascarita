// Genera /aprende/equipos-liga-mx/index.html con texto ESTÁTICO (para SEO real:
// el contenido va en el HTML, no renderizado por JS). Datos de los datasets +
// intros escritas a mano por club. Correr: node scripts/build-aprende.mjs
import fs from "node:fs";

const clubes = JSON.parse(fs.readFileSync("data/clubes.json", "utf8")).clubes.filter(c => c.liga === "Liga MX");
const jugadores = JSON.parse(fs.readFileSync("data/jugadores.json", "utf8")).jugadores;

// Intros honestas por club (identidad + ciudad; sin inventar datos dudosos).
const INTRO = {
  "América": "El club más ganador del fútbol mexicano. Las Águilas, de la Ciudad de México, protagonizan con Chivas el Clásico Nacional, el partido más visto del país.",
  "Guadalajara": "El Rebaño Sagrado, de Guadalajara, Jalisco. Su seña de identidad es histórica: juega solo con futbolistas mexicanos. Junto al América forma el Clásico Nacional.",
  "Cruz Azul": "La Máquina Celeste, de la Ciudad de México. Uno de los clubes más queridos y con más títulos de la Liga MX.",
  "Pumas UNAM": "El club universitario de la UNAM, en la Ciudad de México. Cantera reconocida y una afición muy fiel en Ciudad Universitaria.",
  "Tigres UANL": "Los Felinos de la Universidad Autónoma de Nuevo León, en Monterrey. Una de las plantillas más competitivas del país en la última década.",
  "Monterrey": "Rayados, de Monterrey, Nuevo León. Junto a Tigres protagoniza el Clásico Regiomontano, uno de los más intensos de México.",
  "Toluca": "Los Diablos Rojos, del Estado de México. Juegan en una de las ciudades a mayor altitud de la liga, un factor que se siente en cada visita.",
  "Pachuca": "Los Tuzos, de Hidalgo. Es el club de fútbol más antiguo de México y una fábrica constante de jóvenes talentos.",
  "León": "La Fiera, de Guanajuato. Club de tradición y protagonista habitual en la pelea por el título.",
  "Santos": "Los Guerreros, de Torreón, Coahuila. Identidad norteña y una cantera que ha dado muchos seleccionados nacionales.",
  "Atlas": "Los Rojinegros, de Guadalajara. Comparten ciudad con Chivas en el Clásico Tapatío y presumen una de las aficiones más apasionadas.",
  "Necaxa": "Los Rayos, de Aguascalientes. Club histórico del fútbol mexicano, con títulos de liga en su palmarés.",
  "Puebla": "La Franja, de Puebla. Club tradicional del centro del país.",
  "Atlético de San Luis": "Club de San Luis Potosí, ligado al Atlético de Madrid, con un proyecto de identidad rojiblanca.",
  "Querétaro": "Los Gallos Blancos, de Querétaro. Club del Bajío con una afición fiel.",
  "FC Juarez": "Los Bravos, de Ciudad Juárez, Chihuahua. El fútbol de primera división en la frontera norte.",
  "Tijuana": "Los Xolos, de Tijuana, Baja California. Club fronterizo campeón de liga y con fuerte identidad regional.",
  "Atlante": "Los Potros de Hierro, club histórico de la Ciudad de México, de regreso en la primera división de la Liga MX.",
};

const POS = { POR: "porteros", DEF: "defensas", MED: "mediocampistas", DEL: "delanteros" };
const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const paisES = { Mexico: "México", Argentina: "Argentina", Colombia: "Colombia", Uruguay: "Uruguay", Chile: "Chile", Brazil: "Brasil", Ecuador: "Ecuador", Paraguay: "Paraguay", Spain: "España", France: "Francia", Portugal: "Portugal", "United States": "Estados Unidos", USA: "Estados Unidos", Venezuela: "Venezuela", Peru: "Perú",
  "Cape Verde Islands": "Cabo Verde", Italy: "Italia", Nigeria: "Nigeria", Panama: "Panamá", Honduras: "Honduras", Montenegro: "Montenegro", Morocco: "Marruecos",
  Guatemala: "Guatemala", "Costa Rica": "Costa Rica", Canada: "Canadá", Senegal: "Senegal", Cameroon: "Camerún", Netherlands: "Países Bajos", Germany: "Alemania", Jamaica: "Jamaica", "El Salvador": "El Salvador" };

const slug = n => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
const escudo = c => `/assets/escudos/${esc(c.id)}.png`;

function bloqueClub(club) {
  const nombre = club.nombre;
  const plantel = jugadores.filter(p => p.equipo === nombre);
  const porPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  plantel.forEach(p => { if (porPos[p.pos] != null) porPos[p.pos]++; });
  const extranjeros = [...new Set(plantel.filter(p => p.nac && p.nac !== "Mexico").map(p => paisES[p.nac] || p.nac))];
  const destacados = plantel
    .filter(p => (p.goles || 0) > 0 || p.titular)
    .sort((a, b) => (b.goles || 0) - (a.goles || 0) || (b.partidos || 0) - (a.partidos || 0))
    .slice(0, 6);
  const intro = INTRO[nombre] || `Uno de los 18 clubes de la Liga MX.`;
  const cifra = (n, e) => `<div><b>${n}</b><small>${e}</small></div>`;
  return `
      <article class="bloque" id="${slug(nombre)}">
        <div class="club-cab"><img src="${escudo(club)}" alt="" width="60" height="60" loading="lazy"><h2>${esc(nombre)}</h2></div>
        <p>${esc(intro)}</p>
        <div class="plantel">${cifra(plantel.length, "jugadores")}${cifra(porPos.POR, "porteros")}${cifra(porPos.DEF, "defensas")}${cifra(porPos.MED, "medios")}${cifra(porPos.DEL, "delanteros")}</div>
        <p>${extranjeros.length ? `Refuerzos extranjeros de ${extranjeros.slice(0, 6).join(", ")}${extranjeros.length > 6 ? " y más" : ""}.` : "Plantel mayoritariamente mexicano."}</p>
        ${destacados.length ? `<p class="tenue"><b>Algunos nombres del plantel${TORNEO_GOLES ? ` (goles en el ${TORNEO_GOLES})` : ""}:</b></p>
        <div class="chips">${destacados.map(p => `<span>${esc(p.nombre)}${p.goles ? ` <small>${p.goles} ${p.goles === 1 ? "gol" : "goles"}</small>` : ""}</span>`).join("")}</div>` : ""}
        <p class="tenue">¿Reconoces a los jugadores de ${esc(nombre)}? Ponte a prueba en <a href="/wordle/">¿Quién es?</a> o arma tu quinteto en el <a href="/manager/">Mini-manager</a>.</p>
      </article>`;
}

// Torneo de las PLANTILLAS (sale de la fecha de los datos): enero a mayo = Clausura,
// junio a noviembre = Apertura, diciembre = el Clausura que viene. Los GOLES son del
// último torneo terminado (data.torneo), que es otro: por eso se nombran aparte.
const DATOS = JSON.parse(fs.readFileSync("data/jugadores.json", "utf8"));
const act = String(DATOS.actualizado || "");
const anio = +act.slice(0, 4) || new Date().getFullYear(), mes = +act.slice(5, 7) || 1;
const TORNEO = mes <= 5 ? "Clausura " + anio : mes <= 11 ? "Apertura " + anio : "Clausura " + (anio + 1);
const TORNEO_GOLES = DATOS.torneo || "";

const bloques = clubes.map(c => bloqueClub(c)).join("\n");
const totalJug = jugadores.length;

const html = `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2452147421495188" crossorigin="anonymous"></script>
  <title>Los 18 equipos de la Liga MX (${TORNEO}): plantillas y guía | Cascarita</title>
  <meta name="description" content="Guía de los 18 equipos de la Liga MX en el ${TORNEO}: identidad, ciudad y plantillas actuales de América, Chivas, Cruz Azul, Tigres, Monterrey y todos los demás. Con ${totalJug} jugadores registrados.">
  <link rel="canonical" href="https://cascaritas.com.mx/aprende/equipos-liga-mx/">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/icon-180.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="theme-color" content="#0b1310">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Cascarita">
  <meta property="og:title" content="Los 18 equipos de la Liga MX (${TORNEO})">
  <meta property="og:description" content="Identidad, ciudad y plantillas actuales de los 18 clubes de la Liga MX.">
  <meta property="og:image" content="https://cascaritas.com.mx/assets/og.png">
  <meta property="og:url" content="https://cascaritas.com.mx/aprende/equipos-liga-mx/">
  <link rel="stylesheet" href="../../assets/hub.css">
  <link rel="stylesheet" href="/assets/marco.css">
  <link rel="stylesheet" href="/assets/nuevo.css">
  <link rel="stylesheet" href="/assets/juego.css">
  <link rel="stylesheet" href="/assets/articulo.css">
  <link rel="preload" href="/assets/fuentes/lilita-one.woff2" as="font" type="font/woff2" crossorigin>
</head>
<body>
  <header class="barra">
    <a class="logo" href="/"><img src="/assets/cascara/listo.webp" alt="" width="46" height="46">Cascarita</a>
  </header>
  <main class="contenedor">
    <div class="art">
      <div class="migas"><a href="/">Inicio</a> › <a href="/aprende/">Aprende</a> › Equipos de la Liga MX</div>
      <div class="encabezado"><h1>Los 18 equipos de la Liga MX (${TORNEO})</h1></div>
      <p class="lede">La Liga MX es la primera división del fútbol mexicano. En el ${TORNEO} la disputan 18 clubes, desde gigantes como el América y las Chivas hasta plazas de tradición como Pachuca, Toluca o Necaxa. Abajo encontrarás la identidad de cada equipo y un resumen de su plantilla actual, con ${totalJug} jugadores registrados en total. Todos los datos vienen de fuentes públicas y se actualizan cada semana.</p>

      <section class="bloque">
        <h2>Ir a un equipo</h2>
        <div class="chips">${clubes.map(c => `<a href="#${slug(c.nombre)}"><img src="${escudo(c)}" alt="" width="24" height="24" loading="lazy">${esc(c.nombre)}</a>`).join("")}</div>
      </section>
      ${bloques}

      <section class="bloque">
        <h2>Pon a prueba lo que sabes</h2>
        <p>Si te sabes las plantillas de la Liga MX, Cascarita tiene un reto diario para ti: adivina al futbolista misterioso en <a href="/wordle/">¿Quién es?</a>, reconstruye su carrera en <a href="/trayectoria/">La Trayectoria</a>, arma tu quinteto de la jornada en el <a href="/manager/">Mini-manager</a> o compite en la <a href="/quiniela/">Quiniela</a> con tus amigos. Todos los juegos son gratis y cambian cada día.</p>
      </section>
      <p><a href="/aprende/">Volver a Aprende</a> · <a href="/">Ver todos los juegos</a></p>
    </div>
    <div class="anuncio">Espacio para anuncio</div>
  </main>
  <footer class="pie">
    <a href="/">Volver a Cascarita</a> · Datos de fuentes públicas, actualizados cada semana
  </footer>
  <script src="/assets/hub.js"></script>
  <script src="/assets/marco.js"></script>
</body>
</html>
`;

fs.mkdirSync("aprende/equipos-liga-mx", { recursive: true });
fs.writeFileSync("aprende/equipos-liga-mx/index.html", html);
console.log("aprende/equipos-liga-mx/index.html generado · " + clubes.length + " clubes · " + totalJug + " jugadores");
