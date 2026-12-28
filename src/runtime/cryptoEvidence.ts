/**
 * Browser-Native Cryptographic Signing & FRE 902(13)/(14) Courtroom Evidence Engine
 *
 * Uses native WebCrypto SubtleCrypto (ECDSA P-256 + SHA-256) and deterministic
 * RFC 8785 Canonical JSON (JCS) serialization — zero external cloud egress.
 */

export interface SignedRecord {
  recordId: string;
  timestamp: string;
  epoch: number;
  category: 'ESTOP' | 'SPEND_CLAMP' | 'RIPPLE_FORENSIC' | 'SHIFT_HANDOVER' | 'CERTIFICATION_DRILL';
  canonicalJson: string;
  sha256Hex: string;
  signatureBase64: string;
  algorithm: 'ECDSA-P256-SHA256';
  keyFingerprint: string;
  payload: Record<string, unknown>;
}

export interface FRE902EvidenceBundle {
  standard: 'FRE 902(13)/(14) Self-Authenticating Electronic Record';
  canonicalization: 'RFC 8785 (JCS)';
  generatedAt: string;
  epoch: number;
  signerPublicKeyJwk: JsonWebKey;
  keyFingerprint: string;
  bundleSha256Hex: string;
  bundleSignatureBase64: string;
  records: SignedRecord[];
}

/**
 * Deterministic RFC 8785 Canonical JSON (JCS) serialization.
 */
export function canonicalizeRFC8785(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? JSON.stringify(value) : 'null';
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeRFC8785(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeRFC8785(record[k])}`);
    return `{${entries.join(',')}}`;
  }
  return 'null';
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(digest);
}

class BrowserEvidenceSigner {
  private keyPairPromise: Promise<CryptoKeyPair> | null = null;
  private publicJwkCache: JsonWebKey | null = null;
  private keyFingerprintCache: string = 'init';
  private signedRecords: SignedRecord[] = [];

  private async ensureKeys(): Promise<{
    keyPair: CryptoKeyPair;
    publicJwk: JsonWebKey;
    fingerprint: string;
  }> {
    if (!this.keyPairPromise) {
      this.keyPairPromise = crypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify']
      );
    }
    const keyPair = await this.keyPairPromise;
    if (!this.publicJwkCache) {
      this.publicJwkCache = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
      const jwkCanon = canonicalizeRFC8785(this.publicJwkCache);
      const fp = await sha256Hex(jwkCanon);
      this.keyFingerprintCache = fp.slice(0, 16);
    }
    return {
      keyPair,
      publicJwk: this.publicJwkCache,
      fingerprint: this.keyFingerprintCache,
    };
  }

  public async signPayload(
    category: SignedRecord['category'],
    epoch: number,
    payload: Record<string, unknown>
  ): Promise<SignedRecord> {
    const { keyPair, fingerprint } = await this.ensureKeys();
    const timestamp = new Date().toISOString();
    const recordId = `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const canonicalInput = {
      recordId,
      timestamp,
      epoch,
      category,
      payload,
    };
    const canonicalJson = canonicalizeRFC8785(canonicalInput);
    const hash = await sha256Hex(canonicalJson);

    const sigBuf = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.privateKey,
      new TextEncoder().encode(canonicalJson)
    );

    const record: SignedRecord = {
      recordId,
      timestamp,
      epoch,
      category,
      canonicalJson,
      sha256Hex: hash,
      signatureBase64: bytesToBase64(sigBuf),
      algorithm: 'ECDSA-P256-SHA256',
      keyFingerprint: fingerprint,
      payload,
    };

    this.signedRecords = [record, ...this.signedRecords.slice(0, 99)];
    return record;
  }

  public getRecords(): readonly SignedRecord[] {
    return this.signedRecords;
  }

  public getKeyFingerprint(): string {
    return this.keyFingerprintCache;
  }

  public async verifyRecord(record: SignedRecord): Promise<boolean> {
    try {
      const { keyPair } = await this.ensureKeys();
      const computedHash = await sha256Hex(record.canonicalJson);
      if (computedHash !== record.sha256Hex) return false;
      const sigBytes = base64ToBytes(record.signatureBase64);
      return await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        keyPair.publicKey,
        sigBytes as BufferSource,
        new TextEncoder().encode(record.canonicalJson)
      );
    } catch {
      return false;
    }
  }

  public async buildFRE902Bundle(epoch: number): Promise<FRE902EvidenceBundle> {
    const { keyPair, publicJwk, fingerprint } = await this.ensureKeys();
    const generatedAt = new Date().toISOString();
    const records = [...this.signedRecords];

    const bodyForHash = canonicalizeRFC8785({
      standard: 'FRE 902(13)/(14) Self-Authenticating Electronic Record',
      canonicalization: 'RFC 8785 (JCS)',
      generatedAt,
      epoch,
      keyFingerprint: fingerprint,
      records: records.map((r) => ({
        recordId: r.recordId,
        sha256Hex: r.sha256Hex,
        signatureBase64: r.signatureBase64,
      })),
    });

    const bundleSha256Hex = await sha256Hex(bodyForHash);
    const sigBuf = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.privateKey,
      new TextEncoder().encode(bodyForHash)
    );

    return {
      standard: 'FRE 902(13)/(14) Self-Authenticating Electronic Record',
      canonicalization: 'RFC 8785 (JCS)',
      generatedAt,
      epoch,
      signerPublicKeyJwk: publicJwk,
      keyFingerprint: fingerprint,
      bundleSha256Hex,
      bundleSignatureBase64: bytesToBase64(sigBuf),
      records,
    };
  }

  public formatSignedMarkdown(bundle: FRE902EvidenceBundle): string {
    const lines: string[] = [
      '# Veklom Cryptographically Signed Audit Log (FRE 902(13)/(14))',
      '',
      `- **Generated At**: \`${bundle.generatedAt}\``,
      `- **Epoch**: \`#${bundle.epoch}\``,
      `- **Canonicalization**: \`${bundle.canonicalization}\``,
      `- **Signer Key Fingerprint (ECDSA P-256)**: \`${bundle.keyFingerprint}\``,
      `- **Bundle SHA-256 Digest**: \`${bundle.bundleSha256Hex}\``,
      `- **Bundle Signature (Base64)**: \`${bundle.bundleSignatureBase64.slice(0, 64)}...\``,
      `- **Signed Records Included**: \`${bundle.records.length}\``,
      '',
      '## Signed Consequence & Governance Records',
      '',
      '| Timestamp | Epoch | Category | SHA-256 Prefix | Summary |',
      '| --- | --- | --- | --- | --- |',
    ];

    for (const r of bundle.records) {
      const summary = String(
        r.payload.action ?? r.payload.label ?? r.payload.scenario ?? r.recordId
      ).replace(/\|/g, '/');
      lines.push(
        `| \`${r.timestamp}\` | \`E${r.epoch}\` | \`${r.category}\` | \`${r.sha256Hex.slice(0, 14)}\` | ${summary} |`
      );
    }

    lines.push(
      '',
      '## Independent Verification',
      '',
      'Verify each `canonicalJson` string against `sha256Hex` (SHA-256) and `signatureBase64` using the exported `signerPublicKeyJwk` (`ECDSA` / `P-256` / `SHA-256`).'
    );

    return lines.join('\n');
  }
}

export const evidenceSigner = new BrowserEvidenceSigner();
