// Registro de cada dia: tiempo en foco, avisos y motivos. Sin Electron, para poder probarlo

function claveDia(fecha) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function diaDe(registro, fecha) {
  const clave = claveDia(fecha);
  if (!registro[clave]) registro[clave] = { segundos: 0, avisos: {}, motivos: [] };
  return registro[clave];
}

function sumarFoco(registro, segundos, fecha = new Date()) {
  diaDe(registro, fecha).segundos += segundos;
}

function sumarAviso(registro, nombre, fecha = new Date()) {
  const { avisos } = diaDe(registro, fecha);
  avisos[nombre] = (avisos[nombre] || 0) + 1;
}

function sumarMotivo(registro, nombre, motivo, fecha = new Date()) {
  diaDe(registro, fecha).motivos.push({ hora: fecha.toTimeString().slice(0, 5), nombre, motivo });
}

// Los ultimos 7 dias, el primero es hoy (los dias sin nada salen a cero)
function resumen(registro, hoy = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const clave = claveDia(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - i));
    const d = registro[clave] || { segundos: 0, avisos: {}, motivos: [] };
    return {
      dia: clave,
      minutos: Math.floor(d.segundos / 60),
      total: Object.values(d.avisos).reduce((a, b) => a + b, 0),
      avisos: Object.entries(d.avisos).sort((a, b) => b[1] - a[1]),
      motivos: d.motivos,
    };
  });
}

module.exports = { sumarFoco, sumarAviso, sumarMotivo, resumen };
