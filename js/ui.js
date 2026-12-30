/* Utilidades compartidas: servidor, formatos, avisos, diálogos e imágenes. */
(function () {
  const UI = window.UI = {};
  UI.$ = (s, r = document) => r.querySelector(s);
  UI.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  UI.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  UI.api = async function (action, datos = {}) {
    const url = window.APP_CONFIG?.apiUrl;
    if (!url) throw new Error('Falta conectar Google Sheets: pega la URL del script en js/config.js');
    let j;
    try {
      const r = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
        body: JSON.stringify({ action, ...datos }), signal: AbortSignal.timeout(45000)
      });
      j = await r.json();
    } catch (e) { throw new Error('No hubo respuesta. Revisa tu internet y vuelve a intentar.'); }
    if (!j.ok) { const err = new Error(j.error || 'Error del servidor'); err.sesion = j.sesion; throw err; }
    return j;
  };

  const num = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
  const plata = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  UI.num = n => num.format(n || 0);
  UI.bs = n => `Bs ${plata.format(n || 0)}`;
  const ZONA = 'America/La_Paz';
  UI.fecha = iso => iso ? new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA }).format(new Date(iso)) : '';
  UI.fechaHora = iso => iso ? new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONA }).format(new Date(iso)) : '';
  /* "2026-12-30" en hora de Bolivia */
  UI.dia = (ms = Date.now()) => new Date(ms - 4 * 3600000).toISOString().slice(0, 10);

  UI.img = (id, ancho) => (window.APP_CONFIG.imgUrl || '').replace('{id}', encodeURIComponent(id)).replace('{w}', ancho);

  let tt;
  UI.toast = (msg, mal) => {
    const t = UI.$('#toast'); t.textContent = msg; t.className = 'ver' + (mal ? ' mal' : '');
    if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
    clearTimeout(tt); tt = setTimeout(() => t.className = '', mal ? 5500 : 3000);
  };
  UI.modal = (html, clase = '') => {
    const d = document.createElement('dialog');
    d.className = 'modal ' + clase;
    d.innerHTML = `<button type="button" class="x" data-cerrar aria-label="Cerrar">${icono('cerrar')}</button>${html}`;
    UI.$('#modal-root').append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target.closest('[data-cerrar]')) d.close(); });
    d.showModal(); return d;
  };
  UI.confirmar = (titulo, texto, boton, peligro) => new Promise(res => {
    const d = UI.modal(`<h2>${UI.esc(titulo)}</h2><p>${UI.esc(texto)}</p>
      <div class="fila fin"><button class="btn suave" data-cerrar>Volver</button><button class="btn ${peligro ? 'peligro' : ''}" data-si>${UI.esc(boton)}</button></div>`);
    let ok = false;
    d.querySelector('[data-si]').onclick = () => { ok = true; d.close(); };
    d.addEventListener('close', () => res(ok));
  });
  UI.ocupado = async (boton, fn) => {
    boton.disabled = true; boton.classList.add('girando');
    try { return await fn(); }
    catch (e) { UI.toast(e.message, true); if (e.sesion === false) window.Panel.salir(); }
    finally { boton.disabled = false; boton.classList.remove('girando'); }
  };

  /* Reduce la foto en el celular antes de subirla. PNG para el QR y el logo (bordes nítidos). */
  UI.reducir = async (archivo, lado = 900, tipo = 'image/jpeg') => {
    const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const k = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d');
    if (tipo === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(tipo, .8);
  };

  /* Indicador de stock como el tablero de gasolina de una moto. */
  UI.tanque = (disponible, minimo, texto = true) => {
    const lleno = Math.max((minimo || 3) * 3, 1);
    const n = disponible <= 0 ? 0 : Math.max(1, Math.min(8, Math.round(disponible / lleno * 8)));
    const [nivel, frase] = disponible <= 0 ? ['cero', 'Sin stock']
      : disponible <= Math.max(minimo || 3, 1) ? ['poco', disponible === 1 ? 'Queda 1' : `Quedan pocas: ${disponible}`]
      : ['bien', `En stock: ${disponible}`];
    return `<span class="tanque ${nivel}"><span class="marcas" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>${texto ? `<span>${frase}</span>` : ''}</span>`;
  };

  UI.CATEGORIAS = ['Frenos', 'Transmisión', 'Motor', 'Eléctrico', 'Llantas', 'Aceites', 'Luces', 'Suspensión', 'Otros'];
  UI.iconoCategoria = c => ({ 'Frenos': 'frenos', 'Transmisión': 'transmision', 'Motor': 'motor', 'Eléctrico': 'electrico', 'Llantas': 'llantas', 'Aceites': 'aceites', 'Luces': 'luces', 'Suspensión': 'suspension' }[c] || 'producto');
  UI.foto = (p, ancho = 500) => p.fotoId
    ? `<img src="${UI.esc(UI.img(p.fotoId, ancho))}" alt="${UI.esc(p.nombre)}" loading="lazy">`
    : ilustracion(p.categoria, p.nombre);

  UI.ESTADOS = {
    pendiente: ['Esperando pago', 'ambar'], enviado: ['Revisar comprobante', 'azul'], pagado: ['Pagado, por entregar', 'verde'],
    entregado: ['Entregado', 'gris'], cancelado: ['Cancelado', 'rojo'], vencido: ['Reserva vencida', 'rojo'], anulado: ['Anulado', 'rojo']
  };
  UI.chip = e => { const [t, c] = UI.ESTADOS[e] || [e, 'gris']; return `<span class="chip ${c}">${t}</span>`; };
})();
