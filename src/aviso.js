// Ventana de aviso cuando usas un juego o una web en foco
const $ = (id) => document.getElementById(id);

window.foco.onAviso(({ texto, video, minutos, repetir }) => {
  $('texto').textContent = texto;
  $('prorroga').textContent = `Necesito ${minutos} min`;
  $('nota').textContent = `Si sigue abierto, te vuelvo a avisar en ${repetir} min.`;
  if (video) {
    $('video').src = video;
    $('video').hidden = false;
    $('video').play().catch(() => {});
  }
  $('motivo').focus();
});

// Si el video no se puede abrir, se quita
$('video').onerror = () => {
  $('video').hidden = true;
};

$('motivo').oninput = () => {
  $('prorroga').disabled = $('motivo').value.trim().length < 10;
};
$('prorroga').onclick = () => window.foco.prorroga($('motivo').value);
$('cerrar').onclick = () => window.foco.loCierro();
