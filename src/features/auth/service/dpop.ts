const DPOP_KEYPAIR_STORAGE_KEY = 'simplimei:auth:dpop-keypair:v1';

interface StoredDpopKeyPair {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

interface LoadedDpopKeyPair {
  privateKey: CryptoKey;
  publicJwk: {
    kty: 'EC';
    crv: 'P-256';
    x: string;
    y: string;
  };
}

let cachedKeyPair: LoadedDpopKeyPair | null = null;
let inFlightKeyPairPromise: Promise<LoadedDpopKeyPair | null> | null = null;
let keyPairVersion = 0;

function hasWebStorage(): boolean {
  return (
    typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
  );
}

function getSubtleCrypto(): SubtleCrypto | null {
  return globalThis.crypto?.subtle ?? null;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function encodeJsonBase64Url(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return bytesToBase64Url(bytes);
}

function createJti(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

/**
 * Normaliza a URI alvo (`htu`) conforme RFC 9449 e `DpopProofVerifier.normalize`
 * do back-end (sem query string, sem fragmento, sem porta padrão).
 */
function normalizeHtu(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  const scheme = parsed.protocol.replace(/:$/, '').toLowerCase();
  const host = parsed.hostname.toLowerCase();
  const port = parsed.port;
  const includePort =
    Boolean(port) &&
    !((scheme === 'http' && port === '80') || (scheme === 'https' && port === '443'));
  const path = parsed.pathname || '/';
  return `${scheme}://${host}${includePort ? `:${port}` : ''}${path}`;
}

function extractPublicEcJwk(
  jwk: JsonWebKey
): LoadedDpopKeyPair['publicJwk'] | null {
  if (
    jwk.kty !== 'EC' ||
    jwk.crv !== 'P-256' ||
    typeof jwk.x !== 'string' ||
    typeof jwk.y !== 'string'
  ) {
    return null;
  }
  return {
    kty: 'EC',
    crv: 'P-256',
    x: jwk.x,
    y: jwk.y,
  };
}

async function loadStoredKeyPair(
  subtle: SubtleCrypto
): Promise<LoadedDpopKeyPair | null> {
  if (!hasWebStorage()) return null;

  try {
    const raw = window.localStorage.getItem(DPOP_KEYPAIR_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredDpopKeyPair>;
    if (!parsed.publicJwk || !parsed.privateJwk) return null;

    const publicJwk = extractPublicEcJwk(parsed.publicJwk);
    if (!publicJwk) return null;

    const privateKey = await subtle.importKey(
      'jwk',
      parsed.privateJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign']
    );

    return { privateKey, publicJwk };
  } catch {
    return null;
  }
}

async function getOrCreateKeyPair(
  subtle: SubtleCrypto
): Promise<LoadedDpopKeyPair | null> {
  if (cachedKeyPair) {
    return cachedKeyPair;
  }

  if (inFlightKeyPairPromise) {
    return inFlightKeyPairPromise;
  }

  const version = keyPairVersion;
  const task = (async (): Promise<LoadedDpopKeyPair | null> => {
    const stored = await loadStoredKeyPair(subtle);
    if (stored) {
      if (version === keyPairVersion) {
        cachedKeyPair = stored;
      }
      return stored;
    }

    const generated = await subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    );

    const exportedPublic = await subtle.exportKey('jwk', generated.publicKey);
    const exportedPrivate = await subtle.exportKey('jwk', generated.privateKey);
    const publicJwk = extractPublicEcJwk(exportedPublic);

    if (!publicJwk) {
      return null;
    }

    const loaded: LoadedDpopKeyPair = {
      privateKey: generated.privateKey,
      publicJwk,
    };

    if (version !== keyPairVersion) {
      return loaded;
    }

    if (hasWebStorage()) {
      try {
        const payload: StoredDpopKeyPair = {
          publicJwk,
          privateJwk: exportedPrivate,
        };
        window.localStorage.setItem(
          DPOP_KEYPAIR_STORAGE_KEY,
          JSON.stringify(payload)
        );
      } catch {
        // Mantém par de chaves apenas em memória se o storage falhar.
      }
    }

    cachedKeyPair = loaded;
    return loaded;
  })().finally(() => {
    if (inFlightKeyPairPromise === task) {
      inFlightKeyPairPromise = null;
    }
  });

  inFlightKeyPairPromise = task;
  return task;
}

/**
 * Gera uma prova DPoP (`dpop+jwt`, ES256) compatível com `DpopProofVerifier`
 * do back-end. Retorna `null` caso Web Crypto não esteja disponível no ambiente.
 */
export async function createDpopProof(
  method: string,
  url: string,
  accessToken?: string
): Promise<string | null> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    return null;
  }

  const keyPair = await getOrCreateKeyPair(subtle);
  if (!keyPair) {
    return null;
  }

  const header = {
    typ: 'dpop+jwt',
    alg: 'ES256',
    jwk: keyPair.publicJwk,
  };

  const claims: Record<string, unknown> = {
    htm: method.toUpperCase(),
    htu: normalizeHtu(url),
    iat: Math.floor(Date.now() / 1000),
    jti: createJti(),
  };

  if (accessToken) {
    const tokenBytes = new TextEncoder().encode(accessToken);
    const hashBuffer = await subtle.digest('SHA-256', tokenBytes);
    claims.ath = bytesToBase64Url(new Uint8Array(hashBuffer));
  }

  const signingInput = `${encodeJsonBase64Url(header)}.${encodeJsonBase64Url(claims)}`;
  const signatureBuffer = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keyPair.privateKey,
    new TextEncoder().encode(signingInput)
  );

  const signature = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signature}`;
}

/**
 * Remove o par de chaves DPoP persistido (usado no logout para desvincular o dispositivo).
 */
export function clearDpopKeyPair(): void {
  keyPairVersion += 1;
  cachedKeyPair = null;
  inFlightKeyPairPromise = null;
  if (hasWebStorage()) {
    try {
      window.localStorage.removeItem(DPOP_KEYPAIR_STORAGE_KEY);
    } catch {
      // Ignora erro de storage.
    }
  }
}
