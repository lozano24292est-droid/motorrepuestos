/* Gráficas sin librerías: columnas (una serie, un eje) con globo al pasar el cursor, y barras de ranking. */
window.Graficas = (function () {
  const { esc } = UI;
  const corto = n => Math.abs(n) >= 1000 ? (n / 1000).toLocaleString('es-BO', { maximumFractionDigits: 1 }) + ' mil' : UI.num(n);
  function tope(v) {
    if (v <= 0) return 10;
    const p = 10 ** Math.floor(Math.log10(v));
    return [1, 2, 2.5, 5, 10].map(m => m * p).find(x => x >= v);
  }

  /* datos: [{ etiqueta, titulo, valor }] */
  function columnas(cont, datos, { formato = UI.bs, nombre = 'Valor' } = {}) {
    const W = Math.max(cont.clientWidth || 600, 280), H = 220, iz = 52, ab = 26, ar = 10;
    const max = tope(Math.max(0, ...datos.map(d => d.valor))), min = Math.min(0, ...datos.map(d => d.valor));
    const piso = min < 0 ? -tope(-min) : 0, y = v => ar + (H - ar - ab) * (max - v) / (max - piso);
    const paso = (W - iz) / datos.length, ancho = Math.max(2, Math.min(28, paso - 2));
    const cada = Math.ceil(datos.length / Math.floor((W - iz) / 48));
    const rejilla = [piso, 0, max / 2, max].filter((v, i, a) => a.indexOf(v) === i)
      .map(v => `<line x1="${iz}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'eje' : 'guia'}"/><text x="${iz - 8}" y="${y(v) + 4}" text-anchor="end">${corto(v)}</text>`).join('');
    const barras = datos.map((d, i) => {
      const x = iz + i * paso + (paso - ancho) / 2, arriba = y(Math.max(d.valor, 0)), alto = Math.abs(y(d.valor) - y(0));
      const r = Math.min(4, ancho / 2, alto);
      const forma = !alto ? '' : d.valor >= 0
        ? `<path class="col" d="M${x} ${arriba + alto}v${r - alto}q0 ${-r} ${r} ${-r}h${ancho - 2 * r}q${r} 0 ${r} ${r}v${alto - r}Z"/>`
        : `<rect class="col neg" x="${x}" y="${y(0)}" width="${ancho}" height="${alto}"/>`;
      return `<g class="g" tabindex="0" data-i="${i}" aria-label="${esc(d.titulo)}: ${esc(formato(d.valor))}">${forma}<rect class="zona" x="${iz + i * paso}" y="${ar}" width="${paso}" height="${H - ar - ab}"/>
        ${(datos.length - 1 - i) % cada === 0 ? `<text x="${x + ancho / 2}" y="${H - 8}" text-anchor="middle">${esc(d.etiqueta)}</text>` : ''}</g>`;
    }).join('');
    cont.innerHTML = `<div class="grafica"><svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="${esc(nombre)} por día">${rejilla}${barras}</svg><div class="globo" hidden></div></div>
      <details><summary>Ver como tabla</summary><div class="tabla"><table><thead><tr><th>Día</th><th class="n">${esc(nombre)}</th></tr></thead><tbody>${datos.slice().reverse().map(d => `<tr><td>${esc(d.titulo)}</td><td class="n">${esc(formato(d.valor))}</td></tr>`).join('')}</tbody></table></div></details>`;
    const globo = cont.querySelector('.globo');
    const ver = e => {
      const g = e.target.closest?.('.g'); if (!g) { globo.hidden = true; return; }
      const d = datos[g.dataset.i], x = (iz + (+g.dataset.i + .5) * paso) / W * 100;
      globo.innerHTML = `<b>${esc(formato(d.valor))}</b><span>${esc(d.titulo)}</span>`;
      globo.style.left = Math.min(85, Math.max(15, x)) + '%'; globo.hidden = false;
    };
    const svg = cont.querySelector('svg');
    svg.addEventListener('pointermove', ver); svg.addEventListener('focusin', ver);
    svg.addEventListener('pointerleave', () => globo.hidden = true); svg.addEventListener('focusout', () => globo.hidden = true);
  }

  /* filas: [{ nombre, valor, detalle }] ya ordenadas */
  function ranking(cont, filas, formato = UI.num) {
    const max = Math.max(1, ...filas.map(f => f.valor));
    cont.innerHTML = filas.length ? `<ol class="ranking">${filas.map(f => `<li title="${esc(f.detalle || '')}">
      <span class="nom">${esc(f.nombre)}</span><b>${esc(formato(f.valor))}</b>
      <span class="riel"><i style="width:${Math.max(1, f.valor / max * 100)}%"></i></span></li>`).join('')}</ol>`
      : '<p class="nada">Todavía no hay ventas en este periodo.</p>';
  }
  return { columnas, ranking };
})();
