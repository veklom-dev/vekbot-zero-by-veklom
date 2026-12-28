/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * VEKLOM 24-Paper Mathematical Primitives Acceptance & Invariant Test Suite
 * Black-box tests covering all 23 primitive classes across Layers 1–5.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  // Layer 1
  DrcSemigroupComposer,
  KillingWordDetector,
  AmlCapabilityLattice,
  RamifiedRecurrenceDag,
  type CapabilityMorphism,
  // Layer 2
  CauchyFluxLedger,
  KPositivityBarrier,
  DiscreteCarlemanBound,
  // Layer 3
  ConstructiveTriState,
  ProvabilityModalGate,
  ScottDomainCrdt,
  LrMultisemigroupLedger,
  EpistemicConflictError,
  ScottConflictError,
  // Layer 4
  ParetoCeilingConjugate,
  LiquidBinWallCrossing,
  ToricGitStrata,
  HornDlGuard,
  BinaryCspHubBound,
  // Layer 5
  SternBrocotRational,
  HopfMultiIndex,
  CatalyticLogspaceScratch,
  CliffordSpinorLut,
  SlNSpiderRewriter,
  KalmanControllabilityMonitor,
  ErgodicSumsetBurstDetector,
} from '../primitives/index.ts';

// ============================================================================
// LAYER 1 — Execution Gates & Cartridges
// ============================================================================

test('Layer 1.1: DrcSemigroupComposer — pullback composition, associativity, attenuation, and fail-closed mismatch', () => {
  const composer = new DrcSemigroupComposer();

  const a: CapabilityMorphism<string> = {
    id: 'capA',
    domain: new Set(['r1', 'r2', 'r3']),
    range: new Set(['m1', 'm2', 'm3']),
    maxSpendMicroCents: 1000n,
    flags: 0b1110,
    step: (s) => (s === 'r1' ? 'm1' : s === 'r2' ? 'm2' : 'm3'),
  };
  const b: CapabilityMorphism<string> = {
    id: 'capB',
    domain: new Set(['m1', 'm2', 'm4']),
    range: new Set(['t1', 't2']),
    maxSpendMicroCents: 500n,
    flags: 0b1011,
    step: (s) => (s === 'm1' ? 't1' : 't2'),
  };
  const c: CapabilityMorphism<string> = {
    id: 'capC',
    domain: new Set(['t1', 't3']),
    range: new Set(['out1']),
    maxSpendMicroCents: 750n,
    flags: 0b1101,
    step: () => 'out1',
  };

  const ab = composer.compose(a, b);
  assert.equal(ab.ok, true);
  if (ab.ok) {
    assert.deepEqual([...ab.morphism.domain].sort(), ['r1', 'r2']);
    assert.deepEqual([...ab.morphism.range].sort(), ['t1', 't2']);
    assert.equal(ab.morphism.maxSpendMicroCents, 500n, 'spend must attenuate monotonically via min');
    assert.equal(ab.morphism.flags, 0b1010, 'flags must attenuate via bitwise AND');
  }

  // Strict associativity (a·b)·c === a·(b·c)
  assert.equal(composer.verifyAssociativity(a, b, c), true);

  // Chain composition & idempotence
  const chainRes = composer.composeChain([a, b, c]);
  assert.equal(chainRes.ok, true);
  if (chainRes.ok) {
    assert.deepEqual([...chainRes.morphism.domain], ['r1']);
    assert.deepEqual([...chainRes.morphism.range], ['out1']);
    assert.equal(chainRes.morphism.maxSpendMicroCents, 500n);
    assert.equal(chainRes.morphism.flags, 0b1000);
  }

  const idem: CapabilityMorphism<string> = {
    id: 'idem',
    domain: new Set(['x', 'y']),
    range: new Set(['x', 'y']),
    maxSpendMicroCents: 100n,
    flags: 0b11,
  };
  assert.equal(composer.isIdempotent(idem), true);
  assert.equal(composer.isIdempotent(a), false);

  // Fail-closed rejections: disjoint ran(f) ∩ dom(g), strict containment, empty chain/intersection
  const disjoint: CapabilityMorphism<string> = {
    id: 'disjoint',
    domain: new Set(['z9']),
    range: new Set(['z10']),
    maxSpendMicroCents: 10n,
    flags: 1,
  };
  assert.deepEqual(composer.compose(a, disjoint), {
    ok: false,
    reason: 'DRC_DOMAIN_RANGE_MISMATCH',
  });
  assert.deepEqual(composer.compose(a, b, true), {
    ok: false,
    reason: 'DRC_DOMAIN_RANGE_MISMATCH',
  });

  const emptyPullback: CapabilityMorphism<string> = {
    id: 'unmapped',
    domain: new Set(['r1']),
    range: new Set(['m1', 'm2']),
    maxSpendMicroCents: 100n,
    flags: 1,
    step: () => 'm_missing',
  };
  assert.deepEqual(composer.compose(emptyPullback, b), {
    ok: false,
    reason: 'DRC_EMPTY_INTERSECTION',
  });

  assert.deepEqual(composer.composeChain([]), {
    ok: false,
    reason: 'EMPTY_CHAIN',
    failedAtIndex: 0,
  });
  assert.deepEqual(composer.composeChain([a, disjoint]), {
    ok: false,
    reason: 'DRC_DOMAIN_RANGE_MISMATCH',
    failedAtIndex: 1,
  });
});

test('Layer 1.2: KillingWordDetector — reachability, synchronizing killing word within 4k^2-3k, prefix scan, and RangeError bounds', () => {
  // 4-state automaton (0,1,2 safe; 3 forbidden) with alphabet {0, 1}
  // Symbol 1 moves 0->1->2->3 and keeps 3->3; symbol 0 resets 0->0, 1->0, 2->1, 3->3
  const transitions = [
    [0, 1],
    [0, 2],
    [1, 3],
    [3, 3],
  ];
  const detector = new KillingWordDetector(4, 2, transitions, new Set([3]), 0);

  assert.deepEqual(detector.step(0, 1), { nextState: 1, isDead: false });
  assert.deepEqual(detector.step(2, 1), { nextState: 3, isDead: true });

  assert.deepEqual(detector.scanWord([1, 0, 1]), { safe: true, reachedState: 1, killIndex: null });
  assert.deepEqual(detector.scanWord([1, 1, 1, 0]), { safe: false, reachedState: 3, killIndex: 2 });
  assert.equal(detector.isPrefixKilling([1, 1]), false);
  assert.equal(detector.isPrefixKilling([1, 1, 1]), true);

  // Single-state reachability from initialState 0 bounded by n - 1 (= 3): [1, 1, 1]
  const kwReach = detector.findMinimalKillingWord();
  assert.deepEqual(kwReach, [1, 1, 1]);
  assert.ok(kwReach !== null && kwReach.length <= detector.states - 1);

  // Synchronizing killing word within 4k^2 - 3k + 1 bound (k = 2 forbidden states {2, 3}, bound = 11)
  const syncDetector = new KillingWordDetector(
    4,
    2,
    [
      [0, 1], // 0 -> 0 on 0, 1 on 1
      [0, 2], // 1 -> 0 on 0, 2 (dead) on 1
      [2, 2], // 2 (dead)
      [3, 3], // 3 (dead)
    ],
    new Set([2, 3]),
    0
  );
  const kw = syncDetector.findMinimalKillingWord();
  assert.ok(kw !== null);
  const k = 2;
  assert.ok(kw.length <= 4 * k * k - 3 * k + 1, 'must respect 4k^2 - 3k + 1 bound');
  assert.deepEqual(kw, [1, 1]);
  for (let start = 0; start < 2; start++) {
    let cur = start;
    for (const sym of kw) {
      cur = syncDetector.step(cur, sym).nextState;
    }
    assert.equal(cur === 2 || cur === 3, true);
  }

  // Single-state reachability fallback when subset synchronization is impossible
  // (state 1 is an absorbing safe trap, while state 0 reaches forbidden state 2 on sym 1)
  const reachOnly = new KillingWordDetector(
    3,
    2,
    new Int32Array([
      0, 2, // state 0: sym 0 -> 0, sym 1 -> 2 (dead)
      1, 1, // state 1: absorbing safe trap
      2, 2, // state 2: dead
    ]),
    new Set([2]),
    0
  );
  assert.deepEqual(reachOnly.findMinimalKillingWord(), [1]);

  // Automaton with no forbidden states returns null
  const safeForever = new KillingWordDetector(2, 2, [[0, 1], [1, 0]], new Set(), 0);
  assert.equal(safeForever.findMinimalKillingWord(), null);

  // Already-dead initialState & all-states-forbidden
  const deadInit = new KillingWordDetector(2, 1, [[1], [1]], new Set([1]), 1);
  assert.deepEqual(deadInit.scanWord([0]), { safe: false, reachedState: 1, killIndex: 0 });
  assert.deepEqual(deadInit.findMinimalKillingWord(), [0]);
  const allDead = new KillingWordDetector(2, 1, [[1], [1]], new Set([0, 1]), 0);
  assert.deepEqual(allDead.findMinimalKillingWord(), []);

  // Unreachable dead state returns null
  const unreachable = new KillingWordDetector(2, 1, [[0], [1]], new Set([1]), 0);
  assert.equal(unreachable.findMinimalKillingWord(), null);

  // Fail-closed RangeError checks
  assert.throws(() => new KillingWordDetector(0, 2, [], new Set()), RangeError);
  assert.throws(() => new KillingWordDetector(2, 0, [[], []], new Set()), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, [[0, 2], [0, 1]], new Set()), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, [[0, 1], [0, 1]], new Set([2])), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, new Int32Array([0, 1]), new Set()), RangeError);
  assert.throws(() => detector.step(-1, 0), RangeError);
  assert.throws(() => detector.step(0, 2), RangeError);
  assert.throws(() => detector.scanWord([0, 9]), RangeError);
  assert.throws(() => detector.findMinimalKillingWord(-1), RangeError);
});

test('Layer 1.3 & 1.4: AmlCapabilityLattice & RamifiedRecurrenceDag', () => {
  const aml = new AmlCapabilityLattice();
  aml.addPositiveRule(['auth:ed25519', 'scope:read']);
  aml.addNegativeConstraint(['admin:root', 'bypass:estop']);

  assert.deepEqual(aml.evaluate(['auth:ed25519', 'scope:read']), {
    allowed: true,
    violatedNegatives: [],
    missingPositives: [],
  });
  const denied = aml.evaluate(['auth:ed25519', 'admin:root', 'admin:root']);
  assert.equal(denied.allowed, false);
  assert.deepEqual(denied.violatedNegatives, ['admin:root']);
  assert.deepEqual(denied.missingPositives, ['scope:read']);
  assert.deepEqual([...aml.join(['a'], ['a', 'b'])].sort(), ['a', 'b']);

  const dag = new RamifiedRecurrenceDag();
  dag.addEdge('root', 'mid', 2);
  dag.addEdge('mid', 'leaf', 1);
  const ok = dag.verifyStratifiedTermination();
  assert.equal(ok.terminates, true);
  assert.equal(ok.maxDepth, 2);
  assert.deepEqual(ok.topologicalOrder, ['root', 'mid', 'leaf']);

  const unstratified = new RamifiedRecurrenceDag();
  unstratified.addEdge('a', 'b', 1);
  unstratified.addEdge('b', 'c', 1); // r(a)=1 <= r(b)=1 violates strict stratification
  assert.equal(unstratified.verifyStratifiedTermination().terminates, false);

  const cyclic = new RamifiedRecurrenceDag();
  cyclic.addEdge('x', 'y');
  cyclic.addEdge('y', 'x');
  const cycRes = cyclic.verifyStratifiedTermination();
  assert.equal(cycRes.terminates, false);
  assert.deepEqual(cycRes.cycleNodes, ['x', 'y']);

  assert.throws(() => dag.addEdge('', 'leaf'), RangeError);
  assert.throws(() => dag.addEdge('a', 'b', -1), RangeError);
});

// ============================================================================
// LAYER 2 — Conservation & Zero-Loss Physics
// ============================================================================

test('Layer 2.5: CauchyFluxLedger — exact 0n conservation, boundary pairing, rollback, RH jump, and fail-closed checks', () => {
  const ledger = new CauchyFluxLedger();

  // Multi-hop transfers and VirtualDB boundary pairing
  ledger.recordFlux('base_boundary', 'session_delta:acc_1', 50_000n, 'tx_1');
  ledger.recordFlux('session_delta:acc_1', 'session_delta:acc_2', 12_500n, 'tx_2');
  ledger.recordFlux('session_delta:acc_2', 'escrow', 2_500n, 'tx_3');

  assert.equal(ledger.computeNetDivergence(), 0n, 'closed system net divergence must be strictly 0n');
  assert.equal(ledger.getAccountBalance('base_boundary'), -50_000n);
  assert.equal(ledger.getAccountBalance('session_delta:acc_1'), 37_500n);
  assert.equal(ledger.getAccountBalance('session_delta:acc_2'), 10_000n);
  assert.equal(ledger.getAccountBalance('escrow'), 2_500n);

  // Rollback restores exact balances and preserves 0n divergence
  const rb = ledger.rollbackTx('tx_2');
  assert.equal(rb.revertedMicroCents, 12_500n);
  assert.equal(rb.netDivergence, 0n);
  assert.equal(ledger.getAccountBalance('session_delta:acc_1'), 50_000n);
  assert.equal(ledger.getAccountBalance('session_delta:acc_2'), -2_500n);

  // Rankine-Hugoniot jump condition: (rightState - leftState) * shockSpeed === rightFlux - leftFlux
  assert.equal(ledger.verifyRankineHugoniotJump(100n, 150n, 20n, 70n), true); // default shockSpeed = 1n
  assert.equal(ledger.verifyRankineHugoniotJump(10n, 30n, 5n, 45n, 2n), true);
  assert.equal(ledger.verifyRankineHugoniotJump(10n, 30n, 5n, 44n, 2n), false);

  // Fail-closed rejections
  assert.throws(() => ledger.recordFlux('a', 'b', 0n, 'tx_zero'), RangeError);
  assert.throws(() => ledger.recordFlux('a', 'b', -10n, 'tx_neg'), RangeError);
  assert.throws(() => ledger.recordFlux('a', 'b', 10n, 'tx_1'), /duplicate txId/);
  assert.throws(() => ledger.recordFlux('', 'b', 10n, 'tx_empty'), Error);
  assert.throws(() => ledger.rollbackTx('unknown_tx'), /unknown txId/);
  assert.throws(() => ledger.rollbackTx('tx_2'), /already rolled back/);
});

test('Layer 2.6: KPositivityBarrier — alpha validation, cone membership, exact Lie-barrier check, and dimension checks', () => {
  // Cone: x >= 0 and budget - x >= 0  =>  [1, 0]·s >= 0, [-1, 1]·s >= 0
  // With alpha = 1/2: 2 * B(x+dx) >= (2 - 1) * B(x) => B(x+dx) >= B(x)/2
  const barrier = new KPositivityBarrier(
    [
      [1n, 0n],
      [-1n, 1n],
    ],
    1n,
    2n
  );

  const evalInside = barrier.evaluateBarrier([4n, 10n]);
  assert.equal(evalInside.insideCone, true);
  assert.equal(evalInside.minMargin, 4n);
  assert.deepEqual(evalInside.margins, [4n, 6n]);

  assert.equal(barrier.evaluateBarrier([-1n, 10n]).insideCone, false);

  // Transition inside cone AND satisfying Lie-barrier: B(x)=4 -> B(x+dx)=2 (2*2 >= 1*4)
  const okMove = barrier.checkTransition([4n, 10n], [-2n, 0n]);
  assert.equal(okMove.permitted, true);
  assert.deepEqual(okMove.nextState, [2n, 10n]);
  assert.equal(okMove.margin, 2n);

  // Transition STILL inside cone (B(x+dx)=1 >= 0) BUT violating Lie-barrier decay rate (2*1 < 1*4)
  const lieViolation = barrier.checkTransition([4n, 10n], [-3n, 0n]);
  assert.equal(lieViolation.permitted, false);
  assert.equal(lieViolation.margin, 1n);
  assert.equal(lieViolation.violatedRow, 0);

  // Transition exiting cone entirely
  const coneViolation = barrier.checkTransition([4n, 10n], [8n, 0n]);
  assert.equal(coneViolation.permitted, false);
  assert.equal(coneViolation.violatedRow, 1);

  // Constructor & dimension fail-closed RangeError checks
  assert.throws(() => new KPositivityBarrier([], 1n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[]], 1n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n, 2n], [3n]], 1n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n]], 0n, 2n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n]], -1n, 2n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n]], 3n, 2n), RangeError);
  assert.throws(() => barrier.evaluateBarrier([1n]), RangeError);
  assert.throws(() => barrier.checkTransition([1n], [0n, 0n]), RangeError);
  assert.throws(() => barrier.checkTransition([1n, 2n], [0n]), RangeError);
});

test('Layer 2.7: DiscreteCarlemanBound — observability, drift quarantine, and invalid inputs', () => {
  const carleman = new DiscreteCarlemanBound();

  const steady = carleman.evaluateObservability([0.1, 0.12, 0.11, 0.1], 1.0, 0.5);
  assert.equal(steady.observable, true);
  assert.ok(steady.driftBound <= 0.5);

  const spiking = carleman.evaluateObservability([0, 5, -5, 10], 0.5, 1.0);
  assert.equal(spiking.observable, false);
  assert.ok(spiking.driftBound > 1.0);

  assert.deepEqual(carleman.evaluateObservability([]), {
    observable: false,
    weightedEnergy: 0,
    driftBound: Infinity,
  });

  assert.throws(() => carleman.evaluateObservability([NaN]), RangeError);
  assert.throws(() => carleman.evaluateObservability([1], 0, 1), RangeError);
  assert.throws(() => carleman.evaluateObservability([1], 1, -1), RangeError);
});

// ============================================================================
// LAYER 3 — Epistemic Ledger & CRDTs
// ============================================================================

test('Layer 3.8: ConstructiveTriState — tri-state pairs, EpistemicConflictError, Math.min modulus, Kleene ops, and P5 finality', () => {
  const allow = ConstructiveTriState.fromEvidence(true, false, 5);
  const deny = ConstructiveTriState.fromEvidence(false, true, 2);
  const unknown = ConstructiveTriState.fromEvidence(false, false, 4);

  assert.equal(allow.decision, 'ALLOW');
  assert.equal(deny.decision, 'DENY');
  assert.equal(unknown.decision, 'UNKNOWN');

  // Fail-closed EpistemicConflictError on (true, true)
  assert.throws(() => ConstructiveTriState.fromEvidence(true, true), EpistemicConflictError);
  assert.throws(() => ConstructiveTriState.fromEvidence(true, false, -1), RangeError);

  // Kleene 3-valued logic & Math.min modulus preservation
  const allowAndUnknown = allow.and(unknown);
  assert.equal(allowAndUnknown.decision, 'UNKNOWN');
  assert.equal(allowAndUnknown.modulusOfOpenness, 4);

  const allowAndDeny = allow.and(deny);
  assert.equal(allowAndDeny.decision, 'DENY');
  assert.equal(allowAndDeny.modulusOfOpenness, 2);

  const unknownOrAllow = unknown.or(allow);
  assert.equal(unknownOrAllow.decision, 'ALLOW');
  assert.equal(unknownOrAllow.modulusOfOpenness, 4);

  const unknownOrDeny = unknown.or(deny);
  assert.equal(unknownOrDeny.decision, 'UNKNOWN');
  assert.equal(unknownOrDeny.modulusOfOpenness, 2);

  assert.equal(allow.not().decision, 'DENY');
  assert.equal(deny.not().decision, 'ALLOW');
  assert.equal(unknown.not().decision, 'UNKNOWN');
  assert.equal(allow.withModulus(9).modulusOfOpenness, 9);

  // All 6 P5FinalityState mappings
  assert.equal(unknown.toP5Finality('REQUESTED'), 'REQUESTED');
  assert.equal(deny.toP5Finality('REQUESTED'), 'COMPLETED_FAILURE');
  assert.equal(allow.toP5Finality('AUTHORIZED'), 'AUTHORIZED');
  assert.equal(deny.toP5Finality('AUTHORIZED'), 'COMPLETED_FAILURE');
  assert.equal(
    allow.toP5Finality('EXECUTION_STARTED'),
    'EXECUTION_STARTED',
    'EXECUTION_STARTED must never promote ALLOW to COMPLETED_SUCCESS'
  );
  assert.equal(deny.toP5Finality('EXECUTION_STARTED'), 'COMPLETED_FAILURE');
  assert.equal(allow.toP5Finality('COMPLETED'), 'COMPLETED_SUCCESS');
  assert.equal(deny.toP5Finality('COMPLETED'), 'COMPLETED_FAILURE');
  assert.equal(unknown.toP5Finality('COMPLETED'), 'OUTCOME_UNKNOWN');
});

test('Layer 3.9–3.11: ProvabilityModalGate, ScottDomainCrdt, and LrMultisemigroupLedger', () => {
  const modal = new ProvabilityModalGate();
  // Unverified local proof stays E0 even with witnesses/targetConfirmed
  assert.deepEqual(modal.evaluateModalState(false, 3, 2, true), {
    glProvable: false,
    s5Corroborated: false,
    evidenceClass: 'E0',
  });
  assert.deepEqual(modal.evaluateModalState(true, 0, 2, false).evidenceClass, 'E1');
  assert.deepEqual(modal.evaluateModalState(true, 1, 2, true).evidenceClass, 'E2');
  assert.deepEqual(modal.evaluateModalState(true, 2, 2, false), {
    glProvable: true,
    s5Corroborated: true,
    evidenceClass: 'E3',
  });
  // Anti-Löb self-certification check
  assert.throws(() => modal.evaluateModalState(true, 1, 0), RangeError);

  const crdt = new ScottDomainCrdt();
  assert.equal(crdt.isBottom(null), true);
  assert.equal(crdt.isBottom('UNKNOWN'), true);
  assert.equal(crdt.isBottom({ a: 'UNKNOWN' }), true);
  assert.equal(crdt.isBelow('UNKNOWN', { k: 1 }), true);
  assert.equal(crdt.wayBelow({ k: 1 }, { k: 1, m: 2 }), true);
  assert.equal(crdt.wayBelow({ k: 1, __nonCompact: true }, { k: 1, m: 2 }), false);

  const joined = crdt.lub([
    { a: 1, b: 'UNKNOWN' },
    { b: 'ok' },
    null,
  ]);
  assert.deepEqual(joined, { a: 1, b: 'ok' });
  assert.throws(() => crdt.join({ a: 1 }, { a: 2 }), ScottConflictError);
  assert.throws(() => crdt.join([1], { a: 1 }), ScottConflictError);

  const lr = new LrMultisemigroupLedger();
  assert.deepEqual(lr.leftAct('L', 'x'), ['L:x']);
  assert.deepEqual(lr.rightAct('x', 'R'), ['x:R']);
  assert.deepEqual(lr.composeMulti(['b', 'a', 'a'], new Set(['2', '1'])), [
    'a->1',
    'a->2',
    'b->1',
    'b->2',
  ]);
});

// ============================================================================
// LAYER 4 — Routing, Queues & Policy Ceilings
// ============================================================================

test('Layer 4.12–4.16: ParetoCeilingConjugate, LiquidBinWallCrossing, ToricGitStrata, HornDlGuard, BinaryCspHubBound', () => {
  // 12. ParetoCeilingConjugate
  const pareto = new ParetoCeilingConjugate();
  const frontier = pareto.filterAndFrontier(
    [
      { id: 'violates_latency', metrics: [1, 100] }, // exceeds ceiling[1]=50, cannot be rescued by weighted sum
      { id: 'dominated', metrics: [20, 30] },
      { id: 'fast', metrics: [15, 20] },
      { id: 'cheap', metrics: [10, 40] },
    ],
    [25, 50]
  );
  assert.deepEqual(
    frontier.map((c) => c.id),
    ['cheap', 'fast']
  );
  const dual = pareto.conjugateDual([2, 1], frontier);
  assert.equal(dual.selectedId, 'fast');
  assert.equal(dual.optimalValue, 50);
  assert.equal(dual.conjugateValue, -50);
  assert.equal(pareto.conjugateDual([1, 1], []).selectedId, null);

  // 13. LiquidBinWallCrossing
  const liquid = new LiquidBinWallCrossing();
  const allocOk = liquid.allocate(85, 100, [0.5, 0.8, 0.95]);
  assert.equal(allocOk.accepted, true);
  assert.equal(allocOk.activeWallIndex, 1);
  assert.equal(allocOk.backpressure, false);

  const allocOver = liquid.allocate(101, 100, [0.5, 0.8, 0.95]);
  assert.equal(allocOver.accepted, false);
  assert.equal(allocOver.backpressure, true);

  assert.deepEqual(liquid.detectWallCrossing(0.4, 0.85), {
    crossed: true,
    direction: 'UP',
    crossedWalls: [0.5, 0.8],
  });
  assert.deepEqual(liquid.detectWallCrossing(0.9, 0.6), {
    crossed: true,
    direction: 'DOWN',
    crossedWalls: [0.8],
  });

  // 14. ToricGitStrata
  const toric = new ToricGitStrata();
  assert.equal(toric.evaluateStability([2n, -3n], [1n, 2n]).stratum, 'STABLE'); // -4 < 0
  assert.equal(toric.evaluateStability([2n, -2n], [1n, 1n]).stratum, 'SEMISTABLE'); // 0
  assert.equal(toric.evaluateStability([3n, 1n], [1n, 2n]).stratum, 'UNSTABLE'); // 5 > 0
  assert.throws(() => toric.evaluateStability([1n], [1n, 2n]), RangeError);

  // 15. HornDlGuard
  const horn = new HornDlGuard();
  horn.addClause(['HasLease', 'WithinBudget'], 'Authorized');
  horn.addClause(['Authorized', 'Revoked'], 'BOTTOM');
  assert.equal(horn.entails(['HasLease', 'WithinBudget'], 'Authorized'), 'TRUE');
  assert.equal(horn.entails(['HasLease'], 'Authorized'), 'OPEN', 'missing facts must remain OPEN');
  assert.equal(horn.entails(['HasLease', 'WithinBudget', 'Revoked'], 'Authorized'), 'FALSE');

  // 16. BinaryCspHubBound
  const csp = new BinaryCspHubBound();
  const solved = csp.solveBinaryCsp(
    ['A', 'B', 'C'],
    { A: [1, 2], B: [1, 2], C: [2, 3] },
    [
      { varA: 'A', varB: 'B', predicate: (a, b) => a !== b },
      { varA: 'B', varB: 'C', predicate: (b, c) => b < c },
    ],
    2
  );
  assert.equal(solved.arcConsistent, true);
  assert.equal(solved.satisfiable, true);
  assert.equal(solved.hubBoundExceeded, false);
  assert.ok(solved.assignment !== null);
  assert.notEqual(solved.assignment.A, solved.assignment.B);
  assert.ok(solved.assignment.B < solved.assignment.C);

  const hubFail = csp.solveBinaryCsp(
    ['H', 'L1', 'L2'],
    { H: [1], L1: [1, 2], L2: [1, 2] },
    [
      { varA: 'H', varB: 'L1', predicate: (h, l) => h !== l },
      { varA: 'H', varB: 'L2', predicate: (h, l) => h !== l },
    ],
    1
  );
  assert.equal(hubFail.hubBoundExceeded, true);
  assert.equal(hubFail.satisfiable, false);
});

// ============================================================================
// LAYER 5 — Compression, Hardware & Telemetry
// ============================================================================

test('Layer 5.17: SternBrocotRational — exact GCD, arithmetic, mediant, Stern-Brocot paths, decimal parsing & truncation', () => {
  const half = new SternBrocotRational(2n, 4n);
  assert.equal(half.numerator, 1n);
  assert.equal(half.denominator, 2n);

  const negSignNorm = new SternBrocotRational(3n, -6n);
  assert.equal(negSignNorm.numerator, -1n);
  assert.equal(negSignNorm.denominator, 2n);

  assert.throws(() => new SternBrocotRational(1n, 0n), RangeError);
  assert.throws(() => new SternBrocotRational(NaN, 1), RangeError);

  const third = new SternBrocotRational(1n, 3n);
  assert.equal(half.add(third).toString(), '5/6');
  assert.equal(half.sub(third).toString(), '1/6');
  assert.equal(half.mul(third).toString(), '1/6');
  assert.equal(half.div(third).toString(), '3/2');
  assert.equal(half.mediant(third).toString(), '2/5');
  assert.equal(half.compare(third), 1);
  assert.throws(() => half.div(new SternBrocotRational(0n, 1n)), RangeError);

  // Stern-Brocot path roundtrip
  const fiveSevenths = new SternBrocotRational(5n, 7n);
  const path = fiveSevenths.toSternBrocotPath();
  assert.equal(SternBrocotRational.fromSternBrocotPath(path).equals(fiveSevenths), true);

  // Decimal parsing & fail-closed rejections
  assert.equal(SternBrocotRational.fromDecimalString('12.34').toString(), '617/50');
  assert.equal(SternBrocotRational.fromDecimalString('-0.25').toString(), '-1/4');
  assert.equal(SternBrocotRational.fromDecimalString('0.00').toString(), '0');

  for (const bad of ['NaN', 'Infinity', '-Infinity', '1e-4', '2E3', '-0', '-0.00', '', 'abc']) {
    assert.throws(
      () => SternBrocotRational.fromDecimalString(bad),
      RangeError,
      `must reject invalid decimal '${bad}'`
    );
  }

  // Deterministic truncation toward zero (never rounding up)
  assert.equal(new SternBrocotRational(2n, 3n).toDecimalString(2), '0.66');
  assert.equal(new SternBrocotRational(-2n, 3n).toDecimalString(2), '-0.66');
  assert.equal(new SternBrocotRational(19n, 10n).toDecimalString(0), '1');
  assert.throws(() => half.toDecimalString(-1), RangeError);
});

test('Layer 5.18: HopfMultiIndex — hash-consing, coproduct, DAG compression, deterministic digest, and fail-closed checks', () => {
  const hopf = new HopfMultiIndex();
  const leafA1 = hopf.intern('leaf', [], 'hA');
  const leafA2 = hopf.intern('leaf', [], 'hA');
  assert.equal(leafA1, leafA2, 'identical structure must hash-cons to same nodeId');

  const leafB = hopf.intern('leaf', [], 'hB');
  const sub = hopf.intern('pair', [leafA1, leafB], 'hPair');
  // Shared subtrees inside diamond DAG
  const root = hopf.intern('root', [sub, sub], 'hRoot');

  const stats = hopf.compressDag(root);
  assert.equal(stats.uniqueNodes, 4); // root, sub, leafA, leafB
  assert.equal(stats.expandedTreeNodes, 7); // 1 + (1+2) + (1+2)
  assert.ok(stats.compressionRatio > 1);
  assert.equal(stats.merkleRoot.length, 64);

  // Determinism across fresh instance
  const hopf2 = new HopfMultiIndex();
  const a2 = hopf2.intern('leaf', [], 'hA');
  const b2 = hopf2.intern('leaf', [], 'hB');
  const sub2 = hopf2.intern('pair', [a2, b2], 'hPair');
  const root2 = hopf2.intern('root', [sub2, sub2], 'hRoot');
  assert.equal(hopf2.compressDag(root2).merkleRoot, stats.merkleRoot);

  // Coproduct contains uncut term + cuts
  const cop = hopf.coproduct(sub);
  assert.ok(cop.some((t) => t.leftRootId === sub && t.rightRootIds.length === 0));
  assert.ok(cop.some((t) => t.rightRootIds.includes(leafA1)));
  assert.ok(cop.some((t) => t.rightRootIds.includes(leafB)));

  // Fail-closed RangeError checks
  assert.throws(() => hopf.intern('', []), RangeError);
  assert.throws(() => hopf.intern('bad', [999]), RangeError);
  assert.throws(() => hopf.getNode(-1), RangeError);
  assert.throws(() => hopf.coproduct(999), RangeError);
  assert.throws(() => hopf.compressDag(999), RangeError);
});

test('Layer 5.19–5.23: CatalyticLogspaceScratch, CliffordSpinorLut, SlNSpiderRewriter, KalmanControllabilityMonitor, ErgodicSumsetBurstDetector', () => {
  // 19. CatalyticLogspaceScratch
  const scratch = new CatalyticLogspaceScratch(64);
  const { result, restoredClean } = scratch.borrow(32, (view) => {
    assert.equal(view.every((b) => b === 0), true, 'borrowed scratch view must start clean');
    view.fill(0xab);
    return view[0] + view[31];
  });
  assert.equal(result, 0xab * 2);
  assert.equal(restoredClean, true);

  // Reentrant borrow rejected fail-closed; exception inside borrow still restores buffer
  assert.throws(
    () =>
      scratch.borrow(8, () => {
        scratch.borrow(4, () => 1);
      }),
    /CATALYTIC_SCRATCH_IN_USE/
  );
  assert.throws(
    () =>
      scratch.borrow(16, (view) => {
        view.fill(0xff);
        throw new Error('BOOM');
      }),
    /BOOM/
  );
  assert.equal(scratch.borrow(16, (view) => view.every((b) => b === 0)).restoredClean, true);

  // 20. CliffordSpinorLut
  const clifford = new CliffordSpinorLut();
  const e1e2 = clifford.multiplyBlades(1, 2);
  const e2e1 = clifford.multiplyBlades(2, 1);
  assert.deepEqual(e1e2, { blade: 3, sign: 1 });
  assert.deepEqual(e2e1, { blade: 3, sign: -1 });
  assert.deepEqual(clifford.multiplyBlades(1, 1), { blade: 0, sign: 1 });

  // 90-degree rotation in xy-plane via rotor cos(45) - sin(45) e12
  const s = Math.SQRT1_2;
  const rotated = clifford.applyRotor([s, -s, 0, 0], [1, 0, 0]);
  assert.ok(Math.abs(rotated[0]) < 1e-9);
  assert.ok(Math.abs(rotated[1] - 1) < 1e-9);
  assert.ok(Math.abs(rotated[2]) < 1e-9);

  // 21. SlNSpiderRewriter
  const rewriter = new SlNSpiderRewriter();
  const fused = rewriter.fuseSpiders({
    nodes: [
      { id: 'n1', color: 'Z', rank: 2, phase: 0.5 },
      { id: 'n2', color: 'Z', rank: 2, phase: 1.0 },
      { id: 'n3', color: 'X', rank: 2, phase: 0.25 },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
    ],
  });
  assert.equal(fused.nodes.length, 2);
  assert.equal(fused.nodes.find((n) => n.id === 'n1')?.phase, 1.5);
  assert.deepEqual(fused.edges, [{ from: 'n1', to: 'n3' }]);

  const reduced = rewriter.reduceBigons({
    nodes: [
      { id: 'a', color: 'Z', rank: 2 },
      { id: 'b', color: 'X', rank: 2 },
    ],
    edges: [
      { from: 'a', to: 'a' },
      { from: 'a', to: 'b' },
      { from: 'b', to: 'a' },
    ],
  });
  assert.equal(reduced.edges.length, 1);

  // 22. KalmanControllabilityMonitor
  const kalman = new KalmanControllabilityMonitor(0.01, 0.1, 0, 1, 3.0);
  const normal = kalman.predictAndUpdate(0.1, 0);
  assert.equal(normal.anomalyDetected, false);
  const spike = kalman.predictAndUpdate(50.0, 0);
  assert.equal(spike.anomalyDetected, true);

  const ctrlOk = kalman.checkControllability(
    [
      [0, 1],
      [-2, -3],
    ],
    [[0], [1]]
  );
  assert.equal(ctrlOk.controllable, true);
  assert.equal(ctrlOk.rank, 2);

  const ctrlBad = kalman.checkControllability(
    [
      [1, 0],
      [0, 2],
    ],
    [[1], [0]]
  );
  assert.equal(ctrlBad.controllable, false);
  assert.equal(ctrlBad.rank, 1);

  // 23. ErgodicSumsetBurstDetector
  const burst = new ErgodicSumsetBurstDetector(32, 2.5, 4);
  assert.equal(burst.analyzeSumset().burstDetected, false);
  for (let i = 0; i < 4; i++) {
    burst.recordEvent(100);
  }
  assert.equal(burst.analyzeSumset().burstDetected, true, 'concentrated bucket flood must trigger burst');

  const expansionBurst = new ErgodicSumsetBurstDetector(32, 2.5, 100);
  for (const v of [1, 10, 100, 1000, 10000]) {
    expansionBurst.recordEvent(v);
  }
  const expStats = expansionBurst.analyzeSumset();
  assert.ok(expStats.doublingConstant >= 2.5);
  assert.equal(expStats.burstDetected, true);
  assert.throws(() => expansionBurst.recordEvent(Infinity), RangeError);
});
