// Puente entre las ventanas y el proceso principal
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('foco', {
  estado: () => ipcRenderer.invoke('estado'),
  empezarFoco: (min) => ipcRenderer.invoke('empezar-foco', min),
  guardarHorario: (horario) => ipcRenderer.invoke('guardar-horario', horario),
  cambiarJuego: (i, activo) => ipcRenderer.invoke('cambiar-juego', i, activo),
  buscarJuegos: () => ipcRenderer.invoke('buscar-juegos'),
  anadirExe: () => ipcRenderer.invoke('anadir-exe'),
  anadirWeb: (texto) => ipcRenderer.invoke('anadir-web', texto),
  cambiarWeb: (i, activo) => ipcRenderer.invoke('cambiar-web', i, activo),
  anadirVideos: () => ipcRenderer.invoke('anadir-videos'),
  quitarVideo: (i) => ipcRenderer.invoke('quitar-video', i),
  cambiarArranque: (activo) => ipcRenderer.invoke('cambiar-arranque', activo),
  abrirExtension: () => ipcRenderer.send('abrir-extension'),
  onEstado: (cb) => ipcRenderer.on('estado', (e, s) => cb(s)),
  // Ventana de aviso
  onAviso: (cb) => ipcRenderer.on('aviso', (e, datos) => cb(datos)),
  prorroga: (motivo) => ipcRenderer.send('prorroga', motivo),
  loCierro: () => ipcRenderer.send('lo-cierro'),
});
