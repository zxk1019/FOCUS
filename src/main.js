// Proceso principal: vigila juegos y webs, muestra el aviso y el icono de la bandeja
const { app, BrowserWindow, Tray, Menu, ipcMain, dialog, screen } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFile } = require('child_process');
const { buscarJuegos } = require('./games');
const { enFoco, juegoAbierto, fusionar, webVigilada, normalizarDominio } = require('./reglas');

const MINUTOS_REPETIR = 2; // si dices "lo cierro" y sigue abierto, vuelve a avisar
const MINUTOS_PRORROGA = 5;
const SEGUNDOS_WEB_VALIDA = 70; // la extension informa cada 30 s; si deja de hacerlo, se olvida la web
const CADA_MS = 3000;
const PUERTO = 47615; // la extension del navegador habla con la app por aqui
const WEBS_INICIALES = ['youtube.com', 'x.com', 'twitter.com'];
const PRELOAD = path.join(__dirname, 'preload.js');

let config;
let ventana = null;
let aviso = null;
let avisoClave = null; // que esta avisando el aviso abierto ("juego:..." o "web:...")
let tray = null;
let ultimoFoco = null;
let saliendo = false;
let webActiva = { host: null, hora: 0 }; // pestana activa del navegador, segun la extension
const silencio = {}; // clave -> hasta cuando no se avisa

const rutaConfig = () => path.join(app.getPath('userData'), 'config.json');

function cargarConfig() {
  let c;
  try {
    c = JSON.parse(fs.readFileSync(rutaConfig(), 'utf8'));
  } catch {
    c = {
      juegos: fusionar([], buscarJuegos()),
      horario: { activo: false, dias: [1, 2, 3, 4, 5], desde: '16:00', hasta: '20:00' },
      focoHasta: 0,
    };
  }
  // Configs de antes de que hubiera webs o videos
  if (!c.webs) c.webs = WEBS_INICIALES.map((dominio) => ({ dominio, activo: true }));
  if (!c.videos) c.videos = [];
  return c;
}

function guardarConfig() {
  fs.writeFileSync(rutaConfig(), JSON.stringify(config, null, 2));
}

function estado() {
  return { enFoco: enFoco(config), config };
}

function responder(res, datos, codigo = 200) {
  res.writeHead(codigo, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(datos));
}

// Servidor solo para este PC: la extension dice que web tienes en la pestana activa
function abrirServidor() {
  const servidor = http.createServer((req, res) => {
    // Solo JSON: asi una pagina web cualquiera no puede mandar datos falsos
    if (req.method === 'POST' && req.url === '/activa' && req.headers['content-type'] === 'application/json') {
      let cuerpo = '';
      req.on('data', (trozo) => (cuerpo += trozo));
      req.on('end', () => {
        try {
          const { host } = JSON.parse(cuerpo);
          webActiva = { host: typeof host === 'string' ? host : null, hora: Date.now() };
          vigilar();
          return responder(res, { ok: true });
        } catch {}
        responder(res, { ok: false }, 400);
      });
      return;
    }
    responder(res, {}, 404);
  });
  servidor.on('error', (err) => console.error('No se pudo abrir el puerto', PUERTO, err.message));
  servidor.listen(PUERTO, '127.0.0.1');
}

// Nombres de los procesos abiertos, en minusculas
function procesosAbiertos() {
  return new Promise((resolve) => {
    execFile('tasklist', ['/fo', 'csv', '/nh'], { windowsHide: true }, (err, salida) => {
      if (err) return resolve(new Set());
      const nombres = salida.split(/\r?\n/).map((l) => l.split('","')[0].replace(/^"/, '').toLowerCase());
      resolve(new Set(nombres.filter(Boolean)));
    });
  });
}

// Juego o web vigilada que estas usando ahora (y que no esta silenciado)
function queEstasUsando(procesos, ahora) {
  const juegos = config.juegos.filter((j) => !(silencio['juego:' + j.nombre] > ahora));
  const juego = juegoAbierto(juegos, procesos);
  if (juego) return { clave: 'juego:' + juego.nombre, texto: `Estas jugando a ${juego.nombre}` };

  const reciente = ahora - webActiva.hora < SEGUNDOS_WEB_VALIDA * 1000;
  const web = reciente ? webVigilada(webActiva.host, config.webs) : null;
  if (web && !(silencio['web:' + web] > ahora)) return { clave: 'web:' + web, texto: `Estas en ${web}` };
  return null;
}

function videoAlAzar() {
  const videos = config.videos.filter((v) => fs.existsSync(v));
  if (!videos.length) return null;
  return pathToFileURL(videos[Math.floor(Math.random() * videos.length)]).href;
}

function abrirAviso(objetivo) {
  avisoClave = objetivo.clave;
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
  aviso = new BrowserWindow({
    x, y, width, height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    webPreferences: { preload: PRELOAD, autoplayPolicy: 'no-user-gesture-required' },
  });
  aviso.setAlwaysOnTop(true, 'screen-saver');
  // No se puede cerrar con Alt+F4, solo con sus botones
  aviso.on('close', (e) => {
    if (avisoClave) e.preventDefault();
  });
  const datos = { texto: objetivo.texto, video: videoAlAzar(), minutos: MINUTOS_PRORROGA, repetir: MINUTOS_REPETIR };
  aviso.webContents.once('did-finish-load', () => aviso.webContents.send('aviso', datos));
  aviso.loadFile(path.join(__dirname, 'aviso.html'));
}

function cerrarAviso() {
  const v = aviso;
  avisoClave = null;
  aviso = null;
  if (v && !v.isDestroyed()) v.destroy();
}

function silenciar(minutos) {
  if (!avisoClave) return;
  silencio[avisoClave] = Date.now() + minutos * 60000;
  cerrarAviso();
}

async function vigilar() {
  const foco = enFoco(config);
  if (foco !== ultimoFoco) {
    ultimoFoco = foco;
    actualizarTray(foco);
  }
  if (ventana && ventana.isVisible()) ventana.webContents.send('estado', estado());
  if (!foco) return cerrarAviso();

  const procesos = await procesosAbiertos();
  const objetivo = queEstasUsando(procesos, Date.now());
  // Si ya lo has cerrado, el aviso se va solo
  if (!objetivo) return cerrarAviso();
  if (avisoClave === objetivo.clave) return;
  cerrarAviso();
  abrirAviso(objetivo);
}

function empezarFoco(min) {
  if (!(min >= 1 && min <= 480)) return;
  // Solo se puede alargar, nunca acortar
  config.focoHasta = Math.max(config.focoHasta, Date.now() + min * 60000);
  guardarConfig();
  vigilar();
}

function mostrarVentana() {
  if (ventana) return ventana.show();
  ventana = new BrowserWindow({
    width: 560,
    height: 820,
    title: 'Foco',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: PRELOAD },
  });
  // La X la esconde en la bandeja, no cierra la app
  ventana.on('close', (e) => {
    if (!saliendo) {
      e.preventDefault();
      ventana.hide();
    }
  });
  ventana.loadFile(path.join(__dirname, 'index.html'));
}

function actualizarTray(foco) {
  tray.setToolTip(foco ? 'Foco: en foco' : 'Foco: libre');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir Foco', click: mostrarVentana },
      { label: 'Empezar foco 25 min', click: () => empezarFoco(25) },
      { label: 'Empezar foco 50 min', click: () => empezarFoco(50) },
      { type: 'separator' },
      {
        label: foco ? 'Salir (no se puede en foco)' : 'Salir',
        enabled: !foco,
        click: () => {
          saliendo = true;
          app.quit();
        },
      },
    ])
  );
}

ipcMain.handle('estado', () => estado());
ipcMain.handle('empezar-foco', (e, min) => {
  empezarFoco(Number(min));
  return estado();
});
// En foco no se pueden aflojar las reglas
ipcMain.handle('guardar-horario', (e, horario) => {
  if (!enFoco(config)) {
    config.horario = horario;
    guardarConfig();
  }
  return estado();
});
ipcMain.handle('cambiar-juego', (e, i, activo) => {
  if (!enFoco(config) && config.juegos[i]) {
    config.juegos[i].activo = activo;
    guardarConfig();
  }
  return estado();
});
ipcMain.handle('buscar-juegos', () => {
  config.juegos = fusionar(config.juegos, buscarJuegos());
  guardarConfig();
  return estado();
});
ipcMain.handle('anadir-exe', async () => {
  const r = await dialog.showOpenDialog(ventana, {
    filters: [{ name: 'Programas', extensions: ['exe'] }],
    properties: ['openFile'],
  });
  if (!r.canceled) {
    const exe = path.basename(r.filePaths[0]);
    config.juegos.push({ nombre: exe, origen: 'Manual', exes: [exe.toLowerCase()], activo: true });
    guardarConfig();
  }
  return estado();
});
// Anadir webs se puede en foco (endurece las reglas), desactivarlas no
ipcMain.handle('anadir-web', (e, texto) => {
  const dominio = normalizarDominio(texto);
  if (dominio && !config.webs.some((w) => w.dominio === dominio)) {
    config.webs.push({ dominio, activo: true });
    guardarConfig();
  }
  return estado();
});
ipcMain.handle('cambiar-web', (e, i, activo) => {
  if (!enFoco(config) && config.webs[i]) {
    config.webs[i].activo = activo;
    guardarConfig();
  }
  return estado();
});
ipcMain.handle('anadir-videos', async () => {
  const r = await dialog.showOpenDialog(ventana, {
    filters: [{ name: 'Videos', extensions: ['mp4', 'webm', 'm4v'] }],
    properties: ['openFile', 'multiSelections'],
  });
  if (!r.canceled) {
    for (const v of r.filePaths) if (!config.videos.includes(v)) config.videos.push(v);
    guardarConfig();
  }
  return estado();
});
ipcMain.handle('quitar-video', (e, i) => {
  config.videos.splice(i, 1);
  guardarConfig();
  return estado();
});
ipcMain.on('lo-cierro', () => silenciar(MINUTOS_REPETIR));
ipcMain.on('prorroga', (e, motivo) => {
  if (String(motivo).trim().length >= 10) silenciar(MINUTOS_PRORROGA);
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', mostrarVentana);
  // Al cerrar ventanas la app sigue en la bandeja
  app.on('window-all-closed', () => {});
  app.whenReady().then(() => {
    config = cargarConfig();
    guardarConfig();
    abrirServidor();
    tray = new Tray(path.join(__dirname, 'icon.png'));
    tray.on('click', mostrarVentana);
    mostrarVentana();
    vigilar();
    setInterval(vigilar, CADA_MS);
  });
}
