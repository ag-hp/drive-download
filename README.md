# drive-download

Guarda en tu equipo un PDF de Google Drive en solo lectura, con todas las páginas a la máxima calidad que ofrece el visor.

Pega el enlace y pulsa **Descargar**. Funciona con archivos compartidos con «Cualquier persona con el enlace». El resultado es un PDF de imágenes, sin texto seleccionable.

Una web no puede leer Drive directamente, así que `server/` contiene un Cloudflare Worker que pide las páginas a Drive. No guarda nada y solo acepta peticiones de la web. Para publicarlo: `cd server && npx wrangler deploy`.

Úsalo solo con documentos que tengas permiso para guardar. Proyecto independiente, sin relación con Google.
