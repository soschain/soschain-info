// Flow contract: both public vaccination previews link to the reproducible signed PDF, key, and source instructions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path, encoding) => readFile(new URL('../' + path, import.meta.url), encoding);

test('the information page links to a signed vaccination preview in each language', async () => {
  const index = await read('docs/index.html', 'utf8');
  const pdf = await read('docs/pqc-vaccination.pdf');
  assert.equal(createHash('sha256').update(pdf).digest('hex'), 'b2ca1c535ccc0c892a19aeca56f5927c378142ea237189b0ce9432ba635985cf');
  for (const [language, name, date] of [
    ['es', 'Tétanos y difteria', '6 de diciembre de 2026'],
    ['en', 'Tetanus and diphtheria', '6 December 2026'],
  ]) {
    const file = `pqc-vaccination-${language}.html`;
    assert.ok(index.includes(`href="${file}"`));
    const html = await read('docs/' + file, 'utf8');
    assert.ok(html.includes(`<html lang="${language}">`));
    assert.ok(html.includes(name) && html.includes(date) && html.includes('CVX 113'));
    assert.match(html, /<dialog[\s\S]*lot-number/);
    assert.match(html, /href="pqc-vaccination\.pdf"/);
    assert.match(html, /href="pqc-vaccination-key\.json"/);
    assert.match(html, /github\.com\/antifraudservices\/antifraud-data-utils-ts\/tree\/[0-9a-f]{40}\/tools\/pqc-card-cli/);
  }
  const trust = JSON.parse(await read('docs/pqc-vaccination-key.json', 'utf8'));
  assert.equal(trust.publicJwk.alg, trust.algorithm);
  assert.ok(!Object.hasOwn(trust.publicJwk, 'priv'));
  const deployment = await read('scripts/deploy-ftps.sh', 'utf8');
  for (const suffix of ['-es.html', '-en.html', '.pdf', '-key.json']) {
    assert.ok(deployment.includes('docs/pqc-vaccination' + suffix));
  }
});
