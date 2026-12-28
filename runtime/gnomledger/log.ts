/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * RUNTIME: GnomLedger Append-Only Audit Vault
 * Durable, tamper-evident cryptographic hash-chain journal on disk.
 * Records dual-state transitions: prior state, mutated state, and Merkle proof digest.
 */

import { appendFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sha256Hex, computeMerkleRoot } from '../../core/crypto/signatures.ts';
import { canonicalize } from '../../core/crypto/jcs.ts';
import { ExecutionReceipt } from '../../core/types/capability.ts';
import { HopfMultiIndex } from '../primitives/index.ts';

export interface GnomLedgerEntry {
  sequence: number;
  timestamp: number;
  prevHash: string;
  receipt: ExecutionReceipt;
  entryHash: string;
}

export class GnomLedger {
  private logFilePath: string;
  private entries: GnomLedgerEntry[] = [];
  private lastHash: string;
  private readonly hopfIndex = new HopfMultiIndex();
  private hopfRootNodeId: number | null = null;

  constructor(storageDir: string = './.gnomledger') {
    if (!existsSync(storageDir)) {
      mkdirSync(storageDir, { recursive: true });
    }
    this.logFilePath = join(storageDir, 'journal.ndjson');
    this.lastHash = '0000000000000000000000000000000000000000000000000000000000000000';
    this.replay();
  }

  private indexEntryInHopf(entry: GnomLedgerEntry): void {
    const receiptNodeId = this.hopfIndex.intern(
      `RECEIPT:${entry.receipt.status}`,
      [],
      entry.receipt.proofHash || ''
    );
    const children = this.hopfRootNodeId !== null ? [this.hopfRootNodeId, receiptNodeId] : [receiptNodeId];
    this.hopfRootNodeId = this.hopfIndex.intern('LEDGER_ENTRY', children, entry.entryHash);
  }

  private replay(): void {
    if (!existsSync(this.logFilePath)) {
      return;
    }
    const lines = readFileSync(this.logFilePath, 'utf-8').trim().split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      const entry: GnomLedgerEntry = JSON.parse(line);
      this.entries.push(entry);
      this.lastHash = entry.entryHash;
      this.indexEntryInHopf(entry);
    }
  }

  /**
   * Commit an execution receipt to the append-only ledger hash chain.
   */
  public recordReceipt(receipt: ExecutionReceipt): GnomLedgerEntry {
    const sequence = this.entries.length + 1;
    const payloadToHash = {
      sequence,
      timestamp: receipt.timestamp,
      prevHash: this.lastHash,
      receipt,
    };
    const canonicalStr = canonicalize(payloadToHash);
    const entryHash = sha256Hex(canonicalStr);

    const entry: GnomLedgerEntry = {
      sequence,
      timestamp: receipt.timestamp,
      prevHash: this.lastHash,
      receipt,
      entryHash,
    };

    this.entries.push(entry);
    this.lastHash = entryHash;
    this.indexEntryInHopf(entry);

    appendFileSync(this.logFilePath, JSON.stringify(entry) + '\n', 'utf-8');
    return entry;
  }

  /**
   * Cryptographically audit the entire hash-chain on disk.
   */
  public verifyChainIntegrity(): { isValid: boolean; checkedCount: number; brokenSequence?: number } {
    let expectedPrev = '0000000000000000000000000000000000000000000000000000000000000000';
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      if (entry.prevHash !== expectedPrev) {
        return { isValid: false, checkedCount: i, brokenSequence: entry.sequence };
      }

      const payloadToHash = {
        sequence: entry.sequence,
        timestamp: entry.timestamp,
        prevHash: entry.prevHash,
        receipt: entry.receipt,
      };
      const canonicalStr = canonicalize(payloadToHash);
      const computedHash = sha256Hex(canonicalStr);

      if (computedHash !== entry.entryHash) {
        return { isValid: false, checkedCount: i, brokenSequence: entry.sequence };
      }
      expectedPrev = entry.entryHash;
    }

    return { isValid: true, checkedCount: this.entries.length };
  }

  public getMerkleRoot(): string {
    const hashes = this.entries.map((e) => e.entryHash);
    return computeMerkleRoot(hashes);
  }

  public getEntries(): readonly GnomLedgerEntry[] {
    return [...this.entries];
  }

  public getHopfCompressionStats(): {
    rootId: number | null;
    merkleRoot: string;
    uniqueNodes: number;
    expandedTreeNodes: number;
    compressionRatio: number;
  } {
    if (this.hopfRootNodeId === null) {
      return {
        rootId: null,
        merkleRoot: this.getMerkleRoot(),
        uniqueNodes: 0,
        expandedTreeNodes: 0,
        compressionRatio: 1,
      };
    }
    return this.hopfIndex.compressDag(this.hopfRootNodeId);
  }
}
