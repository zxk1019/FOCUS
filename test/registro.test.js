const test = require('node:test');
const assert = require('node:assert');
const {
  sumarFoco, sumarJuego, sumarAviso, sumarMotivo, sumarDescanso, sumarObjetivo,
  segundosJugados, descansosLibres, racha, planta, resumen,
} = require('../src/registro');

const hoy = new Date('2026-12-10T16:20:00');
const dia = (n) => new Date(2026, 11, n, 12);

test('resumen de hoy con todo ordenado', () => {
  const registro = {};
  sumarFoco(registro, 100, hoy);
  sumarFoco(registro, 50, hoy);
  sumarAviso(registro, 'x.com', hoy);
  sumarAviso(registro, 'youtube.com', hoy);
  sumarAviso(registro, 'youtube.com', hoy);
  sumarMotivo(registro, 'x.com', 'tengo que mirar un mensaje', hoy);
  sumarJuego(registro, 'Fortnite', 60, hoy);
  sumarJuego(registro, 'Valorant', 90, hoy);
  sumarJuego(registro, 'Valorant', 90, hoy);
  sumarObjetivo(registro, 'ejercicio 3', 'a medias', hoy);
  assert.deepEqual(resumen(registro, hoy)[0], {
    dia: '2026-12-10',
    minutos: 2,
    total: 3,
    avisos: [['youtube.com', 2], ['x.com', 1]],
    motivos: [{ hora: '16:20', nombre: 'x.com', motivo: 'tengo que mirar un mensaje' }],
    jugados: 4,
    juegos: [['Valorant', 3], ['Fortnite', 1]],
    objetivos: [{ texto: 'ejercicio 3', resultado: 'a medias' }],
    planta: { etapa: 0, marchita: true },
  });
  assert.equal(segundosJugados(registro, hoy), 240);
});

test('cada dia va aparte y salen 7 dias', () => {
  const registro = {};
  sumarFoco(registro, 3600, dia(9));
  const dias = resumen(registro, hoy);
  assert.equal(dias.length, 7);
  assert.deepEqual([dias[0].minutos, dias[1].minutos, dias[1].dia], [0, 60, '2026-12-09']);
  assert.equal(dias[6].dia, '2026-12-04');
});

test('un dia guardado por la version anterior sigue valiendo', () => {
  const registro = { '2026-12-10': { segundos: 1500, avisos: { 'x.com': 1 }, motivos: [] } };
  assert.equal(resumen(registro, hoy)[0].jugados, 0);
  sumarJuego(registro, 'Valorant', 60, hoy);
  sumarDescanso(registro, hoy);
  assert.equal(registro['2026-12-10'].segundos, 1500);
  assert.equal(segundosJugados(registro, hoy), 60);
});

test('un descanso por cada 25 min de foco, y no pasan de dia', () => {
  const registro = {};
  sumarFoco(registro, 25 * 60 - 1, hoy);
  assert.equal(descansosLibres(registro, hoy), 0);
  sumarFoco(registro, 25 * 60 + 1, hoy);
  assert.equal(descansosLibres(registro, hoy), 2);
  sumarDescanso(registro, hoy);
  assert.equal(descansosLibres(registro, hoy), 1);
  assert.equal(descansosLibres(registro, dia(11)), 0);
});

test('racha: hoy pendiente no la rompe, un dia sin foco si', () => {
  const registro = {};
  assert.equal(racha(registro, hoy), 0);
  for (const n of [6, 8, 9]) sumarFoco(registro, 1500, dia(n));
  assert.equal(racha(registro, hoy), 2);
  sumarFoco(registro, 1499, hoy);
  assert.equal(racha(registro, hoy), 2);
  sumarFoco(registro, 1, hoy);
  assert.equal(racha(registro, hoy), 3);
});

test('la planta crece con los minutos y se marchita con los avisos', () => {
  assert.deepEqual([0, 10, 25, 60, 120, 500].map((m) => planta(m, 0).etapa), [0, 1, 2, 3, 4, 4]);
  assert.equal(planta(0, 0).marchita, false);
  assert.deepEqual(planta(60, 1), { etapa: 2, marchita: false });
  assert.deepEqual(planta(60, 7), { etapa: 2, marchita: true });
});
