/* Enrutador: #panel personal · #p=TOKEN pedido del cliente · sin nada, catálogo. */
window.App = {
  ruta() {
    document.querySelectorAll('dialog').forEach(d => d.close());
    Tienda.cerrar(); Panel.cerrar();
    document.getElementById('app').removeAttribute('aria-busy');
    const pedido = /^#p=([a-f0-9]{32})$/i.exec(location.hash);
    if (pedido) Tienda.pedido(pedido[1]);
    else if (location.hash.startsWith('#panel')) Panel.abrir(location.hash.split('/')[1]);
    else Tienda.abrir();
    window.scrollTo(0, 0);
  }
};
addEventListener('hashchange', App.ruta);
App.ruta();
