import { randomBytes } from 'node:crypto';
import { BrowserWindow, ipcMain } from 'electron';
import { fetchDriveVault } from './drive-client';

const REDIRECT_URI = 'http://localhost/callback';

export function registerDriveSync(): void {
  ipcMain.handle('sync-google-drive', (): Promise<{ vaultText: string }> => new Promise((resolve, reject) => {
    const authWindow = new BrowserWindow({
      width: 500,
      height: 600,
      show: true,
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });
    const clientId = process.env.GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
    const state = randomBytes(16).toString('hex');
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_URI,
      response_type: 'token',
      scope: 'https://www.googleapis.com/auth/drive.file',
      state
    });
    authWindow.loadURL(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);

    let done = false;
    const closeWindow = () => {
      if (!authWindow.isDestroyed()) authWindow.close();
    };
    const fail = (message: string) => {
      if (done) return;
      done = true;
      closeWindow();
      reject(new Error(message));
    };

    const handleCallback = async (url: string) => {
      if (done || !url.startsWith(REDIRECT_URI)) return;
      const hash = url.split('#')[1];
      if (!hash) return;
      const callback = new URLSearchParams(hash);
      if (callback.get('error')) {
        fail(`OAuth ${callback.get('error')}`);
        return;
      }
      if (callback.get('state') !== state) {
        fail('OAuth state mismatch');
        return;
      }
      const accessToken = callback.get('access_token');
      if (!accessToken) {
        fail('OAuth access_token missing');
        return;
      }
      done = true;
      closeWindow();
      try {
        resolve({ vaultText: await fetchDriveVault(accessToken) });
      } catch (e) {
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    };

    authWindow.webContents.on('will-redirect', (_event, url) => { void handleCallback(url); });
    authWindow.webContents.on('did-navigate', (_event, url) => { void handleCallback(url); });
    authWindow.on('closed', () => {
      if (!done) {
        done = true;
        reject(new Error('Authentication window closed'));
      }
    });
  }));
}
