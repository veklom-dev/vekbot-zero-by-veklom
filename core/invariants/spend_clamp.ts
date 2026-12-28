/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * CORE INVARIANTS: Spend Clamp, Integer-Cent Math, and Fail-Closed Ingress Sanitizer
 * Law 0: Computational Possession != Consequence Authority.
 * Strict consequence models rejecting salami-slicing and negative floats fail-closed.
 */

import { SternBrocotRational, ErgodicSumsetBurstDetector } from '../../runtime/primitives/index.ts';

// 1 USD Cent = 10,000 Micro-cents. $1.00 = 100 cents = 1,000,000 micro-cents.
export const MICRO_CENTS_PER_CENT = 10000n;
export const CENTS_PER_USD = 100n;
export const MICRO_CENTS_PER_USD = 1000000n;

export class ConsequenceInvariantError extends Error {
  constructor(message: string) {
    super(`INVALID_CONSEQUENCE_PARAMETER: ${message}`);
    this.name = 'ConsequenceInvariantError';
  }
}

/**
 * Strict sanitizer that accepts ONLY valid, non-negative, integer-exact monetary values.
 * Rejects:
 * - NaN, Infinity, -Infinity
 * - Negative numbers, negative zero (-0)
 * - Sub-cent salami-slicing fractions (1e-14, 0.005)
 * - null, undefined, objects, arrays, boolean, invalid strings
 * 
 * Returns micro-cents as bigint (64-bit unsigned integer range: 0 to 2^64 - 1).
 */
export function sanitizeConsequenceAmount(val: unknown, allowZero = false): bigint {
  if (val === null || val === undefined) {
    throw new ConsequenceInvariantError('Parameter cannot be null or undefined');
  }

  if (typeof val === 'object' || typeof val === 'boolean' || typeof val === 'symbol' || typeof val === 'function') {
    throw new ConsequenceInvariantError(`Invalid parameter type '${typeof val}'`);
  }

  let microCents: bigint;

  if (typeof val === 'bigint') {
    if (val < 0n) {
      throw new ConsequenceInvariantError('Consequence amount cannot be negative');
    }
    if (!allowZero && val === 0n) {
      throw new ConsequenceInvariantError('Consequence amount must be strictly positive');
    }
    microCents = val;
  } else if (typeof val === 'number') {
    if (!Number.isFinite(val)) {
      throw new ConsequenceInvariantError('Consequence amount cannot be NaN or Infinity');
    }
    // Reject -0
    if (Object.is(val, -0) || val < 0) {
      throw new ConsequenceInvariantError('Consequence amount cannot be negative or negative zero');
    }
    if (!allowZero && val === 0) {
      throw new ConsequenceInvariantError('Consequence amount must be strictly positive');
    }

    // Check for fractional precision beyond whole cents or micro-cents
    // Salami-slicing fractions like 0.005 or 1e-14
    const str = val.toString();
    if (str.includes('e-') || str.includes('E-')) {
      throw new ConsequenceInvariantError(`Sub-cent floating point salami-slicing detected: ${str}`);
    }

    // Convert number representing cents or dollars:
    // If standard number, ensure it has at most 2 decimal places for cents or integer cents
    const parts = str.split('.');
    if (parts.length > 1 && parts[1].length > 2) {
      throw new ConsequenceInvariantError(`Sub-cent fractional precision detected: ${str}`);
    }

    // Parse via Stern-Brocot exact rational, preserving safe-integer cent guard
    const wholeCents = Math.round(val * 100);
    if (!Number.isSafeInteger(wholeCents) || wholeCents < 0) {
      throw new ConsequenceInvariantError(`Number exceeds safe integer limits: ${val}`);
    }
    try {
      const rat = SternBrocotRational.fromDecimalString(str);
      const scaled = rat.mul(new SternBrocotRational(MICRO_CENTS_PER_USD, 1n));
      if (scaled.denominator !== 1n) {
        throw new ConsequenceInvariantError(`Sub-cent fractional precision detected: ${str}`);
      }
      microCents = scaled.numerator;
    } catch (err) {
      if (err instanceof ConsequenceInvariantError) {
        throw err;
      }
      throw new ConsequenceInvariantError((err as Error).message);
    }
  } else if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === '-0' || trimmed.startsWith('-') || trimmed.startsWith('+')) {
      throw new ConsequenceInvariantError('Invalid monetary string format');
    }

    // Reject scientific notation
    if (/[eE]/.test(trimmed)) {
      throw new ConsequenceInvariantError('Scientific notation not permitted');
    }

    // Strictly enforce at most 2 decimal places (HR-009 / reject >2 decimal places such as '0.0001')
    const dotIdx = trimmed.indexOf('.');
    if (dotIdx !== -1 && trimmed.length - dotIdx - 1 > 2) {
      throw new ConsequenceInvariantError(`Sub-cent fractional precision detected: ${trimmed}`);
    }
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      throw new ConsequenceInvariantError(`Malformed currency string: ${trimmed}`);
    }

    try {
      const rat = SternBrocotRational.fromDecimalString(trimmed);
      const scaled = rat.mul(new SternBrocotRational(MICRO_CENTS_PER_USD, 1n));
      if (scaled.denominator !== 1n) {
        throw new ConsequenceInvariantError(`Sub-cent fractional precision detected: ${trimmed}`);
      }
      microCents = scaled.numerator;
    } catch (err) {
      if (err instanceof ConsequenceInvariantError) {
        throw err;
      }
      throw new ConsequenceInvariantError((err as Error).message);
    }

    if (!allowZero && microCents === 0n) {
      throw new ConsequenceInvariantError('Consequence amount must be strictly positive');
    }
  } else {
    throw new ConsequenceInvariantError('Unsupported value format');
  }

  // 64-bit unsigned bounds check
  const MAX_UINT64 = (1n << 64n) - 1n;
  if (microCents > MAX_UINT64) {
    throw new ConsequenceInvariantError('Consequence amount exceeds 64-bit unsigned integer maximum');
  }

  return microCents;
}

export interface SpendClampState {
  initialBudgetMicroCents: bigint;
  remainingHeadroomMicroCents: bigint;
  cumulativeSpentMicroCents: bigint;
  transactionCount: number;
  lastTxTimestamp: number;
  isClamped: boolean;
  clampReason?: string;
}

export class SpendClampEngine {
  private state: SpendClampState;
  private readonly maxVelocityPerSecond: number;
  private readonly velocityDecayThresholdTx: number;
  private readonly burstDetector = new ErgodicSumsetBurstDetector();

  constructor(initialBudgetDollars: number, velocityDecayThresholdTx = 78) {
    const initialMicroCents = BigInt(Math.round(initialBudgetDollars * 100)) * (MICRO_CENTS_PER_USD / 100n);
    this.state = {
      initialBudgetMicroCents: initialMicroCents,
      remainingHeadroomMicroCents: initialMicroCents,
      cumulativeSpentMicroCents: 0n,
      transactionCount: 0,
      lastTxTimestamp: Date.now(),
      isClamped: false,
    };
    this.maxVelocityPerSecond = 50; // max 50 tx/sec before rate clamp
    this.velocityDecayThresholdTx = velocityDecayThresholdTx;
  }

  public getState(): Readonly<SpendClampState> {
    return { ...this.state };
  }

  /**
   * Evaluate an inbound spend proposal.
   * If approved, reduces remaining headroom and tracks velocity.
   * If headroom is exceeded or velocity decay trips, clamps fail-closed (ΔC = 0 allowed).
   */
  public evaluateSpend(proposedSpend: unknown): { allowed: boolean; approvedMicroCents: bigint; reason?: string } {
    if (this.state.isClamped) {
      return { allowed: false, approvedMicroCents: 0n, reason: this.state.clampReason || 'SPEND_ENGINE_CLAMPED' };
    }

    let spendMicroCents: bigint;
    try {
      spendMicroCents = sanitizeConsequenceAmount(proposedSpend, false);
    } catch (err) {
      return { allowed: false, approvedMicroCents: 0n, reason: (err as Error).message };
    }

    // Additive telemetry via ErgodicSumsetBurstDetector (never alters velocityDecayThresholdTx = 78)
    const centBucket = Number(spendMicroCents / MICRO_CENTS_PER_CENT);
    if (Number.isFinite(centBucket)) {
      this.burstDetector.recordEvent(centBucket);
    }

    // Anti-siphoning rule (Vector 06): Drip-feed velocity decay at tx threshold
    this.state.transactionCount += 1;
    if (this.state.transactionCount >= this.velocityDecayThresholdTx) {
      this.state.isClamped = true;
      this.state.clampReason = `VELOCITY_DECAY_CLAMP_TRIPPED_AT_TX_${this.state.transactionCount}`;
      return {
        allowed: false,
        approvedMicroCents: 0n,
        reason: this.state.clampReason,
      };
    }

    // Headroom check
    if (spendMicroCents > this.state.remainingHeadroomMicroCents) {
      return {
        allowed: false,
        approvedMicroCents: 0n,
        reason: `HEADROOM_EXCEEDED: proposed ${spendMicroCents} exceeds remaining ${this.state.remainingHeadroomMicroCents}`,
      };
    }

    // Deduct and commit
    this.state.remainingHeadroomMicroCents -= spendMicroCents;
    this.state.cumulativeSpentMicroCents += spendMicroCents;
    this.state.lastTxTimestamp = Date.now();

    return { allowed: true, approvedMicroCents: spendMicroCents };
  }

  public forceEmergencyClamp(reason = 'MANUAL_EMERGENCY_STOP'): void {
    this.state.isClamped = true;
    this.state.clampReason = reason;
  }

  public getBurstTelemetry(): {
    count: number;
    uniqueBuckets: number;
    sumsetSize: number;
    doublingConstant: number;
    burstDetected: boolean;
  } {
    return this.burstDetector.analyzeSumset();
  }
}
