/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Layer 2 — Conservation & Zero-Loss Physics
 * Zero-dependency ES2022 TypeScript implementations of:
 * 5. CauchyFluxLedger (arXiv:2410.09214 — Discontinuous Cauchy flux conservation)
 * 6. KPositivityBarrier (arXiv:2602.10926 — K-positivity barrier cones)
 * 7. DiscreteCarlemanBound (arXiv:2610.02983 — Discrete Carleman quantization observability bounds)
 */

interface FluxRecord {
  readonly fromAccount: string;
  readonly toAccount: string;
  readonly amountMicroCents: bigint;
  rolledBack: boolean;
}

/**
 * 5. CauchyFluxLedger (arXiv:2410.09214)
 * Enforces exact discrete conservation ΔC_total === 0n over bigint micro-cents
 * with fail-closed duplicate txId, non-positive amount, and rollback checks.
 */
export class CauchyFluxLedger {
  private readonly balances = new Map<string, bigint>();
  private readonly transactions = new Map<string, FluxRecord>();

  public recordFlux(
    fromAccount: string,
    toAccount: string,
    amountMicroCents: bigint,
    txId: string
  ): void {
    if (!fromAccount || !toAccount || !txId) {
      throw new Error('CauchyFluxLedger.recordFlux: fromAccount, toAccount, and txId must be non-empty');
    }
    if (amountMicroCents <= 0n) {
      throw new RangeError(
        `CauchyFluxLedger.recordFlux: amountMicroCents must be strictly positive, got ${amountMicroCents}`
      );
    }
    if (this.transactions.has(txId)) {
      throw new Error(`CauchyFluxLedger.recordFlux: duplicate txId '${txId}' rejected fail-closed`);
    }

    const fromBal = this.balances.get(fromAccount) ?? 0n;
    this.balances.set(fromAccount, fromBal - amountMicroCents);
    const toBal = this.balances.get(toAccount) ?? 0n;
    this.balances.set(toAccount, toBal + amountMicroCents);

    this.transactions.set(txId, {
      fromAccount,
      toAccount,
      amountMicroCents,
      rolledBack: false,
    });
  }

  public computeNetDivergence(): bigint {
    let total = 0n;
    for (const balance of this.balances.values()) {
      total += balance;
    }
    return total;
  }

  public verifyRankineHugoniotJump(
    leftState: bigint,
    rightState: bigint,
    leftFlux: bigint,
    rightFlux: bigint,
    shockSpeed = 1n
  ): boolean {
    return (rightState - leftState) * shockSpeed === rightFlux - leftFlux;
  }

  public rollbackTx(txId: string): { revertedMicroCents: bigint; netDivergence: bigint } {
    const tx = this.transactions.get(txId);
    if (!tx) {
      throw new Error(`CauchyFluxLedger.rollbackTx: unknown txId '${txId}' rejected fail-closed`);
    }
    if (tx.rolledBack) {
      throw new Error(
        `CauchyFluxLedger.rollbackTx: txId '${txId}' already rolled back; rejected fail-closed`
      );
    }

    const fromBal = this.balances.get(tx.fromAccount) ?? 0n;
    this.balances.set(tx.fromAccount, fromBal + tx.amountMicroCents);
    const toBal = this.balances.get(tx.toAccount) ?? 0n;
    this.balances.set(tx.toAccount, toBal - tx.amountMicroCents);
    tx.rolledBack = true;

    return {
      revertedMicroCents: tx.amountMicroCents,
      netDivergence: this.computeNetDivergence(),
    };
  }

  public getAccountBalance(account: string): bigint {
    return this.balances.get(account) ?? 0n;
  }
}

/**
 * 6. KPositivityBarrier (arXiv:2602.10926)
 * Exact bigint invariance cone K = { x in Z^d : A x >= 0 } with barrier B(x) = min_i (Ax)_i
 * and cross-multiplied Lie-barrier constraint:
 *   alphaDen * B(x + dx) >= (alphaDen - alphaNum) * B(x).
 */
export class KPositivityBarrier {
  private readonly constraints: readonly (readonly bigint[])[];
  public readonly dimension: number;
  public readonly alphaNum: bigint;
  public readonly alphaDen: bigint;

  constructor(constraints: readonly (readonly bigint[])[], alphaNum = 1n, alphaDen = 1n) {
    if (!Array.isArray(constraints) || constraints.length === 0) {
      throw new RangeError('KPositivityBarrier: constraints matrix must be non-empty');
    }
    const dim = constraints[0]?.length ?? 0;
    if (dim <= 0) {
      throw new RangeError('KPositivityBarrier: constraint rows must have dimension > 0');
    }
    for (let i = 0; i < constraints.length; i++) {
      if (constraints[i].length !== dim) {
        throw new RangeError(
          `KPositivityBarrier: inconsistent row ${i} width ${constraints[i].length} !== ${dim}`
        );
      }
    }
    if (alphaNum <= 0n || alphaNum > alphaDen) {
      throw new RangeError(
        `KPositivityBarrier: must satisfy 0n < alphaNum <= alphaDen, got ${alphaNum}/${alphaDen}`
      );
    }

    this.constraints = constraints.map((row) => [...row]);
    this.dimension = dim;
    this.alphaNum = alphaNum;
    this.alphaDen = alphaDen;
  }

  public evaluateBarrier(state: readonly bigint[]): {
    insideCone: boolean;
    minMargin: bigint;
    margins: bigint[];
  } {
    if (state.length !== this.dimension) {
      throw new RangeError(
        `KPositivityBarrier.evaluateBarrier: state length ${state.length} !== ${this.dimension}`
      );
    }

    const margins: bigint[] = new Array(this.constraints.length);
    let minMargin = 0n;
    for (let i = 0; i < this.constraints.length; i++) {
      const row = this.constraints[i];
      let acc = 0n;
      for (let j = 0; j < this.dimension; j++) {
        acc += row[j] * state[j];
      }
      margins[i] = acc;
      if (i === 0 || acc < minMargin) {
        minMargin = acc;
      }
    }

    return {
      insideCone: minMargin >= 0n,
      minMargin,
      margins,
    };
  }

  public checkTransition(
    current: readonly bigint[],
    delta: readonly bigint[]
  ): {
    permitted: boolean;
    nextState?: bigint[];
    violatedRow?: number;
    margin: bigint;
  } {
    if (current.length !== this.dimension) {
      throw new RangeError(
        `KPositivityBarrier.checkTransition: current length ${current.length} !== ${this.dimension}`
      );
    }
    if (delta.length !== this.dimension) {
      throw new RangeError(
        `KPositivityBarrier.checkTransition: delta length ${delta.length} !== ${this.dimension}`
      );
    }

    const curEval = this.evaluateBarrier(current);
    const nextState: bigint[] = new Array(this.dimension);
    for (let j = 0; j < this.dimension; j++) {
      nextState[j] = current[j] + delta[j];
    }
    const nextEval = this.evaluateBarrier(nextState);

    const inCone = nextEval.minMargin >= 0n;
    const lieBarrierHolds =
      this.alphaDen * nextEval.minMargin >= (this.alphaDen - this.alphaNum) * curEval.minMargin;

    if (inCone && lieBarrierHolds) {
      return {
        permitted: true,
        nextState,
        margin: nextEval.minMargin,
      };
    }

    let violatedRow = 0;
    if (!inCone) {
      for (let i = 0; i < nextEval.margins.length; i++) {
        if (nextEval.margins[i] < 0n) {
          violatedRow = i;
          break;
        }
      }
    } else {
      for (let i = 0; i < nextEval.margins.length; i++) {
        if (nextEval.margins[i] === nextEval.minMargin) {
          violatedRow = i;
          break;
        }
      }
    }

    return {
      permitted: false,
      violatedRow,
      margin: nextEval.minMargin,
    };
  }
}

/**
 * 7. DiscreteCarlemanBound (arXiv:2610.02983)
 * Evaluates discrete Carleman exponential-weight observability bounds over finite
 * telemetry windows to detect unobserved drift beyond threshold.
 */
export class DiscreteCarlemanBound {
  public evaluateObservability(
    observations: readonly number[],
    weightTau = 0.5,
    threshold = 1.0
  ): { observable: boolean; weightedEnergy: number; driftBound: number } {
    if (!Number.isFinite(weightTau) || weightTau <= 0) {
      throw new RangeError(`DiscreteCarlemanBound: weightTau must be finite > 0, got ${weightTau}`);
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      throw new RangeError(`DiscreteCarlemanBound: threshold must be finite >= 0, got ${threshold}`);
    }

    const n = observations.length;
    if (n === 0) {
      return { observable: false, weightedEnergy: 0, driftBound: Infinity };
    }

    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(observations[i])) {
        throw new RangeError(
          `DiscreteCarlemanBound: observation at index ${i} is non-finite (${observations[i]})`
        );
      }
    }

    let weightedEnergySum = 0;
    let driftSqSum = 0;

    for (let k = 0; k < n; k++) {
      const weight = Math.exp((-2 * weightTau * (n - 1 - k)) / n);
      const val = observations[k];
      weightedEnergySum += weight * val * val;
      if (k > 0) {
        const diff = val - observations[k - 1];
        driftSqSum += weight * diff * diff;
      }
    }

    const weightedEnergy = weightedEnergySum / n;
    const meanDriftSq = n > 1 ? driftSqSum / (n - 1) : weightedEnergy;
    const residualAmplifier = Math.exp(-weightTau);
    const driftBound = Math.sqrt(meanDriftSq) + residualAmplifier * Math.sqrt(weightedEnergy);

    return {
      observable: driftBound <= threshold,
      weightedEnergy,
      driftBound,
    };
  }
}
