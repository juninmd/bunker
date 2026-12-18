import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// Os scripts do renderer são clássicos (compartilham Bunker no mesmo escopo), então carregam juntos.
const Bunker = vm.runInThisContext(
  ['dist/renderer/text.js', 'dist/renderer/crypto.js', 'dist/renderer/model.js']
    .map(file => readFileSync(join(root, file), 'utf8')).join('\n') + '\nBunker;'
);

const MASTER = 'correct horse battery staple';
const SECRET = 'S3cr3t-Pa55w0rd!';
const SALT_B64 = Bunker.bytesToBase64(crypto.getRandomValues(new Uint8Array(16)));

test('fetchDriveVault reads only the encrypted vault from Drive', async () => {
  const { fetchDriveVault } = require('../dist/drive-client.js');
  const urls = [];
  const fetchImpl = async (url, init) => {
    urls.push(url);
    assert.match(init.headers.Authorization, /^Bearer /);
    if (url.includes('files?')) return { ok: true, status: 200, json: async () => ({ files: [{ id: 'vault-id' }] }) };
    return { ok: true, status: 200, text: async () => '{"format":"bunkerpass.vault.v2"}' };
  };
  const text = await fetchDriveVault('token', fetchImpl);
  assert.equal(text, '{"format":"bunkerpass.vault.v2"}');
  assert.equal(urls.length, 2);
  assert.ok(urls.every(url => !url.includes('passwords.csv')));
  assert.ok(urls[0].includes(encodeURIComponent('vault.enc')));
  assert.ok(urls[1].includes('/files/vault-id?alt=media'));
});

test('fetchDriveVault reports missing vault, auth errors and download errors', async () => {
  const { fetchDriveVault } = require('../dist/drive-client.js');
  await assert.rejects(fetchDriveVault('token', async () => ({ ok: true, status: 200, json: async () => ({ files: [] }) })), /vault\.enc not found/);
  await assert.rejects(fetchDriveVault('token', async () => ({ ok: false, status: 403 })), /Drive search failed: 403/);
  const responses = [
    async () => ({ ok: true, status: 200, json: async () => ({ files: [{ id: 'vault-id' }] }) }),
    async () => ({ ok: false, status: 500 })
  ];
  await assert.rejects(fetchDriveVault('token', url => responses.shift()(url)), /Failed to download vault\.enc: 500/);
});

test('parseRemoteEnvelope rejects downgraded, malformed and oversized KDF files', () => {
  const valid = { format: 'bunkerpass.vault.v2', salt: SALT_B64, iterations: Bunker.VAULT_KDF_ITERATIONS, data: 'iv.cipher' };
  assert.equal(Bunker.parseRemoteEnvelope(JSON.stringify(valid)).iterations, Bunker.VAULT_KDF_ITERATIONS);
  const invalid = [
    '{not json',
    '',
    'null',
    JSON.stringify({ ...valid, format: 'other' }),
    JSON.stringify({ ...valid, iterations: 250000 }),
    JSON.stringify({ ...valid, iterations: 5000001 }),
    JSON.stringify({ ...valid, iterations: 600000.5 }),
    JSON.stringify({ ...valid, salt: 'AAAA' }),
    JSON.stringify({ ...valid, salt: '!!!' }),
    JSON.stringify({ ...valid, data: '' })
  ];
  for (const content of invalid) {
    assert.throws(() => Bunker.parseRemoteEnvelope(content), /Unsupported remote vault format/, content);
  }
});

test('extension vault envelope decrypts in the desktop renderer and maps items', async () => {
  const salt = Bunker.base64ToBytes(SALT_B64);
  const key = await Bunker.deriveKey(MASTER, salt, Bunker.VAULT_KDF_ITERATIONS);
  const payload = {
    schemaVersion: 1,
    credentials: [
      { id: '1', type: 'password', site: 'bank.com', username: 'me', password: SECRET, notes: 'nota', grouping: 'Banco' },
      { id: '2', type: 'note', site: 'Recado', notes: 'texto', grouping: 'Notas' },
      { id: '3', type: 'password', site: 'old.com', password: 'x', deletedAt: '2026-01-01T00:00:00Z' },
      { id: '4', type: 'business-policy', site: 'business-policy', blockedDomains: 'x.com' }
    ]
  };
  const encrypted = await Bunker.encryptWithKey(payload, key);
  const envelope = JSON.stringify({
    format: 'bunkerpass.vault.v2',
    salt: SALT_B64,
    iterations: Bunker.VAULT_KDF_ITERATIONS,
    data: encrypted
  });
  const parsed = Bunker.parseRemoteEnvelope(envelope);
  const data = await Bunker.decryptWithKey(parsed.data, await Bunker.deriveKey(MASTER, parsed.salt, parsed.iterations));
  const items = Bunker.toItemsFromVault(data.credentials);
  assert.equal(items.length, 2);
  assert.deepEqual([items[0].title, items[0].username, items[0].password, items[0].group], ['bank.com', 'me', SECRET, 'Banco']);
  assert.equal(items[1].kind, 'note');
  assert.equal(items[1].notes, 'texto');

  const wrongKey = await Bunker.deriveKey('wrong master password', parsed.salt, parsed.iterations);
  await assert.rejects(() => Bunker.decryptWithKey(parsed.data, wrongKey));
});
