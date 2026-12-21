/* ============================================================
   Vitrina de logros (Cascarita 2.0, fase 3) — la usan /cuenta (la tuya, con progreso) y /jugador (pública)
   Todo lo que pinta viene de /api/logros o /api/jugador (las reglas viven en src/logros.js).
   ============================================================ */
window.Vitrina = (function () {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const segura = u => (/^\/assets\/logros\/[a-z0-9_]+\.webp$/.test(String(u || "")) ? u : "");
  const color = c => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#9aa4ad");
  const fmt = n => new Intl.NumberFormat("es-MX", { notation: n >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n || 0);
  const COLORES = { comun: "#9aa4ad", poco: "#34d17f", raro: "#3b8cff", epico: "#a06bff", iconico: "#ff4d6d", legendario: "#f5c518" };

  // Tarjeta de nivel: insignia + nombre + puntos + barra al siguiente.
  function nivel(n) {
    if (!n) return "";
    const sig = n.siguiente;
    const pct = sig ? Math.max(4, Math.min(100, Math.round((n.puntos - n.desde) / (sig.desde - n.desde) * 100))) : 100;
    return `<div class="vt-nivel" style="--nv:${color(n.color)}">
      <img src="/assets/logros/${esc(n.id)}.webp" alt="" width="64" height="64">
      <div class="vt-nv-txt"><small>Nivel</small><b>${esc(n.nombre)}</b>
        <div class="vt-barra"><i style="width:${pct}%"></i></div>
        <span class="vt-nv-sub">${fmt(n.puntos)} pts${sig ? ` · ${fmt(sig.desde - n.puntos)} para ${esc(sig.nombre)}` : " · ¡nivel máximo!"}</span>
      </div></div>`;
  }

  // Rejilla de insignias (solo desbloqueadas): imagen + nombre.
  function rejilla(logros) {
    if (!logros.length) return `<p class="vt-vacio">Aún no hay insignias. ¡Juega un reto y desbloquea la primera!</p>`;
    return `<div class="vt-rejilla">${logros.map(l =>
      `<div class="vt-ins" title="${esc(l.desc)}">${l.nuevo ? '<span class="vt-nuevo">Nuevo</span>' : ""}` +
      `<img src="${esc(segura(l.arte))}" alt="" width="64" height="64" loading="lazy"><span>${esc(l.nombre)}</span></div>`).join("")}</div>`;
  }

  // Lista completa por grupo, con progreso de lo que falta.
  function lista(logros, grupos) {
    return Object.keys(grupos).map(g => {
      const del = logros.filter(l => l.grupo === g);
      if (!del.length) return "";
      const n = del.filter(l => l.tiene).length;
      return `<h3 class="vt-grupo">${esc(grupos[g])} <span>${n}/${del.length}</span></h3>` + del.map(l => {
        const prog = !l.tiene && l.meta > 1 && l.valor != null
          ? `<div class="vt-barra chica"><i style="width:${Math.round(Math.min(1, l.valor / l.meta) * 100)}%"></i></div><small class="vt-prog">${fmt(l.valor)} / ${fmt(l.meta)}</small>` : "";
        const img = segura(l.arte) ? `<img src="${esc(l.arte)}" alt="" width="48" height="48" loading="lazy">` : `<span class="vt-secreto">?</span>`;
        return `<div class="vt-fila${l.tiene ? "" : " bloq"}" style="--rz:${COLORES[l.rareza] || "#9aa4ad"}">${img}
          <div><b>${esc(l.nombre)}</b>${l.nuevo ? ' <span class="vt-nuevo">Nuevo</span>' : ""}<small>${esc(l.desc)}</small>${prog}</div>
          <span class="vt-rz">${l.tiene ? "✓" : ""}</span></div>`;
      }).join("");
    }).join("");
  }

  return { nivel, rejilla, lista, color };
})();
