#!/usr/bin/env node
/* Genera widget-datos.json (datos para el widget de Android) a partir de los MISMOS datos que la web:
 *   ruta.json + guia.json + el planificador makeSched que va dentro de index.html (mismas horas que ve la web, ruta A).
 * Lo que la web no tiene (vuelos, días 21, 22 y 8, fiestas) está en herramientas/widget-extra.json.
 * Uso (desde la raíz del repositorio):  node herramientas/widget-datos.js
 * También lo ejecuta solo la acción .github/workflows/widget-datos.yml en cada cambio de la web. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* --- planificador de la web --- */
const html = rd('index.html');
const i0 = html.indexOf('function makeSched'), i1 = html.indexOf('</script>', i0);
if (i0 < 0 || i1 < 0) throw new Error('No encuentro makeSched en index.html');
const makeSched = new Function(html.slice(i0, i1) + '\nreturn makeSched;')();
const toMin = t => { if (t == null) return null; const [h, m] = String(t).split(':'); return +h * 60 + +m; };
const fmt = m => { if (m == null) return '—'; m = Math.round(m); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const dist = (a, b, c, d) => { const R = 6371000, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const S = makeSched({ toMin, fmt, dist });

const RUTA = JSON.parse(rd('ruta.json')), GUIA = JSON.parse(rd('guia.json'));
const X = JSON.parse(rd('herramientas/widget-extra.json'));

/* --- utilidades --- */
const hh = m => { m = Math.round(m); m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const cut = (s, n) => { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
const gq = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const gll = (la, lo) => 'https://www.google.com/maps/search/?api=1&query=' + la + ',' + lo;
const MAPSCITY = { Kioto: 'Kyoto', Nara: 'Nara', Osaka: 'Osaka', Hiroshima: 'Hiroshima', Tokio: 'Tokyo', Kamakura: 'Kamakura', Kawaguchiko: 'Fujikawaguchiko' };
function nearestCity(la, lo) { let b = null, bd = 1e12; for (const c of X.ciudades) { const d = dist(la, lo, c.lat, c.lon); if (d < bd) { bd = d; b = c; } } return { c: b, d: bd }; }
const cityName = s => MAPSCITY[nearestCity(s.la, s.lo).c.n];
const mapsStop = s => s.q ? gq(/[A-Za-z]/.test(s.q) && !/Kyoto|Tokyo|Osaka|Nara|Hiroshima|Kamakura|Miyajima|Kawaguchiko|Shigisan|Fujiyoshida/i.test(s.q) ? s.q + ' ' + cityName(s) : s.q) : gll(s.la, s.lo);
const stripPar = n => n.replace(/\s*\((opcional|vuelta|recoger maletas|cena especial \d)\)/gi, '').trim();
function titleOf(s) {
  let t = stripPar(s.n);
  if (t.length > 30) t = t.replace(/\s*\(.*?\)/g, '').trim();
  if (t.length > 30) t = s.c || t;
  if (s.opt && (t + ' (opcional)').length <= 30) t += ' (opcional)';
  return cut(t, 30);
}
/* cómo llegar: líneas de transporte y última parada; vacío si todo es a pie */
function lineName(sg) {
  let l = (sg.line || '').replace(/\s*\(.*?\)/g, '').trim();
  if (sg.m === 'taxi') return 'Taxi';
  if (/N'EX/.test(sg.line || '')) return "Narita Express";
  const nz = (sg.line || '').match(/Nozomi|Sakura|Skyliner|Fuji Excursion/); if (nz) return nz[0];
  if (/shinkansen/i.test(sg.m) || /Shinkansen/.test(l)) return 'Shinkansen';
  l = l.replace(/^Bus urbano/i, 'Bus').replace(/^Tranvía Hiroden.*/, 'Tranvía Hiroden').replace(/^Ferry JR.*/, 'Ferry JR')
       .replace(/^JR línea /, 'JR ').replace(/^Metro (\w+).*/, 'Metro $1').replace(/^Línea /, '');
  return l || ({ tren: 'Tren', metro: 'Metro', bus: 'Bus', ferry: 'Ferry', tranvia: 'Tranvía' }[sg.m] || sg.m);
}
function howTo(leg) {
  if (!leg) return '';
  const tr = leg.segs.filter(sg => sg.m !== 'pie');
  if (!tr.length) return '';
  const names = []; for (const sg of tr) { let n = lineName(sg); const pv = names.length ? lineName(tr[tr.indexOf(sg) - 1] || {}) : ''; if (names[names.length - 1] === n) continue; const w = n.split(' ')[0]; if (pv && pv.split(' ')[0] === w && n.includes(' ') && ['Metro','JR','Bus','Toei'].includes(w)) n = n.slice(w.length + 1); names.push(n); }
  const last = tr[tr.length - 1], to = (last.to || '').replace(/\s*\(.*?\)/g, '').trim();
  const fx = tr.find(sg => sg.dep && /N'EX|Nozomi|Shinkansen|Skyliner|Fuji Excursion|Fujikyu/.test(sg.line || ''));
  const dep = fx ? ' ' + fx.dep : '';
  const tries = [names.join(' + ') + dep + (to ? ' hasta ' + to : ''), names.join(' + ') + (to ? ' hasta ' + to : ''), names.join(' + '), names[0] + (to ? ' hasta ' + to : '')];
  for (const t of tries) if (t.length <= 40) return t;
  return cut(tries[2], 40);
}
function parseH(h) { const r = (h || '').match(/(\d{1,2}):(\d{2})/g) || []; return r.map(toMin); }
function mealTitle(kind, m, d, after) {
  const lbl = kind === 'cena' ? 'Cena' : 'Comida';
  const special = X.fiestas[d.date] && kind === 'cena' && /Nochebuena|Cumplea|Nochevieja/.test(X.fiestas[d.date]) ? ' de ' + X.fiestas[d.date] : '';
  const el = (m.txt || '').match(/Elegid[oa][^:]*:\s*([^.(;]+?)(?:\s*\(|\.|;|$)/);
  if (el && (lbl + ': ' + el[1].trim()).length <= 30) return { t: lbl + ': ' + el[1].trim(), q: el[1].trim() };
  if (special) return { t: cut(lbl + special, 30), q: null };
  const zone = after && !isHome(after) ? (after.c && !/…$/.test(after.c) && /^[A-ZÁÉÍÓÚ]/.test(after.c) ? after.c : null) : null;
  return { t: zone && (lbl + ' · ' + zone).length <= 30 ? lbl + ' · ' + zone : lbl, q: null };
}

/* --- días de la web --- */
const webDays = {};
for (const d of RUTA.dias) webDays[d.date] = d;

const FIXTR = /N'EX|Nozomi|Shinkansen|Skyliner|Fuji Excursion|Fujikyu/;
const isHome = s => s.t === 'alojamiento';
const isNode = s => s.t === 'estacion' || s.t === 'aeropuerto';
const shortHotel = s => s.n.replace(/\s*\(.*?\)/g, '').replace(/\bHotel\s+/, '').replace(/^Templo\s+/, '').trim();
function stopTitle(s) { return (X.titulos && X.titulos[s.id]) || titleOf(s); }
/* traslado (tren, shinkansen, ferry, taxi…) que sale de una estación o con tren reservado */
function transfer(leg) {
  const tr = leg ? leg.segs.filter(sg => sg.m !== 'pie') : [];
  if (!tr.length) return null;
  const f = tr.find(sg => FIXTR.test(sg.line || '')) || tr[0];
  const named = (f.line || '').match(/N'EX|Nozomi|Sakura|Skyliner|Fuji Excursion/);
  const noun = named ? (named[0] === "N'EX" ? 'Narita Express' : named[0]) : /shinkansen/i.test(f.m + (f.line || '')) ? 'Shinkansen' : ({ tren: 'Tren', metro: 'Metro', bus: 'Bus', ferry: 'Ferry', tranvia: 'Tranvía', taxi: 'Taxi' }[f.m] || 'Tren');
  const to = ((named ? f.to : tr[tr.length - 1].to) || '').replace(/\s*\(.*?\)/g, '').replace(/^Aeropuerto de /, '').trim();
  return { titulo: cut(noun + (to ? ' a ' + to : ''), 30), dep: f.dep && !f._rev ? toMin(f.dep) : null };
}
function buildWebDay(d) {
  const r = S.compute(d, 'A', { skip: {}, delay: {} }, GUIA);
  const acts = [], items = r.items;
  const lastIt = items[items.length - 1];
  const hotelIt = lastIt && isHome(lastIt.s) && items.length > 1 ? lastIt : null;
  items.forEach((it, k) => {
    const s = it.s, leg = r.legs[k - 1], out = r.legs[k], nx = items[k + 1];
    const a = it.a != null ? it.a : it.st, dp = it.dp != null ? it.dp : null;
    const outTr = out && !out.meal ? transfer(out) : null;
    const fixedOut = out && out.segs.some(sg => sg.m !== 'pie' && FIXTR.test(sg.line || '') && sg.dep);
    if (k === 0) {
      if (isHome(s) && nx && nx.s.p !== s.p && dp != null) {
        let t = isHome(nx.s) ? 'Salida del hotel' : 'Salida → ' + stopTitle(nx.s).replace(' (opcional)', '');
        if (t.length > 30) t = 'Salida → ' + (nx.s.c && !/…$/.test(nx.s.c) ? nx.s.c : cut(stopTitle(nx.s), 21));
        acts.push({ m: dp, hora: hh(dp), titulo: cut(t, 30), como_llegar: howTo(out), maps: mapsStop(nx.s) });
      }
    } else if (isHome(s)) {
      let t = /recoger maletas/i.test(s.n) ? 'Recoger maletas en el hotel' : 'Llegada: ' + shortHotel(s);
      if (t.length > 30) t = 'Llegada al hotel';
      if (a != null) acts.push({ m: a, hora: hh(a), fin: hh(k === items.length - 1 ? a : (dp || a)), titulo: t, como_llegar: howTo(leg), maps: mapsStop(s) });
    } else if (a != null) {
      const dwell = dp != null ? dp - a : 0;
      if (!isNode(s) || dwell >= 20 || !outTr) {
        const o = { m: a, hora: hh(a), titulo: stopTitle(s), como_llegar: howTo(leg), maps: mapsStop(s) };
        if (dp != null && dp > a) o.fin = hh(dp);
        acts.push(o);
      }
    }
    // traslado importante como actividad propia
    if (outTr && nx && (isNode(s) || fixedOut)) {
      const t = outTr.dep != null && (dp == null || Math.abs(outTr.dep - dp) < 90) ? outTr.dep : dp;
      if (t != null) acts.push({ m: t + 0.1, hora: hh(t), titulo: outTr.titulo, como_llegar: howTo(out), maps: mapsStop(s) });
    }
  });
  // comidas y cenas (hora del plan; si no la tiene, la que calcula la web)
  for (const kind of ['comida', 'cena']) {
    const m = (d.meals && (d.meals.A || {}))[kind]; if (!m) continue;
    const ph = parseH(m.h); const rm = r.meals.find(x => x.kind === kind);
    const t0 = ph[0] != null ? ph[0] : rm && rm.t0 != null ? rm.t0 : /noche/i.test(m.h || '') ? 20 * 60 : null;
    if (t0 == null) continue;
    if (items.some(it => it.s.t === 'restaurante' && it.a != null && Math.abs(it.a - t0) <= 60)) continue;
    const t1 = ph[1] != null && ph[1] > t0 ? ph[1] : t0 + (m.dur || 60);
    const after = d.stops.find(s => s.id === m.after);
    const mt = mealTitle(kind, m, d, after);
    acts.push({ m: t0, hora: hh(t0), fin: hh(t1), titulo: mt.t, como_llegar: '', maps: mt.q ? gq((mt.q + ' ' + (after ? cityName(after) : '')).trim()) : after ? mapsStop(after) : '' });
  }
  acts.sort((a, b) => a.m - b.m);
  // ciudad: la del hotel; si el día se pasa lejos (excursión), la de las visitas
  const base = hotelIt ? hotelIt.s : items[0] && items[0].s;
  const visits = items.map(it => it.s).filter(s => !isHome(s) && !isNode(s));
  const cnt = {}; visits.forEach(s => { const n = nearestCity(s.la, s.lo).c.n; cnt[n] = (cnt[n] || 0) + 1; });
  const dayCity = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  let city = nearestCity(base.la, base.lo).c;
  if (dayCity && dayCity !== city.n) { const dc = X.ciudades.find(c => c.n === dayCity); if (dist(base.la, base.lo, dc.lat, dc.lon) > 40000) city = dc; }
  return { acts, hotel: hotelIt ? hotelIt.s : null, city };
}

/* --- montaje --- */
const days = [];
const dates = []; for (let t = Date.parse(X.inicio + 'T00:00:00Z'); t <= Date.parse(X.fin + 'T00:00:00Z'); t += 86400000) dates.push(new Date(t).toISOString().slice(0, 10));
const avisos = [];
for (const date of dates) {
  let out;
  if (X.dias[date]) {
    const e = X.dias[date];
    out = { fecha: date, ciudad: e.ciudad, lat: e.lat, lon: e.lon, zona: e.zona, nota: e.nota || '', hotel: e.hotel, actividades: e.actividades.map(a => Object.assign({}, a)) };
  } else if (webDays[date]) {
    const d = webDays[date], b = buildWebDay(d);
    let acts = b.acts;
    if (X.antes[date]) acts = X.antes[date].map(a => Object.assign({ m: toMin(a.hora) }, a)).concat(acts.filter(a => a.m >= toMin(X.antes[date].slice(-1)[0].hora)));
    if (X.despues[date]) acts = acts.concat(X.despues[date].map(a => Object.assign({ m: toMin(a.hora) }, a)));
    acts.sort((a, b) => a.m - b.m);
    const hs = X.sin_hotel.includes(date) ? null : b.hotel, city = b.city;
    const nota = [X.fiestas[date], d.title].filter(Boolean).join(' · ');
    out = {
      fecha: date, ciudad: city.n, lat: +city.lat.toFixed(4), lon: +city.lon.toFixed(4), zona: 'Asia/Tokyo', nota,
      hotel: hs ? { nombre: hs.n.replace(/\s*\(recoger maletas\)/, '').replace(/^Airbnb \(Higashikujo\)$/, 'Airbnb Kioto').replace(/^Airbnb Kioto \(Higashikujo\)$/, 'Airbnb Kioto'), maps: hs.q ? gq(hs.q) : gll(hs.la, hs.lo) } : null,
      actividades: acts
    };
    if (acts.some(a => a.zona)) acts.forEach(a => { if (!a.zona) a.zona = 'Asia/Tokyo'; });
  } else { avisos.push('Sin datos para ' + date); out = { fecha: date, ciudad: '', lat: 0, lon: 0, zona: 'Asia/Tokyo', nota: 'Por detallar', hotel: null, actividades: [] }; }
  // limpieza y reglas
  out.actividades = out.actividades.map(a => {
    const o = { hora: a.hora };
    if (a.fin) o.fin = a.fin;
    if (a.zona) o.zona = a.zona;
    o.titulo = cut(a.titulo, 30); o.como_llegar = cut(a.como_llegar || '', 40); o.maps = a.maps || '';
    return o;
  });
  // quitar duplicados seguidos (mismo título y hora)
  out.actividades = out.actividades.filter((a, k, A) => !(k && A[k - 1].titulo === a.titulo && A[k - 1].hora === a.hora));
  const L = out.actividades[out.actividades.length - 1];
  if (L && !L.fin) L.fin = L.hora;
  if (!out.nota) delete out.nota;
  days.push(out);
}

/* --- comprobaciones --- */
const PRIV = /\b(Silvia|Kevin|Mar[ií]a Jos[eé]|Justino|Agust[ií]n)\b|@|\+\d{2}\s?\d|\b\d{9,}\b|9JT3GK|HMZP8Q3DRT/;
for (const d of days) {
  if (!d.actividades.length) avisos.push(d.fecha + ': sin actividades');
  d.actividades.forEach(a => {
    if (a.titulo.length > 30) avisos.push(d.fecha + ' título largo: ' + a.titulo);
    if (a.como_llegar.length > 40) avisos.push(d.fecha + ' como_llegar largo: ' + a.como_llegar);
    if (!/^\d{2}:\d{2}$/.test(a.hora)) avisos.push(d.fecha + ' hora mal: ' + a.hora);
  });
}
const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00';
const json = { actualizado: now, zona: 'Asia/Tokyo', dias: days };
let txt = JSON.stringify(json, null, 1);
if (PRIV.test(txt)) avisos.push('⚠️ Posible dato privado: ' + txt.match(PRIV)[0]);
if (Buffer.byteLength(txt) > 100 * 1024) txt = JSON.stringify(json);
fs.writeFileSync(path.join(ROOT, 'widget-datos.json'), txt + '\n');
console.log('widget-datos.json:', days.length, 'días,', Buffer.byteLength(txt), 'bytes');
avisos.forEach(a => console.log('AVISO', a));
if (avisos.some(a => /privado|Sin datos/.test(a))) process.exit(1);
