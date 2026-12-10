import * as Crypto from 'expo-crypto';
import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';
import {
  getSecureStorageItem,
  removeSecureStorageItem,
  setSecureStorageItem,
} from '@shared/storage';

const DPOP_KEYPAIR_STORAGE_KEY = 'simplimei:auth:dpop-keypair:v1';

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

interface PublicEcJwk {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
}

interface PrivateEcJwk extends PublicEcJwk {
  d: string;
}

interface StoredDpopKeyPair {
  publicJwk: PublicEcJwk;
  privateJwk: PrivateEcJwk;
}

interface LoadedDpopKeyPair {
  secretKey: Uint8Array;
  publicJwk: PublicEcJwk;
}

let cachedKeyPair: LoadedDpopKeyPair | null = null;
let inFlightKeyPairPromise: Promise<LoadedDpopKeyPair | null> | null = null;
let keyPairVersion = 0;

function encodeUtf8(value: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value);
  }

  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    let codePoint = value.charCodeAt(i);
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < value.length) {
      const next = value.charCodeAt(++i);
      codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f)
      );
    } else {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let output = '';
  let i = 0;

  while (i + 2 < bytes.length) {
    const triple = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    output +=
      BASE64URL_ALPHABET[(triple >> 18) & 0x3f] +
      BASE64URL_ALPHABET[(triple >> 12) & 0x3f] +
      BASE64URL_ALPHABET[(triple >> 6) & 0x3f] +
      BASE64URL_ALPHABET[triple & 0x3f];
    i += 3;
  }

  const remaining = bytes.length - i;
  if (remaining === 1) {
    const b0 = bytes[i];
    output +=
      BASE64URL_ALPHABET[(b0 >> 2) & 0x3f] +
      BASE64URL_ALPHABET[(b0 << 4) & 0x3f];
  } else if (remaining === 2) {
    const pair = (bytes[i] << 8) | bytes[i + 1];
    output +=
      BASE64URL_ALPHABET[(pair >> 10) & 0x3f] +
      BASE64URL_ALPHABET[(pair >> 4) & 0x3f] +
      BASE64URL_ALPHABET[(pair << 2) & 0x3f];
  }

  return output;
}

function base64UrlToBytes(input: string): Uint8Array | null {
  const normalized = input.replace(/=+$/, '');
  const len = normalized.length;
  if (len % 4 === 1) {
    return null;
  }

  const outputLength = Math.floor((len * 3) / 4);
  const output = new Uint8Array(outputLength);
  let outIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c0 = BASE64URL_ALPHABET.indexOf(normalized[i]);
    const c1 = BASE64URL_ALPHABET.indexOf(normalized[i + 1]);
    const c2 = i + 2 < len ? BASE64URL_ALPHABET.indexOf(normalized[i + 2]) : 0;
    const c3 = i + 3 < len ? BASE64URL_ALPHABET.indexOf(normalized[i + 3]) : 0;

    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      return null;
    }

    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (outIdx < outputLength) output[outIdx++] = (triple >> 16) & 0xff;
    if (outIdx < outputLength) output[outIdx++] = (triple >> 8) & 0xff;
    if (outIdx < outputLength) output[outIdx++] = triple & 0xff;
  }

  return output;
}

function encodeJsonBase64Url(value: unknown): string {
  return bytesToBase64Url(encodeUtf8(JSON.stringify(value)));
}

function createJti(): string {
  try {
    return Crypto.randomUUID();
  } catch {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
  }
}

function generateP256SecretKey(): Uint8Array {
  for (let attempt = 0; attempt < 16; attempt++) {
    try {
      const candidate = Crypto.getRandomBytes(32);
      if (p256.utils.isValidSecretKey(candidate)) {
        return candidate;
      }
    } catch {
      break;
    }
  }
  return p256.utils.randomSecretKey();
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

function extractPublicEcJwk(jwk: Partial<PublicEcJwk>): PublicEcJwk | null {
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

function derivePublicEcJwk(secretKey: Uint8Array): PublicEcJwk {
  const uncompressed = p256.getPublicKey(secretKey, false);
  const x = uncompressed.slice(1, 33);
  const y = uncompressed.slice(33, 65);
  return {
    kty: 'EC',
    crv: 'P-256',
    x: bytesToBase64Url(x),
    y: bytesToBase64Url(y),
  };
}

async function loadStoredKeyPair(): Promise<LoadedDpopKeyPair | null> {
  try {
    const raw = await getSecureStorageItem(DPOP_KEYPAIR_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredDpopKeyPair>;
    const privateJwk = parsed.privateJwk;
    if (!privateJwk || typeof privateJwk.d !== 'string') {
      return null;
    }

    const secretKey = base64UrlToBytes(privateJwk.d);
    if (!secretKey || !p256.utils.isValidSecretKey(secretKey)) {
      return null;
    }

    const publicJwk =
      (parsed.publicJwk ? extractPublicEcJwk(parsed.publicJwk) : null) ??
      extractPublicEcJwk(privateJwk) ??
      derivePublicEcJwk(secretKey);

    return { secretKey, publicJwk };
  } catch {
    return null;
  }
}

async function getOrCreateKeyPair(): Promise<LoadedDpopKeyPair | null> {
  if (cachedKeyPair) {
    return cachedKeyPair;
  }

  if (inFlightKeyPairPromise) {
    return inFlightKeyPairPromise;
  }

  const version = keyPairVersion;
  const task = (async (): Promise<LoadedDpopKeyPair | null> => {
    const stored = await loadStoredKeyPair();
    if (stored) {
      if (version === keyPairVersion) {
        cachedKeyPair = stored;
      }
      return stored;
    }

    const secretKey = generateP256SecretKey();
    const publicJwk = derivePublicEcJwk(secretKey);
    const loaded: LoadedDpopKeyPair = { secretKey, publicJwk };

    if (version !== keyPairVersion) {
      return loaded;
    }

    const payload: StoredDpopKeyPair = {
      publicJwk,
      privateJwk: {
        ...publicJwk,
        d: bytesToBase64Url(secretKey),
      },
    };

    await setSecureStorageItem(
      DPOP_KEYPAIR_STORAGE_KEY,
      JSON.stringify(payload)
    );

    if (version === keyPairVersion) {
      cachedKeyPair = loaded;
    }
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
 * do back-end em Web, Android e iOS.
 */
export async function createDpopProof(
  method: string,
  url: string,
  accessToken?: string
): Promise<string | null> {
  const keyPair = await getOrCreateKeyPair();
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
    const tokenHash = sha256(encodeUtf8(accessToken));
    claims.ath = bytesToBase64Url(tokenHash);
  }

  const signingInput = `${encodeJsonBase64Url(header)}.${encodeJsonBase64Url(claims)}`;
  const signatureBytes = p256.sign(encodeUtf8(signingInput), keyPair.secretKey, {
    prehash: true,
    lowS: false,
  });

  const signature = bytesToBase64Url(signatureBytes);
  return `${signingInput}.${signature}`;
}

/**
 * Remove o par de chaves DPoP persistido (usado no logout para desvincular o dispositivo).
 */
export function clearDpopKeyPair(): void {
  keyPairVersion += 1;
  cachedKeyPair = null;
  inFlightKeyPairPromise = null;
  void removeSecureStorageItem(DPOP_KEYPAIR_STORAGE_KEY);
}
