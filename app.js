const $ = (id) => document.getElementById(id);
const status = (message) => { $('status').textContent = message; };

const code = fetch('capture.js').then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.text();
});
code.then((source) => {
  $('bookmark').href = 'javascript:' + encodeURIComponent(source);
}).catch(() => status('No se ha podido cargar el marcador. Recarga la página.'));

$('bookmark').addEventListener('click', (event) => {
  event.preventDefault();
  status('No lo pulses aquí: arrástralo a tu barra de marcadores.');
});

$('copy').addEventListener('click', async () => {
  try {
    await code;
    await navigator.clipboard.writeText($('bookmark').href);
    status('Copiado. Crea un marcador nuevo y pégalo en el campo URL.');
  } catch {
    status('El navegador no ha permitido copiar.');
  }
});

$('paste').addEventListener('click', async () => {
  try { $('url').value = (await navigator.clipboard.readText()).trim(); } catch { /* denied */ }
  $('url').focus();
});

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

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const target = viewerUrl($('url').value);
  if (!target) return status('Ese enlace no es de un archivo de Google Drive.');
  window.open(target, '_blank', 'noopener');
  status('PDF abierto en otra pestaña. Cuando se vea, pulsa allí tu marcador «Guardar PDF».');
});

$('theme').addEventListener('click', () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  localStorage.setItem('theme', root.dataset.theme);
});
