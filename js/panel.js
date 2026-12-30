/* Panel del personal: acceso, menú lateral, navegación, resumen y refresco automático. */
window.Panel = (function () {
  const { $, $$, esc, bs } = UI;
  let D = null, vista = '', reloj = 0, vivo = false, rango = 30, vistos = null;
  const sesion = () => sessionStorage.getItem('mr-sesion') || localStorage.getItem('mr-sesion') || '';
  const guardar = (t, recordar) => { olvidar(); (recordar ? localStorage : sessionStorage).setItem('mr-sesion', t); };
  const olvidar = () => { sessionStorage.removeItem('mr-sesion'); localStorage.removeItem('mr-sesion'); };
  const app = () => $('#app');

  /* id: [título, icono, solo administrador] */
  const HERRAMIENTAS = {
    '': ['Resumen', 'tablero'], pedidos: ['Pedidos web', 'pedidos'], ventas: ['Vender', 'ventas'], diarias: ['Ventas de hoy', 'diarias'],
    inventario: ['Inventario', 'inventario'], productos: ['Productos', 'producto', 1], imagenes: ['Fotos de productos', 'imagenes', 1], inicial: ['Inventario inicial', 'inicial', 1], ajuste: ['Ajuste de stock', 'ajuste', 1], historico: ['Movimientos', 'historico', 1],
    compras: ['Registrar compra', 'compras', 1], basecompras: ['Compras realizadas', 'base', 1],
    reporte: ['Reporte de ventas', 'reporte', 1], pordia: ['Ventas por día', 'pordia', 1], ganancias: ['Ganancias diarias', 'ganancias', 1], utilidad: ['Utilidad', 'utilidad', 1], top: ['10 más vendidos', 'top'],
    usuarios: ['Usuarios', 'usuarios', 1], impuestos: ['Impuestos', 'impuestos', 1], ajustes: ['Datos del negocio', 'ajustes', 1]
  };
  const GRUPOS = [['', ['', 'pedidos', 'ventas', 'diarias']], ['Inventario', ['inventario', 'productos', 'imagenes', 'inicial', 'ajuste', 'historico']],
    ['Compras', ['compras', 'basecompras']], ['Reportes', ['reporte', 'pordia', 'ganancias', 'utilidad', 'top']], ['Administración', ['usuarios', 'impuestos', 'ajustes']]];
  const puede = k => HERRAMIENTAS[k] && (!HERRAMIENTAS[k][2] || D.yo.rol === 'admin');

  async function abrir(v) {
    vista = v || ''; vivo = true;
    if (!sesion()) return acceso();
    if (!D) {
      app().innerHTML = '<p class="cargando">Abriendo el panel…</p>';
      try { await recargar(false); }
      catch (e) { if (e.sesion === false) return salir(); app().innerHTML = `<div class="vacio"><h2>No pudimos abrir el panel</h2><p>${esc(e.message)}</p><button class="btn" onclick="App.ruta()">Reintentar</button></div>`; return; }
    }
    if (!vivo) return;
    pintar();
    clearInterval(reloj);
    reloj = setInterval(async () => {
      if (document.hidden) return;
      try { await recargar(false); } catch (e) { if (e.sesion === false) salir(); return; }
      // no pisar lo que se está escribiendo
      const escribiendo = document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.querySelector('[data-borrador]');
      if (vivo && !escribiendo) pintar(true); else if (vivo) marcarPendientes();
    }, 30000);
  }

  async function recargar(repintar = true) {
    D = await UI.api('datos', { sesion: sesion() });
    const nuevos = D.pedidos.filter(o => o.estado === 'enviado').map(o => o.id);
    if (vistos && nuevos.some(id => !vistos.has(id))) UI.toast('Llegó un comprobante para revisar');
    vistos = new Set(nuevos);
    if (repintar && vivo) pintar(true);
  }
  /* Llama al servidor con la sesión y vuelve a cargar los datos. */
  async function hacer(accion, datos) {
    const r = await UI.api(accion, { sesion: sesion(), ...datos });
    await recargar(false);
    return r;
  }

  function cerrar() { vivo = false; clearInterval(reloj); }
  function salir() { olvidar(); D = null; vistos = null; cerrar(); if (location.hash === '#panel') abrir(); else location.hash = 'panel'; }

  function acceso() {
    app().innerHTML = `<div class="acceso"><form class="form">
      <span class="sello">${icono('moto')}</span><h1>Ingreso del personal</h1>
      <label>Usuario<input name="usuario" required autocomplete="username" autocapitalize="none"></label>
      <label>Contraseña<input name="clave" type="password" required autocomplete="current-password"></label>
      <label class="check"><input type="checkbox" name="recordar"> Recordarme en este equipo</label>
      <button class="btn grande">Entrar</button>
      <a href="#">Volver al catálogo</a></form></div>`;
    $('form').onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      UI.ocupado($('.btn', e.target), async () => {
        const r = await UI.api('entrar', f);
        guardar(r.sesion, !!f.recordar); D = null; await abrir(vista);
      });
    };
  }

  const porRevisar = () => D.pedidos.filter(o => o.estado === 'enviado').length;
  function marcarPendientes() {
    const n = porRevisar();
    $$('.globito').forEach(g => { g.textContent = n; g.hidden = !n; });
  }

  function pintar(refresco) {
    if (vista === 'tablero' || (vista && !puede(vista))) vista = '';
    const y = window.scrollY, x = $('.lateral nav')?.scrollTop || 0, n = porRevisar();
    const logo = D.ajustes.logoId ? `<img src="${esc(UI.img(D.ajustes.logoId, 200))}" alt="">` : `<span class="emblema">${icono('moto')}</span>`;
    const menu = GRUPOS.map(([titulo, claves]) => {
      const ver = claves.filter(puede);
      return ver.length ? `<div class="grupo">${titulo ? `<h2>${titulo}</h2>` : ''}${ver.map(k => `<a href="#panel${k ? '/' + k : ''}"${k === vista ? ' aria-current="page"' : ''}>${icono(HERRAMIENTAS[k][1])}<span>${HERRAMIENTAS[k][0]}</span>${k === 'pedidos' ? `<b class="globito"${n ? '' : ' hidden'}>${n}</b>` : ''}</a>`).join('')}</div>` : '';
    }).join('');
    app().innerHTML = `<div class="panel">
      <aside class="lateral" id="lateral">
        <a class="marca" href="#panel">${logo}<span>${esc(D.ajustes.negocio)}</span></a>
        <nav aria-label="Herramientas">${menu}</nav>
        <div class="cuenta-usuario">
          <span class="avatar" aria-hidden="true">${esc((D.yo.nombre || D.yo.usuario).charAt(0).toUpperCase())}</span>
          <span><b>${esc(D.yo.nombre || D.yo.usuario)}</b><small>${D.yo.rol === 'admin' ? 'Administrador' : 'Vendedor'}</small></span>
          <button id="clave" title="Cambiar mi contraseña" aria-label="Cambiar mi contraseña">${icono('ajustes')}</button>
          <button id="salir" title="Cambiar de usuario" aria-label="Cambiar de usuario">${icono('salir')}</button>
        </div>
      </aside>
      <div class="velo" id="velo"></div>
      <div class="principal">
        <header class="barra-panel">
          <button id="abrir-menu" aria-label="Abrir menú" aria-controls="lateral" aria-expanded="false">${icono('menu')}</button>
          <h1>${HERRAMIENTAS[vista][0]}</h1>
          <a class="btn suave" href="#" target="_blank">Ver tienda</a>
          ${vista === 'ventas' ? '' : `<a class="btn" href="#panel/ventas">${icono('ventas')} Nueva venta</a>`}
        </header>
        ${D.claveInicial ? '<p class="aviso">Sigues con la contraseña de instalación. Cámbiala con el botón de ajustes, abajo en el menú.</p>' : ''}
        <main id="vista"></main>
      </div>
    </div>`;
    $('#salir').onclick = salir;
    $('#clave').onclick = miClave;
    const panel = $('.panel'), boton = $('#abrir-menu');
    const alternar = abierto => { panel.classList.toggle('menu-abierto', abierto); boton.setAttribute('aria-expanded', abierto); };
    boton.onclick = () => alternar(true);
    $('#velo').onclick = () => alternar(false);
    $$('.lateral nav a').forEach(a => a.onclick = () => alternar(false));
    panel.onkeydown = e => { if (e.key === 'Escape') alternar(false); };
    $('.lateral nav').scrollTop = x;
    const v = $('#vista');
    if (vista) window.Vistas[vista](v, D); else tablero(v);
    if (refresco) window.scrollTo(0, y);
  }

  function miClave() {
    const d = UI.modal(`<h2>Cambiar mi contraseña</h2><form class="form">
      <label>Contraseña actual<input type="password" name="actual" required autocomplete="current-password"></label>
      <label>Contraseña nueva<input type="password" name="nueva" required minlength="6" autocomplete="new-password"></label>
      <button class="btn">Guardar contraseña</button></form>`);
    d.querySelector('form').onsubmit = e => {
      e.preventDefault();
      UI.ocupado(e.submitter, async () => {
        const recordar = !!localStorage.getItem('mr-sesion');
        const r = await UI.api('cambiarClave', { sesion: sesion(), ...Object.fromEntries(new FormData(e.target)) });
        guardar(r.sesion, recordar); d.close(); UI.toast('Contraseña guardada'); await recargar();
      });
    };
  }

  /* ---------- cifras ---------- */
  const esVenta = o => o.estado === 'pagado' || o.estado === 'entregado';
  const diaDe = o => (o.pagadoEn || o.creado).slice(0, 10);
  const ventasEntre = (desde, hasta) => D.pedidos.filter(o => esVenta(o) && diaDe(o) >= desde && diaDe(o) <= hasta);
  const costoDe = o => o.items.reduce((s, i) => s + (i.costo || 0) * i.cantidad, 0);
  const sumar = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
  const gananciaDe = o => o.total - o.impuesto - costoDe(o);
  function porDia(dias, f) {
    return Array.from({ length: dias }, (_, k) => {
      const ms = Date.now() - (dias - 1 - k) * 86400000, d = UI.dia(ms);
      return { etiqueta: `${+d.slice(8)}/${+d.slice(5, 7)}`, titulo: UI.fecha(d + 'T12:00:00-04:00'), valor: Math.round(sumar(ventasEntre(d, d), f) * 100) / 100 };
    });
  }
  function ranking(desde, hasta) {
    const m = {};
    ventasEntre(desde, hasta).forEach(o => o.items.forEach(i => {
      const x = m[i.id] || (m[i.id] = { id: i.id, nombre: i.nombre, codigo: i.codigo, valor: 0, ventas: 0, costo: 0 });
      x.valor += i.cantidad; x.ventas += i.precio * i.cantidad; x.costo += (i.costo || 0) * i.cantidad;
    }));
    return Object.values(m).map(x => ({ ...x, detalle: `${x.codigo}: ${UI.bs(x.ventas)} vendidos` }));
  }
  const bajos = () => D.productos.filter(p => p.activo === 'si' && p.stock <= Math.max(p.minimo, 0)).sort((a, b) => a.stock - b.stock);

  function indicadores() {
    const admin = D.yo.rol === 'admin', hoy = UI.dia(), ayer = UI.dia(Date.now() - 86400000);
    const h = ventasEntre(hoy, hoy), a = ventasEntre(ayer, ayer), v = sumar(h, o => o.total), va = sumar(a, o => o.total);
    const cifra = (t, ic, val, nota, href) => `<a href="#panel/${href}"><span>${icono(ic)} ${t}</span><b>${val}</b><small>${nota}</small></a>`;
    const dif = va ? Math.round((v - va) / va * 100) : null;
    return `<div class="indicadores">
      ${cifra('Vendido hoy', 'ventas', bs(v), `${h.length} venta${h.length === 1 ? '' : 's'}${dif === null ? '' : `, <em class="${dif >= 0 ? 'sube' : 'baja'}">${dif >= 0 ? '+' : ''}${dif}%</em> que ayer`}`, 'diarias')}
      ${admin ? cifra('Ganancia de hoy', 'ganancias', bs(sumar(h, gananciaDe)), 'Sin costo ni impuesto', 'ganancias') : ''}
      ${cifra('Por revisar', 'pedidos', porRevisar(), `Esperando pago: ${D.pedidos.filter(o => o.estado === 'pendiente').length}`, 'pedidos')}
      ${cifra('Por reponer', 'inventario', bajos().length, `Agotadas: ${bajos().filter(p => p.stock <= 0).length}`, 'inventario')}
    </div>`;
  }

  function tablero(v) {
    const admin = D.yo.rol === 'admin', desde = UI.dia(Date.now() - (rango - 1) * 86400000), hoy = UI.dia();
    const periodo = ventasEntre(desde, hoy), falta = bajos().slice(0, 6);
    const orden = { enviado: 0, pagado: 1, pendiente: 2 };
    const abiertos = D.pedidos.filter(o => o.canal === 'web' && o.estado in orden).sort((a, b) => orden[a.estado] - orden[b.estado]).slice(0, 6);
    v.innerHTML = `${indicadores()}
      <div class="tablero">
        <section class="doble">
          <header><h2>Ventas por día</h2><div class="rango" role="group" aria-label="Periodo">${[7, 30, 90].map(r => `<button data-r="${r}" aria-pressed="${r === rango}">${r} días</button>`).join('')}</div></header>
          <p class="resumen"><b>${bs(sumar(periodo, o => o.total))}</b> en ${periodo.length} ventas${admin ? `, ${bs(sumar(periodo, gananciaDe))} de ganancia` : ''}</p>
          <div id="g-ventas"></div>
        </section>
        <section><header><h2>Pedidos en curso</h2><a href="#panel/pedidos">Ver todos</a></header>
          ${abiertos.length ? `<ul class="falta">${abiertos.map(o => `<li><span>${esc(o.cliente)}<small>${bs(o.total)}, ${UI.fechaHora(o.creado)}</small></span>${UI.chip(o.estado)}</li>`).join('')}</ul>` : '<p class="nada">No hay pedidos pendientes.</p>'}</section>
        ${admin ? '<section class="doble"><header><h2>Ganancia por día</h2></header><div id="g-gan"></div></section>' : ''}
        <section><header><h2>Por reponer</h2><a href="#panel/inventario">Inventario</a></header>${falta.length ? `<ul class="falta">${falta.map(p => `<li><span>${esc(p.nombre)}<small>${esc(p.codigo)}</small></span>${UI.tanque(p.stock, p.minimo)}</li>`).join('')}</ul>` : '<p class="nada">Todo está por encima del mínimo.</p>'}</section>
        <section class="todo"><header><h2>Más vendidos en ${rango} días</h2></header><div id="g-top"></div></section>
      </div>`;
    $$('[data-r]', v).forEach(b => b.onclick = () => { rango = +b.dataset.r; tablero(v); });
    Graficas.columnas($('#g-ventas', v), porDia(rango, o => o.total), { nombre: 'Ventas' });
    if (admin) Graficas.columnas($('#g-gan', v), porDia(rango, gananciaDe), { nombre: 'Ganancia' });
    Graficas.ranking($('#g-top', v), ranking(desde, hoy).sort((a, b) => b.valor - a.valor).slice(0, 6));
  }

  return { abrir, cerrar, salir, hacer, recargar, pintar: () => pintar(true), ventasEntre, porDia, ranking, costoDe, gananciaDe, sumar, datos: () => D };
})();
