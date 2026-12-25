import assert from 'node:assert/strict';
import test from 'node:test';
import { SyncService } from '../src/services/sync-service.js';
import { mapCSVRowToVaultItem, parseCSV } from '../src/utils/csv-utils.js';

const service = new SyncService({ getVault: () => [] });
const HEADER = 'url,username,password,totp,extra,name,grouping,fav\n';
const items = body => parseCSV(HEADER + body).map(mapCSVRowToVaultItem);
const importInto = (vault, body) => service.mergeCSV(vault, items(body));
const content = vault => vault.map(i => [i.title || i.site, i.password || i.notes]);

const LASTPASS = `http://sn,,,,rede da sala,Wifi,Casa,0
http://sn,,,,rede do sitio,Wifi,Sitio,0
http://,admin,senha-do-roteador,,,Roteador,Casa,0
http://,admin,senha-da-camera,,,Camera,Casa,0
https://loja.test,ana,senha-1,,,Loja,Compras,0
https://loja.test,ana,senha-2,,,Loja,Compras,0`;

test('entries that share a name, or have no address, are all imported', () => {
  const { merged, added, updated } = importInto([], LASTPASS);
  assert.deepEqual(content(merged), [['Wifi', 'rede da sala'], ['Wifi', 'rede do sitio'], ['Roteador', 'senha-do-roteador'],
    ['Camera', 'senha-da-camera'], ['Loja', 'senha-1'], ['Loja', 'senha-2']]);
  assert.deepEqual([added, updated], [6, 0]);
});

test('importing the same file again changes nothing', () => {
  const { merged } = importInto([], LASTPASS);
  const again = importInto(merged, LASTPASS);
  assert.deepEqual([again.added, again.updated, again.merged], [0, 0, merged]);
});

test('the same entry listed twice becomes one item', () => {
  const row = 'https://loja.test,ana,senha-1,,,Loja,Compras,0\n';
  assert.equal(importInto([], row + row).merged.length, 1);
});

test('a changed row updates its own item, not the one of another row', () => {
  const { merged } = importInto([], LASTPASS);
  const camera = merged.find(i => i.title === 'Camera');
  const next = importInto(merged, LASTPASS.replace('senha-do-roteador', 'senha-nova'));
  assert.deepEqual([next.added, next.updated], [0, 1]);
  const router = next.merged.find(i => i.title === 'Roteador');
  assert.deepEqual([router.password, router.history.map(h => h.password)], ['senha-nova', ['senha-do-roteador']]);
  assert.deepEqual(next.merged.find(i => i.title === 'Camera'), camera);
});

test('empty columns do not erase what the vault has, and a new 2FA secret is kept', () => {
  const vault = [{ id: '1', type: 'password', site: 'https://loja.test', username: 'ana', password: 'antiga', notes: 'pergunta: azul', totp: 'JBSWY3DPEHPK3PXP', grouping: 'Compras' }];
  const [loja] = importInto(vault, 'https://loja.test,ana,nova,,,Loja,Compras,0').merged;
  assert.deepEqual([loja.password, loja.notes, loja.totp], ['nova', 'pergunta: azul', 'JBSWY3DPEHPK3PXP']);

  const without2fa = [{ ...vault[0], password: 'nova', totp: '' }];
  const result = importInto(without2fa, 'https://loja.test,ana,nova,JBSWY3DPEHPK3PXP,,Loja,Compras,0');
  assert.deepEqual([result.updated, result.merged[0].totp], [1, 'JBSWY3DPEHPK3PXP']);
});
