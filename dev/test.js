/* node dev/test.js — reglas de stock, pagos y permisos. */
const assert = require('assert');
const g = require('./google-falso')();
let n = 0;
const prueba = (nombre, fn) => { fn(); n++; console.log('ok', nombre); };
const pedir = (action, datos = {}) => g.pedir({ action, ...datos });
const bien = r => { assert.strictEqual(r.ok, true, r.error); return r; };

const admin = bien(pedir('entrar', { usuario: 'admin', clave: g.clave() })).sesion;
const A = (action, datos) => pedir(action, { sesion: admin, ...datos });
bien(A('guardarUsuario', { datos: { usuario: 'ventas', nombre: 'Vende', clave: 'secreta1', rol: 'vendedor' } }));
const vend = bien(pedir('entrar', { usuario: 'ventas', clave: 'secreta1' })).sesion;
const pieza = bien(A('guardarProducto', { datos: { codigo: 'a-1', nombre: '=HYPERLINK("x")', precio: 100, costo: 0, minimo: 2 } })).id;
const stock = () => bien(A('datos')).productos.find(p => p.id === pieza).stock;
const libre = () => bien(pedir('catalogo')).productos.find(p => p.id === pieza).disponible;
const comprar = (cantidad, costo) => bien(A('comprar', { proveedor: 'P', items: [{ id: pieza, cantidad, costo }] }));
const pedido = (cantidad, telefono = '70000001') => pedir('crearPedido', { cliente: 'Ana Prueba', telefono, items: [{ id: pieza, cantidad }] });

prueba('la compra sube el stock y promedia el costo', () => {
  comprar(5, 40); comprar(5, 60);
  assert.strictEqual(stock(), 10);
  assert.strictEqual(bien(A('datos')).productos[0].costo, 50);
});
prueba('un texto con = no queda como fórmula en la hoja', () => {
  assert.ok(g.hojas.Productos[1][2].startsWith('\u200B='));
});
prueba('el catálogo no muestra costos', () => {
  assert.strictEqual(bien(pedir('catalogo')).productos[0].costo, undefined);
});
let token, id;
prueba('el pedido aparta stock sin descontarlo, y el precio lo pone el servidor', () => {
  const r = bien(pedir('crearPedido', { cliente: 'Ana Prueba', telefono: '70000001', total: 1, items: [{ id: pieza, cantidad: 4, precio: 1 }] }));
  token = r.token; id = r.pedido.id;
  assert.strictEqual(r.pedido.total, 400);
  assert.strictEqual(libre(), 6); assert.strictEqual(stock(), 10);
});
prueba('no se puede pedir ni vender lo apartado', () => {
  assert.strictEqual(pedido(7, '70000002').ok, false);
  assert.strictEqual(A('vender', { items: [{ id: pieza, cantidad: 7 }] }).ok, false);
});
prueba('el vendedor marca que el pago no llegó y el cliente lo ve', () => {
  bien(pedir('comprobanteEnviado', { token }));
  bien(pedir('atenderPedido', { sesion: vend, id, accion: 'sinPago' }));
  const p = bien(pedir('pedido', { token })).pedido;
  assert.strictEqual(p.estado, 'pendiente'); assert.ok(p.aviso);
});
prueba('aceptar el pago descuenta una sola vez', () => {
  bien(pedir('atenderPedido', { sesion: vend, id, accion: 'aceptar' }));
  assert.strictEqual(stock(), 6);
  assert.strictEqual(pedir('atenderPedido', { sesion: vend, id, accion: 'aceptar' }).ok, false);
  assert.strictEqual(stock(), 6);
});
prueba('la reserva vencida libera el stock', () => {
  const r = bien(pedido(6, '70000003'));
  assert.strictEqual(libre(), 0);
  const real = Date.now;
  g.ctx.Date.now = () => real() + 2 * 3600000;
  assert.strictEqual(libre(), 6);
  assert.strictEqual(bien(pedir('pedido', { token: r.token })).pedido.estado, 'vencido');
  g.ctx.Date.now = real;
});
prueba('anular devuelve el stock', () => {
  bien(A('anular', { id }));
  assert.strictEqual(stock(), 10);
});
prueba('el vendedor no ve costos ni usa funciones de administrador', () => {
  const d = bien(pedir('datos', { sesion: vend }));
  assert.strictEqual(d.productos[0].costo, undefined);
  assert.ok(d.pedidos.every(o => o.items.every(i => i.costo === undefined)));
  assert.strictEqual(d.compras, undefined);
  ['guardarAjustes', 'comprar', 'ajustar', 'guardarUsuario', 'anular'].forEach(a => assert.strictEqual(pedir(a, { sesion: vend }).ok, false, a));
});
prueba('sin sesión no hay datos', () => {
  assert.strictEqual(pedir('datos').sesion, false);
  assert.strictEqual(pedir('constructor').ok, false);
});
prueba('bloquear a un usuario cierra su sesión', () => {
  const u = bien(A('datos')).usuarios.find(x => x.usuario === 'ventas');
  bien(A('guardarUsuario', { datos: { ...u, activo: 'no' } }));
  assert.strictEqual(pedir('datos', { sesion: vend }).sesion, false);
});
prueba('rechaza cantidades inválidas', () => {
  [-1, 0, 1.5, 'x'].forEach(c => assert.strictEqual(pedido(c, '70000009').ok, false, String(c)));
});
console.log(`\n${n} pruebas correctas`);
