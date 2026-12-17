const $ = (id) => document.getElementById(id);
const status = (message, error = false) => {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
};

const code = fetch('extension/capture.js').then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.text();
});
code.then((source) => {
  $('bookmark').href = 'javascript:' + encodeURIComponent(source);
}).catch(() => status('No se ha podido cargar la herramienta. Recarga la página.', true));

const viewerUrl = (text) => {
  let url;
  try { url = new URL(text.trim()); } catch { return null; }
  if (url.hostname !== 'drive.google.com') return null;
  const id = url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/)?.[1] || url.searchParams.get('id');
  if (!id || !/^[\w-]{10,}$/.test(id)) return null;
  const view = new URL(`https://drive.google.com/file/d/${id}/view`);
  const key = url.searchParams.get('resourcekey');
  if (key) view.searchParams.set('resourcekey', key);
  return view.href;
};

const openDrive = (hash = '') => {
  const target = viewerUrl($('url').value);
  if (!target) return status('Ese enlace no es de un archivo de Google Drive.', true);
  window.open(target + hash, '_blank', 'noopener');
  return true;
};

// The extension marks the page, then saves the PDF in the Drive tab by itself.
const installed = () => Boolean(document.documentElement.dataset.extension);

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (installed()) {
    if (openDrive('#descargar') === true) status('Descargando. El PDF se guarda solo desde la pestaña de Drive que se ha abierto.');
    return;
  }
  if (!viewerUrl($('url').value)) return status('Ese enlace no es de un archivo de Google Drive.', true);
  status('');
  $('setup').hidden = false;
});

// Extensions only reach pages loaded after installing them, so reload.
$('ready').addEventListener('click', () => {
  sessionStorage.setItem('url', $('url').value);
  location.reload();
});
const pending = sessionStorage.getItem('url');
if (pending !== null) {
  sessionStorage.removeItem('url');
  $('url').value = pending;
  $('setup').hidden = installed();
  if (installed()) status('Extensión lista. Pulsa «Descargar».');
  else status('No encuentro la extensión. Revisa que esté activada en chrome://extensions.', true);
}

$('open').addEventListener('click', () => {
  if (openDrive() === true) status('Cuando se vea el PDF, pulsa allí tu marcador «Guardar PDF».');
});

$('bookmark').addEventListener('click', (event) => {
  event.preventDefault();
  status('No lo pulses aquí: arrástralo a tu barra de marcadores.', true);
});

$('copy').addEventListener('click', async () => {
  try {
    await code;
    await navigator.clipboard.writeText($('bookmark').href);
    status('Copiado. Crea un marcador nuevo y pégalo en el campo URL.');
  } catch {
    status('El navegador no ha permitido copiar.', true);
  }
});
