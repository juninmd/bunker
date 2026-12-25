import assert from 'assert';
import { installChromeMock } from './chrome_mock.mjs';

const { chrome, listeners } = installChromeMock();
const alarms = [];
chrome.alarms.create = (name, info) => { if (name === 'autoLock') alarms.push(info.delayInMinutes); };
const { AUTOLOCK_OPTIONS, getAutoLockMinutes, setAutoLockMinutes } = await import('../src/services/auto-lock.js');
await import('../src/background.js');

const activity = async () => {
  listeners.message({ type: 'ACTIVITY' }, { id: 'bunker-test', url: 'chrome-extension://bunker-test/src/popup.html' }, () => undefined);
  await new Promise(resolve => setTimeout(resolve, 5));
  return alarms.at(-1);
};

assert.strictEqual(await activity(), 15, 'the default stays at 15 min');
for (const minutes of AUTOLOCK_OPTIONS) {
  await setAutoLockMinutes(minutes);
  assert.strictEqual(await activity(), minutes, `the alarm follows the choice of ${minutes} min`);
}
assert.strictEqual(Math.max(...AUTOLOCK_OPTIONS), 15, 'no option keeps the vault open longer than before');

// A disk edit cannot disable or stretch the lock.
for (const tampered of [0, -1, 60, 1e9, NaN, '5', null, {}]) {
  await chrome.storage.local.set({ 'bunkerpass.autolock_minutes': tampered });
  assert.strictEqual(await activity(), 15, `tampered value ${tampered} falls back to 15 min`);
}
await assert.rejects(setAutoLockMinutes(60), /INVALID_AUTOLOCK/);

chrome.storage.local.get = () => Promise.reject(new Error('storage unavailable'));
assert.strictEqual(await getAutoLockMinutes(), 15);
assert.strictEqual(await activity(), 15, 'a storage failure still locks the vault');
console.log('Auto Lock Test Passed');
