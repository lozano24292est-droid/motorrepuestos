/* Piezas y ventas inventadas, solo para la prueba local. Nunca llegan a tu hoja de Google. */
module.exports = function sembrar(g, sesion) {
  const p = (accion, datos) => { const r = g.pedir({ action: accion, sesion, ...datos }); if (!r.ok) throw new Error(accion + ': ' + r.error); return r; };
  const piezas = [
    ['FR-001', 'Pastillas de freno delanteras', 'Frenos', 'Riken', 'Honda CG 150, Yamaha YBR 125', 45, 26, 5, 24],
    ['FR-002', 'Zapatas de freno traseras', 'Frenos', 'Riken', 'Honda CG 150, Honda XR 150', 38, 21, 4, 3],
    ['TR-010', 'Kit de arrastre 428H', 'Transmisión', 'DID', 'Honda XR 150, Honda CG 150', 210, 140, 3, 9],
    ['MO-021', 'Pistón con anillas STD', 'Motor', 'RIK', 'Honda CG 150', 165, 105, 2, 6],
    ['MO-030', 'Bujía CR8E', 'Motor', 'NGK', 'Universal', 28, 15, 10, 60],
    ['EL-005', 'Batería 12V 7Ah', 'Eléctrico', 'Yuasa', 'Yamaha YBR 125, Suzuki GN 125', 230, 165, 3, 2],
    ['LL-018', 'Llanta trasera 90/90-18', 'Llantas', 'Pirelli', 'Honda CG 150, Suzuki GN 125', 320, 240, 3, 7],
    ['AC-001', 'Aceite 20W50 4T 1 L', 'Aceites', 'Motul', 'Universal', 55, 36, 12, 48],
    ['LU-002', 'Faro delantero completo', 'Luces', '', 'Suzuki GN 125', 140, 90, 2, 0],
    ['SU-004', 'Amortiguadores traseros (par)', 'Suspensión', 'YSS', 'Yamaha YBR 125', 380, 275, 2, 4]
  ];
  const ids = piezas.map(([codigo, nombre, categoria, marca, compatible, precio, costo, minimo]) =>
    p('guardarProducto', { datos: { codigo, nombre, categoria, marca, compatible, precio, costo, minimo, descripcion: '', ubicacion: 'Estante ' + codigo.slice(0, 2), activo: 'si' } }).id);
  p('comprar', { proveedor: 'Importadora de ejemplo', items: ids.map((id, i) => ({ id, cantidad: piezas[i][8] + 40, costo: piezas[i][6] })).filter((_, i) => piezas[i][8]) });

  const real = Date.now;
  for (let d = 34; d >= 0; d--) {
    g.ctx.Date.now = () => real() - d * 86400000;
    for (let k = 0; k < 1 + (d * 7) % 3; k++) {
      const i = (d * 3 + k * 5) % 8;
      p('vender', { items: [{ id: ids[i], cantidad: 1 + (d + k) % 2 }], metodo: (d + k) % 3 ? 'Efectivo' : 'QR' });
    }
  }
  g.ctx.Date.now = real;
  ids.forEach((id, i) => {
    const actual = p('datos').productos.find(x => x.id === id).stock;
    if (actual !== piezas[i][8]) p('ajustar', { id, real: piezas[i][8], motivo: 'Datos de ejemplo' });
  });
  const png = 'data:image/png;base64,' + require('fs').readFileSync(require('path').join(__dirname, 'qr-ejemplo.b64'), 'utf8').trim();
  p('guardarAjustes', { datos: { negocio: 'Motorrepuestos Demo', whatsapp: '70000000', direccion: 'Av. de ejemplo 123', mapa: '', abre: '08:30', cierra: '19:00', dias: '123456', impuesto: 13, reservaMin: 60, qrTitular: 'QR de ejemplo, no paga a nadie', qr: png } });
  const r = g.pedir({ action: 'crearPedido', cliente: 'Cliente de ejemplo', telefono: '70000001', items: [{ id: ids[4], cantidad: 2 }, { id: ids[7], cantidad: 1 }] });
  g.pedir({ action: 'comprobanteEnviado', token: r.token });
};
