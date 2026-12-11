// Reglas sin Electron, para poder probarlas con node --test

function minutos(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// true si ahora toca estar en foco (sesion manual u horario)
function enFoco(config, ahora = new Date()) {
  if (config.focoHasta > ahora.getTime()) return true;
  const h = config.horario;
  if (!h.activo || !h.dias.includes(ahora.getDay())) return false;
  const actual = ahora.getHours() * 60 + ahora.getMinutes();
  const desde = minutos(h.desde);
  const hasta = minutos(h.hasta);
  // Horario que pasa de medianoche, por ejemplo 22:00 a 02:00
  if (desde > hasta) return actual >= desde || actual < hasta;
  return actual >= desde && actual < hasta;
}

// Primer juego activo que esta abierto (procesos: Set de nombres de .exe en minusculas)
function juegoAbierto(juegos, procesos) {
  return juegos.find((j) => j.activo && j.exes.some((e) => procesos.has(e))) || null;
}

// Junta los juegos encontrados con los guardados: mantiene si estaban activos y los manuales
function fusionar(guardados, encontrados) {
  const juegos = encontrados.map((n) => {
    const viejo = guardados.find((v) => v.nombre === n.nombre && v.origen === n.origen);
    return { ...n, activo: viejo ? viejo.activo : true };
  });
  return [...juegos, ...guardados.filter((j) => j.origen === 'Manual')];
}

// Web activa de la lista que corresponde al host (tambien subdominios: m.youtube.com)
function webVigilada(host, webs) {
  if (!host) return null;
  const h = host.toLowerCase().replace(/^www\./, '');
  const web = webs.find((w) => w.activo && (h === w.dominio || h.endsWith('.' + w.dominio)));
  return web ? web.dominio : null;
}

// "https://www.YouTube.com/watch?v=1" -> "youtube.com" (null si no parece una web)
function normalizarDominio(texto) {
  const d = String(texto).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d : null;
}

module.exports = { enFoco, juegoAbierto, fusionar, webVigilada, normalizarDominio };
