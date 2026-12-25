// Dice que programa tienes delante (la ventana que estas usando)
const { execFile } = require('child_process');
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const GetForegroundWindow = user32.func('void* __stdcall GetForegroundWindow()');
const GetWindowThreadProcessId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(void* ventana, _Out_ uint32_t* pid)');

let ultimo = { pid: 0, exe: null };

// Nombre del .exe de un proceso, en minusculas
function nombreExe(pid) {
  return new Promise((resolve) => {
    execFile('tasklist', ['/fi', `PID eq ${pid}`, '/fo', 'csv', '/nh'], { windowsHide: true }, (err, salida) => {
      const m = err ? null : salida.match(/^"([^"]+)"/m);
      resolve(m ? m[1].toLowerCase() : null);
    });
  });
}

// pid 0: Windows esta cambiando de ventana y no hay ninguna delante
async function programaDelante() {
  const pid = [0];
  GetWindowThreadProcessId(GetForegroundWindow(), pid);
  if (pid[0] === ultimo.pid && ultimo.exe) return ultimo;
  ultimo = { pid: pid[0], exe: pid[0] ? await nombreExe(pid[0]) : null };
  return ultimo;
}

module.exports = { programaDelante };
