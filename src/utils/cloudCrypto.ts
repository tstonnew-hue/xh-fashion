const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  return subtle;
}

export function normalizeDigits(raw: string): string {
  const bengaliDigits = '০১২৩৪৫৬৭৮৯';
  return raw
    .trim()
    .replace(/[০-৯]/g, (ch) => String(bengaliDigits.indexOf(ch)));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await getSubtle().digest('SHA-256', encoder.encode(text));
  return bytesToHex(new Uint8Array(digest));
}

export async function deriveAesKeyFromSecret(
  secret: string,
  salt: string,
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptAesGcm(
  plaintext: string,
  key: CryptoKey,
): Promise<{ iv: string; cipher: string }> {
  const ivBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(ivBytes);
  const encrypted = await getSubtle().encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    encoder.encode(plaintext),
  );
  return {
    iv: bytesToBase64(ivBytes),
    cipher: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptAesGcm(
  cipherB64: string,
  ivB64: string,
  key: CryptoKey,
): Promise<string> {
  const decrypted = await getSubtle().decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivB64) as BufferSource },
    key,
    base64ToBytes(cipherB64) as BufferSource,
  );
  return decoder.decode(decrypted);
}

export async function generateAdminRsaKeypair(): Promise<{
  publicKeyJwk: string;
  privateKeyJwk: string;
}> {
  const subtle = getSubtle();
  const keyPair = await subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt'],
  );
  const pub = await subtle.exportKey('jwk', keyPair.publicKey);
  const priv = await subtle.exportKey('jwk', keyPair.privateKey);
  return {
    publicKeyJwk: JSON.stringify(pub),
    privateKeyJwk: JSON.stringify(priv),
  };
}

export async function importRsaPrivateKey(
  privateKeyJwk: string,
): Promise<CryptoKey> {
  return getSubtle().importKey(
    'jwk',
    JSON.parse(privateKeyJwk) as JsonWebKey,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt'],
  );
}

export async function encryptHybridForAdmin(
  plaintext: string,
  rsaPublicKeyJwk: string,
): Promise<string> {
  const subtle = getSubtle();
  const publicKey = await subtle.importKey(
    'jwk',
    JSON.parse(rsaPublicKeyJwk) as JsonWebKey,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );

  const rawAes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(rawAes);
  const aesKey = await subtle.importKey(
    'raw',
    rawAes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );

  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(plaintext),
  );
  const wrappedKey = await subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    rawAes,
  );

  return `v1.${bytesToBase64(new Uint8Array(wrappedKey))}.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptHybridForAdmin(
  envelope: string,
  rsaPrivateKey: CryptoKey,
): Promise<string> {
  const parts = envelope.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Invalid order envelope');
  }
  const subtle = getSubtle();
  const rawAes = await subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivateKey,
    base64ToBytes(parts[1]) as BufferSource,
  );
  const aesKey = await subtle.importKey(
    'raw',
    rawAes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(parts[2]) as BufferSource },
    aesKey,
    base64ToBytes(parts[3]) as BufferSource,
  );
  return decoder.decode(decrypted);
}

export async function encryptCustomerOrderPii(
  plaintext: string,
  phone: string,
): Promise<string> {
  const key = await deriveAesKeyFromSecret(
    normalizeDigits(phone),
    'xh-customer-order-v1',
  );
  const { iv, cipher } = await encryptAesGcm(plaintext, key);
  return `c1.${iv}.${cipher}`;
}

export async function decryptCustomerOrderPii(
  packed: string,
  phone: string,
): Promise<string> {
  const parts = packed.split('.');
  if (parts.length !== 3 || parts[0] !== 'c1') {
    throw new Error('Invalid customer order payload');
  }
  const key = await deriveAesKeyFromSecret(
    normalizeDigits(phone),
    'xh-customer-order-v1',
  );
  return decryptAesGcm(parts[2], parts[1], key);
}

export async function computePhoneHash(phone: string): Promise<string> {
  return sha256Hex(`xh-order-phone-v1:${normalizeDigits(phone).replace(/[\s-]/g, '')}`);
}

export async function computeCustomerKey(phone: string): Promise<string> {
  return sha256Hex(`xh-cust-phone-v1:${normalizeDigits(phone).replace(/[\s-]/g, '')}`);
}

export async function computeEmailHash(email: string): Promise<string> {
  return sha256Hex(`xh-cust-email-v1:${email.trim().toLowerCase()}`);
}
