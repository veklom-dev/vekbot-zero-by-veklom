/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Layer 4 — Routing, Queues & Policy Ceilings
 * Zero-dependency ES2022 TypeScript implementations of:
 * 12. ParetoCeilingConjugate (arXiv:2510.17551 — Hard-ceiling Pareto frontier conjugacy)
 * 13. LiquidBinWallCrossing (arXiv:2504.00301 — Liquid bin wall-crossing)
 * 14. ToricGitStrata (arXiv:2102.02686 — Toric GIT weight strata)
 * 15. HornDlGuard (arXiv:2203.09361 — Horn DL open-world invariants)
 * 16. BinaryCspHubBound (arXiv:2208.12543 — Binary CSP hub-leaf bounds)
 */

export interface RouteCandidate {
  readonly id: string;
  readonly metrics: readonly number[];
}

/**
 * 12. ParetoCeilingConjugate (arXiv:2510.17551)
 * Enforces hard ceilings prior to computing the non-dominated Pareto frontier
 * and evaluates Legendre-Fenchel conjugate duals over feasible frontier points.
 */
export class ParetoCeilingConjugate {
  public filterAndFrontier(
    candidates: readonly RouteCandidate[],
    ceilings: readonly number[]
  ): RouteCandidate[] {
    if (ceilings.length === 0) {
      throw new RangeError('ParetoCeilingConjugate.filterAndFrontier: ceilings must be non-empty');
    }
    for (let i = 0; i < ceilings.length; i++) {
      if (!Number.isFinite(ceilings[i])) {
        throw new RangeError(
          `ParetoCeilingConjugate.filterAndFrontier: non-finite ceiling at index ${i}`
        );
      }
    }

    const feasible = candidates.filter((c) => {
      if (c.metrics.length !== ceilings.length) {
        return false;
      }
      for (let i = 0; i < ceilings.length; i++) {
        const m = c.metrics[i];
        if (!Number.isFinite(m) || m > ceilings[i]) {
          return false;
        }
      }
      return true;
    });

    const frontier: RouteCandidate[] = [];
    for (let i = 0; i < feasible.length; i++) {
      const cand = feasible[i];
      let dominated = false;
      for (let j = 0; j < feasible.length; j++) {
        if (i === j) {
          continue;
        }
        const other = feasible[j];
        if (this.dominates(other.metrics, cand.metrics)) {
          dominated = true;
          break;
        }
        if (
          this.metricsEqual(other.metrics, cand.metrics) &&
          other.id.localeCompare(cand.id) < 0
        ) {
          dominated = true;
          break;
        }
      }
      if (!dominated) {
        frontier.push(cand);
      }
    }

    frontier.sort((a, b) => a.id.localeCompare(b.id));
    return frontier;
  }

  public conjugateDual(
    weights: readonly number[],
    frontier: readonly RouteCandidate[]
  ): { optimalValue: number; selectedId: string | null; conjugateValue: number } {
    if (weights.length === 0) {
      throw new RangeError('ParetoCeilingConjugate.conjugateDual: weights must be non-empty');
    }
    for (let i = 0; i < weights.length; i++) {
      if (!Number.isFinite(weights[i]) || weights[i] < 0) {
        throw new RangeError(
          `ParetoCeilingConjugate.conjugateDual: weight at index ${i} must be finite >= 0`
        );
      }
    }
    if (frontier.length === 0) {
      return { optimalValue: Infinity, selectedId: null, conjugateValue: -Infinity };
    }

    let bestScore = Infinity;
    let selectedId: string | null = null;

    for (const candidate of frontier) {
      if (candidate.metrics.length !== weights.length) {
        throw new RangeError(
          `ParetoCeilingConjugate.conjugateDual: candidate '${candidate.id}' metrics length ${candidate.metrics.length} !== ${weights.length}`
        );
      }
      let score = 0;
      for (let i = 0; i < weights.length; i++) {
        score += weights[i] * candidate.metrics[i];
      }
      if (
        score < bestScore ||
        (score === bestScore && selectedId !== null && candidate.id.localeCompare(selectedId) < 0)
      ) {
        bestScore = score;
        selectedId = candidate.id;
      }
    }

    return {
      optimalValue: bestScore,
      selectedId,
      conjugateValue: -bestScore,
    };
  }

  private dominates(a: readonly number[], b: readonly number[]): boolean {
    let strictlyBetter = false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] > b[i]) {
        return false;
      }
      if (a[i] < b[i]) {
        strictlyBetter = true;
      }
    }
    return strictlyBetter;
  }

  private metricsEqual(a: readonly number[], b: readonly number[]): boolean {
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        return false;
      }
    }
    return true;
  }
}

/**
 * 13. LiquidBinWallCrossing (arXiv:2504.00301)
 * Capacity-bounded queue/bin allocation with discrete stability walls and
 * fail-closed backpressure detection across wall crossings.
 */
export class LiquidBinWallCrossing {
  private lastWallThresholds: number[] = [0.5, 0.8, 0.95];

  public allocate(
    demand: number,
    binCapacity: number,
    wallThresholds: readonly number[]
  ): {
    accepted: boolean;
    allocated: number;
    utilization: number;
    activeWallIndex: number;
    backpressure: boolean;
  } {
    if (!Number.isFinite(demand) || demand < 0) {
      throw new RangeError(`LiquidBinWallCrossing.allocate: invalid demand ${demand}`);
    }
    if (!Number.isFinite(binCapacity) || binCapacity <= 0) {
      throw new RangeError(`LiquidBinWallCrossing.allocate: invalid binCapacity ${binCapacity}`);
    }

    const sortedWalls = this.validateAndSortWalls(wallThresholds);
    this.lastWallThresholds = sortedWalls;

    const utilization = demand / binCapacity;
    if (demand > binCapacity) {
      return {
        accepted: false,
        allocated: 0,
        utilization,
        activeWallIndex: sortedWalls.length - 1,
        backpressure: true,
      };
    }

    const useUtilizationScale = sortedWalls.every((w) => w <= 1);
    const metric = useUtilizationScale ? utilization : demand;

    let activeWallIndex = -1;
    for (let i = 0; i < sortedWalls.length; i++) {
      if (metric >= sortedWalls[i]) {
        activeWallIndex = i;
      }
    }

    const backpressure = sortedWalls.length > 0 && activeWallIndex === sortedWalls.length - 1;
    return {
      accepted: true,
      allocated: demand,
      utilization,
      activeWallIndex,
      backpressure,
    };
  }

  public detectWallCrossing(
    prevLoad: number,
    nextLoad: number,
    wallThresholds?: readonly number[]
  ): { crossed: boolean; direction: 'UP' | 'DOWN' | 'NONE'; crossedWalls: number[] } {
    if (!Number.isFinite(prevLoad) || prevLoad < 0 || !Number.isFinite(nextLoad) || nextLoad < 0) {
      throw new RangeError('LiquidBinWallCrossing.detectWallCrossing: loads must be finite >= 0');
    }

    const walls = wallThresholds
      ? this.validateAndSortWalls(wallThresholds)
      : this.lastWallThresholds;

    const crossedWalls: number[] = [];
    if (nextLoad > prevLoad) {
      for (const w of walls) {
        if (prevLoad < w && w <= nextLoad) {
          crossedWalls.push(w);
        }
      }
      return {
        crossed: crossedWalls.length > 0,
        direction: crossedWalls.length > 0 ? 'UP' : 'NONE',
        crossedWalls,
      };
    }
    if (nextLoad < prevLoad) {
      for (const w of walls) {
        if (nextLoad < w && w <= prevLoad) {
          crossedWalls.push(w);
        }
      }
      return {
        crossed: crossedWalls.length > 0,
        direction: crossedWalls.length > 0 ? 'DOWN' : 'NONE',
        crossedWalls,
      };
    }
    return { crossed: false, direction: 'NONE', crossedWalls: [] };
  }

  private validateAndSortWalls(wallThresholds: readonly number[]): number[] {
    for (let i = 0; i < wallThresholds.length; i++) {
      if (!Number.isFinite(wallThresholds[i]) || wallThresholds[i] < 0) {
        throw new RangeError(
          `LiquidBinWallCrossing: wall threshold at index ${i} must be finite >= 0`
        );
      }
    }
    return [...wallThresholds].sort((a, b) => a - b);
  }
}

/**
 * 14. ToricGitStrata (arXiv:2102.02686)
 * Evaluates Hilbert-Mumford numerical criterion μ(x, λ) = Σ w_i * λ_i <= 0
 * across Toric GIT stability chambers.
 */
export class ToricGitStrata {
  public evaluateStability(
    weights: readonly bigint[],
    charges: readonly bigint[]
  ): {
    stable: boolean;
    semistable: boolean;
    hilbertMumfordWeight: bigint;
    stratum: 'STABLE' | 'SEMISTABLE' | 'UNSTABLE';
  } {
    if (weights.length === 0 || weights.length !== charges.length) {
      throw new RangeError(
        `ToricGitStrata.evaluateStability: weights (${weights.length}) and charges (${charges.length}) must be non-empty and equal length`
      );
    }

    let mu = 0n;
    for (let i = 0; i < weights.length; i++) {
      mu += weights[i] * charges[i];
    }

    if (mu < 0n) {
      return {
        stable: true,
        semistable: true,
        hilbertMumfordWeight: mu,
        stratum: 'STABLE',
      };
    }
    if (mu === 0n) {
      return {
        stable: false,
        semistable: true,
        hilbertMumfordWeight: mu,
        stratum: 'SEMISTABLE',
      };
    }
    return {
      stable: false,
      semistable: false,
      hilbertMumfordWeight: mu,
      stratum: 'UNSTABLE',
    };
  }
}

interface HornClause {
  readonly bodyConcepts: readonly string[];
  readonly headConcept: string;
}

/**
 * 15. HornDlGuard (arXiv:2203.09361)
 * Polynomial-time Horn Description Logic closure under Open-World Assumption (OWA):
 * missing facts remain 'OPEN' rather than being silently treated as allowed.
 */
export class HornDlGuard {
  private readonly clauses: HornClause[] = [];

  public addClause(bodyConcepts: readonly string[], headConcept: string): void {
    if (!headConcept) {
      throw new RangeError('HornDlGuard.addClause: headConcept must be non-empty');
    }
    for (const b of bodyConcepts) {
      if (!b) {
        throw new RangeError('HornDlGuard.addClause: body concepts must be non-empty');
      }
    }
    this.clauses.push({
      bodyConcepts: [...bodyConcepts],
      headConcept,
    });
  }

  public entails(assertions: readonly string[], query: string): 'TRUE' | 'FALSE' | 'OPEN' {
    if (!query) {
      throw new RangeError('HornDlGuard.entails: query must be non-empty');
    }

    const derived = new Set<string>();
    for (const a of assertions) {
      if (a) {
        derived.add(a);
      }
    }

    let changed = true;
    while (changed) {
      changed = false;
      for (const clause of this.clauses) {
        if (!derived.has(clause.headConcept)) {
          let allSatisfied = true;
          for (const b of clause.bodyConcepts) {
            if (!derived.has(b)) {
              allSatisfied = false;
              break;
            }
          }
          if (allSatisfied) {
            derived.add(clause.headConcept);
            changed = true;
          }
        }
      }
    }

    if (derived.has('BOTTOM') || derived.has('⊥') || derived.has('FALSE')) {
      return 'FALSE';
    }
    for (const concept of derived) {
      if (concept.startsWith('!') && derived.has(concept.slice(1))) {
        return 'FALSE';
      }
      if (concept.startsWith('NOT:') && derived.has(concept.slice(4))) {
        return 'FALSE';
      }
    }

    if (derived.has(`!${query}`) || derived.has(`NOT:${query}`)) {
      return 'FALSE';
    }
    if (derived.has(query)) {
      return 'TRUE';
    }
    return 'OPEN';
  }
}

export interface BinaryCspConstraint<T = string | number> {
  readonly varA: string;
  readonly varB: string;
  readonly predicate: (valA: T, valB: T) => boolean;
}

/**
 * 16. BinaryCspHubBound (arXiv:2208.12543)
 * AC-3 arc-consistency + hub-leaf degree bound checking + MRV backtracking
 * over binary policy-constraint graphs prior to lease issuance.
 */
export class BinaryCspHubBound {
  public solveBinaryCsp<T = string | number>(
    variables: readonly string[],
    domains: ReadonlyMap<string, readonly T[]> | Record<string, readonly T[]>,
    constraints: readonly BinaryCspConstraint<T>[],
    maxHubDegree?: number
  ): {
    arcConsistent: boolean;
    satisfiable: boolean;
    prunedDomains: Record<string, T[]>;
    assignment: Record<string, T> | null;
    maxObservedDegree: number;
    hubBoundExceeded: boolean;
  } {
    if (maxHubDegree !== undefined && (!Number.isInteger(maxHubDegree) || maxHubDegree < 0)) {
      throw new RangeError(
        `BinaryCspHubBound.solveBinaryCsp: invalid maxHubDegree ${maxHubDegree}`
      );
    }

    const varSet = new Set(variables);
    const pruned = new Map<string, T[]>();
    for (const v of variables) {
      const dom = domains instanceof Map ? domains.get(v) : (domains as Record<string, readonly T[]>)[v];
      pruned.set(v, dom ? [...dom] : []);
    }

    const neighbors = new Map<string, Set<string>>();
    const arcList: Array<{
      x: string;
      y: string;
      pred: (vx: T, vy: T) => boolean;
    }> = [];

    for (const v of variables) {
      neighbors.set(v, new Set());
    }

    for (const c of constraints) {
      if (!varSet.has(c.varA) || !varSet.has(c.varB)) {
        throw new RangeError(
          `BinaryCspHubBound: constraint references undeclared variable (${c.varA}, ${c.varB})`
        );
      }
      if (c.varA !== c.varB) {
        neighbors.get(c.varA)!.add(c.varB);
        neighbors.get(c.varB)!.add(c.varA);
      }
      arcList.push({ x: c.varA, y: c.varB, pred: c.predicate });
      if (c.varA !== c.varB) {
        arcList.push({
          x: c.varB,
          y: c.varA,
          pred: (vy, vx) => c.predicate(vx, vy),
        });
      }
    }

    let maxObservedDegree = 0;
    for (const degSet of neighbors.values()) {
      if (degSet.size > maxObservedDegree) {
        maxObservedDegree = degSet.size;
      }
    }

    if (maxHubDegree !== undefined && maxObservedDegree > maxHubDegree) {
      return {
        arcConsistent: false,
        satisfiable: false,
        prunedDomains: this.mapToRecord(pruned),
        assignment: null,
        maxObservedDegree,
        hubBoundExceeded: true,
      };
    }

    // Check empty initial domains
    for (const v of variables) {
      if ((pruned.get(v)?.length ?? 0) === 0) {
        return {
          arcConsistent: false,
          satisfiable: false,
          prunedDomains: this.mapToRecord(pruned),
          assignment: null,
          maxObservedDegree,
          hubBoundExceeded: false,
        };
      }
    }

    // AC-3
    const queue = [...arcList];
    let qHead = 0;
    while (qHead < queue.length) {
      const arc = queue[qHead++];
      const domX = pruned.get(arc.x)!;
      const domY = pruned.get(arc.y)!;
      const surviving: T[] = [];
      let revised = false;

      for (const vx of domX) {
        let supported = false;
        for (const vy of domY) {
          if (arc.pred(vx, vy)) {
            supported = true;
            break;
          }
        }
        if (supported) {
          surviving.push(vx);
        } else {
          revised = true;
        }
      }

      if (revised) {
        pruned.set(arc.x, surviving);
        if (surviving.length === 0) {
          return {
            arcConsistent: false,
            satisfiable: false,
            prunedDomains: this.mapToRecord(pruned),
            assignment: null,
            maxObservedDegree,
            hubBoundExceeded: false,
          };
        }
        for (const other of arcList) {
          if (other.y === arc.x && other.x !== arc.y) {
            queue.push(other);
          }
        }
      }
    }

    // MRV backtracking search
    const assignment: Record<string, T> = {};
    const assignedVars = new Set<string>();

    const isConsistent = (variable: string, val: T): boolean => {
      for (const arc of arcList) {
        if (arc.x === variable) {
          if (arc.y === variable) {
            if (!arc.pred(val, val)) {
              return false;
            }
          } else if (assignedVars.has(arc.y)) {
            if (!arc.pred(val, assignment[arc.y])) {
              return false;
            }
          }
        }
      }
      return true;
    };

    const backtrack = (): boolean => {
      if (assignedVars.size === variables.length) {
        return true;
      }

      let bestVar: string | null = null;
      let bestSize = Infinity;
      for (const v of variables) {
        if (!assignedVars.has(v)) {
          const size = pruned.get(v)!.length;
          if (size < bestSize) {
            bestSize = size;
            bestVar = v;
          }
        }
      }

      if (bestVar === null) {
        return false;
      }

      for (const candidateVal of pruned.get(bestVar)!) {
        if (isConsistent(bestVar, candidateVal)) {
          assignment[bestVar] = candidateVal;
          assignedVars.add(bestVar);
          if (backtrack()) {
            return true;
          }
          assignedVars.delete(bestVar);
          delete assignment[bestVar];
        }
      }

      return false;
    };

    const satisfiable = backtrack();
    return {
      arcConsistent: true,
      satisfiable,
      prunedDomains: this.mapToRecord(pruned),
      assignment: satisfiable ? assignment : null,
      maxObservedDegree,
      hubBoundExceeded: false,
    };
  }

  private mapToRecord<T>(m: Map<string, T[]>): Record<string, T[]> {
    const out: Record<string, T[]> = {};
    for (const [k, v] of m) {
      out[k] = [...v];
    }
    return out;
  }
}
