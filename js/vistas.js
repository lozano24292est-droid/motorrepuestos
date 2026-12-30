/* Las herramientas del panel. Cada una recibe (contenedor, datos). */
window.Vistas = (function () {
  const { $, $$, esc, bs, num } = UI;
  const P = window.Panel;
  const activos = D => D.productos.filter(p => p.activo === 'si').sort((a, b) => a.nombre.localeCompare(b.nombre));
  const coincide = (texto, q) => texto.toLowerCase().includes(q.trim().toLowerCase());
  const filtro = { pedidos: 'abiertos', desde: UI.dia(Date.now() - 29 * 86400000), hasta: UI.dia(), inv: '', q: '' };
  const borradores = { ventas: {}, compras: {} };

  /* ---------- tabla y CSV ---------- */
  function tabla(cabezas, filas, vacio = 'Todavía no hay registros.') {
    if (!filas.length) return `<p class="nada">${vacio}</p>`;
    return `<div class="tabla"><table><thead><tr>${cabezas.map(c => `<th${c[1] ? ' class="n"' : ''}>${c[0]}</th>`).join('')}</tr></thead>
      <tbody>${filas.map(f => `<tr>${f.map((v, i) => `<td${cabezas[i][1] ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function csv(nombre, filas) {
    const celda = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `${nombre}-${UI.dia()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
  const fechas = () => `<div class="fila filtros"><label>Desde<input type="date" id="desde" value="${filtro.desde}"></label><label>Hasta<input type="date" id="hasta" value="${filtro.hasta}"></label><button class="btn suave" id="csv">Descargar para Excel</button></div>`;
  const alCambiarFechas = (v, repetir) => ['desde', 'hasta'].forEach(k => $('#' + k, v).onchange = e => { filtro[k] = e.target.value; repetir(); });
  const accion = (boton, nombre, datos, aviso) => UI.ocupado(boton, async () => { await P.hacer(nombre, datos); UI.toast(aviso); P.pintar(); });

  /* ---------- pedidos web ---------- */
  function pedidos(v, D) {
    const grupos = { abiertos: ['Por atender', o => ['enviado', 'pendiente', 'pagado'].includes(o.estado)], cerrados: ['Terminados', o => ['entregado', 'cancelado', 'vencido', 'anulado'].includes(o.estado)] };
    const orden = { enviado: 0, pagado: 1, pendiente: 2 };
    const lista = D.pedidos.filter(o => o.canal === 'web' && grupos[filtro.pedidos][1](o))
      .sort((a, b) => (orden[a.estado] ?? 3) - (orden[b.estado] ?? 3) || b.creado.localeCompare(a.creado)).slice(0, 80);
    const wa = (o, t) => `https://wa.me/${o.telefono.length === 8 ? '591' : ''}${o.telefono}?text=${encodeURIComponent(t)}`;
    const mensaje = o => o.estado === 'pagado' || o.estado === 'entregado' ? `Hola ${o.cliente}, recibimos tu pago del pedido ${o.id}. Tus piezas están listas.`
      : `Hola ${o.cliente}, sobre tu pedido ${o.id} (${bs(o.total)}):`;
    v.innerHTML = `<div class="rango">${Object.entries(grupos).map(([k, g]) => `<button data-g="${k}" aria-pressed="${k === filtro.pedidos}">${g[0]}</button>`).join('')}</div>
      ${lista.length ? `<div class="pedidos">${lista.map(o => `<article class="orden ${o.estado}" data-id="${esc(o.id)}">
        <header><b>${esc(o.id)}</b>${UI.chip(o.estado)}<time>${UI.fechaHora(o.creado)}</time></header>
        <p><b>${esc(o.cliente)}</b>, celular ${esc(o.telefono)}<br><small>${esc(o.entrega)}</small></p>
        <ul>${o.items.map(i => { const p = D.productos.find(x => x.id === i.id); return `<li>${i.cantidad} × ${esc(i.nombre)} <small>${['enviado', 'pendiente', 'vencido'].includes(o.estado) ? `stock físico: ${p ? p.stock : 0}` : ''}</small></li>`; }).join('')}</ul>
        <p class="total"><span>Total</span><b>${bs(o.total)}</b></p>
        <div class="fila">
          ${['enviado', 'pendiente', 'vencido'].includes(o.estado) ? `<button class="btn ok" data-a="aceptar">Aceptar pago</button><button class="btn suave" data-a="sinPago">Aún no llega</button><button class="btn texto" data-a="cancelar">Cancelar pedido</button>` : ''}
          ${o.estado === 'pagado' ? '<button class="btn" data-a="entregar">Marcar entregado</button>' : ''}
          <a class="btn suave" target="_blank" rel="noopener" href="${esc(wa(o, mensaje(o)))}">${icono('whatsapp')} WhatsApp</a>
        </div></article>`).join('')}</div>` : '<p class="nada">No hay pedidos en esta lista. Los nuevos aparecen solos.</p>'}`;
    $$('[data-g]', v).forEach(b => b.onclick = () => { filtro.pedidos = b.dataset.g; pedidos(v, D); });
    $$('[data-a]', v).forEach(b => b.onclick = async () => {
      const o = D.pedidos.find(x => x.id === b.closest('article').dataset.id), a = b.dataset.a;
      if (a === 'aceptar' && !await UI.confirmar('¿El pago ya está en tu cuenta?', `Revisa en tu banco que llegaron ${bs(o.total)} antes de aceptar. Se descontará el stock.`, 'Sí, aceptar pago')) return;
      if (a === 'cancelar' && !await UI.confirmar('¿Cancelar este pedido?', `Las piezas de ${o.cliente} vuelven a quedar disponibles.`, 'Cancelar pedido', true)) return;
      accion(b, 'atenderPedido', { id: o.id, accion: a }, { aceptar: 'Pago aceptado', sinPago: 'El cliente verá que aún no llega', cancelar: 'Pedido cancelado', entregar: 'Marcado como entregado' }[a]);
    });
  }

  /* ---------- selector de piezas (ventas y compras) ---------- */
  function selector(v, D, lista, { dibujarLineas, alElegir }) {
    const q = $('#buscar', v), caja = $('#hallados', v);
    const mostrar = () => {
      const h = activos(D).filter(p => coincide(`${p.nombre} ${p.codigo} ${p.marca} ${p.compatible}`, q.value)).slice(0, 12);
      caja.innerHTML = h.length ? h.map(p => `<button type="button" data-id="${esc(p.id)}"><span>${esc(p.nombre)}<small>${esc(p.codigo)}, stock ${p.stock}</small></span><b>${bs(p.precio)}</b></button>`).join('')
        : `<p class="nada">No hay piezas con «${esc(q.value)}».</p>`;
    };
    q.oninput = mostrar; mostrar();
    caja.onclick = e => { const b = e.target.closest('[data-id]'); if (b) { alElegir(D.productos.find(p => p.id === b.dataset.id)); dibujarLineas(); } };
  }

  /* ---------- venta en mostrador ---------- */
  function ventas(v, D) {
    const t = borradores.ventas;
    v.innerHTML = `<div class="dos">
      <section><h2>Elige las piezas</h2><input id="buscar" type="search" placeholder="Buscar por nombre, código o moto"><div class="hallados" id="hallados"></div></section>
      <section id="ticket"></section></div>`;
    const dibujar = () => {
      const ls = Object.entries(t).map(([id, c]) => ({ p: D.productos.find(p => p.id === id), c })).filter(l => l.p);
      const total = ls.reduce((s, l) => s + l.p.precio * l.c, 0), cont = $('#ticket', v);
      cont.toggleAttribute('data-borrador', ls.length > 0);
      cont.innerHTML = `<h2>Venta actual</h2>${ls.length ? `<ul class="lineas">${ls.map(l => `<li data-id="${esc(l.p.id)}"><span>${esc(l.p.nombre)}<small>${bs(l.p.precio)} c/u</small></span>
          <input type="number" min="0" max="${l.p.stock}" value="${l.c}" aria-label="Cantidad de ${esc(l.p.nombre)}"><b>${bs(l.p.precio * l.c)}</b></li>`).join('')}</ul>
          <p class="total"><span>Total</span><b>${bs(total)}</b></p>
          <form class="form"><label>Cliente (opcional)<input name="cliente" maxlength="60"></label>
          <label>Forma de pago<select name="metodo"><option>Efectivo</option><option>QR</option></select></label>
          <button class="btn grande">Cobrar ${bs(total)}</button></form>` : '<p class="nada">Toca una pieza para agregarla.</p>'}`;
      $$('li input', cont).forEach(i => i.onchange = () => {
        const id = i.closest('li').dataset.id, p = D.productos.find(x => x.id === id), c = Math.min(p.stock, Math.floor(+i.value));
        if (c > 0) t[id] = c; else delete t[id];
        dibujar();
      });
      const f = $('form', cont);
      if (f) f.onsubmit = e => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(f));
        UI.ocupado(e.submitter, async () => {
          await P.hacer('vender', { ...datos, items: Object.entries(t).map(([id, cantidad]) => ({ id, cantidad })) });
          borradores.ventas = {}; UI.toast('Venta registrada'); P.pintar();
        });
      };
    };
    selector(v, D, t, {
      dibujarLineas: dibujar, alElegir: p => {
        if ((t[p.id] || 0) >= p.stock) return UI.toast(p.stock ? `Solo hay ${p.stock}` : 'No hay stock de esa pieza', true);
        t[p.id] = (t[p.id] || 0) + 1;
      }
    });
    dibujar();
  }

  /* ---------- compras ---------- */
  function compras(v, D) {
    const t = borradores.compras;
    v.innerHTML = `<div class="dos">
      <section><h2>Piezas que llegaron</h2><input id="buscar" type="search" placeholder="Buscar pieza"><div class="hallados" id="hallados"></div></section>
      <section id="ticket"></section></div>`;
    let proveedor = '';
    const dibujar = () => {
      const ls = Object.entries(t).map(([id, l]) => ({ p: D.productos.find(p => p.id === id), l })).filter(x => x.p), cont = $('#ticket', v);
      const total = () => Object.values(t).reduce((s, l) => s + l.cantidad * l.costo, 0);
      cont.toggleAttribute('data-borrador', ls.length > 0);
      cont.innerHTML = `<h2>Compra actual</h2>${ls.length ? `<form class="form"><label>Proveedor<input name="proveedor" maxlength="80" value="${esc(proveedor)}"></label>
        <ul class="lineas compra">${ls.map(({ p, l }) => `<li data-id="${esc(p.id)}"><span>${esc(p.nombre)}<small>${esc(p.codigo)}</small></span>
          <label>Cantidad<input type="number" data-k="cantidad" min="1" step="1" required value="${l.cantidad}"></label>
          <label>Costo c/u<input type="number" data-k="costo" min="0" step="0.01" required value="${l.costo}"></label>
          <button type="button" class="btn texto" data-quitar>Quitar</button></li>`).join('')}</ul>
        <p class="total"><span>Total</span><b id="tc">${bs(total())}</b></p><button class="btn grande">Registrar compra</button></form>`
        : '<p class="nada">Toca una pieza para agregarla. Si es nueva, créala primero en Registro de productos.</p>'}`;
      const f = $('form', cont); if (!f) return;
      f.proveedor.oninput = e => proveedor = e.target.value;
      f.oninput = e => { const li = e.target.closest('li'); if (li) { t[li.dataset.id][e.target.dataset.k] = +e.target.value; $('#tc', cont).textContent = bs(total()); } };
      $$('[data-quitar]', cont).forEach(b => b.onclick = () => { delete t[b.closest('li').dataset.id]; dibujar(); });
      f.onsubmit = e => {
        e.preventDefault();
        UI.ocupado(e.submitter, async () => {
          await P.hacer('comprar', { proveedor, items: Object.entries(t).map(([id, l]) => ({ id, ...l })) });
          borradores.compras = {}; UI.toast('Compra registrada: el stock subió'); P.pintar();
        });
      };
    };
    selector(v, D, t, { dibujarLineas: dibujar, alElegir: p => { if (!t[p.id]) t[p.id] = { cantidad: 1, costo: p.costo }; } });
    dibujar();
  }

  function basecompras(v, D) {
    v.innerHTML = `${fechas()}<div id="t"></div>`;
    const lista = D.compras.filter(c => c.fecha.slice(0, 10) >= filtro.desde && c.fecha.slice(0, 10) <= filtro.hasta).reverse();
    $('#t', v).innerHTML = `<p>${lista.length} compras por <b>${bs(P.sumar(lista, c => c.total))}</b></p>` +
      tabla([['Fecha'], ['Proveedor'], ['Detalle'], ['Total', 1], ['Registró']],
        lista.map(c => [UI.fechaHora(c.fecha), esc(c.proveedor), c.items.map(i => `${i.cantidad} × ${esc(i.nombre)} a ${bs(i.costo)}`).join('<br>'), bs(c.total), esc(c.usuario)]));
    alCambiarFechas(v, () => basecompras(v, D));
    $('#csv', v).onclick = () => csv('compras', [['Fecha', 'Proveedor', 'Código', 'Pieza', 'Cantidad', 'Costo unitario'],
      ...lista.flatMap(c => c.items.map(i => [c.fecha.slice(0, 10), c.proveedor, i.codigo, i.nombre, i.cantidad, i.costo]))]);
  }

  /* ---------- productos ---------- */
  function formProducto(p, D) {
    const nuevo = !p.id;
    const d = UI.modal(`<h2>${nuevo ? 'Nueva pieza' : 'Editar pieza'}</h2><form class="form dos-col">
      <label>Código<input name="codigo" required maxlength="30" value="${esc(p.codigo)}"></label>
      <label>Nombre<input name="nombre" required maxlength="90" value="${esc(p.nombre)}"></label>
      <label>Categoría<select name="categoria">${UI.CATEGORIAS.map(c => `<option${c === p.categoria ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Marca<input name="marca" maxlength="40" value="${esc(p.marca)}"></label>
      <label class="todo">Motos compatibles <small>Separadas por coma. Escribe «Universal» si sirve para todas.</small><input name="compatible" maxlength="200" value="${esc(p.compatible)}" placeholder="Honda CG 150, Yamaha YBR 125"></label>
      <label class="todo">Descripción<textarea name="descripcion" maxlength="400" rows="2">${esc(p.descripcion)}</textarea></label>
      <label>Precio de venta (Bs)<input name="precio" type="number" min="0.01" step="0.01" required value="${p.precio ?? ''}"></label>
      <label>Costo (Bs)<input name="costo" type="number" min="0" step="0.01" value="${p.costo ?? ''}"></label>
      <label>Avisar cuando queden<input name="minimo" type="number" min="0" step="1" value="${p.minimo ?? 3}"></label>
      <label>Ubicación en tienda<input name="ubicacion" maxlength="40" value="${esc(p.ubicacion)}" placeholder="Estante B2"></label>
      <label class="todo">Foto<input type="file" accept="image/*" id="foto"></label>
      <label class="check todo"><input type="checkbox" name="visible"${p.activo === 'no' ? '' : ' checked'}> Mostrar en el catálogo</label>
      <div class="fila fin todo">${nuevo ? '' : '<button type="button" class="btn texto" data-borrar>Eliminar pieza</button>'}<button class="btn">Guardar pieza</button></div></form>`, 'ancho');
    const f = $('form', d);
    f.onsubmit = e => {
      e.preventDefault();
      UI.ocupado(e.submitter, async () => {
        const datos = Object.fromEntries(new FormData(f)), archivo = $('#foto', d).files[0];
        datos.id = p.id; datos.activo = f.visible.checked ? 'si' : 'no';
        if (archivo) datos.foto = await UI.reducir(archivo);
        await P.hacer('guardarProducto', { datos }); d.close(); UI.toast('Pieza guardada'); P.pintar();
      });
    };
    const borrar = $('[data-borrar]', d);
    if (borrar) borrar.onclick = async () => {
      if (!await UI.confirmar('¿Eliminar esta pieza?', `«${p.nombre}» dejará de aparecer. Las ventas anteriores se conservan.`, 'Eliminar', true)) return;
      d.close(); accion(borrar, 'eliminarProducto', { id: p.id }, 'Pieza eliminada');
    };
  }
  function productos(v, D) {
    v.innerHTML = `<div class="fila filtros"><input id="q" type="search" placeholder="Buscar" value="${esc(filtro.q)}" aria-label="Buscar"><button class="btn" id="nuevo">Nueva pieza</button></div><div id="t"></div>`;
    const dibujar = () => {
      const l = D.productos.filter(p => coincide(`${p.nombre} ${p.codigo} ${p.categoria} ${p.compatible}`, filtro.q)).sort((a, b) => a.nombre.localeCompare(b.nombre));
      $('#t', v).innerHTML = tabla([['Pieza'], ['Categoría'], ['Precio', 1], ['Costo', 1], ['Catálogo'], ['']],
        l.map(p => [`<b>${esc(p.nombre)}</b><br><small>${esc(p.codigo)}</small>`, esc(p.categoria), bs(p.precio), bs(p.costo), p.activo === 'si' ? 'Visible' : 'Oculta', `<button class="btn suave" data-id="${esc(p.id)}">Editar</button>`]),
        'Crea tu primera pieza con «Nueva pieza».');
      $$('#t [data-id]', v).forEach(b => b.onclick = () => formProducto(D.productos.find(p => p.id === b.dataset.id), D));
    };
    $('#q', v).oninput = e => { filtro.q = e.target.value; dibujar(); };
    $('#nuevo', v).onclick = () => formProducto({}, D);
    dibujar();
  }

  function imagenes(v, D) {
    const l = activos(D).sort((a, b) => !!a.fotoId - !!b.fotoId);
    v.innerHTML = `<p>Toca una pieza para tomar o elegir su foto. Las que no tienen foto salen primero.</p>
      <div class="fotos">${l.map(p => `<label>${UI.foto(p, 300)}<span>${esc(p.nombre)}</span><input type="file" accept="image/*" data-id="${esc(p.id)}"></label>`).join('')}</div>
      <p><a href="#panel/ajustes">El logo y el QR de pago se suben en Datos del negocio.</a></p>`;
    $$('[data-id]', v).forEach(i => i.onchange = async () => {
      const p = D.productos.find(x => x.id === i.dataset.id), caja = i.closest('label');
      caja.classList.add('girando');
      try {
        const foto = await UI.reducir(i.files[0]);
        await P.hacer('guardarProducto', { datos: { ...p, activo: p.activo, foto } });
        UI.toast('Foto guardada'); P.pintar();
      } catch (e) { UI.toast(e.message, true); caja.classList.remove('girando'); }
    });
  }

  /* ---------- inventario ---------- */
  function inventario(v, D) {
    const admin = D.yo.rol === 'admin';
    const niveles = { '': ['Todo', () => true], poco: ['Por reponer', p => p.stock > 0 && p.stock <= p.minimo], cero: ['Agotado', p => p.stock <= 0] };
    const l = activos(D).filter(niveles[filtro.inv][1]);
    const reservado = {};
    D.pedidos.filter(o => o.estado === 'pendiente' || o.estado === 'enviado').forEach(o => o.items.forEach(i => reservado[i.id] = (reservado[i.id] || 0) + i.cantidad));
    v.innerHTML = `<div class="rango">${Object.entries(niveles).map(([k, n]) => `<button data-n="${k}" aria-pressed="${k === filtro.inv}">${n[0]}</button>`).join('')}
      <button class="btn suave" id="csv">Descargar para Excel</button>
      ${admin ? `<p>Mercadería: <b>${bs(P.sumar(activos(D), p => p.stock * p.costo))}</b> al costo y <b>${bs(P.sumar(activos(D), p => p.stock * p.precio))}</b> a precio de venta.</p>` : ''}</div>
      ${tabla([['Pieza'], ['Ubicación'], ['Nivel'], ['Stock', 1], ['Apartado', 1], ['Precio', 1]],
        l.map(p => [`<b>${esc(p.nombre)}</b><br><small>${esc(p.codigo)}</small>`, esc(p.ubicacion), UI.tanque(p.stock, p.minimo, false), num(p.stock), num(reservado[p.id] || 0), bs(p.precio)]),
        'No hay piezas en este nivel.')}`;
    $$('[data-n]', v).forEach(b => b.onclick = () => { filtro.inv = b.dataset.n; inventario(v, D); });
    $('#csv', v).onclick = () => csv('inventario', [['Código', 'Pieza', 'Categoría', 'Ubicación', 'Stock', 'Mínimo', 'Precio'], ...l.map(p => [p.codigo, p.nombre, p.categoria, p.ubicacion, p.stock, p.minimo, p.precio])]);
  }

  function inicial(v, D) {
    v.innerHTML = `<p>Cuenta lo que hay en la tienda y escribe la cantidad y el costo. Solo se guardan las filas que cambies.</p>
      <form>${tabla([['Pieza'], ['Cantidad contada', 1], ['Costo c/u (Bs)', 1]],
        activos(D).map(p => [`<b>${esc(p.nombre)}</b><br><small>${esc(p.codigo)}</small>`,
          `<input type="number" min="0" step="1" data-id="${esc(p.id)}" data-k="cantidad" value="${p.stock}" data-antes="${p.stock}" aria-label="Cantidad de ${esc(p.nombre)}">`,
          `<input type="number" min="0" step="0.01" data-k="costo" value="${p.costo}" data-antes="${p.costo}" aria-label="Costo de ${esc(p.nombre)}">`]),
        'Primero crea piezas en Registro de productos.')}
      <button class="btn grande">Guardar inventario inicial</button></form>`;
    const f = $('form', v);
    f.oninput = () => f.setAttribute('data-borrador', '');
    f.onsubmit = e => {
      e.preventDefault();
      const items = $$('tbody tr', f).map(tr => { const [c, k] = $$('input', tr); return (c.value !== c.dataset.antes || k.value !== k.dataset.antes) && { id: c.dataset.id, cantidad: +c.value, costo: +k.value }; }).filter(Boolean);
      if (!items.length) return UI.toast('No cambiaste ninguna fila');
      UI.ocupado(e.submitter, async () => { await P.hacer('inventarioInicial', { items: items.slice(0, 100) }); UI.toast(`${Math.min(items.length, 100)} piezas guardadas`); P.pintar(); });
    };
  }

  function ajuste(v, D) {
    v.innerHTML = `<p>Para cuando lo que hay en el estante no coincide con el sistema.</p><form class="form angosto">
      <label>Pieza<select name="id" required><option value="">Elige una pieza</option>${activos(D).map(p => `<option value="${esc(p.id)}">${esc(p.nombre)} (${esc(p.codigo)})</option>`).join('')}</select></label>
      <p id="actual"></p>
      <label>Cantidad que hay en el estante<input name="real" type="number" min="0" step="1" required></label>
      <label>Motivo<input name="motivo" required maxlength="200" placeholder="Pieza dañada, conteo, devolución"></label>
      <button class="btn">Ajustar stock</button></form>`;
    const f = $('form', v);
    f.oninput = () => f.setAttribute('data-borrador', '');
    f.id.onchange = () => { const p = D.productos.find(x => x.id === f.id.value); $('#actual', v).textContent = p ? `El sistema registra ${p.stock}.` : ''; };
    f.onsubmit = e => { e.preventDefault(); accion(e.submitter, 'ajustar', Object.fromEntries(new FormData(f)), 'Stock ajustado'); };
  }

  function historico(v, D) {
    v.innerHTML = `${fechas()}<div id="t"></div>`;
    const l = D.movimientos.filter(m => m.fecha.slice(0, 10) >= filtro.desde && m.fecha.slice(0, 10) <= filtro.hasta).reverse();
    $('#t', v).innerHTML = tabla([['Fecha'], ['Movimiento'], ['Pieza'], ['Cantidad', 1], ['Quedó', 1], ['Usuario'], ['Nota']],
      l.slice(0, 400).map(m => [UI.fechaHora(m.fecha), esc(m.tipo), esc(m.producto), (m.cantidad > 0 ? '+' : '') + num(m.cantidad), num(m.saldo), esc(m.usuario), esc(m.nota)]), 'No hubo movimientos en estas fechas.');
    alCambiarFechas(v, () => historico(v, D));
    $('#csv', v).onclick = () => csv('historico', [['Fecha', 'Movimiento', 'Pieza', 'Cantidad', 'Quedó', 'Usuario', 'Nota'], ...l.map(m => [m.fecha, m.tipo, m.producto, m.cantidad, m.saldo, m.usuario, m.nota])]);
  }

  /* ---------- ventas y ganancias ---------- */
  function listaVentas(v, D, lista, repetir) {
    const admin = D.yo.rol === 'admin';
    $('#t', v).innerHTML = `<p>${lista.length} ventas por <b>${bs(P.sumar(lista, o => o.total))}</b></p>` +
      tabla([['Fecha'], ['Venta'], ['Cliente'], ['Detalle'], ['Pago'], ['Total', 1], ...(admin ? [['']] : [])],
        lista.slice().sort((a, b) => b.pagadoEn.localeCompare(a.pagadoEn)).map(o => [UI.fechaHora(o.pagadoEn), `${esc(o.id)}<br><small>${o.canal}, ${esc(o.atendio)}</small>`, esc(o.cliente),
          o.items.map(i => `${i.cantidad} × ${esc(i.nombre)}`).join('<br>'), esc(o.metodo), bs(o.total), ...(admin ? [`<button class="btn texto" data-anular="${esc(o.id)}">Anular</button>`] : [])]),
        'Todavía no hay ventas en estas fechas.');
    $$('[data-anular]', v).forEach(b => b.onclick = async () => {
      if (await UI.confirmar('¿Anular esta venta?', 'El stock vuelve al inventario y la venta deja de contar. El dinero se devuelve aparte.', 'Anular venta', true))
        accion(b, 'anular', { id: b.dataset.anular }, 'Venta anulada');
    });
  }
  function diarias(v, D) {
    v.innerHTML = '<div id="t"></div>';
    const hoy = UI.dia(), l = P.ventasEntre(hoy, hoy);
    listaVentas(v, D, l);
    const porPago = m => bs(P.sumar(l.filter(o => o.metodo === m), o => o.total));
    v.insertAdjacentHTML('afterbegin', `<p>En efectivo: <b>${porPago('Efectivo')}</b>. Por QR: <b>${porPago('QR')}</b>.</p>`);
  }
  function reporte(v, D) {
    v.innerHTML = `${fechas()}<div id="t"></div>`;
    const l = P.ventasEntre(filtro.desde, filtro.hasta);
    listaVentas(v, D, l);
    alCambiarFechas(v, () => reporte(v, D));
    $('#csv', v).onclick = () => csv('ventas', [['Fecha', 'Venta', 'Canal', 'Cliente', 'Código', 'Pieza', 'Cantidad', 'Precio', 'Costo', 'Pago', 'Vendedor'],
      ...l.flatMap(o => o.items.map(i => [o.pagadoEn.slice(0, 10), o.id, o.canal, o.cliente, i.codigo, i.nombre, i.cantidad, i.precio, i.costo, o.metodo, o.atendio]))]);
  }
  function serie(v, nombre, f) {
    v.innerHTML = '<section class="hoja"><h2>Últimos 30 días</h2><div id="g"></div></section>';
    Graficas.columnas($('#g', v), P.porDia(30, f), { nombre });
  }
  const pordia = v => serie(v, 'Ventas', o => o.total);
  const ganancias = v => serie(v, 'Ganancia', P.gananciaDe);

  function top(v) {
    v.innerHTML = `${fechas()}<section class="hoja"><h2>Unidades vendidas</h2><div id="t"></div></section>`;
    const l = P.ranking(filtro.desde, filtro.hasta).sort((a, b) => b.valor - a.valor).slice(0, 10);
    Graficas.ranking($('#t', v), l);
    alCambiarFechas(v, () => top(v));
    $('#csv', v).onclick = () => csv('mas-vendidos', [['Código', 'Pieza', 'Unidades', 'Vendido Bs'], ...l.map(x => [x.codigo, x.nombre, x.valor, x.ventas.toFixed(2)])]);
  }
  function utilidad(v, D) {
    const ventasP = P.ventasEntre(filtro.desde, filtro.hasta);
    const vend = P.sumar(ventasP, o => o.total), costo = P.sumar(ventasP, P.costoDe), imp = P.sumar(ventasP, o => o.impuesto);
    const l = P.ranking(filtro.desde, filtro.hasta).sort((a, b) => (b.ventas - b.costo) - (a.ventas - a.costo));
    v.innerHTML = `${fechas()}<div class="cifras">${[['Vendido', vend], ['Costo de lo vendido', costo], ['Impuesto', imp], ['Utilidad', vend - costo - imp]].map(([t, n]) => `<div class="cifra"><span>${t}</span><b>${bs(n)}</b></div>`).join('')}</div>
      ${tabla([['Pieza'], ['Unidades', 1], ['Vendido', 1], ['Costo', 1], ['Margen antes de impuesto', 1]],
        l.map(x => [esc(x.nombre), num(x.valor), bs(x.ventas), bs(x.costo), bs(x.ventas - x.costo)]), 'Todavía no hay ventas en estas fechas.')}`;
    alCambiarFechas(v, () => utilidad(v, D));
    $('#csv', v).onclick = () => csv('utilidad', [['Código', 'Pieza', 'Unidades', 'Vendido', 'Costo', 'Margen'], ...l.map(x => [x.codigo, x.nombre, x.valor, x.ventas.toFixed(2), x.costo.toFixed(2), (x.ventas - x.costo).toFixed(2)])]);
  }

  /* ---------- usuarios ---------- */
  function formUsuario(u) {
    const d = UI.modal(`<h2>${u.id ? 'Editar usuario' : 'Nuevo usuario'}</h2><form class="form">
      <label>Nombre<input name="nombre" required maxlength="60" value="${esc(u.nombre)}"></label>
      <label>Usuario<input name="usuario" required maxlength="30" autocapitalize="none" autocomplete="off" value="${esc(u.usuario)}"></label>
      <label>${u.id ? 'Contraseña nueva (vacío para no cambiarla)' : 'Contraseña'}<input name="clave" type="password" minlength="6" autocomplete="new-password"${u.id ? '' : ' required'}></label>
      <label>Puede<select name="rol"><option value="vendedor">Vender y atender pedidos</option><option value="admin"${u.rol === 'admin' ? ' selected' : ''}>Todo (administrador)</option></select></label>
      <label class="check"><input type="checkbox" name="act"${u.activo === 'no' ? '' : ' checked'}> Puede entrar</label>
      <button class="btn">Guardar usuario</button></form>`);
    const f = $('form', d);
    f.onsubmit = e => {
      e.preventDefault();
      const datos = { ...Object.fromEntries(new FormData(f)), id: u.id, activo: f.act.checked ? 'si' : 'no' };
      UI.ocupado(e.submitter, async () => { await P.hacer('guardarUsuario', { datos }); d.close(); UI.toast('Usuario guardado'); P.pintar(); });
    };
  }
  function usuarios(v, D) {
    v.innerHTML = `<div class="fila filtros"><button class="btn" id="nuevo">Nuevo usuario</button></div>` +
      tabla([['Nombre'], ['Usuario'], ['Rol'], ['Acceso'], ['']], D.usuarios.map(u => [esc(u.nombre), esc(u.usuario), u.rol === 'admin' ? 'Administrador' : 'Vendedor', u.activo === 'si' ? 'Activo' : 'Bloqueado', `<button class="btn suave" data-id="${esc(u.id)}">Editar</button>`]));
    $('#nuevo', v).onclick = () => formUsuario({});
    $$('[data-id]', v).forEach(b => b.onclick = () => formUsuario(D.usuarios.find(u => u.id === b.dataset.id)));
  }

  /* ---------- ajustes e impuestos ---------- */
  function guardarAjustes(boton, D, cambios) {
    return accion(boton, 'guardarAjustes', { datos: { ...D.ajustes, ...cambios } }, 'Datos guardados');
  }
  function impuestos(v, D) {
    const mes = UI.dia().slice(0, 7), l = P.ventasEntre(mes + '-01', UI.dia());
    v.innerHTML = `<div class="cifras"><div class="cifra"><span>Vendido este mes</span><b>${bs(P.sumar(l, o => o.total))}</b></div><div class="cifra"><span>Impuesto calculado este mes</span><b>${bs(P.sumar(l, o => o.impuesto))}</b></div></div>
      <form class="form angosto"><label>Porcentaje de impuesto incluido en el precio<input name="impuesto" type="number" min="0" max="60" step="0.01" required value="${D.ajustes.impuesto}"></label>
      <p><small>Se aplica a las ventas nuevas. Es un cálculo de control; consulta a tu contador para la declaración.</small></p><button class="btn">Guardar impuesto</button></form>`;
    const f = $('form', v);
    f.oninput = () => f.setAttribute('data-borrador', '');
    f.onsubmit = e => { e.preventDefault(); guardarAjustes(e.submitter, D, { impuesto: f.impuesto.value }); };
  }
  function ajustes(v, D) {
    const a = D.ajustes, dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const campo = (n, t, extra = '') => `<label>${t}<input name="${n}" value="${esc(a[n])}" ${extra}></label>`;
    v.innerHTML = `<form class="form dos-col hoja">
      ${campo('negocio', 'Nombre del negocio', 'required maxlength="40"')}
      ${campo('whatsapp', 'WhatsApp de ventas', 'inputmode="tel" placeholder="7XXXXXXX"')}
      ${campo('direccion', 'Dirección', 'maxlength="120"')}
      ${campo('mapa', 'Enlace de Google Maps', 'type="url" placeholder="https://maps.app.goo.gl/…"')}
      ${campo('abre', 'Abre a las', 'type="time" required')}
      ${campo('cierra', 'Cierra a las', 'type="time" required')}
      <fieldset class="todo"><legend>Días que atiende</legend>${[1, 2, 3, 4, 5, 6, 0].map(i => `<label class="check"><input type="checkbox" name="d" value="${i}"${String(a.dias).includes(String(i)) ? ' checked' : ''}> ${dias[i]}</label>`).join('')}</fieldset>
      ${campo('reservaMin', 'Minutos que se apartan las piezas sin pago', 'type="number" min="10" max="1440" required')}
      ${campo('qrTitular', 'Nombre que aparece bajo el QR', 'maxlength="80"')}
      <label>Imagen del QR de pago<input type="file" accept="image/*" id="qr">${a.qrId ? `<img class="muestra" src="${esc(UI.img(a.qrId, 300))}" alt="QR actual">` : '<small>Aún no subiste el QR.</small>'}</label>
      <label>Logo<input type="file" accept="image/*" id="logo">${a.logoId ? `<img class="muestra" src="${esc(UI.img(a.logoId, 300))}" alt="Logo actual">` : '<small>Aún no subiste el logo.</small>'}</label>
      <button class="btn grande todo">Guardar datos</button></form>`;
    const f = $('form', v);
    f.oninput = () => f.setAttribute('data-borrador', '');
    f.onsubmit = async e => {
      e.preventDefault();
      const cambios = Object.fromEntries(new FormData(f)); delete cambios.d;
      cambios.dias = $$('[name=d]:checked', f).map(i => i.value).join('');
      const qr = $('#qr', v).files[0], logo = $('#logo', v).files[0];
      try {
        if (qr) cambios.qr = await UI.reducir(qr, 900, 'image/png');
        if (logo) cambios.logo = await UI.reducir(logo, 500, 'image/png');
      } catch (err) { return UI.toast('No pudimos leer la imagen', true); }
      guardarAjustes(e.submitter, D, cambios);
    };
  }

  return { pedidos, ventas, inventario, usuarios, impuestos, imagenes, historico, productos, inicial, compras, basecompras, reporte, pordia, diarias, top, utilidad, ganancias, ajuste, ajustes };
})();
