/* Servidor de prueba: sirve la app y ejecuta Code.gs con datos en memoria (no toca Google). */
const http = require('http'), fs = require('fs'), path = require('path');
const g = require('./google-falso')();
const RAIZ = path.join(__dirname, '..'), PUERTO = Number(process.env.PORT) || 3470;
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' };

const x = g.pedir({ action: 'entrar', usuario: 'admin', clave: g.clave() });
g.pedir({ action: 'cambiarClave', sesion: x.sesion, actual: g.clave() || '', nueva: 'prueba-local' });
const sesion = g.pedir({ action: 'entrar', usuario: 'admin', clave: 'prueba-local' }).sesion;
require('./datos-demo')(g, sesion);
g.pedir({ action: 'guardarUsuario', sesion, datos: { usuario: 'ventas', nombre: 'Vendedor de ejemplo', clave: 'prueba-local', rol: 'vendedor' } });

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api' && req.method === 'POST') {
    let b = '';
    req.on('data', d => b += d);
    req.on('end', () => {
      let p; try { p = JSON.parse(b); } catch (e) { res.writeHead(400); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(g.pedir(p)));
    });
    return;
  }
  if (url.startsWith('/img/')) {
    const a = g.archivos[url.slice(5)];
    if (!a) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': a.tipo }); return res.end(a.datos);
  }
  if (url === '/js/config.js') { res.writeHead(200, { 'Content-Type': TIPOS['.js'] }); return res.end("window.APP_CONFIG={apiUrl:'/api',imgUrl:'/img/{id}'};"); }
  const archivo = path.join(RAIZ, url === '/' ? 'index.html' : decodeURIComponent(url));
  if (!archivo.startsWith(RAIZ + path.sep) || /[\\/](dev|backend)[\\/]/.test(archivo)) { res.writeHead(404); return res.end(); }
  fs.readFile(archivo, (e, d) => {
    if (e) { res.writeHead(404); return res.end('No existe'); }
    res.writeHead(200, { 'Content-Type': (TIPOS[path.extname(archivo)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(d);
  });
}).listen(PUERTO, '127.0.0.1', () => console.log(`Prueba local en http://localhost:${PUERTO}  (usuarios: admin o ventas, contraseña: prueba-local)`));
