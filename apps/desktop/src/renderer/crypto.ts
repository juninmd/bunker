namespace Bunker {
  export function bytesToBase64(bytes: Uint8Array): string {
    // Spreading a whole vault into one call overflows the stack past ~120 KB: convert in chunks.
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }

  export function base64ToBytes(base64: string): Uint8Array {
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  }

  export const VAULT_KDF_ITERATIONS = 600000;

  export async function deriveKey(masterPassword: string, salt: Uint8Array, iterations = VAULT_KDF_ITERATIONS): Promise<CryptoKey> {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(masterPassword), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations,
        hash: 'SHA-256'
      } as Pbkdf2Params,
      material,
      {
        name: 'AES-GCM',
        length: 256
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  export async function encryptWithKey(data: any, key: CryptoKey): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return `${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(ciphertext))}`;
  }

  export async function decryptWithKey(payload: string, key: CryptoKey): Promise<any> {
    const parts = payload.split('.');
    if (parts.length !== 2) throw new Error('Invalid payload format');
    const [ivB64, cipherB64] = parts;
    const iv = base64ToBytes(ivB64 as string);
    const cipher = base64ToBytes(cipherB64 as string);
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv } as AesGcmParams, key, cipher.buffer as ArrayBuffer);
    return JSON.parse(new TextDecoder().decode(plaintext));
  }

  export interface RemoteEnvelope {
    salt: Uint8Array;
    iterations: number;
    data: string;
  }

  const REMOTE_FORMAT = 'bunkerpass.vault.v2';
  const MAX_KDF_ITERATIONS = 5000000;

  // The Drive file is untrusted: refuse KDF downgrades and costs large enough to hang the app.
  export function parseRemoteEnvelope(content: string): RemoteEnvelope {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error('Unsupported remote vault format');
    }
    if (!parsed || typeof parsed !== 'object') throw new Error('Unsupported remote vault format');
    const raw = parsed as Record<string, unknown>;
    const salt = raw.salt;
    const cost = raw.iterations;
    const data = raw.data;
    if (raw.format !== REMOTE_FORMAT || typeof salt !== 'string' || typeof data !== 'string' || !data
      || typeof cost !== 'number' || !Number.isInteger(cost) || cost < VAULT_KDF_ITERATIONS || cost > MAX_KDF_ITERATIONS) {
      throw new Error('Unsupported remote vault format');
    }
    let saltBytes: Uint8Array;
    try {
      saltBytes = base64ToBytes(salt);
    } catch {
      throw new Error('Unsupported remote vault format');
    }
    if (saltBytes.length < 16) throw new Error('Unsupported remote vault format');
    return { salt: saltBytes, iterations: cost, data };
  }
}
