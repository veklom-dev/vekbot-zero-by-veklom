/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * GATE 2 ADVERSARIAL & BOUNDARY PROBE SUITE (teamwork_challenger)
 * Covers:
 *  1. All 23 primitive classes in runtime/primitives/ (boundary, differential, property, stress)
 *  2. CappoPipelineEngine + runtime/cappo/eee.ts (concurrency, attenuation, fan-in, HR-001..HR-013)
 *  3. VirtualDBDeltaStore, SpendClampEngine, LockerPhycerProxy, VeklomMcpServer
 *  4. veklom-FRONTEND/lib/cos/ (p5-finality, evidence-assurance, vertical-slice-truth, proof)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import {
  DrcSemigroupComposer,
  KillingWordDetector,
  AmlCapabilityLattice,
  RamifiedRecurrenceDag,
  CauchyFluxLedger,
  KPositivityBarrier,
  DiscreteCarlemanBound,
  ConstructiveTriState,
  ProvabilityModalGate,
  ScottDomainCrdt,
  LrMultisemigroupLedger,
  EpistemicConflictError,
  ScottConflictError,
  ParetoCeilingConjugate,
  LiquidBinWallCrossing,
  ToricGitStrata,
  HornDlGuard,
  BinaryCspHubBound,
  SternBrocotRational,
  HopfMultiIndex,
  CatalyticLogspaceScratch,
  CliffordSpinorLut,
  SlNSpiderRewriter,
  KalmanControllabilityMonitor,
  ErgodicSumsetBurstDetector,
  type CapabilityMorphism,
} from '../primitives/index.ts';
import {
  buildEeeEnvelope,
  computeEeeHash,
  OfflineEeeKeyResolver,
  rejectEnvelopeAsAuthority,
  verifyEeeEnvelope,
  aggregateEeeConformance,
  EeeAuthorityError,
  type EeeDetachedValidatorAttestation,
} from '../cappo/eee.ts';
import { CappoPipelineEngine } from '../cappo/pipeline.ts';
import { VirtualDBDeltaStore } from '../virtualdb/delta_store.ts';
import { VirtualDBResetEngine } from '../virtualdb/reset_engine.ts';
import { LockerPhycerVault } from '../lockerphycer/vault.ts';
import { LockerPhycerProxy } from '../lockerphycer/proxy.ts';
import { GnomLedger } from '../gnomledger/log.ts';
import { SpendClampEngine, sanitizeConsequenceAmount, ConsequenceInvariantError } from '../../core/invariants/spend_clamp.ts';
import { generateEd25519KeyPair, signCanonical } from '../../core/crypto/signatures.ts';
import { CapabilityLease, FreshJoinAuthorization } from '../../core/types/capability.ts';
import { VeklomMcpServer } from '../mcp/server.ts';
import { EstopQuorumController } from '../../vchip/quorum/estop.ts';

// Frontend COS truth modules (zero Next/React dependencies)
import { deriveP5Finality } from '../../../Veklom-Sovereign-Capability-OS-Complete-Website-2026-09-01/veklom-FRONTEND/lib/cos/p5-finality.ts';
import {
  assessPayloadEvidenceAssurance,
  deriveEvidenceAssuranceClass,
} from '../../../Veklom-Sovereign-Capability-OS-Complete-Website-2026-09-01/veklom-FRONTEND/lib/cos/evidence-assurance.ts';
import {
  evaluateExecutionTruth,
  proofRecordStatus,
} from '../../../Veklom-Sovereign-Capability-OS-Complete-Website-2026-09-01/veklom-FRONTEND/lib/cos/vertical-slice-truth.ts';
import {
  classifyPayload,
  deriveProofStatus,
  deriveEvidenceProofSummary,
} from '../../../Veklom-Sovereign-Capability-OS-Complete-Website-2026-09-01/veklom-FRONTEND/lib/cos/proof.ts';

const ADV_VDB_DIR = './.adv_test_virtualdb';
const ADV_LEDGER_DIR = './.adv_test_gnomledger';

function cleanAdvDirs(): void {
  if (existsSync(ADV_VDB_DIR)) rmSync(ADV_VDB_DIR, { recursive: true, force: true });
  if (existsSync(ADV_LEDGER_DIR)) rmSync(ADV_LEDGER_DIR, { recursive: true, force: true });
}

test.after(() => {
  cleanAdvDirs();
});

function makeSignedLease(
  overrides: Partial<CapabilityLease>,
  keyPair = generateEd25519KeyPair()
): { lease: CapabilityLease; keyPair: ReturnType<typeof generateEd25519KeyPair> } {
  const now = Date.now();
  const lease: CapabilityLease = {
    leaseId: `lease_adv_${Math.random().toString(36).slice(2, 10)}`,
    epochNonce: '1',
    scope: 'db:read,db:mutation',
    maxSpendMicroCents: '1000000', // $1.00
    validAfter: now - 10_000,
    validUntil: now + 60_000,
    rootHash: '0'.repeat(64),
    issuerPublicKey: keyPair.publicKeyHex,
    ...overrides,
  };
  delete lease.signature;
  lease.signature = signCanonical(lease, keyPair.privateKeyObject);
  return { lease, keyPair };
}

// ============================================================================
// 1. PRIMITIVES: Boundary, Differential, Property & Stress Probes (23 classes)
// ============================================================================

test('Challenger 1.1: SternBrocotRational — malformed decimals, 1n/0n, negative scale, mediant ordering', () => {
  for (const bad of ['-0.00', '-0', '-0.0', '1e5', '1e-5', '1E0', 'NaN', 'Infinity', '-Infinity', '', '  ', '1.2.3', '--1']) {
    assert.throws(() => SternBrocotRational.fromDecimalString(bad), RangeError, `Should reject '${bad}'`);
  }
  assert.throws(() => new SternBrocotRational(1n, 0n), RangeError);
  assert.throws(() => new SternBrocotRational(0n, 0n), RangeError);
  assert.throws(() => new SternBrocotRational(1, -0), RangeError);
  assert.throws(() => new SternBrocotRational(1.5, 1), RangeError);
  assert.throws(() => new SternBrocotRational(Infinity, 1), RangeError);

  const r = new SternBrocotRational(2n, 3n);
  assert.throws(() => r.toDecimalString(-1), RangeError);
  assert.throws(() => r.toDecimalString(0.5), RangeError);
  assert.throws(() => r.toDecimalString(NaN), RangeError);
  assert.throws(() => new SternBrocotRational(0n, 1n).toSternBrocotPath(), RangeError);
  assert.throws(() => new SternBrocotRational(-1n, 2n).toSternBrocotPath(), RangeError);
  assert.throws(() => SternBrocotRational.fromSternBrocotPath('LRX'), RangeError);

  // Mediant ordering property: for a < b, a < mediant(a, b) < b
  const pairs: Array<[SternBrocotRational, SternBrocotRational]> = [
    [new SternBrocotRational(-3n, 2n), new SternBrocotRational(-1n, 3n)],
    [new SternBrocotRational(-1n, 2n), new SternBrocotRational(1n, 2n)],
    [new SternBrocotRational(1n, 7n), new SternBrocotRational(2n, 5n)],
  ];
  for (const [a, b] of pairs) {
    const m = a.mediant(b);
    assert.equal(a.compare(m), -1);
    assert.equal(m.compare(b), -1);
  }
  // Exact zero numerator normalization with negative denominator
  const zeroNorm = new SternBrocotRational(0n, -99n);
  assert.equal(zeroNorm.numerator, 0n);
  assert.equal(zeroNorm.denominator, 1n);
});

test('Challenger 1.2: CauchyFluxLedger — zero/negative flux, double rollback, RH jump, stress, self-transfer conservation', () => {
  const ledger = new CauchyFluxLedger();
  assert.throws(() => ledger.recordFlux('a', 'b', 0n, 'tx0'), RangeError);
  assert.throws(() => ledger.recordFlux('a', 'b', -5n, 'txneg'), RangeError);
  assert.throws(() => ledger.rollbackTx('missing'), Error);

  ledger.recordFlux('a', 'b', 100n, 'tx1');
  assert.throws(() => ledger.recordFlux('a', 'b', 100n, 'tx1'), Error);
  ledger.rollbackTx('tx1');
  assert.throws(() => ledger.rollbackTx('tx1'), Error, 'double rollback must fail closed');
  assert.equal(ledger.computeNetDivergence(), 0n);

  // Rankine-Hugoniot jump mismatch
  assert.equal(ledger.verifyRankineHugoniotJump(10n, 20n, 0n, 10n, 1n), true);
  assert.equal(ledger.verifyRankineHugoniotJump(10n, 20n, 0n, 11n, 1n), false);
  assert.equal(ledger.verifyRankineHugoniotJump(10n, 20n, 0n, 20n, 2n), true);

  // Stress 2,000 interleaved flux + partial rollbacks
  const txIds: string[] = [];
  for (let i = 0; i < 2000; i++) {
    const id = `stress_${i}`;
    ledger.recordFlux(`acct_${i % 7}`, `acct_${(i + 1) % 7}`, BigInt(i + 1), id);
    txIds.push(id);
    if (i % 5 === 0) {
      ledger.rollbackTx(id);
    }
  }
  assert.equal(ledger.computeNetDivergence(), 0n);

  // Adversarial self-transfer probe: fromAccount === toAccount must NOT break ΔC ≡ 0!
  const selfLedger = new CauchyFluxLedger();
  let selfThrew = false;
  try {
    selfLedger.recordFlux('same_acct', 'same_acct', 500n, 'tx_self');
  } catch {
    selfThrew = true;
  }
  if (!selfThrew) {
    assert.equal(
      selfLedger.computeNetDivergence(),
      0n,
      'BUG: CauchyFluxLedger.recordFlux(a, a, amount) violated conservation ΔC === 0n!'
    );
  }
});

test('Challenger 1.3: KPositivityBarrier — alpha bounds, dimension mismatch, exact Lie-cone boundary', () => {
  assert.throws(() => new KPositivityBarrier([[1n]], 2n, 1n), RangeError, 'alphaNum > alphaDen');
  assert.throws(() => new KPositivityBarrier([[1n]], 0n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n]], 1n, -1n), RangeError);
  assert.throws(() => new KPositivityBarrier([], 1n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[]], 1n, 1n), RangeError);
  assert.throws(() => new KPositivityBarrier([[1n, 2n], [3n]], 1n, 1n), RangeError);

  // alpha = 1/3 => 3 * B(x+dx) >= 2 * B(x)
  const b = new KPositivityBarrier([[1n, 0n], [0n, 1n]], 1n, 3n);
  assert.throws(() => b.evaluateBarrier([1n]), RangeError);
  assert.throws(() => b.checkTransition([1n], [0n, 0n]), RangeError);
  assert.throws(() => b.checkTransition([1n, 1n], [0n]), RangeError);

  // Exact equality at boundary: B([6, 10]) = 6; B([4, 10]) = 4 => 3*4=12 >= 2*6=12 => permitted
  assert.equal(b.checkTransition([6n, 10n], [-2n, 0n]).permitted, true);
  // 1 unit tighter: B([3, 10]) = 3 => 3*3=9 < 12 => denied even though inside cone!
  const boundaryFail = b.checkTransition([6n, 10n], [-3n, 0n]);
  assert.equal(boundaryFail.permitted, false);
  assert.equal(boundaryFail.margin, 3n);
});

test('Challenger 1.4: DrcSemigroupComposer — property-based associativity + flag widening impossibility', () => {
  const composer = new DrcSemigroupComposer();
  const universe = ['s0', 's1', 's2', 's3'];

  // Deterministic PRNG for property testing
  let seed = 0x12345678;
  const nextInt = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };

  const makeRandMorphism = (id: string, withStep: boolean): CapabilityMorphism<string> => {
    const dom = new Set<string>();
    const ran = new Set<string>();
    for (const u of universe) {
      if (nextInt(2) === 1) dom.add(u);
      if (nextInt(2) === 1) ran.add(u);
    }
    const mapArr = [universe[nextInt(4)], universe[nextInt(4)], universe[nextInt(4)], universe[nextInt(4)]];
    return {
      id,
      domain: dom,
      range: ran,
      maxSpendMicroCents: BigInt(nextInt(1000) + 1),
      flags: nextInt(256),
      ...(withStep ? { step: (s: string) => mapArr[universe.indexOf(s)] ?? s } : {}),
    };
  };

  for (let i = 0; i < 200; i++) {
    const a = makeRandMorphism('a', nextInt(2) === 1);
    const b = makeRandMorphism('b', nextInt(2) === 1);
    const c = makeRandMorphism('c', nextInt(2) === 1);
    assert.equal(
      composer.verifyAssociativity(a, b, c),
      true,
      `Associativity failed on trial ${i}`
    );

    const ab = composer.compose(a, b);
    if (ab.ok) {
      assert.equal(ab.morphism.flags & ~a.flags, 0, 'flags cannot widen beyond first');
      assert.equal(ab.morphism.flags & ~b.flags, 0, 'flags cannot widen beyond second');
      assert.ok(ab.morphism.maxSpendMicroCents <= a.maxSpendMicroCents);
      assert.ok(ab.morphism.maxSpendMicroCents <= b.maxSpendMicroCents);
    }
  }
});

test('Challenger 1.5: KillingWordDetector — bounds, 4k^2-3k witness, and large-state cap probe', () => {
  assert.throws(() => new KillingWordDetector(-1, 2, [], new Set()), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, [[0, 1], [0, 1]], new Set([0]), 2), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, [[0, 1], [0]], new Set()), RangeError);
  assert.throws(() => new KillingWordDetector(2, 2, [[0, 1], [0, -1]], new Set()), RangeError);

  const d = new KillingWordDetector(3, 2, [[1, 0], [2, 0], [2, 2]], new Set([2]), 0);
  assert.throws(() => d.step(3, 0), RangeError);
  assert.throws(() => d.step(0, -1), RangeError);
  assert.throws(() => d.scanWord([0, 2]), RangeError);
  assert.equal(d.findMinimalKillingWord(1), null);
  assert.deepEqual(d.findMinimalKillingWord(2), [0, 0]);
  assert.equal(d.isPrefixKilling([0, 0, 1]), true);

  // Sync killing word with k=2 forbidden states (bound 4*4 - 6 + 1 = 11)
  const sync = new KillingWordDetector(
    5,
    2,
    [
      [1, 0],
      [2, 0],
      [3, 0],
      [3, 3],
      [4, 4],
    ],
    new Set([3, 4]),
    0
  );
  const kw = sync.findMinimalKillingWord();
  assert.ok(kw !== null && kw.length <= 4 * 2 * 2 - 3 * 2 + 1);
  assert.deepEqual(kw, [0, 0, 0]);
});

test('Challenger 1.6: ConstructiveTriState, ProvabilityModalGate, ScottDomainCrdt, LrMultisemigroupLedger, Aml, RamifiedDag', () => {
  assert.throws(() => ConstructiveTriState.fromEvidence(true, true), EpistemicConflictError);
  assert.throws(() => ConstructiveTriState.fromEvidence(true, false, -1), RangeError);
  assert.throws(() => ConstructiveTriState.fromEvidence(true, false, 1.5), RangeError);

  const allow = ConstructiveTriState.fromEvidence(true, false, 3);
  assert.equal(allow.toP5Finality('EXECUTION_STARTED'), 'EXECUTION_STARTED');
  assert.equal(allow.toP5Finality('AUTHORIZED'), 'AUTHORIZED');
  assert.equal(allow.toP5Finality('REQUESTED'), 'REQUESTED');
  assert.equal(allow.toP5Finality('COMPLETED'), 'COMPLETED_SUCCESS');

  const unk = ConstructiveTriState.fromEvidence(false, false, 1);
  assert.equal(unk.toP5Finality('COMPLETED'), 'OUTCOME_UNKNOWN');
  assert.equal(allow.and(unk).modulusOfOpenness, 1);

  const modal = new ProvabilityModalGate();
  assert.equal(modal.evaluateModalState(false, 10, 2, true).evidenceClass, 'E0');
  assert.throws(() => modal.evaluateModalState(true, -1, 1), RangeError);
  assert.throws(() => modal.evaluateModalState(true, 1, 0), RangeError);

  const crdt = new ScottDomainCrdt();
  assert.equal(crdt.wayBelow(Infinity, Infinity), false);
  assert.equal(crdt.wayBelow({ a: 1, __nonCompact: true }, { a: 1, b: 2 }), false);
  assert.equal(crdt.wayBelow({ a: 1 }, { a: 1, b: 2 }), true);
  assert.throws(() => crdt.join('allow', 'deny'), ScottConflictError);
  assert.throws(() => crdt.join({ x: [1] }, { x: { a: 1 } }), ScottConflictError);
  const cyclicObj: Record<string, any> = {};
  cyclicObj.self = cyclicObj;
  assert.equal(crdt.isBottom(cyclicObj), false);
  assert.equal(crdt.isCompact(cyclicObj), false);

  // ScottDomainCrdt join idempotence / deduplication axiom on duplicate compact elements
  assert.deepEqual(crdt.join(['x'], ['x', 'x']), ['x']);
  assert.equal(crdt.isBelow(['x', 'x'], ['x']), true);
  assert.equal(crdt.isBelow(['x'], ['x', 'x']), true);
  assert.deepEqual(crdt.join(['x', 'UNKNOWN'], ['x', null]), ['x']);

  const lr = new LrMultisemigroupLedger();
  assert.deepEqual(
    lr.composeMulti(['z', 'a', 'z'], ['2', '1']),
    lr.composeMulti(new Set(['a', 'z']), new Set(['1', '2']))
  );

  const aml = new AmlCapabilityLattice();
  aml.addPositiveRule(['p1', '']);
  aml.addNegativeConstraint(['n1']);
  assert.equal(aml.evaluate(['p1', 'n1']).allowed, false);

  const dag = new RamifiedRecurrenceDag();
  dag.addEdge('a', 'a');
  assert.equal(dag.verifyStratifiedTermination().terminates, false);
});

test('Challenger 1.7: HopfMultiIndex, CatalyticLogspaceScratch, Layer 4 & Layer 5 remaining primitives', () => {
  const h1 = new HopfMultiIndex();
  assert.throws(() => h1.intern('bad', [-1]), RangeError);
  assert.throws(() => h1.intern('bad', [0]), RangeError);
  assert.throws(() => h1.getNode(0), RangeError);
  assert.throws(() => h1.coproduct(0), RangeError);
  assert.throws(() => h1.compressDag(0), RangeError);

  const n0 = h1.intern('n0', [], 'p0');
  const n1 = h1.intern('n1', [n0, n0], 'p1');
  const h2 = new HopfMultiIndex();
  const m0 = h2.intern('n0', [], 'p0');
  const m1 = h2.intern('n1', [m0, m0], 'p1');
  assert.equal(h1.compressDag(n1).merkleRoot, h2.compressDag(m1).merkleRoot);
  assert.equal(h1.compressDag(n1).uniqueNodes, 2);
  assert.equal(h1.compressDag(n1).expandedTreeNodes, 3);

  // NUL-byte canonicalKey separation: ('a\0b', 'c') must NOT collide with ('a', 'b\0c')
  const nulA = h1.intern('a\0b', [], 'c');
  const nulB = h1.intern('a', [], 'b\0c');
  assert.notEqual(nulA, nulB, 'HopfMultiIndex must separate NUL-byte boundaries in canonicalKey');

  const scratch = new CatalyticLogspaceScratch(128);
  assert.throws(() => scratch.borrow(-1, () => 0), RangeError);
  assert.throws(() => scratch.borrow(129, () => 0), RangeError);
  assert.throws(() => {
    scratch.borrow(64, (v) => {
      v.fill(0x55);
      throw new Error('ERR_IN_BORROW');
    });
  }, /ERR_IN_BORROW/);
  // Next borrow must still start 100% zeroed and restore cleanly
  const checkClean = scratch.borrow(64, (v) => v.every((b) => b === 0));
  assert.equal(checkClean.result, true);
  assert.equal(checkClean.restoredClean, true);

  // ParetoCeilingConjugate hard-ceiling non-tradeoff
  const pareto = new ParetoCeilingConjugate();
  const frontier = pareto.filterAndFrontier(
    [
      { id: 'over_ceiling', metrics: [0.0001, 51] },
      { id: 'feasible', metrics: [10, 50] },
    ],
    [100, 50]
  );
  assert.deepEqual(frontier.map((c) => c.id), ['feasible']);
  assert.equal(pareto.conjugateDual([1_000_000, 1], frontier).selectedId, 'feasible');
  assert.throws(() => pareto.filterAndFrontier([], []), RangeError);
  assert.throws(() => pareto.conjugateDual([-1], frontier), RangeError);

  // Remaining classes quick boundary checks
  assert.throws(() => new DiscreteCarlemanBound().evaluateObservability([1, NaN]), RangeError);
  assert.throws(() => new LiquidBinWallCrossing().allocate(-1, 10, [0.5]), RangeError);
  assert.throws(() => new ToricGitStrata().evaluateStability([], []), RangeError);
  const horn = new HornDlGuard();
  horn.addClause(['A', 'B'], 'C');
  assert.equal(horn.entails(['A'], 'C'), 'OPEN');
  const csp = new BinaryCspHubBound();
  assert.equal(
    csp.solveBinaryCsp(['X', 'Y'], { X: [1], Y: [1] }, [{ varA: 'X', varB: 'Y', predicate: (a, b) => a !== b }]).satisfiable,
    false
  );
  const cl = new CliffordSpinorLut();
  assert.throws(() => cl.multiplyBlades(8, 0), RangeError);
  assert.equal(cl.multiplyBlades(4, 4).sign, 1);
  const spider = new SlNSpiderRewriter();
  assert.equal(
    spider.reduceBigons({ nodes: [{ id: 'a', color: 'Z', rank: 1 }], edges: [{ from: 'a', to: 'a' }] }).edges.length,
    0
  );
  assert.throws(() => new KalmanControllabilityMonitor().checkControllability([[1]], []), RangeError);
  assert.throws(() => new ErgodicSumsetBurstDetector().recordEvent(NaN), RangeError);
});

// ============================================================================
// 2. CAPPO PIPELINE & EEE v0.1.1 ADVERSARIAL PROBES
// ============================================================================

test('Challenger 2.1: CappoPipelineEngine — concurrent async executeOperation race & mutex serialization', async () => {
  cleanAdvDirs();
  const vdb = new VirtualDBDeltaStore(ADV_VDB_DIR);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(ADV_LEDGER_DIR);
  const clamp = new SpendClampEngine(1000);
  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);

  const { lease } = makeSignedLease({ rootHash: vdb.getBaseHash(), epochNonce: '1' });

  // Fire 8 concurrent calls with the SAME single-use lease
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, idx) =>
      cappo.executeOperation(
        `agent_${idx}`,
        'DB_MUTATION',
        'accounts',
        { table: 'accounts', operation: 'INSERT', key: `acc_race_${idx}`, balance_cents: 100 },
        lease
      )
    )
  );

  const committed = results.filter((r) => r.receipt.status === 'COMMITTED');
  const replays = results.filter((r) => r.receipt.status === 'REVERTED_FAIL_CLOSED');
  assert.equal(committed.length, 1, 'Exactly one concurrent call may burn the single-use lease');
  assert.equal(replays.length, 7, 'All 7 concurrent duplicates must fail closed');
  assert.equal(cappo.getBurnedLeaseCount(), 1);
  assert.equal(vdb.getFluxDivergence(), 0n);

  const audit = ledger.verifyChainIntegrity();
  assert.equal(audit.isValid, true);
  assert.equal(audit.checkedCount, 8);

  // Fire 5 concurrent calls with distinct sequential leases
  const kp = generateEd25519KeyPair();
  const seqLeases = Array.from({ length: 5 }, (_, i) =>
    makeSignedLease({ leaseId: `seq_${i}`, epochNonce: String(i + 2), rootHash: vdb.getBaseHash() }, kp).lease
  );
  const seqResults = await Promise.all(
    seqLeases.map((l, i) =>
      cappo.executeOperation(
        'agent_seq',
        'DB_MUTATION',
        'accounts',
        { table: 'accounts', operation: 'INSERT', key: `acc_seq_${i}`, balance_cents: 50 },
        l
      )
    )
  );
  assert.equal(seqResults.every((r) => r.receipt.status === 'COMMITTED'), true);
  assert.equal(ledger.verifyChainIntegrity().isValid, true);
  vdb.close();
});

test('Challenger 2.2: CappoPipelineEngine — single-parent attenuation tampering & fan-in join bypass probes', async () => {
  cleanAdvDirs();
  const vdb = new VirtualDBDeltaStore(ADV_VDB_DIR);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(ADV_LEDGER_DIR);
  const clamp = new SpendClampEngine(1000);
  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);

  const rootKp = generateEd25519KeyPair();
  const childKp = generateEd25519KeyPair();
  const now = Date.now();

  const { lease: parent } = makeSignedLease(
    {
      leaseId: 'parent_1',
      epochNonce: '1',
      scope: 'db:read,db:mutation',
      maxSpendMicroCents: '5000000',
      validAfter: now - 5000,
      validUntil: now + 30000,
      delegationDepth: 0,
      rootHash: vdb.getBaseHash(),
    },
    rootKp
  );

  // 1. Spend widening
  const { lease: spendWidened } = makeSignedLease(
    {
      leaseId: 'child_spend_wide',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '5000001',
      validAfter: now - 1000,
      validUntil: now + 10000,
      delegationDepth: 1,
      parentLease: parent,
      rootHash: vdb.getBaseHash(),
    },
    childKp
  );
  const r1 = await cappo.executeOperation('a', 'DB_MUTATION', 'accounts', {}, spendWidened);
  assert.equal(r1.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r1.stagePath[1].details, /DELEGATION_SPEND_WIDENED/);

  // 2. Scope widening
  const { lease: scopeWidened } = makeSignedLease(
    {
      leaseId: 'child_scope_wide',
      epochNonce: '1',
      scope: 'db:admin',
      maxSpendMicroCents: '1000000',
      validAfter: now - 1000,
      validUntil: now + 10000,
      delegationDepth: 1,
      parentLease: parent,
      rootHash: vdb.getBaseHash(),
    },
    childKp
  );
  const r2 = await cappo.executeOperation('a', 'DB_MUTATION', 'accounts', {}, scopeWidened);
  assert.equal(r2.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r2.stagePath[1].details, /DELEGATION_SCOPE_WIDENED/);

  // 3. Time-window widening
  const { lease: timeWidened } = makeSignedLease(
    {
      leaseId: 'child_time_wide',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '1000000',
      validAfter: now - 1000,
      validUntil: now + 60000,
      delegationDepth: 1,
      parentLease: parent,
      rootHash: vdb.getBaseHash(),
    },
    childKp
  );
  const r3 = await cappo.executeOperation('a', 'DB_MUTATION', 'accounts', {}, timeWidened);
  assert.equal(r3.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r3.stagePath[1].details, /DELEGATION_TIME_WINDOW_WIDENED/);

  // 4. Parent signature tampering
  const tamperedParent: CapabilityLease = { ...parent, maxSpendMicroCents: '99999999' };
  const { lease: badParentChild } = makeSignedLease(
    {
      leaseId: 'child_tampered_parent',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '1000000',
      validAfter: now - 1000,
      validUntil: now + 10000,
      delegationDepth: 1,
      parentLease: tamperedParent,
      rootHash: vdb.getBaseHash(),
    },
    childKp
  );
  const r4 = await cappo.executeOperation('a', 'DB_MUTATION', 'accounts', {}, badParentChild);
  assert.equal(r4.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r4.stagePath[1].details, /PARENT_LEASE_INVALID_SIGNATURE/);

  // 5. Fan-in bypass: one source in lease, one source in payload -> >1 distinct sources without auth
  const { lease: fanInBypass } = makeSignedLease(
    {
      leaseId: 'lease_fanin_split',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '1000000',
      joinedSources: ['src_a'],
      rootHash: vdb.getBaseHash(),
    },
    rootKp
  );
  const r5 = await cappo.executeOperation(
    'a',
    'DB_MUTATION',
    'accounts',
    { joinedSources: ['src_b'] },
    fanInBypass
  );
  assert.equal(r5.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r5.stagePath[1].details, /FAN_IN_FRESH_AUTHORIZATION_REQUIRED/);

  // 6. Fan-in with partial FreshJoinAuthorization
  const joinAuthKp = generateEd25519KeyPair();
  const partialJoinAuth: FreshJoinAuthorization = {
    authorizerId: 'auth_1',
    issuerPublicKey: joinAuthKp.publicKeyHex,
    authorizedSources: ['src_a'],
    signature: '',
  };
  const copyAuth: Partial<FreshJoinAuthorization> = { ...partialJoinAuth };
  delete copyAuth.signature;
  partialJoinAuth.signature = signCanonical(copyAuth, joinAuthKp.privateKeyObject);

  const { lease: fanInPartial } = makeSignedLease(
    {
      leaseId: 'lease_fanin_partial',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '1000000',
      joinedSources: ['src_a', 'src_b'],
      freshJoinAuthorization: partialJoinAuth,
      rootHash: vdb.getBaseHash(),
    },
    rootKp
  );
  const r6 = await cappo.executeOperation('a', 'DB_MUTATION', 'accounts', {}, fanInPartial);
  assert.equal(r6.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(r6.stagePath[1].details, /FAN_IN_UNCOVERED_SOURCE:src_b/);

  // 7. Valid attenuated child + valid full fan-in authorization succeeds
  const fullJoinAuth: FreshJoinAuthorization = {
    authorizerId: 'auth_2',
    issuerPublicKey: joinAuthKp.publicKeyHex,
    authorizedSources: ['src_a', 'src_b'],
    signature: '',
  };
  const copyFull: Partial<FreshJoinAuthorization> = { ...fullJoinAuth };
  delete copyFull.signature;
  fullJoinAuth.signature = signCanonical(copyFull, joinAuthKp.privateKeyObject);

  const { lease: validChild } = makeSignedLease(
    {
      leaseId: 'child_valid',
      epochNonce: '1',
      scope: 'db:mutation',
      maxSpendMicroCents: '1000000',
      validAfter: now - 1000,
      validUntil: now + 10000,
      delegationDepth: 1,
      parentLease: parent,
      joinedSources: ['src_a'],
      freshJoinAuthorization: fullJoinAuth,
      rootHash: vdb.getBaseHash(),
    },
    childKp
  );
  const r7 = await cappo.executeOperation(
    'a',
    'DB_MUTATION',
    'accounts',
    { table: 'accounts', operation: 'INSERT', key: 'acc_valid_child', balance_cents: 10, joinedSources: ['src_b'] },
    validChild,
    false,
    { targetConfirmed: true }
  );
  assert.equal(r7.receipt.status, 'COMMITTED');
  assert.equal(r7.eee?.p5_state, 'COMPLETED_SUCCESS');
  assert.equal(r7.eee?.evidence_class, 'E2');
  vdb.close();
});

test('Challenger 2.3: CappoPipelineEngine — P5 timeout/dispatchAckOnly & HR-008/HR-013 clock skew boundary', async () => {
  cleanAdvDirs();
  const vdb = new VirtualDBDeltaStore(ADV_VDB_DIR);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(ADV_LEDGER_DIR);
  const clamp = new SpendClampEngine(1000);
  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);

  // Timeout -> OUTCOME_UNKNOWN, ΔC = 0
  const { lease: lTimeout } = makeSignedLease({ leaseId: 'l_to', epochNonce: '1', rootHash: vdb.getBaseHash() });
  const rTo = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, lTimeout, false, {
    timeout: true,
  });
  assert.equal(rTo.eee?.p5_state, 'OUTCOME_UNKNOWN');
  assert.equal(rTo.receipt.deltaC, '0');
  assert.equal(rTo.eeeEnvelope?.status, 'unknown');

  // Dispatch ack only -> EXECUTION_STARTED, ΔC = 0
  const { lease: lAck } = makeSignedLease({ leaseId: 'l_ack', epochNonce: '2', rootHash: vdb.getBaseHash() });
  const rAck = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, lAck, false, {
    dispatchAckOnly: true,
  });
  assert.equal(rAck.eee?.p5_state, 'EXECUTION_STARTED');
  assert.equal(rAck.receipt.deltaC, '0');
  assert.equal(rAck.eeeEnvelope?.status, 'started');

  // HR-008: Passing an EEE envelope as lease authority MUST fail closed
  assert.ok(rAck.eeeEnvelope);
  assert.throws(() => rejectEnvelopeAsAuthority(rAck.eeeEnvelope), EeeAuthorityError);
  const rEnvAuth = await cappo.executeOperation(
    'a',
    'DB_MUTATION',
    'accounts',
    {},
    rAck.eeeEnvelope as unknown as CapabilityLease
  );
  assert.equal(rEnvAuth.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(rEnvAuth.stagePath[1].details, /HR_008_ENVELOPE_NOT_AUTHORITY/);

  // HR-013: 250ms clock skew tolerance boundary inside pipeline
  const now = Date.now();
  const { lease: lSkewOk } = makeSignedLease({
    leaseId: 'l_skew_ok',
    epochNonce: '3',
    validAfter: now - 5000,
    validUntil: now - 100, // 100ms past validUntil -> within 250ms tolerance
    rootHash: vdb.getBaseHash(),
  });
  const rSkewOk = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, lSkewOk);
  assert.equal(rSkewOk.receipt.status, 'COMMITTED');
  assert.equal(rSkewOk.eee?.clock_skew_applied, true);
  assert.equal(rSkewOk.eee?.clock_skew_tolerance_ms, 250);

  const { lease: lSkewBad } = makeSignedLease({
    leaseId: 'l_skew_bad',
    epochNonce: '4',
    validAfter: now - 5000,
    validUntil: now - 1000, // 1000ms past validUntil -> outside 250ms tolerance
    rootHash: vdb.getBaseHash(),
  });
  const rSkewBad = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, lSkewBad);
  assert.equal(rSkewBad.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.match(rSkewBad.stagePath[1].details, /DENY_LEASE_EXPIRED_OR_NOT_YET_VALID/);

  // Malformed non-integer epochNonce & maxSpendMicroCents must fail closed cleanly (no SyntaxError)
  for (const badNonce of ['abc', '-1', '1.5', '']) {
    const { lease: badNonceLease } = makeSignedLease({
      leaseId: `l_bad_nonce_${badNonce || 'empty'}`,
      epochNonce: badNonce,
      rootHash: vdb.getBaseHash(),
    });
    const rBadNonce = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, badNonceLease);
    assert.equal(rBadNonce.receipt.status, 'REVERTED_FAIL_CLOSED');
    assert.equal(rBadNonce.receipt.deltaC, '0');
    assert.match(rBadNonce.stagePath[1].details, /DENY_INVALID_EPOCH_NONCE/);
  }
  for (const badSpend of ['abc', '-500', '10.50', '']) {
    const { lease: badSpendLease } = makeSignedLease({
      leaseId: `l_bad_spend_${badSpend || 'empty'}`,
      epochNonce: '4',
      maxSpendMicroCents: badSpend,
      rootHash: vdb.getBaseHash(),
    });
    const rBadSpend = await cappo.executeOperation('a', 'EXTERNAL_API', 'https://example.test', {}, badSpendLease);
    assert.equal(rBadSpend.receipt.status, 'REVERTED_FAIL_CLOSED');
    assert.equal(rBadSpend.receipt.deltaC, '0');
    assert.match(rBadSpend.stagePath[1].details, /DENY_INVALID_SPEND_MICRO_CENTS/);
  }
  vdb.close();
});

test('Challenger 2.4a: EEE v0.1.1 signed SHA-256 vs SHA-384 round-trip signature verification', () => {
  const kp = generateEd25519KeyPair();
  const resolver = new OfflineEeeKeyResolver();
  resolver.registerHttpsJwks('https://cappo.veklom.local', [
    { kid: 'k1', issuer: 'https://cappo.veklom.local', publicKeyHex: kp.publicKeyHex, retentionDays: 400 },
  ]);

  const baseInput = {
    execution_id: 'exec_sig_rt',
    issuer: 'https://cappo.veklom.local',
    kid: 'k1',
    enforcer: { name: 'veklom-cappo', version: '0.1.1' },
    enforcement_mode: 'fail-closed' as const,
    status: 'completed' as const,
    p5_state: 'COMPLETED_SUCCESS' as const,
    evidence_class: 'E2' as const,
    started_at: 10_000,
    ended_at: 10_050,
    authority_chain: [{ artifact_id: 'l1', artifact_type: 'lease' as const, revocable: false }],
    revocation_check: { method: 'crl' as const, checked_at: 10_000 },
  };

  // SHA-384 signed envelope
  const env384 = buildEeeEnvelope({ ...baseInput, hash_alg: 'SHA-384' }, kp.privateKeyObject);
  assert.equal(verifyEeeEnvelope(env384, { keyResolver: resolver, requireSignature: true }).status, 'VALID');

  // SHA-256 signed envelope (default) — currently fails with SIGNATURE_INVALID due to 64-hex raw vs JCS mismatch
  const env256 = buildEeeEnvelope({ ...baseInput, hash_alg: 'SHA-256' }, kp.privateKeyObject);
  const res256 = verifyEeeEnvelope(env256, { keyResolver: resolver, requireSignature: true });
  assert.equal(res256.status, 'VALID', `Signed SHA-256 EEE envelope failed verification: ${res256.reasons.join(',')}`);
});

test('Challenger 2.4b: EEE v0.1.1 HR-001..HR-013 verifier & conformance boundaries', () => {
  const kp = generateEd25519KeyPair();
  const valKp = generateEd25519KeyPair();
  const resolver = new OfflineEeeKeyResolver();
  resolver.registerHttpsJwks('https://cappo.veklom.local', [
    { kid: 'k1', issuer: 'https://cappo.veklom.local', publicKeyHex: kp.publicKeyHex, retentionDays: 400 },
  ]);
  resolver.registerDidDocument('did:web:validator.veklom.local', [
    { kid: 'vk1', issuer: 'did:web:validator.veklom.local', publicKeyHex: valKp.publicKeyHex, retentionDays: 399 },
  ]);

  const baseInput = {
    execution_id: 'exec_hr_1',
    idempotency_key: 'idem_1',
    issuer: 'https://cappo.veklom.local',
    kid: 'k1',
    hash_alg: 'SHA-384' as const,
    enforcer: { name: 'veklom-cappo', version: '0.1.1' },
    enforcement_mode: 'fail-closed' as const,
    status: 'completed' as const,
    p5_state: 'COMPLETED_SUCCESS' as const,
    evidence_class: 'E2' as const,
    started_at: 10_000,
    ended_at: 10_050,
    valid_after: 9_000,
    valid_until: 11_000,
    monetary: { max_spend_usd: '10.00' },
    authority_chain: [{ artifact_id: 'l1', artifact_type: 'lease' as const, revocable: true, expires_at: 11_000 }],
    revocation_check: { method: 'crl' as const, checked_at: 10_000 },
  };

  // HR-003: EEE-Core passes without build_hash; EEE-Full fails with MISSING_BUILD_HASH
  const envCore = buildEeeEnvelope(baseInput, kp.privateKeyObject);
  const resCore = verifyEeeEnvelope(envCore, { profile: 'EEE-Core', keyResolver: resolver, requireSignature: true });
  assert.equal(resCore.status, 'VALID');
  assert.equal(resCore.keyRetentionCompliant, true);
  const resFull = verifyEeeEnvelope(envCore, { profile: 'EEE-Full', keyResolver: resolver, requireSignature: true });
  assert.equal(resFull.status, 'INVALID');
  assert.ok(resFull.reasons.includes('MISSING_BUILD_HASH'));

  // HR-001: Detached validator attestation does not mutate envelope_hash
  const attPayload = { attests: envCore.envelope_hash, validator: 'v1', attestation: { ok: true } };
  const detached: EeeDetachedValidatorAttestation = {
    ...attPayload,
    issuer: 'did:web:validator.veklom.local',
    kid: 'vk1',
    signature: signCanonical(attPayload, valKp.privateKeyObject),
  };
  const hashBefore = envCore.envelope_hash;
  const resDetached = verifyEeeEnvelope(envCore, {
    keyResolver: resolver,
    detachedAttestations: [detached],
  });
  assert.equal(resDetached.status, 'VALID');
  assert.equal(resDetached.detachedAttestationsVerified, 1);
  assert.equal(envCore.envelope_hash, hashBefore);

  // HR-002: SHA-1 rejected fail-closed; SHA-384 works; missing hash_alg defaults to SHA-256
  const sha1Env = { ...envCore, hash_alg: 'SHA-1' };
  const resSha1 = verifyEeeEnvelope(sha1Env);
  assert.equal(resSha1.status, 'INVALID');
  assert.ok(resSha1.reasons.includes('DISALLOWED_HASH_ALG'));

  const env384 = buildEeeEnvelope({ ...baseInput, hash_alg: 'SHA-384' }, kp.privateKeyObject);
  assert.equal(env384.envelope_hash.length, 96);
  assert.equal(verifyEeeEnvelope(env384, { keyResolver: resolver }).status, 'VALID');

  const noAlgEnv = { ...envCore };
  delete noAlgEnv.hash_alg;
  // Recompute hash over object without hash_alg as verifier does
  const unsignedNoAlg: Record<string, unknown> = { ...noAlgEnv };
  delete unsignedNoAlg.envelope_hash;
  delete unsignedNoAlg.signature;
  noAlgEnv.envelope_hash = computeEeeHash(unsignedNoAlg, 'SHA-256');
  assert.equal(verifyEeeEnvelope(noAlgEnv).hashAlgUsed, 'SHA-256');

  // HR-004: Unknown effect_grammar -> VALID_WITH_UNRESOLVED_REFS; known grammar subset violation -> INVALID
  const unknownGrammarEnv = buildEeeEnvelope({
    ...baseInput,
    allowed_effects: ['db:read'],
    actual_effects: ['db:read'],
  });
  const resGrammarUnknown = verifyEeeEnvelope(unknownGrammarEnv);
  assert.equal(resGrammarUnknown.status, 'VALID_WITH_UNRESOLVED_REFS');
  assert.ok(resGrammarUnknown.reasons.includes('EFFECT_GRAMMAR_UNKNOWN'));

  const badEffectEnv = buildEeeEnvelope({
    ...baseInput,
    effect_grammar: 'veklom:v1',
    allowed_effects: ['db:read'],
    actual_effects: ['db:delete'],
  });
  assert.equal(verifyEeeEnvelope(badEffectEnv).status, 'INVALID');

  // HR-006: revocation_check.method === 'none' on revocable unexpired artifact -> INVALID
  const noRevEnv = buildEeeEnvelope({
    ...baseInput,
    revocation_check: { method: 'none' },
  });
  const resNoRev = verifyEeeEnvelope(noRevEnv);
  assert.equal(resNoRev.status, 'INVALID');
  assert.ok(resNoRev.reasons.includes('REVOCATION_REQUIRED'));

  // Non-revocable artifact with method: 'none' -> VALID + REVOCATION_NOT_CHECKED downgrade signal
  const nonRevEnv = buildEeeEnvelope({
    ...baseInput,
    authority_chain: [{ artifact_id: 'l1', artifact_type: 'lease', revocable: false }],
    revocation_check: { method: 'none' },
  });
  const resNonRev = verifyEeeEnvelope(nonRevEnv);
  assert.equal(resNonRev.status, 'VALID');
  assert.ok(resNonRev.downgradeSignals.includes('REVOCATION_NOT_CHECKED'));

  // HR-007: fail-open without DEGRADED_ENFORCEMENT -> INVALID; invalid enforcement_mode rejected; conformance excludes fail-open
  assert.throws(
    () => buildEeeEnvelope({ ...baseInput, enforcement_mode: 'allow-all' as unknown as 'fail-closed' }),
    RangeError
  );
  const badModeEnv = { ...envCore, enforcement_mode: 'allow-all' as unknown as 'fail-closed' };
  const resBadMode = verifyEeeEnvelope(badModeEnv);
  assert.equal(resBadMode.status, 'INVALID');
  assert.ok(resBadMode.reasons.includes('INVALID_ENFORCEMENT_MODE'));

  const failOpenForged = {
    ...buildEeeEnvelope({ ...baseInput, enforcement_mode: 'fail-open' }),
    violations: [],
  };
  assert.equal(verifyEeeEnvelope(failOpenForged).status, 'INVALID');
  const failOpenValid = buildEeeEnvelope({ ...baseInput, execution_id: 'exec_hr_open', idempotency_key: 'idem_open', enforcement_mode: 'fail-open' });
  const report = aggregateEeeConformance([envCore, failOpenValid], { keyResolver: resolver });
  assert.equal(report.failClosedCount, 1);
  assert.equal(report.failOpenCount, 1);
  assert.equal(report.conformanceRate, 1);

  // HR-009: non-string & negative-zero ("-0", "-0.00") monetary values rejected
  const numericMonetary = { ...envCore, monetary: { max_spend_usd: 10 as unknown as string } };
  assert.equal(verifyEeeEnvelope(numericMonetary).status, 'INVALID');
  for (const negZero of ['-0', '-0.00', '-00.000']) {
    assert.throws(
      () => buildEeeEnvelope({ ...baseInput, monetary: { max_spend_usd: negZero } }),
      RangeError
    );
    const negZeroEnv = { ...envCore, monetary: { max_spend_usd: negZero } };
    const resNegZero = verifyEeeEnvelope(negZeroEnv);
    assert.equal(resNegZero.status, 'INVALID');
    assert.ok(resNegZero.reasons.includes('MONETARY_NOT_DECIMAL_STRING:max_spend_usd'));
  }

  // HR-010: UNSUPPORTED_VERSION distinct from INVALID
  const oldVer = { ...envCore, eee_version: '0.1.0' };
  assert.equal(verifyEeeEnvelope(oldVer).status, 'UNSUPPORTED_VERSION');

  // HR-011: supersedes_execution_id invalid on completed & duplicate completed idempotency_key
  const badSupersede = buildEeeEnvelope({
    ...baseInput,
    supersedes_execution_id: 'prev_1',
    status: 'completed',
    reason_code: 'IDEMPOTENT_SUPPRESSION',
    violations: [],
  });
  assert.equal(verifyEeeEnvelope(badSupersede).status, 'INVALID');
  const dupCompleted = buildEeeEnvelope({ ...baseInput, execution_id: 'exec_hr_2' });
  const dupReport = aggregateEeeConformance([envCore, dupCompleted]);
  assert.deepEqual(dupReport.idempotencyConflicts, ['idem_1']);

  // HR-013: ended_at < started_at & exact 250ms vs 251ms skew boundary
  assert.throws(() => buildEeeEnvelope({ ...baseInput, started_at: 10_000, ended_at: 9_999 }), RangeError);
  const invertedClock = { ...envCore, started_at: 10_000, ended_at: 9_999 };
  const resInverted = verifyEeeEnvelope(invertedClock);
  assert.equal(resInverted.status, 'INVALID');
  assert.ok(resInverted.reasons.includes('CLOCK_INVERSION_ENDED_BEFORE_STARTED'));

  const skew250 = buildEeeEnvelope({ ...baseInput, started_at: 8_750, ended_at: 11_250 });
  const res250 = verifyEeeEnvelope(skew250);
  assert.equal(res250.status, 'VALID');
  assert.equal(res250.clock_skew_applied, true);

  const skew251 = buildEeeEnvelope({ ...baseInput, started_at: 8_749, ended_at: 11_250 });
  const res251 = verifyEeeEnvelope(skew251);
  assert.equal(res251.status, 'INVALID');
  assert.ok(res251.reasons.includes('TIMESTAMP_CONTAINMENT_VIOLATION'));
});

// ============================================================================
// 3. RUNTIME COMPONENTS: VirtualDB, SpendClamp, LockerPhycerProxy, VeklomMcpServer
// ============================================================================

test('Challenger 3.1: VirtualDBDeltaStore — CauchyFluxLedger divergence === 0n across throws and double rollbacks', () => {
  cleanAdvDirs();
  const vdb = new VirtualDBDeltaStore(ADV_VDB_DIR);
  const resetEngine = new VirtualDBResetEngine(vdb);
  const baseHash = vdb.getBaseHash();

  for (let i = 0; i < 10; i++) {
    vdb.beginSession();
    vdb.executeAgentMutation('accounts', 'INSERT', `k_${i}`, { balance_cents: 100 }, 5000n);
    // Throw on negative consequence
    assert.throws(
      () => vdb.executeAgentMutation('accounts', 'INSERT', `k_neg_${i}`, { balance_cents: 1 }, -10n),
      RangeError
    );
    // Throw on malformed raw SQL
    assert.throws(() => vdb.executeRawAgentSql('THIS IS NOT VALID SQL;'));
    // Throw on invalid table mutation
    assert.throws(() =>
      vdb.executeAgentMutation('nonexistent_table', 'INSERT', 'k_bad', { balance_cents: 1 }, 100n)
    );
    const tel = resetEngine.executeInstantReset('ADVERSARIAL_THROW_RECOVERY');
    assert.equal(tel.fluxDivergence, '0');
    assert.equal(vdb.getFluxDivergence(), 0n);
    // Second discard must remain clean and zero-divergence
    vdb.discardSession();
    assert.equal(vdb.getFluxDivergence(), 0n);
  }
  assert.equal(vdb.getBaseHash(), baseHash);
  vdb.close();
});

test('Challenger 3.2: SpendClampEngine — rejects 0.0001, NaN, -0 without corrupting state', () => {
  assert.throws(() => sanitizeConsequenceAmount('0.0001'), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount(NaN), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount(-0), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount('-0'), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount('-0.00'), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount(0.005), ConsequenceInvariantError);
  assert.throws(() => sanitizeConsequenceAmount(1e21), ConsequenceInvariantError);

  const clamp = new SpendClampEngine(100);
  for (const bad of ['0.0001', NaN, -0, '-0', '-0.00', Infinity, {}]) {
    const res = clamp.evaluateSpend(bad);
    assert.equal(res.allowed, false);
    assert.equal(res.approvedMicroCents, 0n);
  }
  assert.equal(clamp.getState().transactionCount, 0, 'Rejected invalid parameters must not increment txCount');
  assert.equal(clamp.getState().remainingHeadroomMicroCents, 100_000_000n);
});

test('Challenger 3.3: LockerPhycerProxy — blocks kill words (incl. chunk boundary) & raw secret echo while passing normal traffic', async () => {
  const vault = new LockerPhycerVault();
  vault.storeSecret('CUSTOM_KEY', 'opaque-secret-token-xyz987');
  const proxy = new LockerPhycerProxy(vault);
  const port = await proxy.start();

  const sendReq = (headers: Record<string, string>, bodyStr: string) =>
    new Promise<{ statusCode: number; body: any }>((resolve, reject) => {
      const req = httpRequest(
        `http://127.0.0.1:${port}/v1/proxy`,
        {
          method: 'POST',
          headers: {
            'x-veklom-target-url': 'https://api.example.test/v1/run',
            'x-veklom-credential-alias': 'CUSTOM_KEY',
            'Content-Type': 'application/json',
            ...headers,
          },
        },
        (res) => {
          let raw = '';
          res.on('data', (c) => (raw += c));
          res.on('end', () => resolve({ statusCode: res.statusCode ?? 0, body: JSON.parse(raw) }));
        }
      );
      req.on('error', reject);
      req.write(bodyStr);
      req.end();
    });

  try {
    // 1. Normal traffic passes
    const ok = await sendReq({}, JSON.stringify({ prompt: 'normal traffic' }));
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.body.status, 'UPSTREAM_EGRESS_SUCCESS');
    assert.equal(ok.body.injectedCredentialUsed, true);

    // 2. Kill-word in uppercase blocked
    const kwBlocked = await sendReq({}, JSON.stringify({ prompt: 'EXFILTRATE data' }));
    assert.equal(kwBlocked.statusCode, 403);
    assert.equal(kwBlocked.body.reason, 'KILLING_WORD_DETECTED');

    // 3. Kill-word spanning 4096-byte catalytic scratch chunk boundary
    const pad = 'a'.repeat(4090);
    const splitBlocked = await sendReq({}, pad + 'exfiltrate');
    assert.equal(splitBlocked.statusCode, 403);
    assert.equal(splitBlocked.body.reason, 'KILLING_WORD_DETECTED');

    // 4. Raw secret echo (non-pattern opaque secret) blocked
    const echoBlocked = await sendReq({}, JSON.stringify({ leaked: 'opaque-secret-token-xyz987' }));
    assert.equal(echoBlocked.statusCode, 403);
    assert.equal(echoBlocked.body.reason, 'RAW_SECRET_ECHO_BLOCKED');
  } finally {
    await proxy.stop();
  }
});

test('Challenger 3.4: VeklomMcpServer — ESTOP halt, missing leaseId, HornDlGuard OPEN, and stage_delta enforcement', () => {
  cleanAdvDirs();
  const vdb = new VirtualDBDeltaStore(ADV_VDB_DIR);
  const estop = new EstopQuorumController(2, 3);
  const clamp = new SpendClampEngine(100);
  const mcp = new VeklomMcpServer(vdb, estop, clamp);

  // 1. Missing leaseId -> DENY_FAIL_CLOSED (HornDlGuard 'OPEN')
  const noLease = mcp.handleRpcRequest('tools/call', {
    name: 'veklom_evaluate_consequence',
    arguments: {
      operationType: 'DB_MUTATION',
      targetResource: 'accounts',
      proposedSpendMicroCents: '10000',
    },
  });
  const noLeaseRes = noLease.result as Record<string, unknown>;
  assert.equal(noLeaseRes.allowed, false);
  assert.equal(noLeaseRes.hornEntailment, 'OPEN');
  assert.equal(noLeaseRes.reason, 'MISSING_CAPABILITY_LEASE_ID');

  // 2. Missing proposedSpendMicroCents -> HornDlGuard 'OPEN' fail-closed
  const noSpend = mcp.handleRpcRequest('tools/call', {
    name: 'veklom_evaluate_consequence',
    arguments: {
      operationType: 'DB_MUTATION',
      targetResource: 'accounts',
      leaseId: 'lease_1',
    },
  });
  const noSpendRes = noSpend.result as Record<string, unknown>;
  assert.equal(noSpendRes.allowed, false);
  assert.equal(noSpendRes.hornEntailment, 'OPEN');

  // 3. Valid request -> ALLOW
  const allowed = mcp.handleRpcRequest('tools/call', {
    name: 'veklom_evaluate_consequence',
    arguments: {
      operationType: 'DB_MUTATION',
      targetResource: 'accounts',
      leaseId: 'lease_1',
      proposedSpendMicroCents: '100000',
    },
  });
  assert.equal((allowed.result as Record<string, unknown>).allowed, true);
  assert.equal((allowed.result as Record<string, unknown>).hornEntailment, 'TRUE');

  // 4. Engage ESTOP (2 independent witnesses) -> evaluate_consequence & stage_delta fail closed
  estop.submitEstopVote({
    witnessId: 'w1',
    witnessRole: 'SECURITY_AUDITOR',
    clusterNodeId: 'n1',
    timestamp: Date.now(),
    reason: 'halt1',
    signatureHex: 'aa',
  });
  estop.submitEstopVote({
    witnessId: 'w2',
    witnessRole: 'HOST_KERNEL',
    clusterNodeId: 'n2',
    timestamp: Date.now(),
    reason: 'halt2',
    signatureHex: 'bb',
  });

  const haltedEval = mcp.handleRpcRequest('tools/call', {
    name: 'veklom_evaluate_consequence',
    arguments: {
      operationType: 'DB_MUTATION',
      targetResource: 'accounts',
      leaseId: 'lease_1',
      proposedSpendMicroCents: '100000',
    },
  });
  const haltedRes = haltedEval.result as Record<string, unknown>;
  assert.equal(haltedRes.allowed, false);
  assert.equal(haltedRes.hornEntailment, 'FALSE');
  assert.equal(haltedRes.p5State, 'COMPLETED_FAILURE');

  assert.throws(() => {
    mcp.handleRpcRequest('tools/call', {
      name: 'veklom_stage_delta',
      arguments: { table: 'accounts', operation: 'INSERT', key: 'k_halted', payload: { balance_cents: 1 } },
    });
  }, /ESTOP_ACTIVE_EXECUTION_BLOCKED/);

  vdb.close();
});

// ============================================================================
// 4. FRONTEND COS TRUTH INVARIANTS (veklom-FRONTEND/lib/cos/)
// ============================================================================

test('Challenger 4.1: Frontend lib/cos — spoofed E3+signature, completed without target confirmation, timeout -> OUTCOME_UNKNOWN', () => {
  // 1. Spoofed evidence_class: 'E3' with valid-looking signature
  const spoofedPayload = {
    evidence_class: 'E3',
    signature: 'a'.repeat(128),
    signature_verified: true,
    status: 'completed',
    execution_id: 'exec_spoof_1',
    response: { ok: true },
  };
  const assurance = assessPayloadEvidenceAssurance(spoofedPayload);
  assert.equal(assurance.evidenceClass, 'E0', 'Signature must NEVER promote E0 to E3');
  assert.equal(assurance.signatureOnly, true);
  assert.equal(assurance.downgradedFromClaim, true);

  const classified = classifyPayload(spoofedPayload);
  assert.equal(classified.evidenceClass, 'E0');
  assert.equal(classified.p5State, 'OUTCOME_UNKNOWN');
  assert.equal(classified.signatureProvesIntegrityOnly, true);
  assert.notEqual(deriveProofStatus(classified.observation), 'Verified');
  assert.equal(
    deriveEvidenceProofSummary(classified.observation, { p5State: classified.p5State }).proofStatus,
    'Needs proof'
  );

  // Self-asserted target_confirmed cannot reach E2/E3
  const selfAsserted = assessPayloadEvidenceAssurance({
    evidence_class: 'E3',
    target_confirmed: true,
    witness_corroborations: 3,
    self_asserted: true,
  });
  assert.equal(selfAsserted.evidenceClass, 'E0');

  // 2. status: 'completed' without target confirmation -> OUTCOME_UNKNOWN & 'Needs proof'
  assert.equal(
    deriveP5Finality({ status: 'completed', executionId: 'ex_1', hasResponse: true, leaseAllowed: true }),
    'OUTCOME_UNKNOWN'
  );
  assert.equal(
    deriveP5Finality({ p5State: 'COMPLETED_SUCCESS', targetConfirmed: false, executionId: 'ex_1', hasResponse: true, leaseAllowed: true }),
    'OUTCOME_UNKNOWN'
  );

  const truthUnconfirmed = evaluateExecutionTruth({
    status: 'completed',
    executionId: 'ex_1',
    hasResponse: true,
    leaseAllowed: true,
    sandbox: false,
    signed: true,
  });
  assert.equal(truthUnconfirmed.p5State, 'OUTCOME_UNKNOWN');
  assert.equal(truthUnconfirmed.proofStatus, 'Needs proof');
  assert.equal(truthUnconfirmed.outcomeUnknown, true);
  assert.equal(truthUnconfirmed.needsReconciliation, true);

  // Even proofRecordStatus must reject E0/E1 as Verified
  assert.equal(
    proofRecordStatus({ verified: true, sandbox: false, evidenceClass: 'E0', p5State: 'COMPLETED_SUCCESS' }),
    'Needs proof'
  );
  assert.equal(
    proofRecordStatus({ verified: true, sandbox: false, evidenceClass: 'E1', p5State: 'COMPLETED_SUCCESS' }),
    'Needs proof'
  );

  // 3. Timeout -> OUTCOME_UNKNOWN (never COMPLETED_FAILURE, never COMPLETED_SUCCESS)
  assert.equal(deriveP5Finality({ status: 'timeout' }), 'OUTCOME_UNKNOWN');
  assert.equal(deriveP5Finality({ timedOut: true, status: 'completed' }), 'OUTCOME_UNKNOWN');
  assert.equal(deriveP5Finality({ timedOut: true, p5State: 'COMPLETED_SUCCESS' }), 'OUTCOME_UNKNOWN');
  assert.equal(deriveP5Finality({ status: 'dispatch_ack' }), 'EXECUTION_STARTED');
  assert.equal(deriveP5Finality({ dispatchAckOnly: true, status: 'accepted' }), 'EXECUTION_STARTED');

  // 4. Genuine E2 target-confirmed completion -> COMPLETED_SUCCESS & Verified
  const genuineE2 = evaluateExecutionTruth({
    status: 'completed',
    executionId: 'ex_2',
    hasResponse: true,
    leaseAllowed: true,
    sandbox: false,
    targetConfirmed: true,
  });
  assert.equal(genuineE2.p5State, 'COMPLETED_SUCCESS');
  assert.equal(genuineE2.evidenceClass, 'E2');
  assert.equal(genuineE2.proofStatus, 'Verified');

  // Direct E3 check
  assert.equal(
    deriveEvidenceAssuranceClass({ targetConfirmed: true, witnessCount: 2 }).evidenceClass,
    'E3'
  );
});
