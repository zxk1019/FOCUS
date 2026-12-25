// Ventana de aviso cuando usas un juego o una web en foco
const $ = (id) => document.getElementById(id);

window.foco.onAviso(({ texto, video, minutos, repetir, veces, espera }) => {
  $('texto').textContent = texto;
  $('prorroga').textContent = `Necesito ${minutos} min`;
  $('nota').textContent = `${veces > 1 ? `Ya van ${veces} avisos. ` : ''}Si lo sigues usando, te vuelvo a avisar en ${repetir} min.`;
  esperarBoton(espera);
  if (video) {
    $('video').src = video;
    $('video').hidden = false;
    $('video').play().catch(() => {});
  }
  $('motivo').focus();
});

// Si ya te ha avisado varias veces, "Vale, lo cierro" tarda unos segundos en activarse
function esperarBoton(segundos) {
  $('cerrar').disabled = segundos > 0;
  $('cerrar').textContent = segundos > 0 ? `Vale, lo cierro (${segundos})` : 'Vale, lo cierro';
  if (segundos > 0) setTimeout(() => esperarBoton(segundos - 1), 1000);
}

// Si el video no se puede abrir, se quita
$('video').onerror = () => {
  $('video').hidden = true;
};

$('motivo').oninput = () => {
  $('prorroga').disabled = $('motivo').value.trim().length < 10;
};
$('prorroga').onclick = () => window.foco.prorroga($('motivo').value);
$('cerrar').onclick = () => window.foco.loCierro();
