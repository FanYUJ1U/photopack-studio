import { describe, expect, it } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519';
import { verifyLicenseKey } from './license';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signTestKey(payload: Record<string, string>, privBytes: Uint8Array): string {
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
  const sigBytes = ed25519.sign(payloadBytes, privBytes);
  return `PPACK-${toBase64Url(payloadBytes)}.${toBase64Url(sigBytes)}`;
}

describe('PhotoPack offline Ed25519 license verification', () => {
  const privBytes = ed25519.utils.randomPrivateKey();
  const pubHex = toHex(ed25519.getPublicKey(privBytes));

  it('accepts a valid PPACK license key', () => {
    const key = signTestKey(
      { id: 'PP-TEST0001', plan: 'PRO', buyer: 'Alice', iat: '2026-12-05' },
      privBytes
    );
    const res = verifyLicenseKey(`  ${key}  `, pubHex);
    expect(res.valid).toBe(true);
    expect(res.payload?.id).toBe('PP-TEST0001');
  });

  it('rejects tampered signature, tampered payload, or wrong prefix', () => {
    const key = signTestKey(
      { id: 'PP-TEST0002', plan: 'PRO', buyer: 'Bob', iat: '2026-12-05' },
      privBytes
    );
    const [p, s] = key.slice(6).split('.');
    const badSig = (s.startsWith('A') ? 'B' : 'A') + s.slice(1);
    const badPayload = toBase64Url(
      new TextEncoder().encode(
        JSON.stringify({ id: 'PP-TEST0002', plan: 'PRO', buyer: 'Evil', iat: '2026-12-05' })
      )
    );
    expect(verifyLicenseKey(`PPACK-${p}.${badSig}`, pubHex).valid).toBe(false);
    expect(verifyLicenseKey(`PPACK-${badPayload}.${s}`, pubHex).valid).toBe(false);
    expect(verifyLicenseKey(`SCARD-${p}.${s}`, pubHex).valid).toBe(false);
    expect(verifyLicenseKey('PPACK-invalid', pubHex).valid).toBe(false);
  });
});
