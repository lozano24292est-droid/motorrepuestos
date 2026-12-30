/* Ilustraciones propias de repuestos (SVG). Se usan mientras la pieza no tiene foto. */
(function () {
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="il-acero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".45" stop-color="#b9bec6"/><stop offset=".6" stop-color="#dfe2e7"/><stop offset="1" stop-color="#868c96"/></linearGradient>
    <linearGradient id="il-acero-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d838d"/><stop offset=".3" stop-color="#eef0f3"/><stop offset=".7" stop-color="#b3b8c0"/><stop offset="1" stop-color="#6c727b"/></linearGradient>
    <linearGradient id="il-negro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55565c"/><stop offset=".5" stop-color="#232327"/><stop offset="1" stop-color="#0e0e10"/></linearGradient>
    <linearGradient id="il-rojo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0444a"/><stop offset=".55" stop-color="#cc1219"/><stop offset="1" stop-color="#86090f"/></linearGradient>
    <radialGradient id="il-lente" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#cfe0ea"/><stop offset="1" stop-color="#7f97a8"/></radialGradient>
  </defs></svg>`;
  document.body.insertAdjacentHTML('afterbegin', defs);

  const A = 'url(#il-acero)', H = 'url(#il-acero-h)', N = 'url(#il-negro)', R = 'url(#il-rojo)';
  const c = (x, y, r, f, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${extra}/>`;
  const re = (x, y, w, h, f, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${extra}/>`;
  const ruedo = (n, radio, fn, cx = 100, cy = 75) => Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2; return fn(+(cx + Math.cos(a) * radio).toFixed(1), +(cy + Math.sin(a) * radio).toFixed(1), i);
  }).join('');
  function dientes(n, r1, r2) {
    const p = [];
    for (let i = 0; i < n; i++) [[0, r1], [.22, r2], [.52, r2], [.74, r1]].forEach(([f, r]) => {
      const a = (i + f) / n * Math.PI * 2; p.push(`${(100 + Math.cos(a) * r).toFixed(1)} ${(75 + Math.sin(a) * r).toFixed(1)}`);
    });
    return 'M' + p.join('L') + 'Z';
  }

  const DIBUJOS = {
    disco: c(100, 75, 62, A) + c(100, 75, 55, 'none', 'stroke="#8d929b" stroke-width="1"') + ruedo(18, 50, (x, y) => c(x, y, 3.2, '#5d626b')) + ruedo(18, 41, (x, y, i) => i % 2 ? c(x, y, 2.4, '#5d626b') : '') +
      c(100, 75, 32, N) + ruedo(6, 21, (x, y) => c(x, y, 4.2, A)) + c(100, 75, 11, '#f5f5f6') +
      `<path d="M137 28a62 62 0 0 1 24 52l-24-2a38 38 0 0 0-13-28Z" fill="${R}"/>` + c(143, 40, 3, '#fff', 'opacity=".8"') + c(155, 68, 3, '#fff', 'opacity=".8"'),
    pinon: `<path d="${dientes(28, 55, 65)}" fill="${N}"/>` + c(100, 75, 47, A) + ruedo(5, 28, (x, y) => c(x, y, 11, '#3b3c42')) + c(100, 75, 15, N) + c(100, 75, 7, '#f5f5f6') + ruedo(5, 41, (x, y) => c(x, y, 3, '#5d626b')),
    piston: re(58, 24, 84, 100, H, 8) + `<path d="M58 34c0-8 19-12 42-12s42 4 42 12-19 11-42 11-42-3-42-11Z" fill="${A}"/>` + [52, 61, 70].map(y => re(56, y, 88, 4, '#3b3c42', 2)).join('') +
      c(100, 98, 17, '#4a4d55') + c(100, 98, 12, A) + c(100, 98, 6, '#4a4d55') + `<path d="M70 124v-14q30 16 60 0v14Z" fill="#f5f5f6"/>`,
    bujia: `<g transform="rotate(38 100 75)">${re(93, 4, 14, 14, H, 3)}${re(88, 16, 24, 40, '#f7f5ef', 6, 'stroke="#c9c4b6"')}${[24, 32, 40].map(y => re(88, y, 24, 3, '#c9c4b6')).join('')}${re(91, 48, 18, 8, R)}${re(80, 56, 40, 22, H, 3)}${re(84, 78, 32, 8, A, 2)}${re(86, 86, 28, 40, H, 2)}${[92, 99, 106, 113, 120].map(y => re(85, y, 30, 2.5, '#6c727b')).join('')}${re(96, 126, 8, 10, '#8a6a3a')}<path d="M112 126v18h-14" fill="none" stroke="#868c96" stroke-width="5"/></g>`,
    bateria: re(40, 40, 120, 92, N, 8) + re(40, 40, 120, 18, '#3b3c42', 8) + re(54, 26, 22, 16, A, 3) + re(124, 26, 22, 16, R, 3) + re(52, 72, 96, 44, R, 3) +
      `<path d="M62 86h14m-7-7v14M124 86h14" stroke="#fff" stroke-width="3.5"/><path d="m104 76-14 22h10l-4 14 16-22h-10Z" fill="#fff"/>`,
    llanta: c(100, 75, 66, N) + ruedo(36, 61, (x, y, i) => `<rect x="${x - 2}" y="${y - 5}" width="4" height="10" rx="1.5" fill="#5c5d63" transform="rotate(${i * 10} ${x} ${y})"/>`) + c(100, 75, 50, '#1b1b1e') + c(100, 75, 42, A) + c(100, 75, 34, '#2b2c31') +
      ruedo(6, 0, (x, y, i) => `<path d="M96 75 93 43h14l-3 32Z" fill="${H}" transform="rotate(${i * 60} 100 75)"/>`) + c(100, 75, 13, A) + c(100, 75, 5, R),
    aceite: `<path d="M66 46q0-8 9-10l14-4V22h30v12q15 5 15 20v76q0 10-10 10H76q-10 0-10-10Z" fill="${N}"/>` + re(87, 10, 34, 14, R, 3) + re(72, 66, 56, 52, R, 4) + re(72, 92, 56, 26, '#f5f5f6') +
      `<path d="M100 72q11 13 11 19a11 11 0 0 1-22 0q0-6 11-19Z" fill="#fff"/><path d="M80 105h40m-32 7h24" stroke="#232327" stroke-width="3"/>`,
    faro: `<path d="M100 18c40 0 64 24 64 57s-24 57-64 57Z" fill="${N}"/>` + c(94, 75, 58, A) + c(94, 75, 49, 'url(#il-lente)') + [-24, -8, 8, 24].map(dx => `<path d="M${94 + dx} 34v82" stroke="#7f97a8" stroke-width="1.2" opacity=".55"/>`).join('') + c(94, 75, 13, '#f7d774') + c(94, 75, 6, '#fff'),
    amortiguador: `<g transform="rotate(18 100 75)">${[72, 128].map(x => `${c(x, 16, 11, N)}${c(x, 16, 4.5, '#f5f5f6')}${re(x - 6, 24, 12, 100, H, 3)}${re(x - 12, 30, 24, 8, N, 3)}${[42, 54, 66, 78, 90, 102].map(y => `<path d="M${x - 17} ${y + 8} ${x + 17} ${y}" stroke="#cc1219" stroke-width="7" stroke-linecap="round"/>`).join('')}${re(x - 12, 112, 24, 9, N, 3)}${c(x, 134, 11, N)}${c(x, 134, 4.5, '#f5f5f6')}`).join('')}</g>`,
    otros: `<path d="M100 18 150 46v58l-50 28-50-28V46Z" fill="${A}"/>` + c(100, 75, 28, '#4a4d55') + c(100, 75, 20, H) + c(100, 75, 11, '#f5f5f6')
  };

  const POR_CATEGORIA = { 'Frenos': 'disco', 'Transmisión': 'pinon', 'Motor': 'piston', 'Eléctrico': 'bateria', 'Llantas': 'llanta', 'Aceites': 'aceite', 'Luces': 'faro', 'Suspensión': 'amortiguador' };
  window.ilustracion = (categoria, nombre = '', clase = '') => {
    const k = /buj[ií]a/i.test(nombre) ? 'bujia' : POR_CATEGORIA[categoria] || 'otros';
    return `<svg class="ilus ${clase}" viewBox="0 0 200 150" aria-hidden="true">${DIBUJOS[k]}</svg>`;
  };
})();
