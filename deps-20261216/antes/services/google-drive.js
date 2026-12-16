import { firefoxToken } from './web-auth-flow.js';
export class GoogleDriveService {
    accessToken;
    expiresAt = 0;
    constructor() {
        this.accessToken = null;
    }
    // Chrome caches tokens itself; Firefox has no getAuthToken, so its token is kept here until it expires.
    async authorize() {
        if (!chrome.identity.getAuthToken) {
            if (this.accessToken && Date.now() < this.expiresAt)
                return this.accessToken;
            const { accessToken, expiresAt } = await firefoxToken();
            this.expiresAt = expiresAt;
            this.accessToken = accessToken;
            return accessToken;
        }
        return new Promise((resolve, reject) => {
            chrome.identity.getAuthToken({ interactive: true }, (token) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                }
                else if (token) {
                    this.accessToken = token;
                    resolve(token);
                }
                else {
                    reject(new Error("No token returned"));
                }
            });
        });
    }
    // A revoked or expired token is purged from Chrome's cache and replaced once; a second 401 is a real failure.
    async send(url, init, action) {
        for (let attempt = 0; attempt < 2; attempt++) {
            if (!this.accessToken)
                await this.authorize();
            const token = this.accessToken;
            const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
            if (response.status === 401 && attempt === 0) {
                if (chrome.identity.removeCachedAuthToken)
                    await chrome.identity.removeCachedAuthToken({ token });
                this.accessToken = null;
                this.expiresAt = 0;
                continue;
            }
            if (!response.ok)
                throw new Error(`Failed to ${action}: ${response.status} ${await response.text()}`);
            return response;
        }
        throw new Error(`Failed to ${action}: unauthorized`);
    }
    async findFile(name) {
        // Ensure we don't find trashed files
        const query = `name = '${name}' and trashed = false`;
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id, name, mimeType, modifiedTime)`;
        const data = await (await this.send(url, {}, 'find file')).json();
        return data.files.length > 0 ? data.files[0] : null;
    }
    async createFile(name, content, mimeType) {
        const metadata = {
            name,
            mimeType,
        };
        const boundary = '-------314159265358979323846';
        const delimiter = `\r\n--${boundary}\r\n`;
        const closeDelim = `\r\n--${boundary}--`;
        const body = `--${boundary}\r\n` +
            'Content-Type: application/json\r\n\r\n' +
            JSON.stringify(metadata) +
            delimiter +
            `Content-Type: ${mimeType}\r\n\r\n` +
            content +
            closeDelim;
        const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime';
        const init = { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body };
        return (await this.send(url, init, 'create file')).json();
    }
    async updateFile(fileId, content, mimeType) {
        // Using uploadType=media for simple content update
        const url = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime`;
        const init = { method: 'PATCH', headers: { 'Content-Type': mimeType }, body: content };
        return (await this.send(url, init, 'update file')).json();
    }
    async getFileContent(fileId) {
        const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
        return (await this.send(url, {}, 'get file content')).text();
    }
    /** Removes a Drive file (used to purge the legacy plaintext passwords.csv). */
    async deleteFile(fileId) {
        const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
        await this.send(url, { method: 'DELETE' }, 'delete file');
    }
}
