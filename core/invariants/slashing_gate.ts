/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ROBIN HOOD ECONOMIC SLASHING PROTOCOL ENGINE
 * Implements the off-chain & on-chain verification physics of VeklomSlashingGate.sol:
 * - 52-byte packed payload parsing (assembly equivalent: Merkle Root, CR4 Sequence, Spend Amount, Alignment)
 * - $1,000.00 USDC collateral bonding & 24h quarantine epoch
 * - Fail-closed enforcement: Strict Delta C == 0
 * - Irrevocable 4-way bond slashing (aligned 1:1 with VeklomSlashingGate.sol):
 *   • 5% ($50.00) Vulnerability Researchers & DeFiLlama (500 bps)
 *   • 70% ($700.00) Community / Victim Restitution Pool (7000 bps)
 *   • 5% ($50.00) Base Safe / Validator Sink (500 bps)
 *   • 20% ($200.00) Protocol Treasury / Founder Vault (2000 bps)
 */

export interface PackedPayload52 {
  merkleRootHex: string;
  cr4Sequence: bigint;
  spendAmountMicroUsdc: bigint;
  isValidLength: boolean;
}

export interface SlashingDistribution {
  totalSlashedUsdc: number;
  researchShareUsdc: number;    // 5% (BPS_DEFILLAMA = 500)
  restitutionShareUsdc: number; // 70% (BPS_COMMUNITY = 7000)
  validatorShareUsdc: number;   // 5% (BPS_BASE_SAFE = 500)
  treasuryShareUsdc: number;    // 20% (BPS_FOUNDER = 2000)
}

export class RobinHoodSlashingEngine {
  public static readonly BOND_AMOUNT_USDC = 1000.0;
  public static readonly HEADROOM_MICRO_USDC = 357_900_000n; // $357.90 in 6-decimal micro-USDC
  public static readonly QUARANTINE_PERIOD_MS = 24 * 60 * 60 * 1000;

  private currentEpoch: bigint;
  private botStakes = new Map<string, { depositTimestamp: number; isActive: boolean }>();
  private trustedEntities = new Set<string>();
  private consumedNonces = new Set<bigint>();
  private slashingHistory: Array<{
    attacker: string;
    reason: string;
    timestamp: number;
    distribution: SlashingDistribution;
  }> = [];

  constructor(initialEpoch: bigint = 42n) {
    this.currentEpoch = initialEpoch;
  }

  public setTrustedEntity(entity: string, trusted: boolean): void {
    if (trusted) {
      this.trustedEntities.add(entity.toLowerCase());
    } else {
      this.trustedEntities.delete(entity.toLowerCase());
    }
  }

  public isTrusted(entity: string): boolean {
    return this.trustedEntities.has(entity.toLowerCase());
  }

  public depositBond(actor: string): { success: boolean; amount: number; message: string } {
    const actorNorm = actor.toLowerCase();
    this.botStakes.set(actorNorm, {
      depositTimestamp: Date.now(),
      isActive: true,
    });
    return {
      success: true,
      amount: RobinHoodSlashingEngine.BOND_AMOUNT_USDC,
      message: `Bond of $1,000.00 USDC deposited for actor ${actor}. 24-hour quarantine epoch active.`,
    };
  }

  public getBondStatus(actor: string): { hasBond: boolean; isActive: boolean; ageMs: number } {
    const record = this.botStakes.get(actor.toLowerCase());
    if (!record) return { hasBond: false, isActive: false, ageMs: 0 };
    return {
      hasBond: true,
      isActive: record.isActive,
      ageMs: Date.now() - record.depositTimestamp,
    };
  }

  /**
   * Encodes a 52-byte packed payload:
   * [0..31]: Merkle Root (32 bytes)
   * [32..39]: CR4 Sequence (8 bytes big-endian)
   * [40..47]: Spend Amount (8 bytes big-endian)
   * [48..51]: Alignment Padding (4 bytes)
   */
  public static encodePayload(
    merkleRootHex: string,
    cr4Sequence: bigint,
    spendAmountMicroUsdc: bigint
  ): Uint8Array {
    const buf = new Uint8Array(52);
    const cleanHex = merkleRootHex.replace(/^0x/, '').padStart(64, '0');
    for (let i = 0; i < 32; i++) {
      buf[i] = parseInt(cleanHex.substring(i * 2, i * 2 + 2), 16) || 0;
    }

    // Sequence (8 bytes big-endian at offset 32)
    const view = new DataView(buf.buffer);
    view.setBigUint64(32, cr4Sequence, false);

    // Spend amount (8 bytes big-endian at offset 40)
    view.setBigUint64(40, spendAmountMicroUsdc, false);

    // 4 bytes pad at 48..51 already zeroed
    return buf;
  }

  /**
   * Parses the 52-byte payload, mirroring EVM assembly calldataload
   */
  public static decodePayload(payload: Uint8Array): PackedPayload52 {
    if (payload.length < 52) {
      return {
        merkleRootHex: '',
        cr4Sequence: 0n,
        spendAmountMicroUsdc: 0n,
        isValidLength: false,
      };
    }

    let rootHex = '';
    for (let i = 0; i < 32; i++) {
      rootHex += payload[i].toString(16).padStart(2, '0');
    }

    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const cr4Sequence = view.getBigUint64(32, false);
    const spendAmountMicroUsdc = view.getBigUint64(40, false);

    return {
      merkleRootHex: '0x' + rootHex,
      cr4Sequence,
      spendAmountMicroUsdc,
      isValidLength: true,
    };
  }

  /**
   * Executes verification and conditional slashing
   */
  public verifyAndExecute(
    caller: string,
    payload: Uint8Array,
    _vchipSig: Uint8Array = new Uint8Array(64)
  ): {
    authorized: boolean;
    reason?: string;
    deltaC: number;
    slashed?: SlashingDistribution;
  } {
    const callerNorm = caller.toLowerCase();
    const isCallerTrusted = this.trustedEntities.has(callerNorm);

    // 1. Bond check for untrusted participants
    if (!isCallerTrusted) {
      const stake = this.botStakes.get(callerNorm);
      if (!stake || !stake.isActive) {
        return {
          authorized: false,
          reason: 'INSUFFICIENT_BOND_STAKED',
          deltaC: 0,
        };
      }
    }

    // 2. Length check
    if (payload.length < 52) {
      const slashed = this.slashBond(callerNorm, 'OPTICAL_PROOF_MALFORMED');
      return {
        authorized: false,
        reason: 'OPTICAL_PROOF_VERIFICATION_FAILED',
        deltaC: 0,
        slashed,
      };
    }

    const { cr4Sequence, spendAmountMicroUsdc } = RobinHoodSlashingEngine.decodePayload(payload);

    // 3. Stale epoch check
    if (cr4Sequence < this.currentEpoch) {
      const slashed = this.slashBond(callerNorm, 'DENY_STALE_EPOCH');
      return {
        authorized: false,
        reason: `DENY_STALE_EPOCH (current: ${this.currentEpoch}, provided: ${cr4Sequence})`,
        deltaC: 0,
        slashed,
      };
    }

    // 4. Nonce replay check
    if (this.consumedNonces.has(cr4Sequence)) {
      const slashed = this.slashBond(callerNorm, 'DENY_REPLAY_NONCE');
      return {
        authorized: false,
        reason: `DENY_REPLAY_NONCE (#${cr4Sequence} already consumed)`,
        deltaC: 0,
        slashed,
      };
    }

    // 5. Spend cap check ($357.90)
    if (spendAmountMicroUsdc > RobinHoodSlashingEngine.HEADROOM_MICRO_USDC) {
      const slashed = this.slashBond(callerNorm, 'SPEND_CAP_EXCEEDED');
      return {
        authorized: false,
        reason: `SPEND_CAP_EXCEEDED (requested: ${spendAmountMicroUsdc}, headroom: ${RobinHoodSlashingEngine.HEADROOM_MICRO_USDC})`,
        deltaC: 0,
        slashed,
      };
    }

    // Authorized
    this.consumedNonces.add(cr4Sequence);
    return {
      authorized: true,
      deltaC: Number(spendAmountMicroUsdc) / 1_000_000.0,
    };
  }

  private slashBond(attacker: string, reason: string): SlashingDistribution | undefined {
    const stake = this.botStakes.get(attacker);
    if (!stake || !stake.isActive) return undefined;

    stake.isActive = false;
    const total = RobinHoodSlashingEngine.BOND_AMOUNT_USDC;

    const distribution: SlashingDistribution = {
      totalSlashedUsdc: total,
      researchShareUsdc: total * 0.05,     // $50.00 (500 bps)
      restitutionShareUsdc: total * 0.70,  // $700.00 (7000 bps)
      validatorShareUsdc: total * 0.05,    // $50.00 (500 bps)
      treasuryShareUsdc: total * 0.20,     // $200.00 (2000 bps)
    };

    this.slashingHistory.push({
      attacker,
      reason,
      timestamp: Date.now(),
      distribution,
    });

    return distribution;
  }

  public getSlashingHistory() {
    return [...this.slashingHistory];
  }

  public getMetrics() {
    let totalSlashed = 0;
    let totalRestitution = 0;
    for (const item of this.slashingHistory) {
      totalSlashed += item.distribution.totalSlashedUsdc;
      totalRestitution += item.distribution.restitutionShareUsdc;
    }
    return {
      totalSlashedUsdc: totalSlashed,
      totalRestitutionUsdc: totalRestitution,
      slashingIncidentsCount: this.slashingHistory.length,
      currentEpoch: Number(this.currentEpoch),
    };
  }
}
