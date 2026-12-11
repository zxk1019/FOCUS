const test = require('node:test');
const assert = require('node:assert');
const { enFoco, juegoAbierto, fusionar, webVigilada, normalizarDominio } = require('../src/reglas');

const sinHorario = { activo: false, dias: [], desde: '16:00', hasta: '20:00' };
// Jueves 10 de diciembre de 2026
const fecha = (hora) => new Date(`2026-12-10T${hora}:00`);

test('sesion manual activa', () => {
  const ahora = fecha('12:00');
  assert.equal(enFoco({ focoHasta: ahora.getTime() + 60000, horario: sinHorario }, ahora), true);
  assert.equal(enFoco({ focoHasta: ahora.getTime() - 1, horario: sinHorario }, ahora), false);
});

test('horario de tarde', () => {
  const config = { focoHasta: 0, horario: { activo: true, dias: [1, 2, 3, 4, 5], desde: '16:00', hasta: '20:00' } };
  assert.equal(enFoco(config, fecha('15:59')), false);
  assert.equal(enFoco(config, fecha('16:00')), true);
  assert.equal(enFoco(config, fecha('19:59')), true);
  assert.equal(enFoco(config, fecha('20:00')), false);
  // Sabado no esta en los dias
  assert.equal(enFoco(config, new Date('2026-12-12T17:00:00')), false);
  // Horario desactivado
  assert.equal(enFoco({ ...config, horario: { ...config.horario, activo: false } }, fecha('17:00')), false);
});

test('horario que pasa de medianoche', () => {
  const config = { focoHasta: 0, horario: { activo: true, dias: [4], desde: '22:00', hasta: '02:00' } };
  assert.equal(enFoco(config, fecha('23:00')), true);
  assert.equal(enFoco(config, fecha('01:00')), true);
  assert.equal(enFoco(config, fecha('12:00')), false);
});

test('detecta el juego abierto y respeta los desactivados', () => {
  const juegos = [
    { nombre: 'Fortnite', exes: ['fortniteclient-win64-shipping.exe'], activo: false },
    { nombre: 'VALORANT', exes: ['valorant.exe', 'valorant-win64-shipping.exe'], activo: true },
  ];
  assert.equal(juegoAbierto(juegos, new Set(['explorer.exe', 'valorant-win64-shipping.exe'])).nombre, 'VALORANT');
  assert.equal(juegoAbierto(juegos, new Set(['fortniteclient-win64-shipping.exe'])), null);
});

test('fusionar mantiene activos y manuales', () => {
  const guardados = [
    { nombre: 'Fortnite', origen: 'Epic', exes: ['a.exe'], activo: false },
    { nombre: 'Viejo', origen: 'Steam', exes: ['b.exe'], activo: true },
    { nombre: 'notepad.exe', origen: 'Manual', exes: ['notepad.exe'], activo: true },
  ];
  const encontrados = [
    { nombre: 'Fortnite', origen: 'Epic', exes: ['a.exe'] },
    { nombre: 'Nuevo', origen: 'Steam', exes: ['c.exe'] },
  ];
  assert.deepEqual(
    fusionar(guardados, encontrados).map((j) => [j.nombre, j.activo]),
    [['Fortnite', false], ['Nuevo', true], ['notepad.exe', true]]
  );
});

test('web vigilada por host', () => {
  const webs = [
    { dominio: 'youtube.com', activo: true },
    { dominio: 'x.com', activo: true },
    { dominio: 'twitch.tv', activo: false },
  ];
  assert.equal(webVigilada('www.youtube.com', webs), 'youtube.com');
  assert.equal(webVigilada('m.youtube.com', webs), 'youtube.com');
  assert.equal(webVigilada('x.com', webs), 'x.com');
  assert.equal(webVigilada('www.twitch.tv', webs), null);
  assert.equal(webVigilada('notyoutube.com', webs), null);
  assert.equal(webVigilada(null, webs), null);
});

test('normalizar dominio', () => {
  assert.equal(normalizarDominio('https://www.YouTube.com/watch?v=1'), 'youtube.com');
  assert.equal(normalizarDominio(' x.com '), 'x.com');
  assert.equal(normalizarDominio('m.twitch.tv/directory'), 'm.twitch.tv');
  assert.equal(normalizarDominio('youtube'), null);
  assert.equal(normalizarDominio(''), null);
});
