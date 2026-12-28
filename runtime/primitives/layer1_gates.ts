/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Layer 1 — Execution Gates & Cartridges
 * Zero-dependency ES2022 TypeScript implementations of:
 * 1. DrcSemigroupComposer (arXiv:2411.06633 — DRC-semigroups)
 * 2. KillingWordDetector (arXiv:2609.30817 — 4k^2-3k killing-word / dead-state detector)
 * 3. AmlCapabilityLattice (arXiv:2506.10088 — Algebraic Machine Learning / AML)
 * 4. RamifiedRecurrenceDag (arXiv:2205.10348 — Ramified recurrence poly-time DAG termination)
 */

export interface CapabilityMorphism<TScope = string> {
  readonly id: string;
  readonly domain: ReadonlySet<TScope>;
  readonly range: ReadonlySet<TScope>;
  readonly maxSpendMicroCents: bigint;
  readonly flags: number;
  readonly step?: (scope: TScope) => TScope;
}

export type DrcComposeFailureReason = 'DRC_DOMAIN_RANGE_MISMATCH' | 'DRC_EMPTY_INTERSECTION';

export type DrcComposeResult<TScope = string> =
  | { ok: true; morphism: CapabilityMorphism<TScope> }
  | { ok: false; reason: DrcComposeFailureReason };

export type DrcChainResult<TScope = string> =
  | { ok: true; morphism: CapabilityMorphism<TScope> }
  | { ok: false; reason: string; failedAtIndex: number };

function setIntersection<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): Set<T> {
  const out = new Set<T>();
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of smaller) {
    if (larger.has(item)) {
      out.add(item);
    }
  }
  return out;
}

function isSubset<T>(sub: ReadonlySet<T>, sup: ReadonlySet<T>): boolean {
  if (sub.size > sup.size) {
    return false;
  }
  for (const item of sub) {
    if (!sup.has(item)) {
      return false;
    }
  }
  return true;
}

function setsEqual<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  return a.size === b.size && isSubset(a, b);
}

/**
 * 1. DrcSemigroupComposer (arXiv:2411.06633)
 * Models capability composition as a Domain-Range-Consistent (DRC) semigroup
 * with pullback-attenuated scopes, monotonic spend attenuation, and bitwise flag intersection.
 */
export class DrcSemigroupComposer {
  public compose<TScope = string>(
    first: CapabilityMorphism<TScope>,
    second: CapabilityMorphism<TScope>,
    strictContainment = false
  ): DrcComposeResult<TScope> {
    const interfaceSet = setIntersection(first.range, second.domain);
    if (interfaceSet.size === 0) {
      return { ok: false, reason: 'DRC_DOMAIN_RANGE_MISMATCH' };
    }
    if (strictContainment && !isSubset(first.range, second.domain)) {
      return { ok: false, reason: 'DRC_DOMAIN_RANGE_MISMATCH' };
    }

    let pullbackDomain: Set<TScope>;
    if (first.step) {
      pullbackDomain = new Set<TScope>();
      for (const x of first.domain) {
        if (interfaceSet.has(first.step(x))) {
          pullbackDomain.add(x);
        }
      }
    } else {
      pullbackDomain = setIntersection(first.domain, second.domain);
    }

    let pushforwardRange: Set<TScope>;
    if (second.step) {
      pushforwardRange = new Set<TScope>();
      for (const y of interfaceSet) {
        const mapped = second.step(y);
        if (second.range.has(mapped)) {
          pushforwardRange.add(mapped);
        }
      }
    } else {
      pushforwardRange = setIntersection(second.range, interfaceSet);
    }

    if (pullbackDomain.size === 0 || pushforwardRange.size === 0) {
      return { ok: false, reason: 'DRC_EMPTY_INTERSECTION' };
    }

    const attenuatedSpend =
      first.maxSpendMicroCents < second.maxSpendMicroCents
        ? first.maxSpendMicroCents
        : second.maxSpendMicroCents;

    const attenuatedFlags = (first.flags & second.flags) >>> 0;

    let composedStep: ((scope: TScope) => TScope) | undefined;
    if (first.step && second.step) {
      const fStep = first.step;
      const gStep = second.step;
      composedStep = (x: TScope) => gStep(fStep(x));
    } else if (first.step) {
      composedStep = first.step;
    } else if (second.step) {
      composedStep = second.step;
    }

    const morphism: CapabilityMorphism<TScope> = {
      id: `(${first.id}∘${second.id})`,
      domain: pullbackDomain,
      range: pushforwardRange,
      maxSpendMicroCents: attenuatedSpend,
      flags: attenuatedFlags,
      ...(composedStep ? { step: composedStep } : {}),
    };

    return { ok: true, morphism };
  }

  public composeChain<TScope = string>(
    chain: readonly CapabilityMorphism<TScope>[],
    strictContainment = false
  ): DrcChainResult<TScope> {
    if (chain.length === 0) {
      return { ok: false, reason: 'EMPTY_CHAIN', failedAtIndex: 0 };
    }
    if (chain[0].domain.size === 0 || chain[0].range.size === 0) {
      return { ok: false, reason: 'DRC_EMPTY_INTERSECTION', failedAtIndex: 0 };
    }
    let acc: CapabilityMorphism<TScope> = {
      ...chain[0],
      flags: chain[0].flags >>> 0,
    };
    for (let i = 1; i < chain.length; i++) {
      const res = this.compose(acc, chain[i], strictContainment);
      if (!res.ok) {
        return { ok: false, reason: res.reason, failedAtIndex: i };
      }
      acc = res.morphism;
    }
    return { ok: true, morphism: acc };
  }

  public isIdempotent<TScope = string>(m: CapabilityMorphism<TScope>): boolean {
    const res = this.compose(m, m);
    if (!res.ok) {
      return false;
    }
    return (
      setsEqual(res.morphism.domain, m.domain) &&
      setsEqual(res.morphism.range, m.range) &&
      res.morphism.maxSpendMicroCents === m.maxSpendMicroCents &&
      res.morphism.flags === (m.flags >>> 0)
    );
  }

  public verifyAssociativity<TScope = string>(
    a: CapabilityMorphism<TScope>,
    b: CapabilityMorphism<TScope>,
    c: CapabilityMorphism<TScope>
  ): boolean {
    const ab = this.compose(a, b);
    const bc = this.compose(b, c);
    const left = ab.ok ? this.compose(ab.morphism, c) : ab;
    const right = bc.ok ? this.compose(a, bc.morphism) : bc;

    if (left.ok !== right.ok) {
      return false;
    }
    if (!left.ok && !right.ok) {
      return true;
    }
    if (left.ok && right.ok) {
      return (
        setsEqual(left.morphism.domain, right.morphism.domain) &&
        setsEqual(left.morphism.range, right.morphism.range) &&
        left.morphism.maxSpendMicroCents === right.morphism.maxSpendMicroCents &&
        left.morphism.flags === right.morphism.flags
      );
    }
    return false;
  }
}

/**
 * 2. KillingWordDetector (arXiv:2609.30817)
 * Finite-state safety automaton with forbidden/dead states and bounded
 * subset-synchronization / reachability BFS for minimal killing words.
 */
export class KillingWordDetector {
  public readonly states: number;
  public readonly alphabetSize: number;
  public readonly initialState: number;
  private readonly table: Int32Array;
  private readonly forbidden: ReadonlySet<number>;

  constructor(
    states: number,
    alphabetSize: number,
    transitions: Int32Array | number[][],
    forbiddenStates: ReadonlySet<number>,
    initialState = 0
  ) {
    if (!Number.isInteger(states) || states <= 0) {
      throw new RangeError(`KillingWordDetector: states must be a positive integer, got ${states}`);
    }
    if (!Number.isInteger(alphabetSize) || alphabetSize <= 0) {
      throw new RangeError(
        `KillingWordDetector: alphabetSize must be a positive integer, got ${alphabetSize}`
      );
    }
    if (!Number.isInteger(initialState) || initialState < 0 || initialState >= states) {
      throw new RangeError(
        `KillingWordDetector: initialState ${initialState} out of bounds [0, ${states})`
      );
    }

    const forbiddenCopy = new Set<number>();
    for (const f of forbiddenStates) {
      if (!Number.isInteger(f) || f < 0 || f >= states) {
        throw new RangeError(`KillingWordDetector: forbidden state ${f} out of bounds [0, ${states})`);
      }
      forbiddenCopy.add(f);
    }

    const flat = new Int32Array(states * alphabetSize);
    if (transitions instanceof Int32Array) {
      if (transitions.length !== states * alphabetSize) {
        throw new RangeError(
          `KillingWordDetector: Int32Array transitions length ${transitions.length} !== ${states * alphabetSize}`
        );
      }
      for (let i = 0; i < transitions.length; i++) {
        const next = transitions[i];
        if (!Number.isInteger(next) || next < 0 || next >= states) {
          throw new RangeError(
            `KillingWordDetector: transition target ${next} at index ${i} out of bounds [0, ${states})`
          );
        }
        flat[i] = next;
      }
    } else if (Array.isArray(transitions)) {
      if (transitions.length !== states) {
        throw new RangeError(
          `KillingWordDetector: transition row count ${transitions.length} !== ${states}`
        );
      }
      for (let s = 0; s < states; s++) {
        const row = transitions[s];
        if (!Array.isArray(row) || row.length !== alphabetSize) {
          throw new RangeError(
            `KillingWordDetector: transition row ${s} length ${Array.isArray(row) ? row.length : 'non-array'} !== ${alphabetSize}`
          );
        }
        for (let a = 0; a < alphabetSize; a++) {
          const next = row[a];
          if (!Number.isInteger(next) || next < 0 || next >= states) {
            throw new RangeError(
              `KillingWordDetector: transition target ${next} at (${s}, ${a}) out of bounds [0, ${states})`
            );
          }
          flat[s * alphabetSize + a] = next;
        }
      }
    } else {
      throw new RangeError('KillingWordDetector: transitions must be Int32Array or number[][]');
    }

    this.states = states;
    this.alphabetSize = alphabetSize;
    this.initialState = initialState;
    this.table = flat;
    this.forbidden = forbiddenCopy;
  }

  public step(state: number, symbol: number): { nextState: number; isDead: boolean } {
    if (!Number.isInteger(state) || state < 0 || state >= this.states) {
      throw new RangeError(`KillingWordDetector.step: state ${state} out of bounds [0, ${this.states})`);
    }
    if (!Number.isInteger(symbol) || symbol < 0 || symbol >= this.alphabetSize) {
      throw new RangeError(
        `KillingWordDetector.step: symbol ${symbol} out of bounds [0, ${this.alphabetSize})`
      );
    }
    const nextState = this.table[state * this.alphabetSize + symbol];
    return { nextState, isDead: this.forbidden.has(nextState) };
  }

  public scanWord(word: readonly number[]): {
    safe: boolean;
    reachedState: number;
    killIndex: number | null;
  } {
    for (let i = 0; i < word.length; i++) {
      const sym = word[i];
      if (!Number.isInteger(sym) || sym < 0 || sym >= this.alphabetSize) {
        throw new RangeError(
          `KillingWordDetector.scanWord: symbol ${sym} at index ${i} out of bounds [0, ${this.alphabetSize})`
        );
      }
    }

    let current = this.initialState;
    if (this.forbidden.has(current)) {
      return { safe: false, reachedState: current, killIndex: 0 };
    }
    for (let i = 0; i < word.length; i++) {
      const { nextState, isDead } = this.step(current, word[i]);
      current = nextState;
      if (isDead) {
        return { safe: false, reachedState: current, killIndex: i };
      }
    }
    return { safe: true, reachedState: current, killIndex: null };
  }

  public isPrefixKilling(prefix: readonly number[]): boolean {
    return !this.scanWord(prefix).safe;
  }

  public findMinimalKillingWord(maxLen?: number): number[] | null {
    const k = this.forbidden.size;
    if (k === 0) {
      return null;
    }
    if (maxLen !== undefined && (!Number.isInteger(maxLen) || maxLen < 0)) {
      throw new RangeError(`KillingWordDetector.findMinimalKillingWord: invalid maxLen ${maxLen}`);
    }

    const theoreticalSyncCap = 4 * k * k - 3 * k + 1;
    const nSqCap = this.states * this.states;
    const syncBound = Math.min(maxLen ?? theoreticalSyncCap, nSqCap);

    // 1. Subset-synchronization BFS over active non-dead states into F_dead
    let initialActiveMask = 0n;
    for (let q = 0; q < this.states; q++) {
      if (!this.forbidden.has(q)) {
        initialActiveMask |= 1n << BigInt(q);
      }
    }
    if (initialActiveMask === 0n) {
      return [];
    }

    if (syncBound > 0) {
      const visited = new Set<bigint>([initialActiveMask]);
      const queueMask: bigint[] = [initialActiveMask];
      const queueWord: number[][] = [[]];
      const maxVisited = 50_000;
      let head = 0;

      while (head < queueMask.length) {
        const mask = queueMask[head];
        const word = queueWord[head];
        head++;

        if (word.length >= syncBound) {
          continue;
        }

        for (let sym = 0; sym < this.alphabetSize; sym++) {
          let nextMask = 0n;
          for (let q = 0; q < this.states; q++) {
            if ((mask & (1n << BigInt(q))) !== 0n) {
              const target = this.table[q * this.alphabetSize + sym];
              if (!this.forbidden.has(target)) {
                nextMask |= 1n << BigInt(target);
              }
            }
          }
          const nextWord = word.concat(sym);
          if (nextMask === 0n) {
            return nextWord;
          }
          if (!visited.has(nextMask) && visited.size < maxVisited) {
            visited.add(nextMask);
            queueMask.push(nextMask);
            queueWord.push(nextWord);
          }
        }
      }
    }

    // 2. Fallback: single-state dead-state reachability from initialState bounded by n - 1
    const reachBound = Math.min(maxLen ?? this.states - 1, this.states - 1);
    if (this.forbidden.has(this.initialState)) {
      return [];
    }
    if (reachBound <= 0) {
      return null;
    }

    const visitedStates = new Uint8Array(this.states);
    visitedStates[this.initialState] = 1;
    const stateQueue: number[] = [this.initialState];
    const pathQueue: number[][] = [[]];
    let sHead = 0;

    while (sHead < stateQueue.length) {
      const state = stateQueue[sHead];
      const path = pathQueue[sHead];
      sHead++;

      if (path.length >= reachBound) {
        continue;
      }

      for (let sym = 0; sym < this.alphabetSize; sym++) {
        const next = this.table[state * this.alphabetSize + sym];
        const nextPath = path.concat(sym);
        if (this.forbidden.has(next)) {
          return nextPath;
        }
        if (visitedStates[next] === 0) {
          visitedStates[next] = 1;
          stateQueue.push(next);
          pathQueue.push(nextPath);
        }
      }
    }

    return null;
  }
}

/**
 * 3. AmlCapabilityLattice (arXiv:2506.10088)
 * Idempotent semilattice (L, ∨, ⊥) with positive inclusion rules and
 * negative exclusion constraints (duple verification).
 */
export class AmlCapabilityLattice {
  private readonly positiveRequired = new Set<string>();
  private readonly negativeForbidden = new Set<string>();

  public addPositiveRule(atoms: readonly string[]): void {
    for (const atom of atoms) {
      if (atom.length > 0) {
        this.positiveRequired.add(atom);
      }
    }
  }

  public addNegativeConstraint(forbiddenAtoms: readonly string[]): void {
    for (const atom of forbiddenAtoms) {
      if (atom.length > 0) {
        this.negativeForbidden.add(atom);
      }
    }
  }

  public join(a: Iterable<string>, b: Iterable<string>): Set<string> {
    const out = new Set<string>(a);
    for (const item of b) {
      out.add(item);
    }
    return out;
  }

  public evaluate(requestedAtoms: readonly string[]): {
    allowed: boolean;
    violatedNegatives: string[];
    missingPositives: string[];
  } {
    const requestedSet = new Set(requestedAtoms);
    const violatedNegatives: string[] = [];
    const seenViolated = new Set<string>();

    for (const atom of requestedAtoms) {
      if (this.negativeForbidden.has(atom) && !seenViolated.has(atom)) {
        seenViolated.add(atom);
        violatedNegatives.push(atom);
      }
    }

    const missingPositives: string[] = [];
    for (const req of this.positiveRequired) {
      if (!requestedSet.has(req)) {
        missingPositives.push(req);
      }
    }

    return {
      allowed: violatedNegatives.length === 0 && missingPositives.length === 0,
      violatedNegatives,
      missingPositives,
    };
  }
}

/**
 * 4. RamifiedRecurrenceDag (arXiv:2205.10348)
 * Stratified tier ranks r(v) ∈ N enforcing r(u) > r(v) along every dependency edge u -> v,
 * rejecting cyclic or unstratified recursion fail-closed.
 */
export class RamifiedRecurrenceDag {
  private readonly nodes = new Set<string>();
  private readonly adjacency = new Map<string, Set<string>>();
  private readonly explicitTiers = new Map<string, number>();

  public addEdge(from: string, to: string, tier?: number): void {
    if (from.length === 0 || to.length === 0) {
      throw new RangeError('RamifiedRecurrenceDag.addEdge: node identifiers must be non-empty');
    }
    if (tier !== undefined && (!Number.isInteger(tier) || tier < 0)) {
      throw new RangeError(
        `RamifiedRecurrenceDag.addEdge: tier must be a non-negative integer, got ${tier}`
      );
    }

    this.nodes.add(from);
    this.nodes.add(to);

    let neighbors = this.adjacency.get(from);
    if (!neighbors) {
      neighbors = new Set<string>();
      this.adjacency.set(from, neighbors);
    }
    neighbors.add(to);

    if (tier !== undefined) {
      const prev = this.explicitTiers.get(from);
      if (prev === undefined || tier < prev) {
        this.explicitTiers.set(from, tier);
      }
    }
  }

  public verifyStratifiedTermination(): {
    terminates: boolean;
    maxDepth: number;
    topologicalOrder: string[];
    cycleNodes?: string[];
  } {
    const inDegree = new Map<string, number>();
    for (const n of this.nodes) {
      inDegree.set(n, 0);
    }
    for (const [, targets] of this.adjacency) {
      for (const t of targets) {
        inDegree.set(t, (inDegree.get(t) ?? 0) + 1);
      }
    }

    const queue: string[] = [];
    for (const [node, deg] of inDegree) {
      if (deg === 0) {
        queue.push(node);
      }
    }
    queue.sort();

    const topologicalOrder: string[] = [];
    while (queue.length > 0) {
      const u = queue.shift()!;
      topologicalOrder.push(u);
      const targets = this.adjacency.get(u);
      if (targets) {
        for (const v of targets) {
          const nextDeg = (inDegree.get(v) ?? 0) - 1;
          inDegree.set(v, nextDeg);
          if (nextDeg === 0) {
            queue.push(v);
            queue.sort();
          }
        }
      }
    }

    if (topologicalOrder.length !== this.nodes.size) {
      const visitedInOrder = new Set(topologicalOrder);
      const cycleNodes = Array.from(this.nodes)
        .filter((n) => !visitedInOrder.has(n))
        .sort();
      return {
        terminates: false,
        maxDepth: 0,
        topologicalOrder: [],
        cycleNodes,
      };
    }

    // Check strict stratification r(u) > r(v) from leaves upward
    const minRank = new Map<string, number>();
    let maxDepth = 0;
    for (let i = topologicalOrder.length - 1; i >= 0; i--) {
      const u = topologicalOrder[i];
      const targets = this.adjacency.get(u);
      let requiredRank = 0;
      if (targets && targets.size > 0) {
        for (const v of targets) {
          const vRank = minRank.get(v) ?? 0;
          if (vRank + 1 > requiredRank) {
            requiredRank = vRank + 1;
          }
          const uExplicit = this.explicitTiers.get(u);
          const vExplicit = this.explicitTiers.get(v);
          if (uExplicit !== undefined && vExplicit !== undefined && uExplicit <= vExplicit) {
            return {
              terminates: false,
              maxDepth: 0,
              topologicalOrder: [],
              cycleNodes: [u, v],
            };
          }
        }
      }
      const uExplicit = this.explicitTiers.get(u);
      if (uExplicit !== undefined && requiredRank > uExplicit) {
        return {
          terminates: false,
          maxDepth: 0,
          topologicalOrder: [],
          cycleNodes: [u],
        };
      }
      minRank.set(u, requiredRank);
      if (requiredRank > maxDepth) {
        maxDepth = requiredRank;
      }
    }

    return {
      terminates: true,
      maxDepth,
      topologicalOrder,
    };
  }
}
