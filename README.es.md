# drive-download

[English](README.md) | **Español**

Descarga en tu ordenador un PDF de Google Drive compartido en solo lectura, con todas las páginas a la máxima resolución que ofrece el visor de Drive.

**Web:** https://ag-hp.github.io/drive-download/

## Qué hace

1. Pegas el enlace del PDF.
2. Pulsas **Descargar**.
3. El PDF se guarda en tu carpeta de descargas. No hay que instalar nada ni iniciar sesión.

## Cómo obtiene el archivo

Cuando abres un PDF en Drive, el visor no te enseña el archivo original: te envía una imagen de cada página. La web pide esas mismas imágenes y las une en un PDF nuevo.

![Esquema animado: tu navegador envía el identificador del archivo al servidor, el servidor abre el visor de Google Drive, las páginas vuelven como imágenes y tu navegador las une en un PDF](docs/how-it-works.es.svg)

1. **La web** (`app.js`) saca del enlace el identificador del archivo y se lo envía al servidor.
2. **El servidor** (`server/worker.js`) abre el visor de Drive como un visitante cualquiera, sin cuenta, y averigua cuántas páginas hay y su ancho máximo.
3. La web pide las páginas a ese ancho, hasta cuatro a la vez, y el servidor se las va pasando.
4. **Tu navegador** (`pdf.js`) monta el PDF. Los datos de las imágenes PNG se copian tal cual, sin volver a comprimirlos, así que no se pierde calidad.

## Por qué funciona así

- **Por qué hace falta un servidor:** por seguridad, los navegadores no dejan que una web lea datos de otra si esta no lo autoriza (CORS), y Drive no lo autoriza. El servidor es un Cloudflare Worker que hace de intermediario.
- **Por qué imágenes y no el original:** en solo lectura, quien comparte el archivo puede desactivar su descarga. Las imágenes del visor son lo que Drive sí muestra a quien tiene el enlace.
- **Por qué el PDF se monta en tu navegador:** así el servidor solo transmite las páginas y no necesita guardar nada.

## Límites

- El archivo debe estar compartido con «Cualquier persona con el enlace». No abre archivos privados ni se salta los permisos de acceso.
- El texto del PDF no se puede seleccionar ni buscar, porque cada página es una imagen.
- La calidad máxima es la que ofrece el visor de Drive, que depende del archivo.
- Si Google cambia su visor, puede dejar de funcionar.

## Privacidad

Las páginas pasan por el servidor, pero su código no las guarda ni registra los enlaces. El servidor solo se conecta a Google Drive y rechaza las peticiones que llegan desde otras webs.

## Usar tu propia copia

1. Haz un fork y activa GitHub Pages en la rama `main`.
2. En `server/worker.js`, cambia `SITE` por la dirección de tu web, sin la ruta (por ejemplo, `https://usuario.github.io`).
3. Publica el servidor en tu cuenta de Cloudflare:

   ```bash
   cd server
   npx wrangler login
   npx wrangler deploy
   ```

4. En `app.js`, cambia `SERVER` por la dirección que te dé el último comando.

## Uso responsable

Úsalo solo con documentos que tengas permiso para guardar, y respeta los derechos de autor y las condiciones de quien los comparte. Proyecto independiente, sin relación con Google. Google Drive es una marca de Google LLC.

## Licencia

[MIT](LICENSE): puedes usar, modificar y compartir este código, también con fines comerciales, si conservas el aviso de licencia. La licencia cubre el código, no los documentos que descargues.
