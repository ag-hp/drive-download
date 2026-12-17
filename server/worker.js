// Reads a Google Drive PDF shared with "anyone with the link" for the website,
// which cannot ask Drive itself. It stores nothing and only talks to Drive.
const DRIVE = 'https://drive.google.com';
const SITE = 'https://ag-hp.github.io';
const AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

const drive = (url) => fetch(url, { headers: { 'user-agent': AGENT, 'accept-language': 'es' } });
const fail = (status, error) => Response.json({ error }, { status });
const json = (text) => JSON.parse(text.slice(text.indexOf('{')));

const openDocument = async (params) => {
  const id = params.get('id') || '', key = params.get('key') || '';
  if (!/^[\w-]{10,100}$/.test(id) || !/^[\w-]{0,60}$/.test(key)) return fail(400, 'link');
  const view = await drive(`${DRIVE}/file/d/${id}/view${key ? `?resourcekey=${key}` : ''}`);
  if (view.status === 429 || view.status >= 500) return fail(503, 'busy');
  if (!view.ok || new URL(view.url).hostname !== 'drive.google.com') return fail(403, 'private');
  const html = (await view.text()).replaceAll('\\u003d', '=').replaceAll('\\u0026', '&').replaceAll('\\/', '/');
  const upload = html.match(/https:\/\/drive\.google\.com\/viewer\w*\/upload\?[\w=&.%-]+/);
  if (!upload) return fail(415, 'type');
  const opened = await drive(upload[0]);
  if (!opened.ok) return fail(503, 'busy');
  const links = json(await opened.text());
  const meta = new URL(links.meta, `${DRIVE}/viewer/`);
  if (meta.origin !== DRIVE) return fail(502, 'busy');
  const title = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] || 'documento.pdf';
  return Response.json({ title, query: meta.search.slice(1) });
};

// Only the viewer's own parameters go through, so it cannot fetch anything else.
const viewer = (kind, params) => {
  const url = new URL(`${DRIVE}/viewer/${kind}`);
  for (const name of ['id', 'ck', 'dsmi', 'fssid', 'authuser', 'page', 'w']) {
    if (params.has(name)) url.searchParams.set(name, params.get(name));
  }
  return drive(url);
};

const route = async (request) => {
  const { pathname, searchParams } = new URL(request.url);
  if (request.headers.get('origin') !== SITE) return fail(403, 'origin');
  if (request.method !== 'GET') return fail(405, 'method');
  if (pathname === '/open') return openDocument(searchParams);
  if (pathname === '/meta') {
    const r = await viewer('meta', searchParams);
    if (!r.ok) return fail(503, 'busy');
    const { pages, maxPageWidth } = json(await r.text());
    return Response.json({ pages, maxPageWidth });
  }
  if (pathname === '/page') {
    const r = await viewer('img', searchParams);
    if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) return fail(503, 'busy');
    return new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') } });
  }
  return fail(404, 'path');
};

export default {
  async fetch(request) {
    const response = await route(request).catch(() => fail(502, 'busy'));
    const headers = new Headers(response.headers);
    headers.set('access-control-allow-origin', SITE);
    headers.set('vary', 'origin');
    headers.set('cache-control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  },
};
