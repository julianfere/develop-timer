// Catálogo base de tiempos de revelado, tomados de las hojas técnicas oficiales
// de cada fabricante (y de Massive Dev Chart donde se indica). Cada fila guarda su
// fuente, que la app muestra con un enlace. Cualquier tiempo que edites se guarda
// en "Mis tiempos" y reemplaza al de acá.
//
// Formato de cada tabla: "dilución@EI=minutos" separados por espacios.
//   - "_" en la dilución es un espacio:      B_(1+31)@400=5
//   - rango de la hoja (se usa el medio):    Stock@100=6-7
//   - temperatura distinta de 20 °C:         1+7@400=8.25~24
// Hojas Ilford y Foma: "35mm y rollo" comparten tiempo.

const SOURCES = {
  'ilford-hp5':  { label: 'Hoja técnica Ilford HP5 Plus (2018)', url: 'https://www.ilfordphoto.com/amfile/file/download/file/1903/product/693/', agit: 'ilford' },
  'ilford-fp4':  { label: 'Hoja técnica Ilford FP4 Plus (2018)', url: 'https://www.ilfordphoto.com/amfile/file/download/file/1919/product/688/', agit: 'ilford' },
  'ilford-d100': { label: 'Hoja técnica Ilford Delta 100 (2023)', url: 'https://www.ilfordphoto.com/amfile/file/download/file/3/product/680/', agit: 'ilford' },
  'ilford-d400': { label: 'Hoja técnica Ilford Delta 400 (2018)', url: 'https://www.ilfordphoto.com/amfile/file/download/file/1915/product/685/', agit: 'ilford' },
  'ilford-d3200':{ label: 'Hoja técnica Ilford Delta 3200 (2025)', url: 'https://www.ilfordphoto.com/amfile/file/download/file/1913/product/683/', agit: 'ilford' },
  'ilford-panf': { label: 'Hoja técnica Ilford Pan F Plus', url: 'https://www.ilfordphoto.com/amfile/file/download/file/1905/product/700/', agit: 'ilford' },
  'kodak-trix':  { label: 'Kodak F-4017 Tri-X (2021)', url: 'https://kodakprofessional.com/sites/default/files/wysiwyg/film/f4017_trix_320400.pdf', agit: 'kodak' },
  'kodak-tmy':   { label: 'Kodak F-4043 T-Max 400 (2016)', url: 'https://kodakprofessional.com/sites/default/files/wysiwyg/pro/resources/f4043_TMax_400.pdf', agit: 'kodak' },
  'kodak-tmx':   { label: 'Kodak F-4016 T-Max 100 (2018)', url: 'https://kodakprofessional.com/sites/default/files/wysiwyg/pro/resources/f4016_TMax_100.pdf', agit: 'kodak' },
  'foma-100':    { label: 'Hoja técnica Fomapan 100 Classic (05/22)', url: 'https://foma.cz/en/fomapan-100', agit: 'std' },
  'foma-200':    { label: 'Hoja técnica Fomapan 200 Creative (05/22)', url: 'https://foma.cz/en/fomapan-200', agit: 'std' },
  'foma-400':    { label: 'Hoja técnica Fomapan 400 Action (04/23)', url: 'https://foma.cz/en/fomapan-400', agit: 'std' },
  'mdc-romek':   { label: 'Massive Dev Chart (Romek)', url: 'https://www.digitaltruth.com/devchart.php?Film=%25&Developer=Romek%25&mdc=Search&TempUnits=C&TimeUnits=D' },
};

// ISO nominal de cada película (para marcar push / pull).
export const BOX_ISO = {
  'Ilford HP5 Plus': 400, 'Ilford FP4 Plus': 125, 'Ilford Delta 100': 100, 'Ilford Delta 400': 400,
  'Ilford Delta 3200': 3200, 'Ilford Pan F Plus': 50, 'Kodak Tri-X 400': 400, 'Kodak T-Max 400': 400,
  'Kodak T-Max 100': 100, 'Fomapan 100': 100, 'Fomapan 200': 200, 'Fomapan 400': 400,
  'Kentmere 200': 200, 'Kentmere 400': 400, 'Ilford Pan 400': 400, 'Rollei RPX 100': 100,
  'Holga 400': 400, 'Lucky SHD 100': 100, 'Adox Silvermax': 100, 'Adox CMS 20 II': 20,
};

const ID11_D76 = (t) => ({ 'Ilford ID-11': t, 'Kodak D-76': t });

const TABLES = [
  ['Ilford HP5 Plus', 'ilford-hp5', {
    'Ilford DD-X': '1+4@400=9 1+4@800=10 1+4@1600=13 1+4@3200=20',
    'Ilford Ilfosol 3': '1+9@200=5 1+9@400=6.5 1+9@800=13.5 1+14@200=7 1+14@400=11 1+14@800=19.5',
    'Ilford Ilfotec HC': '1+15@400=3.5 1+15@800=5 1+15@1600=7.5 1+15@3200=11 1+31@400=6.5 1+31@800=9.5 1+31@1600=14',
    'Ilford ID-11': 'Stock@400=7.5 Stock@800=10.5 Stock@1600=14 1+1@400=13 1+1@800=16.5 1+3@400=20',
    'Ilford Microphen': 'Stock@400=6.5 Stock@800=8 Stock@1600=11 Stock@3200=16 1+1@400=12 1+1@800=15 1+3@400=23',
    'Ilford Perceptol': 'Stock@250=13 1+1@320=18 1+3@320=25',
    'Kodak D-76': 'Stock@400=7.5 Stock@800=9.5 Stock@1600=12.5 1+1@400=11 1+1@800=13 1+3@400=22',
    'Kodak HC-110': 'A_(1+15)@400=2.5 A_(1+15)@800=3.75 A_(1+15)@1600=5.5 A_(1+15)@3200=9.5 B_(1+31)@400=5 B_(1+31)@800=7.5 B_(1+31)@1600=11',
    'Kodak T-Max Developer': '1+4@400=6.5 1+4@800=8 1+4@1600=9.5 1+4@3200=11.5',
    'Kodak XTOL': 'Stock@400=8 Stock@800=11 Stock@1600=14 Stock@3200=19 1+1@400=12 1+1@800=17',
  }],
  ['Ilford FP4 Plus', 'ilford-fp4', {
    'Ilford DD-X': '1+4@50=8 1+4@125=10 1+4@200=12',
    'Ilford Ilfosol 3': '1+9@125=4.25 1+14@125=7.5',
    'Ilford Ilfotec HC': '1+15@125=4 1+15@200=5 1+31@50=6 1+31@125=8 1+31@200=9',
    'Ilford ID-11': 'Stock@50=6.5 Stock@125=8.5 Stock@200=10 1+1@50=8 1+1@125=11 1+1@200=15 1+3@50=17 1+3@125=20',
    'Ilford Microphen': 'Stock@125=8 Stock@200=9 1+1@125=10 1+1@200=14 1+3@125=14 1+3@200=18',
    'Ilford Perceptol': 'Stock@50=9 Stock@125=12 1+1@50=13 1+1@125=15 1+3@50=17 1+3@125=21',
    'Kodak D-76': 'Stock@50=6 Stock@125=8 Stock@200=9 1+1@50=9 1+1@125=11 1+1@200=15 1+3@50=14 1+3@125=16 1+3@200=20',
    'Kodak HC-110': 'A_(1+15)@125=4.5 A_(1+15)@200=6 B_(1+31)@50=6 B_(1+31)@125=9 B_(1+31)@200=12',
    'Kodak T-Max Developer': '1+4@125=8 1+4@200=9',
    'Kodak XTOL': 'Stock@125=8.5 Stock@200=10',
  }],
  ['Ilford Delta 100', 'ilford-d100', {
    'Ilford DD-X': '1+4@50=8 1+4@100=10.5 1+4@200=12.5',
    'Ilford Ilfosol 3': '1+9@100=5 1+14@100=7.5',
    'Ilford Ilfotec HC': '1+31@50=5 1+31@100=6 1+31@200=8',
    'Ilford ID-11': 'Stock@50=7 Stock@100=8.5 Stock@200=10.5 1+1@50=10 1+1@100=11 1+1@200=13 1+3@50=15 1+3@100=20',
    'Ilford Microphen': 'Stock@100=6.5 Stock@200=8 1+1@100=10 1+1@200=14 1+3@100=14 1+3@200=20',
    'Ilford Perceptol': 'Stock@50=12 Stock@100=15 1+1@50=13 1+1@100=17 1+3@50=16 1+3@100=22',
    'Kodak D-76': 'Stock@50=7 Stock@100=9 Stock@200=11 1+1@50=9.5 1+1@100=12 1+1@200=14 1+3@50=14 1+3@100=22',
    'Kodak HC-110': 'B_(1+31)@50=5 B_(1+31)@100=6 B_(1+31)@200=8',
    'Kodak T-Max Developer': '1+4@50=6 1+4@100=7 1+4@200=8',
    'Kodak XTOL': 'Stock@50=6.5 Stock@100=7.5 Stock@200=9.5',
  }],
  ['Ilford Delta 400', 'ilford-d400', {
    'Ilford DD-X': '1+4@200=6 1+4@400=8 1+4@500=9.5 1+4@800=10.5 1+4@1600=13.5 1+4@3200=18',
    'Ilford Ilfosol 3': '1+9@200=5.5 1+9@400=7 1+9@800=14 1+14@200=8 1+14@400=12 1+14@800=20.5',
    'Ilford Ilfotec HC': '1+15@320=4 1+15@800=5.5 1+15@1600=7.5 1+15@3200=13 1+31@200=5 1+31@400=7.5 1+31@800=10 1+31@1600=13.5',
    ...ID11_D76('Stock@200=7 Stock@400=9.5 Stock@800=11.5 Stock@1600=14.5 Stock@3200=19 1+1@200=10 1+1@400=14 1+1@800=17.5 1+3@200=18'),
    'Ilford Microphen': 'Stock@200=5 Stock@400=6.5 Stock@500=7.5 Stock@800=8.5 Stock@1600=10.5 Stock@3200=14 1+1@200=8.5 1+1@400=11.5 1+1@500=13.5 1+1@800=15.5 1+1@1600=19 1+3@200=16',
    'Ilford Perceptol': 'Stock@200=10 Stock@250=12 1+1@200=12.5 1+1@320=15.5 1+3@200=18.5',
    'Kodak HC-110': 'A_(1+15)@320=4 A_(1+15)@800=5.5 A_(1+15)@1600=7.5 A_(1+15)@3200=13 B_(1+31)@200=5 B_(1+31)@400=7.5 B_(1+31)@800=10 B_(1+31)@1600=13.5',
    'Kodak T-Max Developer': '1+4@200=5 1+4@400=6.5 1+4@500=7 1+4@800=8.5 1+4@1600=10.5 1+4@3200=13.5',
    'Kodak XTOL': 'Stock@200=6 Stock@400=7.5 Stock@500=8.5 Stock@800=10 Stock@1600=13 Stock@3200=17 1+1@200=9 1+1@400=11.5 1+1@500=13 1+1@800=15.5 1+1@1600=20',
  }],
  ['Ilford Delta 3200', 'ilford-d3200', {
    'Ilford DD-X': '1+4@400=6 1+4@800=7 1+4@1600=8 1+4@3200=9.5 1+4@6400=12.5 1+4@12500=17',
    'Ilford Ilfosol 3': '1+9@400=6 1+9@800=7.5 1+9@1600=10 1+9@3200=11 1+9@6400=18 1+14@400=11 1+14@800=13 1+14@1600=15.5 1+14@3200=17 1+14@6400=23',
    'Ilford Ilfotec HC': '1+15@1600=5 1+15@3200=8 1+15@6400=13 1+31@400=6 1+31@800=7.5 1+31@1600=9 1+31@3200=14.5',
    'Ilford ID-11': 'Stock@400=7 Stock@800=8 Stock@1600=9.5 Stock@3200=10.5 Stock@6400=13 Stock@12500=17',
    'Ilford Microphen': 'Stock@400=6 Stock@800=7 Stock@1600=8 Stock@3200=9 Stock@6400=12 Stock@12500=16.5',
    'Ilford Perceptol': 'Stock@400=11 Stock@800=13 Stock@1600=15 Stock@3200=18',
  }],
  ['Ilford Pan F Plus', 'ilford-panf', {
    'Ilford DD-X': '1+4@25=7 1+4@50=8',
    'Ilford Ilfosol 3': '1+14@50=4.5',
    'Ilford Ilfotec HC': '1+31@50=4',
    ...ID11_D76('Stock@25=4.5 Stock@50=6.5 1+1@25=6 1+1@50=8.5 1+3@25=12.5 1+3@50=15'),
    'Ilford Microphen': 'Stock@50=4.5 Stock@64=6 1+1@50=6 1+1@64=9 1+3@50=11 1+3@64=14.5',
    'Ilford Perceptol': 'Stock@25=9 Stock@50=14 1+1@25=10.5 1+1@50=15 1+3@25=15 1+3@50=17',
    'Kodak HC-110': 'B_(1+31)@50=4',
    'Kodak T-Max Developer': '1+4@50=4',
    'Kodak XTOL': 'Stock@25=5.5 Stock@50=6.75',
  }],
  ['Kodak Tri-X 400', 'kodak-trix', {
    'Kodak D-76': 'Stock@400=6.75 Stock@1600=9.5 Stock@3200=11 1+1@400=9.75 1+1@1600=13.25 1+1@3200=16',
    'Kodak XTOL': 'Stock@400=7 Stock@1600=9.75 Stock@3200=11.5 1+1@400=9 1+1@1600=13.25 1+1@3200=15.5',
    'Kodak HC-110': 'B_(1+31)@400=3.75 B_(1+31)@1600=6',
    'Kodak T-Max Developer': '1+4@400=6 1+4@1600=8.75 1+4@3200=8.25~24',
    'Kodak T-Max RS': 'Stock@400=4.5 Stock@1600=7.75 Stock@3200=9.5',
  }],
  ['Kodak T-Max 400', 'kodak-tmy', {
    'Kodak D-76': 'Stock@400=7.5 Stock@1600=9.25 1+1@400=10.25',
    'Kodak XTOL': 'Stock@400=6.5 Stock@1600=8.5 Stock@3200=7.25~24 1+1@400=9.25 1+1@1600=12.25 1+1@3200=10~24',
    'Kodak HC-110': 'B_(1+31)@320=5.5 B_(1+31)@1600=7.5',
    'Kodak T-Max Developer': '1+4@400=6.75 1+7@400=8.25~24 1+9@400=13.75~24 1+4@1600=8.5 1+4@3200=8.25~24',
    'Kodak T-Max RS': 'Stock@400=5.75 1+7@400=6.75~24 1+9@400=11.25~24 Stock@1600=8.5 Stock@3200=7.25~24',
  }],
  ['Kodak T-Max 100', 'kodak-tmx', {
    'Kodak D-76': 'Stock@100=6.5 1+1@100=9.5 Stock@200=6.5 Stock@400=8.25',
    'Kodak XTOL': 'Stock@100=6.5 1+1@100=9.5 Stock@200=7.5 1+1@200=9.5 Stock@400=9.5 1+1@400=12.25 Stock@800=7.25~24 1+1@800=9~24',
    'Kodak HC-110': 'B_(1+31)@100=6 B_(1+31)@200=6 B_(1+31)@400=11.5',
    'Kodak T-Max Developer': '1+4@100=7.5 1+7@100=9.5~24 1+9@100=13.5~24 1+4@200=7.5 1+4@400=12.25 1+4@800=11.75~24',
    'Kodak T-Max RS': 'Stock@100=8 1+7@100=8.5~24 1+9@100=12.5~24 Stock@200=8 Stock@400=12.25 Stock@800=11.75~24',
  }],
  ['Fomapan 100', 'foma-100', {
    'Foma Fomadon LQN': '1+10@100=7-8',
    'Rodinal / R09': '1+50@100=8-9',
    'Foma Fomadon P': 'Stock@100=7-8',
    'Foma Fomadon Excel': 'Stock@100=5-6',
    'Kodak XTOL': 'Stock@100=5-6',
    'Ilford Microphen': 'Stock@100=5-7',
    'Ilford Perceptol': 'Stock@100=8',
    ...ID11_D76('Stock@100=6-7'),
    'Tetenal Emofin': 'Dos_baños@100=4-5',
  }],
  ['Fomapan 200', 'foma-200', {
    'Foma Fomadon LQN': '1+10@200=5-6',
    'Rodinal / R09': '1+50@200=9-10',
    'Foma Fomadon P': 'Stock@200=5-6',
    'Foma Fomadon Excel': 'Stock@200=6-7',
    'Kodak XTOL': 'Stock@200=6-7',
    'Ilford Microphen': 'Stock@200=5-6',
    'Ilford Perceptol': 'Stock@200=6',
    ...ID11_D76('Stock@200=5-6'),
    'Tetenal Ultrafin T-Plus': '1+4@200=4.5-5',
  }],
  ['Fomapan 400', 'foma-400', {
    'Foma Fomadon LQN': '1+10@400=9-10',
    'Rodinal / R09': '1+50@400=11-12',
    'Foma Fomadon P': 'Stock@400=10-11',
    'Foma Fomadon Excel': 'Stock@400=7',
    'Kodak XTOL': 'Stock@400=7',
    'Ilford Microphen': 'Stock@400=8-9',
    'Ilford Perceptol': 'Stock@400=9-10',
    ...ID11_D76('Stock@400=7-8'),
    'Tetenal Ultrafin T-Plus': '1+4@400=7.5-8',
  }],
  // Romek (Argentina): no publica hoja técnica; tiempos de Massive Dev Chart.
  ...[
    ['Fomapan 100',     'Romek PQ7', '1+3@100=10 1+3@400=12'],
    ['Fomapan 200',     'Romek PQ7', '1+3@200=11.5'],
    ['Fomapan 400',     'Romek PQ7', '1+3@400=12.5 1+3@1600=25'],
    ['Ilford HP5 Plus', 'Romek PQ7', '1+3@400=12'],
    ['Ilford Pan 400',  'Romek PQ7', '1+3@400=18'],
    ['Kentmere 200',    'Romek PQ7', '1+3@200=11'],
    ['Kentmere 400',    'Romek PQ7', '1+3@400=14'],
    ['Rollei RPX 100',  'Romek PQ7', '1+3@100=20'],
    ['Holga 400',       'Romek PQ7', '1+3@400=12.5 1+3@1600=25'],
    ['Lucky SHD 100',   'Romek PQ7', '1+3@100=10~17'],
    ['Adox Silvermax',  'Romek PQ9', '1+9@100=10'],
    ['Adox CMS 20 II',  'Romek PQ9', '1+53@25=33'],
  ].map(([f, d, t]) => [f, 'mdc-romek', { [d]: t }]),
];

const parseRow = (tok) => {
  const m = tok.match(/^(.+)@(\d+)=([\d.]+)(?:-([\d.]+))?(?:~([\d.]+))?$/);
  if (!m) throw new Error(`Fila inválida en data.js: ${tok}`);
  const [, dil, iso, a, b, temp] = m;
  const range = b ? [Number(a), Number(b)] : null;
  return {
    dil: dil.replace(/_/g, ' '), iso: Number(iso),
    t: range ? (range[0] + range[1]) / 2 : Number(a),
    range, temp: temp ? Number(temp) : 20,
  };
};

export const BUILTIN = TABLES.flatMap(([f, src, devs]) =>
  Object.entries(devs).flatMap(([d, table]) =>
    table.trim().split(/\s+/).map((tok) => ({ f, d, ...parseRow(tok), t120: null, ref: SOURCES[src] }))));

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
  'Fomapan 200': 'Fomapan 200',
  'Fomapan 400': 'Fomapan 400',
  'Kentmere 200': 'Kentmere 200',
  'Kentmere 400': 'Kentmere 400',
  'Ilford Pan 400': 'Pan 400',
  'Rollei RPX 100': 'RPX 100',
  'Holga 400': 'Holga 400',
  'Lucky SHD 100': 'Lucky SHD 100',
  'Adox Silvermax': 'Silvermax',
  'Adox CMS 20 II': 'CMS 20',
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
