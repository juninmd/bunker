import { GoogleDriveService } from './google-drive.js';
import { generateCSV, parseCSV, mapCSVRowToVaultItem, mapVaultItemToCSVRow } from '../utils/csv-utils.js';
import { parseRemoteEnvelope, sameKdf, sealRemoteVault } from '../utils/vault-envelope.js';
import { decryptPayload, decryptWithKey, encryptWithKey } from '../utils/crypto.js';
import { rekeyVault } from './master-password.js';
import { getLocal } from '../utils/local-storage.js';
export class SyncService {
    vaultService;
    driveService;
    VAULT_FILE;
    CSV_FILE;
    VAULT_SCHEMA_VERSION;
    constructor(vaultService) {
        this.vaultService = vaultService;
        this.driveService = new GoogleDriveService();
        this.VAULT_FILE = 'vault.enc';
        this.CSV_FILE = 'passwords.csv';
        this.VAULT_SCHEMA_VERSION = 1;
    }
    // Only the encrypted vault ever leaves the device; a plaintext CSV in the cloud would expose every password.
    // askPassword is consulted only when the remote file uses another salt (first sync on a new device, or a password change elsewhere).
    async sync(askPassword = async () => null) {
        const vault = this.vaultService;
        if (!vault.key) {
            throw new Error('Vault locked'); // NOSONAR
        }
        await this.driveService.authorize();
        const vaultFile = await this.driveService.findFile(this.VAULT_FILE);
        let remoteVault = [];
        if (vaultFile) {
            const envelope = parseRemoteEnvelope(await this.driveService.getFileContent(vaultFile.id));
            if (sameKdf(envelope, vault.salt, vault.iterations)) {
                remoteVault = vault.sanitizeVault(await decryptWithKey(envelope.data, vault.key));
            }
            else {
                const password = vault.masterPassword ?? await askPassword();
                if (!password)
                    throw new Error('MASTER_PASSWORD_REQUIRED');
                try { // NOSONAR
                    remoteVault = vault.sanitizeVault(await decryptPayload(envelope.data, password, envelope.salt, envelope.iterations));
                }
                catch (e) {
                    throw new Error('Failed to decrypt remote vault. Check password.'); // NOSONAR
                }
                await rekeyVault(vault, password, envelope.salt, envelope.iterations);
            }
        }
        const { vault: mergedVault, stats } = this.mergeVaults(vault.getVault(), remoteVault);
        await vault.save(mergedVault);
        const payload = { schemaVersion: this.VAULT_SCHEMA_VERSION, credentials: mergedVault };
        const encrypted = await sealRemoteVault(payload, vault.key, vault.salt, vault.iterations);
        try { // NOSONAR
            if (vaultFile) {
                await this.driveService.updateFile(vaultFile.id, encrypted, 'application/json');
            }
            else {
                await this.driveService.createFile(this.VAULT_FILE, encrypted, 'application/json');
            }
            // Only the encrypted vault may leave the device. Older builds uploaded a
            // plaintext passwords.csv; purge it so it stops exposing every credential.
            const legacyCsv = await this.driveService.findFile(this.CSV_FILE);
            if (legacyCsv) {
                try {
                    await this.driveService.deleteFile(legacyCsv.id);
                }
                catch (e) {
                    console.warn('Could not delete the legacy plaintext passwords.csv from Drive:', e?.message ?? e);
                }
            }
        }
        catch (e) {
            throw new Error('Failed to sync encrypted vault to Drive: ' + e.message); // NOSONAR
        }
        return { vault: mergedVault, stats };
    }
    async importCSV() {
        if (!this.vaultService.key)
            throw new Error('Locked');
        await this.driveService.authorize();
        const csvFile = await this.driveService.findFile(this.CSV_FILE);
        if (!csvFile)
            throw new Error('CSV file not found in Drive');
        const content = await this.driveService.getFileContent(csvFile.id);
        const parsed = parseCSV(content);
        const rawItems = [];
        for (const row of parsed) {
            if (row.password?.startsWith('ENC:')) {
                try {
                    row.password = await decryptWithKey(row.password.substring(4), this.vaultService.key);
                }
                catch (e) {
                    row.password = '';
                }
            }
            if (row.extra?.startsWith('ENC:')) {
                try {
                    row.extra = await decryptWithKey(row.extra.substring(4), this.vaultService.key);
                }
                catch (e) {
                    row.extra = '';
                }
            }
            if (row.totp?.startsWith('ENC:')) {
                try {
                    row.totp = await decryptWithKey(row.totp.substring(4), this.vaultService.key);
                }
                catch (e) {
                    row.totp = '';
                }
            }
            const item = mapCSVRowToVaultItem(row);
            if (item.type === 'note' && !row.grouping)
                item.grouping = 'Secure Notes';
            if (item.type === 'address' && !row.grouping)
                item.grouping = 'Endereços';
            if ((item.type === 'note' && item.site) || (item.type === 'card' && item.site) || (item.type === 'address' && item.site) || (item.site && (item.username || item.password)) || (item.grouping === 'Deleted' && item.site)) {
                rawItems.push(item);
            }
        }
        const imported = rawItems;
        const localVault = this.vaultService.getVault();
        const { merged, added, updated } = this.mergeCSV(localVault, imported);
        await this.vaultService.save(merged);
        return { added, updated, total: merged.length };
    }
    // NOSONAR: The merge logic handles specific fields and soft deletes unique to the CSV import structure. Abstraction into a generic merge tool is out of scope.
    mergeCSV(localVault, importedItems) {
        // Clone to avoid mutating cachedVault directly before save
        const merged = localVault.map((item) => ({ ...item })); // NOSONAR
        let addedCount = 0;
        let updatedCount = 0;
        importedItems.forEach((newItem) => {
            const existing = merged.find((i) => {
                // Match by Type + Site (and Username for passwords)
                if ((i.type || 'password') !== newItem.type)
                    return false;
                if (i.site !== newItem.site)
                    return false;
                if (newItem.type === 'note')
                    return true;
                return i.username === newItem.username;
            });
            if (existing) {
                // A file never deletes: a tampered CSV marking rows "Deleted" must not erase the vault.
                if (newItem.grouping === 'Deleted')
                    return;
                const isDifferent = existing.password !== newItem.password || existing.notes !== newItem.notes;
                // Old deleted data lingering in the file is ignored; changed data restores the item.
                if (existing.deletedAt ? !isDifferent : !isDifferent && existing.grouping === newItem.grouping)
                    return;
                if (existing.password && existing.password !== newItem.password) {
                    // The replaced password stays recoverable from the item history.
                    existing.history = [...(existing.history || []), { password: existing.password, timestamp: existing.updatedAt || new Date().toISOString() }];
                }
                existing.password = newItem.password;
                existing.notes = newItem.notes;
                existing.grouping = newItem.grouping;
                existing.updatedAt = new Date().toISOString();
                delete existing.deletedAt;
                updatedCount++;
            }
            else {
                // Only add if not marked as deleted in CSV
                if (newItem.grouping !== 'Deleted') {
                    merged.push(newItem);
                    addedCount++;
                }
            }
        });
        return { merged, added: addedCount, updated: updatedCount };
    }
    mergeVaults(local, remote) {
        const map = new Map();
        let added = 0;
        let updated = 0;
        local.forEach((item) => map.set(item.id, item));
        remote.forEach((remoteItem) => {
            const localItem = map.get(remoteItem.id);
            if (!localItem) {
                map.set(remoteItem.id, remoteItem);
                added++;
            }
            else {
                const localDate = new Date(localItem.updatedAt || 0).getTime();
                const remoteDate = new Date(remoteItem.updatedAt || 0).getTime();
                if (remoteDate > localDate) {
                    map.set(remoteItem.id, remoteItem);
                    updated++;
                }
            }
        });
        return { vault: Array.from(map.values()), stats: { added, updated } };
    }
    async generateCSVContent(vault) {
        const encryptCsv = await getLocal('bunkerpass.encrypt_csv');
        const headers = ['url', 'username', 'password', 'totp', 'extra', 'name', 'grouping', 'fav'];
        const data = vault.map(mapVaultItemToCSVRow);
        if (encryptCsv && this.vaultService.key) {
            for (const row of data) {
                if (row.password) {
                    row.password = `ENC:${await encryptWithKey(row.password, this.vaultService.key)}`;
                }
                if (row.extra) {
                    row.extra = `ENC:${await encryptWithKey(row.extra, this.vaultService.key)}`;
                }
                if (row.totp) {
                    row.totp = `ENC:${await encryptWithKey(row.totp, this.vaultService.key)}`;
                }
            }
        }
        return generateCSV(data, headers);
    }
}
