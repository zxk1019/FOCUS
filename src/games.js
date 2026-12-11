// Busca los juegos instalados en Steam, Epic y Riot
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// Carpetas de Steam que no son juegos
const NO_JUEGOS = ['wallpaper_engine', 'steamworks shared', 'steamvr'];

// Ejecutables que hay dentro de las carpetas de juegos pero no son el juego
const IGNORAR = /crash|report|setup|install|redist|dxsetup|unins|launcher|helper|update|anticheat|battleye|prereq|dotnet|bootstrap|cef|python/i;

function leer(ruta) {
  try {
    return fs.readFileSync(ruta, 'utf8');
  } catch {
    return '';
  }
}

// Todos los .exe de una carpeta (como mucho 5 niveles hacia dentro)
function buscarExes(carpeta, nivel = 0) {
  if (!carpeta || nivel > 5) return [];
  let entradas;
  try {
    entradas = fs.readdirSync(carpeta, { withFileTypes: true });
  } catch {
    return [];
  }
  const exes = [];
  for (const e of entradas) {
    if (e.isDirectory()) exes.push(...buscarExes(path.join(carpeta, e.name), nivel + 1));
    else if (/\.exe$/i.test(e.name) && !IGNORAR.test(e.name)) exes.push(e.name.toLowerCase());
  }
  return [...new Set(exes)];
}

function juegosSteam() {
  let steam;
  try {
    const salida = execFileSync('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { encoding: 'utf8', windowsHide: true });
    steam = salida.match(/SteamPath\s+REG_SZ\s+(.+)/)[1].trim();
  } catch {
    return [];
  }
  // Cada biblioteca de Steam (puede haber en otros discos)
  const vdf = leer(path.join(steam, 'steamapps', 'libraryfolders.vdf'));
  const bibliotecas = [...vdf.matchAll(/"path"\s+"(.+?)"/g)].map((m) => m[1].replace(/\\\\/g, '\\'));
  if (!bibliotecas.length) bibliotecas.push(steam);

  const juegos = [];
  for (const bib of bibliotecas) {
    const apps = path.join(bib, 'steamapps');
    let manifiestos = [];
    try {
      manifiestos = fs.readdirSync(apps).filter((f) => /^appmanifest_\d+\.acf$/.test(f));
    } catch {}
    for (const f of manifiestos) {
      const acf = leer(path.join(apps, f));
      const nombre = acf.match(/"name"\s+"(.+?)"/)?.[1];
      const dir = acf.match(/"installdir"\s+"(.+?)"/)?.[1];
      if (!nombre || !dir || NO_JUEGOS.includes(dir.toLowerCase())) continue;
      juegos.push({ nombre, origen: 'Steam', exes: buscarExes(path.join(apps, 'common', dir)) });
    }
  }
  return juegos;
}

function juegosEpic() {
  const dir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  let ficheros = [];
  try {
    ficheros = fs.readdirSync(dir).filter((f) => f.endsWith('.item'));
  } catch {
    return [];
  }
  const juegos = [];
  for (const f of ficheros) {
    try {
      const d = JSON.parse(leer(path.join(dir, f)));
      juegos.push({ nombre: d.DisplayName, origen: 'Epic', exes: buscarExes(d.InstallLocation) });
    } catch {}
  }
  return juegos;
}

function juegosRiot() {
  const carpetas = new Set();
  // Rutas que guarda el cliente de Riot (por si se instalo en otro sitio)
  const json = leer(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Riot Games', 'RiotClientInstalls.json'));
  try {
    for (const ruta of Object.keys(JSON.parse(json).associated_client || {})) {
      const m = ruta.match(/^(.*Riot Games[\\/][^\\/]+)/i);
      if (m) carpetas.add(path.normalize(m[1]));
    }
  } catch {}
  // Ruta por defecto
  try {
    for (const d of fs.readdirSync('C:\\Riot Games')) carpetas.add(path.join('C:\\Riot Games', d));
  } catch {}

  return [...carpetas]
    .filter((c) => path.basename(c).toLowerCase() !== 'riot client')
    .map((c) => ({ nombre: path.basename(c), origen: 'Riot', exes: buscarExes(c) }));
}

// Lista de juegos encontrados (sin los que no tienen ningun .exe)
function buscarJuegos() {
  return [...juegosSteam(), ...juegosEpic(), ...juegosRiot()].filter((j) => j.exes.length);
}

module.exports = { buscarJuegos };
