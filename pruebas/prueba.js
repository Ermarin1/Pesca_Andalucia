// node pruebas/prueba.js   (con --red compara también con los servicios reales)
const assert = require('assert');
const M = require('../modelo.js'), D = require('../datos.js'), A = require('../mareas.js'), B = require('../dibujos.js');
const H = M.HORA, u = s => Date.parse(s + 'Z');
let n = 0; const ok = (nombre, f) => { f(); n++; console.log('ok  ' + nombre); };
const LAT = 37.13, LON = -6.83;

ok('luna llena del 24-12-2026 y nueva del 7-1-2027', () => {
  assert(M.fase(u('2026-12-24T01:30')).luz > 0.995);
  assert(M.fase(u('2027-01-07T20:30')).luz < 0.005);
});
ok('dos periodos mayores al día, separados unas 12,4 h', () => {
  const p = M.efemerides(u('2026-12-30T00:00'), u('2026-12-31T00:00'), LAT, LON).periodos.filter(x => x.tipo === 'mayor');
  assert.equal(p.length, 2); assert(Math.abs((p[1].t - p[0].t) / H - 12.4) < 0.4);
});
const ext = [{ t: 0, h: 3 }, { t: 6 * H, h: 1 }, { t: 12 * H, h: 3.2 }];
ok('la marea pasa por los extremos y por la mitad', () => {
  assert.equal(M.marea(0, ext).h, 3); assert(Math.abs(M.marea(3 * H, ext).h - 2) < 1e-9);
  assert.equal(M.marea(3 * H, ext).sube, false); assert.equal(M.marea(9 * H, ext).sube, true);
  assert.equal(M.marea(13 * H, ext), null);
});
const c = (x = {}) => ({ viento: 10, racha: 18, dir: 0, codigo: 1, nubes: 20, dPresion: 0, ola: 0.8, periodo: 8, agua: 16, marea: M.marea(10 * H, ext), sol: 2, solunar: 0, mes: 0, ...x });
const e = id => D.ESPECIES.find(x => x.id === id), s = id => D.SITIOS.find(x => x.id === id);
ok('todas las notas están entre 0 y 100, también con datos ausentes', () => {
  for (const es of D.ESPECIES) for (const si of D.SITIOS) for (const x of [{}, { ola: null, agua: null, marea: null }, { sol: -50, mes: 7 }, { ola: 9 }]) {
    const r = M.nota(es, c(x), si).n; assert(Number.isFinite(r) && r >= 0 && r <= 100, es.id + si.id + r);
  }
});
ok('sin marea o sin olas la nota se marca incompleta', () => {
  assert.equal(M.nota(e('lubina'), c({ marea: null }), s('mazagon')).completo, false);
  assert.equal(M.nota(e('lubina'), c(), s('mazagon')).completo, true);
});
ok('un dato ausente nunca mejora una hora buena, y sin olas no se recomienda la costa abierta', () => {
  for (const es of D.ESPECIES) for (const si of D.SITIOS) {
    const x = { ola: (es.olas[1] + es.olas[2]) / 2, marea: M.marea(9.5 * H, ext) }, f = y => M.nota(es, c({ ...x, ...y }), si).n;
    if (M.riesgo(c(x), si).nivel < 2) { assert(f({ ola: null }) <= f({}), es.id + ' ' + si.id); assert(f({ marea: null }) <= f({}), es.id + ' ' + si.id); }
    if (si.tipo !== 'ria') assert(f({ ola: null }) <= 45);
  }
});
ok('lubina: mejor con espuma que con mar plato, y al alba que a mediodía', () => {
  const f = x => M.nota(e('lubina'), c(x), s('mazagon')).n;
  assert(f({ ola: 1 }) > f({ ola: 0.1 })); assert(f({ sol: 0 }) > f({ sol: 50 }));
});
ok('choco: al revés, mejor con mar tranquila', () => {
  assert(M.nota(e('choco'), c({ ola: 0.2 }), s('ria')).n > M.nota(e('choco'), c({ ola: 1 }), s('ria')).n);
});
ok('peligro: hunde la nota y avisa antes en el espigón', () => {
  assert(M.nota(e('lubina'), c({ codigo: 95 }), s('mazagon')).n <= 5);
  assert.equal(M.riesgo(c({ ola: 1.7 }), s('espigon')).nivel, 2);
  assert.equal(M.riesgo(c({ ola: 1.7 }), s('mazagon')).nivel, 1);
  assert.equal(M.riesgo(c(), s('mazagon')).nivel, 0);
});
ok('viento de cara, de espalda y de lado', () => {
  assert.equal(M.vientoEn(180, 180), 'de cara'); assert.equal(M.vientoEn(0, 180), 'de espalda');
  assert.equal(M.vientoEn(270, 180), 'de costado, desde la derecha'); assert.equal(M.vientoEn(90, 180), 'de costado, desde la izquierda');
});
ok('diario: no toca nada con pocas salidas y luego corrige con tope', () => {
  const m = (k, luz, si) => Array.from({ length: k }, () => ({ especie: 'lubina', sitio: 'mazagon', n: si, cond: { luz, marea: 'sube' } }));
  assert.equal(M.aprende(m(7, 'noche', 1), 'lubina').activo, false);
  const a = M.aprende([...m(10, 'noche', 1), ...m(10, 'dia', 0)], 'lubina'), f = luz => a.factor({ luz, marea: 'sube', sitio: 'mazagon' });
  assert(f('noche') > 1 && f('dia') < 1 && f('noche') <= 1.2 && f('dia') >= 0.8);
});

const veda = (z, dia, ocaso = 21) => JSON.stringify(M.vedas(D.HORARIOS[z], dia, ocaso));
ok('Pascua: 2026, 2027 y 2038', () => {
  assert.equal(M.pascua(2026), Date.UTC(2026, 3, 5)); assert.equal(M.pascua(2027), Date.UTC(2027, 2, 28)); assert.equal(M.pascua(2038), Date.UTC(2038, 3, 25));
});
ok('horarios: Punta Umbría todo el año, Los Enebrales libre en invierno', () => {
  assert.equal(veda('umbria', '2026-12-30'), '[[9.5,19]]'); assert.equal(veda('umbria', '2027-03-31'), '[[9.5,19]]'); assert.equal(veda('umbria', '2027-04-01'), '[[7,22]]');
  assert.equal(veda('umbriaLibre', '2026-12-30'), '[]'); assert.equal(veda('umbriaLibre', '2027-10-31'), '[[7,22]]');
});
ok('horarios: fechas que se mueven con la Semana Santa (Cádiz, Mijas y Chipiona)', () => {
  assert.equal(veda('cadiz', '2027-03-20'), '[]'); assert.equal(veda('cadiz', '2027-03-21'), '[[8,22]]'); assert.equal(veda('cadiz', '2027-04-15'), '[[8,22]]'); assert.equal(veda('mijas', '2026-03-29'), '[[9,21]]'); assert.equal(veda('mijas', '2026-03-28'), '[]');
  assert.equal(veda('chipiona', '2027-03-18'), '[]'); assert.equal(veda('chipiona', '2027-03-19'), '[[10,20]]'); assert.equal(veda('chipiona', '2027-03-28'), '[[10,20]]'); assert.equal(veda('chipiona', '2027-07-01'), '[[9,22]]');
  assert.equal(veda('chiclana', '2027-02-28'), '[]'); assert.equal(veda('chiclana', '2027-11-30'), '[[8,22]]'); assert.equal(veda('carboneras', '2027-07-15'), '[[0,24]]');
});
ok('horarios: Almonte en verano, Semana Santa y fines de semana de abril a octubre', () => {
  assert.equal(veda('almonte', '2027-07-14'), '[[9,22]]'); assert.equal(veda('almonte', '2027-03-24'), '[[9,22]]'); assert.equal(veda('almonte', '2027-03-20'), '[]');
  assert.equal(veda('almonte', '2027-10-09'), '[[9,22]]'); assert.equal(veda('almonte', '2027-10-11'), '[]'); assert.equal(veda('almonte', '2027-11-06'), '[]');
});
ok('horarios: Isla Cristina acaba una hora antes de la puesta de sol y todas las zonas tienen norma o nota', () => {
  assert.equal(veda('cristina', '2027-07-14', 21.75), '[[10,20.75]]'); assert.equal(veda('cristina', '2026-12-30'), '[]'); assert.deepEqual(M.vedas(undefined, '2027-07-14', 21), []);
  for (const z of D.SITIOS) assert(z.horario ? D.HORARIOS[z.horario] : z.notaHorario, z.id + ' sin horario ni nota');
});
ok('el mejor tramo no salta por encima de horas prohibidas', () => {
  const h = [0, 1, 5, 6, 7].map((t, i) => ({ t: t * H, r: { n: [90, 90, 10, 10, 10][i] } }));
  assert.equal(M.mejorTramo(h, 3).desde, 5 * H); assert.equal(M.mejorTramo(h, 2).desde, 0); assert.equal(M.mejorTramo(h.slice(0, 2), 3), null);
});
ok('el espigón de Isla Cristina avisa con coeficiente alto', () => {
  assert.equal(M.riesgo(c({ coef: 95 }), s('cristinaesp')).nivel, 2); assert.equal(M.riesgo(c({ coef: 60 }), s('cristinaesp')).nivel, 0); assert.equal(M.riesgo(c({ coef: null }), s('cristinaesp')).nivel, 0); assert.equal(M.riesgo(c({ coef: 95 }), s('moral')).nivel, 0);
});
const V = require('../videos.js');
ok('los vídeos apuntan a zonas y especies que existen, sin repetir', () => {
  assert.equal(new Set(V.map(v => v.id)).size, V.length);
  for (const v of V) { assert(/^[\w-]{11}$/.test(v.id) && /^20\d\d-\d\d$/.test(v.f) && v.t && v.m >= 0, v.id); v.s.forEach(x => assert(s(x), v.id + x)); v.e.forEach(x => assert(e(x), v.id + x)); }
});

ok('contraste: rango entre modelos, sin contar los que no cubren la hora', () => {
  const h = { time: [0, 3600, 7200], a: [5, 7, 9], b: [10, 12, 14], c: [20, 22, 24], d: [1, null, 1] };
  assert.deepEqual(M.contraste(h, [0, H]), { n: 3, min: 6, max: 21 }); assert.equal(M.contraste(h, [9 * H]), null); assert.equal(M.contraste({ ...h, c: [null, null, null] }, [0, H]), null);
});
ok('fotos: solo las que cubren la zona entera, una por día y la nueva primero', () => {
  const z = s('punta'), caja = (a, b, c, d) => ({ type: 'Polygon', coordinates: [[[a, b], [c, b], [c, d], [a, d], [a, b]]] }), f = (id, dt, g) => ({ id, properties: { datetime: dt }, geometry: g });
  const l = M.leeFotos({ features: [f('vieja', '2026-12-13T11:14:01Z', caja(-7.9, 36.9, -6.6, 37.9)), f('nueva', '2026-12-23T11:14:01Z', caja(-7.9, 36.9, -6.6, 37.9)), f('repe', '2026-12-23T11:24:01Z', { type: 'MultiPolygon', coordinates: [caja(-7.9, 36.9, -6.6, 37.9).coordinates] }), f('corta', '2026-12-26T11:14:01Z', caja(-7.9, 36.9, z.lon, 37.9))] });
  assert.deepEqual(M.fotosDe(l, z).map(x => x.id), ['repe', 'vieja']);
});

ok('zonas: bien formadas, sin repetir, en su costa y con marea', () => {
  const caja = { huelva: [-7.45, -6.3], cadiz: [-6.5, -5.2], malaga: [-5.3, -3.75], granada: [-3.8, -3.1], almeria: [-3.15, -1.6] };
  assert.equal(new Set(D.SITIOS.map(z => z.id)).size, D.SITIOS.length);
  for (const z of D.SITIOS) {
    const [a, b] = caja[z.prov]; assert(z.lon >= a && z.lon <= b && z.lat > 35.98 && z.lat < 37.45, z.id);
    assert(z.mira >= 0 && z.mira < 360 && ['arena', 'espigon', 'ria', 'roca'].includes(z.tipo) && z.fondo, z.id);
    assert(typeof z.puerto === 'number' ? z.puerto >= 32 && z.puerto <= 50 : A.P[z.puerto], z.id + ' puerto');
    assert(!z.horario || D.HORARIOS[z.horario], z.id + ' horario');
  }
  for (const z of D.SITIOS) (z.peces || []).forEach(x => assert(e(x), z.id + ' ' + x));
  for (const p of D.PROTEGIDOS) p.zonas.forEach(x => assert(s(x), p.sitio + ' ' + x));
});
ok('espigón de ría: al lado playa, mejor al final de la subida; al lado ría, bajando', () => {
  const mejor = (es, si) => { let b = null; for (let h = 0; h < 12; h += .25) { const m = M.marea(h * H, ext); if (!m) continue; const n = M.nota(e(es), c({ marea: m, coef: 50 }), s(si)).f.find(x => x.k === 'marea').v; if (!b || n > b.n) b = { n, m }; } return b.m; };
  for (const es of ['dorada', 'lubina', 'baila', 'herrera', 'sargo', 'corvina']) {
    for (const si of ['espigon', 'puntaesp', 'moral', 'cristinaesp', 'mazagon']) { const m = mejor(es, si); assert(m.sube && m.p >= .6, es + ' ' + si + ' ' + m.p); }
    for (const si of ['espigonria', 'puntaespria', 'moralria', 'cristinaria', 'piedras']) { const m = mejor(es, si); assert(!m.sube && m.p > .2 && m.p < .8, es + ' ' + si); }
  }
  const f = coef => M.nota(e('dorada'), c({ marea: M.marea(3 * H, ext), coef }), s('puntaespria')).n; assert(f(100) < f(50));
  for (const z of D.SITIOS) assert(!z.lado || (['playa', 'ria'].includes(z.lado) && z.tipo === 'espigon'), z.id);
});
ok('especies: curvas, meses, dibujo y montaje completos', () => {
  for (const x of D.ESPECIES) {
    assert(B.PECES[x.id], x.id + ' sin dibujo'); assert.equal(x.meses.length, 12); assert.equal(x.sube.length, 5); assert.equal(x.baja.length, 5); assert(x.cebo && x.montaje && x.donde && x.talla, x.id);
    for (const v of [x.olas, x.agua]) { assert.equal(v.length, 4); for (let i = 1; i < 4; i++) assert(v[i] > v[i - 1], x.id); }
    for (const q of Object.values(x.dibujo)) assert(['corrido', 'fijo', 'boya', 'senuelo'].includes(q), x.id); assert(!/NaN|undefined/.test(B.pez(x.id)));
  }
  assert.deepEqual(e('lubina').talla, { a: 36, m: 25 }); assert.deepEqual(e('dorada').talla, { a: 19, m: 20 });
});
ok('frontera de tallas: Tarifa pueblo es Atlántico y Getares, Mediterráneo', () => { assert.equal(M.marDe({ lon: -5.61 }), 'a'); assert.equal(M.marDe({ lon: -5.44 }), 'm'); });
ok('marea calculada: dos pleamares al día, nunca bajo cero, y más pequeña hacia Almería', () => {
  const t0 = u('2027-03-01T00:00'), am = {};
  for (const k in A.P) { const x = M.extremosCalc(A, A.P[k], t0, t0 + 30 * 864e5); assert(x.length > 100 && x.length < 135, k + x.length); for (let i = 1; i < x.length; i++) assert(x[i].t > x[i - 1].t); assert(Math.min(...x.map(q => q.h)) >= -.02, k); am[k] = Math.max(...x.map(q => q.h)); }
  assert(am.estepona > am.malaga && am.malaga > am.motril && am.motril > am.almeria && am.almeria > am.garrucha);
});
ok('veda de la corvina en la reserva del Guadalquivir, de abril a junio', () => {
  const f = (z, mes) => M.nota(e('corvina'), c({ mes, sol: -20, agua: 19, ola: .5 }), s(z)).n; for (const m of [3, 4, 5]) assert.equal(f('sanlucar_jara', m), 0); assert(f('sanlucar_jara', 6) > 40 && f('sanlucar_jara', 2) > 0 && f('chipiona_regla', 4) > 40);
});
ok('capturas contadas: dan ventaja, y sin datos no se castiga a nadie', () => {
  const z = s('sabinillas'), f = p => M.nota(e('sargo'), c({ ola: .8 }), { ...z, peces: p }).n; assert(f(['herrera']) < f(['sargo'])); assert.equal(f(undefined), f(['sargo']));
});
ok('la marea pesa menos en el Mediterráneo', () => { assert(M.pesoMarea({ puerto: 36 }) > M.pesoMarea({ puerto: 49 }) && M.pesoMarea({ puerto: 49 }) > M.pesoMarea({ puerto: 'almeria' })); });
ok('dibujos: sin números rotos en ninguna combinación', () => {
  const t = [B.rosa(null, null, 200), B.rosa(359, 80, 10), B.relojMarea(null), B.termometro(null, [8, 12, 18, 25]), B.termometro(45, [8, 12, 18, 25]), B.ola(null), B.ola(9), B.presion([null, null], 0), B.presion([1010, null, 1011], 1), B.anillo(0, 'n1'), ...[0, .1, .25, .5, .75, .99].map(x => B.luna(x)), ...[0, 3, 45, 61, 82, 99].map(x => B.cielo(x, true, 50))].join('');
  assert(!/NaN|undefined|Infinity/.test(t));
});

(async () => {
  if (process.argv.includes('--red')) {
    const espera = ms => new Promise(f => setTimeout(f, ms));
    const j = async x => { for (let i = 0; ; i++) { const r = await fetch(x, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r.json(); assert(i < 4 && (r.status === 429 || r.status >= 500), x + ' ' + r.status); await espera(1000 * 2 ** i); } };
    const [sol, mar, dic, om, tar, alg, sot, prof] = await Promise.all([
      j(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=sunrise,sunset&timezone=GMT&forecast_days=3`),
      j(`https://ideihm.covam.es/api-ihm/getmarea?request=gettide&id=36&format=json&month=${new Date().toISOString().slice(0, 7).replace('-', '')}`),
      j('https://ideihm.covam.es/api-ihm/getmarea?request=gettide&id=36&format=json&month=202612'),
      j(`https://marine-api.open-meteo.com/v1/marine?latitude=37.08&longitude=-6.83&hourly=sea_level_height_msl&timezone=GMT&forecast_days=1`),
      ...[48, 49, 50].map(p => j(`https://ideihm.covam.es/api-ihm/getmarea?request=gettide&id=${p}&format=json&month=202612`)),
      (async () => { const o = []; for (const si of D.SITIOS) { const [a, b] = M.mueve(si.lat, si.lon, si.mira, 900); o.push([si.nombre, (await j(`https://rest.emodnet-bathymetry.eu/depth_sample?geom=POINT(${b}%20${a})`)).avg]); await espera(250); } return o; })() // de una en una: EMODnet corta las ráfagas
    ]);
    ok('salida y puesta de sol a menos de 6 min de Open-Meteo', () => sol.daily.sunrise.forEach((x, i) => {
      const t = u(x.slice(0, 10) + 'T00:00'), f = M.efemerides(t, t + 24 * H, LAT, LON);
      assert(Math.abs(f.orto - u(x)) < 6 * 6e4, 'orto'); assert(Math.abs(f.ocaso - u(sol.daily.sunset[i])) < 6 * 6e4, 'ocaso');
    }));
    ok('las horas del IHM son UTC: coinciden con el modelo de Open-Meteo', () => {
      const pl = mar.mareas.datos.marea.filter(x => x.tipo === 'pleamar').map(x => u(x.fecha + 'T' + x.hora)), v = om.hourly.sea_level_height_msl, t = om.hourly.time;
      let vistos = 0;
      for (let i = 1; i < v.length - 1; i++) if (v[i] > v[i - 1] && v[i] >= v[i + 1]) { vistos++; const d = Math.min(...pl.map(x => Math.abs(x - u(t[i])))); assert(d < 50 * 6e4, t[i] + ' ' + d / 6e4); }
      assert(vistos > 0);
    });
    const una = D.PROVINCIAS.map(([p]) => D.SITIOS.find(z => z.prov === p)), fs = await Promise.all(una.map(async z => { const [bu, bo] = M.buscaFotos(Date.now(), z); return M.fotosDe(M.leeFotos(await (await fetch(bu, bo)).json()), z); }));
    ok('hay fotos de satélite recientes en las cinco provincias', () => fs.forEach((l, i) => { assert(l.length, una[i].id); console.log('      ' + una[i].nombre.padEnd(34) + l.length + ', la última ' + new Date(l[0].t).toISOString().slice(0, 16)); }));
    ok('coeficiente: a menos de 4 puntos del publicado en tablademareas.com para Mazagón (diciembre de 2026)', () => {
      const ex = dic.mareas.datos.marea.map(x => ({ t: u(x.fecha + 'T' + x.hora), h: +x.altura }));
      for (const [d, v] of [[1, 55], [5, 66], [9, 72], [13, 58], [16, 48], [19, 58], [21, 75], [24, 94], [26, 91], [29, 66]]) { const x = M.coeficiente(u(`2026-12-${String(d).padStart(2, '0')}T11:00`), ex); assert(Math.abs(x - v) < 4, d + ': ' + x + ' y no ' + v); }
    });
    ok('marea calculada contra la oficial: Algeciras y Sotogrande, diciembre de 2026', () => {
      for (const [q, k] of [[alg, 'algeciras'], [sot, 'sotogrande']]) {
        const of = q.mareas.datos.marea.map(x => ({ t: u(x.fecha + 'T' + x.hora), h: +x.altura })), ca = M.extremosCalc(A, A.P[k], of[0].t - 6 * H, of.at(-1).t + 6 * H), dt = [], dr = [];
        for (let i = 1; i < of.length; i++) { const b = ca.reduce((a, x) => Math.abs(x.t - of[i].t) < Math.abs(a.t - of[i].t) ? x : a), j = ca.indexOf(b); dt.push(Math.abs(b.t - of[i].t) / 6e4); if (j) dr.push(Math.abs(Math.abs(b.h - ca[j - 1].h) - Math.abs(of[i].h - of[i - 1].h))); }
        const m = v => v.reduce((a, x) => a + x, 0) / v.length; console.log(`      ${k}: ${m(dt).toFixed(0)} min de media, ${Math.max(...dt).toFixed(0)} como mucho; amplitud, ${(m(dr) * 100).toFixed(0)} cm`); assert(m(dt) < 20 && Math.max(...dt) < 60 && m(dr) < .12, k);
      }
    });
    ok('a 900 m mar adentro hay agua en todas las zonas de playa', () => {
      for (const [k, z] of prof) console.log('      ' + k.padEnd(32) + z);
      prof.forEach(([k, z], i) => { if (!M.esRia(D.SITIOS[i])) assert(z < -1, k + ' ' + z); });
    });
  }
  console.log(`\n${n} pruebas correctas`);
})().catch(x => { console.error('FALLO', x); process.exit(1); });
