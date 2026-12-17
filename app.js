import { buildPdf, readPage } from './pdf.js?v=9';

const SERVER = 'https://drive-download.ghpariadna.workers.dev';
const $ = (id) => document.getElementById(id);
const status = (message, error = false) => {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
};

const ERRORS = {
  link: 'Ese enlace no es de un archivo de Google Drive.',
  private: 'No se puede abrir. El archivo tiene que estar compartido con «Cualquier persona con el enlace».',
  type: 'Drive no muestra este archivo como PDF, así que no se puede descargar desde aquí.',
  busy: 'Google Drive no ha respondido. Espera un minuto y vuelve a intentarlo.',
};

const parseLink = (text) => {
  let url;
  try { url = new URL(text.trim()); } catch { return null; }
  if (url.hostname !== 'drive.google.com') return null;
  const id = url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/)?.[1] || url.searchParams.get('id');
  if (!id || !/^[\w-]{10,}$/.test(id)) return null;
  return new URLSearchParams({ id, key: url.searchParams.get('resourcekey') || '' });
};

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const get = async (path, query) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${SERVER}/${path}?${query}`).catch(() => null);
    if (r?.ok) return r;
    const reason = r ? (await r.json().catch(() => ({}))).error : 'busy';
    if (reason !== 'busy' || attempt === 3) throw new Error(reason);
    await wait(1000 * 2 ** attempt);
  }
};

const download = async (link) => {
  status('Abriendo el documento…');
  const { title, query } = await (await get('open', link)).json();

  // Drive may need a few seconds to prepare a file nobody opened recently.
  let meta = {};
  for (let i = 0; i < 15 && !meta.pages; i++) {
    if (i) await wait(2000);
    meta = await (await get('meta', query)).json();
  }
  if (!meta.pages) throw new Error('busy');

  const pages = new Array(meta.pages);
  let next = 0, done = 0;
  const worker = async () => {
    while (next < pages.length) {
      const page = next++;
      const params = new URLSearchParams(query);
      params.set('page', page);
      params.set('w', meta.maxPageWidth || 1600);
      pages[page] = await readPage(await (await get('page', params)).blob());
      done++;
      status(`Descargando: página ${done} de ${pages.length}`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);

  const name = new DOMParser().parseFromString(title, 'text/html').body.textContent;
  const file = document.createElement('a');
  file.href = URL.createObjectURL(buildPdf(pages));
  file.download = name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_') + '.pdf';
  file.click();
  setTimeout(() => URL.revokeObjectURL(file.href), 60000);
  status(`PDF guardado: ${pages.length} ${pages.length === 1 ? 'página' : 'páginas'}.`);
};

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const link = parseLink($('url').value);
  if (!link) return status(ERRORS.link, true);
  const button = event.target.querySelector('.primary');
  button.disabled = true;
  try {
    await download(link);
  } catch (error) {
    status(ERRORS[error.message] || ERRORS.busy, true);
  } finally {
    button.disabled = false;
  }
});

$('clear').addEventListener('click', () => {
  $('url').value = '';
  status('');
  $('url').focus();
});
