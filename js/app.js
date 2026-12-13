import { BUILTIN, BOX_ISO, AGIT, STEP_AGIT, DEFAULT_STEPS, mdcUrl } from './data.js';

/* Sin zoom: iOS ignora user-scalable=no, así que se bloquea el pellizco a mano. */
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

/* ================= utilidades ================= */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  for (const k of kids) n.append(k);
  return n;
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lleno o privado */ } },
  del(k) { localStorage.removeItem(k); },
};
const clone = (o) => JSON.parse(JSON.stringify(o));

/** segundos → "m:ss" */
const fmt = (s) => {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};
/** "7:30" | "7.5" | "7,5" | "7" → segundos (o NaN) */
const parseTime = (str) => {
  str = String(str ?? '').trim().replace(',', '.');
  if (!str) return NaN;
  if (str.includes(':')) {
    const [m, s] = str.split(':');
    const mm = Number(m), ss = Number(s || 0);
    return Number.isFinite(mm) && Number.isFinite(ss) && ss < 60 ? mm * 60 + ss : NaN;
  }
  const n = Number(str);
  return Number.isFinite(n) ? n * 60 : NaN;
};

/** Compensación por temperatura respecto de 20 °C (~8 % por grado). */
const tempFactor = (t) => Math.exp(-0.081 * (t - 20));
const round5 = (s) => Math.round(s / 5) * 5;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}

function confirmDlg(title, sub) {
  const d = $('#dlgConfirm');
  $('#confirmT').textContent = title;
  $('#confirmS').textContent = sub || '';
  d.returnValue = '';
  d.showModal();
  return new Promise((res) => d.addEventListener('close', () => res(d.returnValue === 'yes'), { once: true }));
}

/* ================= catálogo ================= */
const keyOf = (c) => [c.f, c.d, c.dil, c.iso].join('|');
let custom = store.get('dt.custom', []);

function catalog() {
  const map = new Map();
  for (const c of BUILTIN) map.set(keyOf(c), { ...c, src: 'base' });
  for (const c of custom) map.set(keyOf(c), { ...c, src: 'custom' });
  return [...map.values()];
}
const uniq = (arr) => [...new Set(arr)];
const brandOf = (name) => name.split(/\s+/)[0];
const isoSort = (a, b) => a - b;
const dilSort = (a, b) => {
  const n = (s) => (/stock/i.test(s) ? 0 : parseFloat(String(s).replace(/^[^\d]*/, '').split('+').pop()) || 999);
  return n(a) - n(b) || String(a).localeCompare(String(b));
};

/* ================= forzado (push / pull estimado) ================= */
const STD_ISO = [6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800,
  1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800, 25600];
const FORCE_STOPS = [-2, -1, 1, 2, 3];
const PUSH_STEP = 1.4;   // +40 % de tiempo por paso de push (regla habitual)
const PULL_STEP = 0.77;  // −23 % por paso de pull
const nearestIso = (v) => STD_ISO.reduce((a, b) => (Math.abs(Math.log2(b / v)) < Math.abs(Math.log2(a / v)) ? b : a));
const nominalIso = (f, isos) => BOX_ISO[f] || Math.min(...isos);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Tiempo estimado para una EI sin dato, a partir de las EI que sí tiene la hoja
 * para esa película + revelador + dilución. Entre dos EI conocidas interpola
 * (escala logarítmica); fuera del rango extrapola con la pendiente de la hoja
 * (acotada) o, si hay un solo dato, con la regla de +40 % / −23 % por paso.
 */
function estimateCombo(points, iso) {
  if (!points.length) return null;
  const temps = uniq(points.map((p) => p.temp || 20));
  const temp = temps.length === 1 ? temps[0] : 20;
  // llevar todo a una misma temperatura
  const pts = points.map((p) => {
    const k = tempFactor(temp) / tempFactor(p.temp || 20);
    return { s: Math.log2(p.iso), t: p.t * k, t120: (p.t120 || p.t) * k, iso: p.iso };
  }).sort((a, b) => a.s - b.s);
  const s = Math.log2(iso);
  const lo = [...pts].reverse().find((p) => p.s < s);
  const hi = pts.find((p) => p.s > s);
  let t, t120, from;
  if (lo && hi) {
    const w = (s - lo.s) / (hi.s - lo.s);
    t = lo.t * (hi.t / lo.t) ** w;
    t120 = lo.t120 * (hi.t120 / lo.t120) ** w;
    from = `interpolado entre EI ${lo.iso} y ${hi.iso}`;
  } else if (lo) {
    const a = pts.length > 1 ? pts[pts.length - 2] : null;
    const k = a ? clamp((lo.t / a.t) ** (1 / (lo.s - a.s)), 1.15, 1.7) : PUSH_STEP;
    const n = s - lo.s;
    t = lo.t * k ** n; t120 = lo.t120 * k ** n;
    from = `push desde EI ${lo.iso}, +${Math.round((k - 1) * 100)} % por paso`;
  } else {
    const b = pts.length > 1 ? pts[1] : null;
    const k = b ? clamp((hi.t / b.t) ** (1 / (b.s - hi.s)), 0.75, 0.85) : PULL_STEP;
    const n = hi.s - s;
    t = hi.t * k ** n; t120 = hi.t120 * k ** n;
    from = `pull desde EI ${hi.iso}, −${Math.round((1 - k) * 100)} % por paso`;
  }
  const has120 = points.some((p) => p.t120);
  return { ...points[0], iso, t, t120: has120 ? t120 : null, range: null, temp: temp !== 20 ? temp : undefined, src: 'est', from };
}

/* ================= estado de configuración ================= */
const defaults = () => ({ f: null, d: null, dil: null, iso: null, force: false, fmt: '35', temp: 20, agit: 'ilford', steps: clone(DEFAULT_STEPS) });
let sel = Object.assign(defaults(), store.get('dt.sel', {}));
// por si cambia el formato de pasos entre versiones
if (!Array.isArray(sel.steps) || !sel.steps.some((s) => s.id === 'dev')) sel.steps = clone(DEFAULT_STEPS);
if (!AGIT[sel.agit]) sel.agit = 'ilford';
const saveSel = () => store.set('dt.sel', sel);

/** EI forzadas (sin dato en la hoja) disponibles para la película + revelador + dilución. */
function forcedIsos(points, f = sel.f) {
  if (!points.length) return [];
  const known = new Set(points.map((c) => c.iso));
  const nom = nominalIso(f, [...known]);
  return uniq(FORCE_STOPS.map((n) => nearestIso(nom * 2 ** n))).filter((i) => !known.has(i));
}

function currentCombo() {
  const cat = catalog();
  const found = cat.find((c) => c.f === sel.f && c.d === sel.d && c.dil === sel.dil && c.iso === sel.iso);
  if (found || !sel.force) return found || null;
  const points = cat.filter((c) => c.f === sel.f && c.d === sel.d && c.dil === sel.dil);
  return forcedIsos(points).includes(sel.iso) ? estimateCombo(points, sel.iso) : null;
}
function devSeconds(combo = currentCombo()) {
  if (!combo) return 0;
  const base = sel.fmt === '120' && combo.t120 ? combo.t120 : combo.t;
  const baseTemp = combo.temp || 20;
  return round5(base * 60 * tempFactor(sel.temp) / tempFactor(baseTemp));
}

/** Normaliza la selección para que siempre apunte a algo que existe. */
function normalize() {
  const cat = catalog();
  const films = uniq(cat.map((c) => c.f));
  if (!films.includes(sel.f)) sel.f = films[0] ?? null;
  const forFilm = cat.filter((c) => c.f === sel.f);
  const devs = uniq(forFilm.map((c) => c.d));
  if (!devs.includes(sel.d)) sel.d = devs[0] ?? null;
  const forDev = forFilm.filter((c) => c.d === sel.d);
  const dils = uniq(forDev.map((c) => c.dil)).sort(dilSort);
  if (!dils.includes(sel.dil)) sel.dil = dils[0] ?? null;
  const points = forDev.filter((c) => c.dil === sel.dil);
  const forced = sel.force ? forcedIsos(points) : [];
  const isos = uniq([...points.map((c) => c.iso), ...forced]).sort(isoSort);
  if (!isos.includes(sel.iso)) {
    // preferir la ISO nominal de la película, o la más cercana
    const box = BOX_ISO[sel.f];
    sel.iso = isos.includes(box) ? box : isos.reduce((a, b) => (Math.abs(b - box) < Math.abs(a - box) ? b : a), isos[0]) ?? null;
  }
  return { cat, films, forFilm, devs, dils, isos, forced };
}

/* ================= render configuración ================= */
function chip(label, checked, onClick, extra) {
  const b = el('button', { type: 'button', className: 'chip', textContent: label });
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', String(checked));
  if (extra) b.append(el('span', { className: 'push', textContent: extra }));
  b.addEventListener('click', onClick);
  return b;
}

function renderSetup() {
  const { films, devs, dils, isos, forFilm, forced } = normalize();

  // Películas agrupadas por marca
  const fs = $('#film');
  fs.replaceChildren();
  const groups = {};
  for (const f of films) (groups[brandOf(f)] ||= []).push(f);
  for (const b of Object.keys(groups).sort()) {
    const og = el('optgroup', { label: b });
    for (const f of groups[b].sort()) og.append(el('option', { value: f, textContent: f, selected: f === sel.f }));
    fs.append(og);
  }

  const ds = $('#dev');
  ds.replaceChildren(...devs.sort().map((d) => el('option', { value: d, textContent: d, selected: d === sel.d })));

  $('#dil').replaceChildren(...dils.map((d) => chip(d, d === sel.dil, () => { sel.dil = d; sel.iso = null; update(); })));

  // ISO nominal = la más frecuente / menor para la película
  const nominal = BOX_ISO[sel.f] || Math.min(...forFilm.map((c) => c.iso));
  $('#iso').replaceChildren(...isos.map((i) => {
    let tag = '';
    if (i > nominal) tag = `+${Math.round(Math.log2(i / nominal) * 10) / 10}`;
    if (i < nominal) tag = `${Math.round(Math.log2(i / nominal) * 10) / 10}`;
    const b = chip(String(i), i === sel.iso, () => { sel.iso = i; update(); }, tag);
    if (forced.includes(i)) { b.classList.add('est'); b.title = 'Sin dato en la hoja: tiempo estimado'; }
    return b;
  }));
  $('#btnForce').setAttribute('aria-pressed', String(sel.force));

  for (const b of $('#fmt').children) b.setAttribute('aria-checked', String(b.dataset.v === sel.fmt));
  $('#temp').textContent = `${sel.temp.toFixed(1)}°`;

  // Resultado
  const combo = currentCombo();
  const secs = devSeconds(combo);
  const timeEl = $('#devTime');
  const timeTxt = combo ? fmt(secs) : '—';
  if (timeEl.textContent !== timeTxt) {
    timeEl.textContent = timeTxt;
    timeEl.classList.remove('pop'); void timeEl.offsetWidth; timeEl.classList.add('pop');
  }
  $('#comboFilm').textContent = sel.f || '—';
  $('#comboDev').textContent = sel.d ? `${sel.d} · ${sel.dil ?? ''}` : '';
  const sub = $('#devSub');
  if (combo) {
    const base = sel.fmt === '120' && combo.t120 ? combo.t120 : combo.t;
    sub.replaceChildren(`EI ${sel.iso} · ${sel.fmt === '120' ? '120' : '35 mm'} · ${sel.temp.toFixed(1)} °C`);
    const baseTemp = combo.temp || 20;
    if (combo.range) {
      sub.append(el('br'), 'La hoja indica ', el('b', { textContent: `${fmt(combo.range[0] * 60)}–${fmt(combo.range[1] * 60)} a ${baseTemp} °C` }), ': se usa el punto medio');
    }
    if (sel.temp !== baseTemp) {
      sub.append(el('br'), 'Base ', el('b', { textContent: `${fmt(base * 60)} a ${baseTemp} °C` }), ` → ajustado a ${sel.temp.toFixed(1)} °C`);
      if (baseTemp !== 20) {
        const use = el('button', { type: 'button', className: 'link', textContent: `usar ${baseTemp} °C` });
        use.addEventListener('click', () => { sel.temp = baseTemp; update(); });
        sub.append(el('br'), `La hoja sólo da este tiempo a ${baseTemp} °C (el ajuste es aproximado) · `, use);
      }
    }
    if (combo.ref?.agit && combo.ref.agit !== sel.agit && AGIT[combo.ref.agit]) {
      const use = el('button', { type: 'button', className: 'link', textContent: `usar ${AGIT[combo.ref.agit].label}` });
      use.addEventListener('click', () => { sel.agit = combo.ref.agit; update(); });
      sub.append(el('br'), `La hoja usa agitación ${AGIT[combo.ref.agit].label.toLowerCase()} · `, use);
    }
    if (sel.fmt === '120' && !combo.t120) sub.append(el('br'), 'Sin tiempo específico para 120: se usa el de 35 mm.');
  } else sub.textContent = '';
  const note = $('#srcNote');
  note.title = '';
  if (combo?.src === 'est') {
    note.className = 'note warn est';
    note.textContent = `Estimado · ${combo.from}`;
    note.title = 'Sin dato en la hoja. Probalo antes y guardalo si funciona.';
  } else if (combo?.src === 'custom') {
    note.className = 'note';
    note.textContent = '✓ Tiempo guardado por vos.';
  } else if (combo?.ref) {
    note.className = 'note';
    note.replaceChildren('✓ Fuente: ');
    if (combo.ref.url) note.append(el('a', { href: combo.ref.url, target: '_blank', rel: 'noopener', textContent: combo.ref.label }));
    else note.append(combo.ref.label);
  } else {
    note.className = 'note warn';
    note.textContent = 'Sin fuente: confirmalo en MDC o en la hoja técnica.';
  }
  $('#lnkMdc').href = mdcUrl(sel.f || '', sel.d || '');
  $('#btnEdit').disabled = !combo;
  $('#btnEdit').textContent = combo?.src === 'est' ? 'Guardar tiempo' : 'Editar tiempo';

  // Agitación
  $('#agit').replaceChildren(...Object.entries(AGIT).map(([k, a]) => chip(a.label, k === sel.agit, () => { sel.agit = k; update(); })));
  $('#agitDesc').textContent = AGIT[sel.agit].desc;

  renderSteps(secs);
  $('#btnStart').disabled = !combo;
}

function agitLabel(step) {
  return step.agit === 'dev' ? `Agitación ${AGIT[sel.agit].label.toLowerCase()}` : STEP_AGIT[step.agit]?.label || '';
}

function renderSteps(devSecs) {
  const list = $('#steps');
  list.replaceChildren(...sel.steps.map((s) => {
    const isDev = s.id === 'dev';
    const tog = el('label', { className: 'toggle' });
    const cb = el('input', { type: 'checkbox', checked: s.on, disabled: isDev });
    cb.setAttribute('aria-label', `Incluir ${s.name}`);
    cb.addEventListener('change', () => { s.on = cb.checked; update(); });
    tog.append(cb, el('span'));

    const name = el('div', { className: 'step-name', textContent: s.name }, el('small', { textContent: agitLabel(s) }));

    const inp = el('input', {
      className: 'dur', value: fmt(isDev ? devSecs : s.sec), inputMode: 'decimal',
      readOnly: isDev, title: isDev ? 'Se calcula de la película y el revelador' : 'm:ss',
    });
    inp.setAttribute('aria-label', `Duración de ${s.name}`);
    if (isDev) inp.addEventListener('click', openEditCombo);
    else inp.addEventListener('change', () => {
      const v = parseTime(inp.value);
      if (Number.isFinite(v) && v > 0) s.sec = Math.round(v);
      update();
    });
    return el('li', { className: `step${s.on ? '' : ' off'}` }, tog, name, inp);
  }));
  const total = sel.steps.filter((s) => s.on).reduce((a, s) => a + (s.id === 'dev' ? devSecs : s.sec), 0);
  $('#totalTime').textContent = fmt(total);
  $('#totalTime2').textContent = fmt(total);

  // Barra proporcional de pasos (los cortos con un mínimo para que se lean)
  const on = sel.steps.filter((s) => s.on);
  $('#btnSteps').replaceChildren(...on.map((s, i) => {
    const sec = s.id === 'dev' ? devSecs : s.sec;
    const seg = el('span', { className: `seg-step${s.id === 'dev' ? ' dev' : ''}`, title: `${s.name} ${fmt(sec)}` },
      el('b', { textContent: s.name }), el('span', { textContent: fmt(sec) }));
    seg.style.flexGrow = String(Math.max(sec, total * 0.11));
    seg.style.animationDelay = `${i * 0.03}s`;
    return seg;
  }));
}

function update() { saveSel(); renderSetup(); }

/* ================= Mis tiempos ================= */
let editingKey = null;
let editingTemp = 20;
function fillDatalists() {
  const cat = catalog();
  $('#filmList').replaceChildren(...uniq(cat.map((c) => c.f)).sort().map((f) => el('option', { value: f })));
  $('#devList').replaceChildren(...uniq(cat.map((c) => c.d)).sort().map((d) => el('option', { value: d })));
}
function openCombo(c, title) {
  fillDatalists();
  editingKey = c ? keyOf(c) : null;
  editingTemp = c?.temp || 20;
  $("#comboTempNote").textContent = `Tiempos a ${editingTemp} °C. La app ajusta por temperatura.`;
  $('#comboTitle').textContent = title;
  $('#cFilm').value = c?.f ?? '';
  $('#cDev').value = c?.d ?? '';
  $('#cDil').value = c?.dil ?? '';
  $('#cIso').value = c?.iso ?? '';
  $('#cT').value = c ? fmt(c.t * 60) : '';
  $('#cT120').value = c?.t120 ? fmt(c.t120 * 60) : '';
  $('#dlgCombo').showModal();
}
function openEditCombo() {
  const c = currentCombo();
  if (c) openCombo(c, c.src === 'est' ? 'Guardar tiempo forzado' : 'Editar tiempo');
}
function saveCustom() { store.set('dt.custom', custom); }

$('#formCombo').addEventListener('submit', (e) => {
  const t = parseTime($('#cT').value);
  const t120raw = $('#cT120').value.trim();
  const t120 = t120raw ? parseTime(t120raw) : null;
  const iso = parseInt($('#cIso').value, 10);
  if (!Number.isFinite(t) || t <= 0 || (t120raw && !(t120 > 0)) || !(iso > 0)) {
    e.preventDefault();
    toast('Revisá los tiempos (formato m:ss)');
    return;
  }
  const c = {
    f: $('#cFilm').value.trim(), d: $('#cDev').value.trim(), dil: $('#cDil').value.trim(),
    iso, t: t / 60, t120: t120 ? t120 / 60 : null, ...(editingTemp !== 20 ? { temp: editingTemp } : {}),
  };
  // si se editó una personalizada y cambió la clave, borrar la vieja
  if (editingKey && editingKey !== keyOf(c)) custom = custom.filter((x) => keyOf(x) !== editingKey);
  custom = custom.filter((x) => keyOf(x) !== keyOf(c));
  custom.push(c);
  saveCustom();
  Object.assign(sel, { f: c.f, d: c.d, dil: c.dil, iso: c.iso });
  update();
  renderMine();
  toast('Tiempo guardado');
});

function renderMine() {
  const ul = $('#mineList');
  if (!custom.length) {
    ul.replaceChildren(el('li', { className: 'empty', textContent: 'Todavía no guardaste tiempos.' }));
    return;
  }
  const sorted = [...custom].sort((a, b) => a.f.localeCompare(b.f) || a.d.localeCompare(b.d) || a.iso - b.iso);
  ul.replaceChildren(...sorted.map((c) => {
    const info = el('div', {}, `${c.f}`, el('small', { textContent: `${c.d} ${c.dil} · EI ${c.iso} · ${fmt(c.t * 60)}${c.t120 ? ` / 120: ${fmt(c.t120 * 60)}` : ''}` }));
    const edit = el('button', { type: 'button', className: 'ghost', textContent: 'Editar' });
    edit.addEventListener('click', () => openCombo(c, 'Editar tiempo'));
    const del = el('button', { type: 'button', className: 'ghost', textContent: 'Borrar' });
    del.addEventListener('click', async () => {
      if (!(await confirmDlg('¿Borrar este tiempo?', `${c.f} · ${c.d} ${c.dil} · EI ${c.iso}`))) return;
      custom = custom.filter((x) => keyOf(x) !== keyOf(c));
      saveCustom(); renderMine(); update();
    });
    return el('li', {}, info, edit, del);
  }));
}

$('#btnMine').addEventListener('click', () => { renderMine(); $('#dlgMine').showModal(); });
$('#btnAdd').addEventListener('click', () => openCombo(null, 'Agregar tiempo'));
$('#btnEdit').addEventListener('click', openEditCombo);
function download(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#btnExport').addEventListener('click', () => download('mis-tiempos-revelado.json', { app: 'develop-timer', version: 2, times: custom }));
$('#btnBackup').addEventListener('click', () => download(`revelado-backup-${today()}.json`, { app: 'develop-timer', version: 2, times: custom, chems, log: logs }));

/** Importa tiempos, químicos e historial (lo que venga en el archivo) y los fusiona. */
function importData(data) {
  const n = { times: 0, chems: 0, log: 0 };
  const arr = Array.isArray(data) ? data : data.times;
  const valid = (arr || []).filter((c) => c && c.f && c.d && c.dil && c.iso > 0 && c.t > 0)
    .map((c) => ({ f: String(c.f), d: String(c.d), dil: String(c.dil), iso: Number(c.iso), t: Number(c.t), t120: c.t120 > 0 ? Number(c.t120) : null, ...(c.temp > 0 && c.temp !== 20 ? { temp: Number(c.temp) } : {}) }));
  if (valid.length) {
    const map = new Map(custom.map((c) => [keyOf(c), c]));
    for (const c of valid) map.set(keyOf(c), c);
    custom = [...map.values()];
    saveCustom();
    n.times = valid.length;
  }
  if (Array.isArray(data.chems)) {
    const map = new Map(chems.map((c) => [c.id, c]));
    for (const c of data.chems) if (c?.id && c.name && (c.cap > 0 || c.mode === 'color')) { map.set(c.id, c); n.chems++; }
    chems = [...map.values()];
    saveChems();
  }
  if (Array.isArray(data.log)) {
    const map = new Map(logs.map((l) => [l.id, l]));
    for (const l of data.log) if (l?.id && l.ts && l.rolls > 0) { map.set(l.id, l); n.log++; }
    logs = [...map.values()];
    saveLogs();
  }
  if (!n.times && !n.chems && !n.log) throw new Error('vacío');
  return n;
}
async function importFile(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const n = importData(JSON.parse(await file.text()));
    renderMine(); update(); renderChems(); renderLog();
    toast(`Importado: ${n.times} tiempos, ${n.chems} químicos, ${n.log} revelados`);
  } catch {
    toast('No se pudo leer el archivo');
  }
}
$('#fileImport').addEventListener('change', importFile);
$('#fileRestore').addEventListener('change', importFile);

/* ================= Químicos ================= */
const TYPES = { dev: 'Revelador', stop: 'Baño de paro', fix: 'Fijador', wet: 'Humectante', other: 'Otro' };
const DAY = 86400000;
let chems = store.get('dt.chems', []);
let logs = store.get('dt.log', []);
function saveChems() { store.set('dt.chems', chems); }
function saveLogs() { store.set('dt.log', logs); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
const fmtDate = (v) => new Date(typeof v === 'string' ? `${v}T00:00` : v)
  .toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Rollos usados = los que cargaste a mano + los de cada revelado registrado. */
const chemUsed = (c) => (c.used0 || 0) + logs.reduce((a, l) => a + (l.chems?.includes(c.id) ? l.rolls : 0), 0);
/** Modo de control: 'rolls' (capacidad en rollos) o 'color' (indicador, se marca a mano). */
const modeOf = (c) => (c.mode === 'color' ? 'color' : 'rolls');
const defaultMode = (type) => (type === 'stop' ? 'color' : 'rolls');

function chemStatus(c) {
  const used = chemUsed(c);
  const color = modeOf(c) === 'color';
  const left = color ? (c.exhausted ? 0 : Infinity) : c.cap - used;
  const out = left <= 0;
  const daysLeft = c.life ? Math.ceil((new Date(`${c.date}T00:00`).getTime() + c.life * DAY - Date.now()) / DAY) : null;
  const expired = daysLeft !== null && daysLeft < 0;
  const low = !color && left <= Math.max(1, Math.round(c.cap * 0.2));
  const level = out || expired ? 'bad' : low || (daysLeft !== null && daysLeft <= 7) ? 'warn' : 'ok';
  return { used, left, out, color, daysLeft, expired, level };
}

function chemCard(c) {
  const s = chemStatus(c);
  const li = el('li', { className: `chem ${c.archived ? 'archived' : s.level}` });

  let left;
  if (s.out) left = el('div', { className: 'chem-left' }, el('strong', { textContent: 'Agotado' }), ...(s.color ? [el('small', { textContent: 'cambió de color' })] : []));
  else if (s.color) left = el('div', { className: 'chem-left' }, el('strong', { className: 'word', textContent: 'Activo' }), el('small', { textContent: 'controlar color' }));
  else left = el('div', { className: 'chem-left' }, el('strong', { textContent: String(s.left) }), el('small', { textContent: s.left === 1 ? 'rollo' : 'rollos' }));
  const head = el('div', { className: 'chem-h' },
    el('div', {}, el('b', { textContent: c.name }), el('small', { textContent: TYPES[c.type] || 'Otro' })), left);

  const parts = [head];
  if (!s.color) {
    const bar = el('div', { className: 'bar' });
    bar.append(el('span', { style: `width:${Math.min(100, (s.used / c.cap) * 100)}%` }));
    parts.push(bar);
  }

  const bits = [s.color ? `${s.used} ${s.used === 1 ? 'rollo procesado' : 'rollos procesados'}` : `${s.used}/${c.cap} usados`, `preparado ${fmtDate(c.date)}`];
  if (s.daysLeft !== null) bits.push(s.expired ? `venció hace ${-s.daysLeft} d` : s.daysLeft === 0 ? 'vence hoy' : `vence en ${s.daysLeft} d`);
  parts.push(el('div', { className: `chem-meta${s.color ? ' spaced' : ''}`, textContent: bits.join(' · ') }));

  const acts = el('div', { className: 'actions left' });
  const btn = (t, fn) => { const b = el('button', { type: 'button', className: 'ghost sm', textContent: t }); b.addEventListener('click', fn); acts.append(b); };
  if (!c.archived) {
    if (s.color && !c.exhausted) {
      btn('Cambió de color', async () => {
        if (!(await confirmDlg(`¿${c.name} cambió de color?`, 'Se marca como agotado. Después podés descartarlo.'))) return;
        c.exhausted = true; saveChems(); renderChems();
      });
    }
    if (s.color && c.exhausted) btn('Deshacer', () => { c.exhausted = false; saveChems(); renderChems(); });
    btn('Editar', () => openChem(c));
    btn('Descartar', async () => {
      if (!(await confirmDlg(`¿Descartar ${c.name}?`, 'Pasa a la lista de descartados. El historial no se borra.'))) return;
      c.archived = true; saveChems(); renderChems();
    });
  } else {
    btn('Reactivar', () => { c.archived = false; saveChems(); renderChems(); });
    btn('Borrar', async () => {
      if (!(await confirmDlg(`¿Borrar ${c.name}?`, 'Se borra para siempre. Los revelados registrados quedan en el historial.'))) return;
      chems = chems.filter((x) => x.id !== c.id); saveChems(); renderChems();
    });
  }
  li.append(...parts);
  if (c.note) li.append(el('div', { className: 'chem-meta', textContent: c.note }));
  li.append(acts);
  return li;
}

function renderChems() {
  const order = { bad: 0, warn: 1, ok: 2 };
  const active = chems.filter((c) => !c.archived)
    .sort((a, b) => order[chemStatus(a).level] - order[chemStatus(b).level] || a.type.localeCompare(b.type));
  const old = chems.filter((c) => c.archived);
  $('#chemList').replaceChildren(...(active.length ? active.map(chemCard)
    : [el('li', { className: 'empty', textContent: 'No cargaste químicos todavía.' })]));
  $('#chemOld').replaceChildren(...old.map(chemCard));
  $('#chemOldWrap').hidden = !old.length;
  const alerts = active.filter((c) => chemStatus(c).level !== 'ok').length;
  const badge = $('#chemBadge');
  badge.hidden = !alerts;
  badge.textContent = alerts;
}

let editingChem = null;
let chemMode = 'rolls';
const MODE_HINT = {
  rolls: 'La capacidad depende del volumen preparado: revisá la hoja técnica (rollos por litro × litros).',
  color: 'Para químicos con indicador (como el stop): cuando cambie de color tocá “Cambió de color” y queda agotado.',
};
function setChemMode(m) {
  chemMode = m;
  for (const b of $('#kMode').children) b.setAttribute('aria-checked', String(b.dataset.v === m));
  $('#kRollsBox').hidden = m === 'color';
  $('#kCap').required = m === 'rolls';
  $('#kModeHint').textContent = MODE_HINT[m];
}
$('#kMode').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setChemMode(v); });
// al cambiar el tipo en un químico nuevo, sugerir el modo (stop → color)
$('#kType').addEventListener('change', () => { if (!editingChem) setChemMode(defaultMode($('#kType').value)); });

function openChem(c) {
  fillDatalists();
  editingChem = c || null;
  $('#chemTitle').textContent = c ? 'Editar químico' : 'Nuevo químico';
  $('#kName').value = c?.name ?? '';
  $('#kType').value = c?.type ?? 'dev';
  setChemMode(c ? modeOf(c) : defaultMode('dev'));
  $('#kCap').value = c?.cap ?? '';
  $('#kUsed').value = c?.used0 ?? 0;
  $('#kDate').value = c?.date ?? today();
  $('#kLife').value = c?.life ?? '';
  $('#kNote').value = c?.note ?? '';
  $('#dlgChem').showModal();
}
$('#btnChemAdd').addEventListener('click', () => openChem(null));
$('#formChem').addEventListener('submit', () => {
  const data = {
    name: $('#kName').value.trim(),
    type: $('#kType').value,
    mode: chemMode,
    cap: chemMode === 'color' ? (editingChem?.cap || null) : Math.max(1, parseInt($('#kCap').value, 10) || 1),
    used0: Math.max(0, parseInt($('#kUsed').value, 10) || 0),
    date: $('#kDate').value || today(),
    life: parseInt($('#kLife').value, 10) || null,
    note: $('#kNote').value.trim(),
  };
  if (editingChem) Object.assign(editingChem, data);
  else chems.push({ id: uid(), archived: false, ...data });
  saveChems(); renderChems();
  toast('Químico guardado');
});

/* ================= Historial ================= */
let logRolls = 1;
let pendingLog = null;
let logFromRun = false;

const metaFromSel = () => ({
  f: sel.f, d: sel.d, dil: sel.dil, iso: sel.iso, fmt: sel.fmt, temp: sel.temp, agit: sel.agit,
  devSec: devSeconds(), ...(currentCombo()?.src === 'est' ? { est: true } : {}), types: sel.steps.filter((s) => s.on).map((s) => s.id).filter((id) => TYPES[id]),
});

function openLog(meta, fromRun) {
  pendingLog = meta;
  logFromRun = fromRun;
  logRolls = 1;
  $('#rCount').textContent = '1';
  $('#lNote').value = '';
  $('#logSummary').textContent = `${meta.f} · ${meta.d} ${meta.dil} · EI ${meta.iso} · ${fmt(meta.devSec)} a ${Number(meta.temp).toFixed(1)} °C`;

  // Preseleccionar: lo último que usaste de cada tipo, o el más nuevo; el revelador que coincida por nombre.
  const active = chems.filter((c) => !c.archived);
  const lastUsed = new Set(logs.length ? logs[logs.length - 1].chems : []);
  const pick = new Set();
  for (const type of meta.types || []) {
    const ofType = active.filter((c) => c.type === type && !chemStatus(c).out);
    const byName = type === 'dev' && ofType.find((c) => c.name.toLowerCase().includes(String(meta.d).toLowerCase()));
    const chosen = byName || ofType.find((c) => lastUsed.has(c.id)) || ofType[ofType.length - 1];
    if (chosen) pick.add(chosen.id);
  }
  const box = $('#logChems');
  if (!active.length) {
    box.replaceChildren(el('p', { className: 'note', textContent: 'No tenés químicos cargados. Agregalos en la pestaña Químicos para llevar la cuenta.' }));
  } else {
    box.replaceChildren(...active.map((c) => {
      const s = chemStatus(c);
      const cb = el('input', { type: 'checkbox', value: c.id, checked: pick.has(c.id) });
      return el('label', { className: 'check' }, cb,
        el('span', {}, el('b', { textContent: c.name }),
          el('small', { textContent: `${TYPES[c.type]} · ${s.out ? 'agotado' : s.color ? 'por color' : `quedan ${s.left}`}` })));
    }));
  }
  $('#dlgLog').showModal();
}
const bumpRolls = (d) => { logRolls = Math.min(20, Math.max(1, logRolls + d)); $('#rCount').textContent = String(logRolls); };
$('#rMinus').addEventListener('click', () => bumpRolls(-1));
$('#rPlus').addEventListener('click', () => bumpRolls(1));
$('#btnLogSkip').addEventListener('click', () => $('#dlgLog').close());
$('#formLog').addEventListener('submit', () => {
  if (!pendingLog) return;
  const used = [...document.querySelectorAll('#logChems input:checked')].map((i) => i.value);
  const { types, ...meta } = pendingLog;
  logs.push({ id: uid(), ts: Date.now(), ...meta, rolls: logRolls, chems: used, note: $('#lNote').value.trim() });
  saveLogs();
  const spent = chems.filter((c) => used.includes(c.id) && chemStatus(c).left <= 0).map((c) => c.name);
  toast(spent.length ? `Registrado. Se agotó: ${spent.join(', ')}` : 'Revelado registrado');
  renderChems(); renderLog();
});
$('#dlgLog').addEventListener('close', () => {
  pendingLog = null;
  if (logFromRun) { logFromRun = false; run = null; saveRun(); showSetup(); }
});
$('#btnLogManual').addEventListener('click', () => {
  if (!currentCombo()) return;
  openLog(metaFromSel(), false);
});

function renderLog() {
  const rolls = logs.reduce((a, l) => a + l.rolls, 0);
  const now = new Date();
  const month = logs.filter((l) => { const d = new Date(l.ts); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
    .reduce((a, l) => a + l.rolls, 0);
  const stat = (n, t) => el('div', { className: 'stat' }, el('strong', { textContent: String(n) }), el('small', { textContent: t }));
  $('#logStats').replaceChildren(stat(logs.length, 'revelados'), stat(rolls, 'rollos'), stat(month, 'este mes'));

  const names = new Map(chems.map((c) => [c.id, c.name]));
  const list = [...logs].sort((a, b) => b.ts - a.ts);
  $('#logList').replaceChildren(...(list.length ? list.map((l) => {
    const del = el('button', { type: 'button', className: 'ghost sm', textContent: 'Borrar' });
    del.addEventListener('click', async () => {
      if (!(await confirmDlg('¿Borrar este revelado?', 'Los rollos vuelven a sumarse a la capacidad de los químicos.'))) return;
      logs = logs.filter((x) => x.id !== l.id); saveLogs(); renderLog(); renderChems();
    });
    const chemNames = (l.chems || []).map((id) => names.get(id)).filter(Boolean);
    return el('li', { className: 'log' },
      el('div', { className: 'log-h' },
        el('div', {}, el('b', { textContent: l.f }), el('small', { textContent: fmtDate(l.ts) })),
        el('span', { className: 'rolls', textContent: `×${l.rolls}` })),
      el('div', { className: 'chem-meta', textContent: `${l.d} ${l.dil} · EI ${l.iso}${l.est ? ' (est.)' : ''} · ${l.fmt === '120' ? '120' : '35 mm'} · ${fmt(l.devSec)} a ${Number(l.temp).toFixed(1)} °C` }),
      ...(chemNames.length ? [el('div', { className: 'chem-meta', textContent: `Químicos: ${chemNames.join(', ')}` })] : []),
      ...(l.note ? [el('div', { className: 'log-note', textContent: l.note })] : []),
      el('div', { className: 'actions left' }, del));
  }) : [el('li', { className: 'empty', textContent: 'Todavía no registraste revelados. Al terminar el cronómetro te pregunta si querés guardarlo.' })]));
}

/* ================= pestañas ================= */
function showTab(id) {
  for (const b of document.querySelectorAll('.tabs [data-tab]')) {
    const on = b.dataset.tab === id;
    b.setAttribute('aria-selected', String(on));
    $(`#${b.dataset.tab}`).hidden = !on;
  }
  if (id === 'pChem') renderChems();
  if (id === 'pLog') renderLog();
  window.scrollTo(0, 0);
}
$('.tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) showTab(t.dataset.tab); });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
// cerrar diálogos tocando el fondo
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

/* ================= controles de configuración ================= */
$('#film').addEventListener('change', (e) => { sel.f = e.target.value; sel.d = sel.dil = sel.iso = null; update(); });
$('#dev').addEventListener('change', (e) => { sel.d = e.target.value; sel.dil = sel.iso = null; update(); });
$('#btnCombo').addEventListener('click', () => $('#dlgPick').showModal());
$('#btnSteps').addEventListener('click', () => $('#dlgSteps').showModal());
$('#btnForce').addEventListener('click', () => { sel.force = !sel.force; update(); });
$('#fmt').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) { sel.fmt = v; update(); } });
const bumpTemp = (d) => { sel.temp = Math.min(30, Math.max(14, Math.round((sel.temp + d) * 2) / 2)); update(); };
$('#tMinus').addEventListener('click', () => bumpTemp(-0.5));
$('#tPlus').addEventListener('click', () => bumpTemp(0.5));
$('#btnResetSteps').addEventListener('click', () => { sel.steps = clone(DEFAULT_STEPS); update(); });

const safeOn = store.get('dt.safe', false);
const applySafe = (on) => {
  document.documentElement.classList.toggle('safelight', on);
  $('#btnSafe').setAttribute('aria-pressed', String(on));
  document.querySelector('meta[name="theme-color"]').content = on ? '#000000' : '#f6f5f2';
};
applySafe(safeOn);
$('#btnSafe').addEventListener('click', () => {
  const on = !document.documentElement.classList.contains('safelight');
  applySafe(on); store.set('dt.safe', on);
});

/* ================= audio / vibración / pantalla ================= */
let actx;
function audio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) actx = new AC();
  }
  if (actx?.state === 'suspended') actx.resume();
  return actx;
}
function beep(freq = 880, dur = 0.15, when = 0, vol = 0.35) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* iOS no soporta */ } };
function flash() {
  const f = $('#flash');
  f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
const SOUNDS = {
  prewarn: () => beep(660, 0.06, 0, 0.2),
  agitStart: () => { beep(988, 0.35); vibrate(350); flash(); },
  agitEnd: () => { beep(523, 0.12); beep(523, 0.12, 0.18); vibrate([80, 60, 80]); },
  drain: () => { beep(784, 0.2); beep(784, 0.2, 0.3); vibrate([150, 100, 150]); },
  stepEnd: () => { [0, 0.25, 0.5, 0.9, 1.15, 1.4].forEach((w) => beep(1175, 0.18, w, 0.45)); vibrate([400, 150, 400, 150, 400]); flash(); },
};

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* no disponible */ }
}

/* ================= motor del cronómetro ================= */
/*
  run = {
    steps: [{ name, sec, scheme, note }],
    idx, state: 'ready' | 'running' | 'paused' | 'stepdone' | 'done',
    startAt (ms epoch, cuando state=running), acc (seg acumulados antes del último start),
    label
  }
  Todo se calcula desde timestamps, así que si el teléfono bloquea la pantalla
  o la app pasa a segundo plano el tiempo sigue siendo correcto al volver.
*/
let run = store.get('dt.run', null);
let ticker = null;
let lastE = 0;

const schemeOf = (key) => AGIT[key] || STEP_AGIT[key] || STEP_AGIT.none;

/** Intervalos [inicio, fin) de agitación para un paso. */
function intervals(schemeKey, total) {
  const a = schemeOf(schemeKey);
  if (a.continuous) return [[0, total]];
  const out = [];
  if (a.initial) out.push([0, Math.min(a.initial, total)]);
  if (a.every) {
    // no agitar en los últimos 15 s: es momento de vaciar el tanque
    for (let t = a.every; t + a.dur <= total - 15; t += a.every) if (t > (a.initial || 0)) out.push([t, t + a.dur]);
  }
  if (a.mid) {
    const m = Math.round(total / 2);
    if (m > (a.initial || 0)) out.push([m, Math.min(m + a.dur, total)]);
  }
  return out;
}

/** Eventos sonoros de un paso, ordenados por tiempo. */
function events(step) {
  const ivs = intervals(step.scheme, step.sec);
  const ev = [];
  const continuous = schemeOf(step.scheme).continuous;
  ivs.forEach(([s, e], i) => {
    if (i > 0 || s > 0) {
      for (const k of [3, 2, 1]) if (s - k > 0) ev.push({ t: s - k, type: 'prewarn' });
      ev.push({ t: s, type: 'agitStart' });
    }
    if (!continuous && e < step.sec) ev.push({ t: e, type: 'agitEnd' });
  });
  if (step.sec >= 60) ev.push({ t: step.sec - 10, type: 'drain' });
  return ev.sort((a, b) => a.t - b.t);
}

const elapsed = () => {
  if (!run) return 0;
  if (run.state === 'running') return run.acc + (Date.now() - run.startAt) / 1000;
  return run.acc;
};
const saveRun = () => (run ? store.set('dt.run', run) : store.del('dt.run'));

function buildRun() {
  const combo = currentCombo();
  const steps = sel.steps.filter((s) => s.on).map((s) => ({
    name: s.name,
    sec: s.id === 'dev' ? devSeconds(combo) : s.sec,
    scheme: s.agit === 'dev' ? sel.agit : s.agit,
    note: s.id === 'dev'
      ? `${AGIT[sel.agit].label}: ${AGIT[sel.agit].desc}.`
      : s.note,
  }));
  return {
    steps, idx: 0, state: 'ready', startAt: 0, acc: 0,
    label: `${sel.f} · ${sel.d} ${sel.dil} · EI ${sel.iso}${combo?.src === 'est' ? ' (est.)' : ''} · ${sel.temp.toFixed(1)} °C`,
    meta: metaFromSel(),
  };
}

function showRun() {
  $('#setup').hidden = true;
  $('#run').hidden = false;
  window.scrollTo(0, 0);
  lastE = elapsed();
  drawMarks();
  startTicker();
  renderRun();
}
function showSetup() {
  stopTicker();
  keepAwake(false);
  $('#run').hidden = true;
  $('#setup').hidden = false;
  renderSetup();
}

function startTicker() {
  stopTicker();
  ticker = setInterval(tick, 200);
}
function stopTicker() { clearInterval(ticker); ticker = null; }

function tick() {
  if (!run) return;
  const step = run.steps[run.idx];
  if (run.state === 'running') {
    const e = elapsed();
    // sonar sólo eventos recientes (si volvimos de segundo plano, no disparar todos juntos)
    for (const ev of events(step)) {
      if (ev.t > lastE && ev.t <= e && e - ev.t < 1.5) SOUNDS[ev.type]();
    }
    lastE = e;
    if (e >= step.sec) {
      run.acc = step.sec;
      run.state = run.idx >= run.steps.length - 1 ? 'done' : 'stepdone';
      saveRun();
      SOUNDS.stepEnd();
      if (run.state === 'done') keepAwake(false);
    }
  }
  renderRun();
}

function drawMarks() {
  const g = $('#agitMarks');
  const step = run.steps[run.idx];
  const r = 100, C = 2 * Math.PI * r;
  const ivs = intervals(step.scheme, step.sec);
  g.replaceChildren(...ivs.map(([s, e]) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', 110); c.setAttribute('cy', 110); c.setAttribute('r', r);
    c.setAttribute('class', 'amark');
    const len = Math.max(((e - s) / step.sec) * C, 1.5);
    c.setAttribute('stroke-dasharray', `${len} ${C}`);
    c.setAttribute('stroke-dashoffset', String(-(s / step.sec) * C));
    c.dataset.s = s; c.dataset.e = e;
    return c;
  }));
  $('#prog').setAttribute('stroke-dasharray', String(2 * Math.PI * 88));
  // el anillo de agitación se renderiza en el primer renderRun
}

function renderRun() {
  if (!run) return;
  const step = run.steps[run.idx];
  const e = Math.min(elapsed(), step.sec);
  const remain = step.sec - e;
  const C = 2 * Math.PI * 88;

  $('#runStep').textContent = step.name;
  $('#runSub').textContent = run.label;
  $('#runIdx').textContent = `${run.idx + 1}/${run.steps.length}`;
  $('#runTime').textContent = fmt(Math.ceil(remain - 0.001));
  $('#runTotal').textContent = `de ${fmt(step.sec)}`;
  $('#prog').setAttribute('stroke-dashoffset', String(C * (1 - e / step.sec)));
  $('#runNote').textContent = step.note || '';

  for (const m of $('#agitMarks').children) {
    const s = +m.dataset.s, en = +m.dataset.e;
    m.classList.toggle('done', e >= en);
    m.classList.toggle('now', e >= s && e < en && run.state !== 'ready');
  }

  // Banner de agitación
  const banner = $('#banner');
  const ivs = intervals(step.scheme, step.sec);
  const cur = ivs.find(([s, en]) => e >= s && e < en);
  const next = ivs.find(([s]) => s > e);
  const scheme = schemeOf(step.scheme);
  let cls = '', T = '', S = '';
  if (run.state === 'ready') {
    T = 'Listo';
    S = run.idx === 0 ? 'Volcá el químico y tocá Iniciar' : `Volcá ${step.name.toLowerCase()} y tocá Iniciar`;
  } else if (run.state === 'stepdone') {
    cls = 'done'; T = '¡Vaciá el tanque!';
    S = `Siguiente: ${run.steps[run.idx + 1].name} (${fmt(run.steps[run.idx + 1].sec)})`;
  } else if (run.state === 'done') {
    cls = 'done'; T = 'Revelado terminado'; S = 'Colgá la película a secar';
  } else if (cur && scheme.continuous) {
    cls = 'agitate'; T = 'Agitá'; S = 'Agitación continua';
  } else if (cur) {
    cls = 'agitate'; T = 'Agitá'; S = `${Math.ceil(cur[1] - e)} s`;
  } else if (step.sec >= 60 && remain <= 10) {
    cls = 'drain'; T = 'Prepará el vaciado'; S = `${Math.ceil(remain)} s`;
  } else if (next) {
    T = 'Reposo'; S = `Próxima agitación en ${fmt(Math.ceil(next[0] - e))}`;
  } else {
    T = 'Reposo'; S = scheme.label === 'Sin agitación' ? 'Sin agitación en este paso' : 'Sin más agitaciones';
  }
  if (run.state === 'paused') { cls = ''; T = 'En pausa'; }
  banner.className = `banner ${cls}`;
  $('#run').dataset.state = run.state;
  $('.dial').classList.toggle('agit', cls === 'agitate' && run.state === 'running');
  $('#bannerT').textContent = T;
  $('#bannerS').textContent = S;

  // Botón principal
  const main = $('#btnMain');
  main.dataset.state = run.state;
  const mainTxt = {
    ready: 'Iniciar', running: 'Pausar', paused: 'Seguir',
    stepdone: `▶ ${run.steps[run.idx + 1]?.name ?? ''}`,
    done: 'Terminar',
  }[run.state];
  $('#btnMainTxt').textContent = mainTxt;
  main.setAttribute('aria-label', mainTxt);
  $('#btnPrev').disabled = run.idx === 0 && run.state === 'ready';
  $('#btnNext').disabled = run.idx >= run.steps.length - 1 && run.state !== 'running' && run.state !== 'paused';

  // Mini lista de pasos
  const mini = $('#runSteps');
  if (mini.children.length !== run.steps.length) {
    mini.replaceChildren(...run.steps.map((s) => el('li', {}, el('b', { textContent: s.name }), fmt(s.sec), el('i'))));
  }
  const curBar = mini.children[run.idx]?.querySelector('i');
  [...mini.children].forEach((li, i) => {
    li.className = i === run.idx ? 'cur' : i < run.idx ? 'past' : '';
    const bar = li.querySelector('i');
    if (bar) bar.style.width = li === curBar?.parentElement ? `${(e / step.sec) * 100}%` : '';
  });
}

function goStep(i) {
  run.idx = i;
  run.state = 'ready';
  run.acc = 0;
  run.startAt = 0;
  lastE = 0;
  saveRun();
  drawMarks();
  renderRun();
  $('#runSteps').children[i]?.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
}

function startStep() {
  run.state = 'running';
  run.startAt = Date.now();
  lastE = run.acc;
  saveRun();
  keepAwake(true);
  // primer agitación inicial: aviso sonoro al arrancar
  const step = run.steps[run.idx];
  const ivs = intervals(step.scheme, step.sec);
  if (ivs[0] && ivs[0][0] === 0 && run.acc === 0) SOUNDS.agitStart();
}

$('#btnMain').addEventListener('click', () => {
  audio(); // iOS: el audio se desbloquea con un toque
  if (!run) return;
  switch (run.state) {
    case 'ready': startStep(); break;
    case 'running':
      run.acc = elapsed(); run.state = 'paused'; saveRun(); break;
    case 'paused': startStep(); break;
    case 'stepdone': goStep(run.idx + 1); startStep(); break;
    case 'done': finishRun(); return;
  }
  renderRun();
});
$('#btnNext').addEventListener('click', async () => {
  if (!run) return;
  if (run.state === 'running' || run.state === 'paused') {
    if (!(await confirmDlg('¿Terminar este paso?', 'Se corta el tiempo del paso actual.'))) return;
    if (run.idx >= run.steps.length - 1) { run.state = 'done'; run.acc = run.steps[run.idx].sec; saveRun(); keepAwake(false); renderRun(); return; }
  }
  if (run.idx < run.steps.length - 1) goStep(run.idx + 1);
});
$('#btnPrev').addEventListener('click', async () => {
  if (!run) return;
  if (run.state === 'running' || run.state === 'paused') {
    if (!(await confirmDlg('¿Reiniciar este paso?', 'El tiempo vuelve a cero.'))) return;
    goStep(run.idx);
    return;
  }
  goStep(Math.max(0, run.idx - (run.state === 'ready' ? 1 : 0)));
});
/** Al terminar: ofrecer registrar el revelado (el diálogo sale del cronómetro al cerrarse). */
function finishRun() {
  if (run?.meta) openLog(run.meta, true);
  else { run = null; saveRun(); showSetup(); }
}
$('#btnExit').addEventListener('click', async () => {
  if (run?.state === 'done') { finishRun(); return; }
  if (run && !(run.state === 'ready' && run.idx === 0)) {
    if (!(await confirmDlg('¿Cancelar el revelado?', 'Se pierde el progreso del cronómetro.'))) return;
  }
  run = null; saveRun(); showSetup();
});
$('#btnStart').addEventListener('click', () => {
  audio();
  if (!currentCombo()) return;
  run = buildRun();
  saveRun();
  showRun();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && run) {
    if (run.state === 'running') keepAwake(true);
    lastE = Math.max(lastE, elapsed() - 1); // evitar ráfaga de sonidos al volver
    tick();
  }
});

/* ================= arranque ================= */
renderSetup();
renderChems(); // para el aviso en la pestaña
// pedir que el navegador no borre los datos guardados
navigator.storage?.persist?.().catch(() => {});
if (run && run.steps?.length) {
  showRun();
  if (run.state === 'running') keepAwake(true);
} else run = null;

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
