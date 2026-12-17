// Runs inside the Google Drive viewer tab, from the extension or the bookmark.
// Saves the page images the viewer already shows you, at the maximum
// width Drive offers, into one PDF. Nothing is sent to any other server.
(async () => {
  // The extension loads on every Drive file, but only acts when the website asks.
  if (globalThis.driveDownloadAuto && location.hash !== '#descargar') return;
  const BOX = 'drive-download-box';
  if (document.getElementById(BOX)) return;

  const box = document.createElement('div');
  box.id = BOX;
  box.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;width:300px;padding:18px 20px;border-radius:8px;background:#202124;color:#e8eaed;border:1px solid #3c4043;box-shadow:0 24px 48px -20px #000;font:600 14px/1.5 system-ui,sans-serif';
  const text = document.createElement('div');
  const track = document.createElement('div');
  track.style.cssText = 'height:8px;margin-top:12px;border-radius:99px;background:#3c4043;overflow:hidden';
  const bar = document.createElement('div');
  bar.style.cssText = 'height:100%;width:0;border-radius:99px;background:#8ab4f8;transition:width .2s';
  track.append(bar);
  box.append(text, track);
  document.body.append(box);
  const say = (message, ratio) => {
    text.textContent = message;
    if (ratio !== undefined) bar.style.width = ratio * 100 + '%';
  };
  const close = (ms) => setTimeout(() => box.remove(), ms);

  const get = async (url) => {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url, { credentials: 'include' }).catch(() => null);
      if (r && r.ok) return r;
      const temporary = !r || r.status === 429 || r.status >= 500;
      if (!temporary || attempt === 4) throw new Error('Drive no ha devuelto una página' + (r ? ' (' + r.status + ')' : '') + '. Recarga e inténtalo de nuevo.');
      await new Promise((ok) => setTimeout(ok, 1000 * 2 ** attempt));
    }
  };

  // PNG pixel data is already zlib + PNG predictors, which PDF reads
  // natively: copying it keeps every pixel untouched.
  const fromPng = (bytes) => {
    const view = new DataView(bytes.buffer);
    if (bytes.length < 33 || view.getUint32(0) !== 0x89504e47) return null;
    const width = view.getUint32(16), height = view.getUint32(20);
    const bits = bytes[24], type = bytes[25];
    if (bytes[28] || ![0, 2, 3].includes(type)) return null;
    const data = [];
    let palette = '';
    for (let at = 8; at + 12 <= bytes.length;) {
      const size = view.getUint32(at);
      const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      const body = bytes.subarray(at + 8, at + 8 + size);
      if (name === 'tRNS') return null;
      if (name === 'IDAT') data.push(body);
      if (name === 'PLTE') palette = [...body].map((b) => b.toString(16).padStart(2, '0')).join('');
      at += size + 12;
    }
    const colors = type === 2 ? 3 : 1;
    const space = type === 2 ? '/DeviceRGB' : type === 0 ? '/DeviceGray' : `[/Indexed /DeviceRGB ${palette.length / 6 - 1} <${palette}>]`;
    return { width, height, bits, space, data: new Blob(data), parms: `/DecodeParms <</Predictor 15 /Colors ${colors} /BitsPerComponent ${bits} /Columns ${width}>>` };
  };

  // Any other format: decode, flatten on white, compress without loss.
  const fromPixels = async (blob) => {
    const image = await createImageBitmap(blob);
    const { width, height } = image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, width, height);
    c.drawImage(image, 0, 0);
    const rgba = c.getImageData(0, 0, width, height).data;
    const rgb = new Uint8Array(width * height * 3);
    for (let i = 0, o = 0; i < rgba.length; i += 4) {
      rgb[o++] = rgba[i]; rgb[o++] = rgba[i + 1]; rgb[o++] = rgba[i + 2];
    }
    const packed = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
    return { width, height, bits: 8, space: '/DeviceRGB', data: await new Response(packed).blob(), parms: '' };
  };

  const buildPdf = (pages) => {
    const parts = [], offsets = [];
    let length = 0;
    const add = (part) => { parts.push(part); length += part.size ?? part.length; };
    const object = (id, head, stream) => {
      offsets[id] = length;
      add(`${id} 0 obj\n${head}\n`);
      if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
      add('endobj\n');
    };
    add('%PDF-1.5\n');
    object(1, '<</Type /Catalog /Pages 2 0 R>>');
    object(2, `<</Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    pages.forEach((p, i) => {
      const id = 3 + i * 3;
      const w = p.width > p.height ? 842 : 595;
      const h = (w * p.height / p.width).toFixed(2);
      const draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
      object(id, `<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources <</XObject <</I ${id + 2} 0 R>>>> /Contents ${id + 1} 0 R>>`);
      object(id + 1, `<</Length ${draw.length}>>`, draw);
      object(id + 2, `<</Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /BitsPerComponent ${p.bits} /ColorSpace ${p.space} /Filter /FlateDecode ${p.parms} /Length ${p.data.size}>>`, p.data);
    });
    const start = length, total = offsets.length;
    add(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let i = 1; i < total; i++) add(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    add(`trailer\n<</Size ${total} /Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  };

  try {
    if (location.hostname !== 'drive.google.com') throw new Error('Abre primero el PDF en Google Drive y pulsa aquí el marcador.');
    say('Buscando el documento…', 0);
    let seen;
    for (let i = 0; i < 60 && !seen; i++) {
      seen = performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\/viewer\w*\/img\?/.test(n)).pop();
      if (!seen) await new Promise((ok) => setTimeout(ok, 500));
    }
    if (!seen) throw new Error('No veo ningún PDF. Espera a que se muestre, o recarga la pestaña, y repite.');

    const image = new URL(seen);
    image.searchParams.delete('webp');
    const metaUrl = new URL(image);
    metaUrl.pathname = metaUrl.pathname.replace(/img$/, 'meta');
    for (const key of ['page', 'w', 'skiphighlight', 'auditContext']) metaUrl.searchParams.delete(key);
    const raw = await (await get(metaUrl)).text();
    const meta = JSON.parse(raw.slice(raw.indexOf('{')));
    if (!meta.pages) throw new Error('Drive aún está preparando el documento. Espera unos segundos y repite.');

    const pages = new Array(meta.pages);
    let next = 0, done = 0;
    const worker = async () => {
      while (next < pages.length) {
        const i = next++;
        const url = new URL(image);
        url.searchParams.set('page', i);
        url.searchParams.set('w', meta.maxPageWidth || 1600);
        const blob = await (await get(url)).blob();
        pages[i] = fromPng(new Uint8Array(await blob.arrayBuffer())) || await fromPixels(blob);
        done++;
        say(`Página ${done} de ${pages.length}`, done / pages.length);
      }
    };
    say(`Página 0 de ${pages.length}`, 0);
    await Promise.all([worker(), worker(), worker()]);

    const link = document.createElement('a');
    link.href = URL.createObjectURL(buildPdf(pages));
    link.download = document.title.replace(/ [-–] Google Drive$/, '').replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_') + '.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    say(`Listo: ${pages.length} páginas a ${pages[0].width} px`, 1);
    close(6000);
  } catch (error) {
    say(error.message);
    close(9000);
  }
})();
