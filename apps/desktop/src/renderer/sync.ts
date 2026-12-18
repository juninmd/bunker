namespace Bunker {
  // O processo principal rejeita com textos em inglês (ou com o prefixo do IPC); aqui viram mensagens em pt-BR.
  const KNOWN_ERRORS: ReadonlyArray<readonly [RegExp, string]> = [
    [/closed/i, 'A janela de login foi fechada antes de concluir.'],
    [/vault\.enc not found/i, 'O arquivo vault.enc não foi encontrado no Google Drive.'],
    [/unsupported remote vault/i, 'O arquivo vault.enc do Google Drive é inválido ou de uma versão não suportada.'],
    [/oauth|state mismatch|access_token|token/i, 'Não foi possível autenticar com o Google.'],
    [/operation|decrypt|password/i, 'Não foi possível abrir o cofre do Drive. Confira a senha mestra.'],
    [/download|drive search/i, 'Não foi possível baixar o arquivo do Google Drive.']
  ];

  function describeError(error: unknown): string {
    const raw = error instanceof Error ? error.message : String(error);
    console.warn('Falha na sincronização com o Google Drive:', raw);
    const known = KNOWN_ERRORS.find(([pattern]) => pattern.test(raw));
    return known ? known[1] : 'Não foi possível sincronizar com o Google Drive.';
  }

  function markSynced(): void {
    state.sync = 'ok';
    state.syncedAt = new Date();
    setSyncChip();
  }

  // CSV importado manualmente pelo usuário; SENHA/TOTP podem vir cifrados (ENC:) se exportados com essa opção.
  async function applyCsv(text: string): Promise<boolean> {
    const items = await toItems(parseFullCSV(text), state.key);
    if (items.length === 0) {
      toast('error', 'Nenhum item encontrado. Confira se o arquivo é um CSV exportado pelo Bunker ou LastPass.');
      return false;
    }
    state.items = items;
    render(true);
    toast('ok', items.length === 1 ? '1 item importado do CSV.' : `${items.length} itens importados do CSV.`);
    return true;
  }

  export async function importFile(file: File): Promise<void> {
    try {
      if (await applyCsv(await file.text())) markSynced();
    } catch {
      toast('error', 'Não foi possível ler o arquivo.');
    }
  }

  // O Drive recebe só o cofre cifrado vault.enc (formato da extensão); a senha mestra fica neste renderer.
  async function applyVault(vaultText: string): Promise<boolean> {
    if (!state.masterPassword) throw new Error('MASTER_PASSWORD_REQUIRED');
    const envelope = parseRemoteEnvelope(vaultText);
    const key = await deriveKey(state.masterPassword, envelope.salt, envelope.iterations);
    const data = await decryptWithKey(envelope.data, key);
    state.key = key;
    const credentials = Array.isArray(data) ? data : Array.isArray(data?.credentials) ? data.credentials : [];
    const items = toItemsFromVault(credentials as Array<Record<string, unknown>>);
    if (items.length === 0) {
      toast('error', 'Nenhum item encontrado no cofre do Google Drive.');
      return false;
    }
    state.items = items;
    render(true);
    toast('ok', items.length === 1 ? '1 item sincronizado do Google Drive.' : `${items.length} itens sincronizados do Google Drive.`);
    return true;
  }

  // Enquanto sincroniza, os dois botões ficam inativos e o primário mostra o spinner.
  function setBusy(busy: boolean): void {
    document.querySelectorAll<HTMLElement>('[data-action="sync"], [data-action="import"]').forEach(button => {
      button.setAttribute('aria-disabled', String(busy));
      if (button.dataset.action !== 'sync') return;
      button.setAttribute('aria-busy', String(busy));
      const label = button.querySelector('.btn-label');
      if (label) label.textContent = busy ? 'Sincronizando…' : 'Sincronizar Drive';
    });
  }

  export async function syncDrive(): Promise<void> {
    const api = window.electronAPI;
    if (!api?.syncGoogleDrive) {
      toast('error', 'A sincronização com o Google Drive só funciona no app desktop.');
      return;
    }
    state.sync = 'busy';
    setSyncChip();
    setBusy(true);
    try {
      const result = await api.syncGoogleDrive() as { vaultText?: string } | string;
      const vaultText = typeof result === 'string' ? result : result?.vaultText;
      if (!vaultText) throw new Error('vault.enc not found on Google Drive.');
      if (await applyVault(vaultText)) markSynced();
      else state.sync = 'error';
    } catch (error) {
      state.sync = 'error';
      toast('error', describeError(error));
    }
    setBusy(false);
    setSyncChip();
  }
}
