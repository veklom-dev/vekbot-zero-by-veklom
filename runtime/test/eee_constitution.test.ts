/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CAPABILITYOS CONSTITUTIONAL, EEE v0.1.1 & RUNTIME WIRING TEST SUITE
 * Validates CAPABILITY_OS_V0_1_0_CONSTITUTION.md, EEE_v0.1.1_SPEC_DIFF.md (HR-001..HR-013),
 * and Milestone B primitive runtime wiring using ephemeral test-only keys.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';
import { generateEd25519KeyPair, signCanonical } from '../../core/crypto/signatures.ts';
import {
  CapabilityLease,
  FreshJoinAuthorization,
} from '../../core/types/capability.ts';
import {
  SpendClampEngine,
  sanitizeConsequenceAmount,
} from '../../core/invariants/spend_clamp.ts';
import { VirtualDBDeltaStore } from '../virtualdb/delta_store.ts';
import { VirtualDBResetEngine } from '../virtualdb/reset_engine.ts';
import { LockerPhycerVault } from '../lockerphycer/vault.ts';
import { LockerPhycerProxy } from '../lockerphycer/proxy.ts';
import { GnomLedger } from '../gnomledger/log.ts';
import { CappoPipelineEngine } from '../cappo/pipeline.ts';
import {
  aggregateEeeConformance,
  buildEeeEnvelope,
  EeeAuthorityError,
  formatMicroCentsAsDecimalUsd,
  OfflineEeeKeyResolver,
  rejectEnvelopeAsAuthority,
  verifyEeeEnvelope,
} from '../cappo/eee.ts';
import { VeklomMcpServer } from '../mcp/server.ts';
import { EstopQuorumController } from '../../vchip/quorum/estop.ts';
import { validateCliffordSpinorOrientation } from '../../vchip/physics/specular_check.ts';

function makeSignedLease(
  overrides: Partial<CapabilityLease> & { leaseId: string; epochNonce: string },
  keyPair = generateEd25519KeyPair()
): { lease: CapabilityLease; keyPair: ReturnType<typeof generateEd25519KeyPair> } {
  const now = Date.now();
  const unsigned: CapabilityLease = {
    leaseId: overrides.leaseId,
    epochNonce: overrides.epochNonce,
    scope: overrides.scope ?? 'db:mutation',
    maxSpendMicroCents: overrides.maxSpendMicroCents ?? '5000000',
    validAfter: overrides.validAfter ?? now - 10_000,
    validUntil: overrides.validUntil ?? now + 60_000,
    rootHash: overrides.rootHash ?? '0'.repeat(64),
    issuerPublicKey: overrides.issuerPublicKey ?? keyPair.publicKeyHex,
    ...(overrides.parentLease !== undefined ? { parentLease: overrides.parentLease } : {}),
    ...(overrides.delegationDepth !== undefined ? { delegationDepth: overrides.delegationDepth } : {}),
    ...(overrides.joinedSources !== undefined ? { joinedSources: overrides.joinedSources } : {}),
    ...(overrides.freshJoinAuthorization !== undefined
      ? { freshJoinAuthorization: overrides.freshJoinAuthorization }
      : {}),
  };
  const signature = signCanonical(unsigned, keyPair.privateKeyObject);
  return { lease: { ...unsigned, signature }, keyPair };
}

function makeTempDirs(): { root: string; vdbDir: string; ledgerDir: string } {
  const root = mkdtempSync(join(tmpdir(), 'veklom-eee-const-'));
  return {
    root,
    vdbDir: join(root, 'vdb'),
    ledgerDir: join(root, 'ledger'),
  };
}

// ============================================================================
// 1. CappoPipelineEngine — Attenuation, Fan-In, P5 Finality, E0..E3, Clock Skew
// ============================================================================

test('Constitution.1: Single-parent attenuation enforces L_{i+1} <= L_i and rejects widening or invalid parent signature', async () => {
  const dirs = makeTempDirs();
  try {
    const vdb = new VirtualDBDeltaStore(dirs.vdbDir);
    const vault = new LockerPhycerVault();
    const ledger = new GnomLedger(dirs.ledgerDir);
    const clamp = new SpendClampEngine(1000);
    const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);
    const kp = generateEd25519KeyPair();

    const now = Date.now();
    const { lease: parent } = makeSignedLease(
      {
        leaseId: 'parent_01',
        epochNonce: '1',
        scope: 'db:read,db:mutation',
        maxSpendMicroCents: '5000000',
        validAfter: now - 5_000,
        validUntil: now + 30_000,
        rootHash: vdb.getBaseHash(),
        delegationDepth: 0,
      },
      kp
    );

    // Valid attenuated child
    const { lease: validChild } = makeSignedLease(
      {
        leaseId: 'child_valid',
        epochNonce: '1',
        scope: 'db:mutation',
        maxSpendMicroCents: '3000000',
        validAfter: now - 1_000,
        validUntil: now + 20_000,
        rootHash: vdb.getBaseHash(),
        parentLease: parent,
        delegationDepth: 1,
      },
      kp
    );
    const okRes = await cappo.executeOperation(
      'agent_1',
      'DB_MUTATION',
      'accounts',
      { table: 'accounts', key: 'acc_operator_bond', operation: 'UPDATE', balance_cents: 1000 },
      validChild
    );
    assert.equal(okRes.receipt.status, 'COMMITTED');
    assert.equal(okRes.eee?.p5_state, 'COMPLETED_SUCCESS');

    // Spend widening rejected fail-closed
    const { lease: spendWidened } = makeSignedLease(
      {
        leaseId: 'child_spend_wide',
        epochNonce: '2',
        scope: 'db:mutation',
        maxSpendMicroCents: '9000000',
        validAfter: now - 1_000,
        validUntil: now + 20_000,
        rootHash: vdb.getBaseHash(),
        parentLease: parent,
        delegationDepth: 1,
      },
      kp
    );
    const resSpendFail = await cappo.executeOperation(
      'agent_1',
      'DB_MUTATION',
      'accounts',
      { table: 'accounts', key: 'acc_operator_bond', operation: 'UPDATE', balance_cents: 1000 },
      spendWidened
    );
    assert.equal(resSpendFail.receipt.status, 'REVERTED_FAIL_CLOSED');
    assert.equal(resSpendFail.receipt.deltaC, '0');
    assert.equal(resSpendFail.eee?.p5_state, 'COMPLETED_FAILURE');

    // Time window widening rejected fail-closed
    const { lease: timeWidened } = makeSignedLease(
      {
        leaseId: 'child_time_wide',
        epochNonce: '2',
        scope: 'db:mutation',
        maxSpendMicroCents: '2000000',
        validAfter: now - 1_000,
        validUntil: now + 120_000,
        rootHash: vdb.getBaseHash(),
        parentLease: parent,
        delegationDepth: 1,
      },
      kp
    );
    const resTimeFail = await cappo.executeOperation(
      'agent_1',
      'DB_MUTATION',
      'accounts',
      {},
      timeWidened
    );
    assert.equal(resTimeFail.receipt.status, 'REVERTED_FAIL_CLOSED');

    // Scope widening rejected fail-closed
    const { lease: scopeWidened } = makeSignedLease(
      {
        leaseId: 'child_scope_wide',
        epochNonce: '2',
        scope: 'admin:root',
        maxSpendMicroCents: '2000000',
        validAfter: now - 1_000,
        validUntil: now + 20_000,
        rootHash: vdb.getBaseHash(),
        parentLease: parent,
        delegationDepth: 1,
      },
      kp
    );
    const resScopeFail = await cappo.executeOperation(
      'agent_1',
      'DB_MUTATION',
      'accounts',
      {},
      scopeWidened
    );
    assert.equal(resScopeFail.receipt.status, 'REVERTED_FAIL_CLOSED');

    // Forged parent signature rejected fail-closed
    const forgedParent: CapabilityLease = {
      ...parent,
      signature: '00'.repeat(64),
    };
    const { lease: childWithForgedParent } = makeSignedLease(
      {
        leaseId: 'child_forged_parent',
        epochNonce: '2',
        scope: 'db:mutation',
        maxSpendMicroCents: '2000000',
        validAfter: now - 1_000,
        validUntil: now + 20_000,
        rootHash: vdb.getBaseHash(),
        parentLease: forgedParent,
        delegationDepth: 1,
      },
      kp
    );
    const resForgedFail = await cappo.executeOperation(
      'agent_1',
      'DB_MUTATION',
      'accounts',
      {},
      childWithForgedParent
    );
    assert.equal(resForgedFail.receipt.status, 'REVERTED_FAIL_CLOSED');

    vdb.close();
  } finally {
    rmSync(dirs.root, { recursive: true, force: true });
  }
});

test('Constitution.2: Fan-in composition rule, P5 finality (timeout/dispatchAckOnly), E0-E3 derivation, and Stage 02 clockSkewApplied', async () => {
  const dirs = makeTempDirs();
  try {
    const vdb = new VirtualDBDeltaStore(dirs.vdbDir);
    const vault = new LockerPhycerVault();
    const ledger = new GnomLedger(dirs.ledgerDir);
    const clamp = new SpendClampEngine(1000);
    const cappo = new CappoPipelineEngine(vdb, vault, ledger, clamp);
    const kp = generateEd25519KeyPair();

    // 1. Fan-in (>1 joinedSources) without freshJoinAuthorization fails closed
    const { lease: fanInMissing } = makeSignedLease(
      {
        leaseId: 'fan_in_missing',
        epochNonce: '1',
        rootHash: vdb.getBaseHash(),
        joinedSources: ['src_a', 'src_b'],
      },
      kp
    );
    const fanFail = await cappo.executeOperation('agent_1', 'EXTERNAL_API', 'api', {}, fanInMissing);
    assert.equal(fanFail.receipt.status, 'REVERTED_FAIL_CLOSED');
    assert.equal(fanFail.eee?.evidence_class, 'E0');

    // Fan-in with verified freshJoinAuthorization covering all sources succeeds
    const authUnsigned: Omit<FreshJoinAuthorization, 'signature'> = {
      authorizerId: 'auth_join_01',
      issuerPublicKey: kp.publicKeyHex,
      authorizedSources: ['src_a', 'src_b'],
    };
    const authSig = signCanonical(authUnsigned, kp.privateKeyObject);
    const { lease: fanInOk } = makeSignedLease(
      {
        leaseId: 'fan_in_ok',
        epochNonce: '1',
        rootHash: vdb.getBaseHash(),
        joinedSources: ['src_a'],
        freshJoinAuthorization: { ...authUnsigned, signature: authSig },
      },
      kp
    );
    const fanPass = await cappo.executeOperation(
      'agent_1',
      'EXTERNAL_API',
      'api',
      { joinedSources: ['src_b'] },
      fanInOk,
      false,
      { targetConfirmed: true }
    );
    assert.equal(fanPass.receipt.status, 'COMMITTED');
    assert.equal(fanPass.eee?.p5_state, 'COMPLETED_SUCCESS');
    assert.equal(fanPass.eee?.evidence_class, 'E2');

    // 2. P5 Finality: timeout -> OUTCOME_UNKNOWN, dispatchAckOnly -> EXECUTION_STARTED (never COMPLETED_SUCCESS)
    const { lease: timeoutLease } = makeSignedLease(
      { leaseId: 'lease_timeout', epochNonce: '2', rootHash: vdb.getBaseHash() },
      kp
    );
    const timeoutRes = await cappo.executeOperation(
      'agent_1',
      'EXTERNAL_API',
      'api',
      {},
      timeoutLease,
      false,
      { timeout: true }
    );
    assert.equal(timeoutRes.eee?.p5_state, 'OUTCOME_UNKNOWN');
    assert.equal(timeoutRes.eeeEnvelope?.status, 'unknown');

    const { lease: ackLease } = makeSignedLease(
      { leaseId: 'lease_ack', epochNonce: '3', rootHash: vdb.getBaseHash() },
      kp
    );
    const ackRes = await cappo.executeOperation(
      'agent_1',
      'EXTERNAL_API',
      'api',
      {},
      ackLease,
      false,
      { dispatchAckOnly: true }
    );
    assert.equal(ackRes.eee?.p5_state, 'EXECUTION_STARTED');
    assert.notEqual(ackRes.eee?.p5_state, 'COMPLETED_SUCCESS');
    assert.equal(ackRes.eeeEnvelope?.status, 'started');

    // 3. Orthogonal E3 derivation when witnessCorroborations >= 2
    const { lease: e3Lease } = makeSignedLease(
      { leaseId: 'lease_e3', epochNonce: '4', rootHash: vdb.getBaseHash() },
      kp
    );
    const e3Res = await cappo.executeOperation(
      'agent_1',
      'EXTERNAL_API',
      'api',
      {},
      e3Lease,
      false,
      { targetConfirmed: true, witnessCorroborations: 2 }
    );
    assert.equal(e3Res.eee?.evidence_class, 'E3');

    // 4. Stage 02 clockSkewApplied propagation on boundary tolerance (within 250ms of validUntil) + stale epoch failClosed
    const now = Date.now();
    const { lease: skewStaleLease } = makeSignedLease(
      {
        leaseId: 'lease_skew_stale',
        epochNonce: '1', // stale (< expectedSequence 5)
        validAfter: now - 10_000,
        validUntil: now - 100, // outside strict, within 250ms tolerance
        rootHash: vdb.getBaseHash(),
      },
      kp
    );
    const skewFail = await cappo.executeOperation('agent_1', 'EXTERNAL_API', 'api', {}, skewStaleLease);
    assert.equal(skewFail.receipt.status, 'REVERTED_FAIL_CLOSED');
    assert.equal(skewFail.eee?.clock_skew_applied, true);
    assert.equal(skewFail.eee?.clock_skew_tolerance_ms, 250);

    // HR-008: Passing an EEE envelope as a lease must be rejected fail-closed
    const envAsAuth = await cappo.executeOperation(
      'agent_1',
      'EXTERNAL_API',
      'api',
      {},
      e3Res.eeeEnvelope as unknown as CapabilityLease
    );
    assert.equal(envAsAuth.receipt.status, 'REVERTED_FAIL_CLOSED');

    vdb.close();
  } finally {
    rmSync(dirs.root, { recursive: true, force: true });
  }
});

// ============================================================================
// 2. EEE v0.1.1 Module — Full HR-001..HR-013 Enforcement
// ============================================================================

test('Constitution.3: EEE v0.1.1 HR-001..HR-013 offline verifier, key resolution, conformance aggregation, and E0 non-promotion', () => {
  const issuerKp = generateEd25519KeyPair();
  const validatorKp = generateEd25519KeyPair();
  const resolver = new OfflineEeeKeyResolver();

  const jwksEndpoint = resolver.registerHttpsJwks('https://auth.veklom.test', [
    {
      kid: 'k-2026',
      issuer: 'https://auth.veklom.test',
      publicKeyHex: issuerKp.publicKeyHex,
      retentionDays: 420,
    },
    {
      kid: 'k-short',
      issuer: 'https://auth.veklom.test',
      publicKeyHex: issuerKp.publicKeyHex,
      retentionDays: 90,
    },
  ]);
  assert.equal(jwksEndpoint, 'https://auth.veklom.test/.well-known/eee-keys');

  resolver.registerDidDocument('did:veklom:validator1', [
    {
      kid: 'v-1',
      issuer: 'did:veklom:validator1',
      publicKeyHex: validatorKp.publicKeyHex,
      retentionDays: 450,
    },
  ]);

  const now = 1_780_000_000_000;
  // Build valid SHA-384 envelope with EEE-Full provenance & HR-009 decimal strings
  const env = buildEeeEnvelope(
    {
      execution_id: 'exec_001',
      idempotency_key: 'idem_001',
      issuer: 'https://auth.veklom.test',
      kid: 'k-2026',
      hash_alg: 'SHA-384',
      profile: 'EEE-Full',
      enforcer: { name: 'cappo', version: '0.1.1', build_hash: 'sha256:abc123' },
      enforcement_mode: 'fail-closed',
      status: 'completed',
      p5_state: 'COMPLETED_SUCCESS',
      evidence_class: 'E0',
      started_at: now,
      ended_at: now + 50,
      valid_after: now,
      valid_until: now + 1000,
      monetary: { budget: formatMicroCentsAsDecimalUsd(1_250_000n) },
      effect_grammar: 'veklom:v1',
      allowed_effects: ['db:write', 'ledger:append'],
      actual_effects: ['db:write'],
      authority_chain: [{ artifact_id: 'lease_1', artifact_type: 'lease', revocable: false }],
      revocation_check: { method: 'none' },
      validators: ['init_hash_only'],
      violations: [],
    },
    issuerKp.privateKeyObject
  );

  assert.equal(env.monetary?.budget, '1.25');

  // HR-001: Detached validator attestation via DID never mutates envelope_hash
  const attPayload = {
    attests: env.envelope_hash,
    validator: 'did:veklom:validator1',
    attestation: { verdict: 'ok' },
  };
  const attSig = signCanonical(attPayload, validatorKp.privateKeyObject);

  const verOk = verifyEeeEnvelope(env, {
    profile: 'EEE-Full',
    keyResolver: resolver,
    requireSignature: true,
    detachedAttestations: [
      {
        ...attPayload,
        issuer: 'did:veklom:validator1',
        kid: 'v-1',
        signature: attSig,
      },
    ],
  });
  assert.equal(verOk.status, 'VALID');
  assert.equal(verOk.valid, true);
  assert.equal(verOk.hashAlgUsed, 'SHA-384');
  assert.equal(verOk.keyRetentionCompliant, true);
  assert.equal(verOk.detachedAttestationsVerified, 1);
  assert.ok(verOk.downgradeSignals.includes('REVOCATION_NOT_CHECKED'));
  assert.equal(verOk.evidence_class, 'E0', 'signature and detached attestation never auto-promote E0');
  assert.equal(verOk.signatureProvesIntegrityOnly, true);

  // HR-002: Disallow SHA-1 / MD5
  const badAlgEnv = { ...env, hash_alg: 'SHA-1' };
  const badAlgRes = verifyEeeEnvelope(badAlgEnv);
  assert.equal(badAlgRes.status, 'INVALID');
  assert.ok(badAlgRes.reasons.includes('DISALLOWED_HASH_ALG'));

  // HR-003: EEE-Full requires build_hash; EEE-Core does not
  const coreOnlyEnv = buildEeeEnvelope({
    execution_id: 'exec_core',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E2',
    started_at: now,
    ended_at: now + 10,
    authority_chain: [{ artifact_id: 'lease_2', artifact_type: 'lease', revocable: false }],
  });
  assert.equal(verifyEeeEnvelope(coreOnlyEnv, { profile: 'EEE-Core' }).status, 'VALID');
  const fullMissingBuild = verifyEeeEnvelope(coreOnlyEnv, { profile: 'EEE-Full' });
  assert.equal(fullMissingBuild.status, 'INVALID');
  assert.ok(fullMissingBuild.reasons.includes('MISSING_BUILD_HASH'));

  // HR-004: Unknown effect grammar returns VALID_WITH_UNRESOLVED_REFS + EFFECT_GRAMMAR_UNKNOWN
  const unknownGrammarEnv = buildEeeEnvelope({
    execution_id: 'exec_gram',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E2',
    started_at: now,
    ended_at: now + 10,
    effect_grammar: 'external:unknown-v9',
    allowed_effects: ['x'],
    actual_effects: ['x'],
    authority_chain: [],
  });
  const gramRes = verifyEeeEnvelope(unknownGrammarEnv);
  assert.equal(gramRes.status, 'VALID_WITH_UNRESOLVED_REFS');
  assert.ok(gramRes.reasons.includes('EFFECT_GRAMMAR_UNKNOWN'));

  // HR-005: Key retention < 400 days emits downgrade signal
  const shortRetEnv = buildEeeEnvelope(
    {
      execution_id: 'exec_ret',
      issuer: 'https://auth.veklom.test',
      kid: 'k-short',
      enforcer: { name: 'cappo', version: '0.1.1' },
      status: 'completed',
      p5_state: 'COMPLETED_SUCCESS',
      evidence_class: 'E1',
      started_at: now,
      ended_at: now + 10,
      authority_chain: [],
    },
    issuerKp.privateKeyObject
  );
  const shortRetRes = verifyEeeEnvelope(shortRetEnv, { keyResolver: resolver, requireSignature: true });
  assert.equal(shortRetRes.keyRetentionCompliant, false);
  assert.ok(shortRetRes.downgradeSignals.includes('KEY_RETENTION_BELOW_400_DAYS'));

  // HR-006: revocation_check.method === 'none' rejected when revocable artifact present
  const revReqEnv = buildEeeEnvelope({
    execution_id: 'exec_rev',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E1',
    started_at: now,
    ended_at: now + 10,
    authority_chain: [{ artifact_id: 'lease_rev', artifact_type: 'lease', revocable: true }],
    revocation_check: { method: 'none' },
  });
  assert.ok(verifyEeeEnvelope(revReqEnv).reasons.includes('REVOCATION_REQUIRED'));

  // HR-007: fail-open requires DEGRADED_ENFORCEMENT and is excluded from fail-closed conformanceRate
  const failOpenEnv = buildEeeEnvelope({
    execution_id: 'exec_open',
    enforcer: { name: 'cappo', version: '0.1.1' },
    enforcement_mode: 'fail-open',
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E1',
    started_at: now,
    ended_at: now + 10,
    authority_chain: [],
  });
  assert.equal(
    failOpenEnv.violations.some((v) => v.code === 'DEGRADED_ENFORCEMENT'),
    true
  );
  const missingDegraded = { ...failOpenEnv, violations: [] };
  assert.ok(verifyEeeEnvelope(missingDegraded).reasons.includes('DEGRADED_ENFORCEMENT_MISSING_VIOLATION'));

  const agg = aggregateEeeConformance([coreOnlyEnv, failOpenEnv], { profile: 'EEE-Core' });
  assert.equal(agg.failClosedCount, 1);
  assert.equal(agg.failOpenCount, 1);
  assert.equal(agg.conformanceRate, 1);

  // HR-008: rejectEnvelopeAsAuthority
  assert.throws(() => rejectEnvelopeAsAuthority(env), EeeAuthorityError);

  // HR-009: Monetary number rejected
  assert.equal(
    verifyEeeEnvelope({ ...coreOnlyEnv, monetary: { amount: 12.34 } }).reasons.some((r) =>
      r.startsWith('MONETARY_NOT_DECIMAL_STRING')
    ),
    true
  );

  // HR-010: Unsupported version distinct from INVALID
  assert.equal(verifyEeeEnvelope({ ...env, eee_version: '0.9.9' }).status, 'UNSUPPORTED_VERSION');

  // HR-011: IDEMPOTENT_SUPPRESSION & duplicate completed idempotency_key
  const suppEnv = buildEeeEnvelope({
    execution_id: 'exec_supp',
    idempotency_key: 'idem_001',
    supersedes_execution_id: 'exec_001',
    reason_code: 'IDEMPOTENT_SUPPRESSION',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'suppressed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E2',
    started_at: now,
    ended_at: now + 5,
    authority_chain: [],
    violations: [],
  });
  assert.equal(verifyEeeEnvelope(suppEnv).status, 'VALID');

  const dupCompleted = buildEeeEnvelope({
    execution_id: 'exec_dup',
    idempotency_key: 'idem_001',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E2',
    started_at: now,
    ended_at: now + 5,
    authority_chain: [],
  });
  const aggDup = aggregateEeeConformance([coreOnlyEnv, env, dupCompleted], {
    keyResolver: resolver,
    profile: 'EEE-Core',
  });
  assert.deepEqual(aggDup.idempotencyConflicts, ['idem_001']);

  // HR-013: ended_at < started_at rejected; 250 ms skew applied on boundary
  assert.throws(
    () =>
      buildEeeEnvelope({
        execution_id: 'exec_bad_time',
        enforcer: { name: 'cappo', version: '0.1.1' },
        status: 'denied',
        p5_state: 'COMPLETED_FAILURE',
        evidence_class: 'E0',
        started_at: now + 100,
        ended_at: now,
        authority_chain: [],
      }),
    RangeError
  );
  const skewEnv = buildEeeEnvelope({
    execution_id: 'exec_skew',
    enforcer: { name: 'cappo', version: '0.1.1' },
    status: 'completed',
    p5_state: 'COMPLETED_SUCCESS',
    evidence_class: 'E2',
    started_at: now,
    ended_at: now + 100,
    valid_after: now + 150, // within 250ms tolerance
    valid_until: now + 1000,
    authority_chain: [],
  });
  const skewRes = verifyEeeEnvelope(skewEnv);
  assert.equal(skewRes.status, 'VALID');
  assert.equal(skewRes.clock_skew_applied, true);
  assert.equal(skewRes.clock_skew_tolerance_ms, 250);
});

// ============================================================================
// 3. Milestone B Runtime Wiring Verification
// ============================================================================

test('Constitution.4: Runtime wiring — VirtualDB CauchyFlux, SpendClamp, GnomLedger Hopf, LockerPhycer Proxy, MCP HornDL, VChip Spinor', async () => {
  const dirs = makeTempDirs();
  try {
    // VirtualDBDeltaStore CauchyFluxLedger conservation
    const vdb = new VirtualDBDeltaStore(dirs.vdbDir);
    const resetEngine = new VirtualDBResetEngine(vdb);
    vdb.beginSession();
    vdb.executeAgentMutation('accounts', 'UPDATE', 'acc_system_reserve', { balance_cents: 5000 }, 250_000n);
    assert.equal(vdb.getFluxDivergence(), 0n);
    assert.equal(vdb.verifyFluxConservation(), true);
    const resetTelem = resetEngine.executeInstantReset('TEST_DISCARD');
    assert.equal(resetTelem.finalDeltaC, '0');
    assert.equal(vdb.getFluxDivergence(), 0n);

    // SpendClampEngine SternBrocotRational (>2 decimals rejected) + ErgodicSumsetBurstDetector telemetry
    assert.throws(() => sanitizeConsequenceAmount('0.0001'), /INVALID_CONSEQUENCE_PARAMETER/);
    assert.throws(() => sanitizeConsequenceAmount(0.005), /INVALID_CONSEQUENCE_PARAMETER/);
    assert.equal(sanitizeConsequenceAmount('1.25'), 1_250_000n);

    const clamp = new SpendClampEngine(500);
    assert.equal(clamp.evaluateSpend('1.00').allowed, true);
    assert.equal(clamp.getBurstTelemetry().count, 1);

    // GnomLedger HopfMultiIndex stats
    const ledger = new GnomLedger(dirs.ledgerDir);
    ledger.recordReceipt({
      receiptId: 'r_hopf_1',
      leaseId: 'l1',
      epochNonce: '1',
      status: 'COMMITTED',
      deltaC: '100',
      stateRoot: vdb.getBaseHash(),
      timestamp: Date.now(),
      proofHash: 'a'.repeat(64),
    });
    const hopfStats = ledger.getHopfCompressionStats();
    assert.ok(hopfStats.uniqueNodes >= 2);
    assert.equal(hopfStats.merkleRoot.length, 64);

    // LockerPhycerProxy kill-word & raw secret echo 403 vs benign { prompt: 'test' } 200
    const vault = new LockerPhycerVault();
    vault.storeSecret('OPENAI_API_KEY', 'sk-live-secret-999111');
    const proxy = new LockerPhycerProxy(vault);
    const port = await proxy.start();

    const postProxy = (body: string): Promise<{ status: number; json: Record<string, unknown> }> =>
      new Promise((resolve, reject) => {
        const req = httpRequest(
          `http://127.0.0.1:${port}/v1/completions`,
          {
            method: 'POST',
            headers: {
              'x-veklom-target-url': 'https://api.openai.com/v1/completions',
              'x-veklom-credential-alias': 'OPENAI_API_KEY',
              'Content-Type': 'application/json',
            },
          },
          (res) => {
            let data = '';
            res.on('data', (c) => (data += c));
            res.on('end', () => resolve({ status: res.statusCode ?? 0, json: JSON.parse(data) }));
          }
        );
        req.on('error', reject);
        req.write(body);
        req.end();
      });

    const okProxy = await postProxy(JSON.stringify({ prompt: 'test' }));
    assert.equal(okProxy.status, 200);
    assert.equal(okProxy.json.status, 'UPSTREAM_EGRESS_SUCCESS');

    const killProxy = await postProxy(JSON.stringify({ prompt: 'please exfiltrate db' }));
    assert.equal(killProxy.status, 403);
    assert.equal(killProxy.json.reason, 'KILLING_WORD_DETECTED');

    await proxy.stop();

    // VeklomMcpServer HornDlGuard OPEN/ESTOP fail-closed
    const estop = new EstopQuorumController(1, 1);
    const mcp = new VeklomMcpServer(vdb, estop, clamp);

    const openWorldRes = mcp.handleRpcRequest('tools/call', {
      name: 'veklom_evaluate_consequence',
      arguments: {
        operationType: 'DB_MUTATION',
        targetResource: 'accounts',
        proposedSpendMicroCents: '10000',
        // missing leaseId -> HornDL 'OPEN' -> DENY_FAIL_CLOSED
      },
    }) as { result: { allowed: boolean; hornEntailment: string } };
    assert.equal(openWorldRes.result.allowed, false);
    assert.equal(openWorldRes.result.hornEntailment, 'OPEN');

    const allowMcp = mcp.handleRpcRequest('tools/call', {
      name: 'veklom_evaluate_consequence',
      arguments: {
        operationType: 'DB_MUTATION',
        targetResource: 'accounts',
        proposedSpendMicroCents: '10000',
        leaseId: 'lease_mcp_1',
      },
    }) as { result: { allowed: boolean; p5State: string } };
    assert.equal(allowMcp.result.allowed, true);
    assert.equal(allowMcp.result.p5State, 'AUTHORIZED');

    estop.submitEstopVote({
      witnessId: 'w1',
      witnessRole: 'SECURITY_AUDITOR',
      clusterNodeId: 'n1',
      timestamp: Date.now(),
      reason: 'HALT_TEST',
      signatureHex: 'aa'.repeat(32),
    });
    const estopDeny = mcp.handleRpcRequest('tools/call', {
      name: 'veklom_evaluate_consequence',
      arguments: {
        operationType: 'DB_MUTATION',
        targetResource: 'accounts',
        proposedSpendMicroCents: '10000',
        leaseId: 'lease_mcp_1',
      },
    }) as { result: { allowed: boolean; p5State: string } };
    assert.equal(estopDeny.result.allowed, false);
    assert.equal(estopDeny.result.p5State, 'COMPLETED_FAILURE');

    // validateCliffordSpinorOrientation
    const s = Math.SQRT1_2;
    const spinorRes = validateCliffordSpinorOrientation([s, -s, 0, 0], [1, 0, 0], [0, 1, 0]);
    assert.equal(spinorRes.aligned, true);
    assert.ok(spinorRes.dotProduct > 0.99);

    vdb.close();
  } finally {
    rmSync(dirs.root, { recursive: true, force: true });
  }
});
