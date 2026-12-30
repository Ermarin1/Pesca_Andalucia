// Motor de cálculo: astronomía, mareas y nota por horas. Sin red ni pantalla.
(function (g) {
  'use strict';
  const RAD = Math.PI / 180, DIA = 864e5, HORA = 36e5, OBL = RAD * 23.4397;
  const { sin, cos, tan, asin, atan2, PI } = Math;
  const lim = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---------- Sol y luna ----------
  const dias = t => t / DIA - 0.5 + 2440588 - 2451545;
  const ar = (l, b) => atan2(sin(l) * cos(OBL) - tan(b) * sin(OBL), cos(l));
  const dec = (l, b) => asin(sin(b) * cos(OBL) + cos(b) * sin(OBL) * sin(l));
  const sideral = (d, lon) => RAD * (280.16 + 360.9856235 * d) + RAD * lon;
  function solEcl(d) {
    const M = RAD * (357.5291 + 0.98560028 * d);
    return { l: M + RAD * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M)) + RAD * 102.9372 + PI, M };
  }
  function lunaEcl(d) {
    const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    const s = solEcl(d), D = L - s.l;
    return {
      l: L + RAD * (6.289 * sin(M) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) - 0.186 * sin(s.M)),
      b: RAD * 5.128 * sin(F)
    };
  }
  function altura(l, b, d, lat, lon) {
    const H = sideral(d, lon) - ar(l, b), f = RAD * lat, de = dec(l, b);
    return { alt: asin(sin(f) * sin(de) + cos(f) * cos(de) * cos(H)) / RAD, H: atan2(sin(H), cos(H)) };
  }
  const sol = (t, lat, lon) => { const d = dias(t); return altura(solEcl(d).l, 0, d, lat, lon).alt; };
  const luna = (t, lat, lon) => { const d = dias(t), m = lunaEcl(d); return altura(m.l, m.b, d, lat, lon); };

  function fase(t) {
    const d = dias(t);
    let e = (lunaEcl(d).l - solEcl(d).l) % (2 * PI); if (e < 0) e += 2 * PI;
    const x = e / (2 * PI);
    const nombres = ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'];
    return { x, luz: (1 - cos(e)) / 2, nombre: nombres[Math.round(x * 8) % 8] };
  }

  // Salidas, puestas y periodos solunares entre dos instantes
  function efemerides(t0, t1, lat, lon) {
    const r = { orto: null, ocaso: null, periodos: [] }, paso = 5 * 6e4;
    let s0 = sol(t0, lat, lon), l0 = luna(t0, lat, lon);
    for (let t = t0 + paso; t <= t1; t += paso) {
      const s1 = sol(t, lat, lon), l1 = luna(t, lat, lon), m = t - paso / 2;
      if (s0 < -0.833 && s1 >= -0.833) r.orto = m;
      if (s0 >= -0.833 && s1 < -0.833) r.ocaso = m;
      if (l0.H < 0 && l1.H >= 0) r.periodos.push({ t: m, tipo: 'mayor', que: 'luna en lo más alto' });
      if (l0.H > 0 && l1.H < 0) r.periodos.push({ t: m, tipo: 'mayor', que: 'luna bajo los pies' });
      if (l0.alt < -0.3 && l1.alt >= -0.3) r.periodos.push({ t: m, tipo: 'menor', que: 'sale la luna' });
      if (l0.alt >= -0.3 && l1.alt < -0.3) r.periodos.push({ t: m, tipo: 'menor', que: 'se pone la luna' });
      s0 = s1; l0 = l1;
    }
    return r;
  }
  function solunar(t, periodos) {
    let v = 0;
    for (const p of periodos) {
      const h = Math.abs(t - p.t) / HORA;
      if (p.tipo === 'mayor' && h <= 1.25) v = Math.max(v, 1);
      if (p.tipo === 'menor' && h <= 0.75) v = Math.max(v, 0.7);
    }
    return v;
  }

  // ---------- Mareas ----------
  // Entre dos extremos oficiales la altura sigue casi una media onda
  function marea(t, ext) {
    for (let i = 0; i < ext.length - 1; i++) {
      const a = ext[i], b = ext[i + 1];
      if (t >= a.t && t < b.t) {
        const p = (t - a.t) / (b.t - a.t);
        return { h: a.h + (b.h - a.h) * (1 - cos(PI * p)) / 2, sube: b.h > a.h, p, rango: Math.abs(b.h - a.h), fuerza: sin(PI * p), sig: b };
      }
    }
    return null;
  }
  // Mareas calculadas (Mediterráneo): suma de ondas de Armonicos. e: { z, a, f }
  function alturaCalc(A, e, t) { let h = e.z; const x = (t - A.T0) / HORA; for (let i = 0; i < A.V.length; i++) h += e.a[i] * cos((A.V[i] * x - e.f[i]) * RAD); return h; }
  function extremosCalc(A, e, t0, t1) {
    const r = [], p = 6e5; let a = alturaCalc(A, e, t0 - p), b = alturaCalc(A, e, t0);
    for (let t = t0; t <= t1; t += p) {
      const c = alturaCalc(A, e, t + p), d = a - 2 * b + c;
      if ((b - a) * (c - b) <= 0 && b !== a) { const k = d ? (a - c) / (2 * d) : 0; r.push({ t: Math.round(t + k * p), h: b - (a - c) * k / 4 }); }
      a = b; b = c;
    }
    return r;
  }
  // Coeficiente aproximado. El publicado va unas 16 h por delante de la amplitud en Huelva (ajustado con los 31 días de diciembre de 2026: error máximo, 2,3)
  function coeficiente(t, ext) {
    const r = [];
    for (let i = 1; i < ext.length; i++) { const m = (ext[i].t + ext[i - 1].t) / 2 - t; if (m >= 4 * HORA && m < 28 * HORA && ext[i].t - ext[i - 1].t < 9 * HORA) r.push(Math.abs(ext[i].h - ext[i - 1].h)); }
    return r.length < 3 ? null : Math.round(lim(26.2 * r.reduce((a, x) => a + x, 0) / r.length + 12.7, 20, 120));
  }

  // ---------- Horarios municipales ----------
  function pascua(y) { // domingo de Pascua, en UTC
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1);
  }
  // dia: 'AAAA-MM-DD' local. ocaso: hora local con decimales. Devuelve los tramos prohibidos [desde, hasta]
  const MOVIL = { dolores: -9, ramos: -7, pascua: 0 }; // días respecto al domingo de Pascua
  function vedas(horario, dia, ocaso) {
    if (!horario) return [];
    const [y, m, d] = dia.split('-').map(Number), t = Date.UTC(y, m - 1, d), n = m * 100 + d, sem = new Date(t).getUTCDay(), p = pascua(y);
    return horario.reglas.filter(r => {
      const [a, b] = [r.de, r.a].map(x => { if (typeof x !== 'string') return x[0] * 100 + x[1]; const f = new Date(p + MOVIL[x] * DIA); return (f.getUTCMonth() + 1) * 100 + f.getUTCDate(); });
      return (a <= b ? n >= a && n <= b : n >= a || n <= b) || (r.santa && t >= p - 7 * DIA && t <= p) || (r.finde && (sem === 0 || sem === 6) && m >= r.finde[0] && m <= r.finde[1]);
    }).map(r => [r.no[0], r.no[1] === 'ocaso' ? ocaso - 1 : r.no[1]]);
  }

  // ---------- Nota ----------
  const trapecio = (x, [a, b, c, d]) => x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x <= c ? 1 : (d - x) / (d - c);
  function curva(p, v) { // v: valores repartidos de 0 a 1
    const x = lim(p, 0, 1) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x));
    return v[i] + (v[i + 1] - v[i]) * (x - i);
  }
  // La marea pesa menos donde casi no la hay. puerto: estación del IHM o nombre de Armonicos
  const pesoMarea = s => typeof s.puerto === 'string' ? 8 : s.puerto >= 49 ? 14 : s.puerto === 48 ? 20 : 26;
  // Para tallas y especies, el Mediterráneo empieza en Tarifa
  const marDe = s => s.lon > -5.6 ? 'm' : 'a';
  const encaja = (esp, s) => (esp.sitio[s.tipo] ?? esp.sitio.espigon) * (esp.mar?.[marDe(s)] ?? 1);
  // Una zona con capturas contadas da algo de ventaja a esos peces frente a los que solo le pegan por el tipo de fondo
  const contado = (esp, s) => !s.peces?.length || s.peces.includes(esp.id) ? 1 : .9;
  // La marea buena depende de a dónde se lance. En la ría, bajando: la corriente saca la comida. En playa atlántica, las últimas horas de subida y la pleamar
  const esRia = s => s.tipo === 'ria' || s.lado === 'ria';
  const esPlaya = s => (s.tipo === 'arena' || s.lado === 'playa') && pesoMarea(s) > 20;
  const RIA = { sube: [.4, .4, .45, .5, .6], baja: [.7, .95, 1, .9, .6] }, PLAYA = { sube: [.25, .45, .75, 1, 1], baja: [.95, .65, .4, .25, .2] };
  function valorMarea(esp, m, s, coef) {
    const k = m.sube ? 'sube' : 'baja', suya = curva(m.p, esp[k]), v = esp.propia ? suya : esRia(s) ? curva(m.p, RIA[k]) : esPlaya(s) ? (suya + curva(m.p, PLAYA[k])) / 2 : suya;
    if (esRia(s)) return v * (s.corriente && coef > 60 ? 1 - .5 * lim((coef - 60) / 40, 0, 1) : 1);
    return v * (esp.vivas && pesoMarea(s) > 20 ? lim((m.rango - 0.8) / 1.7, 0.7, 1) : 1);
  }
  const PESOS = { marea: 26, luz: 24, olas: 20, agua: 12, viento: 10, presion: 4, luna: 4 };

  function franja(alt) { return Math.abs(alt) <= 9 ? 'crepusculo' : alt > 0 ? 'dia' : 'noche'; }

  function riesgo(c, sitio) {
    const esp = sitio.tipo === 'espigon' || sitio.tipo === 'roca', r = [];
    let n = 0; const mas = (k, txt) => { n = Math.max(n, k); r.push(txt); };
    if (sitio.inunda && c.coef >= 85) mas(2, `Coeficiente ${c.coef}: con mareas grandes parte del sitio queda bajo el agua y puedes quedarte aislado.`);
    if (c.codigo >= 95) mas(2, 'Tormenta prevista: una caña de carbono atrae rayos.');
    if (c.racha >= 60) mas(2, `Rachas de ${Math.round(c.racha)} km/h.`);
    else if (c.racha >= 40) mas(1, `Rachas de ${Math.round(c.racha)} km/h.`);
    if (c.ola != null) {
      if (c.ola >= (esp ? 1.5 : 2.2)) mas(2, `Olas de ${c.ola.toFixed(1)} m${esp ? ': pueden barrer la piedra' : ''}.`);
      else if (c.ola >= (esp ? 1 : 1.5)) mas(1, `Olas de ${c.ola.toFixed(1)} m${esp ? ' en piedra' : ''}.`);
      else if (c.ola >= 0.8 && c.periodo >= 12) mas(1, 'Mar de fondo largo: llegan series grandes sin avisar.');
    }
    return { nivel: n, motivos: r.map(x => x.replace(/(\d)\.(\d)/g, '$1,$2')) };
  }

  // c: {t, viento, racha, dir, codigo, nubes, presion, dPresion, ola, periodo, agua, marea, sol, solunar, mes}
  function nota(esp, c, sitio, ajuste) {
    const f = [], pon = (k, v, txt) => f.push({ k, v: lim(v, 0, 1), peso: k === 'marea' ? pesoMarea(sitio) : PESOS[k], txt });
    if (c.marea) {
      const m = c.marea, tramo = m.p < 0.2 ? 'empezando' : m.p > 0.8 ? 'terminando' : 'a media marea';
      pon('marea', valorMarea(esp, m, sitio, c.coef), `Marea ${m.sube ? 'subiendo' : 'bajando'}, ${tramo}${sitio.corriente && c.coef >= 80 ? ', mucha corriente' : ''}`);
    } else pon('marea', 0.4, 'Marea: sin dato');
    const A = c.sol, w = lim(1 - (Math.abs(A) - 3) / 12, 0, 1), fuera = A > 0 ? Math.min(1, esp.luz.dia + (c.nubes > 70 ? 0.15 : 0)) : esp.luz.noche;
    pon('luz', esp.luz.crepusculo * w + fuera * (1 - w), { crepusculo: 'Amanecer o anochecer', dia: c.nubes > 70 ? 'De día, nublado' : 'De día', noche: 'De noche' }[franja(A)]);
    // En la ría el agua quieta es lo normal: no resta como en una playa
    if (c.ola != null) pon('olas', Math.max(trapecio(c.ola, esp.olas), esRia(sitio) && c.ola <= .5 ? .7 : 0), `Olas de ${c.ola.toFixed(1)} m`); else pon('olas', 0.4, 'Olas: sin dato');
    if (c.agua != null) pon('agua', trapecio(c.agua, esp.agua), `Agua a ${c.agua.toFixed(0)} °C`);
    if (c.viento != null) pon('viento', 1 - lim((c.viento - 12) / 30, 0, 1), `Viento de ${Math.round(c.viento)} km/h`);
    if (c.dPresion != null) {
      const d = c.dPresion;
      pon('presion', esp.bajaPresion ? lim(0.6 - d / 12, 0.2, 1) : lim(1 - Math.abs(d) / 12, 0.2, 1), `Presión ${d < -2 ? 'bajando' : d > 2 ? 'subiendo' : 'estable'}`);
    }
    pon('luna', 0.35 + 0.65 * c.solunar, c.solunar ? 'Dentro de un periodo solunar' : 'Fuera de los periodos solunares');
    const peso = f.reduce((a, x) => a + x.peso, 0), base = f.reduce((a, x) => a + x.v * x.peso, 0) / peso;
    const epoca = esp.meses[c.mes], lugar = encaja(esp, sitio), r = riesgo(c, sitio);
    let n = 100 * base * (0.4 + 0.6 * epoca) * (0.5 + 0.5 * lugar) * contado(esp, sitio) * (ajuste || 1);
    const v = sitio.veda?.[esp.id], vedado = !!v && c.mes + 1 >= v[0] && c.mes + 1 <= v[1]; if (vedado) n = 0;
    if (r.nivel === 2) n = Math.min(n, 5);
    if (c.ola == null && sitio.tipo !== 'ria') n = Math.min(n, 45); // sin saber cómo está el mar no se recomienda ir
    return { n: Math.round(lim(n, 0, 100)), f, vedado, epoca, lugar, riesgo: r, completo: c.marea != null && c.ola != null };
  }
  const palabra = n => n >= 70 ? 'muy buena' : n >= 55 ? 'buena' : n >= 40 ? 'regular' : 'mala';

  // ---------- Contraste: varias previsiones y foto de satélite ----------
  const urlCompara = s => {
    const [a, b] = esRia(s) ? mueve(s.lat, s.lon, 190, 9000) : mueve(s.lat, s.lon, s.mira, 4000), q = (x, y) => `latitude=${x.toFixed(3)}&longitude=${y.toFixed(3)}&timezone=GMT&timeformat=unixtime&forecast_days=8`;
    return [`https://api.open-meteo.com/v1/forecast?${q(s.lat, s.lon)}&hourly=wind_speed_10m&models=ecmwf_ifs025,gfs_seamless,icon_seamless,meteofrance_seamless`, `https://marine-api.open-meteo.com/v1/marine?${q(a, b)}&hourly=wave_height&models=ecmwf_wam,meteofrance_wave,ncep_gfswave025,ewam`];
  };
  // Media de cada modelo en esas horas (ms). Un modelo que no las cubre todas no cuenta; con menos de 3 no hay comparación
  function contraste(hourly, horas) {
    const ix = horas.map(t => hourly.time.indexOf(t / 1000)); if (!ix.length || ix.includes(-1)) return null;
    const m = Object.keys(hourly).filter(k => k !== 'time').map(k => ix.map(i => hourly[k][i])).filter(v => v.every(Number.isFinite)).map(v => v.reduce((a, x) => a + x, 0) / v.length);
    return m.length < 3 ? null : { n: m.length, min: Math.min(...m), max: Math.max(...m) };
  }
  const encuadre = s => { const x = 2500 / (111320 * Math.cos(s.lat * Math.PI / 180)), y = 1400 / 111320; return [s.lon - x, s.lat - y, s.lon + x, s.lat + y]; };
  const urlFoto = (id, s) => `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${encuadre(s).map(x => x.toFixed(5)).join(',')}/1000x560.jpg?collection=sentinel-2-l2a&item=${id}&assets=visual&asset_bidx=visual%7C1,2,3&color_formula=gamma%20RGB%201.4%20sigmoidal%20RGB%206%200.3`;
  const buscaFotos = (t, s) => ['https://planetarycomputer.microsoft.com/api/stac/v1/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: encuadre(s).map(x => +x.toFixed(4)), datetime: `${new Date(t - 60 * DIA).toISOString().slice(0, 19)}Z/${new Date(t).toISOString().slice(0, 19)}Z`, query: { 'eo:cloud_cover': { lt: 25 } }, sortby: [{ field: 'datetime', direction: 'desc' }], limit: 40, fields: { include: ['id', 'geometry', 'properties.datetime'], exclude: ['assets', 'links'] } }) }];
  const leeFotos = j => j.features.map(f => ({ id: f.id, t: Date.parse(f.properties.datetime), g: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0].map(c => [+c[0].toFixed(4), +c[1].toFixed(4)])) }));
  const dentro = (x, y, r) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
  // Fotos que cubren el encuadre entero de la zona, una por día, de la más nueva a la más vieja
  function fotosDe(l, s) {
    const [a, b, c, d] = encuadre(s), v = new Set();
    return l.filter(f => f.g.some(r => [[a, b], [a, d], [c, b], [c, d]].every(([x, y]) => dentro(x, y, r)))).sort((x, y) => y.t - x.t).filter(f => { const k = Math.floor(f.t / DIA); return !v.has(k) && v.add(k); });
  }

  // Mejor tramo seguido de `largo` horas; `horas` puede tener huecos
  function mejorTramo(horas, largo) {
    let m = null;
    for (let i = 0; i + largo <= horas.length; i++) {
      const s = horas.slice(i, i + largo); if (s[largo - 1].t - s[0].t !== (largo - 1) * HORA) continue;
      const media = s.reduce((a, h) => a + h.r.n, 0) / largo;
      if (!m || media > m.media) m = { media, i, desde: s[0].t, hasta: s[largo - 1].t + HORA, horas: s };
    }
    return m;
  }

  // ---------- Diario ----------
  // Con pocas salidas no cambia nada; después corrige como mucho un 20 %
  const MINIMO = 8;
  function aprende(salidas, esp) {
    const s = salidas.filter(x => x.especie === esp && x.cond);
    if (s.length < MINIMO) return { n: s.length, activo: false, factor: () => 1, grupos: [] };
    const exito = x => x.n > 0 ? 1 : 0, r = (s.reduce((a, x) => a + exito(x), 0) + 1) / (s.length + 2), g = {};
    for (const x of s) for (const k of ['luz', 'marea', 'sitio']) {
      const v = k === 'sitio' ? x.sitio : x.cond[k]; if (!v) continue;
      const q = g[k + '|' + v] = g[k + '|' + v] || { k, v, n: 0, si: 0 }; q.n++; q.si += exito(x);
    }
    const dif = q => q ? (q.si + 3 * r) / (q.n + 3) - r : 0;
    return {
      n: s.length, activo: true, grupos: Object.values(g),
      factor: c => lim(1 + 0.5 * (dif(g['luz|' + c.luz]) + dif(g['marea|' + c.marea]) + dif(g['sitio|' + c.sitio])), 0.8, 1.2)
    };
  }

  // ---------- Geografía ----------
  function mueve(lat, lon, rumbo, m) {
    return [lat + m * cos(rumbo * RAD) / 111320, lon + m * sin(rumbo * RAD) / (111320 * cos(lat * RAD))];
  }
  function metros(a, b, c, d) { return Math.hypot((c - a) * 111320, (d - b) * 111320 * cos(a * RAD)); }
  // De dónde viene el viento respecto a quien mira al mar
  function vientoEn(dir, mira) {
    const d = ((dir - mira + 540) % 360) - 180, a = Math.abs(d);
    return a <= 45 ? 'de cara' : a >= 135 ? 'de espalda' : d > 0 ? 'de costado, desde la derecha' : 'de costado, desde la izquierda';
  }

  const M = { HORA, DIA, sol, luna, fase, efemerides, solunar, urlCompara, contraste, encuadre, urlFoto, buscaFotos, leeFotos, fotosDe, alturaCalc, extremosCalc, pesoMarea, esRia, esPlaya, marDe, encaja, marea, coeficiente, pascua, vedas, nota, palabra, riesgo, franja, mejorTramo, aprende, MINIMO, mueve, metros, vientoEn, trapecio };
  if (typeof module !== 'undefined') module.exports = M; else g.Modelo = M;
})(typeof window !== 'undefined' ? window : globalThis);
