// Proceso principal: vigila juegos y webs, muestra el aviso y el icono de la bandeja
const { app, BrowserWindow, Tray, Menu, ipcMain, dialog, screen, shell, Notification } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { buscarJuegos } = require('./games');
const { enFoco, juegoDelante, fusionar, webVigilada, normalizarDominio } = require('./reglas');
const {
  sumarFoco, sumarJuego, sumarAviso, sumarMotivo, sumarDescanso, sumarObjetivo,
  segundosJugados, descansosLibres, racha, resumen,
} = require('./registro');
const { programaDelante } = require('./ventana');

const MINUTOS_REPETIR = 2; // si dices "lo cierro" y sigue abierto, vuelve a avisar
const MINUTOS_PRORROGA = 5;
const MINUTOS_PRORROGA_LIMITE = 15; // al pasarte del limite de juego, para acabar la partida
const MINUTOS_DESCANSO = 5;
const SEGUNDOS_PAUSA = 5; // pausa para respirar antes de poder pulsar "lo cierro"
const AVISOS_PAUSA_CORTA = 2; // a partir del tercer aviso de lo mismo, la pausa es larga
const SEGUNDOS_PAUSA_LARGA = 10;
const SEGUNDOS_WEB_VALIDA = 70; // la extension informa cada 30 s; si deja de hacerlo, se olvida la web
const CADA_MS = 3000;
const PUERTO = 47615; // la extension del navegador habla con la app por aqui
const WEBS_INICIALES = ['youtube.com', 'x.com', 'twitter.com'];
const PRELOAD = path.join(__dirname, 'preload.js');
const EXTENSION = app.isPackaged ? path.join(process.resourcesPath, 'extension') : path.join(__dirname, '..', 'extension');

let config;
let ventana = null;
let aviso = null;
let avisoClave = null; // que esta avisando el aviso abierto ("juego:...", "web:..." o "limite")
let avisoNombre = null; // lo mismo, tal como sale en el registro
let avisoVideo = null; // video de YouTube que tenias abierto al salir el aviso
let tray = null;
let ultimoFoco = null;
let saliendo = false;
let webActiva = { host: null, video: null, hora: 0 }; // pestana activa del navegador, segun la extension
const silencio = {}; // clave -> hasta cuando no se avisa
let veces = {}; // clave -> avisos en este rato de foco
const videosPermitidos = new Set(); // videos para estudiar, hasta que acabe el foco
let descansoHasta = 0;
let notificacion = null; // la de fin de sesion
let registro = {};
let ultimoTick = null; // ultima vez que se sumo tiempo
let sinGuardar = 0; // segundos que aun no estan en el disco

const rutaConfig = () => path.join(app.getPath('userData'), 'config.json');
const rutaRegistro = () => path.join(app.getPath('userData'), 'registro.json');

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
  // Configs de versiones anteriores
  if (!c.webs) c.webs = WEBS_INICIALES.map((dominio) => ({ dominio, activo: true }));
  if (!c.videos) c.videos = [];
  if (c.arranque === undefined) c.arranque = true;
  if (!c.objetivo) c.objetivo = '';
  if (!c.limiteJuego) c.limiteJuego = 0; // minutos al dia, 0 = sin limite
  return c;
}

function guardarConfig() {
  fs.writeFileSync(rutaConfig(), JSON.stringify(config, null, 2));
}

function cargarRegistro() {
  try {
    return JSON.parse(fs.readFileSync(rutaRegistro(), 'utf8'));
  } catch {
    return {};
  }
}

function guardarRegistro() {
  sinGuardar = 0;
  fs.writeFileSync(rutaRegistro(), JSON.stringify(registro, null, 2));
}

const limitePasado = () => config.limiteJuego > 0 && segundosJugados(registro) >= config.limiteJuego * 60;
// Sin poder aflojar las reglas de los juegos
const juegosBloqueados = () => enFoco(config) || limitePasado();
// Sesion terminada de la que aun no has dicho si acabaste el objetivo
const objetivoPendiente = () => (config.focoHasta <= Date.now() ? config.objetivo : '');

function estado() {
  return {
    enFoco: enFoco(config),
    juegosBloqueados: juegosBloqueados(),
    objetivoPendiente: objetivoPendiente(),
    descansoHasta,
    descansos: descansosLibres(registro),
    racha: racha(registro),
    config,
    registro: resumen(registro),
    instalada: app.isPackaged,
  };
}

// Suma el tiempo desde la ultima vez (si el PC ha estado suspendido, ese rato no cuenta)
function contarTiempo(foco, juego) {
  const ahora = Date.now();
  const segundos = ultimoTick ? Math.min((ahora - ultimoTick) / 1000, 10) : 0;
  ultimoTick = ahora;
  if (foco) sumarFoco(registro, segundos);
  if (juego) sumarJuego(registro, juego.nombre, segundos);
  if (foco || juego) sinGuardar += segundos;
  if (sinGuardar >= 60 || (!foco && !juego && sinGuardar)) guardarRegistro();
}

// Solo en la version instalada: se apunta para arrancar con Windows, o se quita
function aplicarArranque() {
  if (!app.isPackaged) return;
  const apuntada = app.getLoginItemSettings().launchItems.some((i) => i.name === 'Foco');
  if (apuntada !== config.arranque) app.setLoginItemSettings({ openAtLogin: config.arranque, name: 'Foco', args: ['--oculto'] });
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
          const { host, video } = JSON.parse(cuerpo);
          webActiva = {
            host: typeof host === 'string' ? host : null,
            video: /^[\w-]{11}$/.test(video) ? video : null,
            hora: Date.now(),
          };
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

// Juego o web vigilada que estas usando ahora
function queEstasUsando(juego, ahora) {
  if (juego) return { clave: 'juego:' + juego.nombre, nombre: juego.nombre, texto: `Estas jugando a ${juego.nombre}` };

  if (videosPermitidos.has(webActiva.video)) return null;
  const reciente = ahora - webActiva.hora < SEGUNDOS_WEB_VALIDA * 1000;
  const web = reciente ? webVigilada(webActiva.host, config.webs) : null;
  return web ? { clave: 'web:' + web, nombre: web, texto: `Estas en ${web}` } : null;
}

// Fuera del foco (o en un descanso) solo se avisa si te pasas del limite de juego
function tePasasDelLimite(juego) {
  if (!juego || !limitePasado()) return null;
  const minutos = Math.floor(segundosJugados(registro) / 60);
  return { clave: 'limite', nombre: 'Limite de juego', texto: `Hoy llevas ${minutos} min jugando (tu limite es ${config.limiteJuego})` };
}

function videoAlAzar() {
  const videos = config.videos.filter((v) => fs.existsSync(v));
  if (!videos.length) return null;
  return pathToFileURL(videos[Math.floor(Math.random() * videos.length)]).href;
}

function abrirAviso(objetivo) {
  avisoClave = objetivo.clave;
  avisoNombre = objetivo.nombre;
  avisoVideo = avisoClave.startsWith('web:') ? webActiva.video : null;
  veces[avisoClave] = (veces[avisoClave] || 0) + 1;
  sumarAviso(registro, avisoNombre);
  guardarRegistro();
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
  const datos = {
    texto: objetivo.texto,
    limite: avisoClave === 'limite',
    ibasA: config.focoHasta > Date.now() ? config.objetivo : '',
    video: videoAlAzar(),
    minutos: minutosProrroga(),
    repetir: MINUTOS_REPETIR,
    veces: veces[avisoClave],
    espera: veces[avisoClave] > AVISOS_PAUSA_CORTA ? SEGUNDOS_PAUSA_LARGA : SEGUNDOS_PAUSA,
    descansos: avisoClave === 'limite' ? 0 : descansosLibres(registro),
    minutosDescanso: MINUTOS_DESCANSO,
    puedePermitir: Boolean(avisoVideo),
  };
  aviso.webContents.once('did-finish-load', () => aviso.webContents.send('aviso', datos));
  aviso.loadFile(path.join(__dirname, 'aviso.html'));
}

const minutosProrroga = () => (avisoClave === 'limite' ? MINUTOS_PRORROGA_LIMITE : MINUTOS_PRORROGA);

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

// Guarda por que lo necesitas. Devuelve false si no lo has explicado
function apuntarMotivo(motivo) {
  const texto = String(motivo).trim();
  if (!avisoClave || texto.length < 10) return false;
  sumarMotivo(registro, avisoNombre, texto);
  guardarRegistro();
  return true;
}

// Al acabar una sesion con objetivo, pregunta si lo has hecho
function preguntarObjetivo() {
  if (notificacion || !objetivoPendiente()) return;
  notificacion = new Notification({ title: 'Foco terminado', body: `Has acabado "${config.objetivo}"?` });
  notificacion.on('click', mostrarVentana);
  notificacion.show();
}

async function vigilar() {
  const delante = await programaDelante();
  const ahora = Date.now();
  const foco = enFoco(config);
  const avisar = foco && descansoHasta <= ahora; // en un descanso no se avisa
  const juego = juegoDelante(config.juegos, delante.exe);
  const usando = queEstasUsando(juego, ahora);
  // Distraido no cuenta como foco, aunque el aviso este silenciado
  contarTiempo(avisar && !usando && !aviso, juego);
  if (foco !== ultimoFoco) {
    ultimoFoco = foco;
    veces = {};
    videosPermitidos.clear();
    descansoHasta = 0;
    actualizarTray(foco);
  }
  preguntarObjetivo();
  if (ventana && ventana.isVisible()) ventana.webContents.send('estado', estado());
  if (!avisar && avisoClave !== 'limite') cerrarAviso();

  // Con el aviso delante no cambia nada (la extension dice que ya no estas en el navegador, pero es por el aviso)
  if (!delante.pid || (aviso && delante.pid === process.pid)) return;
  const objetivo = avisar ? usando : tePasasDelLimite(juego);
  // Si ya no lo estas usando (o esta silenciado), el aviso se va solo
  if (!objetivo || silencio[objetivo.clave] > ahora) return cerrarAviso();
  if (avisoClave === objetivo.clave) return;
  cerrarAviso();
  abrirAviso(objetivo);
}

function empezarFoco(min, objetivo = '') {
  if (!(min >= 1 && min <= 480)) return;
  if (objetivoPendiente()) responderObjetivo('sin responder');
  if (objetivo) config.objetivo = objetivo;
  // Solo se puede alargar, nunca acortar
  config.focoHasta = Math.max(config.focoHasta, Date.now() + min * 60000);
  guardarConfig();
  vigilar();
}

function responderObjetivo(resultado) {
  if (!objetivoPendiente()) return;
  sumarObjetivo(registro, config.objetivo, resultado);
  guardarRegistro();
  config.objetivo = '';
  guardarConfig();
  if (notificacion) notificacion.close();
  notificacion = null;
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
ipcMain.handle('empezar-foco', (e, min, objetivo) => {
  empezarFoco(Number(min), String(objetivo).trim());
  return estado();
});
ipcMain.handle('responder-objetivo', (e, resultado) => {
  responderObjetivo(resultado);
  return estado();
});
ipcMain.handle('descansar', () => {
  if (enFoco(config) && descansoHasta <= Date.now() && descansosLibres(registro)) {
    sumarDescanso(registro);
    guardarRegistro();
    descansoHasta = Date.now() + MINUTOS_DESCANSO * 60000;
    cerrarAviso();
  }
  return estado();
});
// Con las reglas bloqueadas, el limite solo se puede bajar
ipcMain.handle('guardar-limite', (e, valor) => {
  const min = Math.floor(Number(valor));
  const masEstricto = min > 0 && (!config.limiteJuego || min < config.limiteJuego);
  if (min >= 0 && min <= 1440 && (masEstricto || !juegosBloqueados())) {
    config.limiteJuego = min;
    guardarConfig();
  }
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
  if (!juegosBloqueados() && config.juegos[i]) {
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
ipcMain.handle('cambiar-arranque', (e, activo) => {
  if (!enFoco(config)) {
    config.arranque = activo;
    guardarConfig();
    aplicarArranque();
  }
  return estado();
});
ipcMain.on('abrir-extension', () => shell.openPath(EXTENSION));
ipcMain.on('lo-cierro', () => silenciar(MINUTOS_REPETIR));
ipcMain.on('prorroga', (e, motivo) => {
  if (apuntarMotivo(motivo)) silenciar(minutosProrroga());
});
ipcMain.on('permitir-video', (e, motivo) => {
  if (!avisoVideo || !apuntarMotivo(motivo)) return;
  videosPermitidos.add(avisoVideo);
  cerrarAviso();
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId('com.zxk1019.foco'); // para que salgan las notificaciones
  app.on('second-instance', mostrarVentana);
  // Al cerrar ventanas la app sigue en la bandeja
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => {
    if (sinGuardar) guardarRegistro();
  });
  app.whenReady().then(() => {
    config = cargarConfig();
    guardarConfig();
    registro = cargarRegistro();
    aplicarArranque();
    abrirServidor();
    tray = new Tray(path.join(__dirname, 'icon.png'));
    tray.on('click', mostrarVentana);
    // Al arrancar con Windows se queda en la bandeja
    if (!process.argv.includes('--oculto')) mostrarVentana();
    vigilar();
    setInterval(vigilar, CADA_MS);
  });
}
