# Motorrepuestos

Publicada: https://lozano24292est-droid.github.io/motorrepuestos/ (hoja "Motorrepuestos - Base de datos").

Catálogo para clientes (stock en vivo, carrito, pago con QR y comprobante por WhatsApp) y panel para el negocio.
HTML, CSS y JavaScript sin frameworks; datos en Google Sheets mediante Apps Script.

## Probar en tu computadora (datos inventados, no toca Google)

    node dev/server.js    # http://localhost:3470
    node dev/test.js      # reglas de stock, pagos y permisos

Usuarios de prueba: `admin` o `ventas`, contraseña `prueba-local`. El panel está en `http://localhost:3470/#panel`.
Los datos se borran al cerrar el servidor.

## Puesta en marcha real
1. Crea una hoja nueva en Google Sheets → Extensiones → Apps Script. Borra lo que haya y pega `backend/Code.gs`.
2. Arriba elige la función `instalar`, pulsa Ejecutar y autoriza. En el registro aparecen el usuario y la contraseña.
3. Implementar → Nueva implementación → Aplicación web. Ejecutar como **Yo**, acceso **Cualquier persona**.
4. Copia la URL que termina en `/exec` y pégala en `apiUrl`, dentro de `js/config.js`.
5. Sube la carpeta a GitHub Pages (u otro alojamiento de archivos).
6. Entra en `#panel`, cambia la contraseña y en **Datos del negocio** sube el QR, el WhatsApp, la dirección y el horario.
7. Crea las piezas en **Registro de productos** y carga lo que tienes en **Inventario inicial**.

Usa una cuenta de Gmail personal: las cuentas de una institución a veces no permiten compartir las fotos por enlace
y el catálogo no podría mostrarlas.

Si cambias `backend/Code.gs`, implementa una **versión nueva** en Apps Script.
Si cambias archivos de `js/` o `css/`, sube el `?v=1` de `index.html`.
¿Olvidaste la contraseña? Ejecuta `reiniciarClave` en el editor.

## Cómo funciona una venta web
1. El cliente elige piezas y pulsa **Comprar y ver el QR**. Las piezas quedan apartadas (60 minutos, ajustable).
2. Paga y pulsa **Ya pagué: enviar comprobante**. Se abre WhatsApp con el pedido escrito; él adjunta la foto.
3. En **Pedidos web**, ventas revisa su banco y pulsa **Aceptar pago** (baja el stock) o **Aún no llega**.
4. La página del cliente cambia sola.

WhatsApp no permite que una página adjunte la imagen: el cliente la adjunta en el chat.
