// Ventana de aviso cuando usas un juego o una web en foco
const $ = (id) => document.getElementById(id);

window.foco.onAviso(({ texto, limite, ibasA, video, minutos, repetir, veces, espera, descansos, minutosDescanso, puedePermitir }) => {
  $('texto').textContent = texto;
  if (limite) $('titulo').textContent = 'Has llegado a tu limite';
  if (ibasA) $('ibas').textContent = `Ibas a: ${ibasA}`;
  $('permitir').hidden = !puedePermitir;
  $('descansar').hidden = !descansos;
  $('descansar').textContent = `Descansar ${minutosDescanso} min (tienes ${descansos})`;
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

// Pausa para respirar: "Vale, lo cierro" tarda unos segundos en activarse
function esperarBoton(segundos) {
  $('respira').hidden = segundos <= 0;
  $('cerrar').disabled = segundos > 0;
  $('cerrar').textContent = segundos > 0 ? `Vale, lo cierro (${segundos})` : 'Vale, lo cierro';
  if (segundos > 0) setTimeout(() => esperarBoton(segundos - 1), 1000);
}

// Si el video no se puede abrir, se quita
$('video').onerror = () => {
  $('video').hidden = true;
};

$('motivo').oninput = () => {
  const corto = $('motivo').value.trim().length < 10;
  $('prorroga').disabled = corto;
  $('permitir').disabled = corto;
};
$('prorroga').onclick = () => window.foco.prorroga($('motivo').value);
$('permitir').onclick = () => window.foco.permitirVideo($('motivo').value);
$('descansar').onclick = () => window.foco.descansar();
$('cerrar').onclick = () => window.foco.loCierro();
