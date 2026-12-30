// Todo lo que se dibuja: peces, iconos, relojes y montajes. Devuelve SVG en texto; no toca la página.
(function (g) {
  'use strict';
  const R = Math.PI / 180, n1 = x => (+x).toFixed(1);

  // ---------- Peces ----------
  // Mirando a la izquierda en un lienzo de 200 x 100. alto: grueso del cuerpo. lomo/panza: colores.
  const PECES = {
    dorada: { alto: 58, frente: .9, lomo: '#6d7f8c', panza: '#e8eef0', aleta: '#7d8d96', extra: ['banda', 'oido'] },
    lubina: { alto: 40, frente: .45, lomo: '#5f7480', panza: '#eef3f4', aleta: '#74868e', extra: ['linea', 'dosdorsales'] },
    baila: { alto: 42, frente: .5, lomo: '#6a7a7c', panza: '#eef2ee', aleta: '#78898a', extra: ['linea', 'motas', 'dosdorsales'] },
    sargo: { alto: 66, frente: .7, lomo: '#8d989c', panza: '#e9eeee', aleta: '#59646a', extra: ['franjas', 'colanegra'] },
    corvina: { alto: 46, frente: .5, lomo: '#8a8577', panza: '#ecebe4', aleta: '#a08c5d', extra: ['linea', 'dosdorsales', 'colaplana', 'bocaoro'] },
    herrera: { alto: 48, frente: .4, lomo: '#9c9f94', panza: '#f0f0ea', aleta: '#9a9c8e', extra: ['rayasfinas'] },
    anjova: { alto: 43, frente: .5, lomo: '#3f7480', panza: '#e6eff0', aleta: '#507d86', extra: ['dosdorsales', 'dientes', 'ahorquillada'] },
    oblada: { alto: 50, frente: .55, lomo: '#5d7391', panza: '#e6ecf2', aleta: '#667c96', extra: ['mancha', 'lineas'] },
    breca: { alto: 46, frente: .6, lomo: '#d5767a', panza: '#f9e4e0', aleta: '#d98186', extra: ['puntosazules'] },
    pargo: { alto: 58, frente: .85, lomo: '#c9645f', panza: '#f6dcd4', aleta: '#c56a62', extra: ['ahorquillada'] },
    salmonete: { alto: 38, frente: .95, lomo: '#cf4a3c', panza: '#f7cdb9', aleta: '#dd8b5a', extra: ['barbas', 'dosdorsales', 'rayaroja'] },
    lisa: { alto: 38, frente: .4, lomo: '#5f6f7b', panza: '#eef1f2', aleta: '#7c8a93', extra: ['lineas', 'dosdorsales'] },
    palometa: { alto: 52, frente: .6, lomo: '#5f93a8', panza: '#eef5f6', aleta: '#46707f', extra: ['ahorquillada', 'puntosfila', 'puntasnegras'] },
    jurel: { alto: 36, frente: .45, lomo: '#4f7a72', panza: '#e9f0ec', aleta: '#6f918a', extra: ['escudos', 'ahorquillada', 'oido', 'dosdorsales'] },
    espeton: { alto: 19, frente: .2, lomo: '#5d7680', panza: '#e9eff0', aleta: '#6a828b', extra: ['ahorquillada', 'dientes', 'dosdorsales'] },
    serviola: { alto: 46, frente: .55, lomo: '#5a7d92', panza: '#eef2f0', aleta: '#8e8a55', extra: ['bandaoro', 'ahorquillada'] },
    lenguado: { plano: true, lomo: '#8b7350', panza: '#a68d66', aleta: '#76603f' },
    congrio: { anguila: true, lomo: '#4d5459', panza: '#aeb4b5', aleta: '#3b4246' },
    choco: { choco: true, lomo: '#a07a52', panza: '#ead9c0', aleta: '#c9ab84' }
  };
  let serie = 0;
  function pez(id, o = {}) {
    const p = PECES[id] || PECES.dorada, k = 'p' + ++serie, u = `url(#${k})`, c = `url(#${k}c)`;
    const cab = (cuerpo, dentro) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"${o.w ? ` width="${o.w}" height="${o.w / 2}"` : ''}${o.titulo ? ` role="img" aria-label="${o.titulo}"` : ' aria-hidden="true"'}><defs><linearGradient id="${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.lomo}"/><stop offset=".45" stop-color="${p.lomo}" stop-opacity=".55"/><stop offset="1" stop-color="${p.panza}"/></linearGradient><clipPath id="${k}c"><path d="${cuerpo}"/></clipPath></defs>${dentro}</svg>`;
    const ojo = (x, y, r = 4.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4e7b4"/><circle cx="${x}" cy="${y}" r="${r * .58}" fill="#10191c"/><circle cx="${x - r * .2}" cy="${y - r * .25}" r="${r * .18}" fill="#fff"/>`;
    if (p.anguila) {
      const d = 'M8 50C16 38 34 38 50 44C78 54 98 30 128 34C156 38 168 58 192 56C172 70 152 58 128 54C102 50 84 72 50 64C30 60 12 62 8 50Z';
      return cab(d, `<path d="${d}" fill="${p.panza}"/><path d="${d}" fill="${u}"/><path d="M48 44C78 54 98 28 128 32C156 36 168 57 192 55" fill="none" stroke="${p.aleta}" stroke-width="4.5"/><path d="M42 56q9-6 12 3q-7 5-12-3z" fill="${p.aleta}"/>${ojo(22, 47, 4)}<path d="M9 52q9 4 20 2" stroke="#2b3134" stroke-width="1.6" fill="none"/>`);
    }
    if (p.plano) {
      const d = 'M10 54C20 26 70 22 110 28C142 32 160 44 170 50C160 60 142 72 110 76C70 80 22 78 10 54Z';
      return cab(d, `<path d="M18 50C30 14 90 14 168 46L168 56C90 90 30 88 18 58Z" fill="${p.aleta}" opacity=".75"/><path d="M166 50C178 38 188 36 193 38Q188 50 193 62C186 64 176 60 166 50Z" fill="${p.aleta}"/><path d="${d}" fill="${p.panza}"/><g clip-path="${c}">${[[50, 38, 7], [84, 60, 9], [112, 40, 8], [138, 56, 6], [70, 48, 5], [98, 70, 5], [34, 62, 4]].map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${p.lomo}" opacity=".6"/>`).join('')}</g><path d="M40 52H168" stroke="${p.aleta}" stroke-width="1.5"/>${ojo(24, 46, 3.6)}${ojo(31, 37, 3.6)}<path d="M11 55q8 4 13 1" stroke="#3b2f1c" stroke-width="1.6" fill="none"/>`);
    }
    if (p.choco) {
      const d = 'M66 50C66 26 100 20 134 26C164 32 180 44 182 50C180 56 164 68 134 74C100 80 66 74 66 50Z';
      return cab(d, `<path d="M64 50C70 14 150 10 190 50C150 90 70 86 64 50Z" fill="${p.aleta}" opacity=".7"/>${[[36, 6], [42, 12], [48, 16], [54, 13], [60, 8]].map(([y, x]) => `<path d="M62 ${y + 2}Q${40 - x / 2} ${y - 4} ${x} ${y + 3}Q${40 - x / 2} ${y + 6} 62 ${y + 7}Z" fill="${p.lomo}" opacity=".9"/>`).join('')}<path d="${d}" fill="${p.panza}"/><path d="${d}" fill="${u}"/><g clip-path="${c}" stroke="#6b4a2b" stroke-width="3" opacity=".45" fill="none">${[84, 100, 116, 132, 148, 164].map(x => `<path d="M${x} 20q9 14 0 28t0 30"/>`).join('')}</g><ellipse cx="58" cy="50" rx="15" ry="15" fill="${p.lomo}"/>${ojo(56, 46, 5.5)}<path d="M52 46q4 4 8 0" stroke="#10191c" stroke-width="2" fill="none"/>`);
    }
    const e = p.extra || [], a = p.alto / 2, y0 = 50 - a, y1 = 50 + a * .92, fx = 14 + 26 * (1 - p.frente), hk = e.includes('ahorquillada');
    const cuerpo = `M8 ${50 + a * .12}C${n1(fx * .7)} ${n1(50 - a * .55)} ${n1(fx + 14)} ${n1(y0 + 1)} ${n1(66)} ${n1(y0)}C104 ${n1(y0 + 1)} 136 ${n1(50 - a * .42)} 160 ${n1(50 - Math.max(3.5, a * .16))}L160 ${n1(50 + Math.max(3.5, a * .16))}C136 ${n1(50 + a * .5)} 106 ${n1(y1)} 70 ${n1(y1)}C36 ${n1(y1)} 18 ${n1(50 + a * .62)} 8 ${n1(50 + a * .12)}Z`;
    const cy = Math.max(17, a * .82), cola = e.includes('colaplana') ? `M157 46L186 ${50 - cy * .8}Q192 50 186 ${50 + cy * .8}L157 54Z` : hk ? `M156 46C168 42 180 ${50 - cy} 194 ${46 - cy}C186 ${50 - cy * .4} 178 47 175 50C178 53 186 ${50 + cy * .4} 194 ${54 + cy}C180 ${50 + cy} 168 58 156 54Z` : `M156 46C168 43 178 ${50 - cy} 190 ${49 - cy}C186 ${50 - cy * .4} 182 46 181 50C182 54 186 ${50 + cy * .4} 190 ${51 + cy}C178 ${50 + cy} 168 57 156 54Z`;
    const dorsal = e.includes('dosdorsales') ? `<path d="M62 ${y0 + 2}L70 ${y0 - 11}Q84 ${y0 - 8} 92 ${n1(y0 + 5)}Z" fill="${p.aleta}"/><path d="M98 ${n1(y0 + 6)}L104 ${n1(y0 - 4)}Q122 ${n1(y0 + 2)} 134 ${n1(50 - a * .42)}Z" fill="${p.aleta}"/>` : `<path d="M54 ${y0 + 2}L62 ${y0 - 9}Q98 ${y0 - 9} 132 ${n1(50 - a * .56)}L130 ${n1(50 - a * .36)}Z" fill="${p.aleta}"/>`;
    const ox = 26 + (1 - p.frente) * 3, oy = 50 - a * .22, d = [];
    if (e.includes('franjas')) for (const x of [58, 76, 94, 112, 130]) d.push(`<path d="M${x} 0q5 40 0 78" stroke="#3a4448" stroke-width="6" opacity=".55" fill="none"/>`);
    if (e.includes('rayasfinas')) for (let x = 40, i = 0; x < 158; x += 9, i++) d.push(`<path d="M${x} 0v${i % 2 ? 56 : 70}" stroke="#565b52" stroke-width="${i % 2 ? 1.8 : 3.4}" opacity=".7"/>`);
    if (e.includes('lineas')) for (let i = -2; i < 4; i++) d.push(`<path d="M44 ${n1(50 + i * a * .24)}Q100 ${n1(50 + i * a * .3)} 160 ${50 + i * 1.2}" stroke="#3b4a57" stroke-width="1.2" opacity=".5" fill="none"/>`);
    if (e.includes('linea')) d.push(`<path d="M46 ${n1(50 - a * .3)}Q100 ${n1(50 - a * .3)} 160 50" stroke="#33434b" stroke-width="1.4" opacity=".7" fill="none"/>`);
    if (e.includes('motas')) for (let i = 0; i < 26; i++) d.push(`<circle cx="${46 + (i * 37) % 104}" cy="${n1(50 - a * .82 + ((i * 53) % 100) / 100 * a * .95)}" r="1.9" fill="#22302f" opacity=".8"/>`);
    if (e.includes('puntosazules')) for (let i = 0; i < 18; i++) d.push(`<circle cx="${48 + (i * 41) % 90}" cy="${n1(50 - a * .75 + ((i * 47) % 100) / 100 * a * .8)}" r="1.5" fill="#3f7fd0"/>`);
    if (e.includes('puntosfila')) for (let i = 0; i < 5; i++) d.push(`<circle cx="${56 + i * 13}" cy="${n1(50 - a * .12)}" r="2.6" fill="#24404b"/>`);
    if (e.includes('escudos')) d.push(`<path d="M46 ${n1(50 - a * .3)}Q88 ${n1(50 - a * .35)} 100 50H160" stroke="#31544d" stroke-width="3" stroke-dasharray="3 1.6" fill="none"/>`);
    if (e.includes('bandaoro')) d.push(`<path d="M20 ${n1(50 - a * .1)}Q90 ${n1(50 - a * .3)} 162 50" stroke="#d8ad3a" stroke-width="5" opacity=".85" fill="none"/>`);
    if (e.includes('rayaroja')) d.push(`<path d="M34 50Q100 ${n1(50 - a * .2)} 160 50" stroke="#a52a22" stroke-width="4" opacity=".7" fill="none"/>`);
    if (e.includes('mancha')) d.push('<circle cx="150" cy="50" r="9" fill="#fff" opacity=".9"/><circle cx="150" cy="50" r="6.4" fill="#141c26"/>');
    if (e.includes('colanegra')) d.push('<path d="M145 30h9v40h-9z" fill="#1d2529" opacity=".85"/>');
    if (e.includes('banda')) d.push(`<path d="M${ox - 9} ${n1(50 - a * .98)}Q${ox - 3} ${n1(50 - a * .5)} ${ox - 7} ${n1(oy)}" stroke="#eab42c" stroke-width="6" fill="none"/>`);
    if (e.includes('oido')) d.push(`<ellipse cx="${id === 'jurel' ? 45 : 49}" cy="${n1(50 - a * .26)}" rx="${id === 'jurel' ? 3 : 5}" ry="${id === 'jurel' ? 3 : 7}" fill="#1b2529"/>`);
    return cab(cuerpo, `<path d="${cola}" fill="${p.aleta}"/>${e.includes('puntasnegras') ? `<path d="M194 ${46 - cy}L183 ${52 - cy}L187 ${58 - cy}ZM194 ${54 + cy}L183 ${48 + cy}L187 ${42 + cy}Z" fill="#14262d"/>` : ''}${dorsal}<path d="M104 ${n1(50 + a * .74)}L112 ${n1(y1 + 7)}Q126 ${n1(y1)} 136 ${n1(50 + a * .4)}Z" fill="${p.aleta}"/><path d="M62 ${n1(y1 - 2)}L72 ${n1(y1 + 9)}L80 ${n1(y1 - 3)}Z" fill="${p.aleta}"/><path d="${cuerpo}" fill="${p.panza}"/><path d="${cuerpo}" fill="${u}"/><g clip-path="${c}">${d.join('')}<path d="M44 ${n1(50 - a * .7)}Q53 50 43 ${n1(50 + a * .7)}" stroke="#23333a" stroke-width="1.6" opacity=".5" fill="none"/></g><path d="M54 ${n1(50 + a * .16)}Q72 ${n1(50 + a * .1)} 78 ${n1(50 + a * .42)}Q64 ${n1(50 + a * .5)} 54 ${n1(50 + a * .32)}Z" fill="${p.aleta}" opacity=".85"/>${ojo(ox, n1(oy), Math.min(5.2, a * .28))}<path d="M8 ${n1(50 + a * .14)}Q14 ${n1(50 + a * .26)} ${e.includes('dientes') ? 26 : 20} ${n1(50 + a * .2)}" stroke="${e.includes('bocaoro') ? '#c98a1c' : '#25343a'}" stroke-width="${e.includes('bocaoro') ? 2.6 : 1.6}" fill="none"/>${e.includes('barbas') ? '<path d="M18 64q2 12-5 16M22 65q5 11 0 17" stroke="#d98a62" stroke-width="1.8" fill="none"/>' : ''}`);
  }

  // ---------- Iconos del tiempo, 32 x 32 ----------
  function cielo(codigo, noche, nubes) {
    const sol = '<circle cx="VX" cy="VY" r="6.5" fill="#f6b21b"/><g stroke="#f6b21b" stroke-width="2.2" stroke-linecap="round">RAYOS</g>', lun = 'M20 6a10 10 0 1 0 7 15a9 9 0 0 1-7-15z';
    const astro = (x, y, r = 6.5) => noche ? `<path transform="translate(${x - 17} ${y - 16}) scale(${n1(r / 6.5)})" d="${lun}" fill="#c9d6ef"/>` : sol.replace('VX', x).replace('VY', y).replace('RAYOS', [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M${n1(x + Math.cos(a * R) * (r + 2.6))} ${n1(y + Math.sin(a * R) * (r + 2.6))}L${n1(x + Math.cos(a * R) * (r + 5))} ${n1(y + Math.sin(a * R) * (r + 5))}"/>`).join(''));
    const nube = (dy, c) => `<path transform="translate(0 ${dy})" d="M9 24a5.6 5.6 0 0 1-.4-11.2A7.6 7.6 0 0 1 23 11.6A6.2 6.2 0 0 1 23.4 24z" fill="${c}"/>`;
    const gota = '<path d="M11 25l-1.6 4M16.5 25l-1.6 4M22 25l-1.6 4" stroke="#2f86d6" stroke-width="2.2" stroke-linecap="round"/>';
    let d;
    if (codigo >= 95) d = nube(-3, '#7f8f9c') + '<path d="M17 19l-5 7h4l-2 5 6-8h-4l2-4z" fill="#f6b21b"/>';
    else if (codigo >= 51) d = (codigo >= 80 ? astro(22, 9, 5) : '') + nube(-2, codigo >= 61 && codigo < 80 ? '#8496a3' : '#a3b4bf') + gota;
    else if (codigo >= 45) d = nube(-4, '#b3c0c7') + '<path d="M7 24h18M10 28h13" stroke="#93a4ad" stroke-width="2.2" stroke-linecap="round"/>';
    else if (codigo === 3 || nubes > 80) d = nube(0, '#9fb0bb');
    else if (codigo === 2 || nubes > 35) d = astro(21, 11, 5.5) + nube(2, '#b9c8d1');
    else d = astro(16, 16);
    return `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
  }
  // Fase real de la luna. x: 0 nueva, .5 llena
  function luna(x, r = 20) {
    const k = Math.cos(2 * Math.PI * x), cre = x < .5, s = Math.abs(k) * r;
    // Hemisferio norte: creciendo se ilumina la derecha
    const barrido = cre ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    return `<svg viewBox="${-r - 2} ${-r - 2} ${2 * r + 4} ${2 * r + 4}" aria-hidden="true"><circle r="${r}" fill="#31454f"/><path d="M0 ${-r}A${r} ${r} 0 0 ${cre ? 1 : 0} 0 ${r}A${n1(s)} ${r} 0 0 ${barrido} 0 ${-r}Z" fill="#f3ecd2"/><circle r="${r}" fill="none" stroke="#8aa0a8" stroke-width="1"/></svg>`;
  }

  // ---------- Relojes ----------
  const P = (cx, cy, r, a) => [cx + r * Math.sin(a * R), cy - r * Math.cos(a * R)].map(n1).join(' ');
  const arco = (cx, cy, r, a, b) => `M${P(cx, cy, r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${P(cx, cy, r, b)}`;
  // Viento sobre tu orilla: medio círculo de mar y medio de tierra, girados como la costa real
  function rosa(dir, kmh, mira) {
    const v = kmh ?? 0, col = v < 15 ? 'var(--n4)' : v < 28 ? 'var(--n2)' : 'var(--n1)';
    return `<svg viewBox="0 0 160 160" aria-hidden="true"><g transform="rotate(${mira} 80 80)"><path d="M12 80A68 68 0 0 1 148 80Z" fill="var(--agua)"/><path d="M12 80A68 68 0 0 0 148 80Z" fill="var(--arena)"/><path d="M12 80H148" stroke="var(--bg)" stroke-width="3"/></g><circle cx="80" cy="80" r="68" fill="none" stroke="var(--linea)" stroke-width="2"/>${['N', 'E', 'S', 'O'].map((x, i) => { const [a, b] = P(80, 80, 57, i * 90).split(' '); return `<text x="${a}" y="${+b + 5}" text-anchor="middle" class="rumbo">${x}</text>`; }).join('')}${dir == null ? '' : `<g transform="rotate(${dir} 80 80)"><path d="M75 4H85V30H96L80 53L64 30H75Z" fill="${col}" stroke="var(--bg)" stroke-width="2.5" stroke-linejoin="round"/></g>`}<circle cx="80" cy="80" r="27" fill="var(--bg)"/><text x="80" y="86" text-anchor="middle" class="gordo">${kmh == null ? '–' : Math.round(kmh)}</text><text x="80" y="99" text-anchor="middle" class="fino">km/h</text></svg>`;
  }
  // Reloj de marea: arriba la pleamar, abajo la bajamar; sube por la izquierda y baja por la derecha
  function relojMarea(m) {
    const a = !m ? 0 : m.sube ? 180 + m.p * 180 : m.p * 180;
    return `<svg viewBox="0 0 160 160" aria-hidden="true"><path d="${arco(80, 80, 62, 184, 356)}" fill="none" stroke="var(--barra)" stroke-width="13"/><path d="${arco(80, 80, 62, 4, 176)}" fill="none" stroke="var(--linea)" stroke-width="13"/><text x="80" y="42" text-anchor="middle" class="fino">llena</text><text x="80" y="128" text-anchor="middle" class="fino">vacía</text>${m ? `<circle cx="${P(80, 80, 62, a).split(' ')[0]}" cy="${P(80, 80, 62, a).split(' ')[1]}" r="12" fill="var(--coral)" stroke="var(--bg)" stroke-width="4"/><text x="80" y="84" text-anchor="middle" class="gordo">${m.h.toFixed(1).replace('.', ',')} m</text><text x="80" y="101" text-anchor="middle" class="fino">${m.sube ? 'subiendo' : 'bajando'}</text>` : '<text x="80" y="86" text-anchor="middle" class="fino">sin dato</text>'}</svg>`;
  }
  // Termómetro con la franja que le gusta al pez
  function termometro(t, rango) {
    const Y = x => 118 - (Math.min(30, Math.max(8, x)) - 8) / 22 * 100;
    return `<svg viewBox="0 0 160 160" aria-hidden="true"><rect x="${70 - 26}" y="${n1(Y(rango[2]))}" width="18" height="${n1(Y(rango[1]) - Y(rango[2]))}" rx="4" fill="var(--n3)"/><rect x="69" y="12" width="22" height="120" rx="11" fill="var(--campo2)"/><circle cx="80" cy="134" r="19" fill="${t == null ? 'var(--linea)' : 'var(--coral)'}"/>${t == null ? '' : `<rect x="74" y="${n1(Y(t))}" width="12" height="${n1(134 - Y(t))}" rx="6" fill="var(--coral)"/>`}${[10, 15, 20, 25, 30].map(x => `<path d="M95 ${n1(Y(x))}h7" stroke="var(--suave)" stroke-width="2"/><text x="107" y="${n1(Y(x) + 4)}" class="fino">${x}</text>`).join('')}</svg>`;
  }
  // Ola a escala junto a una persona de 1,75 m
  function ola(h) {
    const e = 34, y = 132, a = Math.min(3.6, h ?? 0) * e, m = 1.75 * e;
    return `<svg viewBox="0 0 160 160" aria-hidden="true"><path d="M0 ${y}H160V150H0Z" fill="var(--arena)"/><path d="M52 ${y}C74 ${y} 82 ${n1(y - a)} 112 ${n1(y - a)}C126 ${n1(y - a)} 130 ${n1(y - a * .7)} 124 ${n1(y - a * .55)}C140 ${n1(y - a * .5)} 146 ${y} 160 ${y}Z" fill="var(--barra)"/><path d="M52 ${y}H160V141H52Z" fill="var(--barra)"/><g fill="var(--ink)"><circle cx="28" cy="${n1(y - m + 6)}" r="6"/><path d="M20 ${n1(y - m + 15)}q8-4 16 0l-1 21h-3v22h-3v-20h-2v20h-3v-22h-3z"/></g>${h == null ? '' : `<path d="M44 ${n1(y - a)}H112" stroke="var(--coral)" stroke-width="2" stroke-dasharray="4 4"/>`}<text x="150" y="24" text-anchor="end" class="gordo">${h == null ? '–' : h.toFixed(1).replace('.', ',') + ' m'}</text></svg>`;
  }
  // Presión de todo el día con el punto de la hora elegida
  function presion(serie, i) {
    const v = serie.filter(Number.isFinite); if (v.length < 2) return '<svg viewBox="0 0 160 160"></svg>';
    let a = Math.min(...v), b = Math.max(...v); if (b - a < 6) { const c = (a + b) / 2; a = c - 3; b = c + 3; }
    const X = k => 10 + k / (serie.length - 1) * 140, Y = x => 122 - (x - a) / (b - a) * 62, d = serie.map((x, k) => Number.isFinite(x) ? `${X(k).toFixed(1)},${Y(x).toFixed(1)}` : '').filter(Boolean).join(' ');
    return `<svg viewBox="0 0 160 160" aria-hidden="true"><polygon points="10,140 ${d} 150,140" fill="var(--campo2)"/><polyline points="${d}" fill="none" stroke="var(--barra)" stroke-width="3.5" stroke-linejoin="round"/>${Number.isFinite(serie[i]) ? `<circle cx="${n1(X(i))}" cy="${n1(Y(serie[i]))}" r="7" fill="var(--coral)" stroke="var(--bg)" stroke-width="3"/>` : ''}<text x="80" y="34" text-anchor="middle" class="gordo">${Number.isFinite(serie[i]) ? Math.round(serie[i]) : '–'}</text><text x="80" y="49" text-anchor="middle" class="fino">hPa</text></svg>`;
  }
  // Nota en grande
  function anillo(n, clase) {
    const L = 2 * Math.PI * 52; return `<svg viewBox="0 0 128 128" class="anillo ${clase}" aria-hidden="true"><circle cx="64" cy="64" r="60" fill="var(--bg)"/><circle cx="64" cy="64" r="52" fill="none" stroke="var(--campo2)" stroke-width="12"/><circle cx="64" cy="64" r="52" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-dasharray="${n1(L * n / 100)} ${n1(L)}" transform="rotate(-90 64 64)"/><text x="64" y="78" text-anchor="middle">${n}</text></svg>`;
  }
  const flecha = (dir, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${(dir + 180) % 360} 12 12)" d="M12 2L18.5 21L12 16.8L5.5 21Z" fill="${c}"/></svg>`;

  // ---------- Montajes ----------
  // tipo: corrido, fijo, boya o senuelo
  function montaje(tipo) {
    const t = (x, y, s, a = 'start') => `<text x="${x}" y="${y}" text-anchor="${a}" class="fino">${s}</text>`, L = 'stroke="var(--ink)" stroke-width="2" fill="none"', anz = (x, y) => `<path d="M${x} ${y}h9a7 7 0 1 1-7 8" stroke="var(--coral)" stroke-width="3" fill="none" stroke-linecap="round"/>`, em = (x, y) => `<circle cx="${x}" cy="${y}" r="4.5" fill="var(--barra)"/>`, plomo = (x, y) => `<path d="M${x} ${y}l8 6v18q-8 8-16 0v-18z" fill="var(--suave)"/>`;
    const d = {
      corrido: `<path d="M8 60H170" ${L}/>${plomo(96, 62)}<circle cx="96" cy="60" r="4" ${L}/>${t(96, 104, 'plomo que corre', 'middle')}${em(150, 60)}${t(150, 46, 'emerillón', 'middle')}<path d="M154 60C200 60 240 70 286 66" ${L}/>${t(222, 54, 'bajo largo', 'middle')}${anz(286, 66)}${t(304, 98, 'anzuelo', 'end')}${t(10, 46, 'línea')}`,
      fijo: `<path d="M8 40H292" ${L}/>${[70, 170].map(x => `${em(x, 40)}<path d="M${x} 44q14 22 34 30" ${L}/>${anz(x + 34, 74)}`).join('')}${plomo(290, 42)}${t(10, 28, 'línea')}${t(120, 106, 'anzuelos en ramales', 'middle')}${t(306, 88, 'plomo al final', 'end')}`,
      boya: `<path d="M8 22Q60 14 96 30" ${L}/><path d="M96 20v-10" stroke="var(--coral)" stroke-width="4"/><ellipse cx="96" cy="32" rx="9" ry="14" fill="var(--coral)"/><path d="M0 38H310" stroke="var(--barra)" stroke-width="2" stroke-dasharray="7 5"/><path d="M96 46V96" ${L}/><circle cx="96" cy="64" r="3.4" fill="var(--suave)"/><circle cx="96" cy="72" r="3.4" fill="var(--suave)"/>${anz(96, 94)}${t(114, 72, 'plomos pequeños')}${t(118, 106, 'anzuelo junto a la piedra')}${t(114, 26, 'boya')}`,
      senuelo: `<path d="M8 50H120" ${L}/>${em(122, 50)}<path d="M126 50H196" ${L}/>${t(10, 38, 'trenzado')}${t(160, 40, 'bajo', 'middle')}<path d="M196 50C212 36 252 36 270 48L286 38V64L270 54C252 66 212 64 196 50Z" fill="var(--coral)"/><circle cx="212" cy="48" r="3.6" fill="var(--bg)"/>${anz(222, 60)}${anz(256, 58)}${t(240, 100, 'señuelo', 'middle')}`
    };
    return `<svg viewBox="0 0 310 112" role="img" aria-label="Dibujo del montaje">${d[tipo] || d.corrido}</svg>`;
  }
  // Regla con la talla mínima
  function regla(cm, tope = 60) {
    return `<svg viewBox="0 0 300 40" aria-hidden="true"><rect x="0" y="14" width="300" height="20" rx="4" fill="var(--campo2)"/><rect x="0" y="14" width="${n1(cm / tope * 300)}" height="20" rx="4" fill="var(--n1)" opacity=".85"/>${Array.from({ length: tope / 5 + 1 }, (_, i) => `<path d="M${n1(i * 5 / tope * 300)} 34v-${i % 2 ? 6 : 10}" stroke="var(--ink)" stroke-width="1.5"/>`).join('')}<text x="${n1(Math.max(14, cm / tope * 300))}" y="10" text-anchor="middle" class="fino">${cm} cm</text></svg>`;
  }

  const D = { PECES, pez, cielo, luna, rosa, relojMarea, termometro, ola, presion, anillo, flecha, montaje, regla };
  if (typeof module !== 'undefined') module.exports = D; else g.Dibujos = D;
})(typeof window !== 'undefined' ? window : globalThis);
