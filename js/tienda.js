/* Tienda del cliente: catálogo, carrito, pago con QR y seguimiento del pedido. */
window.Tienda = (function () {
  const { $, $$, esc, bs } = UI;
  let negocio = {}, productos = [], reloj = 0, vivo = false;
  const filtro = { q: '', marca: '', moto: '', cat: '', solo: false, orden: 'nombre' };
  const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } };
  const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let carrito = leer('mr-carrito', {});

  const app = () => $('#app');
  const modelos = p => String(p.compatible || '').split(',').map(s => s.trim()).filter(Boolean);
  const porId = id => productos.find(p => p.id === id);

  function abierto() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/La_Paz', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), h = `${p.hour}:${p.minute}`;
    return String(negocio.dias).includes(String(dia)) && h >= negocio.abre && h < negocio.cierra;
  }
  function textoDias() {
    const d = String(negocio.dias || ''), n = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    if (d.length === 7) return 'Todos los días';
    if (d === '123456') return 'Lunes a sábado';
    if (d === '12345') return 'Lunes a viernes';
    return [...d].map(i => n[i]).join(', ');
  }

  const logo = () => `<a class="marca" href="#">${negocio.logoId ? `<img src="${esc(UI.img(negocio.logoId, 200))}" alt="">` : `<span class="emblema">${icono('moto')}</span>`}<span>${esc(negocio.nombre || 'Motorrepuestos')}</span></a>`;
  function cinta() {
    const si = abierto();
    return `<div class="cinta"><div class="ancho">
      <span class="estado ${si ? 'si' : 'no'}"><b>${si ? 'Abierto ahora' : 'Cerrado ahora'}</b> ${textoDias()}, ${esc(negocio.abre)} a ${esc(negocio.cierra)}</span>
      ${negocio.direccion ? `<span>${icono('lugar')} ${negocio.mapa ? `<a href="${esc(negocio.mapa)}" target="_blank" rel="noopener">${esc(negocio.direccion)}</a>` : esc(negocio.direccion)}</span>` : ''}
    </div></div>`;
  }
  const cabecera = (extra = '') => `${cinta()}<header class="top"><div class="ancho">${logo()}${extra}</div></header>`;
  function pie() {
    return `<footer class="pie"><div class="ancho">
      <div>${logo()}<p>Repuestos para moto con stock real y pago por QR.</p></div>
      <div><h2>Visítanos</h2><p>${esc(negocio.direccion || 'Consulta nuestra dirección por WhatsApp')}</p><p>${textoDias()}, ${esc(negocio.abre)} a ${esc(negocio.cierra)}</p>${negocio.mapa ? `<p><a href="${esc(negocio.mapa)}" target="_blank" rel="noopener">Ver en el mapa</a></p>` : ''}</div>
      <div><h2>Contacto</h2>${negocio.whatsapp ? `<p><a href="${esc(wa('Hola, quiero consultar por un repuesto.'))}" target="_blank" rel="noopener">${icono('whatsapp')} Escríbenos por WhatsApp</a></p>` : ''}<p><a href="#panel">Ingreso del personal</a></p></div>
    </div></footer>`;
  }

  /* ---------- catálogo ---------- */
  async function abrir() {
    cerrar(); vivo = true;
    app().innerHTML = '<p class="cargando">Cargando el catálogo…</p>';
    try { await traer(); } catch (e) { if (vivo) app().innerHTML = `<div class="vacio"><h2>No pudimos abrir el catálogo</h2><p>${esc(e.message)}</p><button class="btn" onclick="App.ruta()">Reintentar</button></div>`; return; }
    if (!vivo) return;
    pintar();
    reloj = setInterval(async () => { if (document.hidden) return; try { const antes = JSON.stringify(productos); await traer(); if (vivo && antes !== JSON.stringify(productos)) { lista(); barra(); } } catch (e) {} }, 45000);
  }
  async function traer() {
    const r = await UI.api('catalogo');
    negocio = r.negocio; productos = r.productos;
    document.title = `${negocio.nombre} · catálogo`;
    let cambio = false;
    Object.keys(carrito).forEach(id => {
      const p = porId(id), max = p ? p.disponible : 0;
      if (carrito[id] > max) { cambio = true; if (max) carrito[id] = max; else delete carrito[id]; }
    });
    if (cambio) { poner('mr-carrito', carrito); if ($('#catalogo')) UI.toast('Ajustamos tu carrito: cambió el stock'); }
  }

  const marcaDe = m => m.split(' ')[0];
  const listaModelos = () => [...new Set(productos.flatMap(modelos))].filter(m => m.toLowerCase() !== 'universal').sort((a, b) => a.localeCompare(b));

  function pintar() {
    const motos = listaModelos(), marcas = [...new Set(motos.map(marcaDe))];
    const cats = UI.CATEGORIAS.filter(c => productos.some(p => p.categoria === c));
    const mios = leer('mr-pedidos', []);
    app().innerHTML = `<div class="tienda">${cabecera(`
      <label class="busca">${icono('buscar')}<input id="q" type="search" placeholder="Busca por pieza, código o marca" aria-label="Buscar repuestos" value="${esc(filtro.q)}"></label>
      ${mios.length ? `<a class="accion" href="#p=${esc(mios[mios.length - 1].token)}">${icono('pedidos')}<span>Mi pedido</span></a>` : ''}
      <button class="accion" id="ver-carro">${icono('carrito')}<span>Carrito</span><b id="carro-n" class="globito" hidden></b></button>`)}
    <section class="hero"><div class="ancho">
      <div class="hero-texto">
        <h1>Repuestos que le quedan a tu moto</h1>
        <p>Elige marca y modelo. Ves lo que hay en tienda, lo apartas y pagas con QR.</p>
        <div class="selector">
          <label>Marca<select id="marca-moto"><option value="">Todas</option>${marcas.map(m => `<option${m === filtro.marca ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
          <label>Modelo<select id="modelo-moto"></select></label>
          <button class="btn" id="ver-piezas">Ver repuestos</button>
        </div>
      </div>
      <div class="hero-arte" aria-hidden="true">${ilustracion('Frenos', '', 'a1')}${ilustracion('Transmisión', '', 'a2')}${ilustracion('Suspensión', '', 'a3')}</div>
    </div></section>
    <ul class="ventajas ancho">
      <li>${icono('inventario')}<span><b>Stock real</b>Lo que ves es lo que hay en tienda</span></li>
      <li>${icono('qr')}<span><b>Pago con QR</b>Desde la app de tu banco</span></li>
      <li>${icono('escudo')}<span><b>Piezas apartadas</b>Nadie se las lleva mientras pagas</span></li>
    </ul>
    <main class="ancho cuerpo" id="repuestos">
      <nav class="categorias" aria-label="Categorías">
        <button data-cat="">${ilustracion('Otros')}<span>Todo</span></button>
        ${cats.map(c => `<button data-cat="${esc(c)}">${ilustracion(c)}<span>${esc(c)}</span></button>`).join('')}
      </nav>
      <div class="herramientas-lista">
        <h2 id="cuenta" aria-live="polite"></h2>
        <label class="check"><input id="solo" type="checkbox"${filtro.solo ? ' checked' : ''}> Solo con stock</label>
        <select id="orden" aria-label="Ordenar"><option value="nombre">Ordenar por nombre</option><option value="barato">Menor precio primero</option><option value="caro">Mayor precio primero</option></select>
      </div>
      <div class="grilla" id="catalogo"></div>
    </main>
    ${pie()}
    <div id="barra"></div></div>`;
    const modelosDe = () => {
      $('#modelo-moto').innerHTML = '<option value="">Todos los modelos</option>' + motos.filter(m => !filtro.marca || marcaDe(m) === filtro.marca).map(m => `<option value="${esc(m)}"${m === filtro.moto ? ' selected' : ''}>${esc(m)}</option>`).join('');
    };
    modelosDe();
    $('#marca-moto').onchange = e => { filtro.marca = e.target.value; filtro.moto = ''; modelosDe(); lista(); };
    $('#modelo-moto').onchange = e => { filtro.moto = e.target.value; lista(); };
    $('#ver-piezas').onclick = () => $('#repuestos').scrollIntoView({ behavior: 'smooth' });
    $('#orden').value = filtro.orden;
    $('#q').oninput = e => { filtro.q = e.target.value; lista(); };
    $('#orden').onchange = e => { filtro.orden = e.target.value; lista(); };
    $('#solo').onchange = e => { filtro.solo = e.target.checked; lista(); };
    $$('[data-cat]').forEach(b => b.onclick = () => { filtro.cat = b.dataset.cat; lista(); });
    $('#ver-carro').onclick = () => lineas().length ? verCarrito() : UI.toast('Tu carrito está vacío');
    $('#catalogo').onclick = clicTarjeta;
    lista(); barra();
  }

  function visibles() {
    const q = filtro.q.trim().toLowerCase();
    return productos.filter(p =>
      (!q || [p.nombre, p.codigo, p.marca, p.compatible, p.categoria].join(' ').toLowerCase().includes(q)) &&
      (!filtro.cat || p.categoria === filtro.cat) &&
      (!(filtro.moto || filtro.marca) || modelos(p).some(m => m.toLowerCase() === 'universal' || (filtro.moto ? m === filtro.moto : marcaDe(m) === filtro.marca))) &&
      (!filtro.solo || p.disponible > 0)
    ).sort((a, b) => !a.disponible - !b.disponible || (filtro.orden === 'barato' ? a.precio - b.precio : filtro.orden === 'caro' ? b.precio - a.precio : a.nombre.localeCompare(b.nombre)));
  }

  function lista() {
    const v = visibles();
    $$('[data-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === filtro.cat));
    const para = filtro.moto || filtro.marca;
    $('#cuenta').textContent = `${v.length === 1 ? '1 repuesto' : `${v.length} repuestos`}${para ? ` para ${para}` : ''}`;
    $('#catalogo').innerHTML = v.length ? v.map(p => {
      const n = carrito[p.id] || 0;
      return `<article class="pieza${p.disponible ? '' : ' agotada'}" data-id="${esc(p.id)}">
        <button class="foto" data-ver aria-label="Ver detalle de ${esc(p.nombre)}">${UI.foto(p)}</button>
        <div class="info">
          <p class="sub">${esc(p.marca || p.categoria)} <span>${esc(p.codigo)}</span></p>
          <h3>${esc(p.nombre)}</h3>
          <p class="compat">${esc(modelos(p).join(', ') || 'Consulta compatibilidad')}</p>
          <div class="pie-pieza">
            <b class="precio">${bs(p.precio)}</b>
            ${UI.tanque(p.disponible, p.minimo)}
          </div>
          ${!p.disponible ? (negocio.whatsapp ? `<a class="btn suave" target="_blank" rel="noopener" href="${esc(wa(`Hola, ¿cuándo tendrán ${p.nombre} (${p.codigo})?`))}">Preguntar cuándo llega</a>` : '<button class="btn suave" disabled>Agotado</button>')
          : n ? `<div class="en-carro"><span class="paso"><button data-menos aria-label="Quitar uno">−</button><output>${n}</output><button data-mas aria-label="Agregar uno"${n >= p.disponible ? ' disabled' : ''}>+</button></span><span>en tu carrito</span></div>`
          : '<button class="btn" data-agregar>Agregar al carrito</button>'}
        </div>
      </article>`;
    }).join('')
      : '<div class="vacio"><h2>No hay repuestos con esa búsqueda</h2><p>Prueba con otro modelo o quita los filtros.</p></div>';
  }

  function clicTarjeta(e) {
    const card = e.target.closest('.pieza'); if (!card) return;
    const p = porId(card.dataset.id);
    const paso = e.target.closest('[data-agregar],[data-mas]') ? 1 : e.target.closest('[data-menos]') ? -1 : 0;
    if (paso) {
      const n = Math.min(p.disponible, (carrito[p.id] || 0) + paso);
      if (n > 0) carrito[p.id] = n; else delete carrito[p.id];
      poner('mr-carrito', carrito);
      lista(); barra();
      $(`[data-id="${p.id}"] ${n > 0 ? (paso > 0 && n < p.disponible ? '[data-mas]' : '[data-menos]') : '[data-agregar]'}`)?.focus();
    }
    if (e.target.closest('[data-ver]')) UI.modal(`<div class="ficha"><div class="foto">${UI.foto(p, 1000)}</div><div><h2>${esc(p.nombre)}</h2>
      <p class="precio">${bs(p.precio)}</p>${UI.tanque(p.disponible, p.minimo)}<p>${esc(p.descripcion || '')}</p>
      <dl><dt>Sirve para</dt><dd>${esc(modelos(p).join(', ') || 'Consúltanos')}</dd><dt>Código</dt><dd>${esc(p.codigo)}</dd>${p.marca ? `<dt>Marca</dt><dd>${esc(p.marca)}</dd>` : ''}</dl></div></div>`, 'ancho');
  }

  const lineas = () => Object.entries(carrito).map(([id, cantidad]) => ({ p: porId(id), cantidad })).filter(l => l.p);
  const total = () => lineas().reduce((s, l) => s + l.p.precio * l.cantidad, 0);
  function barra() {
    const n = lineas().reduce((s, l) => s + l.cantidad, 0), b = $('#barra'); if (!b) return;
    const g = $('#carro-n'); g.textContent = n; g.hidden = !n;
    b.innerHTML = n ? `<button class="carro">${icono('carrito')}<span>Ver carrito (${n})</span><b>${bs(total())}</b></button>` : '';
    if (n) $('button', b).onclick = verCarrito;
  }

  function verCarrito() {
    const d = UI.modal('<div id="carro-cuerpo"></div>', 'cajon');
    const dibujar = () => {
      const ls = lineas();
      if (!ls.length) { d.close(); return; }
      const c = $('#carro-cuerpo', d), previo = c.querySelector('form'), v = previo ? Object.fromEntries(new FormData(previo)) : leer('mr-cliente', {});
      c.innerHTML = `<h2>Tu carrito</h2>
        <ul class="lineas">${ls.map(l => `<li data-id="${esc(l.p.id)}"><span>${esc(l.p.nombre)}<small>${bs(l.p.precio)} c/u</small></span>
          <span class="paso"><button type="button" data-menos aria-label="Menos">−</button><output>${l.cantidad}</output><button type="button" data-mas aria-label="Más">+</button></span>
          <b>${bs(l.p.precio * l.cantidad)}</b></li>`).join('')}</ul>
        <p class="total"><span>Total</span><b>${bs(total())}</b></p>
        <form class="form">
          <label>Tu nombre<input name="cliente" required minlength="3" maxlength="60" autocomplete="name" value="${esc(v.cliente)}"></label>
          <label>Tu celular<input name="telefono" required inputmode="tel" pattern="[0-9 +\\-]{7,20}" autocomplete="tel" value="${esc(v.telefono)}"></label>
          <label>Dirección de envío <small>Déjalo vacío si recoges en la tienda</small><input name="entrega" maxlength="200" autocomplete="street-address" value="${esc(v.entrega)}"></label>
          <button class="btn grande">Comprar y ver el QR</button>
        </form>`;
      $('form', c).onsubmit = async e => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.target));
        await UI.ocupado($('.grande', c), async () => {
          try {
            const r = await UI.api('crearPedido', { ...f, items: lineas().map(l => ({ id: l.p.id, cantidad: l.cantidad })) });
            poner('mr-cliente', f);
            poner('mr-pedidos', [...leer('mr-pedidos', []), { id: r.pedido.id, token: r.token }].slice(-10));
            carrito = {}; poner('mr-carrito', carrito);
            d.close(); location.hash = 'p=' + r.token;
          } catch (err) {
            await traer().catch(() => {}); lista(); barra(); dibujar(); // muestra el stock actualizado
            throw err;
          }
        });
      };
    };
    d.addEventListener('click', e => {
      const li = e.target.closest('li[data-id]'); if (!li) return;
      const id = li.dataset.id, paso = e.target.closest('[data-mas]') ? 1 : e.target.closest('[data-menos]') ? -1 : 0;
      if (!paso) return;
      carrito[id] = Math.min(porId(id).disponible, carrito[id] + paso);
      if (carrito[id] < 1) delete carrito[id];
      poner('mr-carrito', carrito); lista(); barra(); dibujar();
    });
    dibujar();
  }

  /* ---------- pedido: QR y comprobante ---------- */
  const wa = texto => `https://wa.me/${negocio.whatsapp.length === 8 ? '591' : ''}${negocio.whatsapp}?text=${encodeURIComponent(texto)}`;

  async function pedido(token) {
    cerrar(); vivo = true;
    app().innerHTML = '<p class="cargando">Buscando tu pedido…</p>';
    let antes = '';
    const cargar = async () => {
      const r = await UI.api('pedido', { token });
      negocio = r.negocio;
      const firma = JSON.stringify([r.pedido, r.negocio]);
      if (vivo && firma !== antes) { antes = firma; pintarPedido(token, r.pedido); }
    };
    try { await cargar(); } catch (e) { if (vivo) app().innerHTML = `<div class="vacio"><h2>No pudimos abrir el pedido</h2><p>${esc(e.message)}</p><a class="btn" href="#">Ir al catálogo</a></div>`; return; }
    reloj = setInterval(() => { if (!document.hidden) cargar().catch(() => {}); }, 15000);
  }

  function pintarPedido(token, o) {
    const paso = { pendiente: 1, enviado: 2, pagado: 3, entregado: 4 }[o.estado] || 0;
    const msg = `Hola ${negocio.nombre}, envío el comprobante de mi pedido ${o.id}.\nNombre: ${o.cliente}\nTotal: ${bs(o.total)}\n` +
      o.items.map(i => `- ${i.cantidad} x ${i.nombre} (${i.codigo})`).join('\n');
    const titulos = {
      pendiente: 'Paga con este QR', enviado: 'Estamos revisando tu pago', pagado: 'Pago aceptado', entregado: 'Pedido entregado',
      cancelado: 'Pedido cancelado', vencido: 'La reserva venció', anulado: 'Venta anulada'
    };
    const porPagar = o.estado === 'pendiente';
    app().innerHTML = `<div class="tienda">${cabecera()}
    <main class="pedido">
      <a class="volver" href="#">${icono('volver')} Volver al catálogo</a>
      <h1>${titulos[o.estado]}</h1>
      <p>Pedido <b>${esc(o.id)}</b></p>
      ${paso ? `<ol class="pasos">${['Pagar', 'Revisión', 'Aceptado', 'Entregado'].map((t, i) => `<li class="${i + 1 < paso || paso === 4 ? 'hecho' : i + 1 === paso ? 'ahora' : ''}">${t}</li>`).join('')}</ol>` : ''}
      ${o.aviso ? `<p class="aviso">${esc(o.aviso)}</p>` : ''}
      <p class="monto">${bs(o.total)}</p>
      ${porPagar ? `
        ${negocio.qrId ? `<figure class="qr"><img src="${esc(UI.img(negocio.qrId, 700))}" alt="Código QR para pagar">${negocio.qrTitular ? `<figcaption>${esc(negocio.qrTitular)}</figcaption>` : ''}</figure>`
          : '<p class="aviso">La tienda todavía no subió su QR. Pídelo por WhatsApp.</p>'}
        <p>Apartamos tus piezas hasta las ${new Date(o.expira).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/La_Paz' })}.</p>
        <ol class="como"><li>Escanea el QR con la app de tu banco y paga el monto exacto.</li><li>Guarda el comprobante.</li><li>Toca el botón y adjunta el comprobante en el chat de WhatsApp.</li></ol>` : ''}
      ${o.estado === 'enviado' ? '<p>Si todavía no adjuntaste la foto del comprobante, hazlo en el chat. Esta página cambia sola cuando lo aceptemos.</p>' : ''}
      ${negocio.whatsapp ? (porPagar ? `<a class="btn grande wa" id="enviar" href="${esc(wa(msg))}" target="_blank" rel="noopener">${icono('whatsapp')} Ya pagué: enviar comprobante</a>`
        : `<a class="btn suave grande" href="${esc(wa(msg))}" target="_blank" rel="noopener">${icono('whatsapp')} Escribir por WhatsApp</a>`)
        : '<p class="aviso">La tienda todavía no configuró su número de WhatsApp.</p>'}
      <ul class="lineas resumen">${o.items.map(i => `<li><span>${i.cantidad} × ${esc(i.nombre)}</span><b>${bs(i.precio * i.cantidad)}</b></li>`).join('')}</ul>
      <p class="sub">Entrega: ${esc(o.entrega)}. Guarda esta página para ver el estado de tu pedido.</p>
    </main></div>`;
    const b = $('#enviar');
    if (b) b.addEventListener('click', () => {
      UI.api('comprobanteEnviado', { token }).then(r => { if (vivo) pintarPedido(token, r.pedido); }).catch(e => UI.toast(e.message, true));
    });
  }

  function cerrar() { vivo = false; clearInterval(reloj); }
  return { abrir, pedido, cerrar };
})();
