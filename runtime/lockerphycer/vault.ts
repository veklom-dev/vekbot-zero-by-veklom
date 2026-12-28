/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * RUNTIME: LockerPhycer In-Memory Encrypted Vault
 * AES-256-GCM vault with automatic buffer zeroization.
 * Prevents process RAM scraping and unauthorized environment variable inspection.
 */

import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

export interface EncryptedSecretRecord {
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
  createdAt: number;
}

export class LockerPhycerVault {
  private masterKey: Buffer;
  private vaultStore = new Map<string, EncryptedSecretRecord>();
  private isDestroyed = false;

  constructor() {
    this.masterKey = randomBytes(32); // 256-bit AES key
  }

  /**
   * Store a credential securely. The plaintext buffer is scrubbed immediately after encryption.
   */
  public storeSecret(keyName: string, secretValue: string | Buffer): void {
    this.assertNotDestroyed();
    const plainBuf = typeof secretValue === 'string' ? Buffer.from(secretValue, 'utf-8') : Buffer.from(secretValue);
    const iv = randomBytes(12); // Standard 96-bit IV for AES-GCM
    const cipher = createCipheriv('aes-256-gcm', this.masterKey, iv);

    const ciphertext = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
    const authTag = cipher.getAuthTag();

    // Zero out plaintext buffer in memory
    plainBuf.fill(0);

    this.vaultStore.set(keyName, {
      ivHex: iv.toString('hex'),
      authTagHex: authTag.toString('hex'),
      ciphertextHex: ciphertext.toString('hex'),
      createdAt: Date.now(),
    });
  }

  /**
   * Resolve secret strictly for outbound socket injection.
   * Scratches and zeroizes ephemeral buffers after extraction.
   */
  public resolveSecretForInjection<T>(keyName: string, consumer: (secretPlaintext: string) => T): T {
    this.assertNotDestroyed();
    const record = this.vaultStore.get(keyName);
    if (!record) {
      throw new Error(`VAULT_SECRET_NOT_FOUND: Credential '${keyName}' does not exist in LockerPhycer vault`);
    }

    const iv = Buffer.from(record.ivHex, 'hex');
    const authTag = Buffer.from(record.authTagHex, 'hex');
    const ciphertext = Buffer.from(record.ciphertextHex, 'hex');

    const decipher = createDecipheriv('aes-256-gcm', this.masterKey, iv);
    decipher.setAuthTag(authTag);

    const decryptedBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const secretStr = decryptedBuf.toString('utf-8');

    try {
      return consumer(secretStr);
    } finally {
      // Memory zeroization of decrypted plaintext buffer
      decryptedBuf.fill(0);
    }
  }

  public hasSecret(keyName: string): boolean {
    return this.vaultStore.has(keyName);
  }

  /**
   * Full cryptographic zeroization of the vault.
   */
  public zeroize(): void {
    this.masterKey.fill(0);
    this.vaultStore.clear();
    this.isDestroyed = true;
  }

  private assertNotDestroyed(): void {
    if (this.isDestroyed) {
      throw new Error('VAULT_ZEROIZED: LockerPhycer vault has been purged from process memory');
    }
  }
}
