/**
 * Motorrepuestos – Backend en Google Apps Script.
 * 1. Pegar en: Hoja de cálculo > Extensiones > Apps Script.
 * 2. Ejecutar la función  instalar  (muestra el usuario y la contraseña en el registro).
 * 3. Implementar > Nueva implementación > Aplicación web
 *      Ejecutar como: Yo      Quién tiene acceso: Cualquier persona
 *
 * El cliente solo recibe el catálogo y SU pedido. Costos, ganancias y usuarios requieren sesión.
 */
var CARPETA = 'Motorrepuestos_Imagenes';
var DIA = 86400000, MINUTO = 60000;
var TABLAS = {
  Productos: ['id', 'codigo', 'nombre', 'categoria', 'marca', 'compatible', 'descripcion', 'precio', 'costo', 'stock', 'minimo', 'ubicacion', 'fotoId', 'activo', 'creado'],
  Pedidos: ['id', 'token', 'creado', 'canal', 'cliente', 'telefono', 'entrega', 'items', 'total', 'impuesto', 'metodo', 'estado', 'expira', 'aviso', 'atendio', 'pagadoEn'],
  Compras: ['id', 'fecha', 'proveedor', 'items', 'total', 'usuario', 'nota'],
  Movimientos: ['id', 'fecha', 'tipo', 'productoId', 'producto', 'cantidad', 'saldo', 'usuario', 'nota'],
  Usuarios: ['id', 'usuario', 'nombre', 'rol', 'sal', 'clave', 'activo']
};
var NUMERICAS = ['precio', 'costo', 'stock', 'minimo', 'total', 'impuesto', 'cantidad', 'saldo'];
var AJUSTES_BASE = {
  negocio: 'Motorrepuestos', whatsapp: '', direccion: '', mapa: '', abre: '08:30', cierra: '19:00', dias: '123456',
  impuesto: 13, reservaMin: 60, qrId: '', logoId: '', qrTitular: ''
};

/* ---------------- instalación ---------------- */
function instalar() {
  Object.keys(TABLAS).forEach(hoja_);
  if (!leer_('Usuarios').length) {
    var clave = token_().slice(0, 10);
    crearUsuario_({ usuario: 'admin', nombre: 'Administrador', rol: 'admin' }, clave);
    PropertiesService.getScriptProperties().setProperty('claveInicial', clave);
  }
  var inicial = PropertiesService.getScriptProperties().getProperty('claveInicial');
  Logger.log(inicial ? 'Usuario: admin   Contraseña: ' + inicial + '   (cámbiala al entrar)' : 'Ya tienes usuarios creados.');
}

/** Si olvidas la contraseña del administrador, ejecuta esta función en el editor. */
function reiniciarClave() {
  var clave = token_().slice(0, 10);
  var x = leer_('Usuarios').filter(function (f) { return f.r.rol === 'admin'; })[0];
  if (!x) return instalar();
  x.r.sal = token_(); x.r.clave = huella_(x.r.sal, clave); x.r.activo = 'si';
  escribir_('Usuarios', x.fila, x.r);
  PropertiesService.getScriptProperties().deleteProperty('sesiones');
  CacheService.getScriptCache().remove('fallos_' + x.r.usuario);
  Logger.log('Usuario: ' + x.r.usuario + '   Contraseña: ' + clave);
}

/* ---------------- entrada HTTP ---------------- */
function doGet() { return salida_({ ok: true, app: 'motorrepuestos' }); }
function doPost(e) {
  var p;
  try { p = JSON.parse(e.postData.contents); } catch (err) { return salida_({ ok: false, error: 'Solicitud no válida' }); }
  return salida_(atender_(p));
}
function salida_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

var PUBLICAS = { catalogo: catalogo_, crearPedido: crearPedido_, pedido: verPedido_, comprobanteEnviado: comprobanteEnviado_, entrar: entrar_ };
var VENTA = { datos: datos_, atenderPedido: atenderPedido_, vender: vender_, cambiarClave: cambiarClave_ };
var ADMIN = {
  guardarProducto: guardarProducto_, eliminarProducto: eliminarProducto_, inventarioInicial: inventarioInicial_,
  comprar: comprar_, ajustar: ajustar_, anular: anular_, guardarAjustes: guardarAjustes_, guardarUsuario: guardarUsuario_
};
var SOLO_LECTURA = ['catalogo', 'pedido', 'datos'];

function atender_(p) {
  var lock = null;
  try {
    var a = String(p.action || '');
    if (SOLO_LECTURA.indexOf(a) < 0) { lock = LockService.getScriptLock(); lock.waitLock(20000); }
    if (PUBLICAS.hasOwnProperty(a)) return PUBLICAS[a](p);
    var yo = sesion_(p.sesion);
    if (!yo) return { ok: false, error: 'Vuelve a entrar con tu usuario', sesion: false };
    if (VENTA.hasOwnProperty(a)) return VENTA[a](p, yo);
    if (ADMIN.hasOwnProperty(a)) {
      if (yo.rol !== 'admin') return { ok: false, error: 'Solo el administrador puede hacer esto' };
      return ADMIN[a](p, yo);
    }
    return { ok: false, error: 'Acción desconocida' };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  } finally { if (lock) try { lock.releaseLock(); } catch (e) {} }
}

/* ---------------- hojas ---------------- */
function hoja_(nombre) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), s = ss.getSheetByName(nombre), cols = TABLAS[nombre];
  if (!s) { s = ss.insertSheet(nombre); s.getRange(1, 1, 1, cols.length).setValues([cols]); s.setFrozenRows(1); }
  return s;
}
function aCelda_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@']/.test(v)) return '\u200B' + v; // un texto nunca se ejecuta como fórmula
  return v;
}
function leer_(nombre) {
  var vals = hoja_(nombre).getDataRange().getValues(), head = vals[0], out = [];
  for (var i = 1; i < vals.length; i++) {
    var r = {};
    for (var j = 0; j < head.length; j++) {
      var v = vals[i][j];
      if (typeof v === 'string' && v.charAt(0) === '\u200B') v = v.slice(1);
      if (v instanceof Date) v = iso_(v.getTime());
      r[head[j]] = NUMERICAS.indexOf(head[j]) >= 0 ? Number(v) || 0 : String(v === undefined ? '' : v);
    }
    if (!r.id) continue;
    if (r.items !== undefined) { try { r.items = JSON.parse(r.items); } catch (e) { r.items = []; } }
    out.push({ fila: i + 1, r: r });
  }
  return out;
}
function escribir_(nombre, fila, r) {
  var cols = TABLAS[nombre], rng = hoja_(nombre).getRange(fila, 1, 1, cols.length);
  rng.setNumberFormats([cols.map(function (c) { return NUMERICAS.indexOf(c) >= 0 ? '0.##' : '@'; })]);
  rng.setValues([cols.map(function (c) { return aCelda_(r[c]); })]);
}
function agregar_(nombre, r) {
  var s = hoja_(nombre), fila = s.getLastRow() + 1;
  if (fila > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500);
  escribir_(nombre, fila, r);
  return r;
}
function buscar_(nombre, campo, valor) {
  if (!valor) return null;
  return leer_(nombre).filter(function (x) { return x.r[campo] === valor; })[0] || null;
}

/* ---------------- utilidades ---------------- */
function token_() { return Utilities.getUuid().replace(/-/g, ''); }
function id_(letra) { return letra + Date.now().toString(36).toUpperCase() + token_().slice(0, 4).toUpperCase(); }
function iso_(ms) { return new Date(ms - 4 * 3600000).toISOString().slice(0, 19) + '-04:00'; } // hora de Bolivia
function redondear_(n) { return Math.round(n * 100) / 100; }
function texto_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max); }
function numero_(v, min, max, nombre) {
  var n = Number(v);
  if (v === '' || v === null || v === undefined || !isFinite(n) || n < min || n > max) throw new Error('Revisa el campo: ' + nombre);
  return n;
}
function entero_(v, min, max, nombre) {
  var n = numero_(v, min, max, nombre);
  if (n !== Math.floor(n)) throw new Error(nombre + ' debe ser un número entero');
  return n;
}

/* ---------------- imágenes (públicas: son las del catálogo y el QR) ---------------- */
function carpeta_() {
  var it = DriveApp.getFoldersByName(CARPETA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA);
}
function guardarImagen_(dataUrl, nombre, anterior) {
  var m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=]+)$/.exec(String(dataUrl));
  if (!m || m[2].length > 2500000) throw new Error('La imagen no es válida o es muy grande');
  var f = carpeta_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nombre));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  if (anterior) try { DriveApp.getFileById(anterior).setTrashed(true); } catch (e) {}
  return f.getId();
}

/* ---------------- acceso ---------------- */
function huella_(sal, clave) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + '|' + clave, Utilities.Charset.UTF_8));
}
function crearUsuario_(u, clave) {
  var sal = token_();
  return agregar_('Usuarios', { id: id_('U'), usuario: u.usuario, nombre: u.nombre, rol: u.rol, sal: sal, clave: huella_(sal, clave), activo: 'si' });
}
function sesiones_() {
  var s = JSON.parse(PropertiesService.getScriptProperties().getProperty('sesiones') || '{}'), ahora = Date.now();
  Object.keys(s).forEach(function (k) { if (s[k].hasta < ahora) delete s[k]; });
  return s;
}
function guardarSesiones_(s) {
  var rec = {};
  Object.keys(s).sort(function (a, b) { return s[b].hasta - s[a].hasta; }).slice(0, 20).forEach(function (k) { rec[k] = s[k]; });
  PropertiesService.getScriptProperties().setProperty('sesiones', JSON.stringify(rec));
}
function sesion_(t) {
  var s = t && sesiones_()[t];
  if (!s) return null;
  var x = buscar_('Usuarios', 'id', s.id);
  return x && x.r.activo === 'si' ? x.r : null;
}
function nuevaSesion_(id) {
  var s = sesiones_(), t = token_();
  s[t] = { id: id, hasta: Date.now() + 7 * DIA };
  guardarSesiones_(s);
  return t;
}
function cerrarSesionesDe_(id) {
  var s = sesiones_();
  Object.keys(s).forEach(function (k) { if (s[k].id === id) delete s[k]; });
  guardarSesiones_(s);
}
function entrar_(p) {
  var usuario = texto_(p.usuario, 30).toLowerCase(), cache = CacheService.getScriptCache(), llave = 'fallos_' + usuario;
  var fallos = Number(cache.get(llave)) || 0;
  if (fallos >= 8) return { ok: false, error: 'Demasiados intentos. Espera 15 minutos.' };
  var x = buscar_('Usuarios', 'usuario', usuario);
  if (!x || x.r.activo !== 'si' || huella_(x.r.sal, String(p.clave || '')) !== x.r.clave) {
    cache.put(llave, String(fallos + 1), 900);
    return { ok: false, error: 'Usuario o contraseña incorrectos' };
  }
  cache.remove(llave);
  return { ok: true, sesion: nuevaSesion_(x.r.id) };
}
function cambiarClave_(p, yo) {
  var x = buscar_('Usuarios', 'id', yo.id), nueva = String(p.nueva || '');
  if (huella_(x.r.sal, String(p.actual || '')) !== x.r.clave) return { ok: false, error: 'La contraseña actual no coincide' };
  if (nueva.length < 6) return { ok: false, error: 'La contraseña nueva necesita al menos 6 caracteres' };
  x.r.sal = token_(); x.r.clave = huella_(x.r.sal, nueva);
  escribir_('Usuarios', x.fila, x.r);
  PropertiesService.getScriptProperties().deleteProperty('claveInicial');
  cerrarSesionesDe_(yo.id);
  return { ok: true, sesion: nuevaSesion_(yo.id) };
}
function guardarUsuario_(p, yo) {
  var d = p.datos || {}, x = d.id ? buscar_('Usuarios', 'id', d.id) : null;
  if (d.id && !x) throw new Error('No se encontró el usuario');
  var usuario = texto_(d.usuario, 30).toLowerCase(), nombre = texto_(d.nombre, 60), clave = String(d.clave || '');
  var rol = d.rol === 'admin' ? 'admin' : 'vendedor', activo = d.activo === 'no' ? 'no' : 'si';
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw new Error('El usuario usa de 3 a 30 letras o números, sin espacios');
  if (!nombre) throw new Error('Escribe el nombre de la persona');
  if ((!x || clave) && clave.length < 6) throw new Error('La contraseña necesita al menos 6 caracteres');
  var otro = buscar_('Usuarios', 'usuario', usuario);
  if (otro && (!x || otro.r.id !== x.r.id)) throw new Error('Ese usuario ya existe');
  if (!x) { var n = crearUsuario_({ usuario: usuario, nombre: nombre, rol: rol }, clave); return { ok: true, id: n.id }; }
  if (x.r.id === yo.id && (rol !== 'admin' || activo !== 'si')) throw new Error('No puedes quitarte tu propio acceso de administrador');
  x.r.usuario = usuario; x.r.nombre = nombre; x.r.rol = rol; x.r.activo = activo;
  if (clave) { x.r.sal = token_(); x.r.clave = huella_(x.r.sal, clave); }
  escribir_('Usuarios', x.fila, x.r);
  if ((clave && x.r.id !== yo.id) || activo === 'no') cerrarSesionesDe_(x.r.id);
  return { ok: true, id: x.r.id };
}

/* ---------------- ajustes ---------------- */
function ajustes_() {
  var a = JSON.parse(PropertiesService.getScriptProperties().getProperty('ajustes') || '{}'), o = {};
  Object.keys(AJUSTES_BASE).forEach(function (k) { o[k] = a[k] === undefined ? AJUSTES_BASE[k] : a[k]; });
  return o;
}
function guardarAjustes_(p) {
  var d = p.datos || {}, a = ajustes_();
  var hora = function (v, n) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error('Revisa la hora: ' + n); return v; };
  var mapa = texto_(d.mapa, 300);
  if (mapa && !/^https:\/\//i.test(mapa)) throw new Error('El enlace del mapa debe empezar con https://');
  a.negocio = texto_(d.negocio, 40) || AJUSTES_BASE.negocio;
  a.whatsapp = texto_(d.whatsapp, 20).replace(/\D/g, '');
  a.direccion = texto_(d.direccion, 120); a.mapa = mapa; a.qrTitular = texto_(d.qrTitular, 80);
  a.abre = hora(d.abre, 'apertura'); a.cierra = hora(d.cierra, 'cierre');
  a.dias = texto_(d.dias, 7).replace(/[^0-6]/g, '');
  a.impuesto = numero_(d.impuesto, 0, 60, 'impuesto');
  a.reservaMin = entero_(d.reservaMin, 10, 1440, 'minutos de reserva');
  if (d.qr) a.qrId = guardarImagen_(d.qr, 'qr-pago', a.qrId);
  if (d.logo) a.logoId = guardarImagen_(d.logo, 'logo', a.logoId);
  PropertiesService.getScriptProperties().setProperty('ajustes', JSON.stringify(a));
  return { ok: true, ajustes: a };
}

/* ---------------- stock ---------------- */
function estadoReal_(o, ahora) {
  return (o.estado === 'pendiente' || o.estado === 'enviado') && Date.parse(o.expira) < ahora ? 'vencido' : o.estado;
}
/** Unidades apartadas por pedidos que todavía esperan el pago. */
function reservas_(pedidos, ahora, excepto) {
  var res = {};
  pedidos.forEach(function (x) {
    var o = x.r, e = estadoReal_(o, ahora);
    if (o.id === excepto || (e !== 'pendiente' && e !== 'enviado')) return;
    o.items.forEach(function (i) { res[i.id] = (res[i.id] || 0) + i.cantidad; });
  });
  return res;
}
function mover_(x, delta, tipo, usuario, nota) {
  x.r.stock = x.r.stock + delta;
  escribir_('Productos', x.fila, x.r);
  agregar_('Movimientos', {
    id: id_('M'), fecha: iso_(Date.now()), tipo: tipo, productoId: x.r.id, producto: x.r.codigo + ' ' + x.r.nombre,
    cantidad: delta, saldo: x.r.stock, usuario: usuario, nota: nota || ''
  });
}
function porId_(lista) { var m = {}; lista.forEach(function (x) { m[x.r.id] = x; }); return m; }

/** Valida lo pedido contra el stock libre y arma las líneas con el precio del servidor. */
function armarItems_(items, pedidos, excepto) {
  if (!items || !items.length || items.length > 40) throw new Error('El pedido está vacío o tiene demasiadas líneas');
  var prods = porId_(leer_('Productos')), res = reservas_(pedidos, Date.now(), excepto), juntos = {};
  items.forEach(function (i) { juntos[i.id] = (juntos[i.id] || 0) + entero_(i.cantidad, 1, 999, 'cantidad'); });
  return Object.keys(juntos).map(function (id) {
    var x = prods[id], cant = juntos[id];
    if (!x || x.r.activo !== 'si') throw new Error('Una de las piezas ya no está a la venta');
    var libre = Math.max(0, x.r.stock - (res[id] || 0));
    if (cant > libre) throw new Error(libre ? 'De "' + x.r.nombre + '" solo quedan ' + libre : '"' + x.r.nombre + '" se agotó');
    return { id: id, codigo: x.r.codigo, nombre: x.r.nombre, cantidad: cant, precio: x.r.precio, costo: x.r.costo };
  });
}
function totales_(items) {
  var total = redondear_(items.reduce(function (s, i) { return s + i.precio * i.cantidad; }, 0));
  return { total: total, impuesto: redondear_(total * ajustes_().impuesto / 100) };
}

/* ---------------- tienda (público) ---------------- */
function negocio_() {
  var a = ajustes_();
  return { nombre: a.negocio, whatsapp: a.whatsapp, direccion: a.direccion, mapa: a.mapa, abre: a.abre, cierra: a.cierra, dias: a.dias, qrId: a.qrId, logoId: a.logoId, qrTitular: a.qrTitular };
}
function catalogo_() {
  var res = reservas_(leer_('Pedidos'), Date.now());
  return {
    ok: true, negocio: negocio_(),
    productos: leer_('Productos').filter(function (x) { return x.r.activo === 'si'; }).map(function (x) {
      var r = x.r;
      return {
        id: r.id, codigo: r.codigo, nombre: r.nombre, categoria: r.categoria, marca: r.marca, compatible: r.compatible,
        descripcion: r.descripcion, precio: r.precio, fotoId: r.fotoId, minimo: r.minimo, disponible: Math.max(0, r.stock - (res[r.id] || 0))
      };
    })
  };
}
function vistaPedido_(o) {
  return {
    id: o.id, creado: o.creado, cliente: o.cliente, entrega: o.entrega, total: o.total, estado: estadoReal_(o, Date.now()), expira: o.expira, aviso: o.aviso,
    items: o.items.map(function (i) { return { codigo: i.codigo, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio }; })
  };
}
function crearPedido_(p) {
  var cache = CacheService.getScriptCache(), recientes = Number(cache.get('pedidosRecientes')) || 0;
  if (recientes >= 40) throw new Error('Hay muchos pedidos en este momento. Intenta en unos minutos.');
  var cliente = texto_(p.cliente, 60), telefono = texto_(p.telefono, 20).replace(/\D/g, '');
  if (cliente.length < 3) throw new Error('Escribe tu nombre');
  if (telefono.length < 7) throw new Error('Escribe tu número de celular');
  var pedidos = leer_('Pedidos'), ahora = Date.now();
  var abiertos = pedidos.filter(function (x) { var e = estadoReal_(x.r, ahora); return x.r.telefono === telefono && (e === 'pendiente' || e === 'enviado'); }).length;
  if (abiertos >= 3) throw new Error('Ya tienes 3 pedidos esperando pago. Termina uno antes de hacer otro.');
  var items = armarItems_(p.items, pedidos), t = totales_(items);
  var o = {
    id: id_('N'), token: token_(), creado: iso_(ahora), canal: 'web', cliente: cliente, telefono: telefono, entrega: texto_(p.entrega, 200) || 'Recojo en tienda',
    items: items, total: t.total, impuesto: t.impuesto, metodo: 'QR', estado: 'pendiente', expira: iso_(ahora + ajustes_().reservaMin * MINUTO), aviso: '', atendio: '', pagadoEn: ''
  };
  agregar_('Pedidos', o);
  cache.put('pedidosRecientes', String(recientes + 1), 600);
  return { ok: true, token: o.token, pedido: vistaPedido_(o), negocio: negocio_() };
}
function verPedido_(p) {
  var x = buscar_('Pedidos', 'token', String(p.token || ''));
  if (!x) return { ok: false, error: 'No encontramos ese pedido' };
  return { ok: true, pedido: vistaPedido_(x.r), negocio: negocio_() };
}
function comprobanteEnviado_(p) {
  var x = buscar_('Pedidos', 'token', String(p.token || ''));
  if (!x) return { ok: false, error: 'No encontramos ese pedido' };
  var e = estadoReal_(x.r, Date.now());
  if (e === 'vencido') return { ok: false, error: 'La reserva venció. Haz el pedido otra vez; si ya pagaste, escríbenos por WhatsApp.' };
  if (e === 'pendiente') {
    x.r.estado = 'enviado'; x.r.aviso = '';
    x.r.expira = iso_(Date.now() + DIA); // se guarda un día mientras ventas lo revisa
    escribir_('Pedidos', x.fila, x.r);
  }
  return { ok: true, pedido: vistaPedido_(x.r), negocio: negocio_() };
}

/* ---------------- ventas ---------------- */
function descontar_(o, usuario) {
  var prods = porId_(leer_('Productos'));
  o.items.forEach(function (i) {
    if (!prods[i.id] || prods[i.id].r.stock < i.cantidad) throw new Error('No alcanza el stock de "' + i.nombre + '"');
  });
  o.items.forEach(function (i) { mover_(prods[i.id], -i.cantidad, 'venta', usuario, o.id); });
}
function atenderPedido_(p, yo) {
  var x = buscar_('Pedidos', 'id', p.id);
  if (!x) throw new Error('No se encontró el pedido');
  var o = x.r, ahora = Date.now(), e = estadoReal_(o, ahora), abierto = e === 'pendiente' || e === 'enviado' || e === 'vencido';
  if (p.accion === 'aceptar') {
    if (!abierto) throw new Error('Ese pedido ya fue atendido');
    armarItems_(o.items, leer_('Pedidos'), o.id); // no vender lo que otro pedido tiene apartado
    descontar_(o, yo.usuario);
    o.estado = 'pagado'; o.pagadoEn = iso_(ahora); o.aviso = '';
  } else if (p.accion === 'sinPago') {
    if (!abierto) throw new Error('Ese pedido ya fue atendido');
    o.estado = 'pendiente'; o.expira = iso_(ahora + ajustes_().reservaMin * MINUTO);
    o.aviso = 'Todavía no vemos tu pago. Revisa el comprobante y vuelve a enviarlo por WhatsApp.';
  } else if (p.accion === 'cancelar') {
    if (!abierto) throw new Error('Ese pedido ya fue atendido');
    o.estado = 'cancelado'; o.aviso = texto_(p.motivo, 200);
  } else if (p.accion === 'entregar') {
    if (e !== 'pagado') throw new Error('Primero hay que aceptar el pago');
    o.estado = 'entregado';
  } else throw new Error('Acción desconocida');
  o.atendio = yo.usuario;
  escribir_('Pedidos', x.fila, o);
  return { ok: true };
}
function vender_(p, yo) {
  var items = armarItems_(p.items, leer_('Pedidos')), t = totales_(items), ahora = iso_(Date.now());
  var o = {
    id: id_('V'), token: token_(), creado: ahora, canal: 'mostrador', cliente: texto_(p.cliente, 60) || 'Cliente de mostrador', telefono: '', entrega: '',
    items: items, total: t.total, impuesto: t.impuesto, metodo: p.metodo === 'QR' ? 'QR' : 'Efectivo', estado: 'entregado', expira: '', aviso: '', atendio: yo.usuario, pagadoEn: ahora
  };
  descontar_(o, yo.usuario);
  agregar_('Pedidos', o);
  return { ok: true, id: o.id, total: o.total };
}
function anular_(p, yo) {
  var x = buscar_('Pedidos', 'id', p.id);
  if (!x || (x.r.estado !== 'pagado' && x.r.estado !== 'entregado')) throw new Error('Solo se anulan ventas cobradas');
  var prods = porId_(leer_('Productos'));
  x.r.items.forEach(function (i) { if (prods[i.id]) mover_(prods[i.id], i.cantidad, 'anulación', yo.usuario, x.r.id); });
  x.r.estado = 'anulado'; x.r.atendio = yo.usuario;
  escribir_('Pedidos', x.fila, x.r);
  return { ok: true };
}

/* ---------------- productos, compras e inventario ---------------- */
function guardarProducto_(p, yo) {
  var d = p.datos || {}, x = d.id ? buscar_('Productos', 'id', d.id) : null;
  if (d.id && !x) throw new Error('No se encontró el producto');
  var r = x ? x.r : { id: id_('R'), stock: 0, costo: 0, fotoId: '', creado: iso_(Date.now()) };
  r.codigo = texto_(d.codigo, 30).toUpperCase(); r.nombre = texto_(d.nombre, 90);
  if (!r.codigo || !r.nombre) throw new Error('Faltan el código y el nombre');
  var otro = leer_('Productos').filter(function (y) { return y.r.codigo === r.codigo && y.r.id !== r.id; })[0];
  if (otro) throw new Error('El código ' + r.codigo + ' ya lo usa "' + otro.r.nombre + '"');
  r.categoria = texto_(d.categoria, 40) || 'Otros'; r.marca = texto_(d.marca, 40); r.compatible = texto_(d.compatible, 200);
  r.descripcion = texto_(d.descripcion, 400); r.ubicacion = texto_(d.ubicacion, 40);
  r.precio = numero_(d.precio, 0.01, 1e7, 'precio de venta');
  r.costo = numero_(d.costo === '' ? 0 : d.costo, 0, 1e7, 'costo');
  r.minimo = entero_(d.minimo === '' ? 0 : d.minimo, 0, 100000, 'stock mínimo');
  r.activo = d.activo === 'no' ? 'no' : 'si';
  if (d.foto) r.fotoId = guardarImagen_(d.foto, r.id, r.fotoId);
  if (x) escribir_('Productos', x.fila, r); else agregar_('Productos', r);
  return { ok: true, id: r.id };
}
function eliminarProducto_(p) {
  var x = buscar_('Productos', 'id', p.id);
  if (!x) throw new Error('No se encontró el producto');
  x.r.activo = 'borrado'; x.r.codigo = x.r.codigo + '-BORRADO-' + x.r.id;
  escribir_('Productos', x.fila, x.r);
  return { ok: true };
}
function lineas_(items) {
  if (!items || !items.length || items.length > 100) throw new Error('Agrega al menos una pieza');
  var prods = porId_(leer_('Productos'));
  return items.map(function (i) {
    var x = prods[i.id];
    if (!x) throw new Error('No se encontró una de las piezas');
    return { x: x, cantidad: entero_(i.cantidad, 0, 100000, 'cantidad'), costo: numero_(i.costo, 0, 1e7, 'costo') };
  });
}
function inventarioInicial_(p, yo) {
  lineas_(p.items).forEach(function (l) {
    l.x.r.costo = l.costo;
    mover_(l.x, l.cantidad - l.x.r.stock, 'inventario inicial', yo.usuario, '');
  });
  return { ok: true };
}
function comprar_(p, yo) {
  var ls = lineas_(p.items), proveedor = texto_(p.proveedor, 80) || 'Sin proveedor', id = id_('C'), total = 0, items = [];
  ls.forEach(function (l) { if (!l.cantidad) throw new Error('La cantidad comprada debe ser mayor a cero'); });
  ls.forEach(function (l) {
    var r = l.x.r, antes = Math.max(0, r.stock);
    r.costo = redondear_((antes * r.costo + l.cantidad * l.costo) / (antes + l.cantidad)); // costo promedio
    total += l.cantidad * l.costo;
    items.push({ id: r.id, codigo: r.codigo, nombre: r.nombre, cantidad: l.cantidad, costo: l.costo });
    mover_(l.x, l.cantidad, 'compra', yo.usuario, id + ' · ' + proveedor);
  });
  agregar_('Compras', { id: id, fecha: iso_(Date.now()), proveedor: proveedor, items: items, total: redondear_(total), usuario: yo.usuario, nota: texto_(p.nota, 200) });
  return { ok: true, id: id };
}
function ajustar_(p, yo) {
  var x = buscar_('Productos', 'id', p.id);
  if (!x) throw new Error('No se encontró el producto');
  var real = entero_(p.real, 0, 100000, 'cantidad contada'), motivo = texto_(p.motivo, 200);
  if (!motivo) throw new Error('Escribe el motivo del ajuste');
  if (real === x.r.stock) throw new Error('Esa cantidad ya es la registrada');
  mover_(x, real - x.r.stock, 'ajuste', yo.usuario, motivo);
  return { ok: true };
}

/* ---------------- datos del panel ---------------- */
function datos_(p, yo) {
  var admin = yo.rol === 'admin', ahora = Date.now();
  var sinCosto = function (i) { if (!admin) delete i.costo; return i; };
  var out = {
    ok: true, yo: { id: yo.id, usuario: yo.usuario, nombre: yo.nombre, rol: yo.rol }, ajustes: ajustes_(),
    productos: leer_('Productos').filter(function (x) { return x.r.activo !== 'borrado'; }).map(function (x) { return sinCosto(x.r); }),
    pedidos: leer_('Pedidos').map(function (x) { var o = x.r; o.estado = estadoReal_(o, ahora); delete o.token; o.items.forEach(sinCosto); return o; })
  };
  if (admin) {
    out.compras = leer_('Compras').map(function (x) { return x.r; });
    out.movimientos = leer_('Movimientos').slice(-1500).map(function (x) { return x.r; });
    out.usuarios = leer_('Usuarios').map(function (x) { var u = x.r; return { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, activo: u.activo }; });
    out.claveInicial = !!PropertiesService.getScriptProperties().getProperty('claveInicial');
  }
  return out;
}
