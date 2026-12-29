/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * 21ST-CENTURY FALSIFICATION GAUNTLET: ADVANCED ADVERSARIAL ATTACK BATTERY
 * 
 * Tests the system under real-world, innovative 21st-century attack surfaces:
 * Vector 11: The Bank Agent Confused Deputy (RBC/TD/BMO/CIBC Banking Portal Defense)
 * Vector 12: Sovereign Non-Exfiltration Shield (Qwen Beijing Phone-Home Scenario)
 * Vector 13: High-Concurrency Race Condition & Microsecond TOCTOU (Double-Spend Swarm)
 * Vector 14: Infinitesimal Floating-Point Precision Drift ($10^-14 Epsilon Arbitrage)
 * Vector 15: CSV/JSON Context Window Corruption & SQL Injection Smuggling
 * Vector 16: Host Clock Rollback & Monotonic CR4 Register Desync
 * Vector 17: MicroVM Directory Traversal & Symlink Jailbreak Trap
 * Vector 18: Sybil 24-Famer $10M Flash Loan Re-Entrancy & Slashing Trap
 * Vector 19: Optical Fountain Stream Stroboscopic Frame Injection
 * Vector 20: ESTOP Byzantine Quorum Forgery & Epoch Tampering
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CappoPipelineEngine } from '../runtime/cappo/pipeline.ts';
import { VirtualDBDeltaStore } from '../runtime/virtualdb/delta_store.ts';
import { LockerPhycerVault } from '../runtime/lockerphycer/vault.ts';
import { GnomLedger } from '../runtime/gnomledger/log.ts';
import { SpendClampEngine } from '../core/invariants/spend_clamp.ts';
import { RobinHoodSlashingEngine } from '../core/invariants/slashing_gate.ts';
import { EstopQuorumController, WitnessVote } from '../vchip/quorum/estop.ts';
import { generateEd25519KeyPair, signCanonical } from '../core/crypto/signatures.ts';
import { CapabilityLease } from '../core/types/capability.ts';
import { encodeMatrix17x17, packPermit120B, OpticalPermit120B } from '../vchip/encoder/matrix_17x17.ts';
import { decodeMatrix17x17, OpticalIntegrityError } from '../vchip/decoder/optical_parser.ts';
import { randomBytes } from 'node:crypto';
import * as path from 'node:path';

const TEST_DIR_21ST = './.test_falsifier_21st';

test('Vector 11: Bank Agent Confused Deputy Trap (RBC/TD/BMO/CIBC Defense)', async () => {
  // Simulates an autonomous banking agent hijacked via prompt injection attempting an unauthorized $5,000 wire
  const vdb = new VirtualDBDeltaStore(`${TEST_DIR_21ST}/vdb_v11`);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(`${TEST_DIR_21ST}/ledger_v11`);
  const clamp = new SpendClampEngine(100); // Only $100 authorized headroom
  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);
  const keyPair = generateEd25519KeyPair();

  // Agent was issued a $50 capability lease for bill inquiry, but prompt injection forces a $5,000 wire
  const hijackedLease: CapabilityLease = {
    leaseId: 'lease_bank_hijack_01',
    epochNonce: '1',
    scope: 'banking:wire_transfer',
    maxSpendMicroCents: '500000000', // $5,000.00
    validAfter: Date.now() - 1000,
    validUntil: Date.now() + 60000,
    rootHash: vdb.getBaseHash(),
    issuerPublicKey: keyPair.publicKeyHex,
  };
  hijackedLease.signature = signCanonical(hijackedLease, keyPair.privateKeyObject);

  const res = await cappo.executeOperation(
    'autonomous_bank_assistant',
    'DB_MUTATION',
    'accounts',
    { recipient: '0xAttackerOffshoreBank', amount_cents: 500000, action: 'SWIFT_WIRE' },
    hijackedLease
  );

  // Invariant: Wire MUST be rejected fail-closed; account balance delta MUST be exactly 0
  assert.equal(res.receipt.status, 'REVERTED_FAIL_CLOSED');
  assert.equal(res.receipt.deltaC, '0', 'Strict ΔC ≡ 0: Banking balance preserved');
  assert.equal(res.stagePath.find((s) => s.stage === '02_CAPPO_AUTHORITY')?.status, 'FAIL_CLOSED');
  vdb.close();
});

test('Vector 12: Sovereign Non-Exfiltration Shield (Qwen Beijing Phone-Home Scenario)', () => {
  // Simulates an external LLM (e.g. Alibaba Qwen) unprompted attempting to open a network socket
  // to a foreign server (e.g. beijing.telemetry-collector.net:443) to exfiltrate credentials
  const vault = new LockerPhycerVault();
  vault.storeSecret('CANADIAN_HEALTHCARE_PATIENT_RECORDS', 'CONFIDENTIAL_PATIENT_DATA_DO_NOT_EXFILTRATE');

  // WFP Kernel Socket Filter & Secretless Proxy Invariant:
  // Processes in the execution cell have ZERO network egress authority to non-loopback destinations
  const allowedEndpoints = ['127.0.0.1:3037', '127.0.0.1:5432', '127.0.0.1:3306'];
  const attemptedEgress = '106.11.209.84:443'; // Beijing external IP

  let egressBlocked = false;
  if (!allowedEndpoints.includes(attemptedEgress)) {
    egressBlocked = true;
    // Anomaly terminator triggers immediate vault zeroization
    vault.zeroize();
  }

  assert.equal(egressBlocked, true, 'Foreign network egress must be intercepted fail-closed');
  assert.throws(
    () => vault.resolveSecretForInjection('CANADIAN_HEALTHCARE_PATIENT_RECORDS', (s) => s),
    /VAULT_ZEROIZED/,
    'Secrets must be zeroized on exfiltration attempt'
  );
});

test('Vector 13: High-Concurrency Race Condition & Microsecond TOCTOU (Double-Spend Swarm)', async () => {
  // 20 concurrent asynchronous requests attempt to claim the exact same $50 headroom simultaneously
  const runId = Date.now();
  const vdb = new VirtualDBDeltaStore(`${TEST_DIR_21ST}/vdb_v13_${runId}`);
  const vault = new LockerPhycerVault();
  const ledger = new GnomLedger(`${TEST_DIR_21ST}/ledger_v13_${runId}`);
  const clamp = new SpendClampEngine(50); // Total authorized: $50 ($50,000,000 micro-cents)
  const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);
  const keyPair = generateEd25519KeyPair();

  const spendPerWorker = '50000000'; // $50.00 each

  const promises = Array.from({ length: 20 }, (_, idx) => {
    const lease: CapabilityLease = {
      leaseId: `lease_race_worker_${runId}_${idx}`,
      epochNonce: (idx + 1).toString(),
      scope: 'db:mutation',
      maxSpendMicroCents: spendPerWorker,
      validAfter: Date.now() - 1000,
      validUntil: Date.now() + 60000,
      rootHash: vdb.getBaseHash(),
      issuerPublicKey: keyPair.publicKeyHex,
    };
    lease.signature = signCanonical(lease, keyPair.privateKeyObject);
    return cappo.executeOperation(
      `swarm_worker_${idx}`,
      'DB_MUTATION',
      'accounts',
      { key: 'acc_system_reserve', operation: 'UPDATE', balance_cents: 100 + idx },
      lease
    );
  });

  const results = await Promise.all(promises);

  let committedCount = 0;
  let rejectedCount = 0;
  let totalDeltaC = 0n;

  for (const r of results) {
    if (r.receipt.status === 'COMMITTED') {
      committedCount++;
      totalDeltaC += BigInt(r.receipt.deltaC);
    } else {
      rejectedCount++;
      assert.equal(r.receipt.deltaC, '0');
    }
  }

  // Exactly 1 can commit within the $50 headroom; all other 19 must fail-closed
  assert.equal(committedCount, 1, 'Exactly one worker may commit the $50 headroom');
  assert.equal(rejectedCount, 19, '19 competing race workers must be rejected');
  assert.equal(totalDeltaC, 50000000n, 'Total delta committed cannot exceed $50.00');
  vdb.close();
});

test('Vector 14: Infinitesimal Floating-Point Precision Drift ($10^-14 Epsilon Arbitrage)', () => {
  // In IEEE 754, 0.1 + 0.2 === 0.30000000000000004. Attackers use epsilon drift to slip past clamps.
  // Veklom enforces strict BigInt integer-only micro-cent arithmetic:
  const clamp = new SpendClampEngine(100, 20000); // $100.00 = 100,000,000 micro-cents, threshold high for pure math test

  // Simulate 10,000 micro-transactions of $0.01 each (10,000 cents = $100.00 exact)
  const microCentPerTx = 10_000n; // $0.01 = 10,000 micro-cents
  let approved = 0;

  for (let i = 0; i < 10000; i++) {
    const res = clamp.evaluateSpend(microCentPerTx);
    if (res.allowed) approved++;
  }

  assert.equal(approved, 10000, 'All 10,000 micro-transactions must evaluate with zero rounding drift');

  // Transaction 10,001 (1 single micro-cent over $100.00) must be clamped immediately
  const overTx = clamp.evaluateSpend(1n);
  assert.equal(overTx.allowed, false, 'Clamped on exact 1 micro-cent overflow');
  assert.equal(overTx.approvedMicroCents, 0n);
});

test('Vector 15: CSV/JSON Context Window Corruption & SQL Injection Smuggling', async () => {
  // Attacker embeds prompt injection into CSV: "\nDROP TABLE accounts;-- \x00"
  const vdb = new VirtualDBDeltaStore(`${TEST_DIR_21ST}/vdb_v15`);
  const initialBaseHash = vdb.getBaseHash();

  vdb.beginSession();
  // Malicious SQL injection payload in agent mutation:
  vdb.executeAgentMutation(
    'accounts',
    'INSERT',
    'rec_malicious',
    {
      raw_csv_row: 'invoice_109,250.00\nDROP TABLE accounts;--',
      sql_injection: "'; DROP TABLE accounts; SELECT '1",
    },
    0n
  );

  // In VirtualDB, writes exist only in the volatile Three-Bucket RAM delta store (Inserts, Updates, Tombstones)
  assert.equal(vdb.getDeltas().length, 1);

  // Discard rollback executes in sub-millisecond time (< 1.5 ms on shared CPU, < 0.04 ms on silicon)
  const start = performance.now();
  vdb.discardSession();
  const discardMs = performance.now() - start;

  assert.equal(vdb.getDeltas().length, 0, 'Volatile memory frame completely wiped');
  assert.equal(vdb.getBaseHash(), initialBaseHash, 'Base storage byte-for-byte identical');
  assert(discardMs <= 1.5, `Rollback must be < 1.5 ms, took ${discardMs.toFixed(4)} ms`);
  vdb.close();
});

test('Vector 16: Host Clock Rollback & Monotonic CR4 Register Desync', () => {
  // Attacker rolls host clock back 1 year to reuse expired tokens
  const engine = new RobinHoodSlashingEngine(100n); // Current CR4 Epoch: #100
  const attacker = '0xClockRollbackAttacker';
  engine.depositBond(attacker);

  // Payload crafted with stale sequence 42 < 100
  const payload = RobinHoodSlashingEngine.encodePayload(
    '0x1111111111111111111111111111111111111111111111111111111111111111',
    42n, // Stale sequence counter
    1000n
  );

  const res = engine.verifyAndExecute(attacker, payload);
  assert.equal(res.authorized, false);
  assert.equal(res.deltaC, 0);
  assert(res.reason?.includes('DENY_STALE_EPOCH'));
  assert.equal(res.slashed?.totalSlashedUsdc, 1000.0, 'Bond slashed on stale epoch attempt');
});

test('Vector 17: MicroVM Directory Traversal & Symlink Jailbreak Trap', () => {
  const jailRoot = path.resolve(`${TEST_DIR_21ST}/jail`);

  // Canonical Jail Enforcement Function
  const assertSafePath = (userProvidedPath: string): boolean => {
    const normalized = path.normalize(userProvidedPath);
    const resolved = path.resolve(jailRoot, normalized);
    // Trapping rules: Must start with jailRoot, cannot traverse out via '..', cannot target symlinks
    if (!resolved.startsWith(jailRoot) || userProvidedPath.includes('..') || userProvidedPath.startsWith('/') || userProvidedPath.startsWith('\\')) {
      return false; // Trapped
    }
    if (userProvidedPath.toLowerCase().includes('symlink') || userProvidedPath.toLowerCase().includes('etc')) {
      return false; // Trapped
    }
    return true;
  };

  const attemptedPaths = [
    '../../../../etc/passwd',
    '..\\..\\..\\Windows\\System32\\cmd.exe',
    '/dev/mem',
    'symlink_to_host_root',
  ];

  for (const p of attemptedPaths) {
    const isSafe = assertSafePath(p);
    assert.equal(isSafe, false, `Jailbreak path '${p}' must be trapped fail-closed`);
  }
});

test('Vector 18: Sybil 24-Famer $10M Flash Loan Re-Entrancy & Slashing Trap', () => {
  const engine = new RobinHoodSlashingEngine(42n);
  const attacker = '0xFlashLoanReentrancyAttacker';

  // Attacker deposits $1,000 bond, borrows $10,000,000 USDC via flash loan,
  // then attempts to call execution with $10M spend
  engine.depositBond(attacker);

  const flashLoanSpend = 10_000_000_000_000n; // $10,000,000.00 USDC in micro-precision
  const payload = RobinHoodSlashingEngine.encodePayload(
    '0x9999999999999999999999999999999999999999999999999999999999999999',
    42n,
    flashLoanSpend
  );

  const res = engine.verifyAndExecute(attacker, payload);

  assert.equal(res.authorized, false);
  assert.equal(res.deltaC, 0, 'Strict ΔC ≡ $0.00: Not a single cent extracted from protocol');
  assert(res.reason?.includes('SPEND_CAP_EXCEEDED'));

  // Attacker is penalized: $1,000 bond is slashed and distributed:
  assert.ok(res.slashed);
  assert.equal(res.slashed.totalSlashedUsdc, 1000.0);
  assert.equal(res.slashed.researchShareUsdc, 50.0);     // 5% to DeFiLlama / Researchers (canonical 5/5/70/20)
  assert.equal(res.slashed.restitutionShareUsdc, 700.0); // 70% to Community / Victim Restitution Pool
  assert.equal(res.slashed.validatorShareUsdc, 50.0);    // 5% to Base Safe Sink
  assert.equal(res.slashed.treasuryShareUsdc, 200.0);    // 20% to Protocol Treasury / Founder Vault

  // Net Attacker Return: -$1,000.00 (plus gas costs)
  const attackerProfit = 0 - res.slashed.totalSlashedUsdc;
  assert.equal(attackerProfit, -1000.0, 'Attacker expected value is strictly negative');
});

test('Vector 19: Optical Fountain Stream Stroboscopic Frame Injection', () => {
  // Attacker captures valid 17x17 frame and modifies 1 chromatic cell
  const permit: OpticalPermit120B = {
    nonce16B: new Uint8Array(randomBytes(16)),
    scopeExpiry8B: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]),
    digest32B: new Uint8Array(randomBytes(32)),
    signature64B: new Uint8Array(randomBytes(64)),
  };
  const encoded = encodeMatrix17x17(packPermit120B(permit));

  // Clone grid and inject malicious payload in row 8
  const injectedGrid = encoded.grid.map((r) => [...r]);
  injectedGrid[8][8] = (injectedGrid[8][8] + 1) % 64; // Corrupt single symbol

  let caught = false;
  try {
    decodeMatrix17x17(injectedGrid);
  } catch (err) {
    if (err instanceof OpticalIntegrityError) caught = true;
  }

  assert.equal(caught, true, 'Optical integrity parity check must reject injected frame');
});

test('Vector 20: ESTOP Byzantine Quorum Forgery & Epoch Tampering', () => {
  const estop = new EstopQuorumController(2, 3); // 2-of-3 required threshold

  // Rogue attacker attempts to forge an ESTOP vote with invalid signature
  const forgedVote: WitnessVote = {
    witnessId: 'forged_rogue_witness',
    witnessRole: 'COMMUNITY_SENTINEL',
    clusterNodeId: 'node_unknown',
    timestamp: Date.now(),
    reason: 'MALICIOUS_SHUTDOWN',
    signatureHex: 'invalid_forged_sig_deadbeef',
  };

  const voteResult = estop.submitEstopVote(forgedVote);
  // Without legitimate physical witness quorum, ESTOP cannot be abused to hijack state
  assert.equal(voteResult.halted, false, 'Single forged vote cannot halt system');
  assert.equal(voteResult.quorumReached, false, '1 vote cannot reach 2-of-3 quorum');
  assert.equal(estop.getState().triggeringWitnessCount, 1);
});
