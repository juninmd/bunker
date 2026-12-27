import { generateCSV, parseCSV } from '../src/utils/csv-utils.js';
import { encryptWithKey, decryptWithKey, deriveKey, bytesToBase64, base64ToBytes } from '../src/utils/crypto.js';
import assert from 'assert';

// Polyfill for crypto in Node environment if needed
if (!globalThis.crypto) {
    globalThis.crypto = await import('node:crypto').then(m => m.webcrypto);
}

console.log('Running tests...');

async function testCSV() {
    console.log('Testing CSV...');
    const data = [
        { site: 'google.com', username: 'user1', password: 'pw"1', extra: 'line\nbreak' },
        { site: 'yahoo.com', username: 'user,2', password: 'pw2', extra: '' }
    ];
    const headers = ['site', 'username', 'password', 'extra'];

    const csv = generateCSV(data, headers);
    const parsed = parseCSV(csv);

    assert.strictEqual(parsed.length, 2);
    assert.strictEqual(parsed[0].site, 'google.com');
    assert.strictEqual(parsed[0].password, 'pw"1');
    assert.strictEqual(parsed[0].extra, 'line\nbreak');
    assert.strictEqual(parsed[1].username, 'user,2');

    console.log('CSV Test Passed ✅');
}

async function testCrypto() {
    console.log('Testing Crypto...');
    const masterPassword = 'secure_password';
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const payload = {
        schemaVersion: 1,
        credentials: [{ id: 1, site: 'example.com', password: 'secret' }]
    };

    const key = await deriveKey(masterPassword, salt);
    const encrypted = await encryptWithKey(payload, key);
    const decrypted = await decryptWithKey(encrypted, key);

    assert.deepStrictEqual(decrypted, payload);

    // A vault of ~1.500 logins with notes is several hundred KB; spreading its bytes into one call overflowed the stack.
    const big = { schemaVersion: 1, credentials: Array.from({ length: 1500 }, (_, i) => ({ id: i, site: `site${i}.example`, password: 'x'.repeat(32), notes: 'n'.repeat(200) })) };
    assert.deepStrictEqual(await decryptWithKey(await encryptWithKey(big, key), key), big);
    const bytes = Uint8Array.from({ length: 300000 }, (_, i) => (i * 7919) & 255);
    assert.deepStrictEqual(base64ToBytes(bytesToBase64(bytes)), bytes);
    console.log('Crypto (Key-based) Test Passed ✅');
}

(async () => {
    try {
        await testCSV();
        await testCrypto();
        console.log('Running test_passwordless.mjs...');
        await import('./test_passwordless.mjs');
        console.log('Running test_pin.mjs...');
        await import('./test_pin.mjs');
        console.log('Running test_recovery.mjs...');
        await import('./test_recovery.mjs');
        console.log('Running test_auto_lock.mjs...');
        await import('./test_auto_lock.mjs');
        console.log('All tests passed! 🚀');
    } catch (e) {
        console.error('Test failed:', e);
        process.exit(1);
    }
})();

await import('./test_content_fields.mjs');
