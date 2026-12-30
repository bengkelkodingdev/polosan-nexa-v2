import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launch, ROOT } from '../browser.mjs';

let b;
before(async () => { b = await launch(); });
after(() => b.close());

const REDIRECTS = {
  'admin-fleet-type.html': 'admin-fleet.html', 'admin-maintenance.html': 'admin-repair.html',
  'admin-sale-suggestions.html': 'admin-mutation.html#saran', 'admin-templates.html': 'manager-template.html',
};

for (const [from, to] of Object.entries(REDIRECTS)) {
  test(`${from} meneruskan ke ${to}`, async () => {
    const p = await b.open(from);
    await p.until((end) => location.href.endsWith('/' + end), to);
    await p.close();
  });
}

test('pengalih template menyebut dan menautkan tempat barunya', async () => {
  const source = await fs.readFile(path.join(ROOT, 'admin-templates.html'), 'utf8');
  assert.match(source, /Template Checklist sekarang ada di <a href="manager-template\.html">Manager<\/a>\./);
});
