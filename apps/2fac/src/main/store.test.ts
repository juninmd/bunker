/** @jest-environment node */
import * as crypto from 'crypto';
import type Store from 'electron-store';
import { addTwoFAItem, appendItems, getSessionKey, getTwoFAItems, removeTwoFAItem, rekeyVault, setSessionKey, setTwoFAItems, startNewVault } from './store';
import type { TwoFAItem } from './types';

// electron-store exige o binário do Electron; os testes usam um store em memória.
jest.mock('electron-store', () => class FakeStore {});

const createFakeStore = (): Store => {
    const data = new Map<string, unknown>();
    return {
        has: (k: string) => data.has(k),
        get: (k: string, d?: unknown) => (data.has(k) ? data.get(k) : d),
        set: (k: string, v: unknown) => void data.set(k, v),
        delete: (k: string) => void data.delete(k),
    } as unknown as Store;
};

const item: TwoFAItem = { id: '1', account: 'me@example.com', issuer: 'GitHub', secret: 'JBSWY3DPEHPK3PXP' };
const key = () => crypto.randomBytes(32);

describe('rekeyVault (master password change)', () => {
    afterEach(() => setSessionKey(null));

    it('keeps the codes readable with the new key', () => {
        const store = createFakeStore();
        setSessionKey(key());
        setTwoFAItems(store, [item]);

        rekeyVault(store, key());

        expect(getTwoFAItems(store)).toEqual([item]);
    });

    it('keeps the old key in memory when writing the re-keyed vault fails', () => {
        const store = createFakeStore();
        const oldKey = key();
        setSessionKey(oldKey);
        setTwoFAItems(store, [item]);
        const realSet = store.set.bind(store);
        store.set = (() => { throw new Error('disk full'); }) as unknown as Store['set'];

        expect(() => rekeyVault(store, key())).toThrow('disk full');

        store.set = realSet;
        expect(getSessionKey()).toBe(oldKey);
        expect(getTwoFAItems(store)).toEqual([item]);
    });

    it('encrypts plain items when the first password is set', () => {
        const store = createFakeStore();
        setTwoFAItems(store, [item]);

        rekeyVault(store, key());

        expect(store.has('twoFAItems')).toBe(false);
        expect(store.has('encryptedVault')).toBe(true);
        expect(getTwoFAItems(store)).toEqual([item]);
    });

    it('refuses to rekey a locked vault and leaves it untouched', () => {
        const store = createFakeStore();
        const oldKey = key();
        setSessionKey(oldKey);
        setTwoFAItems(store, [item]);
        const before = store.get('encryptedVault');
        const saved = Buffer.from(oldKey); // setSessionKey(null) zeroes the buffer
        setSessionKey(null);

        expect(() => rekeyVault(store, key())).toThrow(/locked/);
        expect(store.get('encryptedVault')).toBe(before);
        setSessionKey(saved);
        expect(getTwoFAItems(store)).toEqual([item]);
    });

    it('refuses to rekey when the current key cannot decrypt the vault', () => {
        const store = createFakeStore();
        setSessionKey(key());
        setTwoFAItems(store, [item]);
        const before = store.get('encryptedVault');
        setSessionKey(key());

        expect(() => rekeyVault(store, key())).toThrow();
        expect(store.get('encryptedVault')).toBe(before);
    });
});

describe('removeTwoFAItem', () => {
    afterEach(() => setSessionKey(null));

    it('returns false and keeps the vault untouched when the id does not exist', () => {
        const store = createFakeStore();
        setTwoFAItems(store, [item]);

        expect(removeTwoFAItem(store, 'missing')).toBe(false);
        expect(getTwoFAItems(store)).toEqual([item]);
        expect(removeTwoFAItem(store, item.id)).toBe(true);
        expect(getTwoFAItems(store)).toEqual([]);
    });
});

describe('vault that the current key cannot open', () => {
    const other: TwoFAItem = { ...item, id: '2', issuer: 'Google' };
    beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
    afterEach(() => {
        setSessionKey(null);
        jest.restoreAllMocks();
    });

    const createUnreadableVault = (): { store: Store; rightKey: Buffer; vault: unknown } => {
        const store = createFakeStore();
        const rightKey = key();
        setSessionKey(Buffer.from(rightKey));
        setTwoFAItems(store, [item]);
        setSessionKey(key());
        return { store, rightKey, vault: store.get('encryptedVault') };
    };

    it.each([
        ['adding', (store: Store) => addTwoFAItem(store, other)],
        ['importing', (store: Store) => appendItems(store, [other])],
        ['reordering', (store: Store) => setTwoFAItems(store, [other])],
        ['removing', (store: Store) => removeTwoFAItem(store, item.id)],
    ])('is never overwritten by %s', (_name, change) => {
        const { store, rightKey, vault } = createUnreadableVault();

        expect(() => change(store)).toThrow(/cannot be read/);

        expect(store.get('encryptedVault')).toBe(vault);
        setSessionKey(rightKey);
        expect(getTwoFAItems(store)).toEqual([item]);
    });

    it('does not report a locked vault as saved', () => {
        const { store, vault } = createUnreadableVault();
        setSessionKey(null);

        expect(() => addTwoFAItem(store, other)).toThrow(/locked/);
        expect(startNewVault(store)).toBe(false);
        expect(store.get('encryptedVault')).toBe(vault);
    });

    it('is set aside, still encrypted, when a new vault starts', () => {
        const { store, vault } = createUnreadableVault();

        expect(startNewVault(store)).toBe(true);
        addTwoFAItem(store, other);

        expect(getTwoFAItems(store)).toMatchObject([{ issuer: 'Google' }]);
        expect(store.get('unreadableVaults')).toMatchObject([{ vault }]);
    });

    it('refuses to set aside a vault that opens', () => {
        const store = createFakeStore();
        setSessionKey(key());
        setTwoFAItems(store, [item]);

        expect(startNewVault(store)).toBe(false);
        expect(getTwoFAItems(store)).toEqual([item]);
    });
});
