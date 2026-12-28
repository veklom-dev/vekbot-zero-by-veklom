/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Layer 3 — Epistemic Ledger & CRDTs
 * Zero-dependency ES2022 TypeScript implementations of:
 * 8. ConstructiveTriState (arXiv:2312.17095 — 3-state constructive allow/deny/unknown + modulus of openness)
 * 9. ProvabilityModalGate (arXiv:2512.09381 — GL×S5 / Grz×S5 modal provability)
 * 10. ScottDomainCrdt (arXiv:2412.20835 & arXiv:2301.12405 — metric-free CRDT completion / Scott domains)
 * 11. LrMultisemigroupLedger (arXiv:2105.00188 — lr-multisemigroups)
 */

export type TriDecision = 'ALLOW' | 'DENY' | 'UNKNOWN';
export type TriLifecyclePhase = 'REQUESTED' | 'AUTHORIZED' | 'EXECUTION_STARTED' | 'COMPLETED';
export type P5FinalityState =
  | 'REQUESTED'
  | 'AUTHORIZED'
  | 'EXECUTION_STARTED'
  | 'OUTCOME_UNKNOWN'
  | 'COMPLETED_SUCCESS'
  | 'COMPLETED_FAILURE';
export type EvidenceAssuranceClass = 'E0' | 'E1' | 'E2' | 'E3';

export class EpistemicConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EpistemicConflictError';
  }
}

export class ScottConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScottConflictError';
  }
}

/**
 * 8. ConstructiveTriState (arXiv:2312.17095)
 * Disjoint constructive evidence pairs (P+, P-) with ¬(P+ ∧ P-) enforced fail-closed,
 * modulus of openness combination via Math.min, and explicit P5 finality mapping.
 */
export class ConstructiveTriState {
  public readonly positive: boolean;
  public readonly negative: boolean;
  public readonly modulusOfOpenness: number;
  public readonly decision: TriDecision;

  private constructor(positive: boolean, negative: boolean, modulusOfOpenness: number) {
    if (positive && negative) {
      throw new EpistemicConflictError(
        'CONSTRUCTIVE_EVIDENCE_CONFLICT: positive and negative evidence cannot both be true'
      );
    }
    if (!Number.isInteger(modulusOfOpenness) || modulusOfOpenness < 0) {
      throw new RangeError(
        `ConstructiveTriState: modulusOfOpenness must be a non-negative integer, got ${modulusOfOpenness}`
      );
    }
    this.positive = positive;
    this.negative = negative;
    this.modulusOfOpenness = modulusOfOpenness;
    this.decision = positive ? 'ALLOW' : negative ? 'DENY' : 'UNKNOWN';
  }

  public static fromEvidence(
    positive: boolean,
    negative: boolean,
    modulusOfOpenness = 0
  ): ConstructiveTriState {
    return new ConstructiveTriState(positive, negative, modulusOfOpenness);
  }

  public and(other: ConstructiveTriState): ConstructiveTriState {
    return new ConstructiveTriState(
      this.positive && other.positive,
      this.negative || other.negative,
      Math.min(this.modulusOfOpenness, other.modulusOfOpenness)
    );
  }

  public or(other: ConstructiveTriState): ConstructiveTriState {
    return new ConstructiveTriState(
      this.positive || other.positive,
      this.negative && other.negative,
      Math.min(this.modulusOfOpenness, other.modulusOfOpenness)
    );
  }

  public not(): ConstructiveTriState {
    return new ConstructiveTriState(this.negative, this.positive, this.modulusOfOpenness);
  }

  public withModulus(precisionLevel: number): ConstructiveTriState {
    return new ConstructiveTriState(this.positive, this.negative, precisionLevel);
  }

  public toP5Finality(phase: TriLifecyclePhase): P5FinalityState {
    switch (phase) {
      case 'REQUESTED':
        return this.negative ? 'COMPLETED_FAILURE' : 'REQUESTED';
      case 'AUTHORIZED':
        return this.negative ? 'COMPLETED_FAILURE' : 'AUTHORIZED';
      case 'EXECUTION_STARTED':
        return this.negative ? 'COMPLETED_FAILURE' : 'EXECUTION_STARTED';
      case 'COMPLETED':
        if (this.positive) {
          return 'COMPLETED_SUCCESS';
        }
        if (this.negative) {
          return 'COMPLETED_FAILURE';
        }
        return 'OUTCOME_UNKNOWN';
    }
  }
}

/**
 * 9. ProvabilityModalGate (arXiv:2512.09381)
 * Separates local provability (□_GL / □_Grz, rejecting self-certification) from
 * independent multi-witness epistemic corroboration (□_S5), enforcing present != verified
 * and E0..E3 promotion rules.
 */
export class ProvabilityModalGate {
  public evaluateModalState(
    localProofVerified: boolean,
    witnessConsensusCount: number,
    requiredWitnesses: number,
    targetConfirmed = false
  ): {
    glProvable: boolean;
    s5Corroborated: boolean;
    evidenceClass: EvidenceAssuranceClass;
  } {
    if (!Number.isInteger(witnessConsensusCount) || witnessConsensusCount < 0) {
      throw new RangeError(
        `ProvabilityModalGate: witnessConsensusCount must be integer >= 0, got ${witnessConsensusCount}`
      );
    }
    if (!Number.isInteger(requiredWitnesses) || requiredWitnesses < 1) {
      throw new RangeError(
        `ProvabilityModalGate: requiredWitnesses must be integer >= 1 (anti-Lob self-certification forbidden), got ${requiredWitnesses}`
      );
    }

    const glProvable = localProofVerified === true;
    const s5Corroborated = glProvable && witnessConsensusCount >= requiredWitnesses;

    let evidenceClass: EvidenceAssuranceClass = 'E0';
    if (glProvable) {
      if (s5Corroborated) {
        evidenceClass = 'E3';
      } else if (targetConfirmed) {
        evidenceClass = 'E2';
      } else {
        evidenceClass = 'E1';
      }
    }

    return {
      glProvable,
      s5Corroborated,
      evidenceClass,
    };
  }
}

export type ScottPrimitive = null | undefined | boolean | number | string;
export type ScottValue =
  | ScottPrimitive
  | readonly ScottValue[]
  | { readonly [key: string]: ScottValue };

function isPlainRecord(val: unknown): val is Record<string, ScottValue> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * 10. ScottDomainCrdt (arXiv:2412.20835 & arXiv:2301.12405)
 * Metric-free dcpo CRDT completion with explicit compact-basis way-below relation (a ≪ b),
 * monotonic join (a ⊔ b), bottom element ⊥ ('UNKNOWN' / null), and fail-closed top conflict rejection.
 */
export class ScottDomainCrdt {
  public static readonly BOTTOM: null = null;

  public isBottom(value: ScottValue, seen = new WeakSet<object>()): boolean {
    if (value === null || value === undefined || value === 'UNKNOWN') {
      return true;
    }
    if (Array.isArray(value)) {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      return value.every((item) => this.isBottom(item, seen));
    }
    if (isPlainRecord(value)) {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      for (const key of Object.keys(value)) {
        if (!this.isBottom(value[key], seen)) {
          return false;
        }
      }
      return true;
    }
    return false;
  }

  public isCompact(value: ScottValue, seen = new WeakSet<object>()): boolean {
    if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'string') {
      return true;
    }
    if (typeof value === 'number') {
      return Number.isFinite(value);
    }
    if (Array.isArray(value)) {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      return value.every((item) => this.isCompact(item, seen));
    }
    if (isPlainRecord(value)) {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      if ((value as { __nonCompact?: unknown }).__nonCompact === true) {
        return false;
      }
      for (const key of Object.keys(value)) {
        if (!this.isCompact(value[key], seen)) {
          return false;
        }
      }
      return true;
    }
    return false;
  }

  public isBelow(a: ScottValue, b: ScottValue): boolean {
    if (this.isBottom(a)) {
      return true;
    }
    if (this.isBottom(b)) {
      return false;
    }
    if (typeof a !== 'object' || typeof b !== 'object') {
      return Object.is(a, b);
    }
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b)) {
        return false;
      }
      return a.every((itemA) => this.isBottom(itemA) || b.some((itemB) => this.isBelow(itemA, itemB)));
    }
    if (isPlainRecord(a) && isPlainRecord(b)) {
      for (const key of Object.keys(a)) {
        const va = a[key];
        if (this.isBottom(va)) {
          continue;
        }
        if (!(key in b) || !this.isBelow(va, b[key])) {
          return false;
        }
      }
      return true;
    }
    return false;
  }

  public wayBelow(a: ScottValue, b: ScottValue): boolean {
    return this.isCompact(a) && this.isBelow(a, b);
  }

  public join(a: ScottValue, b: ScottValue): ScottValue {
    if (this.isBottom(a)) {
      return this.isBottom(b) ? ScottDomainCrdt.BOTTOM : this.cloneValue(b);
    }
    if (this.isBottom(b)) {
      return this.cloneValue(a);
    }

    if (typeof a !== 'object' || typeof b !== 'object') {
      if (Object.is(a, b)) {
        return a;
      }
      throw new ScottConflictError(
        `SCOTT_TOP_CONFLICT: incompatible flat elements ${String(a)} vs ${String(b)}`
      );
    }

    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b)) {
        throw new ScottConflictError('SCOTT_TOP_CONFLICT: cannot join array with record');
      }
      const merged: ScottValue[] = [];
      for (const item of [...a, ...b]) {
        if (this.isBottom(item)) {
          continue;
        }
        const alreadyCovered = merged.some(
          (existing) => this.isBelow(item, existing) && this.isBelow(existing, item)
        );
        if (!alreadyCovered) {
          merged.push(this.cloneValue(item));
        }
      }
      return merged;
    }

    if (isPlainRecord(a) && isPlainRecord(b)) {
      const result: Record<string, ScottValue> = {};
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of keys) {
        const hasA = key in a;
        const hasB = key in b;
        if (hasA && hasB) {
          const joined = this.join(a[key], b[key]);
          if (!this.isBottom(joined)) {
            result[key] = joined;
          }
        } else if (hasA && !this.isBottom(a[key])) {
          result[key] = this.cloneValue(a[key]);
        } else if (hasB && !this.isBottom(b[key])) {
          result[key] = this.cloneValue(b[key]);
        }
      }
      return result;
    }

    throw new ScottConflictError('SCOTT_TOP_CONFLICT: incompatible Scott domain values');
  }

  public lub(elements: readonly ScottValue[]): ScottValue {
    let acc: ScottValue = ScottDomainCrdt.BOTTOM;
    for (const el of elements) {
      acc = this.join(acc, el);
    }
    return acc;
  }

  private cloneValue(value: ScottValue): ScottValue {
    if (value === null || value === undefined || typeof value !== 'object') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.cloneValue(item));
    }
    const copy: Record<string, ScottValue> = {};
    for (const key of Object.keys(value)) {
      copy[key] = this.cloneValue((value as Record<string, ScottValue>)[key]);
    }
    return copy;
  }
}

/**
 * 11. LrMultisemigroupLedger (arXiv:2105.00188)
 * Left/right action multisemigroup (L, R, ∘) over lineage transitions guaranteeing
 * deterministic, canonical replay of multi-valued event sets.
 */
export class LrMultisemigroupLedger {
  private readonly leftFn: (l: string, x: string) => Iterable<string>;
  private readonly rightFn: (x: string, r: string) => Iterable<string>;
  private readonly multFn: (a: string, b: string) => Iterable<string>;

  constructor(
    leftAction?: (l: string, x: string) => Iterable<string>,
    rightAction?: (x: string, r: string) => Iterable<string>,
    multOp?: (a: string, b: string) => Iterable<string>
  ) {
    this.leftFn = leftAction ?? ((l, x) => [`${l}:${x}`]);
    this.rightFn = rightAction ?? ((x, r) => [`${x}:${r}`]);
    this.multFn = multOp ?? ((a, b) => [`${a}->${b}`]);
  }

  public leftAct(l: string, x: string): string[] {
    return this.canonicalize(this.leftFn(l, x));
  }

  public rightAct(x: string, r: string): string[] {
    return this.canonicalize(this.rightFn(x, r));
  }

  public composeMulti(
    setA: ReadonlySet<string> | readonly string[],
    setB: ReadonlySet<string> | readonly string[]
  ): string[] {
    const aCanonical = this.canonicalize(setA);
    const bCanonical = this.canonicalize(setB);
    const out = new Set<string>();
    for (const a of aCanonical) {
      for (const b of bCanonical) {
        for (const z of this.multFn(a, b)) {
          out.add(z);
        }
      }
    }
    return Array.from(out).sort();
  }

  private canonicalize(items: Iterable<string>): string[] {
    const unique = new Set<string>();
    for (const item of items) {
      unique.add(item);
    }
    return Array.from(unique).sort();
  }
}
