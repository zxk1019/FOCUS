// Ventana principal
const DIAS = [['L', 1], ['M', 2], ['X', 3], ['J', 4], ['V', 5], ['S', 6], ['D', 0]];
const $ = (id) => document.getElementById(id);

let ultimaLista = '';
let ultimoRegistro = '';

// Casillas de los dias
for (const [letra, num] of DIAS) {
  $('dias').insertAdjacentHTML('beforeend', `<label><input type="checkbox" value="${num}"> ${letra}</label>`);
}

function hora(ms) {
  return new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function pintarHorario(h) {
  $('horarioActivo').checked = h.activo;
  $('desde').value = h.desde;
  $('hasta').value = h.hasta;
  for (const c of $('dias').querySelectorAll('input')) c.checked = h.dias.includes(Number(c.value));
}

function pintar({ enFoco, juegosBloqueados, objetivoPendiente, descansoHasta, descansos, racha, config, registro, instalada }) {
  const manual = config.focoHasta > Date.now();
  const descansando = descansoHasta > Date.now();
  $('estado').textContent = enFoco ? (manual ? `En foco hasta las ${hora(config.focoHasta)}` : 'En foco (horario)') : 'Libre';
  if (descansando) $('estado').textContent = `Descanso hasta las ${hora(descansoHasta)}`;
  $('estado').classList.toggle('activo', enFoco);

  // En foco las reglas estan bloqueadas
  for (const el of document.querySelectorAll('#horarioActivo, #dias input, #desde, #hasta, #guardarHorario')) el.disabled = enFoco;

  $('arranque').checked = instalada && config.arranque;
  $('arranque').disabled = !instalada || enFoco;
  $('notaArranque').hidden = instalada;

  $('fin').hidden = !objetivoPendiente;
  $('finTexto').textContent = `Has acabado "${objetivoPendiente}"?`;
  $('descansar').disabled = !enFoco || descansando || !descansos;
  $('descansos').textContent = `Tienes ${descansos}. Ganas uno por cada 25 min de foco y caducan al acabar el dia.`;
  $('racha').textContent = racha === 1 ? 'Racha: 1 dia' : `Racha: ${racha} dias`;
  $('notaLimite').textContent = `${config.limiteJuego ? `Hoy llevas ${duracion(registro[0].jugados)} de ${duracion(config.limiteJuego)}.` : 'Con 0 no hay limite.'}${juegosBloqueados ? ' Ahora solo lo puedes bajar.' : ''}`;

  pintarRegistro(registro);

  // Las listas solo se repintan si cambian
  const lista = JSON.stringify([enFoco, juegosBloqueados, config.juegos, config.webs, config.videos]);
  if (lista === ultimaLista) return;
  ultimaLista = lista;
  pintarLista($('juegos'), config.juegos, juegosBloqueados, (j) => [j.nombre, j.origen, j.exes.join(', ')], window.foco.cambiarJuego);
  if (!config.juegos.length) $('juegos').innerHTML = '<li class="nota">No hay juegos. Busca otra vez o anade un .exe.</li>';
  pintarLista($('webs'), config.webs, enFoco, (w) => [w.dominio, '', ''], window.foco.cambiarWeb);
  pintarVideos(config.videos);
}

function duracion(min) {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

function cuantos(n) {
  return n === 1 ? '1 aviso' : `${n} avisos`;
}

// Filas "texto a la izquierda, texto a la derecha"
function pintarFilas(ul, filas) {
  ul.innerHTML = '';
  for (const [izquierda, derecha] of filas) {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><small></small>';
    li.querySelector('span').textContent = izquierda;
    li.querySelector('small').textContent = derecha;
    ul.append(li);
  }
}

const diaCorto = (dia) => dia.split('-').reverse().slice(0, 2).join('/');
const datosDia = (d) => `${duracion(d.minutos)} de foco, ${duracion(d.jugados)} de juego, ${cuantos(d.total)}`;

// Dos barras por dia (foco y juego) con la misma escala. El detalle sale al pasar el raton o con el teclado
function pintarGrafica(dias) {
  const tope = Math.max(60, Math.ceil(Math.max(...dias.flatMap((d) => [d.minutos, d.jugados])) / 60) * 60);
  $('grafica').innerHTML = `<span class="tope">${tope / 60} h</span>`;
  $('detalle').textContent = 'Pasa el raton por un dia para ver el detalle.';
  for (const d of dias) {
    const col = document.createElement('div');
    col.className = 'dia';
    col.tabIndex = 0;
    col.innerHTML = '<div class="barras"><i class="foco"></i><i class="juego"></i></div><small></small>';
    col.querySelector('.foco').style.height = `${(d.minutos / tope) * 100}%`;
    col.querySelector('.juego').style.height = `${(d.jugados / tope) * 100}%`;
    col.querySelector('small').textContent = diaCorto(d.dia);
    col.setAttribute('aria-label', `${diaCorto(d.dia)}: ${datosDia(d)}`);
    col.onmouseenter = col.onfocus = () => ($('detalle').textContent = `${diaCorto(d.dia)}: ${datosDia(d)}`);
    $('grafica').append(col);
  }
}

// Maceta con la planta: mas alta y con mas hojas en cada etapa, marron y torcida si esta marchita
function dibujarPlanta({ etapa, marchita }) {
  const verde = marchita ? '#a16207' : '#22c55e';
  const alto = etapa * 15;
  const punta = 76 - alto;
  const hojas = Array.from({ length: etapa }, (_, i) => {
    const y = 76 - (i + 1) * 13;
    const lado = i % 2 ? -1 : 1;
    return `<ellipse cx="${40 + lado * 9}" cy="${y}" rx="9" ry="4.5" fill="${verde}" transform="rotate(${lado * (marchita ? 35 : -25)} ${40 + lado * 9} ${y})"/>`;
  }).join('');
  const flor = etapa === 4 ? `<circle cx="40" cy="${punta}" r="9" fill="${marchita ? '#a16207' : '#f472b6'}"/><circle cx="40" cy="${punta}" r="4" fill="#fde047"/>` : '';
  const semilla = etapa === 0 ? '<ellipse cx="40" cy="74" rx="4" ry="3" fill="#d6b88a"/>' : '';
  return `<svg viewBox="0 0 80 104" width="80" height="104" role="img" aria-label="Planta, etapa ${etapa} de 4${marchita ? ', marchita' : ''}">
    <g transform="rotate(${marchita ? 14 : 0} 40 76)">
      <path d="M40 76 V${punta}" stroke="${verde}" stroke-width="3" stroke-linecap="round"/>${hojas}${flor}
    </g>${semilla}
    <path d="M22 76 H58 L53 102 H27 Z" fill="#9a3412"/><rect x="19" y="74" width="42" height="7" rx="2" fill="#c2410c"/>
  </svg>`;
}

function pintarRegistro(registro) {
  const nuevo = JSON.stringify(registro);
  if (nuevo === ultimoRegistro) return;
  ultimoRegistro = nuevo;
  const [hoy] = registro;
  $('hoy').textContent = `${duracion(hoy.minutos)} en foco, ${cuantos(hoy.total)}`;
  $('planta').innerHTML = dibujarPlanta(hoy.planta);
  $('notaPlanta').textContent = hoy.planta.marchita ? 'Tu planta se esta marchitando: demasiados avisos.' : 'Tu planta crece con el foco y pierde 5 min con cada aviso.';
  pintarFilas($('objetivosHoy'), hoy.objetivos.map((o) => [o.texto, `Acabado: ${o.resultado}`]));
  pintarFilas($('juegosHoy'), hoy.juegos.map(([nombre, min]) => [nombre, `${duracion(min)} jugando`]));
  pintarGrafica([...registro].reverse());
  pintarFilas($('avisosHoy'), hoy.avisos.map(([nombre, n]) => [nombre, cuantos(n)]));
  pintarFilas($('motivosHoy'), hoy.motivos.map((m) => [`"${m.motivo}"`, `${m.nombre}, ${m.hora}`]));
  pintarFilas($('dias7'), registro.map((d) => [diaCorto(d.dia), datosDia(d)]));
}

function pintarVideos(videos) {
  $('videos').innerHTML = '';
  videos.forEach((v, i) => {
    const li = document.createElement('li');
    li.title = v;
    li.innerHTML = '<span></span><button>Quitar</button>';
    li.querySelector('span').textContent = v.split(/[\\/]/).pop();
    li.querySelector('button').onclick = async () => pintar(await window.foco.quitarVideo(i));
    $('videos').append(li);
  });
  if (!videos.length) $('videos').innerHTML = '<li class="nota">Sin videos: el aviso sale solo con texto.</li>';
}

// Lista con casillas para activar/desactivar (bloqueadas en foco)
function pintarLista(ul, items, enFoco, textos, cambiar) {
  ul.innerHTML = '';
  items.forEach((item, i) => {
    const [nombre, origen, titulo] = textos(item);
    const li = document.createElement('li');
    li.title = titulo;
    li.innerHTML = '<label><input type="checkbox"> <span></span></label><small></small>';
    li.querySelector('span').textContent = nombre;
    li.querySelector('small').textContent = origen;
    const check = li.querySelector('input');
    check.checked = item.activo;
    check.disabled = enFoco;
    check.onchange = async () => pintar(await cambiar(i, check.checked));
    ul.append(li);
  });
}

for (const b of document.querySelectorAll('[data-min]')) {
  b.onclick = () => empezar(Number(b.dataset.min));
}
$('empezar').onclick = () => empezar(Number($('minutos').value));
async function empezar(min) {
  pintar(await window.foco.empezarFoco(min, $('objetivo').value));
  $('objetivo').value = '';
}
for (const b of document.querySelectorAll('[data-resultado]')) {
  b.onclick = async () => pintar(await window.foco.responderObjetivo(b.dataset.resultado));
}
$('descansar').onclick = async () => pintar(await window.foco.descansar());
$('guardarLimite').onclick = async () => {
  const estado = await window.foco.guardarLimite($('limite').value);
  $('limite').value = estado.config.limiteJuego;
  pintar(estado);
};

$('guardarHorario').onclick = async () => {
  const horario = {
    activo: $('horarioActivo').checked,
    dias: [...$('dias').querySelectorAll('input:checked')].map((c) => Number(c.value)),
    desde: $('desde').value || '16:00',
    hasta: $('hasta').value || '20:00',
  };
  const estado = await window.foco.guardarHorario(horario);
  pintarHorario(estado.config.horario);
  pintar(estado);
};

$('buscar').onclick = async () => pintar(await window.foco.buscarJuegos());
$('anadir').onclick = async () => pintar(await window.foco.anadirExe());
$('anadirVideos').onclick = async () => pintar(await window.foco.anadirVideos());
$('arranque').onchange = async () => pintar(await window.foco.cambiarArranque($('arranque').checked));
$('abrirExtension').onclick = () => window.foco.abrirExtension();
$('formWeb').onsubmit = async (e) => {
  e.preventDefault();
  pintar(await window.foco.anadirWeb($('web').value));
  $('web').value = '';
};

window.foco.onEstado(pintar);
window.foco.estado().then((estado) => {
  pintarHorario(estado.config.horario);
  $('limite').value = estado.config.limiteJuego;
  pintar(estado);
});
