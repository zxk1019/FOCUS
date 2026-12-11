// Ventana principal
const DIAS = [['L', 1], ['M', 2], ['X', 3], ['J', 4], ['V', 5], ['S', 6], ['D', 0]];
const $ = (id) => document.getElementById(id);

let ultimaLista = '';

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

function pintar({ enFoco, config }) {
  const manual = config.focoHasta > Date.now();
  $('estado').textContent = enFoco ? (manual ? `En foco hasta las ${hora(config.focoHasta)}` : 'En foco (horario)') : 'Libre';
  $('estado').classList.toggle('activo', enFoco);

  // En foco las reglas estan bloqueadas
  for (const el of document.querySelectorAll('#horarioActivo, #dias input, #desde, #hasta, #guardarHorario')) el.disabled = enFoco;

  // Las listas solo se repintan si cambian
  const lista = JSON.stringify([enFoco, config.juegos, config.webs, config.videos]);
  if (lista === ultimaLista) return;
  ultimaLista = lista;
  pintarLista($('juegos'), config.juegos, enFoco, (j) => [j.nombre, j.origen, j.exes.join(', ')], window.foco.cambiarJuego);
  if (!config.juegos.length) $('juegos').innerHTML = '<li class="nota">No hay juegos. Busca otra vez o anade un .exe.</li>';
  pintarLista($('webs'), config.webs, enFoco, (w) => [w.dominio, '', ''], window.foco.cambiarWeb);
  pintarVideos(config.videos);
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
  b.onclick = async () => pintar(await window.foco.empezarFoco(Number(b.dataset.min)));
}
$('empezar').onclick = async () => pintar(await window.foco.empezarFoco(Number($('minutos').value)));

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
$('formWeb').onsubmit = async (e) => {
  e.preventDefault();
  pintar(await window.foco.anadirWeb($('web').value));
  $('web').value = '';
};

window.foco.onEstado(pintar);
window.foco.estado().then((estado) => {
  pintarHorario(estado.config.horario);
  pintar(estado);
});
