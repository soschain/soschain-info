import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanFile } from 'pqc-card-cli/scan.mjs';
import { labelLines } from './pqc-label-metadata.mjs';
import { credentialTitle, renderPqcLabelPdf } from './pqc-label-pdf.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = join(root, 'docs');
const cli = join(root, 'node_modules/pqc-card-cli/cli.mjs');
const source = join(root, 'node_modules/pqc-card-cli/test/vaccination.pdf');
const trustFile = join(docs, 'pqc-vaccination-key.json');
const qrVersion = 'V27-L';
const { algorithm } = JSON.parse(await readFile(trustFile, 'utf8'));
const verify = (file, ...options) => execFileSync(process.execPath, [cli, '--key', trustFile, ...options, file], { encoding: 'utf8' });
const signed = JSON.parse(verify(source));
const originalParts = await scanFile(source);
assert.equal(originalParts.length, 2);
assert(originalParts.every((part, index) => part.startsWith(`PQC${index + 1}/2:`)));
const records = signed.data.filter(resource => resource.type === 'org.hl7.fhir.api.Immunization');
assert.equal(records.length, 1);
const lines = labelLines(records[0]);

const translations = {
  es: { other: 'English', alternate: 'en', part: 'Parte', of: 'de', choose: 'Parte del código QR',
    heading: 'Escanea la credencial', print: 'Descargar etiquetas PDF',
    instructions: 'Dos etiquetas de 70 × 80 mm. Imprime a tamaño real (100 %) y escanea las dos partes.',
    key: 'Clave pública de verificación', source: 'Verificación con Node.js' },
  en: { other: 'Español', alternate: 'es', part: 'Part', of: 'of', choose: 'QR code part',
    heading: 'Scan the credential', print: 'Download PDF labels',
    instructions: 'Two 70 × 80 mm labels. Print at actual size (100%) and scan both parts.',
    key: 'Public verification key', source: 'Verify with Node.js' },
};

const escape = value => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const asset = index => `pqc-vaccination-part-${index + 1}.png`;
const partText = (locale, index) => `${translations[locale].part} ${index + 1} ${translations[locale].of} 2`;

function webPreview(locale, pdfName) {
  const copy = translations[locale];
  const panel = index => `<figure class="qr-panel qr-${index + 1}">
    <figcaption><strong>${partText(locale, index)}</strong><span>QR ${qrVersion} · ${algorithm}</span></figcaption>
    <img src="${asset(index)}" width="665" height="665" alt="QR · ${partText(locale, index)}">
    <div class="label-data">${lines.map(line => `<div>${escape(line)}</div>`).join('')}</div>
  </figure>`;
  const qr = `<section class="qr-section" aria-labelledby="scan-title">
    <h2 id="scan-title">${copy.heading}</h2>
    <fieldset><legend>${copy.choose}</legend>
      <input type="radio" name="qr-part" id="part-one" checked><label for="part-one">${partText(locale, 0)}</label>
      <input type="radio" name="qr-part" id="part-two"><label for="part-two">${partText(locale, 1)}</label>
      ${panel(0)}
      ${panel(1)}
    </fieldset>
    <p>${copy.instructions}</p>
    <a class="print-link" href="${pdfName}">${copy.print}</a>
  </section>`;
  const generated = verify(source, '--format', 'html', '--locale', locale === 'en' ? 'en-GB' : 'es-ES');
  assert(generated.includes('<main>') && generated.includes('</main>') && generated.includes('</style>'));
  return generated
    .replace('</style>', '</style>\n<link rel="stylesheet" href="pqc-vaccination.css">')
    .replace('<main>', `<main>
      <header class="masthead"><a href="./" aria-label="SOSChain"><img src="../assets/soschain-logo.svg" width="75" alt="SOSChain"></a>
        <a href="pqc-vaccination-${copy.alternate}.html" lang="${copy.alternate}" hreflang="${copy.alternate}">${copy.other}</a></header>
      <p class="credential-title">${credentialTitle}</p>`)
    .replace('</main>', `${qr}
      <nav class="verification-links" aria-label="${copy.key}">
        <a href="pqc-vaccination-key.json">${copy.key}</a>
        <a href="https://github.com/antifraudservices/antifraud-data-utils-ts/tree/2641a9fc5ee4532bdde47135a84b9067ef7aced8/tools/pqc-card-cli">${copy.source}</a>
      </nav></main>`);
}

const scratch = join(root, 'test-results');
await mkdir(scratch, { recursive: true });
const stage = await mkdtemp(join(scratch, 'pqc-labels-'));
try {
  execFileSync('pdfimages', ['-png', source, join(stage, 'qr')]);
  const images = await Promise.all([0, 1].map(index => readFile(join(stage, `qr-00${index}.png`))));
  assert(images.every(image => image.readUInt32BE(16) === 665 && image.readUInt32BE(20) === 665));
  const outputs = new Map(images.map((image, index) => [asset(index), image]));
  for (const locale of ['es', 'en']) {
    const name = locale === 'es' ? 'pqc-vaccination.pdf' : 'pqc-vaccination-en.pdf';
    const candidate = join(stage, name);
    const pdf = await renderPqcLabelPdf({ images, resource: records[0], dpi: 300, qrVersion, algorithm,
      partText: index => partText(locale, index) });
    await writeFile(candidate, pdf);
    assert.deepEqual(await scanFile(candidate), originalParts);
    assert.deepEqual(JSON.parse(verify(candidate)), signed);
    outputs.set(name, pdf);
    outputs.set(`pqc-vaccination-${locale}.html`, webPreview(locale, name));
  }
  await Promise.all([...outputs].map(([name, content]) => writeFile(join(docs, name), content)));
} finally {
  await rm(stage, { recursive: true, force: true });
}
