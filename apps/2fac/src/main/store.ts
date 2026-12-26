import Store from 'electron-store';
import { TwoFAItem, AppSettings, EncryptedBackup } from './types';
import { encryptDataWithKey, decryptDataWithKey } from './crypto';

const DEFAULT_SETTINGS: AppSettings = {
    minimizeToTray: false,
    runOnStartup: false,
    autoLock: true,
    autoLockTimeout: 5,
    blurOnInactive: true,
    maskSecrets: true,
};

let sessionKey: Buffer | null = null;

export const setSessionKey = (key: Buffer | null): void => {
    if (!key && sessionKey) {
        sessionKey.fill(0);
    }
    sessionKey = key;
};

export const getSessionKey = (): Buffer | null => {
    return sessionKey;
};

export const createStore = (): Store => new Store();

const openVault = (store: Store, key: Buffer): TwoFAItem[] | null => {
    try {
        return JSON.parse(decryptDataWithKey(store.get('encryptedVault') as EncryptedBackup, key)) as TwoFAItem[];
    } catch (error) {
        console.error('Failed to decrypt vault:', error);
        return null;
    }
};

/** Throws instead of reporting "no codes": an empty list would be saved over the vault by the next change. */
const readEncryptedVault = (store: Store): TwoFAItem[] => {
    if (!sessionKey) throw new Error('Vault is locked');
    const items = openVault(store, sessionKey);
    if (!items) throw new Error('Vault cannot be read with the current master password');
    return items;
};

export const getTwoFAItems = (store: Store): TwoFAItem[] => {
    if (store.has('encryptedVault')) return readEncryptedVault(store);

    // Fallback to plain text, and migrate if session key is present
    const items = (store.get('twoFAItems', []) as TwoFAItem[]);
    if (sessionKey && items.length > 0) {
        setTwoFAItems(store, items); // This will save encrypted and delete plain
    }
    return items;
};

const writeVault = (store: Store, items: TwoFAItem[], key: Buffer): void => {
    store.set('encryptedVault', encryptDataWithKey(JSON.stringify(items), key));
    if (store.has('twoFAItems')) {
        store.delete('twoFAItems');
    }
};

export const setTwoFAItems = (store: Store, items: TwoFAItem[]): void => {
    // Only a vault that opens may be replaced; throws when it is locked or unreadable.
    if (store.has('encryptedVault')) readEncryptedVault(store);
    if (sessionKey) {
        writeVault(store, items, sessionKey);
    } else {
        store.set('twoFAItems', items);
    }
};

/** Sets an unreadable vault aside, still encrypted, and starts an empty one. Never touches a vault that opens. */
export const startNewVault = (store: Store): boolean => {
    if (!sessionKey || !store.has('encryptedVault') || openVault(store, sessionKey)) return false;
    const setAside = store.get('unreadableVaults', []) as unknown[];
    store.set('unreadableVaults', [...setAside, { savedAt: new Date().toISOString(), vault: store.get('encryptedVault') }]);
    writeVault(store, [], sessionKey);
    return true;
};

/**
 * Re-encrypts the vault with a new key (master password change). The vault was only ever encrypted
 * with the previous session key, so switching keys without re-encrypting made every code unreadable.
 * Throws, leaving the vault and key untouched, if the current vault cannot be read.
 */
export const rekeyVault = (store: Store, newKey: Buffer): void => {
    let items: TwoFAItem[];
    if (store.has('encryptedVault')) {
        if (!sessionKey) throw new Error('Vault is locked: unlock it before changing the master password');
        items = readEncryptedVault(store);
    } else {
        items = store.get('twoFAItems', []) as TwoFAItem[];
    }
    // Write first: if the write fails, memory must still hold the key that opens the vault on disk.
    writeVault(store, items, newKey);
    setSessionKey(newKey);
};

export const addTwoFAItem = (store: Store, item: Omit<TwoFAItem, 'id'>): TwoFAItem => {
    const items = getTwoFAItems(store);
    const newItem: TwoFAItem = {
        ...item,
        id: generateItemId(),
    };
    items.push(newItem);
    setTwoFAItems(store, items);
    return newItem;
};

export const removeTwoFAItem = (store: Store, id: string): boolean => {
    const items = getTwoFAItems(store);
    const filtered = items.filter(item => item.id !== id);
    if (filtered.length === items.length) return false;
    setTwoFAItems(store, filtered);
    return true;
};

export const updateTwoFAItem = (store: Store, id: string, updates: Partial<TwoFAItem>): TwoFAItem | null => {
    const items = getTwoFAItems(store);
    const index = items.findIndex(item => item.id === id);
    if (index >= 0) {
        items[index] = { ...items[index], ...updates };
        setTwoFAItems(store, items);
        return items[index];
    }
    return null;
};

export const generateItemId = (): string => {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
};

export const getAppSettings = (store: Store): AppSettings => {
    return { ...DEFAULT_SETTINGS, ...(store.get('appSettings', DEFAULT_SETTINGS) as AppSettings) };
};

export const setAppSettings = (store: Store, settings: AppSettings): void => {
    store.set('appSettings', settings);
};

export const getExistingSecrets = (store: Store): Set<string> => {
    const items = getTwoFAItems(store);
    return new Set(items.map(item => item.secret));
};

export const appendItems = (store: Store, newItems: TwoFAItem[]): void => {
    const currentItems = getTwoFAItems(store);
    setTwoFAItems(store, [...currentItems, ...newItems]);
};
