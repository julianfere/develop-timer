// Catálogo base de tiempos de revelado (minutos, a 20 °C, 35 mm).
// Valores de referencia tomados de hojas técnicas de fabricantes y combinaciones
// habituales. NO están verificados contra Massive Dev Chart: la app muestra un
// aviso y un enlace a MDC para confirmar. Cualquier tiempo que edites se guarda
// en "Mis tiempos" y reemplaza al de acá.
//
// Formato: [película, revelador, dilución, ISO/EI, tiempo 35mm, tiempo 120 (opcional), 'mdc' si está verificado]

const RAW = [
  // Ilford HP5 Plus
  ['Ilford HP5 Plus', 'Ilford ID-11', 'Stock', 400, 7.5],
  ['Ilford HP5 Plus', 'Ilford ID-11', '1+1', 400, 13],
  ['Ilford HP5 Plus', 'Ilford ID-11', '1+3', 400, 20],
  ['Ilford HP5 Plus', 'Kodak D-76', 'Stock', 400, 7.5],
  ['Ilford HP5 Plus', 'Kodak D-76', '1+1', 400, 13],
  ['Ilford HP5 Plus', 'Ilford DD-X', '1+4', 400, 9],
  ['Ilford HP5 Plus', 'Ilford DD-X', '1+4', 800, 11],
  ['Ilford HP5 Plus', 'Ilford DD-X', '1+4', 1600, 14],
  ['Ilford HP5 Plus', 'Ilford DD-X', '1+4', 3200, 18],
  ['Ilford HP5 Plus', 'Ilford Ilfosol 3', '1+9', 400, 6.5],
  ['Ilford HP5 Plus', 'Ilford Ilfosol 3', '1+14', 400, 11],
  ['Ilford HP5 Plus', 'Ilford Microphen', 'Stock', 400, 6.5],
  ['Ilford HP5 Plus', 'Ilford Microphen', 'Stock', 800, 8],
  ['Ilford HP5 Plus', 'Ilford Microphen', 'Stock', 1600, 11],
  ['Ilford HP5 Plus', 'Ilford Microphen', 'Stock', 3200, 16],
  ['Ilford HP5 Plus', 'Rodinal / R09', '1+25', 400, 6],
  ['Ilford HP5 Plus', 'Rodinal / R09', '1+50', 400, 11],
  ['Ilford HP5 Plus', 'Kodak HC-110', 'B (1+31)', 400, 5],

  // Ilford FP4 Plus
  ['Ilford FP4 Plus', 'Ilford ID-11', 'Stock', 125, 8.5],
  ['Ilford FP4 Plus', 'Ilford ID-11', '1+1', 125, 11],
  ['Ilford FP4 Plus', 'Ilford ID-11', '1+3', 125, 20],
  ['Ilford FP4 Plus', 'Kodak D-76', 'Stock', 125, 8.5],
  ['Ilford FP4 Plus', 'Kodak D-76', '1+1', 125, 11],
  ['Ilford FP4 Plus', 'Ilford DD-X', '1+4', 125, 10],
  ['Ilford FP4 Plus', 'Ilford Ilfosol 3', '1+9', 125, 4.5],
  ['Ilford FP4 Plus', 'Rodinal / R09', '1+25', 125, 9],

  // Ilford Delta
  ['Ilford Delta 100', 'Ilford ID-11', 'Stock', 100, 8.5],
  ['Ilford Delta 100', 'Ilford ID-11', '1+1', 100, 11],
  ['Ilford Delta 100', 'Ilford DD-X', '1+4', 100, 12],
  ['Ilford Delta 400', 'Ilford ID-11', 'Stock', 400, 9.5],
  ['Ilford Delta 400', 'Ilford DD-X', '1+4', 400, 8],
  ['Ilford Delta 3200', 'Ilford ID-11', 'Stock', 3200, 9.5],
  ['Ilford Delta 3200', 'Ilford DD-X', '1+4', 3200, 10.5],

  // Ilford Pan F Plus
  ['Ilford Pan F Plus', 'Ilford ID-11', 'Stock', 50, 6.5],
  ['Ilford Pan F Plus', 'Ilford ID-11', '1+1', 50, 10.5],
  ['Ilford Pan F Plus', 'Ilford DD-X', '1+4', 50, 7],

  // Kodak Tri-X
  ['Kodak Tri-X 400', 'Kodak D-76', 'Stock', 400, 6.75],
  ['Kodak Tri-X 400', 'Kodak D-76', '1+1', 400, 9.75],
  ['Kodak Tri-X 400', 'Kodak HC-110', 'B (1+31)', 400, 6],
  ['Kodak Tri-X 400', 'Kodak XTOL', 'Stock', 400, 7],
  ['Kodak Tri-X 400', 'Rodinal / R09', '1+25', 400, 7],
  ['Kodak Tri-X 400', 'Rodinal / R09', '1+50', 400, 13],
  ['Kodak Tri-X 400', 'Ilford DD-X', '1+4', 400, 8],

  // Kodak T-Max
  ['Kodak T-Max 400', 'Kodak D-76', 'Stock', 400, 8],
  ['Kodak T-Max 400', 'Kodak D-76', '1+1', 400, 12.5],
  ['Kodak T-Max 400', 'Kodak HC-110', 'B (1+31)', 400, 6],
  ['Kodak T-Max 400', 'Kodak XTOL', 'Stock', 400, 7],
  ['Kodak T-Max 400', 'Kodak T-Max Developer', '1+4', 400, 7],
  ['Kodak T-Max 100', 'Kodak D-76', 'Stock', 100, 9],
  ['Kodak T-Max 100', 'Kodak D-76', '1+1', 100, 12],
  ['Kodak T-Max 100', 'Kodak HC-110', 'B (1+31)', 100, 7],

  // Foma
  ['Fomapan 100', 'Kodak D-76', 'Stock', 100, 6],
  ['Fomapan 100', 'Rodinal / R09', '1+50', 100, 9],
  ['Fomapan 400', 'Kodak D-76', 'Stock', 400, 7],

  // ---- Verificados en Massive Dev Chart (7º campo = 'mdc') ----
  ['Fomapan 400', 'Romek PQ7', '1+3', 400, 12.5, 12.5, 'mdc'],
  ['Fomapan 400', 'Romek PQ7', '1+3', 1600, 25, 25, 'mdc'],
];

export const BUILTIN = RAW.map(([f, d, dil, iso, t, t120, ver]) => ({ f, d, dil, iso, t, t120: t120 ?? null, mdc: ver === 'mdc' }));

// Término de búsqueda para el enlace "Verificar en MDC".
export const MDC_TERMS = {
  'Ilford HP5 Plus': 'HP5',
  'Ilford FP4 Plus': 'FP4',
  'Ilford Delta 100': 'Delta 100',
  'Ilford Delta 400': 'Delta 400',
  'Ilford Delta 3200': 'Delta 3200',
  'Ilford Pan F Plus': 'Pan F',
  'Kodak Tri-X 400': 'Tri-X',
  'Kodak T-Max 400': 'T-Max 400',
  'Kodak T-Max 100': 'T-Max 100',
  'Fomapan 100': 'Fomapan 100',
  'Fomapan 400': 'Fomapan 400',
};

export const mdcUrl = (film, dev = '') => {
  const term = MDC_TERMS[film] || film.replace(/^(Ilford|Kodak|Foma|Kentmere|Fuji|Fujifilm)\s+/i, '');
  // Revelador: primera palabra sin la marca, con comodín (ej. "Romek%", "D-76%", "Rodinal%")
  const devTerm = dev.replace(/^(Ilford|Kodak)\s+/i, '').split(/[\s/]+/)[0];
  const devParam = devTerm ? encodeURIComponent(`${devTerm}%`) : '';
  return `https://www.digitaltruth.com/devchart.php?Film=${encodeURIComponent(term)}&Developer=${devParam}&mdc=Search&TempUnits=C&TimeUnits=D`;
};

// Esquemas de agitación (segundos).
export const AGIT = {
  ilford:    { label: 'Ilford',      desc: '10 s al inicio, luego 10 s (4 inversiones) cada minuto', initial: 10, every: 60, dur: 10 },
  kodak:     { label: 'Kodak',       desc: '30 s al inicio, luego 5 s cada 30 s', initial: 30, every: 30, dur: 5 },
  std:       { label: 'Estándar',    desc: '30 s al inicio, luego 10 s cada minuto', initial: 30, every: 60, dur: 10 },
  semistand: { label: 'Semi-stand',  desc: '30 s al inicio y 10 s a mitad de tiempo (diluciones altas)', initial: 30, mid: true, dur: 10 },
  stand:     { label: 'Stand',       desc: '30 s al inicio, luego reposo total', initial: 30 },
  cont:      { label: 'Continua',    desc: 'Agitación constante (rotativa / Jobo)', continuous: true },
};

// Esquemas internos para pasos que no son el revelador.
export const STEP_AGIT = {
  cont:    { label: 'Continua', continuous: true },
  none:    { label: 'Sin agitación' },
  initial: { label: '10 s al inicio', initial: 10 },
};

export const DEFAULT_STEPS = [
  { id: 'pre',  name: 'Prelavado',     sec: 60,  on: false, agit: 'cont',    note: 'Agua a la misma temperatura que el revelador.' },
  { id: 'dev',  name: 'Revelador',     sec: 0,   on: true,  agit: 'dev',     note: '' },
  { id: 'stop', name: 'Baño de paro',  sec: 60,  on: true,  agit: 'cont',    note: 'Stop o agua. Agitación continua.' },
  { id: 'fix',  name: 'Fijador',       sec: 300, on: true,  agit: 'dev',     note: 'Revisá el tiempo recomendado de tu fijador.' },
  { id: 'wash', name: 'Lavado',        sec: 600, on: true,  agit: 'none',    note: 'Método Ilford: llenar e invertir 5, 10 y 20 veces, cambiando el agua entre cada uno.' },
  { id: 'wet',  name: 'Humectante',    sec: 60,  on: true,  agit: 'initial', note: 'Photo-Flo / Ilfotol. Agitación suave.' },
];
