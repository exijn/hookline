import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fixture} from './account-fixture.mjs';

test('client errors are bounded and contain no personal details', async () => {
  const app = await fixture();
  try {
    const base = await app.start();
    const post = body => fetch(base + '/api/client-error', {
      method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)
    });
    const response = await post({
      message: 'TypeError: alice@example.com is not a function at 192.0.2.1',
      stack: 'TypeError: Alice\n at Alice (https://example.com/alice.js:123:45)\n at Bob (C:\\Users\\Bob\\secret.js:6:7)',
      version: 'abcdef123456', name: 'Alice', address: '192.0.2.1'
    });
    assert.equal(response.status, 204);
    const file = path.join(app.dir, 'client-errors.log');
    const [entry] = (await fs.readFile(file, 'utf8')).trim().split('\n').map(JSON.parse);
    assert.deepEqual(entry, {message: 'TypeError: Not a function', stack: 'at 123:45\nat 6:7', version: 'abcdef123456'});
    assert.equal((await post({message: 'Error', stack: 'x', version: 'x'.repeat(10000)})).status, 413);
    for (let i = 0; i < 40; i++) await post({message: 'Error', stack: '', version: 'dev'});
    assert.ok((await fs.stat(file)).size <= 64 * 1024);
    assert.equal((await post({message: 'Error', version: 'dev'})).status, 429);
  } finally { await app.close(); }
});
