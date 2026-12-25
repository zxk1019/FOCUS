// Registro de cada dia: foco, juego, avisos, motivos, descansos y objetivos. Sin Electron, para poder probarlo

const SEGUNDOS_POR_DESCANSO = 25 * 60; // foco que hace falta para ganar un descanso
const SEGUNDOS_RACHA = 25 * 60; // foco minimo para que un dia cuente en la racha
const MINUTOS_POR_AVISO = 5; // lo que pierde la planta con cada aviso
const ETAPAS = [10, 25, 60, 120]; // minutos para que la planta pase a la etapa siguiente

function claveDia(fecha) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

const diaAntes = (fecha, dias) => new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() - dias);

// Dia completo, aunque no exista o sea de una version anterior
function leerDia(registro, fecha) {
  return { segundos: 0, avisos: {}, motivos: [], juegos: {}, descansos: 0, objetivos: [], ...registro[claveDia(fecha)] };
}

function diaDe(registro, fecha) {
  return (registro[claveDia(fecha)] = leerDia(registro, fecha));
}

const sumar = (objeto) => Object.values(objeto).reduce((a, b) => a + b, 0);
const deMasAMenos = (objeto) => Object.entries(objeto).sort((a, b) => b[1] - a[1]);

function sumarFoco(registro, segundos, fecha = new Date()) {
  diaDe(registro, fecha).segundos += segundos;
}

function sumarJuego(registro, nombre, segundos, fecha = new Date()) {
  const { juegos } = diaDe(registro, fecha);
  juegos[nombre] = (juegos[nombre] || 0) + segundos;
}

function sumarAviso(registro, nombre, fecha = new Date()) {
  const { avisos } = diaDe(registro, fecha);
  avisos[nombre] = (avisos[nombre] || 0) + 1;
}

function sumarMotivo(registro, nombre, motivo, fecha = new Date()) {
  diaDe(registro, fecha).motivos.push({ hora: fecha.toTimeString().slice(0, 5), nombre, motivo });
}

function sumarDescanso(registro, fecha = new Date()) {
  diaDe(registro, fecha).descansos += 1;
}

function sumarObjetivo(registro, texto, resultado, fecha = new Date()) {
  diaDe(registro, fecha).objetivos.push({ texto, resultado });
}

function segundosJugados(registro, fecha = new Date()) {
  return sumar(leerDia(registro, fecha).juegos);
}

// Descansos ganados hoy que aun no has usado (manana se empieza de cero)
function descansosLibres(registro, fecha = new Date()) {
  const d = leerDia(registro, fecha);
  return Math.max(0, Math.floor(d.segundos / SEGUNDOS_POR_DESCANSO) - d.descansos);
}

// Dias seguidos con foco. Si hoy aun no has llegado, la racha no se pierde hasta manana
function racha(registro, hoy = new Date()) {
  const cuenta = (dias) => leerDia(registro, diaAntes(hoy, dias)).segundos >= SEGUNDOS_RACHA;
  let dias = cuenta(0) ? 1 : 0;
  for (let i = 1; cuenta(i); i++) dias++;
  return dias;
}

// Crece con los minutos de foco y pierde con cada aviso. Etapa de 0 (semilla) a 4 (flor)
function planta(minutos, avisos) {
  const puntos = minutos - avisos * MINUTOS_POR_AVISO;
  return { etapa: ETAPAS.filter((m) => puntos >= m).length, marchita: avisos > 0 && avisos * 10 > minutos };
}

// Los ultimos 7 dias, el primero es hoy (los dias sin nada salen a cero)
function resumen(registro, hoy = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = diaAntes(hoy, i);
    const d = leerDia(registro, fecha);
    const minutos = Math.floor(d.segundos / 60);
    const total = sumar(d.avisos);
    return {
      dia: claveDia(fecha),
      minutos,
      total,
      avisos: deMasAMenos(d.avisos),
      motivos: d.motivos,
      jugados: Math.floor(sumar(d.juegos) / 60),
      juegos: deMasAMenos(d.juegos).map(([nombre, s]) => [nombre, Math.floor(s / 60)]),
      objetivos: d.objetivos,
      planta: planta(minutos, total),
    };
  });
}

module.exports = {
  sumarFoco, sumarJuego, sumarAviso, sumarMotivo, sumarDescanso, sumarObjetivo,
  segundosJugados, descansosLibres, racha, planta, resumen,
};
