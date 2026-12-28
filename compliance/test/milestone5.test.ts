/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * MILESTONE 5 DETERMINISTIC TEST GAUNTLET
 * Tests:
 * 1. Deterministic Canonical FRE 902(13) Export & Bit-Level Parity Match
 * 2. Detached Hardware Ed25519 & TPM 2.0 Signature Verification (FRE 902(14))
 * 3. Air-Gapped Standalone Offline Verifier (< 35 µs SLA)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCanonicalRecord } from '../fre902/canonical_record.ts';
import { generateHardwareAttestation, verifyHardwareAttestation } from '../fre902/hardware_attestation.ts';
import { generateCustodianDeclaration } from '../fre902/custodian_declaration.ts';
import { buildZipArchive, readZipArchive } from '../fre902/zip_packager.ts';
import { verifyEvidenceBundleOffline } from '../fre902/offline_verifier.ts';
import { generateEd25519KeyPair } from '../../core/crypto/signatures.ts';
import { ExecutionReceipt } from '../../core/types/capability.ts';

test('Milestone 5.1: Deterministic FRE 902(13) Canonical Export & Byte-for-Byte Parity', () => {
  const receipt: ExecutionReceipt = {
    receiptId: 'rcpt_court_test_001',
    leaseId: 'lease_alpha_99',
    epochNonce: '42',
    status: 'COMMITTED',
    deltaC: '1000000', // $1.00
    stateRoot: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    timestamp: 1730386800000,
    proofHash: '7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069',
  };

  const preStateRoot = '0000000000000000000000000000000000000000000000000000000000000000';
  const export1 = generateCanonicalRecord('OP_CRUCIBLE_01', receipt, preStateRoot);
  const export2 = generateCanonicalRecord('OP_CRUCIBLE_01', receipt, preStateRoot);

  assert.equal(export1.jsonString, export2.jsonString, 'Canonical export must be 100% deterministic');
  assert.equal(export1.sha256, export2.sha256);
});

test('Milestone 5.2: Detached Hardware Signature Verification (FRE 902(14))', () => {
  const keyPair = generateEd25519KeyPair();
  const testPayloadSha256 = '9b1c2afc54430b9d4ac9f579dddb0a423db0473580a76d7f7e8569efb4ab8424';

  const { attestation } = generateHardwareAttestation(testPayloadSha256, keyPair);
  const isValid = verifyHardwareAttestation(attestation, testPayloadSha256);
  assert.equal(isValid, true, 'Hardware attestation must verify cleanly');

  // Tampered payload fails
  const isTampered = verifyHardwareAttestation(attestation, '0000000000000000000000000000000000000000000000000000000000000000');
  assert.equal(isTampered, false, 'Tampered target must fail verification');
});

test('Milestone 5.3: Air-Gapped Offline ZIP Verification in Sub-35µs SLA', () => {
  const keyPair = generateEd25519KeyPair();
  const receipt: ExecutionReceipt = {
    receiptId: 'rcpt_evidence_pack_01',
    leaseId: 'lease_airgap_01',
    epochNonce: '42',
    status: 'COMMITTED',
    deltaC: '0',
    stateRoot: '11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff',
    timestamp: 1730386800000,
    proofHash: 'aabbccddeeff11223344556677889900aabbccddeeff11223344556677889900',
  };

  const { jsonString: file1Json, sha256: file1Sha } = generateCanonicalRecord('OP_EVIDENCE_01', receipt, '00');
  const { jsonString: file2Json } = generateHardwareAttestation(file1Sha, keyPair);
  const file3Text = generateCustodianDeclaration({
    custodianName: 'Dr. Evelyn Vance',
    custodianTitle: 'Chief Information Security Officer',
    organization: 'Veklom Sovereign Consequence Fabric',
    opId: 'OP_EVIDENCE_01',
    stateDigestSha256: file1Sha,
    signatureDigestHex: 'ed25519_detached_verified',
  });

  const zipBuffer = buildZipArchive([
    { filename: '01_rfc8785_canonical_state.json', content: file1Json },
    { filename: '02_hardware_root_of_trust_attestation.json', content: file2Json },
    { filename: '03_qualified_custodian_certification.txt', content: file3Text },
  ]);

  assert(zipBuffer.length > 500, 'Zip buffer must be populated');

  // Verify extraction
  const extracted = readZipArchive(zipBuffer);
  assert.equal(extracted.size, 3);
  assert(extracted.has('01_rfc8785_canonical_state.json'));

  // Initial verification
  const initialVerdict = verifyEvidenceBundleOffline(zipBuffer);
  assert.equal(initialVerdict.isCourtroomAdmissible, true);
  assert.equal(initialVerdict.fre902_13_Valid, true);
  assert.equal(initialVerdict.fre902_14_Valid, true);
  assert.equal(initialVerdict.custodianCertPresent, true);

  // Benchmark SLA across 100 evaluations
  const runs = 100;
  const start = performance.now();
  for (let i = 0; i < runs; i++) {
    const verdict = verifyEvidenceBundleOffline(zipBuffer);
    if (!verdict.isCourtroomAdmissible) throw new Error('Verification failed');
  }
  const avgUs = (performance.now() - start) * 1000 / runs;

  console.log(`Air-gapped offline verification SLA: ${avgUs.toFixed(2)} µs/op across ${runs} evaluations`);
  // Assert SLA: sub-35µs
  assert(avgUs < 35.0, `Offline verification must execute in < 35µs, took ${avgUs.toFixed(2)}µs`);
});
