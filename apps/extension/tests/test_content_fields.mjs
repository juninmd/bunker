import assert from 'assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Runs the three classic content scripts in one scope, as the browser does, over a page reduced to what they touch.
const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const sources = ['content-ui.js', 'content-fields.js', 'content-save.js', 'content.js'].map(read);

function openPage(listAccounts) {
  const fields = [];
  const icons = new Set();
  const listeners = { window: [], document: [] };
  const timers = [];
  const page = { fields, icons, listeners, messages: [], observed: new Set(), notifyMutation: null };
  const element = () => {
    const node = {
      style: {}, append() {}, setAttribute() {}, remove() { icons.delete(node); },
      addEventListener(type, fn) { if (type === 'click') node.click = fn; }
    };
    return node;
  };
  const listen = target => (type, fn) => listeners[target].push({ type, fn });
  runInNewContext(sources.join('\n'), {
    console, Map, Array, Promise, HTMLElement: Object,
    window: { scrollX: 0, scrollY: 0, addEventListener: listen('window') },
    document: {
      readyState: 'complete', head: { appendChild() {} }, body: { appendChild: node => { if (node.className) icons.add(node); } },
      createElement: element, createElementNS: element, addEventListener: listen('document'),
      querySelectorAll: selector => (selector === 'input[type="password"]' ? fields.filter(f => f.isConnected) : [])
    },
    chrome: { runtime: { getURL: path => path, sendMessage: async (message, reply) => {
      page.messages.push(message.type);
      const answer = message.type === 'LIST_ACCOUNTS' ? listAccounts() : {};
      if (reply) reply(answer);
      return answer;
    } } },
    MutationObserver: class { constructor(fn) { page.notifyMutation = fn; } observe() {} },
    ResizeObserver: class { observe(f) { page.observed.add(f); } unobserve(f) { page.observed.delete(f); } },
    setTimeout: fn => timers.push(fn)
  });
  page.settle = async () => {
    await new Promise(done => setImmediate(done));
    timers.splice(0).forEach(fn => fn());
  };
  page.timers = timers;
  page.add = () => {
    const field = { isConnected: true, getBoundingClientRect: () => ({ top: 0, right: 200, width: 200, height: 40 }) };
    fields.push(field);
    page.notifyMutation?.();
    return field;
  };
  page.kinds = () => [...icons].map(icon => icon.className);
  return page;
}

const unlocked = () => ({ accounts: [{ ref: '1', username: 'ana' }] });

const spa = openPage(unlocked);
await spa.settle();
assert.strictEqual(spa.icons.size, 0, 'no password field yet');
const listenersAtStart = spa.listeners.window.length + spa.listeners.document.length;
for (let round = 0; round < 3; round++) {
  const field = spa.add();
  spa.notifyMutation();
  assert.strictEqual(spa.timers.length, 1, 'a burst of mutations costs one scan');
  await spa.settle();
  assert.deepStrictEqual(spa.kinds(), ['bunkerpass-icon'], 'a field created after load gets exactly one icon');
  field.isConnected = false;
  spa.notifyMutation();
  await spa.settle();
  assert.strictEqual(spa.icons.size, 0, 'the icon leaves with its field');
  assert.strictEqual(spa.observed.size, 0, 'nothing keeps watching a field that is gone');
}
assert.strictEqual(spa.listeners.window.length + spa.listeners.document.length, listenersAtStart, 'fields add no global listeners');
assert.strictEqual(spa.messages.filter(type => type === 'LIST_ACCOUNTS').length, 1, 'page changes never reach the worker, which would postpone the auto-lock');
console.log('Late Password Field Test Passed');

let answer = { error: 'LOCKED' };
const locked = openPage(() => answer);
locked.add();
await locked.settle();
assert.deepStrictEqual(locked.kinds(), ['bunkerpass-icon bunkerpass-locked']);
const focus = locked.listeners.window.find(l => l.type === 'focus').fn;
answer = unlocked();
focus();
await locked.settle();
assert.deepStrictEqual(locked.kinds(), ['bunkerpass-icon'], 'unlocking swaps the padlock without a reload');
focus();
await locked.settle();
assert.strictEqual(locked.messages.filter(type => type === 'LIST_ACCOUNTS').length, 2, 'an open vault is not asked again on focus');
console.log('Unlock Refresh Test Passed');
