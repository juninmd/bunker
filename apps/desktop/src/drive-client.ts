const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

// The Drive holds only the encrypted vault; the renderer decrypts it with the master password.
export async function fetchDriveVault(accessToken: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  const query = encodeURIComponent('name="vault.enc" and trashed=false');
  const search = await fetchImpl(`${DRIVE_API}?q=${query}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!search.ok) throw new Error(`Drive search failed: ${search.status}`);
  const data = (await search.json()) as { files?: Array<{ id?: unknown }> };
  const fileId = data.files?.[0]?.id;
  if (!fileId) throw new Error('vault.enc not found on Google Drive.');
  const download = await fetchImpl(`${DRIVE_API}/${encodeURIComponent(String(fileId))}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!download.ok) throw new Error(`Failed to download vault.enc: ${download.status}`);
  return download.text();
}
