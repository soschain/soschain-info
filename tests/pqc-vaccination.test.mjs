// Flow contract: both vaccination previews expose the two print labels and original signed metadata.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';

const read = (path, encoding) => readFile(new URL('../' + path, import.meta.url), encoding);

test('the information page links to a signed vaccination preview in each language', async () => {
  const index = await read('docs/index.html', 'utf8');
  for (const [language, name, date, pdfName, second] of [
    ['es', 'Tétanos y difteria', '6 de diciembre de 2026', 'pqc-vaccination.pdf', 'Parte 2 de 2'],
    ['en', 'Tetanus and diphtheria', '6 December 2026', 'pqc-vaccination-en.pdf', 'Part 2 of 2'],
  ]) {
    const file = `pqc-vaccination-${language}.html`;
    assert.ok(index.includes(`href="${file}"`));
    const html = await read('docs/' + file, 'utf8');
    assert.ok(html.includes(`<html lang="${language}">`));
    assert.ok(html.includes(name) && html.includes(date) && html.includes('CVX 113'));
    assert.match(html, /<dialog[\s\S]*lot-number/);
    assert.ok(html.includes(`href="${pdfName}"`));
    assert.ok(html.includes(second) && html.includes('org.hl7.fhir.sid.cvx|113'));
    assert.match(html, /id="part-one" checked/);
    const pdf = await PDFDocument.load(await read('docs/' + pdfName));
    assert.equal(pdf.getPageCount(), 2);
    for (const page of pdf.getPages()) {
      assert.ok(Math.abs(page.getWidth() * 25.4 / 72 - 70) < 0.001);
      assert.ok(Math.abs(page.getHeight() * 25.4 / 72 - 80) < 0.001);
    }
    assert.match(html, /href="pqc-vaccination-key\.json"/);
    assert.match(html, /github\.com\/antifraudservices\/antifraud-data-utils-ts\/tree\/[0-9a-f]{40}\/tools\/pqc-card-cli/);
  }
  const trust = JSON.parse(await read('docs/pqc-vaccination-key.json', 'utf8'));
  assert.equal(trust.publicJwk.alg, trust.algorithm);
  assert.ok(!Object.hasOwn(trust.publicJwk, 'priv'));
  const deployment = await read('scripts/deploy-ftps.sh', 'utf8');
  for (const suffix of ['-es.html', '-en.html', '.pdf', '-en.pdf', '-part-1.png', '-part-2.png', '-key.json', '.css']) {
    assert.ok(deployment.includes('docs/pqc-vaccination' + suffix));
  }
});

test('print metadata keeps the signed coding and uses UTC only for an instant', async () => {
  const { labelLines } = await import('../scripts/pqc-label-metadata.mjs');
  const immunization = { type: 'org.hl7.fhir.api.Immunization', attributes: { date: '2026-12-06', 'vaccine-code': 'org.hl7.fhir.sid.cvx|113' } };
  assert.deepEqual(labelLines(immunization), ['Immunization · 2026-12-06', 'org.hl7.fhir.sid.cvx|113']);
  const observation = { resourceType: 'Observation', effectiveDateTime: '2026-12-06T21:30:05.123-05:00', code: { coding: [{ system: 'http://loinc.org', code: '8867-4', display: 'Heart rate' }] } };
  assert.deepEqual(labelLines(observation), ['Observation · 2026-12-07T02:30:05.123Z', 'org.loinc|8867-4']);
  const practitioner = { resourceType: 'PractitionerRole', code: [{ coding: [{ system: 'org.ilo.isco', code: '2211' }] }] };
  assert.deepEqual(labelLines(practitioner), ['PractitionerRole', 'org.ilo.isco|2211']);
  const did = 'did:web:person.example.com:card:uhc:9606000:124020001323837453425';
  assert.deepEqual(labelLines({ type: 'org.hl7.fhir.api.Patient', attributes: { identifier: did } }), ['Patient', did, '124020001323837453425']);
});

test('role codes and a long card DID fit the shared 70 × 80 mm layout', async () => {
  const { renderPqcLabelPdf } = await import('../scripts/pqc-label-pdf.mjs');
  const image = await read('docs/pqc-vaccination-part-1.png');
  const examples = [
    { type: 'org.hl7.fhir.api.PractitionerRole', attributes: { role: 'org.ilo.isco|2211' } },
    { type: 'org.schema.Person', attributes: { identifier: 'did:web:person.example.com:provider:local-index:card:uhc:9606000:124020001323837453425' } },
  ];
  for (const resource of examples) {
    const pdf = await PDFDocument.load(await renderPqcLabelPdf({ images: [image], resource,
      dpi: 300, qrVersion: 'V27-L', algorithm: 'ML-DSA-44', partText: () => 'Part 1 of 1' }));
    assert.equal(pdf.getPageCount(), 1);
  }
});
