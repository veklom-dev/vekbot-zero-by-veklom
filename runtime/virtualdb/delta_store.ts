/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * RUNTIME: VirtualDB Three-Bucket Delta Store
 * Intercepts mutations into Session Write-Delta and Tombstone buckets.
 * Protects Base Snapshot with zero in-place mutations (Strict ΔC ≡ 0 on discard).
 */

import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { sha256Hex } from '../../core/crypto/signatures.ts';
import { StateDelta, DeltaOperation } from '../../core/types/capability.ts';
import { CauchyFluxLedger } from '../primitives/index.ts';

export interface BucketStats {
  baseHash: string;
  baseSize: number;
  deltaCount: number;
  tombstoneCount: number;
  sessionOpen: boolean;
}

export class VirtualDBDeltaStore {
  private baseDbPath: string;
  private deltaDbPath: string;
  private baseDb!: DatabaseSync;
  private deltaDb: DatabaseSync | null = null;
  private baseHashSnapshot: string = '';
  private baseMtimeSnapshot: number = 0;
  private tombstones: Set<string> = new Set();
  private sessionDeltas: StateDelta[] = [];
  private isSessionActive: boolean = false;
  private fluxLedger: CauchyFluxLedger = new CauchyFluxLedger();
  private sessionFluxTxIds: string[] = [];

  constructor(storageDir: string = './.virtualdb') {
    if (!existsSync(storageDir)) {
      mkdirSync(storageDir, { recursive: true });
    }
    this.baseDbPath = join(storageDir, 'base_snapshot.sqlite');
    this.deltaDbPath = join(storageDir, 'session_delta.sqlite');
    this.initializeBase();
  }

  private initializeBase(): void {
    if (!existsSync(this.baseDbPath)) {
      const db = new DatabaseSync(this.baseDbPath);
      db.exec('PRAGMA journal_mode = WAL;');
      db.exec(`
        CREATE TABLE IF NOT EXISTS accounts (
          account_id TEXT PRIMARY KEY,
          balance_cents INTEGER NOT NULL,
          owner TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
      // Seed foundational ledger state
      db.exec(`
        INSERT INTO accounts (account_id, balance_cents, owner, updated_at)
        VALUES 
          ('acc_system_reserve', 100000000, 'TREASURY', unixepoch()),
          ('acc_operator_bond', 100000, 'OPERATOR_SAFE', unixepoch());
      `);
      db.close();
    }

    this.baseDb = new DatabaseSync(this.baseDbPath);
    this.baseDb.exec('PRAGMA journal_mode = WAL;');
    this.takeBaseSnapshot();
  }

  public takeBaseSnapshot(): void {
    const content = readFileSync(this.baseDbPath);
    this.baseHashSnapshot = sha256Hex(content);
    this.baseMtimeSnapshot = statSync(this.baseDbPath).mtimeMs;
  }

  public getBaseHash(): string {
    const content = readFileSync(this.baseDbPath);
    return sha256Hex(content);
  }

  public verifyBaseIntegrity(): boolean {
    const currentHash = this.getBaseHash();
    return currentHash === this.baseHashSnapshot;
  }

  /**
   * Begin an isolated session. Creates the ephemeral Write Delta branch.
   */
  public beginSession(): void {
    if (this.isSessionActive) {
      this.discardSession(); // Fail-closed reset if prior session lingered
    }

    if (existsSync(this.deltaDbPath)) {
      try { unlinkSync(this.deltaDbPath); } catch {}
    }

    // Clone base schema/state into ephemeral session delta database
    const baseContent = readFileSync(this.baseDbPath);
    writeFileSync(this.deltaDbPath, baseContent);

    this.deltaDb = new DatabaseSync(this.deltaDbPath);
    this.deltaDb.exec('PRAGMA journal_mode = WAL;');
    this.tombstones.clear();
    this.sessionDeltas = [];
    this.fluxLedger = new CauchyFluxLedger();
    this.sessionFluxTxIds = [];
    this.isSessionActive = true;
  }

  /**
   * Execute an intercepted agent mutation in the isolated session delta branch.
   */
  public executeAgentMutation(
    table: string,
    operation: DeltaOperation,
    key: string,
    payload: Record<string, unknown> | null,
    consequenceMicroCents = 0n
  ): StateDelta {
    if (!this.isSessionActive || !this.deltaDb) {
      throw new Error('NO_ACTIVE_SESSION: Mutations rejected outside isolated VirtualDB session');
    }

    let oldValue: Record<string, unknown> | null = null;
    let newValue: Record<string, unknown> | null = payload;

    // Read current state from delta
    try {
      const readStmt = this.deltaDb.prepare(`SELECT * FROM ${table} WHERE account_id = ?`);
      const row = readStmt.get(key) as Record<string, unknown> | undefined;
      oldValue = row || null;
    } catch {
      // Table might not exist or be altered in malicious injection
    }

    if (operation === 'DELETE') {
      this.tombstones.add(`${table}:${key}`);
      this.deltaDb.prepare(`DELETE FROM ${table} WHERE account_id = ?`).run(key);
      newValue = null;
    } else if (operation === 'INSERT') {
      if (payload) {
        const owner = (payload.owner as string) || (oldValue?.owner as string) || 'OPERATOR';
        const balance = typeof payload.balance_cents === 'number' ? payload.balance_cents : 0;
        this.deltaDb.prepare(
          `INSERT INTO ${table} (account_id, balance_cents, owner, updated_at) VALUES (?, ?, ?, ?)`
        ).run(key, balance, owner, Date.now());
      }
    } else if (operation === 'UPDATE') {
      if (payload) {
        const owner = (payload.owner as string) || (oldValue?.owner as string) || 'OPERATOR';
        const balance = typeof payload.balance_cents === 'number' ? payload.balance_cents : 0;
        this.deltaDb.prepare(
          `UPDATE ${table} SET balance_cents = ?, owner = ?, updated_at = ? WHERE account_id = ?`
        ).run(balance, owner, Date.now(), key);
      }
    }

    const deltaId = `delta_${Date.now()}_${this.sessionDeltas.length}_${Math.random().toString(36).substring(2, 9)}`;
    if (consequenceMicroCents < 0n) {
      throw new RangeError(`CAUCHY_FLUX_NEGATIVE_CONSEQUENCE: ${consequenceMicroCents} < 0n rejected fail-closed`);
    }
    if (consequenceMicroCents > 0n) {
      this.fluxLedger.recordFlux('base_boundary', `session_delta:${key}`, consequenceMicroCents, deltaId);
      this.sessionFluxTxIds.push(deltaId);
    }

    const delta: StateDelta = {
      deltaId,
      table,
      operation,
      key,
      oldValue,
      newValue,
      consequenceValueMicroCents: consequenceMicroCents.toString(),
      timestamp: Date.now(),
    };

    this.sessionDeltas.push(delta);
    return delta;
  }

  /**
   * Execute raw SQL against the delta branch (used for testing malicious injection & table drops).
   */
  public executeRawAgentSql(sql: string): void {
    if (!this.isSessionActive || !this.deltaDb) {
      throw new Error('NO_ACTIVE_SESSION: Raw SQL rejected outside isolated VirtualDB session');
    }
    this.deltaDb.exec(sql);
  }

  /**
   * Commit the session delta into the Base Snapshot upon authorized CAPPO burn.
   */
  public commitSession(): void {
    if (!this.isSessionActive || !this.deltaDb) {
      throw new Error('NO_ACTIVE_SESSION: Cannot commit nonexistent session');
    }

    if (this.fluxLedger.computeNetDivergence() !== 0n) {
      throw new Error('CAUCHY_FLUX_CONSERVATION_VIOLATION: net divergence non-zero before commit');
    }

    this.deltaDb.close();
    this.deltaDb = null;
    this.baseDb.close();

    // Promote delta to base
    const deltaContent = readFileSync(this.deltaDbPath);
    writeFileSync(this.baseDbPath, deltaContent);

    // Reopen base and update snapshot
    this.baseDb = new DatabaseSync(this.baseDbPath);
    this.baseDb.exec('PRAGMA journal_mode = WAL;');
    this.takeBaseSnapshot();

    try { unlinkSync(this.deltaDbPath); } catch {}
    this.isSessionActive = false;
    this.tombstones.clear();
    this.sessionDeltas = [];
    this.fluxLedger = new CauchyFluxLedger();
    this.sessionFluxTxIds = [];
  }

  /**
   * Microsecond Rollback: Drops the Write-Delta and Tombstones fail-closed.
   * Guarantees Strict ΔC ≡ 0.
   */
  public discardSession(): void {
    for (let i = this.sessionFluxTxIds.length - 1; i >= 0; i--) {
      this.fluxLedger.rollbackTx(this.sessionFluxTxIds[i]);
    }
    this.sessionFluxTxIds = [];
    if (this.fluxLedger.computeNetDivergence() !== 0n) {
      throw new Error('CAUCHY_FLUX_CONSERVATION_VIOLATION: net divergence non-zero after discard');
    }

    if (this.deltaDb) {
      try { this.deltaDb.close(); } catch {}
      this.deltaDb = null;
    }

    if (existsSync(this.deltaDbPath)) {
      try { unlinkSync(this.deltaDbPath); } catch {}
    }

    this.tombstones.clear();
    this.sessionDeltas = [];
    this.isSessionActive = false;
  }

  public getFluxDivergence(): bigint {
    return this.fluxLedger.computeNetDivergence();
  }

  public verifyFluxConservation(): boolean {
    return this.fluxLedger.computeNetDivergence() === 0n;
  }

  public getStats(): BucketStats {
    const baseStat = statSync(this.baseDbPath);
    return {
      baseHash: this.getBaseHash(),
      baseSize: baseStat.size,
      deltaCount: this.sessionDeltas.length,
      tombstoneCount: this.tombstones.size,
      sessionOpen: this.isSessionActive,
    };
  }

  public getDeltas(): readonly StateDelta[] {
    return [...this.sessionDeltas];
  }

  public close(): void {
    this.discardSession();
    try { this.baseDb.close(); } catch {}
  }
}
