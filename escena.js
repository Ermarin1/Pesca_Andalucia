// La orilla vista de lado, dibujada con los datos de la hora elegida. Alturas y fondo a la misma escala.
(function (g) {
  'use strict';
  const lim = (x, a, b) => Math.min(b, Math.max(a, x)), mez = (a, b, k) => a + (b - a) * k, { sin, cos, PI, abs, max, min, round } = Math;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgb = c => `rgb(${c.map(round).join(',')})`, mc = (a, b, k) => a.map((x, i) => mez(x, b[i], k));
  // altura del sol: cielo arriba, cielo abajo, luz del agua y de la arena (0 a 1)
  const CIELOS = [[-18, '#050d1f', '#12233f', .16], [-8, '#0d1d3d', '#3b3f6b', .28], [-3, '#24386a', '#d9805f', .5], [2, '#4d7bb0', '#f8b878', .75], [10, '#6fb2e0', '#d5ebf3', .95], [35, '#4aa3df', '#cdeaf6', 1]].map(([a, x, y, l]) => [a, hex(x), hex(y), l]);
  function cielo(alt) {
    let i = 0; while (i < CIELOS.length - 2 && alt > CIELOS[i + 1][0]) i++;
    const A = CIELOS[i], B = CIELOS[i + 1], k = lim((alt - A[0]) / (B[0] - A[0]), 0, 1); return { arriba: mc(A[1], B[1], k), abajo: mc(A[2], B[2], k), luz: mez(A[3], B[3], k) };
  }
  const ruido = i => { const x = sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

  function crea(lienzo) {
    const x = lienzo.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, D = 1, ver = true, a = null, o = null, fijo = null, pide = 0, antes = 0, fase = 0, fase2 = 0, tiempo = 0; const imgs = new Map();
    const NUM = ['marea', 'ola', 'periodo', 'viento', 'cara', 'sol', 'lunaAlt', 'lunaX', 'hora', 'nubes', 'lluvia', 'nota'];
    const imagen = src => { let i = imgs.get(src); if (!i) { i = new Image(); i.src = src; i.onload = () => { if (quieto) pinta(); }; imgs.set(src, i); } return i; };
    function mide() { const r = lienzo.getBoundingClientRect(); D = min(2, devicePixelRatio || 1); W = r.width; H = r.height; lienzo.width = round(W * D); lienzo.height = round(H * D); }

    // f: {tipo, max (pleamar mayor), perfil: [prof cada paso m], paso, lance, pez, lunaFase, ...NUM}
    function pinta() {
      if (!a || !W) return;
      const f = fijo, c = cielo(a.sol), gris = lim((a.nubes - 25) / 75, 0, 1) * .75, G = mc(hex('#1c2730'), hex('#aebdc6'), c.luz), T = mc(c.arriba, G, gris), B = mc(c.abajo, mc(G, [255, 255, 255], .25), gris * .8);
      x.setTransform(D, 0, 0, D, 0, 0);
      const suelo = H - 14, e = lim((H * .5) / (min(9, f.hondo) + f.max), 13, 30), Y0 = suelo - min(9, f.hondo) * e; // Y0: cero de mareas
      const x0 = W * (W < 600 ? .3 : .24), ancho = 250, X = m => x0 + m / ancho * (W - x0), Y = h => Y0 - h * e, ym = Y(a.marea);
      // cielo
      let q = x.createLinearGradient(0, 0, 0, Y0); q.addColorStop(0, rgb(T)); q.addColorStop(1, rgb(B)); x.fillStyle = q; x.fillRect(0, 0, W, H);
      const noche = lim((-a.sol - 4) / 8, 0, 1) * (1 - gris);
      if (noche > 0) for (let i = 0; i < 90; i++) { x.globalAlpha = noche * (.35 + .5 * ruido(i + 7)) * (.75 + .25 * sin(tiempo * 1.7 + i)); x.fillStyle = '#fff'; x.fillRect(ruido(i) * W, ruido(i + 300) * Y0 * .75, 1.6, 1.6); }
      x.globalAlpha = 1;
      const aire = Y0 - f.max * e - 16, alto = k => aire - lim(k, -8, 70) / 70 * (aire - 34);
      if (a.sol > -4) { const sx = mez(W * .3, W * .97, (a.hora - 6) / 15), sy = alto(a.sol), h = x.createRadialGradient(sx, sy, 6, sx, sy, 120); h.addColorStop(0, `rgba(255,236,170,${.75 * (1 - gris)})`); h.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = h; x.fillRect(0, 0, W, Y0); x.globalAlpha = 1 - gris * .75; x.fillStyle = a.sol < 6 ? '#ffb65c' : '#ffe08a'; x.beginPath(); x.arc(sx, sy, 17, 0, 7); x.fill(); x.globalAlpha = 1; }
      if (a.lunaAlt > -3) { const i = imagen(f.lunaSrc), lx = mez(W * .3, W * .97, a.lunaX), ly = alto(a.lunaAlt); x.globalAlpha = (1 - gris * .8) * mez(1, .4, lim((a.sol + 4) / 10, 0, 1)); if (i.complete && i.naturalWidth) x.drawImage(i, lx - 17, ly - 17, 34, 34); x.globalAlpha = 1; }
      // nubes
      const nn = round(a.nubes / 100 * 9); for (let i = 0; i < nn; i++) {
        const v = (a.cara >= 0 ? -1 : 1) * (2 + a.viento * .25), an = 70 + ruido(i + 40) * 110, cx = ((ruido(i + 11) * (W + 300) + tiempo * v * (.6 + ruido(i))) % (W + 300) + W + 300) % (W + 300) - 150, y = 26 + ruido(i + 21) * (aire * .62);
        x.fillStyle = rgb(mc(mc(T, B, .5), a.lluvia > .1 ? hex('#5c6a75') : [255, 255, 255], .42 * (.35 + c.luz * .65))); x.globalAlpha = .82; x.beginPath(); for (const [dx, dy, r] of [[-.34, .05, .17], [-.12, -.08, .23], [.13, -.03, .2], [.34, .06, .15]]) x.ellipse(cx + dx * an, y + dy * an, r * an, r * an * .72, 0, 0, 7); x.rect(cx - an * .4, y, an * .8, an * .13); x.fill(); x.globalAlpha = 1;
      }
      // agua: una capa de fondo y la buena delante
      const amp = max(1.1, a.ola * e / 2), lam = lim(a.periodo * 17, 46, 230), L = c.luz, agua1 = mc(hex('#0a2b3d'), hex('#5fb0c9'), L), agua2 = mc(hex('#06202f'), hex('#1f7fa6'), L), agua3 = mc(hex('#03121d'), hex('#0b4f73'), L);
      const cresta = (p, dir) => { const s = sin(p); return s > 0 ? s ** 1.5 : s * .75; };
      const sup = (px, k) => { const d = lim((px - x0) / (W * .22), .3, 1); return ym - amp * d * cresta(px / lam * 2 * PI + fase * (k ? 1 : .8) + (k ? 0 : 2)) - (k ? 0 : 5 + amp * .5) - .8 * sin(px / 17 + fase2); };
      const capa = (k, est) => { x.beginPath(); x.moveTo(-5, H); for (let px = -5; px <= W + 5; px += 5) x.lineTo(px, sup(px, k)); x.lineTo(W + 5, H); x.closePath(); x.fillStyle = est; x.fill(); };
      capa(0, rgb(mc(agua1, B, .3)));
      q = x.createLinearGradient(0, ym, 0, suelo); q.addColorStop(0, rgb(agua1)); q.addColorStop(.25, rgb(agua2)); q.addColorStop(1, rgb(agua3)); capa(1, q);
      x.strokeStyle = `rgba(255,255,255,${.35 + .4 * L})`; x.lineWidth = 1.6 + min(2.5, a.ola * 1.4); x.beginPath(); for (let px = x0 * .4; px <= W + 5; px += 5) { const y = sup(px, 1); px === x0 * .4 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke();
      // fondo y tierra
      const piedra = f.tipo === 'espigon' || f.tipo === 'roca', techo = f.max + (piedra ? 1.6 : 1.3), prof = m => { const i = lim(m / f.paso, 0, f.perfil.length - 1.001), j = Math.floor(i); return mez(f.perfil[j], f.perfil[j + 1] ?? f.perfil[j], i - j); };
      const arena = mc(hex('#1b2226'), hex('#e6cf9c'), .25 + L * .75), arenaH = mc(arena, agua2, .45), tierra = h => piedra ? -3 : techo - 0; // perfil de tierra
      const yt = px => piedra ? Y(techo) : Y(mez(techo, -prof(0), lim(px / x0, 0, 1) ** 1.25));
      q = x.createLinearGradient(0, Y(techo), 0, suelo); q.addColorStop(0, rgb(arena)); q.addColorStop(lim((ym - Y(techo)) / (suelo - Y(techo)), .02, .9), rgb(arena)); q.addColorStop(lim((ym - Y(techo)) / (suelo - Y(techo)) + .06, .05, .97), rgb(arenaH)); q.addColorStop(1, rgb(mc(arenaH, agua3, .4)));
      x.fillStyle = q; x.beginPath(); x.moveTo(-2, H + 2); if (piedra) x.lineTo(-2, Y(-prof(0))); else for (let px = -2; px <= x0; px += 6) x.lineTo(px, yt(px)); x.lineTo(x0, Y(-prof(0))); for (let m = 0; m <= ancho; m += 4) x.lineTo(X(m), min(H + 2, Y(-prof(m)))); x.lineTo(W + 2, H + 2); x.closePath(); x.fill();
      if (piedra) { // escollera
        const base = Y(-prof(8)) + 4, tz = max(11, e * .95); for (let y = base, fila = 0; y > Y(techo) + tz * .3; y -= tz * .72, fila++) for (let px = x0 + 10 - (base - y) * -.0 - fila * tz * .16; px > -tz; px -= tz * 1.02) { const k = ruido(fila * 31 + round(px)), mojada = y > ym - 4; x.fillStyle = rgb(mc(mc(hex('#1d262b'), hex(k > .5 ? '#9a9d98' : '#83888a'), .25 + L * .75), agua2, mojada ? .45 : 0)); x.beginPath(); const r = tz * .62; for (let j = 0; j < 6; j++) { const an = j / 6 * 2 * PI + k, rr = r * (.82 + .3 * ruido(j + fila * 7 + round(px))); j ? x.lineTo(px + cos(an) * rr, y + sin(an) * rr * .82) : x.moveTo(px + cos(an) * rr, y + sin(an) * rr * .82); } x.closePath(); x.fill(); x.strokeStyle = 'rgba(10,20,25,.28)'; x.lineWidth = 1; x.stroke(); }
        x.fillStyle = rgb(mc(hex('#2a3338'), hex('#c3c4bd'), .25 + L * .75)); x.fillRect(-2, Y(techo) - 3, x0 * .86, 8);
      }
      // espuma en la orilla
      if (!piedra) { let px = 0; while (px < x0 + 40 && yt(px) < ym) px += 3; const v = (sin(fase) + 1) / 2; x.strokeStyle = `rgba(255,255,255,${.55 * (.5 + L * .5)})`; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(px - 7 - v * (6 + a.ola * 12), yt(px - 7 - v * (6 + a.ola * 12)) - 1); x.lineTo(px + 12, ym + 1); x.stroke(); }
      // pescador, a escala (1,75 m)
      const m1 = 1.75 * e; let ax = x0 * (piedra ? .74 : 0); if (!piedra) { let px = 0; while (px < x0 && yt(px) < Y(a.marea + max(.35, a.ola * .45))) px += 2; ax = max(16, px - 10); }
      const ay = piedra ? Y(techo) - 3 : yt(ax), tinta = c.luz > .45 ? '#0b2a30' : '#e8f3f2'; x.strokeStyle = x.fillStyle = tinta; x.lineCap = 'round'; x.lineJoin = 'round';
      x.lineWidth = m1 * .1; x.beginPath(); x.moveTo(ax - m1 * .09, ay); x.lineTo(ax, ay - m1 * .45); x.lineTo(ax + m1 * .1, ay); x.stroke(); x.lineWidth = m1 * .17; x.beginPath(); x.moveTo(ax, ay - m1 * .48); x.lineTo(ax + m1 * .02, ay - m1 * .74); x.stroke(); x.beginPath(); x.arc(ax + m1 * .04, ay - m1 * .91, m1 * .09, 0, 7); x.fill();
      x.lineWidth = m1 * .07; x.beginPath(); x.moveTo(ax + m1 * .02, ay - m1 * .72); x.lineTo(ax + m1 * .24, ay - m1 * .58); x.stroke();
      const cx = ax + m1 * .16, cy = ay - m1 * .5, px2 = cx + m1 * 1.35, py2 = cy - m1 * 1.75, lx = X(f.lance), ly = min(suelo - 3, Y(-prof(f.lance)) - 3);
      x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + m1 * .62, cy - m1 * 1.05, px2, py2); x.stroke();
      x.lineWidth = 1; x.globalAlpha = .75; x.beginPath(); x.moveTo(px2, py2); x.quadraticCurveTo(mez(px2, lx, .6), mez(py2, ly, .35) + 12, lx, ly); x.stroke(); x.globalAlpha = 1;
      x.fillStyle = '#d9432a'; x.beginPath(); x.arc(lx, ly, 4.2, 0, 7); x.fill();
      // bandera: hacia dónde empuja el viento
      const bx = max(9, ax - m1 * .9), by = (piedra ? Y(techo) : yt(bx)), alta = by - m1 * 1.9, emp = -a.cara, lar = lim(a.viento / 26, .15, 1) * 34 * max(.28, abs(emp)) * (emp < 0 ? -1 : 1), cae = 15 * (1 - lim(a.viento / 24, 0, 1));
      x.strokeStyle = tinta; x.lineWidth = 2; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx, alta); x.stroke(); x.fillStyle = '#d9432a'; x.beginPath(); x.moveTo(bx, alta); const on = sin(tiempo * (3 + a.viento * .2)) * 3; x.quadraticCurveTo(bx + lar * .5, alta + on + cae * .5, bx + lar, alta + 6 + cae); x.quadraticCurveTo(bx + lar * .5, alta + 11 + on + cae * .6, bx, alta + 13); x.fill();
      // peces: más y más cerca cuanto mejor la hora
      const pi = f.pez && imagen(f.pez), np = a.nota >= 70 ? 5 : a.nota >= 55 ? 3 : a.nota >= 40 ? 2 : 1;
      if (pi && pi.complete && pi.naturalWidth) for (let i = 0; i < np; i++) {
        const an = lim(W * .075, 44, 84) * (.75 + ruido(i + 3) * .4), sep = (150 - a.nota) * .5 + 14 + i * an * .85, vx = sin(tiempo * .5 + i * 1.9) * 12, fx = min(W - an * .55, lx + sep + vx), fo = Y(-prof((fx - x0) / (W - x0) * ancho)), hueco = max(0, min(fo, suelo) - ym - amp), fy = min(fo, suelo) - an * .3 - hueco * (.05 + .5 * ruido(i + 9)) * (hueco > an ? 1 : .1) + sin(tiempo * 1.3 + i) * 2.5;
        x.globalAlpha = .6 + L * .4; x.drawImage(pi, fx - an / 2, fy - an / 4, an, an / 2); x.globalAlpha = 1;
      }
      // lluvia
      if (a.lluvia > .05) { x.strokeStyle = `rgba(205,226,240,${.5})`; x.lineWidth = 1.2; const n = min(170, 26 + a.lluvia * 60), inc = -a.cara * a.viento * .25; x.beginPath(); for (let i = 0; i < n; i++) { const rx = (ruido(i) * (W + 60) + tiempo * inc * 9) % (W + 60), ry = (ruido(i + 90) * Y0 + tiempo * 520 * (.8 + ruido(i + 5) * .4)) % Y0; x.moveTo((rx + W + 60) % (W + 60) - 30, ry); x.lineTo((rx + W + 60) % (W + 60) - 30 + inc, ry + 12); } x.stroke(); }
      // marcas de pleamar, bajamar y calado en el lance
      x.font = '600 13px system-ui,sans-serif'; const tx = (s, px, py, al = 'left') => { x.textAlign = al; x.lineWidth = 3.5; x.strokeStyle = 'rgba(4,24,32,.72)'; x.strokeText(s, px, py); x.fillStyle = '#fff'; x.fillText(s, px, py); };
      x.setLineDash([5, 5]); x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,.75)'; for (const h of f.max - f.min > .5 ? [f.max, f.min] : []) { x.beginPath(); x.moveTo(W - 74, Y(h)); x.lineTo(W, Y(h)); x.stroke(); } x.setLineDash([]);
      if (f.max - f.min > .5) { tx('llena', W - 6, Y(f.max) - 5, 'right'); if (Y(f.min) - Y(f.max) > 22) tx('vacía', W - 6, Y(f.min) + 15, 'right'); }
      if (f.conFondo) { const h = max(0, prof(f.lance) + a.marea); x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(lx - 14, ym + 4); x.lineTo(lx - 14, ly - 1); x.moveTo(lx - 18, ym + 8); x.lineTo(lx - 14, ym + 3); x.lineTo(lx - 10, ym + 8); x.moveTo(lx - 18, ly - 5); x.lineTo(lx - 14, ly); x.lineTo(lx - 10, ly - 5); x.stroke(); tx(`${h.toFixed(1).replace('.', ',')} m`, lx - 22, mez(ym, ly, .5) + 5, 'right'); tx(`a ${f.lance} m`, lx + 9, min(H - 5, ly + 14)); }
    }
    function paso(t) {
      pide = 0; const dt = min(.05, (t - antes) / 1000 || 0); antes = t; tiempo += dt;
      if (o) { const k = 1 - Math.exp(-dt * 5); for (const n of NUM) a[n] = mez(a[n], o[n], k); fase += dt * 2 * PI / max(2.2, a.periodo) * 1.25; fase2 += dt * 2; }
      pinta(); sigue();
    }
    function sigue() { if (!pide && ver && a && !quieto && !document.hidden) pide = requestAnimationFrame(paso); }
    new ResizeObserver(() => { mide(); pinta(); }).observe(lienzo);
    new IntersectionObserver(l => { ver = l[0].isIntersecting; sigue(); }).observe(lienzo);
    document.addEventListener('visibilitychange', sigue);
    return {
      pon(d) { // d: datos de la hora
        const cambia = !fijo || fijo.clave !== d.clave; fijo = d; o = {}; for (const n of NUM) o[n] = Number.isFinite(d[n]) ? d[n] : 0; if (!a || cambia || quieto) a = { ...o }; if (!W) mide(); if (quieto) pinta(); sigue();
      }
    };
  }
  g.Escena = { crea, cielo };
})(window);
