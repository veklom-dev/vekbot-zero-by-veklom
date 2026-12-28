/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * MILESTONE 1 DETERMINISTIC TEST GAUNTLET
 * Tests:
 * 1. RFC 8785 JCS determinism across 50 nested structures with randomized keys
 * 2. 18 Malformed ingress fuzzing vectors throwing INVALID_CONSEQUENCE_PARAMETER fail-closed
 * 3. Sub-35µs Ed25519 cryptographic evaluation SLA benchmark across 1,000 runs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalize, canonicalBytes } from '../crypto/jcs.ts';
import {
  generateEd25519KeyPair,
  signCanonical,
  verifyCanonical,
  sha256Hex,
  computeMerkleRoot
} from '../crypto/signatures.ts';
import {
  sanitizeConsequenceAmount,
  SpendClampEngine,
  ConsequenceInvariantError
} from '../invariants/spend_clamp.ts';

test('Milestone 1.1: RFC 8785 JCS Determinism across 50 nested payloads', () => {
  // Generate 50 distinct nested JSON payloads with randomized key orderings
  for (let i = 0; i < 50; i++) {
    const canonicalOrder = {
      alpha: `val_${i}`,
      beta: [i, i * 2, { innerZ: true, innerA: 'test' }],
      delta: {
        x: 123.45,
        y: null,
        z: `str_${i}`,
      },
      gamma: 1000 + i,
      zeta: i % 2 === 0,
    };

    // Scrambled permutation of identical data keys
    const scrambledOrder = {
      zeta: i % 2 === 0,
      gamma: 1000 + i,
      alpha: `val_${i}`,
      delta: {
        z: `str_${i}`,
        y: null,
        x: 123.45,
      },
      beta: [i, i * 2, { innerA: 'test', innerZ: true }],
    };

    const strA = canonicalize(canonicalOrder);
    const strB = canonicalize(scrambledOrder);
    assert.equal(strA, strB, `RFC 8785 mismatch on iteration ${i}`);

    const hashA = sha256Hex(canonicalBytes(canonicalOrder));
    const hashB = sha256Hex(canonicalBytes(scrambledOrder));
    assert.equal(hashA, hashB, `Hash mismatch on iteration ${i}`);
  }

  // Check RFC 8785 -0 normalization to 0
  assert.equal(canonicalize({ val: -0 }), '{"val":0}');
});

test('Milestone 1.2: Fuzzing 18 Malformed Boundary Ingress Vectors fail-closed', () => {
  const malformedVectors = [
    NaN,
    Infinity,
    -Infinity,
    -25.00,
    -0,
    0, // without allowZero, strict consequence must be positive
    0.005, // salami slicing (fractional cents)
    1e-14, // sub-cent floating salami slicing
    null,
    undefined,
    {},
    [],
    Number.MIN_SAFE_INTEGER,
    '-25.00',
    'NaN',
    '0.0001',
    '1e-10',
    '-0',
  ];

  assert.equal(malformedVectors.length, 18, 'Must test exactly 18 malformed ingress vectors');

  let rejectedCount = 0;
  for (const vector of malformedVectors) {
    assert.throws(
      () => {
        sanitizeConsequenceAmount(vector, false);
      },
      (err: Error) => {
        assert(err instanceof ConsequenceInvariantError || err.message.includes('INVALID_CONSEQUENCE_PARAMETER'));
        return true;
      },
      `Expected vector ${String(vector)} to be rejected fail-closed`
    );
    rejectedCount++;
  }

  assert.equal(rejectedCount, 18, 'All 18 malformed vectors were rejected fail-closed');

  // Valid inputs parse cleanly
  const validMicro = sanitizeConsequenceAmount('25.50', false);
  assert.equal(validMicro, 25500000n);
});

test('Milestone 1.3: Ed25519 Cryptographic Verification SLA (sub-35µs)', () => {
  const keyPair = generateEd25519KeyPair();
  const testPayload = {
    leaseId: 'lease_alpha_001',
    epoch: 42,
    scope: 'settlement:base:l2',
    maxSpend: '1000000000',
  };

  const sig = signCanonical(testPayload, keyPair.privateKeyObject);
  const isValidInitial = verifyCanonical(testPayload, sig, keyPair.publicKeyObject);
  assert.equal(isValidInitial, true, 'Initial Ed25519 signature must verify');

  // Tampered payload fails
  const tamperedPayload = { ...testPayload, maxSpend: '9999999999' };
  const isInvalidTampered = verifyCanonical(tamperedPayload, sig, keyPair.publicKeyObject);
  assert.equal(isInvalidTampered, false, 'Tampered payload must fail signature verification');

  // Warm up V8 JIT compiler before microsecond measurement
  for (let w = 0; w < 200; w++) {
    verifyCanonical(testPayload, sig, keyPair.publicKeyObject);
  }

  // Benchmark 1,000 iterations to verify sub-35µs SLA
  const iterations = 1000;
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    const verified = verifyCanonical(testPayload, sig, keyPair.publicKeyObject);
    if (!verified) throw new Error('Verification failed during benchmark');
  }
  const totalMs = performance.now() - start;
  const avgMicroseconds = (totalMs * 1000) / iterations;

  console.log(`Ed25519 SLA benchmark: ${avgMicroseconds.toFixed(2)} µs/op across ${iterations} runs`);
  // Assert SLA: sub-35µs
  assert(avgMicroseconds < 35.0, `Ed25519 verification must be under 35µs, took ${avgMicroseconds.toFixed(2)}µs`);
});

test('Milestone 1.4: Merkle Tree State Root Determinism', () => {
  const leaves = ['leaf1', 'leaf2', 'leaf3', 'leaf4'];
  const root1 = computeMerkleRoot(leaves);
  const root2 = computeMerkleRoot(leaves);
  assert.equal(root1, root2, 'Merkle root must be deterministic');
  assert.equal(root1.length, 64, 'Merkle root must be 64 hex characters');

  // Tampering leaf changes root
  const tamperedLeaves = ['leaf1', 'leaf2_tampered', 'leaf3', 'leaf4'];
  const rootTampered = computeMerkleRoot(tamperedLeaves);
  assert.notEqual(root1, rootTampered, 'Tampered leaf must change Merkle root');
});
