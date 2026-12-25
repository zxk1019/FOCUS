const test = require('node:test');
const assert = require('node:assert');
const { sumarFoco, sumarAviso, sumarMotivo, resumen } = require('../src/registro');

const hoy = new Date('2026-12-10T16:20:00');
const ayer = new Date('2026-12-09T23:59:00');

test('resumen de hoy con avisos ordenados y motivos', () => {
  const registro = {};
  sumarFoco(registro, 100, hoy);
  sumarFoco(registro, 50, hoy);
  sumarAviso(registro, 'x.com', hoy);
  sumarAviso(registro, 'youtube.com', hoy);
  sumarAviso(registro, 'youtube.com', hoy);
  sumarMotivo(registro, 'x.com', 'tengo que mirar un mensaje', hoy);
  assert.deepEqual(resumen(registro, hoy)[0], {
    dia: '2026-12-10',
    minutos: 2,
    total: 3,
    avisos: [['youtube.com', 2], ['x.com', 1]],
    motivos: [{ hora: '16:20', nombre: 'x.com', motivo: 'tengo que mirar un mensaje' }],
  });
});

test('cada dia va aparte y salen 7 dias', () => {
  const registro = {};
  sumarFoco(registro, 3600, ayer);
  const dias = resumen(registro, hoy);
  assert.equal(dias.length, 7);
  assert.deepEqual([dias[0].minutos, dias[1].minutos, dias[1].dia], [0, 60, '2026-12-09']);
  assert.equal(dias[6].dia, '2026-12-04');
});
