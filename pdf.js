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

export const buildPdf = (pages) => {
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

export const readPage = async (blob) => fromPng(new Uint8Array(await blob.arrayBuffer())) || fromPixels(blob);
