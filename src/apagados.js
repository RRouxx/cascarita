// ============================================================
// Juegos apagados: el interruptor de Cascarita.
// Para APAGAR un juego, agrega su carpeta a la lista; para PRENDERLO, quítala. Luego publica (push a main).
// Nada se borra: el juego y sus archivos siguen en el repositorio, listos para volver.
//
// Mientras un juego está apagado, el Worker:
//   · manda /<juego>/ (y todo lo que cuelga de ahí) a la portada (302, temporal);
//   · quita del HTML su tarjeta de la portada y todo elemento marcado con data-juego="<juego>";
//   · avisa al navegador (window.CASCARITA_APAGADOS) para que no salga en «Sigue con estos» ni en el reto del día;
//   · lo quita del sitemap;
//   · esconde sus logros a quien no los tenga (quien ya los ganó los conserva).
// ============================================================

export const APAGADOS = ["bingo", "conecta"];   // apagados el 2026-12-21 a pedido de RRoux

const apagado = new Set(APAGADOS);

// ¿La ruta es la página (o algo dentro de la carpeta) de un juego apagado? Devuelve la carpeta o null.
export function rutaApagada(pathname) {
  const m = /^\/([a-z0-9-]+)(?:\/|$|\/index\.html$)/i.exec(pathname || "");
  return m && apagado.has(m[1].toLowerCase()) ? m[1].toLowerCase() : null;
}

// El sitemap sin las <url> de los juegos apagados.
export function sitemapSinApagados(xml) {
  return String(xml).replace(/[ \t]*<url>\s*<loc>[^<]*<\/loc>[\s\S]*?<\/url>\s*\n?/g, u => {
    const loc = /<loc>([^<]*)<\/loc>/.exec(u)[1];
    try { return rutaApagada(new URL(loc).pathname) ? "" : u; } catch { return u; }
  });
}

// Selectores CSS de lo que se quita del HTML de cualquier página.
export function selectoresApagados() {
  return APAGADOS.flatMap(k => [`[data-juego="${k}"]`, `a.j[href="${k}/"]`, `a.j[href="/${k}/"]`]);
}

// El aviso para el navegador (va al final del <head>).
export const avisoApagados = () => `<script>window.CASCARITA_APAGADOS=${JSON.stringify(APAGADOS)};</script>`;
