const $ = (id) => document.getElementById(id);
const status = (message, error = false) => {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
};

const code = fetch('capture.js').then((r) => {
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

const showSetup = (show) => {
  $('setup').hidden = !show;
  $('again').hidden = show;
};

// The bookmark is only offered until the user says they have it.
const start = () => {
  const target = viewerUrl($('url').value);
  if (!target) return status('Ese enlace no es de un archivo de Google Drive.', true);
  if (!localStorage.getItem('ready')) {
    status('');
    return showSetup(true);
  }
  showSetup(false);
  window.open(target, '_blank', 'noopener');
  status('PDF abierto en otra pestaña. Cuando se vea, pulsa allí tu marcador «Guardar PDF».');
};

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  start();
});

$('clear').addEventListener('click', () => {
  $('url').value = '';
  status('');
  $('url').focus();
});

$('paste').addEventListener('click', async () => {
  $('url').focus();
  try {
    $('url').value = (await navigator.clipboard.readText()).trim();
    status('');
  } catch {
    status('El navegador no deja leer el portapapeles. Pega el enlace con Ctrl+V.', true);
  }
});

$('ready').addEventListener('click', () => {
  localStorage.setItem('ready', '1');
  start();
});

$('again').addEventListener('click', () => {
  localStorage.removeItem('ready');
  status('');
  showSetup(true);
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

// The switch is "on" when the page is light.
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isLight = () => {
  const { theme } = document.documentElement.dataset;
  return theme ? theme === 'light' : !systemDark.matches;
};
const syncSwitch = () => $('theme').setAttribute('aria-checked', isLight());
syncSwitch();
systemDark.addEventListener('change', syncSwitch);

$('theme').addEventListener('click', () => {
  const theme = isLight() ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  syncSwitch();
});
