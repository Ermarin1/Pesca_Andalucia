{
  'use strict';
  const M = Modelo, B = Dibujos, { SITIOS, ESPECIES, HORARIOS, NORMAS, PROVINCIAS, PROTEGIDOS } = Datos, H = M.HORA, TZ = 'Europe/Madrid';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // El diario y los puntos son los mismos que usaba la app de Huelva; lo demás se guarda aparte
  const COMUN = new Set(['salidas', 'puntos']), llave = k => (COMUN.has(k) || k.startsWith('ihm-') ? 'pesca-' : 'pescand-') + k;
  const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(llave(k))) ?? d; } catch { return d; } };
  const pon = (k, v) => { try { localStorage.setItem(llave(k), JSON.stringify(v)); return true; } catch { return false; } };
  const fmt = o => { const f = new Intl.DateTimeFormat('es-ES', { timeZone: TZ, ...o }); return t => f.format(t); };
  const hhmm = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), diaNum = fmt({ day: 'numeric' }), semanaTxt = fmt({ weekday: 'short' }), largo = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), fechaHora = fmt({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), diaMes = fmt({ day: 'numeric', month: 'short' }), diaMesL = fmt({ day: 'numeric', month: 'long' }), mesAno = fmt({ month: 'long', year: 'numeric' });
  const claveF = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }), clave = t => claveF.format(t);
  const mayus = s => s[0].toUpperCase() + s.slice(1), num = (x, d = 0) => x == null ? 'sin dato' : x.toFixed(d).replace('.', ','), minus = s => s[0].toLowerCase() + s.slice(1);
  const nivel = n => n >= 70 ? 'n4' : n >= 55 ? 'n3' : n >= 40 ? 'n2' : 'n1'; // verde oscuro, verde, amarillo, rojo
  const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'], rumbo = d => RUMBOS[Math.round(d / 45) % 8];
  const horaDec = t => { const [h, m] = hhmm(t).split(':'); return +h + m / 60; }, reloj = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
  const pausa = ms => new Promise(f => setTimeout(f, ms)), datoURL = svg => 'data:image/svg+xml,' + encodeURIComponent(svg);

  let puntos = lee('puntos', []).map(p => ({ prov: 'mios', ...p })), salidas = lee('salidas', []), borrada = null;
  const E = { esp: lee('esp', 'auto'), sitio: lee('sitio', null), prov: lee('prov', 'todas'), dia: 0, hora: null, vista: 'dia', pez: null, mes: 0 };
  let prev = null, mareas = {}, dias = [], memo = new Map(), mapa, marcas = [], escena, pase = null;
  const lugares = () => [...SITIOS, ...puntos], lugar = id => lugares().find(s => s.id === id) || SITIOS[0], especie = id => ESPECIES.find(e => e.id === id);
  if (E.esp !== 'auto' && !especie(E.esp)) E.esp = 'auto';
  const aqui = s => ESPECIES.filter(e => (e.mar?.[M.marDe(s)] ?? 1) > 0), candidatas = s => E.esp === 'auto' ? aqui(s) : [especie(E.esp)];

  // ---------- Datos ----------
  async function pide(url, intentos = 3, op = {}) {
    for (let i = 0; ; i++) {
      try { const r = await fetch(url, { ...op, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); }
      catch (e) { if (i + 1 >= intentos) throw e; await pausa(700 * 2 ** i); }
    }
  }
  async function pidePrevision() {
    const L = lugares(), q = p => `latitude=${p.map(x => x[0].toFixed(3))}&longitude=${p.map(x => x[1].toFixed(3))}&timezone=GMT&timeformat=unixtime&past_days=7&forecast_days=8`;
    // El oleaje se toma mar adentro: en la orilla el modelo no tiene agua
    const mar = L.map(s => M.esRia(s) ? M.mueve(s.lat, s.lon, s.mar || 190, 9000) : M.mueve(s.lat, s.lon, s.mira, 4000));
    const [a, b] = await Promise.allSettled([
      pide(`https://api.open-meteo.com/v1/forecast?${q(L.map(s => [s.lat, s.lon]))}&hourly=temperature_2m,precipitation,cloud_cover,pressure_msl,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code`),
      pide(`https://marine-api.open-meteo.com/v1/marine?${q(mar)}&hourly=wave_height,wave_period,wave_direction,sea_surface_temperature`)
    ]);
    if (a.status === 'rejected') throw a.reason;
    const lista = x => Array.isArray(x) ? x : [x], W = lista(a.value), S = b.status === 'fulfilled' ? lista(b.value) : [], r = { t: Date.now(), mar: S.length > 0, s: {} };
    L.forEach((s, i) => {
      const w = W[i].hourly, o = S[i]?.hourly, ix = o ? new Map(o.time.map((t, j) => [t, j])) : null, m = k => w.time.map(t => o ? o[k][ix.get(t)] ?? null : null);
      r.s[s.id] = { t: w.time, tem: w.temperature_2m, llu: w.precipitation, nub: w.cloud_cover, pre: w.pressure_msl, vie: w.wind_speed_10m, rac: w.wind_gusts_10m, dir: w.wind_direction_10m, cod: w.weather_code, ola: m('wave_height'), per: m('wave_period'), old: m('wave_direction'), agu: m('sea_surface_temperature') };
    });
    return r;
  }
  async function ihm(p, m) { // extremos oficiales de un mes 'AAAAMM'
    const k = `ihm-${p}-${m}`, c = lee(k, null); if (c) return c;
    const j = await pide(`https://ideihm.covam.es/api-ihm/getmarea?request=gettide&id=${p}&format=json&month=${m}`);
    const v = j.mareas.datos.marea.map(x => ({ t: Date.parse(`${x.fecha}T${x.hora}:00Z`), h: +x.altura })).filter(x => Number.isFinite(x.t) && Number.isFinite(x.h)); // el IHM da horas UTC
    if (!v.length) throw Error('vacío'); pon(k, v); return v;
  }
  const calculada = p => typeof p === 'string';
  const extremos = async (p, m) => { if (!calculada(p)) return ihm(p, m); const a = +m.slice(0, 4), n = +m.slice(4); return M.extremosCalc(Armonicos, Armonicos.P[p], Date.UTC(a, n - 1, 1), Date.UTC(a, n, 1)); };
  const mesDe = (t, d = 0) => clave(t + d * M.DIA).slice(0, 7).replace('-', '');
  async function pideMareas() {
    const meses = [...new Set([-9, 0, 9].map(d => mesDe(Date.now(), d)))], ps = [...new Set([36, ...lugares().map(s => s.puerto)])], fallos = [], cola = [], tr = {};
    for (const p of ps) {
      if (calculada(p)) mareas[p] = M.extremosCalc(Armonicos, Armonicos.P[p], Date.now() - 9 * M.DIA, Date.now() + 10 * M.DIA);
      else for (const m of meses) cola.push([p, m]);
    }
    await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = cola.shift());) { try { (tr[x[0]] ||= []).push(...await ihm(...x)); } catch { fallos.push(x[0]); } } }));
    for (const p in tr) mareas[p] = tr[p].sort((a, b) => a.t - b.t);
    return fallos.length;
  }
  async function carga() {
    const guardada = lee('prev', null), vale = guardada && lugares().every(s => guardada.s[s.id]), avisos = [];
    let mal = false; const fm = pideMareas();
    if (vale && guardada.mar && Date.now() - guardada.t < H) prev = guardada;
    else try { prev = await pidePrevision(); pon('prev', prev); }
    catch { mal = true; if (vale) { prev = guardada; avisos.push(`Sin conexión con la previsión. Ves la de ${fechaHora(guardada.t)}.`); } }
    if (await fm) { mal = true; avisos.push('Faltan mareas oficiales: esas horas se puntúan sin marea.'); }
    if (prev && !prev.mar) { mal = true; avisos.push('No hay datos de oleaje. Mira el mar antes de ir.'); }
    $('aviso').className = mal ? 'mal' : ''; $('aviso').textContent = avisos.join(' ');
    if (!prev) { $('aviso').textContent = 'No se pudo cargar la previsión. Comprueba la conexión y recarga la página.'; $('veredicto').innerHTML = '<h2>Sin previsión</h2><p>El diario, los peces y las normas siguen disponibles.</p>'; return; }
    preparaDias(); pinta();
  }
  function preparaDias() {
    memo.clear(); comp.clear(); boyas.clear();
    const hoy = clave(Date.now()), t = Object.values(prev.s)[0].t.map(x => x * 1000), g = {};
    t.forEach((x, i) => (g[clave(x)] ||= []).push(i));
    dias = Object.keys(g).sort().filter(k => k >= hoy).slice(0, 7).map(k => ({ k, ix: g[k], t0: t[g[k][0]] }));
    if (!dias.length) dias = [{ k: hoy, ix: [], t0: Date.now() }];
    if (dias.length > 1 && quedan(horas(lugar(E.sitio), ESPECIES[0], 0)).length < 3) E.dia = 1;
  }

  // ---------- Cálculo ----------
  const efe = new Map();
  function efemerides(t0, s) { // el sol sale 23 minutos antes en Almería que en Ayamonte
    const lo = Math.round(s.lon * 4) / 4, k = clave(t0) + lo; if (!efe.has(k)) efe.set(k, M.efemerides(t0 - 3 * H, t0 + 27 * H, s.lat, lo)); return efe.get(k);
  }
  const vedasDe = (s, d) => M.vedas(HORARIOS[s.horario], dias[d].k, horaDec(efemerides(dias[d].t0, s).ocaso));
  // el coeficiente es uno para toda la costa: se saca de Mazagón (36), que es con la que está ajustado
  function coef(t0) { const k = `c|${t0}`; if (!memo.has(k)) memo.set(k, M.coeficiente(t0 + 12 * H, mareas[36] || [])); return memo.get(k); }
  function contexto(s, i, t0) {
    const p = prev.s[s.id], t = p.t[i] * 1000, m = t + H / 2, ab = s.abrigo ?? 1;
    return { t, tem: p.tem[i], lluvia: p.llu[i], nubes: p.nub[i], presion: p.pre[i], dPresion: i >= 6 && p.pre[i] != null && p.pre[i - 6] != null ? p.pre[i] - p.pre[i - 6] : null, viento: p.vie[i], racha: p.rac[i], dir: p.dir[i], codigo: p.cod[i],
      ola: p.ola[i] == null ? null : p.ola[i] * ab, periodo: p.per[i], olaDir: p.old?.[i], agua: p.agu[i], marea: M.marea(m, mareas[s.puerto] || []), sol: M.sol(m, s.lat, s.lon), coef: coef(t0), solunar: M.solunar(m, efemerides(t0, s).periodos), mes: +clave(t).slice(5, 7) - 1 };
  }
  const resumen = (c, s) => ({ luz: M.franja(c.sol), marea: c.marea ? c.marea.sube ? 'sube' : 'baja' : null, sitio: s.id });
  function horas(s, e, d) {
    const k = `${s.id}|${e.id}|${d}`; if (memo.has(k)) return memo.get(k);
    const kc = `${s.id}|${d}`, kl = 'l|' + e.id;
    if (!memo.has(kc)) { const v = vedasDe(s, d); memo.set(kc, dias[d].ix.map(i => { const c = contexto(s, i, dias[d].t0), h = horaDec(c.t) + .5; c.no = v.some(([x, y]) => h > x && h < y); return c; })); }
    if (!memo.has(kl)) memo.set(kl, M.aprende(salidas, e.id));
    const a = memo.get(kl), r = memo.get(kc).map(c => ({ t: c.t, c, no: c.no, r: M.nota(e, c, s, a.factor(resumen(c, s))) }));
    memo.set(k, r); return r;
  }
  const quedan = hs => hs.filter(h => h.t + H > Date.now());
  function mejorDe(s, e, d) { // mejor tramo permitido de una especie; si no queda ninguno, el del día entero y cerrada
    for (const libre of [true, false]) { const q = quedan(horas(s, e, d)).filter(h => !libre || !h.no); for (let n = 3; n; n--) { const m = M.mejorTramo(q, n); if (m) return { e, m, cerrada: !libre }; } }
    return null;
  }
  function mejor(s, d) {
    const k = `m|${s.id}|${d}|${E.esp}`; if (memo.has(k)) return memo.get(k);
    let b = null; for (const e of candidatas(s)) { const x = mejorDe(s, e, d); if (x && (!b || x.cerrada < b.cerrada || (x.cerrada === b.cerrada && x.m.media > b.m.media))) b = x; }
    memo.set(k, b); return b;
  }
  function ranking(d) { const k = `r|${d}|${E.esp}`; if (!memo.has(k)) memo.set(k, lugares().map(s => ({ s, b: mejor(s, d) })).filter(x => x.b).sort((a, b) => a.b.cerrada - b.b.cerrada || b.b.m.media - a.b.m.media)); return memo.get(k); }

  // ---------- Marco ----------
  const VISTAS = [['dia', 'El día', 'M3 17q4.5-5 9 0t9 0M12 4v6M6 8l2 2M18 8l-2 2'], ['mapa', 'Mapa', 'M12 21s7-6.5 7-11.500a7 7 0 0 0-14 0C5 14.5 12 21 12 21zM12 7.500v4'], ['semana', 'Semana', 'M4 6h16v14H4zM4 10.500h16M9 3v4M15 3v4'], ['peces', 'Peces', 'M3 12q7-8 14 0q-7 8-14 0zM17 12l4-4v8zM7.5 11.500v.01'], ['diario', 'Diario', 'M6 3h12v18H6zM9.5 8h5M9.5 12h5'], ['normas', 'Normas', 'M12 3v18M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z']];
  const nombreDia = d => clave(dias[d].t0) === clave(Date.now()) ? 'Hoy' : clave(dias[d].t0) === clave(Date.now() + M.DIA) ? 'Mañana' : mayus(semanaTxt(dias[d].t0));
  const tramoTxt = m => `${hhmm(m.desde)} a ${hhmm(m.hasta)}`;
  function opciones() {
    $('especie').innerHTML = '<option value="auto">El que mejor esté</option>' + ESPECIES.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('');
    $('f-especie').innerHTML = ESPECIES.map(e => `<option value="${e.id}">${e.nombre}</option>`).join('');
    const z = [...PROVINCIAS, ['mios', 'Mis puntos']].map(([p, n]) => { const l = lugares().filter(s => s.prov === p); return l.length ? `<optgroup label="${n}">${l.map(s => `<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join('')}</optgroup>` : ''; }).join('');
    $('zona').innerHTML = z; $('f-zona').innerHTML = z; $('especie').value = E.esp; if (E.sitio) $('f-zona').value = E.sitio;
  }
  function cambiaVista(v) {
    if (!VISTAS.some(x => x[0] === v)) v = 'dia';
    E.vista = v; para(); for (const d of document.querySelectorAll('[data-vista]')) d.hidden = d.dataset.vista !== v;
    for (const b of $('vistas').children) b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false');
    $('dias').hidden = !['dia', 'mapa', 'peces'].includes(v);
    if (v === 'mapa') { creaMapa(); mapa?.invalidateSize(); }
    if (v === 'diario') pintaDiario(); if (v === 'normas') pintaNormas(); if (prev) pinta();
  }
  function pinta() {
    if (!lugares().some(s => s.id === E.sitio)) { E.sitio = (ranking(E.dia)[0]?.s || SITIOS[0]).id; }
    const s = lugar(E.sitio), b = mejor(s, E.dia); $('zona').value = s.id; $('especie').value = E.esp;
    if (!$('dias').hidden) $('dias').innerHTML = dias.map((x, i) => {
      const q = mejor(s, i), hs = q && horas(s, q.e, i), c = hs?.[Math.min(hs.length - 1, 13)]?.c;
      return `<button type="button" data-d="${i}" aria-pressed="${i === E.dia}"><span>${esc(nombreDia(i))} <em>${diaNum(x.t0)}</em></span>${c ? B.cielo(c.codigo, false, c.nubes) : ''}<b class="${q ? q.cerrada ? 'no' : nivel(Math.round(q.m.media)) : ''}">${q ? q.cerrada ? '–' : Math.round(q.m.media) : ''}</b></button>`;
    }).join('');
    ({ dia: pintaDia, mapa: pintaMapa, semana: pintaSemana, peces: pintaPeces }[E.vista])?.(s, b);
  }
  function elige(id) { E.sitio = id; E.hora = null; pon('sitio', id); $('f-zona').value = id; para(); pinta(); }

  // ---------- El día ----------
  function pintaDia(s, b) {
    if (!b) { $('veredicto').innerHTML = '<h2>No quedan horas que puntuar</h2><p>Elige otro día o recarga la previsión.</p>'; return; }
    const hs = horas(s, b.e, E.dia), c = b.m.horas[Math.floor(b.m.horas.length / 2)], n = Math.round(b.m.media);
    if (!hs.some(h => h.t === E.hora)) E.hora = c.t;
    const rg = b.m.horas.reduce((a, h) => h.r.riesgo.nivel > a.nivel ? h.r.riesgo : a, { nivel: 0, motivos: [] }), cerca = ranking(E.dia).find(q => q.s.id !== s.id && !q.b.cerrada && M.metros(s.lat, s.lon, q.s.lat, q.s.lon) < 30000);
    $('veredicto').innerHTML = `<div class="titular">${b.cerrada ? '' : B.anillo(n, nivel(n))}<div><h2>${b.cerrada ? `${esc(nombreDia(E.dia))} no se puede pescar aquí` : rg.nivel === 2 ? `${esc(nombreDia(E.dia))}, mejor no ir` : `${esc(nombreDia(E.dia))}, de ${tramoTxt(b.m)}`}</h2>
      <p class="cual">${esc(b.e.nombre)} en ${esc(s.nombre)}${b.cerrada ? '' : `. <strong>${mayus(M.palabra(n))}</strong>`}</p></div></div>
      <div class="pezon">${B.pez(b.e.id)}</div>
      ${horarioTxt(s)}
      ${rg.nivel ? `<p class="riesgo ${rg.nivel === 1 ? 'leve' : ''}">${rg.nivel === 2 ? 'Peligro.' : 'Precaución.'} ${esc(rg.motivos.join(' '))}</p>` : ''}
      ${cerca && (b.cerrada || cerca.b.m.media > b.m.media + 5) ? `<p>A menos de 30 km pinta mejor ${esc(cerca.s.nombre)}, con ${Math.round(cerca.b.m.media)}. <button type="button" data-s="${esc(cerca.s.id)}">Ver esa zona</button></p>` : ''}
      <p class="pie" id="extra">${E.dia > 2 ? 'Quedan más de dos días: el viento y las olas aún pueden cambiar.' : ''}</p>`;
    pintaTira(s, b, hs); pintaHora(s, b, hs); pintaFicha(s, b); pideFondo(s); pintaExtra(s, b); pintaFoto(s);
  }
  function horarioTxt(s) {
    const h = HORARIOS[s.horario], v = vedasDe(s, E.dia); if (!v.length) return '';
    const q = v.map(([a, b]) => a <= 0 && b >= 24 ? 'en todo el día' : `de ${reloj(a)} a ${reloj(b)}`).join(' ni ');
    return `<p class="horario">No se puede pescar desde la playa ${q}, por norma de ${esc(h.muni)}.${h.seguro ? '' : ' Dato por confirmar.'}${h.nota ? ` ${esc(h.nota)}.` : ''}</p>`;
  }

  // Todas las curvas del día sobre el mismo eje de horas
  function pintaTira(s, b, hs) {
    const v = $('tira'), W = v.clientWidth, n = hs.length, an = W / n, X = i => (i + .5) * an, cada = W < 560 ? 3 : W < 900 ? 2 : 1, t0 = hs[0].t, t1 = t0 + n * H, XT = t => (t - t0) / (t1 - t0) * W, ef = efemerides(t0, s), ex = mareas[s.puerto] || [];
    const de = hs.findIndex(h => h.t === b.m.desde), malo = b.cerrada || b.m.horas.some(h => h.r.riesgo.nivel === 2), Y = { cielo: 26, barras: 66, viento: 206, ola: 276, marea: 346, horas: 462 };
    $('ley-no').hidden = !hs.some(h => h.no);
    const dHs = hs.filter((_, i) => i % cada === 0), idx = h => hs.indexOf(h);
    const maxO = Math.max(.8, ...hs.map(h => h.c.ola ?? 0)), YO = o => Y.ola + 44 - o / maxO * 34, hsE = ex.filter(e => e.t >= t0 - 7 * H && e.t < t1 + 7 * H).map(e => e.h), mi = Math.min(...hsE), ma = Math.max(...hsE), YM = h => Y.marea + 84 - (h - mi) / Math.max(.05, ma - mi) * 52;
    let o = '';
    for (const [a, z] of [[t0, ef.orto], [ef.ocaso, t1]]) if (z > a) o += `<rect x="${XT(a)}" y="${Y.barras - 44}" width="${Math.max(0, XT(z) - XT(a))}" height="${Y.horas - Y.barras + 40}" fill="var(--noche)"/>`;
    o += `<rect id="t-sel" x="0" y="${Y.barras - 44}" width="${an}" height="${Y.horas - Y.barras + 66}" fill="var(--sel)" rx="6"/>`;
    if (!malo && de >= 0) { const x1 = de * an, w = b.m.horas.length * an; o += `<path d="M${x1 + 2} 22h${w - 4}" stroke="var(--ink)" stroke-width="4"/><text x="${Math.min(W - 24, Math.max(24, x1 + w / 2))}" y="14" text-anchor="middle" class="neg">Mejor</text>`; }
    hs.forEach((h, i) => { const a = Math.max(3, h.r.n * 1.24), y = Y.barras + 126 - a; o += `<rect x="${i * an + 1}" y="${y}" width="${an - 2}" height="${a}" rx="4" fill="${h.no ? 'url(#raya)' : `var(--${nivel(h.r.n)})`}"${h.t + H <= Date.now() ? ' opacity=".4"' : ''}/>`; if (an > 26) o += `<text x="${X(i)}" y="${y - 5}" text-anchor="middle" class="fino">${h.r.n}</text>`; });
    dHs.forEach(h => { const i = idx(h), col = h.c.viento < 15 ? 'var(--n4)' : h.c.viento < 28 ? 'var(--n2)' : 'var(--n1)'; o += `<svg x="${X(i) - 13}" y="${Y.cielo}" width="26" height="26">${B.cielo(h.c.codigo, h.c.sol < -1, h.c.nubes)}</svg>`; if (h.c.dir != null) o += `<svg x="${X(i) - 10}" y="${Y.viento + 14}" width="20" height="20">${B.flecha(h.c.dir, col)}</svg><text x="${X(i)}" y="${Y.viento + 49}" text-anchor="middle" class="fino">${Math.round(h.c.viento)}</text>`; });
    if (hs.some(h => h.c.ola != null)) { const p = hs.map((h, i) => h.c.ola == null ? null : `${X(i).toFixed(1)},${YO(h.c.ola).toFixed(1)}`).filter(Boolean); o += `<polygon points="${p[0].split(',')[0]},${Y.ola + 44} ${p.join(' ')} ${p.at(-1).split(',')[0]},${Y.ola + 44}" fill="var(--agua)"/><polyline points="${p.join(' ')}" fill="none" stroke="var(--barra)" stroke-width="2.5"/>`; dHs.forEach(h => { if (h.c.ola != null) o += `<text x="${X(idx(h))}" y="${YO(h.c.ola) - 6}" text-anchor="middle" class="fino">${num(h.c.ola, 1)}</text>`; }); }
    const pts = []; for (let t = t0; t <= t1; t += H / 4) { const m = M.marea(t, ex); if (m) pts.push(`${XT(t).toFixed(1)},${YM(m.h).toFixed(1)}`); }
    if (pts.length) o += `<polygon points="${pts[0].split(',')[0]},${Y.marea + 96} ${pts.join(' ')} ${pts.at(-1).split(',')[0]},${Y.marea + 96}" fill="var(--agua)"/><polyline points="${pts.join(' ')}" fill="none" stroke="var(--barra)" stroke-width="2.5"/>`; else o += `<text x="8" y="${Y.marea + 60}">Sin mareas para este día</text>`;
    for (const e of ex.filter(e => e.t >= t0 && e.t < t1)) { const x = XT(e.t), alta = M.marea(e.t + 6e4, ex)?.sube === false; o += `<circle cx="${x}" cy="${YM(e.h)}" r="4" fill="var(--barra)"/><text x="${Math.min(W - 40, Math.max(40, x))}" y="${YM(e.h) + (alta ? -8 : -8)}" text-anchor="middle" class="neg">${hhmm(e.t)} · ${num(e.h, 1)} m</text>`; }
    for (const p of ef.periodos.filter(p => clave(p.t) === dias[E.dia].k)) o += `<path transform="translate(${XT(p.t) - 9} ${Y.marea + 86}) scale(.75)" d="M0 6q9-10 18 0q-9 10-18 0zM17 6l7-5v10z" fill="var(--ink)" opacity="${p.tipo === 'mayor' ? 1 : .5}"><title>Periodo solunar ${p.tipo}</title></path>`;
    hs.forEach((h, i) => { if (i % cada === 0) o += `<text x="${X(i)}" y="${Y.horas + 14}" text-anchor="middle" class="suave">${hhmm(h.t).slice(0, 2)}</text>`; });
    for (const [t, y] of [['Viento, km/h', Y.viento + 5], ['Olas, m', Y.ola - 2], ['Marea', Y.marea + 2]]) o += `<text x="4" y="${y}" class="rot">${t}</text>`;
    v.innerHTML = `<svg viewBox="0 0 ${W} 482" height="482" aria-hidden="true"><defs><pattern id="raya" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--bg)"/><rect width="3.5" height="7" fill="var(--linea)"/></pattern></defs>${o}</svg><div class="horas" role="group" aria-label="Elige una hora" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${hs.map(h => `<button type="button" data-h="${h.t}" class="${h.no ? 'veda' : nivel(h.r.n)}" aria-label="${hhmm(h.t)}, nota ${h.r.n}${h.no ? ', prohibido' : ''}"></button>`).join('')}</div>`;
    v.dataset.mejor = malo ? '' : `${de} ${b.m.horas.length}`;
    $('tabla').innerHTML = '<tr><th>Hora<th>Nota<th>Viento<th>Racha<th>Olas<th>Marea<th>Lluvia<th>Presión</tr>' + hs.map(h => `<tr><td>${hhmm(h.t)}<td>${h.no ? 'prohibido' : h.r.n}<td>${num(h.c.viento)} ${h.c.dir == null ? '' : rumbo(h.c.dir)}<td>${num(h.c.racha)} km/h<td>${num(h.c.ola, 1)} m<td>${h.c.marea ? `${num(h.c.marea.h, 1)} m, ${h.c.marea.sube ? 'sube' : 'baja'}` : 'sin dato'}<td>${num(h.c.lluvia, 1)} mm<td>${num(h.c.presion)}</tr>`).join('');
  }
  // Todo lo que depende de la hora elegida
  function pintaHora(s, b, hs) {
    const i = Math.max(0, hs.findIndex(h => h.t === E.hora)), h = hs[i], c = h.c, m = c.marea, f = M.fase(c.t), e = b.e, ef = efemerides(dias[E.dia].t0, s);
    $('t-sel')?.setAttribute('x', i * $('tira').clientWidth / hs.length);
    for (const x of $('tira').querySelectorAll('[data-h]')) x.setAttribute('aria-pressed', +x.dataset.h === h.t);
    const v = c.dir == null ? '' : M.vientoEn(c.dir, s.mira).split(',')[0], sol = ef.periodos.filter(p => clave(p.t) === dias[E.dia].k && p.tipo === 'mayor').map(p => hhmm(p.t)).join(' y ');
    const caja = (t, svg, a, d) => `<div><h3>${t}</h3>${svg}<p><strong>${a}</strong><br>${d}</p></div>`;
    $('relojes').innerHTML = [
      caja('Viento', B.rosa(c.dir, c.viento, s.mira), c.dir == null ? 'Sin dato' : `Del ${rumbo(c.dir)}, ${v}`, `Rachas de ${num(c.racha)} km/h`),
      caja('Marea', B.relojMarea(m), m ? `${m.sube ? 'Llena' : 'Vacía'} a las ${hhmm(m.sig.t)}` : 'Sin dato', calculada(s.puerto) ? 'Calculada por la app, no oficial' : c.coef ? `Coeficiente ${c.coef}` : ''),
      caja('Olas', B.ola(c.ola), c.ola == null ? 'Sin dato' : s.abrigo ? 'Zona abrigada' : `Cada ${num(c.periodo)} s`, c.olaDir == null || s.abrigo ? '' : `Vienen del ${rumbo(c.olaDir)}`),
      caja('Agua', B.termometro(c.agua, e.agua), c.agua == null ? 'Sin dato' : `${num(c.agua)} °C`, `En verde, lo que le gusta. Aire, ${num(c.tem)} °C`),
      caja('Presión', B.presion(hs.map(x => x.c.presion), i), c.dPresion == null ? 'Sin dato' : c.dPresion < -2 ? 'Bajando' : c.dPresion > 2 ? 'Subiendo' : 'Estable', 'Comparada con 6 horas antes'),
      caja('Luna', B.luna(f.x, 60), f.nombre, sol ? `Periodos fuertes: ${sol}` : '')
    ].join('');
    // escena
    const p = perfilDe(s), ex = (mareas[s.puerto] || []).filter(x => x.t >= hs[0].t - 7 * H && x.t < hs.at(-1).t + 7 * H).map(x => x.h), L = M.luna(c.t + H / 2, s.lat, s.lon), a = c.dir == null ? 0 : Math.cos((c.dir - s.mira) * Math.PI / 180);
    try {
      escena ||= Escena.crea($('escena'));
      escena.pon({ clave: s.id + E.dia + e.id, tipo: s.tipo === 'ria' ? 'arena' : s.tipo, max: ex.length ? Math.max(...ex) : 1, min: ex.length ? Math.min(...ex) : 0, ...p, lance: s.tipo === 'espigon' || s.tipo === 'roca' ? 60 : 90, marea: m?.h ?? .5, ola: c.ola ?? 0, periodo: c.periodo ?? 5, viento: c.viento ?? 0, cara: a, sol: c.sol, lunaAlt: L.alt, lunaX: Math.min(1, Math.max(0, .5 + L.H / Math.PI)), hora: horaDec(c.t), nubes: c.nubes ?? 0, lluvia: c.lluvia ?? 0, nota: h.r.n, pez: datoURL(B.pez(e.id, { w: 200 })), lunaSrc: datoURL(B.luna(f.x).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88"')) });
    } catch (err) { console.error(err); }
    $('escena').setAttribute('aria-label', `La orilla a las ${hhmm(c.t)}: marea a ${m ? num(m.h, 1) + ' m' : 'altura desconocida'}, olas de ${num(c.ola, 1)} m`);
    $('escena-pie').innerHTML = `<strong>${hhmm(c.t)}</strong> ${h.no ? 'Prohibido pescar a esta hora.' : `Nota ${h.r.n}.`} ${p.conFondo ? 'Fondo, marea y persona van a la misma escala.' : M.esRia(s) ? 'En la ría no hay dato de fondo fiable: el dibujo es orientativo.' : 'Cargando el fondo real…'}`;
    // por qué
    const r = h.r, ap = memo.get('l|' + e.id), ep = r.vedado ? 'En veda aquí este mes: no se puede coger.' : r.epoca >= .8 ? 'Plena temporada.' : r.epoca >= .5 ? 'Temporada media: resta algo de nota.' : 'Fuera de su mejor época: baja la nota.', lu = r.lugar >= .8 ? 'La zona le va bien.' : r.lugar >= .55 ? 'La zona es aceptable.' : 'No es su tipo de zona.';
    $('detalle').innerHTML = `<h3>${hhmm(h.t)}: ${r.n}, ${M.palabra(r.n)} para ${esc(minus(e.nombre))}</h3>${h.no ? '<p class="riesgo leve">A esta hora no se puede pescar desde la playa.</p>' : ''}<p>${ep} ${lu}${ap?.activo ? ' Ajustada con tu diario.' : ''}</p>${r.riesgo.nivel ? `<p class="riesgo leve">${esc(r.riesgo.motivos.join(' '))}</p>` : ''}<div class="factores">${[...r.f].sort((x, y) => y.peso - x.peso).map(q => `<div><span>${esc(q.txt.replace('.', ','))}</span><span class="pista"><i class="${nivel(q.v * 100)}" style="width:${Math.max(3, Math.round(q.v * 100))}%"></i></span></div>`).join('')}</div><p class="pie">Barra llena: justo lo que le gusta. Arriba, lo que más cuenta.</p>`;
  }
  function eligeHora(t) { if (t === E.hora) return; E.hora = t; const s = lugar(E.sitio), b = mejor(s, E.dia); if (b) pintaHora(s, b, horas(s, b.e, E.dia)); }
  function para() { if (pase) { clearInterval(pase); pase = null; } $('play').setAttribute('aria-pressed', 'false'); $('play').textContent = 'Ver pasar el día'; }
  function pasa() {
    if (pase) return para();
    const s = lugar(E.sitio), b = mejor(s, E.dia); if (!b) return; const hs = horas(s, b.e, E.dia); let i = 0; eligeHora(hs[0].t);
    $('play').setAttribute('aria-pressed', 'true'); $('play').textContent = 'Parar'; pase = setInterval(() => { if (++i >= hs.length) return para(); eligeHora(hs[i].t); }, 650);
  }

  // Fondo real delante de la zona, de EMODnet. Se suaviza porque viene a escalones de unos 115 m
  const perfiles = new Map(Object.entries(lee('fondos', {}))); let turnoP = 0;
  function perfilDe(s) {
    const p = perfiles.get(s.lat + ',' + s.lon), piedra = s.tipo === 'espigon' || s.tipo === 'roca';
    if (!p || M.esRia(s)) { const g = s.tipo === 'ria' ? [0, 1.5, 3, 4, 4.5, 5] : piedra ? [2, 3.5, 4.5, 5, 5.5, 6] : [0, 1, 1.8, 2.5, 3.2, 4]; return { perfil: g, paso: 50, hondo: g.at(-1), conFondo: false }; }
    const paso = 800 / p.length, todo = p.map(x => Math.max(0, -(x ?? 0))), ini = piedra ? Math.max(0, todo.findIndex(d => d >= 1)) : 0, z = todo.slice(ini), k = Math.max(1, Math.round(50 / paso)), n = Math.ceil(300 / paso);
    const r = Array.from({ length: n + 1 }, (_, i) => { let a = 0, c = 0; for (let j = i - k; j <= i + k; j++) { const v = j < 0 ? (piedra ? z[0] : 0) : z[Math.min(z.length - 1, j)]; a += v; c++; } return a / c; });
    if (!piedra) for (let i = 0; i * paso < 70; i++) r[i] *= i * paso / 70; return { perfil: r, paso, hondo: Math.max(2, r[Math.min(n, Math.round(250 / paso))]), conFondo: true };
  }
  async function pideFondo(s) {
    const mio = ++turnoP, k = s.lat + ',' + s.lon; if (M.esRia(s) || perfiles.has(k)) return;
    await pausa(350); if (mio !== turnoP) return; // no pedir mientras se va pasando de zona
    const [a, b] = M.mueve(s.lat, s.lon, s.mira, 800);
    try { const j = await pide(`https://rest.emodnet-bathymetry.eu/depth_profile?geom=LINESTRING(${s.lon}%20${s.lat},${b.toFixed(5)}%20${a.toFixed(5)})`, 3), q = Math.max(1, Math.floor(j.length / 80)); perfiles.set(k, j.filter((_, i) => i % q === 0).map(x => x == null ? null : +x.toFixed(1))); pon('fondos', Object.fromEntries(perfiles)); }
    catch { if (mio === turnoP) $('escena-pie').textContent = 'No se pudo cargar el fondo: el dibujo es orientativo.'; return; }
    if (mio === turnoP && E.vista === 'dia' && E.sitio === s.id) { const z = mejor(s, E.dia); if (z) pintaHora(s, z, horas(s, z.e, E.dia)); pintaFicha(s, z); }
  }
  function pintaFicha(s, b) {
    const c = b?.m.horas[Math.floor(b.m.horas.length / 2)].c, v = c && c.dir != null && M.vientoEn(c.dir, s.mira), p = perfilDe(s), a100 = p.conFondo ? p.perfil[Math.min(p.perfil.length - 1, Math.round(100 / p.paso))] : null, prot = PROTEGIDOS.filter(x => x.zonas.includes(s.igual || s.id));
    const vt = !c || c.viento == null ? null : c.viento < 12 ? 'Flojo, no molesta' : v === 'de cara' ? (c.viento > 25 ? 'De cara y fuerte: cuesta lanzar. Usa más plomo o busca una zona abrigada' : 'De cara: mueve la orilla') : v === 'de espalda' ? 'De espalda: ayuda a lanzar y aplana la mar' : `${mayus(v)}: hace barriga en el hilo. Clava bien el plomo y lanza algo contra el viento`;
    const pi = s.tipo === 'espigon' || s.tipo === 'roca';
    $('ficha').innerHTML = '<dl>' + [['Cómo es', s.fondo || 'Punto guardado por ti'], M.esRia(s) ? ['Marea', `Lanzando a la ría, mejor bajando${s.corriente ? '. Con coeficiente alto la corriente arrastra: mejor mareas pequeñas' : ''}`] : M.esPlaya(s) && ['Marea', 'Lanzando a la playa, mejor las últimas horas de subida y la pleamar'], s.peces && ['Capturas contadas', mayus(s.peces.map(x => minus(especie(x).nombre)).join(', '))], a100 != null && ['Fondo', `${a100 < .3 ? 'Con la marea más baja, a 100 m se queda casi en seco' : `A 100 m de ${pi ? 'la piedra' : 'la orilla'}, unos ${num(a100, 1)} m con la marea más baja`}. Es una referencia gruesa`], vt && ['Viento', vt], s.acceso && ['Llegar', s.acceso], s.notaHorario && ['Horario', s.notaHorario], ...prot.map(x => ['Ojo', x.que + (x.seguro ? '' : '. Dato por confirmar')])].filter(Boolean).map(([a, d]) => `<dt>${a}</dt><dd>${esc(d)}.</dd>`).join('').replaceAll('..<', '.<') + '</dl>' + `<div class="quien"><h3>Lo que mejor pinta aquí</h3>${aqui(s).map(e => ({ e, q: mejorDe(s, e, E.dia) })).filter(x => x.q).sort((x, y) => y.q.m.media - x.q.m.media).slice(0, 6).map(({ e, q }) => `<button type="button" data-pez="${e.id}">${B.pez(e.id)}<span>${esc(e.nombre)}</span><b class="${nivel(Math.round(q.m.media))}">${Math.round(q.m.media)}</b></button>`).join('')}</div>` + (s.camara ? `<p><a href="${esc(s.camara)}" target="_blank" rel="noopener">Ver el mar en directo</a></p>` : '');
  }

  // Lo que dicen otros modelos para el mejor tramo y, hoy, lo que mide la boya más cercana
  const comp = new Map(), boyas = new Map(); let turnoX = 0, turnoF = 0;
  const BOYAS = [[2342, 'del Golfo de Cádiz', 36.489, -6.963], [1500, 'de Tarifa', 36.002, -5.592], [1504, 'de Punta Carnero, en Algeciras', 36.07, -5.42], [1514, 'de Málaga', 36.639, -4.441], [2548, 'de Cabo de Gata', 36.570, -2.340]];
  const compara = s => { if (!comp.has(s.id)) comp.set(s.id, Promise.all(M.urlCompara(s).map(u => pide(u, 2).then(j => j.hourly).catch(() => null)))); return comp.get(s.id); };
  function boya(s) {
    const [id, n, la, lo] = BOYAS.map(x => [...x, M.metros(s.lat, s.lon, x[2], x[3])]).sort((a, b) => a[4] - b[4])[0], km = M.metros(s.lat, s.lon, la, lo) / 1000;
    if (!boyas.has(id)) boyas.set(id, pide(`https://portus.puertos.es/portussvr/api/lastData/station/${id}?locale=es`, 2, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '["WAVE","WIND","WATER_TEMP"]' }).then(j => {
      const v = (...ks) => { for (const k of ks) { const d = j.datos.find(x => x.nombreColumna === k && !x.averia); if (d && Number.isFinite(+d.valor)) return d.valor / d.factor; } return null; };
      return { t: Date.parse(j.fecha.slice(0, 19).replace(' ', 'T') + 'Z'), ola: v('hm0'), per: v('tm02'), viento: v('vv_md'), agua: v('ts2', 'ts') };
    }).catch(() => null));
    return boyas.get(id).then(y => y && { ...y, n, km });
  }
  async function pintaExtra(s, b) {
    const v = $('extra'), mio = ++turnoX, dia = E.dia;
    await pausa(350); if (mio !== turnoX) return;
    const [[w, o], y] = await Promise.all([compara(s), dia === 0 ? boya(s) : null]); if (mio !== turnoX || !v.isConnected) return;
    const hs = b.m.horas.map(h => h.t), cv = w && M.contraste(w, hs), co = o && !s.abrigo && M.contraste(o, hs), t = [];
    if (cv) {
      const no = cv.max - cv.min > 12 || (co && co.max - co.min > .5);
      t.push(`${no ? 'Las previsiones no se ponen de acuerdo' : 'Las previsiones coinciden bastante'} a esa hora: viento de ${num(cv.min)} a ${num(cv.max)} km/h${co ? ` y olas de ${num(co.min, 1)} a ${num(co.max, 1)} m` : ''}, según el modelo.${no ? ' Vuelve a mirarlo antes de salir.' : ''}`);
    } else if (dia > 2) t.push(v.textContent);
    if (y && y.ola != null && Date.now() - y.t < 4 * H) t.push(`Medido a las ${hhmm(y.t)} en la boya ${y.n}, a ${num(y.km)} km: olas de ${num(y.ola, 1)} m${y.per == null ? '' : ` cada ${num(y.per)} s`}${y.viento == null ? '' : `, viento de ${num(y.viento * 3.6)} km/h`}${y.agua == null ? '' : ` y agua a ${num(y.agua)} °C`}.`);
    v.innerHTML = t.map(esc).join('<br>');
  }
  async function fotos(s) {
    const k = 'fotos-' + s.id, c = lee(k, null); if (c && Date.now() - c.t < 12 * H) return c.l;
    try { const l = M.leeFotos(await pide(M.buscaFotos(Date.now(), s)[0], 2, M.buscaFotos(Date.now(), s)[1])); pon(k, { t: Date.now(), l }); return l; } catch (e) { if (c) return c.l; throw e; }
  }
  async function pintaFoto(s) {
    const v = $('foto'); if (v.dataset.s === s.id) return; // ya está la de esta zona
    const mio = ++turnoF; v.dataset.s = s.id; v.innerHTML = ''; $('foto-pie').textContent = 'Buscando fotos sin nubes…'; $('foto-dias').innerHTML = '';
    await pausa(350); if (mio !== turnoF) return;
    try {
      const l = await Promise.all(M.fotosDe(await fotos(s), s).map(async f => ({ ...f, m: await extremos(s.puerto, mesDe(f.t)).then(x => M.marea(f.t, x)).catch(() => null) })));
      if (mio !== turnoF) return;
      if (!l.length) { $('foto-pie').textContent = 'No hay fotos sin nubes de los últimos dos meses.'; return; }
      const baja = M.pesoMarea(s) > 8 && l.filter(f => f.m).sort((a, b) => a.m.h - b.m.h)[0], ver = l.slice(0, 3); if (baja && !ver.includes(baja)) ver.push(baja);
      const pon1 = f => {
        const i = new Image(); i.alt = `${s.nombre} desde el satélite el ${diaMesL(f.t)}`; i.width = 1000; i.height = 560;
        i.onerror = () => { if (v.contains(i)) { v.innerHTML = ''; $('foto-pie').textContent = 'No se pudo cargar la foto.'; } }; i.src = M.urlFoto(f.id, s); v.replaceChildren(i, document.createElement('span'));
        $('foto-pie').textContent = `Foto del ${diaMesL(f.t)} a las ${hhmm(f.t)}${f.m ? `, con la marea a ${num(f.m.h, 1)} m y ${f.m.sube ? 'subiendo' : 'bajando'}` : ''}. Abarca 5 km de costa; el círculo es tu zona.`;
        $('foto-dias').innerHTML = ver.map((x, n) => `<button type="button" data-f="${n}" aria-pressed="${x === f}">${diaMes(x.t)}${x === baja ? ', la marea más baja' : ''}</button>`).join('');
      };
      $('foto-dias').onclick = e => { const q = e.target.closest('[data-f]'); if (q) pon1(ver[+q.dataset.f]); };
      pon1(ver[0]);
    } catch { if (mio === turnoF) { $('foto-pie').textContent = 'No se pudieron buscar las fotos.'; delete v.dataset.s; } }
  }

  // ---------- Mapa ----------
  const COSTA = [[35.95, -7.45], [37.42, -1.6]], cajaDe = l => L.latLngBounds(l.map(s => [s.lat, s.lon])).pad(.12);
  function creaMapa() {
    if (mapa) return; if (!window.L) { $('mapa').textContent = 'No se pudo cargar el mapa.'; return; }
    mapa = L.map('mapa', { scrollWheelZoom: false, zoomSnap: .5 }).fitBounds(COSTA);
    const ign = (u, l) => L.tileLayer(`https://www.ign.es/wmts/${u}?service=WMTS&request=GetTile&version=1.0.0&layer=${l}&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}`, { maxZoom: 19, attribution: '© IGN' });
    const base = ign('ign-base', 'IGNBaseTodo'), foto = ign('pnoa-ma', 'OI.OrthoimageCoverage');
    const emo = (layers, mas) => L.tileLayer.wms('https://ows.emodnet-bathymetry.eu/wms', { layers, format: 'image/png', transparent: true, version: '1.3.0', attribution: 'EMODnet', ...mas });
    const prof = L.layerGroup([emo('emodnet:mean', { sld_body: Datos.ESTILO_FONDO, opacity: .85 }), emo('emodnet:contours')]);
    base.addTo(mapa); prof.addTo(mapa);
    L.control.layers({ Mapa: base, Satélite: foto }, { Profundidad: prof }).addTo(mapa);
    mapa.on('zoomend', () => { if (prev && E.vista === 'mapa') pintaMarcas(); });
    mapa.on('click', async e => {
      const { lat, lng } = e.latlng, d = document.createElement('div'), t = document.createElement('div'), i = document.createElement('input'), b = document.createElement('button');
      t.textContent = 'Mirando el fondo…'; i.placeholder = 'Nombre del punto'; i.maxLength = 40; i.id = 'punto-nombre'; b.textContent = 'Guardar como punto mío'; b.type = 'button';
      d.append(t, i, b); L.popup().setLatLng(e.latlng).setContent(d).openOn(mapa);
      b.onclick = () => {
        const c = SITIOS.reduce((a, s) => M.metros(lat, lng, s.lat, s.lon) < M.metros(lat, lng, a.lat, a.lon) ? s : a);
        if (M.metros(lat, lng, c.lat, c.lon) > 25000) { t.textContent = 'Está a más de 25 km de las zonas de la app: no tendría mareas fiables.'; return; }
        const p = { id: 'mio-' + Date.now(), prov: 'mios', nombre: i.value.trim() || 'Mi punto', lat: +lat.toFixed(5), lon: +lng.toFixed(5), mira: c.mira, tipo: c.tipo, puerto: c.puerto, abrigo: c.abrigo, horario: c.horario, inunda: c.inunda, lado: c.lado, corriente: c.corriente, veda: c.veda, notaHorario: c.notaHorario, igual: c.id, fondo: `Punto tuyo; toma la orientación y el tipo de ${c.nombre}` };
        puntos.push(p); pon('puntos', puntos); E.sitio = p.id; E.hora = null; mapa.closePopup(); opciones(); $('aviso').className = ''; $('aviso').textContent = 'Cargando la previsión de tu punto…'; carga();
      };
      try { const j = await pide(`https://rest.emodnet-bathymetry.eu/depth_sample?geom=POINT(${lng.toFixed(5)}%20${lat.toFixed(5)})`, 2); t.textContent = j?.avg == null ? 'Sin dato de fondo aquí.' : j.avg < 0 ? `Unos ${num(-j.avg, 1)} m de fondo en marea muy baja.` : 'Tierra, o zona que queda en seco.'; }
      catch { t.textContent = 'No se pudo leer el fondo.'; }
    });
  }
  const delFiltro = rk => rk.filter(q => E.prov === 'todas' || q.s.prov === E.prov);
  function pintaMarcas() {
    if (!mapa) return; marcas.forEach(m => m.remove()); marcas = [];
    const rk = ranking(E.dia), lejos = mapa.getZoom() < 9.5;
    rk.forEach(({ s, b }, i) => { // de lejos, solo puntos de color; de cerca, la nota
      const sel = s.id === E.sitio, n = Math.round(b.m.media), t = lejos ? (sel ? 22 : 15) : sel ? 40 : 32;
      marcas.push(L.marker([s.lat, s.lon], { icon: L.divIcon({ className: `marca ${b.cerrada ? 'no' : nivel(n)}${sel ? ' sel' : ''}${lejos ? ' punto' : ''}`, html: lejos ? '' : b.cerrada ? '–' : String(n), iconSize: [t, t] }), title: `${s.nombre}: ${b.cerrada ? 'cerrada' : n}`, alt: s.nombre, zIndexOffset: sel ? 1000 : 300 - i }).on('click', () => elige(s.id)).addTo(mapa));
    });
    if (lejos) for (const [p, n] of PROVINCIAS) { // la mejor de cada provincia
      const q = rk.find(x => x.s.prov === p && !x.b.cerrada), l = SITIOS.filter(s => s.prov === p); if (!q || !l.length) continue; const c = [Math.max(...l.map(s => s.lat)), l.reduce((a, s) => a + s.lon / l.length, 0)], v = Math.round(q.b.m.media);
      marcas.push(L.marker(innerWidth < 700 && p in ROTULO ? ROTULO[p] : [c[0] + .17, c[1] + (p === 'cadiz' ? .3 : p === 'almeria' ? -.1 : 0)], { icon: L.divIcon({ className: 'prov', html: `<span>${n}<b class="${nivel(v)}">${v}</b></span>`, iconSize: [0, 0] }), title: `Ver ${n}`, alt: n, zIndexOffset: 2000 }).on('click', () => filtra(p)).addTo(mapa));
    }
  }
  // En pantallas estrechas las provincias quedan tan juntas que hay que alternar los rótulos entre tierra y mar
  const ROTULO = { huelva: [37.75, -6.75], cadiz: [35.75, -7.1], malaga: [35.55, -4.55], granada: [37.35, -3.7], almeria: [36, -2.05] };
  function filtra(p) { E.prov = p; pon('prov', p); if (mapa) p === 'todas' ? mapa.fitBounds(COSTA) : mapa.fitBounds(cajaDe(lugares().filter(s => s.prov === p))); pinta(); }
  const fila = (a, t, sub, m, sel, cerrada, dib = '') => `<button type="button" ${a} aria-pressed="${sel}">${dib}<span>${esc(t)}<small>${cerrada ? 'No se puede pescar ese día' : esc(sub)}</small></span><span class="pista">${cerrada ? '' : `<i class="${nivel(Math.round(m.media))}" style="width:${Math.round(m.media)}%"></i>`}</span><b>${cerrada ? '–' : Math.round(m.media)}</b></button>`;
  function pintaMapa(s) {
    pintaMarcas(); const rk = delFiltro(ranking(E.dia));
    $('provs').innerHTML = [['todas', 'Toda Andalucía'], ...PROVINCIAS, ...(puntos.length ? [['mios', 'Mis puntos']] : [])].map(([p, n]) => `<button type="button" data-prov="${p}" aria-pressed="${p === E.prov}">${n}</button>`).join('');
    $('ranking').innerHTML = rk.slice(0, 12).map(q => fila(`data-s="${esc(q.s.id)}"`, q.s.nombre, `${q.b.e.nombre}, ${tramoTxt(q.b.m)}`, q.b.m, q.s.id === s.id, q.b.cerrada, B.pez(q.b.e.id))).join('') + (rk.length > 12 ? `<details><summary>Ver las otras ${rk.length - 12}</summary>${rk.slice(12).map(q => fila(`data-s="${esc(q.s.id)}"`, q.s.nombre, `${q.b.e.nombre}, ${tramoTxt(q.b.m)}`, q.b.m, q.s.id === s.id, q.b.cerrada, B.pez(q.b.e.id))).join('')}</details>` : '') + `<p><button type="button" data-v="dia">Ver ${esc(s.nombre)}</button></p>`;
  }

  // ---------- Semana y calendario ----------
  let turnoM = 0;
  function pintaSemana(s) {
    const q = dias.map((_, i) => mejor(s, i));
    $('calor-pie').textContent = `${s.nombre}. Cada fila es un día y cada cuadro una hora, para el pez que mejor esté${E.esp === 'auto' ? '' : ` (${especie(E.esp).nombre})`}. Toca una hora para verla.`;
    $('calor').innerHTML = `<div class="ejes"><span></span>${Array.from({ length: 24 }, (_, h) => `<span>${h % 3 ? '' : h}</span>`).join('')}<span></span></div>` + dias.map((x, i) => {
      const b = q[i]; if (!b) return ''; const hs = horas(s, b.e, i), g = Array(24).fill(null); hs.forEach(h => { g[Math.floor(horaDec(h.t))] = h; });
      return `<div class="dia"><button type="button" data-d="${i}" data-v="dia" class="quien-dia"><b>${esc(nombreDia(i))} ${diaNum(x.t0)}</b><small>${esc(b.e.nombre)}</small></button>${g.map((h, k) => h ? `<button type="button" data-ir="${i}|${h.t}" class="c ${h.no ? 'veda' : nivel(h.r.n)}${h.t + H <= Date.now() ? ' pasada' : ''}${b.m.horas.some(m => m.t === h.t) && !b.cerrada ? ' top' : ''}" aria-label="${esc(nombreDia(i))} a las ${k}, nota ${h.r.n}${h.no ? ', prohibido' : ''}"></button>` : '<span></span>').join('')}<b class="${b.cerrada ? 'no' : nivel(Math.round(b.m.media))}">${b.cerrada ? '–' : Math.round(b.m.media)}</b></div>`;
    }).join('');
    pintaMes(s);
  }
  async function pintaMes(s) {
    const mio = ++turnoM, h = new Date(), y = h.getFullYear(), m = h.getMonth() + E.mes, a = new Date(Date.UTC(y, m, 1)), Y = a.getUTCFullYear(), N = a.getUTCMonth(), n = new Date(Date.UTC(Y, N + 1, 0)).getUTCDate(), ym = d => { const f = new Date(Date.UTC(Y, N + d, 1)); return `${f.getUTCFullYear()}${String(f.getUTCMonth() + 1).padStart(2, '0')}`; };
    $('mes-t').textContent = `Mareas y luna, ${mesAno(Date.UTC(Y, N, 15))}`; $('mes-a').disabled = E.mes <= -1; $('mes-s').disabled = E.mes >= 12;
    const junta = async p => { const l = []; for (const d of [-1, 0, 1]) { try { l.push(...await extremos(p, ym(d))); } catch { if (!d) throw Error('sin mes'); } } return l.sort((x, z) => x.t - z.t); };
    let c36, ex; try { [c36, ex] = await Promise.all([junta(36), junta(s.puerto)]); } catch { if (mio === turnoM) { $('mes').innerHTML = ''; $('mes-pie').textContent = 'No se pudieron cargar las mareas de ese mes.'; } return; } if (mio !== turnoM) return;
    $('mes-pie').textContent = `${s.nombre}. La barra azul es el coeficiente: cuanto más alta, más se mueve el agua.${calculada(s.puerto) ? ' Aquí la marea es muy pequeña y está calculada, no es la oficial.' : ''} Toca un día para ver sus horas.`;
    const hoy = clave(Date.now()), salta = (a.getUTCDay() + 6) % 7;
    $('mes').innerHTML = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span class="sem">${x}</span>`).join('') + '<span></span>'.repeat(salta) + Array.from({ length: n }, (_, i) => {
      const t = Date.UTC(Y, N, i + 1, 11), k = clave(t), co = M.coeficiente(t, c36), f = M.fase(t);
      return `<button type="button" data-mes="${t}" class="${k === hoy ? 'hoy' : ''}" aria-label="Día ${i + 1}, ${f.nombre}${co ? `, coeficiente ${co}` : ''}"><b>${i + 1}</b>${B.luna(f.x, 14)}<i style="height:${co ? Math.round((co - 20) / .95) : 0}%"></i><small>${co ?? ''}</small></button>`;
    }).join('');
    const dia = t => {
      const k = clave(t), l = ex.filter(x => clave(x.t) === k), ef = efemerides(t - 11 * H, s), f = M.fase(t);
      for (const b of $('mes').querySelectorAll('[data-mes]')) b.setAttribute('aria-pressed', +b.dataset.mes === t);
      $('mes-dia').innerHTML = `<div>${B.luna(f.x, 30)}</div><div><h3>${mayus(largo(t))}</h3><p>${l.map(x => `${M.marea(x.t + 6e4, ex)?.sube === false ? 'Llena' : 'Vacía'} a las <strong>${hhmm(x.t)}</strong> (${num(x.h, calculada(s.puerto) ? 2 : 1)} m)`).join(', ')}.</p><p>Sale el sol a las ${hhmm(ef.orto)} y se pone a las ${hhmm(ef.ocaso)}. ${f.nombre}, ${Math.round(f.luz * 100)} %. Periodos solunares fuertes: ${ef.periodos.filter(p => p.tipo === 'mayor' && clave(p.t) === k).map(p => hhmm(p.t)).join(' y ') || 'ninguno'}.</p></div>`;
    };
    $('mes').onclick = e => { const b = e.target.closest('[data-mes]'); if (b) dia(+b.dataset.mes); };
    dia(E.mes === 0 ? Date.UTC(Y, N, +hoy.slice(8), 11) : Date.UTC(Y, N, 1, 11));
  }

  // ---------- Peces ----------
  const MESES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  function pintaPeces(s, b) {
    const mar = M.marDe(s), l = aqui(s).map(e => ({ e, q: mejorDe(s, e, E.dia) })).sort((x, y) => (y.q?.m.media ?? 0) - (x.q?.m.media ?? 0)), mes = +clave(Date.now()).slice(5, 7) - 1;
    if (!l.some(x => x.e.id === E.pez)) E.pez = (E.esp !== 'auto' && l.some(x => x.e.id === E.esp) ? E.esp : l[0]?.e.id);
    $('peces-pie').textContent = `${s.nombre}, ${minus(largo(dias[E.dia].t0))}. Las doce casillas son los meses: verde, su época.`;
    $('peces').innerHTML = l.map(({ e, q }) => `<button type="button" data-pez="${e.id}" aria-pressed="${e.id === E.pez}">${B.pez(e.id)}<span><strong>${esc(e.nombre)}</strong>${q ? `<b class="${q.cerrada ? 'no' : nivel(Math.round(q.m.media))}">${q.cerrada ? '–' : Math.round(q.m.media)}</b>` : ''}</span><span class="meses">${e.meses.map((v, i) => `<i class="${v >= .8 ? 'n4' : v >= .55 ? 'n3' : v >= .35 ? 'n2' : 'n0'}${i === mes ? ' ya' : ''}">${MESES[i]}</i>`).join('')}</span></button>`).join('');
    const e = especie(E.pez), q = l.find(x => x.e.id === E.pez)?.q, talla = e.talla?.[mar], c = q?.m.horas[Math.floor(q.m.horas.length / 2)];
    $('pez').innerHTML = `<div><h2>${esc(e.nombre)}</h2><div class="grande">${B.pez(e.id, { titulo: e.nombre })}</div>${q && !q.cerrada ? `<p>Su mejor rato ${minus(nombreDia(E.dia))} aquí es de <strong>${tramoTxt(q.m)}</strong>, con ${Math.round(q.m.media)} de 100 (${M.palabra(Math.round(q.m.media))}).</p>` : ''}<p><button type="button" data-solo="${e.id}">${E.esp === e.id ? 'Volver al pez que mejor esté' : `Puntuar solo ${esc(minus(e.nombre))}`}</button></p></div>
      <div><h3>Montaje</h3>${B.montaje(e.dibujo?.[s.tipo] || e.dibujo?.todo || 'corrido')}<dl>${[['Cebo', e.cebo], ['Montaje', e.montaje[s.tipo] || e.montaje.arena || e.montaje.espigon || e.montaje], ['Dónde lanzar', e.donde], e.norma && ['Ojo', e.norma]].filter(Boolean).map(([a, d]) => `<dt>${a}</dt><dd>${esc(d)}.</dd>`).join('').replaceAll('..<', '.<')}</dl><h3>Talla mínima en el ${mar === 'm' ? 'Mediterráneo' : 'Atlántico'}</h3>${talla ? B.regla(talla) + `<p>Por debajo de ${talla} cm, al agua.</p>` : '<p>La tabla de la Junta no le pone talla en este mar. Cuenta para el tope de 5 kg.</p>'}</div>`;
    pintaVideos(s, e);
  }
  function pintaVideos(s, e) {
    const de = s.igual || s.id, prov = x => lugares().find(z => z.id === x)?.prov, p = v => (v.s.includes(de) ? 5 : 0) + (v.s.some(x => prov(x) === s.prov) ? 2 : 0) + (v.e.includes(e.id) ? 3 : 0) + (v.fuera ? -1 : 0), l = Videos.filter(v => v.e.includes(e.id) || (v.s.includes(de) && !v.e.length)).sort((a, b) => p(b) - p(a) || (a.f < b.f ? 1 : -1)), otros = Videos.filter(v => v.s.includes(de) && !l.includes(v));
    const art = v => `<article><p>${esc(v.t)}</p><p class="pie">${v.s.length ? esc(v.s.map(x => lugar(x).nombre).join(' y ')) : v.fuera ? 'No dice en qué costa' : 'No dice la playa'}. Vídeo de ${esc(v.c)}, subido en ${mesAno(Date.parse(v.f + '-15'))}. <a href="https://www.youtube.com/watch?v=${v.id}&t=${v.m * 60}s" target="_blank" rel="noopener">Verlo${v.m ? ` en el minuto ${v.m}` : ''}</a></p></article>`;
    const mas = [...l.slice(4), ...otros];
    $('videos-pie').textContent = `${e.nombre}: primero los de esta zona y su provincia, si los hay. Son casos sueltos, no una estadística, y casi nadie sube los días en blanco.`;
    $('videos').innerHTML = (l.slice(0, 4).map(art).join('') || '<p>No he encontrado vídeos de este pez desde tierra en Andalucía.</p>') + (mas.length ? `<details><summary>Ver ${mas.length} más</summary>${mas.map(art).join('')}</details>` : '');
  }

  // ---------- Diario ----------
  const NOM = { crepusculo: 'Amanecer o anochecer', dia: 'De día', noche: 'De noche', sube: 'Marea subiendo', baja: 'Marea bajando' };
  function pintaDiario() {
    const a = ESPECIES.map(e => ({ e, a: M.aprende(salidas, e.id) })).filter(x => x.a.n);
    $('aprendido').innerHTML = a.map(({ e, a }) => a.activo
      ? `<p><strong>${e.nombre}</strong>, ${a.n} salidas. ${a.grupos.filter(g => g.n >= 3).map(g => `${esc(NOM[g.v] || lugar(g.v).nombre)}: capturas en ${g.si} de ${g.n}`).join('. ')}.</p>`
      : `<p><strong>${e.nombre}</strong>: ${a.n} de las ${M.MINIMO} salidas que hacen falta para empezar a ajustar la nota.</p>`).join('');
    $('salidas').innerHTML = (borrada ? '<article><p>Salida borrada.</p><button type="button" id="deshacer">Deshacer</button></article>' : '') + (salidas.length ? [...salidas].sort((x, y) => y.t - x.t).slice(0, 50).map(x => {
      const c = x.cond, z = lugares().find(s => s.id === x.sitio), en = minus(especie(x.especie)?.nombre || 'otro pez');
      return `<article>${B.pez(x.especie)}<p><strong>${esc(x.n ? `${x.n} de ${en}` : `En blanco (${en})`)}</strong>${x.talla ? `, la mayor de ${esc(x.talla)} cm` : ''}. ${esc(z?.nombre || 'Zona borrada')}, ${esc(fechaHora(x.t))}.<br><small>${c ? esc(`${NOM[c.luz]}, ${(NOM[c.marea] || 'sin marea').toLowerCase()}, olas ${num(c.ola, 1)} m, viento ${num(c.viento)} km/h, nota ${c.nota}`) : 'Sin condiciones: la fecha queda fuera de los últimos 7 días'}${x.cebo ? '. Cebo: ' + esc(x.cebo) : ''}${x.nota ? '. ' + esc(x.nota) : ''}</small></p><button type="button" data-borra="${esc(x.id)}">Borrar</button></article>`;
    }).join('') : '<p>Todavía no hay salidas.</p>');
  }
  function condiciones(t, s, e) {
    const p = prev?.s[s.id]; if (!p) return null;
    const i = p.t.findIndex(x => t >= x * 1000 && t < x * 1000 + H); if (i < 0) return null;
    const c = contexto(s, i, t); return { ...resumen(c, s), ola: c.ola, viento: c.viento, agua: c.agua, presion: c.presion, nota: M.nota(e, c, s).n };
  }
  const guardaDiario = () => { if (!pon('salidas', salidas)) { $('aviso').className = 'mal'; $('aviso').textContent = 'El navegador no deja guardar el diario. Haz una copia antes de cerrar.'; } memo.clear(); pintaDiario(); if (prev) pinta(); };
  $('form').onsubmit = ev => {
    ev.preventDefault();
    const t = $('f-cuando').value ? new Date($('f-cuando').value).getTime() : Date.now(), s = lugar($('f-zona').value), e = especie($('f-especie').value);
    if (t > Date.now() + 6e4) { $('f-cuando').setCustomValidity('Esa fecha aún no ha llegado'); $('f-cuando').reportValidity(); return; }
    salidas.push({ id: 's' + Date.now(), t, sitio: s.id, especie: e.id, n: Math.max(0, parseInt($('f-n').value) || 0), talla: parseInt($('f-talla').value) || null, cebo: $('f-cebo').value.trim(), nota: $('f-nota').value.trim(), cond: condiciones(t, s, e) });
    borrada = null; guardaDiario(); $('f-n').value = 0; for (const k of ['cuando', 'talla', 'nota']) $('f-' + k).value = '';
  };
  $('f-cuando').oninput = () => $('f-cuando').setCustomValidity('');
  $('salidas').onclick = ev => {
    const id = ev.target.dataset.borra;
    if (id) { borrada = salidas.find(x => x.id === id); salidas = salidas.filter(x => x.id !== id); guardaDiario(); }
    else if (ev.target.id === 'deshacer') { salidas.push(borrada); borrada = null; guardaDiario(); }
  };
  $('exporta').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'pesca-huelva', salidas, puntos }, null, 1)], { type: 'application/json' }));
    a.download = `diario-pesca-${clave(Date.now())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('importa').onchange = async ev => {
    try {
      const j = JSON.parse(await ev.target.files[0].text()); if (j.app !== 'pesca-huelva' || !Array.isArray(j.salidas)) throw 0;
      const une = (a, b) => [...a, ...b.filter(x => x && typeof x.id === 'string' && !a.some(y => y.id === x.id))];
      const np = une(puntos, (j.puntos || []).filter(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isFinite(p.mira) && ['arena', 'espigon', 'ria', 'roca'].includes(p.tipo) && SITIOS.some(s => s.puerto === p.puerto)).map(p => ({ ...p, prov: 'mios' })));
      salidas = une(salidas, j.salidas.filter(x => x && Number.isFinite(x.t) && Number.isFinite(x.n) && especie(x.especie)));
      const mas = np.length > puntos.length; puntos = np; pon('puntos', puntos); opciones(); pon('salidas', salidas); memo.clear(); pintaDiario();
      if (mas) carga(); else if (prev) pinta();
    } catch { $('aviso').className = 'mal'; $('aviso').textContent = 'Ese archivo no es una copia de este diario.'; }
    ev.target.value = '';
  };

  // ---------- Normas ----------
  const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function pintaNormas() {
    if ($('normas').children.length) return;
    $('normas').innerHTML = NORMAS.lista.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('enlaces').innerHTML = NORMAS.enlaces.map(([a, b]) => `<a href="${b}" target="_blank" rel="noopener">${a}</a>`).join('');
    $('normas-pie').textContent = `Resumen consultado en ${NORMAS.revisado}; puede haber cambiado. Manda el texto oficial.`;
    const MOV = { dolores: 'Viernes de Dolores', ramos: 'Domingo de Ramos', pascua: 'Domingo de Resurrección' }, fe = x => MOV[x] || `${x[1]} ${MES3[x[0] - 1]}`, cu = r => r.de[0] === 1 && r.a[0] === 12 ? 'Todo el año' : `Del ${fe(r.de)} al ${fe(r.a)}${r.santa ? ' y Semana Santa' : ''}${r.finde ? ', y fines de semana' : ''}`, no = r => r.no[0] <= 0 && r.no[1] >= 24 ? 'todo el día' : `de ${reloj(r.no[0])} a ${r.no[1] === 'ocaso' ? 'una hora antes de ponerse el sol' : reloj(r.no[1])}`;
    $('horarios').innerHTML = '<tr><th>Municipio<th>Prohibido desde la playa<th>De dónde sale</tr>' + Object.values(HORARIOS).map(h => `<tr><td><strong>${esc(h.muni)}</strong><td>${h.reglas.map(r => `${cu(r)}, ${no(r)}`).join('.<br>')}.${h.nota ? `<br><small>${esc(h.nota)}.</small>` : ''}<td>${h.seguro ? 'Norma municipal' : 'Guía o prensa, por confirmar'}${h.url ? `. <a href="${esc(h.url)}" target="_blank" rel="noopener">Ver</a>` : ''}</tr>`).join('');
    $('protegidos').innerHTML = '<dl>' + PROTEGIDOS.map(p => `<dt>${esc(p.sitio)}</dt><dd>${esc(p.que)}.${p.seguro ? '' : ' Dato por confirmar.'}${p.url ? ` <a href="${esc(p.url)}" target="_blank" rel="noopener">Fuente</a>` : ''}</dd>`).join('').replaceAll('..<', '.<').replaceAll('.. ', '. ') + '</dl>';
  }

  // ---------- Controles ----------
  $('vistas').innerHTML = VISTAS.map(([v, n, d]) => `<button type="button" data-v="${v}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${n}</button>`).join('');
  $('especie').onchange = e => { E.esp = e.target.value; E.hora = null; pon('esp', E.esp); para(); if (prev) pinta(); };
  $('zona').onchange = e => { if (prev) elige(e.target.value); };
  $('play').onclick = pasa; $('mes-a').onclick = () => { E.mes--; pintaMes(lugar(E.sitio)); }; $('mes-s').onclick = () => { E.mes++; pintaMes(lugar(E.sitio)); };
  const irA = v => { if (location.hash.slice(1) === v || (v === 'dia' && !location.hash)) { cambiaVista(v); } else location.hash = v; scrollTo(0, 0); };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.d) { E.dia = +d.d; E.hora = null; para(); if (!d.v) return prev && pinta(); }
    if (d.ir) { const [i, t] = d.ir.split('|').map(Number); E.dia = i; E.hora = t; return irA('dia'); }
    if (d.v) return irA(d.v);
    if (!prev) return;
    if (d.s) elige(d.s); else if (d.prov) filtra(d.prov);
    else if (d.pez) { E.pez = d.pez; if (E.vista === 'peces') { pinta(); if (innerWidth < 820) $('pez').scrollIntoView({ block: 'start' }); } else irA('peces'); }
    else if (d.solo) { E.esp = E.esp === d.solo ? 'auto' : d.solo; pon('esp', E.esp); pinta(); }
  });
  for (const ev of ['pointerover', 'focusin', 'click']) $('tira').addEventListener(ev, e => { const b = e.target.closest('[data-h]'); if (b && (ev !== 'pointerover' || (!pase && e.pointerType === 'mouse'))) { if (ev === 'click') para(); eligeHora(+b.dataset.h); } });
  $('tira').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || pase) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-h]'); if (b) eligeHora(+b.dataset.h); });
  $('gps').onclick = () => {
    const di = t => { $('aviso').className = ''; $('aviso').textContent = t; };
    if (!navigator.geolocation) return di('Este navegador no da la posición.');
    di('Buscando tu posición…');
    navigator.geolocation.getCurrentPosition(p => {
      const { latitude: a, longitude: o } = p.coords, c = lugares().reduce((x, s) => M.metros(a, o, s.lat, s.lon) < M.metros(a, o, x.lat, x.lon) ? s : x);
      di(`La zona más cercana es ${c.nombre}, a ${num(M.metros(a, o, c.lat, c.lon) / 1000, 1)} km en línea recta.`); if (prev) elige(c.id);
    }, () => di('No se pudo leer tu posición. Elige la zona en la lista.'), { timeout: 15000 });
  };
  let ancho = innerWidth; addEventListener('resize', () => { if (innerWidth !== ancho && prev) { ancho = innerWidth; pinta(); } });
  addEventListener('hashchange', () => cambiaVista(location.hash.slice(1)));
  // Al volver a la app tras un rato, refresca la previsión
  document.addEventListener('visibilitychange', () => { if (document.hidden) para(); else if (prev && Date.now() - prev.t > H) carga(); });
  opciones(); cambiaVista(location.hash.slice(1) || 'dia'); carga();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}
